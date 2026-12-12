import React,{useEffect,useState} from 'react';
import {Package} from 'lucide-react';
import {photoPreview} from './photo-preview.js';
export function ProductPhoto({product,compact=false}){
 const src=product?.image||'',preview=photoPreview(product),[failed,setFailed]=useState([]);
 const source=src&&!failed.includes(src)?src:preview&&!failed.includes(preview)?preview:'';
 const aiGenerated=!!source&&source===src&&/AI-generated/i.test(product?.imageMatch||'');
 const illustrative=!!source&&source===preview;
 useEffect(()=>setFailed([]),[src,preview]);
 return <div className={'product-photo '+(compact?'compact':'')}><div className={'product-photo-frame '+(!source?'photo-placeholder':'')} style={{position:'relative'}}>{source?<><img src={source} alt={(product.name||'Product')+(illustrative?' (illustrative photograph of the food, not the branded package)':aiGenerated?' (AI-rendered from a verified reference)':'')} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(old=>old.includes(source)?old:[...old,source])}/>{(illustrative||aiGenerated)&&<span style={{position:'absolute',right:5,bottom:5,background:'rgba(255,255,255,.92)',color:'#333',fontSize:10,padding:'2px 5px',borderRadius:5,lineHeight:1.1}} title={aiGenerated?"AI-rendered image based on a verified reference; packaging may differ":"Photograph of the food, not the exact branded package"}>{aiGenerated?"AI preview":"Illustrative"}</span>}</>:<span role="img" aria-label="Product photograph not available"><Package size={compact?24:34} strokeWidth={1.5}/></span>}</div></div>
}
export const photoStatus=p=>p.image?(/AI-generated/i.test(p.imageMatch||'')?'AI-rendered image':p.imageLibraryId?'Automatic photo':'Manual photo'):p.imageStatus==='not_found'?'No verified match':p.imageStatus==='retry'?'Retry scheduled':p.imageStatus==='review'?'Automatic retry scheduled':'Waiting for photo';
