// Aviso no Resumo sobre taxas de gateway.
// - feeUnknown: venda paga sem valor líquido do gateway e sem taxa cadastrada. O lucro/ROI aparece, estimado sem
//   descontar taxa de gateway; o aviso deixa isso claro e leva à tela Taxas.
// - missingFee: custo adicional que não pôde ser calculado; aí o lucro fica indisponível (nada é inventado).
const names={codefy:'Codefy',umbrellapag:'UmbrellaPag',masterfy:'MasterFy',ironpay:'IronPay',flevopay:'FlevoPay',unipay:'UniPay',venuspay_pix:'VenusPay',invictuspay:'InvictusPay'};
const paid=o=>o.payment_status==='PAID'&&o.paidInPeriod!==false;
export function showFeeNotice(data){
 const overview=document.getElementById('overview');if(!overview)return;
 let box=document.getElementById('fee-notice');
 const orders=(data?.orders||[]).filter(paid),blocked=orders.filter(o=>o.missingFee),unknown=orders.filter(o=>o.feeUnknown&&!o.missingFee);
 if(!blocked.length&&!unknown.length){if(box)box.hidden=true;return;}
 if(!box){box=document.createElement('p');box.id='fee-notice';box.className='warning';box.setAttribute('role','status');box.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:0 0 14px;padding:12px 16px;border-radius:12px';overview.prepend(box);}
 const sales=n=>n===1?'1 venda paga':n+' vendas pagas';
 const gateways=list=>[...new Set(list.map(o=>o.gateway).filter(Boolean))].map(g=>names[g]||g).join(', ');
 const text=blocked.length?'Lucro, ROI e margem indisponíveis: '+sales(blocked.length)+' com custo adicional que não pôde ser calculado. Confira a tela Taxas.'
  :'Lucro e ROI calculados sem a taxa do gateway '+(gateways(unknown)||'informado')+' ('+sales(unknown.length)+' sem taxa cadastrada e sem valor líquido). Cadastre a taxa para o lucro descontá-la.';
 const span=document.createElement('span');span.textContent=text;span.style.flex='1 1 320px';
 const go=document.createElement('button');go.type='button';go.className='secondary';go.dataset.view='fees';go.textContent='Cadastrar taxa';
 box.replaceChildren(span,go);box.hidden=false;
}
