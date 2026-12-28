import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validPastDate,repeatIdentityKey,repeatTargets,repeatVerb,makeRepeatRecord,matchesRepeatTarget,recipeMatches,removeExactLog,restoreExactLog,selectedTVEpisodeTargets} from '../repeat-logging.js';
import {buildYearWrap,wrapEntries} from '../wrapped-core.js';
const today='2026-12-27';
assert(validPastDate(today,today));
for(const date of ['2026-02-30','2026-12-28','2026-13-01','2026-1-01',''])assert(!validPastDate(date,today));
assert(validPastDate('2024-02-29',today));
const movie={id:'m',title:'Film',sourceType:'movie',date:'2026-08-10',completedAt:'2026-08-10',queueStatus:'library'};
const book={id:'b',title:'Book',sourceType:'book',completedAt:'2026-09-02',progress:{totalPages:320,readingPeriods:[{startDate:'2026-08-29',endDate:'2026-09-02'}]}};
const series={id:'t',title:'Series',sourceType:'tv',progress:{nextSeason:1,nextEpisode:3}};
const recipe={id:'r',title:'Crème brûlée',sourceType:'recipe',type:'food',subcategory:'Recipe',date:'2026-07-02',notes:'Bake until set',links:[{url:'https://example.invalid/recipe',label:'Instructions'}],attachments:[{id:'a'}]};
const playlist={id:'y',title:'Playlist',sourceType:'youtube',progress:{currentIndex:2}};
const items=[movie,book,series,recipe,playlist];
const original=[
{id:'m0',sourceItemId:'m',kind:'movie-watched',date:'2026-08-10'},
{id:'b0',sourceItemId:'b',kind:'book-finished',date:'2026-09-02'},
{id:'t1',sourceItemId:'t',kind:'episode-watched',date:'2026-08-10',seasonNumber:1,episodeNumber:1,runtimeMinutes:42},
{id:'t2',sourceItemId:'t',kind:'episode-watched',date:'2026-08-11',seasonNumber:1,episodeNumber:2},
{id:'r0',sourceItemId:'r',kind:'recipe-tried',date:'2026-07-02'},
{id:'y1',sourceItemId:'y',kind:'youtube-completed',date:'2026-08-11',videoId:'video-1',title:'Video 1',playlistIndex:0},
{id:'y2',sourceItemId:'y',kind:'youtube-completed',date:'2026-08-12',videoId:'video-2',title:'Video 2',playlistIndex:1}
];
const before=structuredClone(items);
assert.deepEqual(recipeMatches([recipe,{id:'other',title:'Crème cake'}],'creme brulee').map(r=>[r.item.id,r.exact]),[['r',true]]);
assert.equal(recipeMatches([recipe],'CRÈME')[0].exact,false);
assert.equal(recipeMatches([recipe],'pasta').length,0);
assert.equal(repeatVerb('movie'),'Log rewatch');
assert.equal(repeatVerb('recipe',true),'Cook again');
assert.equal(repeatVerb('book'),'Log reread');
const log=(item,key,date,id,history=original)=>{
 const target=repeatTargets(item,history,item.sourceType).find(t=>t.key===key);assert(target);return {id,...makeRepeatRecord(item,target,date,history,item.sourceType)};
};
const rewatch=log(movie,'movie-watched','2026-12-02','m1');
assert(rewatch.rewatch&&rewatch.explicitRepeat&&rewatch.repeatLogged);
assert.equal(repeatIdentityKey(rewatch,'movie'),repeatIdentityKey(original[0],'movie'));
assert(log(movie,'movie-watched','2026-12-02','legacy',[]).explicitRepeat);
const epAgain=log(series,'episode:1:1','2026-12-03','t3');
assert.equal(epAgain.runtimeMinutes,42);
assert.notEqual(repeatIdentityKey(epAgain,'tv'),repeatIdentityKey(original[3],'tv'));
assert(matchesRepeatTarget(epAgain,'t',repeatTargets(series,original,'tv')[0]));
assert(repeatTargets(series,original,'tv').every(target=>target.kind==='episode-watched'));
assert.equal(repeatTargets(series,[{sourceItemId:'t',kind:'series-watched',date:'2026-01-01'}],'tv').length,0);
assert.throws(()=>makeRepeatRecord(series,{key:'series-watched',kind:'series-watched',prior:true},today,original,'tv'),/individual episode/);
assert.equal(repeatIdentityKey({sourceItemId:'t',kind:'series-watched'},'tv'),'');
const chosen=selectedTVEpisodeTargets(series,original,['1:1','1:3','1:1','bad','1:0']);
assert.deepEqual(chosen.map(t=>[t.key,t.prior]),[['episode:1:1',true],['episode:1:3',false]]);
// Legacy whole-series dates stay intact; the new logging flow cannot add any.
const legacyWhole={id:'whole',sourceItemId:'t',kind:'series-watched',date:'2026-12-04',rewatch:true};
const reread=log(book,'book-finished','2026-12-05','b1');assert.equal(reread.pageCount,320);
const cooked=log(recipe,'recipe-tried','2026-12-06','r1');assert.equal(cooked.rewatch,false);assert.equal(cooked.notes,recipe.notes);
const video=log(playlist,'video:video-1','2026-12-07','y3');assert.equal(video.videoId,'video-1');assert.equal(video.playlistIndex,0);assert.equal(video.title,'Video 1');
assert.deepEqual(items,before,'repeat logging never changes progress, metadata, saved links or attachments');
const history=[...original,rewatch,epAgain,legacyWhole,reread,cooked,video];
const result=removeExactLog(history,'t3');
assert(result);assert.equal(result.history.length,history.length-1);assert(result.history.includes(original[2]));assert(result.history.includes(original[3]));assert(result.history.includes(legacyWhole));
assert.deepEqual(restoreExactLog(result.history,result),history);
assert.equal(restoreExactLog(history,result),history);
assert.equal(removeExactLog(history,'not-found'),null);
const wrap=history=>buildYearWrap({items,history,year:2026,today});
const december=wrapEntries(wrap(history),{month:12});
assert.equal(december.length,6);
assert(december.some(r=>r.id==='r1'&&!r.rewatch));
assert(december.some(r=>r.id==='b1'&&r.rewatch));
assert.equal(wrapEntries(wrap(result.history),{month:12}).length,5);
assert.equal(wrapEntries(wrap(restoreExactLog(result.history,result)),{month:12}).length,6);
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
assert(app.includes("from './repeat-logging.js'")&&app.includes('trySaveReusedRecipe()'));
assert(app.includes('data-remove-repeat-entry')&&app.includes('data-undo-consumption'));
assert(!app.includes("openConsumptionManager(item,'series-watched')"),'whole-series controls cannot open a repeat manager');
assert.equal((app.match(/repeatButtonMarkup\(/g)||[]).length,2,'repeat markup is only defined and used in item details');
assert(app.includes('await logExistingTVSelection(libraryCollision,logDate)'));
assert(app.includes('saveConsumptionLog(libraryCollision,targets[0],repeatedDate'));
assert(app.includes("kind:'added-batch'"));
assert(!app.includes('Whole show (one log)'));
assert.equal((app.match(/omni-episode-rewatch/g)||[]).length,3,'visible rewatch controls on library and catalogue episode rows');
assert.equal((app.match(/repeatIcon\+'<span>Rewatch<\/span>'/g)||[]).length,3);
assert(app.includes('const targets=selectedEpisode?[selectedEpisode]:allTargets;'),'episode detail pins the dialog to the selected episode');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
assert(sw.includes('repeat-logging.js'));
console.log('Repeat logging: dates, individual episode and movie repeats, rereads, recipe reuse, exact removal and undo, existing data preservation and Wrapped counts passed.');
