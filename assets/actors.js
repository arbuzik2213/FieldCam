const bodies=new Map(),motions=new Map();
function unpack64(s,C=Uint8Array){
 const str=atob(s),bytes=new Uint8Array(str.length);
 for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);
 return new C(bytes.buffer);
}
function FCmodel(id,data){bodies.set(id,data)}
function FCclip(id,spec,bytes){
 const src=unpack64(bytes,Int16Array);
 motions.set(id,{init(){
  if(this.pose)return;
  const info=clips[id],rig=bindRigs[info[1]];
  this.rest=unpack64(rig[2],Float32Array);this.pose=this.rest.slice();
  this.index=new Map(rig[0].map((k,i)=>[k.toLowerCase(),i]));
 },sample(time,once=false){
  this.init();
  const pose=this.pose,info=clips[id],count=info[2];
  pose.set(this.rest);
  const at=once?Math.min(count-1,time*info[3]):time*info[3]%Math.max(1,count-1),f=Math.floor(at),alpha=at-f;
  let start=0;
  for(const [a,b,ids,scale,dynamic] of spec){
   const width=(b-a)*ids.length;
   let x=start+width*f*dynamic,y=start+width*Math.min(f+1,count-1)*dynamic;
   start+=width*(dynamic?count:1);
   for(const i of ids){
    const sign=a===0&&src[x]*src[y]+src[x+1]*src[y+1]+src[x+2]*src[y+2]+src[x+3]*src[y+3]<0?-1:1;
    for(let j=a;j<b;j++){
     const v=(src[x++]*(1-alpha)+sign*src[y++]*alpha)/scale;
     pose[i*10+j]=info[4]&&a===4?this.rest[i*10+j]+v:v;
    }
   }
  }
  return this;
 }});
}
function makeBody(id){
 const [names,parents,bind,bytes,indices]=bodies.get(id);
 const raw=unpack64(bytes),data=new DataView(raw.buffer),count=raw.length/24;
 const xyz=new Float32Array(count*3),normal=new Float32Array(count*3),uv=new Float32Array(count*2),colors=new Float32Array(count*3),joint=new Uint8Array(count*4),weights=new Float32Array(count*4);
 const palette=[0x657455,0x75654b,0x444d56,0x68716a,0x74604c,0x8c8466,0x434432];
 for(let i=0;i<count;i++){
  const j=i*24,tex=raw[j+9]-1;
  const color=new T.Color(tex<0?palette[(id+raw[j+22])%7]:[0,1,9,10].includes(tex)?0xffffff:palette[(id+tex)%7]);
  if(tex>=0&&![0,1,9,10].includes(tex))color.multiplyScalar(3.3);
  color.toArray(colors,i*3);
  for(let k=0;k<3;k++){xyz[i*3+k]=data.getInt16(j+k*2,true)/10000;normal[i*3+k]=data.getInt8(j+6+k)/127}
  for(let k=0;k<4;k++){joint[4*i+k]=raw[j+14+k];weights[4*i+k]=raw[j+18+k]/255}
  if(tex<0){uv[2*i]=.999;uv[2*i+1]=.999}
  else for(let k=0;k<2;k++)uv[2*i+k]=((k?Math.floor(tex/4):tex%4)*512+2+508*data.getUint16(j+10+k*2,true)/65535)/(k?1536:2048)
 }
 const geo=new T.BufferGeometry();
 for(const [key,values,size] of [['position',xyz,3],['normal',normal,3],['uv',uv,2],['color',colors,3],['skinIndex',joint,4],['skinWeight',weights,4]])geo.setAttribute(key,new T.BufferAttribute(values,size));
 geo.setIndex(new T.BufferAttribute(unpack64(indices,Uint16Array),1));
 const mesh=new T.SkinnedMesh(geo,new T.MeshLambertMaterial({map:actorAtlas,vertexColors:true,side:T.DoubleSide}));
 const rest=unpack64(bind,Float32Array),bones=names.map((n,i)=>{
  const bone=new T.Bone();bone.name=n.toLowerCase();bone.position.fromArray(rest,i*10+4);bone.quaternion.fromArray(rest,i*10);bone.scale.fromArray(rest,i*10+7);return bone
 });
 bones.forEach((b,i)=>(parents[i]<0?mesh:bones[parents[i]]).add(b));
 mesh.bind(new T.Skeleton(bones));mesh.normalizeSkinWeights();
 mesh.castShadow=mesh.receiveShadow=true;mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),1.9);
 mesh.userData.bones=bones;
 return mesh;
}
function poseBody(mesh,base,top){
 for(const bone of mesh.userData.bones){
  const upper=top&&!/^(root|pelvis|thigh|calf|foot|ball|ik_foot)/.test(bone.name);
  const track=upper?top:base,i=track.index.get(bone.name);
  if(i===undefined)continue;
  bone.quaternion.fromArray(track.pose,i*10).normalize();
  if(bone.name==='pelvis'||bone.name.startsWith('ik_hand'))bone.position.fromArray(track.pose,i*10+4);
 }
}
function cycle(key,t,once=false){return motions.get(clips.findIndex(e=>e[0]===key)).sample(t,once)}
function createTeam(){
 const roster=['DefaultOperator','Police','GIGN','Commando','BlackShadow','Ghillie','Operator'];
 const locations=[[0,-7],[-2.5,2],[3,3],[8,-4],[-8,-3],[2,13],[-10,8]];
 for(const [i,name] of roster.entries()){
  const castId=castList.findIndex(e=>e[0]===name),actor=makeBody(castId);actor.userData.castId=castId;
  const [x,z]=locations[i];
  scene.add(actor);actor.position.set(x,0,z);actor.rotation.y=Math.PI;
  Object.assign(actor.userData,{x,z,phase:i*1.4,timer:0});
  const mount=actor.getObjectByName('ik_hand_gun');
  if(mount){
   const weapon=new T.Group(),src=rigs[models[i]].root;src.updateWorldMatrix(true,true);
   const inv=src.matrixWorld.clone().invert();
   src.traverse(o=>{
    if(!o.isMesh||!o.name||o.name==='Spare')return;
    const part=new T.Mesh(o.geometry,o.material);part.raycast=()=>{};part.applyMatrix4(inv.clone().multiply(o.matrixWorld));weapon.add(part);
   });
   mount.add(weapon);weapon.position.set(0,-.022,.10);actor.userData.weapon=weapon;
  }
  targets.push(actor);
 }
}
function updateTeam(dt){
 const idle=cycle('A_FP_AK_Idle_Loop01',elapsed),moving=cycle('A_FP_AK_Walk_Loop',elapsed),stand=cycle('ALS_N_Pose',0);
 for(const [i,g] of targets.entries()){
  const d=g.userData;
  if(d.timer>0){
   d.timer=Math.max(0,d.timer-dt);
   const age=4-d.timer;
   if(age<.24)poseBody(g,cycle('MM_HitReact_Back_Lgt_01',age,true));
   else poseBody(g,cycle('ALS_CLF_GetUp_Back',Math.max(0,1.65-(age-.24)*2.4),true));
   g.visible=age<2.6;
   if(d.weapon)d.weapon.visible=age<.25;
   if(d.timer)continue;
  }
  g.visible=true;if(d.weapon)d.weapon.visible=true;
  const phase=elapsed*.98+d.phase;
  const stepX=d.x+(i?Math.sin(phase)*1.15:0);
  if(Math.hypot(stepX-x,d.z-z)>.75)g.position.x=stepX;
  const heading=Math.atan2(g.position.x-x,g.position.z-z);
  g.rotation.y+=Math.atan2(Math.sin(heading-g.rotation.y),Math.cos(heading-g.rotation.y))*Math.min(1,dt*6);
  const walking=i&&Math.abs(Math.cos(phase))>.24;
  poseBody(g,walking?cycle(Math.cos(phase)>0?'ALS_N_Walk_LF':'ALS_N_Walk_RF',elapsed+d.phase):stand,walking?moving:idle);
 }
 if(Math.floor(elapsed*8)!==Math.floor((elapsed-dt)*8))sun.shadow.needsUpdate=true;
}
function loadEntry(type,id){
 const cache=type==='a'?motions:bodies;
 if(cache.has(id))return Promise.resolve(cache.get(id));
 return new Promise((resolve,reject)=>{
  const el=document.createElement('script');el.src='cast/'+type+id+'.js';
  el.onload=()=>{el.remove();resolve(cache.get(id))};
  el.onerror=()=>{el.remove();reject(Error('asset '+type+id))};
  document.head.append(el);
 });
}
let modelView,previewClip,revision=0,baseTime=0;
function initGallery(){
 const cast=$('castSelect'),motion=$('moveSelect');
 castList.forEach((e,i)=>cast.add(new Option(e[0],i)));
 cast.value=castList.findIndex(e=>e[0]==='DefaultOperator');
 const choiceOptions=()=>{
  const group=castList[+cast.value][4],names=bodies.get(+cast.value)?.[0];
  motion.length=0;motion.add(new Option('Исходная поза',''));
  clips.forEach(([label,rid],i)=>{
   if(bindRigs[rid][0].some(x=>x.toLowerCase()==='pelvis')||group===rigNames[rid])motion.add(new Option(label,i));
  });
  const walk=clips.findIndex(c=>c[0]==='ALS_N_Walk_F');
  if(names.some(n=>n.toLowerCase()==='pelvis'))motion.value=walk;
 };
 async function refresh(change){
  const my=++revision,id=+cast.value;
  $('castInfo').textContent='Загрузка…';
  try{
   if(change){
    await loadEntry('c',id);if(my!==revision)return;
    choiceOptions();
    if(modelView){
     display.remove(modelView);modelView.geometry.dispose();modelView.material.dispose();modelView.skeleton.dispose();
     if(!targets.some(t=>t.userData.castId===modelView.userData.castId))bodies.delete(modelView.userData.castId);
    }
    modelView=makeBody(id);modelView.userData.castId=id;modelView.frustumCulled=false;
    modelView.geometry.computeBoundingBox();display.add(modelView);
   }
   const action=motion.value===''?null:await loadEntry('a',+motion.value);
   if(my!==revision)return;
   previewClip=action;modelView.skeleton.pose();baseTime=performance.now();
   $('castInfo').textContent=(id+1)+' / '+castList.length+'  ·  '+castList[id][2]+' треуг.';
   dirty=true;
  }catch(err){$('castInfo').textContent='Не удалось открыть модель';console.error(err)}
 }
 cast.onchange=()=>refresh(true);motion.onchange=()=>refresh(false);
 $('castNext').onclick=()=>{cast.selectedIndex=(cast.selectedIndex+1)%cast.length;refresh(true)};
 $('castPrev').onclick=()=>{cast.selectedIndex=(cast.selectedIndex+cast.length-1)%cast.length;refresh(true)};
 return ()=>{if(!modelView)refresh(true)};
}
function galleryFrame(now,cx,cy,aspect){
 const on=page==='people';stand.visible=!on;
 if(!modelView)return;
 modelView.visible=on;if(!on)return;
 const g=modelView,box=g.geometry.boundingBox,mid=box.getCenter(new T.Vector3());
 const scale=Math.min(1.2,aspect*.92)/Math.max(.1,...castList[g.userData.castId][3]);
 g.scale.setScalar(scale);g.rotation.set(tilt,Math.PI+angle+.17,0,'YXZ');
 g.position.set((2*cx-1)*aspect,cy*2-1,0).sub(mid.applyQuaternion(g.quaternion).multiplyScalar(scale));
 if(previewClip)poseBody(g,previewClip.sample((now-baseTime)/1000));
}
