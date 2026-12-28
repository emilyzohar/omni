import {TYPES,TYPE_KEYS,arr,text,norm,dateOnly,localToday,shiftDate,typeOf,itemKey,metadataGenres,candidate,findMatch,queueOf,getPrefs,upcomingFromSaved} from './core.js';
const decode=value=>{try{return typeof value==='string'?JSON.parse(value):value;}catch{return null;}};
const hash=s=>[...String(s)].reduce((a,c)=>Math.imul(a^c.charCodeAt(0),16777619)>>>0,2166136261);
export const stablePick=(values,seed)=>values[hash(seed)%Math.max(1,values.length)];
export function settingsFor(state,settings){const p=getPrefs(state);return {...settings,homeCity:p.city??(settings.homeCity||''),homeCountry:p.country||settings.homeCountry||settings.tmdbWatchRegion||'CA',tmdbWatchRegion:p.country||settings.tmdbWatchRegion||'CA',itunesCountry:p.country||settings.itunesCountry};}
export function compactCandidate(raw,type){const c=candidate(raw,type);return {...c,sourceType:type,providerId:c.providerId,description:c.description.slice(0,1200),genres:c.genres.slice(0,15),key:itemKey(c,type)};}
export function features(item,type=typeOf(item)){
 const tags=metadataGenres(item,type).map(x=>'genre:'+norm(x));
 const author=item.artistName||item.raw?.volumeInfo?.authors?.[0]||item.raw?.artistName;
 if(author)tags.push('creator:'+norm(author));
 if(type==='restaurant'){const c=item.cuisine||item.raw?.primaryTypeDisplayName?.text||item.raw?.primaryType;if(c)tags.push('cuisine:'+norm(c));}
 if(type==='youtube'&&item.subtitle)tags.push('channel:'+norm(item.subtitle));
 if(type==='concert')for(const a of arr(item.raw?._embedded?.attractions)) if(a.name)tags.push('creator:'+norm(a.name));
 return [...new Set(tags.filter(x=>!x.endsWith(':')))];
}
export function voteOf(state,key){return decode(state.streamlined?.votes?.[key])||null;}
export function voteOn(state,raw,type,value,date=localToday()){
 const r=compactCandidate(raw,type),old=voteOf(state,r.key);
 const votes={...(state.streamlined?.votes||{})};
 if(old?.value===value)delete votes[r.key];else votes[r.key]=JSON.stringify({value,date,type,features:features(r,type),item:r});
 state.streamlined={...state.streamlined,votes};
}
export function getDaily(state,type,date=localToday()){return decode(state.streamlined?.daily?.[date]?.[type])||null;}
export function saveDaily(state,type,items,date=localToday()){
 const daily={...(state.streamlined?.daily||{})};
 daily[date]={...(daily[date]||{}),[type]:JSON.stringify(items.slice(0,5))};
 // Keep recent batches for device consistency and repetition avoidance.
 for(const key of Object.keys(daily))if(key<shiftDate(date,-35))delete daily[key];
 state.streamlined={...state.streamlined,daily};
}
function weights(state,type){
 const w=new Map();const add=(tags,n)=>tags.forEach(t=>w.set(t,(w.get(t)||0)+n));
 const historyIds=new Set(state.history.filter(h=>h.date).map(h=>h.sourceItemId));
 for(const i of state.items.filter(i=>typeOf(i)===type)){
   const n=Number(i.rating||0),signal=i.recommended?3:n>=4?2:n>0&&n<=2?-1:historyIds.has(i.id)?0.65:queueOf(i)==='tbr'?0.75:0;
   if(signal)add(features(i,type),signal);
 }
 for(const raw of Object.values(state.streamlined?.votes||{})){const v=decode(raw);if(v?.type===type)add(arr(v.features),Number(v.value||0)*3);}
 return w;
}
export function rankCandidates(state,type,raw,date=localToday()){
 const seenRecent=new Set();
 for(const [day,cat] of Object.entries(state.streamlined?.daily||{}))if(day!==date&&day>=shiftDate(date,-7))for(const c of decode(cat[type])||[])seenRecent.add(c.key);
 const unique=new Map(),affinity=weights(state,type);
 for(const x of raw){if(!x?.title&&!x?.name)continue;const raw=x.title?x:{...x,title:x.name,provider:'lastfm',providerId:x.mbid||norm(x.artistName+' '+x.name),subtitle:x.artistName||'',raw:x};const c=compactCandidate(raw,type);if(!c.key||unique.has(c.key))continue;
  const vote=voteOf(state,c.key);if(vote?.value<0)continue;
  const saved=findMatch(state.items,c,type);if(saved&&type!=='recipe'&&!(type==='youtube'&&c.youtubePlaylist))continue;
  const tags=features(c,type),fit=tags.reduce((a,t)=>a+(affinity.get(t)||0),0)/Math.max(1,Math.sqrt(tags.length));
  const noise=(hash(date+'|'+c.key)%1000)/1000;
  const score=fit+(vote?.value===1?1.5:0)+(seenRecent.has(c.key)?-20:0)+noise*2;
  unique.set(c.key,{...c,score});
 }
 const sorted=[...unique.values()].sort((a,b)=>b.score-a.score||a.key.localeCompare(b.key));
 // Keep four personalized choices and a rotating exploratory choice when possible.
 const top=sorted.slice(0,4),novel=sorted.slice(4).filter(c=>!seenRecent.has(c.key));
 if(sorted.length>4)top.push(stablePick(novel.length?novel:sorted.slice(4,5),date+'|'+type+'|explore'));
 return top.map(({score,...c})=>c);
}
function seeds(state,type){
 const positives=Object.values(state.streamlined?.votes||{}).map(decode).filter(v=>v?.type===type&&v.value>0).sort((a,b)=>String(b.date).localeCompare(a.date)).map(v=>v.item).filter(Boolean);
 const saved=state.items.filter(i=>typeOf(i)===type).sort((a,b)=>(Number(b.recommended)*5+Number(b.rating||0))-(Number(a.recommended)*5+Number(a.rating||0)));
 return [...positives,...saved];
}
const getList=x=>Array.isArray(x)?x:arr(x?.results);
export async function dailyRecommendations(state,type,api,baseSettings,date=localToday()){
 if(!TYPE_KEYS.includes(type))throw Error('Unsupported recommendation category');
 const existing=getDaily(state,type,date);if(existing)return {items:existing,cached:true,errors:[]};
 const settings=settingsFor(state,baseSettings),seed=seeds(state,type),best=seed[0],w=weights(state,type);
 const favored=[...w].filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1])[0]?.[0]?.split(':').slice(1).join(':');
 const page=1+hash(date+type)%4,requests=[];
 const add=fn=>requests.push(Promise.resolve().then(fn));
 const today=date;
 if(type==='movie'||type==='tv'){
   const providerIds=arr(state.discoverPrefs?.streamingProviderIds);
   add(()=>api.getTMDBDiscover(type,page,settings,{beforeDate:today,providerIds,minVotes:50}));
   if(best?.providerId&&best.provider==='tmdb')add(()=>api.getTMDBRecommendations(type,best.providerId,settings));
   else add(()=>api.getTrending(type,settings));
 }else if(type==='book'){
   const subject=best?.genres?.[0]||favored||stablePick(['fiction','mystery','literary fiction','history','biography'],date);
   add(()=>api.getBookFeed((page-1)*12,settings,{query:'subject:'+subject,maxResults:20}));
   if(best?.provider==='googleBooks'&&best.providerId)add(()=>api.getBookRecommendations(best.providerId,settings));
 }else if(type==='restaurant'){
   if(!settings.homeCity)throw Error('Set your city in Profile to get nearby restaurant recommendations.');
   const cuisine=best?.raw?.primaryTypeDisplayName?.text||best?.genres?.[0]||stablePick(['Italian restaurants','Thai restaurants','brunch restaurants','Japanese restaurants','Mediterranean restaurants','Mexican restaurants'],date);
   add(()=>api.searchRestaurants(cuisine,settings,{pageSize:20,city:settings.homeCity,minRating:4}));
 }else if(type==='recipe'){
   // Personal collection only: no fabricated or public recipes mixed in.
   return {items:rankCandidates(state,type,state.items.filter(i=>typeOf(i)==='recipe'),date),cached:false,errors:[]};
 }else if(type==='youtube'){
   const topic=favored&&favored.length<60?favored:stablePick(['20 minute strength workout','Pilates workout','low impact cardio workout','mobility workout','full body dumbbell workout'],date);
   add(()=>api.searchYouTubeVideos(topic,settings,{maxResults:20}));
   add(()=>api.searchYouTubePlaylists(topic,settings,{maxResults:12}));
 }else if(type==='song'){
   if(best?.artistName&&settings.lastfmApiKey)add(()=>api.getLastFmSimilarTracks(best.artistName,best.title,settings,25));
   if(settings.lastfmApiKey)add(()=>api.getLastFmChartTopTracks(settings,30,page));
   else add(()=>api.searchSongs(best?.artistName||favored||stablePick(['indie pop','alternative','soul','jazz','folk'],date),settings));
 }else if(type==='artist'){
   if(best&&settings.lastfmApiKey)add(()=>api.getLastFmSimilarArtists(best.title,settings,24));
   if(settings.lastfmApiKey)add(()=>api.getLastFmChartTopArtists(settings,30,page));
   else add(()=>api.searchArtists(best?.title||favored||stablePick(['indie','folk','soul','jazz','alternative'],date),settings));
 }else if(type==='concert'){
   if(!settings.homeCity)throw Error('Set your city in Profile to get local concert recommendations.');
   add(()=>api.getUpcomingEvents(settings,{classificationName:'Music',city:settings.homeCity,size:40,startDateTime:today+'T00:00:00Z'}));
 }
 const results=await Promise.allSettled(requests);
 const raw=results.flatMap(r=>r.status==='fulfilled'?getList(r.value):[]);
 if(type==='youtube')raw.push(...state.items.filter(i=>typeOf(i)==='youtube'&&i.featureConfig?.youtubePlaylist));
 const errors=results.filter(x=>x.status==='rejected').map(r=>String(r.reason?.message||'Catalogue unavailable'));
 if(!raw.length&&errors.length)throw Error(errors[0]);
 return {items:rankCandidates(state,type,raw,date),cached:false,errors};
}
const recentMemo=new Map();
function memo(key,loader,ttl=30*60*1000){
 const old=recentMemo.get(key);if(old&&Date.now()-old.time<ttl)return old.promise;
 const promise=Promise.resolve().then(loader).catch(e=>{recentMemo.delete(key);throw e});recentMemo.set(key,{time:Date.now(),promise});return promise;
}
export async function trackedUpcoming(state,api,settings,start,end){
 const fixed=upcomingFromSaved(state,start,end);
 const shows=state.items.filter(i=>typeOf(i)==='tv'&&i.provider==='tmdb'&&i.providerId&&queueOf(i)==='upnext'&&i.watchDisposition!=='stopped');
 const out=[...fixed],errors=[];
 for(let i=0;i<shows.length;i+=4){await Promise.all(shows.slice(i,i+4).map(async show=>{
   try{const info=await memo('series:'+show.providerId,()=>api.getTVDetails(show.providerId,settings));
     const next=info?.next_episode_to_air;if(!next)return;
     let eps=[next];try{const season=await memo('season:'+show.providerId+':'+next.season_number,()=>api.getTVSeason(show.providerId,next.season_number,settings));eps=[...arr(season?.episodes),next];}catch{}
     for(const e of eps){const date=dateOnly(e.air_date);if(!date||date<start||date>end)continue;
      const key='ep:'+show.id+':'+e.season_number+':'+e.episode_number;
      if(out.some(r=>r.key===key))continue;
      out.push({key,date,type:'tv',title:show.title,subtitle:'S'+e.season_number+' E'+e.episode_number+(e.name?' · '+e.name:''),image:show.image,itemId:show.id,source:'Tracked episode'});
     }
   }catch(e){errors.push(show.title);}
 }));}
 return {rows:out.sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title)),errors};
}
export async function newReleases(state,type,api,baseSettings,mode='upcoming',today=localToday()){
 const settings=settingsFor(state,baseSettings),start=mode==='new'?shiftDate(today,-60):today,end=mode==='new'?today:shiftDate(today,180);
 let raw=[];
 if(type==='movie'||type==='tv'){
   const opts={afterDate:start,beforeDate:end,sortBy:mode==='new'?'popularity.desc':type==='tv'?'first_air_date.asc':'primary_release_date.asc',minVotes:mode==='new'?20:0,...(type==='movie'?{region:settings.tmdbWatchRegion}:{})};
   raw=getList(await api.getTMDBDiscover(type,1,settings,opts));
 }else if(type==='book'){
   if(mode==='new')raw=await api.getNewBooks(settings);
   else raw=state.items.filter(i=>typeOf(i)==='book');
 }else if(type==='concert'){
   if(mode==='new')return [];
   if(!settings.homeCity)throw Error('Set your city in Profile to see nearby concerts.');
   raw=await api.getUpcomingEvents(settings,{classificationName:'Music',city:settings.homeCity,size:50,startDateTime:start+'T00:00:00Z',endDateTime:end+'T23:59:59Z'});
 }else if(type==='song'){
   raw=state.items.filter(i=>typeOf(i)==='song'); // No authoritative future song catalogue in existing APIs.
 }else return [];
 return arr(raw).map(r=>compactCandidate(r,type)).filter(r=>r.releaseDate&&r.releaseDate>=start&&r.releaseDate<=end).sort((a,b)=>mode==='new'?b.releaseDate.localeCompare(a.releaseDate):a.releaseDate.localeCompare(b.releaseDate));
}
