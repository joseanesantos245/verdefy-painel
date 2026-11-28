import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {provisioner} from '../services/customer-provisioner/core.js';
import runtime from '../services/customer-installation/worker.js';
import {customerAuth} from '../services/customer-auth/worker.js';
import {installationRequest,publicInstallation} from '../services/customer-auth/installations.js';
import {withInstallation} from '../services/customer-auth/provisioning.js';

function database(){
 const sql=new DatabaseSync(':memory:');
 return {prepare(query){const s=sql.prepare(query);let args=[];return {
  bind(...v){args=v;return this;},first(){return s.get(...args)||null;},all(){return {results:s.all(...args)};},
  run(){return {meta:{changes:s.run(...args).changes}};}};},
  async batch(rows){sql.exec('BEGIN');try{const result=rows.map(r=>r.run());sql.exec('COMMIT');return result;}
  catch(e){sql.exec('ROLLBACK');throw e;}}};
}

function fixture(){
 const env={REGISTRY:database(),CF_API_TOKEN:'mock-secret',CF_ACCOUNT_ID:'0'.repeat(32),
  PORTAL_ORIGIN:'https://portal.invalid',PROVISIONER_NAME:'verdefy-provisioner',MAX_INSTALLATIONS:'5'};
 const databases=new Map(),workers=new Map(),settings={bindings:[{name:'CF_API_TOKEN',type:'secret_text'},
  {name:'REGISTRY',type:'d1',id:crypto.randomUUID()}]},calls=[];
 let failUpload=false;
 const ok=result=>Response.json({success:true,result});
 const transport=async(input,options={})=>{
  const u=new URL(input),p=u.pathname.replace('/client/v4/accounts/'+env.CF_ACCOUNT_ID,'');
  assert.equal(u.origin,'https://api.cloudflare.com');
  assert.equal(options.headers.Authorization,'Bearer mock-secret');
  calls.push({path:p,method:options.method});
  if(p==='/d1/database'&&options.method==='GET')return ok([...databases.values()].filter(x=>x.name===u.searchParams.get('name')));
  if(p==='/d1/database'&&options.method==='POST'){
   const {name}=JSON.parse(options.body);const d={name,uuid:crypto.randomUUID(),db:database()};databases.set(d.uuid,d);return ok({name,uuid:d.uuid});
  }
  const m=/^\/workers\/scripts\/([\w-]+)(\/settings|\/subdomain|\/schedules)?$/.exec(p);
  assert.ok(m,'unexpected Cloudflare route');
  if(m[1]===env.PROVISIONER_NAME){
   if(options.method==='GET')return ok(settings);
   const next=JSON.parse(await options.body.get('settings').text());
   assert.ok(next.bindings.filter(b=>b.type==='inherit').some(b=>b.name==='CF_API_TOKEN'));
   for(const b of next.bindings.filter(b=>b.type==='service')){
    const w=workers.get(b.service);assert.ok(w);
    env[b.name]={fetch:req=>runtime.fetch(req,w.env,{waitUntil:p=>p.catch(()=>{})})};
   }
   settings.bindings=next.bindings.map(b=>b.type==='inherit'?settings.bindings.find(old=>old.name===b.name):b);
   return ok(settings);
  }
  if(!m[2]&&options.method==='PUT'){
   const meta=JSON.parse(await options.body.get('metadata').text());
   const instance={DB:databases.get(meta.bindings.find(b=>b.name==='DB').id).db};
   for(const b of meta.bindings)if(b.text)instance[b.name]=b.text;
   workers.set(m[1],{bindings:meta.bindings,env:instance});
   if(failUpload){failUpload=false;return Response.json({success:false},{status:500});}
   return ok({id:crypto.randomUUID()});
  }
  if(m[2]==='/settings')return workers.has(m[1])?ok(workers.get(m[1])):Response.json({success:false},{status:404});
  assert.ok(workers.has(m[1]));return ok({});
 };
 const call=(owner,path='/ensure',method='POST')=>provisioner(new Request('https://provision.internal'+path,
  {method,headers:{'X-Verdefy-Customer':owner}}),env,'export default {}',transport);
 const complete=async owner=>{let state;for(let i=0;i<6;i++){state=await(await call(owner)).json();if(state.ready)return state;}
  assert.fail('provisioning did not finish: '+state.stage);};
 return {env,databases,workers,calls,call,complete,fail:()=>{failUpload=true;}};
}

