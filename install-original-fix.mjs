// Copy the complete, matching source set without deleting unrelated local files.
import {readdirSync,existsSync,mkdirSync,copyFileSync,statSync} from 'node:fs';
import {resolve,dirname,basename,relative,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const source=dirname(fileURLToPath(import.meta.url));
const arg=process.argv.slice(2).find(s=>!s.startsWith('--'));
const apply=process.argv.includes('--apply');
if(!arg){console.log('Usage: node install-original-fix.mjs "/path/to/existing/omni" [--apply]');process.exit(1);}
const target=resolve(arg);
if(target===source||target.startsWith(source+'/')||source.startsWith(target+'/')||!existsSync(join(target,'package.json'))||!existsSync(join(target,'index.html'))){
 console.error('Choose your separate existing Omni project, containing index.html and package.json.');process.exit(1);
}
const skip=new Set(['.git','node_modules','dist','.env','install-original-fix.mjs','.DS_Store']);
function walk(dir){
 return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
  if(skip.has(entry.name)||(entry.name.startsWith('.env.')&&entry.name!=='.env.example'))return [];
  const file=join(dir,entry.name);
  return entry.isDirectory()?walk(file):entry.isFile()?[relative(source,file)]:[];
 });
}
const files=walk(source).filter(f=>f!=='runtime-config.js'||!existsSync(join(target,f)));
const backup=join(dirname(target),basename(target)+'-before-original-fix-'+new Date().toISOString().replaceAll(':','-').replaceAll('.','-'));
console.log('Project: '+target+'\nCopy '+files.length+' files. Preserve existing .git, .env, runtime-config.js.\nBackup replaced files in: '+backup);
if(!apply){console.log('Dry run only. Add --apply to make changes.');process.exit(0);}
mkdirSync(backup,{recursive:true});
for(const file of files){
 const existing=join(target,file);
 if(existsSync(existing)&&!statSync(existing).isFile())throw Error('Unexpected non-file at '+existing);
 if(existsSync(existing)){const b=join(backup,file);mkdirSync(dirname(b),{recursive:true});copyFileSync(existing,b);}
}
for(const file of files){const destination=join(target,file);mkdirSync(dirname(destination),{recursive:true});copyFileSync(join(source,file),destination);}
console.log('Installed the matching source set. Stop/restart Live Server and unregister the local Omni service worker. Read LIVE-SERVER-FIX.md.');
