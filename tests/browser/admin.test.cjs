const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const {chromium}=require('playwright');
const {Game}=require('../../server/game.cjs');const {GameStore}=require('../../server/store.cjs');const {createServer}=require('../../server/index.cjs');const {passwordHash}=require('../../server/admin.cjs');
test('mobile admin can log in, moderate and log out in localized UI',{timeout:30000},async()=>{
 const store=new GameStore(':memory:');const game=new Game({mode:'canvas',store});const server=createServer(game,{ownerHash:passwordHash('test-only-password-123')});await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port+'/admin.html');await page.selectOption('#admin-language','tr');await page.locator('[name="password"]').fill('test-only-password-123');await page.locator('#login button').click();await page.locator('#moderate').waitFor();
 await page.selectOption('#action','pause');await page.locator('#moderate button').click();await page.waitForFunction(()=>session.moderation.paused===true);assert.equal(game.snapshot().moderation.paused,true);
 await page.selectOption('#action','resume');await page.locator('#moderate button').click();await page.waitForFunction(()=>session.moderation.paused===false);
 await page.selectOption('#action','ban');await page.locator('[name="userId"]').fill('blocked-test');await page.locator('#moderate button').click();await page.waitForFunction(()=>session.moderation.blockedUsers.includes('blocked-test'));
 await page.selectOption('#action','lock');for(const [key,value] of Object.entries({x1:0,y1:0,x2:3,y2:3}))await page.locator(`[name="${key}"]`).fill(String(value));await page.locator('#moderate button').click();await page.waitForFunction(()=>session.moderation.locks.length===1);
 assert.equal(game.ingest({type:'chat',id:'blocked',userId:'x',text:'!paint 1 1 red'}).reason,'locked-region');
 await page.selectOption('#action','unlock');await page.locator('#moderate button').click();await page.waitForFunction(()=>session.moderation.locks.length===0);
 await page.selectOption('#admin-language','en');assert.equal(await page.locator('html').getAttribute('lang'),'en');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.locator('#logout').click();await page.locator('#login').waitFor();assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));store.close()}
});
