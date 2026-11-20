const prefix='vfy_customer_';
const portal='https://verdefy-auth.loja-oficial.workers.dev';
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const registeredCallback='https://verdefy.loja-oficial.workers.dev/api/meta/callback';

export function customerCallback(request){
 const url=new URL(request.url);
 if(url.origin!=='https://verdefy.loja-oficial.workers.dev'||url.pathname!=='/api/meta/callback'||request.method!=='GET')return null;
 const state=url.searchParams.get('state')||'';
 if(!state.startsWith(prefix))return null;
 if(!new RegExp('^'+prefix+'[a-f0-9]{64}$').test(state))return reply({message:'Autorização inválida.'},400);
 const target=new URL(portal+'/conta/meta/callback');target.searchParams.set('state',state.slice(prefix.length));
 if(url.searchParams.has('error'))target.searchParams.set('error','access_denied');
 else{
  const code=url.searchParams.get('code');if(!code||code.length>2048)return reply({message:'Autorização inválida.'},400);
  target.searchParams.set('code',code);
 }
 return new Response(null,{status:303,headers:{Location:target.href,'Cache-Control':'no-store','Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}});
}

export async function customerApp(request,env,transport=fetch){
 const url=new URL(request.url);
 if(url.origin!=='https://meta-app.internal'||!uuid.test(request.headers.get('X-Verdefy-Customer')||''))return reply({message:'Acesso restrito.'},401);
 const ready=/^\d{5,30}$/.test(env.META_APP_ID||'')&&/^\d{5,30}$/.test(env.META_GENERAL_LOGIN_CONFIG_ID||'')&&
  Boolean(env.META_APP_SECRET)&&env.META_REDIRECT_URI===registeredCallback;
 const graphVersion=/^v\d+\.0$/.test(env.META_GRAPH_API_VERSION||'')?env.META_GRAPH_API_VERSION:'v26.0';
 if(url.pathname==='/status'&&request.method==='GET')return reply({configured:ready,appId:env.META_APP_ID,
  loginConfigId:env.META_GENERAL_LOGIN_CONFIG_ID,graphVersion,redirectUri:registeredCallback,statePrefix:prefix});
 if(url.pathname!=='/exchange'||request.method!=='POST')return reply({message:'Rota inválida.'},404);
 if(!ready)return reply({message:'Conexão Meta em configuração.'},503);
 if(request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return reply({message:'Solicitação inválida.'},415);
 const reader=request.body?.getReader();if(!reader)return reply({message:'Autorização inválida.'},400);
 let size=0,text='';const decoder=new TextDecoder();
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;
  if(size>4096){await reader.cancel();return reply({message:'Autorização inválida.'},413);}text+=decoder.decode(value,{stream:true});}
 let input;try{input=JSON.parse(text+decoder.decode());}catch{return reply({message:'Autorização inválida.'},400);}
 if(typeof input?.code!=='string'||!input.code||input.code.length>2048)return reply({message:'Autorização inválida.'},400);
 try{
  const endpoint=new URL('https://graph.facebook.com/'+graphVersion+'/oauth/access_token');
  const load=async params=>{
   endpoint.search=new URLSearchParams({client_id:env.META_APP_ID,client_secret:env.META_APP_SECRET,...params}).toString();
   const response=await transport(endpoint,{redirect:'manual',signal:AbortSignal.timeout(15000)}),body=await response.json();
   if(!response.ok||typeof body.access_token!=='string'||!body.access_token||body.access_token.length>4096)throw Error('REJECTED');
   return {access_token:body.access_token,expires_in:Number(body.expires_in)||0};
  };
  const first=await load({code:input.code,redirect_uri:registeredCallback});
  if(first.expires_in&&first.expires_in<86400){try{return reply(await load({grant_type:'fb_exchange_token',fb_exchange_token:first.access_token}));}catch{}}
  return reply(first);
 }catch{return reply({message:'A Meta não concluiu a autorização.'},503);}
}
