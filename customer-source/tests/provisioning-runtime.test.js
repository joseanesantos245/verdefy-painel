import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';

test('Workerd provisions two isolated D1 installations and routes their real APIs',async()=>{
 const contents=`
 import {provisioner} from './services/customer-provisioner/core.js';
 import runtime from './services/customer-installation/worker.js';
 const dbs=new Map(),workers=new Map(),bindings={},router={bindings:[{name:'REGISTRY',type:'d1'},{name:'CF_API_TOKEN',type:'secret_text'}]};
 const ok=result=>Response.json({success:true,result});
 let environment;
 async function api(input,options){
  const url=new URL(input),p=url.pathname.replace('/client/v4/accounts/'+'0'.repeat(32),'');
  if(p==='/d1/database'){
   if(options.method==='GET')return ok([...dbs.values()].filter(d=>d.name===url.searchParams.get('name')));
   const data=JSON.parse(options.body),id=crypto.randomUUID();dbs.set(id,{uuid:id,name:data.name,binding:dbs.size?'B':'A'});return ok(dbs.get(id));
  }
  const m=/^\\/workers\\/scripts\\/([\\w-]+)(\\/settings|\\/subdomain|\\/schedules)?$/.exec(p);
  if(!m)throw Error('Unexpected network');
  if(m[1]==='verdefy-provisioner'){
   if(options.method==='GET')return ok(router);
   const data=JSON.parse(await options.body.get('settings').text());
   for(const b of data.bindings.filter(b=>b.type==='service')){
    const worker=workers.get(b.service);
    bindings[b.name]={fetch:r=>runtime.fetch(r,{...worker.vars,DB:environment[dbs.get(worker.db).binding]},{waitUntil:p=>p.catch(()=>{})})};
   }
   router.bindings=data.bindings.map(b=>b.type==='inherit'?router.bindings.find(old=>old.name===b.name):b);return ok(router);
  }
  if(!m[2]&&options.method==='PUT'){
   const data=JSON.parse(await options.body.get('metadata').text()),vars={};
   for(const b of data.bindings)if(b.text)vars[b.name]=b.text;
   workers.set(m[1],{vars,db:data.bindings.find(b=>b.name==='DB').id,bindings:data.bindings});return ok({});
  }
  if(m[2]==='/settings')return workers.has(m[1])?ok(workers.get(m[1])):Response.json({success:false},{status:404});
  return ok({});
 }
 export default {fetch(request,env){environment=env;return provisioner(request,{...env,...bindings},'export default {}',api);}};
 `;
 const script=(await build({stdin:{contents,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'})).outputFiles[0].text;
 // Installed Workerd supports dates through 2026-11-08; production uses 2026-11-20.
 const mf=new Miniflare(convertV4MiniflareOptions({modules:true,script,compatibilityDate:'2026-11-08',d1Databases:['REGISTRY','A','B'],
  bindings:{CF_API_TOKEN:'mock',CF_ACCOUNT_ID:'0'.repeat(32),PROVISIONER_NAME:'verdefy-provisioner',PORTAL_ORIGIN:'https://portal.invalid'}}));
 try{
  const owners=[crypto.randomUUID(),crypto.randomUUID()],handles=[];
  const call=(owner,path,body)=>mf.dispatchFetch('https://provision.internal'+path,{method:body===undefined?'GET':'POST',
   headers:{'X-Verdefy-Customer':owner,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
  for(const owner of owners){
   let state;for(let i=0;i<6;i++){state=await(await call(owner,'/ensure',{})).json();if(state.ready)break;}
   assert.equal(state.ready,true);handles.push(state.handle);
  }
  assert.notEqual(...handles);
  const a=await call(owners[0],'/private/stores',{action:'create',name:'Loja runtime',domain:'https://runtime.invalid'});
  assert.equal(a.status,201);
  assert.equal((await(await call(owners[0],'/private/stores')).json()).stores.length,1);
  assert.equal((await(await call(owners[1],'/private/stores')).json()).stores.length,0);
  const publicKeys=[];
  for(const owner of owners){
   const dashboard=await call(owner,'/private/api/dashboard?preset=today');
   assert.equal(dashboard.status,200);assert.equal((await dashboard.json()).stats.spend,null);
   publicKeys.push((await(await call(owner,'/private/push')).json()).publicKey);
  }
  assert.equal(publicKeys[0].length,87);assert.notEqual(...publicKeys);
  assert.equal((await call(crypto.randomUUID(),'/private/stores')).status,503);
 }finally{await mf.dispose();}
});

test('Workerd shares app credentials through a private binding while each customer keeps its OAuth state',async()=>{
 const bundle=async contents=>(await build({stdin:{contents,resolveDir:process.cwd()},bundle:true,write:false,
  format:'esm',platform:'browser',target:'es2022'})).outputFiles[0].text;
 const broker=await bundle(`import {metaApp} from './services/meta-app/worker.js';
 export default {fetch:(request,env)=>metaApp(request,env,async url=>new URL(url).pathname.endsWith('/oauth/access_token')?
  Response.json({access_token:'mock-customer-token',expires_in:864000}):Response.json({data:[]}))};`);
 const customer=await bundle(`export {default} from './services/customer-installation/worker.js';`);
 const owners=[crypto.randomUUID(),crypto.randomUUID()];
 const mf=new Miniflare(convertV4MiniflareOptions({workers:[
  {name:'meta-app',modules:true,script:broker,compatibilityDate:'2026-11-08',bindings:{META_APP_ID:'123456789',
   META_LOGIN_CONFIG_ID:'234567890',META_APP_SECRET:'mock-platform-secret',PORTAL_ORIGIN:'https://portal.invalid'}},
  ...owners.map((owner,i)=>({name:'customer-'+i,modules:true,script:customer,compatibilityDate:'2026-11-08',
   d1Databases:{DB:'customer-'+i},serviceBindings:{META_APP:'meta-app'},
   bindings:{CUSTOMER_OWNER:owner,PORTAL_ORIGIN:'https://portal.invalid',META_TOKEN_ENCRYPTION_KEY:String(i+1).repeat(64)}}))
 ]}));
 try{
  const clients=await Promise.all([mf.getWorker('customer-0'),mf.getWorker('customer-1')]);
  const sessions=['a'.repeat(64),'b'.repeat(64)];
  const call=(i,path,body)=>clients[i].fetch('https://installation.internal'+path,{method:body===undefined?'GET':'POST',
   headers:{'X-Verdefy-Customer':owners[i],'X-Verdefy-Session':sessions[i],'Content-Type':'application/json'},
   body:body===undefined?undefined:JSON.stringify(body)});
  const states=[];
  for(let i=0;i<2;i++){
   assert.equal((await(await call(i,'/meta')).json()).configured,true);
   const start=await call(i,'/meta/start',{});assert.equal(start.status,200);
   states.push(new URL((await start.json()).redirect).searchParams.get('state'));
  }
  assert.equal((await call(1,'/meta/callback',{state:states[0],code:'mock-code'})).status,400);
  assert.equal((await call(0,'/meta/callback',{state:states[0],code:'mock-code'})).status,200);
  assert.equal((await call(0,'/meta/callback',{state:states[0],code:'mock-code'})).status,400);
  assert.equal((await call(1,'/meta/callback',{state:states[1],code:'mock-code'})).status,200);
 }finally{await mf.dispose();}
});
