import test from 'node:test';
import assert from 'node:assert/strict';
import {inventoryRequest,inventoryPreview,applyInventoryAction,recordStoreActivity,storeAccountsSql,inventoryAdminSchema} from '../server/inventory-admin.js';
import {readFileSync} from 'node:fs';
const row=(id,quantity=3,reserved=false)=>({id,name:id,quantity,version:'v1',reserved});
const dbFor=rows=>({calls:[],async query(sql,args){this.calls.push({sql,args});return {rows:sql.includes('SELECT p.id,p.data')?rows:[],rowCount:1}}});
test('inventory roles enforce whole branch owner-only and removal manager-only',()=>{
 assert.throws(()=>inventoryRequest({mode:'delete',all:true},'manager'),{status:403});
 assert.throws(()=>inventoryRequest({mode:'zero',all:true},'inventory'),{status:403});
 assert.throws(()=>inventoryRequest({mode:'delete',all:false,ids:['p']},'inventory'),{status:403});
 assert.deepEqual(inventoryRequest({mode:'delete',all:false,ids:['p','p','a']},'manager').ids,['a','p']);
 assert.throws(()=>inventoryRequest({mode:'delete',all:false,ids:[]},'owner'),{status:400});
});
test('preview validates store ownership and detects inventory changes before mutation',async()=>{
 const req=inventoryRequest({mode:'delete',all:false,ids:['a']},'owner');
 await assert.rejects(inventoryPreview(dbFor([]),'branch',req),{status:409});
 const initial=await inventoryPreview(dbFor([row('a',2)]),'branch',req);
 const db=dbFor([row('a',3)]);
 await assert.rejects(applyInventoryAction(db,'branch',req,initial.preview.signature,'Owner'),{status:409});
 assert.equal(db.calls.length,1);
});
test('active pickup reservations block bulk removal with no mutations',async()=>{
 const req=inventoryRequest({mode:'delete',all:true},'owner'),db=dbFor([row('a',2,true),row('b',3)]);
 const {preview}=await inventoryPreview(db,'branch',req);
 assert.equal(preview.blocked,1);assert.equal(preview.units,5);
 await assert.rejects(applyInventoryAction(db,'branch',req,preview.signature,'Owner'),{status:409});
 assert.ok(db.calls.every(c=>c.sql.includes('SELECT p.id,p.data')));
});
test('zero stock records history and clears individual locations without deleting products',async()=>{
 const req=inventoryRequest({mode:'zero',all:true},'owner'),db=dbFor([row('a',3),row('b',0)]);
 const {preview}=await inventoryPreview(db,'branch',req);
 assert.equal(preview.count,1);
 assert.deepEqual(await applyInventoryAction(db,'branch',req,preview.signature,'Owner'),{count:1,units:3});
 assert.ok(db.calls.some(c=>c.sql.includes('INSERT INTO stock_history')&&c.args[3]==='stock_cleared'));
 assert.ok(db.calls.some(c=>c.sql.includes('jsonb_array_elements')&&c.args[1].join()==='a'));
 assert.ok(!db.calls.some(c=>c.sql.includes('DELETE FROM products')));
});
test('deletion maintains reports and sponsorship history, disables offers and scopes everything to branch',async()=>{
 const req=inventoryRequest({mode:'delete',all:true},'owner'),db=dbFor([row('a',3),row('b',0)]);
 const {preview}=await inventoryPreview(db,'branch',req);
 assert.deepEqual(await applyInventoryAction(db,'branch',req,preview.signature,'Owner'),{count:2,units:3});
 assert.ok(db.calls.some(c=>c.sql.includes('UPDATE reports')));
 assert.ok(db.calls.some(c=>c.sql.includes('UPDATE growth_sponsors')));
 assert.ok(db.calls.some(c=>c.sql.includes('UPDATE retail_offers')));
 assert.ok(db.calls.some(c=>c.sql.includes('DELETE FROM products WHERE store_id=$1')&&c.args[0]==='branch'));
 assert.equal((inventoryAdminSchema.match(/ON DELETE SET NULL/g)||[]).length,3);
});
test('activity tracks only known approved branches and event types, no search text or GPS',async()=>{
 const calls=[];const q=async(sql,args)=>{calls.push({sql,args});return {rowCount:1}};
 assert.equal(await recordStoreActivity(q,'u','b','selected'),true);
 assert.equal(await recordStoreActivity(q,'u','b','gps'),false);
 assert.deepEqual(calls[0].args,['b','u','selected']);
 assert.match(calls[0].sql,/status='approved'/);
 assert.match(storeAccountsSql,/90 days/);assert.match(storeAccountsSql,/u.role='customer'/);
 assert.match(storeAccountsSql,/LIMIT 50 OFFSET/);
});
test('all activity and inventory routes require authorized portals and branch checks',()=>{
 const src=readFileSync(new URL('../server/inventory-admin.js',import.meta.url),'utf8');
 assert.match(src,/accounts',auth,admin/);assert.match(src,/activity',auth,customer/);
 assert.match(src,/inventory\/apply',auth/);assert.match(src,/branchRole\(db,req,access\)/);
 assert.match(src,/confirmation!==/);
});
