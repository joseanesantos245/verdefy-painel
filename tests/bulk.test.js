import test from 'node:test';import assert from 'node:assert/strict';import {buildBulkPlan,executeBulkPlan} from '../dist/modules/bulk-plan.js';
const detail=(id,fields={})=>({canManage:true,currency:'USD',campaign:{id,account_id:'123456',name:id,status:'ACTIVE',...fields}});
test('lote CBO preserva modalidade e exclui ABO, sem permissão e valores idênticos',()=>{
 const p=buildBulkPlan([detail('111111',{daily_budget:'500'}),detail('222222',{lifetime_budget:'1000'}),detail('333333'),{...detail('444444',{daily_budget:'500'}),canManage:false},detail('555555',{daily_budget:'1200'})],'budget','12');
 assert.deepEqual(p.entries.map(e=>[e.field,e.expected,e.value]),[['daily_budget','500',1200],['lifetime_budget','1000',1200]]);assert.equal(p.skipped.length,3);assert.ok(p.entries.every(e=>e.targetId===e.campaignId&&e.confirmed));assert.notEqual(p.entries[0].operationId,p.entries[1].operationId);
 assert.throws(()=>buildBulkPlan([detail('111111')],'budget',0));assert.equal(buildBulkPlan([detail('111111')],'activate').entries.length,0);
});
test('lote para no primeiro erro sem reenviar nem executar restantes; sucesso parcial explícito',async()=>{
 const entries=buildBulkPlan([detail('111111'),detail('222222'),detail('333333')],'pause').entries,calls=[];
 const r=await executeBulkPlan(entries,async b=>{calls.push(b);if(calls.length===2)throw Error('Resposta incerta');});
 assert.equal(calls.length,2);assert.deepEqual(r.results.map(r=>r.state),['confirmed','not-confirmed']);assert.deepEqual(r.notExecuted.map(r=>r.id),['333333']);assert.equal(calls[0].name,undefined);assert.equal(calls[0].field,'status');assert.equal(calls[0].value,'PAUSED');
});
