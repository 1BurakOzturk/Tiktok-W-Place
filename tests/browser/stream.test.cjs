const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright'),{Game}=require('../../server/game.cjs'),{createServer}=require('../../server/index.cjs');
test('site and OBS recover from an invalid patch by opening a fresh full snapshot',{timeout:30000},async()=>{
 const game=new Game();game.status('simulating','simulation');const server=createServer(game);await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--no-sandbox']});const base='http://127.0.0.1:'+server.address().port;
  for(const [route,selector] of [['/#arena','[data-country="tr"] small'],['/overlay.html?lang=en','[data-option="tr"] small']]){
   const context=await browser.newContext({locale:'en-US'});await context.addInitScript(()=>{
    const Actual=window.EventSource;window.__streamConnections=0;window.EventSource=function(url){window.__streamConnections++;if(window.__streamConnections>1)return new Actual(url);
     const fake={close(){window.__invalidStreamClosed=true}};setTimeout(()=>fake.onmessage?.({data:JSON.stringify({type:'state-patch',baseRevision:999,revision:1000,changes:{},removed:[],pixels:{set:{},remove:[]}})}),50);return fake;
    };
   });
   const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));await page.goto(base+route);await page.waitForFunction(()=>window.__streamConnections>=2&&window.__invalidStreamClosed===true);
   const before=game.state.scores.tr;await page.waitForFunction(({selector,value})=>document.querySelector(selector)?.textContent.trim().split(' ')[0]===String(value),{selector,value:before});
   game.ingest({type:'chat',id:'recover-'+before,userId:'recover-'+before,text:'!vote tr'});await page.waitForFunction(({selector,value})=>document.querySelector(selector)?.textContent.trim().split(' ')[0]===String(value),{selector,value:before+1});assert.deepEqual(errors,[]);await context.close();
  }
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
});
