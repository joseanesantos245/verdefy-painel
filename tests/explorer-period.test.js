import test from 'node:test';import assert from 'node:assert/strict';
import {explorerPeriod} from '../dist/modules/explorer-period.js';import {period} from '../dist/modules/model.js';
test('períodos de campanhas incluem virada de mês, ano, ontem e 36 meses',()=>{
 const now=Date.parse('2026-01-01T12:00:00Z');
 assert.deepEqual(explorerPeriod('lastmonth',now),{since:'2025-12-01',until:'2025-12-31'});
 assert.deepEqual(explorerPeriod('yesterday',now),{since:'2025-12-31',until:'2025-12-31'});
 assert.deepEqual(explorerPeriod('last7',now),{since:'2025-12-26',until:'2026-01-01'});
 const range=explorerPeriod('maximum',now);assert.equal(range.since,'2023-01-01');
 assert.doesNotThrow(()=>period(new URLSearchParams({preset:'custom',explorer:'true',...range}),now));
 assert.throws(()=>period(new URLSearchParams({preset:'custom',...range}),now));
});
