const small=()=>typeof matchMedia==='function'&&matchMedia('(max-width:760px)').matches;
export class MultiSelect{
  constructor(id,allLabel,onChange){this.root=document.getElementById(id);this.allLabel=allLabel;this.selected=null;this.options=[];this.onChange=onChange;this.root.className='multi-select';
    const title=this.root.closest('div')?.querySelector('.filter-label')?.textContent?.trim()||allLabel;
    this.root.innerHTML='<summary></summary><div class="multi-options" role="dialog" aria-label=""><div class="multi-head"><strong></strong><button type="button" class="multi-done">Pronto</button></div><div class="multi-search"><span aria-hidden="true">⌕</span><input type="search" placeholder="Pesquisar por nome…" aria-label="Pesquisar opções por nome" autocomplete="off"></div><div class="multi-list"></div></div>';
    this.root.querySelector('.multi-head strong').textContent=title;this.root.querySelector('.multi-options').setAttribute('aria-label',title);
    this.search=this.root.querySelector('input[type=search]');this.search.setAttribute('aria-label',id==='campaign'?'Pesquisar campanhas por nome':'Pesquisar produtos por nome');this.search.addEventListener('input',()=>this.filter());
    this.root.querySelector('.multi-done').addEventListener('click',()=>{this.root.open=false;});
    // No celular a lista abre como pop-up centralizado (com fundo escuro); fecha no "Pronto", no fundo ou no Esc.
    this.root.addEventListener('toggle',()=>{const sheet=this.root.open&&small();this.root.classList.toggle('multi-sheet',sheet);document.body.classList.toggle('multi-sheet-open',!!document.querySelector('.multi-select.multi-sheet[open]'));if(!this.root.open){this.search.value='';if(this.pending){const next=this.pending;this.pending=null;this.setOptions(next);}else this.filter();}});
    this.root.addEventListener('keydown',e=>{if(e.key==='Escape'&&this.root.open){this.root.open=false;this.root.querySelector('summary').focus();}});
    this.render();}
  filter(){const normalize=v=>String(v).normalize('NFD').replace(/[̀-ͯ]/g,'').toLocaleLowerCase('pt-BR');const query=normalize(this.search.value.trim());let count=0;for(const row of this.root.querySelectorAll('.multi-list label')){const all=row.querySelector('input').value==='all';row.hidden=!all&&!normalize(row.querySelector('span').textContent).includes(query);if(!all&&!row.hidden)count++;}let empty=this.root.querySelector('.multi-empty');if(!empty){empty=document.createElement('p');empty.className='multi-empty';empty.setAttribute('role','status');this.root.querySelector('.multi-list').append(empty);}empty.textContent='Nenhum resultado encontrado.';empty.hidden=count>0;}
  active(){return this.selected===null?null:this.selected.filter(id=>this.options.some(o=>o.id===id));}
  value(){const selected=this.active();return selected===null?'all':selected.join(',');}
  label(){const selected=this.active();return selected===null?this.allLabel:selected.length===0?'Nenhum selecionado':selected.length===1?this.options.find(o=>o.id===selected[0])?.name||'1 selecionado':selected.length+' selecionados';}
  // Com a lista aberta, a nova ordem só entra ao fechar (as opções não pulam enquanto se marca).
  setOptions(options){if(this.root?.open&&this.options.length&&options.length===this.options.length&&options.every(o=>this.options.some(x=>x.id===o.id))){this.pending=options;const byId=new Map(options.map(o=>[o.id,o]));this.options=this.options.map(o=>byId.get(o.id));this.render();return;}this.pending=null;this.options=options;this.render();}
  render(){const summary=this.root.querySelector('summary');summary.textContent=this.label();const box=this.root.querySelector('.multi-list');box.replaceChildren();
    const add=(id,name,checked,hint,note)=>{const label=document.createElement('label'),input=document.createElement('input'),text=document.createElement('span');input.type='checkbox';input.value=id;input.checked=checked;text.textContent=name;label.append(input,text);if(hint){const tag=document.createElement('em');tag.className='multi-hint is-'+hint;tag.textContent=hint==='gastando'?'Gastando':'Ativa';label.append(tag);}if(note){const small=document.createElement('small');small.className='multi-note';small.textContent=note;label.append(small);}box.append(label);input.addEventListener('change',()=>{
      if(id==='all')this.selected=input.checked?null:[];
      else{if(this.selected===null)this.selected=this.options.map(o=>o.id);this.selected=input.checked?[...new Set([...this.selected,id])]:this.selected.filter(v=>v!==id);}
      this.render();this.onChange();
    });};
    add('all',this.allLabel,this.selected===null);for(const o of this.options)add(o.id,o.name,this.selected===null||this.selected.includes(o.id),o.hint,o.note);this.filter();
  }
}
