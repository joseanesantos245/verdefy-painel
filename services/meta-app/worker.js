const digits=/^\d{5,30}$/;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const version=env=>/^v\d+\.0$/.test(env.META_GRAPH_API_VERSION||'')?env.META_GRAPH_API_VERSION:'v27.0';
const configured=env=>digits.test(env.META_APP_ID||'')&&digits.test(env.META_LOGIN_CONFIG_ID||'')&&Boolean(env.META_APP_SECRET)&&
  /^https:\/\/[a-z0-9.-]+$/.test(env.PORTAL_ORIGIN||'');

export async function metaApp(request,env,transport=fetch){
 const url=new URL(request.url);
 if(url.origin!=='https://meta-app.internal'||!uuid.test(request.headers.get('X-Verdefy-Customer')||''))return reply({message:'Acesso restrito.'},401);
 if(env.PLATFORM_META_APP){
  if((url.pathname==='/status'&&request.method==='GET')||(url.pathname==='/exchange'&&request.method==='POST'))return env.PLATFORM_META_APP.fetch(request);
  return reply({message:'Rota inválida.'},404);
 }
 if(url.pathname==='/status'&&request.method==='GET')return reply({configured:configured(env),appId:env.META_APP_ID,loginConfigId:env.META_LOGIN_CONFIG_ID,graphVersion:version(env)});
 if(url.pathname!=='/exchange'||request.method!=='POST')return reply({message:'Rota inválida.'},404);
 if(!configured(env))return reply({message:'Conexão Meta em configuração.'},503);
 if(request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return reply({message:'Solicitação inválida.'},415);
 const reader=request.body?.getReader();if(!reader)return reply({message:'Autorização inválida.'},400);
 let size=0,text='';const decoder=new TextDecoder();
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return reply({message:'Autorização inválida.'},413);}text+=decoder.decode(value,{stream:true});}
 let input;try{input=JSON.parse(text+decoder.decode());}catch{return reply({message:'Autorização inválida.'},400);}
 if(typeof input?.code!=='string'||!input.code||input.code.length>2048)return reply({message:'Autorização inválida.'},400);
 try{
  const endpoint=new URL('https://graph.facebook.com/'+version(env)+'/oauth/access_token');
  const app={client_id:env.META_APP_ID,client_secret:env.META_APP_SECRET};
  const load=async params=>{
   endpoint.search=new URLSearchParams({...app,...params}).toString();
   const response=await transport(endpoint,{redirect:'manual',signal:AbortSignal.timeout(15000)}),body=await response.json();
   if(!response.ok||typeof body.access_token!=='string'||!body.access_token||body.access_token.length>4096)throw Error('EXCHANGE_REJECTED');
   return {access_token:body.access_token,expires_in:Number(body.expires_in)||0};
  };
  const first=await load({redirect_uri:env.PORTAL_ORIGIN+'/conta/meta/callback',code:input.code});
  if(first.expires_in&&first.expires_in<86400){try{return reply(await load({grant_type:'fb_exchange_token',fb_exchange_token:first.access_token}));}catch{}}
  return reply(first);
 }catch{return reply({message:'A Meta não concluiu a autorização. Tente conectar novamente.'},503);}
}
export default {fetch:(request,env)=>metaApp(request,env)};
