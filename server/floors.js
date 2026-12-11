import {validateLayout,measuredRoute} from './layout.js';
export function floors(layout){return [{...layout,id:'ground',name:layout.floorName||'Ground floor',floors:undefined},...(Array.isArray(layout.floors)?layout.floors:[])]}
export function fixtures(layout){return floors(layout).flatMap(f=>f.fixtures.map(x=>({...x,floorId:f.id,floorName:f.name})))}
export function getFloor(layout,id='ground'){return floors(layout).find(f=>f.id===id)}
export function validateBuilding(layout){
 const fs=floors(layout);if(fs.length>8)throw Error('A branch may have up to eight mapped floors');
 const ids=new Set(),rackIds=new Set(),links=new Map();
 for(const f of fs){if(typeof f.id!=='string'||!f.id||ids.has(f.id)||typeof f.name!=='string'||!f.name.trim()||f.name.length>60)throw Error('Every floor needs a unique ID and name');ids.add(f.id);validateLayout(f);for(const x of f.fixtures){if(rackIds.has(x.id))throw Error('Fixture IDs must be unique throughout the building');rackIds.add(x.id);if(x.type==='stairs'||x.type==='lift'){if(!x.connection&&fs.length>1)throw Error('Assign a matching connection ID to '+x.name);if(x.connection){if(!links.has(x.connection))links.set(x.connection,[]);links.get(x.connection).push({floor:f,fixture:x})}}}
 }
 if(!fs[0].fixtures.some(x=>x.type==='entrance')||!fs.some(f=>f.fixtures.some(x=>x.type==='shelf')))throw Error('Ground floor needs an entrance and building needs shelves');
 for(const [id,matches] of links)if(matches.length!==2||matches[0].floor.id===matches[1].floor.id||matches[0].fixture.type!==matches[1].fixture.type)throw Error('Connection '+id+' must pair two stairs or two lifts on different floors');
 const result=buildingRoute(layout,null,fixtures(layout).filter(x=>x.type==='shelf').map(x=>x.id));if(result.unreachable.length)throw Error('Unreachable racks: '+result.unreachable.join(', '));
 // Check every floor connection from the entrance, even floors without stock.
 for(const f of fs.slice(1)){const targets=f.fixtures.filter(x=>x.type==='stairs'||x.type==='lift');if(!targets.length||buildingRoute(layout,null,targets.map(x=>x.id)).unreachable.length)throw Error('No walkable connection to '+f.name)}
 return {shelves:fixtures(layout).filter(x=>x.type==='shelf').length,floors:fs.length}
}
export function buildingRoute(layout,start,targets,slots){
 const fs=floors(layout),byId=new Map(fs.map(f=>[f.id,f])),all=fixtures(layout),links=new Map();for(const x of all.filter(f=>['stairs','lift'].includes(f.type)&&f.connection)){if(!links.has(x.connection))links.set(x.connection,[]);links.get(x.connection).push(x)}
 const initial=byId.get(start?.floorId||'ground');let cursor=start?{x:start.x,y:start.y}:null;let current=initial?.id||'ground',segments=[],order=[],remaining=[...new Set(targets)],distanceMeters=0;
 if(!initial)return {coordinates:'meters',segments:[],points:[],order,unreachable:remaining,steps:0,distanceMeters:0};
 // Plan a floor-to-floor path using reachable connection pairs, with deterministic BFS.
 function plan(from,point,to){const queue=[{floorId:from,point,legs:[],visited:new Set([from])}];for(let i=0;i<queue.length&&i<100;i++){const v=queue[i];if(v.floorId===to)return v;for(const x of all.filter(x=>x.floorId===v.floorId&&x.connection&&['stairs','lift'].includes(x.type))){const other=(links.get(x.connection)||[]).find(y=>y.floorId!==x.floorId&&y.type===x.type);if(!other||v.visited.has(other.floorId))continue;const r=measuredRoute(byId.get(v.floorId),v.point,[x.id]);if(r.unreachable.length||!r.points.length)continue;const nextFloor=byId.get(other.floorId);const arrival=connectionPoint(nextFloor,other);if(!arrival)continue;queue.push({floorId:other.floorId,point:arrival,legs:[...v.legs,{floorId:v.floorId,points:r.points,order:[],distanceMeters:r.distanceMeters,transition:{name:x.name,type:x.type,toFloor:other.floorId,toName:nextFloor.name}}],visited:new Set([...v.visited,other.floorId])})}}return null}
 function append(leg){segments.push(leg);distanceMeters+=leg.distanceMeters||0}
 while(remaining.length){let best=null;for(const targetFloor of fs){const ids=remaining.filter(id=>all.some(x=>x.id===(slots?.[id]?.rackId||id)&&x.floorId===targetFloor.id));if(!ids.length)continue;const p=plan(current,cursor,targetFloor.id);if(!p)continue;const r=measuredRoute(targetFloor,p.point,ids,slots);if(!r.order.length)continue;const cost=p.legs.reduce((n,l)=>n+l.distanceMeters+5,0)+r.distanceMeters;if(!best||cost<best.cost)best={p,r,f:targetFloor,cost}}
 if(!best)break;best.p.legs.forEach(append);append({floorId:best.f.id,points:best.r.points,order:best.r.order,distanceMeters:best.r.distanceMeters});current=best.f.id;cursor=best.r.points.at(-1);order.push(...best.r.order);remaining=remaining.filter(id=>!best.r.order.includes(id));
 }
 return {coordinates:'meters',segments,points:segments.find(s=>s.floorId===initial.id)?.points||[],order,unreachable:remaining,steps:segments.reduce((n,s)=>n+Math.max(0,s.points.length-1),0),distanceMeters:Math.round(distanceMeters*100)/100};
}
function connectionPoint(f,x){const step=Math.max(.25,Math.ceil(Math.max(f.width,f.height)/180*100)/100),candidates=[],x0=Math.floor(x.x/step),y0=Math.floor(x.y/step),x1=Math.ceil((x.x+x.w)/step-1e-8)-1,y1=Math.ceil((x.y+x.h)/step-1e-8)-1;for(let y=y0;y<=y1;y++)candidates.push([x0-1,y],[x1+1,y]);for(let a=x0;a<=x1;a++)candidates.push([a,y0-1],[a,y1+1]);for(const [a,b] of candidates){const p={x:(a+.5)*step,y:(b+.5)*step};if(p.x<0||p.y<0||p.x>f.width||p.y>f.height)continue;const r=measuredRoute(f,p,[x.id]);if(r.order.includes(x.id)&&r.steps===0)return p}return null}
