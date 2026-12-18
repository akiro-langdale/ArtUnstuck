const view=document.querySelector('#view'), key='artunstuck:demo:1';
let state={log:[],mode:0,run:null}, filter=-1, duration=0;
function warn(){document.querySelector('#status').textContent='Storage is unavailable. Download your journal before closing this page.'}
try{state=JSON.parse(localStorage.getItem(key))||state}catch{warn()}
function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{warn()}}
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const get=id=>cards.find(c=>c.id===id) || ideas.find(c=>c.id===id);
const btn=(label,fn,cls='')=>`<button class="${cls}" onclick="${fn}">${label}</button>`;
function show(body,nav=-1){
 view.innerHTML=body;
 document.querySelectorAll('nav button').forEach((el,i)=>el.classList.toggle('on',i===nav));
 view.focus({preventScroll:true});window.scrollTo(0,0);
}
function pick(need){
 const recent=state.log.slice(0,4).map(x=>x.id);
 const pool=cards.filter(c=>c.min===2 && (need===undefined?c.need<3:c.need===need));
 return pool.find(c=>!recent.includes(c.id))||pool[0];
}
function home(){
 const r=state.run, c=r?get(r.id):pick();
 show(`<section class="hero"><div><div class="meta">${r?'Resume · '+esc(c.title):'Warm-up · 2 minutes'}</div>
 <h1>${r?'Ready to pick up where you left off?':'Start small'}</h1>
 <p>${esc(c.steps[r?.step||0])}</p>
 <div class="row">${btn(r?'Resume →':'Start drawing →',r?'session()':"start('"+c.id+"')",'cta')}${btn('Choose an exercise','library()')}</div></div>
 ${document.querySelector('#drawing').innerHTML}</section>
 <h2>What’s getting in the way?</h2><div class="grid">${needs.map((n,i)=>btn(`<small>0${i+1} &nbsp; ↗</small>${n}`,'chooseNeed('+i+')','tile')).join('')}</div>`,0);
}
function chooseNeed(index){
 if(index===1)return showIdea(0);
 if(index===2)return lowEnergy();
 start(pick(index).id);
}
function showIdea(index){
 const idea=ideas[index];
 const next=(index+1)%ideas.length;
 const label=state.run?.id===idea.id?'Resume sketch':'Start sketching';
 show(`<section class="sheet">
 <div class="meta">Out of ideas · 2 minutes</div>
 <h1>${idea.title}</h1>
 <p class="step">${idea.steps[0]}</p>
 <div class="row">${btn(label,"start('"+idea.id+"')",'cta')}${btn('Another idea','showIdea('+next+')','out')}</div>
 </section>`,0);
}
function lowEnergy(){
 show(`<section class="sheet">
 <h1>Low on energy</h1>
 <p>Draw one short line if you feel up to it. You can stop there.</p>
 <div class="row">${btn('Try one line','oneLine()','cta')}${btn('Take a break','home()','out')}</div>
 </section>`,0);
}
function oneLine(){
 const continueLabel=state.run?.id==='echo'?'Resume Echo a line':'Continue with Echo a line';
 show(`<section class="sheet">
 <h1>One line</h1>
 <p class="step">Put your pencil or stylus down and pull one short line toward you.</p>
 <div class="row">${btn('Done for now','home()','cta')}${btn(continueLabel,"start('echo')",'out')}</div>
 </section>`,0);
}
function library(n=-1,t=0){
 filter=n;duration=t;
 show(`<h1>Exercises</h1><p>Pick an exercise. The times are just a guide.</p>
 <div class="row">${['All',...needs].map((x,i)=>btn(x,'library('+(i-1)+','+t+')',n===i-1?'on':'')).join('')}</div>
 <hr><div class="row">${[0,2,5,15].map(x=>btn(x?x+' min':'Any length','library('+n+','+x+')',t===x?'on':'')).join('')}</div><br>
 <div class="grid">${cards.filter(c=>(n<0||c.need===n)&&(!t||c.min===t)).map(c=>btn(`<small>${needs[c.need]} · ${c.min} min</small>${c.title}`,"start('"+c.id+"')",'tile')).join('')}</div>`,1)
}
function start(id){
 if(state.run&&state.run.id===id)return session();
 if(state.run&&!confirm('Replace your current exercise? You’ll lose your progress and any unfinished note.'))return;
 state.run={id,step:0,left:get(id).min*60,end:0,note:''};save();session()
}
function discard(){if(confirm('End this session without a journal entry?')){state.run=null;save();home()}}
function setMode(m){state.mode=m;save();session()}
function move(i){state.run.step=i;save();session()}
function seconds(r){return r.end?Math.max(0,Math.ceil((r.end-Date.now())/1000)):r.left}
function toggleTimer(){
 const r=state.run;
 if(r.end){r.left=seconds(r);r.end=0}
 else r.end=Date.now()+r.left*1000;
 save();session()
}
function tick(){
 const r=state.run, el=document.querySelector('time');if(!el||!r)return;
 const s=seconds(r);
 el.textContent=s?[Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':'):'Time’s up. Keep drawing if you like.';
 if(!s)document.querySelector('#toggle').hidden=true
}
setInterval(tick,500);
function session(){
 const r=state.run,c=get(r.id),m=state.mode,i=r.step;
 show(`<div class="sheet"><div class="row space"><small>${needs[c.need]} · ${c.min} min</small>${btn('Save for later','home()')}</div>
 <h1>${c.title}</h1>
 <div class="row">${modes.map((x,j)=>btn(x,'setMode('+j+')',j===m?'on':'')).join('')}</div>
 <section class="panel"><div class="meta">Step ${i+1} of 3</div>
 <p class="step">${c.steps[i]}</p>
 ${m===1?'':`<p class="note">${m===0?c.hint:'Try this · '+c.challenge}</p>`}
 ${!i&&c.need===3?'<p><a href="https://www.pinterest.com/" target="_blank" rel="noopener noreferrer">Open Pinterest ↗</a></p><small>Offline? Use a nearby object or a photo on your device. For two references, picture a leaf and a bicycle.</small><br>':''}
 <div class="row space">${i?btn('← Back','move('+(i-1)+')'):''}${i<2?btn('Next →','move('+(i+1)+')','cta'):btn('Finish →','finish()','cta')}</div></section>
 <div class="row space"><div class="row"><time></time><span id="toggle">${btn(r.end?'Pause':r.left===c.min*60?'Start timer':'Resume timer','toggleTimer()','out')}</span></div>
 ${i<2?btn('Finish now','finish()'):''}</div><hr>
 <small>Draw on paper or in your favorite app. The optional timer keeps running when you switch windows.</small>
 ${btn('Discard session','discard()','bad')}</div>`);tick()
}
const answers=['Yes, I’ll keep drawing','I made a sketch','Not yet','Skip question'];
function finish(){
 const r=state.run;r.left=seconds(r);r.end=0;save();
 show(`<div class="sheet"><div class="meta">${get(r.id).title}</div><h1>Did you get started?</h1>
 <p>Any answer is fine. You don’t need to show your drawing.</p>
 <label>Where would you like to pick up next time? <small>Optional</small>
 <textarea maxlength="400" placeholder="Maybe try longer legs…" oninput="state.run.note=this.value;save()">${esc(r.note)}</textarea></label>
 <div class="row">${answers.map((a,i)=>btn(a,'record('+i+')',i===0?'cta':'out')).join('')}</div>
 <hr>${btn('← Back to exercise','session()')}${btn('Discard session','discard()')}</div>`)
}
function record(a){
 if(!state.run)return;
 const {id,note}=state.run;
 state.log.unshift({id,note,mode:state.mode,answer:a,date:new Date().toISOString()});
 state.run=null;save();
 show(`<div class="sheet"><div class="meta">Journal entry</div><h1>${['Keep going at your own pace','You’ve got a sketch','It’s okay to take a break','See you next time'][a]}</h1>
 ${note?'<p class="entry">'+esc(note)+'</p>':''}<div class="row">${btn('Home','home()','cta')}${btn('Journal','journal()')}${a===2?btn('Try a simple line',"start('echo')"):''}</div></div>`)
}
function removeEntry(i){if(confirm('Delete this journal entry?')){state.log.splice(i,1);save();journal()}}
function downloadLog(){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(state.log.map(x=>({...x,title:get(x.id).title,outcome:answers[x.answer],variant:modes[x.mode]})),null,2)],{type:'application/json'}));
 a.download='ArtUnstuck-journal.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function journal(){
 show(`<div class="sheet"><h1>Journal</h1>
 <p>Entries stay in this browser. Moving the file or clearing browser data may erase them.</p>
 ${state.log.length?btn('Download journal · JSON','downloadLog()','out'):'<p>Your notes will appear here after your first session.</p>'+btn('Home','home()','cta')}
 ${state.log.map((x,i)=>`<section class="entry"><small>${new Date(x.date).toLocaleString('en-US')} · ${modes[x.mode]}</small><h2>${get(x.id).title}</h2><p>${x.answer===3?'Skipped':answers[x.answer]}</p><p>${esc(x.note)}</p><div class="row">${btn('Repeat',"start('"+x.id+"')",'out')}${btn('Delete','removeEntry('+i+')','bad')}</div></section>`).join('')}</div>`,2)
}
home();
