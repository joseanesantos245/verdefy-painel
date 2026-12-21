// Integrações → Comece aqui: assistente passo a passo (simples ou avançado) para ligar o rastreamento em qualquer projeto.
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
// Pedido pronto para colar no assistente de IA que programa a loja (sem token: ele fica no segredo do servidor).
const salesPrompt=px=>`Quero ligar minha loja ${px?.origin||''} ao Verdefy (painel de rastreamento de vendas) com rastreamento avançado. Anexei o arquivo verdefy-connector.js. Faça exatamente assim:

0. Confira se esta linha está dentro do <head> de todas as páginas (venda, checkout e obrigado). Se não estiver, cole sem alterar:
   ${px?scriptTag(px.id):'(script do passo Script na página)'}
1. Coloque verdefy-connector.js junto do código do SERVIDOR da loja (backend / Worker / API). Nunca na pasta pública do site (HTML, imagens), porque ele usa um token secreto.
2. O token já está salvo como segredo VERDEFY_TOKEN no servidor. Leia de env.VERDEFY_TOKEN (ou process.env.VERDEFY_TOKEN). Não escreva o token no código.
3. No checkout (navegador), quando o cliente pedir o Pix, envie junto do pedido para o servidor:
   rastreio: window.Verdefy?.checkoutData?.() || {}
   e salve esse "rastreio" no pedido.
4. No servidor, use:
   import { createVerdefy } from './verdefy-connector.js';
   const verdefy = createVerdefy({ token: env.VERDEFY_TOKEN });
   e chame verdefy.venda(pedido, etapa) nestes momentos:
   - 'pix_gerado': logo depois que o gateway gerar o Pix com sucesso;
   - 'pago': somente depois que o gateway confirmar o pagamento (webhook do gateway validado ou consulta à API do gateway), informando pagoEm;
   - 'expirado': quando o Pix expirar;
   - 'reembolsado': quando houver estorno (com pagoEm e reembolsadoEm).
5. Formato do pedido:
   { id, valor (reais), gateway, criadoEm, pagoEm,
     itens: [{ id: ID fixo do produto, nome, quantidade }],
     cliente: { email, telefone, nome, cidade, uf, cep },
     rastreio, ip: IP do cliente (CF-Connecting-IP ou X-Forwarded-For), navegador: User-Agent }
6. Uma falha do Verdefy nunca pode travar a venda: use try/catch e registre só a mensagem do erro, sem dados do cliente. Em Cloudflare Workers, rode com ctx.waitUntil.
7. Toda cobrança real (produto principal, order bump, upsell) vai como venda, com o ID fixo de cada produto. Não envie pedidos de teste.
8. Crie um teste com fetch simulado e me mostre em quais arquivos e linhas ficou cada chamada.
9. Se a página tiver o Pixel da Meta (fbq), mantenha, mas remova o evento Purchase (compra) da página de obrigado: a compra vai pelo servidor do Verdefy. Não mexa em mais nenhum rastreamento.`;
// Sem aviso de cookies na loja (decisão do proprietário, 08/12/2026). data-policy/data-banner antigos continuam aceitos pelo script.
const scriptTag=id=>'<script defer src="'+RECEIVER+'/verdefy.js?pixel='+id+'"></script>';
const scriptPrompt=(px,simple)=>`Quero instalar o rastreamento do Verdefy no meu site ${px.origin||'https://seu-dominio.com'}. Faça exatamente assim:

1. Cole esta linha, sem alterar nada, dentro do <head> de TODAS as páginas do site (venda, checkout e obrigado), o mais no alto possível:
   ${scriptTag(px.id)}
2. Se o site usa construtor (Elementor, WordPress, Webflow, Lovable, tema pronto), use o campo de código do <head> que vale para o site inteiro. A linha deve aparecer uma única vez em cada página.
3. O script não mostra aviso de cookies. Mantenha a página /privacidade com o link no rodapé.
4. Pixel da Meta (use os dois juntos, o Verdefy e o Pixel): se a página ainda não tem o código base do Pixel da Meta (fbq), me peça o código (Gerenciador de Eventos → Pixel → Configurar → Instalar o código manualmente) e cole no <head>, uma vez por página, junto da linha do Verdefy. Antes do fbq('init', ...), acrescente fbq('set','autoConfig',false,'ID_DO_PIXEL'); para a Meta não criar eventos "estimados" por clique. Use um só código de Pixel por página.
4b. Não dispare no fbq os eventos ViewContent, AddToCart, InitiateCheckout, Lead, Contact ou Search: o Verdefy já dispara cada um no fbq e no servidor com o mesmo eventID (a Meta deduplica). Se a página já dispara o seu próprio fbq('track','InitiateCheckout'), mantenha e acrescente data-initiate-checkout="page" na linha do Verdefy (fica <script defer data-initiate-checkout="page" src=...>), senão conta duas vezes.${simple?'':'\n4c. Remova o evento Purchase (compra) da página de obrigado, se existir: a compra vai pelo servidor do Verdefy.'}
5. Não remova nem altere nenhum outro script.
5b. Início de checkout: endereços com /checkout, /pagamento, /finalizar ou /cep são detectados sozinhos. Se o checkout abre na mesma página ou em outro endereço, adicione Verdefy.track('InitiateCheckout', {data:{value: TOTAL, currency:'BRL', content_ids:['ID_DO_PRODUTO'], num_items: QTD}}) quando ele abrir (uma vez). Loja de página única com endereço #/produto e #/checkout: acrescente data-hash-routes="on" na linha do Verdefy.
5c. Botões: marque o botão de comprar/adicionar com data-verdefy-event="AddToCart" data-verdefy-content-id="ID_DO_PRODUTO" data-verdefy-content-name="NOME" data-verdefy-value="89.90" para o evento ir com produto e valor. Vitrine: marque o card do produto com data-verdefy-view e os mesmos data-verdefy-content-* para virar ViewContent quando aparecer na tela. Não marque AddPaymentInfo se o Pix gerado já vira esse evento no servidor.
5d. Identificação do cliente: acrescente data-meta-pixel="ID_DO_PIXEL" na linha do Verdefy. Quando o cliente preencher e-mail/telefone no checkout, o Verdefy cifra (SHA-256) no navegador e manda só o hash para a Meta reconhecer a pessoa. Se o checkout já tem os dados, pode chamar Verdefy.identify({email, phone, name, city, state, zip}) — nunca guarde nem envie esses dados em texto puro para outro lugar.
5e. Opcional (sinal mais forte): acrescente data-pageview="verdefy" na linha do Verdefy e remova o fbq('track','PageView') da página — a visita passa a ir pelo navegador e pelo servidor com o mesmo eventID. Se a loja tem servidor próprio (Cloudflare Worker), sirva /verdefy.js e /v1/events pelo domínio da loja (proxy para ${RECEIVER}) e acrescente data-receiver="same-origin" na linha: bloqueador de anúncio derruba bem menos.
6. Publique o site e confira: abra ${px.origin||'https://seu-dominio.com'}/?utm_source=verdefy-teste e veja na aba Rede (Network) do navegador uma chamada para ${RECEIVER}/v1/events com resposta 2xx.
7. Me mostre em quais arquivos a linha foi colocada.`;
const privacyPrompt=(px,html)=>`Publique uma página de Política de Privacidade e Cookies no meu site${px?' '+px.origin:''}, no endereço /privacidade (ex.: ${px?.origin?px.origin:'https://minha-loja.com'}/privacidade).

1. Use exatamente o HTML abaixo como conteúdo da página. Não resuma nem altere os textos legais.
2. Se o site usa construtor (Elementor, WordPress, Webflow, Lovable), crie a página com o endereço /privacidade e cole o HTML num bloco de HTML personalizado.
3. Coloque um link "Política de privacidade" no rodapé de todas as páginas.
4. Publique e confirme que o endereço /privacidade abre.

HTML da página:
${html}`;

