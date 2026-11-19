import test from 'node:test';import assert from 'node:assert/strict';
import {syncPush} from '../dist/modules/push-client.js';
test('existing browser subscription re-registers server after 410 without requesting permission',async()=>{
 let created=0,saved;const sub={toJSON:()=>({endpoint:'isolated'})};
 const registration={pushManager:{getSubscription:async()=>sub,subscribe:async()=>{created++;}}};
 assert.equal(await syncPush({registration,id:'device',api:async d=>saved=d}),true);
 assert.equal(created,0);assert.equal(saved.subscription.endpoint,'isolated');
});
test('lost or expired subscriptions recover with granted consent; failures propagate',async()=>{
 let removed=0,created=0;const registration={pushManager:{getSubscription:async()=>({expirationTime:Date.now()-1000,unsubscribe:async()=>removed++}),subscribe:async()=>{created++;return {toJSON:()=>({endpoint:'renewed'})};}}};
 let saved;assert.equal(await syncPush({registration,api:async d=>saved=d,id:'device',publicKey:'AQID',allowCreate:true}),true);
 assert.equal(removed,1);assert.equal(created,1);assert.equal(saved.subscription.endpoint,'renewed');
 await assert.rejects(syncPush({registration,api:async()=>{throw Error('offline');},id:'device',publicKey:'AQID',allowCreate:true}),/offline/);
 assert.equal(await syncPush({registration:{pushManager:{getSubscription:async()=>null}},api:async()=>assert.fail(),id:'device'}),false);
});
