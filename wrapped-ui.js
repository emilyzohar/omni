import { wrappedYears, readArchive, visibleWrappedTypes, yearStory, tasteBreakdowns, wrapEntries, groupWrapEntries, FULL_MONTHS, buildYearWrap, createQuiz, quizProgress, QUIZ_TYPES, MONTHS, localToday } from './wrapped-core.js';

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
const seriesColors=['#6a48af','#147c8c','#bd4d34','#3872bd','#94751d','#9c4479','#38774c','#48566b','#b46222','#824b38','#3c7772','#7646a0'];
const seriesFor=w=>visibleWrappedTypes(w).sort((a,b)=>a.label.localeCompare(b.label)).map((r,i)=>({...r,color:seriesColors[i%seriesColors.length],values:w.monthly.map(m=>m.types[r.label]||0)}));
const pointData=(month,categories)=>esc(JSON.stringify({month,categories}));
function lineChart(w,hidden){
  const all=seriesFor(w),series=all.filter(r=>!hidden.has(r.label));
  if(!all.length)return '<p class="ow-muted">No dated activity to chart.</p>';
  const points=series.flatMap(r=>r.values);
  const step=Math.max(1,Math.ceil(Math.max(1,...points)/4)),top=step*4;
  const l=40,r=16,t=19,b=34,W=660,H=240;
  const x=i=>l+i*(W-l-r)/11,y=v=>t+(top-v)*(H-t-b)/top;
  const axes=Array.from({length:5},(_,i)=>{const val=i*step;return '<line x1="'+l+'" y1="'+y(val)+'" x2="'+(W-r)+'" y2="'+y(val)+'" stroke="#dcdce0" stroke-dasharray="3 4"/><text x="'+(l-8)+'" y="'+(y(val)+4)+'" text-anchor="end">'+val+'</text>';}).join('');
  const paths=series.map((row,i)=>'<g data-series="'+esc(row.label)+'"><title>'+esc(row.label)+'</title><path d="'+row.values.map((v,j)=>(j?'L':'M')+x(j)+' '+y(v)).join(' ')+'" fill="none" stroke="'+row.color+'" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"'+(i>=6?' stroke-dasharray="6 3"':'')+'/></g>').join('');
  // Exact overlaps share a single target, so no series is made unclickable by another.
  const spots=new Map();
  for(const row of series)row.values.forEach((value,i)=>{
    const id=i+'|'+value;
    if(!spots.has(id))spots.set(id,{i,value,rows:[]});
    spots.get(id).rows.push(row);
  });
  const markers=[...spots.values()].map(({i,value,rows})=>{
    const categories=rows.map(row=>row.label);
    const label=FULL_MONTHS[i]+': '+categories.join(', ')+' — '+value+' '+plural(value,'entry','entries')+(rows.length>1?' each':'')+'. Open titles';
    const cx=x(i),cy=y(value),color=rows[0].color;
    return '<g class="ow-chart-point" role="button" tabindex="0" data-ow-point="'+pointData(i+1,categories)+'" aria-label="'+esc(label)+'"><title>'+esc(label)+'</title><circle class="ow-point-hit" cx="'+cx+'" cy="'+cy+'" r="11" fill="transparent"/><circle class="ow-point-focus" cx="'+cx+'" cy="'+cy+'" r="'+(rows.length>1?6:5)+'" fill="white" stroke="'+color+'" stroke-width="1.5"/><circle cx="'+cx+'" cy="'+cy+'" r="3" fill="'+(rows.length>1?rows[1].color:color)+'" pointer-events="none"/></g>';
  }).join('');
  return '<div class="ow-chart-wrap"><svg viewBox="0 0 '+W+' '+H+'" role="group" aria-label="Interactive chart: monthly activity by content type">'+axes+paths+MONTHS.map((m,i)=>'<text x="'+x(i)+'" y="'+(H-12)+'" text-anchor="middle">'+m+'</text>').join('')+markers+'</svg></div>'+(!series.length?'<p class="ow-muted">Select a content type below to show its line.</p>':'')+'<div class="ow-chart-legend" aria-label="Toggle content types">'+all.map(row=>'<button type="button" data-ow-series="'+esc(row.label)+'" aria-pressed="'+!hidden.has(row.label)+'"><i style="background:'+row.color+'"></i>'+esc(row.label)+'</button>').join('')+'<button type="button" data-ow="show-all">Show all</button></div>';
}
function monthlyTable(w){
  const types=visibleWrappedTypes(w),categories=types.map(row=>row.label);
  const rows=[{label:'All activity',all:true,count:types.reduce((sum,r)=>sum+r.count,0)},...types];
  return '<div class="ow-table-scroll"><table class="ow-table"><thead><tr><th scope="col">Type</th>'+MONTHS.map(m=>'<th scope="col">'+m+'</th>').join('')+'<th scope="col">Total</th></tr></thead><tbody>'+rows.map(row=>'<tr><th scope="row">'+esc(row.label)+'</th>'+w.monthly.map(m=>{
    const count=row.all?categories.reduce((sum,label)=>sum+(m.types[label]||0),0):m.types[row.label]||0;
    return '<td><button type="button" class="ow-table-point" data-ow-point="'+pointData(m.index,row.all?categories:[row.label])+'" aria-label="'+esc(FULL_MONTHS[m.index-1]+' · '+row.label+': '+count+' entries')+'">'+num(count)+'</button></td>';
  }).join('')+'<td><b>'+num(row.count)+'</b></td></tr>').join('')+'</tbody></table></div>';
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
export function installWrapped({getData,getSaved,save,clock=localToday,stickerMarkup=null}) {
  const buttons=[...document.querySelectorAll('[data-open-wrapped]')];
  if(!buttons.length)return {close(){},refreshAvailability(){}};
  const dialog=document.createElement('dialog');
  dialog.className='omni-wrapped';dialog.setAttribute('aria-label','Annual Wrapped');
  dialog.innerHTML='<header class="ow-top"><div class="ow-brand">omni <span>wrapped</span></div><button type="button" class="ow-close" data-ow="close" aria-label="Close Wrapped">×</button></header><div class="ow-body"></div>';
  document.body.append(dialog);
  const body=dialog.querySelector('.ow-body');
  let selected=Number(clock().slice(0,4)),tab='overview',hiddenSeries=new Set(),quizType='movie',model=null,status='',busy=false,detail=null,returnScroll=0,returnFocus=null,returnTableOpen=false;
  function years(){return wrappedYears({...getData(),saved:getSaved(),today:clock()});}
  function refreshAvailability(){
    const available=years(),locked=!available.length;
    buttons.forEach(b=>{b.disabled=locked;b.title=locked?'Wrapped unlocks December 18':'Open your annual recaps';const label=b.querySelector('.wrapped-button-label');if(label)label.textContent=locked?'Wrapped opens Dec 18':'Yearly Wrapped';});
  }
  function savedYear(){return getSaved()?.[selected]||{};}
  function archive(){return readArchive(savedYear().archive,selected);}
  function makeModel(){
    const today=clock(),current=Number(today.slice(0,4));
    model=(selected<current&&archive())||buildYearWrap({...getData(),year:selected,today:selected<current?selected+'-12-31':today});
  }
  function getQuiz(type){const q=parse(savedYear().quizzes?.[type]);return q?.version===1&&Array.isArray(q.pool)&&Array.isArray(q.choices)?q:null;}
  async function commit(patch){
    if(busy)return;busy=true;status='';
    try{await save(selected,patch);status='Saved locally. If signed in, Omni will sync your changes.';return true;}catch(e){status='Save failed. Please retry or export a backup.';console.error(e);return false;}
    finally{busy=false;render();}
  }
  function header(){
    const options=years();
    const archived=selected<Number(clock().slice(0,4))&&archive();
    return '<div class="ow-controls"><label class="ow-year-label">Year <select data-ow-select="year">'+options.map(y=>'<option '+(y===selected?'selected':'')+' value="'+y+'">'+y+(y<Number(clock().slice(0,4))&&readArchive(getSaved()?.[y]?.archive,y)?' · archived':'')+'</option>').join('')+'</select></label><div class="ow-controls-right"><span class="ow-state">'+(archived?'Archived year':'Live year-end recap')+'</span><button type="button" class="ow-button ow-secondary" data-ow="export">Export JSON</button></div></div><div class="ow-tabs" role="tablist" aria-label="Wrapped sections">'+[['overview','Overview'],['monthly','Monthly'],['taste','Your taste'],['ranking','Top five']].map(([id,title])=>'<button role="tab" aria-selected="'+(tab===id)+'" type="button" data-ow-tab="'+id+'" class="'+(tab===id?'ow-active':'')+'">'+title+'</button>').join('')+'</div>';
  }
  function favouriteBanners(){
    return '<div class="ow-favourite-banners">'+Object.entries(QUIZ_TYPES).map(([type,label])=>{
      const q=getQuiz(type),result=q?quizProgress(q):null;
      const top=result?.done?result.top:[];
      const count=model.titles.filter(t=>t.type===type).length;
      const first=top[0],image=first?safeImage(first.image):'';
      return '<article class="ow-favourite"><h4>'+label+'</h4>'+(first?
        '<div class="ow-winner">'+(image?'<img loading="lazy" src="'+esc(image)+'" alt="">':'')+'<div><small>No. 1</small><strong>'+esc(first.title)+'</strong></div></div><div class="ow-favourite-runners">'+top.slice(1).map((c,i)=>'<p><b>'+(i+2)+'</b> '+esc(c.title)+'</p>').join('')+'</div>':
        '<p class="ow-muted">'+(q?'Quiz in progress':count?num(count)+' titles to rank':'No dated titles')+'</p>')+(count||q?'<button type="button" class="ow-link" data-ow-rank="'+type+'">'+(first?'View ranking':q?'Continue quiz':'Start quiz')+' →</button>':'')+'</article>';
    }).join('')+'</div>';
  }
  function cover(title,extra=''){
    const image=safeImage(title?.image);
    // The app's own diary stickers are supplied for titles without saved artwork.
    const sticker=stickerMarkup&&title?.type?stickerMarkup(title.type,title):'';
    return '<span class="ow-diary-cover '+extra+'" aria-hidden="true">'+(image?'<img loading="lazy" src="'+esc(image)+'" alt="">':sticker||'<span class="ow-letter">'+esc((title?.title||'?').slice(0,1).toUpperCase())+'</span>')+'</span>';
  }
  function detailData(title,filter){return esc(JSON.stringify({title,filter}));}
  function dateLabel(date){return date?FULL_MONTHS[Number(date.slice(5,7))-1]+' '+Number(date.slice(8,10)):'';}
  function entryLabel(r,t){
    if(r.kind==='episode-watched')return r.season!=null&&r.episode!=null?'S'+r.season+' E'+r.episode:'Episode watched';
    if(r.kind==='book-reading-day')return 'Reading day';
    if(r.kind==='book-finished')return 'Finished';
    if(r.kind==='movie-watched')return r.rewatch?'Rewatch':'Watched';
    if(r.kind==='restaurant-visit')return 'Visit';
    if(r.kind==='series-watched')return 'Show watched';
    if(r.kind==='youtube-completed')return r.title!==t.title?r.title:'Video completed';
    if(r.kind==='repeatable-log'&&r.title!==t.title)return r.title;
    if(r.kind==='recipe-tried')return 'Recipe tried';
    return 'Logged';
  }
  function journal(story){
    return '<div class="ow-journal">'+story.map(h=>{
      const groups=groupWrapEntries(model,h.filter);
      let preview=groups.slice(0,h.kind==='repeat'?1:3);
      if(h.kind==='bookends'){const first=groups.find(g=>g.entries.some(r=>r.date===h.start)),last=groups.find(g=>g.entries.some(r=>r.date===h.end));preview=[...new Set([first,last].filter(Boolean))];}
      const dated=['month','day','bookends'].includes(h.kind);
      const marker=dated?'<span class="ow-journal-marker ow-marker-date">'+(h.markerMonth?'<small>'+esc(h.markerMonth)+'</small>':'')+'<b>'+esc(h.marker)+'</b></span>':
        '<span class="ow-journal-marker ow-marker-icon" aria-hidden="true">'+(h.kind==='streak'?'<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2m-8 3h2"/></svg>':stickerMarkup&&preview[0]?.title?.type?stickerMarkup(preview[0].title.type,preview[0].title):'<span class="ow-letter">'+esc((preview[0]?.title?.type||'L').slice(0,1).toUpperCase())+'</span>')+'</span>';
      return '<button type="button" class="ow-journal-note" data-ow-detail="'+detailData(h.title,h.filter)+'">'+marker+'<span class="ow-journal-copy"><span class="ow-journal-label">'+esc(h.title)+'</span><strong>'+esc(h.feature)+'</strong><span class="ow-journal-detail">'+esc(h.detail)+'</span></span>'+(preview.length?'<span class="ow-journal-covers">'+preview.map(g=>cover(g.title)).join('')+'</span>':'')+'<span class="ow-journal-chevron" aria-hidden="true">›</span></button>';
    }).join('')+'</div>';
  }
  function overview(){
    const w=model,c=w.counts,story=yearStory(w);
    const hero='<section class="ow-hero"><div><h1>'+w.year+' <span>Wrapped</span></h1><p>'+(!w.totalLogs?'No dated activity in this year yet.':num(w.totalLogs)+' activity '+plural(w.totalLogs,'entry','entries')+' · '+num(w.totalTitles)+' distinct titles / items')+'</p></div><div class="ow-hero-stat"><strong>'+num(c.activeDays)+'</strong><span>active days</span></div></section>';
    const stats='<div class="ow-metrics">'+metric(num(c.movies),'Movies',num(c.moviePlays)+' watches')+metric(num(c.tv),'TV shows',num(c.episodes)+' episodes')+metric(num(c.booksFinished),'Books finished',num(c.books)+' logged')+metric(num(c.restaurants),'Restaurants',num(c.visits)+' visits')+'</div>';
    const stories=story.length?panel('Year in review',journal(story)):'';
    const counts=panel('Every type you logged',w.typeCounts.length?'<div class="ow-type-list">'+visibleWrappedTypes(w).map(t=>'<div><span>'+esc(t.label)+'</span><strong>'+num(t.count)+'</strong><small>'+num(t.unique)+' distinct</small></div>').join('')+'</div>':'<p class="ow-muted">Nothing logged yet.</p>');
    return hero+stats+stories+panel('Your ranked favourites',favouriteBanners())+counts;
  }
  function monthly(){
    return '<section class="ow-page-title"><h1>Month by month</h1></section>'+panel('Monthly activity',lineChart(model,hiddenSeries),'Select a point to see every title and entry behind it. Overlapping points open all matching types. Reading periods count as dated activity.')+'<details class="ow-provisional ow-monthly-counts"><summary>Monthly counts</summary>'+monthlyTable(model)+'</details>';
  }
  function taste(){
    const groups=tasteBreakdowns(model);
    const cards=groups.map(group=>{
      const max=group.rows[0].count;
      return '<section class="ow-taste-group"><h3>'+esc(group.label)+'</h3><div class="ow-bars">'+group.rows.slice(0,5).map((row,i)=>'<button type="button" class="ow-bar-row ow-taste-row" data-ow-detail="'+detailData(group.label+' · '+row.label,{titleIds:row.titleIds,kinds:row.kinds})+'"><span>'+esc(row.label)+'</span><span class="ow-bar-track"><i style="width:'+Math.round(100*row.count/max)+'%"></i></span><strong>'+num(row.count)+'</strong></button>').join('')+'</div><p class="ow-muted ow-note">'+(group.countsEntries?'Counts of explicit logs. ':num(group.known)+' of '+num(group.total)+' titles with metadata. ')+esc(group.note)+'</p></section>';
    }).join('');
    return '<section class="ow-page-title"><h1>Your taste</h1></section>'+(groups.length?'<div class="ow-taste-grid">'+cards+'</div>':panel('Taste profile','<p class="ow-muted">No genre, release date, language, restaurant or music metadata in this year yet.</p>'))+panel('Your ranked favourites',favouriteBanners());
  }
  function detailView(){
    const filter=detail.filter||{},all=groupWrapEntries(model,filter),entries=wrapEntries(model,filter);
    const categories=Array.isArray(filter.categories)&&filter.categories.length>1?filter.categories:[null];
    let heading=detail.title;
    const month=Number(filter.month);
    if(month>=1&&month<=12)heading=FULL_MONTHS[month-1]+' '+model.year+(filter.categories?.length===1?' · '+filter.categories[0]:'');
    const groups=categories.map(category=>{
      const rows=category?groupWrapEntries(model,{...filter,categories:[category]}):all;
      const count=rows.reduce((sum,g)=>sum+g.entries.length,0);
      return '<section class="ow-drill-group">'+(category?'<h3>'+esc(category)+' <small>'+num(count)+' '+plural(count,'entry','entries')+'</small></h3>':'')+(rows.length?rows.map(g=>{
        const t=g.title,first=g.entries[0].date,last=g.entries.at(-1).date;
        const dates=first===last?dateLabel(first):dateLabel(first)+' – '+dateLabel(last);
        const list=g.entries.map(r=>'<li><span>'+esc(dateLabel(r.date))+'</span><span>'+esc(entryLabel(r,t))+'</span></li>').join('');
        return '<details class="ow-drill-title"><summary>'+cover(t)+'<span class="ow-drill-copy"><strong>'+esc(t.title)+'</strong><small>'+esc([t.category||t.type,t.releaseYear,dates].filter(Boolean).join(' · '))+'</small></span><span class="ow-drill-count">'+num(g.entries.length)+' '+plural(g.entries.length,'entry','entries')+'</span><span class="ow-journal-chevron" aria-hidden="true">›</span></summary><ul class="ow-drill-entries">'+list+'</ul></details>';
      }).join(''):'<p class="ow-muted ow-empty-drill">No dated entries.</p>')+'</section>';
    }).join('');
    return '<div class="ow-drill"><button type="button" class="ow-back" data-ow="back-detail"><span aria-hidden="true">‹</span> Back to '+(tab==='monthly'?'monthly chart':tab==='taste'?'your taste':'overview')+'</button><div class="ow-page-title" tabindex="-1" data-ow-drill-heading><h1>'+esc(heading)+'</h1><p>'+num(entries.length)+' '+plural(entries.length,'entry','entries')+' · '+num(all.length)+' distinct '+plural(all.length,'title')+'</p></div>'+groups+'</div>';
  }
  function openDetail(title,filter,target=null){
    returnScroll=body.scrollTop;
    returnTableOpen=!!body.querySelector?.('.ow-monthly-counts')?.open;
    returnFocus=target?.dataset.owPoint?{key:'owPoint',value:target.dataset.owPoint}:target?.dataset.owDetail?{key:'owDetail',value:target.dataset.owDetail}:null;
    detail={title,filter};
    render();body.scrollTop=0;
    body.querySelector?.('[data-ow-drill-heading]')?.focus?.();
  }
  function closeDetail(){
    detail=null;render();
    const table=body.querySelector?.('.ow-monthly-counts');
    if(table&&returnTableOpen)table.open=true;
    if(returnFocus&&body.querySelectorAll){
      const anchor=[...body.querySelectorAll('[data-ow-detail],[data-ow-point]')].find(el=>el.dataset[returnFocus.key]===returnFocus.value);
      anchor?.focus?.({preventScroll:true});
    }
    body.scrollTop=returnScroll;
  }
  function openPoint(target,event=null){
    // SVG hit areas can overlap even for different values; choose the nearest
    // visible centre rather than whichever marker happened to render last.
    if(event&&target?.ownerSVGElement&&Number.isFinite(event.clientX)&&Number.isFinite(event.clientY)){
      let nearest=target,best=Infinity;
      for(const candidate of target.ownerSVGElement.querySelectorAll('[data-ow-point]')){
        const bounds=candidate.querySelector('.ow-point-focus')?.getBoundingClientRect();
        if(!bounds)continue;
        const distance=Math.hypot(event.clientX-(bounds.left+bounds.width/2),event.clientY-(bounds.top+bounds.height/2));
        if(distance<best){best=distance;nearest=candidate;}
      }
      target=nearest;
    }
    const point=parse(target?.dataset.owPoint);
    if(!point||!Number.isInteger(point.month)||point.month<1||point.month>12||!Array.isArray(point.categories))return;
    const valid=visibleWrappedTypes(model).map(t=>t.label);
    const categories=point.categories.filter(c=>valid.includes(c));
    if(!categories.length)return;
    openDetail('Monthly activity',{month:point.month,categories},target);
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
    const past=selected<Number(clock().slice(0,4));
    const message=past?(archive()?'Automatically preserved with your saved rankings.':'This past year will be archived automatically once your data is ready.'):'Your recap updates through December 31 and is archived automatically. If Omni is closed, it finalizes on your next visit. Quiz choices save as you go.';
    return '<footer class="ow-footer"><div><strong>'+ (past?'Your year, preserved':'Automatic year-end archive')+'</strong><p>'+esc(message)+'</p></div><details><summary>How counts work</summary><p>Explicit date logs and dated library entries count; undated completions, future dates and unconfirmed scheduled events do not. Hidden dated logs are included. If a dated item and history record share a date, history takes priority. Multiple logged watches or visits remain separate; a show is one distinct title. Reading ranges and activity ranges count as dated calendar activity, not necessarily actual sessions. Finished books need a dated completion or completion matching a dated reading-range end. Undated history records across all years: '+num(model.counts.undatedHistory)+'. Runtime and page totals only use stored metadata and are estimates or lower bounds, not actual time spent or pages read. Snapshot saves the summary and compact dated rows, not notes or attachments.</p></details><p class="ow-status" role="status">'+esc(status)+'</p></footer>';
  }
  function render(){
    if(!model)return;
    const scroll=body.scrollTop;
    body.innerHTML=detail?detailView():header()+(tab==='monthly'?monthly():tab==='taste'?taste():tab==='ranking'?ranking():overview())+footer();
    body.scrollTop=scroll;
  }
  function open(){const available=years();if(!available.length)return;selected=available[0];tab='overview';detail=null;hiddenSeries.clear();status='';makeModel();render();if(!dialog.open)dialog.showModal();body.scrollTop=0;}
  buttons.forEach(b=>b.addEventListener('click',open));
  refreshAvailability();
  dialog.addEventListener('change',ev=>{
    if(ev.target.dataset.owSelect==='year'&&years().includes(Number(ev.target.value))){selected=Number(ev.target.value);detail=null;hiddenSeries.clear();status='';makeModel();render();body.scrollTop=0;}
  });
  dialog.addEventListener('cancel',ev=>{if(detail){ev.preventDefault();closeDetail();}});
  dialog.addEventListener('keydown',ev=>{
    const point=ev.target.closest?.('[data-ow-point]');
    if(point&&point.tagName?.toLowerCase()!=='button'&&['Enter',' '].includes(ev.key)){ev.preventDefault();if(!busy)openPoint(point);}
  });
  dialog.addEventListener('click',async ev=>{
    const point=ev.target.closest?.('[data-ow-point]');
    if(point?.dataset.owPoint){if(!busy)openPoint(point,ev);return;}
    const btn=ev.target.closest('button');if(!btn)return;
    if(btn.dataset.ow==='close'){dialog.close();return;}
    if(busy)return;
    if(btn.dataset.ow==='back-detail'){closeDetail();return;}
    if(btn.dataset.owDetail){const info=parse(btn.dataset.owDetail);if(info?.filter)openDetail(info.title,info.filter,btn);return;}
    if(btn.dataset.owSeries){const label=btn.dataset.owSeries;if(hiddenSeries.has(label))hiddenSeries.delete(label);else hiddenSeries.add(label);render();return;}
    if(btn.dataset.ow==='show-all'){hiddenSeries.clear();render();return;}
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
    if(action==='export'){download('omni-wrapped-'+selected+'.json',JSON.stringify({version:1,year:selected,wrap:model,archive:archive(),quizzes:Object.fromEntries(Object.entries(savedYear().quizzes||{}).map(([t,q])=>[t,parse(q)]))},null,2));return;}
    if(action==='csv'){
      // Quote all values and prevent spreadsheet formula execution.
      const cell=v=>'"'+String(v??'').replace(/^[\s]*[=+\-@]/,m=>"'"+m).replace(/"/g,'""')+'"';
      const data=[['date','type','kind','title','season','episode','rating','runtime_minutes','pages','rewatch'],...model.logs.map(r=>[r.date,r.category,r.kind,r.title,r.season,r.episode,r.rating||'',r.minutes||'',r.pages||'',r.rewatch])];
      download('omni-wrapped-'+selected+'-activity.csv',data.map(r=>r.map(cell).join(',')).join('\r\n'),'text/csv;charset=utf-8');return;
    }
  });
  return {close(){if(dialog.open)dialog.close();},refreshAvailability};
}
