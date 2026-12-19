'use strict';
// Menu models reuse the geometry in bind pose. Gameplay and its mixers stay frozen.
let stats={shots:0,hits:0};
try{
 const previous=JSON.parse(localStorage.getItem('fc.stats'));
 if(previous&&Number.isSafeInteger(previous.shots)&&Number.isSafeInteger(previous.hits))stats=previous;
}catch{}
function saveStats(){
 try{localStorage.setItem('fc.stats',JSON.stringify(stats))}catch{}
}
function report(){
 $('lifetimeHits').textContent=stats.hits;
 $('throwHits').textContent=stats.throwHits||0;
 $('lifetimeShots').textContent=stats.shots;
 $('sessionHits').textContent=points;
 $('accuracy').textContent=stats.shots?(100*stats.hits/stats.shots).toFixed(1)+'%':'—';
}
const tabs=[...document.querySelectorAll('[data-panel]')];
tabs.forEach(t=>t.onclick=()=>show(t.dataset.panel));
const defaults={volume:85,sensitivity:100,swayLevel:100,shadows:true};
let settings={...defaults},choice=0,started=false,page='home',dirty=true;
try{
 const saved=JSON.parse(localStorage.getItem('fc6'));
 if(saved){
  for(const k of Object.keys(defaults))if(typeof saved[k]===typeof defaults[k])settings[k]=saved[k];
  if(Number.isInteger(saved.weapon)&&models[saved.weapon])choice=saved.weapon;
 }
}catch{}
function remember(index){
 try{localStorage.setItem('fc6',JSON.stringify({...settings,weapon:index}))}catch{}
}
function applyOptions(){
 if(outputLevel)outputLevel.gain.value=settings.volume/100;
 if(renderer.shadowMap.enabled!==settings.shadows){
  renderer.shadowMap.enabled=settings.shadows;
  sun.shadow.needsUpdate=true;
  scene.traverse(o=>{if(o.material)o.material.needsUpdate=true});
 }
 for(const k of Object.keys(defaults)){
  if(k==='shadows')$(k).checked=settings[k];
  else{$(k).value=settings[k];$(k+'Out').textContent=settings[k]+'%'}
 }
 remember(choice);
}
for(const k of Object.keys(defaults))$(k).oninput=e=>{
 settings[k]=k==='shadows'?e.target.checked:+e.target.value;
 applyOptions();
};
$('defaults').onclick=()=>{settings={...defaults};applyOptions()};
applyOptions();

const display=new T.Scene(),viewer=new T.OrthographicCamera(-1,1,1,-1,.01,20);
viewer.position.z=4;
const backdrop=new T.ShaderMaterial({
 depthTest:false,depthWrite:false,
 uniforms:{size:{value:new T.Vector2()},center:{value:new T.Vector2()}},
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`varying vec2 v;uniform vec2 size;uniform vec2 center;
 float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){
  vec2 p=(v-center)*size/size.y;
  float dust=noise(p*4.)*.42+noise(p*9.)*.24+noise(p*19.)*.16+noise(p*37.)*.09+noise(p*88.)*.06;
  float r=length(p*vec2(.91,1.32));
  float light=exp(-2.17*r*r);
  float beam=smoothstep(-.22,.7,p.y-p.x*.35);
  vec3 c=mix(vec3(.016,.028,.04),vec3(.22,.31,.345),light*(dust+.52)+beam*.28);
  float stripes=abs(fract((p.x-.33*p.y)*3.7)-.5);
  float bands=smoothstep(.03,.19,stripes)*smoothstep(-.43,.46,p.y);
  c+=vec3(.17,.205,.23)*bands*(dust+.38)*light;
  c*=.63+.37*smoothstep(-.65,-.06,p.y);
  c+=vec3(.29,.18,.076)*pow(light,3.)*(dust+.15);
  c+=vec3(.36,.13,.036)*smoothstep(.08,.58,p.x)*light*(1.-smoothstep(.0,.4,abs(p.y+.10)));
  c*=1.-.65*exp(-dot((p-vec2(.01,-.25))*vec2(2.3,15.),(p-vec2(.01,-.25))*vec2(2.3,15.)));
  vec2 g=abs(fract(p*10.+.5)-.5);
  c+=.014*light*(1.-smoothstep(.002,.015,min(g.x,g.y)));
  c+=.11*light*(1.-smoothstep(.006,.016,min(g.x,g.y)))*(1.-step(.074,max(g.x,g.y)));
  c+=.048*(hash(gl_FragCoord.xy)-.5);
  gl_FragColor=vec4(c,1.);
 }`});
