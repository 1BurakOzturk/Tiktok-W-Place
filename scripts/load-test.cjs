// Local synthetic load only. No public write route or TikTok connection is opened.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
if(process.argv[2]==='--worker'){
 const {GameStore}=require('../server/store.cjs'),{Game}=require('../server/game.cjs'),{createServer}=require('../server/index.cjs');
 const {parseCommand}=require('../commands.js');
 const store=new GameStore(process.argv[3],{session:'load-test'}),game=new Game({store,mode:process.argv[4]}),server=createServer(game,{ownerHash:'',moderatorHash:''});
 const lag=require('node:perf_hooks').monitorEventLoopDelay({resolution:20});lag.enable();
 const sample=()=>{const usage=process.memoryUsage(),cpu=process.cpuUsage(),loopDelay=lag.count?{p99Ms:lag.percentile(99)/1e6,maxMs:lag.max/1e6,resolutionMs:20}:null;lag.reset();return {memory:usage.rss,usage,cpu,loopDelay}};
 const memory=setInterval(()=>process.send?.(sample()),10000);memory.unref();
 process.on('message',message=>{
  if(message.event){try{
   const command=game.mode==='canvas'?parseCommand(message.event.text):null;
   const before=command?.action==='paint'?game.state.pixels[`${command.x},${command.y}`]:undefined;
   const result=game.ingest(message.event),paintChanged=result.accepted&&result.command?.action==='paint'&&before!==result.command.color;
   process.send({ack:message.seq,accepted:result.accepted,paintChanged});
  }catch{process.send({failure:'ingest-failed'})}}
  if(message.stop){clearInterval(memory);lag.disable();server.closeAllConnections();server.close(()=>{store.close();process.disconnect()})}
 });
 process.on('disconnect',()=>process.exit());server.listen(0,'127.0.0.1',()=>process.send({port:server.address().port,...sample()}));
}else main().catch(error=>{console.error(error.message);process.exitCode=1});
async function main(){
 const {fork}=require('node:child_process'),{apply}=require('../live-state.js');
 const seconds=Number(process.argv[2]||1800),viewers=Number(process.argv[3]||100),rate=Number(process.argv[4]||20),mode=process.argv[5]||'arena';
 if(!Number.isInteger(seconds)||seconds<1||seconds>86400||!Number.isInteger(viewers)||viewers<1||viewers>100||!Number.isInteger(rate)||rate<1||rate>100||!['arena','canvas'].includes(mode))throw Error('Usage: node scripts/load-test.cjs SECONDS(1..86400) VIEWERS(1..100) EVENTS_PER_SEC(1..100) arena|canvas');
 fs.mkdirSync(path.resolve('.runtime'),{recursive:true});const dir=fs.mkdtempSync(path.resolve('.runtime/load-'));console.log('Load artifacts: '+dir);
 const child=fork(__filename,['--worker',path.join(dir,'load.sqlite'),mode],{stdio:['ignore','inherit','inherit','ipc']});
 let failure=null,sent=0,accepted=0,changedPaintActions=0,received=0,receivedBodyBytes=0,peakRss=0,start=0,unexpectedExit=false;
 const streams=[],pending=new Map(),histogram=new Uint32Array(10002),memory=[];
 const fail=reason=>{failure??=reason};
 child.on('error',()=>fail('worker-error'));child.on('exit',()=>{unexpectedExit=true;if(sent<seconds*rate||pending.size)fail('worker-exited')});
 child.on('message',message=>{
  if(message.failure)fail(message.failure);
  if(message.ack){if(message.accepted)accepted++;else fail('event-rejected')}
  if(message.paintChanged)changedPaintActions++;
  if(message.memory){peakRss=Math.max(peakRss,message.memory);memory.push({elapsedMs:start?Date.now()-start:0,rss:message.memory,usage:message.usage,cpu:message.cpu,loopDelay:message.loopDelay})}
 });
 const startedAt=new Date().toISOString();let progressTimer,producer;
 const snapshot=()=>({startedAt,mode,workload:mode==='canvas'?'alternating-canvas-passes':'single-target-arena',seconds,viewers,eventsPerSecond:rate,sent,accepted,changedPaintActions,received,receivedBodyBytes,expectedDeliveries:sent*viewers,pending:pending.size,peakWorkerRssBytes:peakRss,memorySamples:memory,failure});
 const save=(name,value)=>{const destination=path.join(dir,name);fs.writeFileSync(destination+'.tmp',JSON.stringify(value,null,2));fs.renameSync(destination+'.tmp',destination)};
 try{
  const port=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Worker startup timeout')),10000);child.on('message',m=>{if(m.port){clearTimeout(timer);resolve(m.port)}});child.once('error',reject)});
  const base='http://127.0.0.1:'+port;
  async function connect(){return new Promise((resolve,reject)=>{
   let buffer='',last=0,initialized=false,current=null;
   const req=http.get(base+'/api/events?patch=1',res=>{
    if(res.statusCode!==200){res.resume();return reject(Error('SSE refused'))}
    res.setEncoding('utf8');res.on('data',chunk=>{
     receivedBodyBytes+=Buffer.byteLength(chunk);buffer+=chunk;if(buffer.length>2e6){fail('client-buffer-limit');req.destroy();return}
     let at;while((at=buffer.indexOf('\n\n'))!==-1){const frame=buffer.slice(0,at);buffer=buffer.slice(at+2);if(!frame.startsWith('data: '))continue;
      let state;try{state=apply(current,JSON.parse(frame.slice(6)));current=state}catch{fail('invalid-frame');continue}
      const seq=state.contentVersion||0;if(!initialized){initialized=true;last=seq;resolve();continue}
      if(seq===last)continue;if(seq!==last+1)fail('missed-or-reordered-update');last=seq;
      const item=pending.get(seq);if(!item){fail('unexpected-update');continue}
      const delay=Date.now()-item.at;histogram[Math.min(10001,Math.max(0,delay))]++;received++;
      if(--item.remaining===0)pending.delete(seq);
     }
    });res.on('end',()=>{if(!req.destroyed)fail('unexpected-stream-end')});res.on('error',()=>fail('stream-error'));
   });streams.push(req);req.on('error',reject);req.setTimeout(20000,()=>{fail('stream-timeout');req.destroy()});
  })}
  await Promise.all(Array.from({length:viewers},connect));start=Date.now();
  progressTimer=setInterval(()=>save('progress.json',snapshot()),10000);
  await new Promise(resolve=>{
   producer=setInterval(()=>{
    if(failure||unexpectedExit){clearInterval(producer);return resolve()}
    if(pending.size>2000){fail('event-backlog-limit');clearInterval(producer);return resolve()}
    const seq=++sent;pending.set(seq,{at:Date.now(),remaining:viewers});
    const pass=Math.floor((seq-1)/(64*48));
    const text=mode==='arena'?'!vote tr':`!paint ${seq%64} ${Math.floor(seq/64)%48} ${(seq+pass)%2?'red':'blue'}`;
    child.send({seq,event:{type:'chat',id:'load-'+seq,userId:'load-viewer-'+seq,text}},error=>{if(error)fail('worker-send-failed')});
    if(sent===seconds*rate){clearInterval(producer);resolve()}
   },1000/rate);
  });
  const deadline=Date.now()+10000;while(!failure&&(pending.size||accepted<sent)&&Date.now()<deadline)await new Promise(r=>setTimeout(r,25));
  if(pending.size||accepted!==sent)fail('incomplete-delivery');
  if(received!==sent*viewers)fail('delivery-count-mismatch');
  if(mode==='canvas'&&changedPaintActions!==accepted)fail('non-changing-paint-workload');
  const percentile=p=>{const threshold=Math.ceil(received*p);let count=0;for(let i=0;i<histogram.length;i++){count+=histogram[i];if(count>=threshold)return i}return null};
  const p95=received?percentile(.95):null;if(p95===null||p95>1000)fail('p95-over-1000ms');
  const elapsedMs=Date.now()-start,achievedEventsPerSecond=sent/(elapsedMs/1000);
  if(seconds>=60&&achievedEventsPerSecond<rate*.95)fail('producer-below-95-percent-target-rate');
  const report={...snapshot(),elapsedMs,achievedEventsPerSecond,p50Ms:received?percentile(.5):null,p95Ms:p95,p99Ms:received?percentile(.99):null,latencyIncludes:'parent submission + IPC + SQLite commit + SSE delivery to local HTTP clients',overflowBucketMs:10001,passed:!failure};
  save('report.json',report);console.log(JSON.stringify(report));if(failure)process.exitCode=1;
 }catch(error){fail(error.message);save('report.json',{...snapshot(),passed:false});throw error}
 finally{
  clearInterval(progressTimer);clearInterval(producer);for(const req of streams)req.destroy();
  if(child.connected)child.send({stop:true},()=>{});
  const killTimer=setTimeout(()=>child.kill('SIGKILL'),5000);killTimer.unref();child.once('exit',()=>clearTimeout(killTimer));
 }
}
