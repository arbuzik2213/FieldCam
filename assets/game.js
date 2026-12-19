'use strict';
let inMenu=true;
const T=THREE, $=id=>document.getElementById(id), scene=new T.Scene(),
 cam=new T.PerspectiveCamera(78,1,.018,70), renderer=new T.WebGLRenderer({antialias:false});
document.body.append(renderer.domElement);
scene.add(cam);
cam.rotation.order='YXZ';
scene.background=new T.Color(0xf6fbff);
scene.fog=new T.FogExp2(0xc0ced4,.033);
scene.add(new T.HemisphereLight(0xd3e6ff,0xb59074,1.02));
const sun=new T.DirectionalLight(0xffe1b6,3.15);
sun.position.set(-25,31,16);scene.add(sun);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
sun.castShadow=true;
sun.shadow.mapSize.set(1536,1536);
Object.assign(sun.shadow.camera,{left:-21,right:21,top:21,bottom:-21,near:4,far:75});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias=.027;sun.shadow.bias=-.00018;
sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;
const ceiling=new T.MeshLambertMaterial({color:0x34434a});
const burst=new T.PointLight(0xffaa59,0,4);cam.add(burst);burst.position.set(.14,-.09,-.85);

// One optical pass for barrel distortion, peripheral falloff and sensor noise.
const rt=new T.WebGLRenderTarget(1,1), screen=new T.Scene(), ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
const lens=new T.ShaderMaterial({uniforms:{frame:{value:rt.texture},tick:{value:0}},
vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
fragmentShader:`uniform sampler2D frame;uniform float tick;varying vec2 v;
void main(){
 vec2 p=v*2.-1.; float r=dot(p,p);
 vec2 q=.5+.5*p*(.84+.097*r);
 vec3 c=texture2D(frame,q).rgb;
 c.r=mix(c.r,texture2D(frame,q+p*.0016*r).r,.6);
 float n=fract(sin(dot(gl_FragCoord.xy+tick,vec2(12.9898,78.233)))*43758.5453);
 c=mix(c,vec3(dot(c,vec3(.299,.587,.114))),.22);
 gl_FragColor=vec4(pow(c,vec3(.47))*(1.06-.17*r)+.042*(n-.5),1.);
 gl_FragColor.rgb*=1.-smoothstep(1.43,1.72,r);
}`});
screen.add(new T.Mesh(new T.PlaneGeometry(2,2),lens));
function resize(){
 let w=innerWidth,h=innerHeight,s=Math.min(devicePixelRatio,1320/Math.max(w,h));
 renderer.setSize(w,h);renderer.setPixelRatio(s);rt.setSize(Math.floor(w*s),Math.floor(h*s));
 cam.aspect=w/h;cam.updateProjectionMatrix();
}
onresize=resize;resize();
const cube=new T.BoxGeometry(), materials=new Map(), batches=new Map(), walls=[],targets=[];
function material(color){
 if(typeof color==='object')return color;
 if(!materials.has(color))materials.set(color,new T.MeshLambertMaterial({color}));
 return materials.get(color);
}
function box(parent,c,x,y,z,w,h,d,tilt=0){
 const m=material(c),o=parent?new T.Mesh(cube,m):new T.Object3D();
 o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.x=tilt;
 if(parent)parent.add(o);
 else{if(!batches.has(m))batches.set(m,[]);o.updateMatrix();batches.get(m).push(o.matrix)}
 return o;
}
function solid(c,x,z,w,h,d){
 box(null,c,x,h/2,z,w,h,d);walls.push([x,z,w/2+.31,d/2+.31,h]);
}
function paint(w,h,draw){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 draw(canvas.getContext('2d'));const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 return new T.MeshLambertMaterial({map});
}
let seed=7;
function random(){seed=seed*16807%2147483647;return seed/2147483647}
function weather(ctx,n){
 for(let i=0;i<n;i++){ctx.fillStyle=random()<.5?'#ffffff1a':'#100e0c22';ctx.fillRect(random()*ctx.canvas.width,random()*ctx.canvas.height,random()*5,random()*7)}
}
const concrete=paint(512,512,c=>{
 c.fillStyle='#999993';c.fillRect(0,0,512,512);weather(c,54000);
 c.strokeStyle='#454743';c.lineWidth=3;c.strokeRect(0,0,512,512);
 for(let x of [20,492])for(let y of [20,492])c.fillRect(x,y,7,7);
});
const steel=0x34434a,rust=0xb4532c,white=new T.MeshBasicMaterial({color:0xfff9e1});
solid(concrete,0,-16,24,6,.5);solid(concrete,0,16,24,6,.5);
for(let i=-5;i<=5;i++){
 box(null,steel,i*2,3,-15.7,.13,6,.15);
 box(null,rust,i*2,1,-15.72,2,2,.1);
}
for(let side of [-1,1]){
 solid(concrete,side*12,0,.5,6,32);
 for(let z=-14;z<16;z+=4){
  box(null,steel,side*11.6,3,z,.4,6,.42);
  box(null,steel,0,6,z,24,.32,.22);
  box(null,white,side*11.7,4,z+1.9,.09,2.4,3.55);
  box(null,steel,side*11.6,4,z+1.9,.12,.07,3.6);
  box(null,white,side*4,5.78,z,3,.08,.28);
  box(null,ceiling,side*7,6.35,z,10,.18,4);
 }
}
const sign=paint(512,256,c=>{
 c.fillStyle='#283a3d';c.fillRect(0,0,512,256);c.fillStyle='#f6e5c3';
 c.font='bold 185px sans-serif';c.fillText('07',28,196);
 c.fillStyle='#ff7633';for(let i=0;i<3;i++)c.fillRect(306+i*56,62,32,132);
 weather(c,5000)
});
box(null,sign,0,3.85,-15.56,6,3,.12);
for(const [x,z,w,h,d] of [[-6,4,5,2.6,3],[5,1,4,2,3],[-5,-8,3,1.3,3],[8,-9,4,3,4],[7,10,3,1.4,3],[-8,12,3,2,3]]){
 solid(x>0?steel:rust,x,z,w,h,d);
 for(let i=-w/2+.1;i<w/2;i+=.33)box(null,0x434340,x+i,h/2,z,.055,h,d+.08);
 for(let y of [.1,h-.1])box(null,steel,x,y,z,w+.12,.14,d+.14);
}
const floor=paint(1536,2048,c=>{
 c.fillStyle='#878683';c.fillRect(0,0,1536,2048);
 c.strokeStyle='#626361';c.lineWidth=3;
 for(let i=0;i<1536;i+=192)for(let j=0;j<2048;j+=256)c.strokeRect(i,j,192,256);
 c.fillStyle='#e2ac50';for(let x of [600,928])c.fillRect(x,0,8,2048);

 for(const [x,z,w,d] of walls){
  c.shadowColor='#121618';c.shadowBlur=20;c.fillStyle='#13172144';
  c.fillRect((x+12-w)*64,(z+16-d)*64,w*128,d*128)
 }
 c.shadowBlur=0;c.shadowColor='transparent';weather(c,85000)
});
box(null,floor,0,-.05,0,24,.1,32);
for(const [m,list] of batches){
 const mesh=new T.InstancedMesh(cube,m,list.length);
 mesh.receiveShadow=true;mesh.castShadow=m!==floor&&m!==white&&m!==ceiling;
 list.forEach((a,i)=>mesh.setMatrixAt(i,a));scene.add(mesh)
}
for(const target of targets)target.traverse(o=>{if(o.isMesh)o.receiveShadow=o.castShadow=true});
const models=['AKM','AKM_alt','Tactical','AKMS','Compact','RPK','RPKM'];
const capacity=[30,30,30,30,30,75,75];
const rig=setupRig();
const actorAtlas=new T.TextureLoader().load(actorImage);actorAtlas.flipY=false;actorAtlas.colorSpace=T.SRGBColorSpace;createTeam();
cam.traverse(o=>{if(o.isMesh)o.receiveShadow=true});
const keys={},pad=$('pad'),aim=$('aim'),fire=$('fire');
let yaw=0,pitch=0,heading=0,elevation=0,roll=0,kick=0,recoil=0,vx=0,vz=0,
 x=0,z=9,step=0,ads=0,zoom=false,mx=0,my=0,stick=null,look=null,trigger=null,
 px=0,py=0,rounds=30,points=0,cool=0,reload=0,hit=0;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),ease=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
