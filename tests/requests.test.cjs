const {test}=require('node:test');const assert=require('node:assert/strict');const {GameStore}=require('../server/store.cjs');const {Game}=require('../server/game.cjs');const {createServer}=require('../server/index.cjs');const {passwordHash}=require('../server/admin.cjs');
test('private receipts, role filtering, verified resolution, audit and retention',()=>{
 const store=new GameStore(':memory:');new Game({store});const now=Date.now();
 const privacy=store.createRequest({type:'privacy',subject:'private-account',description:'Please hide my name'},now);
 const content=store.createRequest({type:'content',subject:'2,3',description:'Inappropriate pixel drawing'},now);
 assert.equal(store.listRequests('moderator',now).length,1);assert.equal(store.listRequests('owner',now).length,2);
 assert.equal(store.requestStatus('0'.repeat(64),now),null);
 assert.equal(JSON.stringify(store.listRequests('owner',now)).includes(privacy.receipt),false);
 assert.equal(JSON.stringify(store.requestStatus(privacy.receipt,now)).includes('private-account'),false);
 assert.throws(()=>store.reviewRequest({id:privacy.id,status:'resolved',reply:'Done',verified:true},'moderator',now));
 assert.throws(()=>store.reviewRequest({id:privacy.id,status:'resolved',reply:'Done'},'owner',now));
 store.reviewRequest({id:privacy.id,status:'reviewing',reply:'Verify ownership through the agreed channel'},'owner',now);
 assert.equal(store.requestStatus(privacy.receipt,now).status,'reviewing');
 store.reviewRequest({id:privacy.id,status:'resolved',reply:'Identity checked; request handled',verified:true},'owner',now);
 assert.equal(store.requestStatus(privacy.receipt,now).status,'resolved');assert.equal(store.privateHistory().audit.length,2);
 store.purgeRequests(now+31*86400000);assert.equal(store.requestStatus(privacy.receipt,now+31*86400000),null);assert.ok(store.requestStatus(content.receipt,now+31*86400000));store.purgeRequests(now+91*86400000);assert.equal(store.listRequests('owner',now+91*86400000).length,0);store.close();
});
test('HTTP requests reject cross-origin abuse, keep private data private, and throttle',async()=>{
 const store=new GameStore(':memory:'),game=new Game({store});const password='test-request-password-123';const server=createServer(game,{ownerHash:passwordHash(password),moderatorHash:passwordHash(password+'-mod')});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const post=(path,body,headers={})=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',Origin:base,...headers},body:JSON.stringify(body)});
 try{
 assert.equal((await post('/api/requests',{type:'content',subject:'',description:'Example content report'},{Origin:'https://evil.example'})).status,403);
 assert.equal((await fetch(base+'/api/requests')).status,405);
 const request=await post('/api/requests',{type:'privacy',subject:'private-test-account',description:'Please review my name visibility'});assert.equal(request.status,201);const receipt=await request.json();
 const status=await (await post('/api/requests/status',{receipt:receipt.receipt})).json();assert.equal(status.status,'received');assert.equal(status.subject,undefined);assert.equal((await post('/api/requests/status',{receipt:'f'.repeat(64)})).status,404);
 assert.equal((await fetch(base+'/api/admin/session')).status,401);
 const login=await post('/api/admin/login',{role:'owner',password});const auth=await login.json(),Cookie=login.headers.get('set-cookie').split(';')[0];
 assert.equal((await post('/api/admin/requests',{id:receipt.id,status:'resolved',reply:'Done'},{Cookie,'X-CSRF-Token':auth.csrf})).status,400);
 assert.equal((await post('/api/admin/requests',{id:receipt.id,status:'resolved',reply:'Verified and handled',verified:true},{Cookie,'X-CSRF-Token':auth.csrf})).status,200);
 assert.equal((await (await post('/api/requests/status',{receipt:receipt.receipt})).json()).reply,'Verified and handled');
 assert.equal((await post('/api/requests',{type:'content',subject:'',description:'short'})).status,400);
 assert.equal((await post('/api/requests',{type:'content',subject:'',description:'Valid report from fixture'})).status,201);
 assert.equal((await post('/api/requests',{type:'content',subject:'',description:'Another fixture report'})).status,429);
 const publicState=JSON.stringify(await (await fetch(base+'/api/state')).json());assert.equal(publicState.includes('private-test-account'),false);assert.equal(publicState.includes(receipt.receipt),false);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));store.close()}
});
test('a receipt and review remain usable after switching active season',()=>{
 const store=new GameStore(':memory:',{session:'week-1'});new Game({store});const now=Date.now();const request=store.createRequest({type:'content',subject:'old-season',description:'Report about the prior season'},now);
 store.session='week-2';new Game({store});assert.equal(store.requestStatus(request.receipt,now).status,'received');assert.equal(store.listRequests('owner',now)[0].session,'week-1');store.reviewRequest({id:request.id,status:'resolved',reply:'Reviewed old season'},'owner',now);assert.equal(store.requestStatus(request.receipt,now).status,'resolved');assert.equal(store.db.prepare('SELECT session FROM audit').get().session,'week-1');store.close();
});
