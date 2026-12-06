// Banner de cookies (LGPD) servido pelo recebedor: a loja inclui <script src=".../consent.js?pixel=ID" data-policy="/privacidade"></script>.
// Modo padrão "opt-out": medição segue até o visitante recusar. data-mode="opt-in" bloqueia o Pixel até o aceite.
// Botões com o mesmo destaque (aceitar e recusar), link para a política e opção de mudar depois (Verdefy.openConsent()).
// data-banner="off": o proprietário escolheu não mostrar o aviso sozinho. Sem escolha registrada a medição segue (como opt-out);
// Verdefy.openConsent() continua disponível (ex.: botão "Preferências de cookies" da página de privacidade) e uma recusa feita ali vale.
export function installConsent(config){
 const script=document.currentScript;
 const policy=script?.dataset.policy||'/privacidade',banner=script?.dataset.banner!=='off',mode=banner&&script?.dataset.mode==='opt-in'?'opt-in':'opt-out';
 const KEY='verdefy:consent';
 const read=()=>{try{return localStorage.getItem(KEY)||'';}catch{return '';}};
 const apply=value=>{
  if(window.Verdefy?.setConsent)window.Verdefy.setConsent(value);
  else{try{localStorage.setItem(KEY,value);}catch{}if(typeof window.fbq==='function')window.fbq('consent',value==='granted'?'grant':'revoke');}
 };
 // Antes de qualquer escolha: no modo opt-in o Pixel fica revogado; recusa anterior também revoga.
 const current=read();
 if(typeof window.fbq==='function'&&(current==='denied'||(!current&&mode==='opt-in')))window.fbq('consent','revoke');
 function open(){
  if(document.getElementById('verdefy-consent'))return;
  const box=document.createElement('div');box.id='verdefy-consent';box.setAttribute('role','dialog');box.setAttribute('aria-live','polite');box.setAttribute('aria-label','Preferências de cookies');
  box.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483000;max-width:640px;margin:0 auto;background:#fff;color:#1d2b24;border:1px solid #d5e3da;border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.18);padding:14px 16px;font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif';
  const text=document.createElement('p');text.style.cssText='margin:0 0 10px';
  text.append('Usamos cookies para o site funcionar, medir o resultado dos nossos anúncios e melhorar sua experiência. Você pode aceitar ou recusar os cookies de marketing. ');
  const link=document.createElement('a');link.href=policy;link.textContent='Política de privacidade';link.style.cssText='color:#087f53;font-weight:600';text.append(link);
  const row=document.createElement('div');row.style.cssText='display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap';
  const button=(label,value)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='flex:1 1 140px;min-height:40px;border-radius:10px;border:1px solid #087f53;font:600 14px system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;cursor:pointer;'+(value==='granted'?'background:#087f53;color:#fff':'background:#fff;color:#087f53');b.onclick=()=>{apply(value);box.remove();};return b;};
  row.append(button('Recusar','denied'),button('Aceitar','granted'));
  box.append(text,row);document.body.append(box);
 }
 window.Verdefy=window.Verdefy||{};window.Verdefy.openConsent=open;
 if(!current&&banner){if(document.body)open();else document.addEventListener('DOMContentLoaded',open,{once:true});}
}
