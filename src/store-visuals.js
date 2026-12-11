import {rackFace} from '../server/slots.js';
const palette=[0xbca1a6,0x647e9b,0xc49d52,0x64887a,0x806f9e,0xc28664,0x648b9b,0xb9b5ab];
const hash=s=>{let h=7;for(const ch of String(s||''))h=(h*31+ch.charCodeAt(0))>>>0;return h};
export const rackHeight=f=>Number(f.z)>0?Number(f.z):({shelf:1.8,wall:2.8,checkout:1.05,lift:2.6,stairs:1.5,refrigerator:1.9,display:1.1,pillar:2.8,door:2.2,restricted:.05}[f.type]||.05);
export function rackGeometry(f){
 const face=rackFace(f),horizontal=face==='top'||face==='bottom',length=horizontal?f.w:f.h,depth=horizontal?f.h:f.w,height=rackHeight(f);
 const rotation={bottom:0,top:Math.PI,right:Math.PI/2,left:-Math.PI/2}[face];
 const rows=Math.max(1,Math.min(30,Math.floor(f.rows||1))),cols=Math.max(1,Math.min(30,Math.floor(f.cols||1)));
 return {face,length,depth,height,rotation,rows,cols,tier:height/rows,cell:length/cols};
}
export function rackSlot(f,row,col){
 const g=rackGeometry(f);if(!Number.isInteger(row)||!Number.isInteger(col)||row<1||row>g.rows||col<1||col>g.cols)return null;
 return {...g,x:-g.length/2+(col-.5)*g.cell,y:(g.rows-row)*g.tier,row,col};
}
export function rackStock(products,f){
 const slots=new Map();
 for(const p of products||[])for(const l of p.locations||[]){
  if(l.shelf!==f.id||!Number.isInteger(l.quantity)||l.quantity<=0)continue;
  const slot=rackSlot(f,l.row,l.col);if(!slot)continue;
  const key=l.row+':'+l.col,list=slots.get(key)||[];
  list.push({product:p,quantity:l.quantity,fixtureId:f.id,...slot});slots.set(key,list);
 }
 return [...slots.values()].flatMap(list=>list.map((v,i)=>({...v,split:list.length,index:i})));
}
export function productLook(p){
 const t=((p.name||'')+' '+(p.category||'')+' '+(p.description||'')).toLowerCase();
 let color=palette[hash((p.brand||'')+' '+p.name)%palette.length];let shape='box',width=.65,height=.8,depth=.48;
 if(!p.brand&&/\b(apples?|tomato(?:es)?|potato(?:es)?|onions?|oranges?|lemons?|eggs?|bananas?)\b/.test(String(p.name||'').toLowerCase())&&!/juice|sauce|ketchup|powder|chips|packet|carton|packaged|biscuit|noodle|masala|cake|bread|candy|jam|pickle|flavour|flavor|cream/.test(t)){
  shape=/\bbananas?\b/.test(t)?'banana':'produce';color=/tomato|apple/.test(t)?0xb63f34:/orange/.test(t)?0xe68b29:/lemon|banana/.test(t)?0xe1c454:/onion/.test(t)?0x9e5662:/egg/.test(t)?0xf0e3ce:0xaa885f;width=.65;height=.52;depth=.62;
 }
 else if(/toothpaste|ointment|\btube\b/.test(t)){shape='tube';width=.48;height=.8;depth=.28}
 else if(/shampoo|handwash|hand wash|conditioner|detergent liquid|cleaner|water|juice|beverage|cola|oil|sauce|ketchup|drink|syrup|squash/.test(t)){shape='bottle';width=.49;height=.9;depth=.55}
 else if(/milk.*(packet|pouch)|\bpouch\b|rice|flour|atta|sugar|dal|pulse|lentil|grain|salt|snack|chips|bhujia|kurkure|noodle|pasta|namkeen|spice|masala|seed|detergent powder/.test(t)){shape='pouch';width=.84;height=.8;depth=.46}
 else if(/\bcan\b|\bcanned\b|\btinned\b|\btin\b/.test(t)){shape='can';width=.58;height=.7;depth=.58}
 else if(/\bjar\b|coffee|jam|pickle|spread/.test(t)){shape='jar';width=.63;height=.7;depth=.58}
 else if(/yogurt|yoghurt|curd|cream|ice cream|\btub\b/.test(t)){shape='tub';width=.72;height=.45;depth=.64}
 else if(/milk|carton|cereal|soap|biscuits|chocolate|butter|cheese/.test(t)){shape='box';width=.72;height=.65;depth=.48}
 const m=String(p.packageSize||'').toLowerCase().match(/([\d.]+)\s*(kg|ml|litres?|liters?|g|l)\b/);
 let scale=1;if(m){let v=Number(m[1]);if(m[2]==='g'||m[2]==='ml')v/=1000;scale=Math.max(.72,Math.min(1.12,.78+Math.log10(1+v*3)*.32))}
 return {shape,color,width,height,depth,scale};
}
// Real package photographs must not be confused with the generic/illustrative food previews.
export function packagePhoto(p){
 const src=String(p.image||'');
 if(!/^(?:https:\/\/|\/product-photos\/|\/branch-product-photos\/|data:image\/(?:jpeg|png|webp);base64,)/.test(src))return '';
 if(/representative|illustrative|generic product photograph/i.test(p.imageMatch||''))return '';
 return src;
}
export function stockSignature(products){return products==null?'loading':JSON.stringify(products.map(p=>[p.id,p.name,p.brand,p.packageSize,p.category,p.description,p.price,p.image,p.imageMatch,p.locations]))}
