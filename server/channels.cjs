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
function createChannelServer(input,{dataDir=path.resolve('.runtime/channels'),adminOptions,connectorFactory=require('./tiktok.cjs').connectTikTok,allowTikTok=false,clock=Date.now}={}){
 const configs=validateChannels(input),channels=new Map();let closed=false;
 const authorize=configs=>{validateChannels({channels:configs});if(!allowTikTok&&configs.some(c=>c.source==='tiktok'))throw Error('Explicit TIKTOK_ENABLED=1 required')};
 authorize(configs);
 const retire=item=>{clearInterval(item.timer);item.connector?.disconnect();item.child.emit('close');item.store.close()};
 const cleanup=()=>{if(closed)return;closed=true;for(const item of channels.values())retire(item)};
 function checkCurrent(item){if(closed||channels.get(item.config.id)!==item)throw Error('Stale channel instance')}
 function nextConfig(item,input){
  const next=validateChannels({channels:[{...input,id:item.config.id}]})[0];
  authorize([...channels.values()].map(c=>c===item?next:c.config));return next;
 }
 function management(item){return {
  read(){return {active:structuredClone(item.config),draft:structuredClone(item.game.state.configurationDraft||null)}},
  save(input){
   checkCurrent(item);const next=nextConfig(item,input);
   item.game.atomic(()=>{
    if(next.sessionId===item.config.sessionId||item.store.db.prepare('SELECT 1 FROM sessions WHERE id=?').get(next.sessionId))throw Error('New session ID required');
    item.game.state.configurationDraft={revision:require('node:crypto').randomUUID(),config:next};
    item.store.audit('owner',clock(),{action:'configuration.draft',sessionId:next.sessionId,theme:next.theme.id});item.game.publish();
   });
   return {ok:true,draft:item.game.state.configurationDraft};
  },
  activate(input){
   checkCurrent(item);item.game.tick();let next;
   item.game.atomic(()=>{
    const draft=item.game.state.configurationDraft;
    const active=JSON.parse(item.store.db.prepare('SELECT payload FROM active_channel WHERE id=?').get(item.config.id).payload);
    if(active.sessionId!==item.config.sessionId||input.expectedSessionId!==item.config.sessionId||!draft||input.revision!==draft.revision||item.game.state.season.status!=='closed')throw Error('Closed current season and matching draft required');
    next=nextConfig(item,draft.config);
    if(item.store.db.prepare('SELECT 1 FROM sessions WHERE id=?').get(next.sessionId))throw Error('Session already exists');
    const fresh=new Game({mode:next.mode,theme:next.theme,clock});fresh.state.moderation.blockedUsers=[...item.game.state.moderation.blockedUsers];fresh.state.channel={id:next.id,labels:next.labels};
    item.store.db.prepare('INSERT INTO sessions(id,payload) VALUES(?,?)').run(next.sessionId,JSON.stringify(fresh.export()));
    item.store.db.prepare('UPDATE active_channel SET payload=? WHERE id=?').run(JSON.stringify(next),next.id);
    item.game.state.configurationDraft=null;item.store.audit('owner',clock(),{action:'configuration.activate',sessionId:next.sessionId});item.game.publish();
   });
   // The durable pointer and fresh session commit together. On a process failure,
   // startup reconstructs the new runtime from that pointer; old data is retained.
   let replacement;
   try{replacement=open(next)}catch(error){item.game.moderate({action:'pause'},'owner');throw error;}
   channels.set(next.id,replacement);retire(item);startSource(replacement);
   return {ok:true,reauthenticate:true};
  }
 }}
 function open(seed){
  const store=new GameStore(path.join(dataDir,seed.id+'.sqlite'),{session:seed.sessionId});
  try{
   let config=seed;const saved=store.db.prepare('SELECT payload FROM active_channel WHERE id=?').get(seed.id);
   if(saved){config=validateChannels({channels:[JSON.parse(saved.payload)]})[0];if(config.id!==seed.id)throw Error('Channel identity mismatch')}
   else store.db.prepare('INSERT INTO active_channel(id,payload) VALUES(?,?)').run(seed.id,JSON.stringify(seed));
   store.session=config.sessionId;
   const game=new Game({store,mode:config.mode,theme:config.theme,clock});game.state.channel={id:config.id,labels:config.labels};game.tick();
   const item={config,store,game};
   item.child=require('./index.cjs').createServer(game,{...adminOptions,cookiePath:`/c/${config.id}/api/admin`,management:management(item)});return item;
  }catch(error){store.close();throw error;}
 }
 function startSource(item){
  const {config,game}=item;
  if(config.source==='simulation'){
   game.status('simulating','simulation');let n=0;const run=require('node:crypto').randomUUID();
   item.timer=setInterval(()=>{n++;game.ingest({type:'chat',id:`sim-${run}-${n}`,userId:`viewer-${run}-${n}`,text:game.mode==='arena'?`!vote ${game.theme.options[n%game.theme.options.length].id}`:`!paint ${n%64} ${Math.floor(n/64)%48} red`})},2000);item.timer.unref();
  }else if(config.source==='tiktok')item.connector=connectorFactory(game,config.username);
  else game.status('disabled','none',config.username||null);
 }
 try{
  for(const config of configs){const item=open(config);channels.set(config.id,item)}
  authorize([...channels.values()].map(c=>c.config));
  for(const item of channels.values())startSource(item);
 }catch(error){cleanup();throw error}
 const {healthHandler,safeHandler}=require('./health.cjs');
 const handleHealth=healthHandler(()=>closed?[]:[...channels.values()].map(c=>c.game));
 const server=http.createServer(safeHandler((req,res)=>{
  const url=new URL(req.url,'http://localhost');res.setHeader('X-Content-Type-Options','nosniff');
  if(handleHealth(req,res,url))return;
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
 }));
 server.channels=channels;server.on('close',cleanup);server.cleanup=cleanup;return server;
}
module.exports={validateChannels,createChannelServer};
