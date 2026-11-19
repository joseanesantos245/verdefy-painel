
import test from 'node:test';import assert from 'node:assert/strict';import {columnWidth,savedWidths,initialWidths} from '../dist/modules/table-resize.js';
test('column resizing follows pointer precisely within readable bounds',()=>{assert.equal(columnWidth(180,1),181);assert.equal(columnWidth(180,-1),179);assert.equal(columnWidth(180,37.25),217.25);assert.equal(columnWidth(180,-500),48);assert.equal(columnWidth(180,2000),1200);});
test('saved widths reject corrupt or changed table schemas',()=>{assert.deepEqual(savedWidths([120,240],2),[120,240]);for(const v of [null,{},[120],[0,240],[NaN,240],[120,Infinity],[120,1300]])assert.equal(savedWidths(v,2),null);});

test('Meta report gets readable widths even when rendered in a hidden view',()=>{const widths=initialWidths('campaign-report',Array(16).fill(0));assert.equal(widths[0],260);assert.equal(widths[2],125);assert.ok(widths.every(w=>w>=90));assert.ok(widths.reduce((a,b)=>a+b,0)>1700);assert.deepEqual(initialWidths('explorer-accounts',[503,296,339,193,291]),[503,296,339,193,291]);assert.ok(initialWidths('campaign-report',Array(16).fill(0),2200).reduce((a,b)=>a+b,0)>=2199);});
