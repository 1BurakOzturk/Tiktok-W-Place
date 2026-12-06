const {EventEmitter}=require('node:events');
const {parseCommand}=require('../commands.js');
const {rulesFor,roundAwards}=require('./rules.cjs');
class Game extends EventEmitter {
 constructor({mode='arena',cooldown,clock=Date.now,rules={},startsAt,store}={}){
  super();if(!['arena','canvas'].includes(mode))throw Error('Invalid GAME_MODE');
  this.rules=rulesFor({...rules,...(cooldown===undefined?{}:{cooldownMs:cooldown})});
  this.mode=mode;this.cooldown=this.rules.cooldownMs;this.clock=clock;
  this.startsAt=startsAt??clock();
  if(!Number.isSafeInteger(this.startsAt))throw Error('Invalid season start');this.seen=new Map();this.last=new Map();
  this.state={rules:this.rules,season:{startsAt:this.startsAt,endsAt:this.startsAt+this.rules.seasonMs,status:'open'},round:{number:1,endsAt:Math.min(this.startsAt+this.rules.roundMs,this.startsAt+this.rules.seasonMs)},seasonPoints:{tr:0,br:0,us:0,id:0,jp:0,de:0},roundsCompleted:0,mode,status:'disabled',source:'none',username:null,scores:{tr:0,br:0,us:0,id:0,jp:0,de:0},pixels:{},giftEvents:0,followEvents:0,recent:[],revision:0};
  this.store=store;
  if(store)store.transact(payload=>{if(payload){if(payload.state.mode!==mode)throw Error('Stored mode differs from GAME_MODE; choose another session');this.restore(payload)}return {payload:this.export(),value:null}});
 }
 export(){return structuredClone({version:1,state:this.state,last:[...this.last],startsAt:this.startsAt})}
 restore(payload){
  if(payload.version!==1||!payload.state?.season||!Array.isArray(payload.last))throw Error('Invalid saved session');
  const transport={status:this.state.status,source:this.state.source,username:this.state.username};
  this.state=structuredClone(payload.state);Object.assign(this.state,transport);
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
 snapshot(){return structuredClone({...this.state,persistence:{enabled:Boolean(this.store)},serverTime:this.clock()})}
 advance(now=this.clock()){
  if(now<this.startsAt||this.state.season.status==='closed')return false;
  let changed=false;
  while(now>=this.state.round.endsAt){
   changed=true;
   if(this.mode==='arena')for(const [id,points] of Object.entries(roundAwards(this.state.scores,this.rules.roundPoints)))this.state.seasonPoints[id]+=points;
   this.state.roundsCompleted++;
   if(this.state.round.endsAt>=this.state.season.endsAt){this.state.season.status='closed';break;}
   this.state.scores=Object.fromEntries(Object.keys(this.state.scores).map(id=>[id,0]));
   this.state.round={number:this.state.round.number+1,endsAt:Math.min(this.state.round.endsAt+this.rules.roundMs,this.state.season.endsAt)};
  }
  return changed;
 }
 tick(){return this.atomic(()=>{if(this.advance())this.publish()})}
 status(status,source,username=null){return this.atomic(()=>{Object.assign(this.state,{status,source,username});this.publish()})}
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
  if(event.type!=='chat'){
   // Only completed gift streaks enter here. Gifts/follows never mint votes.
   this.state[event.type==='gift'?'giftEvents':'followEvents']++;this.publish();return {accepted:true};
  }
  const command=parseCommand(event.text);if(!command)return {accepted:false,reason:'invalid-command'};
  if(command.action==='downvote')return {accepted:false,reason:'downvotes-disabled'};
  if((this.mode==='arena'&&command.action!=='vote')||(this.mode==='canvas'&&command.action!=='paint'))return {accepted:false,reason:'wrong-mode'};
  if(this.last.has(event.userId))return {accepted:false,reason:'cooldown',retryAfterMs:this.cooldown-(now-this.last.get(event.userId))};
  this.last.set(event.userId,now);
  if(command.action==='vote')this.state.scores[command.target]++;
  else this.state.pixels[`${command.x},${command.y}`]=command.color;
  // Expose only game actions, never raw comments, user IDs or gift payloads.
  if(this.store)this.store.action(key,now,command);
  this.state.recent.unshift(command);this.state.recent=this.state.recent.slice(0,10);this.publish();return {accepted:true,command};
 }
}
module.exports={Game};
