import {test} from 'node:test';import assert from 'node:assert/strict';import {selectData,summarize} from '../dist/modules/model.js';
test('campanhas múltiplas e produtos múltiplos combinam por interseção sem duplicar pedido',()=>{
 const campaigns=[{id:'100001',account_id:'900001'},{id:'100002',account_id:'900001'},{id:'100003',account_id:'900001'}],mapping=campaigns.map((c,i)=>({account_id:c.account_id,campaign_id:c.id,project_id:i===2?'001':'002'}));
 const orders=campaigns.map((c,i)=>({id:String(i),project:i===2?'001':'002',attribution:{last:{utm_id:c.id}},payment_status:'PAID',amount:10000,netAmount:9000,items:[{productId:i===2?'product-b':'product-a'},{productId:'bump-a'}]}));orders.push({id:'no-utm',project:'002',items:[{productId:'product-a'}],payment_status:'WAITING_PAYMENT',amount:10000});
 const insights=campaigns.map(c=>({account_id:c.account_id,campaign_id:c.id,spend:'10'})),base={business:'all',account:'900001',campaign:'100001,100002',project:'002',products:'product-a,bump-a'};
 let r=selectData(orders,insights,campaigns,mapping,base);assert.equal(r.orders.length,2);assert.equal(r.insights.length,2);assert.equal(summarize(r.orders,r.insights).revenue,20000);assert.equal(summarize(r.orders,r.insights).spend,2000);
 r=selectData(orders,insights,campaigns,mapping,{...base,products:'product-b'});assert.equal(r.orders.length,0);
 for(const overrides of [{campaign:''},{project:''},{products:''}])assert.equal(selectData(orders,insights,campaigns,mapping,{...base,...overrides}).orders.length,0);
 r=selectData(orders,insights,campaigns,mapping,{business:'all',account:'all',campaign:'all',project:'all',products:'all'});assert.equal(r.orders.length,4);assert.equal(r.insights.length,3);
});

import {MultiSelect} from '../dist/multiselect.js';
test('seleção de campanhas é preservada enquanto produtos deixam opções temporariamente vazias',()=>{const picker=Object.create(MultiSelect.prototype);picker.selected=['a','b'];picker.allLabel='Todas';picker.options=[{id:'a',name:'A'},{id:'b',name:'B'}];picker.render=()=>{};assert.equal(picker.value(),'a,b');picker.setOptions([]);assert.equal(picker.value(),'');assert.equal(picker.label(),'Nenhum selecionado');picker.setOptions([{id:'a',name:'A'},{id:'b',name:'B'}]);assert.equal(picker.value(),'a,b');assert.equal(picker.label(),'2 selecionados');});
