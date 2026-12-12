import React,{useEffect,useState} from 'react';

export async function preparePhoto(file,{removeBackground=true}={}){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20*1024*1024)throw Error('Choose a PNG, JPEG or WebP image below 20 MB');
 let bitmap,release=()=>{};
 if(typeof createImageBitmap==='function'){bitmap=await createImageBitmap(file);release=()=>bitmap.close()}
 else{const url=URL.createObjectURL(file);try{bitmap=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Cannot open image'));img.src=url})}catch(e){URL.revokeObjectURL(url);throw e}release=()=>URL.revokeObjectURL(url)}
 const scale=Math.min(1,512/Math.max(bitmap.width,bitmap.height));
 const w=Math.max(1,Math.round(bitmap.width*scale)),h=Math.max(1,Math.round(bitmap.height*scale));
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d',{willReadFrequently:removeBackground});ctx.drawImage(bitmap,0,0,w,h);release();
 // Only remove a contiguous near-white studio backdrop. Preserve colored and enclosed product pixels.
 if(removeBackground){
  const frame=ctx.getImageData(0,0,w,h),d=frame.data;
  const nearWhite=i=>d[i*4+3]<12||(Math.min(d[i*4],d[i*4+1],d[i*4+2])>=240&&Math.max(d[i*4],d[i*4+1],d[i*4+2])-Math.min(d[i*4],d[i*4+1],d[i*4+2])<=15);
  const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);let head=0,tail=0;
  const add=i=>{if(!seen[i]&&nearWhite(i)){seen[i]=1;queue[tail++]=i}};
  for(let x=0;x<w;x++){add(x);add((h-1)*w+x)}for(let y=0;y<h;y++){add(y*w);add(y*w+w-1)}
  while(head<tail){const i=queue[head++],x=i%w,y=Math.floor(i/w);d[i*4+3]=0;if(x)add(i-1);if(x<w-1)add(i+1);if(y)add(i-w);if(y<h-1)add(i+w)}
  ctx.putImageData(frame,0,0);
 }
 const result=canvas.toDataURL('image/webp',.85);
 if(!result.startsWith('data:image/webp;')&&!result.startsWith('data:image/png;'))throw Error('Could not process image');
 if(result.length>950000)throw Error('Image could not be compressed; choose a smaller photo');
 return result
}
export function PhotoCredits({api}){
 const [rows,setRows]=useState([]),[offset,setOffset]=useState(0),[error,setError]=useState('');
 useEffect(()=>{document.title='Photo credits · MartItemFinder'},[]);
 useEffect(()=>{let live=true;api('/photo-credits?offset='+offset).then(r=>{if(live)setRows(r)}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[offset]);
 return <main className="legal-page"><a href="/" className="brand"><img src="/icon.svg" alt="MartItemFinder"/><strong>MartItemFinder</strong></a><h1>Product photo credits</h1><section className="surface panel stack"><p>Photographs are provided by authorized contributors and open catalogues. Where available, attribution and licence details are listed here. Photographs may be resized and compressed for display.</p>{error&&<p className="danger">{error}</p>}{!rows.length&&<p>No externally attributed photos on this page.</p>}{rows.map((r,i)=><div key={i}><strong>{r.name} {r.packageSize}</strong><p>{r.photo.imageArtist||r.photo.imageSource||''}{r.photo.imageCreditUrl&&<> · <a href={r.photo.imageCreditUrl} target="_blank" rel="noopener noreferrer">Photo source</a></>}{r.photo.imageLicense&&<> · {r.photo.imageLicenseUrl?<a href={r.photo.imageLicenseUrl} target="_blank" rel="noopener noreferrer">{r.photo.imageLicense}</a>:r.photo.imageLicense}</>}</p></div>)}<div className="row-actions"><button className="btn" disabled={!offset} onClick={()=>setOffset(o=>Math.max(0,o-100))}>Previous</button><button className="btn" disabled={rows.length<100} onClick={()=>setOffset(o=>o+100)}>Next</button></div><a href="/">Return home</a></section></main>
}
