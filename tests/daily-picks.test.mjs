import test from 'node:test';
import assert from 'node:assert/strict';
import {allowedItem,allowedLog,chooseDaily,dailyVote,dailyIdentity,dailyVoteScore,dailyDayKey} from '../daily-picks.js';
import {mergeCloudState} from '../cloud-merge.js';
import {readFileSync} from 'node:fs';
const movie=i=>({sourceType:'movie',providerId:String(i),title:'Film '+i,genres:[i%2?'Comedy':'Drama']});
const date='2026-12-27';
test('active category projection retains desired legacy records, excludes retired types',()=>{
 assert(allowedItem({type:'food',subcategory:'Recipe'}));
 assert(allowedItem({type:'workout'}));
 assert(allowedItem({type:'music',subcategory:'Concert'}));
 assert(allowedItem({sourceType:'youtube',type:'custom-yoga'}));
 assert(!allowedItem({type:'game'}));
 assert(!allowedItem({sourceType:'event',type:'event'}));
 assert(allowedLog({kind:'recipe-tried'}));
 assert(!allowedLog({kind:'game-played'},{type:'movie'}));
});
test('select at most five, no duplicates, no known titles, negative votes excluded, positive genre votes increase score',()=>{
 const pool=Array.from({length:20},(_,i)=>movie(i));
 let prefs=dailyVote({},pool[0],-1,date);
 prefs=dailyVote(prefs,pool[1],1,date);
 assert.equal(dailyVoteScore(pool[0],prefs),-Infinity);
 assert(dailyVoteScore(pool[3],prefs)>dailyVoteScore(pool[2],prefs));
 const first=chooseDaily([...pool,...pool],prefs,date,'movie',r=>r.providerId==='7');
 assert.equal(first.length,5);assert.equal(new Set(first.map(dailyIdentity)).size,5);
 assert(!first.some(r=>['0','7'].includes(r.providerId)));
 assert.deepEqual(chooseDaily(pool,prefs,date,'movie',r=>r.providerId==='7'),first);
 prefs={...prefs,dailyBatches:{[dailyDayKey(date,'movie')]:JSON.stringify(first)}};
 const next=chooseDaily(pool,prefs,'2026-12-28','movie');
 assert(next.some(r=>!first.some(f=>f.providerId===r.providerId)));
});
test('personal recipe reuse and independent category/vote cloud merge',()=>{
 const recipe={sourceType:'recipe',dailyItemId:'1',title:'My pie'};
 assert.equal(chooseDaily([recipe],{},date,'recipe',()=>true).length,1);
 const base={discoverPrefs:{}},local={discoverPrefs:{dailyBatches:{a:'[]'},dailyVotes:{a:{value:1}}}},remote={discoverPrefs:{dailyBatches:{b:'[]'},dailyVotes:{b:{value:-1}}}};
 const out=mergeCloudState(base,local,remote);
 assert.deepEqual(Object.keys(out.discoverPrefs.dailyBatches).sort(),['a','b']);
 assert.deepEqual(Object.keys(out.discoverPrefs.dailyVotes).sort(),['a','b']);
});
test('primary pages use original diary route and profile-only Wrapped',()=>{
 for(const page of ['index','calendar','discover','library']){
  const html=readFileSync(new URL('../'+page+'.html',import.meta.url),'utf8');
  assert.match(html,/href="calendar.html"/);
  assert(!/<span>Social<\/span>/.test(html));
  assert.equal(html.includes('data-open-wrapped'),page==='library');
 }
 const calendar=readFileSync(new URL('../calendar.html',import.meta.url),'utf8');
 assert.match(calendar,/id="trackerGrid"/);
 assert.match(calendar,/id="stickerSettingsModal"/);
});
