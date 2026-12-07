const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const {spawnSync}=require('node:child_process');
const {Game}=require('../server/game.cjs');const {GameStore}=require('../server/store.cjs');
function fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'birlikte-db-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir}
const event=(id,text='!vote tr',userId='u')=>({id,type:'chat',text,userId});
test('restart preserves votes, deduplication, rules and cooldown',t=>{
 const file=path.join(fixture(t),'game.sqlite');let now=0;let store=new GameStore(file);let game=new Game({store,clock:()=>now});game.ingest(event('1'));store.close();
 store=new GameStore(file);game=new Game({store,clock:()=>now,cooldown:1});
 assert.equal(game.snapshot().scores.tr,1);assert.equal(game.cooldown,60000);assert.equal(game.ingest(event('1')).reason,'duplicate');assert.equal(game.ingest(event('2','!votar br')).reason,'cooldown');now=60000;assert.equal(game.ingest(event('3','!vote br')).accepted,true);store.close();
});
test('two database handles cannot apply the same event twice',t=>{
 const file=path.join(fixture(t),'game.sqlite');const a=new GameStore(file),b=new GameStore(file);
 const ga=new Game({store:a,clock:()=>0}),gb=new Game({store:b,clock:()=>0});
 ga.ingest(event('same'));assert.equal(gb.ingest(event('same')).reason,'duplicate');
 assert.equal(gb.snapshot().scores.tr,1);assert.equal(b.db.prepare('SELECT count(*) AS n FROM actions').get().n,1);a.close();b.close();
});
test('failed transaction rolls back both event and state without broadcasting',t=>{
 const store=new GameStore(path.join(fixture(t),'game.sqlite'));const game=new Game({store,clock:()=>0});let broadcasts=0;game.on('change',()=>broadcasts++);
 const original=store.action;store.action=()=>{throw Error('disk-write-failed')};
 assert.throws(()=>game.ingest(event('1')),/disk-write/);assert.equal(game.snapshot().scores.tr,0);assert.equal(store.hasEvent('chat:1'),false);assert.equal(broadcasts,0);
 store.action=original;assert.equal(game.ingest(event('1')).accepted,true);assert.equal(broadcasts,1);store.close();
});
test('canvas, session isolation and season closure survive reopening',t=>{
 const file=path.join(fixture(t),'game.sqlite');let now=0;let store=new GameStore(file,{session:'canvas-1'});let game=new Game({store,mode:'canvas',clock:()=>now,rules:{seasonMs:1000,roundMs:1000,cooldownMs:1}});
 game.ingest(event('paint','!paint 2 3 red'));now=1000;game.tick();store.close();store=new GameStore(file,{session:'canvas-1'});game=new Game({store,mode:'canvas',clock:()=>now});
 assert.equal(game.snapshot().pixels['2,3'],'red');assert.equal(game.ingest(event('late')).reason,'season-closed');assert.equal(game.snapshot().roundsCompleted,1);game.tick();assert.equal(game.snapshot().roundsCompleted,1);store.close();
 const other=new GameStore(file,{session:'arena-2'});assert.equal(new Game({store:other,clock:()=>now}).snapshot().scores.tr,0);other.close();
});
test('CLI backup/restore is consistent and refuses overwrite',t=>{
 const dir=fixture(t),source=path.join(dir,'source.db'),backup=path.join(dir,'backup.db'),restored=path.join(dir,'restored.db');
 const store=new GameStore(source);const game=new Game({store,clock:()=>0});game.ingest(event('1'));
 const run=(...args)=>spawnSync(process.execPath,['scripts/database.cjs',...args],{encoding:'utf8'});
 assert.equal(run('backup',source,backup).status,0);assert.equal(run('backup',source,backup).status,1);store.close();
 assert.equal(run('restore',backup,restored).status,0);const copy=new GameStore(restored);assert.equal(copy.integrity(),'ok');const restoredGame=new Game({store:copy,clock:()=>0});assert.equal(restoredGame.snapshot().scores.tr,1);assert.equal(restoredGame.ingest(event('1')).reason,'duplicate');copy.close();
});
test('deduplication lasts across the whole season, not just one hour',t=>{
 const store=new GameStore(path.join(fixture(t),'game.sqlite'));let now=0;const game=new Game({store,clock:()=>now});game.ingest(event('old'));now=7200000;assert.equal(game.ingest(event('old')).reason,'duplicate');store.close();
});
test('process crash before COMMIT leaves neither event nor state changes',t=>{
 const file=path.join(fixture(t),'game.sqlite');const store=new GameStore(file);new Game({store,clock:()=>0});store.close();
 const result=spawnSync(process.execPath,['-e',`const {DatabaseSync}=require('node:sqlite');const db=new DatabaseSync(process.argv[1]);db.exec('BEGIN IMMEDIATE');db.prepare('INSERT INTO events(session,id,received_at) VALUES(?,?,?)').run('default','chat:crash',0);db.prepare('UPDATE sessions SET payload=json_set(payload,?,?) WHERE id=?').run('$.state.scores.tr',99,'default');process.exit(9);`,file]);
 assert.equal(result.status,9,result.stderr?.toString());const reopened=new GameStore(file);assert.equal(reopened.hasEvent('chat:crash'),false);assert.equal(new Game({store:reopened,clock:()=>0}).snapshot().scores.tr,0);reopened.close();
});
test('separate concurrent processes apply a duplicate once',async t=>{
 const {spawn}=require('node:child_process');const file=path.join(fixture(t),'game.sqlite');const init=new GameStore(file);new Game({store:init,clock:()=>0});init.close();
 const source=`const {GameStore}=require('./server/store.cjs');const {Game}=require('./server/game.cjs');const s=new GameStore(process.argv[1]);new Game({store:s,clock:()=>0}).ingest({type:'chat',id:'concurrent',userId:'viewer',text:'!vote tr'});s.close();`;
 const run=()=>new Promise((resolve,reject)=>{const child=spawn(process.execPath,['-e',source,file]);let error='';child.stderr.on('data',b=>error+=b);child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(Error(error)))});
 await Promise.all([run(),run()]);const result=new GameStore(file);assert.equal(new Game({store:result,clock:()=>0}).snapshot().scores.tr,1);assert.equal(result.db.prepare('SELECT count(*) AS n FROM actions').get().n,1);result.close();
});
test('actual server startup restores its SQLite session after shutdown', {timeout:20000}, async t=>{
 const {spawn}=require('node:child_process');const net=require('node:net');
 const dir=fixture(t),file=path.join(dir,'server.db');
 const reservation=net.createServer();await new Promise(r=>reservation.listen(0,'127.0.0.1',r));const port=reservation.address().port;await new Promise(r=>reservation.close(r));
 const launch=simulate=>{
  const child=spawn(process.execPath,['server/index.cjs'],{env:{...process.env,PORT:String(port),DATABASE_PATH:file,SESSION_ID:'restart-test',GAME_MODE:'arena',COOLDOWN_MS:'60000',TIKTOK_ENABLED:'0',SIMULATE:simulate?'1':'0'},stdio:['ignore','pipe','pipe']});
  const exit=new Promise(r=>child.once('exit',r));
  const ready=new Promise((resolve,reject)=>{child.stdout.on('data',b=>{if(b.toString().includes('listening on'))resolve()});child.once('error',reject);child.once('exit',code=>reject(Error('Server exited before ready: '+code)))});
  return {ready,stop:async()=>{child.kill('SIGTERM');await exit}};
 };
 let server=launch(true);let state;
 try{
  await server.ready;
  for(let i=0;i<40;i++){state=await (await fetch(`http://127.0.0.1:${port}/api/state`)).json();if(Object.values(state.scores).some(n=>n>0))break;await new Promise(r=>setTimeout(r,100));}
  assert.equal(state.persistence.enabled,true);assert.ok(Object.values(state.scores).some(n=>n>0));
 }finally{await server.stop()}
 server=launch(false);
 try{await server.ready;const restored=await (await fetch(`http://127.0.0.1:${port}/api/state`)).json();assert.deepEqual(restored.scores,state.scores);assert.equal(restored.season.startsAt,state.season.startsAt);assert.equal(restored.status,'disabled');assert.equal((await fetch(`http://127.0.0.1:${port}/.runtime/server.db`)).status,404);}finally{await server.stop()}
});

