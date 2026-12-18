import test from 'node:test';import assert from 'node:assert/strict';import {metricTotals} from '../dist/modules/column-totals.js';import {formatMetric} from '../dist/modules/column-metrics.js';
test('totais somam o somável e recalculam taxas a partir das somas',()=>{
 const t=metricTotals([{spend:100,paid:2,revenue:300,net:250,profit:120,roasMeta:2,clicks:50,impressions:1000,reach:900},{spend:50,paid:0,revenue:0,net:0,profit:-60,roasMeta:null,clicks:10,impressions:500,reach:400}]);
 assert.equal(t.spend,150);assert.equal(t.paid,2);assert.equal(t.profit,60);assert.equal(t.cpa,75);assert.equal(t.roas,2);assert.equal(t.roi,1+60/190);assert.equal(t.margin,60/250);
 assert.equal(t.roasMeta,200/150);assert.equal(t.ctr,60/1500);assert.equal(t.cpm,100);assert.equal('reach' in t,false);
});
test('totais não inventam zero quando nenhuma linha tem o dado',()=>{const t=metricTotals([{spend:10,profit:null},{spend:5}]);assert.equal(t.profit,null);assert.equal(t.roi,null);assert.equal(t.leads,null);});
test('data curta no ano atual',()=>{const now=new Date();now.setHours(9,5,0,0);assert.match(formatMetric('updated',now.getTime()),/^\d{2}\/\d{2} 09:05$/);});
test('ROI espelhado: 1 = empate; lucro 1,44; prejuízo 18/12 → −3,21; sem venda → —; sem líquido → —',()=>{const r=t=>Math.round(t.roi*100)/100;assert.equal(r(metricTotals([{spend:55,net:89,profit:89-55-6.6}])),1.44);assert.equal(r(metricTotals([{spend:257.31,net:89.90,profit:89.90-257.31-30.88}])),-3.21);assert.equal(r(metricTotals([{spend:276,net:89.90,profit:89.90-276-33.12}])),-3.44);assert.equal(metricTotals([{spend:100,net:0,profit:-112}]).roi,null);assert.equal(metricTotals([{spend:100,net:112,profit:0}]).roi,1);assert.equal(metricTotals([{spend:100,profit:-50}]).roi,null);});
