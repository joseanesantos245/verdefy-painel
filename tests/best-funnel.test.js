import test from 'node:test';
import assert from 'node:assert/strict';
import {bestCampaign} from '../dist/modules/best-funnel.js';

test('melhor funil: maior lucro, desempate por vendas aprovadas', () => {
  const r = [
    {id: 'a', name: 'A', stats: {paid: 5, profit: 1000, net: 50000}},
    {id: 'b', name: 'B', stats: {paid: 2, profit: 4000, net: 20000}},
    {id: 'c', name: 'C', stats: {paid: 9, profit: 4000, net: 90000}},
    {id: 'd', name: 'D', stats: {paid: 0, profit: null, net: 0}},
  ];
  const best = bestCampaign(r);
  assert.equal(best.campaign.id, 'c');
  assert.equal(best.criterion, 'lucro');
  assert.deepEqual(best.ranked.map(x => x.id), ['c', 'b', 'a']);
});

test('melhor funil: sem venda aprovada não escolhe nada; lucro indisponível usa vendas', () => {
  assert.equal(bestCampaign([{id: 'x', stats: {paid: 0}}]), null);
  assert.equal(bestCampaign([]), null);
  const best = bestCampaign([{id: 'a', stats: {paid: 1, profit: null}}, {id: 'b', stats: {paid: 3, profit: null}}]);
  assert.equal(best.campaign.id, 'b');
  assert.equal(best.criterion, 'vendas aprovadas');
});
