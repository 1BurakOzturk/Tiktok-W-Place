// One-shot local backup. Scheduling and encrypted offsite transfer belong to the operator.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
function backupAll({mode,source,destination}){
 if(!['--single','--channels'].includes(mode)||!source||!destination)throw Error('Usage: node scripts/backup-all.cjs --single DATABASE BACKUP_ROOT | --channels DATA_DIR BACKUP_ROOT');
 let sources;
 if(mode==='--single')sources=[{name:'game.sqlite',file:path.resolve(source)}];
 else{
  const entries=fs.readdirSync(source,{withFileTypes:true});
  sources=entries.filter(e=>e.name.endsWith('.sqlite')).map(e=>{
   if(!e.isFile()||! /^[a-z][a-z0-9-]{0,31}\.sqlite$/.test(e.name))throw Error('Unexpected SQLite entry in channel directory');
   return {name:e.name,file:path.resolve(source,e.name)};
  }).sort((a,b)=>a.name.localeCompare(b.name));
  if(!sources.length||sources.length>8)throw Error('Expected 1–8 channel databases');
 }
 for(const item of sources)if(!fs.lstatSync(item.file).isFile())throw Error('Source must be a regular database file');
 fs.mkdirSync(destination,{recursive:true,mode:0o700});
 const run=fs.mkdtempSync(path.join(path.resolve(destination),'backup-'));fs.chmodSync(run,0o700);
 const manifest={version:1,startedAt:new Date().toISOString(),complete:false,scope:mode.slice(2),consistentAcrossChannels:false,files:[]};
 const save=()=>{fs.writeFileSync(path.join(run,'manifest.json.tmp'),JSON.stringify(manifest,null,2),{mode:0o600});fs.renameSync(path.join(run,'manifest.json.tmp'),path.join(run,'manifest.json'))};
 save();
 try{
  for(const item of sources){
   const target=path.join(run,item.name),result=spawnSync(process.execPath,[path.join(__dirname,'database.cjs'),'backup',item.file,target],{encoding:'utf8',timeout:120000});
   if(result.error||result.status!==0)throw Error('Database backup failed');
   const {DatabaseSync}=require('node:sqlite'),db=new DatabaseSync(target,{readOnly:true});
   try{if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Backup integrity check failed')}finally{db.close()}
   const hash=crypto.createHash('sha256'),buffer=Buffer.alloc(1024*1024),fd=fs.openSync(target,'r');
   try{let bytes;while((bytes=fs.readSync(fd,buffer,0,buffer.length,null)))hash.update(buffer.subarray(0,bytes))}finally{fs.closeSync(fd)}
   manifest.files.push({name:item.name,bytes:fs.statSync(target).size,sha256:hash.digest('hex')});save();
  }
  manifest.complete=true;manifest.finishedAt=new Date().toISOString();save();return {directory:run,manifest};
 }catch(error){manifest.failedAt=new Date().toISOString();save();throw Error(error.message+'; incomplete backup retained at '+run)}
}
if(require.main===module)try{const [mode,source,destination]=process.argv.slice(2);console.log(JSON.stringify(backupAll({mode,source,destination})))}catch(error){console.error(error.message);process.exitCode=1}
module.exports={backupAll};
