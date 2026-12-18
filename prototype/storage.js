const prefix = 'artunstuck:2:';
const legacyKey = 'artunstuck:demo:1';
const pending = new Map();
const versions = new WeakMap();
let activeVersion = null;
let activeId = null;
const state = {mode:0, run:null, log:[]};

function storageWarning(message){
 const status = document.querySelector('#warning');
 if(!status.hidden && status.textContent===message)return;
 status.textContent = message;
 status.hidden = false;
}
function useMemory(){
 storageWarning(tr('Storage unavailable. Changes last only in this tab. Download your journal before closing it.',
  'Хранилище недоступно. Изменения останутся только в этой вкладке. Скачайте журнал перед закрытием.'));
}
function readSetting(name){
 try { return localStorage.getItem(prefix+name) }
 catch { useMemory(); return null }
}
function writeSetting(name,value){
 try { localStorage.setItem(prefix+name,value) }
 catch {
  storageWarning(tr('This preference could not be saved.', 'Не удалось сохранить настройку.'));
 }
}
function validIndex(value,last){
 return Number.isInteger(value) && value>=0 && value<=last ? value : 0;
}
function normalize(data, entryId){
 const id = typeof data.id==='string' ? data.id : '';
 const card = get(id);
 const note = typeof data.note==='string' ? data.note : '';
 const mode = validIndex(data.mode,2);
 const date = typeof data.date==='string' && Number.isFinite(Date.parse(data.date)) ? data.date : '';
 const base = {entryId,id,note,mode,date};
 if(data.phase==='draft' || data.phase==='question'){
  if(!card)return {...base,answer:3,recovered:true};
  const limit = card.min*60;
  const left = Number.isFinite(data.left) ? Math.min(limit,Math.max(0,Math.ceil(data.left))) : limit;
  const end = Number.isFinite(data.end) && data.end>0 && data.end<=Date.now()+limit*1000 ? data.end : 0;
  return {...base,phase:data.phase,step:validIndex(data.step,2),left,end};
 }
 const answer = [0,1,2,3].includes(data.answer) ? data.answer : 3;
 return {...base,answer,recovered:!!data.recovered};
}
// A completed entry always wins over a leftover draft. Read v2 items in place.
function current(id){
 for(const type of ['entry','draft','item']){
  const key=prefix+type+':'+id;
  const raw=localStorage.getItem(key);
  if(raw!==null)return {key,raw};
 }
 return null;
}
function same(a,b){
 return a?.key===b?.key && a?.raw===b?.raw;
}
function changed(){
 storageWarning(tr('This session changed in another tab. Check Home before continuing.',
  'Занятие изменилось в другой вкладке. Проверьте его на главной.'));
}
function cleanup(id,currentKey){
 // Remove only formats superseded by this key, in oldest-first order.
 for(const type of ['item','draft']){
  const key=prefix+type+':'+id;
  if(key===currentKey)break;
  if(localStorage.getItem(key)!==null)localStorage.removeItem(key);
 }
}
function persist(record,expected){
 const id=record.entryId;
 const key=prefix+(record.phase?'draft:':'entry:')+id;
 const raw=JSON.stringify(record);
 try {
  if(!same(current(id),expected)){
   changed();
   return 'conflict';
  }
  localStorage.setItem(key,raw);
 } catch {
  pending.set(id,{...pending.get(id),record,expected});
  useMemory();
  return 'pending';
 }
 pending.delete(id);
 versions.set(record,{key,raw});
 try { cleanup(id,key) } catch { damaged() }
 return 'saved';
}
function erase(record,expected){
 const id=record.entryId;
 try {
  if(!same(current(id),expected))return changed();
  if(expected){
   cleanup(id,expected.key);
   localStorage.removeItem(expected.key);
  }
  pending.delete(id);
 } catch {
  if(!expected)pending.delete(id);
  else storageWarning(tr('Could not delete this item. Try again.','Не удалось удалить запись. Попробуйте ещё раз.'));
 }
}
function damaged(){
 storageWarning(tr('Some saved data could not be read. The original data is still in this browser.',
 'Часть данных не удалось прочитать. Исходные данные сохранены в браузере.'));
}
function decode(version,id){
 const value=JSON.parse(version.raw);
 if(!value || typeof value!=='object' || Array.isArray(value))throw new Error('Invalid item');
 const item=normalize(value,id);
 versions.set(item,version);
 return item;
}
async function contentId(namespace,content){
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(content));
 return namespace+'-'+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}