const backdropMesh=new T.Mesh(new T.PlaneGeometry(2,2),backdrop);
backdropMesh.frustumCulled=false;backdropMesh.renderOrder=-100;
display.add(backdropMesh,new T.HemisphereLight(0xddecff,0xe9b286,1.25));
for(const [color,intensity,x,y,z] of [[0xffedcf,2.8,3,6,4],[0xb9dcff,5,1,3,-4],[0xff7c37,1.55,-4,-1,1]]){
 const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);display.add(l)
}
const stand=new T.Group(),operator=makeBody(targets[0].userData.castId);
operator.frustumCulled=false;display.add(stand,operator);
function presentOperator(now,cx,cy,aspect){
 operator.visible=page!=='people'&&page!=='armory';
 if(!operator.visible)return;
 const portrait=aspect<1,clock=now*.001;
 const yaw=Math.PI-.83+angle+Math.sin(clock*.48)*.032;
 operator.rotation.set(tilt-.05,yaw,0,'YXZ');
 const scale=portrait?Math.min(aspect*.98,.56):Math.min(aspect*.72,1.24);
 operator.scale.setScalar(scale);
 operator.position.set((cx*2-1)*aspect+.16*scale,cy*2-1-1.355*scale,0);
 readyPose(operator,clock);
 // Rotate both clavicles in the same space, keeping the two-hand grip intact.
 const left=operator.getObjectByName('clavicle_l'),right=operator.getObjectByName('clavicle_r');
 const toBody=new T.Quaternion();
 for(let p=left.parent;p!==operator;p=p.parent)toBody.premultiply(p.quaternion);
 const axis=new T.Vector3(1,0,0).applyQuaternion(toBody.invert());
 const lower=new T.Quaternion().setFromAxisAngle(axis,-.42+Math.sin(clock*1.4)*.009);
 left.quaternion.premultiply(lower);right.quaternion.premultiply(lower);
}

