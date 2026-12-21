// Entrada de valores da área de Taxas: aceita vírgula ou ponto decimal (pt-BR),
// com ou sem separador de milhar, "R$" e "%". Devolve NaN para texto inválido.
export function parseDecimalBR(raw){
 if(typeof raw==='number')return Number.isFinite(raw)?raw:NaN;
 let s=String(raw??'').trim().replace(/R\$/gi,'').replace(/%/g,'').replace(/\s+/g,'');
 if(!s)return NaN;
 if(s.includes(',')&&s.includes('.'))s=s.replace(/\./g,'').replace(',','.');
 else if(s.includes(','))s=s.replace(',','.');
 if(!/^\d+(\.\d+)?$/.test(s))return NaN;
 const n=Number(s);return Number.isFinite(n)?n:NaN;
}
// Mostra o valor como o dono digita: vírgula decimal, sem zeros inúteis (10,98 · 3,50 · 10).
export function formatDecimalBR(value,decimals=2){
 const n=Number(value);if(!Number.isFinite(n))return '';
 return n.toLocaleString('pt-BR',{minimumFractionDigits:0,maximumFractionDigits:decimals});
}
// "Codefy", "Codefy Pay", "CODEFY" viram o identificador que o backend espera: codefy / codefy-pay.
export function normalizeGatewayId(raw){
 const text=String(raw??'').trim();if(/[./\\]/.test(text))return '';
 return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .replace(/[\s_]+/g,'-').replace(/[^a-z0-9-]/g,'').replace(/-+/g,'-').replace(/^-+|-+$/g,'').slice(0,50);
}
export const isGatewayId=id=>/^[a-z0-9][a-z0-9_-]{0,49}$/.test(String(id||''));
