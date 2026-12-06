const channelBase=location.pathname.match(/^\/c\/[a-z][a-z0-9-]{0,31}(?=\/)/)?.[0]||'';
let lang='en';try{lang=localStorage.getItem('birlikte.language')||'en'}catch{}if(!LOCALES[lang])lang='en';
let session=null;
const t=k=>MESSAGES[k][lang];
const root=document.querySelector('#admin-main');
const select=document.querySelector('#admin-language');
select.innerHTML=Object.entries(LOCALES).map(([id,l])=>`<option value="${id}">${l.name}</option>`).join('');select.value=lang;
select.onchange=()=>{lang=select.value;try{localStorage.setItem('birlikte.language',lang)}catch{}render()};
async function api(path,body){
 const response=await fetch(channelBase+'/api/admin/'+path,{method:body?'POST':'GET',credentials:'same-origin',headers:body?{'Content-Type':'application/json','X-CSRF-Token':session?.csrf||''}:{},body:body?JSON.stringify(body):undefined});
 const data=await response.json();if(!response.ok){if(response.status===401)session=null;throw Error(response.status===503?t('adminDisabled'):response.status===429?t('adminRate'):t('adminRejected'));}return data;
}
function message(text){document.querySelector('#admin-message').textContent=text}
function render(){
 document.documentElement.lang=lang;
 root.innerHTML=`<span class="eyebrow">${t('adminTitle')}</span><h1>${t('adminTitle')}</h1><p id="admin-message" role="status" aria-live="polite"></p>`;
 if(!session){root.insertAdjacentHTML('beforeend',`<form id="login" class="panel admin-form"><label>${t('adminRole')}<select name="role"><option value="owner">${t('adminOwner')}</option><option value="moderator">${t('adminModerator')}</option></select></label><label>${t('adminPassword')}<input name="password" type="password" autocomplete="current-password" minlength="12" maxlength="128" required></label><button class="primary">${t('adminLogin')}</button></form>`);return;}
 root.insertAdjacentHTML('beforeend',`<div class="topline"><span>${t('adminRole')}: ${t(session.role==='owner'?'adminOwner':'adminModerator')}</span><button class="secondary" id="logout">${t('adminLogout')}</button></div><p id="moderation-summary"></p><form id="moderate" class="panel admin-form"><label>${t('adminAction')}<select id="action" name="action">${['pause','resume','ban','unban','lock','unlock','undo',...(session.role==='owner'?['approve','reject']:[])].map(k=>`<option value="${k}">${t('admin_'+k)}</option>`).join('')}</select></label><div id="action-fields"></div><button class="primary">${t('adminApply')}</button></form><section class="panel" style="margin-top:20px"><h2>${t('adminHistory')}</h2><pre id="history" class="admin-history"></pre></section>`);
 document.querySelector('#moderation-summary').textContent=`${t('adminAction')}: ${t(session.moderation.paused?'admin_pause':'admin_resume')} · ${session.moderation.review}`;
 document.querySelector('#history').textContent=JSON.stringify(session.moderation.audit,null,2);
 const connection=document.createElement('p');
 const status=session.state.status;const statusKey=status==='connected'?'connected':status==='connecting'?'connecting':status==='reconnecting'?'reconnecting':status==='error'?'connectionError':status==='disconnected'?'disconnected':'connectionOff';
 connection.textContent=t(statusKey);root.prepend(connection);
 const overlay=document.createElement('a');overlay.className='secondary';overlay.href=channelBase+'/overlay.html?lang='+lang;overlay.target='_blank';overlay.rel='noopener noreferrer';overlay.textContent=t('broadcastView');root.prepend(overlay);
 document.querySelector('#action').onchange=fields;fields();requestsPanel();
}
function requestsPanel(){
 const section=document.createElement('section');section.className='panel';section.style.marginTop='20px';
 const title=document.createElement('h2');title.textContent=t('supportTitle');section.append(title);
 for(const item of session.requests||[]){
  const form=document.createElement('form');form.className='admin-form';form.dataset.requestId=item.id;
  const heading=document.createElement('h3');heading.textContent=t(item.type==='privacy'?'requestPrivacy':'requestContent')+' · '+t('request_'+item.status);form.append(heading);
  const detail=document.createElement('p');detail.textContent=item.subject+' · '+item.description;form.append(detail);
  const status=document.createElement('select');status.name='status';for(const value of ['reviewing','resolved']){const o=document.createElement('option');o.value=value;o.textContent=t('request_'+value);status.append(o)}form.append(status);
  const label=document.createElement('label');label.textContent=t('requestReply');const reply=document.createElement('textarea');reply.name='reply';reply.maxLength=500;reply.required=true;reply.value=item.reply;label.append(reply);form.append(label);
  if(item.type==='privacy'){const l=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.name='verified';l.append(check,document.createTextNode(t('requestVerify')));form.append(l);}
  const button=document.createElement('button');button.className='secondary';button.textContent=t('requestReview');form.append(button);section.append(form);
 }
 root.append(section);
}
function fields(){
 const action=document.querySelector('#action').value,target=document.querySelector('#action-fields');target.replaceChildren();
 const input=(name,label,type='text')=>{const wrap=document.createElement('label');wrap.textContent=label;const node=document.createElement('input');node.name=name;node.type=type;node.required=true;if(type==='number'){node.min=0;node.max=name.startsWith('x')?63:47;}else node.maxLength=128;wrap.append(node);target.append(wrap)};
 if(action==='ban')input('userId',t('adminUser'));
 if(action==='unban'){const label=document.createElement('label');label.textContent=t('adminUser');const options=document.createElement('select');options.name='userId';options.required=true;for(const id of session.moderation.blockedUsers){const o=document.createElement('option');o.value=id;o.textContent=id;options.append(o)}label.append(options);target.append(label)}
 if(action==='lock')for(const k of ['x1','y1','x2','y2'])input(k,k,'number');
 if(['undo','unlock'].includes(action)){
  const label=document.createElement('label');label.textContent=t(action==='undo'?'adminHistory':'adminRegion');const options=document.createElement('select');options.name=action==='undo'?'eventId':'lockId';options.required=true;
  for(const row of action==='undo'?session.moderation.actions.filter(a=>a.command.action==='paint'&&!a.undone):session.moderation.locks){const o=document.createElement('option');o.value=row.event_id||row.id;o.textContent=row.event_id?`${row.event_id} · ${row.command.x},${row.command.y} · ${row.command.color}`:`${row.x1},${row.y1} → ${row.x2},${row.y2}`;options.append(o)}
  label.append(options);target.append(label);
 }
}
root.addEventListener('submit',async event=>{
 event.preventDefault();const form=event.target;const button=form.querySelector('button');button.disabled=true;
 try{
  const data=Object.fromEntries(new FormData(form));
  if(form.id==='login'){const password=form.elements.password.value;form.elements.password.value='';session=await api('login',{role:data.role,password});session=await api('session');}
  else if(form.dataset.requestId){await api('requests',{id:form.dataset.requestId,status:data.status,reply:data.reply,verified:data.verified==='on'});session=await api('session');}
  else{for(const k of ['x1','y1','x2','y2'])if(k in data)data[k]=Number(data[k]);await api('moderate',data);session=await api('session');}
  render();message(t('adminDone'));
 }catch(error){if(!session)render();message(error.message)}finally{if(button.isConnected)button.disabled=false;}
});
root.addEventListener('click',async event=>{if(event.target.id==='logout'){try{await api('logout',{});session=null;render()}catch(error){message(error.message)}}});
render();api('session').then(data=>{session=data;render()}).catch(()=>{});
