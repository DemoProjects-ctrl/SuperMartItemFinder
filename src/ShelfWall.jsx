import React,{useEffect,useMemo,useRef,useState} from 'react';
import {LayoutGrid,ChevronLeft,ChevronRight,X,Package} from 'lucide-react';
import {fixtures} from '../server/floors.js';
import {ProductPhoto} from './ProductPhoto.jsx';
import {photoPreview} from './photo-preview.js';
import {describeSpot} from './WhereIsIt.jsx';

export const ShelfIcon=LayoutGrid;
const PAGE=10,WALLS=[['plaster','Plaster','#D5B5BC'],['2050','2050','#B9C7D8'],['fluted','Fluted','#B8B5CF']];
const rupees=n=>'₹'+new Intl.NumberFormat('en-IN').format(Number(n)||0);
const ageText=t=>{if(!t)return 'Check time not recorded';const d=Math.max(0,Math.floor((Date.now()-new Date(t).getTime())/864e5));return 'Checked '+(d<1?'today':d===1?'yesterday':d+' days ago')};
function ShelfImage({product,register}){
  const primary=product.image||'',preview=photoPreview(product),[failed,setFailed]=useState([]);
  const source=primary&&!failed.includes(primary)?primary:preview&&!failed.includes(preview)?preview:'';
  useEffect(()=>setFailed([]),[primary,preview]);
  const illustrative=source&&source===preview;
  return source?<><img className="sw-img" ref={register} src={source} alt={illustrative?'Illustrative food photograph':''} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(old=>[...old,source])}/>{illustrative&&<span className="sw-photo-label">Illustrative</span>}</>:<span className="sw-fallback" ref={register} aria-hidden="true"><Package size={52} strokeWidth={1.5}/></span>;
}
function offsetIn(el,root){let x=0,y=0,n=el;while(n&&n!==root){x+=n.offsetLeft;y+=n.offsetTop;n=n.offsetParent}return {x,y}}

