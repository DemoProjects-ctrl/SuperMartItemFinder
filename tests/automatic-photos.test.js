import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {compressProductPhoto,fetchAutomaticPhoto,automaticPhotoPipeline,PhotoRetry} from '../server/automatic-photos.js';
import {lookupPhotoCandidates,processImageJob,selectPhoto,imageKey} from '../server/product-images.js';
import {productPhotoKeys} from '../server/master-photos.js';
import {readFile} from 'node:fs/promises';
const product={name:'Maggi Masala Noodles',brand:'Maggi',packageSize:'70 g',barcode:'12345678',image:''};
const candidate={code:'99999999',product_name:'Masala Noodles',brands:'Maggi',quantity:'70g',image_front_url:'https://images.openfoodfacts.org/images/products/a.jpg'};
const match=selectPhoto(product,[candidate],'world.openfoodfacts.org');
const db={query:async()=>({rows:[]})};
const bytes=await sharp({create:{width:1400,height:700,channels:3,background:'#eeba66'}}).jpeg().toBuffer();
const asset=await compressProductPhoto(bytes);
test('automatic photographs are decoded, compressed to local WebP, never distorted or upscaled',async()=>{
 const b=Buffer.from(asset.split(',')[1],'base64'),m=await sharp(b).metadata();
 assert.equal(m.format,'webp');assert.equal(m.width,1000);assert.equal(m.height,500);assert.ok(b.length<140000);
 await assert.rejects(()=>compressProductPhoto(Buffer.from('not an image')));
 let fetched=0;
 assert.equal(await fetchAutomaticPhoto('https://example.com/unsafe.jpg',async()=>{fetched++}),null);assert.equal(fetched,0);
 const output=await fetchAutomaticPhoto(candidate.image_front_url,async()=>new Response(bytes,{headers:{'content-type':'image/jpeg'}}));
 assert.ok(output.startsWith('data:image/webp;base64,'));
});
test('verification happens even with paid generation disabled; mismatch and unlicensed photos fail closed',async()=>{
 let calls=0;const verify=async()=>{calls++;return {status:'match'}};
 const ok=await automaticPhotoPipeline(db,product,match,asset,{verify});
 assert.equal(calls,1);assert.equal(ok.result.imageMatch,'AI-verified reference photograph');assert.equal(ok.asset,asset);
 for(const status of ['mismatch','uncertain'])assert.equal((await automaticPhotoPipeline(db,product,match,asset,{verify:async()=>({status})})).result,null);
 assert.equal((await automaticPhotoPipeline(db,product,{...match,imageLicense:'All rights reserved'},asset,{verify})).result,null);
 const generic=await automaticPhotoPipeline(db,{name:'Rice'},{...match,curatedGeneric:true},asset,{verify:async()=>{throw Error('unneeded')}});
 assert.equal(generic.result.imageMatch,'generic product photograph');
});
test('provider outages schedule a retry, never publish a guessed branded image',async()=>{
 const calls=[];const d={query:async(sql)=>{calls.push(sql);return {rows:[]}}};
 await assert.rejects(()=>automaticPhotoPipeline(d,product,match,asset,{verify:async()=>({status:'unavailable'})}),e=>e instanceof PhotoRetry);
 assert.ok(calls.some(s=>s.includes("VALUES('vision'")));
});
test('name remains primary; a candidate rejection permits additional independently sourced photos',async()=>{
 const second={...candidate,code:'88888888',image_front_url:'https://images.openfoodfacts.org/images/products/b.jpg'};
 const calls=[];const req=async u=>{calls.push(u);return new Response(JSON.stringify({hits:[candidate,second]}))};
 const stream=lookupPhotoCandidates(product,db,req);assert.equal((await stream.next()).value.image,candidate.image_front_url);assert.equal((await stream.next()).value.image,second.image_front_url);await stream.return();assert.equal(calls.length,1);
 const noSize=lookupPhotoCandidates({...product,packageSize:''},db,async u=>new Response(JSON.stringify(u.includes('search.openfoodfacts')?{hits:[candidate,second]}:{})));
 assert.equal((await noSize.next()).done,true);
});
test('worker tries alternative after rejection and permanently links only verified image, no admin queue',async()=>{
 const queries=[];const p={...product,...productPhotoKeys(product)};
 const alternative={...match,image:'https://images.openfoodfacts.org/images/products/b.jpg',reviewOnly:true};
 const client={release(){},async query(sql,args){queries.push({sql,args});if(sql.includes('pg_try_advisory_lock'))return {rows:[{ok:true}]};if(sql.startsWith('SELECT p.id'))return {rows:[{id:'p',data:p}]};if(sql.startsWith('SELECT data FROM products'))return {rows:[{data:p}]};if(sql.startsWith('INSERT INTO master_product_photos'))return {rows:[{id:'12345678-1234-1234-1234-123456789012',photo:JSON.parse(args[8]),updated_at:new Date()}]};return {rows:[]}}};
 await processImageJob({connect:async()=>client},{lookup:async()=>match,extraSearch:async()=>[alternative],cacheAsset:async()=>asset,pipeline:async(db,p,c,a)=>c===match?{result:null,asset:null}:{result:{...c,reviewOnly:false,imageMatch:'AI-verified reference photograph'},asset:a}});
 assert.ok(queries.some(q=>q.sql.startsWith('INSERT INTO master_product_photos')&&q.args[7]===asset));
 assert.ok(queries.some(q=>q.sql.startsWith('UPDATE products SET data')));
 assert.ok(!queries.some(q=>q.sql.includes('INSERT INTO product_photo_candidates')));
 assert.ok(imageKey(product).startsWith('v6:'));
});
test('legacy manual image library is removed from admin UI and routes; credits and upload remain',async()=>{
 const ui=await readFile(new URL('../src/main.jsx',import.meta.url),'utf8'),api=await readFile(new URL('../server/index.js',import.meta.url),'utf8');
 assert.doesNotMatch(ui,/Product image library|<MasterPhotoCatalogue/);
 assert.doesNotMatch(api,/\/api\/admin\/photo-(?:library|review|verify|generation)/);
 assert.match(api,/\/api\/photo-credits/);assert.match(ui,/preparePhoto\(f/);
 assert.match(ui,/\['discover','map','wall'\]/);
});
