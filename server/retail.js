import {normalize,searchScore,packageKey} from './catalog.js';
const text=(v,n=120)=>String(v??'').trim().slice(0,n);
const cents=n=>Math.round(Number(n)*100);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function validateOffer(input,products){
 const title=text(input?.title),description=text(input?.description,500),items=input?.items;
 if(!title||!Array.isArray(items)||!items.length||items.length>8)throw Error('Enter a title and 1–8 products');
 const seen=new Set(),map=new Map(products.map(p=>[p.id,p]));let total=0;
 const lines=items.map(v=>{const p=map.get(v.productId),quantity=Number(v.quantity);if(!p||seen.has(p.id)||!Number.isInteger(quantity)||quantity<1||quantity>20)throw Error('Choose distinct products from this branch and quantities 1–20');seen.add(p.id);total+=cents(p.price)*quantity;return {productId:p.id,quantity}});
 const offerPrice=Number(input.offerPrice),pointsCost=Number(input.pointsCost??0);if(input.offerPrice===''||input.offerPrice==null||!Number.isFinite(offerPrice)||offerPrice<0||cents(offerPrice)>=total||Math.abs(offerPrice*100-cents(offerPrice))>1e-6)throw Error('Offer price must be lower than the regular total and nonnegative');
 if(!Number.isInteger(pointsCost)||pointsCost<0||pointsCost>100000)throw Error('Points cost must be 0–100000');
 if(!day(input.startsOn)||!day(input.endsOn)||input.startsOn>input.endsOn)throw Error('Choose a valid start and end date');
 return {title,description,items:lines,offerPrice,pointsCost,startsOn:input.startsOn,endsOn:input.endsOn,active:input.active!==false};
}
export function offerView(o,products,today=new Date().toISOString().slice(0,10)){
 if(!o.active||o.startsOn>today||o.endsOn<today)return null;
 const map=new Map(products.map(p=>[p.id,p]));const lines=o.items.map(i=>({quantity:i.quantity,product:map.get(i.productId)}));
 if(lines.some(i=>!i.product||Number(i.product.quantity)<i.quantity))return null;
 const regularCents=lines.reduce((n,i)=>n+cents(i.product.price)*i.quantity,0),priceCents=cents(o.offerPrice);if(!Number.isFinite(priceCents)||priceCents<0||priceCents>=regularCents)return null;
 return {...o,offerPrice:priceCents/100,regularTotal:regularCents/100,savings:(regularCents-priceCents)/100,lines};
}
const groups=[['pasta','sauce','cheese','olive oil'],['noodles','ketchup','chilli sauce','soy sauce'],['bread','jam','butter','peanut butter'],['tea','biscuits','milk','sugar'],['coffee','milk','biscuits','sugar'],['rice','dal','lentils','cooking oil','ghee'],['atta','flour','ghee','dal'],['cereal','milk','yogurt'],['toothpaste','toothbrush','mouthwash'],['shampoo','conditioner']];
export function recommendProducts(products,term){
 const ranked=products.map(p=>({p,score:searchScore(p,term)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.p.name.localeCompare(b.p.name));
 const anchor=ranked[0]?.p,matched=new Set(ranked.map(x=>x.p.id)),available=ranked.filter(x=>x.p.quantity>0);const words=normalize(anchor?.name||term),same=(p)=>anchor&&normalize(p.category)===normalize(anchor.category)&&normalize(p.category)!=='';
 const groupKeys=groups.filter(g=>g.some(k=>words.includes(k))).flat().filter(k=>!words.includes(k));
 const complementary=products.filter(p=>p.quantity>0&&!matched.has(p.id)).map(p=>({p,score:groupKeys.reduce((n,k)=>n+(normalize(p.name).includes(k)?3:0),0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.p.name.localeCompare(b.p.name)).slice(0,6).map(x=>x.p);
 const unmet=!available.length||(ranked[0]?.score>=80&&!ranked.some(x=>x.score===ranked[0].score&&x.p.quantity>0));
 const alternatives=!unmet?[]:products.filter(p=>p.quantity>0&&(matched.has(p.id)||same(p))).map(p=>({p,score:(matched.has(p.id)?20:0)+(anchor&&packageKey(p)&&packageKey(p)===packageKey(anchor)?3:0)})).sort((a,b)=>b.score-a.score||a.p.name.localeCompare(b.p.name)).slice(0,6).map(x=>x.p);
 return {matched:ranked.length,available:available.length,topProduct:anchor?.name||'',unmet,complementary,alternatives};
}
// Store aggregated product queries only; exclude likely contact details, long numeric IDs and free-form text.
export function demandTerm(raw){const s=String(raw??'').trim();if(s.length<3||s.length>60||/[@:/\\]|\d{6,}|\p{C}/u.test(s)||!/[\p{L}]/u.test(s)||!/^[\p{L}\p{N}\s'.-]+$/u.test(s))return '';const t=normalize(s);return t.split(' ').length<=6?t:''}
export function pointsSetting(v){const n=Number(v);if(!Number.isInteger(n)||n<0||n>1000)throw Error('Points per verified receipt must be 0–1000');return n}
export function claimBalance(current,cost,earn){if(current<cost)throw Error('Not enough reward points');return current-cost+earn}
