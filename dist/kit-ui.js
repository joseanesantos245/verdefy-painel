// Integrações → Loja nova: assistente passo a passo para ligar o rastreamento completo em qualquer projeto.
const $=id=>document.getElementById(id);
const RECEIVER='https://verdefy.loja-oficial.workers.dev';
const UTM='utm_source=FB&utm_id={{campaign.id}}&utm_campaign={{campaign.name}}|{{campaign.id}}&utm_medium={{adset.name}}|{{adset.id}}&utm_content={{ad.name}}|{{ad.id}}&utm_term={{placement}}';
const STORE_KEY='verdefy:kit-wizard';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PLATFORMS=['Kiwify','Hotmart','Cakto','Yampi','Eduzz','Ticto','Perfect Pay','Outra'];
const CHECKOUT=`// No checkout (navegador): mande isto junto do pedido para o servidor da loja.
const rastreio = window.Verdefy?.checkoutData?.() || {};
await fetch('/api/pedido', { method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ ...pedido, rastreio }) });`;
const SERVER=`// No servidor da loja (ex.: Cloudflare Worker). Token salvo como segredo VERDEFY_TOKEN.
import { createVerdefy } from './verdefy-connector.js';
const verdefy = createVerdefy({ token: env.VERDEFY_TOKEN });

// Pix gerado com sucesso pelo gateway
await verdefy.venda({ id: pedido.id, valor: pedido.total, gateway: 'nome-do-gateway',
  criadoEm: pedido.criadoEm, itens: pedido.itens, cliente: pedido.cliente,
  rastreio: pedido.rastreio, ip: request.headers.get('CF-Connecting-IP'),
  navegador: request.headers.get('User-Agent') }, 'pix_gerado');

// Gateway confirmou o pagamento (consulte o gateway antes!)
await verdefy.venda({ ...dadosDoPedido, pagoEm: confirmacao.pagoEm }, 'pago');

// Pix expirou / pagamento estornado
await verdefy.venda(dadosDoPedido, 'expirado');
await verdefy.venda({ ...dadosDoPedido, pagoEm, reembolsadoEm }, 'reembolsado');

// itens: [{ id: 'produto-fixo', nome: 'Nome', quantidade: 1 }]  ← sempre o mesmo id por produto
// cliente: { email, telefone, nome, cidade, uf, cep }          ← vai só criptografado (SHA-256)`;

