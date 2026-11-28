import {syncPush} from './modules/push-client.js';
let installEvent;const dialog=document.createElement('dialog');dialog.style.cssText='max-width:420px;width:85vw;border:1px solid #237955;border-radius:18px;padding:24px;background:#10241d;color:#edfdf5';dialog.innerHTML='<h2>Verdefy no celular</h2><p>Instale para abrir como aplicativo e receber avisos neste aparelho.</p><button id="pwa-install">Instalar aplicativo</button><p id="pwa-help">iPhone: Safari → Compartilhar → Adicionar à Tela de Início. Depois abra pelo ícone. Android: use o botão de instalação ou o menu do navegador.</p><p>Ative avisos de Pix gerado e venda aprovada. O valor do pedido aparece no aviso, inclusive na tela bloqueada. Nomes de clientes não são exibidos.</p><button id="pwa-push">Ativar notificações</button><button id="pwa-disable">Desativar neste aparelho</button><p id="pwa-status" role="status"></p><button id="pwa-close">Fechar</button>';document.body.append(dialog);
const menu=document.createElement('button');menu.type='button';menu.className='secondary';menu.style.cssText='margin:12px 8px;padding:12px;max-width:90%';menu.textContent='↓ Instalar app';menu.setAttribute('aria-label','Instalar aplicativo Verdefy e notificações');document.querySelector('aside').append(menu);menu.onclick=()=>dialog.showModal();const $=id=>dialog.querySelector('#'+id),status=t=>$('pwa-status').textContent=t;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;});$('pwa-close').onclick=()=>dialog.close();$('pwa-install').onclick=async()=>{if(installEvent){await installEvent.prompt();installEvent=null;}else status('Use o menu do navegador para adicionar o Verdefy à tela inicial.');};
const id=localStorage.getItem('verdefy-push-device')||crypto.randomUUID();localStorage.setItem('verdefy-push-device',id);const api=async data=>{const r=await fetch('/api/push',{method:data?'POST':'GET',headers:data?{'Content-Type':'application/json'}:{},body:data?JSON.stringify(data):undefined});const d=await r.json();if(!r.ok)throw Error(d.message||'Entre novamente no painel.');return d;};let registration;if('serviceWorker'in navigator)registration=navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(()=>null);

let syncing=false,lastSync=0;
const disabled=()=>localStorage.getItem('verdefy-push-disabled')==='1';
const supported=()=>registration&&'PushManager'in window&&'Notification'in window;
async function synchronize(manual=false){
 if(syncing||(!manual&&(disabled()||Date.now()-lastSync<60000)))return;
 syncing=true;
 try{
  if(!supported())throw Error('Instale o app e abra por seu ícone. No iPhone, use iOS 16.4 ou posterior.');
  if(manual){const permission=await Notification.requestPermission();if(permission!=='granted')throw Error('Permissão não concedida. Confira os ajustes do celular.');localStorage.removeItem('verdefy-push-disabled');}
  if(Notification.permission!=='granted'){status('Ative as notificações neste aparelho para receber Pix e vendas.');return;}
  const config=await api();if(!config.publicKey)throw Error('Notificações ainda em configuração.');
  const active=await syncPush({registration,api,id,publicKey:config.publicKey,allowCreate:true});
  lastSync=Date.now();status(active?'Notificações ativadas neste aparelho: Pix gerado e venda aprovada.':'Toque em Ativar notificações para reconectar este aparelho.');
  menu.textContent=active?'Aplicativo e notificações':'Reconectar notificações';
 }catch(e){status(e.message);menu.textContent='Verificar notificações';}finally{syncing=false;}
}
$('pwa-push').onclick=()=>synchronize(true);
$('pwa-disable').onclick=async()=>{if(syncing)return;syncing=true;localStorage.setItem('verdefy-push-disabled','1');try{await api({action:'remove',id});const sw=await registration;const sub=await sw?.pushManager.getSubscription();if(sub)await sub.unsubscribe();status('Notificações desativadas neste aparelho.');menu.textContent='Aplicativo e notificações';}catch(e){status(e.message);}finally{syncing=false;}};
menu.onclick=()=>{dialog.showModal();synchronize();};
window.addEventListener('online',()=>synchronize());
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')synchronize();});
synchronize();
