import assert from 'node:assert/strict';
import {buildYearWrap,wrapEntries,groupWrapEntries,tasteBreakdowns,yearStory,readArchive,annualArchivePlan} from '../wrapped-core.js';
const items=[
 {id:'m',type:'movie',title:'Film A',genres:['Drama','Comedy'],releaseDate:'1998-01-01',raw:{original_language:'fr'},date:'2026-08-02',queueStatus:'library'},
 {id:'m2',type:'movie',title:'Film B',genres:['Comedy'],releaseDate:'2007-01-01',raw:{original_language:'en'},date:'2026-08-10',queueStatus:'library'},
 {id:'t',type:'tv',title:'Series A',genres:['Drama'],releaseDate:'2021-01-01',raw:{original_language:'en'},queueStatus:'library'},
 {id:'b',type:'book',title:'Book A',genres:['Fantasy'],progress:{readingPeriods:[{startDate:'2026-08-29',endDate:'2026-09-02'}]},completedAt:'2026-09-02',queueStatus:'library'},
 {id:'r',type:'restaurant',title:'Restaurant A',raw:{primaryTypeDisplayName:{text:'Thai Restaurant'}},date:'2026-08-02',queueStatus:'library'},
 {id:'s',type:'song',title:'Song A',artistName:'Artist A',date:'2026-08-09',queueStatus:'library'},
 {id:'u',type:'movie',title:'Unknown metadata',date:'2026-10-01',queueStatus:'library'}
];
const history=[
 {id:'m1',sourceItemId:'m',kind:'movie-watched',date:'2026-08-02'},
 {id:'m2',sourceItemId:'m',kind:'movie-watched',date:'2026-08-03',rewatch:true},
 {id:'t1',sourceItemId:'t',kind:'episode-watched',date:'2026-08-02',seasonNumber:1,episodeNumber:1},
 {id:'t2',sourceItemId:'t',kind:'episode-watched',date:'2026-08-03',seasonNumber:1,episodeNumber:2},
 {id:'t3',sourceItemId:'t',kind:'episode-watched',date:'2026-09-02',seasonNumber:1,episodeNumber:3}
];
const w=buildYearWrap({year:2026,today:'2026-12-31',items,history});
for(const m of w.monthly)for(const [category,count] of Object.entries(m.types)){
 const filter={month:m.index,categories:[category]};
 assert.equal(wrapEntries(w,filter).length,count);
 assert.equal(groupWrapEntries(w,filter).reduce((n,g)=>n+g.entries.length,0),count);
 assert.equal(groupWrapEntries(w,filter).length,m.uniqueTitles[category]);
}
const movies=groupWrapEntries(w,{month:8,categories:['Movies']});assert.equal(movies.length,2);assert.equal(movies[0].entries.length,2);
assert.equal(groupWrapEntries(w,{month:8,categories:['TV shows']})[0].entries[1].episode,2);
assert.equal(wrapEntries(w,{month:8,categories:['Books']}).length,3);
assert.equal(wrapEntries(w,{month:9,categories:['Books']}).length,2);
assert.equal(wrapEntries(w,{month:1,categories:['Movies']}).length,0);
const groups=tasteBreakdowns(w),get=id=>groups.find(g=>g.id===id);
assert.equal(get('movie-genres').known,2);assert.equal(get('movie-genres').total,3);
assert.equal(get('movie-genres').rows.find(r=>r.label==='Comedy').count,2);
assert.equal(get('tv-genres').rows[0].label,'Drama');
assert.equal(get('book-genres').rows[0].label,'Fantasy');
assert.equal(get('screen-decades').rows.find(r=>r.label==='1990s').count,1);
assert.equal(get('screen-languages').rows.find(r=>r.label==='English').count,2);
assert.equal(get('screen-languages').rows.find(r=>r.label==='French').count,1);
assert.equal(get('cuisines').rows[0].label,'Thai Restaurant');
assert.equal(get('music-artists').rows[0].label,'Artist A');
const stories=yearStory(w);
assert(stories.some(x=>x.title==='Most varied day'));
assert(stories.some(x=>x.title==='Longest streak'));
for(const story of stories)assert(wrapEntries(w,story.filter).length>0);
const archive=annualArchivePlan({items,history,saved:{},today:'2027-01-01'}).find(x=>x.year===2026);
const saved=readArchive(archive.archive,2026);
assert.deepEqual(groupWrapEntries(saved,{month:8,categories:['Movies']}),movies);
assert.deepEqual(tasteBreakdowns(saved),groups);
console.log('PASS: exact monthly title drill-downs, episode details, reading ranges, metadata coverage, journal filters and frozen year compatibility.');
