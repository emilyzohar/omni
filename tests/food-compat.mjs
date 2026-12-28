import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {foodCategory,foodDisplayRow} from '../food-compat.js';
import {allowedItem,allowedLog} from '../daily-picks.js';
import {buildYearWrap,wrapEntries} from '../wrapped-core.js';
const items=[
{id:'f0',type:'food',typeLabel:'Food',title:'Old homemade dinner',date:'2026-10-21'},
{id:'f1',sourceType:'food',type:'food',subcategory:'Recipes',title:'Pasta',date:'2026-10-22'},
{id:'f2',sourceType:'other',type:'food',subcategory:'Personal recipes',title:'Soup',date:'2026-10-23'},
{id:'f3',type:'recipe',typeLabel:'Recipe',title:'Pasta',date:'2026-10-24'},
{id:'f4',sourceType:'restaurant',type:'food',subcategory:'Restaurant',title:'Cafe',date:'2026-10-25'}
];
const history=[
{id:'h0',sourceItemId:'f0',type:'food',typeLabel:'Food',kind:'item-completed',date:'2026-11-01'},
{id:'h1',sourceItemId:'f1',kind:'recipe-tried',date:'2026-11-02'},
{id:'h2',sourceItemId:'f2',type:'food',date:'2026-11-03'},
{id:'h3',sourceItemId:'gone',type:'food',typeLabel:'Food',title:'Orphaned older food log',date:'2026-11-04'},
{id:'h4',sourceItemId:'f4',kind:'restaurant-visit',date:'2026-11-05'},
{id:'h5',sourceItemId:'f1',kind:'recipe-tried',date:'2026-11-06'}
];
const snapshot=structuredClone({items,history});
assert.deepEqual(items.map(i=>foodCategory(i)),['food','recipe','recipe','recipe','restaurant']);
assert(items.every(allowedItem));
assert(history.every(h=>allowedLog(h,items.find(i=>i.id===h.sourceItemId))));
assert.equal(foodCategory(history[2],items[2]),'recipe');
assert.equal(foodCategory(history[3]),'food','unclassified meals are preserved, not guessed to be restaurants');
assert.equal(foodCategory({type:'movie'}),'');
assert.equal(allowedItem({type:'game'}),false);
assert.equal(allowedLog({kind:'game-played'},items[0]),false);
for(const entry of [...items,...history]){
 const display=foodDisplayRow(entry,items.find(i=>i.id===entry.sourceItemId));
 assert.equal(display.type,'food');assert.equal(display.typeLabel,'Food');
 assert.equal(display.date,entry.date);assert.equal(display.id,entry.id);
}
const wrap=buildYearWrap({year:2026,today:'2026-12-28',items,history});
assert.equal(wrapEntries(wrap,{month:10}).length,5);
assert.equal(wrapEntries(wrap,{month:11}).length,6);
assert.equal(wrapEntries(wrap,{month:11,categories:['Food']}).length,2);
assert.equal(wrapEntries(wrap,{month:11,categories:['Recipes']}).length,3);
assert.deepEqual({items,history},snapshot,'display and analytics must not mutate source data');
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
assert(app.includes('if(foodCategory(item))continue; // same-title food rows'), 'do not consolidate separate historical food records');
assert(!app.includes('migrateSavedFoodClassification()'),'do not rewrite stored food labels at startup');
assert(app.includes('items: state.items,\n    history: state.history,'),'sync persists full arrays');
const sql=readFileSync(new URL('../supabase-food-check.sql',import.meta.url),'utf8');
const statements=sql.split('\n').filter(line=>!line.trim().startsWith('--')).join('\n');
assert(!/\b(update|delete|insert|alter|drop|truncate)\b/i.test(statements));
console.log('PASS: legacy Food, explicit recipes, orphan logs, distinct dates, recipe vs restaurant classification, non-mutating display, cloud serialization, and read-only diagnostic');
