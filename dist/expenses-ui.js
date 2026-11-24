// Tela Despesas: cadastra custos da operação (mensais rateados por dia ou avulsos) usados no Lucro real.
const $=id=>document.getElementById(id);
const money=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const brDate=d=>d?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4):'—';
const today=()=>new Date(Date.now()-10800000).toISOString().slice(0,10);
let list=[],loaded=false;
if($('expenses')){
 async function api(body){const r=await fetch('/api/expenses',{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.message||'Não foi possível salvar a despesa.');return d;}
 const parseMoney=v=>{const t=String(v||'').trim().replace(/[R$\s]/g,'');if(!t)return NaN;return Number(t.includes(',')?t.replace(/\./g,'').replace(',','.'):t);};
 function syncType(){const once=$('expense-type').value==='once';$('expense-date-label').textContent=once?'Data':'Início';$('expense-until-label').hidden=once;if(once)$('expense-until').value='';}
 function reset(){$('expense-form').reset();$('expense-id').value='';$('expense-date').value=today();$('expense-save').textContent='Adicionar despesa';$('expense-cancel').hidden=true;syncType();}
 function render(month){
  const monthly=list.filter(e=>e.type==='monthly'&&(!e.until||e.until>=today())).reduce((a,e)=>a+e.amount,0);
  $('expense-summary').innerHTML='';
  for(const [label,value,hint]of [['Neste mês até hoje',month?money(month.total):'—','Rateio diário das mensais + avulsas do mês.'],['Mensais ativas',money(monthly),'Soma das despesas mensais em vigor.'],['Cadastradas',String(list.length),'Total de despesas salvas.']]){const box=document.createElement('div');box.className='expense-stat';box.title=hint;const s=document.createElement('small');s.textContent=label;const b=document.createElement('strong');b.textContent=value;box.append(s,b);$('expense-summary').append(box);}
  if(!list.length){$('expense-list').innerHTML='<p class="empty">Nenhuma despesa cadastrada. Adicione ao lado as ferramentas, a equipe e os custos fixos da operação.</p>';return;}
  const table=document.createElement('table');table.className='expense-table';
  table.innerHTML='<thead><tr><th>Nome</th><th>Categoria</th><th>Tipo</th><th>Valor</th><th>Data / Início</th><th>Até</th><th></th></tr></thead>';
  const body=document.createElement('tbody');
  for(const e of list){const tr=document.createElement('tr');for(const text of [e.name,e.category,e.type==='monthly'?'Mensal':'Avulsa',money(e.amount)+(e.type==='monthly'?' /mês':''),brDate(e.date),e.type==='monthly'?(e.until?brDate(e.until):'Em vigor'):'—']){const td=document.createElement('td');td.textContent=text;tr.append(td);}
   const actions=document.createElement('td');actions.className='expense-actions';const edit=document.createElement('button');edit.type='button';edit.className='secondary';edit.textContent='Editar';edit.onclick=()=>{$('expense-id').value=e.id;$('expense-name').value=e.name;$('expense-category').value=e.category;$('expense-type').value=e.type;$('expense-amount').value=(e.amount/100).toLocaleString('pt-BR',{minimumFractionDigits:2});$('expense-date').value=e.date;$('expense-until').value=e.until||'';$('expense-save').textContent='Salvar alterações';$('expense-cancel').hidden=false;syncType();$('expense-name').focus();};
   const del=document.createElement('button');del.type='button';del.className='secondary danger';del.textContent='Excluir';del.onclick=async()=>{if(!confirm('Excluir a despesa "'+e.name+'"? Ela deixa de entrar no Lucro real, inclusive em períodos passados.'))return;try{await api({action:'delete',id:e.id});$('expense-feedback').textContent='Despesa excluída.';await load();}catch(err){$('expense-feedback').textContent=err.message;}};
   actions.append(edit,del);tr.append(actions);body.append(tr);}
  table.append(body);$('expense-list').replaceChildren(table);
 }
 async function load(){try{const d=await api();list=d.expenses||[];if(!$('expense-category').options.length)for(const c of d.categories||[])$('expense-category').add(new Option(c,c));loaded=true;render(d.month);}catch(err){$('expense-list').innerHTML='';const p=document.createElement('p');p.className='empty';p.textContent=err.message||'Não foi possível carregar as despesas.';$('expense-list').append(p);}}
 $('expense-type').onchange=syncType;$('expense-cancel').onclick=reset;
 $('expense-form').onsubmit=async ev=>{ev.preventDefault();const amount=parseMoney($('expense-amount').value);
  if(!$('expense-name').value.trim()||!(amount>0)||!$('expense-date').value){$('expense-feedback').textContent='Preencha nome, valor maior que zero e data.';return;}
  $('expense-save').disabled=true;
  try{await api({action:'save',expense:{id:$('expense-id').value||undefined,name:$('expense-name').value,category:$('expense-category').value,type:$('expense-type').value,amount,date:$('expense-date').value,until:$('expense-until').value}});$('expense-feedback').textContent=$('expense-id').value?'Despesa atualizada. O Lucro real do Resumo usa o novo valor na próxima atualização.':'Despesa adicionada. Ela aparece no Lucro real na próxima atualização do Resumo.';reset();await load();}
  catch(err){$('expense-feedback').textContent=err.message;}finally{$('expense-save').disabled=false;}};
 reset();
 document.addEventListener('verdefy:view',e=>{if(e.detail==='expenses')load();});
 if(!$('expenses').hidden&&!loaded)load();
}
