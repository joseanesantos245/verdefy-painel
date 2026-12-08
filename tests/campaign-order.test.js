import test from 'node:test';import assert from 'node:assert/strict';import {orderCampaignOptions} from '../dist/modules/campaign-order.js';
test('campanhas gastando ficam em cima (maior gasto primeiro), depois ativas e por fim as demais',()=>{
 const campaigns=[{id:'1',account_id:'9',name:'Pausada',status:'PAUSED'},{id:'2',account_id:'9',name:'Ativa sem gasto',effective_status:'ACTIVE'},{id:'3',account_id:'9',name:'Gasta pouco',status:'ACTIVE'},{id:'4',account_id:'9',name:'Gasta muito',status:'ACTIVE'},{id:'5',account_id:'8',name:'Mesmo ID em outra conta',status:'PAUSED'}];
 const reports=[{id:'3',account_id:'9',stats:{spend:500}},{id:'4',account_id:'9',stats:{spend:1800}},{id:'5',account_id:'9',stats:{spend:9999}},{id:'1',account_id:'9',stats:{spend:0}},{id:'2',account_id:'9',stats:{spend:null}}];
 const out=orderCampaignOptions(campaigns,reports);
 assert.deepEqual(out.map(c=>c.id+':'+c.account_id),['4:9','3:9','2:9','1:9','5:8']);
 assert.deepEqual(out.map(c=>c.spending),[true,true,false,false,false]);
 assert.equal(out[2].active,true);assert.equal(out[3].active,false);
 assert.deepEqual(orderCampaignOptions(campaigns).map(c=>c.id),['2','3','4','1','5']);
});
