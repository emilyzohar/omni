import assert from 'node:assert/strict';
import {buildYearWrap,availableYears,createQuiz,quizProgress} from '../wrapped-core.js';
const items=[
{id:'m',sourceType:'movie',type:'movie',title:'Film A',date:'2026-01-01',genres:['Comedy','Action'],runtimeMinutes:100,releaseDate:'1999-01-01',provider:'tmdb',providerId:'1'},
{id:'t',sourceType:'tv',type:'tv',title:'Show A',genres:['Action & Adventure'],tvMeta:{episodeRuntimeMinutes:40},provider:'tmdb',providerId:'2'},
{id:'b',sourceType:'book',type:'book',title:'Book A',progress:{readingPeriods:[{startDate:'2025-12-30',endDate:'2026-01-03'},{startDate:'2026-01-01',endDate:'2026-01-02'}],totalPages:250},completedAt:'2026-01-03',genres:['Fiction']},
{id:'r',sourceType:'restaurant',type:'food',title:'Cafe A',raw:{primaryType:'thai_restaurant'}},
{id:'e',sourceType:'event',type:'event',title:'Scheduled only',date:'2026-03-01',queueCalendarScheduled:true,calendarTracked:false},
{id:'w',sourceType:'movie',type:'movie',title:'Watchlist only',date:'2026-04-01',queueStatus:'tbr'},
{id:'u',sourceType:'activity',type:'activity',title:'Vacation',activityMeta:{startDate:'2026-02-27',endDate:'2026-03-02'}},
{id:'p',sourceType:'book',title:'Paused book',progress:{readingPeriods:[{startDate:'2026-06-01',endDate:'2026-06-03'}]}},
{id:'x',sourceType:'other',type:'custom-thing',typeLabel:'Crafts',title:'Pottery',date:'2026-05-03'},
{id:'y',sourceType:'youtube',type:'workout',typeLabel:'Workouts',title:'Training',date:'2026-03-04'},
];
const history=[
{id:'1',sourceItemId:'m',kind:'movie-watched',date:'2026-01-01',rating:0},
{id:'2',sourceItemId:'m',kind:'movie-watched',date:'2026-02-01',rewatch:true,rating:5},
{id:'3',sourceItemId:'t',kind:'episode-watched',date:'2026-01-02',seasonNumber:1,episodeNumber:1},
{id:'4',sourceItemId:'t',kind:'episode-watched',date:'2026-02-02',seasonNumber:1,episodeNumber:2},
{id:'5',sourceItemId:'t',kind:'episode-watched',date:'2026-02-02',seasonNumber:1,episodeNumber:2,rewatch:true},
{id:'6',sourceItemId:'t',kind:'episode-watched',date:'',createdAt:'2026-03-01',imported:true},
{id:'7',sourceItemId:'r',kind:'restaurant-visit',date:'2026-04-01'},
{id:'8',sourceItemId:'r',kind:'restaurant-visit',date:'2026-04-01'},
{id:'9',sourceItemId:'m',kind:'movie-watched',date:'2025-11-11'},
{id:'10',sourceItemId:'m',kind:'movie-watched',date:'2026-12-25'},
{id:'11',sourceItemId:'removed',kind:'movie-watched',type:'movie',title:'Deleted library film',date:'2026-08-10'},
{id:'12',sourceItemId:'removed',kind:'movie-watched',type:'movie',title:'Deleted library film',date:'2026-03-01',showOnCalendar:false},
{id:'13',sourceItemId:'t',kind:'series-watched',date:'2026-08-03'}
];
const w=buildYearWrap({year:2026,items,history,today:'2026-12-24'});
assert.equal(w.counts.movies,2);assert.equal(w.counts.moviePlays,4);
assert.equal(w.counts.tv,1);assert.equal(w.counts.episodes,3);assert.equal(w.counts.uniqueEpisodes,2);
assert.equal(w.counts.books,2);assert.equal(w.counts.booksFinished,1);assert.equal(w.counts.pages,250);
assert.equal(w.counts.readingDays,6);assert.equal(w.counts.restaurants,1);assert.equal(w.counts.visits,2);
assert.equal(w.counts.runtimeKnown,5);assert.equal(w.counts.minutes,320);
assert.equal(w.counts.undatedHistory,1);assert.equal(w.counts.rewatches,2);
assert.equal(w.monthly[0].total,5);assert.equal(w.monthly[1].metrics.episodes,2);
assert.equal(w.monthly[1].uniqueTitles['TV shows'],1);assert.equal(w.monthly[3].metrics.visits,2);
assert.equal(w.monthly[11].total,0);assert.equal(w.monthly.reduce((n,m)=>n+m.total,0),w.totalLogs);
assert.equal(w.screenGenres.find(x=>x.label==='Action').count,2);
assert.equal(w.cuisines[0].label,'Thai Restaurant');assert.equal(w.ratings.average,5);
assert(!w.titles.some(t=>['Scheduled only','Watchlist only'].includes(t.title)));
assert(w.typeCounts.some(t=>t.label==='Crafts'));assert(w.typeCounts.some(t=>t.label==='Workouts'));
assert.deepEqual(availableYears(items,history,'2026-12-24'),[2026,2025]);
assert.equal(buildYearWrap({year:2025,items,history,today:'2026-12-24'}).counts.readingDays,2);
assert.equal(buildYearWrap({year:2024,items,history,today:'2026-12-24'}).totalLogs,0);
// Exact top-five under consistent preferences, for small and large pools.
for(const n of [0,1,2,5,6,30,250]) {
  const pool=Array.from({length:n},(_,i)=>({id:String(i),title:'Title '+i}));
  const q=createQuiz(pool);
  let p=quizProgress(q);
  while(!p.done){q.choices.push([...p.pair].sort((a,b)=>Number(b.id)-Number(a.id))[0].id);p=quizProgress(q);}
  assert.deepEqual(p.top.map(c=>Number(c.id)),Array.from({length:Math.min(n,5)},(_,i)=>n-1-i));
  assert(q.choices.length<=3*n);
  if(q.choices.length){q.choices.pop();assert(!quizProgress(q).done);}
}
console.log('PASS: dated-only counting, repeated plays/visits, year boundaries, overlap, custom types, metadata, monthly series, and exact/resumable top-five comparisons.');
import {mergeCloudState} from '../cloud-merge.js';
const a={wrapped:{2026:{quizzes:{movie:'movie'}}}}, b={wrapped:{2026:{quizzes:{tv:'tv'},archive:'archive'},2025:{archive:'old'}}};
assert.deepEqual(mergeCloudState({},a,b).wrapped,{2025:{archive:'old'},2026:{archive:'archive',quizzes:{movie:'movie',tv:'tv'}}});
assert.deepEqual(mergeCloudState(a,a,{}).wrapped,a.wrapped);
console.log('PASS: independent first-use years and category quiz changes merge; older cloud payload does not erase wraps.');
