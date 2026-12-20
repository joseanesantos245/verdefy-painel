import {definitions,defaultColumns,selectedColumns,storeColumns} from './modules/column-preferences.js?v=fit1';
import {metricValues,formatMetric,statusLabels} from './modules/column-metrics.js?v=fit1';
import {attachCampaignScrollbar,attachColumnReorder} from './modules/campaign-table-interaction.js';
import {attachTableSort} from './modules/table-sort.js?v=touch3';
import {metricTotals} from './modules/column-totals.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
const normal=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function configureMetricTable(table,{scope,rows,baseIds,report={},onReorder,totals}){
 if(!table?.tHead||!table.tBodies[0]||table.tBodies[0].rows.length!==rows.length)return;
 const defs=definitions(scope),map=new Map(defs.map(d=>[d.id,d])),chosenIds=[...(baseIds[0]==='__select'?['__select']:[]),...selectedColumns(scope)];
 // Veiculação vira um ponto colorido antes do nome (sem coluna própria), no celular e no computador.
 // Celular: além disso o nome vem logo depois da caixinha. Só muda a exibição; a ordem salva continua a mesma.
 const dotted=scope!=='accounts'&&chosenIds.includes('name'),compact=dotted&&matchMedia('(max-width:760px)').matches;
 const ids=compact?[...chosenIds.filter(id=>id==='__select'),'name',...chosenIds.filter(id=>!['__select','name','delivery'].includes(id))]:dotted?chosenIds.filter(id=>id!=='delivery'):chosenIds;
 const tr=table.tHead.rows[0],original=[...table.tBodies[0].rows].map(r=>new Map([...r.cells].map((c,i)=>[baseIds[i],c]))),values=rows.map(r=>metricValues(r,r.metricReport||report));
 tr.replaceChildren(...ids.map(id=>{const d=map.get(id),th=el('th',d?.label||'');th.dataset.columnId=id;th.dataset.preferredWidth=String(id==='name'?260:id==='__select'?48:id==='status'?100:id==='delivery'?130:id==='budget'?175:d?.type==='date'?165:d?.type==='text'?180:125);th.title=d?.note||'';if(id==='__select'){const prior=table.querySelector('#bulk-all');if(prior)th.append(prior);}return th;}));
 // The select-all control belongs to the old header, so recreate it when needed.
 if(ids[0]==='__select'&&!tr.cells[0].firstChild){const input=el('input');input.type='checkbox';input.id='bulk-all';input.setAttribute('aria-label','Selecionar itens visíveis');input.checked=rows.length>0&&original.every(c=>c.get('__select')?.querySelector('input')?.checked);tr.cells[0].append(input);}
 for(const [index,row]of [...table.tBodies[0].rows].entries())row.replaceChildren(...ids.map(id=>{
  if(id==='name'&&dotted&&original[index].has(id)){const td=original[index].get(id);td.querySelector('.delivery-dot')?.remove();td.prepend(deliveryDot(rows[index]));td.classList.add('name-with-dot');return td;}
  if(['name','status','budget','__select','open','accountStatus'].includes(id)&&original[index].has(id))return original[index].get(id);
  if(id==='delivery')return deliveryCell(rows[index]);
  return metricCell(map,id,values[index][id]);
 }));
 for(const [index,row]of [...table.tBodies[0].rows].entries())row.classList.toggle('row-idle',!(Number(values[index]?.spend)>0));
 for(const cell of table.tFoot?.querySelectorAll('[colspan]')||[])cell.colSpan=ids.length;
 if(scope!=='accounts'){table._totals={ids,map,rows,values,scope,pick:totals};updateTotals(table);}
 if(scope!=='accounts')stickLeft(table,ids);
 const lookup=new Map(rows.map((r,i)=>[r,values[i]]));attachTableSort(table,{key:scope==='meta-report'?'campaign-report':'explorer-'+scope,rows,columns:ids.map(id=>['__select','open'].includes(id)?null:r=>lookup.get(r)[id])});
 if(scope!=='accounts'&&onReorder&&!compact){
  attachCampaignScrollbar(table);
  attachColumnReorder(tr,ids.filter(id=>id!=='__select'),scope,(columnScope,order)=>{
   const viewport=table.closest('.table-wrap');
   const position=viewport.scrollLeft;
   const tableContainer=viewport.parentElement.parentElement;
   // A coluna Veiculação não aparece (virou ponto); continua salva logo antes do nome.
   if(chosenIds.includes('delivery')&&!order.includes('delivery')){const at=order.indexOf('name');order=[...order];order.splice(at<0?order.length:at,0,'delivery');}
   storeColumns(columnScope,order);
   onReorder();
   const current=viewport.isConnected?viewport:tableContainer?.querySelector('.table-wrap');
   if(current)current.scrollLeft=position;
  });
 }
}
// Colunas fixas à esquerda, como no Gerenciador de Anúncios (pedido do proprietário, 19/12/2026):
// caixinha, Status, Veiculação e Campanha/Nome ficam paradas enquanto as métricas rolam. Vale para o bloco inicial dessas colunas.
const STICKY=new Set(['__select','status','delivery','name']);
export function stickLeft(table,ids){
 table._stickyObs?.disconnect();table._stickyIds=ids;
 const count=ids.findIndex(id=>!STICKY.has(id)),n=count<0?ids.length:count;
 const rows=[...table.querySelectorAll('tr')].filter(r=>r.cells.length===ids.length);
 for(const r of rows)for(const c of r.cells){c.classList.remove('col-sticky','col-sticky-last');c.style.left='';}
 if(!n)return;
 const head=table.tHead?.rows[0];if(!head)return;
 const place=()=>{let left=0;const offsets=[];for(let i=0;i<n;i++){offsets.push(left);left+=head.cells[i].getBoundingClientRect().width;}
  for(const r of rows)for(let i=0;i<n;i++){const c=r.cells[i];if(!c)continue;c.classList.add('col-sticky');c.classList.toggle('col-sticky-last',i===n-1);c.style.left=offsets[i]+'px';}};
 place();
 if(typeof ResizeObserver==='function'){const obs=new ResizeObserver(()=>place());for(let i=0;i<n;i++)obs.observe(head.cells[i]);table._stickyObs=obs;}
}
// Troca a célula Veiculação de uma linha sem recarregar a tabela (usada pela chave instantânea).
export function refreshDelivery(tr,row){const old=tr?.querySelector('td[data-column-id="delivery"]');if(old)old.replaceWith(deliveryCell(row));tr?.querySelector('.delivery-dot')?.replaceWith(deliveryDot(row));}
// Pílula de veiculação: verde = Ativo, vermelho = Desativado (pausado no item ou no pai), âmbar = outros estados da Meta.
const DELIVERY_OFF=['PAUSED','CAMPAIGN_PAUSED','ADSET_PAUSED','ARCHIVED','DELETED'];
function deliveryDot(row){const state=row.effective_status||row.status||'',label=state==='ACTIVE'?'Ativo':DELIVERY_OFF.includes(state)?'Desativado':(statusLabels[state]||state||'—'),dot=el('span',null,'delivery-dot '+(state==='ACTIVE'?'is-on':DELIVERY_OFF.includes(state)?'is-off':'is-warn'));dot.title=label;dot.setAttribute('role','img');dot.setAttribute('aria-label','Veiculação: '+label);return dot;}
export function deliveryCell(row){
 const state=row.effective_status||row.status||'',td=el('td'),pill=el('span',null,'delivery-pill '+(state==='ACTIVE'?'is-on':DELIVERY_OFF.includes(state)?'is-off':'is-warn'));
 td.dataset.columnId='delivery';const label=state==='ACTIVE'?'Ativo':DELIVERY_OFF.includes(state)?'Desativado':(statusLabels[state]||state||'—');
 pill.append(el('i'),el('span',label));pill.querySelector('i').setAttribute('aria-hidden','true');td.title=state==='ACTIVE'?'Veiculando':(statusLabels[state]||state||'Estado indisponível');td.append(pill);return td;
}
function metricCell(map,id,value,tag='td'){
 const d=map.get(id),td=el(tag,formatMetric(id,value));td.dataset.columnId=id;
 td.title=value==null?(d?.note||'Dado indisponível.'):d?.type==='date'?new Date(value).toLocaleString('pt-BR')+(d.note?' · '+d.note:''):(d?.note||'');
 if(['profit','margin'].includes(id)&&value!=null&&value!==0)td.className=value>0?'positive':'negative';if(id==='roi'&&value!=null&&value!==1)td.className=value>1?'positive':'negative';if(['roas','roasMeta'].includes(id)&&value!=null&&value!==1)td.className=value>1?'positive':'negative';return td;
}
// Recalcula a linha Total sem redesenhar a tabela. totals(rows) → {rows, label?, note?} escolhe quais linhas somar
// (Meta Ads: só as selecionadas; sem seleção, só as ativas). Sem totals, soma as linhas visíveis.
export function updateTotals(table){
 const t=table?._totals;if(!t)return;
 const pick=t.pick?.(t.rows),chosen=pick?new Set(pick.rows):null,values=chosen?t.values.filter((v,i)=>chosen.has(t.rows[i])):t.values;
 addTotalsRow(table,t.ids,t.map,values,t.scope,pick);
 if(table._stickyIds)stickLeft(table,table._stickyIds);
}
// Linha de totais fixa no rodapé: soma das linhas visíveis (filtro, busca ou "só selecionadas").
function addTotalsRow(table,ids,map,values,scope,pick){
 table.querySelector('tr.totals-row')?.remove();if(!values.length&&!pick)return;
 const totals=metricTotals(values),noun=scope==='adsets'?'conjunto':scope==='ads'?'anúncio':'campanha',tr=el('tr',null,'totals-row');
 tr.append(...ids.map(id=>{
  if(id==='__select'||id==='status'||id==='delivery')return el('td','');
  if(id==='name'){const td=el('td');td.append(el('strong','Total'),el('small',values.length+' '+noun+(values.length===1?'':'s')+(pick?.label?' '+pick.label(values.length):'')));td.dataset.columnId=id;if(pick?.note)td.title=pick.note;return td;}
  if(!(id in totals)){const td=el('td','—');td.dataset.columnId=id;td.title='Não somável entre linhas.';return td;}
  const td=metricCell(map,id,values.length?totals[id]:null);td.title=(map.get(id)?.label||'')+(pick?.note?' · '+pick.note:' somado das linhas visíveis')+(['money','number'].includes(map.get(id)?.type)?'.':', recalculado a partir das somas.');return td;
 }));
 (table.tFoot||table.createTFoot()).prepend(tr);
}
export function openColumnEditor(scope,onSave){
 document.getElementById('column-editor')?.remove();const defs=definitions(scope),map=new Map(defs.map(c=>[c.id,c]));let draft=selectedColumns(scope).slice(),dragging=null;
 const dialog=el('dialog',null,'column-editor');dialog.id='column-editor';dialog.setAttribute('aria-labelledby','column-editor-title');const heading=el('div',null,'column-editor-heading'),title=el('h2','Editar colunas');title.id='column-editor-title';heading.append(title);const close=el('button','×','secondary');close.type='button';close.setAttribute('aria-label','Fechar editor de colunas');close.onclick=()=>dialog.close();heading.append(close);
 const search=el('input');search.type='search';search.placeholder='Buscar por coluna';search.setAttribute('aria-label','Buscar por coluna');
 const body=el('div',null,'column-editor-body'),available=el('div',null,'column-editor-available'),selected=el('div',null,'column-editor-selected'),list=el('div',null,'column-editor-order');const count=el('h3');available.append(search);selected.append(count,list);body.append(available,selected);
 const footer=el('div',null,'column-editor-footer');const reset=el('button','Restaurar padrão','secondary'),all=el('button','Selecionar todas','secondary'),cancel=el('button','Cancelar','secondary'),save=el('button','Salvar colunas');for(const b of [reset,all,cancel,save])b.type='button';footer.append(reset,all,cancel,save);dialog.append(heading,body,footer);document.body.append(dialog);
 function move(id,to){const from=draft.indexOf(id);if(from<0||to<0||to>=draft.length)return;draft.splice(from,1);draft.splice(to,0,id);paint();list.querySelector('[data-column-order="'+id+'"] .column-grip')?.focus();}
 function paint(){
  for(const x of [...available.children])if(x!==search)x.remove();const query=normal(search.value.trim());let matches=0;
  for(const c of defs.filter(c=>normal(c.label+' '+(c.full||'')+' '+c.note).includes(query))){matches++;const label=el('label',null,'column-choice'),input=el('input');input.type='checkbox';input.checked=draft.includes(c.id);input.disabled=!!c.required;input.setAttribute('aria-label',c.label);input.onchange=()=>{draft=input.checked?[...draft,c.id]:draft.filter(id=>id!==c.id);paint();};const copy=el('span');copy.append(el('span',c.label+(c.full&&c.full!==c.label?' — '+c.full:'')));label.title=c.note||'';label.append(input,copy);available.append(label);}
  if(!matches)available.append(el('p','Nenhuma coluna encontrada.'));count.textContent=draft.length+' colunas selecionadas';list.replaceChildren();
  for(const [index,id]of draft.entries()){const c=map.get(id),row=el('div',null,'column-order-row');row.dataset.columnOrder=id;row.draggable=true;const grip=el('button','⠿','column-grip secondary');grip.type='button';grip.setAttribute('aria-label','Mover '+c.label);grip.title='Arraste ou use Alt + seta para cima/baixo';grip.onkeydown=e=>{if(e.altKey&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();move(id,index+(e.key==='ArrowUp'?-1:1));}};const name=el('span',c.label),up=el('button','↑','secondary'),down=el('button','↓','secondary'),remove=el('button','×','secondary');for(const b of [up,down,remove])b.type='button';up.disabled=index===0;down.disabled=index===draft.length-1;remove.disabled=!!c.required;up.setAttribute('aria-label','Mover '+c.label+' para cima');down.setAttribute('aria-label','Mover '+c.label+' para baixo');remove.setAttribute('aria-label','Ocultar '+c.label);up.onclick=()=>move(id,index-1);down.onclick=()=>move(id,index+1);remove.onclick=()=>{draft=draft.filter(x=>x!==id);paint();};row.append(grip,name,up,down,remove);row.ondragstart=e=>{dragging=id;e.dataTransfer.setData('text/plain',id);row.classList.add('is-dragging');};row.ondragend=()=>{dragging=null;row.classList.remove('is-dragging');};row.ondragover=e=>{e.preventDefault();};row.ondrop=e=>{e.preventDefault();if(dragging&&dragging!==id)move(dragging,draft.indexOf(id));};list.append(row);}
 }
 search.oninput=paint;reset.onclick=()=>{draft=defaultColumns(scope);paint();};all.onclick=()=>{draft=defs.map(c=>c.id);paint();};cancel.onclick=()=>dialog.close();save.onclick=()=>{storeColumns(scope,draft);dialog.close();onSave();};dialog.addEventListener('close',()=>dialog.remove(),{once:true});paint();dialog.showModal();search.focus();
}
