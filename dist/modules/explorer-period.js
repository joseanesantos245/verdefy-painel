export function explorerPeriod(preset,now=Date.now()){
 const today=new Date(now-10800000).toISOString().slice(0,10),shift=n=>new Date(Date.parse(today+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
 let since=today,until=today;
 if(preset==='yesterday')since=until=shift(-1);
 else if(preset==='last7')since=shift(-6);
 else if(preset==='month')since=today.slice(0,7)+'-01';
 else if(preset==='lastmonth'){until=new Date(Date.parse(today.slice(0,7)+'-01T12:00:00Z')-86400000).toISOString().slice(0,10);since=until.slice(0,7)+'-01';}
 else if(preset==='maximum'){const d=new Date(today+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()-36);since=d.toISOString().slice(0,10);}
 else if(preset!=='today')throw Error('Período inválido.');
 return {since,until};
}
