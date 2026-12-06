const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const {createChannelServer}=require('../server/channels.cjs');const {passwordHash}=require('../server/admin.cjs');
const labels=Object.fromEntries(['tr','en','es','pt','id'].map(l=>[l,'Fixture channel']));
test('owner drafts and starts a new closed-season runtime; history and restart pointer survive',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'birlikte-config-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));let now=0;const config={channels:[{id:'one',labels,mode:'arena',theme:'flags',sessionId:'week-1',source:'disabled'}]};const options={dataDir:dir,clock:()=>now,adminOptions:{ownerHash:passwordHash('test-owner-password'),moderatorHash:passwordHash('test-mod-password')}};
 let server=createChannelServer(config,options);await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const post=(route,body,auth={})=>fetch(base+'/c/one/api/admin/'+route,{method:'POST',headers:{Origin:base,'Content-Type':'application/json',Cookie:auth.cookie||'','X-CSRF-Token':auth.csrf||''},body:JSON.stringify(body)});
 const login=async(role,password)=>{const r=await post('login',{role,password});return {cookie:r.headers.get('set-cookie').split(';')[0],...(await r.json())}};
 try{
  const owner=await login('owner','test-owner-password'),mod=await login('moderator','test-mod-password');
  const draft={labels:{...labels,en:'Animal next season'},mode:'arena',theme:'animals',sessionId:'week-2',source:'disabled'};
  assert.equal((await post('configuration-draft',draft,mod)).status,403);
  assert.equal((await post('configuration-draft',draft,owner)).status,200);
  const get=()=>fetch(base+'/c/one/api/admin/session',{headers:{Cookie:owner.cookie}}).then(r=>r.json());const saved=await get();const revision=saved.configuration.draft.revision;
  const old=server.channels.get('one').game;old.ingest({type:'chat',id:'old',userId:'viewer',text:'!vote tr'});old.moderate({action:'ban',userId:'abusive-user'},'owner');
  assert.equal((await (await fetch(base+'/c/one/api/state')).json()).theme.id,'flags');assert.equal(JSON.stringify(await (await fetch(base+'/c/one/api/state')).json()).includes('configurationDraft'),false);
  assert.equal((await post('configuration-activate',{expectedSessionId:'week-1',revision},owner)).status,400);
  now=old.snapshot().season.endsAt;old.tick();assert.equal((await post('configuration-activate',{expectedSessionId:'week-1',revision:'stale'},owner)).status,400);
  old.store.db.exec("CREATE TRIGGER fixture_failure BEFORE INSERT ON sessions WHEN NEW.id='week-2' BEGIN SELECT RAISE(ABORT,'fixture storage failure'); END;");
  assert.equal((await post('configuration-activate',{expectedSessionId:'week-1',revision},owner)).status,400);
  assert.equal(JSON.parse(old.store.db.prepare('SELECT payload FROM active_channel').get().payload).sessionId,'week-1');assert.equal(old.state.configurationDraft.revision,revision);assert.equal(old.store.db.prepare('SELECT 1 FROM sessions WHERE id=?').get('week-2'),undefined);
  old.store.db.exec('DROP TRIGGER fixture_failure');
  assert.equal((await post('configuration-activate',{expectedSessionId:'week-1',revision},owner)).status,200);
  assert.equal((await get()).error,'Sign in required');const fresh=server.channels.get('one');assert.equal(fresh.config.sessionId,'week-2');assert.equal(fresh.game.theme.id,'animals');assert.equal(fresh.game.snapshot().scores.cat,0);assert.ok(fresh.game.privateModeration().blockedUsers.includes('abusive-user'));
  const previous=JSON.parse(fresh.store.db.prepare('SELECT payload FROM sessions WHERE id=?').get('week-1').payload);assert.equal(previous.state.theme.id,'flags');assert.equal(previous.state.seasonPoints.tr,3);
  const newest=await login('owner','test-owner-password');assert.equal((await post('configuration-draft',{...draft,sessionId:'week-1'},newest)).status,400);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r))}
 server=createChannelServer(config,options);try{assert.equal(server.channels.get('one').config.sessionId,'week-2');assert.equal(server.channels.get('one').game.theme.id,'animals')}finally{server.cleanup()}
});
