import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';
import {untrackedSales,parseManual,verifyChoice,saveManual,campaignIdOf} from '../dist/modules/manual-attribution.js';
function database(){const s=new DatabaseSync(':memory:');s.exec('CREATE TABLE verdefy_sales(source TEXT,order_id TEXT,paid_at INTEGER,body TEXT,PRIMARY KEY(source,order_id));CREATE TABLE verdefy_pix_orders(source TEXT,order_id TEXT,created_at INTEGER,status TEXT,amount INTEGER,body TEXT,updated_at INTEGER,PRIMARY KEY(source,order_id))');return {s,prepare(q){const st=s.prepare(q);let p=[];return {bind(...v){p=v;return this;},async run(){return {meta:{changes:Number(st.run(...p).changes)}};},async first(){return st.get(...p)||null;},async all(){return {results:st.all(...p)};}};},async batch(a){for(const x of a)await x.run();}};}
const empty={utm_id:'',utm_source:'',utm_medium:'',utm_campaign:'',utm_content:'',utm_term:'',verdefy_pixel:'px',fbp:'',fbc:'',visitor_id:''};
const order=(id,tracking,extra={})=>({id,project:'src_loja',sourceName:'Lojão',amount:9790,paid_at:Date.now(),payment_status:'PAID',items:[{title:'Pistola'}],attribution:{last:{...empty,...tracking}},...extra});
const meta={campaigns:[{id:'1202553666595',name:'17/12 Volume'}],adsets:[{id:'1202553666596',name:'Broad',campaign_id:'1202553666595'},{id:'9999999999',name:'Outro',campaign_id:'5555555555'}],ads:[{id:'1202553666597',name:'01-pistola',campaign_id:'1202553666595',adset_id:'1202553666596'}]};
const rows=async level=>meta[level];
const input={source:'src_loja',orderId:'venda-1',account:'123456',campaign:'1202553666595',adset:'1202553666596',ad:'1202553666597',since:'2026-12-18',until:'2026-12-18'};
test('lista só vendas pagas do período sem ID de campanha',()=>{
 const list=untrackedSales([order('sem',{}),order('com-id',{utm_id:'1202553666595'}),order('legado',{utm_campaign:'Nome|1202553666595'}),order('so-nome',{utm_source:'FB',utm_campaign:'Nome sem id'}),order('pix',{},{payment_status:'WAITING_PAYMENT'}),order('fora',{},{paidInPeriod:false}),order('oculta',{},{listed:false})]);
 assert.deepEqual(list.map(s=>s.orderId),['sem','so-nome']);assert.deepEqual(Object.keys(list[0]).sort(),['amount','items','orderId','paidAt','source','sourceName']);
});
test('valida entrada: IDs numéricos, anúncio exige conjunto, período',()=>{
 assert.equal(parseManual(input).ad,'1202553666597');assert.equal(parseManual({...input,adset:'',ad:''}).adset,'');
 for(const patch of [{campaign:'abc'},{campaign:'',adset:'',ad:''},{orderId:'../x'},{since:'ontem'},{account:'x'}])assert.throws(()=>parseManual({...input,...patch}));
});
test('confere na Meta: conjunto e anúncio precisam pertencer à campanha',async()=>{
 const c=await verifyChoice(parseManual(input),rows);assert.deepEqual([c.campaign.name,c.adset.name,c.ad.name],['17/12 Volume','Broad','01-pistola']);
 await assert.rejects(verifyChoice(parseManual({...input,adset:'9999999999',ad:''}),rows));
 await assert.rejects(verifyChoice(parseManual({...input,campaign:'7777777777',adset:'',ad:''}),rows));
});
test('salva na venda e no Pix; a venda passa a ter campanha, conjunto e anúncio pelos IDs; venda com UTM não é trocada',async()=>{
 const db=database();const body={source:'src_loja',orderId:'venda-1',amount:9790,tracking:{...empty}};
 db.s.prepare('INSERT INTO verdefy_sales VALUES(?,?,?,?)').run('src_loja','venda-1',1,JSON.stringify(body));db.s.prepare('INSERT INTO verdefy_pix_orders VALUES(?,?,?,?,?,?,?)').run('src_loja','venda-1',1,'paid',9790,JSON.stringify(body),1);
 const choice=await verifyChoice(parseManual(input),rows);await saveManual(db,parseManual(input),choice,'painel');
 const saved=JSON.parse(db.s.prepare('SELECT body FROM verdefy_sales').get().body),pix=JSON.parse(db.s.prepare('SELECT body FROM verdefy_pix_orders').get().body);
 assert.equal(campaignIdOf(saved.tracking),'1202553666595');assert.equal(saved.tracking.utm_medium,'Broad|1202553666596');assert.equal(saved.tracking.utm_content,'01-pistola|1202553666597');assert.equal(saved.tracking.utm_source,'manual');
 assert.equal(saved.manualAttribution.original.utm_campaign,'');assert.equal(pix.tracking.utm_id,'1202553666595');assert.equal(pix.manualAttribution.account,'123456');
 // Corrigir uma atribuição manual é permitido; venda que veio com campanha, não.
 await saveManual(db,parseManual({...input,adset:'',ad:''}),await verifyChoice(parseManual({...input,adset:'',ad:''}),rows),'painel');assert.equal(JSON.parse(db.s.prepare('SELECT body FROM verdefy_sales').get().body).tracking.utm_content,'');
 db.s.prepare('INSERT INTO verdefy_sales VALUES(?,?,?,?)').run('src_loja','venda-2',1,JSON.stringify({tracking:{...empty,utm_id:'1111111111'}}));
 await assert.rejects(saveManual(db,parseManual({...input,orderId:'venda-2'}),choice,'painel'),e=>e.status===409);
 await assert.rejects(saveManual(db,parseManual({...input,orderId:'nao-existe'}),choice,'painel'),e=>e.status===404);
});
test('rota exige POST, conta autorizada, loja da conta e conferência na Meta; a tarja fica ao lado do contador',()=>{
 const w=readFileSync(new URL('../dist/_worker.js',import.meta.url),'utf8'),ui=readFileSync(new URL('../dist/untracked-ui.js',import.meta.url),'utf8');
 const route=w.slice(w.indexOf("url.pathname==='/api/manual-attribution'"));
 for(const part of ["request.method!=='POST'",'a.id===m.account&&a.enabled!==false','scope.source(m.source)','verifyChoice(m','saveManual(env.CENTRAL_DB'])assert.ok(route.slice(0,2500).includes(part),part);
 // A verificação de origem/JSON para POST (linha comum a todas as APIs) vem antes da rota.
 assert.ok(w.indexOf("request.headers.get('Origin')!==url.origin")<w.indexOf("url.pathname==='/api/manual-attribution'"));
 assert.match(ui,/count\.after\(b\)/);assert.match(ui,/vendas não trackeadas/);
});
test('códigos digitados: só o anúncio basta; conjunto e campanha vêm da Meta; código que não bate é recusado',async()=>{
 const only=parseManual({...input,campaign:'',adset:'',ad:' 1202553666597 '});assert.equal(only.ad,'1202553666597');
 const c=await verifyChoice(only,rows);assert.deepEqual([c.campaign.id,c.adset.id,c.ad.id],['1202553666595','1202553666596','1202553666597']);
 const a=await verifyChoice(parseManual({...input,campaign:'',ad:''}),rows);assert.deepEqual([a.campaign.id,a.adset.id,a.ad],['1202553666595','1202553666596',null]);
 await assert.rejects(verifyChoice(parseManual({...input,campaign:'5555555555',adset:'',ad:'1202553666597'}),rows),/não pertence/);
 await assert.rejects(verifyChoice(parseManual({...input,campaign:'',adset:'',ad:'4444444444'}),rows),/não encontrado/);
 assert.throws(()=>parseManual({...input,campaign:'',adset:'',ad:''}));assert.throws(()=>parseManual({...input,ad:'12ab'}));
});
