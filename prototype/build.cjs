const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const html=read('page.html').replace('/*CATALOG*/',()=>read('catalog.js')).replace('/*APP*/',()=>read('app.js'));
fs.writeFileSync(path.join(__dirname,'../ArtUnstuck.html'),html);
