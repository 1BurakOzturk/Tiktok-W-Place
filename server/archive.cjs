const crypto=require('node:crypto');const {PNG}=require('pngjs');const {GIFEncoder,quantize,applyPalette}=require('gifenc');const fs=require('node:fs');
const {paint}=require('../pixel-art.js');
const COLORS={blue:'#3974b3',green:'#55834a',yellow:'#edc75c',red:'#c64b48',pink:'#d995ad',purple:'#8d6cab',white:'#f9f8ee',black:'#29312d'};
function raster(){
 const data=Buffer.alloc(64*48*4,255);const context={fillStyle:'#000000',fillRect(x,y,width,height){const hex=this.fillStyle.slice(1),rgb=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16));for(let py=Math.max(0,y);py<Math.min(48,y+height);py++)for(let px=Math.max(0,x);px<Math.min(64,x+width);px++){const index=(py*64+px)*4;for(let c=0;c<3;c++)data[index+c]=rgb[c]}}};paint({getContext:()=>context});return {data,context};
}
function load(store,session){const row=store.db.prepare('SELECT payload FROM sessions WHERE id=?').get(session);if(!row)throw Error('Unknown session');const state=JSON.parse(row.payload).state;if(state.season.status!=='closed')throw Error('Season must close first');state.theme=require('./themes.cjs').getTheme(state.theme||'flags');if(!Object.hasOwn(state.season,'creator'))state.season.creator=state.username||null;return state;}
function metadata(state,session){return {sessionId:session,mode:state.mode,theme:state.theme,channel:state.channel||null,creator:state.season.creator??null,startsAt:state.season.startsAt,endsAt:state.season.endsAt,rules:state.rules,scores:state.scores,seasonPoints:state.seasonPoints,giftEvents:state.giftEvents,followEvents:state.followEvents,supportersAvailable:false};}
function fingerprint(store,session,state){
 const history=Number.isSafeInteger(state.contentVersion)?{contentVersion:state.contentVersion}:store.db.prepare('SELECT count(*) AS count,coalesce(sum(undone),0) AS undone FROM actions WHERE session=?').get(session);
 return crypto.createHash('sha256').update(JSON.stringify({metadata:metadata(state,session),pixels:state.pixels,history})).digest('hex');
}
function canvasAssets(store,session,state){
 const frame=raster();for(const [point,color] of Object.entries(state.pixels)){frame.context.fillStyle=COLORS[color];frame.context.fillRect(...point.split(',').map(Number),1,1)}
 const png=PNG.sync.write({width:64,height:48,data:frame.data});
 const replay=raster(),gif=GIFEncoder();let frames=0;
 const write=delay=>{const palette=quantize(replay.data,256);gif.writeFrame(applyPalette(replay.data,palette),64,48,{palette,delay,repeat:0});frames++};
 const total=store.db.prepare("SELECT count(*) AS count FROM actions WHERE session=? AND undone=0 AND json_extract(command,'$.action')='paint'").get(session).count;
 if(total===0&&Object.keys(state.pixels).length)return {png,gif:null,frames:0};
 const step=Math.max(1,Math.ceil(total/118));let index=0;write(200);
 for(const row of store.db.prepare("SELECT command FROM actions WHERE session=? AND undone=0 AND json_extract(command,'$.action')='paint' ORDER BY rowid").iterate(session)){
  const command=JSON.parse(row.command);replay.context.fillStyle=COLORS[command.color];replay.context.fillRect(command.x,command.y,1,1);index++;
  if(index%step===0&&index<total)write(150);
 }
 // Never publish a replay that disagrees with the moderated final state.
 if(!replay.data.equals(frame.data))throw Error('Replay does not match final canvas');
 write(1000);gif.finish();return {png,gif:Buffer.from(gif.bytes()),frames};
}
const xml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
async function arenaPNG(state){
 const {chromium}=require('playwright');const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--no-sandbox']});
 try{
  const count=state.theme.options.length,height=220+Math.ceil(count/3)*170;
  const page=await browser.newPage({viewport:{width:1080,height},javaScriptEnabled:false});await page.route('**/*',route=>route.abort());
  const cards=[...state.theme.options].sort((a,b)=>state.seasonPoints[b.id]-state.seasonPoints[a.id]).map((o,i)=>{
   const x=36+(i%3)*344,y=200+Math.floor(i/3)*170,letters=Array.from(o.labels.en),first=letters.slice(0,24).join(''),second=letters.slice(24).join('');
   return `<g transform="translate(${x},${y})"><rect width="320" height="146" rx="24" fill="#e8ecdf"/><text x="24" y="55" font-size="40">${xml(o.emoji)}</text><text x="244" y="52" font-size="30" font-weight="bold">${state.seasonPoints[o.id]}</text><text x="24" y="85" font-size="18">${xml(first)}</text><text x="24" y="105" font-size="18">${xml(second)}</text><text x="24" y="131" font-size="15">Final round: ${state.scores[o.id]} votes</text></g>`;
  }).join('');
  const creator=state.season.creator?'@'+state.season.creator:'No creator account configured';
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="${height}" style="font-family:Arial,sans-serif;color:#202622"><rect width="100%" height="100%" fill="#f5f5f2"/><text x="36" y="55" font-size="27" fill="#355b36">birlikte. · Season results</text><text x="36" y="112" font-size="38">${xml(state.theme.labels.en)}</text><text x="36" y="148" font-size="18">${xml(creator)} · ${xml(new Date(state.season.startsAt).toISOString())} — ${xml(new Date(state.season.endsAt).toISOString())}</text>${cards}</svg>`;
  await page.setContent('<!doctype html><html><body style="margin:0">'+svg+'</body></html>');return Buffer.from(await page.screenshot({type:'png'}));
 }finally{await browser.close()}
}
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function intact(row){try{const expected=JSON.parse(row.metadata).sha256;return Boolean(expected&&expected.png===digest(row.png)&&(!row.gif?expected.gif===null:expected.gif===digest(row.gif)))}catch{return false}}
const jobs=new Map(),memoryStores=new WeakMap();let memoryId=0;
async function prepareArchive(store,session=store.session,{renderArena=arenaPNG,inProcess=false}={}){
 if(store.filename===':memory:'&&!memoryStores.has(store))memoryStores.set(store,++memoryId);
 const key=(store.filename===':memory:'?memoryStores.get(store):require('node:path').resolve(store.filename))+':'+session;if(jobs.has(key))return jobs.get(key);
 if(jobs.size>=2)throw Error('Archive worker capacity reached');
 const job=(async()=>{
  if(store.filename!==':memory:'&&!inProcess){
   const {promisify}=require('node:util'),execFile=promisify(require('node:child_process').execFile);
   await execFile(process.execPath,[require('node:path').join(__dirname,'../scripts/archive.cjs'),require('node:path').resolve(store.filename),session],{timeout:120000,maxBuffer:65536});
   const row=store.db.prepare('SELECT metadata FROM archives WHERE session=?').get(session);if(!row)throw Error('Archive worker did not create output');return JSON.parse(row.metadata);
  }
  const state=load(store,session),hash=fingerprint(store,session,state),existing=store.db.prepare('SELECT fingerprint,metadata,png,gif FROM archives WHERE session=?').get(session);
  if(existing?.fingerprint===hash&&intact(existing))return JSON.parse(existing.metadata);
  const assets=state.mode==='canvas'?canvasAssets(store,session,state):{png:await renderArena(state),gif:null,frames:0};
  const meta={...metadata(state,session),fingerprint:hash,timelapseFrames:assets.frames,reviewedReplay:Boolean(assets.gif),sha256:{png:digest(assets.png),gif:assets.gif?digest(assets.gif):null}};
  store.db.exec('BEGIN IMMEDIATE');try{
   if(fingerprint(store,session,load(store,session))!==hash)throw Error('Season changed while rendering');
   store.db.prepare('INSERT INTO archives(session,fingerprint,metadata,png,gif,created) VALUES(?,?,?,?,?,?) ON CONFLICT(session) DO UPDATE SET fingerprint=excluded.fingerprint,metadata=excluded.metadata,png=excluded.png,gif=excluded.gif,created=excluded.created').run(session,hash,JSON.stringify(meta),assets.png,assets.gif,Date.now());store.db.exec('COMMIT');
  }catch(error){store.db.exec('ROLLBACK');throw error;}
  return meta;
 })();jobs.set(key,job);try{return await job}finally{jobs.delete(key)}
}
function preparedArchive(store,session){
 const state=load(store,session);const row=store.db.prepare('SELECT * FROM archives WHERE session=?').get(session);return row&&row.fingerprint===fingerprint(store,session,state)&&intact(row)?row:null;
}
function approvedArchive(store,session){
 const state=load(store,session);return state.moderation?.review==='approved'?preparedArchive(store,session):null;
}
function listArchives(store){
 const result=[];for(const row of store.db.prepare("SELECT a.session FROM archives a JOIN sessions s ON s.id=a.session WHERE json_extract(s.payload,'$.state.season.status')='closed' AND json_extract(s.payload,'$.state.moderation.review')='approved' ORDER BY a.created DESC LIMIT 100").all()){try{const state=load(store,row.session);if(state.moderation?.review!=='approved')continue;const archive=store.db.prepare('SELECT fingerprint,metadata FROM archives WHERE session=?').get(row.session);if(archive.fingerprint===fingerprint(store,row.session,state))result.push(JSON.parse(archive.metadata))}catch{}}return result;
}
function candidates(store){
 return store.db.prepare("SELECT id,payload FROM sessions WHERE json_extract(payload,'$.state.season.status')='closed' ORDER BY rowid DESC LIMIT 100").all().map(row=>{const state=load(store,row.id),artifact=store.db.prepare('SELECT fingerprint,metadata FROM archives WHERE session=?').get(row.id);return {sessionId:row.id,review:state.moderation?.review||'pending',ready:artifact?.fingerprint===fingerprint(store,row.id,state),mode:state.mode,timelapseFrames:artifact?JSON.parse(artifact.metadata).timelapseFrames:0}});
}
function reviewArchive(game,session,decision){
 if(!['approve','reject'].includes(decision))throw Error('Invalid review');
 if(session===game.store.session)return game.moderate({action:decision},'owner');
 const store=game.store;store.db.exec('BEGIN IMMEDIATE');try{
  const row=store.db.prepare('SELECT payload FROM sessions WHERE id=?').get(session);if(!row)throw Error('Unknown season');const payload=JSON.parse(row.payload);if(payload.state.season.status!=='closed')throw Error('Open season');payload.state.moderation.review=decision==='approve'?'approved':'rejected';
  store.db.prepare('UPDATE sessions SET payload=? WHERE id=?').run(JSON.stringify(payload),session);
  store.db.prepare('INSERT INTO audit(session,at,actor,action) VALUES(?,?,?,?)').run(session,Date.now(),'owner',JSON.stringify({action:'archive.review',decision}));store.db.exec('COMMIT');
 }catch(error){store.db.exec('ROLLBACK');throw error;}
 return {ok:true};
}
function archiveHandler(game){return (req,res,url)=>{
 if(!url.pathname.startsWith('/api/archives')&&url.pathname!=='/api/archive-file')return false;
 if(req.method!=='GET'){res.writeHead(405);res.end();return true;}
 if(!game.store){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({archives:[]}));return true;}
 if(url.pathname==='/api/archives'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({archives:url.searchParams.has('sessionId')?(()=>{try{const row=approvedArchive(game.store,url.searchParams.get('sessionId'));return row?[JSON.parse(row.metadata)]:[]}catch{return []}})():listArchives(game.store)}));return true;}
 let match=url.pathname.match(/^\/api\/archives\/([a-zA-Z0-9_-]{1,64})\/([a-f0-9]{64})\/(final.png|timelapse.gif)$/);
 if(url.pathname==='/api/archive-file'){const id=url.searchParams.get('sessionId'),hash=url.searchParams.get('fingerprint'),asset=url.searchParams.get('asset');match=id&&id.length<=160&&/^[a-f0-9]{64}$/.test(hash||'')&&['final.png','timelapse.gif'].includes(asset)?[null,id,hash,asset]:null;}
 try{const row=match&&approvedArchive(game.store,match[1]);if(!row||row.fingerprint!==match[2])throw Error('Private artifact');const gif=match[3]==='timelapse.gif';const bytes=gif?row.gif:row.png;if(!bytes)throw Error('No artifact');res.writeHead(200,{'Content-Type':gif?'image/gif':'image/png','Cache-Control':'no-store'});res.end(Buffer.from(bytes));}
 catch{res.writeHead(404);res.end()}
 return true;
}}
module.exports={prepareArchive,listArchives,approvedArchive,preparedArchive,candidates,reviewArchive,archiveHandler,canvasAssets,raster};
