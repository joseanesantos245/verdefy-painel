import {columnDefinitions} from './column-metrics.js?v=fit1';
const KEY='verdefy:table-columns:v1';
const scopes=['accounts','campaigns','adsets','ads','meta-report'];
export function defaultColumns(scope){if(scope==='accounts')return ['name','accountStatus','business','currency','open'];return [...(scope==='meta-report'?['name','status']:['status','delivery','name']),'budget','updated','paid','cpa','spend','revenue','profit','roas','margin','roi','ic','cpi','cpc','ctr','cpm','impressions','clicks','bid','minSpend','maxSpend'];}
export function definitions(scope){const d=columnDefinitions(scope).filter(c=>scope!=='accounts'||c.id!=='status');return scope==='accounts'?[...d,{id:'open',label:'Ação',group:'Identificação',type:'text',note:'Abrir campanhas da conta.'}]:d;}
export function normalizeColumns(scope,ids){const defs=definitions(scope),allowed=new Set(defs.map(c=>c.id));if(!Array.isArray(ids))return defaultColumns(scope);const list=[...new Set(ids.filter(id=>allowed.has(id)))];for(const c of defs.filter(c=>c.required).reverse())if(!list.includes(c.id))list.unshift(c.id);return list;}
function read(storage){try{const x=JSON.parse((storage??globalThis.localStorage).getItem(KEY)||'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x:{};}catch{return {};}}
// Coluna "Veiculação" (Ativo verde / Desativado vermelho) entra uma vez como 2ª coluna nas preferências já salvas; depois o usuário pode removê-la.
const DELIVERY_KEY='verdefy:delivery-column:v1';
export function selectedColumns(scope,storage){
 const all=read(storage),list=normalizeColumns(scope,all[scope]);
 if(!all[scope]||!['campaigns','adsets','ads'].includes(scope))return list;
 try{const store=storage??globalThis.localStorage,done=JSON.parse(store.getItem(DELIVERY_KEY)||'[]');if(Array.isArray(done)&&!done.includes(scope)){store.setItem(DELIVERY_KEY,JSON.stringify([...done,scope]));if(!list.includes('delivery')){list.splice(list.indexOf('status')+1,0,'delivery');storeColumns(scope,list,storage);}}}catch{}
 return list;
}
export function storeColumns(scope,ids,storage){const list=normalizeColumns(scope,ids);if(!scopes.includes(scope))return list;try{const all=read(storage),next={};for(const s of scopes)if(all[s])next[s]=normalizeColumns(s,all[s]);next[scope]=list;(storage??globalThis.localStorage).setItem(KEY,JSON.stringify(next));}catch{}return list;}
