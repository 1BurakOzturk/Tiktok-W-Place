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
 root.insertAdjacentHTML('beforeend',`<div class="topline"><span>${t('adminRole')}: ${t(session.role==='owner'?'adminOwner':'adminModerator')}</span><button class="secondary" id="logout">${t('adminLogout')}</button></div><p id="moderation-summary"></p><form id="moderate" class="panel admin-form"><label>${t('adminAction')}<select id="action" name="action">${['pause','resume','ban','unban','lock','unlock','undo'].map(k=>`<option value="${k}">${t('admin_'+k)}</option>`).join('')}</select></label><div id="action-fields"></div><button class="primary">${t('adminApply')}</button></form><section class="panel" style="margin-top:20px"><h2>${t('adminHistory')}</h2><pre id="history" class="admin-history"></pre></section>`);
 document.querySelector('#moderation-summary').textContent=`${t('adminAction')}: ${t(session.moderation.paused?'admin_pause':'admin_resume')} · ${session.moderation.review}`;
 document.querySelector('#history').textContent=JSON.stringify(session.moderation.audit,null,2);
 const connection=document.createElement('p');
 const status=session.state.status;const statusKey=status==='connected'?'connected':status==='connecting'?'connecting':status==='reconnecting'?'reconnecting':status==='error'?'connectionError':status==='disconnected'?'disconnected':'connectionOff';
 connection.textContent=t(statusKey);root.prepend(connection);
 const overlay=document.createElement('a');overlay.className='secondary';overlay.href=channelBase+'/overlay.html?lang='+lang;overlay.target='_blank';overlay.rel='noopener noreferrer';overlay.textContent=t('broadcastView');root.prepend(overlay);
 document.querySelector('#action').onchange=fields;fields();requestsPanel();configurationPanel();archivePanel();
}
function archivePanel(){
 document.querySelector('#archive-panel')?.remove();
 if(!session.archives?.length)return;
 const section=document.createElement('section');section.id='archive-panel';section.className='panel archive-review';const heading=document.createElement('h2');heading.textContent=t('archiveReview');section.append(heading);const info=document.createElement('p');info.textContent=t('archivePreparedNotice');section.append(info);
 for(const candidate of session.archives){
  const card=document.createElement('section');card.className='archive-review';card.dataset.archiveSession=candidate.sessionId;
  const title=document.createElement('h3');title.textContent=candidate.sessionId+' · '+t('archive_'+candidate.review);card.append(title);
  if(session.role==='owner'){
   const prepare=document.createElement('button');prepare.type='button';prepare.className='secondary';prepare.textContent=t('archivePrepare');prepare.dataset.prepareArchive=candidate.sessionId;
   prepare.onclick=async()=>{prepare.disabled=true;message(t('archivePreparing'));try{await api('archive-prepare',{sessionId:candidate.sessionId});session=await api('session');render();message(t('adminDone'))}catch(error){message(error.message)}finally{if(prepare.isConnected)prepare.disabled=false}};card.append(prepare);
  }
  if(candidate.ready){
   const image=document.createElement('img');image.src=channelBase+'/api/admin/archive-preview?sessionId='+encodeURIComponent(candidate.sessionId);image.alt=candidate.sessionId;card.append(image);
   if(candidate.timelapseFrames>0){const details=document.createElement('details');const summary=document.createElement('summary');summary.textContent=t('playTimelapse');details.append(summary);details.ontoggle=()=>{if(details.open&&!details.querySelector('img')){const gif=document.createElement('img');gif.src=channelBase+'/api/admin/archive-preview?asset=gif&sessionId='+encodeURIComponent(candidate.sessionId);gif.alt=t('playTimelapse');details.append(gif)}};card.append(details);}
   if(session.role==='owner'){
    const form=document.createElement('form');form.className='admin-form';form.dataset.archiveReview=candidate.sessionId;
    const label=document.createElement('label');label.className='review-check';const check=document.createElement('input');check.type='checkbox';check.name='reviewed';label.append(check,document.createTextNode(t('archiveInspect')));form.append(label);
    const buttons=document.createElement('div');buttons.className='review-buttons';for(const decision of ['approve','reject']){const b=document.createElement('button');b.type='submit';b.name='decision';b.value=decision;b.className=decision==='approve'?'primary':'secondary';b.textContent=t('admin_'+decision);buttons.append(b)}form.append(buttons);card.append(form);
   }
  }
  if(candidate.ready&&candidate.review==='approved'){const link=document.createElement('a');link.href=channelBase+'/seasons.html?'+new URLSearchParams({season:candidate.sessionId,lang});link.className='text-button';link.textContent=t('inspect');card.append(link)}
  section.append(card);
 }
 root.append(section);
}
function configurationPanel(){
 if(!session.configuration)return;
 const {active,draft}=session.configuration,config=draft?.config||active;
 const section=document.createElement('section');section.className='panel';section.style.marginTop='20px';
 const heading=document.createElement('h2');heading.textContent=t('nextSeason');section.append(heading);const hint=document.createElement('p');hint.textContent=t('nextSeasonHint');section.append(hint);
 const form=document.createElement('form');form.id='configuration-draft';form.className='admin-form';
 const input=(name,label,value)=>{const wrap=document.createElement('label');wrap.textContent=label;const field=document.createElement('input');field.name=name;field.value=value;field.maxLength=name==='username'?25:name==='sessionId'?64:48;field.required=name!=='username';if(name==='sessionId')field.pattern='[a-zA-Z0-9_-]{1,64}';wrap.append(field);form.append(wrap)};
 input('sessionId',t('nextSeasonId'),draft?config.sessionId:'season-'+Date.now());
 for(const [id,l] of Object.entries(LOCALES))input('label-'+id,t('channelLabel')+' · '+l.name,config.labels[id]);
 const select=(name,label,options,value)=>{const wrap=document.createElement('label');wrap.textContent=label;const field=document.createElement('select');field.name=name;for(const [id,text] of options){const o=document.createElement('option');o.value=id;o.textContent=text;field.append(o)}field.value=value;wrap.append(field);form.append(wrap);return field};
 select('mode',t('gameMode'),[['arena',t('voting')],['canvas',t('canvas')]],config.mode);
 const themeSelect=select('themeId',t('themeSetting'),[['flags',t('flags')],['animals',t('animalTheme')],['custom',t('customTheme')]],['flags','animals'].includes(config.theme.id)?config.theme.id:'custom');
 const customLabel=document.createElement('label');customLabel.textContent=t('customTheme');const custom=document.createElement('textarea');custom.name='themeJson';custom.maxLength=24576;custom.rows=12;custom.value=JSON.stringify(config.theme,null,2);customLabel.append(custom);form.append(customLabel);const sync=()=>customLabel.hidden=themeSelect.value!=='custom';themeSelect.onchange=sync;sync();
 select('source',t('connectionSource'),[['disabled',t('offline')],['simulation',t('demoStream')],['tiktok','TikTok LIVE']],config.source);
 input('username',t('creatorUsername'),config.username||'');
 const save=document.createElement('button');save.className='primary';save.textContent=t('saveDraft');form.append(save);section.append(form);
 if(draft){const activate=document.createElement('form');activate.id='configuration-activate';activate.className='admin-form';const button=document.createElement('button');button.className='secondary';button.textContent=t('activateSeason');button.disabled=session.state.season.status!=='closed';activate.append(button);section.append(activate)}
 root.append(section);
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
 event.preventDefault();const form=event.target;const button=event.submitter||form.querySelector('button');button.disabled=true;
 try{
  const data=Object.fromEntries(new FormData(form));
  if(form.id==='login'){const password=form.elements.password.value;form.elements.password.value='';session=await api('login',{role:data.role,password});session=await api('session');}
  else if(form.dataset.archiveReview){const decision=event.submitter?.value;if(decision==='approve'&&data.reviewed!=='on')throw Error(t('archiveReviewRequired'));await api('archive-review',{sessionId:form.dataset.archiveReview,decision,reviewed:data.reviewed==='on'});session=await api('session');}
  else if(form.id==='configuration-draft'){
   const config={labels:Object.fromEntries(Object.keys(LOCALES).map(l=>[l,data['label-'+l]])),sessionId:data.sessionId,mode:data.mode,source:data.source,theme:data.themeId==='custom'?JSON.parse(data.themeJson):data.themeId};
   if(data.username.trim())config.username=data.username.trim().replace(/^@/,'');
   await api('configuration-draft',config);session=await api('session');
  }
  else if(form.id==='configuration-activate'){
   const current=session.configuration;await api('configuration-activate',{expectedSessionId:current.active.sessionId,revision:current.draft.revision});session=null;render();message(t('seasonStarted'));return;
  }
  else if(form.dataset.requestId){await api('requests',{id:form.dataset.requestId,status:data.status,reply:data.reply,verified:data.verified==='on'});session=await api('session');}
  else{for(const k of ['x1','y1','x2','y2'])if(k in data)data[k]=Number(data[k]);await api('moderate',data);session=await api('session');}
  render();message(t('adminDone'));
 }catch(error){if(!session)render();message(error.message)}finally{if(button.isConnected)button.disabled=false;}
});
root.addEventListener('click',async event=>{if(event.target.id==='logout'){try{await api('logout',{});session=null;render()}catch(error){message(error.message)}}});
render();api('session').then(data=>{session=data;render()}).catch(()=>{});

let statusRefreshBusy=false;
setInterval(async()=>{
 if(!session||document.hidden||statusRefreshBusy)return;
 statusRefreshBusy=true;
 try{const expected=session.csrf;const fresh=await api('session');if(session&&session.csrf===expected){session.state=fresh.state;if(JSON.stringify(session.archives)!==JSON.stringify(fresh.archives)){session.archives=fresh.archives;archivePanel();}const button=document.querySelector('#configuration-activate button');if(button)button.disabled=fresh.state.season.status!=='closed';}}
 catch{if(!session)render()}
 finally{statusRefreshBusy=false}
},10000);
