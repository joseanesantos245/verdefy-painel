// Consentimento de cookies servido pelo recebedor (/consent.js e junto do rastreador em /verdefy.js).
// Decisão do proprietário (08/12/2026): nenhum aviso de cookies aparece no site. Sem escolha registrada
// a medição segue normal (consent "unset"); uma recusa já gravada em localStorage["verdefy:consent"] continua valendo.
// data-banner e data-policy na tag são aceitos e ignorados. openConsent fica como função vazia para não quebrar lojas que a chamam.
export function installConsent(config){
 const KEY='verdefy:consent';
 const read=()=>{try{return localStorage.getItem(KEY)||'';}catch{return '';}};
 if(typeof window.fbq==='function'&&read()==='denied')window.fbq('consent','revoke');
 window.Verdefy=window.Verdefy||{};
 window.Verdefy.openConsent=()=>read();
}
