// "Melhor funil" do Resumo: a campanha que mais deu retorno no período, entre as que estão no filtro atual.
// Ordem: maior lucro; empate (ou lucro indisponível) → mais vendas aprovadas → maior faturamento líquido.
// Só entram campanhas com venda aprovada atribuída por ID exato (nada por nome parecido).
const num=v=>v==null||!Number.isFinite(Number(v))?null:Number(v);
export function bestCampaign(reports){
  const list=(reports||[]).filter(r=>r?.id&&num(r.stats?.paid)>0);
  if(!list.length)return null;
  const key=r=>[num(r.stats.profit)??-Infinity,num(r.stats.paid)??0,num(r.stats.net)??-Infinity];
  list.sort((a,b)=>{const x=key(a),y=key(b);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return y[i]-x[i];return 0;});
  const best=list[0],profit=num(best.stats.profit);
  return {campaign:best,ranked:list,criterion:profit==null?'vendas aprovadas':'lucro'};
}
