import {availableYears,buildYearWrap,createQuiz,quizProgress,QUIZ_TYPES,MONTHS} from './wrapped-core.js';
import {TYPE_KEYS,TYPES,visibleWrapData,localToday,arr} from './core.js';
import {esc,num,cover,btn,head,empty,profileLink,download,csvCell} from './ui.js';
import {icon} from './icons-ui.js';
const parse=v=>{try{return typeof v==='string'?JSON.parse(v):v;}catch{return null;}};
const typeLabel={music:'song',workout:'youtube'};
function kind(r){return typeLabel[r.type]||r.type;}
function modelFor(state,year,live){
 const snapshot=!live?parse(state.wrapped?.[year]?.archive):null;
 return snapshot?.version===1&&snapshot.year===year?snapshot:buildYearWrap({...visibleWrapData(state),year});
}
function supportedLogs(model){return arr(model.logs).filter(r=>TYPE_KEYS.includes(kind(r)));}
function activeStats(model){const logs=supportedLogs(model);return {logs,days:new Set(logs.map(r=>r.date)).size};}
function line(model,filter){
 const rows=supportedLogs(model).filter(r=>!filter||kind(r)===filter);
 const points=MONTHS.map((_,i)=>rows.filter(r=>Number(r.date.slice(5,7))===i+1).length);
 const W=640,H=190,L=30,R=15,T=14,B=29,step=Math.max(1,Math.ceil(Math.max(1,...points)/4)),max=step*4;
 const x=i=>L+i*(W-L-R)/11,y=n=>T+(max-n)*(H-T-B)/max;
 const d=points.map((p,i)=>(i?'L':'M')+x(i)+' '+y(p)).join(' ');
 return '<div class="ow-graph"><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(points.map((v,i)=>MONTHS[i]+' '+v).join(', '))+'">'+[0,1,2,3,4].map(i=>'<line x1="'+L+'" y1="'+y(i*step)+'" x2="'+(W-R)+'" y2="'+y(i*step)+'" stroke="#e0e4da"/><text x="'+(L-5)+'" y="'+(y(i*step)+3)+'" text-anchor="end">'+i*step+'</text>').join('')+'<path d="'+d+' L'+x(11)+' '+y(0)+' L'+x(0)+' '+y(0)+' Z" fill="#e6eddf"/><path d="'+d+'" fill="none" stroke="#53694d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+points.map((v,i)=>'<g><title>'+MONTHS[i]+': '+v+'</title><circle cx="'+x(i)+'" cy="'+y(v)+'" r="4" fill="#53694d"/><text x="'+x(i)+'" y="'+(H-10)+'" text-anchor="middle">'+MONTHS[i]+'</text></g>').join('')+'</svg></div>';
}
const metric=(type,n,label,sub)=>'<div class="ow-stat">'+icon(TYPES[type].icon)+'<strong>'+num(n)+'</strong><b>'+esc(label)+'</b><small>'+esc(sub)+'</small></div>';
function rankRows(q,limit=5){return quizProgress(q).top.slice(0,limit).map((c,i)=>'<div class="rank-row"><span>'+ (i+1) +'</span>'+cover(c,c.type)+'<div><strong>'+esc(c.title)+'</strong><small> '+esc(c.subtitle||'')+'</small></div></div>').join('');}
export function createWrap({store,rerender,toast}){
 let year=Number(localToday().slice(0,4)),filter='',live=false,quizType='',model;
 function yearState(){return store.state.wrapped?.[year]||{};}
 const quiz=t=>parse(yearState().quizzes?.[t]);
 async function save(patch){
  const y=year;
  await store.mutate(s=>{const old=s.wrapped[y]||{};s.wrapped={...s.wrapped,[y]:{...old,...patch,...(patch.quizzes?{quizzes:{...old.quizzes,...patch.quizzes}}:{})}};});
 }
 function render(){
   model=modelFor(store.state,year,live);const c=model.counts,stats=activeStats(model);
   const years=[...new Set([...availableYears(visibleWrapData(store.state).items,visibleWrapData(store.state).history),...Object.keys(store.state.wrapped||{}).map(Number),year])].filter(Number.isInteger).sort((a,b)=>b-a);
   const archive=parse(yearState().archive),archived=archive&&!live;
   let content=head('Yearly Wrapped','',btn('route','Profile','left','secondary','data-route="profile"'));
   content+='<div class="line-actions" style="margin-bottom:16px"><label>Year <select data-wrap-select="year" style="width:auto;margin-left:8px">'+years.map(y=>'<option value="'+y+'" '+(y===year?'selected':'')+'>'+y+'</option>').join('')+'</select></label><span class="muted">'+(archived?'Saved snapshot':'Live from dated logs')+'</span></div>';
   if(quizType){
     const candidates=arr(model.titles).filter(t=>t.type===quizType),q=quiz(quizType),p=q?quizProgress(q):null,label=QUIZ_TYPES[quizType];
     content+=btn('wrap-back','Back to overview','left','text-button')+'<div class="panel"><div class="section-head"><h2>'+esc(label)+' · Top five</h2><span class="muted">'+candidates.length+' titles</span></div>';
     if(q&& (q.pool.length!==candidates.length||q.pool.some(t=>!candidates.some(i=>i.id===t.id))))content+='<p class="notice">The dated title list has changed. Your original ranking is preserved; restart to use the latest list.</p>';
     if(!q){content+=candidates.length?'<p class="muted" style="margin-bottom:18px">Choose which title you liked more. Your choices are saved as you go.</p>'+btn('wrap-start','Start this or that','play','primary'):empty('Nothing logged','Log a dated item to include it in your favourites.');}
     else if(p.done)content+=rankRows(q)+'<p class="muted">'+p.total+' titles considered</p><div class="line-actions" style="margin-top:14px">'+btn('wrap-restart','Start over','reload','secondary')+btn('wrap-undo','Undo','left','secondary',q.choices.length?'':'disabled')+'</div>';
     else{
       const pair=p.used%2?[...p.pair].reverse():p.pair;
       content+='<div class="section-head"><h3>Which did you like more?</h3><small>'+p.cursor+' / '+p.total+' considered</small></div><div class="progress-track" style="width:100%;margin-bottom:15px"><i style="width:'+100*p.cursor/p.total+'%"></i></div><div class="choice-grid">'+pair.map(x=>'<button type="button" class="choice" data-action="wrap-choice" data-id="'+esc(x.id)+'">'+cover(x,quizType)+'<strong>'+esc(x.title)+'</strong><small>'+esc(x.subtitle||'')+'</small><span class="primary">Choose</span></button>').join('')+'</div><div class="line-actions" style="margin-top:15px">'+btn('wrap-undo','Undo last choice','left','secondary',q.choices.length?'':'disabled')+btn('wrap-restart','Restart','reload','secondary')+'</div>';
     }
     return content+'</div>';
   }
   const genres=arr(model.screenGenres).slice(0,5),max=Math.max(1,...genres.map(g=>g.count));
   content+='<section class="ow-hero"><div><h1>'+year+' Wrapped</h1><p>'+num(stats.days)+' days with activity · '+num(stats.logs.length)+' dated entries</p></div>'+icon('spark')+'</section>';
   content+='<div class="ow-stats">'+metric('movie',c.movies,'Movies',num(c.moviePlays)+' watches')+metric('tv',c.tv,'TV shows',num(c.episodes)+' episodes')+metric('book',c.booksFinished,'Books finished',num(c.books)+' logged')+metric('restaurant',c.restaurants,'Restaurants',num(c.visits)+' visits')+'</div>';
   content+='<section class="panel"><div class="section-head"><h2>Month by month</h2><select data-wrap-select="filter" style="width:auto;max-width:48%"><option value="">All activity</option>'+TYPE_KEYS.map(t=>'<option value="'+t+'" '+(filter===t?'selected':'')+'>'+esc(TYPES[t].label)+'</option>').join('')+'</select></div>' +line(model,filter)+'<p class="muted">Dated entries, including calendar days in recorded reading periods.</p></section>' ;
   content+='<div class="content-section split"><section class="panel"><h2>Top screen genres</h2>'+ (genres.length?genres.map(g=>'<div class="bar-row"><span>'+esc(g.label)+'</span><div class="bar-track"><i style="width:'+Math.round(100*g.count/max)+'%"></i></div><b>'+g.count+'</b></div>').join(''):'<p class="muted">No saved genre metadata yet.</p>')+'<p class="muted" style="margin-top:12px">Based on distinct movies and shows.</p></section><section class="panel"><h2>Other activity</h2>'+TYPE_KEYS.filter(t=>!['movie','tv','book','restaurant'].includes(t)).map(t=>{const n=stats.logs.filter(r=>kind(r)===t).length;return n?'<div class="setting-row"><span>'+icon(TYPES[t].icon)+' '+esc(TYPES[t].label)+'</span><strong>'+n+'</strong></div>':'';}).join('')+(!stats.logs.some(r=>!['movie','tv','book','restaurant'].includes(kind(r)))?'<p class="muted">Other dated activity appears here.</p>':'')+'</section></div>';
   content+='<section class="content-section"><div class="section-head"><h2>Your top five</h2></div><div class="wrap-quiz-menu">'+Object.entries(QUIZ_TYPES).map(([t,label])=>{const q=quiz(t),p=q?quizProgress(q):null;return profileLink('wrap-quiz',label,p?.done?'View your ranking':q?'Continue quiz':'Choose favourites',TYPES[t].icon,'data-type="'+t+'"');}).join('')+'</div></section>';
   content+='<section class="panel"><div class="section-head"><h2>Keep this year</h2></div><p class="muted" style="margin-bottom:13px">Save a snapshot to preserve these statistics for the future. Rankings are saved separately.</p><div class="line-actions">'+(archived?btn('wrap-live','View live logs','reload','secondary'):btn('wrap-save',archive?'Replace snapshot':'Save snapshot','archive','primary'))+btn('wrap-export','Export','download','secondary')+(live&&archive?btn('wrap-archived','Saved snapshot','archive','secondary'):'')+'</div></section>';
   return content;
 }
 function change(kind,value){if(kind==='year'){year=Number(value);quizType='';filter='';live=false;}if(kind==='filter')filter=value;rerender();}
 async function action(a,el){
   if(a==='wrap-quiz'){quizType=el.dataset.type;rerender();return;}
   if(a==='wrap-back'){quizType='';rerender();return;}
   if(a==='wrap-live'){live=true;rerender();return;}
   if(a==='wrap-archived'){live=false;rerender();return;}
   if(a==='wrap-export'){download('omni-wrapped-'+year+'.json',JSON.stringify({year,wrap:model,quizzes:yearState().quizzes||{}},null,2));return;}
   if(a==='wrap-save'){if(yearState().archive&&!confirm('Replace this saved year?'))return;await save({archive:JSON.stringify(model)});live=false;rerender();toast('Year snapshot saved');return;}
   const q=quiz(quizType);
   if(a==='wrap-start'||a==='wrap-restart'){if(a==='wrap-restart'&&!confirm('Reset this ranking?'))return;const pool=arr(model.titles).filter(t=>t.type===quizType);if(!pool.length)return;await save({quizzes:{[quizType]:JSON.stringify(createQuiz(pool))}});}
   if(a==='wrap-choice'&&q){const p=quizProgress(q);if(p.pair.some(x=>x.id===el.dataset.id)){q.choices.push(el.dataset.id);await save({quizzes:{[quizType]:JSON.stringify(q)}});}}
   if(a==='wrap-undo'&&q?.choices.length){q.choices.pop();await save({quizzes:{[quizType]:JSON.stringify(q)}});}
 }
 return {render,change,action};
}
