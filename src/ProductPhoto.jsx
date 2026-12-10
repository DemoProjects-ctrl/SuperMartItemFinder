import React,{useEffect,useState} from 'react';
import {Package} from 'lucide-react';

export function ProductPhoto({product,compact=false,credit=true}){
 const src=product?.image||'', [failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[src]);
 const valid=!!src&&!failed,source=product?.imageSource,link=product?.imageCreditUrl,representative=product?.imageMatch?.startsWith('representative');
 const missing=failed?'Photo could not load':product?.imageStatus==='not_found'?'No verified photo found':product?.imageStatus==='retry'?'Photo lookup retrying':'Finding product photo…';
 return <div className={'product-photo '+(compact?'compact':'')}>
  <div className={'product-photo-frame '+(!valid?'photo-placeholder':'')}>
   {valid?<img src={src} alt={product.name+(product.packageSize?' · '+product.packageSize:'')} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>:<><Package size={compact?24:34} strokeWidth={1.5}/>{!compact&&<small>{missing}</small>}</>}
  </div>
  {valid&&product.imageMatch==='name match (barcode differs)'&&<small className="photo-credit">Name match · catalogue barcode differs</small>}
  {valid&&representative&&<small className="photo-credit">{product.imageMatch==='representative pack'?'Representative packaging · size not specified':'Representative item · packaging may vary'}</small>}
  {credit&&valid&&source&&link&&<small className="photo-credit"><a href={link} target="_blank" rel="noopener noreferrer">Photo: {product.imageArtist||source}</a> · <a href={product.imageLicenseUrl||'https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/tutorials/license-be-on-the-legal-side/'} target="_blank" rel="noopener noreferrer">{product.imageLicense||'CC BY-SA'}</a></small>}
 </div>
}
export const photoStatus=p=>p.image?(p.imageSource?(p.imageMatch?.startsWith('representative')?'Representative photo':'Auto-matched'):'Manual photo'):p.imageStatus==='not_found'?'No reliable match':p.imageStatus==='retry'?'Retry scheduled':'Waiting for photo';
