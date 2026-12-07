const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const {Game}=require('../../server/game.cjs');
const {createServer}=require('../../server/index.cjs');

test('responsive languages, real clipboard paths, fallback and live updates', {timeout:120000}, async()=>{
 let now=Date.now();const game=new Game({clock:()=>now});const server=createServer(game);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base=`http://127.0.0.1:${server.address().port}`;
 let browser;
 try{
  const executablePath=process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
  browser=await chromium.launch({executablePath,args:['--no-sandbox']});
  const errors=[];let routeChecks=0;
  for(const width of [320,390,1440]){
   const ctx=await browser.newContext({viewport:{width,height:844},locale:'tr-TR',reducedMotion:'reduce'});
   const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base);
   for(const lang of ['tr','en','es','pt','id']){
    await page.selectOption('#language',lang);
    for(const route of ['live','arena','canvas','archive']){
     await page.goto(route==='archive'?base+'/seasons.html':base+'/#'+route);await page.locator('h1').waitFor();
     assert.equal(await page.locator('html').getAttribute('lang'),lang);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${lang}/${route}/${width}`);routeChecks++;
    }
    await page.goto(base);
   }
   await page.reload();assert.equal(await page.locator('html').getAttribute('lang'),'id');
   await ctx.close();
  }
  for(const mode of ['normal','legacy-only','modern-only','blocked']){
   const ctx=await browser.newContext({locale:'tr-TR',permissions:['clipboard-read','clipboard-write'],reducedMotion:'reduce'});
   await ctx.addInitScript(mode=>{
    if(mode==='legacy-only')Object.defineProperty(navigator,'clipboard',{value:undefined});
    if(mode==='modern-only'||mode==='blocked')document.execCommand=()=>false;
    if(mode==='blocked')Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(Error('denied'))}});
   },mode);
   const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'/#arena');
   await page.locator('[data-country="br"]').click();
   if(mode==='blocked'){
    await page.locator('#copy-dialog').waitFor({state:'visible'});
    assert.equal(await page.locator('#manual-command').inputValue(),'!oy br');
    assert.equal(await page.locator('#manual-command').evaluate(e=>e.selectionEnd-e.selectionStart),6);
    await page.locator('#retry-copy').click();assert.ok((await page.locator('#manual-status').textContent()).includes('Ctrl+C'));
   }else{
    await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('kopyalandı'));
    // A reader without page-level API overrides checks the actual clipboard.
    const reader=await browser.newContext({permissions:['clipboard-read','clipboard-write']});
    const tab=await reader.newPage();await tab.goto(base);
    assert.equal(await tab.evaluate(()=>navigator.clipboard.readText()),'!oy br');await reader.close();
   }
   await ctx.close();
  }
  const ctx=await browser.newContext({locale:'en-US',permissions:['clipboard-write'],reducedMotion:'reduce'});
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'/#arena');
  await page.locator('[data-country="jp"]').click();await page.selectOption('#language','tr');
  assert.equal(await page.locator('#command').textContent(),'!oy jp');
  await page.goto(base+'/#canvas');await page.locator('[data-color="pink"]').click();await page.locator('#painting').press('ArrowRight');
  const coord=await page.locator('#coord-label').textContent();await page.selectOption('#language','en');
  assert.equal(await page.locator('#coord-label').textContent(),coord);
  assert.ok((await page.locator('#command').textContent()).endsWith('pink'));
  await page.locator('[data-help]').first().click();await page.locator('#command-input').fill('!votar Turquía');
  await page.locator('#command-test button').click();assert.ok((await page.locator('#command-result').textContent()).includes('Command recognized'));
  await page.keyboard.press('Escape');await page.goto(base+'/#arena');
  game.status('simulating','simulation');game.ingest({type:'chat',id:'ui-1',userId:'viewer',text:'!vote tr'});
  await page.waitForFunction(()=>document.querySelector('[data-country="tr"] small').textContent==='1 votes');
  assert.ok((await page.locator('#live-rules').textContent()).includes('60'));
  assert.ok((await page.locator('#live-rules').textContent()).includes('10'));
  now+=game.rules.seasonMs;game.tick();
  await page.waitForFunction(()=>document.querySelector('.arena-panel .mini-time').textContent==='Season ended');
  assert.equal(game.snapshot().seasonPoints.tr,3);
  game.status('disconnected','simulation');
  await page.waitForFunction(()=>document.querySelector('#connection-status').textContent.includes('Disconnected'));
  await ctx.close();assert.deepEqual(errors,[]);console.log(`${routeChecks} route/viewport checks; clipboard, persistence, command tester and SSE checks passed.`);
 }finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});

test('downloaded standalone demo works offline and writes the actual clipboard from file URLs',{timeout:30000},async t=>{
 const path=require('node:path'),{pathToFileURL}=require('node:url');const server=createServer(new Game());await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:390,height:844},locale:'tr-TR',reducedMotion:'reduce'});await context.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}));const page=await context.newPage(),errors=[],network=[];
  page.on('pageerror',error=>errors.push(error.message));page.on('request',request=>{if(/^https?:/.test(request.url()))network.push(request.url())});const file=pathToFileURL(path.resolve('design/birlikte-demo.html')).href;
  try{await page.goto(file+'#arena')}catch(error){
   // Managed local Chrome may forbid file URLs. CI must still execute this check.
   if(process.env.GITHUB_ACTIONS==='true'||!error.message.includes('ERR_BLOCKED_BY_ADMINISTRATOR'))throw error;
   t.skip('Browser administration blocks file URLs locally; this test remains required in GitHub Actions');return;
  }
  await page.selectOption('#language','tr');await page.locator('[data-country="br"]').click();
  const readContext=await browser.newContext({permissions:['clipboard-read','clipboard-write']}),reader=await readContext.newPage();await reader.goto('http://127.0.0.1:'+server.address().port);await reader.bringToFront();assert.equal(await reader.evaluate(()=>navigator.clipboard.readText()),'!oy br');
  await page.bringToFront();await page.selectOption('#language','en');await page.goto(file+'#canvas');await page.locator('[data-color="pink"]').click();await page.locator('#painting').press('ArrowRight');const expected=await page.locator('#command').textContent();await page.locator('[data-copy]').first().click();await reader.bringToFront();assert.equal(await reader.evaluate(()=>navigator.clipboard.readText()),expected);assert.ok(expected.startsWith('!paint '));assert.ok(expected.endsWith('pink'));
  await page.bringToFront();for(const route of ['live','arena','canvas','archive']){await page.goto(file+'#'+route);await page.locator('h1').waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)}
  await page.locator('[data-help]').first().click();await page.locator('#command-input').fill('!votar Turquía');await page.locator('#command-test button').click();assert.ok((await page.locator('#command-result').textContent()).includes('Command recognized'));assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
});
