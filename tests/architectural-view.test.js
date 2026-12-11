import test from 'node:test';
import assert from 'node:assert/strict';
import {architecturalFraming,dollhouseDirection,cutawayWallHeight,packageDimensions,slotFacings} from '../src/architectural-view.js';
import {productLook,rackSlot} from '../src/store-visuals.js';
const wall={id:'wall',type:'wall',x:2,y:8,w:6,h:.15,z:3.2};
const rack={id:'rack',type:'shelf',x:4,y:4,w:4,h:.8,z:2,rows:4,cols:5,accessSide:'bottom'};
const layout={width:20,height:10,ceilingHeight:3.2,fixtures:[wall,rack,{id:'entry',type:'entrance',x:8,y:9,w:2,h:1,z:.05}]};
const dot=(a,b)=>a.reduce((sum,n,i)=>sum+n*b[i],0);
test('architectural orthographic framing fits all measured corners including tall walls on narrow mobile, wide, and top views',()=>{
 for(const l of [layout,{...layout,width:1,height:100,fixtures:[]},{...layout,width:100,height:1,fixtures:[]}]){
  for(const a of [.52,1,2.5])for(const direction of [undefined,[0,1,.0001]]){
   const f=architecturalFraming(l,a,direction),z=Math.max(.25,...l.fixtures.map(x=>x.z));
   for(const x of [-l.width/2,l.width/2])for(const y of [-.30,z])for(const d of [-l.height/2,l.height/2]){
    const v=[x-f.target[0],y-f.target[1],d-f.target[2]];
    assert.ok(Math.abs(dot(v,f.right))<=f.halfHeight*a+1e-8);
    assert.ok(Math.abs(dot(v,f.up))<=f.halfHeight+1e-8);
   }
  }
 }
});
test('camera favours actual rack frontage and does not change plan data',()=>{
 const before=JSON.stringify(layout),dir=dollhouseDirection(layout);
 assert.ok(dir[2]>0);assert.ok(dir[1]>.6);architecturalFraming(layout,.7);assert.equal(JSON.stringify(layout),before);
});
test('only camera-facing wall is sectioned; realistic actual heights restored in full or top view',()=>{
 const before=JSON.stringify(layout);
 assert.equal(cutawayWallHeight(wall,layout,[0,.7,.7]),.72);
 assert.equal(cutawayWallHeight(wall,layout,[0,.7,-.7]),3.2);
 assert.equal(cutawayWallHeight(wall,layout,[0,.7,.7],{full:true}),3.2);
 assert.equal(cutawayWallHeight(wall,layout,[0,1,.0001]),3.2);
 assert.equal(cutawayWallHeight(rack,layout,[0,.7,.7]),2);
 assert.equal(JSON.stringify(layout),before);
});
test('physical package approximations scale with actual package size, not rack size',()=>{
 const small={name:'Rice',packageSize:'250 g'},large={name:'Rice',packageSize:'5 kg'};
 const a=packageDimensions(small,productLook(small),2,2,2),b=packageDimensions(large,productLook(large),2,2,2);
 assert.ok(b.w>a.w&&b.h>a.h);assert.deepEqual(a,packageDimensions(small,productLook(small),3,3,3));
 const tiny=packageDimensions(large,productLook(large),.06,.08,.05);
 assert.ok(tiny.w<=.06&&tiny.h<=.08&&tiny.d<=.05);
});
test('each displayed product stays inside its shelf compartment and facings never exceed recorded stock',()=>{
 const p={name:'Shampoo',packageSize:'500 ml'},l=productLook(p),s=rackSlot(rack,1,1);
 for(const qty of [0,1,2,9,500])for(const dense of [false,true]){
  const packs=slotFacings(p,l,qty,s.cell,s.tier,s.depth,dense);
  assert.ok(packs.length<=qty);assert.ok(packs.length<=(dense?1:8));
  for(const b of packs){assert.ok(Math.abs(b.x)+b.w/2<=s.cell/2+1e-8);assert.ok(Math.abs(b.z)+b.d/2<=s.depth/2+1e-8);assert.ok(b.h<=s.tier)}
 }
});
test('fresh produce gets produce model while processed or branded product keeps packaging',()=>{
 assert.equal(productLook({name:'Fresh apples'}).shape,'produce');
 assert.equal(productLook({name:'Bananas'}).shape,'banana');
 assert.equal(productLook({name:'Tomato ketchup'}).shape,'bottle');
 assert.notEqual(productLook({name:'Apple juice',brand:'My brand'}).shape,'produce');
});
