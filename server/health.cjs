// Operational probes expose no accounts, paths, configuration or exception text.
function healthHandler(games){
 return (req,res,url)=>{
  if(!['/healthz','/readyz'].includes(url.pathname))return false;
  if(req.method!=='GET'){res.writeHead(405,{Allow:'GET'});res.end();return true}
  let ready=true;
  if(url.pathname==='/readyz')try{
   const list=games();if(!list.length)throw Error('No runtime');
   for(const game of list){
    if(!game.state?.season)throw Error('No season');
    if(game.store&&!game.store.db.prepare('SELECT id FROM sessions WHERE id=?').get(game.store.session))throw Error('No session');
   }
  }catch{ready=false}
  res.writeHead(ready?200:503,{'Content-Type':'application/json','Cache-Control':'no-store'});
  res.end(JSON.stringify({status:ready?'ok':'unavailable'}));return true;
 };
}
// Async HTTP callbacks otherwise turn rejected promises into process failures.
function safeHandler(handler){return async(req,res)=>{
 try{await handler(req,res)}catch{
  console.error('HTTP request failed');
  if(res.headersSent)res.destroy();else{res.writeHead(500,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({error:'Unavailable'}))}
 }
}}
module.exports={healthHandler,safeHandler};
