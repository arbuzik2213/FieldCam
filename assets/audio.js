let ac,outputLevel,master,handling=null;
const decoded=new Map();
function unlockAudio(){
 if(!window.AudioContext)return;
 if(!ac){
  ac=new AudioContext();
  master=ac.createDynamicsCompressor();outputLevel=ac.createGain();outputLevel.gain.value=settings.volume/100;master.connect(outputLevel);outputLevel.connect(ac.destination);
 }
 if(ac.state==='suspended')ac.resume();
}
function cancelHandling(){
 if(handling?.source)handling.source.stop();
 handling=null;
}
async function sample(key,volume=1,duration=0,delay=0){
 if(!ac||!samples[key])return;
 let token;
 if(duration){cancelHandling();handling=token={};}
 if(!decoded.has(key)){
  const bytes=Uint8Array.from(atob(samples[key]),c=>c.charCodeAt(0));
  decoded.set(key,ac.decodeAudioData(bytes.buffer));
 }
 const buf=await decoded.get(key);
 if(token&&token!==handling)return;
 const src=ac.createBufferSource(),gain=ac.createGain();
 if(token)token.source=src;
 src.buffer=buf;gain.gain.value=volume;
 src.playbackRate.value=duration?1:.98+Math.random()*.04;
 src.connect(gain);gain.connect(master);src.start(ac.currentTime+delay);
}
let shotIndex=0;
function sound(){
 const i=shotIndex++%3;
 sample('shot'+i,.85);sample('mech'+i,.25,0,.02);sample('tail'+i,.16,0,.045);
}
