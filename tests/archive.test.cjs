const {test}=require('node:test');const assert=require('node:assert/strict');const {PNG}=require('pngjs');const {GifReader}=require('omggif');const {GameStore}=require('../server/store.cjs');const {Game}=require('../server/game.cjs');const {prepareArchive,listArchives,reviewArchive}=require('../server/archive.cjs');const {createServer}=require('../server/index.cjs');
function fixture(mode='canvas'){
 const store=new GameStore(':memory:');let now=0;const game=new Game({store,mode,clock:()=>now,rules:{seasonMs:1000,roundMs:1000,cooldownMs:1}});return {store,game,at:value=>now=value,close(){now=1000;game.tick()}};
}
test('canvas PNG and reviewed GIF end at the exact final state, with idempotent generation',async()=>{
 const f=fixture();f.game.ingest({type:'chat',id:'red',userId:'one',text:'!paint 2 3 red'});f.at(1);f.game.ingest({type:'chat',id:'blue',userId:'two',text:'!paint 2 3 blue'});f.game.moderate({action:'undo',eventId:'chat:blue'},'owner');
 await assert.rejects(prepareArchive(f.store),/close/);f.close();const a=await prepareArchive(f.store),b=await prepareArchive(f.store);assert.equal(a.fingerprint,b.fingerprint);assert.equal(f.store.db.prepare('SELECT count(*) AS n FROM archives').get().n,1);assert.equal(listArchives(f.store).length,0);
 const row=f.store.db.prepare('SELECT png,gif FROM archives').get();const png=PNG.sync.read(Buffer.from(row.png));const gif=new GifReader(Buffer.from(row.gif)),rgba=Buffer.alloc(64*48*4);gif.decodeAndBlitFrameRGBA(gif.numFrames()-1,rgba);assert.deepEqual(rgba,png.data);assert.deepEqual([...png.data.slice((3*64+2)*4,(3*64+2)*4+4)],[198,75,72,255]);assert.ok(gif.numFrames()>=2);assert.equal(a.supportersAvailable,false);
 reviewArchive(f.game,'default','approve');assert.equal(listArchives(f.store).length,1);reviewArchive(f.game,'default','reject');assert.equal(listArchives(f.store).length,0);f.store.close();
});
test('public artifacts require current approval and matching content, including after undo',async()=>{
 const f=fixture();f.game.ingest({type:'chat',id:'red',userId:'one',text:'!paint 2 3 red'});f.close();const a=await prepareArchive(f.store);const server=createServer(f.game);await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port,url=base+'/api/archives/default/'+a.fingerprint+'/final.png';
 try{
 assert.equal((await fetch(url)).status,404);reviewArchive(f.game,'default','approve');assert.equal((await fetch(url)).status,200);assert.equal((await fetch(url)).headers.get('content-type'),'image/png');assert.equal((await fetch(base+'/api/archive-file?sessionId=default&fingerprint='+a.fingerprint+'&asset=final.png')).status,200);
 f.game.moderate({action:'undo',eventId:'chat:red'},'owner');assert.equal((await fetch(url)).status,404);reviewArchive(f.game,'default','approve');assert.equal((await fetch(url)).status,404);const b=await prepareArchive(f.store);assert.notEqual(a.fingerprint,b.fingerprint);assert.equal((await fetch(base+'/api/archives/default/'+b.fingerprint+'/final.png')).status,200);
 const manifest=await (await fetch(base+'/api/archives')).json();assert.equal(manifest.archives.length,1);assert.equal(JSON.stringify(manifest).includes('userId'),false);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));f.store.close()}
});
test('render failure and content change never commit a stale arena image',async()=>{
 const f=fixture('arena');f.close();await assert.rejects(prepareArchive(f.store,'default',{renderArena:async()=>{throw Error('renderer unavailable')}}),/renderer/);assert.equal(f.store.db.prepare('SELECT count(*) AS n FROM archives').get().n,0);
 await assert.rejects(prepareArchive(f.store,'default',{renderArena:async()=>{f.game.atomic(()=>{f.game.state.scores.tr++;f.game.publish()});return Buffer.from('fixture')}}),/changed/);assert.equal(f.store.db.prepare('SELECT count(*) AS n FROM archives').get().n,0);f.store.close();
});
test('a new active season can prepare and review an older closed season',async()=>{
 const f=fixture();f.close();await prepareArchive(f.store);f.store.session='next';const next=new Game({store:f.store,clock:()=>2000});reviewArchive(next,'default','approve');assert.equal(listArchives(f.store)[0].sessionId,'default');assert.equal(next.state.moderation.review,'pending');f.store.close();
});
test('file-backed archive worker output and approval survive a SQLite backup',async()=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');const dir=fs.mkdtempSync(path.join(os.tmpdir(),'birlikte-archive-'));let store;
 try{store=new GameStore(path.join(dir,'game.sqlite'));let now=0;const game=new Game({store,mode:'canvas',clock:()=>now,rules:{seasonMs:1000,roundMs:1000}});game.ingest({type:'chat',id:'paint',userId:'viewer',text:'!paint 1 1 green'});now=1000;game.tick();const meta=await prepareArchive(store);assert.equal(meta.mode,'canvas');reviewArchive(game,'default','approve');store.backup(path.join(dir,'copy.sqlite'));const copy=new GameStore(path.join(dir,'copy.sqlite'));try{assert.equal(listArchives(copy).length,1);assert.ok(copy.db.prepare('SELECT length(png) AS n FROM archives').get().n>0);assert.equal(copy.integrity(),'ok')}finally{copy.close()}}finally{store?.close();fs.rmSync(dir,{recursive:true,force:true})}
});

