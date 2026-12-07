const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const {Game}=require('./game.cjs');
const {healthHandler,safeHandler}=require('./health.cjs');
const root=path.resolve(__dirname,'..');
const publicFiles=new Set(['index.html','style.css','app.js','commands.js','locales.js','design/birlikte-demo.html','admin.html','admin.js','support.html','support.js','overlay.html','overlay.js','overlay.css','pixel-art.js','seasons.html','seasons.js','live-state.js']);
function createServer(game,adminOptions){
 const handleHealth=healthHandler(()=>[game]);
 const handleAdmin=require('./admin.cjs').adminHandler(game,adminOptions);
 const handleRequests=require('./requests.cjs').requestHandler(game);
 const handleArchive=require('./archive.cjs').archiveHandler(game);
 const cleanupTimer=setInterval(()=>game.store?.purgeRequests(Date.now()),3600000);cleanupTimer.unref();
 const clients=new Set(),patchClients=new Set();let previousState=game.snapshot();
 const {encode}=require('../live-state.js');
 const clockTimer=setInterval(()=>game.tick(),1000);clockTimer.unref();
 const writeFrame=(res,frame)=>{if(res.writableLength>1e6){res.destroy();clients.delete(res);patchClients.delete(res);return}res.write(frame)};
 const send=state=>{
  if(clients.size){const frame=`data: ${JSON.stringify(state)}\n\n`;for(const res of clients)writeFrame(res,frame)}
  if(patchClients.size){const frame=`data: ${JSON.stringify(encode(previousState,state))}\n\n`;for(const res of patchClients)writeFrame(res,frame)}
  previousState=state;
 };
 game.on('change',send);
 const server=http.createServer(safeHandler(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(handleHealth(req,res,url))return;
  if(await handleAdmin(req,res,url))return;
  if(await handleRequests(req,res,url))return;
  if(handleArchive(req,res,url))return;
  if(url.pathname==='/api/archive'&&req.method==='GET'){const state=game.snapshot();if(state.season.status!=='closed'||state.moderation.review!=='approved'){res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});return res.end(JSON.stringify(state));}
  if(req.method!=='GET'){res.writeHead(405);return res.end();}
  if(url.pathname==='/api/state'){const body=JSON.stringify(game.snapshot());res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});return res.end(body);}
  if(url.pathname==='/api/events'){
   if(clients.size+patchClients.size>=100){res.writeHead(503);return res.end();}
   const frame=`data: ${JSON.stringify(game.snapshot())}\n\n`;
   res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive','X-Accel-Buffering':'no'});
   res.write(frame);(url.searchParams.get('patch')==='1'?patchClients:clients).add(res);
   const timer=setInterval(()=>writeFrame(res,': heartbeat\n\n'),15000);
   req.on('close',()=>{clearInterval(timer);clients.delete(res);patchClients.delete(res)});return;
  }
  const name=url.pathname==='/'?'index.html':url.pathname.slice(1);
  if(/^theme-assets\/[a-zA-Z0-9_-]{1,80}\.(png|webp)$/.test(name)){
   try{const location=await fs.realpath(path.join(root,name));if(!location.startsWith(path.join(root,'theme-assets')+path.sep))throw Error('Unsafe asset');const data=await fs.readFile(location);res.writeHead(200,{'Content-Type':name.endsWith('.png')?'image/png':'image/webp'});return res.end(data)}catch{res.writeHead(404);return res.end()}
  }
  if(!publicFiles.has(name)){res.writeHead(404);return res.end('Not found');}
  try{const data=await fs.readFile(path.join(root,name));res.writeHead(200,{'Content-Type':name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8','Cache-Control':'no-cache'});res.end(data)}catch{res.writeHead(500);res.end('Unavailable')}
 }));
 server.on('close',()=>{clearInterval(cleanupTimer);clearInterval(clockTimer);game.off('change',send);for(const res of [...clients,...patchClients])res.end()});return server;
}
async function start(){
 if(process.env.CHANNELS_FILE){
  const config=JSON.parse(await fs.readFile(process.env.CHANNELS_FILE,'utf8'));
  const server=require('./channels.cjs').createChannelServer(config,{dataDir:process.env.CHANNEL_DATA_DIR||path.join(root,'.runtime/channels'),allowTikTok:process.env.TIKTOK_ENABLED==='1'});
  server.on('error',()=>{server.cleanup();console.error('Channel server listen failed');process.exitCode=1});
  server.listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('birlikte channel server started'));
  let stopped=false;const stop=()=>{if(stopped)return;stopped=true;server.close();server.closeAllConnections()};process.once('SIGTERM',stop);process.once('SIGINT',stop);return;
 }

 const cooldown=Number(process.env.COOLDOWN_MS??60000);if(!Number.isFinite(cooldown)||cooldown<1000)throw Error('COOLDOWN_MS must be >= 1000');
 const simulate=process.env.SIMULATE==='1',enabled=process.env.TIKTOK_ENABLED==='1';
 if(simulate&&enabled)throw Error('SIMULATE and TIKTOK_ENABLED are mutually exclusive');
 if(enabled&&!process.env.TIKTOK_USERNAME)throw Error('Set TIKTOK_USERNAME before enabling TikTok');
 const {GameStore}=require('./store.cjs');
 const store=new GameStore(process.env.DATABASE_PATH||path.join(root,'.runtime',simulate?'simulation.sqlite':'game.sqlite'),{session:process.env.SESSION_ID||'season-1'});
 let game;
 try{const theme=process.env.THEME_FILE?JSON.parse(await fs.readFile(process.env.THEME_FILE,'utf8')):(process.env.THEME_ID||'flags');game=new Game({mode:process.env.GAME_MODE||'arena',cooldown,store,theme});game.tick()}catch(error){store.close();throw error}
 const server=createServer(game);const port=Number(process.env.PORT||3000);
 let connection,timer,stopping=false;
 const stop=()=>{if(stopping)return;stopping=true;clearInterval(timer);connection?.disconnect();server.close();server.closeAllConnections()};
 server.once('close',()=>store.close());
 process.once('SIGTERM',stop);process.once('SIGINT',stop);
 try{
  await new Promise((resolve,reject)=>{
   server.once('error',reject);
   server.listen(port,'0.0.0.0',()=>{server.off('error',reject);resolve()});
  });
  server.on('error',()=>{console.error('Server failed; stopping.');process.exitCode=1;stop()});
  if(stopping)return;
  console.log(`birlikte listening on ${server.address().port}; mode=${game.mode}; source=${simulate?'simulation':enabled?'tiktok':'disabled'}`);
  if(simulate){game.status('simulating','simulation');let i=0;const run=require('node:crypto').randomUUID();timer=setInterval(()=>{i++;game.ingest({type:'chat',id:`demo-${run}-${i}`,userId:`demo-user-${run}-${i}`,text:game.mode==='arena'?`!vote ${game.theme.options[i%game.theme.options.length].id}`:`!paint ${i%64} ${Math.floor(i/64)%48} red`})},2000);}
  if(enabled)connection=await require('./tiktok.cjs').connectTikTok(game,process.env.TIKTOK_USERNAME);
 }catch(error){stop();throw error}
}
if(require.main===module)start().catch(()=>{console.error('Server configuration invalid. See .env.example.');process.exitCode=1});
module.exports={createServer};
