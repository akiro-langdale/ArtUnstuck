const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,headless:true});
 try {
 const p=await browser.newPage({offline:true,locale:"en-US"});
 p.setDefaultTimeout(10000);
 const errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())});
 const hit=name=>p.getByRole('button',{name,exact:true}).click();
 await p.goto(pathToFileURL(path.resolve(__dirname,'../ArtUnstuck.html')).href);
 assert.equal(await p.locator('html').getAttribute('lang'),'en');
 assert.doesNotMatch(await p.locator('body').innerText(),/\p{Script=Cyrillic}/u);
 for(const width of [320,375,768,1280]){
  await p.setViewportSize({width,height:820});
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.env.PREVIEW && [375,1280].includes(width))await p.screenshot({path:'preview'+width+'.png',fullPage:true});
 }
 await p.setViewportSize({width:375,height:720});
 await hit('Next step →');await hit('← Back');await hit('Challenge');await hit('Start timer');await hit('Next →');
 await p.reload();await hit('Resume →');
 await p.locator('time').waitFor();
 assert.match(await p.locator('main').innerText(),/2 of 3/i);
 await hit('Pause');await hit('Next →');await hit('Finish →');
 const note='<i>Test</i>';await p.locator('textarea').fill(note);
 await p.reload();
 assert.equal(await p.locator('textarea').inputValue(),note);
 await hit('I made a sketch');
 await p.reload();
 assert.equal(await p.locator('.reminder p').textContent(),note);
 assert.equal(await p.locator('.reminder i').count(),0);
 await p.locator('nav').getByText('Journal').click();
 assert.equal(await p.locator('.entry p').last().textContent(),note);
 const [download]=await Promise.all([p.waitForEvent('download'),hit('Download journal · JSON')]);
 const backup=require('node:fs').readFileSync(await download.path());
 const [entry]=JSON.parse(backup);
 for(const locale of ['en-US','ru-RU'])await checkFirstStroke(browser,p.url(),locale);
 for(const locale of ['en-US','ru-RU'])await checkReturnNote(browser,p.url(),locale);
 for(const locale of ['en-US','ru-RU'])await checkLowEnergy(browser,p.url(),locale);
 await checkAndroidRecovery(browser,p.url());
 await checkImport(browser,p.url(),backup);
 await checkDraftConflict(browser,p.url());
 for(const locale of ['en-US','ru-RU'])await checkPendingImport(browser,p.url(),locale);
 await checkBackupRecovery(browser,p.url());
 await checkArchive(browser,p.url());
 await checkIndependentIds(browser,p.url());
 await checkForkedResult(browser,p.url());
 await checkCompletedDraft(browser,p.url());
 await checkDateOrder(browser,p.url());
 assert.equal(entry.note,note);
 assert.equal(entry.title,'Who lives in this blob?');
 assert.equal(entry.variant,'Challenge');
 assert.equal(entry.outcome,'I made a sketch');
 p.once('dialog',d=>d.accept());await hit('Delete');
 await hit('Exercises');assert.equal(await p.locator('.tile').count(),18);
 for(let i=0;i<18;i++){
  await p.locator('.tile').nth(i).click();
  await p.locator('time').waitFor();
  assert.equal(await p.locator('a').count(),i>=9&&i<12?1:0);
  await hit('Guided');await hit('Freeform');await hit('Challenge');
  await hit('Next →');await hit('Next →');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await hit('Finish →');await hit('Skip question');await hit('Exercises');
 }
 // The low-energy path can end early without touching an existing draft or journal.
 const snapshot=()=>p.evaluate(()=>Object.entries(localStorage).sort());
 const lowEnergy=()=>p.getByRole('button',{name:/Low on energy/}).click();
 await p.locator('nav').getByRole('button',{name:'Home',exact:true}).click();
 await hit('Next step →');
 await hit('Save for later');
 const beforeLowEnergy=await snapshot();
 await lowEnergy();
 await hit('Rest without drawing');
 await hit('Resume →');
 await hit('Save for later');
 await lowEnergy();
 await hit('Draw one line');
 assert.equal(await p.locator('h1').innerText(),'One line');
 assert.equal(await p.locator('time').count(),0);
 await hit('Stop here');
 assert.deepEqual(await snapshot(),beforeLowEnergy);
 await lowEnergy();
 await hit('Draw one line');
 await hit('Add a second line');
 await p.getByRole('heading',{name:'Echo a line'}).waitFor();
 await hit('Save for later');
 const beforeIdeas=await snapshot();
 await p.getByRole('button',{name:/Out of ideas/}).click();
 const heading=()=>p.locator('h1').innerText();
 const firstIdea=await heading();
 const seen=new Set();
 for(let i=0;i<8;i++){
  seen.add(await heading());
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await hit('Another idea');
 }
 assert.equal(seen.size,8);
 assert.equal(await heading(),firstIdea);
 await hit('Another idea');
 const chosen=await heading();
 const prompt=await p.locator('.step').innerText();
 p.once('dialog',d=>d.dismiss());
 await hit('Next step →');
 assert.deepEqual(await snapshot(),beforeIdeas);
 p.once('dialog',d=>d.accept());
 await hit('Next step →');
 await p.locator('time').waitFor();
 assert.equal(await p.locator('#progress').textContent(),'Step 2 of 3');
 await hit('← Back');
 assert.equal(await p.locator('.step').innerText(),prompt);
 await hit('Next →');
 await p.reload();
 await hit('Resume →');
 await p.locator('time').waitFor();
 assert.equal(await heading(),chosen);
 assert.match(await p.locator('main').innerText(),/2 of 3/i);
 await hit('Finish now');
 await hit('I made a sketch');
 await p.locator('nav').getByText('Journal').click();
 assert.equal(await p.locator('.entry h2').first().innerText(),chosen);
 await p.locator('.entry').first().getByText('Repeat').click();
 await p.locator('time').waitFor();
 assert.equal(await heading(),chosen);
 await checkStorage(browser,p.url());
 await checkRussian(browser,p.url());
 await checkIntegrity(browser,p.url());
 await checkMigration(browser,p.url());
 for(const locale of ['en-US','ru-RU'])await checkRetry(browser,p.url(),locale);
 assert.deepEqual(errors,[]);
 console.log('OK: offline file, widths, resume, timer, notes, export, delete, 18 sessions x 3 modes, low-energy choices, 8 sketch ideas');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

