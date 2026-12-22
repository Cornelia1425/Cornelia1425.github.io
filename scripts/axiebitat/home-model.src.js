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
// The Axiebitat model for the 3D home page: same files and parts as the detail page viewer.
export async function loadAxiebitat({ground=true}={}){
 const base=new URL('./axiebitat/model/',import.meta.url),L=new GLTFLoader(),get=n=>L.loadAsync(new URL(n,base).href);
 const cib=window.createImageBitmap;window.createImageBitmap=undefined;
 const [body,anim,lift,btn,link,board]=await Promise.all(['body.glb','anim.glb','lift.glb','button.glb','link.glb','board.glb'].map(get)).finally(()=>window.createImageBitmap=cib);
 const G={},mixers=[],world=new T.Group();
 const put=(gltf,f)=>{
  const s=gltf.scene;s.updateMatrixWorld(true);
  if(gltf.animations.length){const m=new T.AnimationMixer(s);gltf.animations.forEach(a=>m.clipAction(a).play());mixers.push(m)}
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
 if(!ground)G.land.forEach(g=>g.visible=false);
 let want=0,e=0;const ease=x=>x*x*(3-2*x);
 const low=new T.Box3();world.updateMatrixWorld(true);G.land.forEach(g=>g.traverse(o=>{if(o.isMesh&&o.visible&&!o.isSkinnedMesh)low.expandByObject(o)}));
 return{group:world,floor:low.min.y,ground(v){G.land.forEach(g=>g.visible=v)},apart(x){want=x},
  // returns true while something is still moving
  update(dt,living=true){
   e+=(want-e)*(1-Math.exp(-dt*6));if(Math.abs(want-e)<.0005)e=want;const q=ease(e);
   for(const k in G){const o=PARTS[k][1];for(const g of G[k])g.position.set(o[0]*q,o[1]*q,o[2]*q)}
   for(const[g,o]of loose)g.position.copy(o).multiplyScalar(q);
   if(living){mixers.forEach(m=>m.update(dt));boards.forEach(([m,d])=>m.rotation.y-=d*dt*.105)}
   return living||e!==want}};
}
