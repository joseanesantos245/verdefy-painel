import assert from 'node:assert/strict';
import test from 'node:test';
import { dashboardScope, previousSummary, temporaryRefreshFailure } from '../dist/modules/dashboard-refresh.js';

test('retains a coherent valid summary without changing its timestamps after a transient failure', () => {
  const period = { since: '2026-11-19', until: '2026-11-19' };
  const previous = { phase: 'summary', period, salesUpdatedAt: 42, stats: { spend: 1250 },
    orders: [{ id: 'example' }], meta: { available: true, updatedAt: 41 } };
  const fallback = previousSummary(previous, 'Falha temporária', period);
  assert.equal(fallback.stats.spend, 1250);
  assert.equal(fallback.salesUpdatedAt, 42);
  assert.strictEqual(fallback.orders, previous.orders);
  assert.deepEqual(fallback.meta, { available: true, updatedAt: 41, refreshPending: true, refreshMessage: 'Falha temporária' });
  assert.equal(previous.meta.refreshPending, undefined);
  assert.equal(previousSummary(previous, 'Falha', { ...period, until: '2026-11-20' }), null);
  assert.equal(previousSummary({ ...previous, phase: 'sales' }, 'Falha'), null);
  assert.equal(previousSummary({ ...previous, meta: { available: false } }, 'Falha'), null);
  assert.equal(temporaryRefreshFailure(503), true);
  assert.equal(temporaryRefreshFailure(429), true);
  assert.equal(temporaryRefreshFailure(401), false);
  assert.equal(temporaryRefreshFailure(424), false);
});

test('isolates filters and expires relative snapshots at midnight in Fortaleza', () => {
  const before = Date.parse('2026-11-20T02:59:00Z');
  const after = Date.parse('2026-11-20T03:00:00Z');
  const query = 'preset=today&account=1&campaign=2';
  assert.equal(dashboardScope(query, before), dashboardScope('campaign=2&account=1&preset=today&fresh=true', before));
  assert.notEqual(dashboardScope(query, before), dashboardScope(query.replace('campaign=2', 'campaign=3'), before));
  assert.notEqual(dashboardScope(query, before), dashboardScope(query, after));
  assert.equal(dashboardScope('preset=custom&since=2026-11-19&until=2026-11-19', before),
    dashboardScope('preset=custom&since=2026-11-19&until=2026-11-19', after));
});
