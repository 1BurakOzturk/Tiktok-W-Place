const {EventEmitter}=require('node:events');
const {parseCommand}=require('../commands.js');
const {rulesFor,roundAwards}=require('./rules.cjs');
const {getTheme,optionAliases}=require('./themes.cjs');
class Game extends EventEmitter {
 constructor({mode='arena',cooldown,clock=Date.now,rules={},startsAt,store,theme='flags'}={}){
  super();if(!['arena','canvas'].includes(mode))throw Error('Invalid GAME_MODE');
  this.rules=rulesFor({...rules,...(cooldown===undefined?{}:{cooldownMs:cooldown})});
  this.mode=mode;this.cooldown=this.rules.cooldownMs;this.clock=clock;
  this.startsAt=startsAt??clock();
  if(!Number.isSafeInteger(this.startsAt))throw Error('Invalid season start');this.seen=new Map();this.last=new Map();
  this.state={rules:this.rules,season:{startsAt:this.startsAt,endsAt:this.startsAt+this.rules.seasonMs,status:'open'},round:{number:1,endsAt:Math.min(this.startsAt+this.rules.roundMs,this.startsAt+this.rules.seasonMs)},seasonPoints:{tr:0,br:0,us:0,id:0,jp:0,de:0},roundsCompleted:0,mode,status:'disabled',source:'none',username:null,scores:{tr:0,br:0,us:0,id:0,jp:0,de:0},pixels:{},giftEvents:0,followEvents:0,recent:[],revision:0};
  this.theme=getTheme(theme);this.state.contentVersion=0;this.state.theme=this.theme;
  this.state.scores=Object.fromEntries(this.theme.options.map(o=>[o.id,0]));this.state.seasonPoints={...this.state.scores};
  this.state.moderation={paused:false,blockedUsers:[],locks:[],review:'pending'};
  this.store=store;
  if(store)store.transact(payload=>{if(payload){if(payload.state.mode!==mode)throw Error('Stored mode differs from GAME_MODE; choose another session');this.restore(payload)}return {payload:this.export(),value:null}});
 }
 export(){return structuredClone({version:1,state:this.state,last:[...this.last],startsAt:this.startsAt})}
 restore(payload){
  if(payload.version!==1||!payload.state?.season||!Array.isArray(payload.last))throw Error('Invalid saved session');
  const transport={status:this.state.status,source:this.state.source,username:this.state.username,connection:this.state.connection,channel:this.state.channel};
  this.state=structuredClone(payload.state);this.state.moderation??={paused:false,blockedUsers:[],locks:[],review:'pending'};Object.assign(this.state,transport);
  this.theme=getTheme(this.state.theme||'flags');this.state.theme=this.theme;
  this.rules=rulesFor(this.state.rules);this.state.rules=this.rules;this.mode=this.state.mode;this.cooldown=this.rules.cooldownMs;this.startsAt=payload.startsAt;this.last=new Map(payload.last);
 }
 atomic(operation){
  if(!this.store)return operation();
  const before=this.export();let changed=false;
  try{
   const value=this.store.transact(payload=>{
    if(payload)this.restore(payload);
    const revision=this.state.revision;this.deferPublish=true;
    const value=operation();changed=this.state.revision!==revision;
    return {payload:this.export(),value};
   });
   this.deferPublish=false;if(changed)this.emit('change',this.snapshot());return value;
  }catch(error){this.deferPublish=false;this.restore(before);throw error;}
 }
 snapshot(){const state={...this.state,moderation:{paused:this.state.moderation.paused,locks:this.state.moderation.locks,review:this.state.moderation.review}};delete state.configurationDraft;return structuredClone({...state,persistence:{enabled:Boolean(this.store)},serverTime:this.clock()})}
 privateModeration(){return structuredClone({...this.state.moderation,...(this.store?.privateHistory()||{actions:[],audit:[]})})}
 moderate(input,actor){
  if(!['owner','moderator'].includes(actor))throw Error('Unauthorized');
  return this.atomic(()=>{
   const m=this.state.moderation;
   const user=typeof input.userId==='string'?input.userId.trim():'';
   if(['ban','unban'].includes(input.action)&&(!user||user.length>128))throw Error('Invalid user');
   const clean={action:input.action};
   switch(input.action){
    case 'pause':m.paused=true;break;
    case 'resume':m.paused=false;break;
    case 'ban':if(!m.blockedUsers.includes(user))m.blockedUsers.push(user);clean.userId=user;break;
    case 'unban':m.blockedUsers=m.blockedUsers.filter(id=>id!==user);clean.userId=user;break;
    case 'lock':{
     const {x1,y1,x2,y2}=input;
     if(![x1,y1,x2,y2].every(Number.isInteger)||x1<0||y1<0||x2>63||y2>47||x1>x2||y1>y2||m.locks.length>=100)throw Error('Invalid region');
     const lock={id:require('node:crypto').randomUUID(),x1,y1,x2,y2};m.locks.push(lock);Object.assign(clean,lock);break;
    }
    case 'unlock':if(!m.locks.some(l=>l.id===input.lockId))throw Error('Unknown lock');m.locks=m.locks.filter(l=>l.id!==input.lockId);clean.lockId=input.lockId;break;
    case 'undo':{
     if(!this.store||typeof input.eventId!=='string')throw Error('Persistent history required');
     const p=this.store.undoPaint(input.eventId),key=`${p.x},${p.y}`;
     if(p.color)this.state.pixels[key]=p.color;else delete this.state.pixels[key];this.state.contentVersion=(this.state.contentVersion||0)+1;clean.eventId=input.eventId;m.review='pending';break;
    }
    case 'approve':case 'reject':if(actor!=='owner'||this.state.season.status!=='closed')throw Error('Closed season and owner required');m.review=input.action==='approve'?'approved':'rejected';break;
    default:throw Error('Unknown moderation action');
   }
   if(this.store)this.store.audit(actor,this.clock(),clean);
   this.publish();return {ok:true};
  });
 }
 advance(now=this.clock()){
  if(now<this.startsAt||this.state.season.status==='closed')return false;
  let changed=false;
  while(now>=this.state.round.endsAt){
   changed=true;
   if(this.mode==='arena')for(const [id,points] of Object.entries(roundAwards(this.state.scores,this.rules.roundPoints)))this.state.seasonPoints[id]+=points;
   this.state.roundsCompleted++;
   if(this.state.round.endsAt>=this.state.season.endsAt){this.state.season.status='closed';this.state.season.creator=this.state.season.creator??this.state.username;break;}
   this.state.scores=Object.fromEntries(Object.keys(this.state.scores).map(id=>[id,0]));
   this.state.round={number:this.state.round.number+1,endsAt:Math.min(this.state.round.endsAt+this.rules.roundMs,this.state.season.endsAt)};
  }
  return changed;
 }
 tick(){return this.atomic(()=>{if(this.advance())this.publish()})}
 status(status,source,username=null,connection=null){return this.atomic(()=>{Object.assign(this.state,{status,source,username,connection});if(username&&!this.state.season.creator)this.state.season.creator=username;this.publish()})}
 publish(){this.state.revision++;if(!this.deferPublish)this.emit('change',this.snapshot())}
 ingest(event){return this.atomic(()=>this.ingestEvent(event))}
 ingestEvent(event){
  if(!event||!event.id||!event.userId||!['chat','gift','follow'].includes(event.type))return {accepted:false,reason:'invalid-event'};
  const now=this.clock();if(this.advance(now))this.publish();
  if(now<this.startsAt)return {accepted:false,reason:'season-not-started'};
  if(this.state.season.status==='closed')return {accepted:false,reason:'season-closed'};
  for(const [id,time] of this.seen)if(now-time>3600000)this.seen.delete(id);
  for(const [id,time] of this.last)if(now-time>=this.cooldown)this.last.delete(id);
  const key=event.type+':'+event.id;if(this.store?this.store.hasEvent(key):this.seen.has(key))return {accepted:false,reason:'duplicate'};
  if(this.store)this.store.markEvent(key,now);
  this.seen.set(key,now);if(this.seen.size>100000)this.seen.delete(this.seen.keys().next().value);
  if(this.state.moderation.paused)return {accepted:false,reason:'paused'};
  if(this.state.moderation.blockedUsers.includes(String(event.userId)))return {accepted:false,reason:'blocked-user'};
  if(event.type!=='chat'){
   // Only completed gift streaks enter here. Gifts/follows never mint votes.
   this.state[event.type==='gift'?'giftEvents':'followEvents']++;this.publish();return {accepted:true};
  }
  const command=parseCommand(event.text,{targets:optionAliases(this.theme)});if(!command)return {accepted:false,reason:'invalid-command'};
  if(command.action==='downvote')return {accepted:false,reason:'downvotes-disabled'};
  if((this.mode==='arena'&&command.action!=='vote')||(this.mode==='canvas'&&command.action!=='paint'))return {accepted:false,reason:'wrong-mode'};
  if(command.action==='paint'&&this.state.moderation.locks.some(l=>command.x>=l.x1&&command.x<=l.x2&&command.y>=l.y1&&command.y<=l.y2))return {accepted:false,reason:'locked-region'};
  if(this.last.has(event.userId))return {accepted:false,reason:'cooldown',retryAfterMs:this.cooldown-(now-this.last.get(event.userId))};
  this.last.set(event.userId,now);
  if(command.action==='vote')this.state.scores[command.target]++;
  else this.state.pixels[`${command.x},${command.y}`]=command.color;
  // Expose only game actions, never raw comments, user IDs or gift payloads.
  if(this.store)this.store.action(key,now,command);
  this.state.contentVersion=(this.state.contentVersion||0)+1;
  this.state.recent.unshift(command);this.state.recent=this.state.recent.slice(0,10);this.publish();return {accepted:true,command};
 }
}
module.exports={Game};
