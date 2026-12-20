import {renderFunnel} from './funnel.js?v=forest-tangerine1';
import {arrangeFree,dropTarget,pixelSize} from './modules/free-layout.js?v=free5';
import {metrics,defaultLayout,normalizeLayout,dashboardValues,chartRows} from './modules/dashboard-metrics.js?v=free4';
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
let data,layout,draft,editing=false,ready=false,mode,gesture=null,positions=new Map(),scrollFrame=0,profitMode='net',scale=1,viewWidth=0,layoutWidth=0;
// Celular: a lista de métricas abre num pop-up pelo botão da barra; mover card = tocar para selecionar e depois tocar e segurar.
let paletteOpen=false,selected=null,holdTimer=0;const HOLD_MS=320;
// Editando, a lista de métricas ocupa a lateral: o dashboard mantém o layout da visualização (mesmos cards por linha) e só é reduzido para caber.
let wasEditing=false,leftEditAt=0;
function frame(grid){const real=grid.clientWidth;if(wasEditing&&!editing)leftEditAt=Date.now();wasEditing=editing;
 // Logo depois de salvar/cancelar a lateral ainda está fechando: mantém a largura final para nenhum card cair de linha por um instante.
 if(!editing&&viewWidth>real&&Date.now()-leftEditAt<1500&&!matchMedia('(max-width:760px)').matches)return {width:viewWidth,scale:real/viewWidth};
 if(!editing||matchMedia('(max-width:760px)').matches){if(!editing)viewWidth=real;return {width:real,scale:1};}const ref=Math.max(real,viewWidth||real);return {width:ref,scale:real/ref};}
