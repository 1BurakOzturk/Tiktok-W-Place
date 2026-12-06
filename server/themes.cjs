const fs=require('node:fs');const path=require('node:path');const {countries,normalize}=require('../commands.js');
const LANGUAGES=['tr','en','es','pt','id'];
function validateTheme(input){
 const theme=structuredClone(input);
 if(!theme||typeof theme.id!=='string'||! /^[a-z][a-z0-9-]{0,39}$/.test(theme.id)||!Array.isArray(theme.options)||theme.options.length<2||theme.options.length>12)throw Error('Invalid theme');
 const checkLabels=labels=>{if(!labels||LANGUAGES.some(l=>typeof labels[l]!=='string'||labels[l].length<1||labels[l].length>48||/[<>\x00-\x1f]/.test(labels[l])))throw Error('Missing or unsafe theme labels')};
 checkLabels(theme.labels);const ids=new Set(),aliases=new Map();
 for(const option of theme.options){
  if(!option||typeof option.id!=='string'||! /^[a-z][a-z0-9-]{0,23}$/.test(option.id)||ids.has(option.id))throw Error('Invalid option ID');ids.add(option.id);checkLabels(option.labels);
  if(typeof option.emoji!=='string'||option.emoji.length<1||option.emoji.length>16||/[<>\x00-\x1f]/.test(option.emoji))throw Error('Invalid visual');
  if(option.image!==undefined&&!/^\/theme-assets\/[a-zA-Z0-9_-]{1,80}\.(png|webp)$/.test(option.image))throw Error('Unsafe image path');
  if(!Array.isArray(option.aliases)||option.aliases.length>30||option.aliases.some(a=>typeof a!=='string'||a.length>48||a.length<1))throw Error('Invalid aliases');
  option.aliases=[...new Set([option.id,option.emoji,...Object.values(option.labels),...option.aliases].map(normalize))];
  for(const alias of option.aliases){if(aliases.has(alias)&&aliases.get(alias)!==option.id)throw Error('Ambiguous option alias');aliases.set(alias,option.id)}
 }
 return theme;
}
const flagLabels=[['Türkiye','Türkiye','Turquía','Turquia','Turki'],['Brezilya','Brazil','Brasil','Brasil','Brasil'],['ABD','USA','EE. UU.','EUA','AS'],['Endonezya','Indonesia','Indonesia','Indonésia','Indonesia'],['Japonya','Japan','Japón','Japão','Jepang'],['Almanya','Germany','Alemania','Alemanha','Jerman']];
const labels=values=>Object.fromEntries(LANGUAGES.map((l,i)=>[l,values[i]]));
const flags=validateTheme({id:'flags',labels:labels(['Bayraklar','Flags','Banderas','Bandeiras','Bendera']),options:Object.entries(countries).map(([id,aliases],i)=>({id,emoji:aliases.find(a=>a.match(/\p{Regional_Indicator}/u)),labels:labels(flagLabels[i]),aliases}))});
const animals=validateTheme(JSON.parse(fs.readFileSync(path.join(__dirname,'../themes/animals.json'),'utf8')));
function getTheme(value='flags'){
 if(typeof value==='object')return validateTheme(value);
 if(value==='flags')return structuredClone(flags);if(value==='animals')return structuredClone(animals);
 throw Error('Unknown theme');
}
function optionAliases(theme){return Object.fromEntries(theme.options.map(o=>[o.id,o.aliases]))}
module.exports={validateTheme,getTheme,optionAliases};
