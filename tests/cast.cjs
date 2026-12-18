const fs=require('fs'),vm=require('vm'),assert=require('assert');
const run=f=>vm.runInThisContext(fs.readFileSync('assets/'+f+'.js','utf8'));
run('actors');run('actors-data');
for(let i=0;i<castList.length;i++){
 run('cast/c'+i);
 const [names,p,t,v,idx]=bodies.get(i);
 assert.equal(unpack64(t,Float32Array).length,names.length*10);
 const n=unpack64(v).length/24;
 assert.equal(n,castList[i][1]);
 assert(unpack64(idx,Uint16Array).every(k=>k<n));
 bodies.delete(i);
}
for(let i=0;i<clips.length;i++){
 run('cast/a'+i);
 const m=motions.get(i);
 for(const fraction of [0,.5,1]){
  m.sample(fraction*(clips[i][2]-1)/clips[i][3],true);
  assert(m.pose.every(Number.isFinite),clips[i][0]);
 }
 motions.delete(i);
}
console.log(castList.length,clips.length);