const click=(page,name)=>page.getByRole('button',{name,exact:true}).click();
async function checkLowEnergy(browser,url,locale){
 const ru=locale==='ru-RU';
 const page=await browser.newPage({offline:true,locale,viewport:{width:320,height:568}});
 page.setDefaultTimeout(5000);
 const low=()=>page.getByRole('button',{name:ru?/Мало сил/:/Low on energy/}).click();
 const hit=(en,rus)=>click(page,ru?rus:en);
 const home=()=>hit('Home','Главная');
 const line=()=>hit('Draw one line','Провести одну линию');
 const snapshot=()=>page.evaluate(()=>Object.entries(localStorage).sort());
 const dialogs=[];
 page.on('dialog',dialog=>{dialogs.push(dialog.message());return dialog.dismiss()});
 await page.goto(url);
 await low();
 assert.equal(await page.getByText(ru?'Отдохнуть без рисунка':'Rest without drawing').count(),1);
 await hit('Rest without drawing','Отдохнуть без рисунка');
 await low();
 await line();
 assert.equal(await page.locator('time').count(),0);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await hit('Stop here','На этом всё');
 assert.deepEqual(await snapshot(),[]);

 // Continuing should never replace another exercise or an unfinished note.
 await hit('Next step →','Следующий шаг →');
 await hit('Finish now','Завершить сейчас');
 await page.fill('#note','original note');
 await home();
 const original=await snapshot();
 await low();
 await line();
 await hit('Add a second line','Добавить вторую линию');
 await page.locator('#progress').waitFor();
 assert.equal(await page.locator('#progress').textContent(),ru?'Шаг 2 из 3':'Step 2 of 3');
 assert.equal(await page.locator('time').textContent(),'02:00');
 assert.equal(await page.evaluate(()=>state.run.end),0);
 await hit('Finish now','Завершить сейчас');
 await page.fill('#note','echo note');
 await home();
 const both=await snapshot();
 assert.equal(both.length,2);
 assert.ok(both.some(([key,value])=>key===original[0][0]&&value===original[0][1]));
 await page.getByRole('button',{name:ru?/^Продолжить ·/:/^Resume ·/}).click();
 assert.equal(await page.locator('#note').inputValue(),'original note');
 await home();
 await low();
 await line();
 await hit('Resume Echo a line','Вернуться к «Эху линии»');
 assert.equal(await page.locator('#note').inputValue(),'echo note');
 assert.deepEqual(await snapshot(),both);
 assert.deepEqual(dialogs,[]);
 await page.reload();
 await page.locator('h1').waitFor();
 assert.deepEqual(await snapshot(),both);
 await page.close();
 console.log('OK: rest, stop at one line, continue and resume without losing drafts',locale);
}

async function checkFirstStroke(browser,url,locale){
 const ru=locale==='ru-RU';
 const page=await browser.newPage({offline:true,locale,viewport:{width:320,height:568}});
 page.setDefaultTimeout(5000);
 const next=ru?'Следующий шаг →':'Next step →';
 const back=ru?'← Назад':'← Back';
 const home=()=>click(page,ru?'Главная':'Home');
 const idea=()=>page.getByRole('button',{name:ru?/Нет идей/:/Out of ideas/}).click();
 const snapshot=()=>page.evaluate(()=>Object.entries(localStorage).sort());
 const checkPreview=async()=>{
  assert.equal(await page.locator('main .cta').innerText(),next);
  assert.match(await page.locator('main .meta').first().textContent(),ru?/Шаг 1 из 3/:/Step 1 of 3/);
  assert.equal(await page.locator('time').count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
   document.querySelector('main .cta').getBoundingClientRect().bottom<=innerHeight));
 };
 const checkNext=async prompt=>{
  await click(page,next);
  await page.locator('#progress').waitFor();
  assert.equal(await page.locator('#progress').textContent(),ru?'Шаг 2 из 3':'Step 2 of 3');
  assert.notEqual(await page.locator('.step').textContent(),prompt);
  assert.ok(await page.locator('.step').evaluate(el=>document.activeElement===el));
  assert.equal(await page.locator('time').textContent(),'02:00');
  assert.equal(await page.evaluate(()=>state.run.end),0);
  await click(page,back);
  assert.equal(await page.locator('.step').textContent(),prompt);
  await click(page,ru?'Далее →':'Next →');
 };
 await page.goto(url);
 await page.locator('h1').waitFor();
 const first=await page.locator('h1').textContent();
 assert.equal(first,ru?'Нарисуйте маленькую кляксу.':'Draw a small blob.');
 assert.equal(await page.locator('.hero button').count(),1);
 await checkPreview();
 assert.deepEqual(await snapshot(),[]);
 await checkNext(first);
 await page.reload();
 await click(page,ru?'Продолжить →':'Resume →');
 assert.equal(await page.locator('#progress').textContent(),ru?'Шаг 2 из 3':'Step 2 of 3');
 await click(page,ru?'Завершить сейчас':'Finish now');
 await click(page,ru?'Набросок готов':'I made a sketch');
 await page.locator('nav').getByText(ru?'Главная':'Home').click();
 const before=await snapshot();
 const second=await page.locator('h1').textContent();
 assert.equal(second,ru?'Нарисуйте круг с длинной ножкой.':'Draw a circle with a long stem.');
 await checkPreview();
 await idea();
 const titles=new Set();
 for(let i=0;i<8;i++){
  await checkPreview();
  titles.add(await page.locator('h1').textContent());
  await click(page,ru?'Другая идея':'Another idea');
 }
 assert.equal(titles.size,8);
 assert.deepEqual(await snapshot(),before);
 const prompt=await page.locator('.step').textContent();
 await checkNext(prompt);
 await click(page,back);
 await home();
 const draft=await snapshot();
 await idea();
 await click(page,ru?'Продолжить набросок':'Resume sketch');
 assert.equal(await page.locator('.step').textContent(),prompt);
 assert.deepEqual(await snapshot(),draft);
 await home();
 await click(page,ru?'Упражнения':'Exercises');
 page.once('dialog',d=>d.accept());
 await page.locator('.tile').first().click();
 assert.equal(await page.locator('.step').textContent(),first);
 await page.close();
 console.log('OK: first stroke, step two, idea previews, resume and library',locale);
}

