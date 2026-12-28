// Optional replacement installer. Never writes into .git, .env or a pre-existing runtime-config.js.
import {readdirSync,statSync,existsSync,mkdirSync,copyFileSync,rmSync} from 'node:fs';
import {resolve,relative,dirname,basename,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const src=dirname(fileURLToPath(import.meta.url));
const targetArg=process.argv.slice(2).find(a=>!a.startsWith('--'));
if(!targetArg){console.error('Usage: node install-into.mjs /path/to/omni [--apply]');process.exit(1);}
const dest=resolve(targetArg);
if(dest===src||dest.startsWith(src+'/')||src.startsWith(dest+'/')||!existsSync(join(dest,'package.json'))||!existsSync(join(dest,'index.html'))){console.error('Choose your separate existing Omni project folder (containing package.json and index.html).');process.exit(1);}
const apply=process.argv.includes('--apply');
const backup=join(dirname(dest),basename(dest)+'-before-streamlined-'+new Date().toISOString().replace(/[:.]/g,'-'));
const skip=new Set(['node_modules','dist','.git','.env','install-into.mjs']);
const walk=(p)=>readdirSync(p,{withFileTypes:true}).flatMap(e=> {
 const f=join(p,e.name);
 if(skip.has(e.name)||(e.name.startsWith('.env.')&&e.name!=='.env.example'))return [];
 return e.isDirectory()?walk(f):e.isFile()?[relative(src,f)]:[];
});
const files=walk(src).filter(f=>f!=='runtime-config.js'||!existsSync(join(dest,f)));
const obsolete=['app-shell.css','app-shell.js','ui.css','wrapped-ui.js','wrapped.css','apply-web-fix.mjs','GAMES_SETUP.md','SOCIAL_SETUP.md','SOCIAL_BUDDY_ENTRYPOINTS_UPDATE.md','SOCIAL_BUDDY_SYNC_UPDATE.md','SOCIAL_CARD_STATUS_UPDATE.md','SOCIAL_FRIEND_CONTEXT_UPDATE.md','SOCIAL_LIBRARY_PROFILE_UPDATE.md','SOCIAL_PROFILE_DETAILS_UPDATE.md','SOCIAL_PROFILE_POLISH_UPDATE.md','SOCIAL_SHARING_OPT_OUT_UPDATE.md','.github/workflows/deploy-game-catalogue.yml','.github/workflows/deploy-letterboxd-rss.yml','tests/wrapped-core.test.mjs'].filter(f=>existsSync(join(dest,f))&&!files.includes(f));
console.log('Project: '+dest+'\nCopy: '+files.length+' files\nRemove obsolete files: '+(obsolete.join(', ')||'none')+'\nExisting .git, .env and runtime-config.js are preserved.');
if(!apply){console.log('\nDry run only. Add --apply to install, with replaced/removed files backed up.');process.exit(0);}
mkdirSync(backup,{recursive:true});
for(const f of [...new Set([...files,...obsolete])]){const old=join(dest,f);if(existsSync(old)&&statSync(old).isFile()){const b=join(backup,f);mkdirSync(dirname(b),{recursive:true});copyFileSync(old,b);}}
for(const f of files){const to=join(dest,f);mkdirSync(dirname(to),{recursive:true});copyFileSync(join(src,f),to);}
for(const f of obsolete)if(statSync(join(dest,f)).isFile())rmSync(join(dest,f));
console.log('Installed. Previous replaced/removed files backed up to '+backup+'\nOpen the existing project in VS Code; run npm ci, npm test, npm run dev.');
