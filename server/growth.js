import {fixtures} from './floors.js';
import {normalize} from './catalog.js';
import {recommendProducts} from './retail.js';
export const isoDay=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export const dayPlus=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10);
export function rackMap(layout){return new Map(fixtures(layout).filter(f=>f.type==='shelf').map(f=>[f.id,f]))}
export function validateGrowth(input,layout){
 const racks=rackMap(layout),promoted=input.promoted||[];
 if(!Array.isArray(promoted)||promoted.length>12||new Set(promoted.map(x=>x.rackId)).size!==promoted.length||promoted.some(x=>!racks.has(x.rackId)||!['offer','new'].includes(x.kind)))throw Error('Select up to 12 distinct mapped racks and a promotion type');
 return {promoted:promoted.map(x=>({rackId:x.rackId,kind:x.kind,title:String(x.title||'').trim().slice(0,100)})),pickupEnabled:input.pickupEnabled===true};
}
export function browseTargets(layout,targets,slots,promoted){
 const map=rackMap(layout),existing=new Set(targets.map(t=>slots?.[t]?.rackId||t));
 return [...new Set(promoted.filter(x=>map.has(x.rackId)&&!existing.has(x.rackId)).map(x=>x.rackId))].slice(0,6);
}
export function browseResult(run,layout,targets,slots,promoted,mode){
 const direct=run(targets);if(mode!=='browse'||!targets.length||direct.unreachable.length)return {...direct,mode:'fastest',promotedStops:[]};
 const extra=browseTargets(layout,targets,slots,promoted);let result=direct;
 // Never add a promotion if it makes a requested item unreachable.
 for(const id of extra){const candidate=run([...targets,...result.order.filter(t=>!targets.includes(t)),id]);if(!candidate.unreachable.length)result=candidate}
 const racks=rackMap(layout),visited=new Set(result.order.map(t=>slots?.[t]?.rackId||t));
 return {...result,mode:'browse',directDistance:direct.distanceMeters??direct.steps,promotedStops:promoted.filter(x=>visited.has(x.rackId)&&racks.has(x.rackId)).map(x=>({...x,name:racks.get(x.rackId).name,floorName:racks.get(x.rackId).floorName}))};
}
const gap=(a,b)=>Math.hypot(Math.max(a.x-b.x-b.w,b.x-a.x-a.w,0),Math.max(a.y-b.y-b.h,b.y-a.y-a.h,0));
export function nearbyRelated(products,anchor,layout){
 const racks=rackMap(layout),locs=(p)=>p.locations?.filter(l=>l.quantity>0).map(l=>racks.get(l.shelf)).filter(Boolean)||[],orig=locs(anchor);
 const words=normalize(anchor.name),related=new Set(recommendProducts(products,anchor.name).complementary.map(p=>p.id));
 const pantry=['rice','dal','lentil','chilli','chili','spice','masala','oil','ghee','flour','atta'];
 return products.filter(p=>p.id!==anchor.id&&p.quantity>0&&(related.has(p.id)||pantry.some(w=>words.includes(w))&&pantry.some(w=>normalize(p.name).includes(w))||normalize(anchor.category)&&normalize(anchor.category)===normalize(p.category))).map(p=>{
 const d=Math.min(Infinity,...orig.flatMap(a=>locs(p).filter(b=>a.floorId===b.floorId&&(a.zone&&a.zone===b.zone||gap(a,b)<=4)).map(b=>gap(a,b))));
 return {p,d};
 }).filter(x=>x.d<=4).sort((a,b)=>a.d-b.d||Number(related.has(b.p.id))-Number(related.has(a.p.id))||a.p.name.localeCompare(b.p.name)).slice(0,3).map(x=>({...x.p,nearDistance:Math.round(x.d*10)/10}));
}
export function pickupQuantity(v){const n=Number(v);if(!Number.isInteger(n)||n<1||n>20)throw Error('Choose a quantity from 1 to 20');return n}
export function deductStock(product,quantity){if(product.quantity<quantity)throw Error('Stock has changed; cannot complete pickup');let left=quantity;const locations=product.locations.map(l=>{const n=Math.min(left,l.quantity);left-=n;return {...l,quantity:l.quantity-n}});if(left)throw Error('Shelf stock is insufficient');return {...product,locations,quantity:product.quantity-quantity,updatedAt:new Date().toISOString()}}
export function pilotSummary(rows){const sum=phase=>rows.filter(r=>r.phase===phase).reduce((a,r)=>({days:a.days+1,questions:a.questions+r.questions,minutes:a.minutes+r.minutes,receipts:a.receipts+r.receipts,sales:a.sales+Number(r.sales)}),{days:0,questions:0,minutes:0,receipts:0,sales:0});const baseline=sum('baseline'),pilot=sum('pilot');const avg=x=>x.receipts?x.sales/x.receipts:null,perDay=x=>x.days?x.minutes/x.days:null;return {baseline,pilot,baselineBasket:avg(baseline),pilotBasket:avg(pilot),dailyMinutesSaved:baseline.days&&pilot.days?perDay(baseline)-perDay(pilot):null,dailyQuestionsSaved:baseline.days&&pilot.days?baseline.questions/baseline.days-pilot.questions/pilot.days:null,basketChange:avg(baseline)!=null&&avg(pilot)!=null?avg(pilot)-avg(baseline):null}}
