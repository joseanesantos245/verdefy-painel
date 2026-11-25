import test from 'node:test';import assert from 'node:assert/strict';import {createVerdefy,montarVenda,hashCliente} from '../dist/kit/verdefy-connector.js';import {validateSale} from '../services/sales/worker.js';
const token='vfy_'+'a'.repeat(64);
const pedido={id:'PED-1',valor:97.9,gateway:'masterfy',criadoEm:'2026-11-24T10:00:00Z',pagoEm:'2026-11-24T10:05:00Z',itens:[{id:'escova',nome:'Escova',quantidade:1}],cliente:{email:'Ana@Ex.com',telefone:'85 99999-1234',nome:'Ana Souza',cidade:'Fortaleza',uf:'CE',cep:'60000-000'},rastreio:{utm_id:'123456',utm_content:'img|987654',verdefy_pixel:'12345678-1234-1234-1234-123456789012',consent:'granted',fbp:'fb.1.1.1',event_source_url:'https://loja.test/checkout'},ip:'203.0.113.1',navegador:'UA'};
test('conector monta venda aceita pelo recebedor, com comprador só em SHA-256',async()=>{
 const body=await montarVenda(pedido,'pago');assert.equal(body.amount,9790);assert.equal(body.status,'paid');assert.equal(body.items[0].productId,'escova');
 assert.ok(Object.values(body.tracking._browser.user).every(v=>/^[a-f0-9]{64}$/.test(v)));assert.ok(!JSON.stringify(body).includes('Ana@Ex.com'));
 const d=validateSale(body,'gokoco',{inferSource:true});assert.equal(d.status,'paid');assert.equal(d.items[0].productId,'escova');assert.equal(d.tracking.utm_id,'123456');
 for(const etapa of ['pix_gerado','expirado','reembolsado']){const b=await montarVenda(pedido,etapa);assert.doesNotThrow(()=>validateSale(b,'gokoco',{inferSource:true}),etapa);}
});
test('recusa de cookies: sem fbp/fbc e sem dados do comprador',async()=>{const body=await montarVenda({...pedido,rastreio:{...pedido.rastreio,consent:'denied'}},'pago');assert.equal(body.tracking._browser.fbp,null);assert.equal(body.tracking._browser.user,undefined);assert.equal(body.tracking.consent,'denied');});
test('erros claros e repetição só em falha temporária',async()=>{
 assert.throws(()=>createVerdefy({token:'x'}),/Token/);await assert.rejects(montarVenda({...pedido,id:'a b'},'pago'),/pedido.id/);await assert.rejects(montarVenda({...pedido,pagoEm:null},'pago'),/pagoEm/);
 let calls=0;const flaky=createVerdefy({token,tentativas:3,fetch:async()=>{calls++;if(calls<2)return new Response('x',{status:503});return Response.json({ok:true,state:'paid',capi:'queued'});}});
 const r=await flaky.venda(pedido,'pago');assert.deepEqual(r,{ok:true,estado:'paid',meta:'queued'});assert.equal(calls,2);
 let bad=0;const invalid=createVerdefy({token,fetch:async()=>{bad++;return Response.json({message:'Venda confirmada inválida.'},{status:400});}});await assert.rejects(invalid.venda(pedido,'pago'),/inválida/);assert.equal(bad,1);
});
test('hash segue a normalização da Meta',async()=>{const h=await hashCliente({telefone:'(85) 99999-1234'});const sha=async v=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)))].map(b=>b.toString(16).padStart(2,'0')).join('');assert.equal(h.ph,await sha('5585999991234'));assert.equal(h.country,await sha('br'));});
