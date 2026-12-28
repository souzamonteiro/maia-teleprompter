import { readdir, readFile, access } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
async function walk(dir){const entries=await readdir(dir,{withFileTypes:true});return (await Promise.all(entries.map(e=>e.isDirectory()?walk(join(dir,e.name)):join(dir,e.name)))).flat();}
const files=(await walk('www')).filter(f=>f.endsWith('.js')).concat(['server.js']);
for(const file of files){const r=spawnSync(process.execPath,['--check',file],{stdio:'inherit'});if(r.status!==0)process.exit(1);}
const html=await readFile('www/index.html','utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
if(new Set(ids).size!==ids.length)throw Error('IDs duplicados');
const app=await readFile('www/js/app.js','utf8');
for(const [,id] of app.matchAll(/\$\('([^']+)'\)/g))if(!ids.includes(id))throw Error('ID inexistente: '+id);
const manifest=JSON.parse(await readFile('www/manifest.webmanifest','utf8'));
for(const icon of manifest.icons)await access(join('www',icon.src));
const sw=await readFile('www/sw.js','utf8');
for(const [,asset] of sw.matchAll(/'\.\/([^']+)'/g))await access(join('www',asset));
console.log('Sintaxe JS, IDs do HTML e arquivos PWA: OK');
