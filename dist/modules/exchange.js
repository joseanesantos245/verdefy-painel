// Cotacao publica, sem credenciais. Usa a ultima PTAX de venda disponivel na data atual.
// currency: USD (padrão), EUR ou outra moeda com PTAX no BCB. Cada moeda tem o seu cache.
const caches=new Map();
export async function exchangeQuote(send=fetch,now=Date.now(),currency='USD'){
 currency=String(currency||'USD').toUpperCase();if(!/^[A-Z]{3}$/.test(currency)||currency==='BRL')throw Error('Moeda invalida.');
 let cached=caches.get(currency);const keep=v=>{caches.set(currency,v);return v;};
 const today=new Date(now-10800000).toISOString().slice(0,10);
 if(cached?.day===today&&now-cached.fetchedAt<1800000)return cached;
 const fmt=d=>d.slice(5,7)+'-'+d.slice(8,10)+'-'+d.slice(0,4);
 const start=new Date(Date.parse(today+'T12:00:00Z')-10*86400000).toISOString().slice(0,10);
 const dollar=currency==='USD',url=new URL('https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/'+(dollar?'CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)':'CotacaoMoedaPeriodo(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)'));
 url.search=new URLSearchParams({...(dollar?{}:{'@moeda':"'"+currency+"'",'$filter':"tipoBoletim eq 'Fechamento'"}),'@dataInicial':"'"+fmt(start)+"'",'@dataFinalCotacao':"'"+fmt(today)+"'",'$format':'json','$orderby':'dataHoraCotacao desc','$top':'1','$select':'cotacaoVenda,dataHoraCotacao'}).toString().replaceAll('+','%20');
 // Tenta duas vezes; se o BCB falhar, usa a última cotação válida de até 4 dias (marcada como stale).
 let r=null;for(let attempt=0;attempt<2&&!r?.ok;attempt++){try{r=await send(url,{signal:AbortSignal.timeout(6000),redirect:'manual'});}catch{r=null;}}
 // O BCB recusa (403) consultas vindas da Cloudflare: a mesma PTAX de fechamento é lida pela BrasilAPI, que republica os boletins do BCB.
 if(!r?.ok){const mirror=await brasilApiPtax(send,today,start,currency);if(mirror)return keep({day:today,currency,...mirror,fetchedAt:now,previousDay:mirror.date!==today});if(cached&&now-cached.fetchedAt<4*86400000)return {...cached,stale:true};throw Error('Cotacao BCB indisponivel.');}
 const row=(await r.json()).value?.[0],rate=Number(row?.cotacaoVenda);
 if(!Number.isFinite(rate)||rate<=0||!/^\d{4}-\d{2}-\d{2}/.test(row?.dataHoraCotacao||'')||row.dataHoraCotacao.slice(0,10)>today||row.dataHoraCotacao.slice(0,10)<start)throw Error('Cotacao BCB invalida.');
 return keep({day:today,currency,rate,date:row.dataHoraCotacao.slice(0,10),timestamp:row.dataHoraCotacao,source:'BCB PTAX venda',fetchedAt:now,previousDay:row.dataHoraCotacao.slice(0,10)!==today});
}
// Boletim "FECHAMENTO PTAX" do dia útil mais recente disponível na BrasilAPI (que não serve o dia de hoje: normalmente o fechamento de ontem), dentro da mesma janela de 10 dias. Nada inventado: sem fechamento válido, devolve null.
async function brasilApiPtax(send,today,start,currency='USD'){
 for(let day=today,tries=0;day>=start&&tries<6;tries++){
  // A BrasilAPI não serve o dia de hoje (400 NO_TODAY_DATE): segue para o dia anterior. Falha de rede encerra.
  let d=null;try{const r=await send('https://brasilapi.com.br/api/cambio/v1/cotacao/'+currency+'/'+day,{signal:AbortSignal.timeout(6000),redirect:'manual'});if(r?.ok)d=await r.json();else d={};}catch{return null;}
  const close=(d.cotacoes||[]).filter(c=>c.tipo_boletim==='FECHAMENTO PTAX').at(-1),rate=Number(close?.cotacao_venda),at=String(close?.data_hora_cotacao||'');
  if(Number.isFinite(rate)&&rate>0&&/^\d{4}-\d{2}-\d{2}/.test(at)&&at.slice(0,10)<=today&&at.slice(0,10)>=start)return {rate,date:at.slice(0,10),timestamp:at,source:'BCB PTAX venda (via BrasilAPI)'};
  day=new Date(Date.parse(day+'T12:00:00Z')-86400000).toISOString().slice(0,10);
 }
 return null;
}
export function convertInsights(rows,accounts,quote){
 return rows.map(row=>{const currency=accounts.find(a=>a.id===row.account_id)?.currency||row.currency;
 // quote: cotação do dólar ({rate}) ou mapa por moeda ({USD:{rate},EUR:{rate}}).
 const rate=currency==='BRL'?1:quote?.[currency]?.rate??(currency==='USD'?quote?.rate:null);
 if(!Number.isFinite(rate)||rate<=0)throw Error('Conversao indisponivel para '+(currency||'moeda desconhecida')+'.');
 const out={...row,...(accounts.find(a=>a.id===row.account_id)?.taxPercent!==undefined?{taxPercent:accounts.find(a=>a.id===row.account_id).taxPercent}:{}),nativeSpend:row.spend,nativeCurrency:currency,currency:'BRL'};
 for(const key of ['spend','cpm','cost_per_inline_link_click'])if(row[key]!=null){const value=Number(row[key]);if(!Number.isFinite(value)||value<0)throw Error('Valor Meta invalido.');out[key]=String(value*rate);}
 if(row.action_values)out.action_values=row.action_values.map(a=>({...a,value:String(Number(a.value)*rate)}));
 return out;
 });
}
export function clearExchangeCache(){caches.clear();}