async function checkAndroidRecovery(browser,url){
 const options={offline:true,locale:'en-US',userAgent:'Mozilla/5.0 (Linux; Android 17) Chrome/145.0 Mobile'};
 const context=await browser.newContext(options);
 context.setDefaultTimeout(5000);
 let page=await context.newPage();
 const open=async()=>{
  await page.goto(url);
  await page.locator('h1').waitFor();
 };
 const journal=()=>page.locator('nav').getByText('Journal').click();
 const saved=()=>page.getByText('Saved to your journal in this browser.',{exact:true}).waitFor();
 await open();
 await click(page,'Next step →');
 await click(page,'Finish now');
 const draft=await page.evaluate(()=>Object.entries(localStorage).find(([key])=>key.includes(':draft:')));
 await page.fill('#note','keep after restart');
 await click(page,'I made a sketch');
 await saved();
 await journal();
 const backup=await exportJournal(page);
 // Simulate Chrome reopening an older localStorage snapshot after a force-stop.
 // Only the previous, empty question made it to disk.
 const restart=async previous=>{
  await page.evaluate(([id,previous])=>{
   localStorage.removeItem('artunstuck:2:entry:'+id);
   if(previous)localStorage.setItem(...previous);
  },[backup[0].entryId,previous]);
  await page.close();
  page=await context.newPage();
  await open();
 };
 await restart(draft);
 assert.equal(await page.locator('.reminder p').count(),1,'completion must win over the old question');
 await journal();
 assert.deepEqual(await exportJournal(page),backup);
 assert.match(await uploadJournal(page,backup),/New entries: 0. Duplicates: 1/);
 await click(page,'Back to journal');
 const result=await page.evaluate(()=>Object.entries(localStorage).find(([key])=>key.includes(':entry:')));
 page.once('dialog',dialog=>dialog.accept());
 await click(page,'Delete');
 await page.getByText(/Your notes will appear/).waitFor();
 // A force-stop may also roll a deletion back to the exact saved value.
 await page.evaluate(pair=>localStorage.setItem(...pair),result);
 await page.reload();
 await journal();
 assert.equal(await page.locator('.entry').count(),0,'deleted entries must stay deleted');
 await uploadJournal(page,backup);
 await click(page,'Add entries');
 await page.getByText(/Added: 1/).waitFor();
 await restart(null);
 await journal();
 assert.deepEqual(await exportJournal(page),backup);
 // A newer independent draft must not be overwritten by an older recovery copy.
 const newer={...JSON.parse(draft[1]),date:'2099-01-01T00:00:00Z',note:'newer'};
 await restart([draft[0],JSON.stringify(newer)]);
 assert.equal(await page.locator('#note').inputValue(),'newer');
 await page.evaluate(()=>{
  const write=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){
   Storage.prototype.setItem=write;
   throw new DOMException('Full','QuotaExceededError');
  };
 });
 await click(page,'Skip question');
 await click(page,'Retry saving');
 await saved();
 await restart(null);
 assert.equal(await page.locator('.reminder p').innerText(),'newer');
 // Recovery can still be exported and deleted when the local cache is full.
 await context.addInitScript(()=>{
  Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError')};
 });
 await restart(null);
 await journal();
 assert.equal((await exportJournal(page))[0].note,'newer');
 page.once('dialog',dialog=>dialog.accept());
 await click(page,'Delete');
 await page.getByText(/Your notes will appear/).waitFor();
 await page.reload();
 await journal();
 assert.equal(await page.locator('.entry').count(),0,'deleted recovery must not return');
 await context.close();

 const denied=await browser.newPage(options);
 denied.setDefaultTimeout(5000);
 await denied.addInitScript(()=>Object.defineProperty(window,'indexedDB',{get(){throw new DOMException('Denied','SecurityError')}}));
 await denied.goto(url);
 await click(denied,'Next step →');
 await click(denied,'Finish now');
 await denied.fill('#note','available locally');
 await click(denied,'Skip question');
 assert.match(await denied.locator('main [role=status]').innerText(),/Download your journal/);
 await denied.locator('nav').getByText('Journal').click();
 assert.equal((await exportJournal(denied))[0].note,'available locally');
 await denied.close();

 const aborted=await browser.newPage({...options,locale:'ru-RU'});
 aborted.setDefaultTimeout(5000);
 await aborted.goto(url);
 await click(aborted,'Следующий шаг →');
 await click(aborted,'Завершить сейчас');
 await aborted.evaluate(()=>{
  const put=IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put=function(...args){
   const request=put.apply(this,args);
   window.durability=this.transaction.durability;
   this.transaction.abort();
   return request;
  };
 });
 await click(aborted,'Набросок готов');
 assert.match(await aborted.locator('main [role=status]').innerText(),/Скачайте журнал/);
 assert.equal(await aborted.evaluate(()=>window.durability),'strict');
 await aborted.close();
 console.log('OK: Android rollback recovery, delete, import and unavailable IndexedDB');
}

