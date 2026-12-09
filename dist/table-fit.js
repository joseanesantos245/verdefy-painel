// A caixa da tabela de campanhas termina no pé da tela: assim que a tela abre, a linha "Total" (fixa no rodapé
// da tabela) e a barra de rolagem lateral já ficam à vista, sem rolar a página. As linhas rolam dentro da caixa.
const BOXES=['#explorer-table','#campaign-list .table-wrap'];
const MIN=280,GAP=12;
let queued=false;
function fit(){
 queued=false;
 for(const sel of BOXES){
  const box=document.querySelector(sel);if(!box||!box.offsetParent)continue;
  const tab=document.querySelector('.mobile-tabbar'),under=tab&&tab.offsetParent?tab.getBoundingClientRect().height:0;
  const top=box.getBoundingClientRect().top+scrollY,room=Math.floor(innerHeight-top-under-GAP);
  // Sem espaço útil (muita coisa acima da tabela, como no celular), vale a altura padrão do CSS.
  const value=room>=MIN?room+'px':'';
  if(box.style.maxHeight!==value)box.style.maxHeight=value;
 }
}
function queue(){if(queued)return;queued=true;requestAnimationFrame(fit);}
addEventListener('resize',queue);
new MutationObserver(muts=>{if(muts.some(m=>!(m.type==='attributes'&&m.attributeName==='style')))queue();}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class']});
queue();
