// Mensagens personalizadas de lucro/prejuízo (estilo "Prejuízo de R$ 120,00 · Já é hora do almoço…").
// O servidor confere o lucro de HOJE em horários fixos (horário de Brasília) usando o mesmo cálculo do Resumo
// e enfileira um aviso só para os aparelhos que ligaram a opção. Sem gasto Meta/cotação confiável, não envia nada:
// nenhum lucro é inventado.
import {initPush} from './push-settings.js';

const OFFSET=3*3600000; // America/Sao_Paulo e America/Fortaleza: UTC-3, sem horário de verão.
const WINDOW=10*60000;  // tenta por até 10 minutos depois do horário (falha da Meta = nova tentativa no minuto seguinte).
export const alertSlots=[
 {id:'manha',h:9,m:0},
 {id:'almoco',h:12,m:0},
 {id:'tarde',h:15,m:0},
 {id:'fim-tarde',h:18,m:0},
 {id:'noite',h:21,m:0},
 {id:'fechamento',h:23,m:30},
];

const messages={
 manha:{
  loss:['Bom dia! O dia começou no vermelho. Vale dar uma olhada nas campanhas.','Café na mão e prejuízo logo cedo. Melhor conferir antes que cresça.'],
  profit:['Bom dia! O dia já começou no azul. Continue assim!','Começo de dia positivo. Bora manter o ritmo!'],
 },
 almoco:{
  loss:['Já é hora do almoço e você está com esse prejuízo. É melhor verificar.','Meio-dia e ainda no vermelho. Que tal revisar as campanhas antes de almoçar?'],
  profit:['Hora do almoço com lucro no bolso. Bom apetite!','Meio-dia e já no azul. Almoce tranquilo!'],
 },
 tarde:{
  loss:['A tarde chegou e o prejuízo continua. Dá tempo de virar o jogo.','Metade da tarde no vermelho. Confira o que está gastando sem vender.'],
  profit:['Tarde positiva! As vendas estão compensando.','Seguimos no azul nesta tarde. Belo trabalho!'],
 },
 'fim-tarde':{
  loss:['Fim de tarde e ainda no prejuízo. Hora de decidir o que pausar.','O expediente está acabando e o saldo está negativo. Vale uma revisão.'],
  profit:['Fim de tarde no lucro. Dia bem encaminhado!','Expediente terminando com saldo positivo. Excelente!'],
 },
 noite:{
  loss:['A noite chegou e o prejuízo continua. Ainda dá tempo de ajustar.','Noite no vermelho. Confira as campanhas antes de dormir.'],
  profit:['Boa noite! O dia está fechando no azul.','Noite positiva. As vendas fizeram valer o investimento!'],
 },
 fechamento:{
  loss:['O dia está acabando no prejuízo. Amanhã é uma nova chance!','Fechamento do dia no vermelho. Revise as campanhas para amanhã.'],
  profit:['O dia está fechando com lucro. Parabéns!','Dia encerrado no azul. Descanse, você mereceu!'],
 },
};

export const localDay=now=>new Date(now-OFFSET).toISOString().slice(0,10);
export function dueSlot(now=Date.now()){
 const local=new Date(now-OFFSET),minutes=local.getUTCHours()*60+local.getUTCMinutes(),day=localDay(now);
 for(const slot of alertSlots){const start=slot.h*60+slot.m;if(minutes>=start&&minutes<start+WINDOW/60000)return {slot,day};}
 return null;
}
const brl=cents=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100).replace(/\s/g,' ');
const pick=(list,seed)=>{let h=0;for(const c of seed)h=(h*31+c.charCodeAt(0))>>>0;return list[h%list.length];};

// data = resposta de /api/dashboard?preset=today. Retorna null quando o lucro não é confiável ou não houve movimento.
export function alertNotice(data,{slot,day}){
 const s=data?.stats,meta=data?.meta;
 if(!s||!meta?.available||meta.conversionAvailable===false||!Number.isFinite(s.profit)||!Number.isFinite(s.spend))return null;
 if(!s.spend&&!s.paid)return null;
 const loss=s.profit<0,kind=loss?'loss':'profit';
 const title=loss?'Prejuízo de '+brl(-s.profit):s.profit>0?'Lucro de '+brl(s.profit):'Lucro zerado hoje';
 const text=pick(messages[slot.id][kind],day+slot.id);
 const line='Faturamento '+brl(Number(s.revenue)||0)+' · Anúncios '+brl(s.spend);
 return {title,body:text+'\n'+line,tag:'verdefy-profit'};
}

// loadDashboard: função que devolve o JSON do Resumo de hoje (todas as lojas/contas).
export async function profitAlerts(db,loadDashboard,now=Date.now()){
 const due=dueSlot(now);if(!due)return {sent:0,reason:'fora do horário'};
 await initPush(db);
 const eventId='profit:'+due.day+':'+due.slot.id;
 const devices=(await db.prepare("SELECT d.id FROM push_devices d JOIN push_preferences p ON p.device_id=d.id WHERE p.profit_alerts=1 AND NOT EXISTS(SELECT 1 FROM push_outbox o WHERE o.event_id=? AND o.device_id=d.id)").bind(eventId).all()).results;
 if(!devices.length)return {sent:0,reason:'nenhum aparelho pendente'};
 const notice=alertNotice(await loadDashboard(),due);
 if(!notice)return {sent:0,reason:'lucro indisponível ou sem movimento'};
 let queued=0;
 for(const device of devices){const r=await db.prepare("INSERT INTO push_outbox(event_id,device_id,body,state,at) VALUES(?,?,?,'pending',?) ON CONFLICT(event_id,device_id) DO NOTHING").bind(eventId,device.id,JSON.stringify(notice),now).run();queued+=Number(r.meta.changes)||0;}
 return {sent:queued,eventId};
}
