import { availableYears, buildYearWrap, createQuiz, quizProgress, QUIZ_TYPES, MONTHS, localToday } from './wrapped-core.js';

const esc = v => String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const num = v => Number(v||0).toLocaleString();
const plural = (n,s,p=s+'s') => n===1?s:p;
const monthlyMetrics={':episodes':'TV episodes watched',':moviePlays':'Movie watch logs',':bookFinishes':'Book completion logs',':visits':'Restaurant visits'};
const filterName=filter=>filter==='__all__'?'All activity':monthlyMetrics[filter]||(filter.startsWith(':unique:')?'Distinct '+filter.slice(8)+' per month':filter);
const monthValue=(m,filter)=>filter==='__all__'?m.total:filter.startsWith(':unique:')?m.uniqueTitles?.[filter.slice(8)]||0:filter.startsWith(':')?m.metrics?.[filter.slice(1)]||0:m.types[filter]||0;
const chartPalette=['#8b6cd6','#36a69f','#ec9865','#efbcca','#719bd8','#d9b86f'];
const labels={movie:'Movies',tv:'TV',book:'Books',music:'Albums / music',song:'Songs',artist:'Artists',event:'Events',concert:'Concerts',game:'Games','video-game':'Video games','board-game':'Board games'};
const parse = value => {try{return typeof value==='string'?JSON.parse(value):value||null;}catch{return null;}};
const safeImage = value => {try {const url=new URL(value);return ['http:','https:'].includes(url.protocol)?url.href:'';}catch{return '';}};
function download(name,text,type='application/json'){
  const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function barRows(rows, maxRows=10) {
  if(!rows?.length)return '<p class="ow-muted">No metadata logged for this breakdown.</p>';
  const max=Math.max(1,...rows.map(r=>r.count));
  return '<div class="ow-bars">'+rows.slice(0,maxRows).map((r,i)=>'<div class="ow-bar-row"><span>'+esc(r.label)+'</span><div class="ow-bar-track"><i style="width:'+Math.round(100*r.count/max)+'%;background:'+chartPalette[i%chartPalette.length]+'"></i></div><strong>'+num(r.count)+'</strong></div>').join('')+'</div>';
}
function panel(title,body,note=''){return '<section class="ow-panel"><h3>'+esc(title)+'</h3>'+body+(note?'<p class="ow-muted ow-note">'+esc(note)+'</p>':'')+'</section>';}
function metric(value,label,detail=''){return '<div class="ow-metric"><strong>'+esc(value)+'</strong><span>'+esc(label)+'</span>'+(detail?'<small>'+esc(detail)+'</small>':'')+'</div>';}
function showTitle(c, rank) {
  const image=safeImage(c.image);
  return '<div class="ow-rank-row"><b class="ow-position">'+rank+'</b>'+(image?'<img loading="lazy" src="'+esc(image)+'" alt="">':'<span class="ow-cover-placeholder" aria-hidden="true">'+esc(c.title.slice(0,1))+'</span>')+'<div><strong>'+esc(c.title)+'</strong><small>'+esc([c.subtitle,c.releaseYear].filter(Boolean).join(' · ')||c.category||'')+'</small></div></div>';
}
function lineChart(w,filter){
  const points=w.monthly.map(m=>monthValue(m,filter));
  const max=Math.max(1,...points);const step=Math.max(1,Math.ceil(max/4));const top=step*4;
  const l=40,r=16,t=19,b=34,W=660,H=240;
  const x=i=>l+i*(W-l-r)/11,y=v=>t+(top-v)*(H-t-b)/top;
  const path=points.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' ');
  const area=path+' L'+x(11)+' '+y(0)+' L'+x(0)+' '+y(0)+' Z';
  const axes=Array.from({length:5},(_,i)=>{const val=i*step;return '<line x1="'+l+'" y1="'+y(val)+'" x2="'+(W-r)+'" y2="'+y(val)+'" stroke="#e4dfe9" stroke-dasharray="3 4"/><text x="'+(l-8)+'" y="'+(y(val)+4)+'" text-anchor="end">'+val+'</text>';}).join('');
  return '<div class="ow-chart-wrap"><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(filterName(filter)+': '+points.map((p,i)=>MONTHS[i]+' '+p).join(', '))+'"><defs><linearGradient id="ow-area" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#8b6cd6" stop-opacity=".25"/><stop offset="100%" stop-color="#8b6cd6" stop-opacity=".025"/></linearGradient></defs>'+axes+'<path d="'+area+'" fill="url(#ow-area)"/><path d="'+path+'" fill="none" stroke="#7452be" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+points.map((p,i)=>'<g><title>'+MONTHS[i]+': '+p+'</title><circle cx="'+x(i)+'" cy="'+y(p)+'" r="4.5" fill="#7452be" stroke="white" stroke-width="1.5"/><text x="'+x(i)+'" y="'+(H-12)+'" text-anchor="middle">'+MONTHS[i]+'</text></g>').join('')+'</svg></div>';
}
function monthlyTable(w){
  const rows=[{label:'All activity',all:true,count:w.totalLogs},...w.typeCounts];
  return '<div class="ow-table-scroll"><table class="ow-table"><thead><tr><th scope="col">Type</th>'+MONTHS.map(m=>'<th scope="col">'+m+'</th>').join('')+'<th scope="col">Total</th></tr></thead><tbody>'+rows.map(row=>'<tr><th scope="row">'+esc(row.label)+'</th>'+w.monthly.map(m=>'<td>'+num(row.all?m.total:m.types[row.label])+'</td>').join('')+'<td><b>'+num(row.count)+'</b></td></tr>').join('')+'</tbody></table></div>';
}
function heatmap(w){
  const first=new Date(w.year+'-01-01T00:00:00Z'),end=new Date(w.year+'-12-31T00:00:00Z');
  const start=new Date(first); start.setUTCDate(start.getUTCDate()-start.getUTCDay());
  const cells=[];const max=Math.max(1,...Object.values(w.daily));const monthLabels=[];
  for(let d=new Date(start),week=0;d<=end;week++){
    for(let i=0;i<7;i++,d.setUTCDate(d.getUTCDate()+1)){
      const s=d.toISOString().slice(0,10);
      if(d<first||d>end){cells.push('<span class="ow-heat-blank"></span>');continue;}
      if(d.getUTCDate()===1)monthLabels.push({week,label:MONTHS[d.getUTCMonth()]});
      const n=w.daily[s]||0;
      const level=n?Math.max(1,Math.ceil(n/max*4)):0;
      cells.push('<span class="ow-heat-cell ow-heat-'+level+'" title="'+s+': '+n+' activity '+plural(n,'entry','entries')+'" aria-label="'+s+': '+n+'"></span>');
    }
  }
  const width=Math.ceil(cells.length/7)*14;
  return '<div class="ow-heat-scroll"><div style="width:'+width+'px"><div class="ow-heat-months">'+monthLabels.map(m=>'<span style="left:'+m.week*14+'px">'+m.label+'</span>').join('')+'</div><div class="ow-heat-grid" role="img" aria-label="Activity calendar: '+w.counts.activeDays+' active days">'+cells.join('')+'</div></div></div><div class="ow-heat-legend"><span>Less</span>'+[0,1,2,3,4].map(i=>'<i class="ow-heat-cell ow-heat-'+i+'"></i>').join('')+'<span>More</span></div>';
}
export function installWrapped({getData,getSaved,save}) {
  const buttons=[...document.querySelectorAll('[data-open-wrapped]')];
  if(!buttons.length)return {close(){}};
  const dialog=document.createElement('dialog');
  dialog.className='omni-wrapped';dialog.setAttribute('aria-label','Annual Wrapped');
  dialog.innerHTML='<header class="ow-top"><div class="ow-brand">omni <span>wrapped</span></div><button type="button" class="ow-close" data-ow="close" aria-label="Close Wrapped">×</button></header><div class="ow-body"></div>';
  document.body.append(dialog);
  const body=dialog.querySelector('.ow-body');
  let selected=Number(localToday().slice(0,4)),tab='overview',filter='__all__',quizType='movie',model=null,previewLive=false,status='',busy=false;
  function savedYear(){return getSaved()?.[selected]||{};}
  function archive(){const value=parse(savedYear().archive);return value?.version===1&&value.year===selected?value:null;}
  function makeModel(){
    model=(!previewLive&&archive())||buildYearWrap({...getData(),year:selected});
    if(filter!=='__all__'&&!filter.startsWith(':')&&!model.typeCounts.some(r=>r.label===filter)) filter='__all__';
  }
  function getQuiz(type){const q=parse(savedYear().quizzes?.[type]);return q?.version===1&&Array.isArray(q.pool)&&Array.isArray(q.choices)?q:null;}
  async function commit(patch){
    if(busy)return;busy=true;status='';
    try{await save(selected,patch);status='Saved locally. If signed in, Omni will sync your changes.';return true;}catch(e){status='Save failed. Please retry or export a backup.';console.error(e);return false;}
    finally{busy=false;render();}
  }
  function header(){
    const years=[...new Set([...availableYears(getData().items,getData().history),...Object.keys(getSaved()||{}).map(Number).filter(Number.isInteger),selected])].sort((a,b)=>b-a);
    const archived=archive();
    return '<div class="ow-controls"><label class="ow-year-label">Year <select data-ow-select="year">'+years.map(y=>'<option '+(y===selected?'selected':'')+' value="'+y+'">'+y+(parse(getSaved()?.[y]?.archive)?' · saved':'')+'</option>').join('')+'</select></label><div class="ow-controls-right"><span class="ow-state">'+(archived&&!previewLive?'Saved snapshot':'Live from logs')+'</span><button type="button" class="ow-button ow-secondary" data-ow="export">Export JSON</button></div></div><div class="ow-tabs" role="tablist" aria-label="Wrapped sections">'+[['overview','Overview'],['monthly','Monthly'],['taste','Your taste'],['ranking','Top five']].map(([id,title])=>'<button role="tab" aria-selected="'+(tab===id)+'" type="button" data-ow-tab="'+id+'" class="'+(tab===id?'ow-active':'')+'">'+title+'</button>').join('')+'</div>';
  }
  function overview(){
    const w=model,c=w.counts;
    const peak=w.monthly.reduce((a,b)=>b.total>a.total?b:a);
    const favorite=w.screenGenres[0]?.label;
    const hero='<section class="ow-hero"><div><p class="ow-eyebrow">YOUR YEAR IN LOGS</p><h1>'+w.year+'<br><span>Wrapped.</span></h1><p>'+(!w.totalLogs?'No dated activity in this year yet.':num(w.totalLogs)+' activity '+plural(w.totalLogs,'entry','entries')+' · '+num(w.totalTitles)+' distinct titles / items')+'</p></div><div class="ow-hero-stat"><strong>'+num(c.activeDays)+'</strong><span>active days</span></div></section>';
    const stats='<div class="ow-metrics">'+metric(num(c.movies),'Movies',num(c.moviePlays)+' watch logs')+metric(num(c.tv),'TV shows',num(c.episodes)+' episode logs')+metric(num(c.books),'Books logged',num(c.booksFinished)+' finished')+metric(num(c.restaurants),'Restaurants',num(c.visits)+' visits')+metric(num(c.uniqueEpisodes),'Distinct episodes',num(c.episodes)+' watch logs')+metric(num(c.readingDays),'Book activity days','Reading ranges and completions')+metric(num(c.rewatches),'Repeat watches / reads','Marked as repeats in Omni')+metric(c.runtimeKnown?'≈ '+(c.minutes/60).toFixed(1)+' h':'—','Watch time',c.runtimeKnown+' / '+c.runtimeTotal+' logs with runtime')+metric(c.pagesKnown?num(c.pages):'—','Pages in finished books',c.pagesKnown+' / '+c.bookFinishes+' finish logs with page count')+'</div>';
    const highlights='<div class="ow-feature-grid">'+panel('At a glance','<div class="ow-highlight"><strong>'+esc(peak.total?peak.month:'—')+'</strong><span>Busiest month · '+num(peak.total)+' entries</span></div><div class="ow-highlight"><strong>'+esc(favorite||'—')+'</strong><span>Most logged screen genre</span></div><div class="ow-highlight"><strong>'+num(c.longestStreak)+' days</strong><span>Longest activity streak</span></div>')+panel('Every type you logged',w.typeCounts.length?'<div class="ow-type-list">'+w.typeCounts.map(t=>'<div><span>'+esc(t.label)+'</span><strong>'+num(t.count)+'</strong><small>'+num(t.unique)+' distinct</small></div>').join('')+'</div>':'<p class="ow-muted">Nothing logged yet.</p>')+'</div>';
    return hero+stats+highlights+panel('Your most logged titles',w.titles.length?[...w.titles].sort((a,b)=>b.logs-a.logs||a.title.localeCompare(b.title)).slice(0,8).map(c=>'<div class="ow-frequent"><span>'+esc(c.title)+'</span><small>'+esc(c.category)+'</small><strong>'+num(c.logs)+'</strong></div>').join(''):'<p class="ow-muted">No titles yet.</p>','Counts include reading/activity range days; they are not necessarily separate sessions.')+panel('Your favourites','<div class="ow-mini-rankings">'+Object.entries(QUIZ_TYPES).map(([type,label])=>{
      const q=getQuiz(type);const result=q?quizProgress(q):null;
      return '<div><h4>'+label+'</h4>'+(result?.done&&result.top.length?result.top.map((c,i)=>'<p><b>'+(i+1)+'.</b> '+esc(c.title)+'</p>').join(''):'<p class="ow-muted">'+(q?'Quiz in progress':'Not ranked yet')+'</p>')+'<button type="button" class="ow-link" data-ow-rank="'+type+'">'+(result?.done?'View ranking':q?'Continue quiz':'Start quiz')+' →</button></div>';
    }).join('')+'</div>');
  }
  function monthly(){
    const w=model;const peak=w.monthly.reduce((a,b)=>b.total>a.total?b:a);
    return '<section class="ow-page-title"><h1>Your year, month by month</h1><p>Activity entries by their logged dates, January through December.</p></section>'+panel('Monthly activity','<div class="ow-chart-controls"><label>Show <select data-ow-select="filter"><option value="__all__">All activity</option>'+[...Object.entries(monthlyMetrics),...w.typeCounts.map(r=>[r.label,r.label+' activity']),...w.typeCounts.map(r=>[':unique:'+r.label,'Distinct '+r.label+' per month'])].map(([value,label])=>'<option value="'+esc(value)+'" '+(filter===value?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label><span>'+num(w.monthly.reduce((n,m)=>n+(monthValue(m,filter)),0))+' across months</span></div>'+lineChart(w,filter)+'<div class="ow-month-labels">'+w.monthly.map(m=>'<div><small>'+m.month+'</small><b>'+num(monthValue(m,filter))+'</b></div>').join('')+'</div>','Future months and days with no logs are shown as zero. Reading/activity ranges contribute one entry per active date.')+
    '<div class="ow-metrics ow-metrics-third">'+metric(peak.total?peak.month:'—','Peak month',num(peak.total)+' entries')+metric(num(w.counts.activeDays),'Active days')+metric(num(w.counts.longestStreak),'Longest streak','consecutive active days')+'</div>'+
    panel('Activity calendar',heatmap(w),'Each square is one calendar date; darker squares indicate more logged activity.')+
    panel('Monthly totals by type',monthlyTable(w)+'<button type="button" class="ow-button ow-secondary" data-ow="csv">Export activity CSV</button>')+
    panel('Day of the week',barRows(w.weekdays,7));
  }
  function taste(){
    const w=model;
    return '<section class="ow-page-title"><h1>What you gravitated toward</h1><p>Based on distinct titles and stored metadata, not inferred preferences or star ratings.</p></section>'+
    '<div class="ow-feature-grid">'+panel('Screen genres',barRows(w.screenGenres,20),'Genre metadata available for '+w.genresKnown+' of '+(w.counts.movies+w.counts.tv)+' films and shows. Multi-genre titles count in each genre.')+
    panel('Release decades',barRows(w.decades,20),'Release decade of distinct logged films, shows and books with a saved release year.')+
    Object.entries(w.genreGroups).filter(([,g])=>g.total>0).map(([type,g])=>panel((labels[type]||type)+' genres',barRows(g.counts,15),g.known+' of '+g.total+' titles have saved genres.')).join('')+
    panel('Restaurant categories',barRows(w.cuisines),'Uses saved Google Places primary category where available; generic “restaurant” is excluded.')+
    panel('Original screen languages',barRows(w.languages),'Saved language codes, where available.')+
    (w.authors.length?panel('Authors',barRows(w.authors)):'')+(w.artists.length?panel('Artists',barRows(w.artists)):'')+
    (w.venues.length?panel('Event venues',barRows(w.venues)):'')+(w.people.length?panel('People in your logs',barRows(w.people),'Where names were recorded; range days can repeat people.'):'')+
    panel('Recorded ratings',w.ratings.count?'<div class="ow-highlight"><strong>'+w.ratings.average.toFixed(2)+' / 5</strong><span>'+num(w.ratings.count)+' rated activity entries</span></div>'+barRows(w.ratings.distribution):'<p class="ow-muted">No rated entries with dates. Use the Top five quiz instead.</p>','Unrated entries are excluded. Some Omni log ratings inherit the item rating.')+'</div>';
  }
  function choiceCard(c,index){
    const image=safeImage(c.image);
    return '<button type="button" class="ow-choice" data-ow-choice="'+esc(c.id)+'"><div class="ow-choice-art">'+(image?'<img src="'+esc(image)+'" alt="">':'<span aria-hidden="true">'+esc(c.title.slice(0,1))+'</span>')+'</div><div class="ow-choice-info"><strong>'+esc(c.title)+'</strong><small>'+esc([c.subtitle,c.releaseYear].filter(Boolean).join(' · '))+'</small><span>Choose '+(index===0?'A':'B')+'</span></div></button>';
  }
  function ranking(){
    const candidates=model.titles.filter(c=>c.type===quizType);
    const q=getQuiz(quizType);
    const result=q?quizProgress(q):null;
    const changed=q && (q.pool.length!==candidates.length||q.pool.some(c=>!candidates.some(x=>x.id===c.id)));
    return '<section class="ow-page-title"><h1>Pick your top five</h1><p>Choose the one you liked more. Every distinct dated title is considered; no ratings required.</p></section><div class="ow-quiz-tabs">'+Object.entries(QUIZ_TYPES).map(([type,label])=>'<button type="button" data-ow-rank="'+type+'" class="'+(type===quizType?'ow-active':'')+'">'+label+' <small>'+model.titles.filter(c=>c.type===type).length+'</small></button>').join('')+'</div>'+
    (changed?'<p class="ow-notice">The saved quiz has a different title pool from this view. Your existing ranking is preserved; restart to include the current pool.</p>':'')+
    (!q?panel(QUIZ_TYPES[quizType],candidates.length?'<div class="ow-quiz-intro"><strong>'+num(candidates.length)+'</strong><p>'+plural(candidates.length,'title')+' in the running</p><p class="ow-muted">Your choices build a ranked shortlist of up to five. Progress is saved after every choice.</p><button type="button" class="ow-button" data-ow="start-quiz">Start this or that</button></div>':'<p class="ow-muted">No eligible dated '+QUIZ_TYPES[quizType].toLowerCase()+' in this year.</p>'):
    result.done?panel('Your '+selected+' '+QUIZ_TYPES[quizType].toLowerCase()+' ranking','<div class="ow-rank-list">'+result.top.map((c,i)=>showTitle(c,i+1)).join('')+'</div><p class="ow-muted">All '+q.pool.length+' titles considered · '+result.used+' choices made</p><div class="ow-actions"><button class="ow-button ow-secondary" type="button" data-ow="restart-quiz" '+(!candidates.length?'disabled':'')+'>Start over</button><button class="ow-button ow-secondary" type="button" data-ow="undo" '+(!q.choices.length?'disabled':'')+'>Undo last choice</button></div>'):
    panel('Which did you like more?','<div class="ow-progress"><span>'+result.cursor+' of '+result.total+' titles considered</span><span>'+result.used+' choices</span><div><i style="width:'+Math.round(100*result.cursor/result.total)+'%"></i></div></div><div class="ow-choices">'+(result.used%2?[...result.pair].reverse():result.pair).map(choiceCard).join('')+'</div><div class="ow-actions"><button class="ow-button ow-secondary" type="button" data-ow="undo" '+(!q.choices.length?'disabled':'')+'>Undo last choice</button><button class="ow-button ow-secondary" type="button" data-ow="restart-quiz">Restart</button></div><details class="ow-provisional"><summary>Current provisional top '+result.top.length+'</summary>'+result.top.map((c,i)=>showTitle(c,i+1)).join('')+'</details>'))+
    '<p class="ow-muted ow-note">The quiz uses binary insertion into a five-title shortlist, so it scales to large libraries without comparing every possible pair. Consistent choices produce an ordered top five; subjective or inconsistent preferences can change the result.</p>';
  }
  function footer(){
    const archived=archive();
    return '<footer class="ow-footer"><div><strong>Keep this year</strong><p>'+(archived?'Snapshot saved as of '+esc(archived.asOf)+'. Your rankings are stored separately.':'Save an archive to preserve this view even if your logs change.')+'</p><div class="ow-actions">'+(archived&&!previewLive?'<button type="button" class="ow-button ow-secondary" data-ow="live">View current logs instead</button>':'<button type="button" class="ow-button" data-ow="archive">'+(archived?'Replace saved snapshot':'Save year snapshot')+'</button>')+(archived&&previewLive?'<button type="button" class="ow-button ow-secondary" data-ow="restore">Return to snapshot</button>':'')+'<button type="button" class="ow-button ow-secondary" data-ow="refresh">Refresh from logs</button></div></div><details><summary>How counts work</summary><p>Explicit date logs and dated library entries count; undated completions, future dates and unconfirmed scheduled events do not. Hidden dated logs are included. If a dated item and history record share a date, history takes priority. Multiple logged watches or visits remain separate; a show is one distinct title. Reading ranges and activity ranges count as dated calendar activity, not necessarily actual sessions. Finished books need a dated completion or completion matching a dated reading-range end. Undated history records across all years: '+num(model.counts.undatedHistory)+'. Runtime and page totals only use stored metadata and are estimates or lower bounds, not actual time spent or pages read. Snapshot saves the summary and compact dated rows, not notes or attachments.</p></details><p class="ow-status" role="status">'+esc(status)+'</p></footer>';
  }
  function render(){
    if(!model)return;
    const scroll=body.scrollTop;
    body.innerHTML=header()+(tab==='monthly'?monthly():tab==='taste'?taste():tab==='ranking'?ranking():overview())+footer();
    body.scrollTop=scroll;
  }
  function open(){selected=Number(localToday().slice(0,4));tab='overview';filter='__all__';previewLive=false;status='';makeModel();render();if(!dialog.open)dialog.showModal();body.scrollTop=0;}
  buttons.forEach(b=>b.addEventListener('click',open));
  dialog.addEventListener('change',ev=>{
    const kind=ev.target.dataset.owSelect;
    if(kind==='year'){selected=Number(ev.target.value);previewLive=false;filter='__all__';status='';makeModel();render();body.scrollTop=0;}
    if(kind==='filter'){filter=ev.target.value;render();}
  });
  dialog.addEventListener('click',async ev=>{
    const btn=ev.target.closest('button');if(!btn)return;
    if(btn.dataset.ow==='close'){dialog.close();return;}
    if(busy)return;
    if(btn.dataset.owTab){tab=btn.dataset.owTab;render();body.scrollTop=0;return;}
    if(btn.dataset.owRank){quizType=btn.dataset.owRank;tab='ranking';render();body.scrollTop=0;return;}
    const action=btn.dataset.ow;
    if(btn.dataset.owChoice){
      const q=getQuiz(quizType),p=quizProgress(q),choice=btn.dataset.owChoice;
      if(!p.pair.some(c=>c.id===choice))return;
      q.choices.push(choice);btn.disabled=true;await commit({quizType,quiz:JSON.stringify(q)});return;
    }
    if(action==='start-quiz'||action==='restart-quiz'){
      if(action==='restart-quiz'&&!confirm('Discard this category’s saved choices and rank the current titles again?'))return;
      await commit({quizType,quiz:JSON.stringify(createQuiz(model.titles.filter(c=>c.type===quizType)))});return;
    }
    if(action==='undo'){const q=getQuiz(quizType);if(q?.choices.length){q.choices.pop();await commit({quizType,quiz:JSON.stringify(q)});}return;}
    if(action==='archive'){if(archive()&&!confirm('Replace this year’s archived statistics? Saved ranking choices will be kept.'))return;if(await commit({archive:JSON.stringify(model)})){previewLive=false;makeModel();render();}return;}
    if(action==='live'||action==='refresh'){previewLive=true;makeModel();status='Showing current logs.';render();return;}
    if(action==='restore'){previewLive=false;makeModel();status='';render();return;}
    if(action==='export'){download('omni-wrapped-'+selected+'.json',JSON.stringify({version:1,year:selected,wrap:model,archive:archive(),quizzes:Object.fromEntries(Object.entries(savedYear().quizzes||{}).map(([t,q])=>[t,parse(q)]))},null,2));return;}
    if(action==='csv'){
      // Quote all values and prevent spreadsheet formula execution.
      const cell=v=>'"'+String(v??'').replace(/^[\s]*[=+\-@]/,m=>"'"+m).replace(/"/g,'""')+'"';
      const data=[['date','type','kind','title','season','episode','rating','runtime_minutes','pages','rewatch'],...model.logs.map(r=>[r.date,r.category,r.kind,r.title,r.season,r.episode,r.rating||'',r.minutes||'',r.pages||'',r.rewatch])];
      download('omni-wrapped-'+selected+'-activity.csv',data.map(r=>r.map(cell).join(',')).join('\r\n'),'text/csv;charset=utf-8');return;
    }
  });
  return {close(){if(dialog.open)dialog.close();}};
}
