export function installTracker(config){
 const allowedOrigins=(config.origins||[config.origin]).filter(Boolean);if(allowedOrigins.length&&!allowedOrigins.includes(location.origin))return;
 const keys=['utm_id','utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid','gclid','ttclid'];
 const storage='verdefy:'+config.id;let saved={};try{saved=JSON.parse(localStorage.getItem(storage)||'{}');}catch{}
 const p=new URLSearchParams(location.search);if(keys.some(k=>p.has(k))){const anterior=saved;saved={at:Date.now()};for(const k of keys)if(p.get(k))saved[k]=p.get(k).slice(0,500);for(const k of ['fbclid','gclid','ttclid'])if(!saved[k]&&anterior[k]&&anterior.at&&Date.now()-anterior.at<30*86400000)saved[k]=anterior[k];try{localStorage.setItem(storage,JSON.stringify(saved));}catch{}}
 if(!saved.at||Date.now()-saved.at>30*86400000)saved={};
 let testId=p.get('verdefy_test')||null;try{const k='verdefy-test:'+config.id;if(testId&&/^[-a-f0-9]{36}$/.test(testId))sessionStorage.setItem(k,JSON.stringify({id:testId,until:Date.now()+1800000}));else if(!testId){const prior=JSON.parse(sessionStorage.getItem(k)||'null');if(prior?.until>Date.now())testId=prior.id;}}catch{}
 // LGPD: escolha do visitante sobre cookies de marketing ('granted', 'denied' ou vazio). Sem consentimento, fbp/fbc não saem do navegador.
 let consent='';try{consent=localStorage.getItem('verdefy:consent')||'';}catch{}
 // O Worker serializa esta função para o navegador. Métodos de objeto não capturam helpers do bundle.
 let previousPath=location.pathname;
 // Um início de checkout por página: pelo endereço do checkout ou, em lojas com outro endereço, quando o checkout pede os dados de rastreio.
 let checkoutTracked=false;
 // Início de checkout no Pixel da Meta (fbq): por padrão o próprio Verdefy dispara, com o mesmo eventID do servidor (a Meta deduplica).
 // Página que já dispara o seu fbq('track','InitiateCheckout') marca data-initiate-checkout="page" na linha do script: aí o navegador fica com a página.
 let pageCheckout=false,ownScript=null;try{ownScript=document.currentScript||document.querySelector('script[src*="pixel='+config.id+'"]');pageCheckout=ownScript?.getAttribute?.('data-initiate-checkout')==='page';}catch{}
 // Opções na linha do script (todas opcionais; sem elas o comportamento antigo continua):
 // data-receiver="same-origin" = eventos pelo domínio da própria loja (proxy first-party, bloqueador derruba menos);
 // data-pageview="verdefy" = o Verdefy dispara o PageView no fbq com o mesmo eventID do servidor (a página não dispara o dela);
 // data-hash-routes="on" = loja de página única com endereço #/produto e #/checkout detectados sozinhos;
 // data-meta-pixel="123" = ID do Pixel da Meta, para correspondência avançada quando o cliente se identifica;
 // data-identify="off" = não identificar automaticamente pelos campos de e-mail/telefone do checkout.
 let receiver=config.receiver||'',pageViewOwn=false,hashRoutes=false,metaPixel='',identifyAuto=true;
 try{
  const r=ownScript?.getAttribute?.('data-receiver')||'';if(r==='same-origin')receiver='';else if(/^https:\/\/[\w.-]+(?::\d+)?$/.test(r))receiver=r;
  pageViewOwn=ownScript?.getAttribute?.('data-pageview')==='verdefy'||config.pageViewOwn===true;hashRoutes=ownScript?.getAttribute?.('data-hash-routes')==='on';
  if(/^\d{5,30}$/.test(ownScript?.getAttribute?.('data-meta-pixel')))metaPixel=ownScript?.getAttribute?.('data-meta-pixel');else if(/^\d{5,30}$/.test(config.metaPixel||''))metaPixel=config.metaPixel;
  identifyAuto=ownScript?.getAttribute?.('data-identify')!=='off';
 }catch{}
 // Sessão e página de entrada: ligam a visita ao pedido e mostram por onde a pessoa entrou.
 let sessionId='',landingPage='',referrer='';
 try{
  sessionId=sessionStorage.getItem('verdefy:session')||'';
  if(!/^[-a-f0-9]{36}$/.test(sessionId)){sessionId=crypto.randomUUID();sessionStorage.setItem('verdefy:session',sessionId);}
  landingPage=sessionStorage.getItem('verdefy:landing')||'';
  if(!landingPage){landingPage=(location.pathname||'/').slice(0,300);sessionStorage.setItem('verdefy:landing',landingPage);}
 }catch{}
 try{const ref=document.referrer||'';if(ref&&ref.indexOf(location.origin)!==0)referrer=ref.split(/[?#]/)[0].slice(0,300);}catch{}
 // Identidade do cliente já cifrada (SHA-256) neste navegador: e-mail/telefone/nome/cidade/UF/CEP/país.
 // O dado em texto puro nunca sai da página nem é guardado; só o hash, por até 180 dias, e só com marketing permitido.
 let identity={};try{const raw=JSON.parse(localStorage.getItem('verdefy:identity')||'null');if(raw&&Date.now()-(raw.at||0)<180*86400000&&consent!=='denied')identity=raw.hashed||{};}catch{}
 // Eventos padrão da Meta aceitos pelo rastreador. Purchase sai só do servidor, a partir do pedido confirmado.
 // AddPaymentInfo pode sair daqui (data-verdefy-event) quando a loja sabe que o cliente informou o pagamento;
 // se o Pix gerado já vira AddPaymentInfo no servidor, não marque o botão para não contar em dobro.
 const events=['PageView','ViewContent','AddToCart','InitiateCheckout','AddPaymentInfo','Search','Lead','Contact','CompleteRegistration','AddToWishlist'];
 // Um de cada por página (ViewContent, Search, Contact, Lead); AddToCart aceita repetição, com intervalo mínimo entre cliques.
 let viewed=false,searched=false,contacted=false,leadSent=false,lastCart=0;const viewedIds=new Set();
 // Último produto visto/adicionado (valor+IDs): o InitiateCheckout automático nasce com ele.
 let lastProduct=null;try{lastProduct=JSON.parse(sessionStorage.getItem('verdefy:last-product')||'null');}catch{}
 // ID anônimo do navegador (sem dado pessoal), enviado à Meta como external_id cifrado (SHA-256) para ligar visita, carrinho, Pix e compra da mesma pessoa.
 let visitor='';if(consent!=='denied'){try{visitor=localStorage.getItem('verdefy:visitor')||'';if(!/^[-a-f0-9]{36}$/.test(visitor)){visitor=crypto.randomUUID();localStorage.setItem('verdefy:visitor',visitor);}}catch{visitor='';}}
 const tracker={
  // Sem funções em const: o empacotador do Worker envolveria no helper __name, que não existe no navegador.
  // Endereço que conta para detecção: caminho normal e, em loja #/..., também o trecho depois do #.
  routePath(){
   let path=location.pathname||'/';
   if(hashRoutes&&location.hash&&location.hash.indexOf('#/')===0)path+=location.hash.slice(1).split('?')[0];
   return path;
  },
  onCheckout(){
   return /(^|\/)([\w-]*checkout[\w-]*|pagamento(?:-[\w-]+)?|finalizar(?:-compra)?|cep|entrega|dados-pessoais|confirmar-pedido)(\/|$|\.)/i.test(tracker.routePath());
  },
  meta(n){
   try{return document.querySelector('meta[property="'+n+'"],meta[name="'+n+'"]')?.getAttribute('content')||'';}catch{return '';}
  },
  findProduct(n,list){
   if(!n||typeof n!=='object'||list.length)return;if(Array.isArray(n)){for(const x of n)tracker.findProduct(x,list);return;}
   const t=[].concat(n['@type']||[]);if(t.includes('Product')||t.includes('ProductGroup'))list.push(n);else if(n['@graph'])tracker.findProduct(n['@graph'],list);
  },
  cookie(name){
   try{return decodeURIComponent(document.cookie.split(';').map(v=>v.trim()).find(v=>v.startsWith(name+'='))?.slice(name.length+1)||'').slice(0,300);}catch{return '';}
  },
  getTracking(){
   const marketing=consent!=='denied';
   return Object.assign(Object.fromEntries(keys.filter(k=>saved[k]&&(marketing||!['fbclid','gclid','ttclid'].includes(k))).map(k=>[k,saved[k]])),{verdefy_pixel:config.id,consent:consent||'unset',fbp:marketing?tracker.cookie('_fbp'):'',fbc:marketing?(tracker.cookie('_fbc')||(saved.fbclid?'fb.1.'+saved.at+'.'+saved.fbclid:'')):'',landing_page:landingPage,referrer,session_id:sessionId},marketing&&visitor?{visitor_id:visitor}:{},marketing&&Object.keys(identity).length?{hashed:identity}:{});
  },
  // Valor em reais (aceita "89,90" e "1.299,90"); undefined quando ausente ou fora do razoável.
  price(v){
   let s=String(v??'').replace(/[^\d.,]/g,'');if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');
   const n=Number(s);return s&&n>0&&n<1e7?Math.round(n*100)/100:undefined;
  },
  // Dados do produto da página: JSON-LD (Product), metatags de produto ou endereço típico de produto. Nunca lê dados do cliente.
  product(){
   const info={};
   try{
    const list=[];
    for(const s of document.querySelectorAll('script[type="application/ld+json"]')){try{tracker.findProduct(JSON.parse(s.textContent||''),list);}catch{}}
    const p=list[0];
    if(p){
     const offer=[].concat(p.offers||[])[0]||{};const inner=[].concat(offer.offers||[])[0]||{};
     info.content_type='product';
     if(typeof p.name==='string')info.content_name=p.name;
     const id=p.sku||p.productID||p.productGroupID||p.mpn;if(id)info.content_ids=[String(id)];
     const value=tracker.price(offer.price??offer.lowPrice??inner.price);if(value)info.value=value;
     const currency=offer.priceCurrency||inner.priceCurrency;if(currency)info.currency=String(currency);
    }
   }catch{}
   if(!info.content_type&&/product/i.test(tracker.meta('og:type')))info.content_type='product';
   const routeMatch=tracker.routePath().match(/(^|\/)(produtos?|products?|p|item)\/([^/?#]+)/i);
   if(routeMatch){if(!info.content_type)info.content_type='product';if(!info.content_ids)try{info.content_ids=[decodeURIComponent(routeMatch[3]).slice(0,100)];}catch{}}
   if(!info.content_type)return null;
   if(!info.value){const value=tracker.price(tracker.meta('product:price:amount')||tracker.meta('og:price:amount'));if(value)info.value=value;}
   if(!info.currency){const c=tracker.meta('product:price:currency')||tracker.meta('og:price:currency');if(c)info.currency=c;}
   if(!info.content_name){const t=tracker.meta('og:title');if(t)info.content_name=t;}
   if(info.value&&!/^[A-Z]{3}$/.test(info.currency||''))info.currency='BRL';
   return info;
  },
  // Só os campos que a Meta entende em custom_data; o servidor valida de novo.
  clean(data){
   if(!data||typeof data!=='object')return {};
   const out={};const value=tracker.price(data.value);if(value)out.value=value;
   if(/^[A-Z]{3}$/.test(data.currency||''))out.currency=data.currency;else if(value)out.currency='BRL';
   if(Array.isArray(data.content_ids))out.content_ids=data.content_ids.filter(v=>typeof v==='string'||typeof v==='number').slice(0,20).map(v=>String(v).slice(0,100));
   for(const k of ['content_name','content_type','content_category','search_string'])if(typeof data[k]==='string'&&data[k].trim())out[k]=data[k].trim().slice(0,200);
   if(Number.isInteger(data.num_items)&&data.num_items>0&&data.num_items<=1000)out.num_items=data.num_items;
   if(Array.isArray(data.contents)){
    const contents=data.contents.filter(c=>c&&(typeof c.id==='string'||typeof c.id==='number')&&String(c.id).trim()).slice(0,20).map(c=>{
     const item={id:String(c.id).trim().slice(0,100),quantity:Number.isInteger(c.quantity)&&c.quantity>0&&c.quantity<=1000?c.quantity:1};
     const itemPrice=tracker.price(c.item_price);if(itemPrice)item.item_price=itemPrice;
     return item;
    });
    if(contents.length){out.contents=contents;if(!out.content_ids)out.content_ids=contents.map(c=>c.id);if(!out.num_items)out.num_items=contents.reduce((n,c)=>n+c.quantity,0);}
   }
   if(typeof data.order_id==='string'&&data.order_id.trim())out.order_id=data.order_id.trim().slice(0,100);
   return out;
  },
  track(type,options={}){
   if(!events.includes(type))return;
   const tracking=tracker.getTracking();
   // eventId pode ser o mesmo do fbq do navegador ({eventID}) para a Meta deduplicar navegador e servidor.
   const eventId=typeof options.eventId==='string'&&/^[-a-f0-9]{36}$/.test(options.eventId)?options.eventId:crypto.randomUUID();
   const data=tracker.clean(options.data);
   if((type==='ViewContent'||type==='AddToCart')&&(data.value||data.content_ids)){lastProduct=data;try{sessionStorage.setItem('verdefy:last-product',JSON.stringify(data));}catch{}}
   const fbq=typeof window.fbq==='function';
   if(type==='InitiateCheckout')checkoutTracked=true;
   // Visita (e início de checkout em página marcada com data-initiate-checkout="page"): com o Pixel da Meta no navegador (fbq) e sem eventId compartilhado, o navegador já envia e o servidor não repete.
   // Com data-pageview="verdefy" a visita sai dos dois lados com o mesmo eventID, igual aos demais eventos.
   let browserPixel=fbq&&!options.eventId;
   const pageOwns=(type==='PageView'&&!pageViewOwn)||(type==='InitiateCheckout'&&pageCheckout);
   if(!pageOwns){browserPixel=false;if(fbq&&!options.eventId&&consent!=='denied'){try{window.fbq('track',type,data,{eventID:eventId});}catch{}}}
   const event={...(testId?{testId}:{}),pixel:config.id,eventId,at:Date.now(),consent:tracking.consent,type,path:tracker.routePath().slice(0,300),tracking,fbp:tracking.fbp,fbc:tracking.fbc,browserPixel,...(Object.keys(data).length?{data}:{}),...(tracking.visitor_id?{visitorId:tracking.visitor_id}:{}),...(tracking.hashed?{hashed:tracking.hashed}:{})};
   fetch(receiver+'/v1/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(event),keepalive:true,credentials:'omit'}).catch(()=>{});
   return eventId;
  },
  // Detecção automática na página atual: Ver conteúdo (produto) e Pesquisa (?q=, ?s=, ?busca=).
  auto(){
   if(!viewed&&!tracker.onCheckout()){let info=tracker.product();try{const marcado=document.querySelector('[data-verdefy-view]');if(marcado){const dados=tracker.dataFrom(marcado);if(dados.value||dados.content_ids)info={...(info||{}),...dados};}}catch{}if(info){viewed=true;for(const id of info.content_ids||[])viewedIds.add(id);tracker.track('ViewContent',{data:info});}}
   if(!searched){const q=new URLSearchParams(location.search);const term=['q','s','search','busca','termo'].map(k=>q.get(k)).find(v=>v&&v.trim());if(term){searched=true;tracker.track('Search',{data:{search_string:term}});}}
  },
  // Dados do produto marcados no elemento: data-verdefy-content-id(s), -content-name, -value, -currency, -num-items, -category.
  dataFrom(el){
   const data={content_type:'product'};
   const ids=((el.getAttribute('data-verdefy-content-ids')||'')||(el.getAttribute('data-verdefy-content-id')||'')).split(',').map(v=>v.trim()).filter(Boolean).slice(0,20);
   if(ids.length)data.content_ids=ids;
   if((el.getAttribute('data-verdefy-content-name')||''))data.content_name=(el.getAttribute('data-verdefy-content-name')||'').slice(0,200);
   if((el.getAttribute('data-verdefy-category')||''))data.content_category=(el.getAttribute('data-verdefy-category')||'').slice(0,200);
   const value=tracker.price((el.getAttribute('data-verdefy-value')||''));if(value)data.value=value;
   if(/^[A-Z]{3}$/.test((el.getAttribute('data-verdefy-currency')||'')))data.currency=(el.getAttribute('data-verdefy-currency')||'');
   const num=parseInt((el.getAttribute('data-verdefy-num-items')||''),10);if(Number.isInteger(num)&&num>0&&num<=1000)data.num_items=num;
   if(!data.content_ids&&!data.value){const info=tracker.product();if(info)Object.assign(data,info);}
   return data;
  },
  // Identificação do cliente para a Meta reconhecer a pessoa (correspondência avançada).
  // Recebe texto puro da loja/campo, normaliza e cifra SHA-256 aqui no navegador; só o hash é guardado e enviado.
  norm(v){return String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();},
  async identify(info={}){
   if(consent==='denied'||!info||typeof info!=='object')return {};
   const fields={};
   const email=tracker.norm(info.email||info.em);if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fields.em=email;
   let phone=String(info.phone||info.ph||'').replace(/\D/g,'');
   if(phone.length===10||phone.length===11)phone='55'+phone;
   if(phone.length>=12&&phone.length<=15)fields.ph=phone;
   const name=tracker.norm(info.name||'').replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim();
   if(name){const parts=name.split(' ');fields.fn=parts[0];if(parts.length>1)fields.ln=parts[parts.length-1];}
   if(tracker.norm(info.firstName||info.fn))fields.fn=tracker.norm(info.firstName||info.fn).replace(/[^a-z]/g,'');
   if(tracker.norm(info.lastName||info.ln))fields.ln=tracker.norm(info.lastName||info.ln).replace(/[^a-z]/g,'');
   const city=tracker.norm(info.city||info.ct).replace(/[^a-z ]/g,'').trim();if(city)fields.ct=city;
   const state=tracker.norm(info.state||info.st).replace(/[^a-z]/g,'');if(state)fields.st=state;
   const zip=String(info.zip||info.zp||'').replace(/\D/g,'');if(zip.length>=5)fields.zp=zip;
   const country=tracker.norm(info.country||'br').replace(/[^a-z]/g,'');if(country.length===2)fields.country=country;
   const external=String(info.externalId||info.external_id||'').trim();if(external)fields.external_id=external.slice(0,100);
   const hashed={...identity};
   for(const [k,v] of Object.entries(fields)){
    if(!v)continue;
    try{const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v));hashed[k]=[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');}catch{}
   }
   identity=hashed;
   try{localStorage.setItem('verdefy:identity',JSON.stringify({at:Date.now(),hashed}));}catch{}
   // Correspondência avançada no Pixel do navegador, quando a loja informou o ID do Pixel na linha do script.
   if(metaPixel&&typeof window.fbq==='function'){
    const advanced={};for(const k of ['em','ph','fn','ln','ct','st','zp','country','external_id'])if(hashed[k])advanced[k]=hashed[k];
    try{window.fbq('init',metaPixel,advanced);}catch{}
   }
   return hashed;
  },
  // Campo de e-mail/telefone preenchido no checkout/cadastro: identifica sem a loja precisar chamar nada.
  field(e){
   try{
    if(!identifyAuto||consent==='denied')return;
    const el=e.target;if(!el||!el.matches)return;
    const value=String(el.value||'').trim();if(!value)return;
    if(el.matches('input[type=email],input[name*=mail i]'))tracker.identify({email:value});
    else if(el.matches('input[type=tel],input[name*=fone i],input[name*=phone i],input[name*=whats i],input[name*=celular i]'))tracker.identify({phone:value});
   }catch{}
  },
  // Vitrine: elemento com data-verdefy-view vira ViewContent quando aparece na tela (uma vez por elemento).
  observeViews(){
   try{
    if(typeof IntersectionObserver!=='function'||!document.querySelectorAll)return;
    const els=document.querySelectorAll('[data-verdefy-view]');
    if(!els.length)return;
    const observer=new IntersectionObserver(entries=>{
     for(const entry of entries){
      if(!entry.isIntersecting)continue;
      observer.unobserve(entry.target);
      const dados=tracker.dataFrom(entry.target);const ids=dados.content_ids||[];
      if(ids.length&&ids.every(id=>viewedIds.has(id)))return; // já contado pelo automático: não duplica
      for(const id of ids)viewedIds.add(id);
      tracker.track('ViewContent',{data:dados});
     }
    },{threshold:0.5});
    for(const el of els)observer.observe(el);
   }catch{}
  },
  // Cliques: WhatsApp/telefone/e-mail = Contato; botões de comprar ou adicionar ao carrinho = Adicionar ao carrinho (fora do checkout).
  click(e){
   try{
    // Botão marcado pela loja (data-verdefy-event="AddToCart" etc.) vale mais que adivinhar pelo texto.
    let marked=e.target;
    for(let i=0;marked&&i<6&&!(marked.matches&&marked.matches('[data-verdefy-event]'));i++)marked=marked.parentElement;
    if(marked&&marked.matches&&marked.matches('[data-verdefy-event]')){
     const type=marked.getAttribute('data-verdefy-event');
     if(events.includes(type)&&type!=='PageView'){
      const now=Date.now();
      if(type==='AddToCart'){if(now-lastCart<1500)return;lastCart=now;}
      if(type==='Contact'){if(contacted)return;contacted=true;}
      if(type==='Lead'){if(leadSent)return;leadSent=true;}
      tracker.track(type,{data:tracker.dataFrom(marked)});
      return;
     }
    }
    let el=e.target;for(let i=0;el&&i<6&&!(el.matches&&el.matches('a,button,input[type=submit],input[type=button],[role=button],[data-add-to-cart]'));i++)el=el.parentElement;
    if(!el||!el.matches)return;
    const href=String(el.getAttribute('href')||'');
    if(/^(https?:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)|whatsapp:|tel:|mailto:)/i.test(href)){if(!contacted){contacted=true;tracker.track('Contact');}return;}
    if(tracker.onCheckout())return;
    const text=String(el.innerText||el.textContent||el.value||el.getAttribute('aria-label')||'').replace(/\s+/g,' ').trim().slice(0,80);
    const form=el.closest?el.closest('form'):null;const action=String(form?.getAttribute('action')||'');
    const cart=el.matches('[data-add-to-cart],.add-to-cart,.add_to_cart_button,.single_add_to_cart_button,[name=add],[name=add-to-cart]')||/\/cart\/add|add-to-cart|carrinho\/adicionar/i.test(action)
     ||/(adicionar|add)\b.*\b(ao |à |no |na |to )?(carrinho|sacola|cesta|cart|bag)/i.test(text)||/^(comprar|compre|buy now|quero comprar|quero o meu|quero a minha|quero o kit|quero garantir|eu quero|garantir( o meu| a minha| meu| minha)?)( agora| já| ja)?!?$/i.test(text);
    if(!cart)return;
    const now=Date.now();if(now-lastCart<1500)return;lastCart=now;
    tracker.track('AddToCart',{data:Object.assign(tracker.product()||{},tracker.dataFrom(el),{content_type:'product'})});
   }catch{}
  },
  // Formulário com e-mail ou telefone fora do checkout (cadastro, contato, lista) = Lead. Os valores digitados não são lidos.
  submit(e){
   try{
    const form=e.target;if(leadSent||tracker.onCheckout()||!form||!form.querySelector)return;
    if(form.querySelector('input[type=email],input[type=tel],input[name*=mail i],input[name*=fone i],input[name*=phone i],input[name*=whats i]')){leadSent=true;tracker.track('Lead');}
   }catch{}
  },
  setConsent(value){
   if(!['granted','denied'].includes(value))return;
   consent=value;try{localStorage.setItem('verdefy:consent',value);}catch{}
   if(value==='granted'&&!visitor){try{visitor=crypto.randomUUID();localStorage.setItem('verdefy:visitor',visitor);}catch{}}
   if(value==='denied'){identity={};try{localStorage.removeItem('verdefy:identity');}catch{}}
   if(typeof window.fbq==='function')window.fbq('consent',value==='granted'?'grant':'revoke');
   document.dispatchEvent(new CustomEvent('verdefy:consent',{detail:{consent:value}}));
  },
  checkout(){
   if(checkoutTracked)return;
   if(tracker.onCheckout()){checkoutTracked=true;tracker.track('InitiateCheckout',{data:lastProduct||undefined});}
  },
  moved(){
   const path=tracker.routePath();
   if(path===previousPath)return;
   previousPath=path;
   checkoutTracked=false;viewed=false;searched=false;contacted=false;leadSent=false;
   tracker.track('PageView');
   tracker.checkout();
   // Em lojas de página única (SPA) o conteúdo do produto aparece um pouco depois da troca de endereço.
   if(typeof setTimeout==='function')setTimeout(()=>{tracker.auto();tracker.observeViews();},800);else{tracker.auto();tracker.observeViews();}
  }
 };
 // Cookies primários da Meta (_fbp/_fbc) quando o site não tem o Pixel no navegador: mesmo formato que o Pixel usa e reaproveita depois.
 if(consent!=='denied'){try{
  const partes=location.hostname.split('.'),sufixoComposto=/^(com|net|org|gov|edu)\.br$|^co\.uk$|^com\.au$/.test(partes.slice(-2).join('.')),host=partes.slice(sufixoComposto?-3:-2).join('.'),domain=/^[\d.]+$|^localhost$/.test(location.hostname)||location.hostname.endsWith('.workers.dev')||location.hostname.endsWith('.pages.dev')?'':';domain=.'+host;
  // Laço em vez de função em const: o empacotador envolveria a função no helper __name, que não existe no /tracker.js servido.
  const click=p.get('fbclid');
  // Clique novo em anúncio atualiza o _fbc (igual ao Pixel da Meta); cookie de clique antigo não fica valendo.
  const currentFbc=tracker.cookie('_fbc');
  const freshFbc=click&&currentFbc.split('.').slice(3).join('.')!==click.slice(0,400)?'fb.1.'+Date.now()+'.'+click.slice(0,400):'';
  for(const [n,v] of [['_fbp',tracker.cookie('_fbp')?'':'fb.1.'+Date.now()+'.'+Math.floor(1e9+Math.random()*9e9)],['_fbc',freshFbc]]){
   if(!v)continue;
   document.cookie=n+'='+v+';path=/;max-age=7776000;SameSite=Lax'+domain;if(!tracker.cookie(n))document.cookie=n+'='+v+';path=/;max-age=7776000;SameSite=Lax';
  }
 }catch{}}
 window.Verdefy=window.Verdefy||{};
 window.Verdefy.getTracking=tracker.getTracking;
 window.Verdefy.track=tracker.track;
 window.Verdefy.identify=tracker.identify;
 window.Verdefy.setConsent=tracker.setConsent;
 window.Verdefy.getConsent=()=>consent;
 // Kit: o checkout envia isto ao servidor da loja junto do pedido (conector verdefy-connector.js).
 window.Verdefy.checkoutData=(data)=>{if(!checkoutTracked){checkoutTracked=true;tracker.track('InitiateCheckout',{data:tracker.clean(data&&Object.keys(data).length?data:lastProduct)});}return Object.assign(tracker.getTracking(),{event_source_url:location.href.slice(0,2000)});};
 previousPath=tracker.routePath();
 tracker.track('PageView');
 tracker.checkout();
 // O script fica no <head>: os dados do produto (JSON-LD/metatags do corpo) só existem depois que a página carrega.
 if(document.readyState==='loading'&&typeof document.addEventListener==='function')document.addEventListener('DOMContentLoaded',()=>{tracker.auto();tracker.observeViews();});else{tracker.auto();tracker.observeViews();}
 if(typeof document.addEventListener==='function'){document.addEventListener('click',tracker.click,true);document.addEventListener('submit',tracker.submit,true);document.addEventListener('change',tracker.field,true);}
 if(typeof history!=='undefined'&&typeof window.addEventListener==='function'){
  for(const method of ['pushState','replaceState']){
   const original=history[method];
   history[method]=function(...args){const result=original.apply(this,args);tracker.moved();return result;};
  }
  window.addEventListener('popstate',tracker.moved);
  if(hashRoutes)window.addEventListener('hashchange',tracker.moved);
 }
 document.dispatchEvent(new CustomEvent('verdefy:ready',{detail:{pixel:config.id}}));
}
