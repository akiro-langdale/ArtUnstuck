const backupLimit=10*1024*1024;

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
    typeof note!=='string' || note.length>400 ||
    ![0,1,2].includes(mode) || ![0,1,2,3].includes(answer) ||
    typeof recovered!=='boolean')return null;
 if(entryId!==undefined && (typeof entryId!=='string' || !/^[a-zA-Z0-9_.-]{1,128}$/.test(entryId)))return null;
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
function importPlan(rows){
 const drafts=refresh();
 const byId=new Map([...drafts,...state.log].map(item=>[item.entryId,item]));
 const contents=new Set(state.log.map(signature));
 const legacy=new Set(state.log.filter(x=>x.entryId.startsWith('imported-')).map(signature));
 const additions=[];
 let duplicates=0,errors=0,copies=0;
 const sources=new Map();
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
   if(original?.phase || (!original && byId.has(row.copyId)))id=row.copyId;
  }
  const existing=byId.get(id);
  if(existing){
   if(existing.phase || signature(existing)!==key || !!existing.recovered!==row.recovered)errors++;
   else duplicates++;
   continue;
  }
  if(current(id)){errors++;continue}
  if(row.entryId?legacy.has(key):contents.has(key)){duplicates++;continue}
  const {generatedId,copyId,...entry}=row;
  entry.entryId=id;
  if(id===copyId)copies++;
  additions.push(entry);
  byId.set(id,entry);
  contents.add(key);
 }
 return {additions,duplicates,errors,copies};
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
  if(!Array.isArray(rows) || rows.length>10000)throw new Error('Invalid journal');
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
    if(row.entryId)row.copyId=await contentId('restored',JSON.stringify([row.entryId,signature(row),row.recovered]));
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
function reviewBackup(rows,approved){
 let added=0;
 try {
  const {additions,duplicates,errors,copies}=importPlan(rows);
  const count=additions.length;
  const summary=tr(`New entries: ${count}. Duplicates: ${duplicates}. Errors: ${errors}.`,
   `Новых записей: ${count}. Повторов: ${duplicates}. Ошибок: ${errors}.`);
  if(errors)return importScreen(summary+' '+tr(
   'Nothing imported. Check the fields, dates and conflicting IDs.',
   'Импорт отменён. Проверьте поля, даты и совпадающие идентификаторы.'));
  if(!count)return importScreen(summary+' '+tr('Nothing to add.','Добавлять нечего.'));
  if(!approved || additions.some(row=>!approved.has(row.entryId))){
   const warning=copies?tr(' Each matching draft will be kept and its journal entry added as a separate copy.',
    ' Совпавшие черновики сохранятся, а записи журнала будут добавлены отдельными копиями.'):'';
   importScreen(summary+warning+' '+tr('Existing entries and drafts will stay as they are.',
    'Существующие записи и черновики останутся без изменений.'));
   return importAction(tr('Add entries','Добавить записи'),()=>reviewBackup(rows,new Set(additions.map(x=>x.entryId))));
  }
  // Write only new journal keys. Retry scans the journal again after a partial write.
  for(const entry of additions){
   if(current(entry.entryId))throw new Error('Journal changed');
   localStorage.setItem(prefix+'entry:'+entry.entryId,JSON.stringify(entry));
   added++;
  }
  importScreen(tr(`Added: ${added}. Duplicates skipped: ${duplicates}.`,
   `Добавлено: ${added}. Пропущено повторов: ${duplicates}.`));
 } catch {
  importScreen(tr(`Added: ${added}. Import stopped. Check browser storage and retry.`,
   `Добавлено: ${added}. Импорт остановлен. Проверьте доступ и свободное место в браузере.`));
  importAction(tr('Retry import','Повторить импорт'),()=>reviewBackup(rows,approved));
 }
}
