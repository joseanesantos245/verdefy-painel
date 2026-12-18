// Tela Relatórios: vendas, gasto e lucro por dia, hora, criativo ou posicionamento, com os filtros do topo e exportação CSV.
import {expensesInPeriod} from './modules/expenses.js';import {roiFrom,roasFrom} from './modules/model.js';
const $=id=>document.getElementById(id);
const DAY=86400000;
const money=c=>c==null||!Number.isFinite(c)?'—':(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const ratio=(a,b)=>b?a/b:null;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let mode='day',report=null,expenses=null,busy=0,breakdown={};
const grouped=()=>mode==='creative'||mode==='placement';
const NAMES={day:['Dia','dia','Melhores dias','Pior dia'],hour:['Hora','hora','Melhores horários','Pior horário'],creative:['Criativo','criativo','Melhores criativos','Pior criativo'],placement:['Posicionamento','posicionamento','Melhores posicionamentos','Pior posicionamento']};
if($('reports')){
 const operationWide=q=>['business','account','campaign','project','products'].every(k=>(q.get(k)??'all')==='all');
 function rows(){
  if(grouped())return (breakdown[mode]||[]).map(g=>({...g,key:g.label}));
  if(!report)return [];
  if(mode==='hour')return report.bins.map(b=>({key:String(b.hour).padStart(2,'0')+'h',...b}));
  return (report.days||[]).map(d=>{const start=Date.parse(d.date+'T03:00:00Z'),exp=report.withExpenses&&expenses?expensesInPeriod(expenses,{start,end:start+DAY}).total:null;return {key:d.date.slice(8,10)+'/'+d.date.slice(5,7),date:d.date,...d,expenses:exp,realProfit:exp!=null&&d.profit!=null?d.profit-exp:null};});
 }
 const columns=()=>[
  ...(grouped()?[['key',NAMES[mode][0],'text'],...(mode==='creative'?[['ads','Anúncios','int']]:[]),['spend','Gastos','money'],['paid','Vendas','int'],['cpa','CPA','money'],['revenue','Faturamento','money'],['profit','Lucro','money'],['roas','ROAS','ratio'],['roi','ROI','ratio'],['clicks','Cliques','int'],['pix','Pix gerados','int']]:[
  ['key',NAMES[mode][0],'text'],['paid','Vendas','int'],['revenue','Faturamento','money'],['net','Líquido','money'],['spend','Gastos','money'],['tax','Imposto Meta','money'],['profit','Lucro','money'],['roas','ROAS','ratio'],['roi','ROI','ratio'],
  ...(mode==='day'&&report?.withExpenses?[['expenses','Despesas','money'],['realProfit','Lucro real','money']]:[])])
 ];
 const enrich=list=>list.map(r=>({...r,roas:r.spend?roasFrom(r.revenue,r.spend):null,roi:roiOf(r)}));
 // ROI espelhado: 1 = empate, lucro acima de 1, prejuízo de −1 para baixo (roiFrom em model.js).
 function roiOf(r){return r.spend?roiFrom(r.net,r.profit):null;}
 function cell(kind,v){if(kind==='text')return esc(v);if(kind==='int')return v==null?'—':Number(v).toLocaleString('pt-BR');if(kind==='ratio')return v==null||!Number.isFinite(v)?'—':v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});return money(v);}
 const tone=(id,v)=>v==null?'':id==='roi'?(v>1?'positive':v<1?'negative':''):['profit','realProfit'].includes(id)?(v>0?'positive':v<0?'negative':''):id==='roas'&&v!=null&&v!==1?(v>1?'positive':'negative'):'';
 function totals(list){const t={key:'Total'};for(const id of ['paid','revenue','net','spend','tax','expenses','ads','clicks','pix'])t[id]=list.some(r=>r[id]!=null)?list.reduce((a,r)=>a+(r[id]||0),0):null;t.profit=list.every(r=>r.profit!=null)?list.reduce((a,r)=>a+r.profit,0):null;t.realProfit=t.profit!=null&&t.expenses!=null?t.profit-t.expenses:null;t.roas=t.spend?roasFrom(t.revenue,t.spend):null;t.roi=roiOf(t);t.cpa=t.paid&&t.spend!=null?t.spend/t.paid:null;return t;}
 function chart(all){
  const list=grouped()?all.slice(0,24):all;
  const W=Math.max(900,list.length*36),H=160,max=Math.max(1,...list.flatMap(r=>[r.revenue||0,r.spend||0])),bw=Math.max(5,Math.min(14,(W/list.length-8)/2));
  const bars=list.map((r,i)=>{const x=i*(W/list.length)+(W/list.length)/2,h1=(r.revenue||0)/max*(H-28),h2=(r.spend||0)/max*(H-28);return '<g><title>'+esc(r.key)+' · Faturamento '+money(r.revenue)+' · Gastos '+money(r.spend)+' · Lucro '+money(r.profit)+'</title><rect class="bar-revenue" x="'+(x-bw-1)+'" y="'+(H-18-h1)+'" width="'+bw+'" height="'+Math.max(0,h1)+'" rx="2"/><rect class="bar-spend" x="'+(x+1)+'" y="'+(H-18-h2)+'" width="'+bw+'" height="'+Math.max(0,h2)+'" rx="2"/><circle class="dot-'+((r.profit||0)>=0?'up':'down')+'" cx="'+x+'" cy="'+(H-8)+'" r="2.5"/>'+(list.length<=31&&(mode!=='hour'||i%2===0)?'<text x="'+x+'" y="'+(H)+'" text-anchor="middle">'+esc(String(r.key).slice(0,grouped()?10:8))+'</text>':'')+'</g>';}).join('');
  return '<div class="report-legend"><span class="lg-revenue">Faturamento</span><span class="lg-spend">Gastos</span><span class="lg-profit">Lucro do período (bolinha verde/vermelha)</span></div><svg viewBox="0 0 '+W+' '+(H+4)+'" preserveAspectRatio="none" role="img" aria-label="Faturamento e gastos por '+NAMES[mode][1]+'">'+bars+'</svg>';
 }
 function insights(list){
  const withSales=list.filter(r=>r.profit!=null&&(r.spend>0||r.revenue>0));if(!withSales.length)return '';
  const best=withSales.filter(r=>r.profit>0).sort((a,b)=>b.profit-a.profit).slice(0,3),worst=[...withSales].sort((a,b)=>a.profit-b.profit)[0];
  const label=NAMES[mode][2];
  return '<div class="insight"><small>'+label+' (lucro)</small><strong>'+(best.length?best.map(r=>esc(r.key)+' · '+money(r.profit)).join('<br>'):'Nenhum '+NAMES[mode][1]+' com lucro')+'</strong></div>'+(worst&&worst.profit<0?'<div class="insight is-bad"><small>'+NAMES[mode][3]+'</small><strong>'+esc(worst.key)+' · '+money(worst.profit)+'</strong></div>':'')+'<div class="insight"><small>Vendas no período</small><strong>'+list.reduce((a,r)=>a+(r.paid||0),0).toLocaleString('pt-BR')+'</strong></div>';
 }
 function paint(){
  for(const b of document.querySelectorAll('[data-report-mode]')){const on=b.dataset.reportMode===mode;b.classList.toggle('selected',on);b.setAttribute('aria-selected',String(on));}
  const list=enrich(rows());$('report-csv').disabled=!list.length;
  if(!list.length){$('report-chart').innerHTML='';$('report-table').innerHTML='';$('report-insights').innerHTML='';return;}
  $('report-insights').innerHTML=insights(list);$('report-chart').innerHTML=chart(list);
  const cols=columns(),t=totals(list);
  $('report-table').innerHTML='<table class="report-table"><thead><tr>'+cols.map(c=>'<th>'+c[1]+'</th>').join('')+'</tr></thead><tbody>'+list.map(r=>'<tr'+(r.spend||r.revenue?'':' class="row-idle"')+'>'+cols.map(([id,,k])=>'<td class="'+tone(id,r[id])+'">'+cell(k,r[id])+'</td>').join('')+'</tr>').join('')+'</tbody><tfoot><tr class="totals-row">'+cols.map(([id,,k])=>'<td class="'+tone(id,t[id])+'">'+cell(k,t[id])+'</td>').join('')+'</tr></tfoot></table>';
  $('report-note').textContent=grouped()?(mode==='creative'?'Criativos agrupados pelo nome do anúncio (ex.: "img (12)") em todas as campanhas; vendas ligadas pelo ID exato do anúncio no link (utm_content).':'Posicionamento da venda vem do link (utm_term = {{placement}}); gasto pelo detalhamento da Meta. Vendas sem esse campo aparecem em "Sem posicionamento no link".'):(report.estimatedFees?'Parte do líquido é estimada (taxa do gateway não informada). ':'')+(report.netAvailable===false?'Lucro indisponível: há vendas sem taxa configurada. ':'')+(mode==='day'&&!report.withExpenses?'Despesas e Lucro real aparecem sem filtros de conta, campanha ou produto. ':'')+'Horários no fuso da loja (Fortaleza). Gastos da Meta convertidos para reais.';
 }
 async function load(){
  const make=window.__verdefyQuery;if(!make){$('report-message').textContent='Carregando filtros do painel…';setTimeout(load,500);return;}
  if(grouped())return loadBreakdown();
  const q=make(),seq=++busy;$('report-message').textContent='Carregando relatório…';$('report-refresh').disabled=true;
  try{
   const [r,e]=await Promise.all([fetch('/api/dashboard?'+new URLSearchParams({...Object.fromEntries(q),phase:'hourly'}),{cache:'no-store'}),operationWide(q)?fetch('/api/expenses',{cache:'no-store'}).then(x=>x.ok?x.json():null).catch(()=>null):Promise.resolve(null)]);
   const d=await r.json().catch(()=>({}));if(seq!==busy)return;
   if(!r.ok)throw Error(d.message||'Não foi possível carregar o relatório.');
   if(!d.hourly?.available){report=null;paint();$('report-message').textContent=d.hourly?.message||'Relatório indisponível para este período.';return;}
   expenses=e?.expenses||null;report={...d.hourly,withExpenses:!!expenses};
   $('report-message').textContent='';paint();
  }catch(err){if(seq!==busy)return;report=null;paint();$('report-message').textContent=err.message;}
  finally{if(seq===busy)$('report-refresh').disabled=false;}
 }
 async function loadBreakdown(){
  const make=window.__verdefyQuery;if(!make){setTimeout(loadBreakdown,500);return;}
  const q=make(),seq=++busy,which=mode;$('report-message').textContent='Carregando relatório por '+NAMES[which][1]+'…';$('report-refresh').disabled=true;
  try{const r=await fetch('/api/dashboard?'+new URLSearchParams({...Object.fromEntries(q),phase:'breakdown',by:which==='creative'?'ad':'placement'}),{cache:'no-store'});const d=await r.json().catch(()=>({}));if(seq!==busy)return;if(!r.ok)throw Error(d.message||'Não foi possível carregar o relatório.');breakdown[which]=d.rows||[];$('report-message').textContent=d.message||(d.rows?.length?'':'Sem gasto nem vendas para este período e filtros.');if(mode===which)paint();}
  catch(err){if(seq!==busy)return;breakdown[which]=[];paint();$('report-message').textContent=err.message;}
  finally{if(seq===busy)$('report-refresh').disabled=false;}
 }
 function csv(){
  const list=enrich(rows());if(!list.length)return;const cols=columns(),t=totals(list);
  const num=(k,v)=>v==null||!Number.isFinite(v)?'':k==='money'?(v/100).toFixed(2).replace('.',','):k==='ratio'?v.toFixed(2).replace('.',','):String(v);
  const line=r=>cols.map(([id,,k])=>{const v=id==='key'?String(mode==='day'&&r.date?r.date:r.key):num(k,r[id]);return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}).join(';');
  const text='﻿'+cols.map(c=>c[1]).join(';')+'\n'+list.map(line).join('\n')+'\n'+line(t)+'\n';
  const q=window.__verdefyQuery?.(),name='verdefy-relatorio-por-'+NAMES[mode][1]+'-'+(q?.get('since')||q?.get('preset')||'periodo')+'.csv';
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);
 }
 for(const b of document.querySelectorAll('[data-report-mode]'))b.onclick=()=>{mode=b.dataset.reportMode;$('report-message').textContent='';paint();if(grouped()&&!breakdown[mode])loadBreakdown();};
 $('report-refresh').onclick=load;$('report-csv').onclick=csv;
 document.addEventListener('verdefy:view',e=>{if(e.detail==='reports')load();});
 // Filtros do topo mudaram: o painel recarrega e avisa; se a tela estiver aberta, o relatório acompanha.
 document.addEventListener('verdefy:data-complete',()=>{breakdown={};if(!$('reports').hidden)load();});
}
