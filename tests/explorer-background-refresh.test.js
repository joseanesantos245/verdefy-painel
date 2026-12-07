import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
// A atualização automática (5 min) não pode apagar a tabela de campanhas enquanto consulta a Meta.
const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8'),explorer=readFileSync(new URL('../dist/explorer-ui.js',import.meta.url),'utf8');
test('atualização automática das campanhas roda em segundo plano',()=>{
 assert.match(app,/setInterval\(\(\)=>\{[^}]*refresh\(\{background:true\}\)/);
 assert.match(app,/verdefy:explorer-refresh',\{detail:\{background:options\.background===true\}\}/);
 assert.match(explorer,/verdefy:explorer-refresh',e=>load\(\{quiet:e\.detail\?\.background===true&&rows\.length>0\}\)/);
 // Modo silencioso: sem "Consultando a Meta..." e sem esvaziar a tabela; erro mantém as linhas atuais.
 assert.match(explorer,/if\(!quiet\)\{\$\('explorer-message'\)\.textContent='Consultando a Meta\.\.\.';\$\('explorer-table'\)\.replaceChildren\(\);\}/);
 assert.match(explorer,/if\(!quiet\)\{rows=\[\];report=null;\}/);
});
