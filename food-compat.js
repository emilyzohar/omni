// Read-only legacy food classification. Old Food records are retained even when
// they lack a recognized subtype, and are never guessed to be restaurant visits.
const key=v=>String(v??'').trim().toLowerCase().replace(/[_-]+/g,' ').replace(/\s+/g,' ');
const names={
  recipe:new Set(['recipe','recipes','personal recipe','personal recipes','recipe tried','recipe log','home cooking','cooking','homemade meal','homemade meals']),
  restaurant:new Set(['restaurant','restaurants','restaurant visit','restaurant visits','dining out']),
  food:new Set(['food','foods','food log','food logs','food and drink','food & drink','meal','meals'])
};
function labelKind(v){
  const k=key(v);
  for(const [type,values] of Object.entries(names))if(values.has(k))return type;
  return '';
}
function directFoodCategory(row={}){
  row=row||{};
  const kind=key(row.kind),source=labelKind(row.sourceType),type=labelKind(row.type),label=labelKind(row.typeLabel),sub=labelKind(row.subcategory);
  if(kind==='recipe tried')return 'recipe';
  if(kind==='restaurant visit')return 'restaurant';
  // An explicit subtype or source identifies the old recipe/restaurant format.
  if(sub==='recipe'||sub==='restaurant')return sub;
  for(const candidate of [source,type,label])if(candidate==='recipe'||candidate==='restaurant')return candidate;
  if([source,type,label,sub].includes('food')){
    return key(row.provider)==='googleplaces'?'restaurant':'food';
  }
  return '';
}
export function foodCategory(row,source){
  const direct=directFoodCategory(row),linked=directFoodCategory(source);
  return direct==='recipe'||direct==='restaurant'?direct:linked==='recipe'||linked==='restaurant'?linked:direct||linked;
}
export function foodDisplayRow(row,source){
  const kind=foodCategory(row,source);
  if(!kind)return row;
  const subcategory=kind==='recipe'?'Recipe':kind==='restaurant'?'Restaurant':(row?.subcategory||source?.subcategory||'');
  return {...row,type:'food',typeLabel:'Food',subcategory};
}
