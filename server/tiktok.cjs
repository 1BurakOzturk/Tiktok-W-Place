const {TikTokLiveConnection,WebcastEvent,ControlEvent}=require('tiktok-live-connector');
function normalizeEvent(type,data){
 const userId=data.user?.id??data.user?.userId;
 const id=data.common?.msgId??data.msgId;
 // Fail closed rather than invent IDs and accidentally duplicate gift events.
 if(!userId||!id)return null;
 if(type==='gift'&&Number(data.gift?.type??data.giftType)===1&&!data.repeatEnd)return null;
 return {type,id:String(id),userId:String(userId),text:typeof data.content==='string'?data.content:typeof data.comment==='string'?data.comment:''};
}
async function connectTikTok(game,username){
 const clean=username.replace(/^@/,'');if(!/^[a-zA-Z0-9._]{2,24}$/.test(clean))throw Error('Invalid TIKTOK_USERNAME');
 const connection=new TikTokLiveConnection(clean,{processInitialData:false});
 for(const [type,event] of [['chat',WebcastEvent.CHAT],['gift',WebcastEvent.GIFT],['follow',WebcastEvent.FOLLOW]]){
  if(!event)continue;connection.on(event,data=>{const normalized=normalizeEvent(type,data);if(normalized)game.ingest(normalized)});
 }
 connection.on(ControlEvent.DISCONNECTED,()=>game.status('disconnected','tiktok',clean));
 connection.on(ControlEvent.ERROR,()=>game.status('error','tiktok',clean));
 game.status('connecting','tiktok',clean);
 try{await connection.connect();game.status('connected','tiktok',clean)}catch{game.status('error','tiktok',clean);console.error('TikTok connection failed. Check LIVE status, networking and connector requirements.');}
 return connection;
}
module.exports={connectTikTok,normalizeEvent};
