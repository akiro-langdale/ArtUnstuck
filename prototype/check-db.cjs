const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,f),'utf8');
const cards=vm.runInNewContext(read('catalog.js')+'; cards');
const db=new DatabaseSync(':memory:');
db.exec(read('schema.sql'));
const insert=db.prepare('INSERT INTO exercises VALUES (?,1,?,?,?,1)');
assert.equal(cards.length,18);
assert.equal(new Set(cards.map(c=>c.need+'-'+c.min)).size,18);
for(const c of cards){
 assert.ok([c.hint,c.title,c.challenge,...c.steps].every(s=>typeof s==='string'&&s.trim()));
 insert.run(c.id,['blank','ideas','energy','references','routine','work'][c.need],c.min,JSON.stringify(c));
}
const start=db.prepare("INSERT INTO sessions(id,exercise_id,rev,mode,phase,step,started_ms,remaining_ms) VALUES(?,?,1,'guided','active',0,1,120000)");
assert.throws(()=>start.run('1','missing'),/FOREIGN KEY/);
start.run('1','cloud');
assert.throws(()=>start.run('2','mix'),/UNIQUE/);
assert.throws(()=>db.exec("UPDATE sessions SET step=3"),/CHECK/);
db.exec("UPDATE sessions SET phase='reflection'");
assert.throws(()=>start.run('2','mix'),/UNIQUE/);
db.exec("UPDATE sessions SET phase='done', ended_ms=2, outcome='sketched'");
start.run('2','mix');
assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
db.close();
console.log('OK: 18 cards, coverage, FK, unique draft, reflection, completion, integrity');
