const {test}=require('node:test');const assert=require('node:assert/strict');const {Game}=require('../server/game.cjs');const {GameStore}=require('../server/store.cjs');const {getTheme,validateTheme,optionAliases}=require('../server/themes.cjs');const {parseCommand}=require('../commands.js');
test('animal aliases in all languages resolve in their own theme only',()=>{
 const theme=getTheme('animals');for(const command of ['!oy kedi','!vote cat','!votar gato','!pilih kucing','!vote 🐱'])assert.deepEqual(parseCommand(command,{targets:optionAliases(theme)}),{action:'vote',target:'cat'});
 assert.equal(parseCommand('!vote tr',{targets:optionAliases(theme)}),null);assert.equal(parseCommand('!vote cat'),null);
});
test('invalid, conflicting, unsafe or oversized theme data rejects',()=>{
 for(const change of [t=>t.options.push(t.options[0]),t=>t.options[1].aliases.push('cat'),t=>t.options[0].image='https://evil.example/a.png',t=>t.options[0].image='/theme-assets/../a.png',t=>delete t.options[0].labels.en,t=>t.options[0].emoji='<script>',t=>t.options=[],t=>t.options=Array.from({length:13},()=>t.options[0])]){const theme=getTheme('animals');change(theme);assert.throws(()=>validateTheme(theme))}
});
test('theme snapshot persists, cannot be changed by restart, and separate seasons remain isolated',()=>{
 const store=new GameStore(':memory:',{session:'flags-week'});const flags=new Game({store,clock:()=>0});flags.ingest({type:'chat',id:'same',userId:'viewer',text:'!oy tr'});
 store.session='animals-week';const animals=new Game({theme:'animals',store,clock:()=>0});assert.equal(animals.ingest({type:'chat',id:'same',userId:'viewer',text:'!oy kedi'}).accepted,true);assert.equal(animals.snapshot().scores.cat,1);assert.equal(animals.snapshot().scores.tr,undefined);
 const reopen=new Game({theme:'flags',store,clock:()=>0});assert.equal(reopen.theme.id,'animals');assert.equal(reopen.snapshot().scores.cat,1);
 store.session='flags-week';const old=new Game({theme:'animals',store,clock:()=>0});assert.equal(old.theme.id,'flags');assert.equal(old.snapshot().scores.tr,1);store.close();
});
