const channelBase=location.pathname.match(/^\/c\/[a-z][a-z0-9-]{0,31}(?=\/)/)?.[0]||'';
const main = document.querySelector('main');
let backendState=null;
let channelDirectory=null;
let backendReceivedAt=performance.now();

function preferredLanguage() {
  let saved;
  try { saved = localStorage.getItem('birlikte.language'); } catch {}
  return LOCALES[saved] ? saved : (navigator.languages || [navigator.language]).map(l => l.split('-')[0]).find(l => LOCALES[l]) || 'en';
}
let language = preferredLanguage();
let filter = 'all', country = 'tr', color = 'blue', coord = [24, 18], dialogMode = 'help', archiveIndex = 0;
const t = key => { if (!MESSAGES[key]) throw Error('Missing message: ' + key); return MESSAGES[key][language]; };
const locale = () => LOCALES[language];
const format = n => new Intl.NumberFormat(locale().locale).format(n);
const escapeHTML = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arrow = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M6 18 18 6M6 6h12v12"/></svg>';
let flagData = [['tr','🇹🇷',2840],['br','🇧🇷',1920],['us','🇺🇸',1640],['id','🇮🇩',980],['jp','🇯🇵',720],['de','🇩🇪',540]];
const palette = [['blue','#3974b3'],['green','#55834a'],['yellow','#edc75c'],['red','#c64b48'],['pink','#d995ad'],['purple','#8d6cab'],['white','#f9f8ee'],['black','#29312d']];
const countryName = id => backendState?.theme?.options.find(o=>o.id===id)?.labels[language]||locale().countries[flagData.findIndex(f => f[0] === id)]||id;
const themeName = () => backendState?.theme?.labels[language]||t('flags');
const optionVisual = (id,emoji) => {const image=backendState?.theme?.options.find(o=>o.id===id)?.image;return image?`<img src="${escapeHTML(image)}" data-fallback="${escapeHTML(emoji)}" alt="" class="option-image">`:escapeHTML(emoji)};
const themeTargets = () => backendState?.theme?Object.fromEntries(backendState.theme.options.map(o=>[o.id,o.aliases])):GameCommands.countries;
const colorName = id => locale().colors[palette.findIndex(c => c[0] === id)];
const voteCommand = () => `!${locale().vote} ${country}`;
const paintCommand = () => `!${locale().paint} ${coord.join(' ')} ${colorName(color)}`;
const dates = () => `${new Intl.DateTimeFormat(locale().locale,{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date('2026-11-23T12:00:00Z'))} – ${new Intl.DateTimeFormat(locale().locale,{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date('2026-11-30T12:00:00Z'))}`;
const bubbles = (interactive = false) => flagData.slice(0,interactive?flagData.length:6).map(([id,emoji,score],index) => `<${interactive?'button':'div'} class="bubble ${['tr','br','us','id','jp','de'][index%6]}" data-option="${id}" ${interactive?`data-country="${id}" aria-pressed="${country===id}" aria-label="${escapeHTML(countryName(id))}, ${format(score)} ${t('sample')} ${t('votes')}. ${t('showCommand')}"`:''}><span class="flag" aria-hidden="true">${optionVisual(id,emoji)}</span>${index===0||interactive?`<b>${escapeHTML(countryName(id))}</b><small>${format(score)} ${t('votes')}</small>`:''}</${interactive?'button':'div'}>`).join('');
const account = name => `<div class="account"><span class="avatar">B</span><span>${name} · ${t('sampleChannel')}</span><span class="right">${t('demoStream')}</span></div>`;
const art = type => type === 'arena' ? `<div class="card-art"><div class="art-top"><span class="pill dark"><i class="dot"></i>${t('demo')}</span><span class="mini-time">${t('round')} 04 · 08:42</span></div>${bubbles()}<div class="card-bottom"><span>${format(flagData.length)} · ${escapeHTML(themeName())}</span><span>${t('changes')} ${arrow}</span></div></div>` : `<div class="card-art pixel"><canvas class="pixel-art" width="64" height="48" aria-label="${t('artLabel')}"></canvas><div class="art-top"><span class="pill"><i class="dot"></i>${t('demo')}</span><span class="mini-time">${t('season')} 01</span></div><div class="card-bottom"><span>64 × 48 ${t('pixels')}</span><span>${t('everyone')}</span></div></div>`;
function shell() {
  document.documentElement.lang = language;
  document.title = `birlikte — ${t('changes')}`;
  document.querySelector('.skip').textContent = t('skip');
  document.querySelector('header').innerHTML = `<a class="brand" href="${channelBase?'/':'#live'}" aria-label="birlikte · ${t('home')}"><span class="brandmark">✳</span> birlikte<span class="brand-dot">.</span></a><nav aria-label="${t('nav')}"><a href="${channelBase?'/':'#live'}" data-route="live">${t('live')}<span class="nav-dot"></span></a><a href="#archive" data-route="archive">${t('seasons')}</a><button class="nav-help" data-help aria-label="${t('how')}">${t('how')}<span>${arrow}</span></button></nav><div class="header-tools"><span class="edition">${t('edition')}</span><label class="language-label"><span aria-hidden="true">◎</span><select id="language" aria-label="Language / Dil">${Object.entries(LOCALES).map(([id,l])=>`<option value="${id}" ${id===language?'selected':''}>${l.name}</option>`).join('')}</select></label></div>`;
  document.querySelector('footer').innerHTML = `<a class="brand" href="#live">birlikte.</a><span>${t('tagline')}</span><span>${t('prototype')}</span>${['http:','https:'].includes(location.protocol)?`<a href="${channelBase}/support.html">${t('supportTitle')}</a>`:''}`;
}
function home() {
  if(channelDirectory){directoryHome();return;}
  main.innerHTML = `<section class="hero"><div><span class="eyebrow">${t('heroLabel')}</span><h1>${t('heroTitle')}<br><em>${t('heroAccent')}</em></h1></div><p>${t('heroDescription')}</p></section><div class="topline"><div class="segmented" aria-label="${t('filter')}">${[['all','all'],['arena','voting'],['canvas','canvas']].map(([v,k])=>`<button data-filter="${v}" class="${filter===v?'selected':''}" aria-pressed="${filter===v}">${t(k)}</button>`).join('')}</div><span class="quiet"><i class="dot"></i>${t('samples')}</span></div><section class="live-grid" aria-label="${t('all')}">${filter!=='canvas'?`<a href="#arena" class="game-card">${art('arena')}<div class="card-info"><div class="card-title"><h2>${t('arenaTitle')}</h2><span class="arrow">${arrow}</span></div><p>${t('themeDescription')}</p>${account('@birlikte.arena')}</div></a>`:''}${filter!=='arena'?`<a href="#canvas" class="game-card">${art('canvas')}<div class="card-info"><div class="card-title"><h2>${t('canvasTitle')}</h2><span class="arrow">${arrow}</span></div><p>${t('canvasDescription')}</p>${account('@birlikte.tuval')}</div></a>`:''}</section><section class="how-strip"><div><h2>${t('spectator')}</h2><p>${t('joinDescription')}</p></div><div class="steps">${[1,2,3].map(n=>`<div class="step"><i>${n}</i>${t('step'+n)}</div>${n<3?'<span>→</span>':''}`).join('')}</div></section><p class="demo-banner">${t('demoNotice')}</p>`;
  drawArt();
}
function directoryHome(){
 const channels=channelDirectory.filter(c=>filter==='all'||c.mode===filter);
 main.innerHTML=`<section class="hero"><div><span class="eyebrow">${t('configuredChannels')}</span><h1>${t('heroTitle')}<br><em>${t('heroAccent')}</em></h1></div><p>${t('heroDescription')}</p></section><div class="topline"><div class="segmented" aria-label="${t('filter')}">${[['all','all'],['arena','voting'],['canvas','canvas']].map(([v,k])=>`<button data-filter="${v}" class="${filter===v?'selected':''}" aria-pressed="${filter===v}">${t(k)}</button>`).join('')}</div><span class="quiet">${format(channelDirectory.length)} ${t('channelWord')}</span></div><section class="live-grid">${channels.map(c=>`<a class="game-card channel-card" data-channel="${c.id}" href="/c/${c.id}/#${c.mode}"><div class="channel-art"><span class="pill">${t(c.source==='simulation'?'demoStream':c.status==='connected'?'live':'offline')}</span><div class="channel-icons">${c.mode==='arena'?c.theme.options.slice(0,6).map(o=>`<span>${escapeHTML(o.emoji)}</span>`).join(''):'<span>▦</span>'}</div><span>${escapeHTML(c.mode==='arena'?c.theme.labels[language]:t('canvas'))}</span></div><div class="card-info"><div class="card-title"><h2>${escapeHTML(c.labels[language])}</h2><span class="arrow">${arrow}</span></div><p>${escapeHTML(c.username?'@'+c.username:t('noLiveAccount'))}</p><span class="quiet">${t('season')} · ${t(c.season.status==='closed'?'seasonClosed':'seasonOpen')}</span></div></a>`).join('')||`<p class="empty">${t('noChannels')}</p>`}</section>`;
}
function detailHeader(title,subtitle,kind) { return `<a class="back" href="${channelBase?'/':'#live'}">← ${t('all')}</a><section class="detail-title"><div><span class="eyebrow">${kind} <span style="color:#929b8b">/ ${t('season')} 01</span></span><h1>${title}</h1><p>${subtitle}</p></div><button class="primary" data-tiktok>${t('tiktok')} ${arrow}</button></section>`; }
function command(text) { return `<div class="command"><code id="command">${text}</code><button class="copy" data-copy aria-label="${t('copy')}">${t('copy')} ${arrow}</button></div>`; }
function arena() {
  const selected = flagData.find(f => f[0] === country);
  main.innerHTML = detailHeader(t('arenaHeading'),`@birlikte.arena · ${escapeHTML(themeName())} · ${t('sampleSeason')}`,t('arena')) + `<div class="detail-grid"><section><div class="arena-panel"><div class="art-top"><span class="pill dark"><i class="dot"></i>${t('demoArena')}</span><span class="mini-time">${t('round')} 04 · <b>08:42</b></span></div><div class="arena-stage" aria-label="${escapeHTML(themeName())}" data-dense="${flagData.length>6}">${bubbles(true)}</div><div class="arena-foot"><span>${t('selectOption')}</span><span>${format(flagData.length)} ${t('choicesWord')}</span></div></div><div class="activity"><strong>${t('sampleFeed')}</strong><span>deniz → 🇹🇷 +1</span><span>mert → 🇧🇷 +1</span><span>elif → 🇯🇵 +1</span></div></section><aside class="sidebar"><section class="panel"><span class="eyebrow">${t('yourChoice')}</span><h3 id="country-title">${optionVisual(country,selected[1])} ${escapeHTML(countryName(country))}</h3><p>${t('sendComment')}</p>${command(voteCommand())}<p class="command-note">${t('selectionNotice')}</p><button class="text-button" data-help>${t('allLanguages')}</button></section><section class="panel"><h3>${t('ranking')}</h3>${flagData.map(([id,e,s],i)=>`<div class="rank"><span>0${i+1}</span><span class="flag" aria-hidden="true">${optionVisual(id,e)}</span><span>${escapeHTML(countryName(id))}</span><b>${format(s)}</b></div>`).join('')}</section><section class="panel hint"><h3>${t('firstTime')}</h3><p>${t('learn')}</p><button class="text-button" data-help>${t('guide')} ${arrow}</button></section></aside></div><p class="demo-banner">${t('arenaNotice')}</p>`;
}
function canvasPage() {
  main.innerHTML = detailHeader(t('canvasHeading'),`@birlikte.tuval · ${t('canvas')} · ${t('sampleSeason')}`,t('sharedCanvas')) + `<div class="detail-grid"><section class="arena-panel" style="background:#edf0f3"><div class="art-top" style="margin-bottom:18px"><span class="pill"><i class="dot"></i>${t('sampleCanvas')}</span><span class="mini-time">64 × 48</span></div><div class="canvas-wrap"><canvas id="painting" width="64" height="48" tabindex="0" aria-label="${t('canvasLabel')}"></canvas></div><div class="arena-foot" style="margin-top:17px"><span>${t('selectPixel')}</span><span id="coord-label">X: ${coord[0]} · Y: ${coord[1]}</span></div></section><aside class="sidebar"><section class="panel"><span class="eyebrow">${t('smallTouch')}</span><h3>${t('chooseColor')}</h3><div class="palette" aria-label="${t('palette')}">${palette.map(([n,c])=>`<button class="swatch ${color===n?'chosen':''}" style="background:${c}" data-color="${n}" aria-label="${colorName(n)}" aria-pressed="${color===n}"></button>`).join('')}</div><p id="selected-color">${t('selectedColor')}: ${colorName(color)}</p>${command(paintCommand())}<p class="command-note">${t('canvasNotice')}</p><button class="text-button" data-help>${t('guide')} ${arrow}</button></section><section class="panel hint"><h3>${t('drawingTogether')}</h3><p>${t('archiveDescription')}</p><a class="text-button" style="display:inline-flex;align-items:center" href="#archive">${t('explore')} ${arrow}</a></section></aside></div>`;
  paint(document.querySelector('#painting'));
}
function archive() {
  main.innerHTML = `<section class="hero"><div><span class="eyebrow">${t('archiveLabel')}</span><h1>${t('archiveTitle')}<br><em>${t('archiveAccent')}</em></h1></div><p>${t('archiveIntro')}</p></section><div class="topline"><h2>${t('collection')}</h2><span class="quiet">${t('sampleArchive')}</span></div><section class="archive-grid">${[0,1,2].map(i=>`<article class="game-card archive-card">${art('canvas')}<div class="card-info"><span class="eyebrow">${t('sampleSeason')} 0${i+1}</span><h2>${t('art'+i)}</h2><p>${t('sampleDate')}: ${dates()}<br>@birlikte.tuval · ${t('canvas')}</p><button class="text-button" data-season="${i}">${t('inspect')} ${arrow}</button></div></article>`).join('')}</section><p class="demo-banner">${t('collectionNotice')}</p>`;
  drawArt();
}
function dialogContent() {
  const dialog = document.querySelector('#help');
  const close = `<button class="close" aria-label="${t('close')}">×</button>`;
  if (dialogMode === 'archive') {
    dialog.innerHTML = `${close}<span class="eyebrow">${t('sampleArchive')}</span><h2 id="dialog-title">${t('art'+archiveIndex)}</h2><div class="card-art pixel"><canvas class="pixel-art" width="64" height="48" aria-label="${t('artLabel')}"></canvas></div><p>${dates()} · @birlikte.tuval</p><p class="note">${t('noRecords')}</p>`;
    drawArt(); return;
  }
  dialog.innerHTML = `${close}<span class="eyebrow">${t('start')}</span><h2 id="dialog-title">${t('helpTitle')}</h2><div class="help-step"><b>01</b><div><h3>${t('step1')}</h3><p>${t('helpChoose')}</p></div></div><div class="help-step"><b>02</b><div><h3>${t('step2')}</h3><p>${t('sendComment')}</p><code>${voteCommand()}</code><br><code>${paintCommand()}</code></div></div><div class="help-step"><b>03</b><div><h3>${t('step3')}</h3><p>${t('helpTrack')}</p></div></div><h3>${t('commandLanguages')} · 5</h3><div class="command-languages">${Object.entries(LOCALES).map(([id,l])=>`<div lang="${id}"><b>${l.name}</b><code>!${l.vote} ${country}</code><code>!${l.paint} 24 18 ${l.colors[0]}</code></div>`).join('')}</div><p>${t('allLanguages')}</p><form id="command-test"><label for="command-input">${t('tryCommand')}</label><div class="test-row"><input id="command-input" name="command" maxlength="200" placeholder="!${locale().vote} ${country}" autocomplete="off" spellcheck="false" required><button class="secondary" type="submit">${t('testCommand')}</button></div><p id="command-result" role="status" aria-live="polite">${t('testNotice')}</p></form><section class="rules-guide"><h3>${t('rulesHeading')}</h3><p>${rulesDescription()}</p></section><p class="note">${t('helpNotice')}</p>`;
}
function updateCommand() {
  document.querySelector('#command').textContent = paintCommand();
  document.querySelector('#coord-label').textContent = `X: ${coord[0]} · Y: ${coord[1]}`;
}
function render(resetScroll = true) {
  shell();
  const page = location.hash.slice(1) || 'live';
  document.querySelectorAll('[data-route]').forEach(a => { const active = a.dataset.route === (page==='archive'?'archive':'live');a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current'); });
  ({live:home,arena,canvas:canvasPage,archive}[page] || home)();
  if (document.querySelector('#help').open) dialogContent();
  applyBackend();
  if(resetScroll)window.scrollTo(0,0);
}
function legacyCopy(text) {
  const active=document.activeElement;
  const field=document.createElement('textarea');
  field.value=text;field.readOnly=true;field.setAttribute('aria-label',t('copy'));
  field.style.cssText='position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none';
  // iOS needs a real, selectable text control; display:none cannot be copied.
  document.body.append(field);field.focus({preventScroll:true});field.select();field.setSelectionRange(0,text.length);
  let copied=false;
  try { copied=document.execCommand('copy')===true; } catch {}
  field.remove();active?.focus({preventScroll:true});return copied;
}
function manualCopy(text) {
  let dialog=document.querySelector('#copy-dialog');
  if(!dialog){dialog=document.createElement('dialog');dialog.id='copy-dialog';document.body.append(dialog);}
  dialog.setAttribute('aria-labelledby','copy-title');
  dialog.innerHTML=`<button class="close" aria-label="${t('close')}">×</button><h2 id="copy-title">${t('manualCopy')}</h2><p>${t('manualInstructions')}</p><textarea id="manual-command" readonly aria-label="${t('copy')}"></textarea><button class="primary" id="retry-copy">${t('copy')}</button><p id="manual-status" role="status" aria-live="polite"></p>`;
  const field=dialog.querySelector('textarea');field.value=text;
  const select=()=>{field.focus();field.select();field.setSelectionRange(0,field.value.length)};
  dialog.querySelector('.close').onclick=()=>dialog.close();
  dialog.querySelector('#retry-copy').onclick=()=>{
    // A fresh tap gives the browser a new user gesture for the fallback.
    field.focus();field.select();field.setSelectionRange(0,text.length);
    let copied=false;try{copied=document.execCommand('copy')===true}catch{}
    if(copied){dialog.close();toast(t('copied'))}
    else {select();dialog.querySelector('#manual-status').textContent=t('manualInstructions')}
  };
  field.onclick=select;
  dialog.showModal();select();
}
async function copyCommand(text) {
  // Try synchronously while the flag tap is still an active user gesture.
  // This supports downloaded files and browsers without navigator.clipboard.
  if(legacyCopy(text)){toast(t('copied'));return;}
  try {
    if(!navigator.clipboard?.writeText)throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(text);toast(t('copied'));
  } catch {
    manualCopy(text);
  }
}
function rulesDescription(){
 const r=backendState?.rules||{roundMs:600000,cooldownMs:60000,seasonMs:604800000};
 return t('ruleSummary').replace('{round}',format(r.roundMs/60000)).replace('{cooldown}',format(r.cooldownMs/1000)).replace('{days}',format(r.seasonMs/86400000));
}
function updateRoundClock(){
 const state=backendState;
 if(!state?.round||!['simulation','tiktok'].includes(state.source))return;
 const node=document.querySelector('.arena-panel .mini-time');if(!node)return;
 const elapsed=['disconnected','error'].includes(state.status)?0:performance.now()-backendReceivedAt;
 const seconds=Math.max(0,Math.ceil((state.round.endsAt-state.serverTime-elapsed)/1000));
 node.textContent=state.season.status==='closed'?t('seasonClosed'):`${t('round')} ${format(state.round.number)} · ${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
}
function applyBackend(){
  if(channelDirectory)return;
  let banner=document.querySelector('#connection-status');
  if(!banner){banner=document.createElement('div');banner.id='connection-status';banner.className='demo-banner connection-status';banner.setAttribute('role','status');main.prepend(banner);}
  const state=backendState;
  banner.textContent=t(state?.status==='disconnected'?'disconnected':state?.status==='error'?'connectionError':state?.status==='reconnecting'?'reconnecting':state?.status==='connecting'?'connecting':state?.source==='simulation'?'simulation':state?.status==='connected'?'connected':'connectionOff');
  if(!state||!['simulation','tiktok'].includes(state.source))return;
  if(state.mode==='arena')document.querySelectorAll('.bubble[data-option] small').forEach(node=>{node.textContent=`${format(state.scores[node.closest('[data-option]').dataset.option]||0)} ${t('votes')}`});
  const matching=(location.hash==='#arena'&&state.mode==='arena')||(location.hash==='#canvas'&&state.mode==='canvas');
  if(matching){
    updateRoundClock();
    let guide=document.querySelector('#live-rules');
    if(!guide){guide=document.createElement('section');guide.id='live-rules';guide.className='panel';document.querySelector('.sidebar').append(guide);}
    guide.innerHTML=`<h3>${t('rulesHeading')}</h3><p>${rulesDescription()}</p><h3>${t('seasonPoints')}</h3><div class="season-scores">${Object.entries(state.seasonPoints).sort((a,b)=>b[1]-a[1]).map(([id,points])=>`<div>${escapeHTML(countryName(id))} <b>${format(points)}</b></div>`).join('')}</div>`;
    const pill=document.querySelector('.arena-panel .pill');if(pill)pill.textContent=t(state.source==='simulation'?'simulation':'connected');
    const subtitle=document.querySelector('.detail-title p');if(subtitle)subtitle.textContent=state.username?'@'+state.username:t('simulation');
    const notice=main.querySelector('.demo-banner:not(#connection-status)');if(notice)notice.textContent=t(state.persistence?.enabled?'durableNotice':'runtimeNotice');
  }
  if(location.hash==='#arena'&&state.mode==='arena'){
    document.querySelectorAll('[data-country]').forEach(b=>{b.querySelector('small').textContent=`${format(state.scores[b.dataset.country])} ${t('votes')}`;const scale=Math.min(1.12,1+Math.log1p(state.scores[b.dataset.country])*.02);b.style.transform=`scale(${scale})`;});
    const ranked=Object.entries(state.scores).sort((a,b)=>b[1]-a[1]);
    document.querySelectorAll('.rank').forEach((row,i)=>{const [id,score]=ranked[i];row.children[1].innerHTML=optionVisual(id,flagData.find(f=>f[0]===id)[1]);row.children[2].textContent=countryName(id);row.querySelector('b').textContent=format(score)});
    const activity=document.querySelector('.activity');if(activity)activity.textContent=t('received')+': '+state.recent.filter(c=>c.action==='vote').map(c=>countryName(c.target)+' +1').join(' · ');
  }
  if(location.hash==='#canvas'&&state.mode==='canvas'){
    const canvas=document.querySelector('#painting');if(canvas){paint(canvas);const ctx=canvas.getContext('2d');for(const [point,c] of Object.entries(state.pixels)){ctx.fillStyle=palette.find(p=>p[0]===c)[1];ctx.fillRect(...point.split(',').map(Number),1,1);}}
  }
}
function scheduleDirectoryRefresh(){
 setTimeout(async()=>{
  if(document.hidden){scheduleDirectoryRefresh();return;}
  try{const response=await fetch('/api/channels');if(response.ok){const data=await response.json();if(Array.isArray(data.channels)&&JSON.stringify(data.channels)!==JSON.stringify(channelDirectory)){channelDirectory=data.channels;if(!location.hash||location.hash==='#live')render(false)}}}catch{}
  scheduleDirectoryRefresh();
 },10000);
}
async function connectBackend(){
  if(!['http:','https:'].includes(location.protocol)||typeof EventSource==='undefined')return;
  if(!channelBase){try{
    const response=await fetch('/api/channels');
    if(response.ok){const data=await response.json();if(Array.isArray(data.channels)){channelDirectory=data.channels;render(false);scheduleDirectoryRefresh();return;}}
  }catch{}}
  const stream=new EventSource(channelBase+'/api/events');
  stream.onmessage=e=>{try{
    const previous=JSON.stringify(backendState?.theme);backendState=JSON.parse(e.data);backendReceivedAt=performance.now();
    if(channelBase&&(!location.hash||location.hash==='#live'))history.replaceState(null,'','#'+backendState.mode);
    if(backendState.theme){flagData=backendState.theme.options.map(o=>[o.id,o.emoji,backendState.scores[o.id]||0]);if(!flagData.some(o=>o[0]===country))country=flagData[0][0];}
    if(previous!==JSON.stringify(backendState.theme))render(false);else applyBackend();
  }catch{}};
  stream.onerror=()=>{backendState={...backendState,status:'disconnected'};applyBackend()};
}
let toastTimer;
function toast(text) { const el = document.querySelector('#toast');el.textContent=text;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),4000); }
document.addEventListener('change', e => {
  if(e.target.id!=='language'||!LOCALES[e.target.value])return;
  language=e.target.value;
  try{localStorage.setItem('birlikte.language',language);}catch{}
  document.querySelector('#toast').classList.remove('show');
  render(false);document.querySelector('#language').focus();
});
document.addEventListener('click', async e => {
  const button=e.target.closest('button'); if(!button)return;
  if(button.hasAttribute('data-help')){dialogMode='help';dialogContent();document.querySelector('#help').showModal();}
  if(button.classList.contains('close'))document.querySelector('#help').close();
  if(button.dataset.filter){filter=button.dataset.filter;home();}
  if(button.dataset.country){
    country=button.dataset.country;const f=flagData.find(f=>f[0]===country);
    document.querySelector('#country-title').textContent=`${f[1]} ${countryName(country)}`;
    document.querySelector('#command').textContent=voteCommand();
    document.querySelectorAll('[data-country]').forEach(b=>b.setAttribute('aria-pressed',b===button));
    await copyCommand(voteCommand());
  }
  if(button.dataset.color){
    color=button.dataset.color;
    document.querySelectorAll('[data-color]').forEach(b=>{b.classList.toggle('chosen',b===button);b.setAttribute('aria-pressed',b===button);});
    document.querySelector('#selected-color').textContent=`${t('selectedColor')}: ${colorName(color)}`;updateCommand();
  }
  if(button.hasAttribute('data-copy'))await copyCommand(document.querySelector('#command').textContent);
  if(button.hasAttribute('data-tiktok')){if(backendState?.username)window.open('https://www.tiktok.com/@'+encodeURIComponent(backendState.username)+'/live','_blank','noopener,noreferrer');else toast(t('noAccount'));}
  if(button.hasAttribute('data-season')){archiveIndex=Number(button.dataset.season);dialogMode='archive';dialogContent();document.querySelector('#help').showModal();}
});
document.addEventListener('submit',e=>{
  if(e.target.id!=='command-test')return;e.preventDefault();
  const parsed=GameCommands.parseCommand(new FormData(e.target).get('command'),{targets:themeTargets()});
  const result=document.querySelector('#command-result');
  result.textContent=parsed?`${t('recognized')}: ${parsed.action==='paint'?`${parsed.x}, ${parsed.y} · ${colorName(parsed.color)}`:countryName(parsed.target)}. ${parsed.action==='downvote'?t('negativeNotice'):t('testNotice')}`:t('invalid');
});
document.addEventListener('click',e=>{
  if(e.target.id!=='painting')return;
  const r=e.target.getBoundingClientRect();coord=[Math.min(63,Math.max(0,Math.floor((e.clientX-r.left)/r.width*64))),Math.min(47,Math.max(0,Math.floor((e.clientY-r.top)/r.height*48)))];
  updateCommand();toast(`${t('pixelSelected')}: ${coord.join(', ')}`);
});
document.addEventListener('keydown',e=>{
  if(e.target.id!=='painting'||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();
  coord=[Math.min(63,Math.max(0,coord[0]+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0))),Math.min(47,Math.max(0,coord[1]+(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0)))];updateCommand();
});
function paint(canvas,variant=0){const x=canvas.getContext('2d');const colors={sky:'#c8dfe0',water:'#628ca6',mount:'#80977a',dark:'#48664e',light:'#e9e8cb'};x.fillStyle=colors.sky;x.fillRect(0,0,64,48);x.fillStyle='#f6e9a8';x.fillRect(45,6,7,7);for(let col=0;col<64;col++){let h=Math.round(11+Math.sin(col*.16+variant)*6+Math.cos(col*.33)*3);x.fillStyle=colors.mount;x.fillRect(col,25-h,1,h);let h2=Math.round(7+Math.sin(col*.22+2)*5);x.fillStyle=colors.dark;x.fillRect(col,30-h2,1,h2);x.fillStyle=colors.water;x.fillRect(col,30,1,18);if(col%7<3){x.fillStyle='#a3b9bb';x.fillRect(col,33+(col%9),3,1)}}x.fillStyle='#81925d';x.fillRect(0,40,20,8);x.fillRect(51,39,13,9);x.fillStyle='#d6b187';x.fillRect(11,26,10,9);x.fillStyle='#b36650';for(let i=0;i<7;i++)x.fillRect(9+i,26-i,14-2*i,1);x.fillStyle='#3b524c';x.fillRect(14,29,3,6);x.fillStyle='#f0d47b';x.fillRect(18,29,2,2);for(let i=0;i<5;i++){let cx=4+i*13,cy=29+(i%2)*10;x.fillStyle='#344e43';x.fillRect(cx,cy,1,7);x.fillStyle='#557953';x.fillRect(cx-2,cy,5,4);x.fillRect(cx-1,cy-2,3,2)}}
function drawArt(){document.querySelectorAll('.pixel-art').forEach((c,i)=>paint(c,i))}
window.addEventListener('hashchange',()=>render());
render();
connectBackend();

setInterval(updateRoundClock,1000);

document.addEventListener('error',event=>{const image=event.target;if(image instanceof HTMLImageElement&&image.classList.contains('option-image'))image.replaceWith(document.createTextNode(image.dataset.fallback||''));},true);
