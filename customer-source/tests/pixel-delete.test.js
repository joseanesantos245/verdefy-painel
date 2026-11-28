import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {integrationSettings,initIntegrations} from '../dist/modules/integration-settings.js';
function database(){const sql=new DatabaseSync(':memory:');return {prepare(q){const statement=sql.prepare(q);let params=[];return {bind(...v){params=v;return this;},async run(){const d=statement.run(...params);return {meta:{changes:Number(d.changes)}};},async first(){return statement.get(...params)||null;},async all(){return {results:statement.all(...params)};}};},async batch(statements){return Promise.all(statements.map(s=>s.run()));}};}
const post=d=>new Request('https://panel.invalid/api/integrations',{method:'POST',body:JSON.stringify(d)});
test('delete-pixel removes an unused pixel with its Meta destination and protects a pixel with recent visits',async()=>{
 const DB=database();await initIntegrations(DB);
 const create=async name=>(await (await integrationSettings(post({action:'pixel',name,origin:'https://'+name+'.invalid'}),DB,async()=>[])).json()).id;
 const idle=await create('idle'),busy=await create('busy');
 await integrationSettings(post({action:'destination',tracker:idle,account:'123456',pixel:'987654'}),DB,async()=>[{id:'123456'}],async()=>[{id:'987654'}]);
 await DB.prepare('INSERT INTO tracking_events VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),busy,Date.now(),'/','{}').run();
 const del=(id,force)=>integrationSettings(post({action:'delete-pixel',id,...(force?{force:true}:{})}),DB,async()=>[]);
 assert.equal((await del('nope')).status,400);
 assert.equal((await (await del(idle)).json()).deleted,true);
 assert.equal(await DB.prepare('SELECT tracker_id FROM capi_destinations WHERE tracker_id=?').bind(idle).first(),null);
 assert.equal((await del(busy)).status,409);
 assert.equal((await del(busy,true)).status,200);
 assert.equal(await DB.prepare('SELECT id FROM tracking_pixels WHERE id=?').bind(busy).first(),null);
 assert.equal((await DB.prepare('SELECT count(*) AS n FROM tracking_events WHERE pixel_id=?').bind(busy).first()).n,1);
});
