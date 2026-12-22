// Pixel Verdefy: um cartão por Pixel com script, Pixel da Meta, liga/desliga do envio e excluir.
// Estrutura do servidor mantida (actions pixel, destination, activate-destination, deactivate-destination, delete-pixel).
function node(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function button(text,cls){const b=node('button',text,cls);b.type='button';return b;}
const DUPLICATE_WARNING='Ligar o envio de eventos (compra, checkout e visitas) à Meta por este Pixel?\n\nSe outra ferramenta (ex.: Utmify) já envia a compra para o mesmo Pixel da Meta, desligue lá antes para não contar a venda duas vezes. Somente eventos novos serão enviados.';
export function scriptFor(receiver,id,metaPixel){return '<script defer src="'+receiver+'/verdefy.js?pixel='+id+'"'+(/^\d{5,30}$/.test(String(metaPixel||''))?' data-meta-pixel="'+metaPixel+'"':'')+'></script>';}

async function metaPixels(account){const r=await fetch('/api/meta/pixels?account='+encodeURIComponent(account),{cache:'no-store'}),d=await r.json();if(!r.ok)throw Error(d.message||'Não foi possível consultar os Pixels da Meta.');return d.data||[];}
// Dois selects ligados: conta de anúncio -> Pixel da Meta da conta.
export function metaPicker(accounts,onChange,feedback){
 const wrap=node('div',undefined,'pixel-picker'),account=document.createElement('select'),pixel=document.createElement('select');
 account.setAttribute('aria-label','Conta de anúncio');pixel.setAttribute('aria-label','Pixel da Meta');
 account.append(new Option('Conta de anúncio',''));for(const a of accounts)account.append(new Option(a.name,a.id));
 pixel.append(new Option('Escolha a conta primeiro',''));pixel.disabled=true;
 account.onchange=async()=>{pixel.disabled=true;onChange();if(!account.value){pixel.replaceChildren(new Option('Escolha a conta primeiro',''));return;}pixel.replaceChildren(new Option('Carregando Pixels…',''));try{const list=await metaPixels(account.value);pixel.replaceChildren(new Option(list.length?'Pixel da Meta':'Nenhum Pixel nesta conta',''));for(const p of list)pixel.append(new Option(p.name+' · '+p.id,p.id));pixel.disabled=!list.length;}catch(e){pixel.replaceChildren(new Option('Consulta indisponível',''));feedback(e.message);}};
 pixel.onchange=onChange;
 const l1=node('label','Conta de anúncio'),l2=node('label','Pixel da Meta');l1.append(account);l2.append(pixel);wrap.append(l1,l2);
 return {element:wrap,value:()=>account.value&&pixel.value?{account:account.value,pixel:pixel.value}:null};
}

function technicalDetails(pixel,data){
 const box=node('details',undefined,'pixel-tech');box.append(node('summary','Detalhes técnicos'));
 box.append(node('small','ID do Pixel Verdefy: '+pixel.id));
 if(data.capiHealth){let h;try{h=JSON.parse(data.capiHealth.status);}catch{}box.append(node('small',h?.connected?'Conexão com o Facebook: disponível':'Conexão com o Facebook: precisa de atenção'));}
 box.append(node('small','Fila de envio à Meta: '+((data.capiStates||[]).map(s=>s.state+': '+s.count).join(' · ')||'vazia')));
 if((data.capiAttempts||[]).length)box.append(node('small','Respostas da Meta: '+data.capiAttempts.map(a=>a.event_name+' '+({accepted:'aceito',failed:'recusado',uncertain:'sem confirmação',retrying:'nova tentativa agendada'}[a.state]||a.state)+(a.code?' (código '+a.code+')':'')+': '+a.count).join(' · ')));
 return box;
}

function domainsBox(pixel,{api,feedback,reload}){
 const box=node('div',undefined,'pixel-domains'),list=node('div',undefined,'pixel-domain-list'),extras=pixel.extra_origins?String(pixel.extra_origins).split(','):[];
 box.append(node('span','Domínios do script','pixel-label'));
 if(!pixel.origin)list.append(node('small','Nenhum ainda: o primeiro site que receber visitas entra sozinho.'));
 for(const o of [pixel.origin,...extras].filter(Boolean)){const chip=node('span',o.replace(/^https:\/\//,''),'pixel-domain');if(o!==pixel.origin){const x=button('✕','pixel-domain-remove');x.title='Remover '+o;x.setAttribute('aria-label','Remover '+o);x.onclick=async()=>{if(!confirm('Remover '+o+'? O script deixa de funcionar nesse domínio.'))return;try{await api({action:'remove-origin',tracker:pixel.id,origin:o});await reload();feedback('Domínio removido.');}catch(e){feedback(e.message);}};chip.append(x);}list.append(chip);}
 const add=button('+ Adicionar domínio','secondary');
 add.onclick=()=>{const form=node('form',undefined,'pixel-domain-form'),input=document.createElement('input'),ok=node('button','Liberar');input.placeholder='minhaloja.com';input.setAttribute('aria-label','Novo domínio');input.autocapitalize='off';input.spellcheck=false;ok.type='submit';form.append(input,ok);add.replaceWith(form);input.focus();
  form.onsubmit=async e=>{e.preventDefault();ok.disabled=true;try{const r=await api({action:'add-origin',tracker:pixel.id,origin:input.value});await reload();feedback((r.already?'Esse domínio já estava liberado. ':'Domínio '+r.origin.replace(/^https:\/\//,'')+' liberado. ')+'Use o mesmo script deste Pixel nas páginas dele.');}catch(err){feedback(err.message);ok.disabled=false;}};};
 box.append(list,add);return box;
}

export function renderPixelCards(container,data,ctx){
 const {api,feedback,copyText,reload,accounts,receiver}=ctx;container.replaceChildren();
 if(!data.pixels.length){container.append(node('p','Nenhum Pixel Verdefy criado ainda. Crie o primeiro ao lado.'));return;}
 const issues=(data.capiStates||[]).some(s=>['failed','uncertain'].includes(s.state)&&s.count),stuck=data.queueOldest?.at&&Date.now()-data.queueOldest.at>600000;
 for(const pixel of data.pixels){
  const dest=data.destinations?.find(d=>d.tracker_id===pixel.id),on=!!dest?.enabled;
  const card=node('div',undefined,'integration-profile pixel-card');
  const head=node('div',undefined,'pixel-head');head.append(node('strong',pixel.name),node('span',!dest?'Sem Pixel da Meta':on?'Enviando à Meta':'Envio desligado','pixel-chip'+(on?' on':'')));
  card.append(head,node('small',(pixel.origin?'':'Domínio: registrado na primeira visita · ')+(pixel.visits||0)+' visitas'+(pixel.last_visit?' · última em '+new Date(pixel.last_visit).toLocaleString('pt-BR'):'')));
  // Domínios onde o script vale (todas as páginas de cada um).
  card.append(domainsBox(pixel,ctx));
  // 1. Script do site
  const snippet=scriptFor(receiver,pixel.id,dest?.pixel_id),code=document.createElement('textarea');code.readOnly=true;code.rows=2;code.value=snippet;code.setAttribute('aria-label','Script de '+pixel.name);
  const copy=button('Copiar script do site');copy.classList.add('fx-copy');copy.onclick=()=>copyText(snippet);
  const step1=node('div',undefined,'pixel-step');step1.append(node('span','1. Cole no <head> do site','pixel-label'),code,copy);card.append(step1);
  // 2. Pixel da Meta + liga/desliga
  const step2=node('div',undefined,'pixel-step');step2.append(node('span','2. Pixel da Meta','pixel-label'));
  const pickerArea=node('div');let picker=null;const save=button('Salvar Pixel da Meta');save.disabled=true;
  const openPicker=()=>{picker=metaPicker(accounts(),()=>save.disabled=!picker.value(),feedback);pickerArea.replaceChildren(picker.element,save);};
  save.onclick=async()=>{const v=picker?.value();if(!v)return;save.disabled=true;try{await api({action:'destination',tracker:pixel.id,...v});if(on)await api({action:'activate-destination',tracker:pixel.id,confirmOtherSenderStopped:true});await reload();feedback(on?'Pixel da Meta trocado e envio mantido ligado.':'Pixel da Meta salvo. Ligue o envio quando quiser.');}catch(e){feedback(e.message);save.disabled=false;}};
  // Pixel com token próprio: troca é por token (sem conta conectada).
  const openToken=()=>{const form=node('form',undefined,'pixel-token-form'),id=document.createElement('input'),tok=document.createElement('input'),ok=node('button','Salvar');id.value=dest?.pixel_id||'';id.placeholder='ID do Pixel do Facebook';id.inputMode='numeric';tok.type='password';tok.placeholder='Token da API de Conversões';tok.autocomplete='off';ok.type='submit';form.append(id,tok,ok);
   form.onsubmit=async e=>{e.preventDefault();ok.disabled=true;try{await api({action:'quick-token',tracker:pixel.id,metaPixel:id.value.trim(),token:tok.value.trim()});await reload();feedback('Pixel do Facebook e token atualizados; envio ligado.');}catch(err){feedback(err.message);ok.disabled=false;}};pickerArea.replaceChildren(form);};
  if(dest){const row=node('div',undefined,'pixel-row');const change=button(dest.direct?'Trocar token':'Trocar','secondary');change.onclick=()=>{dest.direct?openToken():openPicker();change.hidden=true;};row.append(node('span','Pixel '+dest.pixel_id+(dest.direct?' · via token da API de Conversões':'')),change);step2.append(row);}
  else openToken();
  step2.append(pickerArea);
  if(dest){
   const toggle=node('label',undefined,'integration-account pixel-toggle'),input=document.createElement('input');input.type='checkbox';input.checked=on;input.setAttribute('aria-label','Enviar eventos à Meta');
   const text=node('span');text.append(node('strong','Enviar eventos à Meta'),node('small',on?'Ligado: compras, checkouts e visitas vão para o Pixel '+dest.pixel_id+'.':'Desligado: nada é enviado à Meta por este Pixel.'));
   toggle.append(text,input);
   input.onchange=async()=>{const want=input.checked;if(!confirm(want?DUPLICATE_WARNING:'Desligar o envio à Meta deste Pixel? Eventos ainda não enviados serão cancelados.')){input.checked=!want;return;}input.disabled=true;try{const r=await api(want?{action:'activate-destination',tracker:pixel.id,confirmOtherSenderStopped:true}:{action:'deactivate-destination',tracker:pixel.id});await reload();feedback(want?'Envio à Meta ligado para eventos novos.':(r.message||'Envio à Meta desligado.'));}catch(e){feedback(e.message);input.checked=!want;input.disabled=false;}};
   step2.append(toggle);
  }
  card.append(step2);
  if(on&&issues)card.append(node('p','Atenção: a Meta recusou ou não confirmou alguns eventos. Veja os detalhes técnicos.','error'));
  if(on&&stuck)card.append(node('p','Atenção: há eventos aguardando envio há mais de 10 minutos.','error'));
  // Rodapé: detalhes técnicos e excluir
  const foot=node('div',undefined,'pixel-foot'),del=button('Excluir Pixel','secondary pixel-delete');
  del.onclick=async()=>{if(!confirm('Excluir o Pixel Verdefy "'+pixel.name+'"?\n\nO envio à Meta dele é desligado e o script deixa de funcionar no site. O histórico de vendas e visitas continua no painel.'))return;del.disabled=true;
   try{let r=await fetch('/api/integrations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'delete-pixel',id:pixel.id}),cache:'no-store'}),d=await r.json();
    if(r.status===409&&d.inUse){if(!confirm(d.message+'\n\nExcluir mesmo assim?')){del.disabled=false;return;}d=await api({action:'delete-pixel',id:pixel.id,force:true});}
    else if(!r.ok)throw Error(d.message||'Não foi possível excluir.');
    await reload();feedback('Pixel "'+pixel.name+'" excluído.');}catch(e){feedback(e.message);del.disabled=false;}};
  foot.append(technicalDetails(pixel,data),del);card.append(foot);
  container.append(card);
 }
}

// Formulário "Criar Pixel Verdefy": só o ID do Pixel do Facebook e o token da API de Conversões (nome opcional).
// O servidor confere na Meta, guarda o token cifrado, liga o envio e devolve o script único do site.
export function initPixelForm(form,ctx){
 const {api,feedback,reload,copyText}=ctx,ready=document.getElementById('pixel-ready'),msg=form.querySelector('.quick-pixel-msg');
 // Mensagem ao lado do botão (o aviso geral fica no topo e passava despercebido).
 const say=(text,ok)=>{if(msg){msg.hidden=!text;msg.textContent=text||'';msg.classList.toggle('is-ok',!!ok);}if(text)feedback(text);};
 form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector('button[type=submit]'),f=new FormData(form);
  const metaPixel=String(f.get('metaPixel')||'').replace(/\D/g,''),token=String(f.get('token')||'').replace(/\s+/g,'');
  if(!/^\d{5,30}$/.test(metaPixel)){say('Cole o ID do Pixel do Facebook (o número que aparece no Gerenciador de Eventos).');form.metaPixel.focus();return;}
  if(token.length<20){say('Cole o token da API de Conversões inteiro.');form.token.focus();return;}
  b.disabled=true;b.textContent='Conferindo na Meta…';say('');
  try{
   const created=await api({action:'quick-pixel',metaPixel,token,name:f.get('name')});
   form.reset();
   if(ready){ready.hidden=false;ready.replaceChildren();const code=document.createElement('textarea');code.readOnly=true;code.rows=2;code.value=created.script;code.setAttribute('aria-label','Script do site');
    const copy=button('Copiar script');copy.classList.add('fx-copy');copy.onclick=()=>copyText(created.script);
    ready.append(node('strong','Pronto! "'+created.name+'" já está enviando à Meta.'),node('small','Cole este script no <head> de todas as páginas do site (oferta, checkout e obrigado). Mais nada é necessário.'+(created.verified===false?' A Meta não deixou ler o nome do Pixel com este token (normal em alguns tokens); a primeira visita confirma o envio.':'')),code,copy);copy.focus();}
   await reload();say('Pixel Verdefy criado e ligado ao Pixel do Facebook '+created.metaPixel+'.',true);}
  catch(err){say(/JSON|Unexpected token/i.test(err.message)?'O servidor não respondeu direito. Recarregue a página e tente de novo.':err.message);}finally{b.disabled=false;b.textContent='Gerar Pixel Verdefy';}};
}
