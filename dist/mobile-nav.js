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

// Celular: a linha de totais (ex.: "Total · 141 campanhas · R$ 3.292,97") fica fixa logo acima da barra de abas,
// já ao abrir a tela. É uma cópia da linha da tabela, com as mesmas larguras e a mesma rolagem lateral.
const TOTAL_SOURCES=['#explorer-table','#campaign-list .table-wrap'];
let dock=null,dockSource=null,dockQueued=false,dockSyncing=false;
// Larguras mudam sem trocar o HTML (fontes, ajuste de colunas, giro da tela): refaz a barra quando a tabela muda de tamanho.
let watched=null;const resizeWatch=new ResizeObserver(()=>queueDock());
function dockSourceNow(){
 if(!small.matches)return null;
 for(const sel of TOTAL_SOURCES){const box=document.querySelector(sel);if(!box||box.closest('[hidden]')||!box.offsetParent)continue;const row=box.querySelector('tfoot tr.totals-row');if(row)return {box,row};}
 return null;
}
function hideDock(){if(dock)dock.hidden=true;document.body.classList.remove('has-totals-dock');}
function buildDock(){
 dockQueued=false;const found=dockSourceNow();if(!found){hideDock();return;}
 if(!dock){dock=document.createElement('div');dock.className='mobile-totals-dock';dock.setAttribute('role','region');dock.setAttribute('aria-label','Totais da tabela');document.body.append(dock);dock.addEventListener('scroll',()=>{if(dockSyncing||!dockSource)return;dockSyncing=true;dockSource.scrollLeft=dock.scrollLeft;requestAnimationFrame(()=>dockSyncing=false);},{passive:true});}
 if(dockSource!==found.box){dockSource?.removeEventListener('scroll',followSource);dockSource=found.box;dockSource.addEventListener('scroll',followSource,{passive:true});}
 const cells=[...found.row.cells],table=document.createElement('table'),cols=document.createElement('colgroup'),tr=found.row.cloneNode(true);
 for(const td of cells){const col=document.createElement('col');col.style.width=td.getBoundingClientRect().width+'px';cols.append(col);}
 table.style.width=found.row.closest('table').getBoundingClientRect().width+'px';tr.removeAttribute('id');for(const x of tr.querySelectorAll('[id]'))x.removeAttribute('id');
 // As colunas vazias antes do nome (seleção/status) viram uma só célula com "Total · N campanhas", visível já no começo.
 const nameAt=[...tr.cells].findIndex(td=>td.dataset.columnId==='name');if(nameAt>0&&[...tr.cells].slice(0,nameAt).every(td=>!td.textContent.trim())){const first=tr.cells[0];first.replaceChildren(...tr.cells[nameAt].childNodes);first.colSpan=nameAt+1;first.className='dock-label';for(let i=nameAt;i>0;i--)tr.cells[i].remove();}
 table.append(cols,document.createElement('tbody'));table.tBodies[0].append(tr);dock.replaceChildren(table);
 const tabbar=document.querySelector('.mobile-tabbar');if(tabbar)dock.style.bottom=Math.max(0,innerHeight-tabbar.getBoundingClientRect().top)+'px';
 // Mesma faixa horizontal da tabela (a caixa da tabela tem margem lateral): as colunas da barra caem embaixo das colunas da tabela.
 const br=found.box.getBoundingClientRect(),tr0=found.row.closest('table').getBoundingClientRect();dock.style.left=Math.round(br.left+found.box.clientLeft)+'px';dock.style.right='auto';dock.style.width=found.box.clientWidth+'px';table.style.marginLeft=Math.max(0,tr0.left-br.left-found.box.clientLeft+found.box.scrollLeft)+'px';
 if(watched!==found.row.closest('table')){resizeWatch.disconnect();watched=found.row.closest('table');resizeWatch.observe(watched);resizeWatch.observe(found.box);}
 dock.scrollLeft=dockSource.scrollLeft;placeDock();
}
function followSource(){if(dockSyncing||!dock)return;dockSyncing=true;dock.scrollLeft=dockSource.scrollLeft;requestAnimationFrame(()=>dockSyncing=false);placeDock();}
// Esconde a cópia quando a linha original já está inteira à vista (fim da tabela na tela), para não duplicar.
function placeDock(){
 if(!dock||!dockSource)return;const row=dockSource.querySelector('tfoot tr.totals-row');if(!row||!dockSourceNow()){hideDock();return;}
 const r=row.getBoundingClientRect(),top=document.querySelector('header')?.getBoundingClientRect().bottom||0,bottom=document.querySelector('.mobile-tabbar')?.getBoundingClientRect().top||innerHeight;
 const visible=r.height>0&&r.top>=top&&r.bottom<=bottom;dock.hidden=visible;document.body.classList.add('has-totals-dock');
}
function queueDock(){if(dockQueued)return;dockQueued=true;requestAnimationFrame(buildDock);}
new MutationObserver(muts=>{if(muts.some(m=>m.target!==dock&&!dock?.contains(m.target)))queueDock();}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
addEventListener('scroll',placeDock,{passive:true});addEventListener('resize',queueDock);small.addEventListener('change',queueDock);
