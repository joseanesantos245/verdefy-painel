// Token da API de Conversões informado pelo dono para um Pixel da Meta (sem precisar conectar a conta por login).
// Fica cifrado (AES-GCM) no banco com a chave CAPI_TOKEN_KEY, que existe só como segredo na Cloudflare.
// O token nunca volta para a tela, nem para logs ou respostas.
import {capiResult} from '../meta/capi-result.js';
const graph=env=>'https://graph.facebook.com/'+(env.META_GRAPH_API_VERSION||'v26.0')+'/';
const hex=h=>Uint8Array.from(h.match(/../g),b=>parseInt(b,16));
async function key(env,use){if(!/^[0-9a-f]{64}$/i.test(env.CAPI_TOKEN_KEY||''))throw Object.assign(Error('NO_KEY'),{publicMessage:'Chave de proteção do token não configurada no servidor.'});return crypto.subtle.importKey('raw',hex(env.CAPI_TOKEN_KEY),'AES-GCM',false,[use]);}
export async function initCapiTokens(db){await db.prepare('CREATE TABLE IF NOT EXISTS capi_tokens(pixel_id TEXT PRIMARY KEY,ciphertext TEXT NOT NULL,created_at INTEGER NOT NULL)').run();}
export async function sealToken(env,token){const iv=crypto.getRandomValues(new Uint8Array(12));const c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(env,'encrypt'),new TextEncoder().encode(token)));let s='';for(const b of [...iv,...c])s+=String.fromCharCode(b);return btoa(s);}
export async function openToken(env,sealed){const b=Uint8Array.from(atob(sealed),c=>c.charCodeAt(0));return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},await key(env,'decrypt'),b.slice(12)));}
export async function hasTokens(db){try{return Boolean(await db.prepare('SELECT 1 AS x FROM capi_tokens LIMIT 1').first());}catch(e){if(/no such table/i.test(String(e?.message||e)))return false;throw e;}}
export async function pixelToken(env,db,pixel){let row;try{row=await db.prepare('SELECT ciphertext FROM capi_tokens WHERE pixel_id=?').bind(pixel).first();}catch(e){if(/no such table/i.test(String(e?.message||e)))return null;throw e;}return row?openToken(env,row.ciphertext):null;}
export async function sendWithToken(env,pixel,token,event,send=fetch){
 const r=await send(graph(env)+pixel+'/events',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({data:[event]}),signal:AbortSignal.timeout(15000)});
 return capiResult(r);
}
// Confere na Meta se o token enxerga o Pixel (leitura apenas; nenhum evento é enviado). Devolve o nome do Pixel.
export async function checkPixelToken(env,pixel,token,send=fetch){
 let r,d={};try{r=await send(graph(env)+pixel+'?fields=id,name',{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(10000)});d=await r.json().catch(()=>({}));}
 catch{throw Object.assign(Error('META_DOWN'),{publicMessage:'Não foi possível falar com a Meta agora. Tente de novo em instantes.'});}
 if(r.ok&&String(d.id)===pixel)return {name:typeof d.name==='string'?d.name.slice(0,80):''};
 const code=Number(d.error?.code);
 throw Object.assign(Error('REJECTED'),{publicMessage:code===190?'A Meta recusou o token: ele está errado ou expirou. Gere um novo no Gerenciador de Eventos.':code===100||code===803||r.status===404?'A Meta não encontrou esse ID de Pixel com esse token. Confira o ID e gere o token no próprio Pixel.':'A Meta recusou esse Pixel ou token. Confira o ID e gere o token no próprio Pixel, em Configurações → API de Conversões.'});
}
