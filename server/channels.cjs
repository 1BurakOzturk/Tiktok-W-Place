const http=require('node:http');const path=require('node:path');const {Game}=require('./game.cjs');const {GameStore}=require('./store.cjs');const {getTheme}=require('./themes.cjs');
function validateChannels(input){
 if(!input||!Array.isArray(input.channels)||!input.channels.length||input.channels.length>8)throw Error('Configure 1–8 channels');
 const ids=new Set(),accounts=new Set();
 return input.channels.map(raw=>{
  const c=structuredClone(raw);if(!/^[a-z][a-z0-9-]{0,31}$/.test(c.id||'')||ids.has(c.id))throw Error('Invalid or duplicate channel ID');ids.add(c.id);
  if(!['arena','canvas'].includes(c.mode)||!['disabled','simulation','tiktok'].includes(c.source)||! /^[a-zA-Z0-9_-]{1,64}$/.test(c.sessionId||''))throw Error('Invalid channel configuration');
  if(!c.labels||['tr','en','es','pt','id'].some(l=>typeof c.labels[l]!=='string'||c.labels[l].length<1||c.labels[l].length>48))throw Error('Missing channel labels');
  c.theme=getTheme(c.theme||'flags');
  if(c.username!==undefined&&!/^[a-zA-Z0-9._]{2,24}$/.test(c.username))throw Error('Invalid TikTok username');
  if(c.source==='tiktok'){if(!c.username||accounts.has(c.username.toLowerCase()))throw Error('Assign a unique TikTok account');accounts.add(c.username.toLowerCase());}
  return c;
 });
}
function createChannelServer(input,{dataDir=path.resolve('.runtime/channels'),adminOptions,connectorFactory=require('./tiktok.cjs').connectTikTok,allowTikTok=false}={}){
 const configs=validateChannels(input),channels=new Map();let closed=false;
 if(!allowTikTok&&configs.some(c=>c.source==='tiktok'))throw Error('Explicit TIKTOK_ENABLED=1 required');
 const cleanup=()=>{if(closed)return;closed=true;for(const item of channels.values()){clearInterval(item.timer);item.connector?.disconnect();item.child.emit('close');item.store.close()}};
 try{
  for(const config of configs){
   const store=new GameStore(path.join(dataDir,config.id+'.sqlite'),{session:config.sessionId});let game;
   try{game=new Game({store,mode:config.mode,theme:config.theme});game.state.channel={id:config.id,labels:config.labels};game.tick()}catch(error){store.close();throw error}
   const child=require('./index.cjs').createServer(game,{...adminOptions,cookiePath:`/c/${config.id}/api/admin`});
   const item={config,store,game,child};channels.set(config.id,item);
   if(config.source==='simulation'){
    game.status('simulating','simulation');let n=0;const run=require('node:crypto').randomUUID();
    item.timer=setInterval(()=>{n++;game.ingest({type:'chat',id:`sim-${run}-${n}`,userId:`viewer-${run}-${n}`,text:game.mode==='arena'?`!vote ${game.theme.options[n%game.theme.options.length].id}`:`!paint ${n%64} ${Math.floor(n/64)%48} red`})},2000);item.timer.unref();
   }else if(config.source==='tiktok')item.connector=connectorFactory(game,config.username);
   else game.status('disabled','none',config.username||null);
  }
 }catch(error){cleanup();throw error}
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');res.setHeader('X-Content-Type-Options','nosniff');
  if(url.pathname==='/api/channels'){
   if(req.method!=='GET'){res.writeHead(405);return res.end()}
   const list=[...channels].map(([id,{config,game}])=>{const state=game.snapshot();return {id,labels:config.labels,mode:state.mode,theme:state.theme,source:config.source,status:state.status,username:state.username,season:state.season}});
   res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});return res.end(JSON.stringify({channels:list}));
  }
  const match=url.pathname.match(/^\/c\/([a-z][a-z0-9-]{0,31})(\/.*)?$/);
  if(url.pathname.startsWith('/c/')&&!match){res.writeHead(404);return res.end()}
  let channel=channels.values().next().value;
  if(match){channel=channels.get(match[1]);if(!channel){res.writeHead(404);return res.end()}
   if(!match[2]){res.writeHead(302,{Location:url.pathname+'/'+url.search});return res.end()}
   req.url=match[2]+url.search;
  }else if(['/admin.html','/support.html'].includes(url.pathname)){
   res.writeHead(302,{Location:`/c/${channel.config.id}${url.pathname}`});return res.end();
  }else if(url.pathname.startsWith('/api/admin/')||url.pathname.startsWith('/api/requests')){res.writeHead(404);return res.end();}
  channel.child.emit('request',req,res);
 });
 server.channels=channels;server.on('close',cleanup);server.cleanup=cleanup;return server;
}
module.exports={validateChannels,createChannelServer};
