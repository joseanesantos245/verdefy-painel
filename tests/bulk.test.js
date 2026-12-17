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
import {backgroundBulkStatus,limitConcurrency} from '../dist/modules/ad-action.js';
test('pausar selecionadas roda em segundo plano, no máximo 3 por vez, e avisa só no fim com as falhas',async()=>{
 let active=0,peak=0;const sent=[];
 const items=['1','2','3','4','5','6','7'].map(id=>({key:'bulk-acc:'+id,id}));
 const settled=await new Promise(resolve=>backgroundBulkStatus(items,'PAUSED',async(item,want)=>{active++;peak=Math.max(peak,active);await new Promise(r=>setTimeout(r,5));active--;sent.push([item.id,want]);if(item.id==='4')throw Error('Sem permissao');return {value:want};},{onSettled:resolve}));
 assert.equal(peak,3);assert.equal(sent.length,7);assert.ok(sent.every(([,w])=>w==='PAUSED'));
 assert.deepEqual(settled.failed.map(f=>f.item.id),['4']);assert.equal(settled.failed[0].error.message,'Sem permissao');
});
test('lote vazio e status inválido',async()=>{
 const r=await new Promise(resolve=>backgroundBulkStatus([],'ACTIVE',()=>{},{onSettled:resolve}));assert.deepEqual(r.failed,[]);
 assert.throws(()=>backgroundBulkStatus([{key:'x'}],'DELETED',()=>{}));
 const run=limitConcurrency(1),order=[];await Promise.all([run(async()=>{await new Promise(r=>setTimeout(r,5));order.push(1);}),run(async()=>order.push(2))]);assert.deepEqual(order,[1,2]);
});