let data=null,catalog=null,freshToken=null,lastStep=null;
let state=(()=>{try{return JSON.parse(localStorage.getItem(STORE_KEY)||'{}');}catch{return {};}})();
const save=()=>{try{localStorage.setItem(STORE_KEY,JSON.stringify(state));}catch{}};
const el=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e;};
async function api(body){const r=await fetch('/api/integrations',{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,cache:'no-store'});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.message||'Não foi possível concluir.');return d;}
function download(name,text,type='text/plain'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}));a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);}
function codeBlock(label,text,file){
 const wrap=el('div','kit-code'),area=document.createElement('textarea');area.readOnly=true;area.rows=Math.min(16,text.split('\n').length+1);area.value=text;area.setAttribute('aria-label',label);
 const row=el('div','kit-actions'),copy=el('button','secondary');copy.type='button';copy.textContent='Copiar';copy.onclick=async()=>{try{await navigator.clipboard.writeText(area.value);copy.textContent='Copiado ✓';setTimeout(()=>copy.textContent='Copiar',1500);}catch{area.select();}};row.append(copy);
 if(file){const dl=el('button','secondary');dl.type='button';dl.textContent='Baixar '+file.name;dl.onclick=()=>download(file.name,area.value,file.type);row.append(dl);}
 wrap.append(area,row);return wrap;
}
function policyHtml(f){
 const today=new Date().toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'});
 const id=[f.company&&esc(f.company),f.cnpj&&'CNPJ '+esc(f.cnpj)].filter(Boolean).join(', ');
 return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Política de Privacidade e Cookies — ${esc(f.store)}</title>${f.pixel?'<script defer src="'+RECEIVER+'/verdefy.js?pixel='+esc(f.pixel)+'" data-policy="/privacidade"></script>':''}
<style>body{margin:0;background:#f7faf8;color:#1d2b24;font:16px/1.6 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif}main{max-width:760px;margin:0 auto;padding:28px 18px 60px}h1{font-size:26px;line-height:1.25}h2{font-size:18px;margin-top:28px}table{width:100%;border-collapse:collapse;font-size:14px;background:#fff}th,td{border:1px solid #dfe8e2;padding:8px 10px;text-align:left;vertical-align:top}th{background:#eef5f1}button{min-height:42px;padding:0 18px;border-radius:10px;border:0;background:#087f53;color:#fff;font-weight:600;cursor:pointer}</style></head>
<body><main>
<h1>Política de Privacidade e Cookies — ${esc(f.store)}</h1>
<p><small>Atualizada em ${today}.</small></p>
<p>Esta política explica como ${esc(f.store)}${id?` (${id})`:''}, controladora dos dados, coleta e usa dados pessoais, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD).</p>
<h2>1. Dados que coletamos</h2>
<table><tr><th>Dado</th><th>Para quê</th><th>Base legal</th></tr>
<tr><td>Nome, CPF, e-mail, telefone e endereço informados no pedido</td><td>Processar pagamento, emitir documentos, entregar e dar suporte</td><td>Execução do contrato e obrigação legal</td></tr>
<tr><td>Origem da visita (campanha, anúncio, posicionamento) e páginas acessadas</td><td>Saber quais anúncios trazem vendas e melhorar a loja</td><td>Legítimo interesse</td></tr>
<tr><td>Cookies de marketing, endereço IP e navegador</td><td>Medir o resultado dos anúncios (Facebook e Instagram)</td><td>Consentimento, que pode ser recusado ou revogado</td></tr></table>
<h2>2. Cookies</h2>
<p><strong>Essenciais:</strong> fazem o site e o carrinho funcionarem. <strong>Marketing:</strong> medem os anúncios e só são usados enquanto você não recusar. Se recusar, nenhum dado seu é enviado à Meta para medição.</p>
<button type="button" onclick="window.Verdefy&&Verdefy.openConsent?Verdefy.openConsent():(localStorage.removeItem('verdefy:consent'),location.reload())">Preferências de cookies</button>
<h2>3. Com quem compartilhamos</h2>
<ul><li>Processador de pagamentos, para gerar e confirmar o pagamento.</li><li>Transportadora, para a entrega (quando houver).</li><li>Meta Platforms (Facebook/Instagram), somente com seu consentimento: o evento da compra com identificadores <strong>criptografados</strong> (e-mail, telefone, nome, cidade, UF e CEP transformados em código irreversível).</li><li>Ferramenta própria de medição de vendas (Verdefy), que recebe a origem da visita e os dados do pedido necessários aos relatórios.</li></ul>
<p>Não vendemos seus dados.</p>
<h2>4. Por quanto tempo guardamos</h2>
<p>Dados de pedidos: pelo prazo exigido pela legislação fiscal e de defesa do consumidor. Dados de navegação: até 12 meses.</p>
<h2>5. Seus direitos</h2>
<p>Confirmar o tratamento, acessar, corrigir, pedir anonimização, bloqueio ou exclusão, portabilidade, saber com quem compartilhamos e revogar o consentimento (art. 18 da LGPD). Contato${f.dpo?` do encarregado (${esc(f.dpo)})`:''}: <a href="mailto:${esc(f.email)}">${esc(f.email)}</a>. Você também pode reclamar à ANPD.</p>
<h2>6. Segurança</h2>
<p>Conexão criptografada (HTTPS), acesso restrito aos sistemas e criptografia dos identificadores compartilhados para medição.</p>
</main></body></html>`;
}

const pixel=()=>(data?.pixels||[]).find(p=>p.id===state.pixel)||null;
const destination=()=>(data?.destinations||[]).find(d=>d.tracker_id===state.pixel)||null;
const hasToken=()=>(data?.credentials||[]).some(c=>!c.revoked_at);
// Cada passo: título, explicação, conteúdo e se já está concluído (para o checklist).
function steps(){
 const own=state.checkout==='own';
 return [
  {id:'start',title:'Antes de começar',done:()=>!!state.started},
  {id:'checkout',title:'Onde fica o checkout',done:()=>!!state.checkout},
  {id:'tracker',title:'Rastreador da loja',done:()=>!!pixel()},
  {id:'meta',title:'Envio para a Meta',done:()=>!!destination()?.enabled},
  {id:'script',title:'Script na página',done:()=>!!pixel()?.last_visit},
  {id:'utm',title:'UTMs nos anúncios',done:()=>!!state.utmDone},
  {id:'sales',title:own?'Vendas pelo servidor':'Vendas da plataforma',done:()=>own?hasToken()&&!!state.connectorDone:false},
  {id:'privacy',title:'Privacidade (LGPD)',done:()=>!!state.privacyDone},
  {id:'check',title:'Conferir tudo',done:()=>(data?.receipt?.count||0)>0&&!!pixel()?.last_visit},
 ];
}
function render(){
 const list=steps();let index=Math.max(0,list.findIndex(s=>s.id===state.step));if(index<0)index=0;const step=list[index];
 const nav=$('kit-steps');nav.replaceChildren(...list.map((s,i)=>{const b=el('button','kit-step-link'+(i===index?' is-current':'')+(s.done()?' is-done':''));b.type='button';b.innerHTML='<span>'+(s.done()?'✓':i+1)+'</span>'+esc(s.title);b.onclick=()=>{state.step=s.id;save();render();};if(i>1&&!state.checkout)b.disabled=true;return b;}));
 $('kit-progress').style.setProperty('--kit-progress',Math.round(list.filter(s=>s.done()).length/list.length*100)+'%');
 $('kit-progress-label').textContent=list.filter(s=>s.done()).length+' de '+list.length+' concluídos';
 if(lastStep!==step.id){freshToken=null;lastStep=step.id;}
 const body=$('kit-body');body.replaceChildren();
 const h=el('h3',null,'<span class="kit-step">'+(index+1)+'</span>'+esc(step.title));body.append(h);
 (RENDER[step.id]||(()=>{}))(body);
 const footer=el('div','kit-footer');
 if(index>0){const back=el('button','secondary');back.type='button';back.textContent='← Voltar';back.onclick=()=>{state.step=list[index-1].id;save();render();};footer.append(back);}
 if(index<list.length-1&&step.id!=='checkout'){const next=el('button','kit-next');next.type='button';next.textContent=step.id==='start'?'Começar →':'Próximo passo →';next.onclick=()=>{if(step.id==='start')state.started=true;state.step=list[index+1].id;save();render();};footer.append(next);}
 body.append(footer);
}
const p=(html,cls)=>el('p',cls,html);
const tip=html=>el('div','kit-tip',html);
const RENDER={
 start(b){
  b.append(p('Este assistente liga uma loja nova ao Verdefy em poucos minutos. No fim, o painel mostra de qual anúncio veio cada venda e envia as compras para a Meta pelo servidor, recuperando o que o Pixel do navegador perde.'));
  const ul=el('ul','kit-need');ul.innerHTML='<li><strong>Facebook conectado</strong> no painel (aba <em>Anúncios</em>) com a conta de anúncios e o Pixel da oferta.</li><li><strong>Endereço da página de venda</strong> (ex.: https://minha-oferta.com).</li><li><strong>Acesso para editar o &lt;head&gt;</strong> da página (construtor de páginas, HTML ou tema).</li><li><strong>Saber onde fica o checkout</strong>: numa plataforma (Kiwify, Hotmart…) ou no seu próprio servidor.</li>';b.append(el('h4',null,'Você vai precisar de'),ul);
  b.append(tip('Dica: faça tudo numa única sessão. O progresso fica salvo neste navegador e você pode voltar a qualquer passo pela lista à esquerda.'));
 },
 checkout(b){
  b.append(p('Isso define como as vendas chegam ao painel.'));
  const grid=el('div','kit-choice');
  for(const [value,title,desc]of [['platform','Plataforma pronta','Kiwify, Hotmart, Cakto, Yampi, Eduzz, Ticto… O checkout é da plataforma.'],['own','Checkout próprio','Página de pagamento no seu site, ligada direto ao gateway (Pix/cartão), como a GOKOCO.']]){
   const c=el('button','kit-choice-card'+(state.checkout===value?' is-selected':''));c.type='button';c.innerHTML='<strong>'+title+'</strong><small>'+desc+'</small>';c.onclick=()=>{state.checkout=value;state.step='tracker';save();render();};grid.append(c);
  }
  b.append(grid);
 },
 tracker(b){
  b.append(p('O rastreador é a “identidade” da loja no Verdefy: ele registra as visitas e liga cada venda ao anúncio. Use o <strong>domínio exato</strong> da página de venda.'));
  const pixels=data?.pixels||[];
  if(pixels.length){const label=el('label',null,'Usar um rastreador existente');const sel=document.createElement('select');sel.append(new Option('Escolha…',''),...pixels.map(x=>new Option(x.name+' — '+x.origin,x.id)));sel.value=state.pixel||'';sel.onchange=()=>{state.pixel=sel.value;save();render();};label.append(sel);b.append(label);}
  const form=el('form','kit-form');form.innerHTML='<label>Nome<input name="name" maxlength="80" required placeholder="Moldes low ticket"></label><label>Domínio da página de venda<input name="origin" type="url" required placeholder="https://minha-oferta.com"></label><button>Criar rastreador</button><p class="kit-msg" role="status"></p>';
  form.onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(form));try{const d=await api({action:'pixel',name:f.name,origin:f.origin});state.pixel=d.id;save();await load();form.querySelector('.kit-msg').textContent='Rastreador criado ✓';}catch(err){form.querySelector('.kit-msg').textContent=err.message;}};
  b.append(el('h4',null,pixels.length?'Ou criar um novo':'Criar rastreador'),form);
  if(pixel())b.append(tip('✓ Rastreador escolhido: <strong>'+esc(pixel().name)+'</strong> ('+esc(pixel().origin)+'). Se a loja usar outro domínio também (ex.: com www), cadastre na aba Pixel.'));
 },
 meta(b){
  if(!pixel()){b.append(tip('Escolha ou crie o rastreador no passo anterior.'));return;}
  b.append(p('Escolha a <strong>conta de anúncios</strong> e o <strong>Pixel da Meta</strong> desta oferta. O Verdefy passa a enviar <strong>Compra</strong> e <strong>Pix gerado</strong> direto do servidor para esse Pixel, com os dados do comprador criptografados.'));
  const dest=destination();if(dest)b.append(tip('Destino atual: Pixel '+esc(dest.pixel_id)+(dest.enabled?' · <strong>envio ligado ✓</strong>':' · salvo, <strong>envio desligado</strong>')));
  const form=el('form','kit-form');form.innerHTML='<label>Conta de anúncios<select name="account" required><option value="">Carregando…</option></select></label><label>Pixel da Meta<select name="pixel" required><option value="">Escolha a conta primeiro</option></select></label><label class="kit-check"><input type="checkbox" name="alone" required> Confirmo que <strong>nenhuma outra ferramenta</strong> (Utmify, plugin, plataforma) envia compras pelo servidor para este Pixel — senão as compras contam em dobro.</label><button>Salvar e ligar o envio</button><p class="kit-msg" role="status"></p>';
  const acc=form.elements.account,px=form.elements.pixel,msg=form.querySelector('.kit-msg');
  (async()=>{try{if(!catalog){const r=await fetch('/api/catalog',{cache:'no-store'});catalog=await r.json();}acc.replaceChildren(new Option('Escolha a conta',''),...(catalog.accounts||[]).filter(a=>a.enabled!==false).map(a=>new Option(a.name,a.id)));if(dest)acc.value=dest.account_id;if(acc.value)acc.onchange();}catch{acc.replaceChildren(new Option('Conecte o Facebook na aba Anúncios',''));}})();
  acc.onchange=async()=>{px.replaceChildren(new Option('Carregando Pixels…',''));try{const r=await fetch('/api/meta/pixels?account='+encodeURIComponent(acc.value),{cache:'no-store'}),d=await r.json();if(!r.ok)throw Error(d.message);px.replaceChildren(new Option('Escolha o Pixel',''),...d.data.map(x=>new Option(x.name+' · '+x.id,x.id)));if(dest)px.value=dest.pixel_id;}catch(e){px.replaceChildren(new Option('Pixels indisponíveis',''));msg.textContent=e.message||'';}};
  form.onsubmit=async e=>{e.preventDefault();try{await api({action:'destination',tracker:state.pixel,account:acc.value,pixel:px.value});await api({action:'activate-destination',tracker:state.pixel,confirmOtherSenderStopped:true});await load();msg.textContent='Envio para a Meta ligado ✓';render();}catch(err){msg.textContent=err.message;}};
  b.append(form);
 },
 script(b){
  if(!pixel()){b.append(tip('Escolha ou crie o rastreador primeiro.'));return;}
  b.append(p('Copie a linha abaixo e cole dentro do <code>&lt;head&gt;</code> de <strong>todas as páginas</strong>: venda, checkout e obrigado. Pode manter o código do Pixel da Meta normalmente.'));
  b.append(codeBlock('Script da loja','<script defer src="'+RECEIVER+'/verdefy.js?pixel='+pixel().id+'" data-policy="/privacidade"></script>'));
  b.append(el('h4',null,'O que essa linha faz'),el('ul',null,'<li>Guarda de qual anúncio a pessoa veio (por 30 dias).</li><li>Conta visitas e início de checkout para o funil “Real”.</li><li>Mostra o banner de cookies (Aceitar/Recusar) exigido pela LGPD.</li>'));
  b.append(tip(pixel().last_visit?'✓ Funcionando: última visita recebida em '+new Date(pixel().last_visit).toLocaleString('pt-BR')+'.':'Depois de colar, abra a página uma vez e clique em <strong>Atualizar status</strong> no topo. Este passo fica verde quando a primeira visita chegar.'));
  b.append(p('Construtores: Elementor → Configurações do site → Código personalizado (head). WordPress → plugin de cabeçalho. Página HTML → antes de <code>&lt;/head&gt;</code>.','fine'));
 },
 utm(b){
  b.append(p('No <strong>Gerenciador de Anúncios</strong>, em cada anúncio: <em>Rastreamento → Parâmetros de URL</em>. Cole o código abaixo. Dica: selecione vários anúncios e edite todos de uma vez.'));
  b.append(codeBlock('Parâmetros de URL',UTM));
  b.append(el('ul',null,'<li>Liga cada venda à campanha, conjunto, anúncio e posicionamento.</li><li>Use o mesmo código em todos os anúncios desta oferta.</li>'));
  const ok=el('label','kit-check');ok.innerHTML='<input type="checkbox"'+(state.utmDone?' checked':'')+'> Já colei nos anúncios';ok.querySelector('input').onchange=e=>{state.utmDone=e.target.checked;save();render();};b.append(ok);
 },
 sales(b){
  if(state.checkout==='platform'){
   b.append(p('Na plataforma, quem confirma o pagamento é ela. As vendas chegam ao Verdefy por <strong>webhook</strong>: você cola um link do Verdefy nas configurações de webhook da plataforma.'));
   const label=el('label',null,'Qual plataforma?');const sel=document.createElement('select');sel.append(new Option('Escolha…',''),...PLATFORMS.map(x=>new Option(x,x)));sel.value=state.platform||'';sel.onchange=()=>{state.platform=sel.value;save();render();};label.append(sel);b.append(label);
   b.append(tip('<strong>Importante:</strong> o recebimento automático de webhook de plataformas ainda está sendo preparado no Verdefy — cada plataforma manda os dados num formato diferente e precisa de um adaptador próprio.'+(state.platform?' Peça a ativação da <strong>'+esc(state.platform)+'</strong>: assim que pronta, aparece aqui o link para colar.':' Escolha a plataforma para pedir a ativação.')));
   b.append(p('Enquanto isso, os passos de rastreador, script e UTMs já funcionam: visitas, funil e atribuição aparecem no painel.','fine'));
   return;
  }
  b.append(p('No checkout próprio, o <strong>servidor da loja</strong> avisa o Verdefy quando o gateway gera o Pix e quando confirma o pagamento. São três partes:'));
  const tok=el('div','kit-sub');tok.append(el('h4',null,'a) Token de vendas'),p(hasToken()?'✓ Já existe um token ativo. Se não souber onde ele está guardado, gere outro abaixo (o antigo continua valendo até ser revogado na aba Webhooks / API).':'Gere o token e guarde no servidor da loja como segredo <code>VERDEFY_TOKEN</code>. Ele só aparece uma vez.'));
  const tf=el('form','kit-form');tf.innerHTML='<label>Nome<input name="name" maxlength="80" required placeholder="Loja de moldes"></label><button>Gerar token</button><p class="kit-msg" role="status"></p>';
  tf.onsubmit=async e=>{e.preventDefault();try{const d=await api({action:'credential',name:new FormData(tf).get('name')});freshToken=d.token;await load();}catch(err){tf.querySelector('.kit-msg').textContent=err.message;}};
  tok.append(tf);
  if(freshToken){tok.append(tip('<strong>Copie agora e guarde como segredo VERDEFY_TOKEN no servidor.</strong> Por segurança, ele não aparece de novo depois que você sair deste passo.'),codeBlock('Token de vendas',freshToken));}b.append(tok);
  const con=el('div','kit-sub');con.append(el('h4',null,'b) Conector no servidor'),p('Arquivo sem dependências (Cloudflare Workers, Node 18+, Deno, Bun). Criptografa o comprador, respeita a recusa de cookies, envia o ID dos produtos e tenta de novo se a rede falhar.'));
  const dl=el('button');dl.type='button';dl.textContent='Baixar verdefy-connector.js';dl.onclick=async()=>{try{const r=await fetch('/kit/verdefy-connector.js',{cache:'no-store'});if(!r.ok)throw Error();download('verdefy-connector.js',await r.text(),'text/javascript');state.connectorDone=true;save();}catch{dl.textContent='Falha ao baixar — tente de novo';}};con.append(dl);b.append(con);
  const calls=el('div','kit-sub');calls.append(el('h4',null,'c) Chamadas'),p('O checkout envia os dados de rastreio junto do pedido; o servidor chama o conector nos eventos do pagamento:'),codeBlock('Código do checkout',CHECKOUT),codeBlock('Código do servidor',SERVER));b.append(calls);
 },
 privacy(b){
  b.append(p('A LGPD exige que o site informe quais dados coleta e para quê. Se a loja <strong>já tem</strong> política de privacidade, só confira se ela cita cookies de marketing e o envio à Meta. Se não tem, gere aqui e publique como <code>/privacidade</code>.'));
  const f=el('form','kit-form');f.innerHTML='<label>Nome da loja<input name="store" maxlength="80" required></label><label>Razão social<input name="company" maxlength="120" required></label><label>CNPJ<input name="cnpj" maxlength="20" required placeholder="00.000.000/0000-00"></label><label>E-mail de contato<input name="email" type="email" maxlength="120" required></label><label>Encarregado (DPO), opcional<input name="dpo" maxlength="80"></label><button>Gerar página</button>';
  const out=el('div');f.onsubmit=e=>{e.preventDefault();const v={...Object.fromEntries(new FormData(f)),pixel:state.pixel||''};out.replaceChildren(codeBlock('Página de privacidade',policyHtml(v),{name:'privacidade.html',type:'text/html'}));state.privacyDone=true;save();};
  const have=el('label','kit-check');have.innerHTML='<input type="checkbox"'+(state.privacyDone?' checked':'')+'> A loja já tem política de privacidade publicada';have.querySelector('input').onchange=e=>{state.privacyDone=e.target.checked;save();render();};
  b.append(have,f,out,p('Vale a revisão de um advogado.','fine'));
 },
 check(b){
  b.append(p('Faça um teste real: abra a página de venda pelo link de um anúncio (ou adicione <code>?utm_id=123</code> no fim do endereço), avance até o checkout e gere um Pix. Depois clique em <strong>Atualizar status</strong>.'));
  const items=[[!!pixel(),'Rastreador criado'],[!!destination()?.enabled,'Envio para a Meta ligado'],[!!pixel()?.last_visit,'Script recebendo visitas'+(pixel()?.last_visit?' — '+new Date(pixel().last_visit).toLocaleString('pt-BR'):'')],[!!state.utmDone,'UTMs nos anúncios'],[state.checkout==='own'?hasToken():false,state.checkout==='own'?'Token de vendas ativo':'Webhook da plataforma (em preparação)'],[(data?.receipt?.count||0)>0,'Vendas chegando ao Verdefy ('+(data?.receipt?.count||0)+' recebimentos)'],[!!state.privacyDone,'Política de privacidade']];
  const ul=el('ul','kit-status');for(const [ok,t]of items){ul.append(el('li',ok?'is-ok':'is-pending','<strong>'+(ok?'✓ ':'○ ')+esc(t)+'</strong>'));}b.append(ul);
  b.append(tip('Tudo verde? Pronto: as vendas aparecem no Resumo, em Campanhas e nos Relatórios, e as compras seguem para a Meta pelo servidor.'));
 },
};
async function load(){
 try{data=await api();$('kit-feedback').textContent='';}catch(e){$('kit-feedback').textContent=e.message;}
 render();
}
if($('kit-panel')){
 $('kit-refresh').onclick=load;
 $('kit-restart').onclick=()=>{if(!confirm('Recomeçar o assistente? Nada é apagado do painel; só volta ao primeiro passo.'))return;state={};save();render();};
 document.addEventListener('click',e=>{if(e.target.closest('[data-integration-tab="kit"]'))load();});
 document.addEventListener('verdefy:integration-tab',e=>{if(e.detail==='kit')load();});
 render();
}
