// Compact reader for the local GLB subset produced by the FieldCam exporter.
const rigs={};
function loadRig(name,encoded){
 const T=THREE;
 const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),buf=bytes.buffer;
 const len=new DataView(buf).getUint32(12,true);
 const glb=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+len)));
 function data(index){
  const a=glb.accessors[index],view=glb.bufferViews[a.bufferView];
  const C={5126:Float32Array,5123:Uint16Array,5121:Uint8Array}[a.componentType];
  return new C(buf,28+len+view.byteOffset,view.byteLength/C.BYTES_PER_ELEMENT);
 }
 const root=new T.Group(),group=glb.skins[0],nodes=glb.nodes.map((n,i)=>{
  let o;
  if(n.mesh!==undefined){
   const prim=glb.meshes[n.mesh].primitives[0],geo=new T.BufferGeometry();
   for(const [key,[attribute,size]] of Object.entries({POSITION:['position',3],NORMAL:['normal',3],WEIGHTS_0:['skinWeight',4],JOINTS_0:['skinIndex',4]})){
    if(key in prim.attributes)geo.setAttribute(attribute,new T.BufferAttribute(data(prim.attributes[key]),size));
   }
   geo.setIndex(new T.BufferAttribute(data(prim.indices),1));
   const color=new T.Color().fromArray(glb.materials[prim.material].pbrMetallicRoughness.baseColorFactor);
   const mat=new T.MeshPhongMaterial({color,side:T.DoubleSide,shininess:18});
   o=n.skin===undefined?new T.Mesh(geo,mat):new T.SkinnedMesh(geo,mat);
   o.frustumCulled=false;
  }else o=new T.Bone();
  o.name=n.name;
  if(n.translation)o.position.fromArray(n.translation);
  if(n.rotation)o.quaternion.fromArray(n.rotation);
  if(n.scale)o.scale.fromArray(n.scale);
  return o;
 });
 glb.nodes.forEach((n,i)=>n.children?.forEach(j=>nodes[i].add(nodes[j])));
 glb.scenes[0].nodes.forEach(i=>root.add(nodes[i]));
 const inv=data(group.inverseBindMatrices);
 const skeleton=new T.Skeleton(group.joints.map(i=>nodes[i]),group.joints.map((_,i)=>new T.Matrix4().fromArray(inv,i*16)));
 nodes.filter(o=>o.isSkinnedMesh).forEach(o=>o.bind(skeleton,new T.Matrix4()));
 const mixer=new T.AnimationMixer(root),actions={};
 for(const clip of glb.animations){
  const tracks=clip.channels.map(({sampler,target})=>{
   const s=clip.samplers[sampler],q=target.path==='rotation';
   const type=q?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack;
   const prop=q?'quaternion':target.path==='translation'?'position':'scale';
   return new type(nodes[target.node].uuid+'.'+prop,data(s.input),data(s.output));
  });
  const action=mixer.clipAction(new T.AnimationClip(clip.name,-1,tracks));
  const key=clip.name.replace(/^A_(FP|W)_AK_/,'');
  actions[key]=action;
  if(!['Walk_Loop','Aim_Idle_Loop','Idle_Loop01'].includes(key)){
   action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;
  }
 }
 rigs[name]={root,mixer,actions};
}
function setupRig(){
 const arms=rigs.Hands;let ak=rigs.AKM;
 if(!arms||!ak)return;
 gun.visible=false;
 const pivot=new T.Group();cam.add(pivot);pivot.add(arms.root);
 arms.root.position.set(0,-1.624,-.13);
 const mount=arms.root.getObjectByName('ik_hand_gun');
 mount.add(ak.root);ak.root.position.set(0,-.022,.10);
 const muzzle=new T.Mesh(flash.geometry,flash.material);
 ak.root.add(muzzle);muzzle.position.set(0,.06,-.59);muzzle.scale.set(.065,.065,.1);
 const {actions:A}=arms;
 let current='',age=0,duration=0;
 const menu=document.getElementById('clips'),dummy=rigs.Mannequin;
 dummy.root.rotation.y=-Math.PI/2;
 dummy.root.position.set(-.12,-1.44,-.18);
 dummy.root.visible=false;
 cam.add(dummy.root);
 for(const key of [...Object.keys(A),...Object.keys(dummy.actions)]){
  menu.add(new Option(key.split('_').join(' '),key));
 }
 menu.onchange=()=>{
  if(reload||slot===2){menu.value='';return}
  const name=menu.value;
  trigger=null;keys.Space=0;
  if(!name){idle();return}
  if(dummy.actions[name]){
   idle();menu.value=name;
   pivot.visible=false;dummy.root.visible=true;
   current=name;age=0;duration=dummy.actions[name].getClip().duration;
   dummy.actions[name].reset().play();
  }else play(name);
 };
 function resetDisplay(){
  dummy.mixer.stopAllAction();dummy.root.visible=false;pivot.visible=true;
  menu.value='';
 }
 function play(key,seconds){
  resetDisplay();
  if(!seconds)menu.value=key;
  if(!A[key])return;
  current=key;age=0;duration=seconds||A[key].getClip().duration;
  for(const rig of [arms,ak]){
   if(key==='Fire' && rig===arms){
    for(const action of Object.values(A))if(![A.Idle_Loop01,A.Walk_Loop,A.Aim_Idle_Loop].includes(action))action.stop();
    A.Fire.reset().setDuration(duration).play();
    continue;
   }
   rig.mixer.stopAllAction();
   const action=rig.actions[key];
   if(action)action.reset().setDuration(duration).play();
  }

 }
 function idle(){
  resetDisplay();
  for(const r of [arms,ak])r.mixer.stopAllAction();
  current='';for(const k of ['Idle_Loop01','Walk_Loop','Aim_Idle_Loop'])A[k].reset().play()
 }
 idle();
 function update(dt,pace,ads,sway,bob,lag,up,recoil,cool){
  if(slot===2)return;
  age+=dt;
  if(current&&age>=duration)idle();
  if(dummy.root.visible){dummy.mixer.update(dt);return}
  if(!current||current==='Fire'){
   const walk=Math.min(1,pace*1.4);
   // The remaining weight must always cover the entire aim pose.
   const fireWeight=current ? .65*(1-ads)*Math.max(0,1-age/duration) : 0;
   const factor=1-fireWeight;
   A.Idle_Loop01.play().setEffectiveWeight((1-ads)*(1-walk)*factor);
   A.Walk_Loop.play().setEffectiveWeight((1-ads)*walk*factor);
   A.Aim_Idle_Loop.play().setEffectiveWeight(ads*factor);
   if(current)A.Fire.setEffectiveWeight(fireWeight);
  }
  arms.mixer.update(dt);ak.mixer.update(dt);
  const hip=1-ads;
  pivot.position.set(hip*(.025-.05*lag+.008*sway),-.015*hip-.008*bob,recoil*.48);
  pivot.rotation.set(hip*(.22*up-.045*pace)+recoil*.63,hip*(.04+.45*lag),hip*(-.08-.04*sway),'YXZ');
  muzzle.visible=cool>.063;
 }
 function equip(index){
  idle();mount.remove(ak.root);
  gun.visible=index===2;menu.disabled=gun.visible;pivot.visible=!gun.visible;
  if(gun.visible)return;
  ak=index===1?rigs.AKM_alt:rigs.AKM;
  mount.add(ak.root);ak.root.position.set(0,-.022,.10);
  ak.root.add(muzzle);muzzle.visible=false;idle();
 }
 return {update,play,equip,idle,arms,get ak(){return ak}};
}
