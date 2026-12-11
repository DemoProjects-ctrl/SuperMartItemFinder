import * as THREE from 'three';
import {packagePhoto} from './store-visuals.js';
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
export function floorTexture(width,height){
 const c=canvas(512,512),ctx=c.getContext('2d');ctx.fillStyle='#c7c5bd';ctx.fillRect(0,0,512,512);
 const shades=['#e8e5df','#ece9e3','#e5e2dc','#eae7e1','#e6e4df','#efede7','#e4e2dc','#ebe8e0'];
 for(let y=0;y<4;y++)for(let x=0;x<4;x++){const X=x*128,Y=y*128,gradient=ctx.createLinearGradient(X,Y,X+128,Y+128);gradient.addColorStop(0,shades[(x+y*3)%8]);gradient.addColorStop(1,shades[(x*3+y+2)%8]);ctx.fillStyle=gradient;ctx.fillRect(X+1.8,Y+1.8,124.4,124.4);ctx.strokeStyle='rgba(255,255,255,.63)';ctx.strokeRect(X+2.2,Y+2.2,123,123)}
 let seed=29;for(let i=0;i<28000;i++){seed=(seed*1664525+1013904223)>>>0;const x=seed%512;seed=(seed*1664525+1013904223)>>>0;const y=seed%512;ctx.fillStyle=i%2?'rgba(80,74,62,.035)':'rgba(255,255,255,.11)';ctx.fillRect(x,y,1,1)}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(width/2.4,height/2.4);t.anisotropy=4;return t;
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
export function productTexture(p,look,onReady,aspect=2/3){
 const Wc=256,Hc=Math.round(Math.max(144,Math.min(768,Wc/Math.max(.22,aspect)))),c=canvas(Wc,Hc),ctx=c.getContext('2d'),t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
 let active=true;
 const draw=(photo=null)=>{
  if(!active)return;ctx.clearRect(0,0,Wc,Hc);
  if(photo){
   // A canvas with the actual front-face aspect preserves the original package proportions.
   const ratio=Math.min((Wc-6)/photo.naturalWidth,(Hc-6)/photo.naturalHeight),W=photo.naturalWidth*ratio,H=photo.naturalHeight*ratio;
   ctx.drawImage(photo,(Wc-W)/2,(Hc-H)/2,W,H);
   // Remove only edge-connected nearly-white background in the rendering copy.
   try{const frame=ctx.getImageData(0,0,Wc,Hc),d=frame.data,seen=new Uint8Array(Wc*Hc),queue=new Int32Array(Wc*Hc);let head=0,tail=0,opaque=0,removed=0;for(let i=3;i<d.length;i+=4)if(d[i]>10)opaque++;
    const add=i=>{if(seen[i])return;seen[i]=1;const j=i*4;if(d[j+3]<10||(Math.min(d[j],d[j+1],d[j+2])>244&&Math.max(d[j],d[j+1],d[j+2])-Math.min(d[j],d[j+1],d[j+2])<12))queue[tail++]=i};
    for(let x=0;x<Wc;x++){add(x);add((Hc-1)*Wc+x)}for(let y=0;y<Hc;y++){add(y*Wc);add(y*Wc+Wc-1)}
    while(head<tail){const i=queue[head++],x=i%Wc,y=Math.floor(i/Wc);if(d[i*4+3]>10)removed++;d[i*4+3]=0;if(x)add(i-1);if(x<Wc-1)add(i+1);if(y)add(i-Wc);if(y<Hc-1)add(i+Wc)}if(removed<opaque*.72)ctx.putImageData(frame,0,0)
   }catch{}
  }else{
   ctx.save();ctx.scale(Wc/256,Hc/384);
   const shade='#'+look.color.toString(16).padStart(6,'0'),g=ctx.createLinearGradient(0,0,256,384);g.addColorStop(0,shade);g.addColorStop(.55,'#f5f3ed');g.addColorStop(1,shade);
   ctx.fillStyle=g;ctx.fillRect(0,0,256,384);ctx.fillStyle='rgba(255,255,255,.82)';ctx.fillRect(13,61,230,250);ctx.fillStyle='#21303a';ctx.textAlign='center';ctx.textBaseline='middle';
   fitText(ctx,p.brand||'Product',128,92,218,33);ctx.font='700 27px Arial';wrap(ctx,p.name||'Product',128,150,218,4);fitText(ctx,p.packageSize||'',128,287,200,26,'600');ctx.fillStyle='#394b58';fitText(ctx,'MODELLED PACK',128,350,215,18,'600');ctx.restore();
  }
  t.needsUpdate=true;onReady?.();
 };
 draw();const src=packagePhoto(p);
 if(src){const im=new Image();if(/^https:\/\//.test(src)&&!src.startsWith(location.origin+'/'))im.crossOrigin='anonymous';im.onload=()=>{if(im.naturalWidth&&im.naturalHeight)draw(im)};im.src=src}
 return {texture:t,cancel:()=>{active=false}};
}

// Fine mineral wall finish and contact occlusion textures are generated locally, never taken from the plan.
export function wallTexture(){
 const c=canvas(128,128),ctx=c.getContext('2d');ctx.fillStyle='#f1efe9';ctx.fillRect(0,0,128,128);
 let seed=197;for(let i=0;i<5800;i++){seed=(seed*1664525+1013904223)>>>0;const x=seed%128;seed=(seed*1664525+1013904223)>>>0;const y=seed%128;ctx.fillStyle=i%2?'rgba(110,101,86,.055)':'rgba(255,255,255,.16)';ctx.fillRect(x,y,1,1)}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(2,2);return t;
}
export function contactTexture(){
 const c=canvas(128,128),ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,12,64,64,64);
 g.addColorStop(0,'rgba(38,36,33,.42)');g.addColorStop(.5,'rgba(38,36,33,.28)');g.addColorStop(1,'rgba(38,36,33,0)');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
 return new THREE.CanvasTexture(c);
}
