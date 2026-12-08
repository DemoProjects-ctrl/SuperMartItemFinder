import React,{useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {Box,RotateCcw,ZoomIn,ZoomOut} from 'lucide-react';
const palette={shelf:0x9d805d,wall:0xe2ded5,aisle:0xc7d7ce,entrance:0x5eaf90,exit:0xdfab65,checkout:0x9c7955,stairs:0x928da0,lift:0x8297aa};
const packaging=[0x83aa58,0xcd674b,0xdfb344,0x568b98,0xc1d3ad,0xbc9165,0xf3e5ce,0x3f7858,0xa34e55];
const heightOf=f=>f.z??(f.type==='shelf'?1.8:f.type==='wall'?2.8:f.type==='checkout'?1.05:f.type==='lift'?2.6:f.type==='stairs'?1.5:.05);
export default function Store3D({layout,selected=[],path=[],coordinates='',onFixture}){
 const host=useRef(null),engine=useRef(null),[error,setError]=useState(''),[label,setLabel]=useState('');
 useEffect(()=>{
  if(!host.current)return;let renderer,controls,observer,scene,camera;let cleanup=()=>{};
  try{
   renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0xe3e9e8);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;
   const el=host.current;el.replaceChildren(renderer.domElement);renderer.domElement.setAttribute('aria-label','Interactive 3D supermarket model');renderer.domElement.setAttribute('role','img');
   scene=new THREE.Scene();const w=layout.width,h=layout.height,extent=Math.max(w,h,5);
   camera=new THREE.PerspectiveCamera(42,1,.1,extent*10);camera.position.set(extent*.97,extent*.89,extent*1.04);camera.lookAt(0,0,0);
   controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,0,0);controls.maxPolarAngle=Math.PI/2.08;controls.minDistance=extent*.3;controls.maxDistance=extent*4;controls.enableDamping=false;controls.update();
   scene.add(new THREE.HemisphereLight(0xffffff,0x799083,2.25));const light=new THREE.DirectionalLight(0xfff2db,3);light.position.set(-extent,extent*1.6,extent*.7);light.castShadow=true;light.shadow.mapSize.set(1024,1024);Object.assign(light.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:.1,far:extent*5});light.shadow.bias=-.0001;scene.add(light);
   const materials=new Map(),material=color=>{if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.86}));return materials.get(color)};
   const geometry=new THREE.BoxGeometry(1,1,1);
   function box(parent,sx,sy,sz,x,y,z,color){if(Math.min(sx,sy,sz)<=0)return;const mesh=new THREE.Mesh(geometry,material(color));mesh.scale.set(sx,sy,sz);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh}
   box(scene,w,.16,h,0,-.13,0,0xaba99f);box(scene,w,.04,h,0,-.02,0,0xe9e3d9);
   // Actual one-metre floor tile grid, with a low cutaway perimeter.
   const gridPoints=[new THREE.Vector3(-w/2,.01,-h/2),new THREE.Vector3(w/2,.01,-h/2),new THREE.Vector3(w/2,.01,-h/2),new THREE.Vector3(w/2,.01,h/2),new THREE.Vector3(w/2,.01,h/2),new THREE.Vector3(-w/2,.01,h/2),new THREE.Vector3(-w/2,.01,h/2),new THREE.Vector3(-w/2,.01,-h/2)];for(let x=1;x<w;x++)gridPoints.push(new THREE.Vector3(x-w/2,.006,-h/2),new THREE.Vector3(x-w/2,.006,h/2));for(let z=1;z<h;z++)gridPoints.push(new THREE.Vector3(-w/2,.006,z-h/2),new THREE.Vector3(w/2,.006,z-h/2));scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(gridPoints),new THREE.LineBasicMaterial({color:0xb7b3a8,transparent:true,opacity:.6})));
   const groups=[];
   for(const f of layout.fixtures){if(f.w<=0||f.h<=0)continue;const g=new THREE.Group();g.position.set(f.x+f.w/2-w/2,0,f.y+f.h/2-h/2);g.userData.fixture=f;scene.add(g);groups.push(g);const W=f.w,D=f.h,Z=heightOf(f),active=selected.includes(f.id),color=active?0x37a977:palette[f.type]||0x888888;
    if(f.type==='shelf'){
     // Orient shelf fronts along the longer measured edge; represented goods are illustrative.
     const turn=W<D;const length=turn?D:W,depth=turn?W:D;const rack=new THREE.Group();if(turn)rack.rotation.y=Math.PI/2;g.add(rack);
     const thickness=Math.min(.07,depth*.14,Z*.06),rows=Math.min(layout.fixtures.length>30?4:8,Math.max(1,f.rows||3)),cols=Math.min(layout.fixtures.length>30?5:12,Math.max(1,f.cols||4)),tier=Z/rows;
     box(rack,length,thickness,depth,0,thickness/2,0,color);
     for(let i=0;i<=rows;i++)box(rack,length,thickness,depth,0,Math.min(Z-thickness/2,Math.max(thickness/2,i*tier)),0,color);
     box(rack,thickness,Z,depth,-length/2+thickness/2,Z/2,0,color);box(rack,thickness,Z,depth,length/2-thickness/2,Z/2,0,color);
     box(rack,length,Z,thickness,0,Z/2,0,0x9b8a72);
     const cell=length/cols;for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const px=-length/2+(c+.5)*cell,py=r*tier+thickness+(tier-thickness)*.34,ph=(tier-thickness)*.68,pw=cell*.7,pd=depth*.34;for(const sign of [-1,1])box(rack,pw,ph,pd,px,py,sign*depth*.29,packaging[(c+r*3+(sign===1?2:0))%packaging.length])}
    }else if(['entrance','exit','aisle'].includes(f.type)){box(g,W,.025,D,0,.02,0,color)}
    else if(f.type==='checkout'){box(g,W,Z*.85,D,0,Z*.425,0,color);box(g,W,.075,D,0,Z*.85+.04,0,0xe0d6bb);box(g,Math.min(W*.22,.48),.3,Math.min(D*.32,.4),W*.25,Z+.1,0,0x304744)}
    else if(f.type==='stairs'){for(let k=0;k<8;k++)box(g,W,Z*(k+1)/8,D/8,0,Z*(k+1)/16,-D/2+(k+.5)*D/8,color)}
    else box(g,W,Z,D,0,Z/2,0,color);
    if(active){const outline=new THREE.BoxHelper(g,0x137c59);scene.add(outline)}
   }
   if(path.length){const coords=path.map(p=>new THREE.Vector3(p.x+(coordinates==='meters'?0:.5)-w/2,.07,p.y+(coordinates==='meters'?0:.5)-h/2));for(let i=1;i<coords.length;i++){const a=coords[i-1],b=coords[i],len=a.distanceTo(b);if(len>.002){const m=box(scene,.12,.025,len,(a.x+b.x)/2,.075,(a.z+b.z)/2,0x16885f);m.rotation.y=Math.atan2(b.x-a.x,b.z-a.z)}}const last=coords.at(-1);const marker=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.04,20),material(0x16a36f));marker.position.copy(last);scene.add(marker)}
   const draw=()=>renderer.render(scene,camera);controls.addEventListener('change',draw);const resize=()=>{const width=el.clientWidth,height=el.clientHeight;if(!width||!height)return;renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();draw()};observer=new ResizeObserver(resize);observer.observe(el);resize();
   const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();let down;const onDown=e=>{down=[e.clientX,e.clientY]};const onUp=e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(groups,true)[0];if(hit){let g=hit.object;while(g&&!g.userData.fixture)g=g.parent;const f=g?.userData.fixture;if(f){setLabel(f.name+' · '+f.w.toFixed(2)+' × '+f.h.toFixed(2)+' × '+heightOf(f).toFixed(2)+' m');onFixture?.(f)}}};
   renderer.domElement.addEventListener('pointerdown',onDown);renderer.domElement.addEventListener('pointerup',onUp);
   engine.current={reset:()=>{controls.reset();draw()},zoom:(n)=>{camera.position.sub(controls.target).multiplyScalar(n).add(controls.target);controls.update();draw()}};
   cleanup=()=>{observer?.disconnect();renderer.domElement.removeEventListener('pointerdown',onDown);renderer.domElement.removeEventListener('pointerup',onUp);controls.dispose();scene.traverse(o=>{if(o.geometry&&o.geometry!==geometry)o.geometry.dispose();if(o.material&&!materials.has(o.material.color?.getHex()))o.material.dispose?.()});geometry.dispose();materials.forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();if(el.contains(renderer.domElement))el.removeChild(renderer.domElement);engine.current=null};
  }catch(e){setError('3D rendering is unavailable on this device. Use the measured 2D floor plan instead.');renderer?.dispose()}
  return ()=>cleanup();
 },[layout,JSON.stringify(selected),path,coordinates]);
 return <div className="three-preview"><div className="three-toolbar"><span><Box size={17}/> Interactive 3D model</span><div><button aria-label="Zoom in 3D" onClick={()=>engine.current?.zoom(.8)}><ZoomIn size={18}/></button><button aria-label="Zoom out 3D" onClick={()=>engine.current?.zoom(1.25)}><ZoomOut size={18}/></button><button aria-label="Reset 3D view" onClick={()=>engine.current?.reset()}><RotateCcw size={18}/></button></div></div>{error?<p className="three-error">{error}</p>:<div ref={host} className="three-canvas"/>}<div className="three-caption">{label||'Drag to rotate · scroll or pinch to zoom · click a fixture to inspect'}</div><p className="small muted">Scale model based on entered measurements. Product packaging is illustrative.</p></div>
}
