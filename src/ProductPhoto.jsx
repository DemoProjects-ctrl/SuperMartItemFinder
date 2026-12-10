import React,{useEffect,useState} from 'react';
import {Package} from 'lucide-react';

export function ProductPhoto({product,compact=false,credit=true}){
 const src=product?.image||'', [failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[src]);
 const valid=!!src&&!failed,source=product?.imageSource,link=product?.imageCreditUrl;
 return <div className={'product-photo '+(compact?'compact':'')}>
  <div className={'product-photo-frame '+(!valid?'photo-placeholder':'')}>
   {valid?<img src={src} alt={product.name+(product.packageSize?' · '+product.packageSize:'')} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>:<><Package size={compact?24:34} strokeWidth={1.5}/>{!compact&&<small>Photo unavailable</small>}</>}
  </div>
  {credit&&valid&&source&&link&&<small className="photo-credit"><a href={link} target="_blank" rel="noopener noreferrer">Photo: {source}</a> · <a href="https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/tutorials/license-be-on-the-legal-side/" target="_blank" rel="noopener noreferrer">CC BY-SA</a></small>}
 </div>
}
export const photoStatus=p=>p.image?(p.imageSource?'Auto-matched':'Manual photo'):p.imageStatus==='not_found'?'No reliable match':p.imageStatus==='retry'?'Retry scheduled':'Waiting for photo';
