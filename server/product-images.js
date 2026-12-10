import crypto from 'node:crypto';
import {normalize,packageKey} from './catalog.js';
export const imageSchema=`
CREATE TABLE IF NOT EXISTS product_image_jobs(product_id text PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,cache_key text NOT NULL,status text NOT NULL,attempts integer NOT NULL DEFAULT 0,retry_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS product_image_jobs_retry ON product_image_jobs(retry_at);
CREATE TABLE IF NOT EXISTS product_image_cache(cache_key text PRIMARY KEY,result jsonb,expires timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS product_image_gate(provider text PRIMARY KEY,next_at timestamptz NOT NULL);
`;
const h=x=>crypto.createHash('sha256').update(x).digest('hex');
export function imageIdentity(p){return {barcode:String(p.barcode||'').replace(/\s/g,''),name:normalize(p.name),brand:normalize(p.brand),size:packageKey(p),category:normalize(p.category)}}
export const imageKey=p=>h(JSON.stringify(imageIdentity(p)));
const codeKey=v=>/^\d{8,14}$/.test(String(v||''))?String(v).replace(/^0+(?=\d)/,''):'';
const apiHosts=new Set(['world.openfoodfacts.org','world.openbeautyfacts.org','world.openproductsfacts.org','world.openpetfoodfacts.org']);
const sourceNames={'world.openfoodfacts.org':'Open Food Facts','world.openbeautyfacts.org':'Open Beauty Facts','world.openproductsfacts.org':'Open Products Facts','world.openpetfoodfacts.org':'Open Pet Food Facts'};
const providerHost=p=>/shampoo|beauty|cosmetic|conditioner|soap|toothpaste|personal care|skin|deodorant/.test(normalize([p.category,p.name].join(' ')))?'world.openbeautyfacts.org':/household|cleaning|detergent|stationery|electronic|home care/.test(normalize(p.category))?'world.openproductsfacts.org':'world.openfoodfacts.org';
export function allowedPhoto(s){try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&['images.openfoodfacts.org','images.openbeautyfacts.org','images.openproductsfacts.org','images.openpetfoodfacts.org','static.openfoodfacts.org','static.openbeautyfacts.org','static.openproductsfacts.org'].includes(u.hostname)&&u.pathname.startsWith('/images/products/')?u.href:''}catch{return ''}}
const photo=p=>allowedPhoto(p.image_front_url)||allowedPhoto(p.selected_images?.front?.display?.en)||allowedPhoto(p.selected_images?.front?.display?.[p.lang])||Object.values(p.selected_images?.front?.display||{}).map(allowedPhoto).find(Boolean)||allowedPhoto(p.image_url)||'';
const names=p=>[p.product_name,p.product_name_en,p.generic_name].filter(Boolean).map(normalize);
const words=s=>new Set(normalize(s).split(' ').filter(Boolean));
const contains=(s,t)=>{const w=words(s);return [...words(t)].every(x=>w.has(x))};
function sizeOf(p){return packageKey({packageSize:p.quantity||((p.product_quantity&&p.product_quantity_unit)?p.product_quantity+' '+p.product_quantity_unit:'')})}
function matchesIdentity(product,candidate,byBarcode){
 const i=imageIdentity(product),n=names(candidate),cBrand=normalize(candidate.brands),cSize=sizeOf(candidate),name=n.join(' ');
 if(!photo(candidate)||!name)return false;
 // Exact barcode is authoritative, but explicit known brand/pack conflicts are not.
 if(i.brand&&cBrand&&!contains(cBrand,i.brand)&&!contains(name,i.brand))return false;
 if(i.size&&cSize&&i.size!==cSize)return false;
 if(codeKey(i.barcode)&&codeKey(i.barcode)!==codeKey(candidate.code||candidate._id))return false;
 if(byBarcode)return !!codeKey(i.barcode);
 // Name-only guesses are deliberately conservative: require brand AND package size.
 if(!i.brand||!i.size||!cSize||i.size!==cSize||!cBrand&&!contains(name,i.brand))return false;
 return n.some(x=>contains(x+' '+cBrand,i.name)&&contains(i.name+' '+i.brand,x));
}
export function selectPhoto(product,candidates,host,byBarcode=false){
 if(!apiHosts.has(host))return null;
 const valid=candidates.filter(p=>matchesIdentity(product,p,byBarcode));
 const unique=new Map(valid.map(p=>[codeKey(p.code||p._id)||photo(p),p]));
 if(unique.size!==1)return null;
 const p=[...unique.values()][0],code=String(p.code||p._id||'');
 if(!codeKey(code))return null;
 return {image:photo(p),imageSource:sourceNames[host],imageCreditUrl:'https://'+host+'/product/'+encodeURIComponent(code),imageMatch:byBarcode?'barcode':'name, brand & size',imageLicense:'CC BY-SA',imageCatalogCode:code};
}
// Preserve manual photos, keep auto attribution only if the current product and image still match.
export function reconcileImage(next,previous,request){
 const result={...next};
 if(request?.resetImage){result.image='';return result}
 const unchanged=previous&&!request?.imageEdited&&(!next.image||previous.image===next.image);
 if(unchanged){if(previous.imageSource&&imageKey(previous)!==imageKey(next))result.image='';else {result.image=previous.image||'';for(const key of ['imageSource','imageCreditUrl','imageMatch','imageLicense','imageCatalogCode'])if(previous[key])result[key]=previous[key]}}
 return result
}
class RetryError extends Error{constructor(message,minutes=15){super(message);this.minutes=minutes}}
const headers={'User-Agent':'MartItemFinder/1.0 (https://martitemfinder-production.up.railway.app/)','Accept':'application/json'};
const fields='code,product_name,product_name_en,generic_name,brands,quantity,product_quantity,product_quantity_unit,image_front_url,image_url,selected_images,lang';
async function getJson(url,db,request=fetch,depth=0){
 if(depth>2)throw new RetryError('Image source redirect unavailable');
 const u=new URL(url);if(!apiHosts.has(u.hostname)||u.protocol!=='https:')throw new RetryError('Unexpected catalogue host');
 // A shared gate survives restarts and is protected by the worker advisory lock.
 const gate=(await db.query("SELECT GREATEST(0,extract(epoch FROM next_at-now())*1000)::int AS ms FROM product_image_gate WHERE provider IN ($1,'openfacts') ORDER BY next_at DESC LIMIT 1",[u.hostname])).rows[0]?.ms||0;
 if(gate>12000)throw new RetryError('Image source is temporarily rate limited',Math.max(1,Math.ceil(gate/60000)));
 if(gate>0)await new Promise(r=>setTimeout(r,gate));
 await db.query("INSERT INTO product_image_gate VALUES($1,now()+interval '7 seconds'),('openfacts',now()+interval '7 seconds') ON CONFLICT(provider) DO UPDATE SET next_at=EXCLUDED.next_at",[u.hostname]);
 let response;try{response=await request(u.href,{headers,signal:AbortSignal.timeout(9000),redirect:'manual'})}catch{throw new RetryError('Image source unavailable')}
 if([301,302,307,308].includes(response.status)){const to=new URL(response.headers.get('location')||'',u);if(to.hostname===u.hostname||!apiHosts.has(to.hostname)||to.protocol!=='https:')throw new RetryError('Image source redirect unavailable');return getJson(to.href,db,request,depth+1)}
 if(response.status===429||response.status===403){const seconds=Math.min(86400,Math.max(300,Number(response.headers.get('retry-after'))||900));await db.query("UPDATE product_image_gate SET next_at=now()+$2*interval '1 second' WHERE provider=$1",[u.hostname,seconds]);throw new RetryError('Image source rate limited',Math.ceil(seconds/60))}
 if(response.status===404)return {host:u.hostname,body:{}};
 if(!response.ok)throw new RetryError('Image source returned HTTP '+response.status);
 try{return {host:u.hostname,body:await response.json()}}catch{throw new RetryError('Image catalogue response unreadable')}
}
export async function lookupPhoto(p,db,request=fetch){
 const identity=imageIdentity(p),host=providerHost(p),barcode=identity.barcode;
 if(codeKey(barcode)){
  const u=new URL('https://'+host+'/api/v3/product/'+encodeURIComponent(barcode));u.search=new URLSearchParams({product_type:'all',fields,cc:'in',lc:'en'});
  const {host:actual,body}=await getJson(u,db,request);
  if(body.product){const match=selectPhoto(p,[{...body.product,code:body.product.code||body.code||barcode}],actual,true);if(match)return match}
 }
 if(!identity.name||!identity.brand||!identity.size)return null;
 const u=new URL('https://'+host+'/cgi/search.pl');u.search=new URLSearchParams({search_terms:[p.brand,p.name,p.packageSize].join(' ').slice(0,240),search_simple:'1',action:'process',json:'1',page_size:'12',fields});
 const {host:actual,body}=await getJson(u,db,request);return selectPhoto(p,Array.isArray(body.products)?body.products:[],actual,false)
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
  const row=(await db.query("SELECT p.id,p.data,j.status,j.attempts FROM products p JOIN stores s ON s.id=p.store_id JOIN users u ON u.id=s.owner_id LEFT JOIN product_image_jobs j ON j.product_id=p.id WHERE COALESCE(p.data->>'image','')='' AND s.demo=false AND u.partner_access=true AND (j.product_id IS NULL OR j.retry_at<=now()) ORDER BY j.retry_at NULLS FIRST,p.id LIMIT 1")).rows[0];if(!row)return false;
  const key=imageKey(row.data),cached=(await db.query('SELECT result FROM product_image_cache WHERE cache_key=$1 AND expires>now()',[key])).rows[0];let result;
  try{
   result=cached?cached.result:await lookup(row.data,db);
   if(!cached)await db.query("INSERT INTO product_image_cache VALUES($1,$2,now()+$3*interval '1 day') ON CONFLICT(cache_key) DO UPDATE SET result=EXCLUDED.result,expires=EXCLUDED.expires",[key,result?JSON.stringify(result):null,result?180:7]);
  }catch(e){const minutes=e.minutes||15;await db.query("INSERT INTO product_image_jobs(product_id,cache_key,status,attempts,retry_at) VALUES($1,$2,'retry',1,now()+$3*interval '1 minute') ON CONFLICT(product_id) DO UPDATE SET status='retry',attempts=product_image_jobs.attempts+1,retry_at=EXCLUDED.retry_at,updated_at=now() WHERE product_image_jobs.cache_key=$2",[row.id,key,minutes]);return true}
  await db.query('BEGIN');try{const live=(await db.query('SELECT data FROM products WHERE id=$1 FOR UPDATE',[row.id])).rows[0];if(live&&!live.data.image&&imageKey(live.data)===key){if(result)await db.query('UPDATE products SET data=data||$1::jsonb WHERE id=$2',[JSON.stringify(result),row.id]);await db.query("INSERT INTO product_image_jobs(product_id,cache_key,status,attempts,retry_at) VALUES($1,$2,$3,1,now()+interval '7 days') ON CONFLICT(product_id) DO UPDATE SET cache_key=EXCLUDED.cache_key,status=EXCLUDED.status,retry_at=EXCLUDED.retry_at,updated_at=now()",[row.id,key,result?'matched':'not_found'])}await db.query('COMMIT')}catch(e){await db.query('ROLLBACK');throw e}
  return true;
 }finally{if(locked)await db.query('SELECT pg_advisory_unlock(72418039)').catch(()=>{});db.release()}
}
export function startImageWorker(pool){let running=false;const tick=async()=>{if(running)return;running=true;try{await processImageJob(pool)}catch(e){console.warn('Product image worker:',e.message)}finally{running=false}};const timer=setInterval(tick,8000);timer.unref();setTimeout(tick,2500).unref()}
