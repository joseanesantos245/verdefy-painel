import test from 'node:test';import assert from 'node:assert/strict';
import {exchangeQuote,clearExchangeCache} from '../dist/modules/exchange.js';
const ok=rate=>async()=>Response.json({value:[{cotacaoVenda:rate,dataHoraCotacao:'2026-11-23 13:06:23.798289'}]});
const now=Date.parse('2026-11-23T18:00:00Z');
test('cotação tenta de novo e, com o BCB fora do ar, usa a última válida em vez de deixar o gasto sem conversão',async()=>{
 clearExchangeCache();
 let calls=0;const flaky=async(...a)=>{calls++;if(calls===1)throw Error('timeout');return ok(5.9708)(...a);};
 const first=await exchangeQuote(flaky,now);assert.equal(first.rate,5.9708);assert.equal(calls,2);
 const down=async()=>{throw Error('down');};
 const stale=await exchangeQuote(down,now+2*3600000);assert.equal(stale.rate,5.9708);assert.equal(stale.stale,true);
 await assert.rejects(exchangeQuote(down,now+5*86400000),/indisponivel/);
 clearExchangeCache();await assert.rejects(exchangeQuote(async()=>new Response('x',{status:503}),now),/indisponivel/);
});

test('BCB recusando a Cloudflare (403): usa a PTAX de fechamento pela BrasilAPI, voltando a dias anteriores',async()=>{
 clearExchangeCache();const asked=[];
 const send=async url=>{const u=String(url);asked.push(u);if(u.includes('olinda.bcb'))return new Response('negado',{status:403});
  if(u.endsWith('/2026-11-23'))return Response.json({message:'hoje não',type:'today_date_error'},{status:400});
  if(u.endsWith('/2026-11-22'))return Response.json({cotacoes:[{tipo_boletim:'ABERTURA',cotacao_venda:5.0,data_hora_cotacao:'2026-11-21 10:00:00'},{tipo_boletim:'FECHAMENTO PTAX',cotacao_venda:5.4321,data_hora_cotacao:'2026-11-21 13:05:00'}]});
  return new Response('?',{status:404});};
 const q=await exchangeQuote(send,now);
 assert.equal(q.rate,5.4321);assert.equal(q.date,'2026-11-21');assert.equal(q.previousDay,true);assert.match(q.source,/BrasilAPI/);
 clearExchangeCache();
 await assert.rejects(exchangeQuote(async url=>String(url).includes('olinda')?new Response('x',{status:403}):Response.json({cotacoes:[{tipo_boletim:'FECHAMENTO PTAX',cotacao_venda:-1,data_hora_cotacao:'2026-11-23 13:00:00'}]}),now),/indisponivel/,'valor inválido não vira cotação');
});
