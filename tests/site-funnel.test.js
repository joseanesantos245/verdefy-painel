import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {siteFunnel} from '../dist/modules/site-funnel.js';

test('site funnel counts actual events in the period with exact campaign and source filters', async () => {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(`
    CREATE TABLE tracking_events(pixel_id TEXT, at INTEGER, tracking TEXT);
    CREATE TABLE tracking_pixel_sources(pixel_id TEXT, source TEXT);
    INSERT INTO tracking_pixel_sources VALUES ('shop-tracker', 'shop'), ('other-tracker', 'other');
    INSERT INTO tracking_events VALUES
      ('shop-tracker', 100, '{"utm_id":"12345","_event_type":"PageView"}'),
      ('shop-tracker', 101, '{"utm_id":"12345","_event_type":"InitiateCheckout"}'),
      ('shop-tracker', 102, '{"utm_id":"123450","_event_type":"PageView"}'),
      ('shop-tracker', 103, '{}'),
      ('shop-tracker', 200, '{"utm_id":"12345","_event_type":"PageView"}'),
      ('other-tracker', 104, '{"utm_id":"12345","_event_type":"PageView"}');
  `);
  const db = {prepare: sql => ({bind: (...params) => ({first: () => sqlite.prepare(sql).get(...params)})})};
  const period = {start: 100, end: 200};
  const full = {products: 'all', project: 'all', account: 'all', business: 'all', campaign: 'all'};
  assert.deepEqual(await siteFunnel(db, period, full, []), {views: 4, checkouts: 1});
  assert.deepEqual(await siteFunnel(db, period, {...full, project: 'shop'}, []), {views: 3, checkouts: 1});
  assert.deepEqual(await siteFunnel(db, period, {...full, account: 'a', project: 'shop'}, [{id: '12345'}]), {views: 1, checkouts: 1});
  assert.deepEqual(await siteFunnel(db, period, {...full, campaign: ''}, []), {views: 0, checkouts: 0});
  assert.equal((await siteFunnel(db, period, {...full, products: 'p1'}, [])).views, null);
  sqlite.close();
  assert.equal((await siteFunnel(db, period, full, [])).checkouts, null);
});
