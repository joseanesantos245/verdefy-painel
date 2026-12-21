import {readFinance,validateRule} from './finance-rules.js';
import {parseDecimalBR,normalizeGatewayId,isGatewayId} from './fee-input.js';
export async function feeSettings(request,db){
 await db.prepare('CREATE TABLE IF NOT EXISTS gateway_fees(gateway TEXT PRIMARY KEY,percent REAL NOT NULL,fixed_cents INTEGER NOT NULL,updated_at TEXT NOT NULL)').run();
 if(request.method==='GET')return Response.json({fees:(await db.prepare('SELECT gateway,percent,fixed_cents,updated_at FROM gateway_fees ORDER BY gateway').all()).results,rules:await readFinance(db),products:(await db.prepare("SELECT DISTINCT json_extract(i.value,'$.productId') AS id,json_extract(i.value,'$.title') AS name FROM verdefy_sales s,json_each(s.body,'$.items') i WHERE length(json_extract(i.value,'$.productId'))>0 LIMIT 1000").all()).results},{headers:{'Cache-Control':'no-store'}});
 if(request.method!=='POST')return new Response(null,{status:405});
 const raw=await request.text();if(raw.length>12000)return Response.json({message:'Solicitação grande demais.'},{status:413});
 let d;try{d=JSON.parse(raw)}catch{return Response.json({message:'JSON inválido.'},{status:400})}
 if(d.action==='rule'){let r;try{r=validateRule(d.rule||{});}catch(e){return Response.json({message:e.message},{status:400});}if(r.kind==='meta'&&!r.deleted&&(await readFinance(db)).some(x=>x.id!==r.id&&x.kind==='meta'&&((!x.accounts.length&&!r.accounts.length)||x.accounts.some(id=>r.accounts.includes(id)))))return Response.json({message:'Ja existe imposto para esta selecao. Edite o imposto existente.'},{status:400});await db.prepare('CREATE TABLE IF NOT EXISTS finance_rules(id TEXT PRIMARY KEY,body TEXT NOT NULL)').run();await db.prepare('INSERT INTO finance_rules(id,body) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body').bind(r.id,JSON.stringify(r)).run();return Response.json({ok:true});}
 const gateway=normalizeGatewayId(d.gateway),percent=parseDecimalBR(d.percent),fixedCents=d.fixed_cents===undefined?Math.round(parseDecimalBR(d.fixed)*100):d.fixed_cents;
 if(!isGatewayId(gateway))return Response.json({message:'Informe o identificador do gateway (ex.: codefy).'},{status:400});
 if(!Number.isFinite(percent)||percent<0||percent>100)return Response.json({message:'Taxa percentual inválida: informe um número de 0 a 100, pode usar vírgula (ex.: 10,98).'},{status:400});
 if(!Number.isSafeInteger(fixedCents)||fixedCents<0||fixedCents>10000000)return Response.json({message:'Taxa fixa inválida: informe um valor em reais, pode usar vírgula (ex.: 3,50).'},{status:400});
 await db.prepare('INSERT INTO gateway_fees VALUES(?,?,?,?) ON CONFLICT(gateway) DO UPDATE SET percent=excluded.percent,fixed_cents=excluded.fixed_cents,updated_at=excluded.updated_at').bind(gateway,percent,fixedCents,new Date().toISOString()).run();return Response.json({ok:true,gateway,percent,fixed_cents:fixedCents});
}
