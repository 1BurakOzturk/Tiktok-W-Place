const {test}=require('node:test');const assert=require('node:assert/strict');
const {Game}=require('../server/game.cjs');const {rulesFor,roundAwards,visualScale}=require('../server/rules.cjs');
const vote=(id,target,userId=id)=>({id,type:'chat',userId,text:'!vote '+target});
test('rule configuration rejects unsupported/invalid settings',()=>{
 for(const r of [{roundMs:0},{seasonMs:1,roundMs:2},{cooldownMs:NaN},{downvotes:true},{roundPoints:[1]}])assert.throws(()=>rulesFor(r));
 assert.equal(rulesFor().seasonMs,604800000);
});
test('tied places share points, zero scores receive none',()=>{
 assert.deepEqual(roundAwards({tr:5,br:5,us:1,id:0},[3,2,1]),{tr:3,br:3,us:1,id:0});
 assert.deepEqual(roundAwards({tr:0,br:0},[3,2,1]),{br:0,tr:0});
});
test('boundary vote belongs to new round; cooldown spans rounds',()=>{
 let now=999;const g=new Game({clock:()=>now,startsAt:0,rules:{seasonMs:3000,roundMs:1000,cooldownMs:1000}});
 assert.equal(g.ingest(vote('a','tr','same')).accepted,true);now=1000;
 assert.equal(g.ingest(vote('b','br','same')).reason,'cooldown');
 assert.equal(g.snapshot().seasonPoints.tr,3);assert.equal(g.snapshot().scores.tr,0);
 assert.equal(g.ingest(vote('c','br','other')).accepted,true);assert.equal(g.snapshot().scores.br,1);assert.equal(g.snapshot().round.number,2);
});
test('weekly close is idempotent, rejects late events and preserves final state',()=>{
 let now=0;const g=new Game({clock:()=>now,startsAt:0,rules:{seasonMs:2500,roundMs:1000,cooldownMs:1}});
 g.ingest(vote('a','tr'));now=2000;g.tick();g.ingest(vote('b','br'));now=2500;
 assert.equal(g.ingest(vote('late','tr')).reason,'season-closed');assert.equal(g.snapshot().season.status,'closed');
 assert.equal(g.snapshot().roundsCompleted,3);assert.equal(g.snapshot().scores.br,1);assert.equal(g.snapshot().seasonPoints.br,3);
 const before=g.snapshot().revision;g.tick();assert.equal(g.snapshot().revision,before);
});
test('future season rejects early input; growth remains bounded',()=>{
 const g=new Game({clock:()=>0,startsAt:100});assert.equal(g.ingest(vote('early','tr')).reason,'season-not-started');
 assert.equal(visualScale(0),1);assert.equal(visualScale(-1),1);assert.equal(visualScale(1e100),1.12);
});
