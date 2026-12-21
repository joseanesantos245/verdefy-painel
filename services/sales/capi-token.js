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
 const r=await send(graph(env)+pixel+'/events',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({data:[event],partner_agent:'verdefy'}),signal:AbortSignal.timeout(15000)});
 return capiResult(r);
}
// Confere na Meta (só leitura; nenhum evento é enviado). 1) lê o Pixel com o token: confirma ID e nome.
// 2) O token gerado no Gerenciador de Eventos pode só ENVIAR eventos, sem permissão de leitura do Pixel: nesse caso
// confere que o token é válido (GET /me) e aceita sem o nome; o primeiro evento aceito pela Meta confirma o Pixel.
// Token inválido/expirado (código 190) é sempre recusado.
export async function checkPixelToken(env,pixel,token,send=fetch){
 const get=async path=>{try{const r=await send(graph(env)+path,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(10000)});return {r,d:await r.json().catch(()=>({}))};}
  catch{throw Object.assign(Error('META_DOWN'),{publicMessage:'Não foi possível falar com a Meta agora. Tente de novo em instantes.'});}};
 const invalid=()=>Object.assign(Error('REJECTED'),{publicMessage:'A Meta recusou o token: ele está incompleto, errado ou expirou. Gere um novo no Gerenciador de Eventos (Pixel → Configurações → API de Conversões → Gerar token) e cole inteiro.'});
 const a=await get(pixel+'?fields=id,name');
 if(a.r.ok&&String(a.d.id)===pixel)return {name:typeof a.d.name==='string'?a.d.name.slice(0,80):'',verified:true};
 if(Number(a.d.error?.code)===190)throw invalid();
 const me=await get('me?fields=id');
 if(me.r.ok&&me.d.id)return {name:'',verified:false};
 if(Number(me.d.error?.code)===190||me.r.status===401)throw invalid();
 throw Object.assign(Error('REJECTED'),{publicMessage:'A Meta não aceitou esse token. Gere o token no próprio Pixel (Configurações → API de Conversões → Gerar token) e cole inteiro.'});
}
