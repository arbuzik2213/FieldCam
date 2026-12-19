'use strict';
// One reusable practice grenade. Load its four tracks only on first use.
let grenade=null,flight=null,pulse=null;
const throwKeys=['Draw','Idle_Loop01','PullPin_Overhand','Throw_Overhand'];
async function toggleGrenade(){
 if(grenade){if(grenade.stage<2)stowGrenade();return}
 if(reload||flight||inMenu)return;
 const state=grenade={stage:-1,t:0,queued:false};
 $('grenade').classList.add('on');zoom=false;aim.classList.remove('on');
 trigger=null;keys.Space=0;
 try{
  const tracks=await Promise.all(throwKeys.map(key=>loadEntry('a',clips.findIndex(c=>c[0]==='A_FP_G67_'+key))));
  if(state!==grenade)return;
  const arms=rig.arms.root;
  if(!arms.userData.bones){
   // Only drive the original hand skeleton, excluding attached gun bones.
   const skin=arms.children.find(o=>o.isSkinnedMesh);
   arms.userData.bones=skin.skeleton.bones;
  }
  rig.idle();rig.ak.root.visible=false;
  const held=holdItem(arms,'frag');
  held.item.traverse(o=>o.castShadow=false);
  Object.assign(state,{tracks,stage:0,held});
 }catch(e){if(grenade===state)stowGrenade();console.error(e)}
}
function stowGrenade(){
 if(!grenade)return;
 if(grenade.held&&grenade.held.item.parent===grenade.held.socket)removeHeld(rig.arms.root);
 else if(grenade.held){grenade.held.socket.removeFromParent();delete rig.arms.root.userData.held}
 grenade=null;trigger=null;keys.Space=0;cool=.15;
 rig.ak.root.visible=true;rig.idle();$('grenade').classList.remove('on');
}
function grenadePose(dt){
 const state=grenade;
 if(!state||state.stage<0)return;
 state.t+=dt;
 if(state.stage===0&&state.t>=.65){state.stage=1;state.t=0}
 if(state.stage===1&&state.queued){state.stage=2;state.t=0;sample('mech1',.36)}
 if(state.stage===2&&state.t>=.92){state.stage=3;state.t=0}
 if(state.stage===3&&state.t>=.84){stowGrenade();rig.update(0,0,0,0,0,0,0,0,0);return}
 const t=state.t*[1/.65,1,1.23/.92,1][state.stage];
 const release=state.stage===3&&!state.released&&t>=.2;
 poseBody(rig.arms.root,state.tracks[state.stage].sample(release?.2:t,state.stage!==1));
 if(!release)return;
 state.released=true;
 const item=state.held.item;
 scene.attach(item);
 const v=cam.getWorldDirection(new T.Vector3()).multiplyScalar(11);
 v.y+=3.6;
 flight={item,v,age:0};sample('mech0',.26);
}
function grenadeText(){
 if(grenade.stage<0)return 'ЗАГРУЗКА…';
 return grenade.stage<2?'ГРАНАТА  ·  ОГОНЬ ДЛЯ БРОСКА':'БРОСОК';
}
function obstructed(a,b){
 for(let i=1;i<12;i++){
  const t=i/12,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
  if(walls.some(([u,v,w,d,h])=>Math.abs(x-u)<w-.3&&Math.abs(z-v)<d-.3&&a.y+(b.y-a.y)*t<h))return true;
 }
 return false;
}
function finishThrow(){
 const {item}=flight,p=item.position;
 if(!pulse){
  pulse=new T.Mesh(new T.SphereGeometry(1,16,10),new T.MeshBasicMaterial({color:0xffcc77,transparent:true,depthWrite:false}));
  pulse.raycast=ignoreProp;scene.add(pulse);
 }
 pulse.position.copy(p);pulse.visible=true;pulse.userData.age=0;
 let hits=0;
 for(const body of targets){
  if(body.userData.timer||!body.visible)continue;
  const center=body.position.clone();center.y+=.88;
  if(center.distanceTo(p)<3.1&&!obstructed(p,center)){
   knockDown(body);hits++;
  }
 }
 stats.throws=(stats.throws||0)+1;stats.throwHits=(stats.throwHits||0)+hits;saveStats();
 sample('tail1',.58);sample('shot2',.35);item.removeFromParent();flight=null;
}
function updateThrow(dt){
 if(pulse?.visible){
  const f=(pulse.userData.age+=dt)/.29;
  pulse.visible=f<1;pulse.scale.setScalar(.12+f*1.38);pulse.material.opacity=Math.max(0,.74*(1-f));
 }
 if(!flight)return;
 const {item,v}=flight,p=item.position;
 const steps=Math.ceil(dt*90);
 for(let i=0;i<steps;i++){
  const h=dt/steps;
  v.y-=9.81*h;
  for(const axis of ['x','z','y']){
   const saved=p[axis];p[axis]+=v[axis]*h;
   if(p.y<.035||p.y>5.65||walls.some(([x,z,w,d,top])=>p.y<top+.035&&Math.abs(p.x-x)<w-.27&&Math.abs(p.z-z)<d-.27)){
    p[axis]=saved;v[axis]*=-.33;
    if(axis==='y'){v.x*=.76;v.z*=.76}
   }
  }
  item.rotateX(Math.min(9,v.length())*h);
 }
 flight.age+=dt;
 if(flight.age>=1.55)finishThrow();
}
