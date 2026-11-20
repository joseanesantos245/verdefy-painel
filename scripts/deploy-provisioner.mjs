import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';

// Capture the existing CLI session in memory. Never write or print credentials.
const result=spawnSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','auth','token','--json'],{encoding:'utf8',windowsHide:true});
if(result.status!==0)throw Error('Autentique o Wrangler antes de publicar.');
const {token}=JSON.parse(result.stdout);
if(!token)throw Error('Sessão Wrangler indisponível.');
const config=JSON.parse(await readFile(process.argv[2]||'services/customer-provisioner/wrangler.jsonc','utf8'));
if(config.name!=='verdefy-provisioner'||config.workers_dev!==false||config.preview_urls!==false||
 !/^[a-f0-9]{32}$/.test(config.vars.CF_ACCOUNT_ID))throw Error('Confira o destino privado do provisionador.');
const script=(await build({entryPoints:['services/customer-provisioner/worker.js'],bundle:true,write:false,format:'esm',target:'es2022'})).outputFiles[0].text;
const bindings=[...config.d1_databases.map(d=>({name:d.binding,type:'d1',id:d.database_id})),
 ...Object.entries(config.vars).map(([name,text])=>({name,type:'plain_text',text:String(text)}))];
const form=new FormData();
form.append('metadata',new Blob([JSON.stringify({main_module:'worker.js',compatibility_date:config.compatibility_date,
 bindings,keep_bindings:['plain_text','json','secret_text','service'],observability:config.observability,
 annotations:{'workers/message':'Provisioner source published from GitHub'}})],{type:'application/json'}));
form.append('worker.js',new Blob([script],{type:'application/javascript+module'}),'worker.js');
const base='https://api.cloudflare.com/client/v4/accounts/'+config.vars.CF_ACCOUNT_ID+'/workers/scripts/'+config.name;
for(const [url,method,body] of [[base,'PUT',form],[base+'/subdomain','POST',JSON.stringify({enabled:false,previews_enabled:false})]]){
 const response=await fetch(url,{method,headers:{Authorization:'Bearer '+token,...(body instanceof FormData?{}:{'Content-Type':'application/json'})},body});
 const data=await response.json();
 if(!response.ok||!data.success)throw Error('Publicação não confirmada: HTTP '+response.status);
}
const response=await fetch(base+'/deployments',{headers:{Authorization:'Bearer '+token}});
const data=await response.json();
if(!response.ok||!data.success)throw Error('Não foi possível conferir a versão ativa.');
console.log(JSON.stringify({worker:config.name,active:data.result.deployments[0].versions}));
