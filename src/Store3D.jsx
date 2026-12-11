import React,{useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {Box,RotateCcw,ZoomIn,ZoomOut} from 'lucide-react';
const goodsPalette=[0xd1495b,0x2e86ab,0xedae49,0x3d9970,0x7b5ea7,0xe07a5f,0x00798c,0xf2cc8f,0x81b29a,0xc8553d,0x4a6fa5,0xb5838d];
const hashOf=s=>{let h=7;for(const ch of String(s||''))h=(h*31+ch.charCodeAt(0))>>>0;return h};
/* Visual style of a product from its category and name: shape, colour and size are deterministic so a product always looks the same. */
export function productLook(p){
 const text=((p.category||'')+' '+(p.name||'')).toLowerCase(),h=hashOf((p.brand||'')+(p.name||''));
 let shape='box',color=goodsPalette[h%goodsPalette.length],scale=1;
 if(/drink|beverage|juice|soda|water|cola|milk|oil|sauce|shampoo|syrup|squash/.test(text))shape='bottle';
 else if(/\bcan\b|canned|tinned|tin\b|beans|tuna/.test(text))shape='can';
 else if(/rice|flour|atta|sugar|dal|pulse|lentil|grain|salt|spice|masala|bag|wheat|seeds/.test(text)){shape='bag';color=[0xd8c3a5,0xc9a66b,0xe6d5b8,0xb08968][h%4]}
 else if(/yogurt|yoghurt|curd|butter|cream|cheese|tub|jam|ice/.test(text))shape='tub';
 else if(/snack|biscuit|chips|cookie|cereal|noodle|pasta|chocolate|candy/.test(text))shape='box';
 const m=String(p.packageSize||'').toLowerCase().match(/([\d.]+)\s*(kg|l|g|ml|litre|liter)?/);
 if(m){let v=parseFloat(m[1]);const u=m[2]||'';if(u==='g'||u==='ml')v/=1000;scale=Math.min(1.25,Math.max(.7,.7+Math.log10(1+v*3)*.45))}
 return {shape,color,scale};
}
function goodsMesh(rack,box,material,look,x,y,z,cell,tier,depth){
 const s=look.scale,W=cell*.62*s,H=(tier*.62)*s;
 if(look.shape==='bottle'){const r=Math.min(W,depth*.3)/2,g=new THREE.Group();const body=new THREE.Mesh(new THREE.CylinderGeometry(r,r,H*.75,14),material(look.color));body.position.y=H*.375;const neck=new THREE.Mesh(new THREE.CylinderGeometry(r*.4,r*.45,H*.25,10),material(0xf3f0ea));neck.position.y=H*.875;g.add(body,neck);g.position.set(x,y,z);g.traverse(o=>{o.castShadow=true});rack.add(g)}
 else if(look.shape==='can'){const r=Math.min(W,depth*.3)/2,m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,H*.55,16),material(look.color));m.position.set(x,y+H*.275,z);m.castShadow=true;rack.add(m)}
 else if(look.shape==='tub'){const r=Math.min(W,depth*.32)/2,m=new THREE.Mesh(new THREE.CylinderGeometry(r*1.1,r*.9,H*.45,16),material(look.color));m.position.set(x,y+H*.225,z);m.castShadow=true;rack.add(m);const lid=new THREE.Mesh(new THREE.CylinderGeometry(r*1.12,r*1.12,H*.05,16),material(0xf3f0ea));lid.position.set(x,y+H*.47,z);rack.add(lid)}
 else if(look.shape==='bag'){box(rack,W*1.15,H*.5,Math.min(depth*.45,W*.5),x,y+H*.25,z,look.color)}
 else box(rack,W,H,Math.min(depth*.3,W*.8),x,y+H/2,z,look.color);
}
const palette={shelf:0xb9c7d8,wall:0xa29bb5,aisle:0xe9e7ef,entrance:0xb8b5cf,exit:0xd5b5bc,checkout:0xd5b5bc,stairs:0xc8c3df,lift:0xb8b5cf};
const packaging=[0x83aa58,0xcd674b,0xdfb344,0x568b98,0xc1d3ad,0xbc9165,0xf3e5ce,0x3f7858,0xa34e55];
const heightOf=f=>f.z??(f.type==='shelf'?1.8:f.type==='wall'?2.8:f.type==='checkout'?1.05:f.type==='lift'?2.6:f.type==='stairs'?1.5:.05);
// SVG projection preserves the measured model even when WebGL is unavailable.
function Isometric({layout,selected,path,coordinates,onFixture, angle,zoom}){
 const w=layout.width,h=layout.height,a=Math.PI/4+angle*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
 const p=(x,y,z=0)=>[c*(x-w/2)-s*(y-h/2),.55*(s*(x-w/2)+c*(y-h/2))-z];
 const pts=arr=>arr.map(v=>p(...v).join(',')).join(' ');
 const col=n=>'#'+n.toString(16).padStart(6,'0');
 const box=(x,y,W,D,Z,color,base=0,key='')=>{
  const x2=x+W,y2=y+D,z=base+Z,light=col(color);
  const sides=[[[x,y,base],[x2,y,base],[x2,y,z],[x,y,z]],[[x2,y,base],[x2,y2,base],[x2,y2,z],[x2,y,z]],[[x2,y2,base],[x,y2,base],[x,y2,z],[x2,y2,z]],[[x,y2,base],[x,y,base],[x,y,z],[x,y2,z]]];
  const visible=[c<0,s<0,c>=0,s>=0];
  return <g key={key} stroke="#51496e" strokeWidth=".025" strokeLinejoin="round">{sides.map((v,i)=>visible[i]&&<polygon key={i} points={pts(v)} fill={light} style={{filter:'brightness('+ (i%2?.76:.61)+')'}}/>)}<polygon points={pts([[x,y,z],[x2,y,z],[x2,y2,z],[x,y2,z]])} fill={light}/></g>
 };
 const maxZ=Math.max(1,...layout.fixtures.map(heightOf)),corners=[[0,0],[w,0],[w,h],[0,h]].flatMap(([x,y])=>[p(x,y,-.18),p(x,y,maxZ)]),xs=corners.map(v=>v[0]),ys=corners.map(v=>v[1]);
 const margin=Math.max(w,h)*.08, xmin=Math.min(...xs)-margin,xmax=Math.max(...xs)+margin,ymin=Math.min(...ys)-margin,ymax=Math.max(...ys)+margin,vw=(xmax-xmin)/zoom,vh=(ymax-ymin)/zoom;
 const fixtures=layout.fixtures.filter(f=>f.w>0&&f.h>0).slice().sort((f,g)=>p(f.x+f.w/2,f.y+f.h/2)[1]-p(g.x+g.w/2,g.y+g.h/2)[1]);
 return <svg role="img" aria-label="Measured isometric supermarket model" className="three-canvas" viewBox={[(xmin+xmax-vw)/2,(ymin+ymax-vh)/2,vw,vh].join(' ')} style={{display:'block',background:'#e9e7ef'}}>
  {box(0,0,w,h,.16,0xb8b5cf,-.16,'floor')}<polygon points={pts([[0,0],[w,0],[w,h],[0,h]])} fill="#e4e5ee"/>
  <g stroke="#9090a4" strokeWidth=".025" opacity=".7">{Array.from({length:Math.floor(w)},(_,i)=><polyline key={'x'+i} points={pts([[i,0],[i,h]])}/>)}{Array.from({length:Math.floor(h)},(_,i)=><polyline key={'y'+i} points={pts([[0,i],[w,i]])}/>)}</g>
  {path.length>0&&<polyline fill="none" stroke="#51496e" strokeWidth=".13" strokeLinejoin="round" strokeLinecap="round" points={pts(path.map(q=>[q.x+(coordinates==='meters'?0:.5),q.y+(coordinates==='meters'?0:.5),.035]))}/>}
  {fixtures.map(f=>{const Z=heightOf(f),active=selected.includes(f.id),color=active?0xd5b5bc:palette[f.type]||0x888888,items=[];
   if(f.type==='shelf'){const along=f.w>=f.h,rows=Math.min(6,Math.max(1,f.rows||3)),cols=Math.min(10,Math.max(1,f.cols||4)),depth=along?f.h:f.w,length=along?f.w:f.h,tier=Z/rows,cell=length/cols,th=Math.min(.07,tier*.13,depth*.12);
    const segment=(l,d,L,D,H,B,C,K)=>along?box(f.x+l,f.y+d,L,D,H,C,B,K):box(f.x+d,f.y+l,D,L,H,C,B,K);
    for(let r=0;r<rows;r++){items.push(segment(0,0,length,depth,th,r*tier,color,'b'+r));for(let j=0;j<cols;j++)for(let k=0;k<2;k++)items.push(segment((j+.15)*cell,(k*.5+.08)*depth,.7*cell,.34*depth,.65*tier,r*tier+th,packaging[(j+r*3+k*2)%packaging.length],r+'-'+j+'-'+k))}
    items.push(segment(0,0,length,depth,th,Z-th,color,'top'));items.push(segment(0,0,th,depth,Z,0,color,'left'));items.push(segment(length-th,0,th,depth,Z,0,color,'right'));
   }else items.push(box(f.x,f.y,f.w,f.h,['aisle','entrance','exit'].includes(f.type)?.035:Z,color,0,f.id));
   const label=p(f.x+f.w/2,f.y+f.h/2,Z+.12);
   return <g key={f.id} onClick={()=>onFixture(f)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' ')onFixture(f)}} tabIndex="0" role="button" aria-label={f.name} style={{cursor:'pointer'}}><title>{f.name+' · '+f.w.toFixed(2)+' × '+f.h.toFixed(2)+' × '+Z.toFixed(2)+' m'}</title>{items}<text x={label[0]} y={label[1]} fontSize={Math.max(.24,Math.max(w,h)*.022)} fill="#302e43" stroke="#e9e7ef" strokeWidth=".035" paintOrder="stroke" textAnchor="middle" fontWeight="700">{f.name}</text></g>
  })}
 </svg>
}
export default function Store3D({layout,selected=[],spots=[],products=null,path=[],coordinates='',onFixture}){
 const host=useRef(null),engine=useRef(null),[error,setError]=useState(''),[label,setLabel]=useState(''),[angle,setAngle]=useState(0),[zoom,setZoom]=useState(1);
 useEffect(()=>{
  if(!host.current)return;let renderer,controls,observer,scene,camera;let cleanup=()=>{};
  try{
   renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0xe9e7ef);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;
   const el=host.current;el.replaceChildren(renderer.domElement);renderer.domElement.setAttribute('aria-label','Interactive 3D supermarket model');renderer.domElement.setAttribute('role','img');
   scene=new THREE.Scene();const w=layout.width,h=layout.height,extent=Math.max(w,h,5);
   camera=new THREE.PerspectiveCamera(42,1,.1,extent*10);camera.position.set(extent*.97,extent*.89,extent*1.04);camera.lookAt(0,0,0);
   controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,0,0);controls.maxPolarAngle=Math.PI/2.08;controls.minDistance=extent*.3;controls.maxDistance=extent*4;controls.enableDamping=false;controls.update();
   scene.add(new THREE.HemisphereLight(0xffffff,0x827d97,2.25));const light=new THREE.DirectionalLight(0xf5efff,3);light.position.set(-extent,extent*1.6,extent*.7);light.castShadow=true;light.shadow.mapSize.set(1024,1024);Object.assign(light.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:.1,far:extent*5});light.shadow.bias=-.0001;scene.add(light);
   const materials=new Map(),material=color=>{if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.86}));return materials.get(color)};
   const geometry=new THREE.BoxGeometry(1,1,1);
   function box(parent,sx,sy,sz,x,y,z,color){if(Math.min(sx,sy,sz)<=0)return;const mesh=new THREE.Mesh(geometry,material(color));mesh.scale.set(sx,sy,sz);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh}
   box(scene,w,.16,h,0,-.13,0,0xb8b5cf);box(scene,w,.04,h,0,-.02,0,0xe4e5ee);
   // Actual one-metre floor tile grid, with a low cutaway perimeter.
   const gridPoints=[new THREE.Vector3(-w/2,.01,-h/2),new THREE.Vector3(w/2,.01,-h/2),new THREE.Vector3(w/2,.01,-h/2),new THREE.Vector3(w/2,.01,h/2),new THREE.Vector3(w/2,.01,h/2),new THREE.Vector3(-w/2,.01,h/2),new THREE.Vector3(-w/2,.01,h/2),new THREE.Vector3(-w/2,.01,-h/2)];for(let x=1;x<w;x++)gridPoints.push(new THREE.Vector3(x-w/2,.006,-h/2),new THREE.Vector3(x-w/2,.006,h/2));for(let z=1;z<h;z++)gridPoints.push(new THREE.Vector3(-w/2,.006,z-h/2),new THREE.Vector3(w/2,.006,z-h/2));scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(gridPoints),new THREE.LineBasicMaterial({color:0x9090a4,transparent:true,opacity:.6})));
   const groups=[];
   for(const f of layout.fixtures){if(f.w<=0||f.h<=0)continue;const g=new THREE.Group();g.position.set(f.x+f.w/2-w/2,0,f.y+f.h/2-h/2);g.userData.fixture=f;scene.add(g);groups.push(g);const W=f.w,D=f.h,Z=heightOf(f),active=selected.includes(f.id),color=active?0xd5b5bc:palette[f.type]||0x888888;
    if(f.type==='shelf'){
     // Orient shelf fronts along the longer measured edge; represented goods are illustrative.
     const turn=W<D;const length=turn?D:W,depth=turn?W:D;const rack=new THREE.Group();if(turn)rack.rotation.y=Math.PI/2;g.add(rack);
     const thickness=Math.min(.07,depth*.14,Z*.06),rows=Math.min(layout.fixtures.length>30?4:8,Math.max(1,f.rows||3)),cols=Math.min(layout.fixtures.length>30?5:12,Math.max(1,f.cols||4)),tier=Z/rows;
     box(rack,length,thickness,depth,0,thickness/2,0,color);
     for(let i=0;i<=rows;i++)box(rack,length,thickness,depth,0,Math.min(Z-thickness/2,Math.max(thickness/2,i*tier)),0,color);
     box(rack,thickness,Z,depth,-length/2+thickness/2,Z/2,0,color);box(rack,thickness,Z,depth,length/2-thickness/2,Z/2,0,color);
     box(rack,length,Z,thickness,0,Z/2,0,0x77728e);
     const cell=length/cols;
     if(products){/* real stock: only slots that hold a product in stock show goods; others stay empty */
      const at=new Map();for(const p of products)for(const l of p.locations||[])if(l.shelf===f.id&&l.quantity>0)at.set(l.row+':'+l.col,{p,q:l.quantity});
      const faceFront=Math.min(depth*.28,.18);
      for(let r=1;r<=Math.max(1,f.rows||rows);r++)for(let c=1;c<=Math.max(1,f.cols||cols);c++){
       const hit=at.get(r+':'+c);if(!hit)continue;
       const rr=Math.min(r,rows),cc=Math.min(c,cols),ar=(f.rows||rows)>rows?Math.round(r/(f.rows||rows)*rows)||1:rr,ac=(f.cols||cols)>cols?Math.round(c/(f.cols||cols)*cols)||1:cc;
       const look=productLook(hit.p),base=(ar-1)*tier+thickness,cw=length/Math.max(1,f.cols||cols),px=-length/2+(c-.5)*(length/Math.max(1,f.cols||cols));
       const perRow=Math.max(1,Math.min(3,Math.floor(cw/(.09)))),facings=Math.min(perRow,Math.max(1,Math.ceil(hit.q/6))),deep=Math.min(3,Math.max(1,Math.ceil(hit.q/10)));
       for(let fi=0;fi<facings;fi++)for(let di=0;di<deep;di++)goodsMesh(rack,box,material,look,px+(fi-(facings-1)/2)*(cw/facings),base,depth*.28-di*(depth*.26),cw/facings*1.25,tier,depth);
       box(rack,cw*.8,Math.min(.03,tier*.06),.012,px,base+.004,depth/2-.004,0xffffff);/* shelf-edge price tag */
      }
     }else for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const px=-length/2+(c+.5)*cell,py=r*tier+thickness+(tier-thickness)*.34,ph=(tier-thickness)*.68,pw=cell*.7,pd=depth*.34;for(const sign of [-1,1])box(rack,pw,ph,pd,px,py,sign*depth*.29,packaging[(c+r*3+(sign===1?2:0))%packaging.length])}
    }else if(['entrance','exit','aisle'].includes(f.type)){box(g,W,.025,D,0,.02,0,color)}
    else if(f.type==='checkout'){box(g,W,Z*.85,D,0,Z*.425,0,color);box(g,W,.075,D,0,Z*.85+.04,0,0xc8c3df);box(g,Math.min(W*.22,.48),.3,Math.min(D*.32,.4),W*.25,Z+.1,0,0x51496e)}
    else if(f.type==='stairs'){for(let k=0;k<8;k++)box(g,W,Z*(k+1)/8,D/8,0,Z*(k+1)/16,-D/2+(k+.5)*D/8,color)}
    else box(g,W,Z,D,0,Z/2,0,color);
    if(active){const outline=new THREE.BoxHelper(g,0x51496e);scene.add(outline)}
   }
   if(path.length){const coords=path.map(p=>new THREE.Vector3(p.x+(coordinates==='meters'?0:.5)-w/2,.07,p.y+(coordinates==='meters'?0:.5)-h/2));for(let i=1;i<coords.length;i++){const a=coords[i-1],b=coords[i],len=a.distanceTo(b);if(len>.002){const m=box(scene,.12,.025,len,(a.x+b.x)/2,.075,(a.z+b.z)/2,0x51496e);m.rotation.y=Math.atan2(b.x-a.x,b.z-a.z)}}const last=coords.at(-1);const marker=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.04,20),material(0x655b85));marker.position.copy(last);scene.add(marker)}
   const draw=()=>renderer.render(scene,camera);controls.addEventListener('change',draw);const resize=()=>{const width=el.clientWidth,height=el.clientHeight;if(!width||!height)return;renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();draw()};observer=new ResizeObserver(resize);observer.observe(el);resize();
   const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();let down;const onDown=e=>{down=[e.clientX,e.clientY]};const onUp=e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(groups,true)[0];if(hit){let g=hit.object;while(g&&!g.userData.fixture)g=g.parent;const f=g?.userData.fixture;if(f){setLabel(f.name+' · '+f.w.toFixed(2)+' × '+f.h.toFixed(2)+' × '+heightOf(f).toFixed(2)+' m');onFixture?.(f)}}};
   renderer.domElement.addEventListener('pointerdown',onDown);renderer.domElement.addEventListener('pointerup',onUp);
   for(const sp of spots){const f=layout.fixtures.find(x=>x.id===sp.fid);if(!f)continue;const Zf=heightOf(f),m=new THREE.Mesh(new THREE.BoxGeometry(Math.max(.12,sp.w+.06),Math.max(.12,Zf/Math.max(1,f.rows||1)*.9),Math.max(.12,sp.h+.06)),new THREE.MeshStandardMaterial({color:0xe0687f,emissive:0xe0687f,emissiveIntensity:.5}));m.position.set(sp.x-w/2,Math.max(.06,Zf*sp.z),sp.y-h/2);scene.add(m)}
   engine.current={reset:()=>{controls.reset();draw()},zoom:(n)=>{camera.position.sub(controls.target).multiplyScalar(n).add(controls.target);controls.update();draw()}};
   cleanup=()=>{observer?.disconnect();renderer.domElement.removeEventListener('pointerdown',onDown);renderer.domElement.removeEventListener('pointerup',onUp);controls.dispose();scene.traverse(o=>{if(o.geometry&&o.geometry!==geometry)o.geometry.dispose();if(o.material&&!materials.has(o.material.color?.getHex()))o.material.dispose?.()});geometry.dispose();materials.forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();if(el.contains(renderer.domElement))el.removeChild(renderer.domElement);engine.current=null};
  }catch(e){setError('Using compatible isometric mode');renderer?.dispose()}
  return ()=>cleanup();
 },[layout,JSON.stringify(selected),JSON.stringify(spots),products&&products.length,path,coordinates]);
 return <div className="three-preview"><div className="three-toolbar"><span><Box size={17}/> Interactive 3D model</span><div>{error&&<button aria-label="Rotate isometric view" onClick={()=>setAngle(a=>(a+1)%4)} title="Rotate 90°"><RotateCcw size={18}/></button>}<button aria-label="Zoom in 3D" onClick={()=>error?setZoom(z=>Math.min(2.5,z*1.25)):engine.current?.zoom(.8)}><ZoomIn size={18}/></button><button aria-label="Zoom out 3D" onClick={()=>error?setZoom(z=>Math.max(.7,z*.8)):engine.current?.zoom(1.25)}><ZoomOut size={18}/></button><button aria-label="Reset 3D view" onClick={()=>error?(setAngle(0),setZoom(1)):engine.current?.reset()}><RotateCcw size={18}/></button></div></div>{error?<Isometric layout={layout} selected={selected} path={path} coordinates={coordinates} angle={angle} zoom={zoom} onFixture={f=>{setLabel(f.name+' · '+f.w.toFixed(2)+' × '+f.h.toFixed(2)+' × '+heightOf(f).toFixed(2)+' m');onFixture?.(f)}}/>:<div ref={host} className="three-canvas"/>}<div className="three-caption">{label||(error?'Compatible isometric view · rotate 90° · zoom · select a fixture':'Drag to rotate · scroll or pinch to zoom · click a fixture to inspect')}</div><p className="small muted">Scale model based on entered measurements. Goods shown are the products placed in each shelf slot (shape and colour by category); empty slots are empty.</p></div>
}
