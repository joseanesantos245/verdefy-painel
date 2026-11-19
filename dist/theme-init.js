(()=>{let theme='light';try{const saved=localStorage.getItem('verdefy.theme');theme=saved==='light'?'light':['black','emerald'].includes(saved)?'black':'light';if(saved==='emerald')localStorage.setItem('verdefy.theme',theme);}catch{}document.documentElement.dataset.theme=theme;})();

// Independent escape hatch: even a failed application/loader script cannot lock the page.
document.documentElement.classList.add('app-booting');
setTimeout(()=>{document.documentElement.classList.remove('app-booting');document.getElementById('boot-loader')?.remove();},15000);
