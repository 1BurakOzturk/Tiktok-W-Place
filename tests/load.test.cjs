const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {execFile}=require('node:child_process'),{promisify}=require('node:util');
for(const mode of ['arena','canvas'])test(`load harness measures committed ${mode} events through real SSE`,async t=>{
 const {stdout}=await promisify(execFile)(process.execPath,['scripts/load-test.cjs','1','3','5',mode],{cwd:path.resolve(__dirname,'..'),timeout:20000});
 const dir=stdout.match(/Load artifacts: (.+)/)[1];t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const report=JSON.parse(fs.readFileSync(path.join(dir,'report.json'),'utf8'));assert.equal(report.passed,true);assert.equal(report.sent,5);assert.equal(report.accepted,5);assert.equal(report.received,15);assert.equal(report.pending,0);assert.ok(report.p95Ms<=1000);assert.ok(report.peakWorkerRssBytes>0);assert.ok(report.achievedEventsPerSecond>0);assert.ok(report.receivedBodyBytes>0);
 const initial=report.memorySamples[0];assert.ok(initial.usage.heapUsed>0);assert.ok(initial.usage.heapTotal>=initial.usage.heapUsed);assert.ok(initial.usage.external>=initial.usage.arrayBuffers);assert.ok(initial.cpu.user>=0);assert.ok(initial.cpu.system>=0);
 assert.equal(report.changedPaintActions,mode==='canvas'?5:0);
 const {DatabaseSync}=require('node:sqlite'),db=new DatabaseSync(path.join(dir,'load.sqlite'),{readOnly:true});try{assert.equal(db.prepare('SELECT count(*) AS n FROM actions').get().n,5)}finally{db.close()}
});
test('load harness rejects unsafe workload arguments before starting a worker',async()=>{
 await assert.rejects(promisify(execFile)(process.execPath,['scripts/load-test.cjs','1','101']),error=>error.code===1&&error.stderr.includes('Usage:'));
});