async function checkStorage(browser,url){
 const context=await browser.newContext({offline:true,locale:'en-US'});
 context.setDefaultTimeout(10000);
 const a=await context.newPage();
 const b=await context.newPage();
 await Promise.all([a.goto(url),b.goto(url)]);
 await Promise.all([a,b].map(page=>page.locator('h1').waitFor()));
 await Promise.all([a,b].map(async (page,index)=>{
  await click(page,'Next step →');
  await click(page,'Finish now');
  await page.locator('textarea').fill('note '+index);
 }));
 await Promise.all([a,b].map(page=>click(page,'I made a sketch')));
 await Promise.all([a,b].map(page=>page.locator('nav').getByText('Journal').click()));
 assert.equal(await a.locator('.entry').count(),2);
 a.once('dialog',dialog=>dialog.accept());
 await a.locator('.entry').filter({hasText:'note 0'}).getByText('Delete').click();
 await b.locator('.entry').filter({hasText:'note 1'}).getByText('Repeat').click();
 await click(b,'Next →');
 await a.reload();
 await a.getByText('Resume →').waitFor();
 const blocked=a.waitForEvent('dialog').then(async dialog=>{
  const message=dialog.message();
  await dialog.accept();
  return message;
 });
 await click(a,'Resume →');
 assert.match(await blocked,/another tab/);
 await click(b,'Save for later');
 await click(a,'Resume →');
 await a.getByText('Step 2 of 3').waitFor();
 await click(a,'Finish now');
 await click(a,'Skip question');
 await a.reload();
 assert.equal(await a.locator('.reminder p').innerText(),'note 1');
 await click(a,'Journal');
 assert.equal(await a.locator('.entry').count(),2);
 assert.doesNotMatch(await a.locator('main').innerText(),/note 0/);
 await b.close();
 await a.evaluate(()=>{
  localStorage.clear();
  localStorage.setItem('artunstuck:demo:1',JSON.stringify({
   mode:1,run:{id:'gone',note:'missing draft'},
   log:[{id:'cloud',note:'old note',mode:2,answer:1,date:'2025-01-02T00:00:00Z'},
        {id:'retired',note:'kept',date:'invalid'}]
  }));
 });
 await a.reload();
 await a.locator('h1').waitFor();
 await click(a,'Journal');
 assert.equal(await a.locator('.entry').count(),3);
 assert.equal(await a.getByText('Repeat').count(),1);
 assert.match(await a.locator('main').innerText(),/missing draft/);
 await a.reload();
 assert.equal(await a.locator('.reminder p').innerText(),'old note');
 await a.evaluate(()=>{
  localStorage.clear();
  localStorage.setItem('artunstuck:demo:1',JSON.stringify({
   mode:2,log:[],run:{id:'echo',note:'draft text',step:1,left:45,end:0}
  }));
 });
 await a.reload();
 await click(a,'Resume →');
 await a.getByText('Step 2 of 3').waitFor();
 assert.equal(await a.locator('time').innerText(),'00:45');
 await click(a,'Finish now');
 assert.equal(await a.locator('textarea').inputValue(),'draft text');
 await context.close();
 const privatePage=await browser.newPage({offline:true,locale:'fr-FR'});
 privatePage.setDefaultTimeout(10000);
 await privatePage.addInitScript(()=>{
  Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Denied','SecurityError')}});
 });
 await privatePage.goto(url);
 assert.match(await privatePage.locator('#warning').innerText(),/only in this tab/);
 await click(privatePage,'Next step →');
 await click(privatePage,'Finish now');
 await click(privatePage,'Skip question');
 await privatePage.locator('nav').getByText('Journal').click();
 assert.equal(await privatePage.locator('.entry').count(),1);
 await privatePage.close();
 console.log('OK: independent tabs, draft lock, deletion, legacy journal and unknown cards');
}
async function checkRussian(browser,url){
 const page=await browser.newPage({offline:true,locale:'ru-RU',colorScheme:'dark',viewport:{width:320,height:780}});
 page.setDefaultTimeout(10000);
 await page.goto(url);
 await page.locator('h1').waitFor();
 const root=page.locator('html');
 assert.equal(await root.getAttribute('lang'),'ru');
 assert.equal(await root.getAttribute('data-tone'),'dark');
 await page.emulateMedia({colorScheme:'light'});
 await page.locator('html[data-tone="light"]').waitFor();
 await page.selectOption('#theme','dark');
 await page.reload();
 await page.locator('h1').waitFor();
 assert.equal(await root.getAttribute('data-tone'),'dark');
 await page.selectOption('#theme','light');
 await page.emulateMedia({colorScheme:'dark'});
 assert.equal(await root.getAttribute('data-tone'),'light');
 await page.selectOption('#theme','system');
 assert.equal(await root.getAttribute('data-tone'),'dark');
 const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
 assert.ok(await fits());
 assert.ok(await page.evaluate(()=>[...cards,...ideas].every(card=>
  [card.title,...card.steps,card.hint,card.challenge].every(text=>/[а-яё]/i.test(text)))));
 await click(page,'Упражнения');
 assert.ok(await fits());
 await page.locator('.tile').first().click();
 await click(page,'Вызов');
 assert.ok(await fits());
 await click(page,'Завершить сейчас');
 await page.locator('textarea').fill('Нарисовать тень');
 await click(page,'Набросок готов');
 await page.reload();
 assert.equal(await page.locator('.reminder p').innerText(),'Нарисовать тень');
 await page.close();
 console.log('OK: Russian catalog and reminder, 320px layout, theme switching and persistence');
}

