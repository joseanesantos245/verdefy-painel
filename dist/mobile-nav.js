// Celular: barra de cima (logo, nome do painel no meio, editar e tema), barra de abas embaixo e "⋯" que abre a coluna lateral.
const small=matchMedia('(max-width:760px)');
const TABS=['overview','explorer','orders','reports','campaigns'];
const icon=(path)=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
let built=false,parts={};

function setOpen(open){
 document.body.classList.toggle('mobile-nav-open',open);
 parts.more?.setAttribute('aria-expanded',String(open));
 if(open)document.querySelector('aside nav button.active,aside nav button')?.focus({preventScroll:true});
}

function themeIsDark(){return document.documentElement.dataset.theme==='black';}
function paintTheme(){
 const b=parts.theme;if(!b)return;const dark=themeIsDark();
 b.innerHTML=dark?icon('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor"/>'):icon('<circle cx="12" cy="12" r="4.2" fill="currentColor"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>');
 b.setAttribute('aria-label',dark?'Mudar para o tema claro':'Mudar para o tema escuro');b.title=b.getAttribute('aria-label');
}

// Coloca/retira as peças do cabeçalho nos lugares do celular, sem perder os eventos de cada botão.
function place(){
 const header=document.querySelector('header'),aside=document.querySelector('aside'),heading=document.querySelector('.dashboard-heading');
 if(!header||!aside||!heading||!parts.actions)return;
 const edit=document.getElementById('edit-dashboard'),profile=document.querySelector('.profile-wrap'),accountBox=document.querySelector('.account-box');
 if(small.matches){
  if(edit&&edit.parentElement!==parts.actions)parts.actions.prepend(edit);
  if(profile&&profile.parentElement!==parts.profileSlot)parts.profileSlot.append(profile);
 }else{
  if(edit&&edit.parentElement!==heading)heading.append(edit);
  if(profile&&accountBox&&profile.parentElement!==accountBox)accountBox.append(profile);
  setOpen(false);
 }
}

function syncTabs(){
 const active=document.querySelector('aside nav button.active')?.dataset.view;
 for(const b of parts.tabs?.querySelectorAll('[data-tab]')||[])b.classList.toggle('active',b.dataset.tab===active);
 parts.more?.classList.toggle('active',!!active&&!TABS.includes(active));
}

