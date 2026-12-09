import test from 'node:test';
import assert from 'node:assert/strict';
import {generateLayout,assessLayout,detectRectangles} from '../server/layout-generator.js';
import {measuredRoute} from '../server/layout.js';
const base={width:20,height:14,ceilingHeight:3.2,aisles:4,racks:2,rows:4,cols:5,aisleWidth:1.2,rackDepth:.9,orientation:'vertical',entrance:'center'};
test('generates connected and measured layouts for different store sizes and orientations',()=>{
 for(const patch of [{},{width:10,height:8,aisles:3},{width:60,height:80,aisles:12,racks:8},{orientation:'horizontal'},{entrance:'left'},{entrance:'right'}]){
  const l=generateLayout({...base,...patch});assert.equal(assessLayout(l).shelves,(patch.aisles||base.aisles)*(patch.racks||base.racks));
  for(const f of l.fixtures.filter(f=>f.type==='aisle'))assert.equal(measuredRoute(l,{x:f.x+f.w/2,y:f.y+f.h/2},[l.fixtures.find(f=>f.type==='shelf').id]).unreachable.length,0);
 }
});
test('rejects impossible input rather than shrinking required clearances',()=>{for(const patch of [{width:3},{aisles:30,racks:30},{rackDepth:0},{aisleWidth:.5},{rows:0},{height:2}])assert.throws(()=>generateLayout({...base,...patch}))});
test('layout verification rejects disconnected racks and missing entrance',()=>{
 const l=generateLayout(base);assert.throws(()=>assessLayout({...l,fixtures:l.fixtures.filter(f=>f.type!=='entrance')}));
 const disconnected={unit:'m',width:10,height:10,ceilingHeight:3,levels:[],fixtures:[{id:'e',type:'entrance',name:'Entrance',x:1,y:1,w:1,h:1,z:.05},{id:'w',type:'wall',name:'Wall',x:5,y:0,w:.3,h:10,z:2},{id:'s',type:'shelf',name:'Rack',x:7,y:3,w:1,h:2,z:1.8,rows:4,cols:4}]};assert.throws(()=>assessLayout(disconnected),/Unreachable/);
});
test('recognizes clean disconnected rectangles but not text or full outer border',()=>{
 const w=100,h=80,a=new Uint8ClampedArray(w*h*4).fill(255);const pixel=(x,y)=>{const i=(y*w+x)*4;a[i]=a[i+1]=a[i+2]=0};const box=(x,y,X,Y)=>{for(let i=x;i<=X;i++){pixel(i,y);pixel(i,Y)}for(let j=y;j<=Y;j++){pixel(x,j);pixel(X,j)}};
 box(0,0,99,79);box(12,15,25,45);box(45,20,57,60);pixel(80,20);const r=detectRectangles(a,w,h);assert.equal(r.length,2);assert.deepEqual(r[0],{x:.12,y:.1875,w:.14,h:.3875});
});
