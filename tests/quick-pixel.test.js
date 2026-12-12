import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {integrationSettings} from '../dist/modules/integration-settings.js';
import {enqueueCapi,drainCapi} from '../services/sales/capi.js';
import {allowedTrackerOrigin} from '../services/sales/origins.js';
function db(){const sql=new DatabaseSync(':memory:');return {sql,prepare(q){const st=sql.prepare(q);let a=[];return {bind(...v){a=v;return this;},async run(){return {meta:{changes:Number(st.run(...a).changes)}};},async first(){return st.get(...a)||null;},async all(){return {results:st.all(...a)};}};},async batch(s){return Promise.all(s.map(x=>x.run()));}};}
const env={CAPI_TOKEN_KEY:'ab'.repeat(32)},TOKEN='EAAB'+'x'.repeat(180),PIXEL='1234567890123';
const post=body=>new Request('https://painel.example/api/integrations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
// Meta simulada: aceita só o token certo para o Pixel certo.
const meta=calls=>async(url,init={})=>{calls.push({url:String(url),auth:init.headers?.Authorization,body:init.body});const ok=init.headers?.Authorization==='Bearer '+TOKEN;
 if(String(url).endsWith('/events'))return Response.json(ok?{events_received:1}:{error:{code:190}},{status:ok?200:401});
 if(String(url).includes('/'+PIXEL+'?'))return ok?Response.json({id:PIXEL,name:'Pixel Escova'}):Response.json({error:{code:190,message:'invalid'}},{status:400});
 return Response.json({error:{code:803}},{status:404});};

test('Pixel simples: ID + token geram o Pixel Verdefy já enviando; token guardado cifrado e nunca devolvido',async()=>{
 const central=db(),calls=[];
 const r=await integrationSettings(post({action:'quick-pixel',metaPixel:PIXEL,token:TOKEN}),central,async()=>[],async()=>[],env,meta(calls));
 assert.equal(r.status,201);const d=await r.json();
 assert.equal(d.name,'Pixel Escova');assert.equal(d.origin,'');assert.match(d.script,/^<script defer src="https:\/\/verdefy\.loja-oficial\.workers\.dev\/tracker\.js\?pixel=[-a-f0-9]{36}"><\/script>$/);
 assert.ok(!JSON.stringify(d).includes(TOKEN));
 const dump=JSON.stringify(central.sql.prepare('SELECT * FROM capi_tokens').all());assert.ok(dump.includes(PIXEL));assert.ok(!dump.includes(TOKEN.slice(4,40)));
 const dest=central.sql.prepare('SELECT * FROM capi_destinations').get();assert.equal(dest.enabled,1);assert.equal(dest.pixel_id,PIXEL);assert.equal(dest.account_id,'direct');
 const list=await(await integrationSettings(new Request('https://painel.example/api/integrations'),central,async()=>[],async()=>[],env)).json();
 assert.equal(list.destinations[0].direct,1);assert.ok(!JSON.stringify(list).includes(TOKEN));
 // domínio registrado na primeira visita HTTPS; outro site é recusado; localhost nunca é registrado
 const pixel={id:d.id,origin:''};
 assert.equal(await allowedTrackerOrigin(central,{...pixel},'http://localhost:3000'),false);
 assert.equal(await allowedTrackerOrigin(central,{...pixel},'https://bellamix.example'),true);
 assert.equal(central.sql.prepare('SELECT origin FROM tracking_pixels').get().origin,'https://bellamix.example');
 // até 3 domínios entram sozinhos (ex.: www e checkout); o 4º é recusado
 assert.equal(await allowedTrackerOrigin(central,{id:d.id,origin:'https://bellamix.example'},'https://www.bellamix.example'),true);
 assert.equal(await allowedTrackerOrigin(central,{id:d.id,origin:'https://bellamix.example'},'https://checkout.bellamix.example'),true);
 assert.equal(await allowedTrackerOrigin(central,{id:d.id,origin:'https://bellamix.example'},'https://intruso.example'),false);
 assert.equal(await allowedTrackerOrigin(central,{id:d.id,origin:'https://bellamix.example'},'https://www.bellamix.example'),true);
 // Pixel com domínio digitado à mão continua só com ele
 central.sql.prepare("INSERT INTO tracking_pixels VALUES('11111111-1111-1111-1111-111111111111','Manual','https://manual.example',0)").run();
 assert.equal(await allowedTrackerOrigin(central,{id:'11111111-1111-1111-1111-111111111111',origin:'https://manual.example'},'https://outro.example'),false);
 // visita vai à Meta pelo token próprio, sem conexão por login
 assert.equal(await enqueueCapi(central,{tracker:d.id,eventId:'ev-1',name:'PageView',at:Date.now(),url:'https://checkout.bellamix.example/checkout/pagamento',user:{}}),'queued');
 const real=globalThis.fetch;globalThis.fetch=meta(calls);try{const out=await drainCapi({DB:central,...env});assert.equal(out.accepted,1);}finally{globalThis.fetch=real;}
 const sent=calls.at(-1);assert.match(sent.url,new RegExp(PIXEL+'/events$'));assert.equal(sent.auth,'Bearer '+TOKEN);assert.equal(JSON.parse(sent.body).data[0].event_name,'PageView');
 // adicionar domínio à mão (sem https, com caminho) libera o mesmo script nele; localhost e lixo são recusados; remover tira
 const add=o=>integrationSettings(post({action:'add-origin',tracker:d.id,origin:o}),central,async()=>[],async()=>[],env);
 const added=await(await add('loja-nova.example/oferta?x=1')).json();assert.equal(added.origin,'https://loja-nova.example');
 assert.equal(await allowedTrackerOrigin(central,{id:d.id,origin:'https://bellamix.example'},'https://loja-nova.example'),true);
 assert.equal((await add('http://localhost:3000')).status,400);assert.equal((await add('não é domínio')).status,400);
 assert.equal((await add('loja-nova.example')).status,200);
 await integrationSettings(post({action:'remove-origin',tracker:d.id,origin:'https://loja-nova.example'}),central,async()=>[],async()=>[],env);
 assert.equal(await allowedTrackerOrigin(central,{id:d.id,origin:'https://bellamix.example'},'https://loja-nova.example'),false);
 assert.equal((await integrationSettings(post({action:'remove-origin',tracker:d.id,origin:'https://bellamix.example'}),central,async()=>[],async()=>[],env)).status,400);
 // trocar o token do mesmo Pixel Verdefy
 const swapped=await integrationSettings(post({action:'quick-token',tracker:d.id,metaPixel:PIXEL,token:TOKEN}),central,async()=>[],async()=>[],env,meta([]));assert.equal(swapped.status,200);
 // excluir apaga também o token
 await integrationSettings(post({action:'delete-pixel',id:d.id,force:true}),central,async()=>[],async()=>[],env);
 assert.equal(central.sql.prepare('SELECT count(*) AS n FROM capi_tokens').get().n,0);
});

test('Pixel simples recusa token errado, ID inválido e servidor sem chave, sem criar nada',async()=>{
 const central=db();
 const bad=await integrationSettings(post({action:'quick-pixel',metaPixel:PIXEL,token:'EAAB'+'y'.repeat(100)}),central,async()=>[],async()=>[],env,meta([]));
 assert.equal(bad.status,400);assert.match((await bad.json()).message,/token/);
 assert.equal((await integrationSettings(post({action:'quick-pixel',metaPixel:'abc',token:TOKEN}),central,async()=>[],async()=>[],env,meta([]))).status,400);
 const nokey=await integrationSettings(post({action:'quick-pixel',metaPixel:PIXEL,token:TOKEN}),central,async()=>[],async()=>[],{},meta([]));assert.equal(nokey.status,503);
 assert.equal(central.sql.prepare('SELECT count(*) AS n FROM tracking_pixels').get().n,0);
});

test('token que só envia eventos (sem leitura do Pixel) é aceito; ID e token colados com espaços e quebra de linha funcionam',async()=>{
 const central=db(),calls=[];
 // Meta: ler o Pixel dá erro de permissão (código 10), mas o token é válido (/me responde).
 const sendOnly=async(url,init={})=>{calls.push(String(url));const ok=init.headers?.Authorization==='Bearer '+TOKEN;
  if(String(url).includes('/me?'))return ok?Response.json({id:'999'}):Response.json({error:{code:190}},{status:401});
  return Response.json({error:{code:10,message:'Permission denied'}},{status:403});};
 const r=await integrationSettings(post({action:'quick-pixel',metaPixel:' ID 1234567890123 ',token:'\n'+TOKEN.slice(0,90)+'\n'+TOKEN.slice(90)+' '}),central,async()=>[],async()=>[],env,sendOnly);
 assert.equal(r.status,201);const d=await r.json();assert.equal(d.verified,false);assert.equal(d.metaPixel,PIXEL);assert.equal(d.name,'Pixel '+PIXEL);
 assert.ok(calls.every(u=>!u.endsWith('/events')),'nenhum evento enviado na conferência');
 // token inválido continua recusado mesmo sem leitura do Pixel
 const bad=await integrationSettings(post({action:'quick-pixel',metaPixel:PIXEL,token:'EAAB'+'z'.repeat(100)}),central,async()=>[],async()=>[],env,sendOnly);
 assert.equal(bad.status,400);assert.match((await bad.json()).message,/token/);
});
