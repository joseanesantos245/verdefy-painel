// Aba Integrações → Loja nova: kit para ligar o rastreamento completo em qualquer projeto.
const $=id=>document.getElementById(id);
const RECEIVER='https://verdefy.loja-oficial.workers.dev';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let data=null;
const CHECKOUT=`// No checkout (navegador): mande isto junto do pedido para o servidor da loja.
const rastreio = window.Verdefy?.checkoutData?.() || {};
await fetch('/api/pedido', { method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ ...pedido, rastreio }) });`;
const SERVER=`// No servidor da loja (ex.: Cloudflare Worker). Guarde o token como segredo VERDEFY_TOKEN.
import { createVerdefy } from './verdefy-connector.js';
const verdefy = createVerdefy({ token: env.VERDEFY_TOKEN });

// 1) Pix gerado com sucesso pelo gateway
await verdefy.venda({ id: pedido.id, valor: pedido.total, gateway: 'nome-do-gateway',
  criadoEm: pedido.criadoEm, itens: pedido.itens, cliente: pedido.cliente,
  rastreio: pedido.rastreio, ip: request.headers.get('CF-Connecting-IP'),
  navegador: request.headers.get('User-Agent') }, 'pix_gerado');

// 2) Webhook do gateway confirmou o pagamento (consulte o gateway antes!)
await verdefy.venda({ ...dadosDoPedido, pagoEm: confirmacao.pagoEm }, 'pago');

// 3) Pix expirou / pagamento estornado
await verdefy.venda(dadosDoPedido, 'expirado');
await verdefy.venda({ ...dadosDoPedido, pagoEm, reembolsadoEm }, 'reembolsado');

// itens: [{ id: 'produto-fixo', nome: 'Nome', quantidade: 1 }]  ← use sempre o mesmo id por produto
// cliente: { email, telefone, nome, cidade, uf, cep }          ← vai só criptografado (SHA-256)`;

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
<ul><li>Processador de pagamentos, para gerar e confirmar o pagamento.</li><li>Transportadora, para a entrega.</li><li>Meta Platforms (Facebook/Instagram), somente com seu consentimento: o evento da compra com identificadores <strong>criptografados</strong> (e-mail, telefone, nome, cidade, UF e CEP transformados em código irreversível).</li><li>Ferramenta própria de medição de vendas (Verdefy), que recebe a origem da visita e os dados do pedido necessários aos relatórios.</li></ul>
<p>Não vendemos seus dados.</p>
<h2>4. Por quanto tempo guardamos</h2>
<p>Dados de pedidos: pelo prazo exigido pela legislação fiscal e de defesa do consumidor. Dados de navegação: até 12 meses.</p>
<h2>5. Seus direitos</h2>
<p>Confirmar o tratamento, acessar, corrigir, pedir anonimização, bloqueio ou exclusão, portabilidade, saber com quem compartilhamos e revogar o consentimento (art. 18 da LGPD). Contato${f.dpo?` do encarregado (${esc(f.dpo)})`:''}: <a href="mailto:${esc(f.email)}">${esc(f.email)}</a>. Você também pode reclamar à ANPD.</p>
<h2>6. Segurança</h2>
<p>Conexão criptografada (HTTPS), acesso restrito aos sistemas e criptografia dos identificadores compartilhados para medição.</p>
</main></body></html>`;
}

function codeBlock(label,text,file){
 const wrap=document.createElement('div');wrap.className='kit-code';
 const area=document.createElement('textarea');area.readOnly=true;area.rows=Math.min(16,text.split('\n').length+1);area.value=text;area.setAttribute('aria-label',label);
 const row=document.createElement('div');row.className='kit-actions';
 const copy=document.createElement('button');copy.type='button';copy.className='secondary';copy.textContent='Copiar';copy.onclick=async()=>{try{await navigator.clipboard.writeText(area.value);copy.textContent='Copiado ✓';setTimeout(()=>copy.textContent='Copiar',1500);}catch{area.select();}};
 row.append(copy);
 if(file){const dl=document.createElement('button');dl.type='button';dl.className='secondary';dl.textContent='Baixar '+file.name;dl.onclick=()=>download(file.name,area.value,file.type);row.append(dl);}
 wrap.append(area,row);return wrap;
}
function download(name,text,type='text/plain'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}));a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);}

function renderScript(){
 const pixels=data?.pixels||[],sel=$('kit-pixel');const prior=sel.value;sel.replaceChildren(...pixels.map(p=>new Option(p.name+' — '+p.origin,p.id)));if(prior&&pixels.some(p=>p.id===prior))sel.value=prior;
 const p=pixels.find(x=>x.id===sel.value);$('kit-script').replaceChildren(p?codeBlock('Script da loja','<script defer src="'+RECEIVER+'/verdefy.js?pixel='+p.id+'" data-policy="/privacidade"></script>'):Object.assign(document.createElement('p'),{textContent:'Crie primeiro um rastreador na aba Pixel, com o domínio da loja.'}));
 const status=$('kit-status');status.replaceChildren();
 const checks=[[pixels.length>0,'Rastreador criado','Aba Pixel → Adicionar rastreador (domínio exato da loja).'],[!!p?.last_visit,'Script recebendo visitas',p?.last_visit?'Última visita: '+new Date(p.last_visit).toLocaleString('pt-BR')+' · '+(p.visits||0)+' no total':'Cole o script no <head> e abra a loja uma vez.'],[(data?.credentials||[]).some(c=>!c.revoked_at),'Token de vendas ativo','Aba Webhooks / API → gerar credencial e salvar como segredo VERDEFY_TOKEN na loja.'],[(data?.receipt?.count||0)>0,'Vendas chegando ao Verdefy',(data?.receipt?.count||0)+' recebimentos registrados. Gere um Pix de teste na loja para conferir.']];
 for(const [ok,title,hint]of checks){const li=document.createElement('li');li.className=ok?'is-ok':'is-pending';const b=document.createElement('strong');b.textContent=(ok?'✓ ':'○ ')+title;const s=document.createElement('small');s.textContent=hint;li.append(b,s);status.append(li);}
}
async function load(){
 try{const r=await fetch('/api/integrations',{cache:'no-store'});const d=await r.json();if(!r.ok)throw Error(d.message||'Não foi possível carregar.');data=d;renderScript();$('kit-feedback').textContent='';}
 catch(e){$('kit-feedback').textContent=e.message;}
}
if($('kit-panel')){
 $('kit-pixel').onchange=renderScript;$('kit-refresh').onclick=load;
 $('kit-checkout').replaceChildren(codeBlock('Código do checkout',CHECKOUT));
 $('kit-server').replaceChildren(codeBlock('Código do servidor',SERVER));
 $('kit-download').onclick=async()=>{try{const r=await fetch('/kit/verdefy-connector.js',{cache:'no-store'});if(!r.ok)throw Error();download('verdefy-connector.js',await r.text(),'text/javascript');}catch{$('kit-feedback').textContent='Não foi possível baixar o conector.';}};
 $('kit-policy-form').onsubmit=e=>{e.preventDefault();const f={...Object.fromEntries(new FormData(e.target)),pixel:$('kit-pixel').value};if(!f.store||!f.company||!f.cnpj||!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(f.email||'')){$('kit-policy-out').replaceChildren(Object.assign(document.createElement('p'),{textContent:'Preencha nome da loja, razão social, CNPJ e um e-mail válido.'}));return;}$('kit-policy-out').replaceChildren(codeBlock('Página de privacidade',policyHtml(f),{name:'privacidade.html',type:'text/html'}));};
 document.addEventListener('click',e=>{if(e.target.closest('[data-integration-tab="kit"]'))load();});
 document.addEventListener('verdefy:integration-tab',e=>{if(e.detail==='kit')load();});
}
