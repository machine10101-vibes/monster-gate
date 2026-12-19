import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { TRADE, cleanOffer, offerForStore, offerProblem, offerText, tradeMessage } from '../src/data/trade.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('an offer is cut down to known tradeable items, merged, and bounded', () => {
  const o = cleanOffer({
    gold: 1e20,
    items: [
      { kind: 'good', id: 'copper_ore', qty: 5 },
      { kind: 'good', id: 'copper_ore', qty: 7 },
      { kind: 'gear', id: 'budgehelm', qty: 50 },
      { kind: 'good', id: 'not_a_thing', qty: 1 },
      { kind: 'weird', id: 'copper_ore', qty: 1 },
      { kind: 'material', id: 'budgescale', qty: -4 },
    ],
  });
  assert.equal(o.gold, TRADE.maxGold);
  assert.deepEqual(o.items.find((i) => i.id === 'copper_ore'), { kind: 'good', id: 'copper_ore', qty: 12 });
  assert.equal(o.items.find((i) => i.id === 'budgehelm').qty, 1, 'gear is one piece');
  assert.ok(!o.items.some((i) => i.id === 'not_a_thing' || i.kind === 'weird'));
  assert.ok(o.items.every((i) => i.qty >= 1));
  assert.equal(cleanOffer(null).items.length, 0);
});

test('an offer is checked against what World 1 holds and shaped for the store', () => {
  const vault = { gold: 50, goods: { copper_ore: 3 }, materials: {}, gear: ['budgehelm'] };
  assert.equal(offerProblem({ gold: 60, items: [] }, vault), 'trade_gold');
  assert.equal(offerProblem({ gold: 0, items: [{ kind: 'good', id: 'copper_ore', qty: 4 }] }, vault), 'trade_not_owned');
  assert.equal(offerProblem({ gold: 50, items: [{ kind: 'good', id: 'copper_ore', qty: 3 }, { kind: 'gear', id: 'budgehelm', qty: 1 }] }, vault), null);
  assert.deepEqual(offerForStore({ gold: 5, items: [{ kind: 'good', id: 'copper_ore', qty: 2 }, { kind: 'gear', id: 'budgehelm', qty: 1 }] }), { gold: 5, goods: { copper_ore: 2 }, materials: {}, stock: {}, gear: ['budgehelm'] });
  assert.match(offerText({ gold: 1500, items: [{ kind: 'good', id: 'copper_ore', qty: 2 }] }), /1,500 gold, Copper ore x2/);
  assert.equal(offerText({ gold: 0, items: [] }), 'Nothing');
  assert.ok(tradeMessage('trade_far').length > 5 && tradeMessage('nope') === tradeMessage('trade_failed'));
});

test('the trade window follows the layout: two offers, a notice box, Accept and Decline, a confirm screen, and cancel on close', () => {
  const ui = src('../src/ui/trade.js');
  for (const text of ['Your Offer', "'s Offer", 'has ${free} free inventory slots', 'Accept', 'Decline', 'Are you sure you want to make this trade?', 'cancelTrade']) assert.ok(ui.includes(text), text);
  assert.match(src('../src/ui/hud.js'), /Trading With: /);
  assert.match(src('../src/social/ui.js'), /act: 'trade'/);
  assert.match(src('../src/main.js'), /onTradeFrame\(msg\)/);
  assert.match(src('../server/world.js'), /this\.trade\.isTradeType\(msg\.type\)/);
  assert.match(src('../supabase/migrations/20261203011654_player_trade.sql'), /create or replace function public\.market_trade/);
});
