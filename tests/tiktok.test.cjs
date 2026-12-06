const {test}=require('node:test');const assert=require('node:assert/strict');const {EventEmitter}=require('node:events');const {Game}=require('../server/game.cjs');const {GameStore}=require('../server/store.cjs');const {connectTikTok,normalizeEvent}=require('../server/tiktok.cjs');const {ControlEvent,WebcastEvent}=require('tiktok-live-connector');
function setup(results,extra={}){
 let now=0,next=0;const timers=new Map(),connections=[];const store=new GameStore(':memory:');const game=new Game({store,clock:()=>now});
 const factory=(name,config)=>{assert.equal(config.processInitialData,false);const c=new EventEmitter();c.disconnect=()=>{c.closed=true};c.connect=()=>{const result=results.shift();return result==='pending'?new Promise(resolve=>{c.complete=resolve}):result instanceof Error?Promise.reject(result):Promise.resolve({})};connections.push(c);return c};
 const controller=connectTikTok(game,'@fixture_account',{factory,clock:()=>now,random:()=>.5,setTimer:(fn,delay)=>{const id=++next;timers.set(id,{fn,delay});return id},clearTimer:id=>timers.delete(id),...extra});
 return {game,store,controller,connections,timers,now:value=>{now=value},async run(){const [id,timer]=[...timers].sort((a,b)=>a[1].delay-b[1].delay)[0];timers.delete(id);now+=timer.delay;timer.fn();await new Promise(r=>setImmediate(r));return timer.delay}};
}
const packet=id=>({user:{id:'u'},common:{msgId:id},content:'!vote tr'});
test('failure backs off, reconnects once, deduplicates replay and detaches retired events',async()=>{
 const s=setup([Error('network'),undefined]);await s.controller.ready;assert.equal(s.game.snapshot().status,'reconnecting');assert.equal(s.timers.size,1);assert.equal(await s.run(),1000);assert.equal(s.game.snapshot().status,'connected');
 s.connections[0].emit(WebcastEvent.CHAT,packet('retired'));assert.equal(s.game.snapshot().scores.tr,0);
 s.connections[1].emit(WebcastEvent.CHAT,packet('1'));s.connections[1].emit(WebcastEvent.CHAT,packet('1'));assert.equal(s.game.snapshot().scores.tr,1);assert.equal(s.controller.metrics().duplicates,1);
 s.connections[1].emit(ControlEvent.DISCONNECTED);s.connections[1].emit(ControlEvent.ERROR,Error('late'));assert.equal(s.timers.size,1);s.controller.disconnect();assert.equal(s.timers.size,0);s.store.close();
});
test('retry limit terminates instead of polling forever',async()=>{
 const s=setup([Error('a'),Error('b'),Error('c')],{maxRetries:2});await s.controller.ready;assert.equal(await s.run(),1000);assert.equal(await s.run(),2000);assert.equal(s.connections.length,3);assert.equal(s.timers.size,0);assert.equal(s.game.snapshot().connection.lastErrorCode,'retry-limit');s.controller.disconnect();s.store.close();
});
test('authorization denial does not retry or expose error payloads',async()=>{
 const error=Object.assign(Error('sensitive provider payload'),{statusCode:403});const s=setup([error]);await s.controller.ready;assert.equal(s.timers.size,0);assert.equal(s.game.snapshot().connection.lastErrorCode,'access-denied');assert.equal(JSON.stringify(s.game.snapshot()).includes('sensitive'),false);s.store.close();
});
test('connection timeout retires attempt and ignores its late success',async()=>{
 const s=setup(['pending',undefined],{connectTimeoutMs:100});assert.equal(await s.run(),100);await s.controller.ready;s.connections[0].complete();await new Promise(r=>setImmediate(r));assert.equal(s.game.snapshot().status,'reconnecting');await s.run();assert.equal(s.game.snapshot().status,'connected');s.controller.disconnect();s.store.close();
});
test('disconnect cancels pending connect, and disk failure disables ingest',async()=>{
 const s=setup(['pending']);s.controller.disconnect();await s.controller.ready;s.connections[0].complete();await new Promise(r=>setImmediate(r));assert.equal(s.game.snapshot().status,'disabled');assert.equal(s.timers.size,0);s.store.close();
 const d=setup([undefined]);await d.controller.ready;d.game.ingest=()=>{throw Error('storage')};d.connections[0].emit(WebcastEvent.CHAT,packet('1'));assert.equal(d.game.snapshot().connection.lastErrorCode,'storage-error');assert.equal(d.timers.size,0);d.store.close();
});
test('rapid flapping keeps backoff while a stable connection resets it',async()=>{
 const s=setup([undefined,undefined,undefined]);await s.controller.ready;s.connections[0].emit(ControlEvent.DISCONNECTED);assert.equal(await s.run(),1000);s.now(32000);s.connections[1].emit(ControlEvent.DISCONNECTED);assert.equal(await s.run(),1000);s.controller.disconnect();s.store.close();
});
test('identity-less and oversized provider packets are rejected',()=>{
 assert.equal(normalizeEvent('chat',null),null);assert.equal(normalizeEvent('unknown',packet('1')),null);assert.equal(normalizeEvent('chat',packet('x'.repeat(161))),null);assert.equal(normalizeEvent('chat',{content:'!vote tr'}),null);
});
test('known-old and implausible-future packets are dropped; grouped gift replay counts once',async()=>{
 const s=setup([undefined]);await s.controller.ready;s.now(1000000);
 s.connections[0].emit(WebcastEvent.CHAT,{...packet('old'),common:{msgId:'old',createTime:'1'}});s.connections[0].emit(WebcastEvent.CHAT,{...packet('future'),common:{msgId:'future',createTime:'9999999999'}});assert.equal(s.game.snapshot().scores.tr,0);
 for(const id of ['gift-1','gift-2'])s.connections[0].emit(WebcastEvent.GIFT,{user:{id:'gift-user'},common:{msgId:id},gift:{type:1},giftId:'rose',groupId:'group',repeatEnd:1});
 assert.equal(s.game.snapshot().giftEvents,1);assert.equal(s.controller.metrics().duplicates,1);assert.equal(s.controller.metrics().rejected,2);s.controller.disconnect();s.store.close();
});
test('loss of storage also stops status writes and cancels all retries',async()=>{
 const s=setup([undefined]);await s.controller.ready;s.game.status=()=>{throw Error('storage offline')};s.connections[0].emit(ControlEvent.DISCONNECTED);assert.equal(s.timers.size,0);assert.equal(s.game.snapshot().connection.lastErrorCode,'storage-error');assert.equal(s.game.snapshot().status,'error');s.store.close();
});
test('late successful provider is disconnected again and async disconnect rejection is contained',async()=>{
 const s=setup(['pending']);let releases=0;s.connections[0].disconnect=()=>{releases++;return Promise.reject(Error('late close'))};s.controller.disconnect();s.connections[0].complete();await new Promise(r=>setImmediate(r));assert.equal(releases,2);assert.equal(s.game.snapshot().status,'disabled');s.store.close();
});
