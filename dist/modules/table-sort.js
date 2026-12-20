import {attachColumnResize} from './table-resize.js?v=touch3';
const states=new Map(),collator=new Intl.Collator('pt-BR',{numeric:true,sensitivity:'base'});
const missing=v=>v==null||typeof v==='number'&&!Number.isFinite(v);
export function sortedIndexes(values,direction='asc'){
 return values.map((value,index)=>({value,index})).sort((a,b)=>{
  if(missing(a.value)||missing(b.value))return missing(a.value)===missing(b.value)?a.index-b.index:missing(a.value)?1:-1;
  const comparison=typeof a.value==='number'&&typeof b.value==='number'?a.value-b.value:collator.compare(String(a.value),String(b.value));
  return comparison?(direction==='desc'?-comparison:comparison):a.index-b.index;
 }).map(x=>x.index);
}
// Ordena apenas as linhas carregadas. Nenhum pedido ou anuncio e alterado.
export function attachTableSort(table,{key,rows,columns}){
 if(!table?.tBodies[0])return;const body=table.tBodies[0],elements=Array.from(body.rows);if(elements.length!==rows.length)return;
 const headers=Array.from(table.tHead?.rows[0]?.cells||[]),buttons=[];
 columns.forEach((get,index)=>{if(!get||!headers[index])return;const th=headers[index],label=th.textContent.trim(),button=document.createElement('button');button.type='button';button.className='table-sort';button.append(document.createTextNode(label));const arrow=document.createElement('span');arrow.className='sort-arrow';arrow.setAttribute('aria-hidden','true');button.append(arrow);th.replaceChildren(button);buttons.push({index,th,button,arrow,label});
  button.onclick=()=>{const prior=states.get(key);states.set(key,{index,id:th.dataset.columnId,direction:(prior?.id?prior.id===th.dataset.columnId:prior?.index===index)&&prior?.direction==='asc'?'desc':'asc'});apply();};
 });
 function apply(){const prior=states.get(key),state=prior?.id?{...prior,index:headers.findIndex(h=>h.dataset.columnId===prior.id)}:prior;for(const h of buttons){const active=state?.index===h.index;h.th.setAttribute('aria-sort',active?(state.direction==='asc'?'ascending':'descending'):'none');h.arrow.textContent=active?(state.direction==='asc'?'⌃':'⌄'):'↕';h.button.classList.toggle('is-sorted',active);h.button.setAttribute('aria-label','Ordenar '+h.label+' em ordem '+(active&&state.direction==='asc'?'decrescente':'crescente'));h.button.title='Ordenar por '+h.label;}
  if(!state||!columns[state.index])return;const values=rows.map(columns[state.index]);body.append(...sortedIndexes(values,state.direction).map(i=>elements[i]));
 }
 apply();attachColumnResize(table,key);
}
