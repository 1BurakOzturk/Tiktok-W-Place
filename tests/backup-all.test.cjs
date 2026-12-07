const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {backupAll}=require('../scripts/backup-all.cjs'),{GameStore}=require('../server/store.cjs'),{Game}=require('../server/game.cjs');
function fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'birlikte-backup-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir}
function create(file){const store=new GameStore(file);const game=new Game({store});game.ingest({type:'chat',id:'saved',userId:'viewer',text:'!vote tr'});return store}
function verify(file){const store=new GameStore(file);try{const game=new Game({store});assert.equal(game.snapshot().scores.tr,1);assert.equal(game.ingest({type:'chat',id:'saved',userId:'viewer',text:'!vote tr'}).reason,'duplicate')}finally{store.close()}}
test('channel backup bundles readable SQLite snapshots and matching hashes without stopping writers',t=>{
 const dir=fixture(t),source=path.join(dir,'channels');fs.mkdirSync(source);const stores=['flags','canvas'].map(id=>create(path.join(source,id+'.sqlite')));t.after(()=>stores.forEach(s=>s.close()));
 const {directory,manifest}=backupAll({mode:'--channels',source,destination:path.join(dir,'backups')});assert.equal(manifest.complete,true);assert.equal(manifest.consistentAcrossChannels,false);assert.equal(manifest.files.length,2);
 for(const file of manifest.files){const location=path.join(directory,file.name);assert.equal(crypto.createHash('sha256').update(fs.readFileSync(location)).digest('hex'),file.sha256);verify(location)}
 assert.equal(fs.statSync(directory).mode&0o777,0o700);assert.equal(fs.statSync(path.join(directory,'manifest.json')).mode&0o777,0o600);
 assert.notEqual(backupAll({mode:'--channels',source,destination:path.join(dir,'backups')}).directory,directory);
});
test('single backup restores gameplay and invalid channel files never yield a complete bundle',t=>{
 const dir=fixture(t),source=path.join(dir,'source.sqlite'),store=create(source);t.after(()=>store.close());const dest=path.join(dir,'backups');
 const run=backupAll({mode:'--single',source,destination:dest});verify(path.join(run.directory,'game.sqlite'));
 const channels=path.join(dir,'channels');fs.mkdirSync(channels);fs.writeFileSync(path.join(channels,'bad.sqlite'),'not a database');
 assert.throws(()=>backupAll({mode:'--channels',source:channels,destination:dest}),/incomplete backup retained/);
 const incomplete=fs.readdirSync(dest).map(name=>JSON.parse(fs.readFileSync(path.join(dest,name,'manifest.json')))).filter(m=>!m.complete);assert.equal(incomplete.length,1);assert.ok(incomplete[0].failedAt);
 fs.mkdirSync(path.join(channels,'invalid.sqlite'));assert.throws(()=>backupAll({mode:'--channels',source:channels,destination:dest}),/Unexpected SQLite entry/);
});
