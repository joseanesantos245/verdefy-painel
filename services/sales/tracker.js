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
 const tracker={
  cookie(name){
   try{return decodeURIComponent(document.cookie.split(';').map(v=>v.trim()).find(v=>v.startsWith(name+'='))?.slice(name.length+1)||'').slice(0,300);}catch{return '';}
  },
  getTracking(){
   const marketing=consent!=='denied';
   return Object.assign(Object.fromEntries(keys.filter(k=>saved[k]&&(marketing||!['fbclid','gclid','ttclid'].includes(k))).map(k=>[k,saved[k]])),{verdefy_pixel:config.id,consent:consent||'unset',fbp:marketing?tracker.cookie('_fbp'):'',fbc:marketing?(tracker.cookie('_fbc')||(saved.fbclid?'fb.1.'+saved.at+'.'+saved.fbclid:'')):''});
  },
  track(type,options={}){
   if(!['PageView','InitiateCheckout'].includes(type))return;
   const tracking=tracker.getTracking();
   // eventId pode ser o mesmo do fbq do navegador ({eventID}) para a Meta deduplicar navegador e servidor.
   const eventId=typeof options.eventId==='string'&&/^[-a-f0-9]{36}$/.test(options.eventId)?options.eventId:crypto.randomUUID();
   // Com o Pixel da Meta no navegador (fbq) e sem eventId compartilhado, o navegador já envia este evento: o servidor não repete.
   const browserPixel=typeof window.fbq==='function'&&!options.eventId;
   const event={...(testId?{testId}:{}),pixel:config.id,eventId,consent:tracking.consent,type,path:location.pathname.slice(0,300),tracking,fbp:tracking.fbp,fbc:tracking.fbc,browserPixel};
   fetch(config.receiver+'/v1/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(event),keepalive:true,credentials:'omit'}).catch(()=>{});
   return eventId;
  },
  setConsent(value){
   if(!['granted','denied'].includes(value))return;
   consent=value;try{localStorage.setItem('verdefy:consent',value);}catch{}
   if(typeof window.fbq==='function')window.fbq('consent',value==='granted'?'grant':'revoke');
   document.dispatchEvent(new CustomEvent('verdefy:consent',{detail:{consent:value}}));
  },
  checkout(){
   if(checkoutTracked)return;
   if(/(^|\/)(pagamento(?:-[\w-]+)?|(?:whitepage-)?checkout|finalizar(?:-compra)?)(\/|$|\.)/.test(location.pathname)||location.pathname==='/tl/cep'){checkoutTracked=true;tracker.track('InitiateCheckout');}
  },
  moved(){
   if(location.pathname===previousPath)return;
   previousPath=location.pathname;
   checkoutTracked=false;
   tracker.track('PageView');
   tracker.checkout();
  }
 };
 // Cookies primários da Meta (_fbp/_fbc) quando o site não tem o Pixel no navegador: mesmo formato que o Pixel usa e reaproveita depois.
 if(consent!=='denied'){try{
  const host=location.hostname.split('.').slice(-2).join('.'),domain=/^[\d.]+$|^localhost$/.test(location.hostname)||location.hostname.endsWith('.workers.dev')||location.hostname.endsWith('.pages.dev')?'':';domain=.'+host;
  const set=(n,v)=>{document.cookie=n+'='+v+';path=/;max-age=7776000;SameSite=Lax'+domain;if(!tracker.cookie(n))document.cookie=n+'='+v+';path=/;max-age=7776000;SameSite=Lax';};
  if(!tracker.cookie('_fbp'))set('_fbp','fb.1.'+Date.now()+'.'+Math.floor(1e9+Math.random()*9e9));
  const click=p.get('fbclid');if(click&&!tracker.cookie('_fbc'))set('_fbc','fb.1.'+Date.now()+'.'+click.slice(0,400));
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
 if(typeof history!=='undefined'&&typeof window.addEventListener==='function'){
  for(const method of ['pushState','replaceState']){
   const original=history[method];
   history[method]=function(...args){const result=original.apply(this,args);tracker.moved();return result;};
  }
  window.addEventListener('popstate',tracker.moved);
 }
 document.dispatchEvent(new CustomEvent('verdefy:ready',{detail:{pixel:config.id}}));
}
