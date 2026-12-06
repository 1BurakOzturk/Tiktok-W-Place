const fs=require('node:fs');const {passwordHash}=require('../server/admin.cjs');
// Feed through stdin so no password appears in argv, history, or repository files.
let password='';process.stdin.setEncoding('utf8');process.stdin.on('data',chunk=>{password+=chunk;if(password.length>256)process.exit(1)});
process.stdin.on('end',()=>{try{const hash=passwordHash(password.replace(/\r?\n$/,''));const file=process.argv[2];if(!file)throw Error('Provide an output path outside the checkout');fs.writeFileSync(file,hash+'\n',{mode:0o600,flag:'wx'});console.log('Password hash written. Store it securely as ADMIN_PASSWORD_HASH or MODERATOR_PASSWORD_HASH.');}catch(error){console.error(error.message);process.exitCode=1}});
