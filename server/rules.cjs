const DEFAULT_RULES=Object.freeze({seasonMs:7*24*60*60*1000,roundMs:10*60*1000,cooldownMs:60*1000,downvotes:false,roundPoints:[3,2,1]});
function rulesFor(overrides={}){
 const r={...DEFAULT_RULES,...overrides};
 for(const k of ['seasonMs','roundMs','cooldownMs'])if(!Number.isSafeInteger(r[k])||r[k]<1)throw Error('Invalid rule: '+k);
 if(r.roundMs>r.seasonMs||r.downvotes!==false)throw Error('Unsupported rules');
 if(!Array.isArray(r.roundPoints)||r.roundPoints.length!==3||r.roundPoints.some(p=>!Number.isSafeInteger(p)||p<0))throw Error('Invalid round points');
 return Object.freeze({...r,roundPoints:Object.freeze([...r.roundPoints])});
}
function roundAwards(scores,points){
 const ordered=Object.entries(scores).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 return Object.fromEntries(ordered.map(([id,score])=>{
  const rank=ordered.filter(([,n])=>n>score).length;
  return [id,score>0?(points[rank]??0):0];
 }));
}
function visualScale(score){return Math.min(1.12,1+Math.log1p(Math.max(0,Number(score)||0))*.02)}
module.exports={DEFAULT_RULES,rulesFor,roundAwards,visualScale};
