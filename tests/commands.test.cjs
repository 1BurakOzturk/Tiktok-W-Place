const {test}=require('node:test');
const assert=require('node:assert/strict');
const {parseCommand}=require('../commands.js');
const {LOCALES,MESSAGES}=require('../locales.js');
test('every catalog entry has every supported language',()=>{
 for(const [key,m] of Object.entries(MESSAGES))for(const id of Object.keys(LOCALES))assert.ok(typeof m[id]==='string'&&m[id].length,key+' '+id);
});
test('every generated localized command normalizes to the same action',()=>{
 for(const l of Object.values(LOCALES)){
 assert.deepEqual(parseCommand(`!${l.vote} tr`),{action:'vote',target:'tr'});
 assert.deepEqual(parseCommand(`!${l.downvote} br`),{action:'downvote',target:'br'});
 for(const [i,color] of ['blue','green','yellow','red','pink','purple','white','black'].entries())assert.deepEqual(parseCommand(`!${l.paint} 63 47 ${l.colors[i]}`),{action:'paint',x:63,y:47,color});
 }
});
test('country aliases, diacritics, flags and spacing',()=>{
 for(const cmd of ['!OY TÜRKİYE','!vote Turkey','!votar Turquía','!pilih 🇹🇷','  !vote   tr  '])assert.deepEqual(parseCommand(cmd),{action:'vote',target:'tr'});
 assert.deepEqual(parseCommand('!paint 0 0 merah muda'),{action:'paint',x:0,y:0,color:'pink'});
 assert.deepEqual(parseCommand('!boya 0 0 KIRMIZI'),{action:'paint',x:0,y:0,color:'red'});
 assert.deepEqual(parseCommand('!votar estados unidos'),{action:'vote',target:'us'});
});
test('reject malformed, unknown and out of bounds commands',()=>{
 for(const cmd of [null,'','vote tr','!vote unknown','!vote tr extra','!paint 64 0 blue','!paint 0 48 blue','!paint -1 0 red','!paint 1.5 0 red','!paint 2 3 orange','!vote <script>','!paint 99999999999999999 0 blue'])assert.equal(parseCommand(cmd),null,cmd);
});
test('bounds are configurable for future canvas sizes',()=>{
 assert.equal(parseCommand('!paint 8 1 blue',{width:8,height:8}),null);
 assert.deepEqual(parseCommand('!paint 7 7 blue',{width:8,height:8}),{action:'paint',x:7,y:7,color:'blue'});
});