// Earlier builds assigned IDs by position. Match their contents even after a reorder.
function previousImports(){
 const counts=new Map();
 for(const key of Object.keys(localStorage)){
  if(!key.startsWith(prefix))continue;
  const match=/^(?:entry|draft|item):(legacy-(?:run|\d+))$/.exec(key.slice(prefix.length));
  if(!match)continue;
  const version=current(match[1]);
  if(version?.key!==key)continue;
  try {
   const content=JSON.stringify(decode(version,''));
   counts.set(content,(counts.get(content)||0)+1);
  } catch { damaged() }
 }
 return counts;
}
async function migrate(){
 let raw;
 try { raw=localStorage.getItem(legacyKey) }
 catch { useMemory(); return }
 if(raw===null)return;
 try {
  const old=JSON.parse(raw);
  if(!Array.isArray(old.log))throw new Error('Invalid journal');
  const counts=new Map();
  const previous=previousImports();
  const items=[...old.log];
  if(old.run)items.push({...old.run,mode:old.mode,phase:'draft'});
  for(const item of items){
   if(!item || typeof item!=='object' || Array.isArray(item))throw new Error('Invalid item');
   const record=normalize(item,'');
   // Use original timer values so expiration cannot change the identity on retry.
   const content=JSON.stringify([record.id,record.mode,record.note,record.date,
    item.phase || '',item.phase?[item.step,item.left,item.end]:record.answer]);
   const occurrence=counts.get(content)||0;
   counts.set(content,occurrence+1);
   const normalized=JSON.stringify(record);
   if(previous.get(normalized)){
    previous.set(normalized,previous.get(normalized)-1);
    continue;
   }
   const id=await contentId('legacy',JSON.stringify([content,occurrence]));
   const existing=current(id);
   if(existing){
    decode(existing,id);
    continue;
   }
   record.entryId=id;
   const key=prefix+(record.phase?'draft:':'entry:')+id;
   localStorage.setItem(key,JSON.stringify(record));
  }
  if(readSetting('mode')===null)writeSetting('mode',validIndex(old.mode,2));
  if(localStorage.getItem(legacyKey)===raw)localStorage.removeItem(legacyKey);
 } catch {
  storageWarning(tr('Migration incomplete. Original data retained. Reload to retry.',
   'Перенос не завершён. Исходные данные сохранены. Обновите страницу для повтора.'));
 }
}
function refresh(){
 const loaded=new Map();
 let readable=true;
 try {
  const ids=new Set();
  for(const key of Object.keys(localStorage)){
   if(!key.startsWith(prefix))continue;
   const match=/^(?:entry|draft|item):(.+)$/.exec(key.slice(prefix.length));
   if(match)ids.add(match[1]);
  }
  for(const id of ids){
   const version=current(id);
   if(!version)continue;
   try { loaded.set(id,decode(version,id)) }
   catch { damaged() }
  }
 } catch { readable=false; useMemory() }
 for(const [id,{record,expected,copyId}] of pending){
  const existing=loaded.get(id);
  if(readable && !same(versions.get(existing),expected)){
   changed();
   pending.delete(id);
   // The Map iterator will visit the new copy without masking the other tab's version.
   const target=copyId && (pending.get(copyId)?.record || loaded.get(copyId));
   if(target && sameResult(target,record))continue;
   const copy={...record,entryId:copyId && !target ? copyId : crypto.randomUUID()};
   pending.set(copy.entryId,{record:copy,expected:null});
   continue;
  }
  versions.set(record,expected);
  loaded.set(id,record);
 }
 const timestamp=item=>item.date ? Date.parse(item.date) : -Infinity;
 const sorted=[...loaded.values()].sort((a,b)=>timestamp(b)-timestamp(a) || a.entryId.localeCompare(b.entryId));
 state.log=sorted.filter(item=>!item.phase);
 return sorted.filter(item=>item.phase);
}
function selectDraft(draft){
 state.run=draft ? {...draft} : null;
 activeId=draft?.entryId ?? null;
 activeVersion=versions.get(draft) ?? null;
 if(draft)state.mode=draft.mode;
}
function save({noteEdited=false}={}){
 if(!state.run)return false;
 Object.assign(state.run,{mode:state.mode,date:new Date().toISOString(),revision:crypto.randomUUID()});
 const record={...state.run};
 const result=persist(record,activeVersion);
 if(result==='conflict'){
  // Let refresh fork fresh input just like a queued edit after a quota failure.
  if(noteEdited)pending.set(activeId,{record,expected:activeVersion});
  home();
  return false;
 }
 if(result==='saved')activeVersion=versions.get(record);
 return true;
}
// Android Chrome can restart with an older localStorage snapshot after a force-stop.
// Keep completed results in a separate, strictly committed store on that platform.
const androidJournal=location.protocol==='content:' || /Android/i.test(navigator.userAgent);
let journalDB;
const recoveryNotice=tr('Could not confirm recovery after a browser restart. Download your journal before closing this tab.',
 'Восстановление после перезапуска браузера не подтверждено. Скачайте журнал перед закрытием вкладки.');
