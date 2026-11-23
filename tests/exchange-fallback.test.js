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
