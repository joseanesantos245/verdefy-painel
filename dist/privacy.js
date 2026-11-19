const hidden=new Set();
const eye=(key,label)=>{
  const b=document.createElement('button');b.type='button';b.className='privacy-eye secondary';b.dataset.privacyKey=key;b.dataset.privacyLabel=label;
  return b;
};
function refreshButtons(){for(const b of document.querySelectorAll('[data-privacy-key]')){const active=hidden.has(b.dataset.privacyKey);b.textContent=active?'◉':'👁';b.setAttribute('aria-pressed',String(active));b.setAttribute('aria-label',(active?'Revelar ':'Embaçar ')+b.dataset.privacyLabel);b.title=(active?'Revelar ':'Embaçar ')+b.dataset.privacyLabel;}}
export function applyPrivacy(){
  for(const [id,label] of [['business','BM'],['account','conta de anúncios'],['scope','resumo da seleção']]){
    const target=document.getElementById(id);if(!target)continue;const key='field-'+id;
    if(!document.querySelector('[data-privacy-key="'+key+'"]')){const wrapper=document.createElement('div');wrapper.className='privacy-field';target.before(wrapper);wrapper.append(target,eye(key,label));}
    target.classList.toggle('privacy-blurred',hidden.has(key));target.inert=hidden.has(key);if(hidden.has(key))target.setAttribute('aria-hidden','true');else target.removeAttribute('aria-hidden');
  }
  for(const [selector,prefix] of [['.campaign-table table','campaign'],['#sales-panel table','sale']])for(const table of document.querySelectorAll(selector)){
    const headers=[...table.querySelectorAll('thead th')];headers.forEach((th,index)=>{
      if(prefix==='campaign'&&(th.dataset.columnId?th.dataset.columnId!=='name':index!==0))return;
      const key=prefix+'-'+(th.dataset.columnId||index);let b=th.querySelector('[data-privacy-key]');if(!b){b=eye(key,'coluna '+th.textContent.trim());th.append(' ',b);}
      for(const row of table.querySelectorAll('tbody tr')){const cell=row.cells[index];if(!cell||cell.colSpan>1)continue;let content=cell.querySelector('.privacy-cell-content');if(!content){content=document.createElement('div');content.className='privacy-cell-content';while(cell.firstChild)content.append(cell.firstChild);cell.append(content);}content.classList.toggle('privacy-blurred',hidden.has(key));content.inert=hidden.has(key);if(hidden.has(key))content.setAttribute('aria-hidden','true');else content.removeAttribute('aria-hidden');}
    });
  }
  refreshButtons();
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-privacy-key]');if(!b)return;e.preventDefault();const key=b.dataset.privacyKey;if(hidden.has(key))hidden.delete(key);else hidden.add(key);applyPrivacy();});
