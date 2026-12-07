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
