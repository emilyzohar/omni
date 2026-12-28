// Small pure helpers. Existing saved data is never deleted by category filtering.
const norm=v=>String(v??'').trim().toLowerCase();
const categories=new Set(['tv','movie','book','restaurant','recipe','youtube','workout','song','artist','concert','music']);
function category(row={}) {
  const type=norm(row.sourceType||row.type),sub=norm(row.subcategory||row.typeLabel);
  const kind=norm(row.kind);
  if (/game/.test(type)||/game/.test(kind))return '';
  if(kind==='restaurant-visit')return 'restaurant';
  if(kind==='recipe-tried')return 'recipe';
  if(kind==='episode-watched'||kind==='series-watched')return 'tv';
  if(kind==='movie-watched')return 'movie';
  if(kind==='book-finished'||kind==='book-reading-day')return 'book';
  if(kind==='youtube-completed'||row.provider==='youtube')return 'youtube';
  if(type==='food')return ['recipe','restaurant'].includes(sub)?sub:'';
  if(type==='event' && /concert/.test(sub))return 'concert';
  if(type==='music' && ['song','artist','concert'].includes(sub))return sub;
  return categories.has(type)?type:'';
}
export const allowedItem=row=>Boolean(row&&category(row));
export const allowedLog=(row,source)=>Boolean(category(row)||(!/game/.test(norm(row?.kind))&&source&&category(source)));
export const dailyDayKey=(date,type)=>date+'|'+type;
export const dailyIdentity=r=>r?.dailyItemId?'recipe:'+r.dailyItemId:r?.providerId?String(r.sourceType)+':'+r.providerId:'';
export function dailyTags(r) {
  const values=[...(Array.isArray(r.genres)?r.genres:[]),...(Array.isArray(r.dailyTags)?r.dailyTags:[]),r.artistName,r.subtitle,r.primaryTypeDisplayName,r.raw?.primaryGenreName,...(Array.isArray(r.raw?.volumeInfo?.categories)?r.raw.volumeInfo.categories:[])];
  return [...new Set(values.map(v=>norm(typeof v==='object'?v?.name:v)).filter(Boolean))].slice(0,15);
}
export function dailyVote(prefs,r,value,date) {
  const key=dailyIdentity(r);if(!key)return prefs;
  const old=prefs.dailyVotes||{}; const next={...old};
  if(old[key]?.value===value)next[key]={value:0,date,tags:dailyTags(r),type:r.sourceType};
  else next[key]={value,date,tags:dailyTags(r),type:r.sourceType};
  return {...prefs,dailyVotes:next};
}
export function dailyVoteScore(r,prefs={}) {
  const own=prefs.dailyVotes?.[dailyIdentity(r)];if(own?.value===-1)return -Infinity;
  const tags=new Set(dailyTags(r));let score=own?.value===1?4:0;
  for(const vote of Object.values(prefs.dailyVotes||{})){
    if(vote.type!==r.sourceType||!vote.value)continue;
    const overlap=(vote.tags||[]).filter(t=>tags.has(t)).length;
    score+=Math.min(2,overlap)*vote.value*2;
  }
  return Math.max(-24,Math.min(24,score));
}
function noise(key){let h=2166136261;for(const c of key){h^=c.codePointAt(0);h=Math.imul(h,16777619);}return (h>>>0)/4294967296;}
export function chooseDaily(candidates,prefs,date,type,isKnown=()=>false) {
  const recency=new Set();
  for(const [k,value] of Object.entries(prefs.dailyBatches||{})) {
    if(k===dailyDayKey(date,type)||!k.endsWith('|'+type))continue;
    try{for(const x of JSON.parse(value))recency.add(dailyIdentity(x));}catch{}
  }
  const map=new Map();
  for(const r of candidates||[]){
    if(r.sourceType!==type||!dailyIdentity(r)||(!r.dailyItemId&&isKnown(r)))continue;
    const key=dailyIdentity(r),feedback=dailyVoteScore(r,prefs);
    if(!Number.isFinite(feedback))continue;
    const score=feedback+Number(r._discoverScore||r._discoverBoost||0)+(recency.has(key)?-12:0)+noise(date+key);
    const existing=map.get(key);if(!existing||score>existing.score)map.set(key,{r,score});
  }
  return [...map.values()].sort((a,b)=>b.score-a.score).slice(0,5).map(({r})=>({...r,_daily:true,dailyTags:dailyTags(r)}));
}
