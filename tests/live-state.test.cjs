const {test}=require('node:test'),assert=require('node:assert/strict');
const {encode,apply}=require('../live-state.js'),{Game}=require('../server/game.cjs'),{GameStore}=require('../server/store.cjs'),{createServer}=require('../server/index.cjs');
const wire=value=>JSON.parse(JSON.stringify(value));
for(const mode of ['arena','canvas'])test(`patch frames reconstruct ${mode} actions, moderation and round/season boundaries`,()=>{
 const store=new GameStore(':memory:');let now=0;const game=new Game({store,mode,clock:()=>now,rules:{seasonMs:2000,roundMs:1000,cooldownMs:1}});let previous=game.snapshot(),received=apply(null,wire(previous)),count=0;
 game.on('change',next=>{const frame=wire(encode(previous,next));received=apply(received,frame);assert.deepEqual(received,wire(next));assert.ok(!JSON.stringify(frame).includes('private-viewer'));previous=next;count++});
 game.status('simulating','simulation','fixture');game.ingest({type:'chat',id:'a',userId:'a',text:mode==='arena'?'!vote tr':'!paint 2 3 red'});
 if(mode==='canvas')game.moderate({action:'undo',eventId:'chat:a'},'owner');
 game.moderate({action:'ban',userId:'private-viewer'},'owner');game.moderate({action:'pause'},'owner');game.moderate({action:'resume'},'owner');
 now=1000;game.tick();game.ingest({type:'chat',id:'b',userId:'b',text:mode==='arena'?'!vote br':'!paint 4 5 blue'});now=2000;game.tick();assert.equal(received.season.status,'closed');assert.ok(count>=8);store.close();
});
test('one-pixel updates avoid retransmitting a populated canvas',()=>{
 const game=new Game({mode:'canvas'});for(let y=0;y<48;y++)for(let x=0;x<64;x++)game.state.pixels[`${x},${y}`]='blue';const before=game.snapshot();game.state.pixels['2,3']='red';game.publish();const next=game.snapshot(),frame=wire(encode(before,next));
 assert.deepEqual(frame.pixels,{set:{'2,3':'red'},remove:[]});assert.ok(JSON.stringify(frame).length<JSON.stringify(next).length*.1);assert.deepEqual(apply(wire(before),frame),wire(next));
});
test('missing, stale and malformed patches require resynchronization without partial pixel mutation',()=>{
 const game=new Game({mode:'canvas'}),before=wire(game.snapshot());game.state.pixels['1,1']='red';game.publish();const frame=wire(encode(before,game.snapshot()));
 assert.throws(()=>apply(null,frame),/resynchronization/);assert.throws(()=>apply({...before,revision:9},frame),/resynchronization/);
 const malformed=wire(frame);malformed.pixels.set['99,99']='red';assert.throws(()=>apply(before,malformed),/Invalid/);assert.deepEqual(before.pixels,{});
 const polluted=wire(frame);polluted.changes=JSON.parse('{"__proto__":{"polluted":true}}');assert.throws(()=>apply(before,polluted),/Invalid/);assert.equal({}.polluted,undefined);
});
async function stream(t,base,query=''){
 const controller=new AbortController();t.after(()=>controller.abort());const response=await fetch(base+'/api/events'+query,{signal:controller.signal});assert.equal(response.status,200);const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='';
 return async()=>{while(true){const at=buffer.indexOf('\n\n');if(at>=0){const text=buffer.slice(0,at);buffer=buffer.slice(at+2);if(text.startsWith('data: '))return JSON.parse(text.slice(6));continue}const chunk=await reader.read();if(chunk.done)throw Error('Stream ended');buffer+=decoder.decode(chunk.value,{stream:true})}};
}
test('HTTP negotiation preserves legacy snapshots and reconnects patch clients from complete state',async t=>{
 const game=new Game({mode:'canvas'}),server=createServer(game);await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r))});const base='http://127.0.0.1:'+server.address().port;
 const legacy=await stream(t,base),patch=await stream(t,base,'?patch=1');assert.equal((await legacy()).type,undefined);let state=apply(null,await patch());
 game.ingest({type:'chat',id:'p',userId:'p',text:'!paint 2 3 red'});const full=await legacy(),delta=await patch();assert.equal(delta.type,'state-patch');assert.equal(full.pixels['2,3'],'red');state=apply(state,delta);assert.deepEqual(state,full);
 const reconnect=await stream(t,base,'?patch=1');const initial=await reconnect();assert.equal(initial.type,undefined);assert.deepEqual(initial.pixels,full.pixels);
 game.ingest({type:'chat',id:'q',userId:'q',text:'!paint 3 3 blue'});const next=await reconnect();assert.equal(next.baseRevision,initial.revision);assert.equal(apply(initial,next).pixels['3,3'],'blue');
});
