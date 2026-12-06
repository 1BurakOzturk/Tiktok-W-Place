const fs=require('node:fs');const path=require('node:path');
const [operation,source,destination]=process.argv.slice(2);
try{
 if(!['backup','restore'].includes(operation)||!source||!destination)throw Error('Usage: node scripts/database.cjs backup|restore SOURCE DESTINATION');
 if(!fs.existsSync(source))throw Error('Source database does not exist');
 if(fs.existsSync(destination)||fs.existsSync(destination+'-wal')||fs.existsSync(destination+'-shm'))throw Error('Destination must be new; stop the server and restore to a new database path');
 // Open and validate the source without migrations before creating a copy.
 const {DatabaseSync}=require('node:sqlite');const db=new DatabaseSync(source,{readOnly:true});
 try{if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||![1,2,3,4,5].includes(db.prepare('PRAGMA user_version').get().user_version))throw Error('Invalid database or schema');db.prepare('SELECT id,payload FROM sessions LIMIT 1').get();}finally{db.close()}
 fs.mkdirSync(path.dirname(path.resolve(destination)),{recursive:true,mode:0o700});
 const copy=new DatabaseSync(source,{readOnly:true});try{copy.prepare('VACUUM INTO ?').run(path.resolve(destination));fs.chmodSync(destination,0o600)}finally{copy.close()}
 console.log(operation+' complete: '+path.resolve(destination));
}catch(error){console.error(error.message);process.exitCode=1}
