import {slotSpot} from '../server/slots.js';
import {rackHeight} from './store-visuals.js';
// The visible marker and focus camera share the same precise slot coordinates as 2D navigation.
// z in a route spot is normalized shelf height; row 1 is the top shelf.
export function exactHighlight(layout,sp){
 const f=layout.fixtures.find(x=>x.id===sp.fid&&x.type==='shelf');if(!f)return null;
 const rows=Math.max(1,f.rows||1),cols=Math.max(1,f.cols||1),height=rackHeight(f);
 const row=Number.isInteger(sp.row)?sp.row:Math.round(rows*(1-Number(sp.z))+.5);
 if(!Number.isInteger(row)||row<1||row>rows)return null;
 let col=sp.col;
 if(!Number.isInteger(col)){
  // Compatibility with historical spot records which include the measured slot centre only.
  let best=Infinity;for(let i=1;i<=cols;i++){const s=slotSpot(f,{col:i}),d=Math.hypot(s.x-sp.x,s.y-sp.y);if(d<best){best=d;col=i}}
 }
 if(!Number.isInteger(col)||col<1||col>cols)return null;
 const s=slotSpot(f,{col}),tier=height/rows;
 return {fid:f.id,rackName:f.name,row,col,face:s.face,x:s.x,z:s.y,y:(rows-row+.5)*tier,w:s.w*.94,d:s.h*.94,h:tier*.84};
}
