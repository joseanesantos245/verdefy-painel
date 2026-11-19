import test from 'node:test';import assert from 'node:assert/strict';
import {exchangeQuote,convertInsights,clearExchangeCache} from '../dist/modules/exchange.js';
import {metrics,normalizeLayout,defaultLayout,dashboardValues,chartRows} from '../dist/modules/dashboard-metrics.js';
import {summarize} from '../dist/modules/model.js';
test('cotacao BCB valida ultima data, fim de semana, cache e falha sem inventar cambio',async()=>{
 clearExchangeCache();let calls=0;const now=Date.parse('2026-11-08T12:00:00Z');const send=async(url,options)=>{calls++;assert.equal(options.redirect,'manual');assert.ok(!String(url).includes('+desc'));assert.equal(url.searchParams.get('$top'),'1');return Response.json({value:[{cotacaoVenda:5.4621,dataHoraCotacao:'2026-11-06 13:00:00'}]});};
 const q=await exchangeQuote(send,now);assert.equal(q.rate,5.4621);assert.equal(q.previousDay,true);assert.equal((await exchangeQuote(send,now+1000)).rate,5.4621);assert.equal(calls,1);
 clearExchangeCache();await assert.rejects(exchangeQuote(async()=>new Response('',{status:503}),now));await assert.rejects(exchangeQuote(async()=>Response.json({value:[{cotacaoVenda:0,dataHoraCotacao:'2026-11-06'}]}),now));clearExchangeCache();
});
test('mistura BRL e USD converte gasto uma vez, mantem nativo e calcula imposto e lucro em BRL',()=>{
 const accounts=[{id:'1',currency:'USD'},{id:'2',currency:'BRL'}],raw=[{account_id:'1',spend:'16.88',inline_link_clicks:'10',action_values:[{action_type:'purchase',value:'20'}]},{account_id:'2',spend:'10'}];
 const converted=convertInsights(raw,accounts,{rate:5.4621});assert.equal(converted[0].nativeSpend,'16.88');assert.equal(raw[0].spend,'16.88');assert.equal(Number(converted[0].spend),16.88*5.4621);assert.equal(Number(converted[0].action_values[0].value),20*5.4621);
 const s=summarize([{payment_status:'PAID',amount:20000,netAmount:18000},{payment_status:'WAITING_PAYMENT',amount:7131}],converted);
 assert.equal(s.spend,Math.round(16.88*5.4621*100)+1000);assert.equal(s.pendingRevenue,7131);assert.equal(s.pix,2);assert.equal(s.profit,18000-s.spend-Math.round(s.spend*.12));assert.notEqual(s.roi,null);
 assert.throws(()=>convertInsights(raw,accounts,null));assert.throws(()=>convertInsights([{account_id:'3',spend:'1'}],[{id:'3',currency:'EUR'}],{rate:5}));
});
test('catalogo nao adiciona tudo por padrao, sanitiza configuracao e nao reintroduz reentregas',()=>{
 assert.ok(metrics.length>40);assert.ok(defaultLayout.length<metrics.length);assert.ok(!metrics.some(m=>/reentrega/i.test(m.label)));assert.deepEqual(normalizeLayout([{id:'profit',size:4},{id:'profit',size:2},{id:'bad',size:1},{id:'paid',size:9}]),[{id:'profit',size:4},{id:'paid',size:1}]);assert.deepEqual(normalizeLayout([]),[]);
});
test('metricas e graficos respeitam periodo, nao duplicam aliases Meta nem confundem ticket com ARPU',()=>{
 const paid={payment_status:'PAID',amount:10000,netAmount:9000,paid_at:Date.parse('2026-11-06T03:30:00Z'),created_at:1,items:[{title:'Escova',quantity:2}],attribution:{last:{utm_source:'facebook'}}},outside={...paid,paidInPeriod:false};const orders=[paid,outside,{payment_status:'WAITING_PAYMENT',amount:7131}];
 const data={orders,stats:summarize(orders,[{spend:'10'}]),meta:{available:true},metricInsights:[{actions:[{action_type:'lead',value:'3'},{action_type:'offsite_conversion.fb_pixel_lead',value:'3'}]}]};
 const v=dashboardValues(data);assert.equal(v.leads,3);assert.equal(v.cpa,1000);assert.equal(v.approval,.5);assert.equal(v.arpu,undefined);assert.deepEqual(chartRows('products',v.paidOrders),[['Escova',2]]);assert.equal(chartRows('hours',v.paidOrders)[0][1],1);assert.deepEqual(chartRows('sources',v.paidOrders),[['facebook',1]]);
});
