// Shared deterministic generation and image-outline recognition. All distances are metres.
import {validateLayout,measuredRoute} from './layout.js';
const round=n=>Math.round(n*100)/100;
export function generateLayout(o){
 const {width,height,ceilingHeight,aisles,racks,rows,cols,aisleWidth,rackDepth}=o;
 if(![width,height,ceilingHeight,aisleWidth,rackDepth].every(Number.isFinite)||width<1||width>100||height<1||height>100||ceilingHeight<2||ceilingHeight>15||aisleWidth<.9||rackDepth<.25||![aisles,racks,rows,cols].every(Number.isInteger)||aisles<1||aisles>30||racks<1||racks>30||rows<1||rows>30||cols<1||cols>30||aisles*racks+aisles+2>200)throw Error('Check dimensions, shelf counts and clearances (maximum 200 fixtures).');
 if(o.arrangement==='perimeter')return generatePerimeter(o);
 const horizontal=o.orientation==='horizontal', W=horizontal?height:width,H=horizontal?width:height;
 const cross=Math.max(1.2,aisleWidth),front=Math.max(2.4,cross+1),required=aisles*rackDepth+(aisles+1)*aisleWidth;
 const length=round((H-front-cross-(racks-1)*.15)/racks);
 if(required>W+1e-8||length<.5)throw Error('This arrangement does not fit. Increase the floor dimensions or reduce racks/aisles.');
 const extra=(W-required)/(aisles+1),gap=aisleWidth+extra;
 const fixtures=[];const add=(id,type,name,x,y,w,h,z,props={})=>fixtures.push({id,type,name,x:round(horizontal?y:x),y:round(horizontal?x:y),w:round(horizontal?h:w),h:round(horizontal?w:h),z:round(z),...props});
 // Each rack bank has a walking aisle on its left; the far-side passage and cross-aisles stay clear.
 for(let i=0;i<aisles;i++){
  const x=gap+i*(rackDepth+gap);
  add('checkpoint-'+(i+1),'aisle','Aisle '+(i+1)+' checkpoint',x-gap/2-.15,cross,.3,.3,.05);
  for(let j=0;j<racks;j++)add('rack-'+(i+1)+'-'+(j+1),'shelf','A'+(i+1)+' / Rack '+(j+1),x,cross+j*(length+.15),rackDepth,length,Math.min(1.8,ceilingHeight),{rows,cols,zone:'Aisle '+(i+1),custom:{}});
 }
 const entryX=o.entrance==='left'?.15:o.entrance==='right'?W-1.35:(W-1.2)/2;
 add('entry','entrance','Entrance',entryX,H-.5,1.2,.5,.05);
 const checkoutX=entryX<W/2?W-1.6:.1;
 if(W>=3.5)add('checkout','checkout','Checkout',checkoutX,H-front+.15,1.5,.7,.9);
 const l={unit:'m',width:round(width),height:round(height),ceilingHeight:round(ceilingHeight),levels:['Section','Aisle','Rack','Shelf level','Slot'],fixtures};
 if(o.arrangement==='mixed'){const side=round(Math.min(rackDepth,(gap-aisleWidth)/2));if(side<.25)throw Error('Mixed layout needs additional perimeter space. Reduce rack banks or widen the store.');for(let i=0;i<2;i++)add('perimeter-'+i,'shelf','Perimeter '+(i+1),i?W-side:0,cross,side,Math.min(3,H-cross-front),Math.min(1.8,ceilingHeight),{rows,cols,zone:'Perimeter',custom:{},accessSide:horizontal?(i?'top':'bottom'):(i?'left':'right')});}
 return validateLayout(l);
}
function generatePerimeter(o){const {width,height,ceilingHeight,aisleWidth,rackDepth,racks,rows,cols}=o,front=Math.max(2,aisleWidth+1),length=round((height-front-aisleWidth-(racks-1)*.15)/racks);if(width<2*rackDepth+aisleWidth||length<.5)throw Error('Perimeter shelves do not fit with the requested walking clearance');const fixtures=[];for(let i=0;i<2;i++)for(let j=0;j<racks;j++)fixtures.push({id:'perim-'+i+'-'+j,type:'shelf',name:'Perimeter '+(i?'right':'left')+' '+(j+1),x:round(i?width-rackDepth:0),y:round(aisleWidth+j*(length+.15)),w:round(rackDepth),h:length,z:Math.min(1.8,ceilingHeight),rows,cols,zone:'Perimeter',custom:{},accessSide:i?'left':'right'});fixtures.push({id:'entry',name:'Entrance',type:'entrance',x:round(o.entrance==='left'?.15:o.entrance==='right'?width-1.35:(width-1.2)/2),y:round(height-.5),w:1.2,h:.5,z:.05});return validateLayout({unit:'m',width:round(width),height:round(height),ceilingHeight:round(ceilingHeight),levels:['Section','Aisle','Rack','Shelf level','Slot'],fixtures})}
export function assessLayout(layout){
 validateLayout(layout);
 const entry=layout.fixtures.find(f=>f.type==='entrance'),shelves=layout.fixtures.filter(f=>f.type==='shelf');
 if(!entry||!shelves.length)throw Error('Add an entrance and at least one shelf before verifying the layout.');
 const result=measuredRoute(layout,null,shelves.map(f=>f.id));
 if(result.unreachable.length)throw Error('Unreachable racks: '+result.unreachable.map(id=>shelves.find(f=>f.id===id)?.name).join(', ')+'. Leave clear walking passages.');
 return {shelves:shelves.length,checkpoints:layout.fixtures.filter(f=>['aisle','entrance'].includes(f.type)).length};
}
// Isolated dark, axis-aligned rectangular outlines/fills are only suggestions, never confirmed geometry.
export function detectRectangles(rgba,w,h){
 const seen=new Uint8Array(w*h),out=[],dark=i=>rgba[i*4+3]>100&&Math.max(rgba[i*4],rgba[i*4+1],rgba[i*4+2])<145;
 for(let i=0;i<w*h;i++){
  if(seen[i]||!dark(i))continue;
  const q=[i];seen[i]=1;let minX=w,minY=h,maxX=0,maxY=0;
  for(let k=0;k<q.length;k++){const n=q[k],x=n%w,y=Math.floor(n/w);minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
   for(const j of [x>0?n-1:-1,x<w-1?n+1:-1,y>0?n-w:-1,y<h-1?n+w:-1])if(j>=0&&!seen[j]&&dark(j)){seen[j]=1;q.push(j)}
  }
  const rw=maxX-minX+1,rh=maxY-minY+1;
  if(rw<8||rh<8||rw>w*.85||rh>h*.85||Math.max(rw,rh)/Math.min(rw,rh)>18)continue;
  let hits=0,total=0;for(let x=minX;x<=maxX;x++){for(const y of [minY,maxY]){total++;if(dark(y*w+x))hits++}}for(let y=minY;y<=maxY;y++){for(const x of [minX,maxX]){total++;if(dark(y*w+x))hits++}}
  if(hits/total>.65)out.push({x:minX/w,y:minY/h,w:rw/w,h:rh/h});
 }
 return out.slice(0,120);
}
