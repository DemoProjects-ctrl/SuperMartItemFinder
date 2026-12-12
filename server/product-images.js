import {generationSchema,searchOpenverse} from './reference-images.js';
import {automaticPhotoPipeline,fetchAutomaticPhoto} from './automatic-photos.js';
import {masterIdentity,qualifiedName,findMasterPhoto,upsertMasterPhoto,attachMissingMaster,cacheAutoAsset,productPhotoKeys} from './master-photos.js';
import {normalize,packageKey} from './catalog.js';
export const imageSchema=generationSchema+`
CREATE TABLE IF NOT EXISTS product_image_jobs(product_id text PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,cache_key text NOT NULL,status text NOT NULL,attempts integer NOT NULL DEFAULT 0,retry_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS product_image_jobs_retry ON product_image_jobs(retry_at);
CREATE TABLE IF NOT EXISTS product_image_cache(cache_key text PRIMARY KEY,result jsonb,expires timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS product_image_gate(provider text PRIMARY KEY,next_at timestamptz NOT NULL);
`;
const sizePattern=/\b(\d+(?:\.\d+)?)\s*(kilograms?|kgs?|grams?|gms?|millilitres?|milliliters?|ml|litres?|liters?|ltr?s?|kg|mg|g|l)\b/gi;
function embeddedSize(s){const m=[...String(s||'').matchAll(sizePattern)].at(-1);if(!m)return '';const units=m[2].toLowerCase();const u=/^kg|^kilo/.test(units)?'kg':/^ml|^milli[l]/.test(units)?'ml':/^mg/.test(units)?'mg':/^l/.test(units)?'l':'g';return packageKey({packageSize:m[1]+u})}
const strippedName=s=>normalize(String(s||'').replace(sizePattern,' '));
export function imageIdentity(p){return {barcode:String(p.barcode||'').replace(/\s/g,''),name:strippedName(p.name),brand:normalize(p.brand),size:packageKey(p)||embeddedSize(p.name),category:normalize(p.category)}}
export const imageKey=p=>'v6:'+masterIdentity(p).key;
const codeKey=v=>/^\d{8,14}$/.test(String(v||''))?String(v).replace(/^0+(?=\d)/,''):'';
const apiHosts=new Set(['world.openfoodfacts.org','world.openbeautyfacts.org','world.openproductsfacts.org','world.openpetfoodfacts.org']);
const commonsHost='commons.wikimedia.org',modernHost='search.openfoodfacts.org';
const genericFiles=new Map([
 [['rice','white rice','raw rice','uncooked rice'],'Rice grains.jpg'],
 [['basmati rice','raw basmati rice'],'Basmati Rice India, raw.jpg'],
 [['salt','table salt'],'Table Salt.jpg'],
 [['wheat flour','atta','whole wheat flour'],'Wheat flour.jpg'],
 [['red lentils','masoor dal'],'Red Lentils.jpg'],
 [['banana','bananas'],'Yellow Bananas on Display.jpg'],
 [['red onion','red onions','onion','onions'],'Red Onions.jpg'],
 [['tomato','tomatoes'],'Tomato vegetable.jpg'],
 [['red apple','apple','apples'],'Picture of Red Apple.jpg'],
 [['potato','potatoes'],'Fresh potatoes.jpg'],
 [['egg','eggs','chicken eggs'],'Chicken Eggs.jpg'],
 [['milk','cow milk','cow s milk'],'Glass of milk.jpg']
].flatMap(([names,file])=>names.map(name=>[name,file])));
const commonsFile=p=>{const i=imageIdentity(p);return !i.brand?genericFiles.get(i.name):undefined};
const plain=s=>String(s||'').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").trim().slice(0,200);
export function commonsPhoto(body,file){
 const page=Object.values(body?.query?.pages||{})[0],ii=page?.imageinfo?.[0],m=ii?.extmetadata||{};
 if(!ii||page.title?.toLowerCase()!==('File:'+file).toLowerCase())return null;
 const artist=plain(m.Artist?.value),license=plain(m.LicenseShortName?.value),licenseUrl=String(m.LicenseUrl?.value||'').replace(/^http:/,'https:');
 try{const url=new URL(ii.thumburl||ii.url),l=new URL(licenseUrl);if(url.protocol!=='https:'||!['upload.wikimedia.org','thumb.wikimedia.org'].includes(url.hostname)||!url.pathname.startsWith('/wikipedia/commons/')||!['image/jpeg','image/png','image/webp'].includes(ii.mime)||l.protocol!=='https:'||l.hostname!=='creativecommons.org'||!/^\/(licenses\/by(?:-sa)?\/|publicdomain\/zero\/)/.test(l.pathname)||!artist||!license)return null;
 return {image:url.href,imageSource:'Wikimedia Commons',imageCreditUrl:'https://'+commonsHost+'/wiki/'+encodeURIComponent('File:'+file),imageMatch:'representative item',imageLicense:license,imageLicenseUrl:licenseUrl,imageArtist:artist};
 }catch{return null}
}
const sourceNames={'world.openfoodfacts.org':'Open Food Facts','world.openbeautyfacts.org':'Open Beauty Facts','world.openproductsfacts.org':'Open Products Facts','world.openpetfoodfacts.org':'Open Pet Food Facts'};
const providerHost=p=>/shampoo|beauty|cosmetic|conditioner|soap|toothpaste|personal care|skin|deodorant/.test(normalize([p.category,p.name].join(' ')))?'world.openbeautyfacts.org':/household|cleaning|detergent|stationery|electronic|home care/.test(normalize(p.category))?'world.openproductsfacts.org':'world.openfoodfacts.org';
export function allowedPhoto(s){try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&['images.openfoodfacts.org','images.openbeautyfacts.org','images.openproductsfacts.org','images.openpetfoodfacts.org','static.openfoodfacts.org','static.openbeautyfacts.org','static.openproductsfacts.org'].includes(u.hostname)&&u.pathname.startsWith('/images/products/')?u.href:''}catch{return ''}}
const photo=p=>allowedPhoto(p.image_front_url)||allowedPhoto(p.selected_images?.front?.display?.en)||allowedPhoto(p.selected_images?.front?.display?.[p.lang])||Object.values(p.selected_images?.front?.display||{}).map(allowedPhoto).find(Boolean)||allowedPhoto(p.image_url)||'';
const names=p=>[p.product_name,p.product_name_en].filter(Boolean).map(strippedName).filter(Boolean);
const words=s=>new Set(normalize(s).split(' ').filter(Boolean));
const contains=(s,t)=>{const w=words(s);return [...words(t)].every(x=>w.has(x))};
function sizeOf(p){return embeddedSize(p.quantity)||packageKey({packageSize:p.quantity||((p.product_quantity&&p.product_quantity_unit)?p.product_quantity+' '+p.product_quantity_unit:'')})||embeddedSize(p.product_name)||embeddedSize(p.product_name_en)}
function nameMatch(product,candidate){
 const i=imageIdentity(product),cSize=sizeOf(candidate),cBrand=normalize(candidate.brands);
 if(!photo(candidate)||!i.name||i.size&&(!cSize||i.size!==cSize))return null;
 const options=String(candidate.brands||'').split(',').map(normalize).filter(Boolean);
 const brand=i.brand||options.find(b=>i.name===b||i.name.startsWith(b+' ')||i.name.endsWith(' '+b))||'';
 // No unrequested brand; preserve words and their order so a similar name cannot become a different product.
 if(!brand||i.brand&&cBrand&&!options.includes(i.brand)||!cBrand&&!names(candidate).some(n=>n===brand||n.startsWith(brand+' ')||n.endsWith(' '+brand)))return null;
 if(!names(candidate).some(n=>qualifiedName(n,brand)===masterIdentity(product).name))return null;
 return {brand,score:(i.size?2:0)};
}
export function selectPhoto(product,candidates,host){
 if(!apiHosts.has(host))return null;
 const unique=new Map();
 for(const p of candidates){const code=codeKey(p.code||p._id),m=nameMatch(product,p);if(code&&m)unique.set(code,{p,m})}
 if(!unique.size)return null;
 if(unique.size>1)return null;
 const identity=imageIdentity(product),ranked=[...unique.values()].sort((a,b)=>b.m.score-a.m.score);
 const {p,m}=ranked[0],code=String(p.code||p._id||'');
 // Same exact product name is the deciding factor. A different catalogue barcode is not an error.
 // An unknown brand or package is explicitly labelled representative, never an exact packaging claim.
 const match=identity.size?'exact product name and size':'exact product name';
 return {image:photo(p),imageSource:sourceNames[host],imageCreditUrl:'https://'+host+'/product/'+encodeURIComponent(code),imageMatch:match,imageLicense:'CC BY-SA',imageLicenseUrl:'https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/tutorials/license-be-on-the-legal-side/',imageCatalogCode:code};
}
// Similar catalogue names are review-only: require the same stated brand and known pack size.
export function selectReviewPhoto(product,candidates,host){
 if(!apiHosts.has(host))return null;
 const i=imageIdentity(product);if(!i.brand||!i.size)return null;
 const tokens=words([i.name,product.aliases||'',product.keywords||''].join(' '));
 for(const b of words(i.brand))tokens.delete(b);
 if(!tokens.size)return null;
 const ranked=[];
 for(const p of candidates){
  const brands=String(p.brands||'').split(',').map(normalize),code=codeKey(p.code||p._id);
  if(!code||!photo(p)||!brands.includes(i.brand)||sizeOf(p)!==i.size)continue;
  const name=names(p)[0]||'',c=words(name);for(const b of words(i.brand))c.delete(b);
  const overlap=[...c].filter(w=>tokens.has(w)).length;
  if(!overlap)continue;
  ranked.push({p,name,code,score:overlap/Math.max(1,c.size)});
 }
 ranked.sort((a,b)=>b.score-a.score||a.code.localeCompare(b.code));const best=ranked[0];
 if(!best)return null;
 return {image:photo(best.p),imageSource:sourceNames[host],imageCreditUrl:'https://'+host+'/product/'+encodeURIComponent(best.code),imageMatch:'candidate — review required',imageLicense:'CC BY-SA',imageLicenseUrl:'https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/tutorials/license-be-on-the-legal-side/',imageCatalogCode:best.code,reviewOnly:true,candidateName:best.name,candidateBrand:String(best.p.brands||''),candidateSize:String(best.p.quantity||'')};
}
// Preserve manual photos, keep auto attribution only if the current product and image still match.
export function reconcileImage(next,previous,request){
 const result={...next};
 if(request?.resetImage){result.image='';return result}
 const unchanged=previous&&!request?.imageEdited&&(!next.image||previous.image===next.image);
 if(unchanged){if(previous.imageSource&&imageKey(previous)!==imageKey(next))result.image='';else {result.image=previous.image||'';for(const key of ['imageSource','imageCreditUrl','imageMatch','imageLicense','imageCatalogCode','imageArtist','imageLicenseUrl','imageLibraryId'])if(previous[key])result[key]=previous[key]}}
 return result
}
class RetryError extends Error{constructor(message,minutes=15){super(message);this.minutes=minutes}}
const headers={'User-Agent':'MartItemFinder/1.0 (https://martitemfinder-production.up.railway.app/)','Accept':'application/json'};
const fields='code,product_name,product_name_en,generic_name,brands,quantity,product_quantity,product_quantity_unit,image_front_url,image_url,selected_images,lang';
async function getJson(url,db,request=fetch,depth=0){
 if(depth>2)throw new RetryError('Image source redirect unavailable');
 const u=new URL(url);if((!apiHosts.has(u.hostname)&&u.hostname!==commonsHost&&u.hostname!==modernHost)||u.protocol!=='https:')throw new RetryError('Unexpected catalogue host');
 // A shared gate survives restarts and is protected by the worker advisory lock.
 const family=u.hostname===commonsHost?'commons':'openfacts';
 const gate=(await db.query("SELECT GREATEST(0,extract(epoch FROM next_at-now())*1000)::int AS ms FROM product_image_gate WHERE provider IN ($1,$2) ORDER BY next_at DESC LIMIT 1",[u.hostname,family])).rows[0]?.ms||0;
 if(gate>12000)throw new RetryError('Image source is temporarily rate limited',Math.max(1,Math.ceil(gate/60000)));
 if(gate>0)await new Promise(r=>setTimeout(r,gate));
 await db.query("INSERT INTO product_image_gate VALUES($1,now()+interval '7 seconds'),($2,now()+interval '7 seconds') ON CONFLICT(provider) DO UPDATE SET next_at=EXCLUDED.next_at",[u.hostname,family]);
 let response;try{response=await request(u.href,{headers,signal:AbortSignal.timeout(9000),redirect:'manual'})}catch{throw new RetryError('Image source unavailable: '+u.hostname)}
 if([301,302,307,308].includes(response.status)){const to=new URL(response.headers.get('location')||'',u);if(to.href===u.href||!(apiHosts.has(to.hostname)&&apiHosts.has(u.hostname)||to.hostname===commonsHost&&u.hostname===commonsHost||to.hostname===modernHost&&u.hostname===modernHost)||to.protocol!=='https:')throw new RetryError('Image source redirect unavailable');return getJson(to.href,db,request,depth+1)}
 if([429,403,503].includes(response.status)){const seconds=Math.min(86400,Math.max(300,Number(response.headers.get('retry-after'))||900));await db.query("UPDATE product_image_gate SET next_at=now()+$2*interval '1 second' WHERE provider IN ($1,$3)",[u.hostname,seconds,family]);throw new RetryError('Image source HTTP '+response.status+': '+u.hostname,Math.ceil(seconds/60))}
 if(response.status===404)return {host:u.hostname,body:{}};
 if(!response.ok)throw new RetryError('Image source returned HTTP '+response.status+': '+u.hostname);
 try{return {host:u.hostname,body:await response.json()}}catch{throw new RetryError('Image catalogue response unreadable')}
}
async function searchCommons(p,db,request){
 const i=imageIdentity(p),query=[...new Set((i.brand+' '+i.name).trim().split(/\s+/))].join(' ');
 if(!query)return null;
 const u=new URL('https://'+commonsHost+'/w/api.php');
 u.search=new URLSearchParams({action:'query',format:'json',generator:'search',gsrsearch:query+' filetype:bitmap',gsrnamespace:'6',gsrlimit:'5',prop:'imageinfo',iiprop:'url|mime|extmetadata',iiurlwidth:'500',iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl'});
 const {body}=await getJson(u,db,request);
 const required=words(query);
 for(const page of Object.values(body?.query?.pages||{})){
  const file=String(page.title||'').replace(/^File:/,'');if(!file)continue;
  const stem=file.replace(/\.[^.]+$/,''),title=strippedName(stem),titleWords=words(title),size=embeddedSize(stem);
  if(i.size&&size&&i.size!==size||/\b(logo|advertisement|sign|recipe|shop|store|shelf|factory|map|poster|icon|illustration|label|ingredient|ingredients|nutrition|back)\b/.test(title))continue;
  if(![...required].every(w=>titleWords.has(w)))continue;
  const extra=[...titleWords].filter(w=>!required.has(w));
  if(extra.some(w=>!['photo','picture','image','front','pack','packet','package','packaging','product','bottle','box','bag','can','jar','of','the','a'].includes(w)&&!/^\d+$/.test(w)))continue;
  if(title.split(' ').filter(w=>required.has(w)).join(' ')!==query)continue;
  const match=commonsPhoto({query:{pages:{one:page}}},file);if(match)return match
 }
 return null
}
// Yield candidates lazily: a wrong first result does not stop later catalogues.
export async function* lookupPhotoCandidates(p,db,request=fetch){
 const identity=imageIdentity(p),host=providerHost(p),file=commonsFile(p);
 let error=null,seen=new Set(),modernFailed=false;
 const unique=rows=>rows.filter(r=>r&&!seen.has(r.image)&&(seen.add(r.image),true));
 if(file)try{const u=new URL('https://'+commonsHost+'/w/api.php');u.search=new URLSearchParams({action:'query',format:'json',prop:'imageinfo',titles:'File:'+file,iiprop:'url|mime|extmetadata',iiurlwidth:'500',iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl'});const {body}=await getJson(u,db,request);const match=commonsPhoto(body,file);if(match)yield {...match,curatedGeneric:true}}catch(e){error=e}
 if(!identity.name)return;
 const query=[...new Set((identity.brand+' '+identity.name).trim().split(/\s+/))].join(' ').slice(0,240);
 function matches(candidates,actual){
  const exact=selectPhoto(p,candidates,actual);
  const review=selectReviewPhoto(p,candidates,actual);
  // If an identity is ambiguous, each independently matching candidate still needs a visual check.
  const individual=identity.size?candidates.filter(c=>nameMatch(p,c)).slice(0,3).map(c=>selectPhoto(p,[c],actual)):[];
  return unique([exact,...individual,review]);
 }
 if(host==='world.openfoodfacts.org')try{
   const modern=new URL('https://'+modernHost+'/search');modern.search=new URLSearchParams({q:query,langs:'en',page:'1',page_size:'30',fields});
   const {body}=await getJson(modern,db,request);
   const hits=Array.isArray(body.hits)?body.hits:Array.isArray(body.products)?body.products:[];
   for(const match of matches(hits.map(h=>h._source||h),host))yield match;
 }catch(e){error=e;modernFailed=true}
 if(!modernFailed)try{
  const legacy=new URL('https://'+host+'/cgi/search.pl');legacy.search=new URLSearchParams({search_terms:query,search_simple:'1',action:'process',json:'1',page_size:'30',fields});
  const {host:actual,body}=await getJson(legacy,db,request);
  for(const match of matches(Array.isArray(body.products)?body.products:[],actual))yield match;
 }catch(e){error=error||e}
 try{const alternative=await searchCommons(p,db,request);for(const match of unique([alternative]))yield match}catch(e){error=error||e}
 if(error)throw error;
}
export async function lookupPhoto(p,db,request=fetch){
 for await(const candidate of lookupPhotoCandidates(p,db,request))return candidate;
 return null;
}
export async function queueProductImage(db,id,p,force=false){
 if(p.image){await db.query('DELETE FROM product_image_jobs WHERE product_id=$1',[id]);return}
 const key=imageKey(p);
 if(force)await db.query('DELETE FROM product_image_cache WHERE cache_key=$1 AND result IS NULL',[key]);
 await db.query("INSERT INTO product_image_jobs(product_id,cache_key,status) VALUES($1,$2,'pending') ON CONFLICT(product_id) DO UPDATE SET cache_key=EXCLUDED.cache_key,status='pending',attempts=0,retry_at=now(),updated_at=now() WHERE product_image_jobs.cache_key<>EXCLUDED.cache_key OR $3",[id,key,force])
}
export async function processImageJob(pool,{lookup=lookupPhoto,cacheAsset=lookup===lookupPhoto?fetchAutomaticPhoto:cacheAutoAsset,pipeline=automaticPhotoPipeline,extraSearch=lookup===lookupPhoto?searchOpenverse:null}={}){
 const db=await pool.connect();let locked=false;
 try{
  locked=(await db.query('SELECT pg_try_advisory_lock(72418039) AS ok')).rows[0]?.ok;if(!locked)return false;
  const row=(await db.query("SELECT p.id,p.data,j.status,j.attempts FROM products p JOIN stores s ON s.id=p.store_id JOIN users u ON u.id=s.owner_id LEFT JOIN product_image_jobs j ON j.product_id=p.id WHERE COALESCE(p.data->>'image','')='' AND s.demo=false AND u.partner_access=true AND (j.product_id IS NULL OR j.retry_at<=now() OR j.cache_key NOT LIKE 'v6:%') ORDER BY j.retry_at NULLS FIRST,p.id LIMIT 1")).rows[0];if(!row)return false;
  const key=imageKey(row.data);let result,asset=null;
  try{
   result=await findMasterPhoto(db,row.data);
   if(!result){
    const cached=(await db.query('SELECT result FROM product_image_cache WHERE cache_key=$1 AND expires>now()',[key])).rows[0];
    if(!cached||cached.result){
     let lookupError=null,downloadError=false,attempts=0;const seen=new Set();
     async function evaluate(candidate){
      if(!candidate||seen.has(candidate.image)||attempts>=6)return false;
      seen.add(candidate.image);attempts++;
      const bytes=await cacheAsset(candidate.image);if(!bytes){downloadError=true;return false}
      const next=await pipeline(db,row.data,candidate,bytes);
      if(!next?.result||next.result.reviewOnly)return false;
      ({result,asset}=next);return true;
     }
     // Save only validated candidates; external source URLs never become the displayed asset.
     try{
      if(cached?.result)await evaluate(cached.result);
      if(!result){
       if(lookup===lookupPhoto){for await(const candidate of lookupPhotoCandidates(row.data,db)){if(await evaluate(candidate)||attempts>=4)break}}
       else await evaluate(await lookup(row.data,db));
      }
     }catch(e){lookupError=e}
     if(!result&&extraSearch&&!(lookupError?.message||'').startsWith('Photo verification')){
      try{for(const candidate of await extraSearch(row.data,{db})){if(await evaluate(candidate)||attempts>=6)break}}catch(e){lookupError=lookupError||e}
     }
     if(!result&&lookupError)throw lookupError;
     if(!result&&downloadError)throw new RetryError('Catalogue photograph unavailable for download',30);
     if(!result)await db.query("INSERT INTO product_image_cache VALUES($1,NULL,now()+interval '1 day') ON CONFLICT(cache_key) DO UPDATE SET result=NULL,expires=EXCLUDED.expires",[key]);
    }
   }
  }catch(e){const minutes=e.minutes||15;console.info('Product photo retry:',e.message);await db.query("INSERT INTO product_image_jobs(product_id,cache_key,status,attempts,retry_at) VALUES($1,$2,'retry',1,now()+$3*interval '1 minute') ON CONFLICT(product_id) DO UPDATE SET cache_key=EXCLUDED.cache_key,status='retry',attempts=product_image_jobs.attempts+1,retry_at=EXCLUDED.retry_at,updated_at=now() WHERE product_image_jobs.cache_key=$2 OR product_image_jobs.cache_key NOT LIKE 'v6:%'",[row.id,key,minutes]);return true}
  await db.query('BEGIN');try{const live=(await db.query('SELECT data FROM products WHERE id=$1 FOR UPDATE',[row.id])).rows[0];if(live&&!live.data.image&&imageKey(live.data)===key){
   if(result&&!result.reviewOnly){const linked=result.imageLibraryId?result:await upsertMasterPhoto(db,live.data,asset,result);if(linked){await db.query('UPDATE products SET data=data||$1::jsonb WHERE id=$2',[JSON.stringify({...linked,...productPhotoKeys(live.data)}),row.id]);await attachMissingMaster(db,live.data,linked);console.info('Product photo saved to shared catalogue');result=linked}else result=null}
   await db.query("INSERT INTO product_image_jobs(product_id,cache_key,status,attempts,retry_at) VALUES($1,$2,$3,1,now()+interval '1 day') ON CONFLICT(product_id) DO UPDATE SET cache_key=EXCLUDED.cache_key,status=EXCLUDED.status,retry_at=EXCLUDED.retry_at,updated_at=now()",[row.id,key,result?'matched':'not_found']);
   await db.query("INSERT INTO product_image_jobs(product_id,cache_key,status,attempts,retry_at) SELECT p.id,$1,$2,1,now()+interval '1 day' FROM products p JOIN stores s ON s.id=p.store_id JOIN users u ON u.id=s.owner_id WHERE p.id<>$3 AND p.data->>'photoKey'=$4 AND COALESCE(p.data->>'image','')='' AND s.demo=false AND u.partner_access=true ON CONFLICT(product_id) DO UPDATE SET cache_key=EXCLUDED.cache_key,status=EXCLUDED.status,retry_at=EXCLUDED.retry_at,updated_at=now()",[key,result?'matched':'not_found',row.id,masterIdentity(live.data).key])
  }await db.query('COMMIT')}catch(e){await db.query('ROLLBACK');throw e}
  return true;
 }finally{if(locked)await db.query('SELECT pg_advisory_unlock(72418039)').catch(()=>{});db.release()}
}
export function startImageWorker(pool){let running=false;const tick=async()=>{if(running)return;running=true;try{await processImageJob(pool)}catch(e){console.warn('Product image worker:',e.message)}finally{running=false}};const timer=setInterval(tick,8000);timer.unref();setTimeout(tick,2500).unref()}