function setup(){
 const header=document.querySelector('header'),aside=document.querySelector('aside'),heading=document.querySelector('.dashboard-heading'),nav=aside?.querySelector('nav');
 if(built||!header||!aside||!heading||!nav||!nav.querySelector('[data-view] svg'))return;
 built=true;aside.id=aside.id||'main-menu';

 // Barra de cima: logo · nome do painel (sem "Dashboard -") · editar e tema.
 const bar=document.createElement('div');bar.className='mobile-topbar';
 const logo=document.createElement('a');logo.className='mobile-logo';logo.href='/';logo.setAttribute('aria-label','Verdefy - Início');logo.innerHTML='<img src="/icons/verdefy-mark.svg?v=emerald1" alt="" width="30" height="30"><strong>Verdefy</strong>';
 const title=document.createElement('span');title.className='mobile-title';
 const setTitle=()=>{const t=[...heading.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();title.textContent=t.replace(/^dashboard\s*[-–—]\s*/i,'')||t;};setTitle();
 new MutationObserver(setTitle).observe(heading,{childList:true,characterData:true,subtree:true});
 const actions=document.createElement('div');actions.className='mobile-actions';
 const theme=document.createElement('button');theme.type='button';theme.className='mobile-theme';
 theme.onclick=()=>{const target=themeIsDark()?'light':'black';const opt=document.querySelector('.theme-option[data-theme-value="'+target+'"]');if(opt)opt.click();else document.documentElement.dataset.theme=target;requestAnimationFrame(paintTheme);};
 new MutationObserver(paintTheme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
 actions.append(theme);bar.append(logo,title,actions);header.prepend(bar);

 // Coluna lateral: botão de fechar e lugar do perfil (Meu painel / Sair).
 const close=document.createElement('button');close.type='button';close.className='mobile-menu-close';close.setAttribute('aria-label','Fechar menu');close.textContent='×';aside.prepend(close);
 const profileSlot=document.createElement('div');profileSlot.className='mobile-profile-slot';aside.append(profileSlot);
 const backdrop=document.createElement('div');backdrop.className='mobile-nav-backdrop';backdrop.setAttribute('aria-hidden','true');document.body.append(backdrop);

 // Barra de baixo: telas principais + "⋯" para o resto.
 const tabs=document.createElement('nav');tabs.className='mobile-tabbar';tabs.setAttribute('aria-label','Navegação rápida');
 for(const view of TABS){const src=nav.querySelector('[data-view="'+view+'"]');if(!src)continue;const b=document.createElement('button');b.type='button';b.dataset.tab=view;const label=src.querySelector('.nav-text')?.textContent?.trim()||view;b.setAttribute('aria-label',label);b.title=label;b.innerHTML=(src.querySelector('svg')?.outerHTML||'')+'<span>'+label+'</span>';b.onclick=()=>{src.click();setOpen(false);window.scrollTo({top:0});};tabs.append(b);}
 const more=document.createElement('button');more.type='button';more.className='mobile-more';more.setAttribute('aria-label','Mais telas');more.setAttribute('aria-controls',aside.id);more.setAttribute('aria-expanded','false');more.innerHTML=icon('<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>')+'<span>Mais</span>';
 more.onclick=()=>setOpen(!document.body.classList.contains('mobile-nav-open'));tabs.append(more);document.body.append(tabs);

 parts={bar,actions,theme,profileSlot,tabs,more};
 close.onclick=()=>{setOpen(false);more.focus({preventScroll:true});};
 backdrop.onclick=()=>setOpen(false);
 aside.addEventListener('click',e=>{if(small.matches&&e.target.closest('nav [data-view]')){setOpen(false);window.scrollTo({top:0});}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('mobile-nav-open')){setOpen(false);more.focus({preventScroll:true});}});
 new MutationObserver(syncTabs).observe(nav,{attributes:true,subtree:true,attributeFilter:['class']});
 small.addEventListener('change',place);
 paintTheme();syncTabs();place();
 // O botão de editar é criado depois pelo editor do dashboard: reposiciona quando ele aparecer.
 new MutationObserver(()=>{if(small.matches)place();}).observe(header,{childList:true,subtree:true});
}

// Filtros recolhidos em "Filtros · período" no celular. Abre ao tocar e fecha depois de aplicar.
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

function boot(){setup();setupFilters();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
// Cabeçalho, menu e filtros são montados por outros scripts: tenta de novo até tudo existir.
new MutationObserver((_,o)=>{boot();if(built&&document.querySelector('.filters-panel .mobile-filter-toggle'))o.disconnect();}).observe(document.documentElement,{childList:true,subtree:true});
// Celular: puxar a tela para baixo no topo atualiza (Resumo e demais telas: "Atualizar dados"; Campanhas: "Atualizar").
{const LIMIT=70;let startY=null,pull=0,tip=null;
 const target=()=>{const ex=document.getElementById('explorer');if(ex&&!ex.hidden)return document.getElementById('explorer-refresh');const r=document.getElementById('refresh');return r&&r.offsetParent?r:null;};
 const show=()=>{if(!tip){tip=document.createElement('div');tip.className='pull-refresh';tip.setAttribute('aria-hidden','true');tip.innerHTML='<span class="pull-refresh-icon">↻</span><span class="pull-refresh-text"></span>';document.body.append(tip);}return tip;};
 const paint=()=>{const t=show(),p=Math.min(pull,LIMIT*1.4);t.style.setProperty('--pull',p+'px');t.classList.toggle('is-ready',pull>=LIMIT);t.querySelector('.pull-refresh-text').textContent=pull>=LIMIT?'Solte para atualizar':'Puxe para atualizar';t.classList.add('is-visible');};
 const reset=()=>{startY=null;pull=0;tip?.classList.remove('is-visible','is-ready');};
 addEventListener('touchstart',e=>{if(!small.matches||e.touches.length!==1||scrollY>0||document.body.classList.contains('dashboard-editing')||document.body.classList.contains('mobile-nav-open')||e.target.closest('dialog,#metric-palette,.table-wrap,input,select,textarea')){startY=null;return;}startY=e.touches[0].clientY;pull=0;},{passive:true});
 addEventListener('touchmove',e=>{if(startY==null)return;if(scrollY>0){reset();return;}pull=Math.max(0,(e.touches[0].clientY-startY)*.55);if(pull>4)paint();},{passive:true});
 addEventListener('touchend',()=>{if(startY==null)return;const go=pull>=LIMIT,btn=target();reset();if(go&&btn&&!btn.disabled){tip?.classList.add('is-loading');const tx=tip?.querySelector('.pull-refresh-text');if(tx)tx.textContent='Atualizando…';btn.click();setTimeout(()=>tip?.classList.remove('is-loading'),1200);}},{passive:true});
 addEventListener('touchcancel',reset,{passive:true});}