function journalTransaction(action){
 return new Promise((resolve,reject)=>{
  const tx=journalDB.transaction('entries','readwrite',{durability:'strict'});
  tx.oncomplete=()=>resolve();
  tx.onabort=()=>reject(tx.error);
  const store=tx.objectStore('entries');
  try { action(store) }
  catch(error){tx.abort();reject(error)}
 });
}
async function recoverEntry(entry){
 const id=entry.entryId;
 const version=current(id);
 if(entry.deleted){
  // Replay only the exact deletion. A reimport replaces this marker.
  if(version && await contentId('deleted',version.raw)===entry.deleted)erase({entryId:id},version);
  return;
 }
 if(version){
  const item=decode(version,id);
  // Never overwrite another result or a newer, independent draft.
  if(!item.phase || item.id!==entry.id || Date.parse(item.date)>Date.parse(entry.date))return;
 }
 const key=prefix+'entry:'+id;
 try {
  localStorage.setItem(key,JSON.stringify(entry));
 } catch {
  // Keep the durable entry accessible for export even when localStorage is full.
  pending.set(id,{record:entry,expected:version,fromRecovery:true});
  useMemory();
  return;
 }
 cleanup(id,key);
}
async function recoverJournal(){
 if(!androidJournal)return;
 try {
  journalDB=await new Promise((resolve,reject)=>{
   const request=indexedDB.open(prefix+'journal',1);
   request.onupgradeneeded=()=>request.result.createObjectStore('entries',{keyPath:'entryId'});
   request.onsuccess=()=>resolve(request.result);
   request.onerror=request.onblocked=()=>reject();
  });
  journalDB.onversionchange=()=>journalDB.close();
  const records=await new Promise((resolve,reject)=>{
   const request=journalDB.transaction('entries').objectStore('entries').getAll();
   request.onsuccess=()=>resolve(request.result);
   request.onerror=()=>reject(request.error);
  });
  for(const entry of records){
   try { await recoverEntry(entry) }
   catch { storageWarning(recoveryNotice) }
  }
 } catch { storageWarning(recoveryNotice) }
}
async function markDeleted(entry,expected){
 // Keep only an ID and digest, never the deleted text.
 const deleted=expected && await contentId('deleted',expected.raw);
 if(!same(current(entry.entryId),expected))return false;
 await journalTransaction(store=>{
  if(deleted)store.put({entryId:entry.entryId,deleted});
  else store.delete(entry.entryId);
 });
 return true;
}
async function confirmJournal(entries){
 if(!androidJournal || !entries.length)return true;
 try {
  await journalTransaction(store=>{
   for(const entry of entries)store.put(entry);
  });
  return true;
 } catch {
  storageWarning(recoveryNotice);
  return false;
 }
}

async function initialize(){
 await recoverJournal();
 await migrate();
 state.mode=validIndex(Number(readSetting('mode')),2);
 selectDraft(refresh()[0]);
}