function turn(dx,dy){
 const s=settings.sensitivity*.01*2.05/innerHeight*(1-.5*ads);
 yaw-=dx*s;pitch=clamp(pitch-dy*s,-1.33,1.33)
}
function move(e){
 if(stick===e.pointerId){
  let b=pad.getBoundingClientRect(),r=b.width*.38;
  mx=(e.clientX-b.left-b.width/2)/r;my=(e.clientY-b.top-b.height/2)/r;
  let n=Math.max(1,Math.hypot(mx,my));mx/=n;my/=n;
  $('knob').style.transform='translate('+mx*r+'px,'+my*r+'px)'
 }
 if(look===e.pointerId){
  turn(e.clientX-px,e.clientY-py);px=e.clientX;py=e.clientY
 }
}
const selector=$('weapon'),magazines=capacity.slice();
let slot=0,reloadLength=0;
function equip(index){
 if(grenade)stowGrenade();
 if(index===slot||!models[index])return;
 magazines[slot]=rounds;
 slot=index;selector.selectedIndex=index;rounds=magazines[index];
 reload=reloadLength=0;cool=.18;trigger=null;keys.Space=0;recoil=kick=0;
 rig.equip(index);
 remember(index);
 if(rounds)rig.play("Draw",.72);
 if(!rounds)refill();
}
selector.onchange=()=>{unlockAudio();equip(selector.selectedIndex);selector.blur()};
function refill(){
 if(grenade||reload||rounds===capacity[slot])return;
 reload=reloadLength=rounds?2.2:2.85;
 rig.play(rounds?'ReloadPartial_Calm01':'ReloadEmpty_Calm01',reloadLength);
}
onpointerdown=e=>{
 if(inMenu||e.target.closest("#pause"))return;
 unlockAudio();
 if(e.target.closest("select"))return;
 e.target.setPointerCapture(e.pointerId);
 if(pad.contains(e.target)){stick=e.pointerId;move(e)}
 else if(e.target.closest('#grenade'))toggleGrenade();
 else if(!grenade&&(e.target===aim||e.button===2)){zoom=!zoom;aim.classList.toggle('on',zoom)}
 else if(e.target===fire){if(grenade)grenade.queued=true;else trigger=e.pointerId}
 else if(e.target===$('reload'))refill();
 else{look=e.pointerId;px=e.clientX;py=e.clientY}
};
onpointermove=move;
onpointercancel=onpointerup=e=>{
 if(stick===e.pointerId){stick=null;mx=my=0;$('knob').style.transform=''}
 if(look===e.pointerId)look=null;
 if(trigger===e.pointerId)trigger=null
};
oncontextmenu=()=>false;
onkeydown=e=>{if(inMenu||e.code==="Escape")return;unlockAudio();if(e.target.tagName==="SELECT")return;if(/^Digit[1-7]$/.test(e.code))equip(+e.code.slice(-1)-1);keys[e.code]=1;if(e.code==='KeyG'&&!e.repeat)toggleGrenade();if(e.code==='Space'&&grenade)grenade.queued=true;if(e.code==='KeyR')refill();if(!grenade&&e.code==='KeyQ'&&!e.repeat)aim.dispatchEvent(new Event('toggleScope'))};
aim.addEventListener('toggleScope',()=>{zoom=!zoom;aim.classList.toggle('on',zoom)});
onkeyup=e=>keys[e.code]=0;
function releaseInputs(){stick=look=trigger=null;mx=my=0;for(let k in keys)keys[k]=0;$('knob').style.transform=''};
const ray=new T.Raycaster();
function knockDown(obj){
 sun.shadow.needsUpdate=true;obj.userData.timer=4;hit=.16;
 $('score').textContent=String(++points).padStart(2,'0');
}
function shoot(){
 stats.shots++;
 rig.play('Fire',.24);
 cool=[.097,.106,.088,.095,.082,.102,.094][slot];rounds--;sound();kick+=.029;recoil=.068;yaw+=(Math.random()-.5)*.016;
 scene.updateMatrixWorld();ray.setFromCamera({x:0,y:0},cam);
 const obj=ray.intersectObjects(scene.children.filter(o=>o!==cam&&o.visible&&!o.userData.timer),true)[0]?.object;
 if(obj&&targets.includes(obj)&&!obj.userData.timer){
  knockDown(obj);stats.hits++;
 }
 if(!rounds)refill();
 saveStats()
}
function free(a,b){return !walls.some(([u,v,w,d])=>Math.abs(a-u)<w&&Math.abs(b-v)<d)}
let last=performance.now(),elapsed=0;
function frame(now){
 requestAnimationFrame(frame);
 if(inMenu){drawLobby(now);last=now;return}
 const dt=Math.min(.05,(now-last)/1000);last=now;elapsed+=dt;
 ads=ease(ads,reload?0:+zoom,14,dt);
 let a=mx+(keys.KeyD||0)-(keys.KeyA||0),b=my+(keys.KeyS||0)-(keys.KeyW||0);
 let speed=(4.6-2.8*ads)/Math.max(1,Math.hypot(a,b)),sn=Math.sin(yaw),cs=Math.cos(yaw);
 vx=ease(vx,(a*cs+b*sn)*speed,10,dt);vz=ease(vz,(b*cs-a*sn)*speed,10,dt);
 if(free(x+vx*dt,z))x+=vx*dt;else vx=0;
 if(free(x,z+vz*dt))z+=vz*dt;else vz=0;
 const pace=Math.hypot(vx,vz)/4.6;
 const prevStep=Math.floor(step/Math.PI);
 step+=dt*pace*9.5;
 if(Math.floor(step/Math.PI)!==prevStep&&pace>.08)sample('step'+(prevStep%3),.42);
 const sway=Math.sin(step)*pace*settings.swayLevel*.01,bob=Math.cos(2*step)*pace*settings.swayLevel*.01,
 lag=clamp(yaw-heading,-.42,.42),up=clamp(pitch-elevation,-.3,.3);
 heading=ease(heading,yaw,17+ads*10,dt);elevation=ease(elevation,pitch,19+ads*10,dt);
 roll=ease(roll,((-a*.068+lag*.38)*settings.swayLevel*.01+sway*.036)*(1-.65*ads),9,dt);
 kick*=Math.exp(-10*dt);recoil*=Math.exp(-21*dt);
 cam.position.set(x+.046*sway*cs,1.49-.043*bob+.005*Math.sin(elapsed*3),z-.046*sway*sn);
 cam.rotation.set(elevation+kick-.014*bob,heading+.012*sway,roll,'YXZ');
 cam.fov=78-28*ads;cam.updateProjectionMatrix();
 cool-=dt;hit-=dt;
 if(reload>0){reload=Math.max(0,reload-dt);if(!reload){rounds=capacity[slot];rig.idle()}}
 updateTeam(dt);
 updateThrow(dt);
 if(!grenade&&(trigger!==null||keys.Space)&&cool<=0&&!reload&&rounds>0)shoot();

 burst.intensity=cool>.05&&recoil>.025?2.2:0;

 $('reload').textContent=reload?Math.ceil(reload*10)/10:'↻';
 rig?.update(dt,pace,ads,sway,bob,lag,up,recoil,cool);
 grenadePose(dt);
 $('dot').textContent=hit>0?'×':ads>.8?'':'·';
 $('ammo').textContent=grenade?grenadeText():reload?'СМЕНА МАГАЗИНА':rounds+' / ∞';
 $('time').textContent=new Date(elapsed*1000).toISOString().slice(11,19);
 lens.uniforms.tick.value=Math.floor(elapsed*24)%100;
 renderer.setRenderTarget(rt);renderer.render(scene,cam);
 renderer.setRenderTarget(null);renderer.render(screen,ortho)
}
