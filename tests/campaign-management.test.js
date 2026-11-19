import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {campaignManagement} from '../services/meta/src/central-campaigns.js';
import entry from '../services/meta/entry.js';
test('entrada de produção bloqueia POST sem sessão e rejeita outras ações',async()=>{
 const request=path=>new Request('https://meta.internal'+path,{method:'POST',headers:{Origin:'https://verdefy-painel.pages.dev','Content-Type':'application/json'},body:'{}'});
 assert.equal((await entry.fetch(request('/api/central-meta/campaign-update'),{},{})).status,401);
 assert.equal((await entry.fetch(request('/api/central-meta/ads'),{},{})).status,405);
});
function setup({manage=true,uncertain=false}={}){
  const db=new DatabaseSync(':memory:'),state={campaign:{id:'123456',account_id:'987654',status:'ACTIVE',daily_budget:'1263'},adset:{id:'234567',account_id:'987654',campaign_id:'123456',daily_budget:'500',status:'ACTIVE'},ad:{id:'345678',account_id:'987654',campaign_id:'123456',adset_id:'234567',status:'ACTIVE',effective_status:'CAMPAIGN_PAUSED'}},writes=[];
  const env={CENTRAL_ADMIN_EMAIL:'admin@example.invalid',DB:{prepare(sql){return{args:[],bind(...args){this.args=args;return this;},async run(){return db.prepare(sql).run(...this.args);},async first(){return db.prepare(sql).get(...this.args);}};}}};
  const fake=async(url,options)=>{assert.ok(!String(url).includes('fake-token'));const path=new URL(url).pathname.split('/').pop();if(path==='permissions')return Response.json({data:manage?[{permission:'ads_management',status:'granted'}]:[]});if(options.method==='POST'){writes.push(Object.fromEntries(options.body));if(uncertain)throw Error('network timeout');Object.assign(path===state.campaign.id?state.campaign:path===state.ad.id?state.ad:state.adset,Object.fromEntries(options.body));return Response.json({success:true});}return Response.json(path==='123456'?state.campaign:path==='345678'?state.ad:state.adset);};
  const base={accountId:'987654',campaignId:'123456',targetId:'123456',field:'daily_budget',value:1500,expected:'1263',confirmed:true,operationId:'isolated-operation-1234'};
  const request=(body=base,origin='https://verdefy-painel.pages.dev')=>new Request('https://meta.internal/api/central-meta/campaign-update',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
  return {db,state,writes,env,fake,base,request,connection:async()=>({token:'fake-token',source:'general'})};
}
test('edição exige permissão, origem, campos restritos e vínculo correto antes de qualquer escrita',async()=>{const original=global.fetch;let s;try{
  s=setup({manage:false});global.fetch=s.fake;assert.equal((await campaignManagement(s.request(),s.env,s.connection)).status,403);assert.equal(s.writes.length,0);s.db.close();
  s=setup();global.fetch=s.fake;for(const [body,origin,code] of [[s.base,'https://evil.invalid',403],[{...s.base,value:-1},undefined,400],[{...s.base,field:'spend_cap'},undefined,400],[{...s.base,confirmed:false},undefined,400],[{...s.base,accountId:'555555'},undefined,403],[{...s.base,expected:'500'},undefined,409],[{...s.base,targetId:'234567'},undefined,403]]){assert.equal((await campaignManagement(s.request(body,origin),s.env,s.connection)).status,code);}assert.equal(s.writes.length,0);
}finally{global.fetch=original;s?.db.close();}});
test('orçamento usa centavos, registra auditoria, confirma leitura e rejeita repetição',async()=>{const s=setup(),original=global.fetch;try{global.fetch=s.fake;let r=await campaignManagement(s.request(),s.env,s.connection);assert.equal(r.status,200);assert.deepEqual(s.writes,[{daily_budget:'1500'}]);assert.equal(s.db.prepare('SELECT state FROM central_campaign_audit').get().state,'confirmed');r=await campaignManagement(s.request({...s.base,expected:'1500',value:1700}),s.env,s.connection);assert.equal(r.status,409);assert.equal(s.writes.length,1);}finally{global.fetch=original;s.db.close();}});
test('resposta incerta não repete alteração e mantém auditoria para reconciliação',async()=>{const s=setup({uncertain:true}),original=global.fetch;try{global.fetch=s.fake;assert.equal((await campaignManagement(s.request(),s.env,s.connection)).status,502);assert.equal(s.db.prepare('SELECT state FROM central_campaign_audit').get().state,'unconfirmed');assert.equal((await campaignManagement(s.request(),s.env,s.connection)).status,409);assert.equal(s.writes.length,1);}finally{global.fetch=original;s.db.close();}});
test('status pode pausar/ativar apenas campanha e não aceita exclusão',async()=>{const s=setup(),original=global.fetch;try{global.fetch=s.fake;assert.equal((await campaignManagement(s.request({...s.base,field:'status',value:'DELETED',expected:'ACTIVE'}),s.env,s.connection)).status,400);assert.equal((await campaignManagement(s.request({...s.base,field:'status',value:'PAUSED',expected:'ACTIVE'}),s.env,s.connection)).status,200);assert.deepEqual(s.writes,[{status:'PAUSED'}]);}finally{global.fetch=original;s.db.close();}});

test('orçamento de conjunto respeita campanha e preserva modalidade vitalícia',async()=>{const s=setup(),original=global.fetch;try{global.fetch=s.fake;delete s.state.campaign.daily_budget;delete s.state.adset.daily_budget;s.state.adset.lifetime_budget='50000';const body={...s.base,targetId:'234567',field:'lifetime_budget',expected:'50000',value:60000};assert.equal((await campaignManagement(s.request(body),s.env,s.connection)).status,200);assert.deepEqual(s.writes,[{lifetime_budget:'60000'}]);assert.equal((await campaignManagement(s.request({...body,field:'daily_budget',expected:'',value:1000,operationId:'another-isolated-1234'}),s.env,s.connection)).status,400);}finally{global.fetch=original;s.db.close();}});

test('status de conjunto e anúncio valida conta, campanha e pai; orçamento CBO não impede pausar filhos',async()=>{
 const original=global.fetch;const s=setup();try{global.fetch=s.fake;s.state.campaign.status='PAUSED';
  for(const [level,targetId] of [['adset','234567'],['ad','345678']]){const body={...s.base,level,targetId,field:'status',expected:'ACTIVE',value:'PAUSED',operationId:'isolated-'+level+'-status-1234'};
   assert.equal((await campaignManagement(s.request(body),s.env,s.connection)).status,200);
  }
  assert.deepEqual(s.writes,[{status:'PAUSED'},{status:'PAUSED'}]);assert.equal(s.state.campaign.status,'PAUSED');assert.equal(s.state.campaign.daily_budget,'1263');
 }finally{global.fetch=original;s.db.close();}
});
test('filhos rejeitam orçamento, vínculo estranho, status excluído e concorrência antes de escrever',async()=>{
 const original=global.fetch,s=setup();try{global.fetch=s.fake;const b={...s.base,level:'ad',targetId:'345678',field:'status',expected:'ACTIVE',value:'PAUSED'};
  assert.equal((await campaignManagement(s.request({...b,field:'daily_budget',value:1000}),s.env,s.connection)).status,400);
  s.state.ad.campaign_id='999999';assert.equal((await campaignManagement(s.request(b),s.env,s.connection)).status,403);s.state.ad.campaign_id='123456';
  s.state.adset.account_id='999999';assert.equal((await campaignManagement(s.request(b),s.env,s.connection)).status,403);s.state.adset.account_id='987654';
  assert.equal((await campaignManagement(s.request({...b,value:'DELETED'}),s.env,s.connection)).status,400);
  assert.equal((await campaignManagement(s.request({...b,expected:'PAUSED'}),s.env,s.connection)).status,409);assert.equal(s.writes.length,0);
 }finally{global.fetch=original;s.db.close();}
});
