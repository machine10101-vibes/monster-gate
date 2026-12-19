import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STOCK_IDS, STOCK_MAX, TRADE_ITEMS, boundByDefault, listingProblem, matchItems, tradeInfo, tradeable, tradeableItems } from '../src/data/market.js';
import { applyStatOverrides, clearStatOverrides } from '../src/data/statOverrides.js';
import { cleanBound } from '../supabase/functions/_shared/statBounds.js';
import { cleanOffer, offerForStore, offerProblem } from '../src/data/trade.js';
import { sanitizeState } from '../server/persistence/schema.js';
import { vaultOf } from '../server/market.js';

/** Anything not bound to its hunter may change hands: belt potions too, as kind 'stock' (the save's `stock` map). */

test('belt potions are tradeable by default and listed under Potions', () => {
  assert.deepEqual(STOCK_IDS, ['potion', 'manapotion']);
  for (const id of STOCK_IDS) {
    const t = tradeable('stock', id);
    assert.ok(t, id);
    assert.equal(t.category, 'potion');
    assert.equal(t.stack, true);
    assert.equal(t.max, STOCK_MAX);
    assert.equal(boundByDefault('stock', id), false);
  }
  assert.equal(tradeInfo('stock', 'potion').name, 'Small Health Potion');
  assert.equal(tradeInfo('stock', 'manapotion').name, 'Spirit Philter');
  assert.equal(tradeable('stock', 'stone'), null, 'the hotbar kit is not a belt potion');
  assert.deepEqual(matchItems({ category: 'potion' }).map((t) => t.id), ['potion', 'manapotion']);
  assert.ok(TRADE_ITEMS.some((t) => t.kind === 'stock'));
});

test('every unbound item the game knows can be listed: nothing tradeable is missing from the Exchange', () => {
  const listed = new Set(tradeableItems().map((t) => t.kind + ':' + t.id));
  for (const t of TRADE_ITEMS) assert.equal(listed.has(t.kind + ':' + t.id), !!tradeable(t.kind, t.id), t.id);
});

test('a potion lot holds at most a full belt', () => {
  assert.equal(listingProblem({ kind: 'stock', id: 'potion', qty: 99, price: 10 }), null);
  assert.equal(listingProblem({ kind: 'stock', id: 'potion', qty: 100, price: 10 }), 'market_qty');
  assert.equal(listingProblem({ kind: 'stock', id: 'potion', qty: 4, price: 30, unitPrice: 10 }), null);
});

test('the guild master can bind belt potions on the Bound or tradeable sheet', () => {
  try {
    assert.deepEqual(cleanBound({ stock: { potion: true, bogus: 1 } }), { stock: { potion: true } });
    applyStatOverrides({ bound: { stock: { potion: true } } });
    assert.equal(tradeable('stock', 'potion'), null);
    assert.ok(tradeable('stock', 'manapotion'));
    assert.equal(cleanOffer({ items: [{ kind: 'stock', id: 'potion', qty: 2 }] }).items.length, 0);
  } finally {
    clearStatOverrides();
  }
  assert.ok(tradeable('stock', 'potion'), 'clearing the sheet frees them again');
});

test('trades carry belt potions, capped at a full belt, and check what World 1 holds', () => {
  const offer = cleanOffer({ gold: 5, items: [{ kind: 'stock', id: 'potion', qty: 500 }, { kind: 'stock', id: 'manapotion', qty: 1 }, { kind: 'stock', id: 'manapotion', qty: 1 }] });
  assert.deepEqual(offer.items, [{ kind: 'stock', id: 'potion', qty: 99 }, { kind: 'stock', id: 'manapotion', qty: 2 }]);
  assert.deepEqual(offerForStore(offer), { gold: 5, goods: {}, materials: {}, stock: { potion: 99, manapotion: 2 }, gear: [] });
  const vault = vaultOf({ gold: 10, stock: { potion: 99, manapotion: 1, stone: 4 } });
  assert.deepEqual(vault.stock, { potion: 99, manapotion: 1 });
  assert.equal(offerProblem(offer, vault), 'trade_not_owned');
  assert.equal(offerProblem(cleanOffer({ items: [{ kind: 'stock', id: 'manapotion', qty: 1 }] }), vault), null);
});

test('World 1 keeps an emptied belt at 0, so the starting potions are never handed out again', () => {
  const s = sanitizeState({ stock: { potion: 0, manapotion: 3, stone: 5 } });
  assert.deepEqual(s.stock, { potion: 0, manapotion: 3 });
  assert.deepEqual(sanitizeState({}).stock, {}, 'a hunter who never had a belt still gets the starting one');
  assert.equal(sanitizeState({ stock: { potion: 400 } }).stock.potion, 99);
});