export default function ShelfWall({store,products,locate,add}){
  const racks=useMemo(()=>{
    if(!store?.layout)return[];
    const fx=fixtures(store.layout).filter(f=>f.type==='shelf'),byRack=new Map();
    for(const p of products||[])for(const l of p.locations||[]){if(!(l.quantity>0))continue;const f=fx.find(x=>x.id===l.shelf);if(!f)continue;if(!byRack.has(f.id))byRack.set(f.id,{f,items:[]});byRack.get(f.id).items.push({p,loc:l})}
    return [...byRack.values()].map(r=>({...r,items:r.items.sort((a,b)=>a.loc.row-b.loc.row||a.loc.col-b.loc.col)})).sort((a,b)=>String(a.f.name||a.f.id).localeCompare(String(b.f.name||b.f.id),undefined,{numeric:true}));
  },[store,products]);
  const [rackId,setRackId]=useState(''),[page,setPage]=useState(0),[open,setOpen]=useState(-1),[menu,setMenu]=useState(false);
  const [wall,setWall]=useState(()=>{try{return WALLS.some(([id])=>id===localStorage.getItem('mart-wall'))?localStorage.getItem('mart-wall'):'plaster'}catch{return'plaster'}});
  const root=useRef(),wallEl=useRef(),slots=useRef([]),closeButton=useRef(),slotButtons=useRef([]);
  const rack=racks.find(r=>r.f.id===rackId)||racks[0];
  const items=rack?rack.items.slice(page*PAGE,page*PAGE+PAGE):[],pages=rack?Math.ceil(rack.items.length/PAGE):0;
  useEffect(()=>{setPage(0);setOpen(-1);if(wallEl.current)wallEl.current.style.transform=''},[rackId,store?.id]);
  useEffect(()=>{try{localStorage.setItem('mart-wall',wall)}catch{};},[wall]);
  const compact=()=>!root.current||root.current.clientWidth<=900;
  function zoomTo(i){
    setOpen(i);
    const w=wallEl.current,host=root.current,img=slots.current[i];
    if(!w||!host||!img||compact()){if(w)w.style.transform='';return}
    const H=Math.max(200,Math.min(host.clientHeight,innerHeight-100)),free=host.clientWidth-Math.min(430,host.clientWidth*.92),o=offsetIn(img,w),cx=o.x+img.offsetWidth/2,cy=o.y+img.offsetHeight/2;
    const s=Math.max(1.3,Math.min(3.4,free*.4/Math.max(40,img.offsetWidth),H*.5/Math.max(40,img.offsetHeight)));
    w.style.transform=`translate(${free*.62-s*cx}px,${H*.5-s*cy}px) scale(${s})`;
  }
  function back(){const restore=open;setOpen(-1);if(wallEl.current)wallEl.current.style.transform='';requestAnimationFrame(()=>slotButtons.current[restore]?.focus())}
  function step(d){if(!items.length)return;zoomTo((open+d+items.length)%items.length)}
  useEffect(()=>{
    if(open<0)return;
    const key=e=>{if(e.key==='Escape')back();else if(e.key==='ArrowRight')step(1);else if(e.key==='ArrowLeft')step(-1)};
    addEventListener('keydown',key);return()=>removeEventListener('keydown',key);
  });
  useEffect(()=>{if(open>=0)closeButton.current?.focus({preventScroll:true})},[open]);
  useEffect(()=>{if(open<0||!root.current)return;const observer=new ResizeObserver(()=>zoomTo(open));observer.observe(root.current);return()=>observer.disconnect()},[open]);
  useEffect(()=>{if(page>=pages)setPage(Math.max(0,pages-1));if(open>=items.length)setOpen(-1)},[page,pages,open,items.length]);
  if(!racks.length)return <section className="sw" data-wall={wall}><div className="sw-bg"/><div className="sw-empty"><h2>Shelf wall</h2><p>No products with a shelf position are loaded for this supermarket yet. Once the store places products on racks, each rack appears here as a lit wall.</p></div></section>;
  const cur=open>=0?items[open]:null,spot=cur?describeSpot(cur.loc,{...rack.f,floorName:rack.f.floorName},rack.f.floorName):null;
  return <section className={'sw'+(cur?' zoomed':'')} data-wall={wall} ref={root} aria-label="Shelf wall">
    <div className="sw-bg"/>
    <header className="sw-head" inert={!!cur}>
      <div><span className="eyebrow sw-mono">{store.name} · Shelf wall</span><h2>Explore products on the shelf.</h2></div>
      <div className="sw-controls">
        <select aria-label="Choose a rack" value={rack.f.id} onChange={e=>setRackId(e.target.value)}>{racks.map(r=><option key={r.f.id} value={r.f.id}>{(r.f.name||r.f.id)+(r.f.zone?' · '+r.f.zone:'')+' ('+r.items.length+')'}</option>)}</select>
        <button type="button" className="sw-wallpill" aria-expanded={menu} onClick={()=>setMenu(m=>!m)}>Wall</button>
      </div>
    </header>
    {menu&&<div className="sw-menu" role="group" aria-label="Wall theme">{WALLS.map(([id,label,c])=><button key={id} type="button" aria-pressed={wall===id} style={{borderBottomColor:c}} onClick={()=>{setWall(id);setMenu(false)}}>{label}</button>)}</div>}
    <div className="sw-feature" aria-live="polite">{cur&&<><span className="eyebrow sw-mono">{String(open+1+page*PAGE).padStart(2,'0')} / {String(rack.items.length).padStart(2,'0')} · {cur.p.category||'Product'}</span><h2>{cur.p.name}</h2><p>{[cur.p.brand,cur.p.packageSize].filter(Boolean).join(' · ')}</p><button type="button" className="sw-icon" onClick={back}><ChevronLeft size={16}/> All products</button></>}</div>
    <div className="sw-wall" ref={wallEl} inert={open>=0} key={rack.f.id+page+wall}>
      {items.map(({p,loc},i)=><button type="button" key={p.id+':'+loc.row+':'+loc.col} ref={el=>{slotButtons.current[i]=el}} className={'sw-slot flicker'+(open===i?' active':'')} style={{'--d':i*90+'ms'}} onClick={()=>zoomTo(i)} aria-label={`${p.name}, ${rupees(p.price)}. Shelf ${loc.row}, slot ${loc.col}.`}>
        <div className="sw-stage">
          <div className="sw-glow"/>
          <ShelfImage product={p} register={el=>{slots.current[i]=el}}/>
        </div>
        <div className="sw-shelf"><i className="sw-pin l"/><i className="sw-pin r"/></div><div className="sw-front"><i className="sw-neon" style={{animationDelay:i*90+'ms'}}/></div><div className="sw-spill"/>
        <div className="sw-tag"><b>{p.name}</b><span>{rupees(p.price)}{p.packageSize?' · '+p.packageSize:''}</span></div>
      </button>)}
    </div>
    <footer className="sw-foot" inert={!!cur}><span className="sw-mono">{rack.items.length} product{rack.items.length===1?'':'s'} on this rack · in stock now</span><span className="sw-mono">Hover to light a shelf · Click to take a closer look</span>
      {pages>1&&<span className="sw-pager"><button type="button" className="sw-icon" disabled={page===0} onClick={()=>setPage(p=>p-1)} aria-label="Previous products"><ChevronLeft size={16}/></button><span className="sw-mono">{page+1} / {pages}</span><button type="button" className="sw-icon" disabled={page>=pages-1} onClick={()=>setPage(p=>p+1)} aria-label="Next products"><ChevronRight size={16}/></button></span>}</footer>
    <aside className="sw-panel" inert={!cur} aria-hidden={!cur} aria-label="Product details">
      {cur&&<>
        <div className="sw-row"><span className="sw-mono">{String(open+1).padStart(2,'0')} / {String(items.length).padStart(2,'0')}</span><span className="sw-pager"><button type="button" className="sw-icon" onClick={()=>step(-1)} aria-label="Previous product"><ChevronLeft size={16}/></button><button type="button" className="sw-icon" onClick={()=>step(1)} aria-label="Next product"><ChevronRight size={16}/></button><button type="button" className="sw-icon" ref={closeButton} onClick={back} aria-label="Close"><X size={16}/></button></span></div>
        <span className="sw-mono">{cur.p.category||'Product'}</span>
        <h3>{cur.p.name}</h3><div className="sw-panel-photo"><ProductPhoto product={cur.p}/></div>
        <div className="sw-row"><span className="sw-price">{rupees(cur.p.price)}</span><span className="sw-mono">{cur.p.packageSize||''}</span></div>
        {spot&&<div className="sw-spot"><strong>{spot.where}</strong><br/>On <strong>{spot.vertical}</strong>, in <strong>{spot.horizontal}</strong>.<br/><span className="sw-mono">{cur.loc.quantity} in stock · {ageText(cur.p.updatedAt)}</span></div>}
        <button type="button" className="btn primary" onClick={()=>locate({...cur.p,locations:[cur.loc]})}>Show walking route</button>
        <button type="button" className="btn" onClick={()=>add(cur.p)}>Add to shopping list</button>
        <details><summary>Details</summary><p className="small">{[cur.p.brand&&'Brand: '+cur.p.brand,cur.p.barcode&&'Barcode: '+cur.p.barcode,cur.p.packageSize&&'Pack size: '+cur.p.packageSize].filter(Boolean).join(' · ')||'No further details recorded.'}</p></details>
        <details><summary>Prices and stock</summary><p className="small">Prices and stock are set by the supermarket and can change. {ageText(cur.p.updatedAt)}.</p></details>
      </>}
    </aside>
  </section>;
}
