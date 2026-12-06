const {jsonBody}=require('./admin.cjs');
function requestHandler(game,{clock=Date.now}={}){
 const limits=new Map();
 return async(req,res,url)=>{
  if(!['/api/requests','/api/requests/status'].includes(url.pathname))return false;
  const reply=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
  if(req.method!=='POST'){reply(405,{error:'POST required'});return true;}
  try{if(!['http:','https:'].includes(new URL(req.headers.origin).protocol)||new URL(req.headers.origin).host!==req.headers.host){reply(403,{error:'Origin rejected'});return true;}}catch{reply(403,{error:'Origin required'});return true;}
  if(!game.store){reply(503,{error:'Request service unavailable'});return true;}
  const now=clock();for(const [key,item] of limits)if(now-item.start>=600000)limits.delete(key);
  const key=req.socket.remoteAddress+':'+url.pathname;const limit=limits.get(key)||{start:now,count:0};limit.count++;limits.set(key,limit);
  if(limit.count>(url.pathname.endsWith('/status')?30:3)||limits.size>2000){reply(429,{error:'Try again later'});return true;}
  try{
   const body=await jsonBody(req);
   if(url.pathname.endsWith('/status')){const status=game.store.requestStatus(body.receipt,now);reply(status?200:404,status||{error:'Unknown receipt'});return true;}
   if(!['content','privacy'].includes(body.type)||typeof body.description!=='string'||body.description.trim().length<10||body.description.length>2000||typeof body.subject!=='string'||body.subject.length>128||body.website)throw Error('Invalid request');
   const result=game.store.createRequest({type:body.type,description:body.description.trim(),subject:body.subject.trim()},now);reply(201,result);
  }catch{reply(400,{error:'Request rejected. Check fields or try later.'});}
  return true;
 };
}
module.exports={requestHandler};
