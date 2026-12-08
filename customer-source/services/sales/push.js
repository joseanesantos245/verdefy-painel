import {buildPushPayload} from '@block65/webcrypto-web-push';
import {initPush,validSubscription} from './push-storage.js';
export async function queuePush(db,d){await initPush(db);const name=d.status==='pending'?'Pix Gerado':d.status==='paid'?'Venda Aprovada':null;if(!name||!Number.isSafeInteger(d.amount)||d.amount<=0||d.currency!=='BRL')return;const at=Date.parse(d.status==='paid'?d.paidAt:d.createdAt),now=Date.now();if(!Number.isFinite(at)||at<now-900000||at>now+300000)return;const devices=(await db.prepare('SELECT id FROM push_devices WHERE created_at<=?').bind(at).all()).results;let queued=false;for(const device of devices){const inserted=await db.prepare("INSERT INTO push_outbox(event_id,device_id,body,state,at) VALUES(?,?,?,'pending',?) ON CONFLICT(event_id,device_id) DO NOTHING").bind(d.source+':'+d.orderId+':'+d.status,device.id,JSON.stringify({title:name+' - Verdefy',body:'Valor: '+new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(d.amount/100),tag:d.source+':'+d.orderId+':'+d.status}),now).run();queued ||= Boolean(inserted.meta.changes);}return queued;}
// Notificacao de teste: o rotulo [TESTE] e aplicado no servidor e nunca pode ser trocado pelo cliente.
// Nao grava venda, nao entra no CAPI e so alcanca aparelhos com test_device=1.
export function testNotice(kind,amount){
 const title=(kind==='paid'?'Venda aprovada':'Pix gerado');
 const value=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(amount/100);
 return {title:'[TESTE] '+title,body:value+' · simulação, sem venda real'};
}
export async function queueTestPush(db,d){
 if(!['pix','paid'].includes(d?.kind)||!Number.isSafeInteger(d?.amount)||d.amount<=0||d.amount>10000000)return {queued:0,eventId:null};
 await initPush(db);
 const eventId='test:'+crypto.randomUUID(),body=JSON.stringify({...testNotice(d.kind,d.amount),tag:eventId}),at=Date.now();
 const devices=(await db.prepare('SELECT id FROM push_devices WHERE test_device=1').all()).results;
 let queued=0;
 for(const device of devices){
  const inserted=await db.prepare("INSERT INTO push_outbox(event_id,device_id,body,state,at) VALUES(?,?,?,'pending',?) ON CONFLICT(event_id,device_id) DO NOTHING").bind(eventId,device.id,body,at).run();
  if(Number(inserted.meta.changes)>0)queued++;
 }
 return {queued,eventId};
}
export async function drainPush(env,send=fetch,eventId=null){if(!env.WEB_PUSH_VAPID)return;await initPush(env.DB);await env.DB.prepare("UPDATE push_outbox SET state='uncertain',body='{}',lease_until=0 WHERE state='sending' AND lease_until<=?").bind(Date.now()).run();const keys=JSON.parse(env.WEB_PUSH_VAPID);const select=env.DB.prepare("SELECT o.*,d.body AS subscription FROM push_outbox o JOIN push_devices d ON d.id=o.device_id WHERE state='pending'"+(eventId?" AND o.event_id=?":"")+" ORDER BY at LIMIT 10");const rows=(await(eventId?select.bind(eventId):select).all()).results;for(const r of rows){const claim=await env.DB.prepare("UPDATE push_outbox SET state='sending',lease_until=? WHERE event_id=? AND device_id=? AND state='pending'").bind(Date.now()+120000,r.event_id,r.device_id).run();if(!claim.meta.changes)continue;let state='failed';try{const sub=JSON.parse(r.subscription);if(Date.now()-r.at>3600000||!validSubscription(sub))throw Error('expired');const payload=await buildPushPayload({data:JSON.parse(r.body),options:{ttl:3600}},sub,keys);const res=await send(sub.endpoint,{...payload,redirect:'manual',signal:AbortSignal.timeout(10000)});state=res.ok?'accepted':'failed_'+res.status;if(!res.ok){const detail=await res.json().catch(()=>({}));if(/^[A-Za-z_]{1,50}$/.test(detail.reason||''))state+='_'+detail.reason;}if(res.status===404||res.status===410)await env.DB.prepare('DELETE FROM push_devices WHERE id=?').bind(r.device_id).run();}catch{state='uncertain';}await env.DB.prepare('UPDATE push_outbox SET state=?,body=?,lease_until=0 WHERE event_id=? AND device_id=?').bind(state,'{}',r.event_id,r.device_id).run();}if(!eventId)await env.DB.prepare('DELETE FROM push_outbox WHERE at<?').bind(Date.now()-7*86400000).run();}
