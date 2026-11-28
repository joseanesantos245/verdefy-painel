// Cotacao publica, sem credenciais. Usa a ultima PTAX de venda disponivel na data atual.
let cached;
export async function exchangeQuote(send=fetch,now=Date.now()){
 const today=new Date(now-10800000).toISOString().slice(0,10);
 if(cached?.day===today&&now-cached.fetchedAt<1800000)return cached;
 const fmt=d=>d.slice(5,7)+'-'+d.slice(8,10)+'-'+d.slice(0,4);
 const start=new Date(Date.parse(today+'T12:00:00Z')-10*86400000).toISOString().slice(0,10);
 const url=new URL('https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)');
 url.search=new URLSearchParams({'@dataInicial':"'"+fmt(start)+"'",'@dataFinalCotacao':"'"+fmt(today)+"'",'$format':'json','$orderby':'dataHoraCotacao desc','$top':'1','$select':'cotacaoVenda,dataHoraCotacao'}).toString().replaceAll('+','%20');
 // Tenta duas vezes; se o BCB falhar, usa a última cotação válida de até 4 dias (marcada como stale).
 let r=null;for(let attempt=0;attempt<2&&!r?.ok;attempt++){try{r=await send(url,{signal:AbortSignal.timeout(6000),redirect:'manual'});}catch{r=null;}}
 if(!r?.ok){if(cached&&now-cached.fetchedAt<4*86400000)return {...cached,stale:true};throw Error('Cotacao BCB indisponivel.');}
 const row=(await r.json()).value?.[0],rate=Number(row?.cotacaoVenda);
 if(!Number.isFinite(rate)||rate<=0||!/^\d{4}-\d{2}-\d{2}/.test(row?.dataHoraCotacao||'')||row.dataHoraCotacao.slice(0,10)>today||row.dataHoraCotacao.slice(0,10)<start)throw Error('Cotacao BCB invalida.');
 return cached={day:today,rate,date:row.dataHoraCotacao.slice(0,10),timestamp:row.dataHoraCotacao,source:'BCB PTAX venda',fetchedAt:now,previousDay:row.dataHoraCotacao.slice(0,10)!==today};
}
export function convertInsights(rows,accounts,quote){
 return rows.map(row=>{const currency=accounts.find(a=>a.id===row.account_id)?.currency||row.currency;
 const rate=currency==='BRL'?1:currency==='USD'?quote?.rate:null;
 if(!Number.isFinite(rate)||rate<=0)throw Error('Conversao indisponivel para '+(currency||'moeda desconhecida')+'.');
 const out={...row,...(accounts.find(a=>a.id===row.account_id)?.taxPercent!==undefined?{taxPercent:accounts.find(a=>a.id===row.account_id).taxPercent}:{}),nativeSpend:row.spend,nativeCurrency:currency,currency:'BRL'};
 for(const key of ['spend','cpm','cost_per_inline_link_click'])if(row[key]!=null){const value=Number(row[key]);if(!Number.isFinite(value)||value<0)throw Error('Valor Meta invalido.');out[key]=String(value*rate);}
 if(row.action_values)out.action_values=row.action_values.map(a=>({...a,value:String(Number(a.value)*rate)}));
 return out;
 });
}
export function clearExchangeCache(){cached=undefined;}
