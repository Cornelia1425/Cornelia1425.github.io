import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
// part: [label, move when apart (x toward the viewer, y up, z to the left), label anchor]
const PARTS={
 land:['Site',[0,-10,0],[13,-.5,13]],
 legs:['Branches',[0,-4,0],[5,1.5,8]],
 body:['Body',[0,0,0],[0,14.5,-7]],
 night:['Night room',[0,-3,-13],[0,6.5,-9]],
 wings:['Wings',[0,4,-9],[2,18.5,-9]],
 downramp:['Inside ramp',[15,-2,0],[-1,12.5,4]],
 lift:['Lift',[13,3,7],[0,6,7]],
 button:['Button',[13,4,13],[0,12.4,6.5]],
 day:['Day room',[0,6,5],[0,13,6]],
 ramp:['Outside ramp',[0,9,-8],[2,20.5,-3]],
 eye:['Eye',[0,12,2],[0,28,5]]
};
const part=(f,n,b)=>{
 const c=b.getCenter(new T.Vector3()),y=c.y,z=c.z;
 if(f==='lift')return'lift';
 if(f==='link')return'land';
 if(f==='body'){
  if(/^NurbsPath089/.test(n))return'ramp';
  if(/^Sphere105/.test(n))return'eye';
  if(/^(Sphere111|Plane0)/.test(n))return'day';
  if(/^Axiebitat/.test(n))return'night';
  return'land';
 }
 if(/^eyelid/.test(n)||y>20.5)return'eye';
 if(/^Sphere/.test(n))return'day';
 if(/^Cylinder/.test(n))return'night';
 if(/^downramp/.test(n))return'downramp';
 if(/^(wing|bone$)/.test(n))return'wings';
 if(/^Armature0(11|12|13|14)$/.test(n))return'wings';
 if(/^Armature0(06|07|08|09|10)$/.test(n))return'legs';
 if(/^Armature002$/.test(n))return'body';
 if(/^Cube/.test(n)&&y>8)return'downramp';
 return'land';
};
export async function start(el,{onReady,still}={}){
 const base=new URL('../model/',import.meta.url),r=new T.WebGLRenderer({antialias:true,alpha:true});
 r.setPixelRatio(Math.min(devicePixelRatio,2));el.prepend(r.domElement);r.domElement.style.touchAction='pan-y';
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,1,1,400);
 scene.add(new T.HemisphereLight(0xffffff,0x8a90a0,1.75));
 const sun=new T.DirectionalLight(0xffffff,1.55);sun.position.set(24,34,14);scene.add(sun);
 const L=new GLTFLoader(),get=n=>L.loadAsync(new URL(n,base).href);
 // strict pages block fetch() of blob: URLs, so textures load as plain images
 const cib=window.createImageBitmap;window.createImageBitmap=undefined;
 const [body,anim,lift,btn,link,board]=await Promise.all(['body.glb','anim.glb','lift.glb','button.glb','link.glb','board.glb'].map(get)).finally(()=>window.createImageBitmap=cib);
 const G={},mixers=[],world=new T.Group();scene.add(world);
 const put=(gltf,f)=>{
  const s=gltf.scene;s.updateMatrixWorld(true);
  if(gltf.animations.length&&!still){const m=new T.AnimationMixer(s);gltf.animations.forEach(a=>m.clipAction(a).play());mixers.push(m)}
  s.traverse(o=>{if(o.isMesh){o.frustumCulled=false;const m=o.material;if(/collider/i.test(o.name)||/collider/i.test(o.parent?.name||''))o.visible=false;if(m){m.metalness=0;m.roughness=.85;m.side=T.DoubleSide}}});
  for(const o of[...s.children]){
   if(/^river/.test(o.name)){o.visible=false}
   const b=new T.Box3().setFromObject(o),k=part(f,o.name,b.isEmpty()?new T.Box3(o.position,o.position):b),g=new T.Group();
   g.userData.k=k;s.add(g);g.add(o);(G[k]??=[]).push(g);
  }
  world.add(s);
 };
 const loose=[];
 put(body,'body');put(anim,'anim');put(lift,'lift');put(btn,'lift');put(link,'link');
 // The red button on the lift is its own node inside lift.glb, so it can come off. Its stem is welded to the lift and stays there.
 {
  const ball=lift.scene.getObjectByName('button'),car=ball.parent,g=new T.Group();car.updateWorldMatrix(true,false);car.add(g);g.add(ball);
  // the offset is written in scene axes, so turn it into the lift's own
  const b=PARTS.button[1],l=PARTS.lift[1];
  loose.push([g,new T.Vector3(b[0]-l[0],b[1]-l[1],b[2]-l[2]).applyMatrix3(new T.Matrix3().setFromMatrix4(car.matrixWorld).invert())]);
 }
 // the seven turning boards, at their positions in board_rotate.ts
 const boards=[[11,3.3,23.5,1],[15.2,3.3,25.25,1],[19.42,3,25.25,1],[8.6,3,22.4,1],[21.8,3.3,6.68,-1],[17.63,3.1,5,-1],[13.53,3.2,5.55,-1]].map(([x,y,z,d],i)=>{
  const g=new T.Group(),m=board.scene.clone(true);g.position.set(z-16,y,x-16);m.rotation.y=i;m.traverse(o=>{if(o.material){o.material.side=T.DoubleSide;o.material.metalness=0;o.material.roughness=1}});g.add(m);
  const w=new T.Group();w.add(g);world.add(w);G.land.push(w);return[m,d]});
 const tags=Object.entries(PARTS).map(([k,[t,,a]])=>{const d=document.createElement('span');d.className='tag';d.textContent=t;el.append(d);return{k,d,a:new T.Vector3(...a)}});
 // The other looks follow Blender's viewport: Solid is one plain material, Wireframe draws only edges, X-Ray is a see-through Solid.
 const plain=new T.MeshStandardMaterial({color:0xc9c9c9,roughness:.95,metalness:0,side:T.DoubleSide}),wire=new T.MeshBasicMaterial({wireframe:true,transparent:true,opacity:.16,depthWrite:false,depthTest:false}),xray=new T.MeshStandardMaterial({color:0xc9c9c9,roughness:.95,metalness:0,side:T.DoubleSide,transparent:true,opacity:.24,depthWrite:false}),meshes=[];
 world.traverse(o=>{if(o.isMesh)meshes.push([o,o.material])});
 let thin=.065;
 const looks={solid:plain,wireframe:wire,xray};
 const shade=k=>{const l=document.documentElement.dataset.t==='light';wire.color.set(l?0x111111:0xffffff);thin=l?.085:.065;xray.color.set(l?0x8c8c8c:0xffffff);xray.opacity=l?.24:.3;meshes.forEach(([o,m])=>o.material=looks[k]||m)};
 let zoom=1,px=0,py=0,D=1,az=.42,el0=.2,want=0,e=0,W=0,H=0,vis=true,last=0,idle=!still;const keys=new Set(),v=new T.Vector3(),ease=x=>x*x*(3-2*x);
 const size=()=>{W=el.clientWidth;H=el.clientHeight;r.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix()};
 const frame=t=>{
  const dt=Math.min(.05,(t-last)/1000||0);last=t;
  if(keys.has('l'))az+=dt*1.6;if(keys.has('r'))az-=dt*1.6;
  if(keys.has('u')||keys.has('d')){want=Math.min(1,Math.max(0,want+(keys.has('u')?1:-1)*dt*.9));api.onChange?.(want)}
  if(idle)az-=dt*.12; // the camera goes round the other way, so the model turns clockwise seen from above
  e=still?want:e+(want-e)*(1-Math.exp(-dt*9));if(Math.abs(want-e)<.0005)e=want;const q=ease(e);
  for(const k in G){const o=PARTS[k][1];for(const g of G[k])g.position.set(o[0]*q,o[1]*q,o[2]*q)}
  for(const[g,o]of loose)g.position.copy(o).multiplyScalar(q);
  mixers.forEach(m=>m.update(dt));if(!still)boards.forEach(([m,d])=>m.rotation.y-=d*dt*.105);
  D=(72+42*q)*Math.max(1,1.15/cam.aspect)/zoom;const cy=10.6+2.8*q;
  cam.position.set(Math.cos(az)*Math.cos(el0)*D,cy+Math.sin(el0)*D,Math.sin(az)*Math.cos(el0)*D);cam.lookAt(0,cy,-1.5*q);cam.translateX(px);cam.translateY(py);cam.updateMatrixWorld();
  wire.opacity=Math.min(.4,thin*zoom*(1+q)); // lines spread out as you zoom in, so they can be stronger
  r.render(scene,cam);
  const op=Math.max(0,(q-.55)/.45);
  for(const{k,d,a}of tags){const o=PARTS[k][1];v.set(a.x+o[0]*q,a.y+o[1]*q,a.z+o[2]*q).project(cam);d.style.opacity=op;d.style.transform=`translate(${(v.x+1)/2*W}px,${(1-v.y)/2*H}px) translate(-50%,-50%)`}
 };
 const api={shade,set(x){want=x},get(){return want},press(k,on){on?keys.add(k):keys.delete(k);if(on)idle=false},stop(){keys.clear()},state(a,b,x){az=a;el0=b;want=e=x;idle=false;frame(0)},onChange:null,G};
 const c=r.domElement,unit=()=>2*D*Math.tan(Math.PI/12)/H,lim=(x,a,b)=>Math.min(b,Math.max(a,x));
 const pan=(dx,dy)=>{idle=false;px=lim(px-dx*unit(),-30,30);py=lim(py+dy*unit(),-26,26)};
 // zoom keeps the point under the fingers in place
 const scale=(k,x,y)=>{idle=false;const b=c.getBoundingClientRect(),u=unit(),z=lim(zoom*k,.6,7);D*=zoom/z;zoom=z;const g=u-unit();px=lim(px+(x-b.left-b.width/2)*g,-30,30);py=lim(py-(y-b.top-b.height/2)*g,-26,26)};
 api.reset=()=>{zoom=1;px=py=0;az=.42;el0=.2};api.view=()=>({zoom,px,py,az});
 // Touchpad: a pinch arrives as wheel + ctrlKey. Two-finger sliding moves the model only once the model has been clicked, so it never traps the page scroll.
 el.addEventListener('wheel',ev=>{
  if(ev.ctrlKey||ev.metaKey){ev.preventDefault();scale(Math.exp(-lim(ev.deltaY*(ev.deltaMode?16:1),-60,60)*.01),ev.clientX,ev.clientY)}
  else if(document.activeElement===el){ev.preventDefault();const m=ev.deltaMode?16:1;pan(-ev.deltaX*m,-ev.deltaY*m)}
 },{passive:false});
 // Safari sends its own pinch events
 let gs=1;el.addEventListener('gesturestart',ev=>{ev.preventDefault();gs=1});el.addEventListener('gesturechange',ev=>{ev.preventDefault();scale(ev.scale/gs,ev.clientX,ev.clientY);gs=ev.scale});el.addEventListener('gestureend',ev=>ev.preventDefault());
 c.addEventListener('contextmenu',ev=>ev.preventDefault());c.addEventListener('touchmove',ev=>{if(ev.touches.length>1)ev.preventDefault()},{passive:false});
 const pts=new Map();
 c.addEventListener('pointerdown',ev=>{pts.set(ev.pointerId,[ev.clientX,ev.clientY]);idle=false;c.setPointerCapture(ev.pointerId)});
 c.addEventListener('pointermove',ev=>{
  const o=pts.get(ev.pointerId);if(!o)return;const n=[ev.clientX,ev.clientY],dx=n[0]-o[0],dy=n[1]-o[1];
  if(pts.size>1){const q=[...pts].find(([k])=>k!==ev.pointerId)[1],d=a=>Math.hypot(a[0]-q[0],a[1]-q[1]);if(d(o)>8)scale(d(n)/d(o),(n[0]+q[0])/2,(n[1]+q[1])/2);pan(dx/2,dy/2)}
  else if(ev.buttons&2||ev.shiftKey)pan(dx,dy);
  else{az+=dx*.008;if(ev.pointerType!=='touch')el0=lim(el0+dy*.006,-.15,1.35)}
  pts.set(ev.pointerId,n)});
 for(const n of['pointerup','pointercancel','lostpointercapture'])c.addEventListener(n,ev=>pts.delete(ev.pointerId));
 new ResizeObserver(()=>{size();frame(last)}).observe(el);size();
 new IntersectionObserver(([x])=>{vis=x.isIntersecting;r.setAnimationLoop(vis?frame:null)}).observe(el);
 onReady?.(api);return api;
}
