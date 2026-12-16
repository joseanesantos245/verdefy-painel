// Aviso no Resumo quando o lucro fica indisponível por falta de taxa: venda paga sem valor líquido do gateway
// e sem taxa cadastrada em Taxas (ou custo adicional que não pôde ser calculado). Nada é estimado por conta própria.
const names={codefy:'Codefy',umbrellapag:'UmbrellaPag',masterfy:'MasterFy',ironpay:'IronPay',flevopay:'FlevoPay',unipay:'UniPay',venuspay_pix:'VenusPay',invictuspay:'InvictusPay'};
export function showFeeNotice(data){
 const overview=document.getElementById('overview');if(!overview)return;
 let box=document.getElementById('fee-notice');
 const missing=(data?.orders||[]).filter(o=>o.missingFee);
 if(!missing.length){if(box)box.hidden=true;return;}
 if(!box){box=document.createElement('p');box.id='fee-notice';box.className='warning';box.setAttribute('role','status');box.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:0 0 14px;padding:12px 16px;border-radius:12px';overview.prepend(box);}
 const gateways=[...new Set(missing.map(o=>o.gateway).filter(Boolean))].map(g=>names[g]||g);
 const count=missing.length,sales=count===1?'1 venda paga':count+' vendas pagas';
 const text=gateways.length?'Lucro, ROI, margem, faturamento líquido e taxas indisponíveis: '+sales+' pelo gateway '+gateways.join(', ')+' sem taxa cadastrada (o gateway não informou o valor líquido). Cadastre a taxa para o painel calcular.':'Lucro, ROI, margem e taxas indisponíveis: '+sales+' sem taxa ou custo calculável. Confira a tela Taxas.';
 const span=document.createElement('span');span.textContent=text;span.style.flex='1 1 320px';
 const go=document.createElement('button');go.type='button';go.className='secondary';go.dataset.view='fees';go.textContent='Cadastrar taxa';
 box.replaceChildren(span,go);box.hidden=false;
}
