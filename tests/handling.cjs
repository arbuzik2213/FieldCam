// Run from the repository root with node tests/handling.cjs. No DOM or GPU needed.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../assets/three.min.js');
const ctx=vm.createContext({THREE,T:THREE,atob,TextDecoder,assert,console});
const run=file=>vm.runInContext(fs.readFileSync('assets/'+file+'.js','utf8'),ctx,{filename:file});
ctx.read=run;
for(const name of ['rig','loadout','actors','actors-data','grip','fall'])run(name);
vm.runInContext(`
const scene=new T.Scene(),actorAtlas=null,targets=[],free=()=>true,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const models=['AKM','AKM_alt','Tactical','AKMS','Compact','RPK','RPKM'];
function clip(name){
 const id=clips.findIndex(c=>c[0]===name);
 if(!motions.has(id))read('cast/a'+id);
 return motions.get(id);
}
const at=o=>o.getWorldPosition(new T.Vector3());
createTeam();
for(const [i,g] of targets.entries()){
 readyPose(g,0);g.updateMatrixWorld(true);
 const {held}=g.userData;
 const grip=held.item.getObjectByName('GripPart');
 const center=new T.Box3().setFromObject(grip).getCenter(new T.Vector3());
 assert.equal(held.socket.parent.name,'hand_r');
 assert.ok(center.distanceTo(at(g.getObjectByName('middle_02_r')))<.047);
 const head=g.getObjectByName('head'),hips=g.getObjectByName('pelvis');
 const start=at(head),height=at(hips).y;
 const dt=[.05,1/30,1/60][i%3];
 for(let frame=1;frame<=Math.ceil(2.1/dt);frame++){
  updateFall(g,dt);g.updateMatrixWorld(true);
  if(frame===1)assert.ok(at(hips).y>height-.04);
  if(Math.abs(frame*dt-.25)<dt/2)assert.ok(at(head).z<start.z-.38);
  assert.ok(Number.isFinite(at(head).y));
 }
 assert.ok(at(head).y<.42&&at(hips).y<.26);
 assert.equal(held.item.parent,g);
 assert.ok(held.item.position.y<.04);
 resetFall(g);readyPose(g,0);
 assert.equal(held.item.parent,held.socket);
 assert.equal(g.morphTargetInfluences[0],0);
 assert.ok(start.distanceTo(at(head))<.001);
}
const g=targets[0];
for(const key of ['A_FP_G67_Throw_Overhand','A_FP_G67_Throw_Underhand','A_FP_Flashbang_Throw_Overhand']){
 const m=clip(key),held=holdItem(g,gripKind(key));
 prepareThrow(g,key,m);
 for(const t of [0,.15,.37,.8,.01]){
  poseBody(g,m.sample(t,true));previewItem(g,t);g.updateMatrixWorld(true);
  if(t<.2){
   assert.equal(held.item.parent,held.socket);
   assert.ok(at(held.item).distanceTo(at(g.getObjectByName('middle_02_r')))<.08);
  }else assert.equal(held.item.parent,g);
 }
}
for(const [i,key] of models.entries()){
 const held=holdItem(g,'rifle',i,'ReloadEmpty_Calm01');
 const m=clip('A_FP_AK_ReloadEmpty_Calm01');
 for(const t of [0,.25,1,1.92,2.2]){
  poseBody(g,m.sample(t,true));previewItem(g,t);g.updateMatrixWorld(true);
  const grip=held.item.getObjectByName('GripPart');
  assert.ok(new T.Box3().setFromObject(grip).getCenter(new T.Vector3()).distanceTo(at(g.getObjectByName('hand_r')))<.18,key);
 }
}
removeHeld(g);
assert.equal(g.getObjectByName('palm'),undefined);
`,ctx);
console.log('OK: 7 grips, reloads, falls at 20/30/60 FPS, respawn, 3 grenade throws and loop resets.');
