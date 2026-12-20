export function installTracker(config){
 const allowedOrigins=(config.origins||[config.origin]).filter(Boolean);if(allowedOrigins.length&&!allowedOrigins.includes(location.origin))return;
 const keys=['utm_id','utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid','gclid','ttclid'];
 const storage='verdefy:'+config.id;let saved={};try{saved=JSON.parse(localStorage.getItem(storage)||'{}');}catch{}
 const p=new URLSearchParams(location.search);if(keys.some(k=>p.has(k))){saved={at:Date.now()};for(const k of keys)if(p.get(k))saved[k]=p.get(k).slice(0,500);try{localStorage.setItem(storage,JSON.stringify(saved));}catch{}}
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
 let pageCheckout=false;try{const own=document.currentScript||document.querySelector('script[src*="pixel='+config.id+'"]');pageCheckout=own?.getAttribute?.('data-initiate-checkout')==='page';}catch{}
 // Eventos padrão da Meta aceitos pelo rastreador. AddPaymentInfo (Pix gerado) e Purchase (pago) saem só do servidor, a partir do pedido confirmado.
 const events=['PageView','ViewContent','AddToCart','InitiateCheckout','Search','Lead','Contact','CompleteRegistration','AddToWishlist'];
 // Um de cada por página (ViewContent, Search, Contact, Lead); AddToCart aceita repetição, com intervalo mínimo entre cliques.
 let viewed=false,searched=false,contacted=false,leadSent=false,lastCart=0;
 // ID anônimo do navegador (sem dado pessoal), enviado à Meta como external_id cifrado (SHA-256) para ligar visita, carrinho, Pix e compra da mesma pessoa.
 let visitor='';if(consent!=='denied'){try{visitor=localStorage.getItem('verdefy:visitor')||'';if(!/^[-a-f0-9]{36}$/.test(visitor)){visitor=crypto.randomUUID();localStorage.setItem('verdefy:visitor',visitor);}}catch{visitor='';}}
 const tracker={
  // Sem funções em const: o empacotador do Worker envolveria no helper __name, que não existe no navegador.
  onCheckout(){
   return /(^|\/)(pagamento(?:-[\w-]+)?|(?:whitepage-)?checkout|finalizar(?:-compra)?)(\/|$|\.)/.test(location.pathname)||location.pathname==='/tl/cep';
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
   return Object.assign(Object.fromEntries(keys.filter(k=>saved[k]&&(marketing||!['fbclid','gclid','ttclid'].includes(k))).map(k=>[k,saved[k]])),{verdefy_pixel:config.id,consent:consent||'unset',fbp:marketing?tracker.cookie('_fbp'):'',fbc:marketing?(tracker.cookie('_fbc')||(saved.fbclid?'fb.1.'+saved.at+'.'+saved.fbclid:'')):''},marketing&&visitor?{visitor_id:visitor}:{});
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
   if(!info.content_type&&/(^|\/)(produtos?|products?|p|item)\/[^/]+/i.test(location.pathname))info.content_type='product';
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
   return out;
  },
  track(type,options={}){
   if(!events.includes(type))return;
   const tracking=tracker.getTracking();
   // eventId pode ser o mesmo do fbq do navegador ({eventID}) para a Meta deduplicar navegador e servidor.
   const eventId=typeof options.eventId==='string'&&/^[-a-f0-9]{36}$/.test(options.eventId)?options.eventId:crypto.randomUUID();
   const data=tracker.clean(options.data);
   const fbq=typeof window.fbq==='function';
   if(type==='InitiateCheckout')checkoutTracked=true;
   // Visita (e início de checkout em página marcada com data-initiate-checkout="page"): com o Pixel da Meta no navegador (fbq) e sem eventId compartilhado, o navegador já envia e o servidor não repete.
   let browserPixel=fbq&&!options.eventId;
   // Demais eventos (início de checkout incluído): o Verdefy dispara também no fbq da página, com o mesmo eventID, e o servidor envia junto (a Meta deduplica pelo ID).
   if(!(type==='PageView'||(type==='InitiateCheckout'&&pageCheckout))){browserPixel=false;if(fbq&&!options.eventId&&consent!=='denied'){try{window.fbq('track',type,data,{eventID:eventId});}catch{}}}
   const event={...(testId?{testId}:{}),pixel:config.id,eventId,consent:tracking.consent,type,path:location.pathname.slice(0,300),tracking,fbp:tracking.fbp,fbc:tracking.fbc,browserPixel,...(Object.keys(data).length?{data}:{}),...(tracking.visitor_id?{visitorId:tracking.visitor_id}:{})};
   fetch(config.receiver+'/v1/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(event),keepalive:true,credentials:'omit'}).catch(()=>{});
   return eventId;
  },
  // Detecção automática na página atual: Ver conteúdo (produto) e Pesquisa (?q=, ?s=, ?busca=).
  auto(){
   if(!viewed&&!tracker.onCheckout()){const info=tracker.product();if(info){viewed=true;tracker.track('ViewContent',{data:info});}}
   if(!searched){const q=new URLSearchParams(location.search);const term=['q','s','search','busca','termo'].map(k=>q.get(k)).find(v=>v&&v.trim());if(term){searched=true;tracker.track('Search',{data:{search_string:term}});}}
  },
  // Cliques: WhatsApp/telefone/e-mail = Contato; botões de comprar ou adicionar ao carrinho = Adicionar ao carrinho (fora do checkout).
  click(e){
   try{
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
    tracker.track('AddToCart',{data:Object.assign(tracker.product()||{},{content_type:'product'})});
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
   if(typeof window.fbq==='function')window.fbq('consent',value==='granted'?'grant':'revoke');
   document.dispatchEvent(new CustomEvent('verdefy:consent',{detail:{consent:value}}));
  },
  checkout(){
   if(checkoutTracked)return;
   if(tracker.onCheckout()){checkoutTracked=true;tracker.track('InitiateCheckout');}
  },
  moved(){
   if(location.pathname===previousPath)return;
   previousPath=location.pathname;
   checkoutTracked=false;viewed=false;searched=false;contacted=false;leadSent=false;
   tracker.track('PageView');
   tracker.checkout();
   // Em lojas de página única (SPA) o conteúdo do produto aparece um pouco depois da troca de endereço.
   if(typeof setTimeout==='function')setTimeout(tracker.auto,800);else tracker.auto();
  }
 };
 // Cookies primários da Meta (_fbp/_fbc) quando o site não tem o Pixel no navegador: mesmo formato que o Pixel usa e reaproveita depois.
 if(consent!=='denied'){try{
  const host=location.hostname.split('.').slice(-2).join('.'),domain=/^[\d.]+$|^localhost$/.test(location.hostname)||location.hostname.endsWith('.workers.dev')||location.hostname.endsWith('.pages.dev')?'':';domain=.'+host;
  // Laço em vez de função em const: o empacotador envolveria a função no helper __name, que não existe no /tracker.js servido.
  const click=p.get('fbclid');
  for(const [n,v] of [['_fbp',tracker.cookie('_fbp')?'':'fb.1.'+Date.now()+'.'+Math.floor(1e9+Math.random()*9e9)],['_fbc',click&&!tracker.cookie('_fbc')?'fb.1.'+Date.now()+'.'+click.slice(0,400):'']]){
   if(!v)continue;
   document.cookie=n+'='+v+';path=/;max-age=7776000;SameSite=Lax'+domain;if(!tracker.cookie(n))document.cookie=n+'='+v+';path=/;max-age=7776000;SameSite=Lax';
  }
 }catch{}}
 window.Verdefy=window.Verdefy||{};
 window.Verdefy.getTracking=tracker.getTracking;
 window.Verdefy.track=tracker.track;
 window.Verdefy.setConsent=tracker.setConsent;
 window.Verdefy.getConsent=()=>consent;
 // Kit: o checkout envia isto ao servidor da loja junto do pedido (conector verdefy-connector.js).
 window.Verdefy.checkoutData=()=>{if(!checkoutTracked){checkoutTracked=true;tracker.track('InitiateCheckout');}return Object.assign(tracker.getTracking(),{event_source_url:location.href.slice(0,2000)});};
 tracker.track('PageView');
 tracker.checkout();
 // O script fica no <head>: os dados do produto (JSON-LD/metatags do corpo) só existem depois que a página carrega.
 if(document.readyState==='loading'&&typeof document.addEventListener==='function')document.addEventListener('DOMContentLoaded',tracker.auto);else tracker.auto();
 if(typeof document.addEventListener==='function'){document.addEventListener('click',tracker.click,true);document.addEventListener('submit',tracker.submit,true);}
 if(typeof history!=='undefined'&&typeof window.addEventListener==='function'){
  for(const method of ['pushState','replaceState']){
   const original=history[method];
   history[method]=function(...args){const result=original.apply(this,args);tracker.moved();return result;};
  }
  window.addEventListener('popstate',tracker.moved);
 }
 document.dispatchEvent(new CustomEvent('verdefy:ready',{detail:{pixel:config.id}}));
}