test('occupied startup port exits cleanly without leaving simulation or a closed-store timer', {timeout:15000},async t=>{
 const net=require('node:net'),{spawn}=require('node:child_process'),dir=fixture(t),file=path.join(dir,'conflict.sqlite');
 const occupied=net.createServer();await new Promise(r=>occupied.listen(0,'0.0.0.0',r));t.after(()=>new Promise(r=>occupied.close(r)));
 const child=spawn(process.execPath,['server/index.cjs'],{env:{...process.env,PORT:String(occupied.address().port),DATABASE_PATH:file,SESSION_ID:'port-conflict',CHANNELS_FILE:'',GAME_MODE:'arena',THEME_ID:'flags',THEME_FILE:'',COOLDOWN_MS:'60000',SIMULATE:'1',TIKTOK_ENABLED:'0'},stdio:['ignore','pipe','pipe']});
 t.after(()=>{if(child.exitCode===null)child.kill('SIGKILL')});let stdout='',stderr='';child.stdout.on('data',b=>stdout+=b);child.stderr.on('data',b=>stderr+=b);
 const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',resolve)});assert.equal(code,1);assert.ok(!stdout.includes('listening on'));assert.ok(stderr.includes('Server configuration invalid'));assert.ok(!stderr.includes('ERR_INVALID_STATE'));assert.ok(!stderr.includes('at Game.'));
 const store=new GameStore(file,{session:'port-conflict'});try{assert.equal(store.db.prepare('SELECT count(*) AS n FROM events').get().n,0);assert.equal(new Game({store}).snapshot().status,'disabled')}finally{store.close()}
});
