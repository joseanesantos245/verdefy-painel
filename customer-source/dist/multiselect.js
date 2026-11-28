export class MultiSelect{
  constructor(id,allLabel,onChange){this.root=document.getElementById(id);this.allLabel=allLabel;this.selected=null;this.options=[];this.onChange=onChange;this.root.className='multi-select';this.root.innerHTML='<summary></summary><div class="multi-options"><div class="multi-search"><span aria-hidden="true">⌕</span><input type="search" placeholder="Pesquisar por nome…" aria-label="Pesquisar opções por nome" autocomplete="off"></div><div class="multi-list"></div></div>';this.search=this.root.querySelector('input[type=search]');this.search.setAttribute('aria-label',id==='campaign'?'Pesquisar campanhas por nome':'Pesquisar produtos por nome');this.search.addEventListener('input',()=>this.filter());this.render();}
  filter(){const normalize=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');const query=normalize(this.search.value.trim());let count=0;for(const row of this.root.querySelectorAll('.multi-list label')){const all=row.querySelector('input').value==='all';row.hidden=!all&&!normalize(row.textContent).includes(query);if(!all&&!row.hidden)count++;}let empty=this.root.querySelector('.multi-empty');if(!empty){empty=document.createElement('p');empty.className='multi-empty';empty.setAttribute('role','status');this.root.querySelector('.multi-list').append(empty);}empty.textContent='Nenhum resultado encontrado.';empty.hidden=count>0;}
  active(){return this.selected===null?null:this.selected.filter(id=>this.options.some(o=>o.id===id));}
  value(){const selected=this.active();return selected===null?'all':selected.join(',');}
  label(){const selected=this.active();return selected===null?this.allLabel:selected.length===0?'Nenhum selecionado':selected.length===1?this.options.find(o=>o.id===selected[0])?.name||'1 selecionado':selected.length+' selecionados';}
  setOptions(options){this.options=options;this.render();}
  render(){const summary=this.root.querySelector('summary');summary.textContent=this.label();const box=this.root.querySelector('.multi-list');box.replaceChildren();
    const add=(id,name,checked)=>{const label=document.createElement('label'),input=document.createElement('input'),text=document.createElement('span');input.type='checkbox';input.value=id;input.checked=checked;text.textContent=name;label.append(input,text);box.append(label);input.addEventListener('change',()=>{
      if(id==='all')this.selected=input.checked?null:[];
      else{if(this.selected===null)this.selected=this.options.map(o=>o.id);this.selected=input.checked?[...new Set([...this.selected,id])]:this.selected.filter(v=>v!==id);}
      this.render();this.onChange();
    });};
    add('all',this.allLabel,this.selected===null);for(const o of this.options)add(o.id,o.name,this.selected===null||this.selected.includes(o.id));this.filter();
  }
}
