// Grid A* routing around physical fixtures. Coordinates are integer floor-plan cells.
export function route(layout, start, targets) {
 const W=layout.width||20,H=layout.height||14, blocked=new Set();
 for(const f of layout.fixtures||[]) if(['shelf','wall','checkout'].includes(f.type)) for(let x=f.x;x<f.x+f.w;x++)for(let y=f.y;y<f.y+f.h;y++)blocked.add(x+','+y);
 const key=p=>p.x+','+p.y, valid=p=>p.x>=0&&p.y>=0&&p.x<W&&p.y<H&&!blocked.has(key(p)), dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
 const access=f=>{const a=[];for(let x=f.x-1;x<=f.x+f.w;x++)for(let y=f.y-1;y<=f.y+f.h;y++)if(((x===f.x-1||x===f.x+f.w)&&(y>=f.y&&y<f.y+f.h)||(y===f.y-1||y===f.y+f.h)&&(x>=f.x&&x<f.x+f.w))&&valid({x,y}))a.push({x,y});return a};
 function path(a,b){if(!valid(a)||!valid(b))return null;const open=[{p:a,g:0,f:dist(a,b)}],g=new Map([[key(a),0]]),parent=new Map();while(open.length){open.sort((a,b)=>a.f-b.f);const cur=open.shift();if(cur.g!==g.get(key(cur.p)))continue;if(key(cur.p)===key(b)){let p=b,res=[p];while(parent.has(key(p))){p=parent.get(key(p));res.unshift(p)}return res}for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const p={x:cur.p.x+dx,y:cur.p.y+dy},k=key(p),n=cur.g+1;if(valid(p)&&n<(g.get(k)??Infinity)){g.set(k,n);parent.set(k,cur.p);open.push({p,g:n,f:n+dist(p,b)})}}}return null}
 let current=start,remaining=[...new Set(targets)],points=[start],order=[],unreachable=[];
 while(remaining.length){let best=null;for(const id of remaining){const f=layout.fixtures.find(f=>f.id===id);if(!f)continue;for(const p of access(f)){const r=path(current,p);if(r&&(!best||r.length<best.r.length))best={id,r}}}if(!best){unreachable=remaining;break}order.push(best.id);points.push(...best.r.slice(1));current=best.r.at(-1);remaining=remaining.filter(x=>x!==best.id)}
 return {points,order,unreachable,steps:points.length-1};
}
export function distance(a,b){if(!a||!b||a.lat==null||a.lng==null||b.lat==null||b.lng==null)return null;const rad=x=>x*Math.PI/180;const d= Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lng-a.lng)/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.min(1,d)))}
