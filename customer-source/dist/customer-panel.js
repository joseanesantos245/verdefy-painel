import './app.js?v=harmony9';
import './dashboard-layout.js?v=harmony9';
// A página de notificações é servida pelo Worker (/conta/notificacoes), não é uma tela do app.js:
// o item do menu abre essa página em vez de trocar de view.
const menu=document.querySelector('aside nav');
if(menu&&!menu.querySelector('[data-notifications-link]')){
 const item=document.createElement('button');
 item.type='button';item.dataset.notificationsLink='';item.title='Notificações';item.setAttribute('aria-label','Notificações');
 const icon=document.createElement('span');icon.className='nav-icon';icon.textContent='♧';
 const text=document.createElement('span');text.className='nav-text';text.textContent='Notificações';
 item.append(icon,text);
 item.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();location.assign('/conta/notificacoes');},true);
 menu.append(item);
}
const panel=document.querySelector('[data-integration-panel="ads"]');
if(panel){
 const article=document.createElement('article');article.className='panel';
 article.innerHTML='<h2>Seu painel</h2><p>Configure as lojas e os dispositivos da sua conta.</p><a class="meta-connect-button" href="/conta/lojas">Conectar loja</a> <a class="meta-connect-button" href="/conta/notificacoes">Notificações</a>';
 panel.prepend(article);
 const status=document.createElement('p');status.setAttribute('role','status');article.append(status);
 let attempts=0,wasPreparing=false;
 async function prepare(){
  try{
   const response=await fetch('/api/installation',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',cache:'no-store'});
   if(!response.ok)throw Error();
   const state=await response.json();
   if(state.ready){status.textContent='Sua instalação está pronta para conectar lojas.';if(wasPreparing)location.reload();return;}
   const blocked=['configuration','capacity','unavailable'].includes(state.stage);
   status.textContent=blocked?'A ativação da sua instalação precisa ser concluída pelo Verdefy.':'Preparando sua instalação individual…';
   if(!blocked&&++attempts<30){wasPreparing=true;setTimeout(prepare,3000);}
  }catch{status.textContent='Não foi possível verificar sua instalação. Tente atualizar o painel.';}
 }
 prepare();
}
const view=new URL(location.href).searchParams.get('view');
if(['overview','explorer','orders','campaigns','settings','utms','fees'].includes(view))
 document.querySelector('aside nav button[data-view="'+view+'"]')?.click();
