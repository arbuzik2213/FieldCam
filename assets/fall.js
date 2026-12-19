'use strict';
// Local-space fall. The body pivots about the feet under gravity. Each limb
// keeps its two measured bone lengths, with separate inertia and floor contact.
// Compress soft kit at contact. The skeleton and the collision shape stay
// independent of the depth of each pack. Only torso vertices have a delta.
function addPackMorph(geometry,bones){
 const {position,skinIndex}=geometry.attributes;
 const compression=new Float32Array(position.count*3);
 for(let i=0;i<position.count;i++){
  const z=position.getZ(i);
  if(z>.146&&/^(spine|pelvis)/.test(bones[skinIndex.getX(i)].name))
   compression[i*3+2]=-(z-.146)*.84;
 }
 geometry.morphTargetsRelative=true;
 geometry.morphAttributes.position=[new T.BufferAttribute(compression,3)];
}
function beginFall(actor){
 const data=actor.userData,V=T.Vector3,Q=T.Quaternion;
 actor.updateWorldMatrix(true,true);
 const inv=actor.matrixWorld.clone().invert(),unturn=actor.getWorldQuaternion(new Q()).invert();
 function joint(name){
  const bone=actor.getObjectByName(name);
  return {bone,origin:new V().setFromMatrixPosition(bone.matrixWorld).applyMatrix4(inv),
   bind:bone.getWorldQuaternion(new Q()).premultiply(unturn),
   parentInv:bone.parent.getWorldQuaternion(new Q()).premultiply(unturn).invert(),
   change:new Q(),delta:new Q()};
 }
 const hips=joint('pelvis'),neck=joint('neck_01'),head=joint('head'),limbs=[];
 const side=Math.sin(data.phase*5+.63);
 for(const sign of [-1,1]){
  const end=sign===1?'_r':'_l';
  for(const arm of [true,false]){
   const a=joint((arm?'upperarm':'thigh')+end),b=joint((arm?'lowerarm':'calf')+end),c=joint((arm?'hand':'foot')+end);
   a.dir=b.origin.clone().sub(a.origin);b.dir=c.origin.clone().sub(b.origin);
   const l1=a.dir.length(),l2=b.dir.length();
   a.dir.normalize();b.dir.normalize();
   const axis=c.origin.clone().sub(a.origin).normalize(),pole=b.origin.clone().sub(a.origin);
   pole.addScaledVector(axis,-axis.dot(pole)).normalize();
   if(arm){
    const knuckle=joint('middle_02'+end);
    c.dir=knuckle.origin.sub(c.origin).normalize();
   }
   const velocity=arm?new V(sign*(1.38+side*.33),.65+sign*side*.52,2.65+sign*.38):new V();
   limbs.push({a,b,c,arm,sign,l1,l2,pole,velocity,end:c.origin.clone(),start:new V(),bend:new V()});
  }
 }
 // Deflect toward the aisle when the space immediately behind is blocked.
 let steer=0;
 for(let k=0;!data.preview&&k<=16;k++){
  const turn=(k%2?1:-1)*Math.ceil(k/2)*Math.PI/12,yaw=actor.rotation.y+turn;
  if([.45,.93,1.35,1.77].every(d=>free(actor.position.x+d*Math.sin(yaw),actor.position.z+d*Math.cos(yaw)))){
   steer=turn;break;
  }
 }
 data.fall={stop:1.66,floor:.181,hips,neck,head,limbs,side,steer,t:0,angle:0,speed:1.87+side*.18,impact:-1,
  pivot:new V(),root:new Q(),scratch:new V(),axis:new V(),temp:new Q(),base:new V(),
  hipParent:hips.bone.parent.matrixWorld.clone().invert().multiply(actor.matrixWorld)};
}
function applyJoint(j,parent,tmp){
 j.bone.quaternion.copy(j.parentInv).multiply(tmp.copy(parent).invert()).multiply(j.delta).multiply(j.bind).normalize();
}
function aimJoint(j,parent,direction,state){
 const old=state.scratch.copy(j.dir).applyQuaternion(j.delta);
 j.change.setFromUnitVectors(old,direction.normalize());
 j.delta.premultiply(j.change).normalize();
 applyJoint(j,parent,state.temp);
}
function limbStep(s,l,dt,progress){
 const {a,b,c,l1,l2,arm,sign,start,end,velocity,bend,pole}=l;
 const {scratch,base,axis,root,hips,pivot}=s;
 start.copy(a.origin).sub(hips.origin).applyQuaternion(root).add(pivot);
 const floor=arm?.071:.095;
 if(!arm&&s.t<.21){
  // The soles hold briefly before slipping out of contact.
  velocity.set(sign*.32,1.2+sign*s.side*.6,-.45);
 }else{
  const lateral=arm?.46+sign*s.side*.085:.12;
  base.set(sign*lateral,0,arm?-.29+sign*.16:-.81).applyAxisAngle(axis.set(0,1,0),s.steer*progress);
  base.add(start);
  const spring=arm?17:27;
  velocity.x+=((base.x-end.x)*spring-velocity.x*4)*dt;
  velocity.z+=((base.z-end.z)*spring-velocity.z*4)*dt;
  velocity.y-=9.81*dt;
  end.addScaledVector(velocity,dt);
 }
 if(end.y<floor){
  end.y=floor;
  if(velocity.y<0)velocity.y=velocity.y<-.52?-velocity.y*(arm?.29:.19):0;
  velocity.x*=.84;velocity.z*=.84;
 }
 // Two-link IK. The elbow swings outward and the knee folds upward.
 axis.copy(end).sub(start);
 const length=axis.length(),d=clamp(length,Math.abs(l1-l2)+.005,l1+l2-.001);
 axis.normalize();
 if(length!==d){
  end.copy(start).addScaledVector(axis,d);
  const radial=axis.dot(velocity);if(radial*(length-d)>0)velocity.addScaledVector(axis,-radial);
 }
 const along=(l1*l1-l2*l2+d*d)/(2*d);
 scratch.set(arm?sign*.65:sign*.11,arm?-.12:1,arm?-.8:0).applyAxisAngle(base.set(0,1,0),s.steer*progress);
 bend.copy(pole).lerp(scratch,progress);
 bend.addScaledVector(axis,-axis.dot(bend)).normalize().multiplyScalar(Math.sqrt(Math.max(0,l1*l1-along*along)));
 bend.addScaledVector(axis,along).add(start);
 bend.y=Math.max(arm?.071:.091,bend.y);
 aimJoint(a,root,axis.subVectors(bend,start),s);
 aimJoint(b,a.delta,axis.subVectors(end,bend),s);
 c.delta.copy(root);
 if(arm){
  c.delta.copy(b.delta);
  if(end.y<.25){
   axis.subVectors(end,bend);axis.y=0;axis.normalize();
   c.change.setFromUnitVectors(scratch.copy(c.dir).applyQuaternion(c.delta),axis);
   c.delta.slerp(s.temp.copy(c.change).multiply(c.delta),clamp((.25-end.y)/.16,0,1));
  }
 }
 else c.delta.multiply(s.temp.setFromAxisAngle(axis.set(0,0,1),sign*progress*.52));
 applyJoint(c,b.delta,s.temp);
}
function releaseRifle(actor,s){
 const {item}=actor.userData.held;
 actor.attach(item);
 s.drop={item,q:item.quaternion.clone(),v:new T.Vector3(.94,.56,1.16),
  down:new T.Quaternion().setFromEuler(new T.Euler(0,-.7+s.side*.52,Math.PI/2,'YXZ'))};
}
function fallStep(actor,s,dt){
 s.t+=dt;
 s.speed+=9.81*Math.sin(s.angle)*dt;
 s.angle+=s.speed*dt;
 if(s.angle>=s.stop){
  if(s.impact<0)s.impact=s.t;
  s.angle=s.stop;s.speed=s.speed>.6?-s.speed*.15:0;
 }
 const {hips,neck,head,root,pivot,axis}=s,progress=Math.sin(s.angle/s.stop*Math.PI/2),turn=s.steer*progress;
 const since=s.impact<0?0:s.t-s.impact;
 const bounce=Math.sin(since*26)*Math.exp(-since*7);
 root.setFromEuler(new T.Euler(s.angle,turn,s.side*.085*progress,'YXZ'));
 hips.delta.copy(root);
 pivot.set(0,0,(hips.origin.y-.14)*progress).applyAxisAngle(axis.set(0,1,0),turn).add(hips.origin);
 pivot.y=s.floor+(hips.origin.y-s.floor)*Math.cos(s.angle/s.stop*Math.PI/2);
 hips.bone.position.copy(pivot).applyMatrix4(s.hipParent);
 hips.bone.quaternion.copy(hips.parentInv).multiply(root).multiply(hips.bind);
 actor.morphTargetInfluences[0]=clamp((s.angle-1.26)/.37,0,1);
 neck.delta.setFromAxisAngle(axis.set(1,0,0),progress*(.56-.26*bounce)).premultiply(root);
 applyJoint(neck,root,s.temp);
 head.delta.setFromEuler(new T.Euler(progress*(.16-.28*bounce),s.side*progress*.48,0,'YXZ')).premultiply(root);
 applyJoint(head,neck.delta,s.temp);
 for(const limb of s.limbs)limbStep(s,limb,dt,progress);
 if(!s.drop&&s.t>=.135&&actor.userData.held)releaseRifle(actor,s);
 if(s.drop){
  const {item,v,q,down}=s.drop;
  v.y-=9.81*dt;item.position.addScaledVector(v,dt);
  item.quaternion.slerpQuaternions(q,down,clamp((s.t-.135)*1.8,0,1));
  if(item.position.y<.032){
   item.position.y=.032;v.y=v.y<-.45?-v.y*.22:0;v.x*=.78;v.z*=.78;
  }
 }
}
function updateFall(actor,dt){
 const d=actor.userData;
 if(!d.fall)beginFall(actor);
 if(d.fall.t>1.95)return;
 // Substep slow Android frames to avoid tunnelling and unstable rebounds.
 const steps=Math.max(1,Math.ceil(dt*100));
 for(let i=0;i<steps;i++)fallStep(actor,d.fall,dt/steps);
}
function resetFall(actor){
 const d=actor.userData;
 if(d.held){
  d.held.socket.add(d.held.item);fitRifle(d.held.item);d.held.item.quaternion.identity();
 }
 actor.morphTargetInfluences[0]=0;
 delete d.fall;
}
