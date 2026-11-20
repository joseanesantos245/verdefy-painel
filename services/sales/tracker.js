export function installTracker(config){
 if(!(config.origins||[config.origin]).includes(location.origin))return;
 const keys=['utm_id','utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid','gclid','ttclid'];
 const storage='verdefy:'+config.id;let saved={};try{saved=JSON.parse(localStorage.getItem(storage)||'{}');}catch{}
 const p=new URLSearchParams(location.search);if(keys.some(k=>p.has(k))){saved={at:Date.now()};for(const k of keys)if(p.get(k))saved[k]=p.get(k).slice(0,500);try{localStorage.setItem(storage,JSON.stringify(saved));}catch{}}
 if(!saved.at||Date.now()-saved.at>30*86400000)saved={};
 let testId=p.get('verdefy_test')||null;try{const k='verdefy-test:'+config.id;if(testId&&/^[-a-f0-9]{36}$/.test(testId))sessionStorage.setItem(k,JSON.stringify({id:testId,until:Date.now()+1800000}));else if(!testId){const prior=JSON.parse(sessionStorage.getItem(k)||'null');if(prior?.until>Date.now())testId=prior.id;}}catch{}
 const cookie=name=>{try{return decodeURIComponent(document.cookie.split(';').map(v=>v.trim()).find(v=>v.startsWith(name+'='))?.slice(name.length+1)||'').slice(0,300);}catch{return '';}};
 const getTracking=()=>Object.assign(Object.fromEntries(keys.filter(k=>saved[k]).map(k=>[k,saved[k]])),{verdefy_pixel:config.id,fbp:cookie('_fbp'),fbc:cookie('_fbc')||(saved.fbclid?'fb.1.'+saved.at+'.'+saved.fbclid:'')});
 window.Verdefy=window.Verdefy||{};window.Verdefy.getTracking=getTracking;
 // O checkout deve persistir getTracking() junto ao pedido.
 const track=type=>{if(!['PageView','InitiateCheckout'].includes(type))return;const tracking=getTracking();const event={...(testId?{testId}:{}),pixel:config.id,eventId:crypto.randomUUID(),type,path:location.pathname.slice(0,300),tracking,fbp:tracking.fbp,fbc:tracking.fbc};fetch(config.receiver+'/v1/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(event),keepalive:true,credentials:'omit'}).catch(()=>{});};
 window.Verdefy.track=track;track('PageView');let previousPath=location.pathname;const checkout=()=>{if(/(^|\/)(pagamento(?:-[\w-]+)?|checkout)(\/|$|\.)/.test(location.pathname))track('InitiateCheckout');};checkout();
 if(typeof history!=='undefined'&&typeof window.addEventListener==='function'){const moved=()=>{if(location.pathname===previousPath)return;previousPath=location.pathname;track('PageView');checkout();};for(const method of ['pushState','replaceState']){const original=history[method];history[method]=function(...args){const result=original.apply(this,args);moved();return result;};}window.addEventListener('popstate',moved);}
 document.dispatchEvent(new CustomEvent('verdefy:ready',{detail:{pixel:config.id}}));
}
