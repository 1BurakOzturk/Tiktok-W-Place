const {TikTokLiveConnection,WebcastEvent,ControlEvent}=require('tiktok-live-connector');
function normalizeEvent(type,data){
 if(!data||!['chat','gift','follow'].includes(type))return null;
 const userId=data.user?.id??data.user?.userId;let id=data.common?.msgId??data.msgId;
 // Never invent identifiers: identity-less packets cannot be deduplicated safely.
 if(!userId||!id||String(userId).length>128||String(id).length>160)return null;
 const streak=type==='gift'&&Number(data.gift?.type??data.giftType)===1;
 if(streak&&Number(data.repeatEnd)!==1)return null;
 if(streak&&data.groupId&&String(data.groupId)!=='0')id='gift-group:'+require('node:crypto').createHash('sha256').update(JSON.stringify([String(userId),String(data.giftId),String(data.groupId)])).digest('hex');
 const rawTime=Number(data.common?.createTime);const createdAt=rawTime>0?(rawTime<1e12?rawTime*1000:rawTime):null;
 return {type,id:String(id),userId:String(userId),text:typeof data.content==='string'?data.content:typeof data.comment==='string'?data.comment:'',...(Number.isSafeInteger(createdAt)?{createdAt}:{})};
}
function connectTikTok(game,username,options={}){
 if(typeof username!=='string')throw Error('Invalid TIKTOK_USERNAME');
 const clean=username.replace(/^@/,'');if(!/^[a-zA-Z0-9._]{2,24}$/.test(clean))throw Error('Invalid TIKTOK_USERNAME');
 const {factory=(name,config)=>new TikTokLiveConnection(name,config),setTimer=setTimeout,clearTimer=clearTimeout,clock=Date.now,random=Math.random,maxRetries=5,baseDelayMs=1000,maxDelayMs=30000,connectTimeoutMs=20000,stableMs=30000,maxEventAgeMs=120000}=options;
 for(const value of [maxRetries,baseDelayMs,maxDelayMs,connectTimeoutMs,stableMs,maxEventAgeMs])if(!Number.isSafeInteger(value)||value<0)throw Error('Invalid connector setting');
 if(baseDelayMs<1||maxDelayMs<baseDelayMs||connectTimeoutMs<1)throw Error('Invalid connector timing');
 let stopped=false,active=null,retryTimer=null,timeoutTimer=null,failures=0,connectedAt=null;
 let resolveReady;const ready=new Promise(resolve=>{resolveReady=resolve});
 const metrics={received:0,accepted:0,rejected:0,duplicates:0};
 function status(value,code=null,nextRetryAt=null){
  const info={provider:'unofficial',failures,retriesRemaining:Math.max(0,maxRetries-failures),nextRetryAt,lastErrorCode:code,events:{...metrics}};
  try{game.status(value,'tiktok',clean,info);return true;}catch{
   stopped=true;if(retryTimer!==null){clearTimer(retryTimer);retryTimer=null;}retire();
   Object.assign(game.state,{status:'error',source:'tiktok',username:clean,connection:{...info,lastErrorCode:'storage-error'}});
   game.emit('change',game.snapshot());resolveReady();return false;
  }
 }
 function release(connection){try{Promise.resolve(connection.disconnect()).catch(()=>{})}catch{}}
 function retire(){
  const current=active;active=null;connectedAt=null;
  if(timeoutTimer!==null){clearTimer(timeoutTimer);timeoutTimer=null;}
  if(!current)return;
  for(const [event,listener] of current.listeners)current.connection.off(event,listener);
  // Retired providers may emit a late EventEmitter error while disconnecting.
  current.connection.on(ControlEvent.ERROR,()=>{});
  release(current.connection);
 }
 function fail(current,code,terminal=false){
  if(stopped||active!==current)return;
  if(connectedAt!==null&&clock()-connectedAt>=stableMs)failures=0;
  retire();resolveReady();
  if(terminal||failures>=maxRetries){stopped=true;status('error',terminal?code:'retry-limit');return;}
  const delay=Math.min(maxDelayMs,Math.round(baseDelayMs*2**failures*(0.8+Math.min(1,Math.max(0,random()))*.4)));
  failures++;if(!status('reconnecting',code,clock()+delay))return;
  retryTimer=setTimer(()=>{retryTimer=null;attempt()},delay);retryTimer?.unref?.();
 }
 function errorCode(error){const code=Number(error?.response?.status??error?.statusCode??error?.status);return [401,403].includes(code)?'access-denied':'connection-failed'}
 async function attempt(){
  if(stopped)return;
  if(!status('connecting'))return;
  let current;
  try{
   current={connection:factory(clean,{processInitialData:false}),listeners:[]};active=current;
   const on=(event,listener)=>{current.listeners.push([event,listener]);current.connection.on(event,listener)};
   for(const [type,event] of [['chat',WebcastEvent.CHAT],['gift',WebcastEvent.GIFT],['follow',WebcastEvent.FOLLOW]]){
    on(event,data=>{
     if(stopped||active!==current)return;metrics.received++;
     const normalized=normalizeEvent(type,data);if(!normalized||(normalized.createdAt&&(clock()-normalized.createdAt>maxEventAgeMs||normalized.createdAt-clock()>30000))){metrics.rejected++;return;}
     try{const result=game.ingest(normalized);if(result.accepted)metrics.accepted++;else if(result.reason==='duplicate')metrics.duplicates++;else metrics.rejected++;}
     catch{fail(current,'storage-error',true);}
    });
   }
   on(ControlEvent.DISCONNECTED,()=>fail(current,'disconnected'));
   on(ControlEvent.ERROR,error=>{const code=errorCode(error);fail(current,code,code==='access-denied')});
   on(WebcastEvent.STREAM_END,()=>fail(current,'stream-ended'));
   timeoutTimer=setTimer(()=>fail(current,'timeout'),connectTimeoutMs);timeoutTimer?.unref?.();
   await current.connection.connect();
   if(stopped||active!==current){release(current.connection);return;}
   if(timeoutTimer!==null){clearTimer(timeoutTimer);timeoutTimer=null;}
   connectedAt=clock();status('connected');resolveReady();
  }catch(error){
   if(!current){current={connection:{off(){},on(){},disconnect(){}},listeners:[]};active=current;}
   const code=errorCode(error);fail(current,code,code==='access-denied');
  }
 }
 const controller={ready,metrics:()=>({...metrics}),disconnect(){
  if(stopped&&active===null)return;stopped=true;
  if(retryTimer!==null){clearTimer(retryTimer);retryTimer=null;}
  retire();status('disabled','stopped');resolveReady();
 }};
 // Connection work is asynchronous; the controller exists before the first result.
 void attempt();return controller;
}
module.exports={connectTikTok,normalizeEvent};
