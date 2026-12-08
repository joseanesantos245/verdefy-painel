import {installationRequest} from './installations.js';
import {period,summarize} from '../../dist/modules/model.js';

const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const escape=value=>String(value||'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
export async function panelApi(request,env,user){
 const url=new URL(request.url),path=url.pathname;
 if(path==='/api/session')return json({email:user.email,name:user.user_metadata?.verdefy_profile?.name||'',projects:[]});
 if(path==='/api/meta/connect')return new Response(null,{status:303,headers:{Location:'/conta/meta','Cache-Control':'no-store'}});
 const handle=env.CUSTOMER_INSTALLATIONS?.[user.id];
 if(!handle){
  if(request.method!=='GET')return json({message:'Sua instalação precisa ser configurada para salvar integrações.'},503);
  if(path==='/api/catalog')return json({accounts:[],businesses:[],campaigns:[],mappings:[],projects:[],products:[],connection:{connected:false}});
  if(path==='/api/products')return json({products:[]});
  if(path==='/api/meta/status')return json({connected:false,configured:false});
  if(path==='/api/meta/accounts')return json({accounts:[]});
  if(path==='/api/integrations')return json({credentials:[],pixels:[],preferences:[],destinations:[],receipt:{count:0},sources:[],salesStates:[],pixOrders:[],capiStates:[],capiAttempts:[],legacyConfigured:false});
  if(path==='/api/fees')return json({fees:[],rules:[],products:[]});
  if(path==='/api/push')return json({publicKey:null});
  if(path==='/api/dashboard'){
   let p;try{p=period(url.searchParams);}catch(e){return json({message:e.message},400);}
   return json({phase:url.searchParams.get('phase')||'summary',period:p,stats:summarize([],[],false,[]),
    orders:[],campaignReports:[],campaignCatalog:[],metricInsights:[],projectResults:[],projects:[],salesUpdatedAt:Date.now(),
    meta:{available:false,pending:false,message:'Conecte sua loja e sua conta Meta em Integrações.'}});
  }
  return json({message:'Conecte sua instalação em Integrações.'},409);
 }
 return await installationRequest(env,user,path+url.search,request.method==='POST'?await request.json():undefined)||
   json({message:'Não foi possível acessar sua instalação.'},503);
}

export async function panelDocument(request,env,user){
 const original=await env.ASSETS.fetch(new Request(new URL('/',request.url)));
 if(!original.ok)return new Response('Painel indisponível.',{status:503});
 let html=await original.text();
 const profile=user.user_metadata?.verdefy_profile||{};
 html=html.replace('<body>','<body data-customer-name="'+escape(profile.name)+'">')
   .replace(/<div class="owner">[\s\S]*?<\/div>/,'')
   // O customer-panel.js já importa o app.js: remove a tag do index para ele rodar uma vez só, qualquer que seja a versão.
   .replace(/<script type="module" src="\/app\.js\?v=[^"]*"><\/script>/,'');
 html=html.replace('</body>','<script type="module" src="/customer-panel.js?v=5"></script></body>');
 return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
  'Referrer-Policy':'same-origin','X-Content-Type-Options':'nosniff',
  'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; frame-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}});
}
