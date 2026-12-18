const backupLimit=10*1024*1024;
const backupRows=10000;

function validBackupDate(date){
 if(typeof date!=='string')return false;
 if(!/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(date))return false;
 const day=date.slice(0,10);
 return Number.isFinite(Date.parse(date)) && new Date(day).toISOString().startsWith(day+'T');
}
function backupEntry(row){
 if(!row || typeof row!=='object' || Array.isArray(row) || 'phase' in row)return null;
 const {entryId,id,note,mode,answer,date,recovered=false}=row;
 if(typeof id!=='string' || !id.trim() || id.length>256 ||
    typeof note!=='string' ||
    ![0,1,2].includes(mode) || ![0,1,2,3].includes(answer) ||
    typeof recovered!=='boolean')return null;
 if(entryId!==undefined && (typeof entryId!=='string' || !/^[a-zA-Z0-9_.-]{1,128}$/.test(entryId)))return null;
 // Migrated archives can predate the editor limit. The file size cap still applies.
 if(note.length>400 && !recovered && !/^(?:legacy|restored)-/.test(entryId))return null;
 // Migrated notes may have no known date. Never invent one.
 if(!validBackupDate(date) && !(date==='' && (recovered || entryId?.startsWith('legacy-'))))return null;
 for(const field of ['title','variant','outcome']){
  if(field in row && typeof row[field]!=='string')return null;
 }
 return {entryId,id,note,mode,answer,date,recovered};
}
function signature(entry){
 const {date,id,mode,answer,note}=entry;
 return JSON.stringify([date?Date.parse(date):null,id,mode,answer,note]);
}
function sameResult(a,b){
 return !a.phase && !b.phase && signature(a)===signature(b) && !!a.recovered===!!b.recovered;
}
function restoredId(row){
 return contentId('restored',JSON.stringify([row.entryId,signature(row),!!row.recovered]));
}
async function importPlan(rows){
 const drafts=refresh();
 const byId=new Map([...drafts,...state.log].map(item=>[item.entryId,item]));
 const contents=new Map(state.log.map(x=>[signature(x),x]));
 const legacy=new Map();
 const incoming=new Set(rows.filter(x=>x?.entryId).map(signature));
 const imported=state.log.filter(x=>/^imported-[a-f0-9]{64}$/.test(x.entryId) && incoming.has(signature(x)));
 for(let i=0;i<imported.length;i+=100){
  await Promise.all(imported.slice(i,i+100).map(async entry=>{
   const key=signature(entry);
   if(entry.entryId===await contentId('imported',key))legacy.set(key,entry);
  }));
 }
 // Only hash possible originals when the file contains restored IDs.
 const restoredKeys=new Set(rows.filter(x=>x?.entryId?.startsWith('restored-')).map(signature));
 const originals=new Map();
 const candidates=state.log.filter(entry=>restoredKeys.has(signature(entry)));
 for(let i=0;i<candidates.length;i+=100){
  await Promise.all(candidates.slice(i,i+100).map(async entry=>{
   originals.set(await restoredId(entry),entry);
  }));
 }
 const unsaved=new Set();
 const additions=[];
 let duplicates=0,errors=0,copies=0;
 const sources=new Map();
 function match(entry){
  if(pending.get(entry.entryId)?.record===entry)unsaved.add(entry);
  else duplicates++;
 }
 // Prefer IDs when both export formats occur in the same file.
 for(const row of [...rows.filter(x=>x?.entryId),...rows.filter(x=>!x?.entryId)]){
  if(!row){errors++;continue}
  const key=signature(row);
  let id=row.entryId || row.generatedId;
  const original=byId.get(id);
  if(row.entryId){
   if(sources.has(id) && sources.get(id)!==row.copyId){errors++;continue}
   sources.set(id,row.copyId);
   // A failed completion can leave its own unfinished exercise in storage.
   if(original?.phase && original.id!==row.id){errors++;continue}
   // The draft may since have been completed with a different answer.
   // Check the derived ID and validate its contents below before accepting a match.
   if(original?.phase || (byId.has(row.copyId) && (!original || !sameResult(original,row))))id=row.copyId;
  }
  const existing=byId.get(id) || originals.get(id);
  if(existing){
   if(!sameResult(existing,row))errors++;
   else match(existing);
   continue;
  }
  if(current(id)){errors++;continue}
  const equivalent=(row.entryId?legacy:contents).get(key);
  if(equivalent){match(equivalent);continue}
  const {generatedId,copyId,...entry}=row;
  entry.entryId=id;
  if(id===copyId)copies++;
  additions.push(entry);
  byId.set(id,entry);
  contents.set(key,entry);
  if(row.entryId && id===row.entryId)originals.set(copyId,entry);
 }
 return {additions,duplicates,errors,copies,unsaved};
}
function importScreen(message){
 show(`<section class="sheet"><h1>${tr('Import journal','Импорт журнала')}</h1>
 <p role="status">${message}</p><div class="row" id="importActions">
 ${btn(tr('Back to journal','Вернуться в журнал'),'journal()','out')}</div></section>`,2);
}
function importAction(label,action){
 const button=document.createElement('button');
 button.className='cta';
 button.textContent=label;
 button.onclick=action;
 document.querySelector('#importActions').prepend(button);
 button.setAttribute('aria-describedby','screen-status');
 button.focus();
}
async function readBackup(input){
 const file=input.files[0];
 if(!file)return;
 if(file.size>backupLimit)return importScreen(tr('Choose a JSON file up to 10 MB.','Выберите файл JSON до 10 МБ.'));
 let rows;
 try {
  rows=JSON.parse(await file.text());
  if(!Array.isArray(rows) || rows.length>backupRows)throw new Error('Invalid journal');
 } catch {
  if(input.isConnected)importScreen(tr('Expected a JSON array with up to 10,000 journal entries.',
   'Нужен массив JSON, содержащий до 10 000 записей журнала.'));
  return;
 }
 const entries=rows.map(backupEntry);
 // Independent restores of the same original export should produce the same IDs.
 try {
  for(let i=0;i<entries.length;i+=100){
   if(!input.isConnected)return;
   await Promise.all(entries.slice(i,i+100).map(async row=>{
    if(!row)return;
    if(row.entryId)row.copyId=await restoredId(row);
    else row.generatedId=await contentId('imported',signature(row));
   }));
  }
 } catch {
  if(input.isConnected)importScreen(tr('Could not identify entries in this browser.',
   'Браузер не смог определить идентификаторы записей.'));
  return;
 }
 if(input.isConnected)reviewBackup(entries);
}
async function reviewBackup(rows,approved){
 const screen=view.firstElementChild;
 let added=0;
 try {
  const {additions,duplicates,errors,copies,unsaved}=await importPlan(rows);
  if(!screen.isConnected)return;
  const count=additions.length;
  const summary=tr(`New entries: ${count}. Duplicates: ${duplicates}. Errors: ${errors}.`,
   `Новых записей: ${count}. Повторов: ${duplicates}. Ошибок: ${errors}.`)+
   (unsaved.size?tr(` Unsaved: ${unsaved.size}.`,` Не сохранено: ${unsaved.size}.`):'');
  if(errors)return importScreen(summary+' '+tr(
   'Nothing imported. Check the fields, dates and conflicting IDs.',
   'Импорт отменён. Проверьте поля, даты и совпадающие идентификаторы.'));
  if(unsaved.size){
   importScreen(summary+tr(' Matching entries are only in this tab. Free up space and retry saving them before importing.',
    ' Совпавшие записи есть только в этой вкладке. Освободите место и повторите их сохранение перед импортом.'));
   return importAction(tr('Retry saving','Повторить сохранение'),async()=>{
    const preview=view.firstElementChild;
    const saved=[...unsaved].filter(entry=>retry(entry) && !pending.has(entry.entryId));
    await confirmJournal(saved);
    if(preview.isConnected)reviewBackup(rows);
   });
  }
  if(!count)return importScreen(summary+' '+tr('Nothing to add.','Добавлять нечего.'));
  if(!approved || additions.some(row=>!approved.has(row.entryId))){
   const warning=copies?tr(' Each matching draft will be kept and its journal entry added as a separate copy.',
    ' Совпавшие черновики сохранятся, а записи журнала будут добавлены отдельными копиями.'):'';
   importScreen(summary+warning+' '+tr('Existing entries and drafts will stay as they are.',
    'Существующие записи и черновики останутся без изменений.'));
   return importAction(tr('Add entries','Добавить записи'),()=>reviewBackup(rows,new Set(additions.map(x=>x.entryId))));
  }
  // Write only new journal keys. Retry scans the journal again after a partial write.
  try {
   for(const entry of additions){
    if(current(entry.entryId))throw new Error('Journal changed');
    localStorage.setItem(prefix+'entry:'+entry.entryId,JSON.stringify(entry));
    added++;
   }
  } finally {
   await confirmJournal(additions.slice(0,added));
  }
  if(!screen.isConnected)return;
  importScreen(tr(`Added: ${added}. Duplicates skipped: ${duplicates}.`,
   `Добавлено: ${added}. Пропущено повторов: ${duplicates}.`));
 } catch {
  if(!screen.isConnected)return;
  importScreen(tr(`Added: ${added}. Import stopped. Check browser storage and retry.`,
   `Добавлено: ${added}. Импорт остановлен. Проверьте доступ и свободное место в браузере.`));
  importAction(tr('Retry import','Повторить импорт'),()=>reviewBackup(rows,approved));
 }
}
