import test from 'node:test';
import assert from 'node:assert/strict';
import {rackGeometry,rackSlot,rackStock,productLook,packagePhoto,stockSignature} from '../src/store-visuals.js';
import {slotSpot} from '../server/slots.js';
const f={id:'rack1',type:'shelf',x:2,y:3,w:4,h:1,z:2,rows:5,cols:8};
test('3D slot centres match navigation on every rack access face',()=>{
 for(const accessSide of ['bottom','top','left','right'])for(const col of [1,4,8]){const rack={...f,accessSide},s=rackSlot(rack,1,col),spot=slotSpot(rack,{col});assert.ok(Math.abs(f.x+f.w/2+s.x*Math.cos(s.rotation)-spot.x)<1e-8);assert.ok(Math.abs(f.y+f.h/2-s.x*Math.sin(s.rotation)-spot.y)<1e-8)}
});
test('top row is shelf 1 and all 30 rows and columns are preserved',()=>{
 const r={...f,rows:30,cols:30};assert.equal(rackGeometry(r).rows,30);assert.ok(rackSlot(r,1,1).y>rackSlot(r,30,30).y);assert.equal(rackSlot(r,30,30).y,0);assert.equal(rackSlot(r,31,1),null);
});
test('stock reflects exact slots and excludes empty, invalid and unrelated locations',()=>{
 const p={id:'a',locations:[{shelf:'rack1',row:1,col:2,quantity:4},{shelf:'rack1',row:2,col:2,quantity:0},{shelf:'other',row:1,col:2,quantity:5},{shelf:'rack1',row:15,col:2,quantity:1}]};
 const q={id:'b',locations:[{shelf:'rack1',row:1,col:2,quantity:1}]};
 const stock=rackStock([p,q],f);assert.equal(stock.length,2);assert.deepEqual(stock.map(x=>[x.product.id,x.quantity,x.fixtureId,x.split,x.index]),[['a',4,'rack1',2,0],['b',1,'rack1',2,1]]);assert.deepEqual(rackStock([],f),[]);assert.deepEqual(rackStock(null,f),[]);
});
test('pack shapes are varied and actual photographs distinguished from illustrations',()=>{
 assert.equal(productLook({name:'Shampoo'}).shape,'bottle');assert.equal(productLook({name:'Rice'}).shape,'pouch');assert.equal(productLook({name:'Canned peas'}).shape,'can');assert.equal(productLook({name:'Toothpaste'}).shape,'tube');assert.equal(productLook({name:'Coffee jar'}).shape,'jar');
 assert.equal(packagePhoto({image:'/branch-product-photos/abc'}),'/branch-product-photos/abc');assert.equal(packagePhoto({image:'https://example.com/p.jpg',imageMatch:'representative'}),'');assert.equal(packagePhoto({image:'javascript:alert(1)'}),'');
});
test('changes to photos, quantity, and slot trigger 3D refresh even when product count is unchanged',()=>{
 const p={id:'p',name:'Rice',image:'',locations:[{shelf:'rack1',row:1,col:1,quantity:1}]};const s=stockSignature([p]);assert.notEqual(s,stockSignature([{...p,image:'https://example.com/1.jpg'}]));assert.notEqual(s,stockSignature([{...p,locations:[{...p.locations[0],quantity:2}]}]));assert.notEqual(s,stockSignature([{...p,locations:[{...p.locations[0],col:2}]}]));
});
