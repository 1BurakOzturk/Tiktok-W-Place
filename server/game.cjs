const {EventEmitter}=require('node:events');
const {parseCommand}=require('../commands.js');
class Game extends EventEmitter {
 constructor({mode='arena',cooldown=60000,clock=Date.now}={}){
  super();if(!['arena','canvas'].includes(mode))throw Error('Invalid GAME_MODE');
  this.mode=mode;this.cooldown=cooldown;this.clock=clock;this.seen=new Map();this.last=new Map();
  this.state={mode,status:'disabled',source:'none',username:null,scores:{tr:0,br:0,us:0,id:0,jp:0,de:0},pixels:{},giftEvents:0,followEvents:0,recent:[],revision:0};
 }
 snapshot(){return structuredClone(this.state)}
 status(status,source,username=null){Object.assign(this.state,{status,source,username});this.publish()}
 publish(){this.state.revision++;this.emit('change',this.snapshot())}
 ingest(event){
  if(!event||!event.id||!event.userId||!['chat','gift','follow'].includes(event.type))return {accepted:false,reason:'invalid-event'};
  const now=this.clock();for(const [id,time] of this.seen)if(now-time>3600000)this.seen.delete(id);
  for(const [id,time] of this.last)if(now-time>=this.cooldown)this.last.delete(id);
  const key=event.type+':'+event.id;if(this.seen.has(key))return {accepted:false,reason:'duplicate'};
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
  this.state.recent.unshift(command);this.state.recent=this.state.recent.slice(0,10);this.publish();return {accepted:true,command};
 }
}
module.exports={Game};
