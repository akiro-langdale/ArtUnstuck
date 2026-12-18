const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n?/g,'\n');
let html=read('page.html');
for(const name of ['catalog','ru','storage','import','app']){
 html=html.replace('/*'+name.toUpperCase()+'*/',()=>read(name+'.js'));
}
const output=path.join(__dirname,'../ArtUnstuck.html');
if(process.argv.includes('--check')){
 if(!fs.readFileSync(output).equals(Buffer.from(html))){
  console.error('ArtUnstuck.html is out of date. Run npm run build.');
  process.exitCode=1;
 }else console.log('OK: ArtUnstuck.html matches the source');
}else fs.writeFileSync(output,html);
