import {mergeCloudState,recoverCloudState} from './cloud-merge.js';
import {readState} from './core.js';
const clone=value=>structuredClone(value);
const dbName='zoharTracker.state.v1',storeName='largeState';
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(dbName,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(storeName))r.result.createObjectStore(storeName);};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export async function dbGet(key){const db=await openDB();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(storeName,'readonly'),r=tx.objectStore(storeName).get(key);r.onsuccess=()=>resolve(r.result??null);r.onerror=()=>reject(r.error);});}finally{db.close();}}
export async function dbPut(key,value){const db=await openDB();try{await new Promise((resolve,reject)=>{const tx=db.transaction(storeName,'readwrite');tx.objectStore(storeName).put(value,key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Local storage transaction cancelled'));});}finally{db.close();}}
const localJSON=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const localPending=id=>{try{return Boolean(localStorage.getItem('omni.pendingSync:'+id));}catch{return false;}};
const markPending=(id,on)=>{try{if(on)localStorage.setItem('omni.pendingSync:'+id,'1');else localStorage.removeItem('omni.pendingSync:'+id);}catch{}};
async function oldLocal(){
 const legacy={version:4,items:localJSON('zoharTracker.items.v4',[]),history:await dbGet('history').catch(()=>null)||localJSON('zoharTracker.history.v1',[]),wrapped:await dbGet('wrapped:local').catch(()=>null)||{}};
 for(const [name,key] of Object.entries({customTypes:'customTypes',albums:'albums',typeUsage:'typeUsage',discoverPrefs:'discoverPrefs',stickerPrefs:'stickerPrefs',streakPrefs:'streakPrefs',libraryPrefs:'libraryPrefs',goodreadsPrefs:'goodreadsPrefs',letterboxdPrefs:'letterboxdPrefs'}))legacy[name]=localJSON('zoharTracker.'+key+'.v1',undefined);
 return readState(legacy);
}
const empty=()=>readState({items:[],history:[],wrapped:{},streamlined:{}});
const missingExtra=(raw,cached)=>{const r={...raw};for(const field of ['wrapped','streamlined'])if(raw?.[field]===undefined&&cached?.[field]!==undefined)r[field]=cached[field];return r;};
export function createStore({client,onChange=()=>{},onStatus=()=>{}}){
 let state=empty(),user=null,mode='local',base=null,stamp='',pending=false,rev=0,busy=false,timer=null,closed=false,write=Promise.resolve(),epoch=0;
 let key='omni.streamlined.local';const status=(msg,error=false)=>onStatus(msg,error);
 const publish=()=>onChange(state);
 function cache(){
   if(mode==='demo')return Promise.resolve();
   const k=key,u=user,record={state:clone(state),baseState:base?clone(base):null,updatedAt:stamp,pending};
   const job=write.catch(()=>{}).then(()=>dbPut(k,record));write=job;
   if(u)job.catch(()=>{});return job;
 }
 function schedule(delay=700){clearTimeout(timer);if(mode==='cloud'&&!closed)timer=setTimeout(()=>sync(),delay);}
 async function fetchRemote(){const {data,error}=await client.from('user_state').select('state, updated_at').eq('user_id',user.id).maybeSingle();if(error)throw error;return data;}
 async function openLocal(demo=null){
   epoch++;closed=false;user=null;mode=demo?'demo':'local';key='omni.streamlined.local';base=null;stamp='';pending=false;rev=0;
   const cached=demo?null:await dbGet(key).catch(()=>null);
   state=demo?readState(clone(demo)):cached?.state?readState(cached.state):await oldLocal();
   if(!demo)await cache();status(demo?'Preview data':'On this device');publish();return state;
 }
 async function openCloud(person){
   if(!person?.id)throw Error('Sign in first.');
   const token=++epoch;closed=false;user=person;mode='cloud';key='profile:'+person.id;status('Loading…');rev=0;
   const cached=await dbGet(key).catch(()=>null);let local=cached?.state;
   const separateWrap=await dbGet('wrapped:'+person.id).catch(()=>null);
   if(local&&local.wrapped===undefined&&separateWrap)local={...local,wrapped:separateWrap};
   pending=Boolean(cached?.pending||localPending(person.id));base=cached?.baseState?readState(cached.baseState):(!pending&&local?readState(local):null);stamp=cached?.updatedAt||'';
   try{
     const remote=await fetchRemote();if(token!==epoch)throw Error('Session changed.');
     if(remote?.state){
       const remoteWithExtra=readState(missingExtra(remote.state,local||{wrapped:separateWrap||{}}));
       if(pending&&local){
         if(!base){await dbPut('omni.recovery:'+person.id,{local,cloud:remote.state});state=readState(recoverCloudState(readState(local),remoteWithExtra));}
         else state=readState(mergeCloudState(base,readState(local),remoteWithExtra));
       }else state=readState(remoteWithExtra);
       base=clone(readState(remote.state));stamp=remote.updated_at||'';
     }else{
       // Never silently import unrelated local-only data into a new account.
       state=readState(local||empty());base=null;stamp='';pending=true;
     }
     if(remote?.state&&(remote.state.wrapped===undefined&&Object.keys(state.wrapped).length||remote.state.streamlined===undefined&&Object.keys(state.streamlined).length))pending=true;
     if(pending)markPending(person.id,true);
     await cache();status(pending?'Saved locally; syncing':'Synced');publish();if(pending)schedule(0);return state;
   }catch(error){
     if(token!==epoch)throw error;
     if(!local)throw Error('Could not load your account: '+error.message);
     state=readState(local);status('Offline — saved device copy',true);publish();if(pending)schedule(2000);return state;
   }
 }
 async function mutate(fn){
   if(closed)throw Error('Not signed in.');
   const draft=clone(state),result=fn(draft);if(result instanceof Promise)throw Error('Mutation must be synchronous');
   state=readState(draft);rev++;if(mode==='cloud'){pending=true;markPending(user.id,true);}
   publish();
   try{await cache();status(mode==='cloud'?'Saved locally; syncing':mode==='demo'?'Preview data':'Saved on this device');}
   catch(error){status('Could not save to device. Export a backup before closing.',true);throw error;}
   if(mode==='cloud')schedule();return result;
 }
 async function sync(){
   if(mode!=='cloud'||!user||closed||busy||!pending)return;
   busy=true;const myEpoch=epoch,myUser=user.id,snapshot=clone(state),at=rev;status('Syncing…');
   try{
     await write.catch(()=>{});
     for(let attempt=0;attempt<3;attempt++){
       if(epoch!==myEpoch)return;
       const remote=await fetchRemote();if(epoch!==myEpoch)return;
       let merged=snapshot;
       if(remote?.state){
         const current=readState(missingExtra(remote.state,snapshot));
         if(base)merged=mergeCloudState(base,snapshot,current);
         else{await dbPut('omni.recovery:'+myUser,{local:snapshot,cloud:remote.state});merged=recoverCloudState(snapshot,current);}
       }
       const version=new Date(Math.max(Date.now(),Date.parse(remote?.updated_at||'')+1||0)).toISOString();
       const row={user_id:myUser,state:merged,updated_at:version};
       const res=remote?await client.from('user_state').update(row).eq('user_id',myUser).eq('updated_at',remote.updated_at).select('updated_at'):await client.from('user_state').insert(row).select('updated_at');
       if(res.error){if(res.error.code==='23505')continue;throw res.error;}
       if(!res.data?.length)continue;
       if(epoch!==myEpoch)return;
       state=readState(at===rev?merged:mergeCloudState(snapshot,state,merged));stamp=version;base=clone(merged);
       pending=at!==rev;markPending(myUser,pending);await cache();status(pending?'Saved locally; syncing':'Synced');publish();return;
     }
     throw Error('Another device is saving; retry shortly.');
   }catch(error){if(epoch===myEpoch)status('Not synced — '+error.message,true);}
   finally{busy=false;if(epoch===myEpoch&&pending&&at!==rev)schedule();}
 }
 async function refresh(){
   if(mode!=='cloud'||closed||busy)return;if(pending){await sync();return;}
   busy=true;const token=epoch,at=rev;
   try{const remote=await fetchRemote();if(token!==epoch||at!==rev||pending||!remote?.state||remote.updated_at===stamp)return;
     const next=missingExtra(remote.state,state);state=readState(next);base=clone(readState(remote.state));stamp=remote.updated_at;
     pending=remote.state.wrapped===undefined&&Object.keys(state.wrapped).length>0||remote.state.streamlined===undefined&&Object.keys(state.streamlined).length>0;
     if(pending)markPending(user.id,true);await cache();status(pending?'Saved locally; syncing':'Synced');publish();if(pending)schedule();
   }catch(e){status('Offline — device copy',true);}finally{busy=false;}
 }
 async function close(){closed=true;epoch++;clearTimeout(timer);await write.catch(()=>{});user=null;base=null;state=empty();pending=false;publish();}
 return {openLocal,openCloud,mutate,sync,refresh,close,get state(){return state;},get user(){return user;},get mode(){return mode;},get pending(){return pending;}};
}
