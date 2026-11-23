// Marca células sem resultado (zero ou traço) para exibi-las apagadas. Somente aparência.
const EMPTY=/^(?:—|-|0|0,00|0,00%|R\$\s?0,00|US\$\s?0,00)$/;
function mark(root){for(const td of root.querySelectorAll('.explorer-data td')){const text=td.textContent.replace(/ /g,' ').trim();td.classList.toggle('is-empty',!td.querySelector('button,input')&&EMPTY.test(text));}}
let queued=false;
const schedule=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;mark(document);});};
new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true,characterData:true});
schedule();
