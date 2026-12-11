import test from 'node:test';
import assert from 'node:assert/strict';
import {compareGenerated,generateFromReference,referencePipeline,selectOpenverse,searchOpenverse,generationState,reserveGeneration,safeLimit,checkImageModel} from '../server/reference-images.js';
import {masterIdentity} from '../server/master-photos.js';
const p={name:'Masala noodles',brand:'Example',packageSize:'70 g',barcode:'123',storeId:'private'};
const image='data:image/jpeg;base64,/9j/2Q==',generated='data:image/jpeg;base64,/9j/4AA=';
const ref={image:'https://upload.wikimedia.org/wikipedia/commons/a/b/noodles.jpg',imageCreditUrl:'https://commons.wikimedia.org/wiki/File:Noodles.jpg',imageSource:'Wikimedia Commons',imageLicense:'CC BY 4.0',imageLicenseUrl:'https://creativecommons.org/licenses/by/4.0/',reviewOnly:true};
const env={GEMINI_API_KEY:'test-secret',PHOTO_GENERATION_DAILY_LIMIT:'5'};
const db={async query(sql,args){if(sql.includes('SELECT count'))return {rows:[{used:0}]};return {rows:[]}}};
test('image generation sends verified image bytes and identity only, not inventory or barcode',async()=>{
 const result=await generateFromReference(p,image,{env,request:async(url,options)=>{
  assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/interactions');
  assert.equal(options.headers['x-goog-api-key'],'test-secret');
  const b=JSON.parse(options.body);assert.equal(b.model,'gemini-3.1-flash-image');assert.equal(b.input[1].data,'/9j/2Q==');assert.ok(!JSON.stringify(b).includes('private'));assert.ok(!JSON.stringify(b).includes('barcode'));assert.equal(b.response_format.type,'image');
  return new Response(JSON.stringify({status:'completed',steps:[{type:'thought',content:[{type:'image',data:'bad'}]},{type:'model_output',content:[{type:'image',mime_type:'image/jpeg',data:'/9j/4AA='}]}]}));
 }});assert.equal(result,generated);
 assert.equal(await generateFromReference(p,image,{env,request:async()=>new Response('',{status:429})}),null);
 assert.equal(await generateFromReference(p,image,{env,request:async()=>new Response(JSON.stringify({status:'completed',steps:[{type:'model_output',content:[{type:'image',mime_type:'image/png',data:'bad'}]}]}))}),null);
});
test('visual comparator includes reference and rendered image and fails closed',async()=>{
 const options={env,request:async(url,o)=>{const b=JSON.parse(o.body);assert.equal(b.contents[0].parts[1].inlineData.data,'/9j/2Q==');assert.equal(b.contents[0].parts[2].inlineData.data,'/9j/4AA=');return new Response(JSON.stringify({candidates:[{finishReason:'STOP',content:{parts:[{text:'{"status":"match"}'}]}}]}))}};
 assert.equal(await compareGenerated(p,image,generated,options),true);
 assert.equal(await compareGenerated(p,image,generated,{...options,request:async()=>new Response(JSON.stringify({candidates:[{finishReason:'STOP',content:{parts:[{text:'{"status":"uncertain"}'}]}}]}))}),false);
});
test('no reference, wrong visual identity or unlicensed reference never generates',async()=>{
 const never=async()=>{throw Error('must not generate')};
 const opts={env,verify:async()=>({status:'mismatch'}),reserve:never,generate:never,compare:never};
 const wrong=await referencePipeline(db,p,ref,image,opts);assert.equal(wrong.result.reviewOnly,true);
 assert.equal((await referencePipeline(db,p,null,null,opts)).result,null);
 assert.equal((await referencePipeline(db,p,{...ref,imageLicense:'All rights reserved'},image,opts)).result.reviewOnly,true);
});
test('verified generation saves realistic preview and preserves attribution, rejects mismatched output',async()=>{
 const options={env,verify:async()=>({status:'match'}),reserve:async()=>true,generate:async()=>generated,compare:async()=>true};
 const result=await referencePipeline(db,p,ref,image,options);assert.equal(result.asset,generated);assert.match(result.result.imageMatch,/AI-generated/);assert.equal(result.result.imageCreditUrl,ref.imageCreditUrl);assert.equal(result.result.reviewOnly,false);
 const bad=await referencePipeline(db,p,ref,image,{...options,compare:async()=>false});assert.equal(bad.asset,image);assert.equal(bad.result.imageMatch,'AI-verified reference photograph');
});
test('zero limit or exhausted budget cannot call paid generator, verified authentic candidate can be used',async()=>{
 const opts={env:{...env,PHOTO_GENERATION_DAILY_LIMIT:'0'},verify:async()=>({status:'match'}),reserve:async()=>{throw Error('must not reserve')},generate:async()=>{throw Error('must not generate')}};
 const result=await referencePipeline(db,p,ref,image,opts);assert.equal(result.asset,image);assert.equal(result.result.reviewOnly,false);
 const noKey=await referencePipeline(db,p,ref,image,{env:{}});assert.equal(noKey.result.reviewOnly,true);
 assert.equal(safeLimit(1000),0);assert.equal(safeLimit(5),5);
});
test('database reservation is unique per normalized identity and capped daily',async()=>{
 let calls=[];const d={query:async(sql,args)=>{calls.push({sql,args});if(sql.includes('SELECT value'))return {rows:[{value:'5'}]};if(sql.includes('SELECT count'))return {rows:[{used:4}]};return {rows:[{match_key:masterIdentity(p).key}]}}};
 assert.equal((await generationState(d,env)).limit,5);assert.equal(await reserveGeneration(d,p,env),true);assert.match(calls.at(-1).sql,/ON CONFLICT DO NOTHING/);assert.deepEqual(calls.at(-1).args,[masterIdentity(p).key]);
 const exhausted={query:async(sql)=>({rows:sql.includes('SELECT value')?[{value:'5'}]:[{used:5}]})};assert.equal(await reserveGeneration(exhausted,p,env),false);
});
test('online fallback requires licensed, allowed-host title matching and never accepts arbitrary downloads',async()=>{
 const row={title:'Example Masala Noodles 70 g',url:'https://live.staticflickr.com/123/abc_123.jpg',foreign_landing_url:'https://www.flickr.com/photos/user/123',license:'by',license_version:'4.0',license_url:'https://creativecommons.org/licenses/by/4.0/',creator:'Author'};
 assert.equal(selectOpenverse(p,[row]).length,1);assert.equal(selectOpenverse(p,[{...row,license:'by-nc'}]).length,0);assert.equal(selectOpenverse(p,[{...row,url:'https://127.0.0.1/secret.jpg'}]).length,0);assert.equal(selectOpenverse(p,[{...row,title:'Other Masala Noodles'}]).length,0);assert.equal(selectOpenverse(p,[{...row,title:'Example Masala Noodles logo'}]).length,0);
 const found=await searchOpenverse(p,{request:async u=>{const url=new URL(u);assert.equal(url.hostname,'api.openverse.org');assert.match(url.searchParams.get('q'),/example masala noodles 70 g/);return new Response(JSON.stringify({results:[row]}))}});assert.equal(found.length,1);assert.equal(found[0].reviewOnly,true);
});
test('model availability check is metadata-only and keeps key out of URL',async()=>{
 const result=await checkImageModel({env,request:async(u,o)=>{assert.match(u,/models\/gemini-3.1-flash-image$/);assert.ok(!u.includes('test-secret'));assert.equal(o.headers['x-goog-api-key'],'test-secret');return new Response('{}')}});assert.equal(result.status,'ready');
});
