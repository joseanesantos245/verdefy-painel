import {renderDashboardState} from './dashboard-editor.js?v=harmony19';
const $=id=>document.getElementById(id);
const header=document.querySelector('header');
const title=document.createElement('div');title.className='dashboard-heading';title.textContent='Dashboard - Principal';header.prepend(title);
const brand=document.querySelector('.brand');brand.setAttribute('aria-label','Verdefy - Início');const brandMark=document.createElement('img');brandMark.src='/icons/verdefy-mark.svg?v=emerald1';brandMark.alt='';brandMark.className='brand-mark';const brandWord=document.createElement('strong');brandWord.className='brand-word';brandWord.textContent='Verdefy';brand.replaceChildren(brandMark,brandWord);document.querySelector('aside').prepend(brand);
for(const b of document.querySelectorAll('aside nav button')){if(b.querySelector('.nav-icon'))continue;const label=b.textContent.trim();b.title=label;b.setAttribute('aria-label',label);const icon=document.createElement('span');icon.className='nav-icon';icon.textContent=label.split(' ')[0];const text=document.createElement('span');text.className='nav-text';text.textContent=label.substring(label.indexOf(' ')+1);b.replaceChildren(icon,text);}
const main=document.querySelector('main');const filters=document.createElement('section');filters.className='filters-panel';filters.setAttribute('aria-label','Filtros do painel');main.prepend(filters);
filters.append(document.querySelector('.page-title'));
const row=document.createElement('div');row.className='filter-row';filters.append(row);
row.append($('period-form'),document.querySelector('.header-filters'),document.querySelector('.global-filters'));
const dashboard=document.querySelector('.dashboard-top');dashboard.prepend($('metrics'));dashboard.append($('details-metrics'));document.querySelector('.metrics-column').remove();
const periodSelect=document.createElement('select');periodSelect.id='period-select';periodSelect.setAttribute('aria-label','Período de visualização');for(const b of document.querySelectorAll('#presets button')){periodSelect.add(new Option(b.textContent,b.dataset.period));}periodSelect.add(new Option('Personalizado','custom'));const periodLabel=document.createElement('label');periodLabel.className='period-select-label';periodLabel.textContent='Período de Visualização';periodLabel.append(periodSelect);$('period-form').prepend(periodLabel);periodSelect.onchange=()=>{if(periodSelect.value==='custom'){$('since').focus();return;}document.querySelector('#presets [data-period="'+periodSelect.value+'"]').click();};$('period-form').addEventListener('submit',()=>periodSelect.value='custom');
// Keep secondary controls available without crowding the dashboard.
const more=document.createElement('button');more.type='button';more.className='more-filters secondary';more.textContent='Mais filtros ⌄';more.setAttribute('aria-expanded','false');filters.append(more);more.onclick=()=>{const open=filters.classList.toggle('filters-expanded');more.setAttribute('aria-expanded',String(open));more.textContent=open?'Menos filtros ⌃':'Mais filtros ⌄';};
periodSelect.addEventListener('change',()=>filters.classList.toggle('custom-period',periodSelect.value==='custom'));
const sidebar=document.querySelector('aside');sidebar.setAttribute('aria-label','Navegação Verdefy');
const brandRow=document.createElement('div');brandRow.className='sidebar-brand-row';sidebar.insertBefore(brandRow,brand);brandRow.append(brand);
const pin=document.createElement('button');pin.type='button';pin.className='sidebar-pin';pin.setAttribute('aria-pressed','false');brandRow.append(pin);
function applyPin(pinned){sidebar.classList.toggle('pinned',pinned);document.body.classList.toggle('sidebar-fixed',pinned);pin.setAttribute('aria-pressed',String(pinned));pin.title=pinned?'Desafixar menu':'Fixar menu aberto';pin.setAttribute('aria-label',pin.title);}
let storedPin=false;try{storedPin=localStorage.getItem('verdefy.sidebarPinned')==='true';}catch{}applyPin(storedPin);
pin.onclick=()=>{const pinned=!sidebar.classList.contains('pinned');applyPin(pinned);try{localStorage.setItem('verdefy.sidebarPinned',String(pinned));}catch{}};
const accountBox=document.createElement('div');accountBox.className='account-box';
const revenueBox=document.createElement('div');revenueBox.className='header-revenue';revenueBox.innerHTML='<div class="revenue-line"><span class="revenue-label">&#9814; Faturamento <span title="Vendas pagas acumuladas da sua loja. Meta visual de R$ 1 milhão. Nunca reseta e acumula a cada nova venda.">&#9432;</span></span><span id="header-revenue-value">R$ 0,00 / R$ 1M</span></div><progress id="revenue-progress" max="100000000" value="0" aria-label="Progresso do faturamento para R$ 1 milhão"></progress>';
function updateHeaderRevenue(amount){
 let stored=0;try{stored=Number(localStorage.getItem('verdefy.totalRevenue'))||0;}catch{}
 const valid=Number.isFinite(amount)&&amount>0;
 const finalAmount=valid?Math.max(amount,stored):stored;
 if(valid&&amount>=stored){try{localStorage.setItem('verdefy.totalRevenue',String(amount));}catch{}}
 const known=finalAmount>0;
 const reais=finalAmount/100;
 const compact=known?(reais>=1000000?(reais/1000000).toLocaleString('pt-BR',{maximumFractionDigits:1})+'M':reais>=1000?(reais/1000).toLocaleString('pt-BR',{maximumFractionDigits:1})+'K':reais.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})):'0,00';
 const valEl=$('header-revenue-value'),progEl=$('revenue-progress');
 if(valEl)valEl.textContent='R$ '+compact+' / R$ 1M';
 if(progEl)progEl.value=Math.max(0,Math.min(100000000,finalAmount));
 if(revenueBox)revenueBox.title='Faturamento acumulado: '+reais.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
}
updateHeaderRevenue(0);
const localeLabel=document.createElement('button');localeLabel.type='button';localeLabel.className='header-locale lang-btn lang-btn--system';localeLabel.setAttribute('aria-label','Idioma: Português do Brasil');localeLabel.title='Português do Brasil';const localeFlag=document.createElement('img');localeFlag.className='lang-flag-img';localeFlag.src='/icons/flag-br.svg';localeFlag.alt='PT-BR';const localeText=document.createElement('span');localeText.className='lang-btn-label lang-btn-label--system';localeText.textContent='PT-BR';localeLabel.append(localeFlag,localeText);
const profileButton=document.createElement('button');profileButton.className='profile-button';profileButton.type='button';profileButton.title='Menu do usuário';
const profileDialog=document.createElement('dialog');profileDialog.innerHTML='<form method="dialog"><h2>Meu perfil</h2><label>Nome de exibi\u00e7\u00e3o<input name="displayName" maxlength="60" required autocomplete="nickname"></label><p>Nome mostrado neste navegador.</p><button value="save">Salvar nome</button><button value="cancel" formnovalidate>Cancelar</button></form>';
document.body.append(profileDialog);
let displayName=document.body.dataset.customerName||'Meu painel';
function paintProfile(){const text=document.createElement('span');text.className='profile-copy';const name=document.createElement('strong');name.textContent=displayName;const role=document.createElement('small');role.textContent='Usuário';text.append(name,role);const avatar=document.createElement('span');avatar.className='profile-avatar';avatar.textContent=displayName.split(/\s+/).filter(Boolean).slice(0,2).map(n=>n[0]).join('').toUpperCase();profileButton.replaceChildren(text,avatar);}paintProfile();
const profileWrap=document.createElement('div');profileWrap.className='profile-wrap';const profileMenu=document.createElement('div');profileMenu.className='profile-menu';profileMenu.id='profile-menu';profileMenu.hidden=true;profileButton.setAttribute('aria-expanded','false');profileButton.setAttribute('aria-controls','profile-menu');
const editProfile=document.createElement('button');editProfile.type='button';editProfile.textContent='Meu perfil';const signOut=document.createElement('a');signOut.href='/conta/perfil';signOut.textContent='⏻  Sair da conta';profileMenu.append(editProfile,signOut);profileWrap.append(profileButton,profileMenu);
function closeProfile(){profileMenu.hidden=true;profileButton.setAttribute('aria-expanded','false');}
profileButton.onclick=()=>{profileMenu.hidden=!profileMenu.hidden;profileButton.setAttribute('aria-expanded',String(!profileMenu.hidden));};
editProfile.onclick=()=>{closeProfile();profileDialog.querySelector('input').value=displayName;profileDialog.showModal();};
document.addEventListener('click',e=>{if(!profileWrap.contains(e.target))closeProfile();});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!profileMenu.hidden){closeProfile();profileButton.focus();}});
profileDialog.addEventListener('close',async()=>{if(profileDialog.returnValue!=='save')return;displayName=profileDialog.querySelector('input').value.trim().slice(0,60)||'Meu painel';try{
 const response=await fetch('/api/customer-profile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:displayName})});
 if(!response.ok)throw Error();document.body.dataset.customerName=displayName;paintProfile();
 }catch{displayName=document.body.dataset.customerName||'Meu painel';paintProfile();}});
accountBox.append(localeLabel,revenueBox,profileWrap);header.querySelector('.logout')?.remove();header.append(accountBox);
document.addEventListener('verdefy:summary',e=>{
  const amount=(e.detail?.allTimeRevenue!=null&&e.detail.allTimeRevenue>0)?e.detail.allTimeRevenue:e.detail?.revenue;
  updateHeaderRevenue(amount);
});
const navPaths={overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',explorer:'M4 4h16v16H4z M8 16v-4 M12 16V8 M16 16v-6',orders:'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 7h6 M9 11h6',campaigns:'M4 13h4l10 5V4L8 9H4z M8 13l2 7h4l-2-5 M21 9v4',tracking:'M3 6h11v11H3z M14 10h4l3 4v3h-7 M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4 M18 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4',settings:'M12 3v3 M12 18v3 M3 12h3 M18 12h3 M5.6 5.6l2.1 2.1 M16.3 16.3l2.1 2.1 M5.6 18.4l2.1-2.1 M16.3 7.7l2.1-2.1 M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10',utms:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2 M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',fees:'M5 19 19 5 M7 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6 M17 14a3 3 0 1 0 0 6 3 3 0 0 0 0-6',reports:'M4 20h16 M7 16v-5 M12 16V6 M17 16v-8',expenses:'M4 7h16v12H4z M4 11h16 M8 15h3 M7 7V5h10v2'};
for(const b of document.querySelectorAll('aside nav button')){const path=navPaths[b.dataset.view];if(!path)continue;const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const shape=document.createElementNS('http://www.w3.org/2000/svg','path');shape.setAttribute('d',path);svg.append(shape);b.querySelector('.nav-icon').replaceChildren(svg);}

// Prepare the saved/default layout before any integration request resolves.
renderDashboardState();
