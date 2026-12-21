const KEY='verdefy.navigation.v1';
const views=['overview','explorer','orders','campaigns','settings','utms','fees','expenses','reports','rules'];
const tabs=['ads','webhooks','utms','pixels','kit','tests'];
const levels=['accounts','campaigns','adsets','ads'];
const periods=['today','yesterday','last7','month','lastmonth','maximum','custom'];
const id=v=>typeof v==='string'&&/^\d{5,30}$/.test(v)?v:'';
const text=(v,n)=>typeof v==='string'?v.slice(0,n):'';
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v?v:'';
export function normalizeNavigation(raw={}){
 raw=raw&&typeof raw==='object'?raw:{};
 const e=raw.explorer&&typeof raw.explorer==='object'?raw.explorer:{},account=id(e.account);
 const items=(list,child=false)=>[...new Map((Array.isArray(list)?list:[]).filter(x=>x&&id(x.id)&&(!child||id(x.campaign_id))).map(x=>[x.id,{id:x.id,name:text(x.name,200)||x.id,account_id:account,...(child?{campaign_id:x.campaign_id}:{})}])).values()].slice(0,50);
 const campaigns=account?items(e.campaigns):[],parents=new Set(campaigns.map(c=>c.id)),adsets=account?items(e.adsets,true).filter(a=>!parents.size||parents.has(a.campaign_id)):[];
 let period=periods.includes(e.period)?e.period:'today',since=date(e.since),until=date(e.until);
 if(period==='custom'&&(!since||!until||since>until)){period='today';since=until='';}
 return {view:views.includes(raw.view)?raw.view:'overview',integrationTab:tabs.includes(raw.integrationTab)?raw.integrationTab:'kit',explorer:{level:levels.includes(e.level)?e.level:'accounts',account,period,since,until,search:text(e.search,160),status:['all','ACTIVE','PAUSED','DISAPPROVED','PENDING_REVIEW','ARCHIVED','DELETED','IN_PROCESS'].includes(e.status)?e.status:'all',campaigns,adsets}};
}
export function readNavigation(storage){try{const value=(storage??globalThis.sessionStorage)?.getItem(KEY);return normalizeNavigation(value&&value.length<=64000?JSON.parse(value):{});}catch{return normalizeNavigation();}}
export function saveNavigation(patch,storage){const next=normalizeNavigation({...readNavigation(storage),...patch});try{(storage??globalThis.sessionStorage)?.setItem(KEY,JSON.stringify(next));}catch{}return next;}

