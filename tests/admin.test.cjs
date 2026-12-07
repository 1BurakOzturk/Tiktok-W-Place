const {test}=require('node:test');const assert=require('node:assert/strict');const {Game}=require('../server/game.cjs');const {GameStore}=require('../server/store.cjs');const {createServer}=require('../server/index.cjs');const {passwordHash,verify}=require('../server/admin.cjs');
const fixturePassword='fixture-only-password-123';
test('password hashes verify, invalid hash and short passwords reject',()=>{const hash=passwordHash(fixturePassword);assert.equal(verify(fixturePassword,hash),true);assert.equal(verify('wrong',hash),false);assert.equal(verify('x','invalid'),false);assert.throws(()=>passwordHash('short'))});
test('pause, bans, locks, undo and review are durable and private',()=>{
 let now=0;const store=new GameStore(':memory:');const game=new Game({store,mode:'canvas',clock:()=>now,cooldown:1,rules:{seasonMs:1000,roundMs:1000}});
 const paint=(id,color,userId='u')=>game.ingest({id,userId,type:'chat',text:`!paint 2 3 ${color}`});
 game.moderate({action:'pause'},'moderator');assert.equal(paint('pause','red').reason,'paused');game.moderate({action:'resume'},'moderator');
 game.moderate({action:'ban',userId:'u'},'moderator');assert.equal(paint('ban','red').reason,'blocked-user');assert.equal(JSON.stringify(game.snapshot()).includes('blockedUsers'),false);game.moderate({action:'unban',userId:'u'},'moderator');
 game.moderate({action:'lock',x1:1,y1:2,x2:3,y2:4},'moderator');assert.equal(paint('lock','red').reason,'locked-region');const lockId=game.privateModeration().locks[0].id;game.moderate({action:'unlock',lockId},'moderator');
 assert.equal(paint('red','red').accepted,true);now=1;paint('blue','blue');
 game.moderate({action:'undo',eventId:'chat:blue'},'moderator');assert.equal(game.snapshot().pixels['2,3'],'red');game.moderate({action:'undo',eventId:'chat:red'},'moderator');assert.equal(game.snapshot().pixels['2,3'],undefined);
 assert.throws(()=>game.moderate({action:'approve'},'owner'));now=1000;game.tick();assert.throws(()=>game.moderate({action:'approve'},'moderator'));game.moderate({action:'approve'},'owner');assert.equal(game.snapshot().moderation.review,'approved');game.moderate({action:'reject'},'owner');assert.equal(game.snapshot().moderation.review,'rejected');
 const reopened=new Game({store,mode:'canvas',clock:()=>now});assert.equal(reopened.privateModeration().review,'rejected');assert.ok(reopened.privateModeration().audit.length>=10);store.close();
});
test('auth, CSRF, roles, logout, expiry, archive gate and login throttling',async()=>{
 let now=0;const game=new Game({clock:()=>now,rules:{seasonMs:1000,roundMs:1000}});
 const server=createServer(game,{ownerHash:passwordHash(fixturePassword),moderatorHash:passwordHash(fixturePassword+'-mod'),clock:()=>now});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const post=(route,body,cookie='',csrf='',origin=base)=>fetch(base+'/api/admin/'+route,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,Cookie:cookie,'X-CSRF-Token':csrf},body:JSON.stringify(body)});
 try{
 assert.equal((await fetch(base+'/api/admin/session')).status,401);assert.equal((await fetch(base+'/api/archive')).status,404);
 assert.equal((await post('login',{password:fixturePassword},'','','https://evil.example')).status,403);
 assert.equal((await post('login',{password:'wrong'})).status,401);
 const login=await post('login',{password:fixturePassword});assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0],auth=await login.json();assert.ok(login.headers.get('set-cookie').includes('HttpOnly'));assert.ok(login.headers.get('set-cookie').includes('SameSite=Strict'));
 assert.equal((await post('moderate',{action:'pause'},cookie)).status,403);assert.equal((await post('moderate',{action:'pause'},cookie,auth.csrf)).status,200);assert.equal(game.snapshot().moderation.paused,true);
 assert.equal((await post('moderate',{action:'resume'},cookie,auth.csrf)).status,200);
 const mod=await post('login',{role:'moderator',password:fixturePassword+'-mod'});const mc=mod.headers.get('set-cookie').split(';')[0],ma=await mod.json();
 now=1000;game.tick();assert.equal((await post('moderate',{action:'approve'},mc,ma.csrf)).status,403);assert.equal((await post('moderate',{action:'approve'},cookie,auth.csrf)).status,403);game.moderate({action:'approve'},'owner');assert.equal((await fetch(base+'/api/archive')).status,200);
 await post('logout',{},cookie,auth.csrf);assert.equal((await fetch(base+'/api/admin/session',{headers:{Cookie:cookie}})).status,401);
 now+=8*3600000;assert.equal((await fetch(base+'/api/admin/session',{headers:{Cookie:mc}})).status,401);
 for(let i=0;i<5;i++)assert.equal((await post('login',{password:'wrong'})).status,401);
 assert.equal((await post('login',{password:'wrong'})).status,429);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r))}
});
test('schema v1 migrates without losing session data or exposing private bans',()=>{
 const {DatabaseSync}=require('node:sqlite');const fs=require('node:fs'),os=require('node:os'),path=require('node:path');const dir=fs.mkdtempSync(path.join(os.tmpdir(),'birlikte-migrate-'));const file=path.join(dir,'old.sqlite');
 try{const db=new DatabaseSync(file);db.exec(`CREATE TABLE sessions(id TEXT PRIMARY KEY,payload TEXT NOT NULL);CREATE TABLE events(session TEXT,id TEXT,received_at INTEGER,PRIMARY KEY(session,id));CREATE TABLE actions(session TEXT,event_id TEXT,at INTEGER,command TEXT,PRIMARY KEY(session,event_id));PRAGMA user_version=1;`);
 const payload=new Game({clock:()=>0}).export();payload.state.scores.tr=8;delete payload.state.moderation;db.prepare('INSERT INTO sessions VALUES(?,?)').run('default',JSON.stringify(payload));db.close();
 const {spawnSync}=require('node:child_process');const backup=path.join(dir,'v1-backup.sqlite');
 assert.equal(spawnSync(process.execPath,['scripts/database.cjs','backup',file,backup]).status,0);
 const original=new DatabaseSync(file,{readOnly:true});assert.equal(original.prepare('PRAGMA user_version').get().user_version,1);original.close();
 const store=new GameStore(file);const game=new Game({store,clock:()=>0});assert.equal(game.snapshot().scores.tr,8);assert.equal(store.db.prepare('PRAGMA user_version').get().user_version,5);game.moderate({action:'ban',userId:'private-id'},'owner');assert.equal(JSON.stringify(game.snapshot()).includes('private-id'),false);store.close();}finally{fs.rmSync(dir,{recursive:true,force:true})}
});
