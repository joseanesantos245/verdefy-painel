import test from 'node:test';import assert from 'node:assert/strict';import {breakdownReport,placementKey,placementFromTerm} from '../dist/modules/breakdown-report.js';
test('posicionamento do link e da Meta caem na mesma chave',()=>{assert.equal(placementKey('instagram','story'),placementFromTerm('Instagram_Stories'));assert.equal(placementKey('instagram','instagram_reels'),placementFromTerm('Instagram_Reels'));assert.equal(placementKey('facebook','feed'),placementFromTerm('Facebook_Mobile_Feed'));assert.equal(placementKey('facebook','facebook_reels'),placementFromTerm('Facebook_Mobile_Reels'));});
test('criativo agrupa anúncios de mesmo nome e liga vendas pelo ID exato do anúncio',()=>{
 const insights=[{ad_id:'111111',ad_name:'img (12)',campaign_id:'1',account_id:'9',spend:'10'},{ad_id:'222222',ad_name:'img (12)',campaign_id:'2',account_id:'9',spend:'5'},{ad_id:'333333',ad_name:'img (6)',campaign_id:'1',account_id:'9',spend:'20'}];
 const order=(ad,term)=>({payment_status:'PAID',amount:5000,netAmount:4500,paid_at:1,attribution:{last:{utm_content:'qualquer|'+ad,utm_term:term}}});
 const rows=breakdownReport('ad',[order('222222','Instagram_Feed'),order('111111','Instagram_Stories')],insights);
 const img12=rows.find(r=>r.label==='img (12)');assert.equal(img12.ads,2);assert.equal(img12.paid,2);assert.equal(img12.spend,1500);assert.equal(rows.find(r=>r.label==='img (6)').paid,0);
 const byPlace=breakdownReport('placement',[order('1','Instagram_Stories')],[{publisher_platform:'instagram',platform_position:'story',campaign_id:'1',account_id:'9',spend:'7'}]);
 assert.equal(byPlace.length,1);assert.equal(byPlace[0].label,'Instagram · Stories');assert.equal(byPlace[0].paid,1);
});
