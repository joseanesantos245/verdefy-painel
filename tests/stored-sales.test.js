import test from 'node:test';import assert from 'node:assert/strict';import {storedSales} from '../dist/modules/stored-sales.js';import {summarize} from '../dist/modules/model.js';
test('venda importada usa taxa cadastrada como estimativa e preserva líquido real',async()=>{
 const row={source:'gokoco',orderId:'real-source-shape',amount:10000,netAmount:null,gateway:'masterfy',createdAt:'2026-11-03T12:00:00Z',paidAt:'2026-11-03T12:10:00Z',items:[],tracking:{utm_id:'123'}};
 let fee=true;
 const db={prepare(sql){return {bind(){return this;},async run(){},async first(){return {count:1};},async all(){return {results:sql.includes('FROM verdefy_sales s')?[{body:JSON.stringify(row),pix_at:null}]:sql.includes('FROM verdefy_pix_orders x')?[]:fee?[{gateway:'masterfy',percent:5,fixed_cents:100}]:[]};}};},async batch(){}};
 let result=await storedSales(db,{start:0,end:Date.now()});assert.equal(result.orders[0].estimatedNetAmount,9400);assert.equal(summarize(result.orders,[]).net,9400);
 row.netAmount=9700;result=await storedSales(db,{start:0,end:Date.now()});assert.equal(summarize(result.orders,[]).net,9700);
 row.netAmount=null;fee=false;result=await storedSales(db,{start:0,end:Date.now()});assert.equal(summarize(result.orders,[]).net,null);assert.equal(summarize(result.orders,[]).profit,null);
});
