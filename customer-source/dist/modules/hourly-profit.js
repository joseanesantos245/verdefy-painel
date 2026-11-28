// Meta reports account-local hourly buckets. Normalize them to the store day (Fortaleza).
const HOUR=3600000,DAY=24*HOUR;
const localParts=(at,zone)=>Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(at).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
const localDate=(at,zone)=>{const p=localParts(at,zone);return p.year+'-'+p.month+'-'+p.day;};
export function hourlyRange(period,zone){
 if(!Number.isFinite(period.start)||!Number.isFinite(period.end)||period.start<=0||period.end<=period.start||period.end-period.start>31*DAY)throw Error('Para Lucro / Horário, selecione até 31 dias.');
 if(!zone)throw Error('A Meta não informou o fuso da conta.');
 return {since:localDate(period.start,zone),until:localDate(period.end-1,zone)};
}
export function bucketTime(date,hour,zone){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||!/^([01]\d|2[0-3]):00:00 - ([01]\d|2[0-3]):59:59$/.test(hour||'')||hour.slice(0,2)!==hour.slice(11,13))throw Error('Horário Meta inválido.');
 const base=Date.parse(date+'T'+hour.slice(0,2)+':00:00Z');
 const offsets=new Set([-12,0,12].map(h=>{const at=base+h*HOUR,p=localParts(at,zone);return Date.parse(p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':00:00Z')-at;}));
 const candidates=[...offsets].map(offset=>base-offset).filter(at=>{const p=localParts(at,zone);return p.year+'-'+p.month+'-'+p.day===date&&p.hour===hour.slice(0,2);});
 if(candidates.length!==1)throw Error('Horário ambíguo na mudança de fuso; escolha outro período.');
 return candidates[0];
}
export function hourlyProfit(orders,rows,accounts,exchange,period){
 const bins=Array.from({length:24},(_,hour)=>({hour,revenue:0,net:0,spend:0,tax:0,grossProfit:0,profit:0})),raw=Array(24).fill(0),rawTax=Array(24).fill(0);
 const rawDays=new Map();
 for(const row of rows){
  const account=accounts.find(a=>a.id===row.account_id);if(!account)throw Error('Conta horária não autorizada.');
  const at=bucketTime(row.date_start,row.hourly_stats_aggregated_by_advertiser_time_zone,account.timezone_name);
  if(at<period.start||at>=period.end)continue;
  const rate=account.currency==='BRL'?1:account.currency==='USD'?exchange?.rate:null,spend=Number(row.spend);
  if(!rate||!Number.isFinite(spend)||spend<0)throw Error('Gasto horário ou câmbio indisponível.');
  const h=new Date(at-3*HOUR).getUTCHours();raw[h]+=spend*rate*100;rawTax[h]+=spend*rate*(account.taxPercent??12);const day=new Date(at-3*HOUR).toISOString().slice(0,10),d=rawDays.get(day)||{spend:0,tax:0};d.spend+=spend*rate*100;d.tax+=spend*rate*(account.taxPercent??12);rawDays.set(day,d);
 }
 // Cumulative rounding keeps the sum of hourly cents equal to the converted total.
 let cumulative=0,previous=0,taxTotal=0,cumulativeTax=0;
 for(let h=0;h<24;h++){cumulative+=raw[h];const rounded=Math.round(cumulative);bins[h].spend=rounded-previous;previous=rounded;cumulativeTax+=rawTax[h];const tax=Math.round(cumulativeTax);bins[h].tax=tax-taxTotal;taxTotal=tax;}
 const days=periodDays(period).map(date=>{const d=rawDays.get(date);return {date,spend:d?Math.round(d.spend):0,tax:d?Math.round(d.tax):0};});
 return applyHourlySales(orders,bins,period,days);
}
// Dias do período no fuso da loja (UTC-3), para o relatório diário.
function periodDays(period){const out=[];for(let t=Date.parse(new Date(period.start-3*HOUR).toISOString().slice(0,10)+'T00:00:00Z'),end=period.end-1-3*HOUR;t<=end&&out.length<62;t+=DAY)out.push(new Date(t).toISOString().slice(0,10));return out;}
function applyHourlySales(orders,spendBins,period,spendDays=[]){
 const bins=spendBins.map(b=>({hour:b.hour,spend:b.spend,tax:b.tax,paid:0,revenue:0,net:0,grossProfit:0,profit:0}));
 const days=spendDays.map(d=>({date:d.date,spend:d.spend,tax:d.tax,paid:0,revenue:0,net:0,grossProfit:0,profit:0})),dayOf=new Map(days.map(d=>[d.date,d]));
 let estimatedFees=false,netAvailable=true;
 for(const o of orders){if(o.payment_status!=='PAID'||o.paidInPeriod===false)continue;
  if(!Number.isFinite(o.paid_at))throw Error('Uma venda não tem data de pagamento confirmada.');
  if(o.paid_at<period.start||o.paid_at>=period.end)continue;
  const bin=bins[new Date(o.paid_at-3*HOUR).getUTCHours()],day=dayOf.get(new Date(o.paid_at-3*HOUR).toISOString().slice(0,10));bin.revenue+=o.amount;bin.paid++;if(day){day.revenue+=o.amount;day.paid++;}
  if(o.missingFee){netAvailable=false;continue;}
  const real=Number.isSafeInteger(o.netAmount),net=real?o.netAmount:Number.isSafeInteger(o.estimatedNetAmount)?o.estimatedNetAmount:Math.max(0,o.amount-Math.round(o.amount*.0799)-149);
  bin.net+=net-(o.additionalCosts||0);if(day)day.net+=net-(o.additionalCosts||0);if(!real)estimatedFees=true;
 }
 for(const b of [...bins,...days]){b.grossProfit=b.revenue-b.spend-b.tax;b.profit=netAvailable?b.net-b.spend-b.tax:null;}
 return {available:true,timezone:'America/Fortaleza',estimatedFees,netAvailable,bins,days};
}

// Preserve the exact sales snapshot displayed in the summary while hourly Meta reads finish later.
export function alignHourlySales(hourly,orders,period){
 if(!hourly?.available)return hourly;
 if(!Array.isArray(hourly.bins)||hourly.bins.length!==24||hourly.bins.some((b,i)=>b.hour!==i||!Number.isSafeInteger(b.spend)||b.spend<0||!Number.isSafeInteger(b.tax)||b.tax<0))throw Error('Relatório horário inválido.');
 const days=Array.isArray(hourly.days)?hourly.days.filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d?.date||'')&&Number.isSafeInteger(d.spend)&&Number.isSafeInteger(d.tax)):[];
 return {...hourly,...applyHourlySales(orders,hourly.bins,period,days)};
}
