import test from 'node:test';
import assert from 'node:assert/strict';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {build} from 'esbuild';

test('one shared Worker keeps two verified customers and their stores isolated',async()=>{
  const bundle=await build({entryPoints:['services/customer-shared/worker.js'],bundle:true,write:false,format:'esm'});
  const mf=new Miniflare(convertV4MiniflareOptions({modules:true,script:bundle.outputFiles[0].text,
    compatibilityDate:'2026-11-08',durableObjects:{SPACES:{className:'CustomerSpace',useSQLite:true}},
    d1Databases:['REGISTRY'],bindings:{PORTAL_ORIGIN:'https://portal.invalid'}}));
  const call=(owner,path,data)=>mf.dispatchFetch('https://provision.internal'+path,{
    method:data?'POST':'GET',headers:{'X-Verdefy-Customer':owner,'Content-Type':'application/json'},
    body:data?JSON.stringify(data):undefined});
  try {
    const a=crypto.randomUUID(), b=crypto.randomUUID();
    const first=await (await call(a,'/ensure',{})).json();
    assert.equal(first.ready,true);
    assert.deepEqual(await (await call(a,'/ensure',{})).json(),first);
    assert.notEqual((await (await call(b,'/ensure',{})).json()).handle,first.handle);
    assert.equal((await call(a,'/private/stores',{action:'create',name:'Test',domain:'https://example.invalid'})).status,201);
    assert.equal((await (await call(b,'/private/stores')).json()).stores.length,0);
    assert.equal((await (await call(a,'/private/stores')).json()).stores.length,1);
    assert.equal((await call(b,'/private/api/dashboard?preset=today')).status,200);
    assert.equal((await call('invalid','/private/stores')).status,401);
  } finally {await mf.dispose();}
});
test('shared space answers the same push actions as the installation',async()=>{
  const bundle=await build({entryPoints:['services/customer-shared/worker.js'],bundle:true,write:false,format:'esm'});
  const vapid='A'.repeat(87);
  const mf=new Miniflare(convertV4MiniflareOptions({modules:true,script:bundle.outputFiles[0].text,
    compatibilityDate:'2026-11-08',durableObjects:{SPACES:{className:'CustomerSpace',useSQLite:true}},
    d1Databases:['REGISTRY'],bindings:{PORTAL_ORIGIN:'https://portal.invalid',VAPID_PUBLIC_KEY:vapid,
      WEB_PUSH_VAPID:JSON.stringify({subject:'https://portal.invalid',publicKey:vapid,privateKey:'private'})}}));
  const call=(owner,path,data)=>mf.dispatchFetch('https://provision.internal'+path,{
    method:data?'POST':'GET',headers:{'X-Verdefy-Customer':owner,'Content-Type':'application/json'},
    body:data?JSON.stringify(data):undefined});
  try {
    const owner=crypto.randomUUID();
    const id=crypto.randomUUID();
    assert.equal((await (await call(owner,'/ensure',{})).json()).ready,true);
    // O aparelho precisa existir no espaço compartilhado antes de ser marcado como teste.
    assert.deepEqual(await (await call(owner,'/private/push',{action:'test-device',id})).json(),
      {message:'Ative as notificações neste aparelho primeiro.'});
    const subscribed=await call(owner,'/private/push',{action:'subscribe',id,subscription:{
      endpoint:'https://fcm.googleapis.com/fcm/send/shared',keys:{p256dh:'B'.repeat(87),auth:'C'.repeat(22)}}});
    assert.equal(subscribed.status,200);
    // A ação test-device existe no runtime compartilhado; sem ela o portal recebia 400 de assinatura inválida.
    assert.deepEqual(await (await call(owner,'/private/push',{action:'test-device',id})).json(),{ok:true,testDevice:false});
    assert.deepEqual(await (await call(owner,'/private/push',{action:'test-device',id,enabled:true})).json(),{ok:true,testDevice:true});
    assert.deepEqual(await (await call(owner,'/private/push',{action:'test-device',id})).json(),{ok:true,testDevice:true});
    assert.equal((await call(crypto.randomUUID(),'/private/push',{action:'test-device',id})).status,202);
  } finally {await mf.dispose();}
});

