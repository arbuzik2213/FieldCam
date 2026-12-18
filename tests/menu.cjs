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
 console.log('OK: 7 rigs, settings, launch, shooting, pause, statistics, resume, persistence.');
}
module.exports=check;
if(require.main===module)(async()=>{const browser=await chromium.launch();try{await check(browser)}finally{await browser.close()}})();
