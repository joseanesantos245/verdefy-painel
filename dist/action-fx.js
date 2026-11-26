// Botões de copiar, baixar e exportar: verdes e com animação de confirmação em todo o painel.
const SEL='.fx-copy,.fx-download,#export,#integration-test-copy,#copy-credential,#copy-facebook-utms,#copy-utm-tracker,#utm-copy,#utm-export,#report-csv';
const isCopy=b=>b.matches('.fx-copy,[id*="copy"]');
document.addEventListener('click',e=>{
 const b=e.target.closest(SEL);if(!b||b.disabled)return;
 if(b.dataset.fxLabel==null)b.dataset.fxLabel=b.textContent;
 clearTimeout(b._fx);b.classList.remove('fx-done');void b.offsetWidth;b.classList.add('fx-done');
 // Depois do clique original (cópia/download), troca o texto e volta ao normal.
 setTimeout(()=>{if(b.classList.contains('fx-done'))b.textContent=isCopy(b)?'Copiado ✓':'Baixado ✓';});
 b._fx=setTimeout(()=>{b.classList.remove('fx-done');if(b.dataset.fxLabel!=null){b.textContent=b.dataset.fxLabel;delete b.dataset.fxLabel;}},1700);
});
