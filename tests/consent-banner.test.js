import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {installConsent} from '../services/sales/consent.js';
// Aviso de cookies: aparece por padrão; data-banner="off" não mostra sozinho, mas Verdefy.openConsent() continua funcionando.
const run=({dataset={},stored=null}={})=>{
 const added=[],calls=[],storage=new Map(stored?[['verdefy:consent',stored]]:[]);
 const node=()=>({style:{},setAttribute(){},append(){},remove(){}});
 const document={currentScript:{dataset},body:{append:x=>added.push(x)},getElementById:()=>null,createElement:node,addEventListener(){}};
 const context={document,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},window:{fbq:(...a)=>calls.push(a)}};
 vm.runInNewContext('('+installConsent.toString()+')({id:"x"})',context);
 return {added,calls,context};
};
test('aviso de cookies aparece por padrão e some quando o dono desliga',()=>{
 assert.equal(run({dataset:{policy:'/privacidade'}}).added.length,1);
 const off=run({dataset:{policy:'/privacidade',banner:'off'}});
 assert.equal(off.added.length,0);assert.deepEqual(off.calls,[]);
 off.context.window.Verdefy.openConsent();assert.equal(off.added.length,1);
 // Desligado anula o opt-in (senão o Pixel ficaria bloqueado para sempre); uma recusa já feita continua valendo.
 assert.deepEqual(run({dataset:{banner:'off',mode:'opt-in'}}).calls,[]);
 assert.deepEqual(run({dataset:{banner:'off'},stored:'denied'}).calls,[['consent','revoke']]);
 assert.deepEqual(run({dataset:{mode:'opt-in'}}).calls,[['consent','revoke']]);
});
