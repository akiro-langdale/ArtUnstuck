const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||'msedge',headless:true});
 try {
 const p=await browser.newPage({offline:true,locale:"en-US"});
 p.setDefaultTimeout(4000);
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
 await hit('Start drawing →');await hit('Challenge');await hit('Start timer');await hit('Next →');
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
 const [entry]=JSON.parse(require('node:fs').readFileSync(await download.path(),'utf8'));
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
 await hit('Start drawing →');
 await hit('Save for later');
 const beforeLowEnergy=await snapshot();
 await lowEnergy();
 await hit('Take a break');
 await hit('Resume →');
 await hit('Save for later');
 await lowEnergy();
 await hit('Try one line');
 assert.equal(await p.locator('h1').innerText(),'One line');
 assert.equal(await p.locator('time').count(),0);
 await hit('Done for now');
 assert.deepEqual(await snapshot(),beforeLowEnergy);
 await lowEnergy();
 await hit('Try one line');
 p.once('dialog',d=>d.dismiss());
 await hit('Continue with Echo a line');
 assert.deepEqual(await snapshot(),beforeLowEnergy);
 p.once('dialog',d=>d.accept());
 await hit('Continue with Echo a line');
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
 await hit('Start sketching');
 assert.deepEqual(await snapshot(),beforeIdeas);
 p.once('dialog',d=>d.accept());
 await hit('Start sketching');
 await p.locator('time').waitFor();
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
 assert.deepEqual(errors,[]);
 console.log('OK: offline file, widths, resume, timer, notes, export, delete, 18 sessions x 3 modes, low-energy choices, 8 sketch ideas');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

const click=(page,name)=>page.getByRole('button',{name,exact:true}).click();
async function checkStorage(browser,url){
 const context=await browser.newContext({offline:true,locale:'en-US'});
 context.setDefaultTimeout(4000);
 const a=await context.newPage();
 const b=await context.newPage();
 await Promise.all([a.goto(url),b.goto(url)]);
 await Promise.all([a,b].map(page=>page.locator('h1').waitFor()));
 await Promise.all([a,b].map(async (page,index)=>{
  await click(page,'Start drawing →');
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
 privatePage.setDefaultTimeout(4000);
 await privatePage.addInitScript(()=>{
  Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Denied','SecurityError')}});
 });
 await privatePage.goto(url);
 assert.match(await privatePage.locator('#warning').innerText(),/only in this tab/);
 await click(privatePage,'Start drawing →');
 await click(privatePage,'Finish now');
 await click(privatePage,'Skip question');
 await privatePage.locator('nav').getByText('Journal').click();
 assert.equal(await privatePage.locator('.entry').count(),1);
 await privatePage.close();
 console.log('OK: independent tabs, draft lock, deletion, legacy journal and unknown cards');
}
async function checkRussian(browser,url){
 const page=await browser.newPage({offline:true,locale:'ru-RU',colorScheme:'dark',viewport:{width:320,height:780}});
 page.setDefaultTimeout(4000);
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