const previews=models.map(key=>{
 const group=new T.Group(),source=rigs[key].root;
 source.updateWorldMatrix(true,true);
 const inverse=source.matrixWorld.clone().invert();
 source.traverse(o=>{
  if(!o.isMesh||o.name==='Spare'||!o.name)return;
  const mesh=new T.Mesh(o.geometry,o.material);
  mesh.applyMatrix4(inverse.clone().multiply(o.matrixWorld));group.add(mesh);
 });
 const center=new T.Box3().setFromObject(group).getCenter(new T.Vector3());
 for(const mesh of group.children)mesh.position.sub(center);
 group.userData.span=new T.Box3().setFromObject(group).getSize(new T.Vector3()).z;
 return group;
});
let angle=0,tilt=0,drag=null,drawTime=0;
function drawLobby(now){
 if(!dirty&&now-drawTime<66)return;
 drawTime=now;dirty=false;
 const w=innerWidth,h=innerHeight,portrait=h>w,aspect=w/h;
 const cx=portrait ? .5 : .689,cy=portrait ? (page==='people' ? .72 : .755) : (page==='people' ? .51 : .545);
 backdrop.uniforms.size.value.set(w,h);backdrop.uniforms.center.value.set(cx,cy);
 viewer.left=-aspect;viewer.right=aspect;viewer.updateProjectionMatrix();
 stand.position.set((2*cx-1)*aspect,cy*2-1,0);
 const model=previews[choice];
 const width=portrait?1.65*aspect:Math.min(.9*aspect,2.03);
 stand.scale.setScalar(width/model.userData.span);
 stand.rotation.set(.05+tilt,-Math.PI/2+.24+angle+Math.sin(now*.00057)*.06,.26,'ZXY');
 presentOperator(now,cx,cy,aspect);
 galleryFrame(now,cx,cy,aspect);
 renderer.setRenderTarget(null);renderer.render(display,viewer);
}
function selectChoice(i){
 choice=(i+models.length)%models.length;angle=tilt=0;
 stand.clear();stand.add(previews[choice]);dirty=true;
 if(operator.userData.held?.index!==choice)holdItem(operator,'rifle',choice);
 $('weaponName').textContent=selector.options[choice].text;
 $('weaponCount').innerHTML='<strong>0'+(choice+1)+' / 0'+models.length+'</strong> &nbsp; '+capacity[choice]+' ПАТР.';
 [...$('catalog').children].forEach((el,j)=>{
  el.classList.toggle('selected',j===choice);el.setAttribute('aria-pressed',String(j===choice));
 });
 remember(choice);
}
const openGallery=initGallery();
function show(which){
 if(page!==which)angle=tilt=0;
 page=which;$('lobby').dataset.screen=which;
 document.querySelector(".chooser").hidden=page==="people";if(page==="people")openGallery();dirty=true;
 for(const tab of tabs){
  const id=tab.dataset.panel;
  $(id).hidden=id!==which;
  tab.setAttribute('aria-pressed',String(id===which));
  if(id===which)$('crumb').textContent='/  '+tab.textContent.toUpperCase();
 }
 if(which==='career')report();
 $('launch').hidden=which==='home';
 $('session').hidden=which!=='home';
 $('launch').textContent=started?'Продолжить →':'На полигон →';
 if(which==='armory')$('catalog').children[choice].scrollIntoView({block:'nearest'});
}
models.forEach((key,i)=>{
 const btn=document.createElement('button');
 btn.innerHTML='<span>'+selector.options[i].text+'</span><span>'+capacity[i]+' патр.</span>';
 btn.onclick=()=>selectChoice(i);$('catalog').append(btn);
});
selectChoice(choice);show('home');
$('armoryBtn').onclick=$('weaponLabel').onclick=()=>show('armory');
$('setupBtn').onclick=()=>show('options');
$('peopleBtn').onclick=()=>show('people');
document.querySelectorAll('.back').forEach(el=>el.onclick=()=>show('home'));
$('prev').onclick=()=>selectChoice(choice-1);
$('next').onclick=()=>selectChoice(choice+1);
const view=$('turntable');
view.onpointerdown=e=>{drag={id:e.pointerId,x:e.clientX,y:e.clientY};view.setPointerCapture(e.pointerId)};
view.onpointermove=e=>{
 if(drag?.id!==e.pointerId)return;
 angle+=(e.clientX-drag.x)/innerWidth*6.28;tilt=clamp(tilt+(e.clientY-drag.y)*.007,-1,1);
 drag.x=e.clientX;drag.y=e.clientY;dirty=true;
};
view.onlostpointercapture=()=>drag=null;
function enter(){
 unlockAudio();releaseInputs();document.activeElement?.blur();
 $('lobby').hidden=true;$('hud').hidden=false;inMenu=false;
 if(choice!==slot)equip(choice);
 else if(!started)rig.play('Draw',.72);
 started=true;last=performance.now();
}
function pause(){
 if(inMenu)return;
 saveStats();inMenu=true;releaseInputs();cancelHandling();dirty=true;
 $('hud').hidden=true;$('lobby').hidden=false;
 $('startText').textContent='Продолжить';$('mode').textContent='ПАУЗА';
 $('session').textContent='СЕАНС  '+$('time').textContent;
 selectChoice(slot);show('home');
}
$('launch').onclick=enter;$('pause').onclick=pause;$('start').onclick=enter;
window.fieldBack=()=>{
 if(!inMenu)pause();
 else if(page!=='home')show('home');
 else if(started)enter();
};
addEventListener('keydown',e=>{
 if(e.repeat)return;
 if(e.key==='Escape'){window.fieldBack();return}
 if(!inMenu||['INPUT','SELECT'].includes(e.target.tagName))return;
 if(page==='people'){
  if(e.key==='ArrowLeft')$('castPrev').click();
  if(e.key==='ArrowRight')$('castNext').click();
  return;
 }
 if(e.key==='ArrowLeft')selectChoice(choice-1);
 if(e.key==='ArrowRight')selectChoice(choice+1);
 if(e.key==='Enter'&&e.target.tagName!=='BUTTON'&&page==='home')enter();
});
addEventListener('blur',releaseInputs);
addEventListener('pagehide',saveStats);
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();ac?.suspend()}});
requestAnimationFrame(frame);
