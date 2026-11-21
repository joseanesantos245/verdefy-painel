export function installTracker(config){
 if(!(config.origins||[config.origin]).includes(location.origin))return;
 const keys=['utm_id','utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid','gclid','ttclid'];
 const storage='verdefy:'+config.id;let saved={};try{saved=JSON.parse(localStorage.getItem(storage)||'{}');}catch{}
 const p=new URLSearchParams(location.search);if(keys.some(k=>p.has(k))){saved={at:Date.now()};for(const k of keys)if(p.get(k))saved[k]=p.get(k).slice(0,500);try{localStorage.setItem(storage,JSON.stringify(saved));}catch{}}
 if(!saved.at||Date.now()-saved.at>30*86400000)saved={};
 let testId=p.get('verdefy_test')||null;try{const k='verdefy-test:'+config.id;if(testId&&/^[-a-f0-9]{36}$/.test(testId))sessionStorage.setItem(k,JSON.stringify({id:testId,until:Date.now()+1800000}));else if(!testId){const prior=JSON.parse(sessionStorage.getItem(k)||'null');if(prior?.until>Date.now())testId=prior.id;}}catch{}
 // O Worker serializa esta função para o navegador. Métodos de objeto não capturam helpers do bundle.
 let previousPath=location.pathname;
 const tracker={
  cookie(name){
   try{return decodeURIComponent(document.cookie.split(';').map(v=>v.trim()).find(v=>v.startsWith(name+'='))?.slice(name.length+1)||'').slice(0,300);}catch{return '';}
  },
  getTracking(){
   return Object.assign(Object.fromEntries(keys.filter(k=>saved[k]).map(k=>[k,saved[k]])),{verdefy_pixel:config.id,fbp:tracker.cookie('_fbp'),fbc:tracker.cookie('_fbc')||(saved.fbclid?'fb.1.'+saved.at+'.'+saved.fbclid:'')});
  },
  track(type){
   if(!['PageView','InitiateCheckout'].includes(type))return;
   const tracking=tracker.getTracking();
   const event={...(testId?{testId}:{}),pixel:config.id,eventId:crypto.randomUUID(),type,path:location.pathname.slice(0,300),tracking,fbp:tracking.fbp,fbc:tracking.fbc};
   fetch(config.receiver+'/v1/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(event),keepalive:true,credentials:'omit'}).catch(()=>{});
  },
  checkout(){
   if(/(^|\/)(pagamento(?:-[\w-]+)?|(?:whitepage-)?checkout)(\/|$|\.)/.test(location.pathname)||location.pathname==='/tl/cep')tracker.track('InitiateCheckout');
  },
  moved(){
   if(location.pathname===previousPath)return;
   previousPath=location.pathname;
   tracker.track('PageView');
   tracker.checkout();
  }
 };
 window.Verdefy=window.Verdefy||{};
 window.Verdefy.getTracking=tracker.getTracking;
 window.Verdefy.track=tracker.track;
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
