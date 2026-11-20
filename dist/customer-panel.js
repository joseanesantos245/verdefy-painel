import './app.js?v=customer-panel2';
import './dashboard-layout.js?v=stable-boot1';
const panel=document.querySelector('[data-integration-panel="ads"]');
if(panel){
 const article=document.createElement('article');article.className='panel';
 article.innerHTML='<h2>Seu painel</h2><p>Configure as lojas e os dispositivos da sua conta.</p><a class="meta-connect-button" href="/conta/lojas">Conectar loja</a> <a class="meta-connect-button" href="/conta/notificacoes">Notificações</a>';
 panel.prepend(article);
}
const view=new URL(location.href).searchParams.get('view');
if(['overview','explorer','orders','campaigns','settings','utms','fees'].includes(view))
 document.querySelector('aside nav button[data-view="'+view+'"]')?.click();