async function checkIntegrity(browser,url){
 const context=await browser.newContext({offline:true,locale:'en-US'});
 context.setDefaultTimeout(10000);
 await context.addInitScript(()=>Object.defineProperty(navigator,'locks',{value:undefined}));
 const [a,b]=await Promise.all([context.newPage(),context.newPage()]);
 await a.goto(url);
 await a.evaluate(()=>{
  localStorage.setItem('artunstuck:2:item:existing',JSON.stringify({id:'echo',phase:'draft',step:0}));
  const write=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){
   if(key.endsWith(':theme'))throw new DOMException('Full','QuotaExceededError');
   write.call(this,key,value);
  };
 });
 await a.selectOption('#theme','dark');
 await click(a,'Home');
 await b.goto(url);
 for(const page of [a,b])await click(page,'Resume →');
 await click(b,'Next →');
 a.once('dialog',d=>d.accept());
 await click(a,'Discard session');
 await click(a,'Resume →');
 await a.getByText('Step 2 of 3').waitFor();
 await click(b,'Finish now');
 await b.locator('textarea').fill('keep this');
 await click(b,'Skip question');
 await click(a,'Next →');
 assert.equal(await a.getByRole('button',{name:/^Resume/}).count(),0);
 await click(a,'Journal');
 assert.equal(await a.locator('.entry p').last().innerText(),'keep this');
 await a.reload();
 assert.equal(await a.locator('.reminder p').innerText(),'keep this');
 assert.equal(await a.getByText('Resume →').count(),0);
 await click(a,'Home');
 await click(a,'Next step →');
 await click(a,'Finish now');
 await a.locator('textarea').fill('pending result');
 await b.reload();
 await b.locator('textarea').waitFor();
 await a.evaluate(()=>{
  const write=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){
   if(key.includes(':entry:')){
    Storage.prototype.setItem=write;
    throw new DOMException('Full','QuotaExceededError');
   }
   write.call(this,key,value);
  };
 });
 await click(a,'Skip question');
 await b.locator('textarea').fill('other result');
 await click(b,'Skip question');
 await click(a,'Retry saving');
 await click(a,'Retry saving');
 await a.reload();
 await click(a,'Journal');
 assert.deepEqual((await a.locator('.entry p:last-of-type').allInnerTexts()).sort(),
  ['keep this','other result','pending result']);
 for(const action of ['edit','finish','delete']){
  await a.evaluate(()=>localStorage.clear());
  await a.reload();
  await click(a,'Next step →');
  await click(a,'Finish now');
  const id=await a.evaluate(()=>activeId);
  await b.reload();
  await b.fill('#note','remote');
  if(action==='finish')await click(b,'Skip question');
  if(action==='delete'){
   b.once('dialog',d=>d.accept());
   await click(b,'Discard session');
  }
  await a.fill('#note','fresh input');
  assert.equal(await a.getByText('Retry saving drafts').count(),1,action);
  await click(a,'Retry saving drafts');
  await a.reload();
  await a.locator('#note').waitFor();
  const records=await a.evaluate(()=>Object.entries(localStorage)
   .filter(([k])=>/:(entry|draft):/.test(k)).map(([,v])=>JSON.parse(v)));
  assert.deepEqual(records.map(x=>x.note).sort(),action==='delete'?['fresh input']:['fresh input','remote']);
  assert.notEqual(records.find(x=>x.note==='fresh input').entryId,id);
  assert.equal(records.find(x=>x.entryId===id)?.phase,action==='edit'?'question':undefined);
 }
 await context.close();
 console.log('OK: stale edits and discard without Web Locks, v2 draft, settings quota');
}
async function checkMigration(browser,url){
 const page=await browser.newPage({offline:true,locale:'en-US'});
 page.setDefaultTimeout(10000);
 await page.addInitScript(()=>{
  const write=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){
   if(sessionStorage.fail && key.startsWith('artunstuck:2:draft:'))
    throw new DOMException('Full','QuotaExceededError');
   write.call(this,key,value);
  };
 });
 await page.goto(url);
 await page.locator('h1').waitFor();
 await page.evaluate(()=>{
  localStorage.setItem('artunstuck:2:item:legacy-0',JSON.stringify({id:'echo',note:'original'}));
  localStorage.setItem('artunstuck:2:item:legacy-run',JSON.stringify({id:'echo',phase:'draft',note:'original draft'}));
  sessionStorage.fail='yes';
 });
 const seed=async note=>{
  await page.evaluate(note=>localStorage.setItem('artunstuck:demo:1',JSON.stringify({
   log:[{id:'echo',note},{id:'echo',note:'original'}],run:{id:'echo',note:note+' draft'}
  })),note);
  await page.reload();
  await page.locator('h1').waitFor();
 };
 await seed('first');
 assert.ok(await page.evaluate(()=>localStorage.getItem('artunstuck:demo:1')));
 await page.evaluate(()=>sessionStorage.clear());
 await page.reload();
 await page.locator('h1').waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem('artunstuck:demo:1')),null);
 await seed('second');
 await seed('first');
 assert.deepEqual(await page.evaluate(()=>[...refresh(),...state.log].map(r=>r.note).sort()),
  ['first','first draft','original','original draft','second','second draft']);
 await page.close();
 console.log('OK: interrupted migration, repeated snapshots and previous legacy IDs');
}
async function checkRetry(browser,url,locale){
 const ru=locale==='ru-RU';
 const page=await browser.newPage({offline:true,locale});
 page.setDefaultTimeout(10000);
 await page.goto(url);
 await click(page,ru?'Следующий шаг →':'Next step →');
 await click(page,ru?'Завершить сейчас':'Finish now');
 await page.evaluate(()=>{
  const write=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){
   if(!window.allowWrites)throw new DOMException('Full','QuotaExceededError');
   write.call(this,key,value);
  };
 });
 await page.locator('textarea').fill('retry me');
 await click(page,ru?'Набросок готов':'I made a sketch');
 const status=page.locator('main [role=status]');
 assert.match(await status.innerText(),ru?/не сохранена/:/Not saved/);
 const retry=ru?'Повторить сохранение':'Retry saving';
 await click(page,retry);
 assert.match(await status.innerText(),ru?/не сохранена/:/Not saved/);
 if(ru)await page.locator('nav').getByText('Журнал').click();
 await page.evaluate(()=>window.allowWrites=true);
 await click(page,retry);
 if(!ru)assert.match(await status.innerText(),/Saved to your journal/);
 await page.reload();
 assert.equal(await page.locator('.reminder p').innerText(),'retry me');
 await page.locator('nav').getByText(ru?'Журнал':'Journal').click();
 assert.equal(await page.locator('.entry').count(),1);
 await page.close();
 console.log('OK: quota and retry',locale);
}

async function checkImport(browser,url,backup){
 const page=await browser.newPage({offline:true,locale:'ru-RU',viewport:{width:320,height:780}});
 page.setDefaultTimeout(10000);
 const errors=[];
 page.on('pageerror',error=>errors.push(String(error)));
 await page.goto(url);
 const back=()=>click(page,'Вернуться в журнал');
 const add=()=>click(page,'Добавить записи');
 const status=()=>page.locator('main [role=status]').innerText();
 const snapshot=()=>page.evaluate(()=>Object.entries(localStorage).sort());
 const upload=async data=>{
  const chooser=page.waitForEvent('filechooser');
  await click(page,'Импорт журнала · JSON');
  await (await chooser).setFiles({name:'journal.json',mimeType:'application/json',
   buffer:Buffer.isBuffer(data)?data:Buffer.from(JSON.stringify(data))});
  await page.locator('#importActions').waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 };
 await click(page,'Журнал');
 await upload(backup);
 assert.match(await status(),/Новых записей: 1/);
 assert.deepEqual(await snapshot(),[]);
 await back();
 assert.deepEqual(await snapshot(),[]);
 await upload(backup);
 await add();
 assert.match(await status(),/Добавлено: 1/);
 await page.reload();
 assert.equal(await page.locator('.reminder p').innerText(),'<i>Test</i>');
 await click(page,'Следующий шаг →');
 await click(page,'Завершить сейчас');
 await page.locator('textarea').fill('черновик');
 await click(page,'Журнал');
 const before=await snapshot();
 const draft=before.find(([key])=>key.includes(':draft:'));
 const [entry]=JSON.parse(backup);
 const old={id:'retired',mode:1,answer:2,note:'<b>unknown</b>',date:'2025-03-01T10:00:00Z'};
 const legacyCopy={...entry,entryId:undefined};
 await upload([entry,legacyCopy]);
 assert.match(await status(),/Новых записей: 0. Повторов: 2/);
 await back();
 for(const bad of [Buffer.from('{'),{},Buffer.alloc(10*1024*1024+1),
  ...[{date:'2025-02-29T00:00:00Z'},{note:3},{note:'x'.repeat(401)},{mode:3},{answer:'1'},
   {phase:'draft'},{entryId:entry.entryId},{entryId:JSON.parse(draft[1]).entryId}]
   .map(fields=>[old,{...old,...fields}])]){
  await upload(bad);
  assert.equal(await page.getByText('Добавить записи').count(),0);
  assert.deepEqual(await snapshot(),before);
  await back();
 }
 const another={...old,id:'echo',note:'second',entryId:'other-id'};
 const batch=[old,old,another,legacyCopy];
 await upload(batch);
 assert.match(await status(),/Новых записей: 2. Повторов: 2. Ошибок: 0/);
 await page.evaluate(()=>{
  const write=Storage.prototype.setItem;
  let writes=0;
  Storage.prototype.setItem=function(key,value){
   if(key.includes(':entry:') && ++writes===2){
    Storage.prototype.setItem=write;
    throw new DOMException('Full','QuotaExceededError');
   }
   write.call(this,key,value);
  };
 });
 await add();
 assert.match(await status(),/Добавлено: 1. Импорт остановлен/);
 await click(page,'Повторить импорт');
 assert.match(await status(),/Добавлено: 1/);
 await back();
 assert.equal(await page.locator('.entry').count(),3);
 assert.equal(await page.locator('.entry b').count(),0);
 assert.equal(await page.getByText('<b>unknown</b>').count(),1);
 await upload(batch);
 assert.match(await status(),/Новых записей: 0. Повторов: 4/);
 await back();
 await upload([entry,{...another,entryId:'new-id',note:'third'}]);
 await page.evaluate(id=>localStorage.removeItem('artunstuck:2:entry:'+id),entry.entryId);
 await add();
 assert.match(await status(),/Новых записей: 2/);
 await back();
 assert.equal(await page.locator('.entry').count(),2);
 assert.deepEqual((await snapshot()).find(([key])=>key.includes(':draft:')),draft);
 await page.reload();
 assert.equal(await page.locator('textarea').inputValue(),'черновик');
 const source=(await snapshot()).find(([key])=>key.includes(':entry:imported-'));
 const english=await browser.newPage({offline:true,locale:'en-US'});
 english.setDefaultTimeout(10000);
 await english.goto(url);
 await click(english,'Journal');
 await english.locator('#backup').setInputFiles({name:'legacy.json',mimeType:'application/json',
  buffer:Buffer.from(JSON.stringify([old,old]))});
 await english.getByText('New entries: 1. Duplicates: 1.',{exact:false}).waitFor();
 await click(english,'Add entries');
 assert.equal(await english.evaluate(key=>localStorage.getItem(key),source[0]),source[1]);
 await click(english,'Back to journal');
 await english.locator('#backup').setInputFiles({name:'modern.json',mimeType:'application/json',
  buffer:Buffer.from(JSON.stringify([{...old,entryId:'modern'}]))});
 await english.getByText('New entries: 0. Duplicates: 1.',{exact:false}).waitFor();
 await english.close();
 assert.deepEqual(errors,[]);
 await page.close();
 console.log('OK: EN to RU import, preview, validation, duplicate detection, quota retry, draft preservation');
}
async function uploadJournal(page,rows){
 await page.locator('#backup').setInputFiles({name:'journal.json',mimeType:'application/json',
  buffer:Buffer.from(JSON.stringify(rows))});
 await page.locator('#importActions').waitFor();
 return page.locator('main [role=status]').innerText();
}

