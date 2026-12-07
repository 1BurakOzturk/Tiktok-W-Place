/* Optional SSE patch protocol. Initial/reconnected clients always receive a full snapshot. */
(function(root){
 const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
 const safeKey=key=>!['__proto__','prototype','constructor','pixels','revision'].includes(key);
 const pixelKey=key=>{if(!/^\d{1,2},\d{1,2}$/.test(key))return false;const [x,y]=key.split(',').map(Number);return x<64&&y<48};
 function encode(previous,next){
  if(!previous||previous.mode!==next.mode||previous.revision>=next.revision)return next;
  const changes={},removed=[],set={},remove=[];
  for(const key of Object.keys(next))if(key!=='pixels'&&key!=='revision'&&JSON.stringify(next[key])!==JSON.stringify(previous[key]))changes[key]=next[key];
  for(const key of Object.keys(previous))if(key!=='pixels'&&key!=='revision'&&!Object.hasOwn(next,key))removed.push(key);
  for(const [key,color] of Object.entries(next.pixels||{}))if(previous.pixels?.[key]!==color)set[key]=color;
  for(const key of Object.keys(previous.pixels||{}))if(!Object.hasOwn(next.pixels||{},key))remove.push(key);
  return {type:'state-patch',baseRevision:previous.revision,revision:next.revision,changes,removed,pixels:{set,remove}};
 }
 function apply(previous,frame){
  if(!record(frame))throw Error('Invalid state frame');
  if(frame.type!=='state-patch'){
   if(!Number.isSafeInteger(frame.revision)||frame.revision<0||!record(frame.pixels)||!record(frame.season))throw Error('Invalid state snapshot');
   return frame;
  }
  if(!previous||frame.baseRevision!==previous.revision||!Number.isSafeInteger(frame.revision)||frame.revision<=frame.baseRevision||!record(frame.changes)||!Array.isArray(frame.removed)||!record(frame.pixels)||!record(frame.pixels.set)||!Array.isArray(frame.pixels.remove))throw Error('State resynchronization required');
  if(Object.keys(frame.changes).some(key=>!safeKey(key))||frame.removed.some(key=>typeof key!=='string'||!safeKey(key))||frame.pixels.remove.some(key=>typeof key!=='string'||!pixelKey(key))||Object.entries(frame.pixels.set).some(([key,color])=>!pixelKey(key)||typeof color!=='string'||color.length>32))throw Error('Invalid state patch');
  // Reuse the current pixel map so a single-pixel update does not copy the whole canvas.
  const next={...previous,...frame.changes,revision:frame.revision};for(const key of frame.removed)delete next[key];
  for(const key of frame.pixels.remove)delete next.pixels[key];
  Object.assign(next.pixels,frame.pixels.set);return next;
 }
 const api={encode,apply};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.LiveState=api;
})(typeof globalThis!=='undefined'?globalThis:this);