test('corrupted artifact bytes are refused and regeneration repairs the cache',async()=>{
 const f=fixture();f.close();const a=await prepareArchive(f.store);reviewArchive(f.game,'default','approve');f.store.db.prepare('UPDATE archives SET png=?').run(Buffer.from('corrupted'));
 const {approvedArchive}=require('../server/archive.cjs');assert.equal(approvedArchive(f.store,'default'),null);const b=await prepareArchive(f.store);assert.equal(b.fingerprint,a.fingerprint);assert.ok(approvedArchive(f.store,'default'));f.store.close();
});

test('creator is retained when the server closes an overdue season after restart',()=>{
 const store=new GameStore(':memory:');let now=0;const game=new Game({store,clock:()=>now,rules:{seasonMs:1000,roundMs:1000}});game.status('connected','tiktok','fixture_creator');now=2000;const restarted=new Game({store,clock:()=>now});assert.equal(restarted.snapshot().username,null);restarted.tick();assert.equal(restarted.snapshot().season.creator,'fixture_creator');store.close();
});
test('permanent metadata lookup still resolves a season older than the collection window',async()=>{
 const f=fixture();f.close();const payload=JSON.stringify(f.game.export());
 for(let i=0;i<101;i++){const id='history-'+i;f.store.db.prepare('INSERT INTO sessions(id,payload) VALUES(?,?)').run(id,payload);await prepareArchive(f.store,id);reviewArchive(f.game,id,'approve');f.store.db.prepare('UPDATE archives SET created=? WHERE session=?').run(i,id)}
 assert.equal(listArchives(f.store).length,100);assert.equal(listArchives(f.store).some(a=>a.sessionId==='history-0'),false);
 const server=createServer(f.game);await new Promise(r=>server.listen(0,'127.0.0.1',r));try{const data=await (await fetch('http://127.0.0.1:'+server.address().port+'/api/archives?sessionId=history-0')).json();assert.equal(data.archives[0].sessionId,'history-0')}finally{server.closeAllConnections();await new Promise(r=>server.close(r));f.store.close()}
});
