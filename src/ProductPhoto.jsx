import React,{useEffect,useState} from 'react';
import {Package} from 'lucide-react';
export function ProductPhoto({product,compact=false}){
 const src=product?.image||'', [failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[src]);
 const valid=!!src&&!failed;
 return <div className={'product-photo '+(compact?'compact':'')}><div className={'product-photo-frame '+(!valid?'photo-placeholder':'')}>{valid?<img src={src} alt={product.name||'Product photograph'} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>:<span role="img" aria-label="Product photograph not available"><Package size={compact?24:34} strokeWidth={1.5}/></span>}</div></div>
}
export const photoStatus=p=>p.image?(p.imageLibraryId?'Shared photo':'Manual photo'):p.imageStatus==='not_found'?'No verified match':p.imageStatus==='retry'?'Retry scheduled':'Waiting for photo';
