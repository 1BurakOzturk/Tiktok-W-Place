const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const {createChannelServer,validateChannels}=require('../server/channels.cjs');const {passwordHash}=require('../server/admin.cjs');
const labels=name=>Object.fromEntries(['tr','en','es','pt','id'].map(l=>[l,name]));
const config=()=>({channels:[{id:'flags',labels:labels('Flag channel'),mode:'arena',theme:'flags',sessionId:'week1',source:'disabled'},{id:'animals',labels:labels('Animal channel'),mode:'arena',theme:'animals',sessionId:'week1',source:'disabled'}]});
test('channel config rejects ambiguous identities and invalid scopes',()=>{
 for(const edit of [x=>x.channels.push(x.channels[0]),x=>x.channels[0].id='../escape',x=>x.channels[0].source='invalid',x=>delete x.channels[0].labels.en,x=>{for(const c of x.channels){c.source='tiktok';c.username='same_account'}}]){const x=config();edit(x);assert.throws(()=>validateChannels(x))}
});
test('channel routes isolate state, event IDs, moderation, cookies and SSE',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'birlikte-channels-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const password='test-channels-password-123';
 const server=createChannelServer(config(),{dataDir:dir,adminOptions:{ownerHash:passwordHash(password)}});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 try{
 const list=await (await fetch(base+'/api/channels')).json();assert.equal(list.channels.length,2);assert.equal(list.channels[1].theme.id,'animals');
 assert.equal((await fetch(base+'/healthz')).status,200);assert.equal((await fetch(base+'/readyz')).status,200);assert.equal((await fetch(base+'/c/flags/readyz')).status,200);
 assert.equal((await fetch(base+'/c/missing/api/state')).status,404);assert.equal((await fetch(base+'/api/admin/session')).status,404);
 const a=server.channels.get('flags').game,b=server.channels.get('animals').game;
 assert.equal(a.ingest({type:'chat',id:'same',userId:'same',text:'!vote tr'}).accepted,true);assert.equal(b.ingest({type:'chat',id:'same',userId:'same',text:'!oy kedi'}).accepted,true);
 assert.equal((await (await fetch(base+'/c/flags/api/state')).json()).scores.tr,1);const animal=await (await fetch(base+'/c/animals/api/state')).json();assert.equal(animal.scores.cat,1);assert.equal(animal.scores.tr,undefined);
 const auth=await fetch(base+'/c/flags/api/admin/login',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({password})});assert.equal(auth.status,200);assert.ok(auth.headers.get('set-cookie').includes('Path=/c/flags/api/admin'));const Cookie=auth.headers.get('set-cookie').split(';')[0],token=await auth.json();
 assert.equal((await fetch(base+'/c/animals/api/admin/session',{headers:{Cookie}})).status,401);
 await fetch(base+'/c/flags/api/admin/moderate',{method:'POST',headers:{Cookie,Origin:base,'Content-Type':'application/json','X-CSRF-Token':token.csrf},body:JSON.stringify({action:'pause'})});assert.equal(a.snapshot().moderation.paused,true);assert.equal(b.snapshot().moderation.paused,false);
 const controller=new AbortController();const stream=await fetch(base+'/c/animals/api/events',{signal:controller.signal});const reader=stream.body.getReader();await reader.read();b.status('simulating','simulation');const text=new TextDecoder().decode((await reader.read()).value);assert.ok(text.includes('"id":"animals"'));assert.ok(!text.includes('"id":"flags"'));controller.abort();
 server.cleanup();assert.equal((await fetch(base+'/readyz')).status,503);assert.equal((await fetch(base+'/healthz')).status,200);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r))}
});
test('TikTok channels require an explicit runtime opt-in',()=>{
 const x=config();x.channels[0].source='tiktok';x.channels[0].username='fixture_account';assert.throws(()=>createChannelServer(x),/TIKTOK_ENABLED/);
});

test('two channels independently serve 100 patch viewers and keep identical event IDs isolated',{timeout:20000},async t=>{
 const {apply}=require('../live-state.js'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'birlikte-patch-channels-')),setup=config();setup.channels[1].id='canvas';setup.channels[1].mode='canvas';
 const server=createChannelServer(setup,{dataDir:dir});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port,controllers=[];
 async function open(id){
  const controller=new AbortController();controllers.push(controller);const response=await fetch(base+'/c/'+id+'/api/events?patch=1',{signal:controller.signal});assert.equal(response.status,200);
  const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',state=null;
  async function read(){while(true){const at=buffer.indexOf('\n\n');if(at>=0){const part=buffer.slice(0,at);buffer=buffer.slice(at+2);if(!part.startsWith('data: '))continue;const frame=JSON.parse(part.slice(6));state=apply(state,frame);return {frame,state}}const chunk=await reader.read();if(chunk.done)throw Error('Unexpected stream end');buffer+=decoder.decode(chunk.value,{stream:true})}}
  const initial=await read();assert.equal(initial.state.channel.id,id);assert.equal(initial.frame.type,undefined);return {id,read};
 }
 try{
  const streams=await Promise.all(Array.from({length:200},(_,i)=>open(i<100?'flags':'canvas')));
  assert.equal((await fetch(base+'/c/flags/api/events?patch=1')).status,503);assert.equal((await fetch(base+'/c/canvas/api/events')).status,503);
  for(let i=0;i<20;i++){
   const common={type:'chat',id:'shared-'+i,userId:'viewer-'+i};
   assert.equal(server.channels.get('flags').game.ingest({...common,text:'!vote tr'}).accepted,true);
   assert.equal(server.channels.get('canvas').game.ingest({...common,text:`!paint ${i} 1 red`}).accepted,true);
   const frames=await Promise.all(streams.map(async stream=>({id:stream.id,...await stream.read()})));
   for(const {id,frame,state} of frames){assert.equal(frame.type,'state-patch');assert.equal(state.channel.id,id);assert.equal(state.contentVersion,i+1);if(id==='flags'){assert.equal(state.scores.tr,i+1);assert.deepEqual(state.pixels,{})}else{assert.equal(state.scores.tr,undefined);assert.ok(Object.values(state.scores).every(value=>value===0));assert.equal(state.pixels[`${i},1`],'red');assert.equal(Object.keys(state.pixels).length,i+1)}}
  }
 }finally{for(const controller of controllers)controller.abort();server.closeAllConnections();await new Promise(r=>server.close(r));fs.rmSync(dir,{recursive:true,force:true})}
});
