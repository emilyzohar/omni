// Domain layer. All legacy records remain in the underlying profile; only
// supported personal categories are projected into the new interface.
export const TYPES = {
  movie:{label:'Movies',single:'Movie',icon:'film',color:'#c66a4d',action:'Watched'},
  tv:{label:'TV shows',single:'TV show',icon:'tv',color:'#7965aa',action:'Episode watched'},
  book:{label:'Books',single:'Book',icon:'book',color:'#4b8d81',action:'Read'},
  restaurant:{label:'Restaurants',single:'Restaurant',icon:'utensils',color:'#bd8550',action:'Visited'},
  recipe:{label:'My recipes',single:'Recipe',icon:'recipe',color:'#a2784d',action:'Made'},
  youtube:{label:'Workouts & videos',single:'Workout / video',icon:'activity',color:'#6591b3',action:'Completed'},
  song:{label:'Songs & music',single:'Song',icon:'music',color:'#aa6a91',action:'Listened'},
  artist:{label:'Artists',single:'Artist',icon:'mic',color:'#9476a7',action:'Listened'},
  concert:{label:'Concerts',single:'Concert',icon:'ticket',color:'#af8551',action:'Attended'},
};
export const TYPE_KEYS=Object.keys(TYPES);
const TMDB_MOVIE={28:'Action',12:'Adventure',16:'Animation',35:'Comedy',80:'Crime',99:'Documentary',18:'Drama',10751:'Family',14:'Fantasy',36:'History',27:'Horror',10402:'Music',9648:'Mystery',10749:'Romance',878:'Science Fiction',10770:'TV Movie',53:'Thriller',10752:'War',37:'Western'};
const TMDB_TV={10759:'Action & Adventure',16:'Animation',35:'Comedy',80:'Crime',99:'Documentary',18:'Drama',10751:'Family',10762:'Kids',9648:'Mystery',10763:'News',10764:'Reality',10765:'Sci-Fi & Fantasy',10766:'Soap',10767:'Talk',10768:'War & Politics',37:'Western'};
export const text=v=>String(v??'').trim();
export const norm=v=>text(v).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const arr=v=>Array.isArray(v)?v:[];
export function dateOnly(v){const s=text(v);if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return '';const d=new Date(s+'T12:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s?s:'';}
export function localToday(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
export function shiftDate(date,delta){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+delta);return d.toISOString().slice(0,10);}
export function fmtDate(date,opts={month:'short',day:'numeric'}){return dateOnly(date)?new Intl.DateTimeFormat('en-CA',{...opts,timeZone:'UTC'}).format(new Date(date+'T12:00:00Z')):'';}
export const uid=()=>globalThis.crypto?.randomUUID?.()||String(Date.now())+'-'+Math.random().toString(36).slice(2);
export function typeOf(item={},record={}){
 const k=record.kind;
 if(['episode-watched','series-watched'].includes(k))return 'tv';
 if(k==='movie-watched')return 'movie';
 if(['book-finished','book-reading-day','book-reading','book-started'].includes(k))return 'book';
 if(k==='restaurant-visit')return 'restaurant';if(k==='recipe-tried')return 'recipe';
 if(k==='youtube-completed')return 'youtube';
 const a=text(record.sourceType||item.sourceType||record.type||item.type).toLowerCase();
 const sub=norm(record.subcategory||item.subcategory);
 if(a==='food'&&['recipe','restaurant'].includes(sub))return sub;
 if(a==='event'&&(arr(item.eventMeta?.classifications).some(x=>norm(x)==='music')||sub==='concert'))return 'concert';
 if(a==='music'&&sub==='artist')return 'artist';if(a==='music'&&sub==='concert')return 'concert';
 if(a==='music'||a==='song')return 'song';
 if(a==='workout'||a==='youtube'||item.provider==='youtube'||record.provider==='youtube')return 'youtube';
 return Object.hasOwn(TYPES,a)?a:'';
}
export function queueOf(i){if(['upnext','tbr','library'].includes(i.queueStatus))return i.queueStatus;return i.active!==false&&!i.completedAt&&['tv','book','youtube'].includes(typeOf(i))?'upnext':'library';}
export function setQueue(i,q){i.queueStatus=q;i.active=q==='upnext';i.updatedAt=new Date().toISOString();if(typeOf(i)==='tv')i.watchDisposition=q==='upnext'?'following':q==='tbr'?'watch-later':'stopped';if(typeOf(i)==='book'&&q==='upnext')i.bookDisposition='';return i;}
export function isPlaylist(i){return typeOf(i)==='youtube'&&Boolean(i.featureConfig?.youtubePlaylist||i.playlistItems?.length||i.playlistType==='playlist'||i.raw?.kind==='youtube#playlist'||(i.type==='workout'&&i.provider==='youtube'&&i.providerId&&i.featureConfig?.youtubePlaylist===undefined));}
export function itemKey(item,type=typeOf(item)){
 const title=norm(item.title), author=norm(item.artistName||item.raw?.volumeInfo?.authors?.join(' ')||item.subtitle);
 if(type==='book')return 'book:'+title+':'+author;
 if(type==='artist')return 'artist:'+title;
 if(type==='song')return 'song:'+title+':'+author;
 if(item.providerId&&item.provider!=='manual')return type+':'+text(item.provider)+':'+text(item.providerId);
 if(type==='restaurant')return type+':'+title+':'+norm(item.raw?.formattedAddress||item.subtitle);
 if(type==='concert')return type+':'+title+':'+text(item.eventDate||item.eventMeta?.eventDate||item.releaseDate||item.date);
 return type+':'+title+(type==='movie'||type==='tv'?':'+text(item.releaseDate||item.raw?.release_date||item.raw?.first_air_date||item.subtitle).slice(0,4):'');
}
export function findMatch(items,raw,type){
 if(raw.id){const same=items.find(i=>i.id===raw.id);if(same)return same;}
 if(raw.providerId){const same=items.find(i=>typeOf(i)===type&&i.provider===raw.provider&&String(i.providerId)===String(raw.providerId));if(same)return same;}
 const k=itemKey(raw,type);return items.find(i=>typeOf(i)===type&&itemKey(i,type)===k)||null;
}
export function metadataGenres(raw,type){
 const x=raw.raw||{};
 const named=[...arr(raw.genres),...arr(raw.categories),...arr(x.volumeInfo?.categories),...arr(raw.classifications),...arr(x.genres),...arr(x.genre_ids).map(n=>(type==='tv'?TMDB_TV:TMDB_MOVIE)[n]),x.primaryGenreName,x.primaryTypeDisplayName?.text,raw.primaryTypeDisplayName];
 return [...new Set(named.map(v=>text(typeof v==='object'?v?.name:v)).filter(Boolean))];
}
export function candidate(raw,type){
 const r=raw.raw||{},genres=metadataGenres(raw,type);
 const releaseDate=dateOnly(text(raw.eventDate||raw.releaseDate||r.release_date||r.first_air_date||raw.publishedDate||r.volumeInfo?.publishedDate||raw.publishedAt).slice(0,10));
 return {sourceType:type,provider:text(raw.provider)||'manual',providerId:text(raw.providerId),title:text(raw.title||raw.name)||'Untitled',subtitle:text(raw.subtitle),image:text(raw.image),description:text(raw.description),genres,releaseDate,
  artistName:text(raw.artistName),pageCount:Number(raw.pageCount||r.volumeInfo?.pageCount||raw.progress?.totalPages||0),raw:r,
  eventDate:dateOnly(raw.eventDate||raw.eventMeta?.eventDate),eventTime:text(raw.eventTime||raw.eventMeta?.eventTime),venueName:text(raw.venueName||raw.eventMeta?.venueName),city:text(raw.city||raw.eventMeta?.city),ticketUrl:text(raw.ticketUrl||raw.eventMeta?.ticketUrl),classifications:arr(raw.classifications||raw.eventMeta?.classifications),playlistItems:arr(raw.playlistItems||raw.items),youtubePlaylist:Boolean(raw.youtubePlaylist||raw.featureConfig?.youtubePlaylist),id:raw.id};
}
export function newItem(raw,type){
 const c=candidate(raw,type),now=new Date().toISOString();
 const internal=type==='restaurant'||type==='recipe'?'food':type==='youtube'?'workout':['song','artist','concert'].includes(type)?'music':type;
 const sub={restaurant:'Restaurant',recipe:'Recipe',song:'Song',artist:'Artist',concert:'Concert',youtube:c.youtubePlaylist?'Playlist':'Workout'}[type]||'';
 return {id:uid(),sourceType:type,type:internal,typeLabel:TYPES[type].single,subcategory:sub,title:c.title,provider:c.provider,providerId:c.providerId,image:c.image,subtitle:c.subtitle,description:c.description,genres:c.genres,releaseDate:c.releaseDate,raw:c.raw,artistName:c.artistName,
  date:'',completedAt:'',createdAt:now,updatedAt:now,queueStatus:'library',active:false,rating:0,notes:'',comment:'',people:[],attachments:[],links:[],
  featureConfig:{findSource:c.provider==='manual'?'manual':'auto',progressMode:type==='tv'?'tv':type==='book'?'book':'none',youtubePlaylist:c.youtubePlaylist,repeatableLog:['restaurant','recipe','youtube','song','artist'].includes(type)},
  progress:type==='tv'?{nextSeason:1,nextEpisode:1}:type==='book'?{currentPage:0,totalPages:c.pageCount,readingPeriods:[]}:type==='youtube'&&c.youtubePlaylist?{currentIndex:0}:{},
  ...(c.playlistItems.length?{playlistItems:c.playlistItems}:{}),
  ...(type==='concert'?{eventMeta:{eventDate:c.eventDate||c.releaseDate,eventTime:c.eventTime,venueName:c.venueName,city:c.city,ticketUrl:c.ticketUrl,classifications:c.classifications},queueCalendarScheduled:true,calendarTracked:false}:{}),
 };
}
export function ensureItem(state,raw,type){
 const existing=findMatch(state.items,raw,type);if(existing)return existing;
 const i=newItem(raw,type);state.items.push(i);return i;
}
export function addLog(state,item,fields={}){
 const type=typeOf(item);if(!type)throw Error('Unsupported category');
 const date=dateOnly(fields.date||localToday());if(!date||date>localToday())throw Error('Choose a valid date on or before today.');
 const now=new Date().toISOString(),p=item.progress||={};
 let kind={movie:'movie-watched',tv:'episode-watched',book:'book-finished',restaurant:'restaurant-visit',recipe:'recipe-tried',youtube:'item-completed',song:'item-completed',artist:'item-completed',concert:'item-completed'}[type];
 const rec={id:uid(),sourceItemId:item.id,sourceType:item.sourceType||type,type:item.type,typeLabel:item.typeLabel||TYPES[type].single,subcategory:item.subcategory||'',date,showOnCalendar:true,title:item.title,subtitle:item.subtitle||'',notes:text(fields.notes),comment:'',people:[],rating:Math.min(5,Math.max(0,Number(fields.rating)||0)),image:item.image||'',provider:item.provider,providerId:item.providerId,createdAt:now,kind};
 if(type==='tv'){
   const season=Number(fields.season),episode=Number(fields.episode);
   if(!Number.isInteger(season)||season<0||!Number.isInteger(episode)||episode<1)throw Error('Enter a valid season and episode.');
   Object.assign(rec,{seasonNumber:season,episodeNumber:episode,runtimeMinutes:Number(fields.runtimeMinutes||0),subtitle:'S'+season+' E'+episode+(fields.episodeTitle?' · '+fields.episodeTitle:'')});
   const prior=state.history.filter(h=>h.sourceItemId===item.id&&h.kind===kind&&Number(h.seasonNumber)===season&&Number(h.episodeNumber)===episode).length;
   rec.rewatch=prior>0;rec.repeatIndex=prior+1;
   if(season*100000+episode>=Number(p.nextSeason||1)*100000+Number(p.nextEpisode||1)){
     p.nextSeason=Number(fields.nextSeason??season);p.nextEpisode=Number(fields.nextEpisode??episode+1);
   }
   item.completedAt='';setQueue(item,'upnext');
 }else if(type==='book'){
   const action=fields.bookAction||'finished',total=Math.max(0,Number(fields.totalPages||p.totalPages||0));
   const page=Math.max(0,Number(fields.page||0));p.totalPages=total;p.readingPeriods=arr(p.readingPeriods);
   if(total&&page>total)throw Error('Current page cannot exceed total pages.');
   if(action==='finished'){
     rec.kind=kind='book-finished';rec.subtitle=total?'Finished · '+total+' pages':'Finished';rec.pageCount=total;p.currentPage=total||Math.max(page,Number(p.currentPage||0));
     const period=p.readingPeriods.findLast(x=>!x.endDate&&x.startDate<=date);if(period)period.endDate=date;
     item.completedAt=date;setQueue(item,'library');
   }else{
     rec.kind=kind=action==='started'?'book-started':'book-reading';rec.subtitle=action==='started'?'Started reading':page?'Read to page '+page:'Reading progress';
     rec.currentPage=page;
     // Actual dated logs are saved; no artificial daily history is created.
     if(action==='started'&&!p.readingPeriods.some(x=>!x.endDate))p.readingPeriods.push({startDate:date,endDate:''});
     if(page)p.currentPage=page;item.completedAt='';setQueue(item,'upnext');
   }
 }else if(type==='youtube'&&isPlaylist(item)&&fields.videoId){
   rec.kind='youtube-completed';rec.videoId=text(fields.videoId);rec.playlistIndex=Number(fields.playlistIndex||0);rec.title=text(fields.videoTitle)||item.title;rec.subtitle=item.title;rec.image=text(fields.videoImage)||item.image||'';
   p.currentIndex=Math.max(Number(p.currentIndex||0),rec.playlistIndex+1);
   const length=arr(item.playlistItems).length;if(length&&p.currentIndex>=length){item.completedAt=date;setQueue(item,'library');}else{item.completedAt='';setQueue(item,'upnext');}
 }else{
   if(type==='movie'){const prior=state.history.filter(h=>h.sourceItemId===item.id&&h.kind===kind).length;rec.rewatch=prior>0;rec.repeatIndex=prior+1;rec.runtimeMinutes=Number(fields.runtimeMinutes||item.runtimeMinutes||0);}
   if(type==='concert'){item.calendarTracked=true;item.queueCalendarScheduled=false;}
   item.completedAt=date;setQueue(item,'library');
 }
 if(rec.rating)item.rating=rec.rating;
 if(type==='book'&&kind==='book-finished'){const n=state.history.filter(h=>h.sourceItemId===item.id&&h.kind===kind).length;rec.rewatch=n>0;rec.repeatIndex=n+1;}
 item.updatedAt=now;state.history.push(rec);return rec;
}
export function editLog(state,id,changes){
 const h=state.history.find(x=>String(x.id)===String(id));if(!h)throw Error('Log no longer exists.');
 const date=dateOnly(changes.date);if(!date||date>localToday())throw Error('Choose a valid date on or before today.');
 const previous=h.date,source=state.items.find(i=>i.id===h.sourceItemId);
 if(source&&previous!==date){
   if(source.date===previous)source.date='';
   if(source.completedAt===previous&&['movie-watched','book-finished','item-completed','restaurant-visit','recipe-tried'].includes(h.kind)){
     source.completedAt=date;
     if(h.kind==='book-finished')for(const p of arr(source.progress?.readingPeriods))if(p.endDate===previous&&p.startDate<=date)p.endDate=date;
   }
 }
 h.date=date;h.notes=text(changes.notes);h.rating=Math.min(5,Math.max(0,Number(changes.rating)||0));h.updatedAt=new Date().toISOString();return h;
}
export function deleteLog(state,id){
 const h=state.history.find(x=>String(x.id)===String(id));if(!h)return false;
 state.history=state.history.filter(x=>String(x.id)!==String(id));
 const i=state.items.find(i=>i.id===h.sourceItemId);
 if(i&&i.date===h.date)i.date='';
 if(i&&h.date&&i.completedAt===h.date&&['movie-watched','book-finished','item-completed','restaurant-visit','recipe-tried'].includes(h.kind)){
   i.completedAt=state.history.filter(r=>r.sourceItemId===i.id&&r.kind===h.kind&&dateOnly(r.date)).map(r=>r.date).sort().at(-1)||'';
 }
 return true;
}
export function monthBounds(month){const year=Number(month.slice(0,4)),m=Number(month.slice(5));const a=month+'-01';const end=new Date(Date.UTC(year,m,0)).toISOString().slice(0,10);return {start:a,end};}
export function monthShift(month,delta){const d=new Date(month+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+delta);return d.toISOString().slice(0,7);}
export function monthGrid(month){const {start,end}=monthBounds(month);const offset=new Date(start+'T12:00:00Z').getUTCDay();const first=shiftDate(start,-offset);const length=Math.ceil((offset+Number(end.slice(-2)))/7)*7;return Array.from({length},(_,i)=>shiftDate(first,i));}
export function diaryRows(state,start,end,today=localToday()){
 const items=new Map(state.items.map(i=>[i.id,i])),rows=[],has=new Set();
 const include=date=>dateOnly(date)&&date>=start&&date<=end&&date<=today;
 for(const h of state.history){const i=items.get(h.sourceItemId)||{},type=typeOf(i,h);if(!type||!include(h.date)||h.showOnCalendar===false||i.calendarHidden)continue;
  rows.push({...h,displayType:type,itemId:i.id||'',title:h.title||i.title||'Untitled',image:h.image||i.image||'',editable:Boolean(h.id)});if(h.sourceItemId)has.add(h.sourceItemId+'|'+h.date);
 }
 for(const i of state.items){const type=typeOf(i);if(!type||i.calendarHidden)continue;
  if(type==='concert'&&(i.queueCalendarScheduled===true||i.discoverCalendarOnly===true)&&i.calendarTracked!==true)continue;
  if(include(i.date)&&!has.has(i.id+'|'+i.date)&&!['upnext','tbr'].includes(queueOf(i))){rows.push({id:'item:'+i.id,itemId:i.id,date:i.date,title:i.title,displayType:type,kind:'dated-item',subtitle:i.subtitle,image:i.image,notes:i.notes,editable:false});has.add(i.id+'|'+i.date);}
  if(type==='book'){
   const periods=arr(i.progress?.readingPeriods).length?i.progress.readingPeriods:dateOnly(i.date)?[{startDate:i.date,endDate:i.completedAt||''}]:[];
   for(const p of periods){const from=[start,p.startDate].sort().at(-1),to=[end,today,p.endDate||today].sort()[0];if(!dateOnly(from)||!dateOnly(to)||from>to)continue;
    for(let d=from;d<=to;d=shiftDate(d,1)){const key=i.id+'|'+d;if(has.has(key))continue;has.add(key);rows.push({id:'range:'+key,itemId:i.id,date:d,title:i.title,displayType:type,kind:'book-reading-day',subtitle:'Reading period',image:i.image,editable:false});}
   }
  }
 }
 return rows.sort((a,b)=>a.date.localeCompare(b.date)||text(a.createdAt).localeCompare(text(b.createdAt)));
}
export function upcomingFromSaved(state,start,end){
 return state.items.flatMap(i=>{
   const type=typeOf(i);if(!type||i.calendarHidden)return [];
   const date=dateOnly(type==='concert'?(i.eventMeta?.eventDate||i.releaseDate||i.date):i.releaseDate);
   if(!date||date<start||date>end||i.completedAt&&type!=='tv')return [];
   return [{key:'saved:'+i.id,date,type,title:i.title,subtitle:i.subtitle,image:i.image,itemId:i.id,source:'Saved release'}];
 });
}
// Earlier imports sometimes had no record ID. Give them repeatable IDs on read,
 // allowing concurrent sync and diary edits while preserving the record itself.
export function normalizeHistory(values){
 const counts=new Map();
 return arr(values).map(h=>{
  if(h.id)return h;
  const signature=[h.sourceItemId,h.kind,h.date,h.createdAt,h.title,h.seasonNumber,h.episodeNumber,h.providerId,h.goodreadsBookId].map(text).join('|');
  let hash=2166136261;for(const c of signature)hash=Math.imul(hash^c.charCodeAt(0),16777619)>>>0;
  const occurrence=counts.get(signature)||0;counts.set(signature,occurrence+1);
  return {...h,id:'legacy-'+hash.toString(36)+'-'+occurrence};
 });
}
export function readState(raw={}){return {...raw,version:raw.version||4,items:arr(raw.items),history:normalizeHistory(raw.history),wrapped:raw.wrapped&&typeof raw.wrapped==='object'?raw.wrapped:{},streamlined:raw.streamlined&&typeof raw.streamlined==='object'?raw.streamlined:{}};}
export function getPrefs(state){return {...(state.streamlined?.prefs||{})};}
export function setPrefs(state,prefs){state.streamlined={...state.streamlined,prefs:{...getPrefs(state),...prefs}};}
export function visibleWrapData(state){
 const items=state.items.filter(i=>typeOf(i));
 const by=new Map(state.items.map(i=>[i.id,i]));
 const itemIds=new Set(items.map(i=>i.id));
 // Normalize old source types for the annual core without changing originals.
 const normalized=items.map(i=>({...i,sourceType:typeOf(i)}));
 const history=state.history.filter(h=>typeOf(by.get(h.sourceItemId)||{},h)&&(itemIds.has(h.sourceItemId)||!by.has(h.sourceItemId))).map(h=>({...h,sourceType:typeOf(by.get(h.sourceItemId)||{},h)}));
 return {items:normalized,history};
}
