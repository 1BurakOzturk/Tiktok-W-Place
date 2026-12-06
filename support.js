const channelBase=location.pathname.match(/^\/c\/[a-z][a-z0-9-]{0,31}(?=\/)/)?.[0]||'';
let language='en';try{language=localStorage.getItem('birlikte.language')||navigator.language.split('-')[0]}catch{}if(!LOCALES[language])language='en';
const t=key=>MESSAGES[key][language];const root=document.querySelector('#support-main');let receipt='';
const languageSelect=document.querySelector('#support-language');languageSelect.innerHTML=Object.entries(LOCALES).map(([id,l])=>`<option value="${id}">${l.name}</option>`).join('');languageSelect.value=language;
languageSelect.onchange=()=>{const draft=Object.fromEntries(new FormData(root.querySelector('#new-request')));receipt=root.querySelector('#receipt').value;language=languageSelect.value;render();for(const [key,value] of Object.entries(draft)){const node=root.querySelector('#new-request').elements[key];if(node)node.value=value}};
function render(){
 document.documentElement.lang=language;root.innerHTML=`<span class="eyebrow">birlikte</span><h1>${t('supportTitle')}</h1><p>${t('supportIntro')}</p><p id="support-message" role="status" aria-live="polite"></p><div class="support-grid"><form class="panel admin-form" id="new-request"><label>${t('requestType')}<select name="type"><option value="content">${t('requestContent')}</option><option value="privacy">${t('requestPrivacy')}</option></select></label><label>${t('requestSubject')}<input name="subject" maxlength="128"></label><label>${t('requestDescription')}<textarea name="description" minlength="10" maxlength="2000" rows="5" required></textarea></label><input class="honeypot" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="primary">${t('requestSubmit')}</button></form><form class="panel admin-form" id="request-status"><h2>${t('requestTrack')}</h2><label>${t('requestReceipt')}<input name="receipt" id="receipt" minlength="64" maxlength="64" autocomplete="off" spellcheck="false" required></label><p>${t('receiptAdvice')}</p><button class="secondary">${t('testCommand')}</button><p id="request-result" role="status"></p></form></div><p class="demo-banner">${t('requestRetention')}</p>`;
 root.querySelector('#receipt').value=receipt;
}
root.addEventListener('submit',async event=>{
 event.preventDefault();const form=event.target,button=form.querySelector('button');button.disabled=true;
 try{
  const data=Object.fromEntries(new FormData(form));const response=await fetch(channelBase+(form.id==='new-request'?'/api/requests':'/api/requests/status'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const result=await response.json();
  if(!response.ok)throw Error(t(response.status===429?'requestWait':'requestError'));
  if(form.id==='new-request'){receipt=result.receipt;render();root.querySelector('#support-message').textContent=t('requestReceived');const input=root.querySelector('#receipt');input.focus();input.select();}
  else root.querySelector('#request-result').textContent=`${t('request_'+result.status)}${result.reply?' · '+result.reply:''}`;
 }catch(error){root.querySelector('#support-message').textContent=error.message}finally{if(button.isConnected)button.disabled=false;}
});render();
