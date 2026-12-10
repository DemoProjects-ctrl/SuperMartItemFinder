import crypto from 'node:crypto';
import {normalize,packageKey} from './catalog.js';
export const imageSchema=`
CREATE TABLE IF NOT EXISTS product_image_jobs(product_id text PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,cache_key text NOT NULL,status text NOT NULL,attempts integer NOT NULL DEFAULT 0,retry_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS product_image_jobs_retry ON product_image_jobs(retry_at);
CREATE TABLE IF NOT EXISTS product_image_cache(cache_key text PRIMARY KEY,result jsonb,expires timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS product_image_gate(provider text PRIMARY KEY,next_at timestamptz NOT NULL);
`;
const h=x=>crypto.createHash('sha256').update(x).digest('hex');
const sizePattern=/\b(\d+(?:\.\d+)?)\s*(kilograms?|kgs?|grams?|gms?|millilitres?|milliliters?|ml|litres?|liters?|ltr?s?|kg|mg|g|l)\b/gi;
function embeddedSize(s){const m=[...String(s||'').matchAll(sizePattern)].at(-1);if(!m)return '';const units=m[2].toLowerCase();const u=/^kg|^kilo/.test(units)?'kg':/^ml|^milli[l]/.test(units)?'ml':/^mg/.test(units)?'mg':/^l/.test(units)?'l':'g';return packageKey({packageSize:m[1]+u})}
const strippedName=s=>normalize(String(s||'').replace(sizePattern,' '));
export function imageIdentity(p){return {barcode:String(p.barcode||'').replace(/\s/g,''),name:strippedName(p.name),brand:normalize(p.brand),size:packageKey(p)||embeddedSize(p.name),category:normalize(p.category)}}
export const imageKey=p=>'v3:'+h(JSON.stringify(imageIdentity(p)));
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
 try{const url=new URL(ii.thumburl||ii.url),l=new URL(licenseUrl);if(url.protocol!=='https:'||url.hostname!=='upload.wikimedia.org'||!url.pathname.startsWith('/wikipedia/commons/')||!['image/jpeg','image/png','image/webp'].includes(ii.mime)||l.protocol!=='https:'||l.hostname!=='creativecommons.org'||!/^\/(licenses\/by(?:-sa)?\/|publicdomain\/zero\/)/.test(l.pathname)||!artist||!license)return null;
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
 const i=imageIdentity(product),n=names(candidate),cBrand=normalize(candidate.brands),cSize=sizeOf(candidate),name=n.join(' ');
 if(!photo(candidate)||!name||!i.name)return null;
 if(i.brand&&cBrand&&!contains(cBrand,i.brand)&&!contains(name,i.brand))return null;
 if(i.size&&cSize&&i.size!==cSize)return null;
 const brandOptions=String(candidate.brands||'').split(',').map(normalize).filter(Boolean);
 const brand=i.brand||brandOptions.find(b=>contains(i.name,b))||'';
 // Require an exact normalized product name (word order is unimportant). Brand may be in the name or a separate column.
 const exact=n.some(x=>contains(x+' '+brand,i.name)&&contains(i.name+' '+brand,x));
 if(!exact)return null;
 if(i.brand&&!cBrand&&!contains(name,i.brand))return null;
 if(i.size&&!cSize)return null;
 const sameCode=!!codeKey(i.barcode)&&codeKey(i.barcode)===codeKey(candidate.code||candidate._id);
 return {brand,score:(brand?4:0)+(i.size&&cSize?2:0)+(sameCode?1:0),sameCode};
}
export function selectPhoto(product,candidates,host,byBarcode=false){
 if(!apiHosts.has(host))return null;
 const unique=new Map();
 for(const p of candidates){const code=codeKey(p.code||p._id),m=nameMatch(product,p);if(code&&m&&(!byBarcode||m.sameCode))unique.set(code,{p,m})}
 if(!unique.size)return null;
 const identity=imageIdentity(product),ranked=[...unique.values()].sort((a,b)=>b.m.score-a.m.score);
 const {p,m}=ranked[0],code=String(p.code||p._id||'');
 // Same exact product name is the deciding factor. A different catalogue barcode is not an error.
 // An unknown brand or package is explicitly labelled representative, never an exact packaging claim.
 const match=!m.brand?'representative item':!identity.size?'representative pack':m.sameCode?'name & barcode':codeKey(identity.barcode)?'name match (barcode differs)':identity.brand?'name, brand & size':'name with embedded brand & size';
 return {image:photo(p),imageSource:sourceNames[host],imageCreditUrl:'https://'+host+'/product/'+encodeURIComponent(code),imageMatch:match,imageLicense:'CC BY-SA',imageCatalogCode:code};
}
// Preserve manual photos, keep auto attribution only if the current product and image still match.
export function reconcileImage(next,previous,request){
 const result={...next};
 if(request?.resetImage){result.image='';return result}
 const unchanged=previous&&!request?.imageEdited&&(!next.image||previous.image===next.image);
 if(unchanged){if(previous.imageSource&&imageKey(previous)!==imageKey(next))result.image='';else {result.image=previous.image||'';for(const key of ['imageSource','imageCreditUrl','imageMatch','imageLicense','imageCatalogCode','imageArtist','imageLicenseUrl'])if(previous[key])result[key]=previous[key]}}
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
  const match=commonsPhoto({query:{pages:{one:page}}},file);if(match)return match
 }
 return null
}
export async function lookupPhoto(p,db,request=fetch){
 const identity=imageIdentity(p),host=providerHost(p),barcode=identity.barcode;
 const file=commonsFile(p);
 if(file)try{const u=new URL('https://'+commonsHost+'/w/api.php');u.search=new URLSearchParams({action:'query',format:'json',prop:'imageinfo',titles:'File:'+file,iiprop:'url|mime|extmetadata',iiurlwidth:'500',iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl'});const {body}=await getJson(u,db,request);const match=commonsPhoto(body,file);if(match)return match}catch{}
 if(!identity.name)return null;
 let error=null;
 const query=[...new Set((identity.brand+' '+identity.name).trim().split(/\s+/))].join(' ').slice(0,240);
 try{
  // The modern official text-search service replaces legacy CGI for food. If unsupported or no result, use legacy search.
  if(host==='world.openfoodfacts.org'){
   const modern=new URL('https://'+modernHost+'/search');modern.search=new URLSearchParams({q:query,langs:'en',page:'1',page_size:'30',fields});
   const {body}=await getJson(modern,db,request);
   const hits=Array.isArray(body.hits)?body.hits:Array.isArray(body.products)?body.products:[];
   const match=selectPhoto(p,hits.map(h=>h._source||h),host,false);if(match)return match;
  }
  const legacy=new URL('https://'+host+'/cgi/search.pl');legacy.search=new URLSearchParams({search_terms:query,search_simple:'1',action:'process',json:'1',page_size:'30',fields});
  const {host:actual,body}=await getJson(legacy,db,request);
  const match=selectPhoto(p,Array.isArray(body.products)?body.products:[],actual,false);if(match)return match;
  // Barcode is only a fallback. Its catalogue product must still match the entered name.
  if(codeKey(barcode)){
   const u=new URL('https://'+host+'/api/v3/product/'+encodeURIComponent(barcode));u.search=new URLSearchParams({product_type:'all',fields,cc:'in',lc:'en'});
   const {host:actual,body}=await getJson(u,db,request);
   if(body.product){const candidate={...body.product,code:body.product.code||body.code||barcode};const match=selectPhoto(p,[candidate],actual,true);if(match)return match;
    if(!photo(candidate)){const legacy=new URL('https://'+actual+'/api/v2/product/'+encodeURIComponent(barcode));legacy.search=new URLSearchParams({fields});const v2=await getJson(legacy,db,request);if(v2.body.product){const match=selectPhoto(p,[{...v2.body.product,code:v2.body.product.code||barcode}],v2.host,true);if(match)return match}}
   }
  }
 }catch(e){error=e}
 // Independent open-licensed photo source, not a workaround against Open Facts rate limits.
 try{const alternative=await searchCommons(p,db,request);if(alternative)return alternative}catch(e){error=error||e}
 if(error)throw error;
 return null
}
export async function queueProductImage(db,id,p,force=false){
 if(p.image){await db.query('DELETE FROM product_image_jobs WHERE product_id=$1',[id]);return}
 const key=imageKey(p);
 if(force)await db.query('DELETE FROM product_image_cache WHERE cache_key=$1 AND result IS NULL',[key]);
 await db.query("INSERT INTO product_image_jobs(product_id,cache_key,status) VALUES($1,$2,'pending') ON CONFLICT(product_id) DO UPDATE SET cache_key=EXCLUDED.cache_key,status='pending',attempts=0,retry_at=now(),updated_at=now() WHERE product_image_jobs.cache_key<>EXCLUDED.cache_key OR $3",[id,key,force])
}
export async function processImageJob(pool,{lookup=lookupPhoto}={}){
 const db=await pool.connect();let locked=false;
 try{
  locked=(await db.query('SELECT pg_try_advisory_lock(72418039) AS ok')).rows[0]?.ok;if(!locked)return false;
  const row=(await db.query("SELECT p.id,p.data,j.status,j.attempts FROM products p JOIN stores s ON s.id=p.store_id JOIN users u ON u.id=s.owner_id LEFT JOIN product_image_jobs j ON j.product_id=p.id WHERE COALESCE(p.data->>'image','')='' AND s.demo=false AND u.partner_access=true AND (j.product_id IS NULL OR j.retry_at<=now() OR j.cache_key NOT LIKE 'v3:%') ORDER BY j.retry_at NULLS FIRST,p.id LIMIT 1")).rows[0];if(!row)return false;
  const key=imageKey(row.data),cached=(await db.query('SELECT result FROM product_image_cache WHERE cache_key=$1 AND expires>now()',[key])).rows[0];let result;
  try{
   result=cached?cached.result:await lookup(row.data,db);
   if(!cached)console.info('Product photo lookup:',result?.imageMatch||'no reliable match');
   if(!cached)await db.query("INSERT INTO product_image_cache VALUES($1,$2,now()+$3*interval '1 day') ON CONFLICT(cache_key) DO UPDATE SET result=EXCLUDED.result,expires=EXCLUDED.expires",[key,result?JSON.stringify(result):null,result?180:7]);
  }catch(e){const minutes=e.minutes||15;console.info('Product photo retry:',e.message);await db.query("INSERT INTO product_image_jobs(product_id,cache_key,status,attempts,retry_at) VALUES($1,$2,'retry',1,now()+$3*interval '1 minute') ON CONFLICT(product_id) DO UPDATE SET cache_key=EXCLUDED.cache_key,status='retry',attempts=product_image_jobs.attempts+1,retry_at=EXCLUDED.retry_at,updated_at=now() WHERE product_image_jobs.cache_key=$2 OR product_image_jobs.cache_key NOT LIKE 'v3:%'",[row.id,key,minutes]);return true}
  await db.query('BEGIN');try{const live=(await db.query('SELECT data FROM products WHERE id=$1 FOR UPDATE',[row.id])).rows[0];if(live&&!live.data.image&&imageKey(live.data)===key){if(result)await db.query('UPDATE products SET data=data||$1::jsonb WHERE id=$2',[JSON.stringify(result),row.id]);await db.query("INSERT INTO product_image_jobs(product_id,cache_key,status,attempts,retry_at) VALUES($1,$2,$3,1,now()+interval '7 days') ON CONFLICT(product_id) DO UPDATE SET cache_key=EXCLUDED.cache_key,status=EXCLUDED.status,retry_at=EXCLUDED.retry_at,updated_at=now()",[row.id,key,result?'matched':'not_found'])}await db.query('COMMIT')}catch(e){await db.query('ROLLBACK');throw e}
  return true;
 }finally{if(locked)await db.query('SELECT pg_advisory_unlock(72418039)').catch(()=>{});db.release()}
}
export function startImageWorker(pool){let running=false;const tick=async()=>{if(running)return;running=true;try{await processImageJob(pool)}catch(e){console.warn('Product image worker:',e.message)}finally{running=false}};const timer=setInterval(tick,8000);timer.unref();setTimeout(tick,2500).unref()}
