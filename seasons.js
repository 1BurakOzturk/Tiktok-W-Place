const channelBase=location.pathname.match(/^\/c\/[a-z][a-z0-9-]{0,31}(?=\/)/)?.[0]||'';
const query=new URLSearchParams(location.search);let language=query.get('lang');
try{if(!Object.hasOwn(LOCALES,language))language=localStorage.getItem('birlikte.language')||navigator.language.split('-')[0]}catch{}if(!Object.hasOwn(LOCALES,language))language='en';
let entries=null,loadFailed=false,loading=false,animation=false;
const root=document.querySelector('#season-main'),t=key=>MESSAGES[key][language];
const select=document.querySelector('#season-language');select.innerHTML=Object.entries(LOCALES).map(([id,l])=>`<option value="${id}">${l.name}</option>`).join('');select.value=language;
select.onchange=()=>{language=select.value;try{localStorage.setItem('birlikte.language',language)}catch{}const url=new URL(location.href);url.searchParams.set('lang',language);history.replaceState(null,'',url);render()};
const fileURL=(entry,asset)=>entry.base+'/api/archive-file?'+new URLSearchParams({sessionId:entry.sessionId,fingerprint:entry.fingerprint,asset});
const seasonURL=entry=>entry.base+'/seasons.html?'+new URLSearchParams({season:entry.sessionId,lang:language});
const title=entry=>entry.channel?.labels?.[language]||(entry.mode==='canvas'?t('canvasTitle'):entry.theme.labels[language]);
const range=entry=>{const fmt=new Intl.DateTimeFormat(LOCALES[language].locale,{dateStyle:'medium',timeStyle:entry.endsAt-entry.startsAt<60000?'medium':'short'});return fmt.format(new Date(entry.startsAt))+' — '+fmt.format(new Date(entry.endsAt))};
function node(tag,text,className){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el}
function assetImage(entry,asset){const img=document.createElement('img');img.src=fileURL(entry,asset);img.alt=title(entry);img.className=entry.mode==='canvas'?'pixel-result':'arena-result';img.onerror=()=>{img.alt=t('archiveUnavailable')};return img}
function link(label,href,className){const a=node('a',label,className);a.href=href;return a}
function render(){
 document.documentElement.lang=language;document.title='birlikte · '+t('seasons');document.querySelector('#season-live').textContent=t('live');document.querySelector('#season-support').textContent=t('supportTitle');document.querySelector('#season-support').href=channelBase+'/support.html';root.replaceChildren();
 root.append(node('span',t('archiveLabel'),'eyebrow'),node('h1',t('collection')));
 if(loadFailed)root.append(node('p',t('archiveLoadError'),'note'));
 if(entries===null){root.append(node('p',t('archiveLoading')));return;}
 const requested=query.get('season');if(requested){const matching=entries.filter(e=>e.sessionId===requested);if(matching.length!==1){root.append(node('p',t('archiveUnavailable'),'empty'));return;}detail(matching[0]);return;}
 root.append(node('p',t('archiveIntro')));
 if(!entries.length){root.append(node('p',t('noPublishedSeasons'),'empty'));return;}
 const grid=node('section',undefined,'archive-grid actual-archives');
 for(const entry of entries){const card=link('',seasonURL(entry),'game-card actual-archive-card');card.dataset.season=entry.sessionId;card.append(assetImage(entry,'final.png'));const info=node('div',undefined,'card-info');info.append(node('span',entry.mode==='canvas'?t('canvas'):entry.theme.labels[language],'eyebrow'),node('h2',title(entry)),node('p',range(entry)),node('p',entry.creator?'@'+entry.creator:t('noLiveAccount')));card.append(info);grid.append(card);}root.append(grid);
}
function detail(entry){
 if(!entry.timelapseFrames)animation=false;
 root.append(link('← '+t('collection'),channelBase+'/seasons.html','back season-back'));
 const metadata=node('section',undefined,'season-metadata');metadata.append(node('h2',title(entry)),node('p',range(entry)+' · '+Intl.DateTimeFormat().resolvedOptions().timeZone),node('p',entry.creator?'@'+entry.creator:t('noLiveAccount')));root.append(metadata);
 const image=assetImage(entry,animation?'timelapse.gif':'final.png');image.id='season-final-image';const figure=node('figure',undefined,'season-final');figure.append(image);root.append(figure);
 const actions=node('div',undefined,'season-actions');const png=link(t('downloadPNG'),fileURL(entry,'final.png'),'primary');png.download='season-'+entry.sessionId+'.png';actions.append(png);
 if(entry.timelapseFrames>0){const button=node('button',t(animation?'stopAnimation':'playTimelapse'),'secondary');button.id='timelapse-toggle';button.onclick=()=>{animation=!animation;render()};actions.append(button);const gif=link(t('downloadGIF'),fileURL(entry,'timelapse.gif'),'secondary');gif.download='season-'+entry.sessionId+'.gif';actions.append(gif);}root.append(actions);
 if(entry.mode==='arena'){const ranking=node('section',undefined,'panel season-ranking');ranking.append(node('h2',t('seasonPoints')));for(const option of [...entry.theme.options].sort((a,b)=>entry.seasonPoints[b.id]-entry.seasonPoints[a.id])){const row=node('div',undefined,'rank');row.append(node('span',option.emoji,'flag'),node('span',option.labels[language]),node('b',new Intl.NumberFormat(LOCALES[language].locale).format(entry.seasonPoints[option.id])));ranking.append(row);}root.append(ranking);}
 const info=node('section',undefined,'panel season-info');info.append(node('h3',t('rulesHeading')),node('p',t(entry.mode==='canvas'?'archiveCanvasRules':'archiveRules').replace('{round}',new Intl.NumberFormat(LOCALES[language].locale,{maximumFractionDigits:2}).format(entry.rules.roundMs/60000)).replace('{cooldown}',new Intl.NumberFormat(LOCALES[language].locale,{maximumFractionDigits:2}).format(entry.rules.cooldownMs/1000))),node('p',t('supportersUnavailable')));if(entry.timelapseFrames>0)info.append(node('p',t('reviewedHistory')));root.append(info);
 const share=node('label',t('shareLink'),'share-field');const input=document.createElement('input');input.readOnly=true;input.value=new URL(seasonURL(entry),location.origin).href;input.setAttribute('aria-label',t('shareLink'));input.onclick=()=>input.select();share.append(input);root.append(share);
}
async function fetchList(base){const response=await fetch(base+'/api/archives'+(query.get('season')?'?sessionId='+encodeURIComponent(query.get('season')):''),{cache:'no-store'});if(!response.ok)throw Error('Archive unavailable');const data=await response.json();return data.archives.map(entry=>({...entry,base}));}
async function refreshArchives(){
 if(loading)return;loading=true;loadFailed=false;
 try{
  let result;
  if(channelBase)result=await fetchList(channelBase);
  else{const directory=await fetch('/api/channels',{cache:'no-store'});if(directory.status===404)result=await fetchList('');else{
   if(!directory.ok)throw Error('Directory unavailable');const data=await directory.json();const lists=await Promise.allSettled(data.channels.map(c=>fetchList('/c/'+c.id)));loadFailed=lists.some(r=>r.status==='rejected');result=lists.flatMap(r=>r.status==='fulfilled'?r.value:[]);
  }}
  entries=result.sort((a,b)=>b.endsAt-a.endsAt);
 }catch{loadFailed=true;entries=[];}finally{loading=false;render()}
}
render();refreshArchives();setInterval(()=>{if(!document.hidden)refreshArchives()},30000);
