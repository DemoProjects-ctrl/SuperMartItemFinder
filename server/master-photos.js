import crypto from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {normalize,packageKey} from './catalog.js';

export const masterPhotoSchema=`
CREATE TABLE IF NOT EXISTS master_product_photos(
 id text PRIMARY KEY,match_key text UNIQUE NOT NULL,name_key text NOT NULL,size_key text NOT NULL,
 display_name text NOT NULL,brand text NOT NULL,package_size text NOT NULL,asset text NOT NULL,
 photo jsonb NOT NULL DEFAULT '{}'::jsonb,origin text NOT NULL,updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS master_product_photos_name ON master_product_photos(name_key,size_key);
CREATE INDEX IF NOT EXISTS products_photo_key ON products ((data->>'photoKey'));
CREATE TABLE IF NOT EXISTS legacy_product_photo_review(product_id text PRIMARY KEY,photo jsonb NOT NULL,captured_at timestamptz NOT NULL DEFAULT now());
`;
const sizePattern=/\b(\d+(?:\.\d+)?)\s*(kilograms?|kgs?|grams?|gms?|millilitres?|milliliters?|ml|litres?|liters?|ltr?s?|kg|mg|g|l)\b/gi;
export function photoName(s){return normalize(String(s||'').replace(sizePattern,' '))}
function size(p){
 const m=[...String(p.packageSize||p.name||'').matchAll(sizePattern)].at(-1);
 if(m){const u=m[2].toLowerCase();return packageKey({packageSize:m[1]+(/^kg|^kilo/.test(u)?'kg':/^ml|^milli[l]/.test(u)?'ml':/^mg/.test(u)?'mg':/^l/.test(u)?'l':'g')})}
 return packageKey(p);
}
export function qualifiedName(name,brand){
 const n=photoName(name),b=normalize(brand);
 if(!b||n===b||n.startsWith(b+' '))return n;
 if(n.endsWith(' '+b))return b+' '+n.slice(0,-b.length-1);
 return (b+' '+n).trim()
}
export function masterIdentity(p){
 const name=qualifiedName(p.name,p.brand),pack=size(p);
 return {name,pack,key:crypto.createHash('sha256').update(JSON.stringify([name,pack])).digest('hex')}
}
export const productPhotoKeys=p=>{const i=masterIdentity(p);return {photoKey:i.key,photoNameKey:i.name}};
export const isLibraryPath=v=>/^\/product-photos\/[0-9a-f-]{36}(?:\?v=\d+)?$/.test(String(v||''));
const metaKeys=['imageSource','imageCreditUrl','imageMatch','imageLicense','imageCatalogCode','imageArtist','imageLicenseUrl'];
export function metadata(p){return Object.fromEntries(metaKeys.filter(k=>typeof p?.[k]==='string'&&p[k]).map(k=>[k,p[k].slice(0,1000)]))}
export function linkedPhoto(row){return {...metadata(row.photo),image:'/product-photos/'+row.id+'?v='+Math.floor(new Date(row.updated_at).getTime()/1000),imageLibraryId:row.id,imageSource:row.photo?.imageSource||'Shared product catalogue',imageMatch:row.photo?.imageMatch||'approved master photo'}}
export async function findMasterPhoto(db,p){
 const i=masterIdentity(p);
 const rows=(await db.query("SELECT id,photo,updated_at FROM master_product_photos WHERE (match_key=$1 OR (name_key=$2 AND ($3='' OR (size_key='' AND origin IN ('admin','seed'))))) AND id<>$4 AND asset LIKE 'data:image/%' AND (origin IN ('admin','seed') OR photo->>'imageMatch' IN ('AI-verified reference photograph','AI-generated reference-based rendering','generic product photograph')) ORDER BY (match_key=$1) DESC,(origin='admin') DESC,updated_at DESC LIMIT 2",[i.key,i.name,i.pack,p.photoSkipId||''])).rows;
 if(!rows.length)return null;
 // Prefer exact identity. If no pack specified, never choose between ambiguous variants.
 if(rows.length>1){const exact=(await db.query("SELECT id,photo,updated_at FROM master_product_photos WHERE match_key=$1 AND id<>$2 AND asset LIKE 'data:image/%' AND (origin IN ('admin','seed') OR photo->>'imageMatch' IN ('AI-verified reference photograph','AI-generated reference-based rendering','generic product photograph'))",[i.key,p.photoSkipId||''])).rows[0];if(!exact)return null;return linkedPhoto(exact)}
 return linkedPhoto(rows[0])
}
export function validateAsset(value){
 const s=String(value||'');if(s.length>1000000)throw Error('Image is too large; use a compressed image');
 if(s.startsWith('https://')){const u=new URL(s);if(!u.username&&!u.password&&u.hostname&&u.protocol==='https:')return u.href}
 const m=s.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);if(m){
  const bytes=Buffer.from(m[2],'base64');if(bytes.length>0&&bytes.length<=750000&&validImage(bytes,m[1]))return s
 }
 throw Error('Use an HTTPS image URL or valid PNG, JPEG or WebP upload')
}
export function validImage(b,type){
 return type==='png'?b.length>=8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):type==='jpeg'?b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255:type==='webp'?b.length>=12&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP':false
}
export function approvedAdminPhoto(p){
 const name=String(p?.name||'').trim().slice(0,240),brand=String(p?.brand||'').trim().slice(0,240),packageSize=String(p?.packageSize||'').trim().slice(0,100);
 if(!name||!masterIdentity({name,brand,packageSize}).name)throw Error('Enter product name');
 if(p.authorized!==true)throw Error('Confirm that you have permission to use this photograph');
 const asset=validateAsset(p.image);
 const photo={imageMatch:'approved master photo',imageSource:'Shared product catalogue'};
 for(const k of ['imageArtist','imageLicense'])if(p[k])photo[k]=String(p[k]).trim().slice(0,240);
 for(const k of ['imageCreditUrl','imageLicenseUrl'])if(p[k]){const u=new URL(p[k]);if(u.protocol!=='https:'||u.username||u.password)throw Error('Use HTTPS attribution links');photo[k]=u.href.slice(0,1000)}
 return {name,brand,packageSize,asset,photo}
}
export async function upsertMasterPhoto(db,p,asset,photo,origin='auto'){
 const i=masterIdentity(p),id=crypto.randomUUID();
 const row=(await db.query(`INSERT INTO master_product_photos(id,match_key,name_key,size_key,display_name,brand,package_size,asset,photo,origin)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
 ON CONFLICT(match_key) DO UPDATE SET asset=EXCLUDED.asset,photo=EXCLUDED.photo,origin=EXCLUDED.origin,display_name=EXCLUDED.display_name,brand=EXCLUDED.brand,package_size=EXCLUDED.package_size,updated_at=now()
 WHERE EXCLUDED.origin='admin' OR (EXCLUDED.origin='auto' AND master_product_photos.origin='auto' AND (master_product_photos.asset NOT LIKE 'data:image/%' OR COALESCE(master_product_photos.photo->>'imageMatch','') NOT IN ('AI-verified reference photograph','AI-generated reference-based rendering','generic product photograph'))) RETURNING id,photo,updated_at`,[id,i.key,i.name,i.pack,String(p.name).slice(0,240),String(p.brand||'').slice(0,240),String(p.packageSize||'').slice(0,100),asset,JSON.stringify(metadata(photo)),origin])).rows[0];
 return row?linkedPhoto(row):findMasterPhoto(db,p)
}
export async function attachMissingMaster(db,p,linked){
 await db.query("UPDATE products SET data=data||$1::jsonb WHERE data->>'photoKey'=$2 AND COALESCE(data->>'image','')='' AND COALESCE(data->>'photoSkipId','')<>$3",[JSON.stringify(linked),masterIdentity(p).key,linked.imageLibraryId])
}
export async function applyMasterToInventory(db,p,linked){
 const i=masterIdentity(p);const patch=JSON.stringify(linked);
 // Catalogue-owned images follow administrator changes; photos uploaded by a branch remain overrides.
 await db.query("UPDATE products SET data=(data-'photoSkipId')||$1::jsonb WHERE (data->>'photoKey'=$2 AND (COALESCE(data->>'image','')='' OR data ? 'imageLibraryId' OR COALESCE(data->>'imageSource','')<>'')) OR data->>'imageLibraryId'=$3 OR (data->>'photoSkipId'=$3 AND COALESCE(data->>'image','')='')",[patch,i.key,linked.imageLibraryId]);
 await db.query("UPDATE product_image_jobs j SET status='pending',retry_at=now() FROM products p WHERE p.id=j.product_id AND p.data->>'photoNameKey'=$1 AND COALESCE(p.data->>'image','')='' ",[i.name])
}
const safeAutoAsset=url=>{try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password&&((['images.openfoodfacts.org','images.openbeautyfacts.org','images.openproductsfacts.org','images.openpetfoodfacts.org','static.openfoodfacts.org','static.openbeautyfacts.org','static.openproductsfacts.org'].includes(u.hostname)&&u.pathname.startsWith('/images/products/'))||(['upload.wikimedia.org','thumb.wikimedia.org'].includes(u.hostname)&&u.pathname.startsWith('/wikipedia/commons/'))||(u.hostname==='live.staticflickr.com'&&/^\/\d+\/[\w-]+\.jpg$/.test(u.pathname)))}catch{return false}};
export async function downloadAutoAsset(url,request=fetch,maxBytes=750000){
 if(!safeAutoAsset(url))return null;
 try{
  const res=await request(url,{redirect:'error',signal:AbortSignal.timeout(10000),headers:{'User-Agent':'MartItemFinder/1.0 (https://martitemfinder-production.up.railway.app/)'}});
  if(!res.ok)return null;const type=String(res.headers.get('content-type')||'').split(';')[0].replace(/^image\//,'');
  if(!['jpeg','png','webp'].includes(type)||Number(res.headers.get('content-length'))>maxBytes)return null;
  const chunks=[];let total=0;for await(const chunk of res.body){total+=chunk.length;if(total>maxBytes)return null;chunks.push(Buffer.from(chunk))}
  const bytes=Buffer.concat(chunks);return validImage(bytes,type)?Object.assign(bytes,{photoType:type}):null
 }catch{return null}
}
export async function cacheAutoAsset(url,request=fetch){
 const bytes=await downloadAutoAsset(url,request);return bytes?'data:image/'+bytes.photoType+';base64,'+bytes.toString('base64'):null
}
// Verified, openly licensed starter photographs (no API lookup needed). Only exact unbranded names match.
const starterPhotos=[
 [['Rice','White rice','Raw rice'],'Rice_grains.jpg','rice.jpg','Vadakkan','by-sa/3.0'],
 [['Basmati rice'],'Basmati_Rice_India,_raw.jpg','basmati.jpg','cookbookman17','by/2.0'],
 [['Wheat flour','Atta'],'Wheat_flour.jpg','wheat-flour.jpg','Oliwier Brzezinski','by-sa/4.0'],
 [['Table salt','Salt'],'Table_Salt.jpg','salt.jpg','Lopatalopez','by-sa/4.0'],
 [['Potato','Potatoes'],'Fresh_potatoes.jpg','potato.jpg',"Zainab musa shu'aibu",'by-sa/4.0'],
 [['Egg','Eggs','Chicken eggs'],'Chicken_Eggs.jpg','eggs.jpg','Rare Grace','by-sa/4.0'],
 [['Milk'],'Glass_of_milk.jpg','milk.jpg','Santeri Viinamäki','by-sa/4.0'],
 [['Tomato','Tomatoes'],'Tomato_vegetable.jpg','tomato.jpg','Tshrinivasan','by-sa/3.0'],
 [['Apple','Red apple'],'Picture_of_Red_Apple.jpg','apple.jpg','Nubelbariloe','by/4.0'],
 [['Red onion','Red onions','Onion','Onions'],'Red_Onions.jpg','onion.jpg','Gaurav Dhwaj Khadka','by-sa/4.0']
];
export async function seedStarterPhotos(db){
 for(const [names,file,assetName,artist,license] of starterPhotos){
  const bytes=await readFile(new URL('./photo-assets/'+assetName,import.meta.url));
  const asset=validateAsset('data:image/jpeg;base64,'+bytes.toString('base64'));
  for(const name of names){
   const i=masterIdentity({name});const meta={imageSource:'Wikimedia Commons',imageArtist:artist,imageCreditUrl:'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(file),imageLicense:'CC '+license.replace('/', ' ').toUpperCase(),imageLicenseUrl:'https://creativecommons.org/licenses/'+license+'/',imageMatch:'generic product photograph'};
   const result=await db.query("INSERT INTO master_product_photos(id,match_key,name_key,size_key,display_name,brand,package_size,asset,photo,origin) VALUES($1,$2,$3,'',$4,'','',$5,$6,'seed') ON CONFLICT(match_key) DO UPDATE SET asset=EXCLUDED.asset,updated_at=now() WHERE master_product_photos.origin='seed' AND master_product_photos.asset LIKE 'https://%' RETURNING id,photo,updated_at",[crypto.randomUUID(),i.key,i.name,name,asset,JSON.stringify(meta)]);
   const row=result.rows?.[0];
   if(row)await db.query("UPDATE products SET data=data||$1::jsonb WHERE data->>'imageLibraryId'=$2",[JSON.stringify(linkedPhoto(row)),row.id]);
  }
 }
}
export async function migratePhotoCatalogue(db){
 await db.query(masterPhotoSchema);
 const client=await db.connect();try{
  await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(72418040)');
  const localDone=(await client.query("SELECT value FROM settings WHERE key='master-photo-local-v2'")).rows[0];
  if(!localDone){await seedStarterPhotos(client);await client.query("INSERT INTO settings VALUES('master-photo-local-v2','done')")}
  const done=(await client.query("SELECT value FROM settings WHERE key='master-photo-v1'")).rows[0];if(done){await client.query('COMMIT');return}
  // Keep a reversible journal of previously automatic images; do not expose or alter owner-uploaded photos.
  const rows=(await client.query("SELECT id,data FROM products")).rows;
  for(const {id,data:p} of rows){
   let patch=productPhotoKeys(p);if(!p.image||p.imageSource&&!p.imageLibraryId){const match=await findMasterPhoto(client,p);if(match)patch={...patch,...match}};
   if(p.image&&p.imageSource&&!p.imageLibraryId){
    await client.query('INSERT INTO legacy_product_photo_review(product_id,photo) VALUES($1,$2) ON CONFLICT DO NOTHING',[id,JSON.stringify({image:p.image,...metadata(p)})]);
    // Older matching tolerated ambiguity. Re-evaluate all automatic assignments; manual uploads are untouched.
    await client.query("UPDATE products SET data=(data - ARRAY['image','imageSource','imageCreditUrl','imageMatch','imageLicense','imageCatalogCode','imageArtist','imageLicenseUrl'])||$1::jsonb WHERE id=$2",[JSON.stringify({image:'',...patch}),id])
   }else await client.query('UPDATE products SET data=data||$1::jsonb WHERE id=$2',[JSON.stringify(patch),id]);
  }
  await client.query("INSERT INTO settings VALUES('master-photo-v1','done')");await client.query('COMMIT');
 }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
}
