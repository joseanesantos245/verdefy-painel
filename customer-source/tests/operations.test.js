import test from 'node:test';import assert from 'node:assert/strict';
import {validateExpense,expensesInPeriod,withExpenses} from '../dist/modules/expenses.js';
import {selectedColumns,defaultColumns} from '../dist/modules/column-preferences.js';
import {hourlyProfit} from '../dist/modules/hourly-profit.js';
const day=(d)=>Date.parse(d+'T03:00:00Z');
test('despesa mensal é rateada por dia e avulsa entra no dia',()=>{
 const list=[validateExpense({name:'Ferramenta',type:'monthly',amount:300,date:'2026-11-01'}),validateExpense({name:'Frete',type:'once',amount:45.5,date:'2026-11-10'}),validateExpense({name:'Antiga',type:'monthly',amount:900,date:'2026-01-01',until:'2026-10-31'})];
 assert.equal(expensesInPeriod(list,{start:day('2026-11-10'),end:day('2026-11-11')}).total,1000+4550);
 assert.equal(expensesInPeriod(list,{start:day('2026-11-01'),end:day('2026-12-01')}).total,30000+4550);
 assert.equal(expensesInPeriod(list,{start:day('2026-10-31'),end:day('2026-11-01')}).total,Math.round(90000/31));
});
test('lucro real só com o recorte da operação inteira',()=>{
 const list=[validateExpense({name:'X',type:'once',amount:10,date:'2026-11-10'})],p={start:day('2026-11-10'),end:day('2026-11-11')},all={business:'all',account:'all',campaign:'all',project:'all',products:'all'};
 assert.equal(withExpenses({profit:5000},list,p,all).realProfit,4000);
 const f=withExpenses({profit:5000},list,p,{...all,campaign:'123'});assert.equal(f.realProfit,null);assert.equal(f.expenses,null);
 assert.equal(withExpenses({profit:null},list,p,all).realProfit,null);
});
test('despesa inválida é recusada',()=>{for(const d of [{name:'',type:'once',amount:1,date:'2026-11-01'},{name:'a',type:'x',amount:1,date:'2026-11-01'},{name:'a',type:'once',amount:0,date:'2026-11-01'},{name:'a',type:'monthly',amount:1,date:'2026-11-05',until:'2026-11-01'}])assert.throws(()=>validateExpense(d));});
test('coluna Veiculação entra como 2ª coluna uma única vez',()=>{
 const mem=new Map(),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
 assert.deepEqual(defaultColumns('campaigns').slice(0,3),['status','delivery','name']);
 mem.set('verdefy:table-columns:v1',JSON.stringify({campaigns:['status','name','spend']}));
 assert.deepEqual(selectedColumns('campaigns',storage),['status','delivery','name','spend']);
 mem.set('verdefy:table-columns:v1',JSON.stringify({campaigns:['status','name','spend']}));
 assert.deepEqual(selectedColumns('campaigns',storage),['status','name','spend']);
});
test('relatório diário soma gasto e vendas por dia',()=>{
 const acc=[{id:'1',currency:'BRL',timezone_name:'America/Fortaleza',taxPercent:10}],p={start:day('2026-11-10'),end:day('2026-11-12')};
 const rows=[{account_id:'1',date_start:'2026-11-10',hourly_stats_aggregated_by_advertiser_time_zone:'10:00:00 - 10:59:59',spend:'10'},{account_id:'1',date_start:'2026-11-11',hourly_stats_aggregated_by_advertiser_time_zone:'21:00:00 - 21:59:59',spend:'5'}];
 const orders=[{payment_status:'PAID',paid_at:day('2026-11-11')+22*3600000,amount:10000,netAmount:9000}];
 const h=hourlyProfit(orders,rows,acc,null,p);
 assert.deepEqual(h.days.map(d=>[d.date,d.spend,d.tax,d.paid,d.revenue,d.profit]),[['2026-11-10',1000,100,0,0,-1100],['2026-11-11',500,50,1,10000,8450]]);
 assert.equal(h.bins[22].paid,1);
});