// Layout salvo numa área mais larga (menu recolhido, janela maior): encolhe posições e larguras na mesma proporção,
// mantendo o espaço entre os cards, em vez de empurrar os cards da direita para baixo e deixar buracos.
export function fitWidth(list,width,gap=18){const placed=x=>Number.isFinite(x.x)&&Number.isFinite(x.width);const right=Math.max(0,...list.filter(placed).map(x=>x.x+x.width));if(!(right>width+.5))return list;const k=(width+gap)/(right+gap);return list.map(x=>placed(x)?{...x,x:x.x*k,width:Math.max(100,(x.width+gap)*k-gap)}:x);}
const breakpoint=()=>matchMedia('(max-width:760px)').matches?'mobile':'desktop';
const key=()=> 'verdefy.dashboard.v1.'+mode;
// Novos cartões entram uma vez após "Lucro" em layouts já salvos; depois o usuário pode removê-los.
function withNewCards(list){try{const mark='verdefy.dashboard.cards.expenses.'+mode;if(localStorage.getItem(mark))return list;localStorage.setItem(mark,'1');const at=list.findIndex(x=>x.id==='profit');const add=['realProfit','expenses'].filter(id=>!list.some(x=>x.id===id)).map(id=>({id,size:1}));if(add.length){list.splice(at<0?list.length:at+1,0,...add);localStorage.setItem(key(),JSON.stringify(list));}}catch{}return list;}
function saved(){try{const raw=localStorage.getItem(key());return raw?withNewCards(normalizeLayout(JSON.parse(raw))):normalizeLayout(null);}catch{return normalizeLayout(null);}}
const format=(v,kind)=>v==null||!Number.isFinite(v)?'—':kind==='money'?(v/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):kind==='percent'?(v*100).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%':v.toLocaleString('pt-BR',{minimumFractionDigits:kind==='ratio'?2:0,maximumFractionDigits:2});
function initialize(){if(ready)return;ready=true;mode=breakpoint();layout=saved();
 const button=document.createElement('button');button.id='edit-dashboard';button.type='button';button.className='secondary edit-dashboard';button.setAttribute('aria-label','Editar dashboard');button.title='Escolher métricas e organizar dashboard';button.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M15 5l4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15z"/></svg>';
 document.querySelector('.dashboard-heading').append(button);button.onclick=()=>{if(editing){if(gesture)finishGesture(true);editing=false;paint();return;}editing=true;draft=layout.map(x=>{const p=positions.get(x.id);return {...x,...(p?{width:p.width,height:p.height,x:p.x,y:p.y}:{})};});paint();};
 const toolbar=document.createElement('div');toolbar.id='dashboard-edit-bar';toolbar.hidden=true;toolbar.innerHTML='<strong>✎ Personalizar dashboard <span id="dashboard-edit-mode"></span></strong><span>Arraste para qualquer lugar ou solte sobre outro card para trocar. O canto inferior direito ajusta o tamanho.</span><span class="edit-hint-touch">Toque num card para selecionar e depois toque e segure para mover. O canto inferior direito ajusta o tamanho.</span><button type="button" data-layout-action="metrics" class="secondary edit-add-metrics">＋ Adicionar métricas</button><button type="button" data-layout-action="reset" class="secondary">Redefinir</button><button type="button" data-layout-action="cancel" class="secondary">Cancelar</button><button type="button" data-layout-action="save">Salvar</button>';
 $('overview').prepend(toolbar);
 const palette=document.createElement('section');palette.id='metric-palette';palette.hidden=true;palette.setAttribute('aria-label','Métricas disponíveis');$('overview').prepend(palette);
 toolbar.onclick=e=>{if(gesture)finishGesture(true);const a=e.target.closest('[data-layout-action]')?.dataset.layoutAction;if(a==='metrics'){paletteOpen=true;paint();$('metric-palette').querySelector('[data-palette-close]')?.focus({preventScroll:true});return;}if(a==='reset')draft=normalizeLayout(defaultLayout);if(a==='cancel')editing=false;if(a==='save'){try{localStorage.setItem(key(),JSON.stringify(draft));layout=draft.map(x=>({...x}));editing=false;}catch{$('dashboard-edit-bar').querySelector('span').textContent='Não foi possível salvar neste navegador.';return;}}paint();};
 palette.addEventListener('keydown',e=>{if(e.key==='Escape'&&paletteOpen){paletteOpen=false;paint();}});
 palette.onclick=e=>{if(e.target.closest('[data-palette-close]')||e.target===palette){paletteOpen=false;paint();return;}const id=e.target.closest('[data-add-metric]')?.dataset.addMetric;if(!id)return;draft.push({id,size:metrics.find(m=>m.id===id)?.kind==='chart'||id==='funnel'?2:1});paint();if(id==='profitHours'&&!data.hourly)document.dispatchEvent(new CustomEvent('verdefy:hourly-needed'));};
 const grid=document.querySelector('.dashboard-top');
 const placeholder=document.createElement('div');placeholder.className='widget-drop-slot';placeholder.hidden=true;placeholder.setAttribute('aria-hidden','true');grid.append(placeholder);
 const announcement=document.createElement('p');announcement.className='layout-announcement';announcement.setAttribute('role','status');announcement.setAttribute('aria-live','polite');grid.after(announcement);
 // Seleção do card (toque): tocar no card seleciona; tocar fora dele tira a seleção.
 grid.addEventListener('click',e=>{if(!editing||e.target.closest('[data-widget-action],.widget-resize,select'))return;const w=e.target.closest('[data-widget]');const next=w?.dataset.widget||null;if(next===selected)return;selected=next;markSelected();});
 grid.addEventListener('click',e=>{const control=e.target.closest('[data-widget-action="remove"]');if(!control||!editing)return;draft=draft.filter(x=>x.id!==control.closest('[data-widget]').dataset.widget);paint();});
 grid.addEventListener('dragstart',e=>e.preventDefault());
 grid.addEventListener('change',e=>{if(e.target.matches('[data-profit-mode]')){profitMode=e.target.value;paint();}});
 grid.addEventListener('pointerdown',e=>{
  if(!editing||gesture||e.button!==0)return;
  const handle=e.target.closest('.widget-resize'),widget=e.target.closest('[data-widget]');
  if(!widget||!handle&&e.target.closest('button,select,input,a,summary,.hourly-scroll,.metric-bars'))return;
  // Toque: card não selecionado deixa a tela rolar (a seleção acontece no clique); só o card selecionado, tocado e segurado, se move.
  const touch=e.pointerType!=='mouse';
  if(touch&&!handle&&widget.dataset.widget!==selected)return;
  const rect=widget.getBoundingClientRect(),item=draft.find(x=>x.id===widget.dataset.widget),k=scale;
  e.preventDefault();try{widget.setPointerCapture(e.pointerId);}catch{}
  gesture={type:handle?'resize':'move',widget,item,pointer:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,offsetX:(e.clientX-rect.left)/k,offsetY:(e.clientY-rect.top)/k,width:rect.width/k,height:rect.height/k,before:draft.map(x=>({...x})),scrollStart:scrollY,dragging:!!handle,lastX:e.clientX,lastY:e.clientY,armed:!touch||!!handle};
  if(handle)document.body.classList.add('widget-resizing');
  if(!gesture.armed){const g=gesture;clearTimeout(holdTimer);holdTimer=setTimeout(()=>{if(gesture!==g)return;g.armed=true;g.widget.classList.add('widget-armed');try{navigator.vibrate?.(12);}catch{}},HOLD_MS);}
 });
 grid.addEventListener('pointermove',e=>{if(!gesture||e.pointerId!==gesture.pointer)return;gesture.x=e.clientX;gesture.y=e.clientY;updateGesture();if(!scrollFrame)scrollFrame=requestAnimationFrame(autoScroll);});
 grid.addEventListener('pointerup',e=>{if(gesture?.pointer===e.pointerId)finishGesture();});
 grid.addEventListener('pointercancel',e=>{if(gesture?.pointer===e.pointerId)finishGesture(true);});
 grid.addEventListener('lostpointercapture',e=>{if(gesture?.pointer===e.pointerId)finishGesture(true);});
 function autoScroll(){scrollFrame=0;if(!gesture?.dragging)return;const edge=60,y=gesture.y,delta=y<edge?-Math.ceil((edge-y)/4):y>innerHeight-edge?Math.ceil((y-innerHeight+edge)/4):0;if(delta){const before=scrollY;window.scrollBy(0,delta);if(scrollY!==before)updateGesture();}scrollFrame=requestAnimationFrame(autoScroll);}
 grid.addEventListener('keydown',e=>{
  if(gesture&&e.key==='Escape'){e.preventDefault();finishGesture(true);return;}
  const widget=e.target.closest('[data-widget]');if(!editing||!widget||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  const item=draft.find(x=>x.id===widget.dataset.widget),rect=positions.get(item.id),handle=e.target.closest('.widget-resize');
  if(handle){e.preventDefault();const step=e.shiftKey?1:10;Object.assign(item,pixelSize(item,rect.width+(e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0),rect.height+(e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0),layoutWidth||grid.clientWidth));placeWidgets(item.id);commit();announcement.textContent='Tamanho: '+item.width+' por '+item.height+' pixels.';}
  else if(e.altKey){e.preventDefault();const step=e.shiftKey?1:10;item.x=Math.max(0,rect.x+(e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0));item.y=Math.max(0,rect.y+(e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0));placeWidgets(item.id);commit();announcement.textContent='Card em '+Math.round(item.x)+', '+Math.round(item.y)+' pixels.';}
 });
 // Celular: quando aparece/some a linha do Melhor funil (ou o topo do funil muda de altura), recalcula o card.
 {const fp=grid.querySelector('.funnel-panel');let queued=0;const again=()=>{if(mode!=='mobile'||editing||gesture||queued)return;queued=requestAnimationFrame(()=>{queued=0;placeWidgets();});};if(fp)for(const part of [fp.querySelector('.section-heading'),document.getElementById('funnel-best-note')])if(part)new MutationObserver(again).observe(part,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden','class']});}
 let lastWidth=0;new ResizeObserver(entries=>{const width=entries[0].contentRect.width;if(width!==lastWidth){lastWidth=width;if(gesture)finishGesture(true);else placeWidgets();}}).observe(grid);
 document.addEventListener('click',e=>{if(e.target.closest('[data-view]')){if(editing){if(gesture)finishGesture(true);editing=false;paint();}button.hidden=e.target.closest('[data-view]').dataset.view!=='overview';}});
 // Lápis do layout só no Resumo, também quando o app abre direto em outra tela (sem clique no menu).
 const overviewView=document.getElementById('overview');if(overviewView){const syncButton=()=>{button.hidden=overviewView.hidden;if(overviewView.hidden&&editing){if(gesture)finishGesture(true);editing=false;paint();}};syncButton();new MutationObserver(syncButton).observe(overviewView,{attributes:true,attributeFilter:['hidden']});}
 matchMedia('(max-width:760px)').addEventListener('change',()=>{if(mode===breakpoint())return;if(gesture)finishGesture(true);editing=false;mode=breakpoint();layout=saved();paint();});
}
function controls(id){return '<div class="widget-controls"><button type="button" data-widget-action="remove" aria-label="Remover '+esc(id)+'">×</button></div><button class="widget-resize" type="button" aria-label="Redimensionar '+esc(id)+'" title="Arraste para ajustar largura e altura. Setas: 10 pixels; Shift + seta: 1 pixel."><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 13l8-8M10 13l3-3"/></svg></button>';}
const gapSize=()=>matchMedia('(max-width:760px)').matches?12:18;
// Linhas-guia de alinhamento enquanto arrasta (verticais e horizontais, como em editores de design).
function showGuides(){document.querySelectorAll('.dashboard-top .layout-guide').forEach(e=>e.remove());}
// Grava a posição atual de todos os cards (depois de soltar/redimensionar): nada volta sozinho para o lugar antigo.
function commit(){for(const item of draft||[]){const p=positions.get(item.id);if(p){item.x=p.x;item.y=p.y;item.width=p.width;item.height=p.height;}}}
// Celular: o "Melhor funil" acrescenta a linha do nome (e o seletor pode quebrar em duas linhas). Em vez de o desenho
// do funil encolher, o card cresce o tanto que o topo cresceu; o funil fica sempre do mesmo tamanho.
let funnelChromeBase=Infinity;
function funnelChrome(panel){let h=0;for(const el of panel.children){if(el.id==='funnel'||el.hidden||el.classList.contains('widget-controls')||el.classList.contains('widget-resize'))continue;const s=getComputedStyle(el);if(s.display==='none'||s.position==='absolute')continue;h+=el.offsetHeight+(parseFloat(s.marginTop)||0)+(parseFloat(s.marginBottom)||0);}return h;}
function keepFunnelSize(list,grid){
 if(mode!=='mobile'||editing)return list;const panel=grid.querySelector('.funnel-panel');if(!panel||panel.hidden)return list;
 const chrome=funnelChrome(panel),note=document.getElementById('funnel-best-note');if(note?.hidden&&chrome>0)funnelChromeBase=Math.min(funnelChromeBase,chrome);
 const extra=Number.isFinite(funnelChromeBase)?Math.max(0,chrome-funnelChromeBase):0;if(!extra)return list;
 const gap=gapSize();return list.map(x=>{if(x.id!=='funnel')return x;const rows=x.rows||3,base=Math.max(260,x.height||92*rows+gap*(rows-1));return {...x,height:base+extra};});
}
function placeWidgets(fixed=gesture?.item?.id){
 const grid=document.querySelector('.dashboard-top');if(!grid||!data)return;
 const f=frame(grid);scale=f.scale;layoutWidth=f.width;const gap=gapSize(),current=keepFunnelSize(editing?draft:fitWidth(layout,f.width,gap),grid),packed=arrangeFree(current,f.width,{gap,columns:matchMedia('(max-width:1100px)').matches?2:4,fixed,rowHeight:mode==='mobile'?92:130});
 positions=new Map(packed.items.map(p=>[p.id,p]));if(editing&&!gesture)for(const item of draft){const p=positions.get(item.id);if(p&&!Number.isFinite(item.x)){item.x=p.x;item.y=p.y;item.width=p.width;item.height=p.height;}}grid.style.height=packed.height+'px';grid.style.transformOrigin='0 0';grid.style.transform=scale<1?'scale('+scale+')':'';grid.style.marginBottom=scale<1?packed.height*(scale-1)+'px':'';
 for(const p of packed.items){const el=grid.querySelector('[data-widget="'+p.id+'"]');if(!el)continue;el.style.width=p.width+'px';el.style.height=p.height+'px';if(gesture?.type==='move'&&gesture.dragging&&el===gesture.widget)continue;el.style.setProperty('transform','translate('+p.x+'px,'+p.y+'px)','important');}
 const slot=grid.querySelector('.widget-drop-slot');slot.hidden=!(gesture?.type==='move'&&gesture.dragging);if(!slot.hidden){const p=positions.get(gesture.item.id);if(!p){slot.hidden=true;return;}slot.style.width=p.width+'px';slot.style.height=p.height+'px';slot.style.transform='translate('+p.x+'px,'+p.y+'px)';}
}
function updateGesture(){
 const g=gesture;if(!g)return;const grid=document.querySelector('.dashboard-top'),rect=grid.getBoundingClientRect();
 if(g.type==='resize'){const size=pixelSize(g.item,g.width+(g.x-g.startX)/scale,g.height+(g.y-g.startY+scrollY-g.scrollStart)/scale,layoutWidth||grid.clientWidth),me=positions.get(g.item.id),guides=[];
  // Ímã no redimensionamento: borda direita/de baixo encaixa na dos vizinhos (com linha-guia).
  if(me){const others=[...positions.values()].filter(p=>p.id!==g.item.id),gap=gapSize();let bx=null,by=null,dx=12,dy=12;
   for(const o of others){for(const edge of [o.x+o.width,o.x-gap]){const d=Math.abs(me.x+size.width-edge);if(d<dx){dx=d;bx=edge;}}for(const edge of [o.y+o.height,o.y-gap]){const d=Math.abs(me.y+size.height-edge);if(d<dy){dy=d;by=edge;}}}
   if(bx!==null&&bx-me.x>=size.width-12){size.width=Math.max(pixelSize(g.item,0,0,layoutWidth).width,bx-me.x);guides.push({axis:'x',at:bx});}
   if(by!==null){size.height=Math.max(pixelSize(g.item,0,0,layoutWidth).height,by-me.y);guides.push({axis:'y',at:by});}}
  Object.assign(g.item,size);placeWidgets();return;}
 // Toque: arrastar antes de segurar o tempo todo cancela (nada se move sem querer).
 if(!g.armed){if(Math.hypot(g.x-g.startX,g.y-g.startY)>8)finishGesture(true);return;}
 if(!g.dragging&&Math.hypot(g.x-g.startX,g.y-g.startY)<5)return;
 if(!g.dragging){g.dragging=true;g.widget.classList.add('widget-in-flight');document.body.classList.add('widget-moving');}
 const x=(g.x-rect.left)/scale,y=(g.y-rect.top)/scale;
 // Posição livre: o card vai para onde o ponteiro está (com ímã perto das bordas dos vizinhos). Os outros só descem se ficarem por baixo dele.
 if(!g.orig){const p=positions.get(g.item.id);g.orig={x:p?.x??0,y:p?.y??0,width:p?.width??g.width,height:p?.height??g.height};g.start=new Map([...positions].map(([id,r])=>[id,{...r}]));}
 // Troca de lugar: com o ponteiro em cima de outro card, os dois trocam de posição (cada um mantém o próprio tamanho).
 const over=[...g.start.values()].find(p=>p.id!==g.item.id&&x>=p.x&&x<=p.x+p.width&&y>=p.y&&y<=p.y+p.height);
 if(g.swap&&g.swap.id!==over?.id){const back=draft.find(i=>i.id===g.swap.id);if(back){back.x=g.swap.x;back.y=g.swap.y;}g.swap=null;}
 g.item.width=g.orig.width;g.item.height=g.orig.height;
 if(over){const target=draft.find(i=>i.id===over.id);if(target){if(!g.swap)g.swap={id:target.id,x:target.x,y:target.y};target.x=g.orig.x;target.y=g.orig.y;}g.item.x=over.x;g.item.y=over.y;}
 else{
  // Espaço vazio: posição livre com ímã; diminui só se não couber e recupera o tamanho num espaço maior.
  const s=dropTarget([...positions.values()].filter(p=>p.id!==g.item.id),{id:g.item.id,width:g.orig.width,height:g.orig.height},x-g.offsetX,y-g.offsetY,layoutWidth||grid.clientWidth,gapSize());
  g.item.x=s.x;g.item.y=s.y;g.item.width=s.width;g.item.height=s.height;
 }
 placeWidgets();g.widget.style.setProperty('transform','translate('+Math.max(0,Math.min((layoutWidth||grid.clientWidth)-g.width,x-g.offsetX))+'px,'+Math.max(0,y-g.offsetY)+'px)','important');
}
function finishGesture(cancel=false){
 if(!gesture)return;const g=gesture;
 showGuides([]);
 if(!cancel&&(g.dragging||g.type==='resize'))commit();
 gesture=null;clearTimeout(holdTimer);cancelAnimationFrame(scrollFrame);scrollFrame=0;g.widget.classList.remove('widget-armed');
 if(cancel)draft=g.before.map(x=>({...x}));
 g.widget.classList.remove('widget-in-flight');document.body.classList.remove('widget-moving','widget-resizing');
 if(g.widget.hasPointerCapture(g.pointer))g.widget.releasePointerCapture(g.pointer);
 paint();document.querySelector('[data-widget="'+g.item.id+'"]'+(g.type==='resize'?' .widget-resize':''))?.focus({preventScroll:true});
}
function chart(id,values){if(data.pending)return '<div class="chart-placeholder" role="status">'+(data.error?'Dados indisponíveis. Tente atualizar.':'Carregando dados…')+'</div>';if(id==='profitHours')return profitChart();const rows=chartRows(id,values.paidOrders),max=Math.max(1,...rows.map(r=>r[1]));if(!rows.some(r=>r[1]))return '<p class="fine">Nenhuma venda aprovada neste período e filtros.</p>';return '<div class="metric-bars">'+rows.map(([name,v])=>'<div><span>'+esc(name)+'</span><div class="metric-track"><i data-bar-width="'+Math.max(0,v/max*100)+'"></i></div><b>'+format(v,'number')+'</b></div>').join('')+'</div>';}
function profitChart(){
 const hourly=data.hourly;if(!hourly)return '<p class="hourly-message" role="status">Carregando gastos Meta por hora…</p>';
 if(!hourly.available)return '<p class="hourly-message" role="status">'+esc(hourly.message)+'</p>';
 const field=profitMode==='gross'?'grossProfit':'profit',bins=hourly.bins;
 const select='<select data-profit-mode aria-label="Base do lucro por horário"><option value="net" '+(profitMode==='net'?'selected':'')+'>Líquido</option><option value="gross" '+(profitMode==='gross'?'selected':'')+'>Bruto</option></select>';
 if(profitMode==='net'&&!hourly.netAvailable)return '<div class="hourly-heading">'+select+'</div><p class="hourly-message">Cadastre as taxas dos gateways para calcular o lucro líquido. O lucro bruto continua disponível.</p>';
 const min=Math.min(0,...bins.map(b=>b[field])),max=Math.max(0,...bins.map(b=>b[field])),range=Math.max(100,max-min),top=max===0?24:14,bottom=192,plot=bottom-top,base=top+max/range*plot;
 const y=v=>top+(max-v)/range*plot;
 const grid=[0,.25,.5,.75,1].map(n=>'<line x1="8" y1="'+(top+n*plot)+'" x2="1192" y2="'+(top+n*plot)+'" class="hourly-grid"/>').join('');
 const bars=bins.map((b,i)=>{const value=b[field],x=12+i*49.2,yy=value>=0?y(value):base,height=Math.abs(value)/range*plot,label=format(value,'money');return '<g><title>'+String(i).padStart(2,'0')+':00 · '+label+' · Gasto: '+format(b.spend,'money')+'</title><rect x="'+x+'" y="'+yy+'" width="27" height="'+(value===0?0:Math.max(1,height))+'" rx="2" class="'+(value>=0?'hourly-positive':'hourly-negative')+'"/><text x="'+(x+13.5)+'" y="'+(value>=0?Math.max(11,yy-5):Math.min(208,yy+height+11))+'" text-anchor="middle" class="hourly-value">'+(value===0?'':esc(label))+'</text><text x="'+(x+13.5)+'" y="231" text-anchor="middle" class="hourly-hour">'+String(i).padStart(2,'0')+':00</text></g>';}).join('');
 return '<div class="hourly-heading">'+select+'</div><div class="hourly-legend"><span><i class="hourly-positive"></i>Lucro +</span><span><i class="hourly-negative"></i>Prejuízo −</span></div><div class="hourly-scroll"><svg class="hourly-chart" viewBox="0 0 1200 245" preserveAspectRatio="none" role="img" aria-label="Lucro por hora em reais, fuso Fortaleza. '+(profitMode==='net'?'Após taxas do gateway.':'Antes das taxas do gateway.')+' Inclui imposto Meta configurado. Cada barra tem valor no tooltip.">'+grid+'<line x1="8" y1="'+base+'" x2="1192" y2="'+base+'" class="hourly-zero"/>'+bars+'</svg></div>';
}
export function needsHourlyData(){const current=ready?(editing?draft:layout):(()=>{mode=breakpoint();return saved();})();return current.some(x=>x.id==='profitHours');}
function paint(){if(!data)return;const values=data.pending?{paidOrders:[]}:dashboardValues(data),current=editing?draft:layout;$('edit-dashboard').disabled=Boolean(data.pending);$('overview').setAttribute('aria-busy',String(Boolean(data.pending&&!data.error)));document.body.classList.toggle('dashboard-editing',editing);document.getElementById('edit-dashboard')?.setAttribute('aria-pressed',String(editing));if(!editing){paletteOpen=false;selected=null;}$('dashboard-edit-bar').hidden=!editing;$('metric-palette').hidden=!editing||mode==='mobile'&&!paletteOpen;document.body.classList.toggle('metric-palette-open',editing&&mode==='mobile'&&paletteOpen);$('dashboard-edit-mode').textContent=mode==='mobile'?'· Celular':'· Desktop';
 if(editing){const groups=[...new Set(metrics.map(m=>m.group))];$('metric-palette').innerHTML='<div class="metric-palette-head"><h2>Métricas disponíveis</h2><button type="button" class="metric-palette-close" data-palette-close aria-label="Fechar lista de métricas">×</button></div><p>Adicione somente o que quiser acompanhar.</p>'+groups.map(group=>'<details open><summary>'+esc(group)+'</summary>'+metrics.filter(m=>m.group===group).map(m=>'<button type="button" data-add-metric="'+m.id+'" '+(current.some(x=>x.id===m.id)?'disabled':'')+' title="'+esc(m.id==='net'&&values.estimatedFees?'Inclui taxas estimadas conforme o gateway. '+m.note:m.note)+'">'+esc(m.label)+(m.kind==='unavailable'?'<small>Requer dados adicionais</small>':'')+'</button>').join('')+'</details>').join('')+'<p>Configuração salva neste navegador, separada para desktop e celular.</p>';}
 $('metrics').innerHTML=current.filter(x=>x.id!=='funnel').map((x)=>{const m=metrics.find(m=>m.id===x.id),index=current.indexOf(x),v=values[m.field],tone=m.id==='roi'&&v!=null?(v>1?'positive':v<1?'negative':''):['profit','margin','realProfit'].includes(m.id)&&v!=null?(v>0?'positive':v<0?'negative':''):m.id==='roas'&&v!=null&&v!==1?(v>1?'positive':'negative'):'';
 return '<article class="metric dashboard-widget '+tone+(m.kind==='chart'?' chart-widget':'')+'" data-widget="'+m.id+'" '+(editing?'tabindex="0" aria-description="Arraste para mover; no teclado use Alt e as setas (Shift para 1 pixel)."':'')+'>'+ (editing?controls(m.label):'')+'<label title="'+esc(m.id==='net'&&values.estimatedFees?'Inclui taxas estimadas conforme o gateway. '+m.note:m.note)+'">'+esc(m.label)+'</label>'+(m.kind==='chart'?chart(m.id,values):'<strong class="'+tone+'">'+format(v,m.kind)+'</strong><small>'+esc(m.kind==='unavailable'?m.note:m.id==='net'&&values.estimatedFees?'Inclui taxas estimadas conforme o gateway.':m.note)+'</small>')+'</article>';
 }).join('')||(!current.length?'<p class="fine">Nenhuma métrica selecionada. Use o lápis para personalizar.</p>':'');$('details-metrics').replaceChildren();
 for(const bar of $('metrics').querySelectorAll('[data-bar-width]'))bar.style.width=bar.dataset.barWidth+'%';
 const funnel=document.querySelector('.funnel-panel'),item=current.find(x=>x.id==='funnel');funnel.hidden=!item;funnel.classList.add('dashboard-widget');funnel.dataset.widget='funnel';funnel.draggable=false;funnel.tabIndex=editing?0:-1;funnel.style.order=String(current.findIndex(x=>x.id==='funnel'));funnel.style.setProperty('--widget-span',item?.size||2);funnel.style.setProperty('--widget-rows',item?.rows||3);funnel.querySelector('.widget-controls')?.remove();funnel.querySelector('.widget-resize')?.remove();if(editing)funnel.insertAdjacentHTML('afterbegin',controls('Funil de Conversão'));placeWidgets();markSelected();document.querySelector('.dashboard-top').classList.add('layout-ready');
}
function markSelected(){if(selected&&!(editing&&draft?.some(x=>x.id===selected)))selected=null;for(const el of document.querySelectorAll('.dashboard-top [data-widget]'))el.classList.toggle('widget-selected',editing&&el.dataset.widget===selected);}
export function renderDashboard(next){data=next;initialize();if(!gesture)paint();}

export function renderDashboardState(error=''){
 data={pending:true,error,orders:[],stats:{},meta:{available:false}};initialize();paint();
 $('funnel').innerHTML=renderFunnel([null,null,null,null,null],()=> '—',()=> '—');
}
