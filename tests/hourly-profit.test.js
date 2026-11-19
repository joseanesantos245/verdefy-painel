import {centralMeta} from '../services/meta/src/central-meta.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {hourlyRange,bucketTime,hourlyProfit,alignHourlySales} from '../dist/modules/hourly-profit.js';
import {readHourly} from '../services/meta/src/hourly.js';
import {resizeWidget,normalizeLayout} from '../dist/modules/dashboard-metrics.js';
const period={start:Date.parse('2026-11-06T00:00:00-03:00'),end:Date.parse('2026-11-07T00:00:00-03:00')};
const accounts=[{id:'123456',currency:'USD',timezone_name:'America/Recife'},{id:'654321',currency:'BRL',timezone_name:'America/Los_Angeles'}];
const row=(id,date,h,spend)=>({account_id:id,campaign_id:'111111',date_start:date,hourly_stats_aggregated_by_advertiser_time_zone:h+':00:00 - '+h+':59:59',spend});
test('hourly aligns Meta account dates and actual paid time to Fortaleza, without allocating daily spend',()=>{
 assert.deepEqual(hourlyRange(period,'America/Los_Angeles'),{since:'2026-11-05',until:'2026-11-06'});
 const rows=[row('123456','2026-11-06','09','10'),row('654321','2026-11-05','19','2'),row('654321','2026-11-06','20','99')];
 const orders=[{payment_status:'PAID',paid_at:Date.parse('2026-11-06T09:30:00-03:00'),amount:10000,netAmount:9000},{payment_status:'WAITING_PAYMENT',amount:10000},{payment_status:'PAID',paidInPeriod:false,amount:12345}];
 const result=hourlyProfit(orders,rows,accounts,{rate:5},period);assert.equal(result.bins.length,24);assert.equal(result.bins[0].spend,200);assert.equal(result.bins[9].spend,5000);assert.equal(result.bins[9].profit,3400);assert.equal(result.bins[9].grossProfit,4400);assert.equal(result.bins[0].profit,-224);assert.equal(result.bins[1].profit,0);assert.equal(result.netAvailable,true);
});
test('hourly rejects missing currency, timezone ambiguity, invalid dates and long periods; unknown net is not zero',()=>{
 assert.throws(()=>hourlyRange({start:0,end:period.end},'America/Recife'),/31/);
 assert.throws(()=>hourlyRange({start:period.start,end:period.start+32*86400000},'America/Recife'),/31/);
 assert.throws(()=>bucketTime('2026-11-01','01:00:00 - 01:59:59','America/Los_Angeles'),/ambíguo/);
 assert.throws(()=>bucketTime('2026-11-06','25:00:00 - 25:59:59','America/Recife'));
 assert.throws(()=>hourlyProfit([], [row('123456','2026-11-06','09','10')],accounts,null,period));
 const result=hourlyProfit([{payment_status:'PAID',paid_at:period.start,amount:10000,missingFee:true}],[],accounts,null,period);assert.equal(result.netAvailable,false);assert.equal(result.bins[0].profit,null);assert.equal(result.bins[0].grossProfit,10000);
 const rounded=hourlyProfit([],Array.from({length:24},(_,h)=>row('123456','2026-11-06',String(h).padStart(2,'0'),'0.01')),accounts,{rate:5.5013},period);assert.equal(rounded.bins.reduce((n,b)=>n+b.spend,0),132);assert.equal(rounded.bins.reduce((n,b)=>n+b.tax,0),16);
});
test('hourly Graph query is read-only, paginated, bounded and carries no credentials in URL',async()=>{
 let calls=0;const previous=global.fetch;global.fetch=async(url,opts)=>{calls++;const u=new URL(url);assert.ok(u.pathname.endsWith('/act_123456/insights'));assert.equal(opts.method,undefined);assert.equal(opts.headers.Authorization,'Bearer isolated');assert.equal(u.searchParams.has('access_token'),false);assert.equal(u.searchParams.get('time_increment'),'1');assert.equal(u.searchParams.get('breakdowns'),'hourly_stats_aggregated_by_advertiser_time_zone');return Response.json({data:[{spend:'1'}],...(calls===1?{paging:{next:'ignored',cursors:{after:'safe-cursor'}}}:{})});};
 const url=new URL('https://meta.internal/hourly?account=123456&since=2026-11-06&until=2026-11-06');
 try{const result=await readHourly(url,{},async()=>({token:'isolated'}));assert.equal(result.status,200);assert.equal((await result.json()).data.length,2);assert.equal(calls,2);url.searchParams.set('since','2026-02-30');assert.equal((await readHourly(url,{},async()=>{throw Error('must not read credentials');})).status,400);assert.equal(calls,2);global.fetch=async()=>Response.json({error:{code:4}},{status:429});url.searchParams.set('since','2026-11-06');assert.equal((await readHourly(url,{},async()=>({token:'isolated'}))).status,502);}finally{global.fetch=previous;}
});
test('resize preserves existing layouts, bounds both dimensions and supports three columns',()=>{
 const legacy=[{id:'profit',size:2}];assert.deepEqual(normalizeLayout(legacy),legacy);assert.deepEqual(resizeWidget(legacy[0],3,2),{id:'profit',size:3,rows:2});assert.deepEqual(resizeWidget({id:'profitHours',size:2},9,0,2),{id:'profitHours',size:2,rows:2});assert.equal(resizeWidget({id:'profit',size:1},-4,100).rows,8);assert.deepEqual(normalizeLayout([{id:'profitHours',size:3,rows:1},{id:'paid',size:1,rows:999}]),[{id:'profitHours',size:3,rows:2},{id:'paid',size:1}]);
});

test('hourly connector blocks missing session before reading token or calling Meta',async()=>{
 const result=await centralMeta(new Request('https://meta.internal/api/central-meta/hourly?account=123456&since=2026-11-06&until=2026-11-06'),{CENTRAL_ACCESS_AUD:'isolated'},async()=>{throw Error('No credential read allowed');});assert.equal(result.status,401);
});

test('progressive hourly chart uses the same sales snapshot as the displayed summary',()=>{
 const order={payment_status:'PAID',paid_at:period.start,amount:10000,netAmount:9000};
 const later=hourlyProfit([order],[],accounts,null,period);assert.equal(later.bins[0].profit,9000);
 const shown=alignHourlySales(later,[],period);assert.equal(shown.bins[0].profit,0);assert.equal(later.bins[0].profit,9000);
 const current=alignHourlySales(shown,[order],period);assert.equal(current.bins[0].profit,9000);assert.throws(()=>alignHourlySales({available:true,bins:[]},[],period));
});
