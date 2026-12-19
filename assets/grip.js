'use strict';
// Socket in hand_r space. The wrist-to-grip transform is constant across the
// idle, walk, aim and reload tracks. The separate IK target is in root space
// and drifts as soon as the torso is layered on a different lower-body pose.
function handSocket(body,kind='rifle'){
 const wrist=body.getObjectByName('hand_r');
 if(!wrist)return null;
 const socket=new T.Group();
 socket.name='palm';
 if(kind==='frag'||kind==='flash'){
  socket.position.set(.111,.013,-.063);
  socket.quaternion.set(.155,.53,.693,.464).normalize().invert();
 }else{
  socket.position.set(.1302,.0064,-.055);
  socket.quaternion.set(-.0282,-.5984,-.3144,.7364).normalize();
 }
 wrist.add(socket);
 return socket;
}
function fitRifle(gun){
 gun.position.set(.002,0,-.006);
}
const propTemplates=new Map();
function propMesh(group,geometry,color,x=0,y=0,z=0){
 const mesh=new T.Mesh(geometry,new T.MeshPhongMaterial({color,shininess:24}));
 mesh.position.set(x,y,z);group.add(mesh);return mesh;
}
function trainingProp(kind){
 const g=new T.Group();
 const box=(w,h,d,c,y,z=0)=>propMesh(g,new T.BoxGeometry(w,h,d),c,0,y,z);
 const tube=(r,h,c,y)=>propMesh(g,new T.CylinderGeometry(r,r,h,16),c,0,y);
 const steel=0x485259,black=0x22282b,band=0xe8ae3b;
 if(kind==='frag'||kind==='flash'){
  if(kind==='frag'){
   propMesh(g,new T.SphereGeometry(.032,20,14),0x59633e).scale.y=1.17;
   tube(.0285,.005,band,.016);
  }else{
   tube(.024,.096,steel,0);
   for(const y of [-.044,.044])tube(.026,.009,black,y);
   tube(.0245,.008,band,.022);
  }
  const top=kind==='frag'?.036:.05;
  tube(.012,.017,black,top);
  box(.014,.006,.052,steel,top+.01,.009);
  box(.013,.05,.005,steel,top-.012,.033).rotation.x=-.12;
  const ring=propMesh(g,new T.TorusGeometry(.011,.0015,6,16),0xb8bfbf,.017,top,-.01);
  ring.rotation.y=.6;
 }else if(kind==='pistol'){
  box(.031,.104,.045,black,-.019,.023).rotation.x=-.22;
  box(.034,.035,.19,steel,.047,-.051);
  box(.03,.016,.115,black,.026,-.031);
  box(.005,.007,.01,black,.068,-.131);
  box(.025,.01,.007,black,.066,.026);
  box(.01,.005,.05,black,-.006,-.017);
  box(.01,.029,.005,black,.007,-.04);
 }else{
  tube(.016,.117,black,-.012);
  box(.025,.007,.067,steel,.045,.02);
  propMesh(g,new T.CylinderGeometry(.0005,.019,.154,4),0xbfc8cb,0,.125).scale.x=.22;
 }
 return g;
}
// Use a snapshot of each unanimated rig. Never share a mixer or a skeleton
// between the range, the main screen and the animation browser.
function copyRifle(source){
 const root=new T.Group(),ids=new Map();
 function copy(o,parent){
  if(o.isMesh&&!o.name)return;
  const n=o.isMesh?new T.Mesh(o.geometry,o.material):new T.Group();
  n.name=o.name;n.position.copy(o.position);n.quaternion.copy(o.quaternion);n.scale.copy(o.scale);
  ids.set(o.uuid,n.uuid);parent.add(n);
  for(const child of o.children)copy(child,n);
 }
 for(const child of source.root.children)copy(child,root);
 const spare=root.getObjectByName('Spare');if(spare)spare.visible=false;
 fitRifle(root);
 return {root,ids};
}
function gripKind(label){
 if(/Grenade|^A_FP_(G67|N67)_/i.test(label))return 'frag';
 if(/^A_FP_Flashbang_/.test(label))return 'flash';
 if(/Pistol|Handgun|^A_FP_(Glock17?|Glock|Tec9|Deagle|Revolver)_/i.test(label))return 'pistol';
 if(/^A_FP_(Knife|Karambit)_/.test(label))return 'knife';
 if(/Rifle|Shotgun|_AR_|^A_FP_(AK|M4A1|FAL|SCAR|M2|MP5|MP9|Vector|UZI|R700|SVD|fostech|Mossberg590|Vaiga)_/i.test(label))return 'rifle';
 return '';
}
function removeHeld(actor){
 const held=actor.userData.held;
 if(!held)return;
 held.socket.removeFromParent();held.item.removeFromParent();
 if(held.mixer)held.mixer.uncacheRoot(held.item);
 delete actor.userData.held;
}
function holdItem(actor,kind,index=0,action=''){
 removeHeld(actor);
 if(!kind)return;
 const socket=handSocket(actor,kind);
 if(!socket)return;
 let item,mixer;
 if(kind==='rifle'){
  const key=models[index];
  if(!propTemplates.has(key))propTemplates.set(key,copyRifle(rigs[key]).root);
  const gunAction=rigs[key].actions[action];
  if(gunAction){
   const {root,ids}=copyRifle(rigs[key]),clip=gunAction.getClip().clone();
   item=root;
   for(const track of clip.tracks)track.name=track.name.replace(/^[^.]+/,id=>ids.get(id)||id);
   mixer=new T.AnimationMixer(item);mixer.clipAction(clip).play();
   const spare=item.getObjectByName('Spare');
   if(spare)spare.visible=action.startsWith('Reload');
  }else item=propTemplates.get(key).clone();
 }else{
  if(!propTemplates.has(kind))propTemplates.set(kind,trainingProp(kind));
  item=propTemplates.get(kind).clone();
 }
 item.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.raycast=ignoreProp}});
 socket.add(item);
 return actor.userData.held={socket,item,kind,index,mixer};
}
function ignoreProp(){}
// Release keys are the last frames with closed fingers. Record the pose in
// model space so rotating the preview or skipping a frame won't move the arc.
function prepareThrow(actor,label,clip){
 const held=actor.userData.held;
 if(!held)return;
 const time=label.includes('Throw_Overhand')?6/30:label.includes('Throw_Underhand')?7/30:
  label.startsWith('Lancer_Grenade')?8/25:label.endsWith('_DropGun')?.18:0;
 if(!time)return;
 poseBody(actor,clip.sample(time,true));
 const local=actor.worldToLocal(held.socket.getWorldPosition(new T.Vector3()));
 const q=actor.getWorldQuaternion(new T.Quaternion()).invert().multiply(held.socket.getWorldQuaternion(new T.Quaternion()));
 held.release={time,local,q,drop:label.endsWith('_DropGun')};
}
function previewItem(actor,time){
 const held=actor.userData.held;if(!held)return;
 const {item,socket,mixer,release}=held;
 if(mixer)mixer.setTime(time);
 if(!release)return;
 const t=time-release.time;
 if(t<0){
  if(item.parent!==socket){socket.add(item);item.position.set(0,0,0);item.quaternion.identity();if(held.kind==='rifle')fitRifle(item)}
  item.visible=true;return;
 }
 if(item.parent!==actor)actor.add(item);
 item.position.copy(release.local);
 item.position.y=Math.max(.055,item.position.y+(release.drop?0:1.5)*t-4.905*t*t);
 item.position.z-=(release.drop?.6:5.3)*t;
 item.quaternion.copy(release.q);item.rotateX(Math.min(t,.53)*6);
 item.visible=release.drop||t<.55;
}
