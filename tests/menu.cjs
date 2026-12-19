// Install Playwright and its Chromium browser before running node tests/menu.cjs.
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const {chromium}=require('playwright');
async function check(browser){
 const page=await browser.newPage({viewport:{width:780,height:360},hasTouch:true});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto(pathToFileURL(path.resolve(process.argv[2]||'assets/index.html')).href);
 await page.waitForFunction(()=>typeof drawLobby==='function'&&drawTime>0);
 assert.equal(await page.evaluate(()=>operator.userData.held.socket.parent.name),'hand_r');
 await page.tap('#peopleBtn');
 await page.waitForFunction(()=>modelView?.userData.held?.kind==='rifle');
 await page.tap('[data-motion="A_FP_G67_Idle_Loop01"]');
 await page.waitForFunction(()=>modelView.userData.held?.kind==='frag');
 await page.tap('[data-motion="fall"]');
 await page.waitForFunction(()=>modelView.userData.fall?.angle>.8);
 await page.tap('[data-panel=armory]');
 for(let i=0;i<7;i++){
  await page.tap('#catalog button:nth-child('+(i+1)+')');
  assert.equal(await page.evaluate(()=>stand.children[0]===previews[choice]&&choice),i);
 }
 await page.tap('[data-panel=options]');
 await page.tap('#shadows');
 await page.fill('#volume','35');
 await page.tap('#launch');
 assert.deepEqual(await page.evaluate(()=>[slot,rounds,renderer.shadowMap.enabled]),[6,75,false]);
 await page.tap('#grenade');
 await page.waitForFunction(()=>grenade?.stage===1);
 assert.deepEqual(await page.evaluate(()=>[grenade.held.socket.parent.name,rig.ak.root.visible]),['hand_r',false]);
 await page.tap('#fire');
 await page.waitForFunction(()=>!!flight);
 await page.waitForFunction(()=>!grenade&&!flight);
 assert.deepEqual(await page.evaluate(()=>[rounds,rig.ak.root.visible,stats.throws]),[75,true,1]);
 await page.keyboard.down('Space');
 await page.waitForFunction(()=>stats.shots>0);
 await page.keyboard.up('Space');
 await page.tap('#pause');
 const shots=await page.evaluate(()=>stats.shots);
 await page.tap('[data-panel=career]');
 assert.equal(await page.textContent('#lifetimeShots'),String(shots));
 await page.evaluate(()=>window.fieldBack());
 await page.tap('#start');
 assert.equal(await page.evaluate(()=>inMenu),false);
 await page.reload();await page.waitForFunction(()=>typeof drawLobby==='function'&&drawTime>0);
 assert.deepEqual(await page.evaluate(()=>[choice,settings.volume,settings.shadows,stats.shots]),[6,35,false,shots]);
 assert.deepEqual(errors,[]);
 await page.close();
 console.log('OK: gallery, fall, 7 rigs, settings, grenade, launch, shooting, pause, statistics, resume, persistence.');
}
module.exports=check;
if(require.main===module)(async()=>{const browser=await chromium.launch();try{await check(browser)}finally{await browser.close()}})();
