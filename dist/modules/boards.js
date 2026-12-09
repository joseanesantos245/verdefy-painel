// Dashboards: cada uma reúne lojas (integrações de vendas), contas de anúncio da Meta e pixels do site (funil).
// A "Principal" (id main) é fixa e fica com tudo o que não estiver em outra dashboard. Um item pertence a uma
// dashboard só, para nada aparecer em duas ao mesmo tempo. Valores em outra moeda são convertidos para reais.
export const MAIN={id:'main',name:'Principal'};
const ID=/^b[0-9a-f]{12}$/,SOURCE=/^[\w-]{1,60}$/,ACCOUNT=/^\d{5,30}$/,PIXEL=/^[\w-]{1,80}$/;
const list=v=>{try{const x=JSON.parse(v||'[]');return Array.isArray(x)?x.map(String):[];}catch{return [];}};

export async function initBoards(db){
 await db.prepare('CREATE TABLE IF NOT EXISTS verdefy_boards(id TEXT PRIMARY KEY,name TEXT NOT NULL,sources TEXT NOT NULL,accounts TEXT NOT NULL,pixels TEXT NOT NULL,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL)').run();
}
export async function readBoards(db){
 try{return (await db.prepare('SELECT id,name,sources,accounts,pixels FROM verdefy_boards ORDER BY created_at').all()).results.map(r=>({id:r.id,name:r.name,sources:list(r.sources),accounts:list(r.accounts),pixels:list(r.pixels)}));}
 catch(e){if(/no such table/i.test(String(e?.message||e)))return [];throw e;}
}
// Recorte da dashboard pedida. Principal: tudo menos o que está nas outras. Dashboard inexistente: null.
export function boardScope(boards,id){
 const wanted=!id||id===MAIN.id?MAIN.id:id;
 if(wanted===MAIN.id){
  const s=new Set(boards.flatMap(b=>b.sources)),a=new Set(boards.flatMap(b=>b.accounts)),p=[...new Set(boards.flatMap(b=>b.pixels))];
  return {id:MAIN.id,name:MAIN.name,main:true,source:x=>!s.has(String(x)),account:x=>!a.has(String(x)),pixels:p.length?{exclude:p}:null};
 }
 const b=boards.find(x=>x.id===wanted);if(!b)return null;
 const s=new Set(b.sources),a=new Set(b.accounts);
 return {id:b.id,name:b.name,main:false,source:x=>s.has(String(x)),account:x=>a.has(String(x)),pixels:{include:[...b.pixels]}};
}

// Opções para montar uma dashboard: lojas (integrações), contas autorizadas e pixels do site.
async function options(db,accounts){
 const all=async(sql)=>{try{return (await db.prepare(sql).all()).results;}catch{return [];}};
 const [creds,seen,pixels,seenPixels]=await Promise.all([
  all('SELECT source,name FROM api_credentials WHERE revoked_at IS NULL ORDER BY created_at'),
  all('SELECT DISTINCT source FROM verdefy_pix_orders UNION SELECT DISTINCT source FROM verdefy_sales'),
  all('SELECT id,name,origin FROM tracking_pixels ORDER BY created_at'),
  all('SELECT DISTINCT pixel_id AS id FROM tracking_events'),
 ]);
 const sources=new Map();for(const c of creds)if(!sources.has(c.source))sources.set(c.source,{source:c.source,name:c.name});for(const r of seen)if(r.source&&!sources.has(r.source))sources.set(r.source,{source:r.source,name:r.source});
 const px=new Map(pixels.map(p=>[p.id,{id:p.id,name:p.name,origin:p.origin}]));for(const r of seenPixels)if(r.id&&!px.has(r.id))px.set(r.id,{id:r.id,name:'Pixel '+String(r.id).slice(0,8),origin:''});
 return {sources:[...sources.values()],accounts:accounts.map(a=>({id:a.id,name:a.name,currency:a.currency})),pixels:[...px.values()]};
}

const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
// GET: dashboards + opções. POST: cria/edita {id?,name,sources,accounts,pixels}. DELETE ?id=: apaga (itens voltam à Principal).
export async function boardsApi(request,db,loadAccounts){
 await initBoards(db);const url=new URL(request.url);
 if(request.method==='GET'){const boards=await readBoards(db);return json({main:MAIN,boards,options:await options(db,await loadAccounts())});}
 if(request.method==='DELETE'){const id=url.searchParams.get('id')||'';if(!ID.test(id))return json({message:'Dashboard inválida.'},400);await db.prepare('DELETE FROM verdefy_boards WHERE id=?').bind(id).run();return json({ok:true});}
 if(request.method!=='POST')return json({message:'Método inválido.'},405);
 const raw=await request.text();if(raw.length>20000)return json({message:'Solicitação grande demais.'},413);
 let d;try{d=JSON.parse(raw);}catch{return json({message:'Dados inválidos.'},400);}
 const name=String(d?.name||'').trim().replace(/\s+/g,' ');
 const pick=(v,re)=>Array.isArray(v)?[...new Set(v.map(String))].slice(0,200):null;
 const sources=pick(d?.sources),accounts=pick(d?.accounts),pixels=pick(d?.pixels);
 if(name.length<2||name.length>60||/^principal$/i.test(name))return json({message:'Dê um nome de 2 a 60 letras, diferente de "Principal".'},400);
 if(!sources||!accounts||!pixels||sources.some(x=>!SOURCE.test(x))||accounts.some(x=>!ACCOUNT.test(x))||pixels.some(x=>!PIXEL.test(x)))return json({message:'Lojas, contas ou pixels inválidos.'},400);
 if(!sources.length&&!accounts.length)return json({message:'Escolha pelo menos uma loja ou uma conta de anúncio.'},400);
 const opts=await options(db,await loadAccounts());
 if(sources.some(x=>!opts.sources.some(o=>o.source===x))||accounts.some(x=>!opts.accounts.some(o=>o.id===x))||pixels.some(x=>!opts.pixels.some(o=>o.id===x)))return json({message:'Há loja, conta ou pixel que não existe ou não está autorizado.'},400);
 const id=d.id===undefined||d.id===null||d.id===''?'b'+crypto.randomUUID().replace(/-/g,'').slice(0,12):String(d.id);
 if(!ID.test(id))return json({message:'Dashboard inválida.'},400);
 const boards=await readBoards(db),others=boards.filter(b=>b.id!==id);
 if(d.id&&!boards.some(b=>b.id===id))return json({message:'Dashboard não encontrada.'},404);
 if(others.some(b=>b.name.toLowerCase()===name.toLowerCase()))return json({message:'Já existe uma dashboard com esse nome.'},409);
 const taken=(key,vals,label)=>{for(const b of others){const hit=vals.find(v=>b[key].includes(v));if(hit)return label+' já está na dashboard "'+b.name+'". Tire de lá primeiro.';}return '';};
 const conflict=taken('sources',sources,'Uma das lojas')||taken('accounts',accounts,'Uma das contas de anúncio')||taken('pixels',pixels,'Um dos pixels');
 if(conflict)return json({message:conflict},409);
 const now=Date.now();
 await db.prepare('INSERT INTO verdefy_boards(id,name,sources,accounts,pixels,created_at,updated_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,sources=excluded.sources,accounts=excluded.accounts,pixels=excluded.pixels,updated_at=excluded.updated_at')
  .bind(id,name,JSON.stringify(sources),JSON.stringify(accounts),JSON.stringify(pixels),now,now).run();
 return json({ok:true,board:{id,name,sources,accounts,pixels}});
}
