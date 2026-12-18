const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
let html=read('page.html');
for(const name of ['catalog','ru','storage','app']){
 html=html.replace('/*'+name.toUpperCase()+'*/',()=>read(name+'.js'));
}
fs.writeFileSync(path.join(__dirname,'../ArtUnstuck.html'),html);
