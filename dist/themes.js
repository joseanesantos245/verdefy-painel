import './dashboard-layout.js?v=harmony9';
function initThemes(){
 const box=document.querySelector('.account-box');if(!box)return;
 const wrap=document.createElement('div');wrap.className='theme-picker';
 const toggle=document.createElement('button');toggle.type='button';toggle.className='theme-button secondary';
 const paint=()=>{const light=document.documentElement.dataset.theme==='light';toggle.title='Aparência: '+(light?'Claro':'Escuro')+' (clique para mudar)';toggle.setAttribute('aria-label','Aparência atual: '+(light?'Claro':'Escuro')+'. Clique para mudar para '+(light?'Escuro':'Claro'));toggle.setAttribute('aria-pressed',String(!light));toggle.innerHTML=light?'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5 19 19 M5 19l1.5-1.5 M17.5 6.5 19 5"/></svg>':'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20.5 14A8.5 8.5 0 0 1 10 3.5 8.5 8.5 0 1 0 20.5 14Z"/></svg>';const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=light?'#103c2a':'#080a09';};
 paint();
 toggle.onclick=()=>{const next=document.documentElement.dataset.theme==='light'?'black':'light';document.documentElement.dataset.theme=next;try{localStorage.setItem('verdefy.theme',next);}catch{}paint();};
 wrap.append(toggle);box.insertBefore(wrap,box.querySelector('.profile-wrap')||box.lastElementChild);
 window.addEventListener('storage',e=>{if(e.key==='verdefy.theme'){document.documentElement.dataset.theme=e.newValue==='light'?'light':['black','emerald'].includes(e.newValue)?'black':'light';paint();}});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initThemes);else initThemes();
