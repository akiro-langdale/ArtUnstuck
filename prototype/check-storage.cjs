const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const playwright=require('playwright');

async function check(engine){
 const browser=await playwright[engine].launch();
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'artunstuck-'));
 const original=path.join(dir,'ArtUnstuck.html');
 const renamed=path.join(dir,'Renamed.html');
 try {
  fs.copyFileSync(path.join(__dirname,'../ArtUnstuck.html'),original);
  const page=await browser.newPage({offline:true,locale:'en-US'});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  const open=async file=>{
   await page.goto(pathToFileURL(file).href);
   await page.locator('h1').waitFor();
  };
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  await open(original);
  const {locks,writable}=await page.evaluate(async()=>{
   let locks=false;
   try { locks=await navigator.locks.request('probe',lock=>!!lock) } catch {}
   try {
    localStorage.setItem('probe','ok');
    localStorage.removeItem('probe');
    return {locks,writable:true};
   } catch { return {locks,writable:false} }
  });
  await click('Start drawing →');
  await click('Finish now');
  await page.locator('textarea').fill('storage probe');
  await click('Skip question');
  await page.locator('nav').getByText('Journal').click();
  assert.equal(await page.locator('.entry').count(),1);
  let visibility='unavailable';
  if(writable){
   await page.evaluate(()=>{
    const key='artunstuck:2:entry:';
    localStorage.setItem(key+'broken','{');
    localStorage.setItem(key+'second',JSON.stringify({id:'echo',note:'second',mode:1,answer:1}));
   });
   await page.reload();
   await page.locator('#warning').waitFor();
   await click('Journal');
   assert.deepEqual((await page.locator('.entry p:last-of-type').allInnerTexts()).sort(),['second','storage probe']);
   assert.equal(await page.evaluate(()=>localStorage.getItem('artunstuck:2:entry:broken')),'{');
   await page.goto('about:blank');
   fs.renameSync(original,renamed);
   await open(renamed);
   await click('Journal');
   const count=await page.locator('.entry').count();
   assert.ok(count===0 || count===2);
   visibility=count?'visible':'isolated';
   await page.goto('about:blank');
   fs.renameSync(renamed,original);
   await open(original);
   await click('Journal');
   assert.equal(await page.locator('.entry').count(),2);
  }else await page.locator('#warning').waitFor();
  assert.deepEqual(errors,[]);
  return [engine+' '+browser.version(),locks?'yes':'no',writable?'persistent':'tab only',visibility];
 }finally{
  await browser.close();
  fs.rmSync(dir,{recursive:true,force:true});
 }
}

(async()=>{
 const report=['| Engine | Web Locks | Local file storage | Journal after rename |','|---|---|---|---|'];
 for(const engine of ['chromium','firefox','webkit']){
  try { report.push('| '+(await check(engine)).join(' | ')+' |') }
  catch(error){
   console.error(engine,error);
   report.push('| '+engine+' | FAILED | See logs | — |');
   process.exitCode=1;
  }
 }
 const text=report.join('\n')+'\n';
 console.log(text);
 if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,text);
})();
