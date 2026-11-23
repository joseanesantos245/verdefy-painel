import test from 'node:test';import assert from 'node:assert/strict';import {readdirSync,readFileSync,statSync} from 'node:fs';import {join} from 'node:path';
// Um mesmo módulo referenciado com versões diferentes (?v=) roda duas vezes no navegador (menu duplicado, cliques e consultas em dobro).
test('cada arquivo do painel é referenciado com uma única versão',()=>{
 const files=[];const walk=p=>{for(const f of readdirSync(p)){const q=join(p,f);if(statSync(q).isDirectory())walk(q);else if(/\.(js|html)$/.test(f))files.push(q);}};walk(new URL('../dist',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'));
 const seen={};for(const f of files)for(const m of readFileSync(f,'utf8').matchAll(/([\w-]+\.(?:js|css))\?v=([\w-]+)/g))(seen[m[1]]??=new Set()).add(m[2]);
 const dup=Object.entries(seen).filter(([,v])=>v.size>1).map(([k,v])=>k+': '+[...v].join(', '));
 assert.deepEqual(dup,[]);
});

import {panelDocument} from '../services/customer-auth/panel.js';
test('portal carrega o app.js uma única vez (pelo customer-panel.js), qualquer que seja a versão no index',async()=>{
 const template=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 const html=await (await panelDocument(new Request('https://portal.invalid/conta'),{ASSETS:{fetch:async()=>new Response(template)}},{user_metadata:{verdefy_profile:{name:'Teste'}}})).text();
 assert.equal((html.match(/src="\/app\.js/g)||[]).length,0);
 assert.equal((html.match(/customer-panel\.js\?v=/g)||[]).length,1);
 assert.match(readFileSync(new URL('../dist/customer-panel.js',import.meta.url),'utf8'),/import '\.\/app\.js\?v=/);
});
