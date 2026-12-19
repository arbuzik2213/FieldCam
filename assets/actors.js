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
  if(info[4])for(let j=0;j<this.rest.length;j+=10)this.rest.set([0,0,0,1,0,0,0,1,1,1],j);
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
 addPackMorph(geo,bones);mesh.updateMorphTargets();
 mesh.bind(new T.Skeleton(bones));mesh.normalizeSkinWeights();
 mesh.castShadow=mesh.receiveShadow=true;mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),1.9);
 mesh.userData.bones=bones;
 // A helmet or a torso attachment can include the entire skeleton without
 // any hand geometry. Such parts should never show a floating prop.
 const fingers=names.map(n=>/^(hand|index|middle|thumb|ring|pinky).*_r$/i.test(n));
 let palmVertices=0;
 for(let j=0;j<joint.length&&palmVertices<18;j+=4)if(fingers[joint[j]])palmVertices++;
 mesh.userData.hasPalm=palmVertices>=18;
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
  holdItem(actor,'rifle',i);
  targets.push(actor);
 }
}
function updateTeam(dt){
 const idle=cycle('A_FP_AK_Idle_Loop01',elapsed),moving=cycle('A_FP_AK_Walk_Loop',elapsed),stand=cycle('ALS_N_Pose',0);
 for(const [i,g] of targets.entries()){
  const d=g.userData;
  if(d.timer>0){
   d.timer=Math.max(0,d.timer-dt);
   g.visible=d.timer>1.4;
   if(g.visible)updateFall(g,dt);
   if(d.timer)continue;
   resetFall(g);
  }
  g.visible=true;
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
let modelView,previewClip,revision=0,baseTime=0,previewMotion=null,previewBase=null,previewTime=-1;
const idleAK='A_FP_AK_Idle_Loop01';
function readyPose(actor,t){
 poseBody(actor,cycle('ALS_N_Pose',0),cycle(idleAK,t));
}
function initGallery(){
 const cast=$('castSelect'),motion=$('moveSelect');
 castList.forEach((e,i)=>cast.add(new Option(e[0],i)));
 cast.value=castList.findIndex(e=>e[0]==='DefaultOperator');
 const shortcuts=[...document.querySelectorAll('[data-motion]')];
 function options(id){
  const key=castList[id][4],names=bodies.get(id)[0].map(x=>x.toLowerCase());
  const hasHands=modelView.userData.hasPalm&&names.includes('hand_r'),human=names.includes('pelvis');
  const team=targets.some(t=>t.userData.castId===id);
  const old=motion.value;
  motion.length=0;motion.add(new Option('Исходная поза',''));
  if(team)motion.add(new Option('Падение на спину','fall'));
  clips.forEach(([label,rid],i)=>{
   if((human&&bindRigs[rid][0].some(x=>x.toLowerCase()==='pelvis'))||key===rigNames[rid])motion.add(new Option(label,i));
  });
  motion.value=old||String(clips.findIndex(e=>e[0]===idleAK));
  if(motion.selectedIndex<0)motion.value=String(clips.findIndex(e=>e[0]===idleAK));
  if(!hasHands||motion.selectedIndex<0)motion.selectedIndex=0;
  for(const btn of shortcuts)btn.disabled=btn.dataset.motion==='fall'?!team:!hasHands||!human;
 }
 async function refresh(change){
  const my=++revision,id=+cast.value;
  $('castInfo').textContent='Загрузка…';
  try{
   if(change){
    await loadEntry('c',id);if(my!==revision)return;
    if(modelView){
     removeHeld(modelView);display.remove(modelView);modelView.geometry.dispose();modelView.material.dispose();modelView.skeleton.dispose();
     if(!targets.some(t=>t.userData.castId===modelView.userData.castId))bodies.delete(modelView.userData.castId);
    }
    previewClip=previewMotion=previewBase=null;
    modelView=makeBody(id);Object.assign(modelView.userData,{castId:id,preview:true,phase:0});modelView.frustumCulled=false;
    options(id);modelView.geometry.computeBoundingBox();display.add(modelView);
   }
   const value=motion.value,isFall=value==='fall',spec=value&&!isFall?clips[+value]:null;
   const label=spec?.[0]||'',kind=isFall?'rifle':gripKind(label);
   const action=spec?await loadEntry('a',+value):null;
   if(my!==revision)return;
   let base=null;
   if(spec?.[4]){
    const prefix=label.split('_').slice(0,3).join('_')+'_';
    const key=clips.findIndex(c=>!c[4]&&c[0].startsWith(prefix)&&/Idle_Loop01$|_Pose$/.test(c[0]));
    base=await loadEntry('a',key>=0?key:clips.findIndex(c=>c[0]===idleAK));
    if(my!==revision)return;
   }
   previewClip=action;previewBase=base;previewMotion=spec||value;previewTime=-1;
   resetFall(modelView);removeHeld(modelView);modelView.skeleton.pose();
   if(modelView.userData.hasPalm)holdItem(modelView,kind,choice,label.startsWith('A_FP_AK_')?label.slice(8):'');
   if(action)prepareThrow(modelView,label,action);
   baseTime=performance.now();angle=tilt=0;
   const substitute=kind==='rifle'&&!isFall&&!label.startsWith('A_FP_AK_');
   const note=substitute?'Макет · '+selector.options[choice].text:
    ({frag:'Граната',flash:'Светошумовая',knife:'Макет ножа',pistol:'Макет пистолета',rifle:selector.options[choice].text})[kind];
   $('castInfo').textContent=(id+1)+' / '+castList.length+(modelView.userData.held?'   ·   '+note:'   ·   '+castList[id][2]+' треуг.');
   for(const btn of shortcuts)btn.setAttribute('aria-pressed',String(btn.dataset.motion===(isFall?'fall':label)));
   dirty=true;
  }catch(err){$('castInfo').textContent='Не удалось открыть модель';console.error(err)}
 }
 for(const btn of shortcuts)btn.onclick=()=>{
  motion.value=btn.dataset.motion==='fall'?'fall':String(clips.findIndex(c=>c[0]===btn.dataset.motion));
  refresh(false);
 };
 cast.onchange=()=>refresh(true);motion.onchange=()=>refresh(false);
 $('castNext').onclick=()=>{cast.selectedIndex=(cast.selectedIndex+1)%cast.length;refresh(true)};
 $('castPrev').onclick=()=>{cast.selectedIndex=(cast.selectedIndex+cast.length-1)%cast.length;refresh(true)};
 return ()=>{if(!modelView)refresh(true);else if(modelView.userData.held&&modelView.userData.held.index!==choice)refresh(false)};
}
function galleryFrame(now,cx,cy,aspect){
 const on=page==='people';stand.visible=page==='armory';
 if(!modelView)return;
 const g=modelView;g.visible=on;if(!on)return;
 const mid=g.geometry.boundingBox.getCenter(new T.Vector3()),fall=previewMotion==='fall';
 const scale=Math.min(aspect<1?.52:1.29,aspect*.96)/Math.max(.1,...castList[g.userData.castId][3]);
 g.scale.setScalar(scale);
 const armed=!!g.userData.held;
 g.rotation.set(tilt+(fall?.22:0),Math.PI+angle+(fall?1.08:armed?.83:.17),0,'YXZ');
 if(fall){mid.z=.56;mid.y-=.13}
 else if(armed)mid.z=-.12;
 g.position.set((2*cx-1)*aspect,cy*2-1,0).sub(mid.applyQuaternion(g.quaternion).multiplyScalar(scale));
 const t=Math.max(0,(now-baseTime)/1000);
 if(fall){
  const time=t%3.3;
  if(previewTime<0||time<previewTime){resetFall(g);readyPose(g,0);previewTime=0}
  const dt=Math.max(0,time-.62)-Math.max(0,previewTime-.62);
  if(dt>0)updateFall(g,Math.min(dt,.2));
  else if(time<=.62)readyPose(g,time);
  previewTime=time;
 }else if(previewClip){
  const time=t%(Math.max(1,previewMotion[2]-1)/previewMotion[3]);
  const clip=previewClip.sample(time,true);
  if(previewBase){
   poseBody(g,previewBase.sample(time));
   const q=new T.Quaternion();
   for(const bone of g.userData.bones){
    const k=clip.index.get(bone.name);
    if(k!==undefined)bone.quaternion.premultiply(q.fromArray(clip.pose,k*10).normalize());
   }
  }else poseBody(g,clip);
  previewItem(g,time);
 }
}
