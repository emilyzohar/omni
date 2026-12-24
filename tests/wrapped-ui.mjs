// A dependency-free integration smoke test of the DOM event/controller layer.
// This uses a small test double, not a real browser or visual test.
import assert from 'node:assert/strict';
import {installWrapped} from '../wrapped-ui.js';
import {localToday} from '../wrapped-core.js';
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
const today=localToday(),year=Number(today.slice(0,4)),older=String(year-1)+'-02-01';
const items=Array.from({length:8},(_,i)=>({id:'m'+i,sourceType:'movie',type:'movie',title:'Movie '+i,date:today,queueStatus:'library'}));
let saved={};
installWrapped({getData:()=>({items,history:[{id:'old',kind:'movie-watched',title:'Older movie',date:older}]}),getSaved:()=>saved,save:async(y,p)=>{
 const next={...saved[y]};if(p.archive)next.archive=p.archive;if(p.quizType)next.quizzes={...next.quizzes,[p.quizType]:p.quiz};saved={...saved,[y]:next};
}});
button.listeners.click();assert(dialog.open);assert.match(dialog.body.innerHTML,/8 activity entries/);
const click=dataset=>dialog.listeners.click({target:{closest:()=>({dataset})}});
const change=(owSelect,value)=>dialog.listeners.change({target:{dataset:{owSelect},value}});
await click({owTab:'monthly'});assert.match(dialog.body.innerHTML,/Monthly activity/);change('filter',':moviePlays');assert.match(dialog.body.innerHTML,/Movie watch logs/);
await click({owTab:'ranking'});await click({ow:'start-quiz'});
for(let i=0;i<30;i++){
 const match=dialog.body.innerHTML.match(/data-ow-choice="([^"]+)"/);
 if(!match)break;await click({owChoice:match[1]});
}
assert.match(dialog.body.innerHTML,/Your .* movies ranking/);
assert.equal((dialog.body.innerHTML.match(/class="ow-rank-row"/g)||[]).length,5);
await click({ow:'archive'});assert.match(dialog.body.innerHTML,/Saved snapshot/);
change('year',String(year-1));await click({owTab:'overview'});assert.match(dialog.body.innerHTML,/1 activity entry/);
change('year',String(year));assert.match(dialog.body.innerHTML,/Saved snapshot/);
await click({ow:'close'});assert(!dialog.open);
console.log('PASS: Wrapped controller renders monthly filter, pair comparisons, ranking, archived year and reopening.');
