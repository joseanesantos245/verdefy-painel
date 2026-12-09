// Dashboards: escolher qual dashboard ver (Principal ou outra) e criar/editar/apagar dashboards.
// Cada dashboard tem as suas lojas (vendas), contas de anúncio (gasto) e pixels do site (funil). Valores em
// outra moeda chegam convertidos para reais pelo servidor. A escolha fica salva neste aparelho.
const KEY='verdefy:board',esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
let state={main:{id:'main',name:'Principal'},boards:[],options:{sources:[],accounts:[],pixels:[]}},current=localStorage.getItem(KEY)||'main';

const board=()=>state.boards.find(b=>b.id===current)||null;
// Conta aparece nesta dashboard? Principal: as que não estão em outra. Outra: só as dela.
function allows(id){const b=board();return b?b.accounts.includes(String(id)):!state.boards.some(x=>x.accounts.includes(String(id)));}
window.__verdefyBoard={get id(){return current;},allows};

async function api(method,path,body){
 const r=await fetch('/api/'+path,{method,cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.message||'Não foi possível concluir.');return d;
}

// Cabeçalho: "Dashboard - <nome>" + botão para trocar/criar.
const heading=document.querySelector('.dashboard-heading');
const label=document.createTextNode('Dashboard - Principal');
const switcher=document.createElement('button');switcher.type='button';switcher.id='board-switch';switcher.className='board-switch';switcher.title='Trocar ou criar dashboard';switcher.setAttribute('aria-label','Trocar ou criar dashboard');
switcher.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
if(heading){for(const n of [...heading.childNodes])if(n.nodeType===3)n.remove();heading.prepend(label,switcher);heading.classList.add('has-boards');}
function paintTitle(){const name=board()?.name||state.main.name;label.textContent='Dashboard - '+name;document.title=board()?name+' · Verdefy':'Verdefy';}

const dialog=document.createElement('dialog');dialog.id='boards-dialog';dialog.className='boards-dialog';document.body.append(dialog);
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});

function choose(id){if(id===current){dialog.close();return;}current=id;localStorage.setItem(KEY,id);paintTitle();dialog.close();document.dispatchEvent(new CustomEvent('verdefy:board-changed',{detail:{id}}));}

function paintList(msg=''){
 const row=(id,name,info,editable)=>'<div class="board-row'+(id===current?' is-current':'')+'"><button type="button" class="board-pick" data-pick="'+esc(id)+'"><strong>'+esc(name)+'</strong><small>'+esc(info)+'</small></button>'+(editable?'<button type="button" class="secondary board-edit" data-edit="'+esc(id)+'">Editar</button>':'')+'</div>';
 const count=b=>[b.sources.length+' loja'+(b.sources.length===1?'':'s'),b.accounts.length+' conta'+(b.accounts.length===1?'':'s'),b.pixels.length+' pixel'+(b.pixels.length===1?'':'s')].join(' · ');
 dialog.innerHTML='<div class="section-heading"><h2>Dashboards</h2><button type="button" class="secondary" data-close aria-label="Fechar">✕</button></div>'+
  '<p class="boards-hint">Cada dashboard mostra só as vendas, o gasto e o funil do que você colocar nela. Vendas em dólar, euro e outras moedas aparecem convertidas para reais. A Principal mostra o que não estiver em outra dashboard.</p>'+
  (msg?'<p class="boards-msg">'+esc(msg)+'</p>':'')+
  '<div class="board-list">'+row('main',state.main.name,'Tudo que não está em outra dashboard',false)+state.boards.map(b=>row(b.id,b.name,count(b),true)).join('')+'</div>'+
  '<button type="button" class="board-new" data-new>+ Nova dashboard</button>';
}

