const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||'msedge',headless:true});
 try {
 const p=await browser.newPage({offline:true});
 p.setDefaultTimeout(4000);
 const errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())});
 const hit=name=>p.getByRole('button',{name,exact:true}).click();
 await p.goto(pathToFileURL(path.resolve(__dirname,'../ArtUnstuck.html')).href);
 assert.equal(await p.locator('html').getAttribute('lang'),'en');
 assert.doesNotMatch(await p.content(),/\p{Script=Cyrillic}/u);
 for(const width of [320,375,768,1280]){
  await p.setViewportSize({width,height:820});
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.env.PREVIEW && [375,1280].includes(width))await p.screenshot({path:'preview'+width+'.png',fullPage:true});
 }
 await p.setViewportSize({width:375,height:720});
 await hit('Start drawing →');await hit('Challenge');await hit('Start timer');await hit('Next →');
 await p.reload();await hit('Resume →');
 assert.match(await p.locator('main').innerText(),/2 of 3/i);
 await hit('Pause');await hit('Next →');await hit('Finish →');
 const note='<i>Test</i>';await p.locator('textarea').fill(note);await hit('I made a sketch');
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
  assert.equal(await p.locator('a').count(),i>=9&&i<12?1:0);
  await hit('Guided');await hit('Freeform');await hit('Challenge');
  await hit('Next →');await hit('Next →');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await hit('Finish →');await hit('Skip question');await hit('Exercises');
 }
 // The low-energy path can end early without touching an existing draft or journal.
 const snapshot=()=>p.evaluate(()=>localStorage.getItem('artunstuck:demo:1'));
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
 assert.equal(await snapshot(),beforeLowEnergy);
 await lowEnergy();
 await hit('Try one line');
 p.once('dialog',d=>d.dismiss());
 await hit('Continue with Echo a line');
 assert.equal(await snapshot(),beforeLowEnergy);
 p.once('dialog',d=>d.accept());
 await hit('Continue with Echo a line');
 assert.equal(await p.locator('h1').innerText(),'Echo a line');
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
 assert.equal(await snapshot(),beforeIdeas);
 p.once('dialog',d=>d.accept());
 await hit('Start sketching');
 assert.equal(await p.locator('.step').innerText(),prompt);
 await hit('Next →');
 await p.reload();
 await hit('Resume →');
 assert.equal(await heading(),chosen);
 assert.match(await p.locator('main').innerText(),/2 of 3/i);
 await hit('Finish now');
 await hit('I made a sketch');
 await p.locator('nav').getByText('Journal').click();
 assert.equal(await p.locator('.entry h2').first().innerText(),chosen);
 await p.locator('.entry').first().getByText('Repeat').click();
 assert.equal(await heading(),chosen);
 assert.deepEqual(errors,[]);
 console.log('OK: offline file, widths, resume, timer, notes, export, delete, 18 sessions x 3 modes, low-energy choices, 8 sketch ideas');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
