import {ProductPhoto} from './ProductPhoto.jsx';
import React from 'react';
import {floors} from '../server/floors.js';
import {slotSpot} from '../server/slots.js';

const ordinal=n=>{const s=['th','st','nd','rd'],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0])};

/* Plain-language description of one product location. Row 1 is the top shelf, column 1 is the left-most slot
   when standing in front of the rack. */
export function describeSpot(loc,rack,floorName){
  if(!loc||!rack)return null;
  const rows=rack.rows||1,cols=rack.cols||1;
  const vertical=rows===1?'the only shelf':loc.row===1?'the top shelf':loc.row===rows?'the bottom shelf':ordinal(loc.row)+' shelf from the top';
  const horizontal=cols===1?'the only slot':loc.col===1?'the far left slot':loc.col===cols?'the far right slot':ordinal(loc.col)+' slot from the left';
  return {vertical,horizontal,rows,cols,where:[floorName,rack.zone,rack.name].filter(Boolean).join(' · ')};
}

function RackFront({rack,loc}){
  const rows=rack.rows||1,cols=rack.cols||1,cw=Math.max(18,Math.min(54,420/cols)),ch=Math.max(26,Math.min(60,280/rows)),pad=46;
  const W=cols*cw+pad*2,H=rows*ch+pad+24;
  return <svg className="where-rack" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Front view of ${rack.name}: ${rows} shelves by ${cols} slots. Your item is on shelf ${loc.row} from the top, slot ${loc.col} from the left.`}>
    <text x={W/2} y="16" textAnchor="middle" className="where-axis">LEFT ◀  front of rack  ▶ RIGHT</text>
    {Array.from({length:rows},(_,r)=><g key={r}>
      <text x={pad-8} y={24+pad/2+r*ch+ch/2+4} textAnchor="end" className="where-axis">{r+1===1?'Top':r+1===rows?'Bottom':r+1}</text>
      {Array.from({length:cols},(_,c)=>{const hit=loc.row===r+1&&loc.col===c+1;
        return <rect key={c} x={pad+c*cw+2} y={24+r*ch+2} width={cw-4} height={ch-4} rx="6" className={hit?'where-cell hit':'where-cell'}/>})}
      <rect x={pad} y={24+(r+1)*ch-1} width={cols*cw} height="3" className="where-board"/>
    </g>)}
    {(()=>{const x=pad+(loc.col-1)*cw+cw/2,y=24+(loc.row-1)*ch+ch/2;return <g className="where-pin"><circle cx={x} cy={y} r={Math.min(cw,ch)/2.6}/><text x={x} y={y+4} textAnchor="middle">★</text></g>})()}
    {cols<=12&&Array.from({length:cols},(_,c)=><text key={c} x={pad+c*cw+cw/2} y={H-4} textAnchor="middle" className="where-axis">{c+1}</text>)}
  </svg>;
}

function MiniMap({store,loc,rack}){
  const fl=floors(store.layout).find(f=>f.id===rack.floorId)||floors(store.layout)[0];
  if(!fl||!fl.width||!fl.height)return null;
  const fx=fl.fixtures||[],entrance=fx.find(f=>f.type==='entrance');
  const sp=slotSpot(rack,loc),cx=sp.x,cy=sp.y,ex=entrance?entrance.x+entrance.w/2:null,ey=entrance?entrance.y+entrance.h/2:null;
  const dist=entrance?Math.round(Math.hypot(cx-ex,cy-ey)):null;
  const fs=Math.max(fl.width,fl.height)/28;
  return <figure className="where-map"><svg viewBox={`-0.5 -0.5 ${fl.width+1} ${fl.height+1}`} role="img" aria-label={`Store floor plan. ${rack.name} is highlighted${dist!=null?`, about ${dist} metres in a straight line from the entrance`:''}.`}>
    <rect x="0" y="0" width={fl.width} height={fl.height} rx={fs} className="where-floor"/>
    {fx.filter(f=>f.w>0&&f.h>0).map(f=><rect key={f.id} x={f.x} y={f.y} width={f.w} height={f.h} rx={fs/4} className={f.type==='entrance'?'where-door':'where-fixture'}/>)}
    <rect x={sp.rect.x-fs*.15} y={sp.rect.y-fs*.15} width={sp.rect.w+fs*.3} height={sp.rect.h+fs*.3} rx={fs/4} className="where-rack-hit"/>
    <circle cx={cx} cy={cy} r={fs*1.5} className="where-ping"/>
    <text x={cx} y={Math.max(fs*1.2,rack.y-fs*0.5)} textAnchor="middle" fontSize={fs*1.3} className="where-label">{rack.name}</text>
    {entrance&&<text x={ex} y={Math.min(fl.height-fs*.5,ey+fs*2)} textAnchor="middle" fontSize={fs*1.2} className="where-label">Entrance</text>}
  </svg>
  <figcaption className="small muted">{dist!=null?`About ${dist} m from the entrance in a straight line. `:''}Tap “Show walking route” for the way to walk.</figcaption></figure>;
}

export default function WhereIsIt({product,store,loc,rack,onRoute,close,Sheet,Button}){
  const spot=describeSpot(loc,rack,rack?.floorName);
  if(!spot)return null;
  return <Sheet title="Exactly where is it?" close={close}>
    <div className="where">
      <ProductPhoto product={product}/><h3>{product.name}{product.packageSize?' · '+product.packageSize:''}</h3>
      <p className="where-sentence" aria-live="polite"><strong>{spot.where}</strong><br/>On <strong>{spot.vertical}</strong>, in <strong>{spot.horizontal}</strong>.</p>
      <p className="small muted">Stand facing the rack. Shelves are counted from the top, slots from your left. This rack has {spot.rows} shelf{spot.rows===1?'':'s'} with {spot.cols} slot{spot.cols===1?'':'s'} each.</p>
      <RackFront rack={rack} loc={loc}/>
      <MiniMap store={store} loc={loc} rack={rack}/>
      <div className="row-actions"><Button primary onClick={()=>{close();onRoute(product)}}>Show walking route</Button><Button onClick={close}>Close</Button></div>
    </div>
  </Sheet>;
}
