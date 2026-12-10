import {slotSpot} from './slots.js';
// Dimensions are in metres; x/y are distances from the top-left of the floor.
export const fixtureTypes=['shelf','aisle','wall','entrance','exit','checkout','stairs','lift','pillar','refrigerator','display','restricted','door'];
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max&&Math.abs(v*100-Math.round(v*100))<1e-6;
export function validateLayout(l){
 if(!l||!finite(l.width,1,100)||!finite(l.height,1,100)||!Array.isArray(l.fixtures)||l.fixtures.length>200||!Array.isArray(l.levels)||l.levels.length>12||l.levels.some(k=>typeof k!=='string'||k.length>60))throw new Error('Enter valid floor dimensions (1–100 m) and hierarchy labels');
 if(l.unit!=='m'||!finite(l.ceilingHeight,2,15))throw new Error('Use metre measurements and a ceiling height of 2–15 m');
 const ids=new Set();
 for(const f of l.fixtures){
  if(!f||!fixtureTypes.includes(f.type)||typeof f.id!=='string'||!f.id||ids.has(f.id)||typeof f.name!=='string'||!f.name.trim()||f.name.length>100||!finite(f.x,0,l.width)||!finite(f.y,0,l.height)||!finite(f.w,.05,l.width)||!finite(f.h,.05,l.height)||!finite(f.z,.05,l.ceilingHeight)||f.x+f.w>l.width+1e-6||f.y+f.h>l.height+1e-6)throw new Error('Check fixture names, height and measured positions; fixtures must fit within the floor');
  if(f.type==='shelf'&&(!Number.isInteger(f.rows)||!Number.isInteger(f.cols)||f.rows<1||f.rows>30||f.cols<1||f.cols>30))throw new Error('Each shelf needs 1–30 rows and columns');
  if(f.accessSide!==undefined&&!['any','left','right','top','bottom'].includes(f.accessSide))throw Error('Invalid access side');
  if(f.connection!==undefined&&(typeof f.connection!=='string'||f.connection.length>60))throw Error('Invalid floor connection');
  if(f.custom!==undefined&&(!f.custom||typeof f.custom!=='object'||Array.isArray(f.custom)||Object.values(f.custom).some(v=>typeof v!=='string'||v.length>100)))throw new Error('Location hierarchy values must be text');
  ids.add(f.id);
 }
 for(let i=0;i<l.fixtures.length;i++)for(let j=i+1;j<l.fixtures.length;j++){const a=l.fixtures[i],b=l.fixtures[j];if(a.x<b.x+b.w-1e-6&&b.x<a.x+a.w-1e-6&&a.y<b.y+b.h-1e-6&&b.y<a.y+a.h-1e-6)throw new Error('Fixtures overlap: '+a.name+' / '+b.name)}
 return l;
}
export function measuredRoute(layout,start,targets,slots){
 const step=Math.max(.25,Math.ceil(Math.max(layout.width,layout.height)/180*100)/100), W=Math.ceil(layout.width/step), H=Math.ceil(layout.height/step), size=W*H;
 const fixtures=layout.fixtures||[],blocked=new Uint8Array(size);
 const at=(x,y)=>y*W+x,grid=(x,y)=>({x:Math.min(W-1,Math.max(0,Math.floor(x/step))),y:Math.min(H-1,Math.max(0,Math.floor(y/step)))}),point=i=>({x:Math.min(layout.width,((i%W)+.5)*step),y:Math.min(layout.height,(Math.floor(i/W)+.5)*step)});
 const blockTypes=['shelf','wall','checkout','stairs','lift','pillar','refrigerator','display','restricted'];
 for(const f of fixtures.filter(f=>blockTypes.includes(f.type)))for(let x=Math.max(0,Math.floor(f.x/step));x<Math.min(W,Math.ceil((f.x+f.w)/step-1e-8));x++)for(let y=Math.max(0,Math.floor(f.y/step));y<Math.min(H,Math.ceil((f.y+f.h)/step-1e-8));y++)blocked[at(x,y)]=1;
 const entry=fixtures.find(f=>f.type==='entrance');const p=start||{x:entry?entry.x+entry.w/2:0,y:entry?entry.y+entry.h/2:0};const a=grid(p.x,p.y);let cur=at(a.x,a.y),remaining=[...new Set(targets)],points=[point(cur)],order=[];
 const adj=i=>{const x=i%W,y=Math.floor(i/W),out=[];if(x>0)out.push(i-1);if(x<W-1)out.push(i+1);if(y>0)out.push(i-W);if(y<H-1)out.push(i+W);return out};
 const narrow=(f,cells,slot)=>{if(!slot||!Number.isInteger(slot.col))return cells;const sp=slotSpot(f,slot),face=sp.face;let side=[...cells].filter(i=>{const q=point(i);return face==='bottom'?q.y>=f.y+f.h-1e-6:face==='top'?q.y<=f.y+1e-6:face==='right'?q.x>=f.x+f.w-1e-6:q.x<=f.x+1e-6});if(!side.length)return new Set();const d=i=>{const q=point(i);return Math.hypot(q.x-sp.x,q.y-sp.y)};const m=Math.min(...side.map(d));return new Set(side.filter(i=>d(i)<=m+step*1.5))};
 const access=new Map();for(const id of remaining){const f=fixtures.find(f=>f.id===(slots?.[id]?.rackId||id)&&['shelf','stairs','lift'].includes(f.type));if(!f)continue;const cells=new Set();const x0=Math.floor(f.x/step),y0=Math.floor(f.y/step),x1=Math.ceil((f.x+f.w)/step-1e-8)-1,y1=Math.ceil((f.y+f.h)/step-1e-8)-1;for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)if(x===x0||x===x1||y===y0||y===y1)for(const i of adj(at(x,y)))if(!blocked[i]&&(!f.accessSide||f.accessSide==='any'||(f.accessSide==='left'&&i%W<x0)||(f.accessSide==='right'&&i%W>x1)||(f.accessSide==='top'&&Math.floor(i/W)<y0)||(f.accessSide==='bottom'&&Math.floor(i/W)>y1)))cells.add(i);access.set(id,narrow(f,cells,slots&&slots[id]))}
 if(p.x<0||p.y<0||p.x>layout.width||p.y>layout.height||blocked[cur])return {coordinates:'meters',points:[],order,unreachable:remaining,steps:0,distanceMeters:0};
 while(remaining.length){const goal=new Map();for(const id of remaining)for(const cell of access.get(id)||[])if(!goal.has(cell))goal.set(cell,id);
  if(!goal.size)break;
  // A* to the nearest reachable rack access point. The goal bounding-box
  // heuristic is admissible, including when there are several candidate racks.
  let minX=W,minY=H,maxX=0,maxY=0;for(const i of goal.keys()){const x=i%W,y=Math.floor(i/W);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}
  const heuristic=i=>{const x=i%W,y=Math.floor(i/W);return Math.max(0,minX-x,x-maxX)+Math.max(0,minY-y,y-maxY)};
  const prev=new Int32Array(size).fill(-2),g=new Int32Array(size).fill(2147483647),heap=[];
  const push=(i,cost)=>{const item={i,cost,f:cost+heuristic(i)};let k=heap.length;heap.push(item);while(k){const p=(k-1)>>1;if(heap[p].f<=item.f)break;heap[k]=heap[p];k=p;heap[k]=item}};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){let k=0;heap[0]=last;while(k*2+1<heap.length){let c=k*2+1;if(c+1<heap.length&&heap[c+1].f<heap[c].f)c++;if(heap[k].f<=heap[c].f)break;[heap[k],heap[c]]=[heap[c],heap[k]];k=c}}return top};
  prev[cur]=-1;g[cur]=0;push(cur,0);let hit=-1;
  while(heap.length){const {i,cost}=pop();if(cost!==g[i])continue;if(goal.has(i)){hit=i;break}for(const n of adj(i))if(!blocked[n]&&cost+1<g[n]){g[n]=cost+1;prev[n]=i;push(n,cost+1)}}
  if(hit<0)break;const id=goal.get(hit),segment=[];for(let i=hit;i!==cur;i=prev[i])segment.push(point(i));points.push(...segment.reverse());cur=hit;order.push(id);remaining=remaining.filter(x=>x!==id);
 }
 return {coordinates:'meters',points,order,unreachable:remaining,steps:points.length-1,distanceMeters:Math.round(points.slice(1).reduce((d,p,i)=>d+Math.hypot(p.x-points[i].x,p.y-points[i].y),0)*100)/100};
}
