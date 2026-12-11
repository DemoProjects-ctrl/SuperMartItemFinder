// Pure architectural view calculations; none of these functions change measured geometry.
import {rackFace} from '../server/slots.js';
import {rackHeight} from './store-visuals.js';
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n)};
const faces={bottom:[0,0,1],top:[0,0,-1],left:[-1,0,0],right:[1,0,0]};
export function dollhouseDirection(layout){
 // Select a diagonal that exposes most measured rack fronts. Entrance proximity breaks ties.
 const entry=layout.fixtures.find(f=>f.type==='entrance'),ex=entry?(entry.x+entry.w/2-layout.width/2)/layout.width:0,ez=entry?(entry.y+entry.h/2-layout.height/2)/layout.height:0;
 const options=[[1,1.35,1],[-1,1.35,1],[1,1.35,-1],[-1,1.35,-1]];
 const score=d=>layout.fixtures.filter(f=>f.type==='shelf').reduce((s,f)=>s+Math.max(0,dot(d,faces[rackFace(f)]))*Math.sqrt(f.w*f.h),0)+(ex*d[0]+ez*d[2])*.65;
 return unit(options.sort((a,b)=>score(b)-score(a))[0]);
}
export function architecturalFraming(layout,aspect=1,direction=dollhouseDirection(layout)){
 const w=Math.max(1,layout.width),d=Math.max(1,layout.height),highest=Math.max(.25,...layout.fixtures.map(rackHeight)),H=Math.min(layout.ceilingHeight||highest,highest),target=[0,H/2,0],dir=unit(direction);
 let right=unit(cross([0,1,0],dir));if(Math.hypot(...right)<.001)right=[1,0,0];
 const up=unit(cross(dir,right));let maxX=0,maxY=0;
 for(const x of [-w/2,w/2])for(const y of [-.30,H])for(const z of [-d/2,d/2]){
  const v=[x,y-target[1],z];maxX=Math.max(maxX,Math.abs(dot(v,right)));maxY=Math.max(maxY,Math.abs(dot(v,up)));
 }
 const halfHeight=Math.max(maxY,maxX/Math.max(.15,aspect),.75)*1.12;
 const distance=Math.max(w,d,H,3)*2.35;
 return {direction:dir,target,halfHeight,distance,position:target.map((n,i)=>n+dir[i]*distance),right,up};
}
export function cutawayWallHeight(f,layout,viewDirection,{full=false}={}){
 const z=rackHeight(f);if(f.type!=='wall'||full||viewDirection[1]>.97)return z;
 const x=f.x+f.w/2-layout.width/2,y=f.y+f.h/2-layout.height/2;
 const front=x*viewDirection[0]+y*viewDirection[2];
 // Camera-facing walls are sectioned for presentation only; the back walls retain their proper height.
 return front>-.015*Math.max(layout.width,layout.height)?Math.min(z,.72):z;
}
const amount=p=>{const m=String(p.packageSize||p.name||'').toLowerCase().match(/([\d.]+)\s*(kg|grams?|g|ml|litres?|liters?|l)\b/);if(!m)return null;const v=Number(m[1]);return /^(g|grams?|ml)$/.test(m[2])?v/1000:v};
// Approximate physical packet dimensions, independent of shelf height; no invented physical measurement claims.
export function packageDimensions(p,look,maxW,maxH,maxD){
 const a=amount(p),factor=a==null?1:Math.max(.36,Math.min(2.9,Math.cbrt(a/.5)));
 const base={bottle:[.077,.24,.077],pouch:[.145,.23,.075],tube:[.045,.17,.04],can:[.075,.115,.075],jar:[.082,.125,.082],tub:[.11,.075,.11],box:[.135,.20,.075],produce:[.09,.09,.09],banana:[.16,.055,.06]}[look.shape]||[.13,.18,.08];
 const raw=base.map(v=>v*factor),scale=Math.min(1,maxW/raw[0],maxH/raw[1],maxD/raw[2]);
 return {w:Math.max(.002,raw[0]*scale),h:Math.max(.002,raw[1]*scale),d:Math.max(.002,raw[2]*scale)};
}
export function slotFacings(p,look,quantity,cell,tier,depth,dense=false){
 if(quantity<=0||cell<=0||tier<=0||depth<=0)return [];
 const m=packageDimensions(p,look,cell*.89,tier,depth*.8),dx=m.w*1.14,dz=m.d*1.18;
 const nx=dense?1:Math.max(1,Math.min(5,Math.floor(cell/dx))),nz=dense?1:Math.max(1,Math.min(2,Math.floor(depth*.78/dz)));
 const count=Math.min(quantity,nx*nz,dense?1:8),result=[];
 for(let i=0;i<count;i++){const r=Math.floor(i/nx),k=i%nx,n=Math.min(nx,count-r*nx);result.push({...m,x:(k-(n-1)/2)*dx,z:depth*.39-m.d/2-r*dz})}
 return result;
}
