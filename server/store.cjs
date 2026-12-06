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
  if(version>2){this.db.close();throw Error('Database schema is newer than this server');}
  if(version===0)this.db.exec(`BEGIN IMMEDIATE;
    CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,payload TEXT NOT NULL CHECK(json_valid(payload)));
    CREATE TABLE IF NOT EXISTS events(session TEXT NOT NULL,id TEXT NOT NULL,received_at INTEGER NOT NULL,PRIMARY KEY(session,id),FOREIGN KEY(session) REFERENCES sessions(id));
    CREATE TABLE IF NOT EXISTS actions(session TEXT NOT NULL,event_id TEXT NOT NULL,at INTEGER NOT NULL,command TEXT NOT NULL CHECK(json_valid(command)),PRIMARY KEY(session,event_id),FOREIGN KEY(session,event_id) REFERENCES events(session,id));
    PRAGMA user_version=1; COMMIT;`);
  if(version<2)this.db.exec(`BEGIN IMMEDIATE;
    ALTER TABLE actions ADD COLUMN undone INTEGER NOT NULL DEFAULT 0;
    CREATE TABLE audit(id INTEGER PRIMARY KEY AUTOINCREMENT,session TEXT NOT NULL,at INTEGER NOT NULL,actor TEXT NOT NULL,action TEXT NOT NULL CHECK(json_valid(action)),FOREIGN KEY(session) REFERENCES sessions(id));
    PRAGMA user_version=2; COMMIT;`);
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
