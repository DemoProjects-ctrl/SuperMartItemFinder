// Dimensions are in metres; x/y are distances from the top-left of the floor.
export const fixtureTypes=['shelf','aisle','wall','entrance','exit','checkout','stairs','lift'];
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max&&Math.abs(v*100-Math.round(v*100))<1e-6;
export function validateLayout(l){
 if(!l||!finite(l.width,1,100)||!finite(l.height,1,100)||!Array.isArray(l.fixtures)||l.fixtures.length>200||!Array.isArray(l.levels)||l.levels.length>12||l.levels.some(k=>typeof k!=='string'||k.length>60))throw new Error('Enter valid floor dimensions (1–100 m) and hierarchy labels');
 if(l.unit!=='m'||!finite(l.ceilingHeight,2,15))throw new Error('Use metre measurements and a ceiling height of 2–15 m');
 const ids=new Set();
 for(const f of l.fixtures){
  if(!f||!fixtureTypes.includes(f.type)||typeof f.id!=='string'||!f.id||ids.has(f.id)||typeof f.name!=='string'||!f.name.trim()||f.name.length>100||!finite(f.x,0,l.width)||!finite(f.y,0,l.height)||!finite(f.w,.05,l.width)||!finite(f.h,.05,l.height)||!finite(f.z,.05,l.ceilingHeight)||f.x+f.w>l.width+1e-6||f.y+f.h>l.height+1e-6)throw new Error('Check fixture names, height and measured positions; fixtures must fit within the floor');
  if(f.type==='shelf'&&(!Number.isInteger(f.rows)||!Number.isInteger(f.cols)||f.rows<1||f.rows>30||f.cols<1||f.cols>30))throw new Error('Each shelf needs 1–30 rows and columns');
  if(f.custom!==undefined&&(!f.custom||typeof f.custom!=='object'||Array.isArray(f.custom)||Object.values(f.custom).some(v=>typeof v!=='string'||v.length>100)))throw new Error('Location hierarchy values must be text');
  ids.add(f.id);
 }
 for(let i=0;i<l.fixtures.length;i++)for(let j=i+1;j<l.fixtures.length;j++){const a=l.fixtures[i],b=l.fixtures[j];if(a.x<b.x+b.w-1e-6&&b.x<a.x+a.w-1e-6&&a.y<b.y+b.h-1e-6&&b.y<a.y+a.h-1e-6)throw new Error('Fixtures overlap: '+a.name+' / '+b.name)}
 return l;
}
export function measuredRoute(layout,start,targets){
 const step=Math.max(.25,Math.ceil(Math.max(layout.width,layout.height)/180*100)/100), W=Math.ceil(layout.width/step), H=Math.ceil(layout.height/step), size=W*H;
 const fixtures=layout.fixtures||[],blocked=new Uint8Array(size);
 const at=(x,y)=>y*W+x,grid=(x,y)=>({x:Math.min(W-1,Math.max(0,Math.floor(x/step))),y:Math.min(H-1,Math.max(0,Math.floor(y/step)))}),point=i=>({x:Math.min(layout.width,((i%W)+.5)*step),y:Math.min(layout.height,(Math.floor(i/W)+.5)*step)});
 const blockTypes=['shelf','wall','checkout','stairs','lift'];
 for(const f of fixtures.filter(f=>blockTypes.includes(f.type)))for(let x=Math.max(0,Math.floor(f.x/step));x<Math.min(W,Math.ceil((f.x+f.w)/step-1e-8));x++)for(let y=Math.max(0,Math.floor(f.y/step));y<Math.min(H,Math.ceil((f.y+f.h)/step-1e-8));y++)blocked[at(x,y)]=1;
 const entry=fixtures.find(f=>f.type==='entrance');const p=start||{x:entry?entry.x+entry.w/2:0,y:entry?entry.y+entry.h/2:0};const a=grid(p.x,p.y);let cur=at(a.x,a.y),remaining=[...new Set(targets)],points=[point(cur)],order=[];
 const adj=i=>{const x=i%W,y=Math.floor(i/W),out=[];if(x>0)out.push(i-1);if(x<W-1)out.push(i+1);if(y>0)out.push(i-W);if(y<H-1)out.push(i+W);return out};
 const access=new Map();for(const id of remaining){const f=fixtures.find(f=>f.id===id&&f.type==='shelf');if(!f)continue;const cells=new Set();const x0=Math.floor(f.x/step),y0=Math.floor(f.y/step),x1=Math.ceil((f.x+f.w)/step-1e-8)-1,y1=Math.ceil((f.y+f.h)/step-1e-8)-1;for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)if(x===x0||x===x1||y===y0||y===y1)for(const i of adj(at(x,y)))if(!blocked[i])cells.add(i);access.set(id,cells)}
 if(p.x<0||p.y<0||p.x>layout.width||p.y>layout.height||blocked[cur])return {coordinates:'meters',points:[],order,unreachable:remaining,steps:0,distanceMeters:0};
 while(remaining.length){const goal=new Map();for(const id of remaining)for(const cell of access.get(id)||[])if(!goal.has(cell))goal.set(cell,id);
  const queue=[cur],prev=new Int32Array(size).fill(-2);prev[cur]=-1;let hit=-1;
  for(let q=0;q<queue.length;q++){const i=queue[q];if(goal.has(i)){hit=i;break}for(const n of adj(i))if(!blocked[n]&&prev[n]===-2){prev[n]=i;queue.push(n)}}
  if(hit<0)break;const id=goal.get(hit),segment=[];for(let i=hit;i!==cur;i=prev[i])segment.push(point(i));points.push(...segment.reverse());cur=hit;order.push(id);remaining=remaining.filter(x=>x!==id);
 }
 return {coordinates:'meters',points,order,unreachable:remaining,steps:points.length-1,distanceMeters:Math.round(points.slice(1).reduce((d,p,i)=>d+Math.hypot(p.x-points[i].x,p.y-points[i].y),0)*100)/100};
}
