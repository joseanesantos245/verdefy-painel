import test from 'node:test';import assert from 'node:assert/strict';import {storedSales} from '../dist/modules/stored-sales.js';import {summarize} from '../dist/modules/model.js';
test('venda importada usa taxa cadastrada como estimativa e preserva líquido real',async()=>{
 const row={source:'gokoco',orderId:'real-source-shape',amount:10000,netAmount:null,gateway:'masterfy',createdAt:'2026-11-03T12:00:00Z',paidAt:'2026-11-03T12:10:00Z',items:[],tracking:{utm_id:'123'}};
 let fee=true;
 const db={prepare(sql){return {bind(){return this;},async run(){},async first(){return {count:1};},async all(){return {results:sql.includes('FROM verdefy_sales s')?[{body:JSON.stringify(row),pix_at:null}]:sql.includes('FROM verdefy_pix_orders x')?[]:fee?[{gateway:'masterfy',percent:5,fixed_cents:100}]:[]};}};},async batch(){}};
 let result=await storedSales(db,{start:0,end:Date.now()});assert.equal(result.orders[0].estimatedNetAmount,9400);assert.equal(summarize(result.orders,[]).net,9400);
 row.netAmount=9700;result=await storedSales(db,{start:0,end:Date.now()});assert.equal(summarize(result.orders,[]).net,9700);
 row.netAmount=null;fee=false;result=await storedSales(db,{start:0,end:Date.now()});
 // Sem taxa cadastrada e sem líquido: lucro/ROI estimados sem descontar taxa de gateway, identificados por feeUnknown.
 assert.equal(result.orders[0].feeUnknown,true);assert.equal(result.orders[0].missingFee,false);assert.equal(result.orders[0].estimatedNetAmount,10000);
 const s=summarize(result.orders,[{spend:'20.00',taxPercent:12}]);assert.equal(s.net,10000);assert.equal(s.fees,0);assert.equal(s.profit,10000-2000-240);assert.equal(s.roi,(10000-2000-240)/2000);
});