let data=null,catalog=null,freshToken=null,lastStep=null,loading=false,scriptNote='',metaSaved=false;
let state=(()=>{try{return JSON.parse(localStorage.getItem(STORE_KEY)||'{}');}catch{return {};}})();
// Quem começou antes da escolha simples/avançado continua no avançado.
if(!state.mode&&state.checkout)state.mode='advanced';
const save=()=>{try{localStorage.setItem(STORE_KEY,JSON.stringify(state));}catch{}};
const el=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e;};
async function api(body){const r=await fetch('/api/integrations',{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,cache:'no-store'});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.message||'Não foi possível concluir.');return d;}
function download(name,text,type='text/plain'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}));a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);}
function codeBlock(label,text,file){
 const wrap=el('div','kit-code'),area=document.createElement('textarea');area.readOnly=true;area.rows=Math.min(16,text.split('\n').length+1);area.value=text;area.setAttribute('aria-label',label);
 const row=el('div','kit-actions'),copy=el('button','fx-copy');copy.type='button';copy.textContent='Copiar';copy.onclick=async()=>{try{await navigator.clipboard.writeText(area.value);}catch{area.select();}};row.append(copy);
 if(file){const dl=el('button','fx-download');dl.type='button';dl.textContent='Baixar '+file.name;dl.onclick=()=>download(file.name,area.value,file.type);row.append(dl);}
 wrap.append(area,row);return wrap;
}
function policyHtml(f){
 const today=new Date().toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'});
 const id=[f.company&&esc(f.company),f.cnpj&&'CNPJ '+esc(f.cnpj)].filter(Boolean).join(', ');
 return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Política de Privacidade e Cookies — ${esc(f.store)}</title>${f.pixel?'<script defer src="'+RECEIVER+'/verdefy.js?pixel='+esc(f.pixel)+'" ></script>':''}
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
<button type="button" onclick="if(window.Verdefy&&Verdefy.setConsent)Verdefy.setConsent('denied');else localStorage.setItem('verdefy:consent','denied');this.disabled=true;this.textContent='Cookies de marketing recusados'">Recusar cookies de marketing</button>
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
// Status desta loja (rastreador escolhido), nunca de todas as vendas/tokens do painel.
const storeSales=()=>Number(pixel()?.sales||0),storePix=()=>Number(pixel()?.pix_orders||0);
const salesArriving=()=>storeSales()+storePix()>0;
// Venda com o rastreio do checkout (Verdefy.checkoutData): sem ele não há anúncio de origem nem Compra para a Meta.
const salesTracked=()=>Number(pixel()?.tracked||0)>0;
const metaAccepted=()=>Number(pixel()?.meta_accepted||0)>0,metaFailed=()=>Number(pixel()?.meta_failed||0);
const metaOk=()=>!destination()?.enabled||metaAccepted();
// Token ativo ligado ao rastreador; vendas já recebidas desta loja também provam que o envio autenticado funciona (ex.: token antigo da GOKOCO).
const hasToken=()=>Number(pixel()?.active_tokens||0)>0||storeSales()+storePix()>0;
const visitText=()=>pixel()?.last_visit?'Script recebendo visitas — '+new Date(pixel().last_visit).toLocaleString('pt-BR'):'Script recebendo visitas';
// Cada passo: título e se já está concluído. O modo simples pula checkout, Meta pelo servidor e vendas.
function steps(){
 const own=state.checkout==='own',connected=state.checkout==='connected',simple=state.mode==='simple';
 const all=[
  {id:'start',title:'Antes de começar',done:()=>!!state.mode},
  {id:'checkout',title:'Onde fica o checkout',done:()=>!!state.checkout,advanced:true},
  {id:'tracker',title:'Rastreador da loja',done:()=>!!pixel()},
  {id:'meta',title:'Envio para a Meta',done:()=>!!destination()?.enabled,advanced:true},
  {id:'script',title:simple?'Scripts na página':'Script na página',done:()=>!!pixel()?.last_visit},
  {id:'utm',title:'UTMs nos anúncios',done:()=>!!state.utmDone},
  {id:'sales',title:own?'Vendas pelo servidor':connected?'Vendas do backend integrado':'Vendas da plataforma',done:()=>own?hasToken()&&(!!state.connectorDone||salesArriving()):connected?salesTracked():false,advanced:true},
  {id:'privacy',title:'Privacidade (LGPD)',done:()=>!!state.privacyDone},
  {id:'check',title:'Conferir tudo',done:()=>simple?!!pixel()?.last_visit&&!!state.utmDone:salesArriving()&&salesTracked()&&metaOk()&&!!pixel()?.last_visit},
 ];
 return simple?all.filter(s=>!s.advanced):all;
}
function render(){
 const list=steps();let index=Math.max(0,list.findIndex(s=>s.id===state.step));const step=list[index];
 // Sem os dados do servidor ainda, não marca nada como pendente por engano.
 const done=s=>data||!['tracker','meta','script','sales','check'].includes(s.id)?s.done():false;
 const nav=$('kit-steps');nav.replaceChildren(...list.map((s,i)=>{const b=el('button','kit-step-link'+(i===index?' is-current':'')+(done(s)?' is-done':''));b.type='button';b.innerHTML='<span>'+(done(s)?'✓':i+1)+'</span>'+esc(s.title);b.onclick=()=>{state.step=s.id;save();render();};if(i>0&&!state.mode||state.mode==='advanced'&&i>1&&!state.checkout)b.disabled=true;return b;}));
 const total=list.filter(done).length;
 $('kit-progress').style.setProperty('--kit-progress',Math.round(total/list.length*100)+'%');
 $('kit-progress-label').textContent=(data?total+' de '+list.length+' concluídos':'Carregando status…')+(state.mode?' · modo '+(state.mode==='simple'?'simples':'avançado'):'');
 if(lastStep!==step.id){freshToken=null;scriptNote='';lastStep=step.id;}
 const body=$('kit-body');body.replaceChildren();
 body.append(el('h3',null,'<span class="kit-step">'+(index+1)+'</span>'+esc(step.title)));
 if(!data&&loading&&['tracker','meta','script','sales','check'].includes(step.id))body.append(tip('Carregando o status da sua loja…'));
 else (RENDER[step.id]||(()=>{}))(body);
 const footer=el('div','kit-footer');
 if(index>0){const back=el('button','secondary');back.type='button';back.textContent='← Voltar';back.onclick=()=>{state.step=list[index-1].id;save();render();};footer.append(back);}
 if(index<list.length-1&&!['start','checkout'].includes(step.id)){const next=el('button','kit-next');next.type='button';next.textContent='Próximo passo →';next.onclick=()=>{state.step=list[index+1].id;save();render();};footer.append(next);}
 body.append(footer);
}
const p=(html,cls)=>el('p',cls,html);
const tip=html=>el('div','kit-tip',html);
// Botão "Integrar com IA": copia um pedido pronto (sem token) para colar na IA que programa a loja.
// Domínio do site digitado no painel: entra no pedido para a IA (o pixel pode ainda não ter domínio registrado).
function siteOrigin(v){let t=String(v||'').trim();if(!t)return '';if(!/^https?:\/\//i.test(t))t='https://'+t;try{const u=new URL(t);if(!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(u.hostname))return null;return 'https://'+u.hostname.toLowerCase()+(u.port?':'+u.port:'');}catch{return null;}}
const withDomain=(px,build)=>({key:px?.id||'',initial:savedDomain(px),build:o=>build({...(px||{}),origin:o||px?.origin||''})});
const savedDomain=px=>(state.domains||{})[px?.id||'']||px?.origin||'';
function aiBlock(desc,text,extra='',domain=null){
 const box=el('div','kit-ai');box.append(el('h4',null,'✨ Integrar com IA'),p(desc));
 let field=null,current=text;
 if(domain){field=el('label','kit-domain');field.innerHTML='<span>🌐 Domínio do seu site</span><input type="text" inputmode="url" autocomplete="off" spellcheck="false" maxlength="200" placeholder="Ex.: minhaloja.com.br"><small>Digite o endereço da loja onde a IA vai instalar. Ele entra no pedido copiado.</small>';const input=field.querySelector('input');input.value=(domain.initial||'').replace(/^https:\/\//,'');
  const sync=()=>{const o=siteOrigin(input.value);input.setCustomValidity(o===null?'Domínio inválido':'');current=domain.build(o||'');if(area)area.value=current;if(o&&domain.key){state.domains={...(state.domains||{}),[domain.key]:o};save();}};
  input.addEventListener('input',sync);field.sync=sync;box.append(field);}
 const row=el('div','kit-actions'),copy=el('button','kit-ai-copy');copy.type='button';copy.textContent='✨ Copiar pedido para a IA';
 const msg=el('p','kit-msg');msg.setAttribute('role','status');
 const see=explain('Ver o pedido que será copiado',''),area=document.createElement('textarea');area.readOnly=true;area.rows=12;area.value=current;area.setAttribute('aria-label','Pedido para a IA');see.querySelector('div').append(area);
 copy.onclick=async()=>{if(field){const o=siteOrigin(field.querySelector('input').value);if(!o){msg.textContent=o===null?'Domínio inválido. Ex.: minhaloja.com.br':'Digite o domínio do seu site antes de copiar.';field.querySelector('input').focus();return;}}try{await navigator.clipboard.writeText(current);msg.textContent='Copiado! Agora cole na sua IA (Claude, ChatGPT, Cursor, Lovable…)'+extra+'.';}catch{see.open=true;area.select();msg.textContent='Não deu para copiar sozinho: o pedido está selecionado abaixo, use Ctrl+C.';}};
 row.append(copy);box.append(row,msg,see);if(field)field.sync();return box;
}
const explain=(title,html)=>{const d=el('details','kit-explain');d.innerHTML='<summary>'+title+'</summary><div>'+html+'</div>';return d;};
// Card laranja "Para que serve": cada passo explica o que é, onde colocar, onde NÃO colocar,
// quando pular e como conferir — para quem nunca integrou não colar nada no lugar errado.
const GUIDE_PARTS=[['serve','🎯','Para que serve'],['where','✅','Onde colocar / como fazer'],['never','⛔','Onde NÃO colocar / o que não fazer'],['skip','⏭️','Quando pular este passo'],['check','🔎','Como saber se deu certo']];
function guide(g,open=false){
 const d=el('details','kit-guide');if(open)d.open=true;
 d.innerHTML='<summary><span class="kit-guide-icon" aria-hidden="true">💡</span><span class="kit-guide-title"><strong>'+g.title+'</strong><small>Clique para ver a explicação: para que serve, onde colocar e o que não fazer</small></span></summary>';
 const body=el('div','kit-guide-body');
 for(const [key,icon,label]of GUIDE_PARTS){const v=g[key];if(!v)continue;const sec=el('section','kit-guide-part is-'+key);sec.append(el('h5',null,'<span aria-hidden="true">'+icon+'</span> '+label),Array.isArray(v)?el('ul',null,v.map(x=>'<li>'+x+'</li>').join('')):el('p',null,v));body.append(sec);}
 if(g.html)body.append(el('div','kit-guide-extra',g.html));
 d.append(body);return d;
}
// Desenho de uma página HTML mostrando o único lugar certo do script.
const WHERE_MAP='<div class="kit-where-map" role="img" aria-label="O script vai dentro do head, nunca no body"><pre>&lt;html&gt;\n  &lt;head&gt;\n<span class="yes">    &lt;script defer src="…/verdefy.js?pixel=…"&gt;&lt;/script&gt;   ← ✅ cole AQUI (no alto do head)</span>\n    &lt;title&gt;…&lt;/title&gt;\n    (outros códigos: Pixel da Meta, fontes, estilos…)\n  &lt;/head&gt;\n  &lt;body&gt;\n<span class="no">    textos, imagens, botões, rodapé…   ← ⛔ NÃO cole aqui</span>\n  &lt;/body&gt;\n&lt;/html&gt;</pre></div>';
const GUIDES={
 start:{title:'Entenda o caminho completo antes de começar',
  serve:'Ligar a sua loja ao Verdefy para saber <strong>de qual anúncio veio cada visita e cada venda</strong> e mandar as compras para o Pixel do Facebook. Faz uma vez por loja, seguindo os passos em ordem.',
  where:['<strong>Rastreador da loja:</strong> preenchido aqui no painel (ID do Pixel do Facebook + token da API de Conversões). Gera o script da loja.','<strong>Script na página:</strong> 1 linha no <code>&lt;head&gt;</code> de todas as páginas da loja.','<strong>UTMs:</strong> 1 código colado nos anúncios, no Gerenciador de Anúncios.','<strong>Vendas</strong> (só no avançado): o checkout manda o rastreio junto do pedido e o servidor avisa o Verdefy do Pix e do pagamento.','<strong>Privacidade:</strong> a página /privacidade com link no rodapé.'],
  never:['Não misture lojas: <strong>cada loja/oferta tem o seu rastreador e o seu script</strong>. Usar o script de outra loja faz as visitas serem recusadas e o funil fica zerado.','Não cole token, senha ou chave em páginas, prints ou no chat de IA.'],
  skip:'Escolha <strong>simples</strong> se quer só visitas, funil e origem dos anúncios. Escolha <strong>avançado</strong> se quer ver as vendas e o lucro de cada anúncio. Dá para começar no simples e passar para o avançado depois.',
  check:'O último passo, <strong>Conferir tudo</strong>, mostra cada item em verde (pronto) ou amarelo (falta). O progresso fica salvo neste navegador.'},
 checkout:{title:'Qual opção escolher?',
  serve:'Dizer ao Verdefy <strong>como as vendas chegam</strong>. Isso muda o passo “Vendas”: o que precisa fazer e o que pode pular.',
  where:['<strong>Plataforma pronta</strong> (Kiwify, Hotmart, Yampi…): o pagamento acontece na plataforma.','<strong>Backend já integrado:</strong> a loja usa um servidor que <strong>já envia</strong> o Pix e as vendas ao Verdefy (ex.: as lojas do painel-mestre). Não precisa de token nem de conector.','<strong>Checkout próprio:</strong> a loja tem um servidor próprio ligado direto ao gateway e ele <strong>ainda não</strong> envia vendas ao Verdefy. Precisa do token e do conector.'],
  never:['Não escolha <strong>Checkout próprio</strong> para uma loja que já está no painel-mestre: você geraria um token e um conector que ninguém usa.'],
  check:'Na dúvida, pergunte a quem programou a loja: <em>“o servidor da loja já manda as vendas para o Verdefy?”</em> Se sim, é <strong>Backend já integrado</strong>.'},
 tracker:{title:'Rastreador da loja: o que é e como preencher',
  serve:'É a identidade da loja no Verdefy. Ele gera o <strong>script</strong> que vai na página, liga cada visita e venda ao anúncio e envia os eventos para o seu Pixel do Facebook pela API de Conversões.',
  where:['<strong>ID do Pixel do Facebook:</strong> o número do Pixel <strong>desta oferta</strong>. Onde achar: Gerenciador de Eventos → Fontes de dados → seu Pixel (o número aparece embaixo do nome).','<strong>Token da API de Conversões:</strong> Gerenciador de Eventos → seu Pixel → <strong>Configurações</strong> → <strong>API de Conversões</strong> → <strong>Gerar token de acesso</strong>. Copie o token <strong>inteiro</strong> e cole aqui. Ele fica guardado com criptografia.','<strong>Um rastreador por loja/oferta.</strong> Mesmo site em mais de um endereço (com www, checkout em outro domínio)? Use o mesmo rastreador: até 3 domínios entram sozinhos; mais que isso, use <strong>+ Adicionar domínio</strong> na aba Pixel Verdefy.'],
  never:['Não use o rastreador (nem o script) de <strong>outra loja</strong>: o domínio não confere e as visitas são recusadas.','Não cole o token no site, no HTML, em prints ou no chat de IA. O único lugar dele é este formulário.','Não confunda: o <strong>ID do Pixel</strong> é só números; o <strong>token</strong> é um texto longo que começa com letras (ex.: EAA…).'],
  check:'Aparece “✓ Rastreador escolhido” abaixo do formulário, com o nome da loja.'},
 meta:{title:'Envio para a Meta: o que acontece aqui',
  serve:'Fazer o Verdefy mandar <strong>Compra</strong>, <strong>Pix gerado</strong>, início de checkout e visitas para o Pixel do Facebook direto do servidor. Isso recupera eventos que o Pixel da página perde (iPhone, bloqueadores) e ajuda a Meta a otimizar os anúncios.',
  where:'Se você criou o rastreador com o token da API de Conversões, <strong>já está ligado</strong> e não há nada a fazer. Se não, escolha a conta de anúncios e o Pixel <strong>desta oferta</strong> abaixo.',
  never:['Não deixe outra ferramenta (Utmify, plugin, plataforma) enviar a <strong>mesma compra</strong> para o <strong>mesmo Pixel</strong> pelo servidor: a venda conta em dobro e a Meta aprende errado.','Não escolha o Pixel de outra oferta.'],
  check:'Em <strong>Conferir tudo</strong>, “Meta recebendo os eventos” fica verde depois do primeiro Pix ou venda. No Gerenciador de Eventos, os eventos aparecem com a origem <em>Servidor</em>.'},
 script:{title:'Onde colar o script (leia antes de colar)',
  serve:'Uma linha que registra as visitas, guarda de qual anúncio a pessoa veio (por 30 dias), conta o início de checkout e prepara os dados que o checkout manda junto do pedido.',
  where:['Dentro do <code>&lt;head&gt;</code>, o mais no alto possível.','Em <strong>todas as páginas da loja</strong>: oferta/venda, checkout/pagamento e obrigado/rastreio. É a <strong>mesma linha</strong> em todas.','Em construtor de páginas, no campo de código do <code>&lt;head&gt;</code> que vale para o <strong>site inteiro</strong>: Elementor → Código personalizado; WordPress → plugin de cabeçalho; Lovable ou IA → peça para colocar no <code>&lt;head&gt;</code> do <code>index.html</code>.'],
  never:['No <code>&lt;body&gt;</code>, no rodapé ou no meio do texto da página.','Dentro de outro <code>&lt;script&gt;</code> ou dentro do código do Pixel da Meta.','No servidor ou backend (Worker, API, arquivos do servidor): o script é do navegador.','Duas vezes na mesma página, ou o script de <strong>outra loja</strong>.','Não mude nada na linha: nem aspas, nem o código do pixel.'],
  check:'Publique a página, abra o site e clique em <strong>Testar agora</strong>: aparece “✓ Funcionando” com a hora da última visita.',
  html:WHERE_MAP},
 utm:{title:'UTMs: onde colar nos anúncios',
  serve:'Marcar cada clique com a campanha, o conjunto e o anúncio. É isso que faz o Verdefy mostrar <strong>qual anúncio trouxe cada visita e cada venda</strong>.',
  where:['Gerenciador de Anúncios → abra o <strong>anúncio</strong> → seção <strong>Rastreamento</strong> → campo <strong>Parâmetros de URL</strong>.','Em <strong>todos</strong> os anúncios da oferta (selecione vários e edite de uma vez).','Cole o código exatamente como está: a Meta troca os <code>{{…}}</code> pelos nomes e IDs sozinha.'],
  never:['No campo <strong>URL do site</strong>, grudado no endereço (o link fica duplicado ou quebra).','Na página da loja ou junto do script.','Não troque os <code>{{…}}</code> por textos escritos à mão.'],
  check:'Depois dos primeiros cliques, as visitas aparecem com o nome da campanha em <strong>Campanhas</strong> e no funil.'},
 platform:{title:'Vendas da plataforma: como funciona',
  serve:'Quem confirma o pagamento é a plataforma. Ela avisa o Verdefy por <strong>webhook</strong> (um link do Verdefy que você cola nas configurações dela).',
  where:'Nas configurações de <strong>webhook/notificações</strong> da plataforma, quando o link aparecer aqui.',
  never:['Não gere token de vendas nem baixe o conector: eles são para checkout próprio.','Não cole o link do webhook na página da loja.'],
  check:'Assim que o recebimento da sua plataforma for ativado, as vendas aparecem no Resumo e em Conferir tudo.'},
 connected:{title:'Backend já integrado: o que falta fazer',
  serve:'O backend sabe que a venda aconteceu, mas só o <strong>navegador</strong> sabe de qual anúncio o cliente veio. Por isso o checkout precisa mandar esse “rastreio” junto do pedido. Sem ele, a venda chega ao painel mas sem campanha e sem anúncio.',
  where:['No <strong>JavaScript do checkout</strong>, no ponto em que a página envia o pedido ao servidor (o botão “Gerar Pix” ou “Pagar”).','Dentro do pedido, no campo <code>rastreamento</code>, com o <code>rastreio</code> do Verdefy dentro (o backend já sabe ler).','Se existe um servidor da loja entre a página e o backend, ele só precisa <strong>repassar</strong> esse campo sem apagar.'],
  never:['Não gere token de vendas nem baixe o conector: o backend já tem a credencial dele.','Não coloque esse código no <code>&lt;head&gt;</code> nem no servidor: <code>Verdefy.checkoutData()</code> só existe no navegador.'],
  check:'Gere um Pix de teste abrindo a loja com <code>?utm_source=teste</code>. Em <strong>Conferir tudo</strong>, “Vendas com dados do anúncio” fica verde.'},
 own:{title:'Vendas pelo servidor: o que é cada parte (a, b, c)',
  serve:'Fazer o servidor da loja avisar o Verdefy quando o Pix é gerado e quando o pagamento é confirmado. É o que faz a venda aparecer no painel ligada ao anúncio e a Compra ir para a Meta.',
  where:['<strong>a) Token:</strong> como segredo <code>VERDEFY_TOKEN</code> nas variáveis do <strong>servidor</strong> (Cloudflare: Worker → Configurações → Variáveis e segredos → tipo <em>Secret</em>).','<strong>b) Conector</strong> (<code>verdefy-connector.js</code>): na pasta do código do <strong>servidor</strong>, ao lado do arquivo que fala com o gateway.','<strong>c) Chamadas:</strong> um trecho no <strong>JavaScript do checkout</strong> (onde o pedido é enviado) e as chamadas no <strong>servidor</strong> quando o gateway gera ou confirma o Pix.'],
  never:['Token no HTML, no script da página, em prints ou no chat de IA.','Conector na pasta pública do site (junto de HTML e imagens).','<code>Verdefy.checkoutData()</code> no servidor: ele só existe no navegador.','Marcar como <code>pago</code> antes de o gateway confirmar o pagamento.'],
  skip:'Se a loja já está num backend que envia as vendas (ex.: painel-mestre), volte ao passo <strong>Onde fica o checkout</strong> e escolha <strong>Backend já integrado</strong>: token e conector não são necessários.',
  check:'Gere um Pix de teste na loja: em <strong>Conferir tudo</strong>, “Vendas desta loja chegando” e “Vendas com dados do anúncio” ficam verdes.'},
 token:{title:'O que é o token de vendas',
  serve:'É a “senha” que prova ao Verdefy que a venda veio da sua loja. Quem tiver o token consegue mandar vendas para o seu painel, por isso ele é secreto.',
  where:['Só no <strong>servidor</strong>, como segredo <code>VERDEFY_TOKEN</code>.','Copie assim que gerar: depois de sair deste passo ele não aparece de novo.'],
  never:['No HTML, no <code>&lt;head&gt;</code>, no script da página ou em arquivos do site.','Em prints, mensagens ou no chat de IA.','Não gere um token novo para cada teste: tokens sem uso ficam abertos. Se um token vazou, revogue na aba <em>Webhooks / API</em>.'],
  skip:'Pule se a loja está num <strong>backend já integrado</strong> ou se este passo já mostra “✓ Esta loja já tem token ativo”.'},
 connector:{title:'O que é o conector e onde ele fica',
  serve:'Um arquivo de código pronto que faz o servidor da loja “conversar” com o Verdefy. Ele monta a venda no formato certo, transforma e-mail, telefone e nome do comprador em código irreversível, respeita quem recusou cookies e tenta de novo sozinho se a internet falhar. Você não edita nada dentro dele.',
  where:['Na pasta do código do <strong>servidor</strong> (backend), ao lado do arquivo que fala com o gateway. Ex.: Cloudflare Worker → <code>src/</code> ou <code>worker-src/</code>; Node → <code>src/</code> ou <code>lib/</code>.','Funciona em Cloudflare Workers, Node 18+, Deno e Bun, sem instalar nada.'],
  never:['Na pasta pública do site (junto de HTML, CSS e imagens): ele usa o token secreto.','Num <code>&lt;script&gt;</code> da página.'],
  skip:'Pule se a loja está num <strong>backend já integrado</strong> (ele já tem o conector dentro) ou se a loja é só uma página HTML sem servidor.'},
 calls:{title:'Onde entra cada trecho de código',
  serve:'Ligar as duas pontas: o <strong>navegador</strong> sabe de qual anúncio o cliente veio; o <strong>servidor</strong> sabe quando o Pix foi gerado e pago. Juntos, a venda chega certa ao anúncio.',
  where:['<strong>1. No checkout (navegador):</strong> no JavaScript que envia o pedido ao servidor quando o cliente clica em “Gerar Pix”, pegue <code>Verdefy.checkoutData()</code> e mande junto do pedido.','<strong>2. No servidor:</strong> guarde esse rastreio no pedido e chame <code>verdefy.venda(pedido, etapa)</code>: <code>pix_gerado</code> quando o gateway gerar o Pix; <code>pago</code> só depois que o gateway confirmar; <code>expirado</code> e <code>reembolsado</code> quando acontecerem.','Toda cobrança real (produto, order bump, upsell) entra como venda.'],
  never:['<code>Verdefy.checkoutData()</code> no servidor ou no <code>&lt;head&gt;</code>: ele vai no código do checkout.','<code>verdefy.venda()</code> no navegador: ele usa o token e só roda no servidor.','Avisar <code>pago</code> só porque o cliente voltou para a página de obrigado: espere a confirmação do gateway.'],
  check:'Em <strong>Conferir tudo</strong>, “Vendas com dados do anúncio” fica verde.'},
 privacy:{title:'Página de privacidade: onde publicar',
  serve:'Avisar o visitante quais dados a loja coleta e dar o botão para recusar os cookies de marketing. Exigência da LGPD e motivo comum de reprovação de anúncios.',
  where:['Como uma <strong>página separada</strong>, no endereço <code>/privacidade</code> da loja.','Com um link “Política de privacidade” no <strong>rodapé</strong> de todas as páginas.'],
  never:['Não cole o HTML da política dentro do <code>&lt;head&gt;</code> nem no meio da página de venda.','Não tire o botão de recusar cookies da página gerada.'],
  check:'Abra <em>sua-loja.com/privacidade</em>: a página abre e o link aparece no rodapé.'},
 check:{title:'Como fazer o teste final',
  serve:'Confirmar com uma visita e um Pix de teste que tudo está ligado, antes de gastar com anúncios.',
  where:['Abra a página pelo link de um anúncio ou com <code>?utm_source=teste</code> no fim do endereço.','No avançado, vá até o checkout e gere um Pix. Não precisa pagar: gerar o Pix já mostra se o caminho funciona.','Volte aqui e clique em <strong>Atualizar status</strong>.'],
  never:['Não pague com dinheiro real só para testar.','Não gere vários pedidos de teste seguidos: um basta.'],
  check:'Verde = pronto. Amarelo = falta: clique no passo indicado e abra o card laranja dele.'},
};
const CHECKOUT_CONNECTED=`// No checkout (navegador), no momento em que o pedido é enviado (botão "Gerar Pix"):
const rastreio = window.Verdefy?.checkoutData?.() || {};
await fetch('/api/pix/create', { method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ ...pedido,
    rastreamento: { ...utmsDaPagina, pagina: location.href, rastreio } }) });
// O backend integrado lê "rastreamento.rastreio". Se houver um servidor da loja no meio,
// ele só precisa repassar esse campo ao backend, sem apagar.`;
const connectedPrompt=px=>`Minha loja ${px?.origin||''} já envia o Pix e as vendas ao Verdefy pelo backend (backend-universal). NÃO crie token nem conector. Falta só o checkout mandar a origem da visita junto do pedido. Faça exatamente assim:

0. Confira se esta linha está dentro do <head> de todas as páginas (venda, checkout e obrigado). Se não estiver, cole sem alterar, uma única vez por página:
   ${px?scriptTag(px.id):'(script do passo Script na página)'}
1. No JavaScript do checkout, no momento em que o pedido é enviado ao servidor (botão de gerar Pix ou pagar), pegue:
   const rastreio = window.Verdefy?.checkoutData?.() || {};
2. Envie junto do pedido, dentro do campo "rastreamento": { ...UTMs que a página já tiver, pagina: location.href, rastreio }.
   O backend-universal lê "rastreamento.rastreio". Não use outro nome de campo.
3. Se existe um servidor/ponte da loja entre a página e o backend (ex.: functions/api/...), confira que ele repassa "rastreamento" com o "rastreio" dentro, sem descartar campos.
4. Não coloque Verdefy.checkoutData() no servidor nem no <head>. Não remova nem altere nada que já funciona.
5. Crie um teste (com gateway simulado, sem cobrança) que mostre o pedido salvo com rastreamento.rastreio.verdefy_pixel e me mostre os arquivos alterados.`;
const RENDER={
 start(b){
  b.append(p('Este assistente liga uma loja nova ao Verdefy. Primeiro escolha o tipo de rastreamento — dá para começar no simples e mudar para o avançado depois, sem perder nada.'));
  b.append(guide(GUIDES.start));
  const grid=el('div','kit-choice');
  const options=[
   ['simple','Rastreamento simples','Igual às ferramentas de UTM: cola o script do Verdefy e o Pixel da Meta na página e coloca as UTMs nos anúncios. Pronto em ~10 minutos.',['Visitas, início de checkout e funil','De qual campanha/anúncio veio cada visita','Sem mexer no servidor nem em código de checkout'],'As vendas só aparecem no painel quando a loja ou a plataforma enviar a venda ao Verdefy (modo avançado).'],
   ['advanced','Rastreamento avançado','Tudo do simples, mais as vendas confirmadas pelo servidor e enviadas direto para a Meta. Mais trabalho uma vez, mais dados para escalar.',['Cada venda ligada ao anúncio exato (lucro e ROI reais)','Compra e Pix gerado enviados à Meta pelo servidor','Recupera vendas que o Pixel perde (iPhone, bloqueadores)'],'Precisa de acesso ao código do checkout ou de uma plataforma integrada.'],
  ];
  for(const [value,title,desc,pros,note]of options){
   const c=el('button','kit-choice-card kit-mode kit-mode-'+value+(state.mode===value?' is-selected':''));c.type='button';
   c.innerHTML='<strong>'+title+(value==='advanced'?' <em class="kit-badge">mais lucro</em>':' <em class="kit-badge is-soft">mais fácil</em>')+'</strong><small>'+desc+'</small><ul>'+pros.map(x=>'<li>'+x+'</li>').join('')+'</ul><small class="kit-mode-note">'+note+'</small>';
   c.onclick=()=>{state.mode=value;state.started=true;state.step=value==='advanced'?'checkout':'tracker';save();render();};grid.append(c);
  }
  b.append(grid);
  const ul=el('ul','kit-need');ul.innerHTML='<li><strong>ID do Pixel do Facebook</strong> da oferta e o <strong>token da API de Conversões</strong> desse Pixel (Gerenciador de Eventos).</li><li><strong>Acesso para editar o &lt;head&gt;</strong> da página (construtor de páginas, HTML ou tema).</li><li>No avançado: acesso ao código do <strong>checkout</strong>, ou saber se a loja já está num <strong>backend integrado</strong> (ex.: painel-mestre).</li>';b.append(el('h4',null,'Você vai precisar de'),ul);
  b.append(tip('✨ <strong>Vai usar IA para programar a loja?</strong> Nos passos com código aparece o botão <strong>Integrar com IA</strong>: ele copia um pedido pronto, com o seu script, para você colar na IA (Claude, ChatGPT, Cursor, Lovable…). Ela faz a instalação para você.'));
  b.append(tip('O progresso fica salvo neste navegador: pode fechar, recarregar ou voltar outro dia que o assistente continua de onde parou.'));
 },
 checkout(b){
  b.append(p('Isso define como as vendas chegam ao painel.'));
  b.append(guide(GUIDES.checkout));
  const grid=el('div','kit-choice');
  for(const [value,title,desc]of [['platform','Plataforma pronta','Kiwify, Hotmart, Cakto, Yampi, Eduzz, Ticto… O checkout é da plataforma.'],['connected','Backend já integrado','A loja usa um servidor que já envia Pix e vendas ao Verdefy, como as lojas do painel-mestre. Sem token e sem conector.'],['own','Checkout próprio','Servidor próprio ligado direto ao gateway (Pix/cartão) que ainda não envia vendas ao Verdefy. Precisa de token e conector.']]){
   const c=el('button','kit-choice-card'+(state.checkout===value?' is-selected':''));c.type='button';c.innerHTML='<strong>'+title+'</strong><small>'+desc+'</small>';c.onclick=()=>{state.checkout=value;state.step='tracker';save();render();};grid.append(c);
  }
  b.append(grid);
 },
 tracker(b){
  b.append(p('O rastreador é a “identidade” da loja no Verdefy: registra as visitas, guarda as UTMs, liga cada venda ao anúncio e envia os eventos ao seu Pixel do Facebook. Basta o <strong>ID do Pixel do Facebook</strong> e o <strong>token da API de Conversões</strong>; o domínio é registrado sozinho na primeira visita.'));
  b.append(guide(GUIDES.tracker));
  const pixels=data?.pixels||[];
  if(pixels.length){const label=el('label',null,'Usar um rastreador existente');const sel=document.createElement('select');sel.append(new Option('Escolha…',''),...pixels.map(x=>new Option(x.name+' — '+(x.origin||'domínio na primeira visita'),x.id)));sel.value=state.pixel||'';sel.onchange=()=>{state.pixel=sel.value;save();render();};label.append(sel);b.append(label);}
  const form=el('form','kit-form');form.autocomplete='off';form.innerHTML='<label>ID do Pixel do Facebook<input name="metaPixel" inputmode="numeric" required placeholder="Ex.: 1234567890123456"></label><label>Token da API de Conversões<input name="token" type="password" required placeholder="Cole o token gerado no Pixel" spellcheck="false"></label><small>Gerenciador de Eventos → abra o Pixel → <strong>Configurações</strong> → <strong>API de Conversões</strong> → <strong>Gerar token de acesso</strong>.</small><label>Nome (opcional)<input name="name" maxlength="80" placeholder="Ex.: Moldes low ticket"></label><button>Criar rastreador</button><p class="kit-msg" role="status"></p>';
  form.onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(form)),go=form.querySelector('button'),msg=form.querySelector('.kit-msg');go.disabled=true;msg.textContent='Conferindo na Meta…';try{const d=await api({action:'quick-pixel',metaPixel:String(f.metaPixel||'').replace(/\D/g,''),token:String(f.token||'').replace(/\s+/g,''),name:f.name});state.pixel=d.id;metaSaved=true;save();await load();}catch(err){msg.textContent=err.message;go.disabled=false;}};
  b.append(el('h4',null,pixels.length?'Ou criar um novo':'Criar rastreador'),form);
  if(state.pixel&&!pixel())b.append(tip('O rastreador escolhido antes não foi encontrado (pode ter sido apagado na aba Pixel). Escolha ou crie outro.'));
  if(pixel())b.append(tip('✓ Rastreador escolhido: <strong>'+esc(pixel().name)+'</strong> ('+esc(pixel().origin||'domínio registrado na primeira visita')+')'+(destination()?.enabled?' · enviando ao Pixel do Facebook '+esc(destination().pixel_id):'')+'. Se a loja usar mais de um domínio (ex.: com www ou checkout em outro endereço), use <strong>+ Adicionar domínio</strong> na aba Pixel Verdefy.'));
 },
 meta(b){
  b.append(guide(GUIDES.meta));
  if(!pixel()){b.append(tip('Escolha ou crie o rastreador no passo anterior.'));return;}
  if(destination()?.direct&&destination()?.enabled){b.append(tip('✅ <strong>Pronto.</strong> Este rastreador já envia Compra, Pix gerado, checkout e visitas para o Pixel do Facebook '+esc(destination().pixel_id)+' pelo token da API de Conversões. Nada a fazer aqui; siga para o próximo passo.'),tip('Confira que <strong>nenhuma outra ferramenta</strong> (Utmify, plugin, plataforma) envia a compra para este mesmo Pixel, senão a venda conta em dobro.'));metaSaved=false;return;}
  b.append(p('Escolha a <strong>conta de anúncios</strong> e o <strong>Pixel da Meta</strong> desta oferta. O Verdefy passa a enviar <strong>Compra</strong> e <strong>Pix gerado</strong> direto do servidor para esse Pixel, com os dados do comprador criptografados.'));
  const dest=destination();if(metaSaved&&dest?.enabled){b.append(tip('✅ <strong>Salvo e ligado!</strong> A partir de agora, compras e Pix gerados deste rastreador vão para o Pixel '+esc(dest.pixel_id)+'. Pode seguir para o próximo passo.'));metaSaved=false;}else if(dest)b.append(tip('Destino atual: Pixel '+esc(dest.pixel_id)+(dest.enabled?' · <strong>envio ligado ✓</strong>. Só mexa abaixo se quiser trocar de Pixel.':' · salvo, <strong>envio desligado</strong>')));
  const form=el('form','kit-form');form.innerHTML='<label>Conta de anúncios<select name="account" required><option value="">Carregando…</option></select></label><label>Pixel da Meta<select name="pixel" required><option value="">Escolha a conta primeiro</option></select></label><label class="kit-check"><input type="checkbox" name="alone" required> Confirmo que <strong>nenhuma outra ferramenta</strong> (Utmify, plugin, plataforma) envia compras pelo servidor para este Pixel — senão as compras contam em dobro.</label><button>'+(dest?.enabled?'Trocar Pixel (envio continua ligado)':'Salvar e ligar o envio')+'</button><p class="kit-msg" role="status"></p>';
  const acc=form.elements.account,px=form.elements.pixel,msg=form.querySelector('.kit-msg');
  (async()=>{try{if(!catalog){const r=await fetch('/api/catalog',{cache:'no-store'});catalog=await r.json();}acc.replaceChildren(new Option('Escolha a conta',''),...(catalog.accounts||[]).filter(a=>a.enabled!==false).map(a=>new Option(a.name,a.id)));if(dest)acc.value=dest.account_id;if(acc.value)acc.onchange();}catch{acc.replaceChildren(new Option('Conecte o Facebook na aba Anúncios',''));}})();
  acc.onchange=async()=>{px.replaceChildren(new Option('Carregando Pixels…',''));try{const r=await fetch('/api/meta/pixels?account='+encodeURIComponent(acc.value),{cache:'no-store'}),d=await r.json();if(!r.ok)throw Error(d.message);px.replaceChildren(new Option('Escolha o Pixel',''),...d.data.map(x=>new Option(x.name+' · '+x.id,x.id)));if(dest)px.value=dest.pixel_id;}catch(e){px.replaceChildren(new Option('Pixels indisponíveis',''));msg.textContent=e.message||'';}};
  form.onsubmit=async e=>{e.preventDefault();const go=form.querySelector('button');go.disabled=true;msg.textContent='Salvando…';try{await api({action:'destination',tracker:state.pixel,account:acc.value,pixel:px.value});await api({action:'activate-destination',tracker:state.pixel,confirmOtherSenderStopped:true});metaSaved=true;await load();}catch(err){msg.textContent=err.message;go.disabled=false;}};
  b.append(form);
 },
 script(b){
  if(!pixel()){b.append(guide(GUIDES.script),tip('Escolha ou crie o rastreador primeiro: o script é gerado por ele.'));return;}
  const simple=state.mode==='simple';
  b.append(p((simple?'<strong>1) Script do Verdefy.</strong> ':'')+'Copie a linha abaixo e cole dentro do <code>&lt;head&gt;</code> de <strong>todas as páginas</strong>: venda, checkout e obrigado.'+(simple?'':' Cole também o Pixel da Meta (passo 2 abaixo). Tire o evento Purchase (compra) da página de obrigado, se existir: a compra vai pelo servidor, com mais dados.')));
  b.append(guide(GUIDES.script,!pixel().last_visit));
  b.append(codeBlock('Script da loja',scriptTag(pixel().id)));
  b.append(aiBlock('Prefere que a IA instale? Clique no botão, abra a IA que cuida do seu site e cole. O pedido já vai com o seu script, onde colar e como conferir.',scriptPrompt(pixel(),simple),'',withDomain(pixel(),px=>scriptPrompt(px,simple))));
  b.append(el('h4',null,'O que essa linha faz'),el('ul',null,'<li>Guarda de qual anúncio a pessoa veio (por 30 dias).</li><li>Conta visitas e início de checkout para o funil “Real”. O início de checkout é contado sozinho em endereços com <code>/checkout</code>, <code>/pagamento</code>, <code>/finalizar</code> ou <code>/cep</code>; no modo avançado, também quando o checkout chama <code>Verdefy.checkoutData()</code>. Checkout em outro endereço ou aberto na mesma página: chame <code>Verdefy.track("InitiateCheckout")</code> quando ele abrir.</li><li>Com o Pixel da Meta na página, o Verdefy dispara Ver conteúdo, Carrinho e Início de checkout também no Pixel, com o mesmo ID que manda pelo servidor: a Meta conta uma vez só. Não dispare esses eventos no Pixel por conta própria. Se o seu checkout já dispara o próprio <code>fbq("track","InitiateCheckout")</code>, acrescente <code>data-initiate-checkout="page"</code> na linha do Verdefy.</li><li>Quando o cliente preenche e-mail/telefone no checkout, o Verdefy cifra esses dados no navegador (SHA-256) e manda só o código cifrado para a Meta reconhecer a pessoa. Para isso funcionar também no Pixel, acrescente <code>data-meta-pixel="ID_DO_PIXEL"</code> na linha do Verdefy. Botão de comprar pode ser marcado com <code>data-verdefy-event="AddToCart" data-verdefy-content-id="ID_DO_PRODUTO" data-verdefy-value="89.90"</code> para o evento ir com produto e valor (detalhe no pedido pronto para IA, acima).</li><li>Não mostra aviso de cookies na loja. Quem recusar os cookies de marketing na página /privacidade não tem nada enviado à Meta.</li>'));
  {
   const meta=el('div','kit-sub');
   meta.append(el('h4',null,'2) Pixel da Meta'),p('Cole também o código do seu Pixel no <code>&lt;head&gt;</code> de todas as páginas, junto do script do Verdefy. Onde pegar: <strong>Gerenciador de Eventos</strong> da Meta → seu Pixel → <em>Configurar</em> → <em>Instalar o código manualmente</em> → copiar o código base. Antes da linha <code>fbq(\'init\', ...)</code>, acrescente <code>fbq(\'set\',\'autoConfig\',false,\'ID_DO_PIXEL\');</code> para a Meta não inventar eventos por clique. Se a página já tem o Pixel, não precisa colar de novo. Acrescente <code>data-meta-pixel="ID_DO_PIXEL"</code> na linha do Verdefy (passo 1) para a Meta reconhecer o cliente quando ele preencher e-mail/telefone no checkout.'));
   meta.append(tip('Use <strong>um só</strong> código de Pixel por página. Dois códigos iguais contam cada evento em dobro.'));b.append(meta);
  }
  const status=el('div','kit-sub');status.append(el('h4',null,'Testar se está funcionando'));
  if(pixel().last_visit)status.append(tip('✓ <strong>Funcionando.</strong> Última visita recebida em '+new Date(pixel().last_visit).toLocaleString('pt-BR')+'.'));
  else{
   status.append(p('Depois de colar e publicar a página: 1) clique em <strong>Abrir minha página</strong>; 2) espere ela carregar; 3) volte aqui e clique em <strong>Testar agora</strong>. Pode levar alguns segundos.'));
   status.append(tip('<strong>Não colou ainda?</strong> Sem problema. Siga para os próximos passos: este item fica <strong>amarelo</strong> e o assistente guarda seu progresso. Quando colar o script, volte em <em>Integrações → Comece aqui</em> e teste aqui.'));
  }
  const row=el('div','kit-actions');
  // Pixel novo ainda sem domínio (registrado na 1ª visita): pede o endereço para abrir e testar.
  if(!pixel().origin){const lab=el('label','kit-page-url','Endereço da página onde você colou o script');const inp=document.createElement('input');inp.type='url';inp.placeholder='https://minha-oferta.com/oferta';inp.value=state.pageUrl||'';inp.onchange=()=>{let ok='';try{const u=new URL(inp.value.trim());if(u.protocol==='https:')ok=u.href;}catch{}state.pageUrl=ok;save();};lab.append(inp);status.append(lab);}
  const open=el('button','secondary');open.type='button';open.onclick=()=>{const base=pixel().origin||state.pageUrl||'';if(!base){msg.textContent='Digite acima o endereço da página (começando com https://).';return;}const u=new URL(base);u.searchParams.set('utm_source','verdefy-teste');window.open(u.href,'_blank','noopener');};open.textContent='Abrir minha página ↗';
  const test=el('button');test.className='kit-test';test.type='button';test.textContent='Testar agora';const msg=el('p','kit-msg');msg.setAttribute('role','status');
  msg.textContent=scriptNote;
  test.onclick=async()=>{test.disabled=true;test.textContent='Verificando…';await load();scriptNote=pixel()&&!pixel().last_visit?'Ainda não chegou nenhuma visita. Confira se o script está no <head> da página publicada'+(pixel().origin?' e se o domínio é exatamente '+pixel().origin:'')+'. Abra o card laranja acima para ver onde colar.':'';render();};
  row.append(open,test);status.append(row,msg);b.append(status);
  b.append(p('Onde colar: Elementor → Configurações do site → Código personalizado (head). WordPress → plugin de cabeçalho. Página HTML → antes de <code>&lt;/head&gt;</code>.','fine'));
 },
 utm(b){
  b.append(p('No <strong>Gerenciador de Anúncios</strong>, em cada anúncio: <em>Rastreamento → Parâmetros de URL</em>. Cole o código abaixo. Dica: selecione vários anúncios e edite todos de uma vez.'));
  b.append(guide(GUIDES.utm));
  b.append(codeBlock('Parâmetros de URL',UTM));
  b.append(el('ul',null,'<li>Liga cada visita e venda à campanha, conjunto, anúncio e posicionamento.</li><li>Use o mesmo código em todos os anúncios desta oferta.</li>'));
  const ok=el('label','kit-check');ok.innerHTML='<input type="checkbox"'+(state.utmDone?' checked':'')+'> Já colei nos anúncios';ok.querySelector('input').onchange=e=>{state.utmDone=e.target.checked;save();render();};b.append(ok);
 },
 sales(b){
  if(!pixel()){b.append(guide(state.checkout==='connected'?GUIDES.connected:state.checkout==='own'?GUIDES.own:GUIDES.platform),tip('Escolha ou crie o rastreador da loja no passo <strong>Rastreador da loja</strong> primeiro: as vendas ficam ligadas a ele.'));return;}
  if(state.checkout==='platform'){
   b.append(p('Na plataforma, quem confirma o pagamento é ela. As vendas chegam ao Verdefy por <strong>webhook</strong>: você cola um link do Verdefy nas configurações de webhook da plataforma.'));
   b.append(guide(GUIDES.platform));
   const label=el('label',null,'Qual plataforma?');const sel=document.createElement('select');sel.append(new Option('Escolha…',''),...PLATFORMS.map(x=>new Option(x,x)));sel.value=state.platform||'';sel.onchange=()=>{state.platform=sel.value;save();render();};label.append(sel);b.append(label);
   b.append(tip('<strong>Importante:</strong> o recebimento automático de webhook de plataformas ainda está sendo preparado no Verdefy — cada plataforma manda os dados num formato diferente e precisa de um adaptador próprio.'+(state.platform?' Peça a ativação da <strong>'+esc(state.platform)+'</strong>: assim que pronta, aparece aqui o link para colar.':' Escolha a plataforma para pedir a ativação.')));
   b.append(p('Enquanto isso, os passos de rastreador, script e UTMs já funcionam: visitas, funil e atribuição aparecem no painel.','fine'));
   return;
  }
  if(state.checkout==='connected'){
   b.append(p('O backend desta loja <strong>já envia</strong> o Pix e as vendas ao Verdefy. <strong>Não precisa gerar token nem baixar conector.</strong> Só falta uma coisa: o checkout mandar o rastreio (de qual anúncio o cliente veio) junto do pedido.'));
   b.append(guide(GUIDES.connected,!salesTracked()));
   b.append(el('h4',null,'Código do checkout (navegador)'),codeBlock('Código do checkout',CHECKOUT_CONNECTED));
   b.append(aiBlock('Prefere que a IA faça? Clique no botão, abra a IA que programa a loja e cole. O pedido já diz onde mexer e o que não mexer.',connectedPrompt(pixel()),'',withDomain(pixel(),connectedPrompt)));
   b.append(tip(salesTracked()?'✓ <strong>Funcionando:</strong> já chegaram vendas desta loja com os dados do anúncio.':'Depois de publicar, gere um Pix de teste abrindo a loja com <code>?utm_source=teste</code>. Em <strong>Conferir tudo</strong>, “Vendas com dados do anúncio” fica verde.'));
   return;
  }
  b.append(p('No checkout próprio, é o <strong>servidor da loja</strong> que avisa o Verdefy quando o gateway gera o Pix e quando confirma o pagamento. O caminho de cada venda fica assim:'));
  b.append(el('ol','kit-flow','<li><strong>Cliente</strong> clica em “Gerar Pix” no checkout</li><li><strong>Checkout</strong> manda o pedido + dados de rastreio ao seu servidor</li><li><strong>Servidor</strong> pede o Pix ao gateway e avisa o Verdefy: <code>pix_gerado</code></li><li><strong>Gateway</strong> confirma o pagamento → servidor avisa: <code>pago</code></li><li><strong>Verdefy</strong> marca a venda no anúncio certo e envia a Compra à Meta</li>'));
  b.append(guide(GUIDES.own));
  const tok=el('div','kit-sub');tok.append(el('h4',null,'a) Token de vendas'),p(hasToken()?'✓ Esta loja já tem token ativo'+(Number(pixel()?.active_tokens||0)?'':' (vendas já chegando)')+'. Se não souber onde ele está guardado, gere outro abaixo (o antigo continua valendo até ser revogado na aba Webhooks / API).':'O token é a “senha” que prova ao Verdefy que a venda veio da sua loja. Gere e guarde no servidor como segredo <code>VERDEFY_TOKEN</code> (na Cloudflare: Worker → Configurações → Variáveis e segredos → tipo <em>Secret</em>). Ele só aparece uma vez.'));
  tok.append(guide(GUIDES.token));
  const tf=el('form','kit-form');tf.innerHTML='<label>Nome<input name="name" maxlength="80" required placeholder="Loja de moldes"></label><button>Gerar token</button><p class="kit-msg" role="status"></p>';
  tf.onsubmit=async e=>{e.preventDefault();try{const d=await api({action:'credential',name:new FormData(tf).get('name'),tracker:state.pixel});freshToken=d.token;await load();}catch(err){tf.querySelector('.kit-msg').textContent=err.message;}};
  tok.append(tf);
  if(freshToken){tok.append(tip('<strong>Copie agora e guarde como segredo VERDEFY_TOKEN no servidor.</strong> Por segurança, ele não aparece de novo depois que você sair deste passo. Nunca cole o token no HTML, no chat da IA ou em prints.'),codeBlock('Token de vendas',freshToken));}b.append(tok);
  const con=el('div','kit-sub');con.append(el('h4',null,'b) Conector no servidor'));
  con.append(p('Arquivo pronto, <code>verdefy-connector.js</code>, que o <strong>servidor</strong> da loja usa para enviar as vendas ao Verdefy. Você não edita nada dentro dele.'),guide(GUIDES.connector));
  const dl=el('button','fx-download');dl.type='button';dl.textContent='Baixar verdefy-connector.js';dl.onclick=async()=>{try{const r=await fetch('/kit/verdefy-connector.js',{cache:'no-store'});if(!r.ok)throw Error();download('verdefy-connector.js',await r.text(),'text/javascript');state.connectorDone=true;save();render();}catch{dl.textContent='Falha ao baixar — tente de novo';}};
  const dlRow=el('div','kit-actions');dlRow.append(dl);con.append(dlRow);
  con.append(tip('Sua loja é só uma página HTML, sem servidor? Então o checkout não é próprio: volte ao passo 2 e escolha <strong>Plataforma pronta</strong>, ou use o modo simples.'));b.append(con);
  const calls=el('div','kit-sub');calls.append(el('h4',null,'c) Chamadas: onde o código entra'));
  calls.append(p('Duas mudanças no código da loja: <strong>1)</strong> o checkout manda o rastreio junto do pedido; <strong>2)</strong> o servidor avisa o Verdefy em cada etapa do pagamento.'),guide(GUIDES.calls));
  const ex=explain('Ver exemplo de código',''),exBody=ex.querySelector('div');exBody.append(p('Checkout (navegador):'),codeBlock('Código do checkout',CHECKOUT),p('Servidor:'),codeBlock('Código do servidor',SERVER));calls.append(ex);
  calls.append(aiBlock('Prefere que a IA programe? 1) Baixe o <strong>verdefy-connector.js</strong> acima; 2) salve o token como segredo <code>VERDEFY_TOKEN</code> no servidor; 3) clique no botão, abra a IA que programa sua loja, <strong>anexe o arquivo</strong> e cole. O pedido não leva o token: ele fica só no servidor.',salesPrompt(pixel()),' e anexe o verdefy-connector.js',withDomain(pixel(),salesPrompt)));b.append(calls);
 },
 privacy(b){
  b.append(el('dl','kit-facts','<dt>O que é a LGPD</dt><dd>A Lei Geral de Proteção de Dados (Lei 13.709/2018). Ela pede duas coisas simples a qualquer loja online: <strong>avisar</strong> quais dados coleta e para quê, e <strong>pedir permissão</strong> antes de usar cookies de marketing (como os do Pixel da Meta).</dd><dt>O que o Verdefy já faz</dt><dd>O script não mostra aviso de cookies na loja. A página de privacidade gerada aqui tem o botão para recusar os cookies de marketing; quem recusar não tem nada enviado à Meta.</dd><dt>O que falta você fazer</dt><dd>Só publicar a página de política de privacidade, com um link no rodapé da loja. Leva 2 minutos: preencha o formulário, clique em <strong>Gerar página</strong>, baixe o arquivo e publique no endereço <code>/privacidade</code> da loja (ex.: minha-oferta.com/privacidade).</dd><dt>Por que vale a pena</dt><dd>Sem ela, a loja fica exposta a reclamações (Procon, ANPD) e a Meta pode reprovar anúncios de sites sem política. Não muda nada no visual da loja.</dd>'));
  b.append(guide(GUIDES.privacy));
  b.append(tip('<strong>Este passo não gera script e não pega cookies.</strong> Quem pega os cookies da Meta (<code>_fbp</code>/<code>_fbc</code>) e envia os eventos é a linha do passo <strong>Script na página</strong>, sozinha, sem aviso na loja. Aqui é só a página /privacidade com o botão de recusar.'));
  b.append(tip('Já tem política de privacidade? Marque a caixa abaixo — só confira se ela fala de cookies de marketing e do envio de dados à Meta.'));
  const f=el('form','kit-form');f.innerHTML='<label>Nome da loja<input name="store" maxlength="80" required></label><label>Razão social ou seu nome completo<input name="company" maxlength="120" required></label><label>CNPJ (se tiver)<input name="cnpj" maxlength="20" placeholder="00.000.000/0000-00"></label><label>E-mail de contato<input name="email" type="email" maxlength="120" required></label><label>Encarregado (DPO), opcional<input name="dpo" maxlength="80"></label><button>Gerar página</button>';
  const out=el('div');f.onsubmit=e=>{e.preventDefault();const v={...Object.fromEntries(new FormData(f)),pixel:state.pixel||''};const html=policyHtml(v);out.replaceChildren(codeBlock('Página de privacidade',html,{name:'privacidade.html',type:'text/html'}),aiBlock('Prefere que a IA publique? Clique no botão e cole na IA que cuida do seu site. O pedido já leva a página pronta.',privacyPrompt(pixel(),html),'',withDomain(pixel(),px=>privacyPrompt(px,html))));state.privacyDone=true;save();};
  const have=el('label','kit-check');have.innerHTML='<input type="checkbox"'+(state.privacyDone?' checked':'')+'> A loja já tem política de privacidade publicada';have.querySelector('input').onchange=e=>{state.privacyDone=e.target.checked;save();render();};
  b.append(have,f,out,p('É um modelo geral; para casos especiais vale a revisão de um advogado.','fine'));
 },
 check(b){
  const simple=state.mode==='simple';
  b.append(p('Faça um teste real: abra a página de venda pelo link de um anúncio (ou adicione <code>?utm_source=teste</code> no fim do endereço)'+(simple?'':', avance até o checkout e gere um Pix')+'. Depois clique em <strong>Atualizar status</strong>.'));
  b.append(guide(GUIDES.check));
  const items=simple
   ?[[!!pixel(),'Rastreador criado'],[!!pixel()?.last_visit,visitText()],[!!state.utmDone,'UTMs nos anúncios'],[!!state.privacyDone,'Política de privacidade']]
   :[[!!pixel(),'Rastreador criado'],[!!destination()?.enabled,'Envio para a Meta ligado'],[!!pixel()?.last_visit,visitText()],[!!state.utmDone,'UTMs nos anúncios'],...(state.checkout==='connected'?[]:[[state.checkout==='own'?hasToken():false,state.checkout==='own'?'Token de vendas desta loja':'Webhook da plataforma (em preparação)']]),[salesArriving(),'Vendas desta loja chegando ao Verdefy ('+storeSales()+' pagas, '+storePix()+' Pix gerados)'],[salesTracked(),'Vendas com dados do anúncio (rastreio do checkout)'],[!!destination()?.enabled&&metaAccepted(),'Meta recebendo os eventos deste Pixel'+(metaFailed()&&!metaAccepted()?' ('+metaFailed()+' recusados)':'')],[!!state.privacyDone,'Política de privacidade']];
  const ul=el('ul','kit-status');for(const [ok,t]of items){ul.append(el('li',ok?'is-ok':'is-pending','<span class="kit-status-icon" aria-hidden="true">'+(ok?'✓':'!')+'</span><span class="kit-status-text"><strong>'+esc(t)+'</strong><small>'+(ok?'Concluído':'Pendente')+'</small></span>'));}b.append(ul);
  if(!simple&&salesArriving()&&!salesTracked())b.append(tip('<strong>Vendas chegando sem dados do anúncio.</strong> O checkout precisa mandar <code>Verdefy.checkoutData()</code> junto do pedido, e o servidor repassar em <code>rastreio</code>. Sem isso a venda não aparece na campanha e a Compra não vai para a Meta.'));
  if(!simple&&destination()?.enabled&&metaFailed()&&!metaAccepted())b.append(tip('<strong>A Meta recusou os eventos.</strong> Veja o motivo na aba <em>Pixel Verdefy</em> (detalhes da fila) e confira se a conta e o Pixel escolhidos no passo <em>Envio para a Meta</em> estão certos.'));
  if(!pixel()?.last_visit&&pixel())b.append(tip('Script ainda amarelo? Vá ao passo <strong>'+(simple?'Scripts':'Script')+' na página</strong> e use <em>Abrir minha página</em> e <em>Testar agora</em>.'));
  b.append(tip(simple?'Tudo verde? Pronto: visitas, funil e origem dos anúncios aparecem no painel. Quando quiser ver as vendas e o lucro por anúncio, clique em <strong>Recomeçar</strong>, escolha o modo avançado e selecione o mesmo rastreador — as bolinhas voltam ao zero, mas nada do que já foi feito é apagado.':'Tudo verde? Pronto: as vendas aparecem no Resumo, em Campanhas e nos Relatórios, e as compras seguem para a Meta pelo servidor.'));
 },
};
async function load(){
 loading=true;if(!data)render();
 try{data=await api();$('kit-feedback').textContent='';}catch(e){$('kit-feedback').textContent=e.message;}
 loading=false;render();
}
if($('kit-panel')){
 $('kit-refresh').onclick=load;
 $('kit-restart').onclick=()=>{if(!confirm('Recomeçar para integrar outra loja? Todas as bolinhas voltam ao zero e nenhum rastreador fica escolhido. Nada é apagado do painel: as lojas já integradas continuam funcionando.'))return;state={};freshToken=null;scriptNote='';metaSaved=false;lastStep=null;save();render();};
 document.addEventListener('click',e=>{if(e.target.closest('[data-integration-tab="kit"]'))load();});
 document.addEventListener('verdefy:integration-tab',e=>{if(e.detail==='kit')load();});
 // O app pode abrir a aba antes deste módulo carregar (recarregar a página): busca o status já na abertura.
 load();
}