async function checkDraftConflict(browser,url){
 const context=await browser.newContext({offline:true,locale:'en-US'});
 context.setDefaultTimeout(5000);
 const a=await context.newPage(),b=await context.newPage();
 await a.goto(url);
 await click(a,'Next step →');
 await click(a,'Finish now');
 await a.evaluate(()=>{
  const write=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){
   if(!window.allowWrites)throw new DOMException('Full','QuotaExceededError');
   write.call(this,key,value);
  };
 });
 await a.fill('#note','first tab');
 await click(a,'Home');
 await b.goto(url);
 await b.fill('#note','second tab');
 await click(b,'Home');
 await click(a,'Home');
 assert.equal(await a.getByRole('button',{name:/^Resume/}).count(),2);
 await a.evaluate(()=>window.allowWrites=true);
 await click(a,'Retry saving drafts');
 await a.reload();
 await a.locator('#note').waitFor();
 const notes=()=>a.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.includes(':draft:'))
  .map(([,v])=>JSON.parse(v).note).sort());
 assert.deepEqual(await notes(),['first tab','second tab']);
 // A deletion in another tab must not resurrect the deleted key on retry.
 const original=await a.evaluate(()=>activeId);
 await a.evaluate(()=>{
  const write=Storage.prototype.setItem;
  Storage.prototype.setItem=()=>{
   Storage.prototype.setItem=write;
   throw new DOMException('Full','QuotaExceededError');
  };
 });
 await a.fill('#note','keep after deletion');
 await click(a,'Home');
 await b.evaluate(id=>localStorage.removeItem('artunstuck:2:draft:'+id),original);
 await click(a,'Home');
 await click(a,'Retry saving drafts');
 assert.equal(await a.evaluate(id=>localStorage.getItem('artunstuck:2:draft:'+id),original),null);
 assert.ok((await notes()).includes('keep after deletion'));
 await context.close();
 console.log('OK: conflicting unsaved draft survives retry and reload');
}

async function exportJournal(page,ru=false){
 const file=page.waitForEvent('download');
 await click(page,ru?'Скачать журнал · JSON':'Download journal · JSON');
 return JSON.parse(require('node:fs').readFileSync(await (await file).path(),'utf8'));
}

async function checkPendingImport(browser,url,locale){
 const ru=locale==='ru-RU';
 const page=await browser.newPage({offline:true,locale});
 page.setDefaultTimeout(10000);
 await page.goto(url);
 await click(page,ru?'Следующий шаг →':'Next step →');
 await click(page,ru?'Завершить сейчас':'Finish now');
 await page.evaluate(()=>{
  const write=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){
   if(!window.allowWrites)throw new DOMException('Full','QuotaExceededError');
   write.call(this,key,value);
  };
 });
 const snapshot=()=>page.evaluate(()=>Object.entries(localStorage).sort());
 const before=await snapshot();
 await page.fill('#note','in memory');
 await click(page,ru?'Набросок готов':'I made a sketch');
 const journal=()=>page.locator('nav').getByText(ru?'Журнал':'Journal').click();
 await journal();
 const [entry]=await exportJournal(page,ru);
 await page.evaluate(()=>window.allowWrites=true);
 const unsaved=ru?/Повторов: 0.*Не сохранено: 1/:/Duplicates: 0.*Unsaved: 1/;
 assert.match(await uploadJournal(page,[entry]),unsaved);
 assert.deepEqual(await snapshot(),before);
 await journal();
 assert.match(await uploadJournal(page,[entry,{...entry,entryId:'other',note:'new'}]),unsaved);
 assert.deepEqual(await snapshot(),before);
 const retry=ru?'Повторить сохранение':'Retry saving';
 await page.evaluate(()=>window.allowWrites=false);
 await click(page,retry);
 assert.match(await page.locator('main [role=status]').innerText(),unsaved);
 assert.deepEqual(await snapshot(),before);
 await page.evaluate(()=>window.allowWrites=true);
 await click(page,retry);
 assert.match(await page.locator('main [role=status]').innerText(),ru?/Новых записей: 1. Повторов: 1/:/New entries: 1. Duplicates: 1/);
 await click(page,ru?'Добавить записи':'Add entries');
 await page.reload();
 await journal();
 const saved=await exportJournal(page,ru);
 assert.equal(saved.length,2);
 assert.deepEqual(saved.filter(x=>x.note===entry.note),[{recovered:false,...entry}]);
 await page.close();
 console.log('OK: pending import and retry',locale);
}

