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
  filter(){const normalize=v=>String(v).normalize('NFD').replace(/[̀-ͯ]/g,'').toLocaleLowerCase('pt-BR');const query=normalize(this.search.value.trim());let count=0;for(const row of this.root.querySelectorAll('.multi-list label')){const all=row.querySelector('input').value==='all';row.hidden=!all&&!normalize(row.querySelector('span').textContent+' '+(row.dataset.search||'')).includes(query);const wrap=row.closest('.multi-group-row');if(wrap)wrap.hidden=row.hidden;if(!all&&!row.hidden)count++;}let empty=this.root.querySelector('.multi-empty');if(!empty){empty=document.createElement('p');empty.className='multi-empty';empty.setAttribute('role','status');this.root.querySelector('.multi-list').append(empty);}empty.textContent='Nenhum resultado encontrado.';empty.hidden=count>0;}
  active(){return this.selected===null?null:this.selected.filter(id=>this.options.some(o=>o.id===id));}
  value(){const selected=this.active();return selected===null?'all':selected.join(',');}
  // Opções com "group" (produtos vendidos): a lista mostra os projetos; cada um abre seus produtos no botão de filtro.
  groups(){const map=new Map();for(const o of this.options)if(o.group){if(!map.has(o.group.id))map.set(o.group.id,{id:o.group.id,name:o.group.name,items:[]});map.get(o.group.id).items.push(o);}return [...map.values()];}
  label(){const selected=this.active(),groups=this.groups();if(groups.length&&selected&&selected.length){const set=new Set(selected),full=groups.filter(g=>g.items.every(o=>set.has(o.id))),part=groups.filter(g=>!full.includes(g)&&g.items.some(o=>set.has(o.id)));if(!part.length)return full.length===1?full[0].name:full.length+' projetos';if(!full.length&&part.length===1){const n=part[0].items.filter(o=>set.has(o.id)).length;return n===1?part[0].items.find(o=>set.has(o.id)).name:part[0].name+' · '+n+' de '+part[0].items.length;}return selected.length+' produtos';}
    return selected===null?this.allLabel:selected.length===0?'Nenhum selecionado':selected.length===1?this.options.find(o=>o.id===selected[0])?.name||'1 selecionado':selected.length+' selecionados';}
  // Com a lista aberta, a nova ordem só entra ao fechar (as opções não pulam enquanto se marca).
  setOptions(options){if(this.root?.open&&this.options.length&&options.length===this.options.length&&options.every(o=>this.options.some(x=>x.id===o.id))){this.pending=options;const byId=new Map(options.map(o=>[o.id,o]));this.options=this.options.map(o=>byId.get(o.id));this.render();return;}this.pending=null;this.options=options;this.render();}
  render(){const summary=this.root.querySelector('summary');summary.textContent=this.label();const box=this.root.querySelector('.multi-list');box.replaceChildren();
    const add=(id,name,checked,hint,note)=>{const label=document.createElement('label'),input=document.createElement('input'),text=document.createElement('span');input.type='checkbox';input.value=id;input.checked=checked;text.textContent=name;label.append(input,text);if(hint){const tag=document.createElement('em');tag.className='multi-hint is-'+hint;tag.textContent=hint==='gastando'?'Gastando':'Ativa';label.append(tag);}if(note){const small=document.createElement('small');small.className='multi-note';small.textContent=note;label.append(small);}box.append(label);input.addEventListener('change',()=>{
      if(id==='all')this.selected=input.checked?null:[];
      else{if(this.selected===null)this.selected=this.options.map(o=>o.id);this.selected=input.checked?[...new Set([...this.selected,id])]:this.selected.filter(v=>v!==id);}
      this.render();this.onChange();
    });return label;};
    const groups=this.groups();if(groups.length){this.renderGroups(box,groups);return;}
    add('all',this.allLabel,this.selected===null);for(const o of this.options)add(o.id,o.name,this.selected===null||this.selected.includes(o.id),o.hint,o.note);this.filter();
  }
  toggle(ids,on){if(this.selected===null)this.selected=this.options.map(o=>o.id);const set=new Set(this.selected);for(const id of ids)on?set.add(id):set.delete(id);this.selected=this.options.length&&this.options.every(o=>set.has(o.id))?null:[...set];this.render();this.onChange();}
  renderGroups(box,groups){
    const chosen=id=>this.selected===null||this.selected.includes(id),row=(id,name,checked,note)=>{const label=document.createElement('label'),input=document.createElement('input'),text=document.createElement('span');input.type='checkbox';input.value=id;input.checked=checked;text.textContent=name;label.append(input,text);if(note){const n=document.createElement('small');n.className='multi-note';n.textContent=note;label.append(n);}return {label,input};};
    const all=row('all',this.allLabel,this.selected===null);all.input.onchange=()=>{this.selected=all.input.checked?null:[];this.render();this.onChange();};box.append(all.label);
    for(const g of groups){
      const ids=g.items.map(o=>o.id),on=ids.filter(chosen).length,orders=g.items.reduce((n,o)=>n+(Number(o.orders)||0),0);
      const r=row('group:'+g.id,g.name,on===ids.length,on&&on<ids.length?on+' de '+ids.length+' produtos':ids.length+(ids.length===1?' produto':' produtos'));r.input.indeterminate=on>0&&on<ids.length;r.label.dataset.search=g.items.map(o=>o.name).join(' ');
      r.input.onchange=()=>this.toggle(ids,r.input.checked);
      const wrap=document.createElement('div'),more=document.createElement('button');wrap.className='multi-group-row';more.type='button';more.className='multi-group-filter';more.title='Escolher produtos de '+g.name;more.setAttribute('aria-label',more.title);
      more.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4-2v-4z"/></svg>';more.onclick=e=>{e.preventDefault();this.openGroup(g.id);};
      wrap.append(r.label,more);box.append(wrap);
    }
    this.filter();
  }
  // Pop-up de um projeto: seus produtos (variações) para marcar um a um, com pesquisa.
  openGroup(groupId){
    document.getElementById('multi-group-dialog')?.remove();const g=this.groups().find(x=>x.id===groupId);if(!g)return;
    const dialog=document.createElement('dialog');dialog.id='multi-group-dialog';dialog.className='multi-group-dialog';dialog.setAttribute('aria-label','Produtos de '+g.name);
    const head=document.createElement('div'),title=document.createElement('strong'),done=document.createElement('button');head.className='multi-head';title.textContent=g.name;done.type='button';done.className='multi-done';done.textContent='Pronto';done.onclick=()=>dialog.close();head.append(title,done);
    const search=document.createElement('div');search.className='multi-search';search.innerHTML='<span aria-hidden="true">⌕</span><input type="search" placeholder="Pesquisar produto…" aria-label="Pesquisar produtos deste projeto" autocomplete="off">';
    const list=document.createElement('div');list.className='multi-list';
    const paint=()=>{const set=this.selected===null?null:new Set(this.selected),q=search.querySelector('input').value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();list.replaceChildren();
      const ids=g.items.map(o=>o.id),allOn=ids.every(id=>!set||set.has(id)),top=document.createElement('label'),topIn=document.createElement('input'),topText=document.createElement('span');topIn.type='checkbox';topIn.checked=allOn;topIn.indeterminate=!allOn&&ids.some(id=>!set||set.has(id));topText.textContent='Todos de '+g.name;top.append(topIn,topText);topIn.onchange=()=>{this.toggle(ids,topIn.checked);paint();};list.append(top);
      for(const o of g.items){if(q&&!o.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').includes(q))continue;const l=document.createElement('label'),i=document.createElement('input'),t=document.createElement('span');i.type='checkbox';i.checked=!set||set.has(o.id);t.textContent=o.name;l.append(i,t);if(o.note){const n=document.createElement('small');n.className='multi-note';n.textContent=o.note;l.append(n);}i.onchange=()=>{this.toggle([o.id],i.checked);paint();};list.append(l);}
    };
    search.querySelector('input').oninput=paint;paint();
    dialog.append(head,search,list);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});document.body.append(dialog);dialog.showModal();
  }
}
