import test from 'node:test';
import assert from 'node:assert/strict';
import {exactHighlight} from '../src/navigation-highlight.js';
import {slotSpot} from '../server/slots.js';
const f={id:'shelf-x',name:'Rack A',type:'shelf',x:2,y:5,w:4,h:1,z:2.4,rows:6,cols:8};
test('pink locator uses the same exact 2D slot position on all four measured access faces',()=>{
 for(const accessSide of ['left','right','top','bottom'])for(const row of [1,3,6])for(const col of [1,4,8]){
  const shelf={...f,accessSide},layout={fixtures:[shelf]},sp=slotSpot(shelf,{row,col}),mark=exactHighlight(layout,{...sp,fid:f.id,row,col,z:1-(row-.5)/f.rows});
  assert.equal(mark.x,sp.x);assert.equal(mark.z,sp.y);assert.ok(Math.abs(mark.y-(f.rows-row+.5)*f.z/f.rows)<1e-8);assert.ok(mark.w<=sp.w&&mark.d<=sp.h);assert.equal(mark.face,accessSide);assert.equal(mark.row,row);assert.equal(mark.col,col);
 }
});
test('historical normalized slot marker still works and row 1 is top',()=>{
 const layout={fixtures:[f]},sp=slotSpot(f,{col:8});
 const top=exactHighlight(layout,{...sp,fid:f.id,z:1-.5/f.rows}),bottom=exactHighlight(layout,{...sp,fid:f.id,z:.5/f.rows});
 assert.equal(top.row,1);assert.equal(top.col,8);assert.equal(bottom.row,6);assert.ok(top.y>bottom.y);
});
test('invalid locations are never rounded into a different compartment',()=>{
 const layout={fixtures:[f]};assert.equal(exactHighlight(layout,{fid:'unknown',row:1,col:1}),null);assert.equal(exactHighlight(layout,{fid:f.id,row:7,col:1}),null);assert.equal(exactHighlight(layout,{fid:f.id,row:1,col:9}),null);
});
