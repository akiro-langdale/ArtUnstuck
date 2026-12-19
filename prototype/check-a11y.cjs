const {chromium,firefox}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');

async function check(browser,locale){
 const ru=locale==='ru-RU';
 const p=await browser.newPage({offline:true,locale,colorScheme:'light',viewport:{width:320,height:640}});
 p.setDefaultTimeout(8000);
 const errors=[];
 p.on('pageerror',error=>errors.push(String(error)));
 const press=key=>p.keyboard.press(key);
 const button=name=>p.getByRole('button',{name,exact:true});
 const focused=target=>target.evaluate(el=>el===document.activeElement);
 async function reach(target){
  await target.waitFor();
  for(let i=0;i<36;i++){
   if(await focused(target))return;
   await press('Tab');
   assert.ok(await p.evaluate(()=>{
    const el=document.activeElement;
    return el===document.body || parseFloat(getComputedStyle(el).outlineWidth)>=2;
   }),'Missing keyboard focus outline');
  }
  assert.fail('Unreachable by Tab: '+target);
 }
 async function enter(target){
  await reach(target);
  await press('Enter');
 }
 async function audit(){
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Horizontal overflow');
  const violations=await p.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
  assert.deepEqual(violations,[]);
 }
 await p.goto(pathToFileURL(path.resolve(__dirname,'../ArtUnstuck.html')).href);
 await p.locator('h1').waitFor();
 await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
 assert.equal(await p.locator('html').getAttribute('lang'),ru?'ru':'en');
 const titles=await p.evaluate(()=>[...cards,...ideas].map(c=>[c.title,...c.steps,c.hint,c.challenge]));
 assert.equal(titles.length,26);
 assert.ok(titles.every(row=>row.every(s=>typeof s==='string' && (ru?/[а-яё]/i:/[a-z]/i).test(s))));
 assert.equal(await p.getByRole('navigation').locator('[aria-current=page]').innerText(),ru?'Главная':'Home');
 await audit();
 await reach(p.getByRole('combobox',{name:ru?'Тема':'Theme'}));
 await p.emulateMedia({colorScheme:'dark'});
 await p.locator('html[data-tone=dark]').waitFor();
 await audit();
 await enter(button(ru?'Упражнения':'Exercises'));
 await audit();
 const length=button(ru?'5 мин':'5 min');
 await enter(length);
 assert.ok(await focused(length));
 assert.equal(await length.getAttribute('aria-pressed'),'true');
 assert.equal(await p.locator('.tile').count(),6);
 await enter(p.locator('nav button').first());
 await enter(p.getByRole('button',{name:ru?/Мало сил/:/Low on energy/}));
 await audit();
 await enter(button(ru?'Провести одну линию':'Draw one line'));
 await audit();
 await enter(button(ru?'На этом всё':'Stop here'));
 await enter(button(ru?'Следующий шаг →':'Next step →'));
 assert.ok(await focused(p.locator('.step')));
 assert.equal(await p.locator('#progress').textContent(),ru?'Шаг 2 из 3':'Step 2 of 3');
 await enter(button(ru?'← Назад':'← Back'));
 const group=p.getByRole('group',{name:ru?'Режим рисования':'Drawing mode'});
 await group.waitFor();
 const challenge=button(ru?'Вызов':'Challenge');
 await enter(challenge);
 assert.ok(await focused(challenge));
 assert.equal(await group.locator('[aria-pressed=true]').count(),1);
 assert.equal(await challenge.getAttribute('aria-pressed'),'true');
 await audit();
 await enter(button(ru?'Далее →':'Next →'));
 assert.ok(await focused(p.locator('.step')));
 await enter(button(ru?'Запустить таймер':'Start timer'));
 assert.ok(await focused(button(ru?'Пауза':'Pause')));
 await press('Space');
 await enter(button(ru?'Завершить сейчас':'Finish now'));
 const note=p.getByRole('textbox',{name:ru?/С чего хотите/:/Where would you/});
 await reach(note);
 await p.setViewportSize({width:320,height:300});
 const text=(ru?'Ж':'W').repeat(400);
 await p.keyboard.insertText(text+'!');
 assert.equal(await note.inputValue(),text);
 assert.equal(await p.locator('#remaining').innerText(),ru?'Осталось символов: 0':'Characters left: 0');
 assert.ok(await focused(note));
 await audit();
 await p.emulateMedia({colorScheme:'light'});
 await p.locator('html[data-tone=light]').waitFor();
 assert.equal(await note.inputValue(),text);
 await audit();
 await enter(button(ru?'Набросок готов':'I made a sketch'));
 await p.setViewportSize({width:320,height:640});
 assert.match(await p.getByRole('status').innerText(),ru?/сохранена/:/Saved/);
 await audit();
 await enter(p.locator('main').getByRole('button',{name:ru?'Журнал':'Journal'}));
 await audit();
 const download=button(ru?'Скачать журнал · JSON':'Download journal · JSON');
 const file=p.waitForEvent('download');
 await enter(download);
 assert.equal(JSON.parse(fs.readFileSync(await (await file).path(),'utf8'))[0].note,text);
 assert.ok(await focused(download));
 const remove=button(ru?'Удалить':'Delete');
 await reach(remove);
 p.once('dialog',dialog=>dialog.dismiss());
 await press('Enter');
 assert.ok(await focused(remove));
 p.once('dialog',dialog=>dialog.accept());
 await press('Enter');
 assert.equal(await p.locator('.entry').count(),0);
 assert.ok(await focused(p.locator('h1')));
 await p.evaluate(()=>{
  const write=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){
   if(key.endsWith(':theme'))throw new DOMException('Full','QuotaExceededError');
   write.call(this,key,value);
  };
 });
 // After deleting the last entry, forward Tab must still reach the header.
 await reach(p.getByRole('combobox'));
 await press('ArrowDown');
 assert.match(await p.getByRole('alert').innerText(),ru?/сохранить настройку/:/preference/);
 await audit();
 // Exercise every localized heading and prompt in the narrow layout.
 const overflow=await p.evaluate(()=>{
  const issues=[];
  for(const card of [...cards,...ideas]){
   for(let step=0;step<3;step++){
    state.run={id:card.id,step,left:0,end:0};
    session();
    if(document.documentElement.scrollWidth>innerWidth)issues.push([card.id,step]);
   }
  }
  return issues;
 });
 assert.deepEqual(overflow,[]);
 assert.deepEqual(errors,[]);
 await p.close();
 console.log('OK:',locale,'keyboard journey, labels, focus, 400 characters, 320px, both themes and axe');
}
(async()=>{
 for(const engine of [firefox,chromium]){
  const browser=await engine.launch();
  console.log(engine.name(),browser.version());
  try { for(const locale of ['en-US','ru-RU'])await check(browser,locale) }
  finally { await browser.close() }
 }
})().catch(error=>{console.error(error);process.exitCode=1});
