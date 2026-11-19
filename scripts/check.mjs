import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
const files=[];
function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())walk(p);else files.push(p);}}
for(const d of ['dist','scripts','docs','integrations','config'])walk(d);
files.push('README.md','AGENTS.md','preview.js');
let checks=0;
for(const file of files.filter(f=>/\.(m?js|cjs)$/.test(f))){const r=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});if(r.status!==0){process.stderr.write(file+'\n'+r.stderr);process.exit(1);}checks++;}
for(const item of JSON.parse(fs.readFileSync('integrations/REFERENCE-MANIFEST.json','utf8')).files){const hash=crypto.createHash('sha256').update(fs.readFileSync(item.path,'utf8').replace(/\r\n/g,'\n')).digest('hex');if(hash!==item.sha256)throw Error('Snapshot difere do manifesto: '+item.path);}
for(const file of files.filter(f=>f.endsWith('.md'))){const text=fs.readFileSync(file,'utf8');for(const m of text.matchAll(/\]\(([^)]+)\)/g)){let target=m[1].split('#')[0];if(!target||/^(https?:|mailto:)/.test(target))continue;target=target.replace(/^<|>$/g,'');if(!fs.existsSync(path.resolve(path.dirname(file),target)))throw Error('Link local ausente: '+file+' → '+target);}}
// Busca defensiva de formatos óbvios; não substitui revisão de segredos.
for(const file of files.filter(f=>/\.(js|mjs|json|jsonc|md|html)$/.test(f))){const text=fs.readFileSync(file,'utf8');if(/\bEAA[A-Za-z0-9]{60,}\b|\bre_[A-Za-z0-9]{35,}\b/.test(text))throw Error('Possível credencial; revisar arquivo sem imprimir valor: '+file);}
console.log('OK: '+checks+' scripts, links locais, integridade dos snapshots e verificação defensiva de credenciais.');
