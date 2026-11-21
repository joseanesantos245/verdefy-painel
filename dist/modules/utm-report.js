import {summarize} from './model.js';

const fields=['Vendas','CPA','Gastos','Faturamento','Lucro','ROAS','Margem','ROI','Add to cart','CPI','CPC','CTR'];
const ratio=(a,b)=>a!=null && b>0 ? a/b : null;
const sum=(rows,key)=>rows.length && rows.every(r=>Number.isFinite(r[key])) ? rows.reduce((n,r)=>n+r[key],0) : null;

export function reportRows(data,key){
  const campaigns=key==='utm_campaign' ? data.campaignReports||[] : [];
  const groups=new Map();
  const group=(id,label)=>{
    if(!groups.has(id))groups.set(id,{label,orders:[],campaign:null});
    return groups.get(id);
  };
  for(const c of campaigns)group('id:'+c.id,c.name).campaign=c;
  for(const o of data.orders||[]){
    const touch=o.attribution?.last||o.attribution?.first||{};
    const matched=key==='utm_campaign' && o.campaign && groups.get('id:'+o.campaign.id);
    const label=touch[key]||'Sem '+key;
    (matched||group('utm:'+label,label)).orders.push(o);
  }
  return [...groups.values()].map(({label,orders,campaign})=>{
    const stats=campaign?.stats||summarize(orders,[],false);
    const meta=campaign?.meta;
    const cart=meta?.available ? (campaign.insightRows||[]).reduce((n,r)=>{
      const actions=r.actions||[];
      const action=['offsite_conversion.fb_pixel_add_to_cart','add_to_cart','omni_add_to_cart'].map(k=>actions.find(a=>a.action_type===k)).find(Boolean);
      return n+Number(action?.value||0);
    },0):null;
    return {label,paid:stats.paid,revenue:stats.revenue,net:stats.net,spend:stats.spend,profit:stats.profit,tax:stats.tax,clicks:stats.clicks,
      impressions:meta?.impressions??null,cart,checkouts:stats.checkouts};
  });
}

export function setupUtmReport(){
  const el=id=>document.getElementById(id);
  let data,display=[];
  const formats=['number','money','money','money','money','multiple','percent','percent','number','money','money','percent'];
  function values(r){
    return [r.paid,ratio(r.spend,r.paid),r.spend,r.revenue,r.profit,ratio(r.revenue,r.spend),ratio(r.profit,r.net),
      ratio(r.profit,r.spend==null?null:r.spend+r.tax),r.cart,ratio(r.spend,r.checkouts),ratio(r.spend,r.clicks),ratio(r.clicks,r.impressions)];
  }
  function row(r){
    return [r.label,...values(r).map((v,i)=>{
      if(v==null)return '—';
      switch(formats[i]){
        case 'money':return (v/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
        case 'percent':return (100*v).toLocaleString('pt-BR',{maximumFractionDigits:2})+'%';
        case 'multiple':return v.toLocaleString('pt-BR',{maximumFractionDigits:2})+'×';
        default:return v.toLocaleString('pt-BR');
      }
    })];
  }
  function render(){
    if(!data)return;
    const key=el('utm-group').value, query=el('utm-search').value.trim().toLocaleLowerCase();
    const rows=reportRows(data,key).filter(r=>r.label.toLocaleLowerCase().includes(query)).sort((a,b)=>b.revenue-a.revenue||a.label.localeCompare(b.label));
    const total={label:rows.length+' resultados'};
    for(const k of ['paid','revenue','net','spend','profit','tax','clicks','impressions','cart','checkouts'])total[k]=sum(rows,k);
    display=[[key.toUpperCase(),...fields],...rows.map(row),...(rows.length?[row(total)]:[])];
    const table=el('utm-table');
    table.replaceChildren();
    for(const [i,cells] of display.entries()){
      const tr=table.insertRow();
      for(const text of cells){
        const cell=document.createElement(i===0?'th':'td');
        cell.textContent=text;
        tr.append(cell);
      }
    }
    el('utm-empty').hidden=rows.length>0;
    el('utm-export').disabled=!rows.length;
  }
  el('utm-group').onchange=render;
  el('utm-search').oninput=render;
  el('utm-export').onclick=()=>{
    const csv=display.map(c=>c.map(v=>'"'+(/^[=+@\t\r-]/.test(v)?"'":'')+v.replaceAll('"','""')+'"').join(';')).join('\r\n');
    const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='verdefy-utms.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  return next=>{data=next;render();};
}
