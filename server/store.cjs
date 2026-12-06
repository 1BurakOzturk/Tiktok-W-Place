const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');const path=require('node:path');
class GameStore {
 constructor(filename,{session='default'}={}){
  if(!session||session.length>160)throw Error('Invalid session');this.session=session;
  if(filename!==':memory:')fs.mkdirSync(path.dirname(path.resolve(filename)),{recursive:true,mode:0o700});
  this.db=new DatabaseSync(filename);this.filename=filename;
  if(filename!==':memory:')fs.chmodSync(filename,0o600);
  this.db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');
  const version=this.db.prepare('PRAGMA user_version').get().user_version;
  if(version>5){this.db.close();throw Error('Database schema is newer than this server');}
  if(version===0)this.db.exec(`BEGIN IMMEDIATE;
    CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,payload TEXT NOT NULL CHECK(json_valid(payload)));
    CREATE TABLE IF NOT EXISTS events(session TEXT NOT NULL,id TEXT NOT NULL,received_at INTEGER NOT NULL,PRIMARY KEY(session,id),FOREIGN KEY(session) REFERENCES sessions(id));
    CREATE TABLE IF NOT EXISTS actions(session TEXT NOT NULL,event_id TEXT NOT NULL,at INTEGER NOT NULL,command TEXT NOT NULL CHECK(json_valid(command)),PRIMARY KEY(session,event_id),FOREIGN KEY(session,event_id) REFERENCES events(session,id));
    PRAGMA user_version=1; COMMIT;`);
  if(version<2)this.db.exec(`BEGIN IMMEDIATE;
    ALTER TABLE actions ADD COLUMN undone INTEGER NOT NULL DEFAULT 0;
    CREATE TABLE audit(id INTEGER PRIMARY KEY AUTOINCREMENT,session TEXT NOT NULL,at INTEGER NOT NULL,actor TEXT NOT NULL,action TEXT NOT NULL CHECK(json_valid(action)),FOREIGN KEY(session) REFERENCES sessions(id));
    PRAGMA user_version=2; COMMIT;`);
  if(version<3)this.db.exec(`BEGIN IMMEDIATE;
    CREATE TABLE requests(id TEXT PRIMARY KEY,session TEXT NOT NULL,type TEXT NOT NULL,subject TEXT NOT NULL,description TEXT NOT NULL,receipt_hash TEXT UNIQUE NOT NULL,status TEXT NOT NULL DEFAULT 'received',reply TEXT NOT NULL DEFAULT '',created INTEGER NOT NULL,updated INTEGER NOT NULL,FOREIGN KEY(session) REFERENCES sessions(id));
    CREATE INDEX request_session_status ON requests(session,status,created);
    PRAGMA user_version=3; COMMIT;`);
  if(version<4)this.db.exec(`BEGIN IMMEDIATE; CREATE TABLE active_channel(id TEXT PRIMARY KEY,payload TEXT NOT NULL CHECK(json_valid(payload))); PRAGMA user_version=4; COMMIT;`);
  if(version<5)this.db.exec(`BEGIN IMMEDIATE; CREATE TABLE archives(session TEXT PRIMARY KEY,fingerprint TEXT NOT NULL,metadata TEXT NOT NULL CHECK(json_valid(metadata)),png BLOB NOT NULL,gif BLOB,created INTEGER NOT NULL,FOREIGN KEY(session) REFERENCES sessions(id)); PRAGMA user_version=5; COMMIT;`);
 }
 purgeRequests(now){this.db.prepare("DELETE FROM requests WHERE created<? OR (status='resolved' AND updated<?)").run(now-90*86400000,now-30*86400000)}
 createRequest(data,now){
  this.purgeRequests(now);
  const crypto=require('node:crypto');const receipt=crypto.randomBytes(32).toString('hex'),id=crypto.randomUUID();
  this.db.exec('BEGIN IMMEDIATE');try{
   if(this.db.prepare("SELECT count(*) AS n FROM requests WHERE status!='resolved'").get().n>=1000)throw Error('Request capacity reached');
   this.db.prepare('INSERT INTO requests(id,session,type,subject,description,receipt_hash,created,updated) VALUES(?,?,?,?,?,?,?,?)').run(id,this.session,data.type,data.subject,data.description,crypto.createHash('sha256').update(receipt).digest('hex'),now,now);
   this.db.exec('COMMIT');return {id,receipt,status:'received'};
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 requestStatus(receipt,now){
  this.purgeRequests(now);
  if(typeof receipt!=='string'||!/^\w{64}$/.test(receipt))return null;
  return this.db.prepare('SELECT id,type,status,reply FROM requests WHERE receipt_hash=?').get(require('node:crypto').createHash('sha256').update(receipt).digest('hex'))||null;
 }
 listRequests(role,now){this.purgeRequests(now);return this.db.prepare("SELECT id,session,type,subject,description,status,reply,created,updated FROM requests WHERE (?='owner' OR type='content') ORDER BY created DESC LIMIT 100").all(role)}
 reviewRequest(data,role,now){
  if(!['owner','moderator'].includes(role)||!['reviewing','resolved'].includes(data.status)||typeof data.reply!=='string'||data.reply.length<1||data.reply.length>500)throw Error('Invalid review');
  this.db.exec('BEGIN IMMEDIATE');try{
   const row=this.db.prepare('SELECT type,session FROM requests WHERE id=?').get(data.id);
   if(!row||(row.type==='privacy'&&(role!=='owner'||(data.status==='resolved'&&data.verified!==true))))throw Error('Review not authorized');
   this.db.prepare('UPDATE requests SET status=?,reply=?,updated=? WHERE session=? AND id=?').run(data.status,data.reply,now,row.session,data.id);
   this.db.prepare('INSERT INTO audit(session,at,actor,action) VALUES(?,?,?,?)').run(row.session,now,role,JSON.stringify({action:'request.review',id:data.id,status:data.status,identityChecked:data.verified===true}));
   this.db.exec('COMMIT');return {ok:true};
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 audit(actor,at,action){this.db.prepare('INSERT INTO audit(session,at,actor,action) VALUES(?,?,?,?)').run(this.session,at,actor,JSON.stringify(action))}
 privateHistory(){return {actions:this.db.prepare('SELECT event_id,at,command,undone FROM actions WHERE session=? ORDER BY rowid DESC LIMIT 30').all(this.session).map(r=>({...r,command:JSON.parse(r.command)})),audit:this.db.prepare('SELECT at,actor,action FROM audit WHERE session=? ORDER BY id DESC LIMIT 30').all(this.session).map(r=>({...r,action:JSON.parse(r.action)}))}}
 undoPaint(id){
  const row=this.db.prepare('SELECT rowid,command,undone FROM actions WHERE session=? AND event_id=?').get(this.session,id);
  if(!row||row.undone)throw Error('Unknown action');const command=JSON.parse(row.command);if(command.action!=='paint')throw Error('Only paint can be undone');
  this.db.prepare('UPDATE actions SET undone=1 WHERE session=? AND event_id=?').run(this.session,id);
  const latest=this.db.prepare("SELECT command FROM actions WHERE session=? AND undone=0 AND json_extract(command,'$.action')='paint' AND json_extract(command,'$.x')=? AND json_extract(command,'$.y')=? ORDER BY rowid DESC LIMIT 1").get(this.session,command.x,command.y);
  return {...command,color:latest?JSON.parse(latest.command).color:null};
 }
 transact(fn){
  this.db.exec('BEGIN IMMEDIATE');
  try{
   const current=this.db.prepare('SELECT payload FROM sessions WHERE id=?').get(this.session);
   const result=fn(current?JSON.parse(current.payload):null);
   const payload=JSON.stringify(result.payload);
   if(payload!==current?.payload)this.db.prepare('INSERT INTO sessions(id,payload) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload').run(this.session,payload);
   this.db.exec('COMMIT');return result.value;
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 hasEvent(id){return Boolean(this.db.prepare('SELECT 1 FROM events WHERE session=? AND id=?').get(this.session,id))}
 markEvent(id,at){this.db.prepare('INSERT INTO events(session,id,received_at) VALUES(?,?,?)').run(this.session,id,at)}
 action(id,at,command){this.db.prepare('INSERT INTO actions(session,event_id,at,command) VALUES(?,?,?,?)').run(this.session,id,at,JSON.stringify(command))}
 backup(destination){
  if(fs.existsSync(destination))throw Error('Backup destination already exists');
  fs.mkdirSync(path.dirname(path.resolve(destination)),{recursive:true,mode:0o700});
  this.db.prepare('VACUUM INTO ?').run(path.resolve(destination));fs.chmodSync(destination,0o600);
 }
 integrity(){return this.db.prepare('PRAGMA integrity_check').get().integrity_check}
 close(){this.db.close()}
}
module.exports={GameStore};
