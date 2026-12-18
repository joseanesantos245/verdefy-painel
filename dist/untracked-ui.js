// Tarja "venda não trackeada" ao lado do contador da aba Campanhas.
// Lista as vendas pagas do período sem campanha e deixa o proprietário escolher campanha, conjunto e anúncio da conta.
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=c=>(Number(c||0)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const when=t=>new Date(t).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
let ctx={list:[],account:'',since:'',until:''};
function badge(){
 let b=$('untracked-badge');
 if(!b){const count=$('bulk-count');if(!count)return null;b=document.createElement('button');b.type='button';b.id='untracked-badge';b.className='untracked-badge';b.hidden=true;count.after(b);b.addEventListener('click',open);}
 return b;
}
function paint(){
 const b=badge();if(!b)return;const n=ctx.list.length;b.hidden=!n;
 b.innerHTML='<span aria-hidden="true">⚠</span> '+n+(n===1?' venda não trackeada':' vendas não trackeadas');
 b.title='Vendas pagas no período que chegaram sem campanha. Clique para informar de qual anúncio vieram.';
}
document.addEventListener('verdefy:explorer-report',e=>{const d=e.detail||{};ctx={list:Array.isArray(d.report?.untracked)?d.report.untracked:[],account:d.account||'',since:d.since||'',until:d.until||''};paint();});
async function rows(level,extra){
 const r=await fetch('/api/meta/explorer?'+new URLSearchParams({level,account:ctx.account,since:ctx.since,until:ctx.until,...extra}),{cache:'no-store'});const d=await r.json();
 if(!r.ok)throw Error(d.message||'Não foi possível consultar a Meta.');return (d.rows||[]).map(n=>({id:String(n.id),name:String(n.name||n.id),campaign_id:String(n.campaign_id||''),adset_id:String(n.adset_id||'')}));
}
function dialog(){
 let d=$('untracked-dialog');if(d)return d;
 d=document.createElement('dialog');d.id='untracked-dialog';d.className='untracked-dialog';
 d.innerHTML='<form method="dialog" class="untracked-head"><h2>Vendas não trackeadas</h2><button aria-label="Fechar">×</button></form><p class="fine">Vendas pagas neste período que chegaram ao Verdefy sem a campanha (ex.: o cliente voltou pelo link do WhatsApp). Escolha de onde ela veio: a venda passa a contar na campanha, no conjunto e no anúncio escolhidos. Nenhum evento é reenviado à Meta.</p><div id="untracked-list"></div><p id="untracked-message" role="status"></p>';
 document.body.append(d);d.addEventListener('close',()=>{if(d.dataset.changed==='1'){d.dataset.changed='';$('explorer-refresh')?.click();}});return d;
}
function list(){
 const box=$('untracked-list');box.replaceChildren();
 if(!ctx.list.length){box.innerHTML='<p>Nenhuma venda sem campanha neste período.</p>';return;}
 for(const s of ctx.list){
  const item=document.createElement('article');item.className='untracked-item';
  item.innerHTML='<div class="untracked-info"><strong>'+esc(money(s.amount))+'</strong><span>'+esc(when(s.paidAt))+' · '+esc(s.sourceName||s.source)+'</span><small>'+esc(s.items.join(', ')||'Produto não informado')+'</small></div><button type="button" class="secondary">Informar campanha</button>';
  item.querySelector('button').addEventListener('click',()=>form(item,s));box.append(item);
 }
}
function select(label,name,required){const l=document.createElement('label');l.innerHTML=esc(label)+'<select name="'+name+'"'+(required?' required':'')+'><option value="">'+(required?'Escolha…':'Não sei / pular')+'</option></select>';return l;}
function fill(sel,items,empty){const s=sel.querySelector('select');s.length=1;for(const n of items){const o=document.createElement('option');o.value=n.id;o.textContent=n.name+' · '+n.id;s.append(o);}s.disabled=!items.length;if(!items.length&&empty)s.options[0].textContent=empty;}
async function form(item,sale){
 item.querySelector('form')?.remove();
 const f=document.createElement('form');f.className='untracked-form';
 const c=select('Campanha','campaign',true),a=select('Conjunto de anúncios','adset',false),ad=select('Anúncio','ad',false);
 const save=document.createElement('button');save.textContent='Salvar';const msg=document.createElement('small');msg.setAttribute('role','status');
 const pick=document.createElement('div');pick.className='untracked-pick';pick.append(c,a,ad);
 const typed=document.createElement('div');typed.className='untracked-typed';typed.hidden=true;
 typed.innerHTML='<small>Cole os códigos (IDs) do Gerenciador de Anúncios. Basta o do anúncio: o conjunto e a campanha vêm junto, conferidos na Meta.</small>'+[['campaign','Código da campanha'],['adset','Código do conjunto'],['ad','Código do anúncio']].map(([n,l])=>'<label>'+l+'<input name="code-'+n+'" inputmode="numeric" autocomplete="off" maxlength="40" placeholder="Ex.: 120255366659530184"></label>').join('');
 const toggle=document.createElement('button');toggle.type='button';toggle.className='link untracked-toggle';toggle.textContent='Prefiro digitar os códigos';
 toggle.onclick=()=>{const t=typed.hidden;typed.hidden=!t;pick.hidden=t;toggle.textContent=t?'Prefiro escolher na lista':'Prefiro digitar os códigos';cs.required=!t;msg.textContent='';(t?typed.querySelector('input[name=code-ad]'):cs).focus();};
 f.append(toggle,pick,typed,save,msg);item.append(f);
 const cs=c.querySelector('select'),as=a.querySelector('select'),ds=ad.querySelector('select');as.disabled=ds.disabled=true;
 msg.textContent='Carregando campanhas da Meta…';
 try{fill(c,await rows('campaigns',{}));msg.textContent='';}catch(e){msg.textContent=e.message;}
 cs.onchange=async()=>{fill(a,[]);fill(ad,[]);as.disabled=ds.disabled=true;if(!cs.value)return;msg.textContent='Carregando conjuntos…';try{fill(a,(await rows('adsets',{campaign:cs.value})).filter(n=>n.campaign_id===cs.value),'Nenhum conjunto');msg.textContent='';}catch(e){msg.textContent=e.message;}};
 as.onchange=async()=>{fill(ad,[]);ds.disabled=true;if(!as.value)return;msg.textContent='Carregando anúncios…';try{fill(ad,(await rows('ads',{campaign:cs.value,adset:as.value})).filter(n=>n.adset_id===as.value),'Nenhum anúncio');msg.textContent='';}catch(e){msg.textContent=e.message;}};
 f.onsubmit=async e=>{e.preventDefault();const code=n=>typed.querySelector('input[name=code-'+n+']').value.replace(/\s+/g,'');const choice=typed.hidden?{campaign:cs.value,adset:as.value,ad:ds.value}:{campaign:code('campaign'),adset:code('adset'),ad:code('ad')};
  if(typed.hidden&&!cs.value){msg.textContent='Escolha a campanha.';return;}if(!typed.hidden){const bad=Object.values(choice).find(v=>v&&!/^\d{5,30}$/.test(v));if(bad!==undefined){msg.textContent='O código '+bad+' não é válido: use só os números do ID.';return;}if(!choice.campaign&&!choice.adset&&!choice.ad){msg.textContent='Digite pelo menos o código do anúncio.';return;}}save.disabled=true;msg.textContent='Conferindo na Meta e salvando…';
  try{const r=await fetch('/api/manual-attribution',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({source:sale.source,orderId:sale.orderId,account:ctx.account,...choice,since:ctx.since,until:ctx.until})});const d=await r.json();if(!r.ok)throw Error(d.message||'Não foi possível salvar.');
   ctx.list=ctx.list.filter(x=>!(x.source===sale.source&&x.orderId===sale.orderId));$('untracked-dialog').dataset.changed='1';paint();item.replaceChildren(Object.assign(document.createElement('p'),{className:'untracked-done',textContent:'✓ '+money(sale.amount)+' ligada a '+d.tracking.utm_campaign.replace(/\|\d+$/,'')}));}
  catch(err){msg.textContent=err.message;save.disabled=false;}};
}
function open(){const d=dialog();$('untracked-message').textContent='';list();if(!d.open)d.showModal();}