function paintForm(b,msg=''){
 const others=state.boards.filter(x=>x.id!==b?.id),owner=(key,v)=>others.find(x=>x[key].includes(v))?.name;
 const box=(group,key,value,text,sub)=>{const taken=owner(key,value),on=b?.[key].includes(value);return '<label class="board-check'+(taken?' is-taken':'')+'"><input type="checkbox" name="'+group+'" value="'+esc(value)+'"'+(on?' checked':'')+(taken?' disabled':'')+'><span><strong>'+esc(text)+'</strong>'+(sub||taken?'<small>'+esc(taken?'Já está em "'+taken+'"':sub)+'</small>':'')+'</span></label>';};
 const group=(title,hint,items)=>'<fieldset class="board-group"><legend>'+title+'</legend><p>'+hint+'</p>'+(items.length?items.join(''):'<p class="board-empty">Nada cadastrado ainda.</p>')+'</fieldset>';
 dialog.innerHTML='<form class="board-form" novalidate><div class="section-heading"><h2>'+(b?'Editar dashboard':'Nova dashboard')+'</h2><button type="button" class="secondary" data-back aria-label="Voltar">✕</button></div>'+
  (msg?'<p class="boards-msg">'+esc(msg)+'</p>':'')+
  '<label class="board-name"><span>Nome</span><input name="name" maxlength="60" required placeholder="Ex.: Europa (EUR)" value="'+esc(b?.name||'')+'"></label>'+
  group('Lojas (vendas)','As vendas destas lojas saem da Principal e aparecem só aqui.',state.options.sources.map(s=>box('sources','sources',s.source,s.name,s.name!==s.source?s.source:'')))+
  group('Contas de anúncio (gasto)','O gasto destas contas entra só nesta dashboard. Conta em dólar ou euro é convertida para reais.',state.options.accounts.map(a=>box('accounts','accounts',a.id,a.name,a.currency)))+
  group('Pixels do site (funil)','Visitas e checkouts destes pixels contam só aqui.',state.options.pixels.map(p=>box('pixels','pixels',p.id,p.name,p.origin)))+
  '<div class="board-actions">'+(b?'<button type="button" class="danger" data-delete>Apagar dashboard</button>':'<span></span>')+'<div><button type="button" class="secondary" data-back>Cancelar</button> <button type="submit">Salvar</button></div></div></form>';
 const form=dialog.querySelector('form');
 form.onsubmit=async e=>{e.preventDefault();const fd=new FormData(form),save=form.querySelector('[type=submit]');save.disabled=true;
  try{const d=await api('POST','boards',{...(b?{id:b.id}:{}),name:fd.get('name'),sources:fd.getAll('sources'),accounts:fd.getAll('accounts'),pixels:fd.getAll('pixels')});const same=d.board.id===current;await load();choose(d.board.id);if(same)document.dispatchEvent(new CustomEvent('verdefy:board-changed',{detail:{id:current}}));}
  catch(err){paintForm({...(b||{}),name:fd.get('name'),sources:fd.getAll('sources'),accounts:fd.getAll('accounts'),pixels:fd.getAll('pixels'),id:b?.id},err.message);}};
 form.querySelector('[data-delete]')?.addEventListener('click',async()=>{
  if(!confirm('Apagar a dashboard "'+b.name+'"? As lojas, contas e pixels dela voltam para a Principal. Nenhuma venda é apagada.'))return;
  try{await api('DELETE','boards?id='+encodeURIComponent(b.id));await load();if(current===b.id)choose('main');else paintList();}catch(err){paintForm(b,err.message);}
 });
}

dialog.addEventListener('click',e=>{
 const t=e.target.closest('button');if(!t)return;
 if(t.hasAttribute('data-close'))dialog.close();
 else if(t.dataset.pick)choose(t.dataset.pick);
 else if(t.dataset.edit)paintForm(state.boards.find(b=>b.id===t.dataset.edit));
 else if(t.hasAttribute('data-new'))paintForm(null);
 else if(t.hasAttribute('data-back'))paintList();
});

async function open(){paintList();dialog.showModal();try{await load();if(dialog.open&&!dialog.querySelector('form'))paintList();}catch(err){paintList(err.message);}}
switcher.addEventListener('click',open);
document.addEventListener('click',e=>{if(e.target.closest('.mobile-title'))open();});

async function load(){state=await api('GET','boards');paintTitle();}
load().then(()=>{
 // Dashboard salva que não existe mais: volta para a Principal.
 if(current!=='main'&&!board()){current='main';localStorage.setItem(KEY,'main');paintTitle();}
 if(state.boards.length)document.dispatchEvent(new CustomEvent('verdefy:board-changed',{detail:{id:current,initial:true}}));
}).catch(()=>{});
paintTitle();
