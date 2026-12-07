const fs=require('node:fs');const path=require('node:path');const root=path.resolve(__dirname,'..');
let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
html=html.replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+fs.readFileSync(path.join(root,'style.css'),'utf8')+'</style>');
for(const file of ['commands.js','locales.js','pixel-art.js','live-state.js','app.js'])html=html.replace(`<script src="${file}"></script>`,()=>'<script>'+fs.readFileSync(path.join(root,file),'utf8')+'</script>');
fs.writeFileSync(path.join(root,'design/birlikte-demo.html'),html);console.log('Updated design/birlikte-demo.html');