test('automatic provisioning resumes ambiguous uploads, preserves keys and isolates customers',async()=>{
 const f=fixture(),a=crypto.randomUUID(),b=crypto.randomUUID();
 assert.equal((await f.call(a)).status,202);
 f.fail();assert.equal((await f.call(a)).status,503);
 const saved=[...f.workers.values()][0].env.WEB_PUSH_VAPID;
 await f.env.REGISTRY.prepare('UPDATE installations SET retry_at=0 WHERE owner=?').bind(a).run();
 const stateA=await f.complete(a),stateB=await f.complete(b);
 assert.notEqual(stateA.handle,stateB.handle);assert.equal(f.databases.size,2);
 assert.equal([...f.workers.values()][0].env.WEB_PUSH_VAPID,saved);
 assert.notEqual([...f.workers.values()][0].env.META_TOKEN_ENCRYPTION_KEY,[...f.workers.values()][1].env.META_TOKEN_ENCRYPTION_KEY);
 assert.notEqual([...f.workers.values()][0].env.WEB_PUSH_VAPID,[...f.workers.values()][1].env.WEB_PUSH_VAPID);
 assert.equal(f.calls.filter(c=>c.method==='PUT'&&!c.path.endsWith('/schedules')).length,2);
 const count=f.calls.length;assert.equal((await(await f.call(a)).json()).ready,true);assert.equal(f.calls.length,count);
 const proxy={PROVISIONER:{fetch:r=>provisioner(r,f.env,'unused',f.transport)}};
 const envA=await withInstallation(proxy,{id:a}),envB=await withInstallation(proxy,{id:b});
 const body={action:'create',name:'Loja isolada',domain:'https://store.invalid'};
 const created=await installationRequest(envA,{id:a},'/stores',body);
 assert.equal(created.status,201);
 assert.equal((await(await installationRequest(envA,{id:a},'/stores')).json()).stores.length,1);
 assert.equal((await(await installationRequest(envB,{id:b},'/stores')).json()).stores.length,0);
 const pushA=await(await installationRequest(envA,{id:a},'/push')).json();
 assert.equal(typeof pushA.publicKey,'string');
 assert.equal((await f.call(a,'/public/'+'f'.repeat(32)+'/v1/connection','GET')).status,404);
 const url=new URL('https://portal.invalid/r/'+stateA.handle+'/v1/connection');
 assert.equal((await publicInstallation(new Request(url),{...envA,CUSTOMER_ORIGIN:url.origin},url)).status,401);
});

test('provisioning fails closed without configuration, caps resources and serializes creation',async()=>{
 const f=fixture(),a=crypto.randomUUID(),b=crypto.randomUUID();
 assert.equal((await f.call('forged')).status,401);
 assert.equal((await provisioner(new Request('https://public.invalid/ensure'),f.env,'unused',f.transport)).status,401);
 const token=f.env.CF_API_TOKEN;delete f.env.CF_API_TOKEN;
 assert.equal((await f.call(a)).status,503);assert.equal(f.calls.length,0);
 f.env.CF_API_TOKEN=token;f.env.MAX_INSTALLATIONS='1';
 const both=await Promise.all([f.call(a),f.call(a)]);
 assert.equal(both.some(r=>r.status===202),true);await f.complete(a);
 assert.equal(f.databases.size,1);
 assert.equal((await(await f.call(b)).json()).stage,'capacity');assert.equal(f.databases.size,1);
});

test('portal requests provisioning only for the verified identity',async()=>{
 const a=crypto.randomUUID(),seen=[];
 const env={CUSTOMER_ORIGIN:'https://portal.invalid',AUTH_URL:'https://auth.invalid',AUTH_PUBLISHABLE_KEY:'mock',
  PROVISIONER:{fetch:r=>{seen.push(r.headers.get('X-Verdefy-Customer'));return Response.json({ready:false,stage:'database'},{status:202});}}};
 const url=env.CUSTOMER_ORIGIN+'/api/installation?owner='+crypto.randomUUID();
 const no=await customerAuth(new Request(url),env,()=>{throw Error('no provider call');});assert.equal(no.status,401);
 const yes=await customerAuth(new Request(url,{headers:{Cookie:'__Host-verdefy-customer=mock.header.payload.signature'}}),env,
  async()=>Response.json({id:a,email_confirmed_at:'2026-11-20',user_metadata:{owner:crypto.randomUUID()}}));
 assert.equal(yes.status,200);assert.deepEqual(seen,[a]);assert.equal((await yes.json()).stage,'database');
 const crossOrigin=await customerAuth(new Request(url,{method:'POST',headers:{Origin:'https://foreign.invalid',
  Cookie:'__Host-verdefy-customer=mock.header.payload.signature','Content-Type':'application/json'},body:'{}'}),env,
  ()=>{throw Error('provider must not run');});
 assert.equal(crossOrigin.status,403);assert.deepEqual(seen,[a]);
});
