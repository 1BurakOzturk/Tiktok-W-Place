const {test}=require('node:test');const assert=require('node:assert/strict');const http=require('node:http');
const {Game}=require('../server/game.cjs');const {GameStore}=require('../server/store.cjs');const {createServer}=require('../server/index.cjs');
async function serve(t,game){const server=createServer(game);await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r))});return {server,base:'http://127.0.0.1:'+server.address().port}}
test('liveness stays distinct from database readiness and never exposes failure details',async t=>{
 const store=new GameStore(':memory:',{session:'health'}),game=new Game({store});const {base}=await serve(t,game);
 assert.deepEqual(await(await fetch(base+'/readyz')).json(),{status:'ok'});
 assert.equal((await fetch(base+'/healthz',{method:'POST'})).status,405);
 store.close();const ready=await fetch(base+'/readyz');assert.equal(ready.status,503);assert.equal(ready.headers.get('cache-control'),'no-store');assert.deepEqual(await ready.json(),{status:'unavailable'});
 assert.equal((await fetch(base+'/healthz')).status,200);
});
test('failed async requests return generic errors and leave later requests usable',async t=>{
 const game=new Game();const {base}=await serve(t,game);game.snapshot=()=>{throw Error('private-file-password')};
 const response=await fetch(base+'/api/state');assert.equal(response.status,500);assert.deepEqual(await response.json(),{error:'Unavailable'});
 assert.equal((await fetch(base+'/healthz')).status,200);
});
function stream(base,query=''){return new Promise((resolve,reject)=>{const req=http.get(base+'/api/events'+query,res=>{res.once('data',()=>resolve({req,res}));res.on('error',()=>{})});req.on('error',reject)})}
test('100 live viewers receive updates, overflow is rejected and disconnected slots recover',async t=>{
 const game=new Game();const {base}=await serve(t,game);const streams=await Promise.all(Array.from({length:100},(_,i)=>stream(base,i%2?'?patch=1':'')));t.after(()=>streams.forEach(s=>s.req.destroy()));
 assert.equal((await fetch(base+'/api/events')).status,503);
 const updates=streams.map(({res})=>new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Missing update')),3000);res.once('data',chunk=>{clearTimeout(timeout);resolve(String(chunk))})}));
 game.ingest({type:'chat',id:'capacity-test',userId:'capacity-viewer',text:'!vote tr'});
 for(const text of await Promise.all(updates))assert.ok(text.includes('"tr":1'));
 streams[0].req.destroy();
 // Wait for the socket close to be processed without leaving a race in the probe.
 for(let i=0;i<50;i++){const request=new AbortController();const response=await fetch(base+'/api/events',{signal:request.signal});if(response.status===200){request.abort();return}await new Promise(r=>setTimeout(r,10))}
 assert.fail('Disconnected SSE slot was not recovered');
});

test('a stalled SSE reader is dropped while a healthy reader continues receiving updates',{timeout:20000},async t=>{
 const game=new Game({mode:'canvas'});for(let y=0;y<48;y++)for(let x=0;x<64;x++)game.state.pixels[`${x},${y}`]='blue';
 const {server,base}=await serve(t,game),slow=await stream(base),fast=await stream(base);t.after(()=>{slow.req.destroy();fast.req.destroy()});slow.res.pause();
 let buffer='',latest=-1;fast.res.on('data',chunk=>{buffer+=chunk;let at;while((at=buffer.indexOf('\n\n'))>=0){const frame=buffer.slice(0,at);buffer=buffer.slice(at+2);if(frame.startsWith('data: '))latest=JSON.parse(frame.slice(6)).revision}});
 const connections=()=>new Promise((resolve,reject)=>server.getConnections((error,count)=>error?reject(error):resolve(count)));let dropped=false;
 for(let i=0;i<1500;i++){game.publish();await new Promise(r=>setTimeout(r,1));if(i%20===0&&await connections()===1){dropped=true;break}}
 assert.equal(dropped,true,'Stalled connection remained open');game.publish();
 for(let i=0;i<100&&latest!==game.state.revision;i++)await new Promise(r=>setTimeout(r,10));assert.equal(latest,game.state.revision);assert.equal(fast.res.destroyed,false);
});
