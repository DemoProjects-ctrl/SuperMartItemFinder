import test from 'node:test';
import assert from 'node:assert/strict';
import {selectPhoto,selectReviewPhoto,processImageJob} from '../server/product-images.js';
import {permanentAsset,verifyPhoto,saveCandidate,missingSQL,validPhotoKey} from '../server/photo-review.js';
import {masterIdentity,productPhotoKeys} from '../server/master-photos.js';
const p={name:'Maggi Noodles',brand:'Maggi',packageSize:'70 g',aliases:'Masala Noodles',image:''};
const candidate={code:'1234567890123',product_name:'2 Minute Masala Noodles',brands:'Maggi',quantity:'70g',image_front_url:'https://images.openfoodfacts.org/images/products/a.jpg'};
const host='world.openfoodfacts.org',jpeg='data:image/jpeg;base64,/9j/2Q==';
test('related same brand and size is only a review candidate, never a published automatic match',()=>{
 assert.equal(selectPhoto(p,[candidate],host),null);
 const r=selectReviewPhoto(p,[candidate],host);assert.equal(r.reviewOnly,true);assert.equal(r.candidateBrand,'Maggi');
 assert.equal(selectReviewPhoto(p,[{...candidate,brands:'Other'}],host),null);
 assert.equal(selectReviewPhoto(p,[{...candidate,quantity:'140 g'}],host),null);
 assert.equal(selectReviewPhoto(p,[{...candidate,product_name:'Chocolate'}],host),null);
 assert.equal(selectReviewPhoto({...p,packageSize:''},[candidate],host),null);
 assert.equal(selectPhoto({...p,name:'Masala Noodles'},[{...candidate,product_name:'Masala Noodles'},{...candidate,product_name:'Masala Noodles',code:'1234567890124'}],host),null)
});
test('permanent asset accepts validated upload or downloads approved URL and rejects broken links',async()=>{
 assert.equal(await permanentAsset(jpeg),jpeg);
 assert.equal(await permanentAsset(candidate.image_front_url,async()=>jpeg),jpeg);
 await assert.rejects(()=>permanentAsset(candidate.image_front_url,async()=>null),/upload the file/);
 await assert.rejects(()=>permanentAsset('https://example.com/photo.jpg',async()=> 'https://example.com/photo.jpg'));
});
test('optional AI verifier fails safe, does not send image without explicit key, and validates output',async()=>{
 assert.equal((await verifyPhoto(p,jpeg,{apiKey:'',request:async()=>{throw Error('must not call')}})).status,'not_configured');
 const r=await verifyPhoto(p,jpeg,{apiKey:'test',request:async(u,opt)=>{assert.match(u,/api.openai.com/);const body=JSON.parse(opt.body);assert.equal(body.messages[1].content[1].image_url.url,jpeg);assert.equal(body.messages[1].content[0].text.includes('aliases'),false);return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({status:'mismatch',reason:'Different package'})}}]}))}});
 assert.equal(r.status,'mismatch');
 assert.equal((await verifyPhoto(p,jpeg,{apiKey:'test',request:async()=>new Response('',{status:503})})).status,'unavailable');
});
test('candidate is stored privately and never modifies inventory before review',async()=>{
 const queries=[];const db={release(){},async query(sql,args){queries.push({sql,args});if(sql.includes('pg_try_advisory_lock'))return {rows:[{ok:true}]};if(sql.startsWith('SELECT p.id'))return {rows:[{id:'p',data:{...p,...productPhotoKeys(p)}}]};if(sql.startsWith('SELECT data FROM products'))return {rows:[{data:{...p,...productPhotoKeys(p)}}]};return {rows:[]}}};
 await processImageJob({connect:async()=>db},{lookup:async()=>selectReviewPhoto(p,[candidate],host),cacheAsset:async()=>jpeg});
 assert.ok(queries.some(c=>c.sql.includes('INSERT INTO product_photo_candidates')));
 assert.ok(queries.some(c=>c.args?.includes('review')));
 assert.ok(!queries.some(c=>c.sql.startsWith('UPDATE products SET data')));
 assert.ok(validPhotoKey(masterIdentity(p).key));assert.equal(validPhotoKey('bad'),false);
 assert.match(missingSQL,/count\(DISTINCT p.store_id\)/);
});
test('shopping image delivery is scoped to public stores and no longer strips branch uploads',async()=>{
 const {readFile}=await import('node:fs/promises');
 const source=await readFile(new URL('../server/index.js',import.meta.url),'utf8');
 const route=source.slice(source.indexOf("app.get('/branch-product-photos/:id'"),source.indexOf("app.get('/product-photos/:id'"));
 assert.match(route,/publicStoresCondition/);assert.match(route,/res\.send\(Buffer\.from/);
 for(const file of ['retail-api.js','growth-api.js']){
  const body=await readFile(new URL('../server/'+file,import.meta.url),'utf8');assert.match(body,/WHEN (?:p\.)?data->>'image' LIKE 'data:image\/%' THEN '\/branch-product-photos\/'/);
 }
});
