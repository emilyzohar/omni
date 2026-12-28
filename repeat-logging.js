// Pure repeat-log helpers. A repeat is a new history row, never a new library item.
const norm=v=>String(v??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function validPastDate(value,today){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value||'')||value>today)return false;
  const date=new Date(value+'T00:00:00Z');
  return Number.isFinite(+date)&&date.toISOString().slice(0,10)===value;
}
export function repeatIdentityKey(record,type=''){
  if(!record?.sourceItemId)return '';
  const prefix=record.sourceItemId+':';
  if(record.kind==='episode-watched')return prefix+'episode:'+Number(record.seasonNumber||0)+':'+Number(record.episodeNumber||0);
  if(record.kind==='youtube-completed'&&record.videoId)return prefix+'video:'+record.videoId;
  if(record.kind==='movie-watched')return prefix+'movie';
  if(record.kind==='book-finished')return prefix+'book';
  if(record.kind==='item-completed'&&type==='youtube')return prefix+'youtube';
  return '';
}
export function isWatchRepeatKind(kind,type){
  return ['movie-watched','episode-watched','book-finished','youtube-completed'].includes(kind)||(kind==='item-completed'&&type==='youtube');
}
export function matchesRepeatTarget(row,itemId,target){
  if(row.sourceItemId!==itemId||row.kind!==target.kind)return false;
  if(target.kind==='episode-watched')return Number(row.seasonNumber)===Number(target.seasonNumber)&&Number(row.episodeNumber)===Number(target.episodeNumber);
  if(target.kind==='youtube-completed')return row.videoId===target.videoId;
  return true;
}
export function repeatTargets(item,history,type){
  if(!item)return [];
  const own=history.filter(r=>r.sourceItemId===item.id),actual=Boolean(item.completedAt||(item.date&&(item.calendarTracked||!['tbr','upnext'].includes(item.queueStatus))));
  const simple={movie:['movie-watched','Film'],book:['book-finished','Book'],recipe:['recipe-tried','Recipe'],restaurant:['restaurant-visit','Restaurant visit']};
  if(simple[type]){
    const [kind,label]=simple[type],prior=own.some(r=>r.kind===kind)||actual;
    return prior||['recipe','restaurant'].includes(type)?[{key:kind,kind,label,prior}]:[];
  }
  if(type==='tv'){
    const byKey=new Map();
    for(const row of own.filter(r=>r.kind==='episode-watched'&&Number(r.episodeNumber)>0)){
      const seasonNumber=Number(row.seasonNumber||0),episodeNumber=Number(row.episodeNumber),key='episode:'+seasonNumber+':'+episodeNumber;
      if(!byKey.has(key))byKey.set(key,{key,kind:'episode-watched',seasonNumber,episodeNumber,label:'S'+seasonNumber+' E'+episodeNumber,prior:true});
    }
    const options=[...byKey.values()].sort((a,b)=>a.seasonNumber-b.seasonNumber||a.episodeNumber-b.episodeNumber);
    return options;
  }
  if(type==='youtube'){
    const byVideo=new Map();
    for(const row of own.filter(r=>r.kind==='youtube-completed'&&r.videoId)){
      if(!byVideo.has(row.videoId))byVideo.set(row.videoId,{key:'video:'+row.videoId,kind:'youtube-completed',videoId:row.videoId,label:row.title||'Video',prior:true});
    }
    const options=[...byVideo.values()];
    if(own.some(r=>r.kind==='item-completed')||actual&&!options.length)options.push({key:'item-completed',kind:'item-completed',label:'Video',prior:true});
    // A custom repeatable YouTube-backed workout can have generic logs.
    if(!options.length&&own.some(r=>r.kind==='repeatable-log'))options.push({key:'repeatable-log',kind:'repeatable-log',label:'Activity',prior:true});
    return options;
  }
  if(item.featureConfig?.repeatableLog||type==='workout')return [{key:'repeatable-log',kind:'repeatable-log',label:'Activity',prior:own.some(r=>r.kind==='repeatable-log')||actual}];
  return [];
}
export function selectedTVEpisodeTargets(item,history,keys){
  const prior=repeatTargets(item,history,'tv');
  return [...new Set(keys)].flatMap(key=>{
    const match=/^(\d+):(\d+)$/.exec(String(key));
    if(!match||Number(match[2])<1)return [];
    const seasonNumber=Number(match[1]),episodeNumber=Number(match[2]),targetKey='episode:'+seasonNumber+':'+episodeNumber;
    return [prior.find(target=>target.key===targetKey)||{key:targetKey,kind:'episode-watched',seasonNumber,episodeNumber,label:'S'+seasonNumber+' E'+episodeNumber,prior:false}];
  });
}
export function repeatVerb(type,prior=true){
  if(type==='book')return 'Log reread';
  if(type==='recipe')return prior?'Cook again':'Log recipe';
  if(type==='restaurant')return 'Log visit';
  if(['movie','tv','youtube'].includes(type))return 'Log rewatch';
  return 'Log again';
}
export function makeRepeatRecord(item,target,date,history,type,overrides={}){
  if(type==='tv'&&(target.kind!=='episode-watched'||!Number.isInteger(Number(target.seasonNumber))||Number(target.seasonNumber)<0||!Number.isInteger(Number(target.episodeNumber))||Number(target.episodeNumber)<1))throw new Error('Select an individual episode to log a rewatch.');
  const previous=history.filter(r=>matchesRepeatTarget(r,item.id,target)).at(-1);
  const rewatch=Boolean(target.prior&&isWatchRepeatKind(target.kind,type));
  const subtitle=target.kind==='episode-watched'?(previous?.subtitle||target.label):
    target.kind==='youtube-completed'?(previous?.subtitle||item.title):
    ({'recipe-tried':'Recipe tried','restaurant-visit':'Restaurant visit','book-finished':'Finished','repeatable-log':item.title})[target.kind]||item.subtitle||'';
  return {sourceItemId:item.id,sourceType:type,type:item.type||type,typeLabel:item.typeLabel||'',subcategory:item.subcategory||'',
    kind:target.kind,date,showOnCalendar:true,title:target.kind==='youtube-completed'?(previous?.title||target.label):item.title,
    subtitle:String(subtitle).replace(/^(?:Rewatch|Reread)\s*·\s*/i,''),
    notes:overrides.notes??(type==='recipe'?item.notes||'':''),comment:overrides.comment??'',people:overrides.people??[],
    rating:overrides.rating??Number(item.rating||0),image:previous?.image||item.image||'',provider:item.provider||'manual',providerId:item.providerId||'',
    ...(target.kind==='episode-watched'?{seasonNumber:target.seasonNumber,episodeNumber:target.episodeNumber,runtimeMinutes:Number(previous?.runtimeMinutes||0)}:{}),
    ...(target.kind==='youtube-completed'?{videoId:target.videoId,playlistIndex:previous?.playlistIndex}:{}),
    ...(target.kind==='book-finished'?{pageCount:Number(item.progress?.totalPages||0)}:{}),
    repeatLogged:true,explicitRepeat:rewatch,rewatch};
}
export function recipeMatches(items,query){
  const q=norm(query);if(!q)return [];
  return items.map(item=>({item,key:norm(item.title)})).filter(r=>r.key.includes(q)).sort((a,b)=>(a.key===q?0:a.key.startsWith(q)?1:2)-(b.key===q?0:b.key.startsWith(q)?1:2)||a.item.title.localeCompare(b.item.title)).map(r=>({item:r.item,exact:r.key===q}));
}
export function removeExactLog(history,id){
  const index=history.findIndex(r=>r.id===id);
  if(index<0)return null;
  return {entry:history[index],index,history:history.filter((_,i)=>i!==index)};
}
export function restoreExactLog(history,removal){
  if(!removal||history.some(r=>r.id===removal.entry.id))return history;
  const next=[...history];next.splice(Math.min(removal.index,next.length),0,removal.entry);return next;
}
