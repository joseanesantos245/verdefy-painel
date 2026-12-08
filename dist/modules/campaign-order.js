// Ordem das campanhas no seletor: primeiro as que estão gastando (maior gasto no período em cima),
// depois as ativas ainda sem gasto, e por fim as demais na ordem original. Casamento só por conta + ID exatos.
const ACTIVE=new Set(['ACTIVE']);
const key=(account,id)=>String(account)+':'+String(id);
export function orderCampaignOptions(campaigns,reports=[]){
 const spend=new Map();
 for(const r of reports||[]){const value=Number(r?.stats?.spend);if(r?.id&&r?.account_id&&Number.isFinite(value)&&value>0)spend.set(key(r.account_id,r.id),value);}
 const rank=c=>spend.has(key(c.account_id,c.id))?0:ACTIVE.has(c.effective_status||c.status)?1:2;
 return campaigns.map((c,index)=>({c,index,rank:rank(c),spend:spend.get(key(c.account_id,c.id))||0}))
  .sort((a,b)=>a.rank-b.rank||b.spend-a.spend||a.index-b.index)
  .map(x=>({...x.c,spending:x.rank===0,active:x.rank<=1}));
}
