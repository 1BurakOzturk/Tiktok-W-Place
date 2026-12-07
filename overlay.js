const channelBase=location.pathname.match(/^\/c\/[a-z][a-z0-9-]{0,31}(?=\/)/)?.[0]||'';
const params=new URLSearchParams(location.search);const language=Object.hasOwn(LOCALES,params.get('lang'))?params.get('lang'):'en';
let state=null,receivedAt=performance.now(),guideStep=0;
const t=(key,lang=language)=>MESSAGES[key][lang];
const number=value=>new Intl.NumberFormat(LOCALES[language].locale).format(value);
const palette={blue:'#3974b3',green:'#55834a',yellow:'#edc75c',red:'#c64b48',pink:'#d995ad',purple:'#8d6cab',white:'#f9f8ee',black:'#29312d'};
function setText(id,text){document.getElementById(id).textContent=text}
function renderClock(){
 if(!state?.round)return;
 const elapsed=['error','disconnected','reconnecting'].includes(state.status)?0:performance.now()-receivedAt;
 const seconds=Math.max(0,Math.ceil((state.round.endsAt-state.serverTime-elapsed)/1000));
 setText('broadcast-round',state.season.status==='closed'?t('seasonClosed'):`${t('round')} ${number(state.round.number)} · ${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`);
}
function renderOverlay(){
 document.documentElement.lang=language;
 if(!state){setText('broadcast-status',t('offline'));return;}
 const paused=state.moderation?.paused;const status=state.status==='error'||state.status==='disconnected'||state.status==='reconnecting'?'offline':state.source==='simulation'?'demoStream':state.status==='connected'?'live':'offline';
 setText('broadcast-status',paused?t('gamePaused'):t(status));document.getElementById('broadcast-status').classList.toggle('broadcast-paused',Boolean(paused));
 setText('broadcast-channel',state.username?'@'+state.username:state.channel?.labels[language]||t('noLiveAccount'));
 setText('broadcast-title',state.mode==='arena'?state.theme.labels[language]:t('canvasTitle'));
 const board=document.getElementById('broadcast-board');board.setAttribute('aria-label',state.mode==='arena'?state.theme.labels[language]:t('sharedCanvas'));board.replaceChildren();
 const page=Math.floor(guideStep/2)%Math.ceil(state.theme.options.length/6);
 if(state.mode==='arena'){
  const options=state.theme.options.slice(page*6,page*6+6);
  setText('broadcast-page',state.theme.options.length>6?`${page+1}/${Math.ceil(state.theme.options.length/6)}`:'');
  for(const option of options){
   const card=document.createElement('div');card.className='broadcast-option';card.dataset.option=option.id;card.style.transform=`scale(${Math.min(1.12,1+Math.log1p(state.scores[option.id]||0)*.02)})`;
   const visual=document.createElement('span');visual.className='visual';visual.setAttribute('aria-hidden','true');
   if(option.image){const image=document.createElement('img');image.src=option.image;image.alt='';image.onerror=()=>visual.replaceChildren(document.createTextNode(option.emoji));visual.append(image)}else visual.textContent=option.emoji;
   const label=document.createElement('b');label.textContent=option.labels[language];const score=document.createElement('small');score.className='broadcast-score';score.textContent=number(state.scores[option.id]||0);card.append(visual,label,score);board.append(card);
  }
 }else{
  setText('broadcast-page','64 × 48');const canvas=document.createElement('canvas');canvas.width=64;canvas.height=48;canvas.className='broadcast-canvas';canvas.setAttribute('aria-label',t('artLabel'));paint(canvas);const context=canvas.getContext('2d');for(const [point,color] of Object.entries(state.pixels)){context.fillStyle=palette[color];context.fillRect(...point.split(',').map(Number),1,1)}board.append(canvas);
 }
 const guideLanguage=Object.hasOwn(LOCALES,params.get('guide'))?params.get('guide'):Object.keys(LOCALES)[guideStep%5],l=LOCALES[guideLanguage];
 const target=state.theme.options[page*6+guideStep%Math.min(6,state.theme.options.length-page*6)];
 setText('guide-language',l.name);setText('guide-interval',`${t('voteInterval',guideLanguage)} ${number(state.rules.cooldownMs/1000)} s`);
 setText('guide-title',t('step2',guideLanguage));setText('guide-command',state.mode==='arena'?`!${l.vote} ${target.id}`:`!${l.paint} 24 18 ${l.colors[0]}`);setText('guide-description',t(state.mode==='canvas'?'canvasBroadcastHelp':'sendComment',guideLanguage));
 if(paused||state.season.status==='closed'){setText('guide-title',t(paused?'gamePaused':'seasonClosed',guideLanguage));setText('guide-command','');setText('guide-description',t('notAccepting',guideLanguage));}
 document.querySelector('.broadcast-guide').lang=guideLanguage;
 renderClock();
}
function rotateGuide(){guideStep++;renderOverlay()}
renderOverlay();
function connectOverlay(){
 const stream=new EventSource(channelBase+'/api/events?patch=1');
 stream.onmessage=event=>{try{state=LiveState.apply(state,JSON.parse(event.data));receivedAt=performance.now();renderOverlay()}catch{stream.close();setText('broadcast-status',t('connectionError'));setTimeout(connectOverlay,1000)}};
 stream.onerror=()=>{if(state)state.status='disconnected';setText('broadcast-status',t('offline'))};
 window.addEventListener('pagehide',()=>stream.close(),{once:true});
}
if(['http:','https:'].includes(location.protocol))connectOverlay();
setInterval(rotateGuide,8000);setInterval(renderClock,1000);
