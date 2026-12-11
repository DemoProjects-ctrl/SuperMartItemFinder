import React,{useEffect,useMemo,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {Box,RotateCcw,ZoomIn,ZoomOut,Focus,Footprints,Layers,ScanLine,Download,PanelTopOpen} from 'lucide-react';
import {ProductPhoto} from './ProductPhoto.jsx';
import {rackHeight,rackGeometry,rackSlot,rackStock,productLook,packagePhoto,stockSignature} from './store-visuals.js';
import {architecturalFraming,cutawayWallHeight,slotFacings} from './architectural-view.js';
import {floorTexture,signTexture,productTexture,wallTexture,contactTexture} from './store-materials.js';
export {productLook} from './store-visuals.js';
const palette={shelf:0xe0e1df,wall:0xf5f1e9,aisle:0xe7e5df,entrance:0x638e85,exit:0xa86c73,checkout:0xb9c7d8,stairs:0xaaa9b7,lift:0xb8b5cf,pillar:0xe2ded4,refrigerator:0xd8e1e3,display:0xc8c3df,restricted:0xd5b5bc,door:0xa6b0a8};
const dark=0x3f4d56,metal=0x9da6aa,edge=0x75828a,board=0xf0f0e9,teal=0x256f72;
function Isometric({layout,selected,path,coordinates,onFixture,onProduct,products,angle,zoom}){
 const w=layout.width,h=layout.height,a=Math.PI/4+angle*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
 const p=(x,y,z=0)=>[c*(x-w/2)-s*(y-h/2),.55*(s*(x-w/2)+c*(y-h/2))-z];
 const pts=arr=>arr.map(v=>p(...v).join(',')).join(' '),col=n=>'#'+n.toString(16).padStart(6,'0');
 const box=(x,y,W,D,Z,color,base=0,key='',info=null)=>{
  const x2=x+W,y2=y+D,z=base+Z,light=col(color);
  const sides=[[[x,y,base],[x2,y,base],[x2,y,z],[x,y,z]],[[x2,y,base],[x2,y2,base],[x2,y2,z],[x2,y,z]],[[x2,y2,base],[x,y2,base],[x,y2,z],[x2,y2,z]],[[x,y2,base],[x,y,base],[x,y,z],[x,y2,z]]];
  const visible=[c<0,s<0,c>=0,s>=0];
  return <g key={key} stroke="#68757b" strokeWidth=".025" strokeLinejoin="round" onClick={info?e=>{e.stopPropagation();onProduct(info)}:undefined}>{info&&<title>{info.product.name+' · row '+info.row+', slot '+info.col}</title>}{sides.map((v,i)=>visible[i]&&<polygon key={i} points={pts(v)} fill={light} style={{filter:'brightness('+ (i%2?.82:.68)+')'}}/>)}<polygon points={pts([[x,y,z],[x2,y,z],[x2,y2,z],[x,y2,z]])} fill={light}/></g>
 };
 const maxZ=Math.max(1,...layout.fixtures.map(rackHeight)),corners=[[0,0],[w,0],[w,h],[0,h]].flatMap(([x,y])=>[p(x,y,-.18),p(x,y,maxZ)]),xs=corners.map(v=>v[0]),ys=corners.map(v=>v[1]),margin=Math.max(w,h)*.08,xmin=Math.min(...xs)-margin,xmax=Math.max(...xs)+margin,ymin=Math.min(...ys)-margin,ymax=Math.max(...ys)+margin,vw=(xmax-xmin)/zoom,vh=(ymax-ymin)/zoom;
 const fixtures=layout.fixtures.filter(f=>f.w>0&&f.h>0).slice().sort((f,g)=>p(f.x+f.w/2,f.y+f.h/2)[1]-p(g.x+g.w/2,g.y+g.h/2)[1]);
 return <svg role="img" aria-label="Measured isometric supermarket model" className="three-canvas" viewBox={[(xmin+xmax-vw)/2,(ymin+ymax-vh)/2,vw,vh].join(' ')} style={{display:'block',background:'#e9e7ef'}}>
  {box(0,0,w,h,.16,0xaaa9a3,-.16,'floor')}<polygon points={pts([[0,0],[w,0],[w,h],[0,h]])} fill="#e8e6df"/>
  <g stroke="#b2b3ab" strokeWidth=".025" opacity=".6">{Array.from({length:Math.floor(w/.6)},(_,i)=><polyline key={'x'+i} points={pts([[i*.6,0],[i*.6,h]])}/>)}{Array.from({length:Math.floor(h/.6)},(_,i)=><polyline key={'y'+i} points={pts([[0,i*.6],[w,i*.6]])}/>)}</g>
  {path.length>0&&<polyline fill="none" stroke="#256f72" strokeWidth=".13" strokeLinejoin="round" strokeLinecap="round" points={pts(path.map(q=>[q.x+(coordinates==='meters'?0:.5),q.y+(coordinates==='meters'?0:.5),.035]))}/>}
  {fixtures.map(f=>{const Z=rackHeight(f),active=selected.includes(f.id),color=active?0xd5b5bc:palette[f.type]||0x888888,items=[];
   if(f.type==='shelf'){const g=rackGeometry(f),along=g.face==='bottom'||g.face==='top',th=Math.min(.06,g.tier*.11,g.depth*.12);
    const segment=(l,d,L,D,H,B,C,K,info)=>{let x,y,W,Dp;if(along){x=f.x+(g.face==='top'?g.length-l-L:l);y=f.y+(g.face==='top'?g.depth-d-D:d);W=L;Dp=D}else{x=f.x+(g.face==='left'?g.depth-d-D:d);y=f.y+(g.face==='right'?g.length-l-L:l);W=D;Dp=L}return box(x,y,W,Dp,H,C,B,K,info)};
    for(let r=0;r<=g.rows;r++)items.push(segment(0,0,g.length,g.depth,th,Math.min(Z-th,r*g.tier),color,'b'+r));
    for(const hit of rackStock(products,f)){const look=productLook(hit.product),cw=g.cell/hit.split,bw=cw*.75,bh=g.tier*.67;items.push(segment((hit.col-1)*g.cell+hit.index*cw+(cw-bw)/2,g.depth*.48,bw,g.depth*.42,bh,hit.y+th,look.color,hit.product.id+'-'+hit.row+'-'+hit.col,hit))}
    items.push(segment(0,0,th,g.depth,Z,0,color,'left'));items.push(segment(g.length-th,0,th,g.depth,Z,0,color,'right'));
   }else items.push(box(f.x,f.y,f.w,f.h,['aisle','entrance','exit','restricted'].includes(f.type)?.035:Z,color,0,f.id));
   const label=p(f.x+f.w/2,f.y+f.h/2,Z+.12);
   return <g key={f.id} onClick={()=>onFixture(f)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' ')onFixture(f)}} tabIndex="0" role="button" aria-label={f.name} style={{cursor:'pointer'}}><title>{f.name}</title>{items}<text x={label[0]} y={label[1]} fontSize={Math.max(.24,Math.max(w,h)*.016)} fill="#302e43" stroke="#e9e7ef" strokeWidth=".035" paintOrder="stroke" textAnchor="middle" fontWeight="700">{f.name}</text></g>
  })}
 </svg>
}
export default function Store3D({layout,selected=[],spots=[],products:suppliedProducts=null,path=[],coordinates='',onFixture,inventoryStoreId,inventoryApi,currency='INR'}) {
 const host=useRef(null),engine=useRef(null),currentCallback=useRef(onFixture),cameraState=useRef(null),[error,setError]=useState(''),[label,setLabel]=useState(''),[inspected,setInspected]=useState(null),[fixture,setFixture]=useState(null),[angle,setAngle]=useState(0),[zoom,setZoom]=useState(1),[mode,setMode]=useState('overview'),[fullWalls,setFullWalls]=useState(false),[exporting,setExporting]=useState(false),[exportError,setExportError]=useState('');
 const fullWallsRef=useRef(false);
 currentCallback.current=onFixture;
 const [remote,setRemote]=useState(null),[loading,setLoading]=useState(!!inventoryStoreId),[loadError,setLoadError]=useState('');
 const floorId=layout.id||'ground',sourceKey=inventoryStoreId+'|'+floorId;
 const products=inventoryStoreId?(remote?.key===sourceKey?remote.items:null):suppliedProducts;
 useEffect(()=>{
  if(!inventoryStoreId||!inventoryApi)return;let live=true,busy=false;setLoading(true);setLoadError('');
  const load=async()=>{if(busy)return;busy=true;try{let result=[],offset=0,more=true;while(more&&live){const page=await inventoryApi('/stores/'+encodeURIComponent(inventoryStoreId)+'/3d-products?floorId='+encodeURIComponent(floorId)+'&offset='+offset);result.push(...page.items);more=page.more;offset+=page.items.length;if(!page.items.length)break}if(live){const next={key:sourceKey,items:result};setRemote(old=>old?.key===sourceKey&&stockSignature(old.items)===stockSignature(result)?old:next);setLoadError('')}}catch(e){if(live)setLoadError('Floor inventory could not be loaded: '+e.message)}finally{busy=false;if(live)setLoading(false)}};
  load();const timer=setInterval(load,45000);return()=>{live=false;clearInterval(timer)}
 },[inventoryStoreId,inventoryApi,floorId,sourceKey]);
 const signature=useMemo(()=>stockSignature(products),[products]);
 const layoutKey=JSON.stringify(layout),selectedKey=JSON.stringify(selected),spotKey=JSON.stringify(spots),pathKey=JSON.stringify(path);
 const inspectFixture=f=>{setFixture(f);setInspected(null);setLabel(f.name+' · '+f.w.toFixed(2)+' × '+f.h.toFixed(2)+' × '+rackHeight(f).toFixed(2)+' m');currentCallback.current?.(f)};
 const inspectProduct=(hit,f)=>{setInspected({...hit,fixtureName:f?.name||layout.fixtures.find(x=>x.id===hit.fixtureId)?.name});if(f){setFixture(f);currentCallback.current?.(f)}setLabel(hit.product.name+' · shelf '+hit.row+' · slot '+hit.col)};
 useEffect(()=>{
  if(!host.current)return;let renderer,controls,observer,scene,camera,disposed=false,raf=0,cleanup=()=>{};
  try{
   renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.8));renderer.setClearColor(0xecebea);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;
   const el=host.current;el.replaceChildren(renderer.domElement);renderer.domElement.setAttribute('aria-label','Interactive realistic 3D supermarket model');renderer.domElement.setAttribute('role','img');
   scene=new THREE.Scene();const w=layout.width,h=layout.height,extent=Math.max(w,h,3);
   const view={kind:'overview'},initial=architecturalFraming(layout,Math.max(1,el.clientWidth)/Math.max(1,el.clientHeight));
   const ortho=new THREE.OrthographicCamera(-1,1,1,-1,.025,extent*12+30),perspective=new THREE.PerspectiveCamera(49,1,.035,extent*12+30);
   camera=ortho;let wallSections=[],aspect=Math.max(1,el.clientWidth)/Math.max(1,el.clientHeight);
   const setFrustum=(c,half)=>{c.left=-half*aspect;c.right=half*aspect;c.top=half;c.bottom=-half;c.updateProjectionMatrix()};
   setFrustum(ortho,initial.halfHeight);ortho.position.set(...initial.position);ortho.lookAt(...initial.target);
   controls=new OrbitControls(camera,renderer.domElement);controls.target.set(...initial.target);controls.maxPolarAngle=Math.PI/2-.012;controls.minDistance=.35;controls.maxDistance=extent*6;controls.minZoom=.2;controls.maxZoom=30;controls.enableDamping=false;controls.update();
   const useCamera=kind=>{view.kind=kind;camera=['overview','plan'].includes(kind)?ortho:perspective;controls.object=camera;controls.enableRotate=kind!=='plan';controls.update()};
   const fit=(kind='overview')=>{useCamera(kind);const f=architecturalFraming(layout,aspect,kind==='plan'?[0,1,.0001]:undefined);ortho.zoom=1;setFrustum(ortho,f.halfHeight);ortho.position.set(...f.position);controls.target.set(...f.target);controls.update()};
   if(cameraState.current?.layoutKey===layoutKey){const state=cameraState.current;useCamera(state.kind||'overview');camera.position.copy(state.position);controls.target.copy(state.target);if(camera.isOrthographicCamera){camera.zoom=state.zoom||1;setFrustum(camera,state.half||initial.halfHeight)}controls.update()}
   const draw=()=>{if(disposed||!renderer||!scene||!camera)return;const d=camera.position.clone().sub(controls.target).normalize();for(const section of wallSections){const cut=cutawayWallHeight(section.f,layout,[d.x,d.y,d.z],{full:fullWallsRef.current||view.kind==='walk'||view.kind==='rack'})<section.height;section.full.visible=!cut;section.cut.visible=cut}renderer.render(scene,camera)};
   const redraw=()=>{if(!disposed&&!raf)raf=requestAnimationFrame(()=>{raf=0;draw()})};
   scene.add(new THREE.HemisphereLight(0xfffdfa,0xaeb2b7,1.25));const sunlight=new THREE.DirectionalLight(0xfff2db,2.55);sunlight.position.set(-extent*.6,extent*1.2,extent*.48);sunlight.castShadow=true;sunlight.shadow.mapSize.set(extent>35?2048:1536,extent>35?2048:1536);Object.assign(sunlight.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:.1,far:extent*4});sunlight.shadow.bias=-.00012;sunlight.shadow.normalBias=.02;sunlight.shadow.radius=3;scene.add(sunlight);
   const fill=new THREE.DirectionalLight(0xe1eeff,.75);fill.position.set(extent*.8,extent*.65,-extent*.5);scene.add(fill);
   // Studio-like environment reflections on metal, plastic, glass and polished stone.
   let envTarget=null;try{const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment();envTarget=pmrem.fromScene(room,.035);scene.environment=envTarget.texture;scene.environmentIntensity=.58;room.dispose();pmrem.dispose()}catch{}
   const mats=new Map(),textures=new Set(),cancellers=[],geometries=new Set();
   const material=(color,metalness=0,roughness=.66)=>{const key=[color,metalness,roughness].join(':');if(!mats.has(key))mats.set(key,new THREE.MeshStandardMaterial({color,metalness,roughness}));return mats.get(key)};
   const cube=new THREE.BoxGeometry(1,1,1),round=new RoundedBoxGeometry(1,1,1,2,.14),cylinder=new THREE.CylinderGeometry(.5,.5,1,18),taper=new THREE.CylinderGeometry(.43,.5,1,18),sphere=new THREE.SphereGeometry(.5,16,10),plane=new THREE.PlaneGeometry(1,1);
   [cube,round,cylinder,taper,sphere,plane].forEach(g=>geometries.add(g));
   function mesh(parent,geo,mat,sx,sy,sz,x,y,z,{shadow=true}={}){if(Math.min(sx,sy,sz)<=0)return null;const m=new THREE.Mesh(geo,mat);m.scale.set(sx,sy,sz);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m}
   const box=(p,sx,sy,sz,x,y,z,col,steel=false)=>mesh(p,cube,material(col,steel?.34:0,steel?.43:.68),sx,sy,sz,x,y,z);
   const cyl=(p,sx,sy,sz,x,y,z,col,tapered=false,steel=false)=>mesh(p,tapered?taper:cylinder,material(col,steel?.28:0,steel?.38:.55),sx,sy,sz,x,y,z);
   const floorMap=floorTexture(w,h);textures.add(floorMap);const floorMat=new THREE.MeshStandardMaterial({map:floorMap,bumpMap:floorMap,bumpScale:.012,roughness:.37,metalness:.04});mats.set('floor',floorMat);
   const wallMap=wallTexture(),contactMap=contactTexture();textures.add(wallMap);textures.add(contactMap);const wallMat=new THREE.MeshStandardMaterial({map:wallMap,roughness:.85,bumpMap:wallMap,bumpScale:.008});mats.set('wall-finish',wallMat);const contactMat=new THREE.MeshBasicMaterial({map:contactMap,transparent:true,opacity:.68,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});mats.set('contact',contactMat);
   box(scene,w,.21,h,0,-.13,0,0xc5c0b7);box(scene,w,.065,h,0,-.27,0,0x46505a);box(scene,w,.015,h,0,-.025,0,0xe0dcd5);const ground=mesh(scene,plane,floorMat,w,h,1,0,.005,0,{shadow:false});ground.rotation.x=-Math.PI/2;
   // Visible floor edges define the measured boundary without building fictitious walls.
   const trim=.035;box(scene,w,.06,trim,0,.03,-h/2,metal,true);box(scene,w,.06,trim,0,.03,h/2,metal,true);box(scene,trim,.06,h,-w/2,.03,0,metal,true);box(scene,trim,.06,h,w/2,.03,0,metal,true);
   const productMats=new Map(),signMats=new Map();
   function photoMaterial(p,look,ratio){const key=(p.id||[p.name,p.brand,p.packageSize,p.image].join('|'))+':'+Math.round(ratio*100);if(!productMats.has(key)){const {texture,cancel}=productTexture(p,look,redraw,ratio);textures.add(texture);cancellers.push(cancel);const m=new THREE.MeshStandardMaterial({map:texture,roughness:.55,metalness:0,transparent:true,alphaTest:.08});productMats.set(key,m);mats.set('product:'+key,m)}return productMats.get(key)}
   function signMat(name,detail,bg){const key=[name,detail,bg].join('|');if(!signMats.has(key)){const t=signTexture(name,detail,bg,bg==='#fbfaf6'?'#263b48':'#ffffff');textures.add(t);const m=new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide});signMats.set(key,m);mats.set('sign:'+key,m)}return signMats.get(key)}
   const signage=(parent,name,detail,x,y,z,W,H,bg)=>mesh(parent,plane,signMat(name,detail,bg),W,H,1,x,y,z,{shadow:false});
   const stockByRack=new Map(layout.fixtures.filter(f=>f.type==='shelf').map(f=>[f.id,rackStock(products,f)]));const dense=[...stockByRack.values()].reduce((n,a)=>n+a.length,0)>230;
   function goods(rack,hit,x,base,z,size){
    const p=hit.product,l=productLook(p),W=size.w,H=size.h,D=size.d;const g=new THREE.Group();g.position.set(x,base,z);g.userData.stock=hit;rack.add(g);
    const shell=material(l.color,0,.5),front=l.shape==='produce'||l.shape==='banana'?null:photoMaterial(p,l,W/H),cap=0xebe9e1;
    if(l.shape==='produce'||l.shape==='banana'){
     mesh(g,sphere,shell,W,H,D,0,H/2,0);if(/apple|tomato|onion/i.test(p.name))cyl(g,W*.065,H*.14,D*.065,0,H*.98,0,0x587146);
    }else if(l.shape==='bottle'||l.shape==='jar'||l.shape==='can'||l.shape==='tub'){
     const bottle=l.shape==='bottle',jar=l.shape==='jar',tub=l.shape==='tub';
     const bodyH=H*(bottle?.74:jar?.86:tub?.87:.95),diam=Math.min(W,D*1.21);
     cyl(g,diam,bodyH,diam,0,bodyH/2,0,l.color,tub,false);
     if(bottle){mesh(g,sphere,shell,diam*.98,H*.28,diam*.98,0,bodyH-.01,0);cyl(g,diam*.39,H*.16,diam*.39,0,H*.85,0,cap);cyl(g,diam*.47,H*.10,diam*.47,0,H*.95,0,dark)}
     else {cyl(g,diam*1.04,H*.08,diam*1.04,0,H*.96,0,l.shape==='can'?0xc2c7c7:cap,false,true);if(l.shape==='can')cyl(g,diam*.28,H*.015,diam*.16,0,H,0,edge,false,true)}
     mesh(g,plane,front,W*.91,H*.85,1,0,H*.48,diam*.51,{shadow:false});
    }else if(l.shape==='pouch'||l.shape==='tube'){
     mesh(g,round,shell,W,H,D,0,H/2,0);box(g,W*.95,H*.046,D*.9,0,H*.96,0,l.color);
     if(l.shape==='pouch')box(g,W*.94,H*.035,D*.91,0,H*.04,0,l.color);else box(g,W*.48,H*.14,D*.92,0,H*.075,0,cap);
     mesh(g,plane,front,W*.91,H*.92,1,0,H*.5,D/2+.002,{shadow:false});
    }else{
     mesh(g,round,shell,W,H,D,0,H/2,0);
     mesh(g,plane,front,W*.97,H*.97,1,0,H*.5,D/2+.002,{shadow:false});
     box(g,W*.82,.002,D*.63,0,H+.001,0,0xd6d6d1);
    }
    return g;
   }
   const groups=[],byId=new Map();
   for(const f of layout.fixtures){if(f.w<=0||f.h<=0)continue;const g=new THREE.Group();g.position.set(f.x+f.w/2-w/2,0,f.y+f.h/2-h/2);g.userData.fixture=f;scene.add(g);groups.push(g);byId.set(f.id,g);const W=f.w,D=f.h,Z=rackHeight(f),color=palette[f.type]||0xc8c3df;
    if(!['aisle','entry','entrance','exit','restricted','door'].includes(f.type)){const occlusion=mesh(scene,plane,contactMat,W,D,1,g.position.x,.011,g.position.z,{shadow:false});occlusion.rotation.x=-Math.PI/2}
    if(f.type==='shelf'){
     const m=rackGeometry(f),rack=new THREE.Group();rack.rotation.y=m.rotation;g.add(rack);const {length,depth,height,rows,cols,tier,cell}=m;
     const thick=Math.min(.055,tier*.13,depth*.13),post=Math.min(.055,depth*.11,length*.13),rear=-depth/2+post/2;
     // Steel back, adjustable shelf decks, uprights, base kick plate and real shelf-edge lips.
     box(rack,length,height,post*.65,0,height/2,rear,0xc6cdcd,true);
     box(rack,length,thick,depth,0,thick/2,0,edge,true);
     for(const xx of [-length/2+post/2,length/2-post/2]){box(rack,post,height,post,xx,height/2,rear,metal,true);box(rack,post,height,post,xx,height/2,depth/2-post/2,metal,true)}
     // Add intermediate uprights only within the measured rack footprint.
     const sections=Math.max(1,Math.ceil(length/2.4));for(let i=1;i<sections;i++){const xx=-length/2+length*i/sections;box(rack,post*.8,height,post*.8,xx,height/2,rear,metal,true)}
     for(let i=0;i<rows;i++){
      const y=Math.min(height-thick/2,Math.max(thick/2,i*tier+thick/2));
      box(rack,length,thick,depth,0,y,0,board,true);box(rack,length,Math.min(tier*.09,.036),Math.min(.022,depth*.07),0,y+thick/2,depth/2-.012,edge,true);
     }
     // The front sign fits the top panel; no fictitious brand logos or products.
     const signH=Math.min(.135,tier*.22),signW=Math.min(length*.86,1.5);
     box(rack,length,Math.min(.11,tier*.15),post,0,height-Math.min(.11,tier*.15)/2,rear,0xbac4c7,true);
     if(signH>.025&&signW>.12){const s=signage(rack,f.name,f.aisle?'Aisle '+f.aisle:'',0,height-signH/2,rear+post*.51,signW,signH,'#3c535b');s.material.depthWrite=true}
     for(const hit of stockByRack.get(f.id)||[]){
      const cw=cell/hit.split,slotX=hit.x-cell/2+(hit.index+.5)*cw,base=hit.y+thick+.004;
      // Place physical-size approximations in the measured compartment, capped to recorded quantity.
      const facings=slotFacings(hit.product,productLook(hit.product),hit.quantity,cw,Math.max(.005,tier-thick*2),depth,dense);
      for(const pack of facings)goods(rack,hit,slotX+pack.x,base,pack.z,pack);
      const tagW=Math.min(cw*.82,.24),tagH=Math.min(.04,tier*.10);
      if(tagW>.045&&tagH>.012){let value='';if(hit.product.price!=null&&Number.isFinite(Number(hit.product.price))){try{value=new Intl.NumberFormat(undefined,{style:'currency',currency}).format(Number(hit.product.price))}catch{value=Number(hit.product.price).toFixed(2)}}
       signage(rack,value||hit.product.name,'',slotX,hit.y+thick*.64,depth/2+.014,tagW,tagH,'#fbfaf6');/* dark text via edge material below */}
     }
    }else if(['entrance','exit','aisle','restricted'].includes(f.type)){
     box(g,W,.026,D,0,.016,0,color);
     if(f.type!=='aisle'&&Math.min(W,D)>.2){const s=signage(g,f.name||f.type.toUpperCase(),'',0,.035,0,W*.75,D*.5,f.type==='exit'?'#a45d65':'#426b68');s.rotation.x=-Math.PI/2}
    }else if(f.type==='checkout'){
     const m=rackGeometry(f),rack=new THREE.Group();rack.rotation.y=m.rotation;g.add(rack);const L=m.length,B=m.depth,H=Z;
     box(rack,L,H*.72,B,0,H*.36,0,0x8499ac,true);box(rack,L,Math.min(.045,H*.04),B,0,H*.74,0,0xf0eee8);
     box(rack,L*.65,.022,B*.78,-L*.12,H*.77,0,0x3e4549);for(let k=0;k<5;k++)box(rack,L*.012,.007,B*.72,-L*.36+k*L*.11,H*.78,0,0x777d82,true);
     box(rack,L*.22,.025,B*.74,L*.375,H*.77,0,metal,true);const monitorW=Math.min(L*.22,.39),monitorD=Math.min(B*.2,.13),monitorH=Math.min(H*.22,.24);
     box(rack,monitorW*.5,H*.10,monitorD,L*.27,H*.8,0,dark);box(rack,monitorW,monitorH,monitorD,L*.27,H-monitorH*.51,0,dark);box(rack,monitorW*.85,monitorH*.78,.007,L*.27,H-monitorH*.51,monitorD/2+.005,0x9fc3c4);
     box(rack,Math.min(.18,L*.12),.027,Math.min(.12,B*.2),L*.06,H*.79,B*.22,0x212b33);box(rack,L*.15,.025,B*.25,L*.26,H*.79,B*.24,0x2d363b);
     signage(rack,f.name,'CHECKOUT',0,H*.58,B/2+.005,Math.min(L*.75,.95),Math.min(H*.18,.15),'#3c535b');
    }else if(f.type==='refrigerator'){
     const m=rackGeometry(f),rack=new THREE.Group();rack.rotation.y=m.rotation;g.add(rack);const L=m.length,B=m.depth,H=Z,t=Math.min(.05,B*.12,L*.12);
     box(rack,L,H,t,0,H/2,-B/2+t/2,0xc6d8db,true);box(rack,t,H,B,-L/2+t/2,H/2,0,0xb6c6ca,true);box(rack,t,H,B,L/2-t/2,H/2,0,0xb6c6ca,true);
     box(rack,L,H*.08,B,0,H*.04,0,0x536169,true);box(rack,L,H*.09,B,0,H*.955,0,0xc5d9da,true);
     for(let r=1;r<5;r++)box(rack,L-t*2,.022,B*.78,0,H*(.1+r*.16),-B*.05,0xe1e7e7,true);
     const count=Math.max(1,Math.ceil(L/.75)),dw=(L-t*2)/count,glass=new THREE.MeshPhysicalMaterial({color:0xc9e5ee,transparent:true,opacity:.20,metalness:.12,roughness:.11,depthWrite:false});mats.set('glass:'+f.id,glass);
     for(let i=0;i<count;i++){const x=-L/2+t+(i+.5)*dw;mesh(rack,cube,glass,dw-t*.6,H*.81,.012,x,H*.495,B/2-.008,{shadow:false});box(rack,t*.55,H*.82,.024,x-dw/2,H*.495,B/2-.012,metal,true);box(rack,.023,H*.22,.022,x+dw*.33,H*.49,B/2-.017,dark)}
     signage(rack,f.name,'',0,H*.957,B/2+.003,Math.min(L*.85,1.3),H*.07,'#547075');
    }else if(f.type==='stairs'){
     const m=rackGeometry(f),rack=new THREE.Group();rack.rotation.y=m.rotation;g.add(rack);const L=m.length,B=m.depth,H=Z,steps=Math.max(3,Math.min(30,Math.ceil(H/.18)));for(let k=0;k<steps;k++){box(rack,L,H*(k+1)/steps,B/steps,0,H*(k+1)/(2*steps),-B/2+(k+.5)*B/steps,0xb7b7b5);box(rack,L,.013,Math.min(.025,B/steps*.2),0,H*(k+1)/steps+.006,-B/2+(k+1)*B/steps-.012,0x626d73,true)}
    }else if(f.type==='wall'){
     const makeWall=height=>{const body=new THREE.Group();g.add(body);mesh(body,cube,wallMat,W,height,D,0,height/2,0);box(body,W,Math.min(.085,height),D,0,Math.min(.085,height)/2,0,0xa4a9a9,true);box(body,W,Math.min(.027,height),D,0,height-Math.min(.027,height)/2,0,0xc7c7c0);return body};
     const full=makeWall(Z),cut=makeWall(Math.min(Z,.72));wallSections.push({f,full,cut,height:Z});cut.visible=false;
    }else if(f.type==='pillar'){mesh(g,cube,wallMat,W,Z,D,0,Z/2,0);box(g,W,Math.min(.10,Z),D,0,Math.min(.10,Z)/2,0,edge,true)}
    else if(f.type==='door'||f.type==='lift'){
     const m=rackGeometry(f),rack=new THREE.Group();rack.rotation.y=m.rotation;g.add(rack);const L=m.length,B=m.depth,H=Z,t=Math.min(.055,L*.13,H*.12);
     // Show an unobstructed doorway, not a fabricated solid obstacle in the walking path.
     box(rack,t,H,B,-L/2+t/2,H/2,0,metal,true);box(rack,t,H,B,L/2-t/2,H/2,0,metal,true);box(rack,L,t,B,0,H-t/2,0,metal,true);
     if(f.type==='lift'){box(rack,L-t*2,H-t,B*.85,0,(H-t)/2,0,0xa4b3bc,true);box(rack,.018,H-t,.012,0,(H-t)/2,B/2-.01,dark);signage(rack,f.name,'',0,H*.92,B/2+.002,L*.74,H*.09,'#425865')}
    }else if(f.type==='display'){
     box(g,W,Z*.72,D,0,Z*.36,0,0x879ba5,true);box(g,W,.04,D,0,Z*.74,0,0xdae0db);const t=Math.min(.035,W*.08,D*.08);box(g,W,Z*.22,t,0,Z*.86,-D/2+t/2,0xa5b9bc,true);box(g,t,Z*.12,D,-W/2+t/2,Z*.80,0,0xa5b9bc,true);box(g,t,Z*.12,D,W/2-t/2,Z*.80,0,0xa5b9bc,true)
    }else box(g,W,Z,D,0,Z/2,0,color);
    if(selected.includes(f.id)){const outline=new THREE.BoxHelper(g,teal);scene.add(outline);geometries.add(outline.geometry);mats.set('outline:'+f.id,outline.material)}
   }
   // The route is an overlay only. Coordinates, access face and walkability are unchanged.
   if(path.length){const coords=path.map(p=>new THREE.Vector3(p.x+(coordinates==='meters'?0:.5)-w/2,.052,p.y+(coordinates==='meters'?0:.5)-h/2));for(let i=1;i<coords.length;i++){const a=coords[i-1],b=coords[i],len=a.distanceTo(b);if(len>.002){const m=box(scene,.115,.022,len,(a.x+b.x)/2,.055,(a.z+b.z)/2,teal);m.rotation.y=Math.atan2(b.x-a.x,b.z-a.z)}}const last=coords.at(-1);cyl(scene,.35,.045,.35,last.x,.07,last.z,0xd5b5bc)}
   for(const sp of spots){const f=layout.fixtures.find(x=>x.id===sp.fid);if(!f)continue;const H=rackHeight(f)/Math.max(1,f.rows||1),g=new THREE.BoxGeometry(Math.max(.05,sp.w+.035),Math.max(.04,H*.86),Math.max(.05,sp.h+.035));geometries.add(g);const edges=new THREE.EdgesGeometry(g),m=new THREE.LineBasicMaterial({color:0xe05876,depthTest:false});geometries.add(edges);mats.set('spot:'+sp.fid+':'+sp.x+':'+sp.z,m);const outline=new THREE.LineSegments(edges,m);outline.position.set(sp.x-w/2,Math.max(.06,rackHeight(f)*sp.z),sp.y-h/2);outline.renderOrder=8;scene.add(outline)}
   controls.addEventListener('change',draw);const resize=()=>{const width=el.clientWidth,height=el.clientHeight;if(!width||!height)return;renderer.setSize(width,height,false);aspect=width/height;perspective.aspect=aspect;perspective.updateProjectionMatrix();const f=architecturalFraming(layout,aspect,view.kind==='plan'?[0,1,.0001]:undefined);setFrustum(ortho,f.halfHeight);draw()};observer=new ResizeObserver(resize);observer.observe(el);resize();
   const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();let down;const onDown=e=>{down=[e.clientX,e.clientY]};const onUp=e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(groups,true).find(h=>{let o=h.object;while(o){if(!o.visible)return false;o=o.parent}return true});if(hit){let obj=hit.object,stock,fixture;while(obj){if(obj.userData.stock)stock=obj.userData.stock;if(obj.userData.fixture){fixture=obj.userData.fixture;break}obj=obj.parent}if(stock)inspectProduct(stock,fixture);else if(fixture)inspectFixture(fixture)}};
   renderer.domElement.addEventListener('pointerdown',onDown);renderer.domElement.addEventListener('pointerup',onUp);
   const focus=f=>{const group=byId.get(f?.id);if(!group)return;useCamera('rack');const m=rackGeometry(f),target=group.position.clone();target.y=m.height*.52;const distance=Math.max(1.25,m.length*.84,m.height*1.25);const forward=new THREE.Vector3(0,0,1).applyAxisAngle(new THREE.Vector3(0,1,0),m.rotation);camera.position.copy(target).addScaledVector(forward,distance).add(new THREE.Vector3(0,m.height*.10,0));controls.target.copy(target);controls.update();draw()};
   engine.current={reset:()=>{fit('overview');draw()},plan:()=>{fit('plan');draw()},walls:()=>draw(),zoom:n=>{if(camera.isOrthographicCamera){camera.zoom=THREE.MathUtils.clamp(camera.zoom/n,.2,30);camera.updateProjectionMatrix()}else camera.position.sub(controls.target).multiplyScalar(n).add(controls.target);controls.update();draw()},focus,walk:()=>{useCamera('walk');const entry=layout.fixtures.find(f=>f.type==='entrance');const x=(entry?entry.x+entry.w/2:w*.5)-w/2,z=(entry?entry.y+entry.h/2:h*.85)-h/2;const target=new THREE.Vector3(0,1.1,0);if(Math.hypot(x,z)<.1)target.z=-1;camera.position.set(x,Math.min(1.65,(layout.ceilingHeight||3.2)*.75),z);controls.target.copy(target);controls.update();draw()},exportPNG:()=>new Promise((resolve,reject)=>{const old=renderer.getPixelRatio(),size=renderer.getSize(new THREE.Vector2()),maxSide=Math.min(2600,Math.max(1800,Math.max(size.x,size.y)*2)),width=Math.round(aspect>=1?maxSide:maxSide*aspect),height=Math.round(aspect>=1?maxSide/aspect:maxSide);try{renderer.setPixelRatio(1);renderer.setSize(width,height,false);draw();renderer.domElement.toBlob(blob=>blob?resolve(blob):reject(Error('Could not capture image')),'image/png')}catch(e){reject(e)}finally{renderer.setPixelRatio(old);renderer.setSize(size.x,size.y,false);draw()}})};
   cleanup=()=>{cameraState.current={layoutKey,kind:view.kind,position:camera.position.clone(),target:controls.target.clone(),zoom:camera.zoom,half:ortho.top};disposed=true;if(raf)cancelAnimationFrame(raf);cancellers.forEach(c=>c());observer?.disconnect();renderer.domElement.removeEventListener('pointerdown',onDown);renderer.domElement.removeEventListener('pointerup',onUp);controls.dispose();geometries.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());envTarget?.dispose();renderer.dispose();renderer.forceContextLoss();if(el.contains(renderer.domElement))el.removeChild(renderer.domElement);engine.current=null};
  }catch(e){disposed=true;observer?.disconnect();controls?.dispose();renderer?.dispose();setError('Using compatible isometric mode')}
  return ()=>cleanup();
 },[layoutKey,selectedKey,spotKey,signature,pathKey,coordinates,currency]);
 const reset=()=>{setMode('overview');if(error){setAngle(0);setZoom(1)}else engine.current?.reset()};
 const focus=()=>{if(fixture&&!error){setMode('rack');engine.current?.focus(fixture)}};
 const toggleWalls=()=>{fullWallsRef.current=!fullWallsRef.current;setFullWalls(fullWallsRef.current);engine.current?.walls()};
 const download=async()=>{if(!engine.current)return;setExporting(true);setExportError('');try{const blob=await engine.current.exportPNG();const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(layout.name||'supermarket').replace(/[^a-z0-9 -]/gi,'_')+'-3d-view.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){setExportError('Could not export this view. '+e.message)}finally{setExporting(false)}};
 return <div className="three-preview realistic-store"><div className="three-toolbar"><span><Box size={17}/> Architectural 3D store</span><div>{error&&<button aria-label="Rotate isometric view" onClick={()=>setAngle(a=>(a+1)%4)} title="Rotate 90°"><RotateCcw size={18}/></button>}{!error&&<button aria-label="Shopper eye-level view" aria-pressed={mode==='walk'} title="Shopper eye-level view" onClick={()=>{setMode('walk');engine.current?.walk()}}><Footprints size={18}/></button>}{!error&&<button aria-label="Focus selected rack" aria-pressed={mode==='rack'} title="Focus selected rack" disabled={!fixture} onClick={focus}><Focus size={18}/></button>}<button aria-label="Zoom in 3D" onClick={()=>error?setZoom(z=>Math.min(4,z*1.25)):engine.current?.zoom(.8)}><ZoomIn size={18}/></button><button aria-label="Zoom out 3D" onClick={()=>error?setZoom(z=>Math.max(.6,z*.8)):engine.current?.zoom(1.25)}><ZoomOut size={18}/></button><button aria-label="Reset 3D view" title="Reset overview" onClick={reset}><RotateCcw size={18}/></button></div></div>
 {!error&&<div className="architectural-modes"><button className={mode==='overview'?'active':''} aria-pressed={mode==='overview'} onClick={reset}><Layers size={16}/> Dollhouse</button><button className={mode==='plan'?'active':''} aria-pressed={mode==='plan'} onClick={()=>{setMode('plan');engine.current?.plan()}}><ScanLine size={16}/> Top view</button><button className={mode==='walk'?'active':''} aria-pressed={mode==='walk'} onClick={()=>{setMode('walk');engine.current?.walk()}}><Footprints size={16}/> Eye level</button><button className={fullWalls?'active':''} aria-pressed={fullWalls} onClick={toggleWalls}><PanelTopOpen size={16}/>{fullWalls?'Full walls':'Cutaway walls'}</button><button onClick={download} disabled={exporting||loading}><Download size={16}/>{exporting?'Exporting…':'Download 3D image'}</button></div>}
 {exportError&&<p role="alert" className="small danger">{exportError}</p>}
 {loading&&<p className="small muted" role="status">Loading floor inventory…</p>}{loadError&&<p className="small danger">{loadError}</p>}
 {error?<Isometric layout={layout} selected={selected} path={path} coordinates={coordinates} angle={angle} zoom={zoom} products={products} onFixture={inspectFixture} onProduct={hit=>inspectProduct(hit)}/>:<div ref={host} className="three-canvas"/>}
 <div className="three-caption">{label||(error?'Compatible isometric view · rotate and zoom':'Drag to orbit · pinch or scroll to zoom · tap a rack or product to inspect')}</div>
 {inspected&&<div className="three-product-inspect inset"><ProductPhoto product={inspected.product} compact/><div><strong>{inspected.product.name}</strong><p className="small muted">{[inspected.product.brand,inspected.product.packageSize].filter(Boolean).join(' · ')}</p><p className="small">{inspected.fixtureName||fixture?.name} · shelf {inspected.row} from top · slot {inspected.col} from left · {inspected.quantity} in this slot</p><p className="small muted">{packagePhoto(inspected.product)?(/AI-generated/i.test(inspected.product.imageMatch||'')?'AI-rendered reference-based image applied to modelled packaging.':'Photograph applied to a modelled package.'):'Illustrative package with product name; exact photograph unavailable.'}</p></div></div>}
 {fixture&&!error&&<button className="btn" onClick={focus}><Focus size={16}/> View {fixture.name} close-up</button>}
 <p className="small muted">Roof removed for architectural visibility. Cutaway sections affect display only; actual wall heights, fixture footprints and stock positions are preserved. Package dimensions are approximations; available product photographs and reference-based AI renderings are applied to them. Missing photographs use labelled illustrative packaging. Empty slots stay empty. The 3D appearance does not change the walking route.</p></div>
}
