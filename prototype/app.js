const view=document.querySelector('#view');
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const get=id=>cards.find(c=>c.id===id) || ideas.find(c=>c.id===id);
const btn=(label,fn,cls='')=>`<button class="${cls}" onclick="${fn}">${label}</button>`;
function show(body,nav=-1,focus="h1"){
 const firstScreen=!view.firstElementChild;
 view.innerHTML=body;
 // Firefox can restart forward Tab at the caret left by removed content.
 const selection=window.getSelection();
 if(selection?.isCollapsed && selection.anchorNode===view)selection.removeAllRanges();
 document.querySelectorAll('nav button').forEach((el,i)=>{
  el.classList.toggle('on',i===nav);
  if(i===nav)el.setAttribute('aria-current','page');
  else el.removeAttribute('aria-current');
 });
 view.querySelectorAll('[role="group"] button').forEach(button=>button.setAttribute("aria-pressed",button.classList.contains("on")));
 const heading=view.querySelector('h1');
 heading.tabIndex=-1;
 const status=view.querySelector('[role="status"]');
 if(status){
  status.id='screen-status';
  heading.setAttribute('aria-describedby',status.id);
 }
 if(firstScreen)return;
 const target=view.querySelector(focus) || heading;
 if(target===heading)window.scrollTo(0,0);
 target.focus({preventScroll:true});
 target.scrollIntoView({block:'nearest'});
}
function pick(need){
 const recent=state.log.slice(0,4).map(x=>x.id);
 const pool=cards.filter(c=>c.min===2 && (need===undefined?c.need<3:c.need===need));
 return pool.find(c=>!recent.includes(c.id))||pool[0];
}
// Home and the idea picker already show step one. Previewing never writes a draft.
const firstStepLabel=tr('Step 1 of 3 · 2 min','Шаг 1 из 3 · 2 мин');
function nextStep(card){
 return btn(tr('Next step →','Следующий шаг →'),"start('"+card.id+"',1)",'cta');
}
function home(){
 releaseDraft();
 const drafts=refresh();
 selectDraft(drafts.find(d=>d.entryId===activeId) || drafts[0]);
 const last=state.log.find(item=>item.note.trim() && !item.recovered);
 const reminder=last ? `<aside class="note reminder" aria-labelledby="reminder-title"><strong id="reminder-title">${tr('Your next step','Ваш следующий шаг')} · ${titleOf(last)}</strong><p>${esc(last.note)}</p></aside>` : '';
 otherDrafts=drafts.filter(d=>d.entryId!==activeId);
 const unsaved=drafts.some(d=>pending.has(d.entryId));
 const r=state.run, c=r?get(r.id):pick();
 const actions=r
  ? btn(tr('Resume →','Продолжить →'),'resume()','cta')+btn(tr('Choose an exercise','Выбрать упражнение'),'library()')
  : nextStep(c);
 show(`${reminder}<section class="hero"><div><div class="meta">${r?tr('Resume · ','Продолжить · ')+esc(c.title):firstStepLabel}</div>
 <h1>${r?tr('Ready to pick up where you left off?','Продолжим рисунок?'):esc(c.steps[0])}</h1>
 <p>${r?esc(c.steps[r.step]):tr('Use paper or your favorite drawing app.','Рисуйте на бумаге или в любимом приложении.')}</p>
 <div class="row">${actions}</div></div>
 ${document.querySelector('#drawing').innerHTML}</section>
 ${unsaved?'<p role="status">'+tr('Unsaved drafts are only in this tab. Retry before closing it.','Несохранённые черновики есть только в этой вкладке. Повторите сохранение перед закрытием.')+'</p>'+btn(tr('Retry saving drafts','Повторить сохранение черновиков'),'retryDrafts()','out'):''}
 ${otherDrafts.map((d,i)=>btn(tr("Resume · ","Продолжить · ")+titleOf(d),"openOther("+i+")","out")).join("")}
 <h2>${tr('What’s getting in the way?','Что мешает рисовать?')}</h2><div class="grid">${needs.map((n,i)=>btn(`<small>0${i+1} &nbsp; ↗</small>${n}`,'chooseNeed('+i+')','tile')).join('')}</div>`,0);
}
function retryDrafts(){
 for(const {record} of [...pending.values()]){
  if(record.phase)retry(record);
 }
 home();
}
function chooseNeed(index){
 if(index===1)return showIdea(0);
 if(index===2)return lowEnergy();
 start(pick(index).id);
}
function showIdea(index){
 const idea=ideas[index];
 const next=(index+1)%ideas.length;
 const resumeIdea=state.run?.id===idea.id;
 const action=resumeIdea?btn(tr('Resume sketch','Продолжить набросок'),'resume()','cta'):nextStep(idea);
 show(`<section class="sheet">
 <div class="meta">${resumeIdea?tr('Resume sketch','Продолжить набросок'):firstStepLabel}</div>
 <h1 aria-describedby="idea-step">${idea.title}</h1>
 <p class="step" id="idea-step">${idea.steps[resumeIdea?state.run.step:0]}</p>
 <div class="row">${action}${btn(tr('Another idea','Другая идея'),'showIdea('+next+')','out')}</div>
 </section>`,0);
}
function lowEnergy(){
 show(`<section class="sheet">
 <h1>${tr('Low on energy','Мало сил')}</h1>
 <p>${tr('It’s fine to rest. If you feel like drawing, one line is enough.','Можно просто отдохнуть. Если хочется порисовать, одной линии достаточно.')}</p>
 <div class="row">${btn(tr('Rest without drawing','Отдохнуть без рисунка'),'home()','cta')}${btn(tr('Draw one line','Провести одну линию'),'oneLine()','out')}</div>
 </section>`,0);
}
function echoDraft(){
 const drafts=refresh().filter(d=>d.id==='echo');
 return drafts.find(d=>d.entryId===activeId) || drafts[0];
}
function oneLine(){
 const continueLabel=echoDraft()?tr('Resume Echo a line','Вернуться к «Эху линии»'):tr('Add a second line','Добавить вторую линию');
 show(`<section class="sheet">
 <h1>${tr('One line','Одна линия')}</h1>
 <p class="step">${esc(get('echo').steps[0])}</p>
 <p>${tr('You can stop here or continue with Echo a line.','Можно остановиться или продолжить упражнение «Эхо линии».')}</p>
 <div class="row">${btn(tr('Stop here','На этом всё'),'home()','cta')}${btn(continueLabel,'continueLine()','out')}</div>
 </section>`,0);
}
function continueLine(){
 if(opening)return;
 // Recheck after the preview. Never replace an unrelated draft.
 selectDraft(echoDraft());
 start('echo',1);
}
function filterButton(label,n,t,selected){
 return btn(label,'library('+n+','+t+',this.parentElement.id)',selected?'on':'');
}
function library(n=-1,t=0,group){
 const focus=group?'#'+group+' button.on':'h1';
 releaseDraft();
 show(`<h1>${tr('Exercises','Упражнения')}</h1><p>${tr('Pick an exercise. The times are just a guide.','Выберите упражнение. Время указано для ориентира.')}</p>
 <div id="needs" class="row" role="group" aria-label="${tr('What’s getting in the way?','Что мешает рисовать?')}">${[tr('All','Все'),...needs].map((x,i)=>filterButton(x,i-1,t,n===i-1)).join('')}</div>
 <hr><div id="lengths" class="row" role="group" aria-label="${tr('Duration','Длительность')}">${[0,2,5,15].map(x=>filterButton(x?x+tr(' min',' мин'):tr('Any length','Любое время'),n,x,t===x)).join('')}</div><br>
 <div class="grid">${cards.filter(c=>(n<0||c.need===n)&&(!t||c.min===t)).map(c=>btn(`<small>${needs[c.need]} · ${c.min}${tr(' min',' мин')}</small>${c.title}`,"start('"+c.id+"')",'tile')).join('')}</div>`,1,focus)
}
let otherDrafts=[];
let unlock;
function releaseDraft(){
 if(unlock)unlock();
 unlock=null;
}
function openOther(index){
 selectDraft(otherDrafts[index]);
 resume();
}
let opening=false;
function editDraft(entryId,action){
 if(opening)return;
 if(!navigator.locks)return action();
 opening=true;
 navigator.locks.request(prefix+entryId,{ifAvailable:true},lock=>{
  opening=false;
  if(!lock){
   alert(tr('This draft is open in another tab. Go to Home there first.',
    'Черновик открыт в другой вкладке. Сначала перейдите там на главную.'));
   return home();
  }
  const held=new Promise(resolve=>{unlock=resolve});
  action();
  return held;
 }).catch(error=>{
  opening=false;
  if(error.name!=='SecurityError')throw error;
  action();
 });
}
function resume(){
 const id=activeId;
 editDraft(id,()=>{
  const draft=refresh().find(item=>item.entryId===id);
  if(!draft)return home();
  selectDraft(draft);
  if(draft.phase==='question')question();
  else session();
 });
}
function start(id,step=0){
 if(state.run?.id===id)return resume();
 const previous=state.run;
 const previousVersion=activeVersion;
 if(previous&&!confirm(tr('Replace your current exercise? You’ll lose your progress and any unfinished note.',
 'Заменить текущее упражнение? Прогресс и незаконченная заметка будут потеряны.')))return;
 const entryId=activeId || crypto.randomUUID();
 editDraft(entryId,()=>{
  if(previous){
   const latest=refresh().find(item=>item.entryId===entryId);
   if(!latest || !same(versions.get(latest),previousVersion)){
    alert(tr('This draft changed in another tab. Check it on Home.','Черновик изменился в другой вкладке. Проверьте его на главной.'));
    return home();
   }
  }
  selectDraft({entryId,id,mode:state.mode,step,left:get(id).min*60,end:0,note:'',phase:'draft'});
  if(previous)activeVersion=previousVersion;
  if(save())session(step ? '.step' : 'h1');
 });
}
function discard(){
 if(confirm(tr('End this session without a journal entry?','Завершить занятие без записи в журнале?'))){
  erase(state.run,activeVersion);
  selectDraft(null);
  home();
 }
}
function setMode(m){
 state.mode=m;
 writeSetting('mode',m);
 if(!save())return;
 session('[aria-pressed="true"]');
}
function move(i){state.run.step=i;if(save())session('.step')}
function seconds(r){return r.end?Math.max(0,Math.ceil((r.end-Date.now())/1000)):r.left}
function toggleTimer(){
 const r=state.run;
 if(r.end){r.left=seconds(r);r.end=0}
 else r.end=Date.now()+r.left*1000;
 if(save())session('#toggle button')
}
function tick(){
 const r=state.run, el=document.querySelector('time');if(!el||!r)return;
 const s=seconds(r);
 el.textContent=s?[Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':'):tr('Time’s up. Keep drawing if you like.','Время вышло. Если хочется, продолжайте рисовать.');
 if(!s){
  const toggle=document.querySelector('#toggle');
  if(toggle.contains(document.activeElement))view.querySelector('.step').focus();
  toggle.hidden=true;
 }
}
setInterval(tick,500);
function session(focus="h1"){
 const r=state.run,c=get(r.id),m=state.mode,i=r.step;
 show(`<div class="sheet"><div class="row space"><small>${needs[c.need]} · ${c.min}${tr(' min',' мин')}</small>${btn(tr('Save for later','Отложить'),'home()')}</div>
 <h1>${c.title}</h1>
 <div class="row" role="group" aria-label="${tr('Drawing mode','Режим рисования')}">${modes.map((x,j)=>btn(x,'setMode('+j+')',j===m?'on':'')).join('')}</div>
 <section class="panel"><div id="progress" class="meta">${tr('Step','Шаг')} ${i+1} ${tr('of','из')} 3</div>
 <p class="step" tabindex="-1" aria-describedby="progress">${c.steps[i]}</p>
 ${m===1?'':`<p class="note">${m===0?c.hint:tr('Try this · ','Попробуйте · ')+c.challenge}</p>`}
 ${!i&&c.need===3?`<p><a href="https://www.pinterest.com/" target="_blank" rel="noopener noreferrer">${tr('Open Pinterest ↗','Открыть Pinterest ↗')}</a></p><small>${tr('Offline? Use a nearby object or a photo on your device. For two references, picture a leaf and a bicycle.','Без интернета подойдёт предмет рядом или фото на устройстве. Если нужны два образца, представьте лист и велосипед.')}</small><br>`:''}
 <div class="row space">${i?btn(tr('← Back','← Назад'),'move('+(i-1)+')'):''}${i<2?btn(tr('Next →','Далее →'),'move('+(i+1)+')','cta'):btn(tr('Finish →','Завершить →'),'finish()','cta')}</div></section>
 <div class="row space"><div class="row"><time role="timer" aria-label="${tr('Time remaining','Осталось времени')}"></time><span id="toggle">${btn(r.end?tr('Pause','Пауза'):r.left===c.min*60?tr('Start timer','Запустить таймер'):tr('Resume timer','Продолжить отсчёт'),'toggleTimer()','out')}</span></div>
 ${i<2?btn(tr('Finish now','Завершить сейчас'),'finish()'):''}</div><hr>
 <small>${tr('Draw on paper or in your favorite app. The optional timer keeps running when you switch windows.','Рисуйте на бумаге или в любимом приложении. Если запустить таймер, он продолжит отсчёт при смене окна.')}</small>
 ${btn(tr('Discard session','Удалить черновик'),'discard()','bad')}</div>`,-1,focus);tick()
}
const answers=[tr('Yes, I’ll keep drawing','Да, продолжу рисовать'),tr('I made a sketch','Набросок готов'),tr('Not yet','Пока нет'),tr('Skip question','Пропустить вопрос')];
function finish(){
 const r=state.run;r.left=seconds(r);r.end=0;r.phase="question";
 if(save())question();
}
function backToExercise(){
 state.run.phase="draft";if(save())session();
}
function remaining(note){
 return tr('Characters left: ','Осталось символов: ')+(400-note.length);
}
function updateNote(field){
 state.run.note=field.value;
 document.querySelector('#remaining').textContent=remaining(field.value);
 save({noteEdited:true});
}
function question(){
 const r=state.run;
 show(`<div class="sheet"><div class="meta">${get(r.id).title}</div><h1>${tr('Did you get started?','Получилось начать?')}</h1>
 <p>${tr('Any answer is fine. You don’t need to show your drawing.','Подойдёт любой ответ. Показывать рисунок не нужно.')}</p>
 <label for="note">${tr('Where would you like to pick up next time?','С чего хотите продолжить в следующий раз?')} <small>${tr('Optional','Необязательно')}</small>
 <textarea id="note" rows="4" maxlength="400" aria-describedby="remaining" placeholder="${tr('Maybe try longer legs…','Попробовать сделать ноги длиннее…')}" oninput="updateNote(this)">${esc(r.note)}</textarea></label>
 <small id="remaining">${remaining(r.note)}</small>
 <div class="row">${answers.map((a,i)=>btn(a,'record('+i+')',i===0?'cta':'out')).join('')}</div>
 <hr>${btn(tr('← Back to exercise','← К упражнению'),'backToExercise()')}${btn(tr('Discard session','Удалить черновик'),'discard()')}</div>`)
}
async function record(a){
 if(!state.run)return;
 const {id,note}=state.run;
 const entry={entryId:activeId,id,note,mode:state.mode,answer:a,date:new Date().toISOString()};
 const result=persist(entry,activeVersion);
 if(result==='conflict')return home();
 selectDraft(null);
 releaseDraft();
 const screen=view.firstElementChild;
 screen.inert=true;
 let confirmed=true;
 if(result==='pending'){
  // Derive the same fallback key as an import of this result alongside its draft.
  const queued=pending.get(entry.entryId);
  try { queued.copyId=await restoredId(entry) }
  catch { useMemory() }
 }else confirmed=await confirmJournal([entry]);
 if(screen.isConnected)completion(entry,confirmed);
}
function saveStatus(entry,index=-1,confirmed=true){
 if(!confirmed)return '<p role="status">'+recoveryNotice+'</p>';
 const retry=index<0?'retryCompletion()':'retryJournal('+index+')';
 return pending.get(entry.entryId)?.record===entry
  ? '<p role="status">'+tr('Not saved to this browser. Download your journal before closing this tab.',
    'Запись не сохранена в браузере. Скачайте журнал перед закрытием вкладки.')+'</p>'+
    btn(tr('Retry saving','Повторить сохранение'),retry,'out')
  : '<p role="status">'+tr('Saved to your journal in this browser.','Запись сохранена в журнале этого браузера.')+'</p>';
}
function retry(entry){
 const queued=pending.get(entry.entryId);
 if(!queued)return false;
 const result=persist(entry,queued.expected);
 if(result==='saved' && !pending.size)document.querySelector('#warning').hidden=true;
 return result!=='conflict';
}
async function retryJournal(index){
 const entry=state.log[index];
 const screen=view.firstElementChild;
 if(retry(entry) && !pending.has(entry.entryId))await confirmJournal([entry]);
 if(screen.isConnected)journal();
}
let lastCompletion;
async function retryCompletion(){
 const entry=lastCompletion;
 const screen=view.firstElementChild;
 if(!retry(entry))return journal();
 const confirmed=pending.has(entry.entryId) || await confirmJournal([entry]);
 if(screen.isConnected)completion(entry,confirmed);
}
function completion(entry,confirmed=true){
 lastCompletion=entry;
 const {answer:a,note}=entry;
 show(`<div class="sheet"><div class="meta">${tr('Journal entry','Запись в журнале')}</div><h1>${[tr('Keep going at your own pace','Продолжайте в своём темпе'),tr('You’ve got a sketch','Набросок готов'),tr('It’s okay to take a break','Можно отдохнуть'),tr('See you next time','До встречи')][a]}</h1>
 ${saveStatus(entry,-1,confirmed)}${note?'<p class="entry">'+esc(note)+'</p>':''}<div class="row">${btn(tr('Home','Главная'),'home()','cta')}${btn(tr('Journal','Журнал'),'journal()')}${a===2?btn(tr('Try a simple line','Провести линию'),"start('echo')"):''}</div></div>`)
}
async function removeEntry(i){
 if(!confirm(tr('Delete this journal entry?','Удалить эту запись из журнала?')))return;
 const entry=state.log[i],expected=versions.get(entry);
 const screen=view.firstElementChild;
 if(journalDB && (expected || pending.get(entry.entryId)?.fromRecovery)){
  try {
   if(!await markDeleted(entry,expected))return changed();
  } catch { return storageWarning(tr('Could not delete this item. Try again.','Не удалось удалить запись. Попробуйте ещё раз.')) }
 }
 erase(entry,expected);
 if(!screen.isConnected)return;
 const next=Math.min(i,state.log.length-2);
 journal(next<0?'h1':'#entry-'+next);
}
// Keep each download independently importable, even after merging several journals.
function backupParts(entries){
 const parts=[];
 const encoder=new TextEncoder();
 let lines=[],size=2; // JSON array brackets
 function flush(){
  parts.push(new Blob(['[',lines.join(',\n'),']'],{type:'application/json'}));
  lines=[];
  size=2;
 }
 for(const x of entries){
  let line=JSON.stringify({...x,title:get(x.id)?.title || x.id,outcome:answers[x.answer],variant:modes[x.mode]});
  let bytes=encoder.encode(line).length;
  if(bytes+2>backupLimit){
   // Display labels are optional and can be reconstructed on import.
   line=JSON.stringify(x);
   bytes=encoder.encode(line).length;
  }
  if(lines.length && (lines.length===backupRows || size+2+bytes>backupLimit))flush();
  size+=bytes+(lines.length?2:0);
  lines.push(line);
 }
 if(lines.length || !parts.length)flush();
 return parts;
}
function downloadPart(blob,suffix=''){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(blob);
 a.download='ArtUnstuck-journal'+suffix+'.json';
 a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function downloadLog(){
 journal('[onclick="downloadLog()"]');
 showBackupParts(backupParts(state.log));
}
function showBackupParts(parts){
 if(parts.length===1 && parts[0].size<=backupLimit)return downloadPart(parts[0]);
 show(`<section class="sheet"><h1>${tr('Download journal','Скачать журнал')}</h1>
 <p>${tr('Download every part. Import each file separately to restore the journal.',
 'Скачайте все части. Для восстановления журнала импортируйте каждый файл отдельно.')}</p>
 <div class="row" id="parts"></div>
 ${btn(tr('Back to journal','Вернуться в журнал'),'journal()','out')}</section>`,2);
 const list=document.querySelector('#parts');
 parts.forEach((blob,i)=>{
  const button=document.createElement('button');
  button.textContent=tr(`Part ${i+1} of ${parts.length}`,`Часть ${i+1} из ${parts.length}`);
  button.onclick=()=>downloadPart(blob,`-${i+1}-of-${parts.length}`);
  list.append(button);
  if(blob.size>backupLimit){
   const warning=document.createElement('p');
   warning.textContent=tr('This entry exceeds 10 MB. Save it for reading only.',
    'Эта запись превышает 10 МБ. Её можно скачать только для чтения.');
   list.append(warning);
  }
 });
}
function titleOf(item){
 return esc(get(item.id)?.title || tr('Unavailable exercise','Недоступное упражнение'));
}
function journal(focus="h1"){
 releaseDraft();
 refresh();
 show(`<div class="sheet"><h1>${tr('Journal','Журнал')}</h1>
 <p>${tr('Entries stay in this browser. Moving the file or clearing browser data may erase them.','Записи хранятся в этом браузере. Если переместить файл или очистить данные браузера, можно потерять доступ к записям.')}</p>
 <input hidden type="file" id="backup" accept=".json,application/json" onchange="readBackup(this)">
 ${btn(tr('Import journal · JSON','Импорт журнала · JSON'),"document.getElementById('backup').click()",'out')}
 ${state.log.length?btn(tr('Download journal · JSON','Скачать журнал · JSON'),'downloadLog()','out'):`<p>${tr('Your notes will appear here after your first session.','После первого занятия здесь появятся ваши заметки.')}</p>`+btn(tr('Home','Главная'),'home()','cta')}
 ${state.log.map((x,i)=>`<section class="entry" aria-labelledby="entry-${i}"><small>${x.date?new Date(x.date).toLocaleString(lang):''} · ${modes[x.mode]}</small><h2 tabindex="-1" id="entry-${i}">${titleOf(x)}</h2><p>${x.recovered?tr('Recovered draft','Восстановленный черновик'):x.answer===3?tr('Skipped','Вопрос пропущен'):answers[x.answer]}</p><p>${esc(x.note)}</p>${pending.has(x.entryId)?saveStatus(x,i):''}<div class="row">${get(x.id)?btn(tr('Repeat','Повторить'),"start('"+x.id+"')",'out'):''}${btn(tr('Delete','Удалить'),'removeEntry('+i+')','bad')}</div></section>`).join('')}</div>`,2,focus)
}
async function boot(){
 await initialize();
 if(state.run?.phase==='question')resume();
 else home();
}
if(navigator.locks){
 navigator.locks.request(prefix+'migration',boot).catch(error=>{
  if(error.name!=='SecurityError')throw error;
  boot();
 });
}else boot();
