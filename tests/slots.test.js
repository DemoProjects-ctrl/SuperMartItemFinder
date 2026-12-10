import test from 'node:test';
import assert from 'node:assert/strict';
import {generateLayout} from '../server/layout-generator.js';
import {measuredRoute} from '../server/layout.js';
import {slotSpot,rackFace} from '../server/slots.js';

const layout=generateLayout({width:30,height:20,ceilingHeight:4,aisles:4,racks:3,rows:5,cols:8,aisleWidth:2,rackDepth:.6});
const rack=layout.fixtures.find(f=>f.type==='shelf');

test('slot spots run left to right across the rack face and stay inside the rack',()=>{
  const a=slotSpot(rack,{col:1}),b=slotSpot(rack,{col:8});
  assert.ok(a.x>=rack.x&&a.x<=rack.x+rack.w&&a.y>=rack.y&&a.y<=rack.y+rack.h);
  assert.ok(a.w>0&&b.w>0);
  const along=rackFace(rack)==='top'||rackFace(rack)==='bottom'?'x':'y';
  assert.notEqual(a[along],b[along]);
  assert.ok(Math.abs(a[along]-b[along])>rack[along==='x'?'w':'h']*.7);
});

test('route ends next to the requested slot, not just anywhere along the rack',()=>{
  const near=slot=>{const r=measuredRoute(layout,null,[rack.id],{[rack.id]:{col:slot}});const end=r.points.at(-1),sp=slotSpot(rack,{col:slot});return Math.hypot(end.x-sp.x,end.y-sp.y)};
  const free=measuredRoute(layout,null,[rack.id]).points.at(-1);
  for(const col of [1,4,8]){const d=near(col);assert.ok(d<rack.depth||d<2.2,'ended '+d.toFixed(2)+' m from slot '+col)}
  const e1=measuredRoute(layout,null,[rack.id],{[rack.id]:{col:1}}).points.at(-1),e8=measuredRoute(layout,null,[rack.id],{[rack.id]:{col:8}}).points.at(-1);
  assert.ok(Math.hypot(e1.x-e8.x,e1.y-e8.y)>rack.h*.5||Math.hypot(e1.x-e8.x,e1.y-e8.y)>rack.w*.5,'different slots should end at different places');
  assert.ok(free);
});
