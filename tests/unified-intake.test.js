import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { timingSafeEqual } from 'node:crypto';
import unified from '../worker.js';
import { initPush } from '../dist/modules/push-settings.js';

test('unified intake schedules each first notification immediately and deduplicates retries', async () => {
  crypto.subtle.timingSafeEqual = timingSafeEqual;
  const storage = new DatabaseSync(':memory:');
  const db = {
    prepare(query) {
      const statement = storage.prepare(query);
      let args = [];
      return {
        bind(...values) { args = values; return this; },
        async run() { return {meta:{changes:statement.run(...args).changes}}; },
        async first() { return statement.get(...args); },
        async all() { return {results:statement.all(...args)}; },
      };
    },
    async batch(statements) { return Promise.all(statements.map(statement => statement.run())); },
  };
  await initPush(db);
  const now = Date.now();
  storage.prepare('INSERT INTO push_devices VALUES (?,?,?)').run('isolated','{}',now-1000);
  const env = { CENTRAL_DB:db, ENABLE_SALES_INGEST:'true', SALES_TOKEN:'isolated-credential' };
  const jobs = [];
  const ctx = { waitUntil: job => jobs.push(job) };
  const incoming = status => new Request('https://example.invalid/v1/sales', {
    method:'POST',headers:{Authorization:'Bearer isolated-credential','Content-Type':'application/json'},
    body:JSON.stringify({status,source:'gokoco',orderId:'isolated',confirmedByProvider:true,currency:'BRL',
      amount:1000,createdAt:new Date(now).toISOString(),paidAt:new Date(now).toISOString()}),
  });
  for (const status of ['pending','paid','paid','pending'])
    assert.equal((await unified.fetch(incoming(status),env,ctx)).status,200);
  assert.equal(jobs.length,2);
  await Promise.all(jobs);
  assert.equal(storage.prepare('SELECT count(*) AS n FROM push_outbox').get().n,2);
});
