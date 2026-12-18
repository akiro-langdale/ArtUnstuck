const prefix = 'artunstuck:2:';
const legacyKey = 'artunstuck:demo:1';
const records = new Map();
let temporary = false;
let activeId = null;
const state = {mode:0, run:null, log:[]};

function storageWarning(message){
 const status = document.querySelector('#warning');
 status.textContent = message;
 status.hidden = false;
}
function useMemory(){
 temporary = true;
 storageWarning(tr('Storage unavailable. Changes last only in this tab. Download your journal before closing it.',
  'Хранилище недоступно. Изменения останутся только в этой вкладке. Скачайте журнал перед закрытием.'));
}
function readSetting(name){
 try { return localStorage.getItem(prefix+name) }
 catch { useMemory(); return null }
}
function writeSetting(name,value){
 try { localStorage.setItem(prefix+name,value) }
 catch { useMemory() }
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
function put(record){
 records.set(record.entryId,record);
 if(!temporary)writeSetting('item:'+record.entryId,JSON.stringify(record));
}
function erase(id){
 records.delete(id);
 if(!temporary){
  try { localStorage.removeItem(prefix+'item:'+id) }
  catch { useMemory() }
 }
}
function migrate(){
 let raw;
 try { raw = localStorage.getItem(legacyKey) }
 catch { useMemory(); return }
 if(!raw)return;
 try {
  const old = JSON.parse(raw);
  if(!old || !Array.isArray(old.log))throw new Error('Invalid journal');
  const entries = old.log;
  entries.forEach((item,index)=>{
   if(item)put(normalize(item,'legacy-'+index));
  });
  if(old.run)put(normalize({...old.run,mode:old.mode,phase:'draft'},'legacy-run'));
  writeSetting('mode',validIndex(old.mode,2));
  // Retire the old snapshot only once every record has been written.
  if(!temporary)localStorage.removeItem(legacyKey);
 } catch { damaged() }
}
function damaged(){
 storageWarning(tr('Some saved data could not be read. The original data is still in this browser.',
 'Часть данных не удалось прочитать. Исходные данные сохранены в браузере.'));
}
function refresh(){
 if(!temporary){
  try {
   const items = Object.keys(localStorage).filter(key=>key.startsWith(prefix+'item:'));
   const loaded = new Map();
   for(const key of items){
    const id = key.slice((prefix+'item:').length);
    const raw = localStorage.getItem(key);
    if(!raw)continue;
    try { loaded.set(id,normalize(JSON.parse(raw),id)) }
    catch { damaged() }
   }
   records.clear();
   loaded.forEach((item,id)=>records.set(id,item));
  } catch { useMemory() }
 }
 const sorted = [...records.values()].sort((a,b)=>b.date.localeCompare(a.date));
 state.log = sorted.filter(item=>!item.phase);
 return sorted.filter(item=>item.phase);
}
function selectDraft(draft){
 state.run = draft ? {...draft} : null;
 activeId = draft?.entryId ?? null;
 if(draft)state.mode = draft.mode;
}
function save(){
 if(!state.run)return;
 Object.assign(state.run,{mode:state.mode,date:new Date().toISOString()});
 put({...state.run});
}
function initialize(){
 migrate();
 state.mode = validIndex(Number(readSetting('mode')),2);
 const drafts = refresh();
 selectDraft(drafts[0]);
}
