// Celular: menu escondido atrás do botão ☰. Abre uma coluna lateral por cima da página; ao escolher uma tela, a coluna fecha.
const small=matchMedia('(max-width:760px)');
function setup(){
 const header=document.querySelector('header'),aside=document.querySelector('aside');
 if(!header||!aside||document.querySelector('.mobile-menu-btn'))return;
 aside.id=aside.id||'main-menu';
 const button=document.createElement('button');button.type='button';button.className='mobile-menu-btn';button.setAttribute('aria-label','Abrir menu');button.setAttribute('aria-controls',aside.id);button.setAttribute('aria-expanded','false');
 button.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
 header.prepend(button);
 const close=document.createElement('button');close.type='button';close.className='mobile-menu-close';close.setAttribute('aria-label','Fechar menu');close.innerHTML='×';aside.prepend(close);
 const backdrop=document.createElement('div');backdrop.className='mobile-nav-backdrop';backdrop.setAttribute('aria-hidden','true');document.body.append(backdrop);
 const set=open=>{document.body.classList.toggle('mobile-nav-open',open);button.setAttribute('aria-expanded',String(open));button.setAttribute('aria-label',open?'Fechar menu':'Abrir menu');if(open)aside.querySelector('nav button.active,nav button')?.focus({preventScroll:true});};
 button.onclick=()=>set(!document.body.classList.contains('mobile-nav-open'));
 close.onclick=()=>{set(false);button.focus({preventScroll:true});};
 backdrop.onclick=()=>set(false);
 aside.addEventListener('click',e=>{if(small.matches&&e.target.closest('nav [data-view]')){set(false);window.scrollTo({top:0});}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('mobile-nav-open')){set(false);button.focus({preventScroll:true});}});
 small.addEventListener('change',()=>{if(!small.matches)set(false);});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
// O cabeçalho pode ser montado depois por outro script: tenta de novo quando ele aparecer.
new MutationObserver((_,o)=>{if(document.querySelector('.mobile-menu-btn'))return o.disconnect();setup();}).observe(document.documentElement,{childList:true,subtree:true});
// Celular: filtros recolhidos num botão "Filtros · período". Abre ao tocar e fecha depois de aplicar.
function setupFilters(){
 for(const panel of document.querySelectorAll('.filters-panel')){
  if(panel.querySelector('.mobile-filter-toggle'))continue;
  const title=panel.querySelector('.page-title');if(!title)continue;
  const toggle=document.createElement('button');toggle.type='button';toggle.className='mobile-filter-toggle';toggle.setAttribute('aria-expanded','false');
  const summary=()=>{const sel=panel.querySelector('#period-form select, select');const label=sel?.options[sel.selectedIndex]?.text||'';toggle.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4-2v-4z"/></svg><span>Filtros'+(label?' · '+label:'')+'</span><i aria-hidden="true">▾</i>';};
  const set=open=>{panel.classList.toggle('mobile-filters-open',open);toggle.setAttribute('aria-expanded',String(open));};
  summary();toggle.onclick=()=>set(!panel.classList.contains('mobile-filters-open'));
  panel.addEventListener('change',summary);
  panel.addEventListener('submit',()=>{if(small.matches)set(false);});
  panel.addEventListener('click',e=>{const b=e.target.closest('button');if(small.matches&&b&&b!==toggle&&(b.type==='submit'||/Atualizar visualiza|Aplicar/i.test(b.textContent)))setTimeout(()=>set(false),0);});
  title.after(toggle);
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setupFilters);else setupFilters();
new MutationObserver((_,o)=>{if(document.querySelector('.filters-panel .mobile-filter-toggle'))return o.disconnect();setupFilters();}).observe(document.documentElement,{childList:true,subtree:true});
