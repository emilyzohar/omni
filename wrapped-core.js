// Annual Wrapped: pure, deterministic analytics and preference ranking.
export const WRAP_VERSION = 1;
export const QUIZ_TYPES = { movie:'Movies', book:'Books', tv:'TV shows', restaurant:'Restaurants' };
export const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const LABELS = {tv:'TV shows', movie:'Movies', book:'Books', restaurant:'Restaurants', recipe:'Recipes', food:'Food', game:'Games', 'video-game':'Video games', 'board-game':'Board games', music:'Music', artist:'Artists', song:'Songs', concert:'Concerts', event:'Events', activity:'Activities', class:'Classes', workout:'Workouts', shopping:'Shopping', youtube:'YouTube', reminder:'Reminders', place:'Places', other:'Other'};
const text = v => String(v ?? '').trim();
const key = v => text(v).toLowerCase();
const positive = v => Number.isFinite(Number(v)) && Number(v)>0 ? Number(v) : 0;
const list = v => Array.isArray(v) ? [...v] : v ? [v] : [];
const day = v => {
  const s = text(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  const d = new Date(s+'T00:00:00Z');
  return Number.isFinite(+d) && d.toISOString().slice(0,10)===s ? s : '';
};
export const localToday = () => { const d=new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); };
function source(item={}, record={}) {
  const kind=record.kind;
  if(kind==='episode-watched'||kind==='series-watched') return 'tv';
  if(kind==='movie-watched') return 'movie';
  if(kind==='book-finished'||kind==='book-reading-day') return 'book';
  if(kind==='restaurant-visit') return 'restaurant';
  if(kind==='recipe-tried') return 'recipe';
  if(kind==='class-attended') return 'class';
  if(kind==='reminder-completed') return 'reminder';
  const s=key(record.sourceType||item.sourceType||record.type||item.type);
  const sub=key(record.subcategory||item.subcategory);
  if(s==='food' && ['restaurant','recipe'].includes(sub)) return sub;
  if(s==='game' && ['board game','video game'].includes(sub)) return sub.replace(' ','-');
  if(s==='music' && ['artist','song','concert'].includes(sub)) return sub;
  if(s==='event' && sub==='concert') return 'concert';
  if(record.kind==='youtube-completed' || record.provider==='youtube' || item.provider==='youtube') return 'youtube';
  return s||'other';
}
function category(item, record, type) {
  // Keep the user's custom display types (e.g. workouts backed by YouTube).
  const display = text(record.typeLabel||item.typeLabel);
  const raw = key(record.type||item.type);
  if(type==='youtube' && raw && raw!=='youtube') return display||LABELS[raw]||raw;
  if((type==='other'||!LABELS[type]) && display && key(display)!=='other') return display;
  return LABELS[type]||display||type;
}
function identity(item, record, type) {
  const provider=key(item.provider||record.provider);
  const pid=text(item.providerId||record.providerId);
  if(pid && provider && provider!=='manual') return type+':'+provider+':'+pid;
  const title=type==='class' ? record.title : item.title||record.title;
  if(type==='class' || (record.kind==='repeatable-log' && !['movie','book','tv','restaurant'].includes(type))) return type+':'+key(title||record.title);
  return type+':'+text(item.id||record.sourceItemId||key(title)||record.id);
}
function genres(item,record) {
  return [...new Set(list(item.genres?.length?item.genres:record.genres||item.raw?.genres||item.raw?.volumeInfo?.categories||item.eventMeta?.classifications||item.raw?.primaryGenreName).flatMap(g=>{
    const s=text(typeof g==='object'?g?.name:g);
    if(!s) return [];
    if(/^(sci[- ]?fi|science fiction) & fantasy$/i.test(s)) return ['Science Fiction','Fantasy'];
    if(/^action & adventure$/i.test(s)) return ['Action','Adventure'];
    if(/^sci[- ]?fi$/i.test(s)) return ['Science Fiction'];
    return [s];
  }))];
}
function cuisine(item) {
  const raw=item.raw||{};
  const name=text(raw.primaryTypeDisplayName?.text||raw.primaryTypeDisplayName||raw.primaryType||item.placeMeta?.primaryTypeDisplayName);
  if(!name || /^(restaurant|food|point_of_interest|establishment)$/i.test(name)) return '';
  return name.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
}
function candidate(item,record,type) {
  const release=text(item.releaseDate||record.releaseDate||item.raw?.release_date||item.raw?.first_air_date||item.raw?.volumeInfo?.publishedDate);
  const title=type==='class' ? record.title : item.title||record.title;
  const authors=list(item.raw?.volumeInfo?.authors||item.raw?.authors);
  return {
    id:identity(item,record,type), type, title:text(title)||'Untitled',
    subtitle:text(item.subtitle|| (type==='book'?authors.join(', '):'') || (type==='restaurant'?item.placeMeta?.formattedAddress:'') || ''),
    image:text(item.image||record.image), genres:genres(item,record), releaseYear:/^\d{4}/.test(release)?release.slice(0,4):'',
    language:text(item.raw?.original_language||''), cuisine:type==='restaurant'?cuisine(item):'',
    authors:type==='book'?authors.map(text).filter(Boolean):[],
    artist:text(item.artistName||item.raw?.artistName||''), venue:text(item.eventMeta?.venueName||''),
    rating:positive(record.rating), recommended:!!item.recommended
  };
}
function rangeDays(start,end,year,through) {
  const lo=[start,year+'-01-01'].sort().at(-1);
  const hi=[end,year+'-12-31',through].sort()[0];
  if(!day(lo)||!day(hi)||lo>hi) return [];
  const dates=[];
  for(let d=new Date(lo+'T00:00:00Z');d.toISOString().slice(0,10)<=hi;d.setUTCDate(d.getUTCDate()+1)) dates.push(d.toISOString().slice(0,10));
  return dates;
}
function countMap(values) {
  const counts=new Map();
  for(const value of values.filter(Boolean)) {
    const id=key(value); const old=counts.get(id);
    counts.set(id,{label:old?.label||value,count:(old?.count||0)+1});
  }
  return [...counts.values()].sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label));
}
function minuteValue(item,rec,type) {
  if(type==='tv' && rec.kind==='episode-watched') return positive(rec.runtimeMinutes||rec.runtime||item.tvMeta?.episodeRuntimeMinutes||item.raw?.episode_run_time?.[0]);
  if(type==='movie') return positive(rec.runtimeMinutes||rec.runtime||item.runtimeMinutes||item.raw?.runtime);
  return 0;
}
export function availableYears(items=[],history=[],today=localToday()) {
  const years=new Set([Number(today.slice(0,4))]);
  const add=d=>{ if(day(d)&&d<=today) years.add(Number(d.slice(0,4))); };
  history.forEach(h=>add(h.date));
  for(const item of items) {
    add(item.date);
    const periods=list(item.progress?.readingPeriods);
    if(item.activityMeta?.startDate) periods.push({...item.activityMeta});
    for(const p of periods){
      const a=day(p.startDate), b=day(p.endDate)||today;
      if(a&&a<=today&&b>=a) for(let y=Number(a.slice(0,4));y<=Math.min(Number(b.slice(0,4)),Number(today.slice(0,4)));y++) years.add(y);
    }
  }
  return [...years].sort((a,b)=>b-a);
}
export function buildYearWrap({items=[],history=[],year,today=localToday()}) {
  year=Number(year); const y=String(year);
  if(!Number.isInteger(year)||year<1000||year>9999) throw Error('Invalid year');
  const byId=new Map(items.map(i=>[i.id,i]));
  const rows=[]; const seen=new Set(); const datedHistoryKey=new Set(); const periodDays=new Set();
  let undatedHistory=0;
  function add(item,record,date,kind=record.kind||'dated-item') {
    if(!day(date)||date>today||!date.startsWith(y+'-')) return;
    const type=source(item,record);
    const c=candidate(item,record,type);
    const id=String(record.id||[c.id,date,kind,record.seasonNumber,record.episodeNumber,record.videoId].join('|'));
    if(seen.has(id)) return; seen.add(id);
    const minutes=minuteValue(item,record,type);
    const pages=kind==='book-finished' ? positive(record.pageCount||item.progress?.totalPages||item.raw?.volumeInfo?.pageCount||text(record.subtitle).match(/(\d+) pages/i)?.[1]) : 0;
    rows.push({id,date,kind,type,category:category(item,record,type),title:type==='class'||kind==='repeatable-log'||kind==='youtube-completed'?text(record.title)||c.title:c.title,
      candidate:c, rating:positive(record.rating),minutes,pages,rewatch:record.rewatch===true, people:list(record.people||item.people).map(text).filter(Boolean),
      season:record.seasonNumber??null,episode:record.episodeNumber??null,videoId:text(record.videoId)});
  }
  for(const record of history) {
    if(!day(record.date)) {undatedHistory++;continue;}
    const item=byId.get(record.sourceItemId)||{};
    // A series completion dated separately is not an episode; never invent episodes.
    const type=source(item,record);
    if(record.sourceItemId) datedHistoryKey.add(record.sourceItemId+'|'+record.date);
    add(item,record,record.date);
  }
  for(const item of items) {
    const type=source(item);
    const id=text(item.id);
    const periods=list(item.progress?.readingPeriods);
    if(type==='book') {
      if(!periods.length && ['tbr','upnext'].includes(item.queueStatus) && item.calendarTracked!==true && !day(item.completedAt))continue;
      const reading=periods.length?periods:(day(item.date)?[{startDate:item.date,endDate:item.completedAt||''}]:[]);
      for(const p of reading) {
        const a=day(p.startDate),end=day(p.endDate);
        if(!a) continue;
        for(const date of rangeDays(a,end||today,y,today)) {
          const k=id+'|'+date;
          if(periodDays.has(k)) continue; periodDays.add(k);
          add(item,{id:'read:'+k,kind:'book-reading-day',title:item.title},date);
        }
        // A dated end matches explicit completion only; paused reading is not a finish.
        if(end && day(item.completedAt)===end && !datedHistoryKey.has(id+'|'+end)) {
          add(item,{id:'finish:'+id+'|'+end,kind:'book-finished',title:item.title},end);
        }
      }
      continue;
    }
    if(['event','concert'].includes(type) && (item.queueCalendarScheduled===true && item.calendarTracked!==true || item.discoverCalendarOnly===true && item.calendarTracked!==true)) continue;
    if((item.queueStatus==='tbr'||item.queueStatus==='upnext') && item.calendarTracked!==true && !item.completedAt && !['activity'].includes(type)) continue;
    if(type==='activity'||item.activityMeta?.startDate) {
      const a=day(item.activityMeta?.startDate||item.date), b=day(item.activityMeta?.endDate)||a;
      if(a) for(const date of rangeDays(a,b,y,today)) {
        if(!datedHistoryKey.has(id+'|'+date)) add(item,{id:'activity:'+id+'|'+date,kind:'activity-day',title:item.title},date);
      }
    } else if(day(item.date) && !datedHistoryKey.has(id+'|'+item.date)) {
      const kind=type==='movie'?'movie-watched':type==='restaurant'?'restaurant-visit':type==='tv'?'series-watched':type==='recipe'?'recipe-tried':'dated-item';
      add(item,{id:'item:'+id+'|'+item.date,kind,title:item.title,rating:item.rating},item.date);
    }
  }
  // Reading ranges represent inferred active calendar days, not daily reading sessions.
  // If a finish is logged on a reading day, keep the completion and count one day.
  const bookFinishDays=new Set(rows.filter(r=>r.kind==='book-finished').map(r=>r.candidate.id+'|'+r.date));
  const logs=rows.filter(r=>r.kind!=='book-reading-day'||!bookFinishDays.has(r.candidate.id+'|'+r.date)).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
  const categoryLabels=new Map();
  for(const r of logs){const k=key(r.category);if(!categoryLabels.has(k))categoryLabels.set(k,r.category);r.category=categoryLabels.get(k);}
  const unique=new Map();
  const monthly=MONTHS.map((month,i)=>({month,index:i+1,total:0,types:Object.create(null),metrics:{episodes:0,moviePlays:0,bookFinishes:0,visits:0},uniqueTitles:Object.create(null)}));
  const daily=Object.create(null);
  const monthUnique=MONTHS.map(()=>new Map());
  for(const r of logs){
    const c=unique.get(r.candidate.id)||{...r.candidate,category:r.category,logs:0,firstDate:r.date,lastDate:r.date,finished:0,episodes:0,visits:0};
    c.logs++; c.lastDate=r.date;
    if(r.kind==='book-finished') c.finished++;
    if(r.kind==='episode-watched') c.episodes++;
    if(r.kind==='restaurant-visit') c.visits++;
    unique.set(c.id,c);
    const m=monthly[Number(r.date.slice(5,7))-1];m.total++;m.types[r.category]=(m.types[r.category]||0)+1;
    const sets=monthUnique[m.index-1];
    if(!sets.has(r.category))sets.set(r.category,new Set());
    sets.get(r.category).add(r.candidate.id);
    if(r.kind==='episode-watched')m.metrics.episodes++;
    if(r.kind==='movie-watched')m.metrics.moviePlays++;
    if(r.kind==='book-finished')m.metrics.bookFinishes++;
    if(r.kind==='restaurant-visit')m.metrics.visits++;
    daily[r.date]=(daily[r.date]||0)+1;
  }
  monthly.forEach((m,i)=>{for(const [label,set] of monthUnique[i])m.uniqueTitles[label]=set.size;});
  const titles=[...unique.values()];
  const genreGroups=Object.fromEntries(['movie','tv','book','music','song','artist','event','concert','game','video-game','board-game'].map(t=>{
    const pool=titles.filter(c=>c.type===t);
    return [t,{total:pool.length,known:pool.filter(c=>c.genres.length).length,counts:countMap(pool.flatMap(c=>c.genres))}];
  }));
  const typeCounts=countMap(logs.map(r=>r.category)).map(c=>({...c,unique:titles.filter(t=>t.category===c.label).length}));
  const byType=t=>titles.filter(c=>c.type===t);
  const movieLogs=logs.filter(r=>r.kind==='movie-watched');
  const episodeLogs=logs.filter(r=>r.kind==='episode-watched');
  const finishes=logs.filter(r=>r.kind==='book-finished');
  const visits=logs.filter(r=>r.kind==='restaurant-visit');
  const ratings=logs.filter(r=>r.rating>0&&r.rating<=5);
  const runtimeLogs=[...movieLogs,...episodeLogs];
  const days=Object.keys(daily).sort();
  let streak=0, longestStreak=0,last=0;
  for(const date of days){const n=Date.parse(date);streak=n-last===86400000?streak+1:1;longestStreak=Math.max(streak,longestStreak);last=n;}
  const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(label=>({label,count:0}));
  for(const r of logs) weekdays[new Date(r.date+'T00:00:00Z').getUTCDay()].count++;
  return {
    version:WRAP_VERSION,year,asOf:today,totalLogs:logs.length,totalTitles:titles.length,
    counts:{movies:byType('movie').length,moviePlays:movieLogs.length,tv:byType('tv').length,episodes:episodeLogs.length,
      uniqueEpisodes:new Set(episodeLogs.map(r=>r.season!=null&&r.episode!=null?r.candidate.id+'|'+r.season+'|'+r.episode:r.id)).size,
      books:byType('book').length,booksFinished:new Set(finishes.map(r=>r.candidate.id)).size,bookFinishes:finishes.length,
      restaurants:byType('restaurant').length,visits:visits.length,readingDays:new Set(logs.filter(r=>r.type==='book').map(r=>r.date)).size,
      minutes:runtimeLogs.reduce((a,r)=>a+r.minutes,0),runtimeKnown:runtimeLogs.filter(r=>r.minutes>0).length,runtimeTotal:runtimeLogs.length,
      pages:finishes.reduce((a,r)=>a+r.pages,0),pagesKnown:finishes.filter(r=>r.pages>0).length,rewatches:logs.filter(r=>r.rewatch).length,
      activeDays:days.length,longestStreak,undatedHistory},
    monthly,daily,weekdays,typeCounts,titles,genreGroups,
    screenGenres:countMap(titles.filter(c=>['tv','movie'].includes(c.type)).flatMap(c=>c.genres)),
    genresKnown:titles.filter(c=>['tv','movie'].includes(c.type)&&c.genres.length).length,
    cuisines:countMap(byType('restaurant').map(c=>c.cuisine)),
    decades:countMap(titles.filter(c=>['tv','movie','book'].includes(c.type)&&c.releaseYear).map(c=>Math.floor(Number(c.releaseYear)/10)*10+'s')).sort((a,b)=>a.label.localeCompare(b.label)),
    languages:countMap(titles.filter(c=>['tv','movie'].includes(c.type)).map(c=>c.language)),
    people:countMap(logs.flatMap(r=>[...new Set(r.people)])),artists:countMap(titles.filter(c=>['music','song','concert','artist'].includes(c.type)).map(c=>c.artist)),
    venues:countMap(titles.map(c=>c.venue)),authors:countMap(byType('book').flatMap(c=>c.authors)),
    ratings:{count:ratings.length,average:ratings.length?ratings.reduce((a,r)=>a+r.rating,0)/ratings.length:null,distribution:countMap(ratings.map(r=>String(r.rating))).sort((a,b)=>Number(a.label)-Number(b.label))},
    // Compact audit/export data; excludes free-text notes and attachments.
    logs:logs.map(({candidate,...r})=>({...r,titleId:candidate.id}))
  };
}
// Maintain a sorted top five. Binary-insert every candidate, discarding only
// those below fifth. The result is exact for consistent pairwise preferences.
export function createQuiz(candidates,random=Math.random) {
  const pool=candidates.map(c=>({...c}));
  for(let i=pool.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
  return {version:1,pool,choices:[]};
}
export function quizProgress(quiz) {
  const pool=quiz?.pool||[], choices=quiz?.choices||[];
  const top=[];let cursor=0,used=0;
  for(const c of pool){
    if(!top.length){top.push(c);cursor++;continue;}
    let low=0,high=top.length;
    while(low<high){
      const mid=Math.floor((low+high)/2);
      if(used>=choices.length) return {done:false,top,cursor,total:pool.length,used,pair:[c,top[mid]]};
      const pick=choices[used++];
      if(pick===c.id) high=mid;else if(pick===top[mid].id) low=mid+1;else throw Error('Invalid saved comparison');
    }
    top.splice(low,0,c);if(top.length>5)top.pop();cursor++;
  }
  return {done:true,top,cursor,total:pool.length,used,pair:[]};
}

// The live annual recap opens for the last fourteen calendar days.
export function wrappedYears({items=[],history=[],saved={},today=localToday()}={}) {
  const year=Number(today.slice(0,4));
  return [...new Set([...availableYears(items,history,today),...Object.keys(saved).map(Number)])]
    .filter(y=>Number.isInteger(y)&&y>=1000&&(y<year||y===year&&today>=year+'-12-18')).sort((a,b)=>b-a);
}
export function readArchive(value,year) {
  try { const w=typeof value==='string'?JSON.parse(value):value;return w?.version===WRAP_VERSION&&w.year===year?w:null; }
  catch {return null;}
}
// Archived years are frozen; Dec 31 is provisional until the calendar year closes.
// Catch up on the next launch if the app was closed. Preserve existing historical snapshots.
export function annualArchivePlan({items=[],history=[],saved={},today=localToday()}={}) {
  const current=Number(today.slice(0,4)),result=[];
  for(const year of wrappedYears({items,history,saved,today})) {
    const end=year+'-12-31';
    if(today<end)continue;
    const old=readArchive(saved[year]?.archive,year);
    if(year<current&&old&&old.archiveStatus!=='provisional')continue;
    const model=buildYearWrap({items,history,year,today:end});
    if(!model.totalLogs&&!old)continue;
    // If a previous provisional snapshot contains more data than an incomplete local
    // library, use it rather than losing the saved year on an offline device.
    const snapshot=year<current&&old?.archiveStatus==='provisional'&&!model.totalLogs?old:model;
    const archive=JSON.stringify({...snapshot,asOf:end,archiveStatus:year===current?'provisional':'final'});
    if(archive!==saved[year]?.archive)result.push({year,archive});
  }
  return result;
}
export const visibleWrappedTypes = w=>w.typeCounts.filter(t=>!/game/i.test(t.label));
// All drill-downs use the exact frozen dated rows behind the displayed recap.
export const FULL_MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
export function wrapEntries(w,filter={}) {
  const ids=Array.isArray(filter.titleIds)?new Set(filter.titleIds):null;
  const categories=Array.isArray(filter.categories)?new Set(filter.categories):null;
  const kinds=Array.isArray(filter.kinds)?new Set(filter.kinds):null;
  const dates=Array.isArray(filter.dates)?new Set(filter.dates):null;
  return (w.logs||[]).filter(r=>
    (!filter.month||Number(r.date.slice(5,7))===Number(filter.month)) &&
    (!filter.date||r.date===filter.date) && (!dates||dates.has(r.date)) && (!filter.start||r.date>=filter.start) &&
    (!filter.end||r.date<=filter.end) && (!categories||categories.has(r.category)) &&
    (!ids||ids.has(r.titleId)) && (!kinds||kinds.has(r.kind)));
}
export function groupWrapEntries(w,filter={}) {
  const titles=new Map((w.titles||[]).map(t=>[t.id,t]));
  const grouped=new Map();
  for(const row of wrapEntries(w,filter)){
    const id=row.titleId||[row.type,row.title].join('|');
    if(!grouped.has(id))grouped.set(id,{id,title:titles.get(id)||{id,title:row.title||'Untitled',type:row.type,category:row.category,image:''},entries:[]});
    grouped.get(id).entries.push(row);
  }
  return [...grouped.values()].sort((a,b)=>a.entries[0].date.localeCompare(b.entries[0].date)||a.title.title.localeCompare(b.title.title));
}
// Use distinct titles, not repeated episodes or inferred reading days, for taste.
export function tasteBreakdowns(w) {
  const titles=w.titles||[],result=[];
  const screen=titles.filter(t=>['movie','tv'].includes(t.type));
  function group(id,label,pool,values,note) {
    const map=new Map();let known=0;
    for(const t of pool){
      const unique=new Map(list(values(t)).map(x=>text(x)).filter(Boolean).map(x=>[key(x),x]));
      if(unique.size)known++;
      for(const [k,label] of unique){
        if(!map.has(k))map.set(k,{label,titleIds:[]});
        map.get(k).titleIds.push(t.id);
      }
    }
    const rows=[...map.values()].map(r=>({...r,count:r.titleIds.length})).sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label));
    if(rows.length)result.push({id,label,known,total:pool.length,note,rows});
  }
  for(const [type,label] of [['movie','Film genres'],['tv','TV genres'],['book','Book genres']]){
    group(type+'-genres',label,titles.filter(t=>t.type===type),t=>t.genres,'Titles can have more than one genre.');
  }
  group('screen-decades','Release decades',screen,t=>/^\d{4}$/.test(t.releaseYear||'')?Math.floor(Number(t.releaseYear)/10)*10+'s':'','Original release decade of films and shows.');
  let langNames;
  try{langNames=new Intl.DisplayNames(['en'],{type:'language'});}catch{}
  group('screen-languages','Original languages',screen,t=>{
    const lang=text(t.language).toLowerCase();
    if(!lang||lang==='und'||lang==='zxx')return '';
    try{return langNames?.of(lang)||lang;}catch{return lang;}
  },'Original screen language, not your audio or subtitle setting.');
  group('cuisines','Restaurant categories',titles.filter(t=>t.type==='restaurant'),t=>t.cuisine,'From saved restaurant metadata.');
  group('music-artists','Music artists',titles.filter(t=>['music','song','concert','artist'].includes(t.type)),t=>t.type==='artist'?t.title:t.artist,'Distinct logged music titles and artists.');
  const repeatKinds=['movie-watched','restaurant-visit','recipe-tried','book-finished'];
  const revisited=groupWrapEntries(w,{kinds:repeatKinds}).filter(g=>g.entries.length>1).sort((a,b)=>b.entries.length-a.entries.length||a.title.title.localeCompare(b.title.title));
  if(revisited.length)result.push({id:'revisited',label:'Rewatched & revisited',note:'Repeat film watches, visits, recipes and completed reads. Episodes and inferred reading days are not counted here.',rows:revisited.map(g=>({label:g.title.title,count:g.entries.length,titleIds:[g.id],kinds:repeatKinds})),countsEntries:true});
  return result;
}
// Year-end notes, phrased descriptively; each note can open its matching entries.
export function yearStory(w) {
  if(!w.totalLogs)return [];
  const stories=[];
  const peak=[...w.monthly].sort((a,b)=>b.total-a.total)[0];
  const genre=w.screenGenres[0];
  if(genre){
    const ids=w.titles.filter(t=>['movie','tv'].includes(t.type)&&(t.genres||[]).some(g=>key(g)===key(genre.label))).map(t=>t.id);
    stories.push({title:'Top screen genre',feature:genre.label,detail:genre.count+' distinct films and TV shows',filter:{titleIds:ids},kind:'genre',marker:String(genre.count)});
  }
  if(peak?.total){
    const top=Object.entries(peak.types).sort((a,b)=>b[1]-a[1])[0];
    stories.push({title:'Busiest month',feature:FULL_MONTHS[peak.index-1],detail:peak.total+' dated entries'+(top?' · '+top[0]+': '+top[1]:''),filter:{month:peak.index},kind:'month',marker:MONTHS[peak.index-1]});
  }
  const replay=new Map();
  const kinds=['movie-watched','episode-watched','restaurant-visit','recipe-tried','youtube-completed','repeatable-log'];
  const candidates=new Map(w.titles.map(t=>[t.id,t]));
  for(const r of w.logs||[])if(kinds.includes(r.kind)){
    const v=replay.get(r.titleId)||{n:0,title:candidates.get(r.titleId)?.title||r.title,type:r.type,id:r.titleId};v.n++;replay.set(r.titleId,v);
  }
  const repeated=[...replay.values()].sort((a,b)=>b.n-a.n)[0];
  if(repeated?.n>1)stories.push({title:'Most logged title',feature:repeated.title,detail:repeated.n+' '+(repeated.type==='tv'?'episode logs':'dated entries'),filter:{titleIds:[repeated.id],kinds},kind:'repeat',marker:String(repeated.n)});
  const dates=new Map();
  for(const r of w.logs||[]){const d=dates.get(r.date)||{n:0,types:new Set()};d.n++;d.types.add(r.category);dates.set(r.date,d);}
  const eclectic=[...dates.entries()].sort((a,b)=>b[1].types.size-a[1].types.size||b[1].n-a[1].n||a[0].localeCompare(b[0]))[0];
  if(eclectic?.[1].types.size>1)stories.push({title:'Most varied day',feature:FULL_MONTHS[Number(eclectic[0].slice(5,7))-1]+' '+Number(eclectic[0].slice(8)),detail:eclectic[1].types.size+' types · '+[...eclectic[1].types].join(', '),filter:{date:eclectic[0]},kind:'day',marker:eclectic[0].slice(8),markerMonth:MONTHS[Number(eclectic[0].slice(5,7))-1]});
  const ordered=[...dates.keys()].sort();let begin='',last='',streak=0,best={count:0};
  for(const d of ordered){
    if(!last||Date.parse(d)-Date.parse(last)!==86400000){begin=d;streak=0;}
    streak++;last=d;
    if(streak>best.count)best={start:begin,end:d,count:streak};
  }
  if(best.count>1)stories.push({title:'Longest streak',feature:best.count+' days',detail:'Consecutive dates with entries, including reading periods',filter:{start:best.start,end:best.end},kind:'streak',marker:String(best.count)});
  const first=ordered[0],end=ordered.at(-1);
  if(first&&end&&first!==end)stories.push({title:'First & last entries',feature:MONTHS[Number(first.slice(5,7))-1]+' '+Number(first.slice(8))+' – '+MONTHS[Number(end.slice(5,7))-1]+' '+Number(end.slice(8)),detail:[(w.logs||[]).find(r=>r.date===first)?.title,(w.logs||[]).filter(r=>r.date===end).at(-1)?.title].filter(Boolean).join(' / '),kind:'bookends',filter:{dates:[first,end]},start:first,end,marker:MONTHS[Number(first.slice(5,7))-1]});
  return stories;
}
