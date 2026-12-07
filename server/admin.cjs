const crypto=require('node:crypto');
function passwordHash(password){if(typeof password!=='string'||password.length<12||password.length>128)throw Error('Use a password of 12–128 characters');const salt=crypto.randomBytes(16).toString('hex');return 'scrypt:'+salt+':'+crypto.scryptSync(password,salt,32).toString('hex')}
function verify(password,hash){
 if(typeof password!=='string'||password.length>128||!/^scrypt:[a-f0-9]{32}:[a-f0-9]{64}$/.test(hash||''))return false;
 const [,salt,key]=hash.split(':');return crypto.timingSafeEqual(crypto.scryptSync(password,salt,32),Buffer.from(key,'hex'));
}
async function jsonBody(req,limit=8192){
 if(!req.headers['content-type']?.startsWith('application/json'))throw Error('Use application/json');
 let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>limit)throw Error('Request too large')}
 return JSON.parse(body);
}
function adminHandler(game,{ownerHash=process.env.ADMIN_PASSWORD_HASH,moderatorHash=process.env.MODERATOR_PASSWORD_HASH,secureCookie=process.env.ADMIN_SECURE_COOKIE==='1',clock=Date.now,cookiePath='/api/admin',management}={}){
 const sessions=new Map(),attempts=new Map();
 const reply=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
 return async(req,res,url)=>{
  if(!url.pathname.startsWith('/api/admin/'))return false;
  const now=clock();for(const [key,s] of sessions)if(s.expires<=now)sessions.delete(key);
  for(const [key,s] of attempts)if(now-s.start>=60000)attempts.delete(key);
  const token=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('birlikte_admin='))?.slice(15);
  const session=sessions.get(token);
  const origin=req.headers.origin;
  const sameOrigin=()=>{try{return ['http:','https:'].includes(new URL(origin).protocol)&&new URL(origin).host===req.headers.host}catch{return false}};
  if(req.method!=='GET'&&!sameOrigin()){reply(res,403,{error:'Origin rejected'});return true;}
  try{
   if(url.pathname==='/api/admin/login'&&req.method==='POST'){
    if(!secureCookie&&!origin.startsWith('https:')&&!['localhost','127.0.0.1','[::1]'].includes(new URL(origin).hostname)){reply(res,503,{error:'HTTPS required'});return true;}
    if(!ownerHash&&!moderatorHash){reply(res,503,{error:'Admin access is not configured'});return true;}
    const ip=req.socket.remoteAddress;const limit=attempts.get(ip)||{start:now,count:0};limit.count++;attempts.set(ip,limit);
    if(attempts.size>1000||limit.count>5){reply(res,429,{error:'Try again later'});return true;}
    const body=await jsonBody(req);const role=body.role==='moderator'?'moderator':'owner';
    if(!verify(body.password,role==='owner'?ownerHash:moderatorHash)){reply(res,401,{error:'Invalid credentials'});return true;}
    if(sessions.size>=100){reply(res,503,{error:'Session capacity reached'});return true;}
    if(token)sessions.delete(token);const id=crypto.randomBytes(32).toString('hex');const csrf=crypto.randomBytes(32).toString('hex');
    sessions.set(id,{role,csrf,expires:now+8*3600000});
    res.setHeader('Set-Cookie',`birlikte_admin=${id}; Path=${cookiePath}; HttpOnly; SameSite=Strict; Max-Age=28800${secureCookie||origin.startsWith('https:')?'; Secure':''}`);
    reply(res,200,{role,csrf});return true;
   }
   if(!session){reply(res,401,{error:'Sign in required'});return true;}
   if(req.method==='GET'&&url.pathname==='/api/admin/session'){reply(res,200,{role:session.role,csrf:session.csrf,state:game.snapshot(),moderation:game.privateModeration(),requests:game.store?.listRequests(session.role,now)||[],configuration:session.role==='owner'&&management?management.read():null,archives:game.store?require('./archive.cjs').candidates(game.store):[]});return true;}
   if(req.method==='GET'&&url.pathname==='/api/admin/archive-preview'){
    if(!game.store){reply(res,503,{error:'Storage required'});return true;}
    const id=url.searchParams.get('sessionId')||game.store.session;
    const row=require('./archive.cjs').preparedArchive(game.store,id);
    if(!row){reply(res,404,{error:'Prepare archive first'});return true;}
    const gif=url.searchParams.get('asset')==='gif';if(gif&&!row.gif){reply(res,404,{error:'No timelapse'});return true;}res.writeHead(200,{'Content-Type':gif?'image/gif':'image/png','Cache-Control':'no-store'});res.end(Buffer.from(gif?row.gif:row.png));return true;
   }
   if(req.headers['x-csrf-token']!==session.csrf){reply(res,403,{error:'CSRF token rejected'});return true;}
   if(req.method==='POST'&&['/api/admin/archive-prepare','/api/admin/archive-review'].includes(url.pathname)){
    if(session.role!=='owner'){reply(res,403,{error:'Owner role required'});return true;}
    if(!game.store)throw Error('Storage required');const body=await jsonBody(req);const id=body.sessionId||game.store.session;
    const archive=require('./archive.cjs');
    if(url.pathname.endsWith('-review')&&body.decision==='approve'&&(body.reviewed!==true||!archive.preparedArchive(game.store,id)))throw Error('Review current artifacts first');
    reply(res,200,url.pathname.endsWith('-prepare')?{ok:true,metadata:await archive.prepareArchive(game.store,id)}:archive.reviewArchive(game,id,body.decision));return true;
   }
   if(req.method==='POST'&&['/api/admin/configuration-draft','/api/admin/configuration-activate'].includes(url.pathname)){
    if(session.role!=='owner'){reply(res,403,{error:'Owner role required'});return true;}
    if(!management){reply(res,503,{error:'Channel management unavailable'});return true;}
    const body=await jsonBody(req,32768);
    reply(res,200,url.pathname.endsWith('-draft')?management.save(body):management.activate(body));return true;
   }
   if(req.method==='POST'&&url.pathname==='/api/admin/requests'){if(!game.store)throw Error('Storage required');reply(res,200,game.store.reviewRequest(await jsonBody(req),session.role,now));return true;}
   if(req.method==='POST'&&url.pathname==='/api/admin/logout'){
    sessions.delete(token);res.setHeader('Set-Cookie',`birlikte_admin=; Path=${cookiePath}; HttpOnly; SameSite=Strict; Max-Age=0`);reply(res,200,{ok:true});return true;
   }
   if(req.method==='POST'&&url.pathname==='/api/admin/moderate'){
    const body=await jsonBody(req);if(['approve','reject'].includes(body.action)){reply(res,403,{error:'Use the archive review endpoint'});return true;}
    game.moderate(body,session.role);reply(res,200,{ok:true,moderation:game.privateModeration()});return true;
   }
   reply(res,404,{error:'Unknown admin operation'});return true;
  }catch{reply(res,400,{error:'Operation rejected. Check action and fields.'});return true;}
 };
}
module.exports={passwordHash,verify,adminHandler,jsonBody};
