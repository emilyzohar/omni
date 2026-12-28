// A dependency-free integration smoke test of the DOM event/controller layer.
// This uses a small test double, not a real browser or visual test.
import assert from 'node:assert/strict';
import {installWrapped} from '../wrapped-ui.js';
import {annualArchivePlan} from '../wrapped-core.js';
class FakeElement {
  constructor(){this.listeners={};this.dataset={};this.innerHTML='';this.scrollTop=0;this.open=false;}
  addEventListener(name,fn){this.listeners[name]=fn;}
  setAttribute(){}
  querySelector(){return this.body;}
  showModal(){this.open=true;}
  close(){this.open=false;}
}
const button=new FakeElement();const dialog=new FakeElement();dialog.body=new FakeElement();
globalThis.document={querySelectorAll:()=>[button],createElement:()=>dialog,body:{append(){}}};
globalThis.confirm=()=>true;
const today='2026-12-27',year=2026,older='2025-02-01';
const items=Array.from({length:8},(_,i)=>({id:'m'+i,sourceType:'movie',type:'movie',title:'Movie '+i,date:today,queueStatus:'library',genres:['Drama'],releaseDate:'1998-01-01',raw:{original_language:'en'}}));
let saved={};
installWrapped({clock:()=>today,getData:()=>({items,history:[{id:'old',kind:'movie-watched',title:'Older movie',date:older},{id:'ep',kind:'episode-watched',title:'TV title',date:'2026-05-01',sourceItemId:'show'}]}),getSaved:()=>saved,save:async(y,p)=>{
 const next={...saved[y]};if(p.archive)next.archive=p.archive;if(p.quizType)next.quizzes={...next.quizzes,[p.quizType]:p.quiz};saved={...saved,[y]:next};
}});
button.listeners.click();assert(dialog.open);assert.match(dialog.body.innerHTML,/9 activity entries/);assert.match(dialog.body.innerHTML,/Year in review/);assert.match(dialog.body.innerHTML,/Busiest month/);assert.doesNotMatch(dialog.body.innerHTML,/plot twist|August era|signature genre/);
const click=dataset=>dialog.listeners.click({target:{closest:()=>({dataset})}});
const change=(owSelect,value)=>dialog.listeners.change({target:{dataset:{owSelect},value}});
await click({owTab:'monthly'});assert.match(dialog.body.innerHTML,/Monthly activity/);assert.match(dialog.body.innerHTML,/data-series="Movies"/);assert.match(dialog.body.innerHTML,/data-series="TV shows"/);await click({owSeries:'Movies'});assert.doesNotMatch(dialog.body.innerHTML,/data-series="Movies"/);await click({ow:'show-all'});assert.match(dialog.body.innerHTML,/data-series="Movies"/);
assert.match(dialog.body.innerHTML,/data-ow-point=/);
await click({owPoint:JSON.stringify({month:12,categories:['Movies']})});
assert.match(dialog.body.innerHTML,/December 2026 · Movies/);
assert.match(dialog.body.innerHTML,/8 entries · 8 distinct titles/);
for(let i=0;i<8;i++)assert.match(dialog.body.innerHTML,new RegExp('Movie '+i));
assert.doesNotMatch(dialog.body.innerHTML,/TV title/);
await click({ow:'back-detail'});assert.match(dialog.body.innerHTML,/Monthly activity/);
await click({owPoint:JSON.stringify({month:5,categories:['Movies','TV shows']})});
assert.match(dialog.body.innerHTML,/May 2026/);assert.match(dialog.body.innerHTML,/TV title/);assert.match(dialog.body.innerHTML,/No dated entries/);
await click({ow:'back-detail'});
await click({owPoint:JSON.stringify({month:1,categories:['Movies']})});
assert.match(dialog.body.innerHTML,/0 entries · 0 distinct titles/);await click({ow:'back-detail'});
let prevented=false;
dialog.listeners.keydown({target:{closest:()=>({dataset:{owPoint:JSON.stringify({month:5,categories:['TV shows']})},tagName:'g'})},key:'Enter',preventDefault:()=>{prevented=true;}});
assert(prevented);assert.match(dialog.body.innerHTML,/TV title/);await click({ow:'back-detail'});
await click({owTab:'ranking'});await click({ow:'start-quiz'});
for(let i=0;i<30;i++){
 const match=dialog.body.innerHTML.match(/data-ow-choice="([^"]+)"/);
 if(!match)break;await click({owChoice:match[1]});
}
assert.match(dialog.body.innerHTML,/Your .* movies ranking/);
assert.equal((dialog.body.innerHTML.match(/class="ow-rank-row"/g)||[]).length,5);
await click({owTab:'taste'});assert.match(dialog.body.innerHTML,/No\. 1/);assert.doesNotMatch(dialog.body.innerHTML,/Most-read authors|Save year snapshot/);assert.match(dialog.body.innerHTML,/Film genres/);assert.match(dialog.body.innerHTML,/Release decades/);assert.match(dialog.body.innerHTML,/Original languages/);assert.match(dialog.body.innerHTML,/English/);
const genreMatch=dialog.body.innerHTML.match(/data-ow-detail="([^"]*)"/);assert(genreMatch);await click({owDetail:genreMatch[1].replaceAll('&quot;','"')});assert.match(dialog.body.innerHTML,/Film genres · Drama/);assert.match(dialog.body.innerHTML,/8 entries · 8 distinct titles/);await click({ow:'back-detail'});
change('year',String(year-1));await click({owTab:'overview'});assert.match(dialog.body.innerHTML,/1 activity entry/);
change('year',String(year));assert.match(dialog.body.innerHTML,/Live year-end recap/);
await click({ow:'close'});assert(!dialog.open);
console.log('PASS: Wrapped controller renders monthly filter, pair comparisons, ranking, archived year and reopening.');
