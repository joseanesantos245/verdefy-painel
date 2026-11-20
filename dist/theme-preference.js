// These server-rendered pages have no dashboard loader or boot-ready event.
(()=>{let theme='light';try{const saved=localStorage.getItem('verdefy.theme');theme=saved==='light'?'light':['black','emerald'].includes(saved)?'black':'light';}catch{}document.documentElement.dataset.theme=theme;})();