async function checkBackupRecovery(browser,url){
 const page=await browser.newPage({offline:true,locale:'en-US'});
 page.setDefaultTimeout(5000);
 await page.goto(url);
 await click(page,'Next step →');
 await click(page,'Finish now');
 await page.fill('#note','unfinished');
 const snapshot=()=>page.evaluate(()=>Object.entries(localStorage).sort());
 const before=await snapshot();
 await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError')}});
 await page.fill('#note','finished');
 await click(page,'I made a sketch');
 await page.locator('nav').getByText('Journal').click();
 const [entry]=await exportJournal(page);
 await page.reload();
 await page.locator('#note').waitFor();
 await click(page,'Journal');
 const batch=[entry,{...entry,entryId:'independent',note:'another'}];
 assert.match(await uploadJournal(page,batch),/New entries: 2.*separate copy/);
 await click(page,'Back to journal');
 assert.deepEqual(await snapshot(),before);
 assert.match(await uploadJournal(page,[entry,{...entry,note:'conflict'}]),/Errors: 1/);
 await click(page,'Back to journal');
 await uploadJournal(page,batch);
 await click(page,'Add entries');
 const after=await snapshot();
 assert.deepEqual(after.filter(([k])=>!k.includes(':entry:')),before);
 const saved=after.map(([k,v])=>k.includes(':entry:') && JSON.parse(v)).find(x=>x.note==='finished');
 assert.equal(saved.answer,entry.answer);
 assert.notEqual(saved.entryId,entry.entryId);
 await click(page,'Back to journal');
 assert.match(await uploadJournal(page,batch),/New entries: 0. Duplicates: 2/);
 assert.deepEqual(await snapshot(),after);
 await click(page,'Back to journal');
 await page.evaluate(id=>localStorage.removeItem('artunstuck:2:draft:'+id),entry.entryId);
 assert.match(await uploadJournal(page,batch),/New entries: 0. Duplicates: 2/);
 await click(page,'Back to journal');
 assert.match(await uploadJournal(page,[entry,{...entry,note:'conflict'}]),/Errors: 1/);
 await click(page,'Back to journal');
 const copy=(await exportJournal(page)).find(x=>x.entryId===saved.entryId);
 for(const [first,second] of [[entry,copy],[copy,entry]]){
  for(const combined of [false,true]){
   await page.evaluate(()=>localStorage.clear());
   await page.reload();
   await click(page,'Journal');
   assert.match(await uploadJournal(page,combined?[first,second]:[first]),/New entries: 1.*Errors: 0/);
   await click(page,'Add entries');
   for(const row of [second,first,second]){
    await click(page,'Back to journal');
    assert.match(await uploadJournal(page,[row]),/New entries: 0. Duplicates: 1. Errors: 0/);
   }
   await click(page,'Back to journal');
   assert.equal(await page.locator('.entry').count(),1);
   assert.match(await uploadJournal(page,[{...entry,entryId:'unrelated'}]),/New entries: 1/);
   await click(page,'Add entries');
   await click(page,'Back to journal');
   assert.equal(await page.locator('.entry').count(),2);
  }
 }
 await page.close();
 console.log('OK: export after quota failure, restore alongside draft, cancel and repeat');
}

async function checkArchive(browser,url){
 const page=await browser.newPage({offline:true,locale:'en-US'});
 await page.goto(url);
 const notes=['я'.repeat(399),'a'.repeat(400),'б'.repeat(398)+'\n🎨'];
 await page.evaluate(notes=>{
  const log=notes.map(note=>({id:'echo',mode:0,answer:1,date:'2026-01-01T00:00:00Z',note}));
  localStorage.setItem('artunstuck:demo:1',JSON.stringify({log}));
 },notes);
 await page.reload();
 await click(page,'Journal');
 const backup=await exportJournal(page);
 assert.deepEqual(backup.map(x=>x.note).sort(),notes.sort());
 await page.close();
 const target=await browser.newPage({offline:true,locale:'en-US'});
 await target.goto(url);
 await click(target,'Journal');
 assert.match(await uploadJournal(target,backup),/New entries: 3.*Errors: 0/);
 await click(target,'Add entries');
 await target.reload();
 await click(target,'Journal');
 assert.deepEqual(await exportJournal(target),backup);
 assert.match(await uploadJournal(target,backup),/New entries: 0. Duplicates: 3/);
 await click(target,'Back to journal');
 assert.match(await uploadJournal(target,Array(10001).fill(backup[0].id)),/10,000/);
 // Exercise the same export boundaries without rendering a 10,001-entry DOM.
 const limits=await target.evaluate(async()=>{
  const base=state.log[0];
  const rows=Array.from({length:10001},(_,i)=>({...base,entryId:'legacy-'+i,note:String(i)}));
  const counts=await Promise.all(backupParts(rows).map(async blob=>JSON.parse(await blob.text()).length));
  const short={...base,note:''};
  const empty=backupParts([short,short])[0].size;
  const large={...base,note:'я'.repeat(Math.floor((backupLimit-empty)/2))+'x'.repeat((backupLimit-empty)%2)};
  const exact=backupParts([large,short]);
  const split=backupParts([large,{...short,note:'x'}]);
  return {counts,exact:exact.map(x=>x.size),split:split.map(x=>x.size)};
 });
 assert.deepEqual(limits.counts,[10000,1]);
 assert.deepEqual(limits.exact,[10*1024*1024]);
 assert.equal(limits.split.length,2);
 assert.ok(limits.split.every(size=>size<=10*1024*1024));
 await click(target,'Back to journal');
 await target.evaluate(()=>showBackupParts([...backupParts(state.log.slice(0,2)),...backupParts(state.log.slice(2))]));
 const joined=[];
 for(const i of [1,2]){
  const download=target.waitForEvent('download');
  await click(target,'Part '+i+' of 2');
  const file=await download;
  assert.equal(file.suggestedFilename(),'ArtUnstuck-journal-'+i+'-of-2.json');
  joined.push(...JSON.parse(require('node:fs').readFileSync(await file.path(),'utf8')));
 }
 assert.deepEqual(joined,backup);
 await target.close();
 console.log('OK: migrated notes round-trip without truncation');
}

