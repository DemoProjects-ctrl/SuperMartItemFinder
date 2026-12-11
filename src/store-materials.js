import * as THREE from 'three';
import {packagePhoto} from './store-visuals.js';
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
export function floorTexture(width,height){
 const c=canvas(256,256),ctx=c.getContext('2d');ctx.fillStyle='#d8d6d0';ctx.fillRect(0,0,256,256);
 const gradient=ctx.createLinearGradient(0,0,256,256);gradient.addColorStop(0,'#f0eee7');gradient.addColorStop(.55,'#e7e5df');gradient.addColorStop(1,'#dcdad3');ctx.fillStyle=gradient;ctx.fillRect(2,2,252,252);
 let seed=29;for(let i=0;i<7500;i++){seed=(seed*1664525+1013904223)>>>0;const x=seed%256;seed=(seed*1664525+1013904223)>>>0;const y=seed%256;ctx.fillStyle=i%2?'rgba(80,74,62,.027)':'rgba(255,255,255,.09)';ctx.fillRect(x,y,1,1)}
 ctx.strokeStyle='rgba(255,255,255,.8)';ctx.strokeRect(3,3,249,249);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(width/.6,height/.6);t.anisotropy=4;return t;
}
function fitText(ctx,text,x,y,maxWidth,fontSize,weight='700'){
 let size=fontSize;do{ctx.font=weight+' '+size+'px Arial';if(ctx.measureText(text).width<=maxWidth)break;size--}while(size>12);
 ctx.fillText(text,x,y,maxWidth);
}
function wrap(ctx,text,x,y,width,maxLines=3){
 const words=String(text||'').split(/\s+/);let row='',lines=[];
 for(const word of words){const next=row?row+' '+word:word;if(row&&ctx.measureText(next).width>width){lines.push(row);row=word}else row=next}
 if(row)lines.push(row);
 lines.slice(0,maxLines).forEach((l,i)=>ctx.fillText(l,x,y+i*29,width));
}
export function signTexture(title,detail='',bg='#263b48',fg='#ffffff'){
 const c=canvas(512,192),ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,512,192);ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';
 fitText(ctx,title,256,detail?70:96,475,48);if(detail)fitText(ctx,detail,256,132,475,25,'600');
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
export function productTexture(p,look,onReady){
 const c=canvas(256,384),ctx=c.getContext('2d'),t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
 let active=true;
 const draw=(photo=null)=>{
  if(!active)return;
  ctx.clearRect(0,0,256,384);
  if(photo){
   // Preserve the real photo and its proportions instead of stretching logos or altering packaging.
   ctx.clearRect(0,0,256,384);
   const ratio=Math.min(250/photo.naturalWidth,378/photo.naturalHeight),W=photo.naturalWidth*ratio,H=photo.naturalHeight*ratio;
   ctx.drawImage(photo,(256-W)/2,(384-H)/2,W,H);
   // Remove only edge-connected nearly-white background in the rendering copy.
   try{const frame=ctx.getImageData(0,0,256,384),d=frame.data,seen=new Uint8Array(256*384),queue=new Int32Array(256*384);let head=0,tail=0,opaque=0,removed=0;for(let i=3;i<d.length;i+=4)if(d[i]>10)opaque++;
    const add=i=>{if(seen[i])return;seen[i]=1;const j=i*4;if(d[j+3]<10||(Math.min(d[j],d[j+1],d[j+2])>244&&Math.max(d[j],d[j+1],d[j+2])-Math.min(d[j],d[j+1],d[j+2])<12))queue[tail++]=i};
    for(let x=0;x<256;x++){add(x);add(383*256+x)}for(let y=0;y<384;y++){add(y*256);add(y*256+255)}
    while(head<tail){const i=queue[head++],x=i%256,y=Math.floor(i/256);if(d[i*4+3]>10)removed++;d[i*4+3]=0;if(x)add(i-1);if(x<255)add(i+1);if(y)add(i-256);if(y<383)add(i+256)}if(removed<opaque*.72)ctx.putImageData(frame,0,0)
   }catch{}
  }else{
   const shade='#'+look.color.toString(16).padStart(6,'0'),g=ctx.createLinearGradient(0,0,256,384);g.addColorStop(0,shade);g.addColorStop(.55,'#f5f3ed');g.addColorStop(1,shade);
   ctx.fillStyle=g;ctx.fillRect(0,0,256,384);ctx.fillStyle='rgba(255,255,255,.82)';ctx.fillRect(13,61,230,250);ctx.fillStyle='#21303a';ctx.textAlign='center';ctx.textBaseline='middle';
   fitText(ctx,p.brand||'Product',128,92,218,33);ctx.font='700 27px Arial';wrap(ctx,p.name||'Product',128,150,218,4);fitText(ctx,p.packageSize||'',128,287,200,26,'600');ctx.fillStyle='#394b58';fitText(ctx,'MODELLED PACK',128,350,215,18,'600');
  }
  t.needsUpdate=true;onReady?.()
 };
 draw();const src=packagePhoto(p);
 if(src){const im=new Image();if(/^https:\/\//.test(src)&&!src.startsWith(location.origin+'/'))im.crossOrigin='anonymous';im.onload=()=>{if(im.naturalWidth&&im.naturalHeight)draw(im)};im.src=src}
 return {texture:t,cancel:()=>{active=false}};
}
