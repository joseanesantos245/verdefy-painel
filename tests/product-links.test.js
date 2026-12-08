import test from 'node:test';import assert from 'node:assert/strict';
import {soldProducts,productKey,productCampaignKeys,itemMatches} from '../dist/modules/product-links.js';
import {selectData,summarize} from '../dist/modules/model.js';
const campaigns=[{id:'100001',account_id:'900001',name:'CBO escova'},{id:'100002',account_id:'900001',name:'CBO moldes'},{id:'100003',account_id:'900002',name:'CBO escova'}];
const preta={title:'Escova Modeladora GOKOCO - Preta x1 · Bivolt'},rosa={title:'Escova Modeladora GOKOCO - Rosa x1 · Bivolt'},moldes={productId:'moldes-natal:combo',title:'Moldes de Natal - Super Combo'};
const orders=[
 {items:[preta,{...preta}],tracking:{utm_id:'100001'},at:10},
 {items:[rosa],tracking:{utm_campaign:'qualquer nome|100003'},at:30},
 {items:[{...moldes,title:'Moldes de Natal - Super Combo Vila Encantada'}],tracking:{utm_id:'100002'},at:20},
 {items:[moldes],tracking:{utm_id:'100002'},at:5},
 {items:[preta],tracking:{utm_campaign:'CBO escova'},at:8},
 {items:[preta],tracking:null,at:9},
];
test('produtos vendidos: ID quando existe, senão nome exato; campanhas pelo vínculo exato',()=>{
 const list=soldProducts(orders,campaigns),byName=n=>list.find(p=>p.name===n);
 assert.deepEqual(list.map(p=>p.name),['Escova Modeladora GOKOCO - Rosa x1 · Bivolt','Moldes de Natal - Super Combo Vila Encantada','Escova Modeladora GOKOCO - Preta x1 · Bivolt']);
 assert.equal(byName(preta.title).orders,3,'item repetido no mesmo pedido conta um pedido');
 assert.deepEqual(byName(preta.title).campaigns,[{account_id:'900001',id:'100001'}],'nome de campanha repetido em duas contas não liga; pedido sem UTM não liga');
 assert.deepEqual(byName(rosa.title).campaigns,[{account_id:'900002',id:'100003'}]);
 const m=list.find(p=>p.productId==='moldes-natal:combo');assert.equal(m.orders,2,'mesmo ID com nomes diferentes é um produto só');assert.equal(m.name,'Moldes de Natal - Super Combo Vila Encantada','nome mais recente');
 assert.notEqual(productKey(preta),productKey(rosa),'variações com nomes diferentes não se juntam');
 assert.match(productKey(preta),/^p[0-9a-f]{16}$/);
});
test('filtro por produto vendido restringe pedidos, campanhas, gasto e funil',()=>{
 const list=soldProducts(orders,campaigns),key=productKey(preta);
 assert.equal(itemMatches(key,preta),true);assert.equal(itemMatches(key,rosa),false);assert.equal(itemMatches('moldes-natal:combo',moldes),true);
 const linked=productCampaignKeys(list,key);assert.deepEqual([...linked],['900001:100001']);assert.equal(productCampaignKeys(list,'all'),null);
 const storeOrders=orders.map((o,i)=>({id:String(i),items:o.items,attribution:{last:o.tracking},payment_status:'PAID',amount:10000,netAmount:9000,project:'s'}));
 const insights=campaigns.map(c=>({account_id:c.account_id,campaign_id:c.id,spend:'10',inline_link_clicks:'5'}));
 const filters={business:'all',account:'all',campaign:'all',project:'all',products:key};Object.defineProperty(filters,'productCampaigns',{value:linked,enumerable:false});
 const r=selectData(storeOrders,insights,campaigns,[],filters);
 assert.deepEqual(r.campaigns.map(c=>c.id),['100001']);assert.deepEqual(r.insights.map(i=>i.campaign_id),['100001']);
 assert.equal(r.orders.length,3,'pedidos do produto, inclusive sem campanha identificada');assert.equal(summarize(r.orders,r.insights).spend,1000);
 assert.equal(JSON.stringify(filters).includes('productCampaigns'),false);
 const none=selectData(storeOrders,insights,campaigns,[],{...filters});assert.equal(none.insights.length,3,'sem vínculo calculado, gasto não é restringido');
});
import {productGroup} from '../dist/modules/product-links.js';
test('projeto do produto: prefixo do ID da loja; sem prefixo, a integração do pedido',()=>{
 const names=new Map([['src_abc','Moldes de Natal']]);
 assert.equal(productGroup({productId:'moldes-natal:combo'},'src_abc',names).name,'Moldes Natal');
 assert.equal(productGroup({productId:'gokoco:escova'},'src_x').id,productGroup({title:'Escova sem ID'},'gokoco').id,'mesma chave exata');
 assert.equal(productGroup({title:'Qualquer'},'src_abc',names).name,'Moldes de Natal');
 assert.notEqual(productGroup({title:'Escova'},'gokoco').id,productGroup({title:'Escova'},'gokoco-2').id,'nada por nome parecido');
 const list=soldProducts([{items:[{productId:'moldes-natal:combo',title:'Combo'}],source:'src_abc',at:2},{items:[{title:'Escova Preta'}],source:'gokoco',at:1}],[],names);
 assert.deepEqual(list.map(p=>p.group.name),['Moldes Natal','Gokoco']);
});
import {productPixels} from '../dist/modules/product-links.js';
test('pixel do site liga o produto às campanhas das visitas, mesmo com Pix sem UTM; ID antigo sem ":" segue o prefixo da loja',()=>{
 const cat=[{id:'200001',account_id:'900001',name:'27/11 CBO'},{id:'200002',account_id:'900001',name:'outra'}];
 const orders=[{items:[{productId:'moldes-natal:combo',title:'Combo'}],tracking:{verdefy_pixel:'px1'},source:'src_a',at:3},{items:[{productId:'moldes-natal:basico',title:'Básico'}],tracking:{},source:'src_a',at:2},{items:[{productId:'moldes-natal-combo',title:'Combo antigo'}],tracking:{},source:'src_a',at:1},{items:[{productId:'gokoco:escova',title:'Escova'}],tracking:{},source:'src_a',at:4}];
 const list=soldProducts(orders,cat,new Map([['src_a','Gokoco']]),new Map([['px1',new Set(['200001','999999'])],['px2',new Set(['200002'])]]));
 const by=id=>list.find(p=>p.productId===id);
 assert.deepEqual(by('moldes-natal:combo').campaigns,[{account_id:'900001',id:'200001'}],'só campanhas do pixel do pedido e existentes no catálogo');
 assert.deepEqual(by('moldes-natal:basico').campaigns,[{account_id:'900001',id:'200001'}],'variação do mesmo projeto herda o site do projeto');
 assert.equal(by('moldes-natal-combo').group.name,'Moldes Natal');assert.equal(by('gokoco:escova').campaigns.length,0,'sem pixel, sem vínculo');
 assert.deepEqual([...productPixels(list,by('moldes-natal:combo').id)],['px1']);assert.equal(productPixels(list,'all'),null);
});