async function checkIndependentIds(browser,url){
 const page=await browser.newPage({offline:true,locale:'en-US'});
 await page.goto(url);
 const row={entryId:'other',id:'echo',mode:0,answer:1,date:'2026-01-01T00:00:00Z',note:'same'};
 for(const entryId of ['imported-abc','imported-'+'0'.repeat(64)]){
  const prefixed={...row,entryId};
  for(const batches of [[[prefixed],[row]],[[row],[prefixed]],[[prefixed,row]],[[row,prefixed]]]){
   await page.evaluate(()=>localStorage.clear());
   await click(page,'Journal');
   for(const batch of batches){
    assert.ok((await uploadJournal(page,batch)).startsWith('New entries: '+batch.length+'. Duplicates: 0. Errors: 0.'));
    await click(page,'Add entries');
    await click(page,'Back to journal');
   }
   assert.equal(await page.locator('.entry').count(),2);
   assert.match(await uploadJournal(page,[prefixed,row]),/New entries: 0. Duplicates: 2/);
  }
 }
 await page.close();
 console.log('OK: independent IDs with an imported prefix');
}

async function checkForkedResult(browser,url){
 for(const deleted of [false,true]){
  const context=await browser.newContext({offline:true,locale:'en-US'});
  context.setDefaultTimeout(5000);
  const a=await context.newPage(),b=await context.newPage();
  const journal=()=>a.locator('nav').getByText('Journal').click();
  await a.goto(url);
  await click(a,'Next step →');
  await click(a,'Finish now');
  await a.evaluate(()=>{
   const write=Storage.prototype.setItem;
   Storage.prototype.setItem=function(key,value){
    if(!window.allowWrites)throw new DOMException('Full','QuotaExceededError');
    write.call(this,key,value);
   };
  });
  await a.fill('#note','result');
  await click(a,'I made a sketch');
  await journal();
  const original=await exportJournal(a);
  await b.goto(url);
  await b.fill('#note','remote');
  await click(b,'Home');
  await a.evaluate(()=>window.allowWrites=true);
  await journal();
  if(deleted)await b.evaluate(id=>localStorage.removeItem('artunstuck:2:draft:'+id),original[0].entryId);
  await click(a,'Retry saving');
  const copy=await exportJournal(a);
  assert.equal(copy.length,1);
  assert.notEqual(copy[0].entryId,original[0].entryId);
  await a.reload();
  if(!deleted)assert.equal(await a.locator('#note').inputValue(),'remote');
  await journal();
  for(const rows of [original,copy,[...original,...copy],[...copy,...original]]){
   assert.match(await uploadJournal(a,rows),/New entries: 0.*Errors: 0/);
   await click(a,'Back to journal');
  }
  assert.deepEqual(await exportJournal(a),copy);
  await context.close();
 }
 console.log('OK: quota retry and export after a cross-tab change');
}

async function checkCompletedDraft(browser,url){
 const page=await browser.newPage({offline:true,locale:'en-US'});
 await page.goto(url);
 await click(page,'Next step →');
 await click(page,'Finish now');
 const entry=await page.evaluate(()=>({entryId:activeId,id:state.run.id,mode:0,answer:1,
  date:'2026-01-01T00:00:00Z',note:'original'}));
 await click(page,'Journal');
 await uploadJournal(page,[entry]);
 await click(page,'Add entries');
 await page.reload();
 await page.fill('#note','later');
 await click(page,'Skip question');
 await page.locator('nav').getByText('Journal').click();
 const saved=await exportJournal(page);
 const copy=saved.find(x=>x.note==='original');
 const batch=[entry,{...entry,entryId:'fresh',note:'new'}];
 assert.match(await uploadJournal(page,batch),/New entries: 1. Duplicates: 1. Errors: 0/);
 await click(page,'Add entries');
 await click(page,'Back to journal');
 const after=await exportJournal(page);
 assert.equal(after.length,3);
 assert.deepEqual(after.filter(x=>x.note!=='new'),saved);
 for(const changed of [{...copy,note:'changed'},null]){
  await page.evaluate(({copy,changed})=>{
   const key='artunstuck:2:entry:'+copy.entryId;
   if(changed)localStorage.setItem(key,JSON.stringify(changed));
   else localStorage.removeItem(key);
  },{copy,changed});
  assert.match(await uploadJournal(page,[entry]),/Errors: 1/);
  await click(page,'Back to journal');
 }
 await page.close();
 console.log('OK: verified copy alongside a later completion, conflicts retained');
}

async function checkDateOrder(browser,url){
 const page=await browser.newPage({offline:true,locale:'en-US'});
 page.setDefaultTimeout(5000);
 await page.goto(url);
 await click(page,'Journal');
 const row={id:'echo',mode:0,answer:0};
 await uploadJournal(page,[
  {...row,note:'earlier',date:'2026-12-18T01:00:00+03:00'},
  {...row,note:'later',date:'2026-12-17T23:30:00Z'},
  {...row,note:'unknown',date:'',recovered:true}
 ]);
 await click(page,'Add entries');
 await click(page,'Back to journal');
 assert.deepEqual(await page.locator('.entry p:last-of-type').allInnerTexts(),['later','earlier','unknown']);
 await click(page,'Home');
 assert.equal(await page.locator('.reminder p').innerText(),'later');
 await click(page,'Journal');
 assert.match(await uploadJournal(page,[{...row,note:'later',date:'2026-12-18T02:30:00+03:00'}]),/Duplicates: 1/);
 await page.close();
 console.log('OK: journal and reminder use chronological order across time zones');
}

async function checkReturnNote(browser,url,locale){
 const ru=locale==='ru-RU';
 const context=await browser.newContext({locale,offline:true,viewport:{width:320,height:568}});
 try {
  const page=await context.newPage();
  await page.goto(url);
  const note=ru?'Добавить тень под лапой':'Add a shadow under the paw';
  for(const text of [note,'']){
   await click(page,ru?'Следующий шаг →':'Next step →');
   await click(page,ru?'Завершить сейчас':'Finish now');
   await page.locator('textarea').fill(text);
   await click(page,ru?'Набросок готов':'I made a sketch');
   await page.locator('nav').getByText(ru?'Главная':'Home').click();
  }
  await page.close();
  const reopened=await context.newPage();
  await reopened.goto(url);
  const name=ru?'Ваш следующий шаг · Кто живёт в этой кляксе?':'Your next step · Who lives in this blob?';
  const reminder=reopened.getByRole('complementary',{name,exact:true});
  assert.equal(await reminder.locator('p').innerText(),note);
  const bounds=await reminder.boundingBox();
  assert.ok(bounds.y>=0 && bounds.y+bounds.height<=568);
  await click(reopened,ru?'Журнал':'Journal');
  assert.deepEqual(await reopened.locator('.entry p:last-of-type').allTextContents(),['',note]);
 } finally {
  await context.close();
 }
}
