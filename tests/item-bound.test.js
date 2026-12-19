import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { cleanBound, countStatOverrides, describeStatChanges, sanitizeStatOverrides } from '../supabase/functions/_shared/statBounds.js';
import { TRADE_ITEMS, boundByDefault, boundLine, itemBound, listingProblem, matchItems, tradeable, tradeableItems } from '../src/data/market.js';
import { applyStatOverrides, clearStatOverrides } from '../src/data/statOverrides.js';
import { cleanOffer } from '../src/data/trade.js';
import { Progress } from '../src/systems/progress.js';
import { sanitizeState } from '../server/persistence/schema.js';

const src = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the bound list keeps true or false per known kind and id, and nothing else', () => {
  const clean = cleanBound({ gear: { budgehelm: true, horsemount: false, 'Bad Id': true, x: 'yes' }, material: { budgescale: true }, good: {}, monster: { orc: true } });
  assert.deepEqual(clean, { gear: { budgehelm: true, horsemount: false }, material: { budgescale: true } });
  assert.deepEqual(cleanBound(null), {});
  assert.deepEqual(cleanBound({ gear: ['budgehelm'] }), {});
  const doc = sanitizeStatOverrides({ bound: clean });
  assert.deepEqual(doc.bound, clean);
  assert.equal(sanitizeStatOverrides({ bound: {} }).bound, undefined, 'an empty list is left out');
  assert.equal(countStatOverrides(doc), 3);
  assert.deepEqual(describeStatChanges({}, doc), ['bound.gear.budgehelm: default -> bound', 'bound.gear.horsemount: default -> tradeable', 'bound.material.budgescale: default -> bound']);
  assert.deepEqual(describeStatChanges(doc, { bound: { gear: { budgehelm: false } } }), ['bound.gear.budgehelm: bound -> tradeable', 'bound.gear.horsemount: tradeable -> default', 'bound.material.budgescale: bound -> default']);
});

test('the game\'s own rule: mounts and starter gear are bound, the rest tradeable, the knife never changes hands', () => {
  assert.equal(boundByDefault('gear', 'alphamount'), true);
  assert.equal(boundByDefault('gear', 'recruitboots'), true);
  assert.equal(boundByDefault('gear', 'budgehelm'), false);
  assert.equal(boundByDefault('material', 'budgescale'), false);
  assert.equal(boundByDefault('good', 'copper_ore'), false);
  assert.ok(!TRADE_ITEMS.some((t) => t.kind === 'gear' && t.id === 'knife'));
  assert.equal(tradeable('gear', 'alphamount'), null);
  assert.ok(tradeable('gear', 'budgehelm'));
  assert.ok(tradeableItems().length < TRADE_ITEMS.length);
});

test('the guild master binds or frees any item; trade, the Exchange and tooltips follow, and clearing restores the rule', () => {
  try {
    applyStatOverrides({ bound: { gear: { budgehelm: true, alphamount: false, recruitboots: false, knife: false }, material: { budgescale: true }, good: { copper_ore: true } } });
    assert.equal(itemBound('gear', 'budgehelm'), true);
    assert.equal(tradeable('gear', 'budgehelm'), null);
    assert.equal(listingProblem({ kind: 'gear', id: 'budgehelm', qty: 1, price: 10 }), 'market_item');
    assert.equal(listingProblem({ kind: 'material', id: 'budgescale', qty: 1, price: 10 }), 'market_item');
    assert.ok(!matchItems({ q: 'budge helm' }).some((t) => t.id === 'budgehelm'));
    assert.deepEqual(cleanOffer({ items: [{ kind: 'gear', id: 'budgehelm' }, { kind: 'good', id: 'copper_ore', qty: 2 }, { kind: 'gear', id: 'alphamount' }] }).items, [{ kind: 'gear', id: 'alphamount', qty: 1 }]);
    assert.ok(tradeable('gear', 'alphamount'), 'a mount made tradeable');
    assert.ok(tradeable('gear', 'recruitboots'), 'starter gear made tradeable');
    assert.equal(tradeable('gear', 'knife'), null, 'the knife never');
    assert.equal(boundLine('gear', 'budgehelm'), 'Bound to this hunter: it cannot be traded or listed on the Exchange.');
    assert.equal(boundLine('gear', 'alphamount'), '');
    assert.equal(boundLine('good', 'copper_ore'), 'Bound to this hunter: it cannot be traded or listed on the Exchange.');
  } finally {
    clearStatOverrides();
  }
  assert.ok(tradeable('gear', 'budgehelm'));
  assert.equal(tradeable('gear', 'alphamount'), null);
  assert.equal(tradeable('gear', 'recruitboots'), null);
  assert.ok(tradeable('good', 'copper_ore'));
});

function hunter(raw) {
  const p = new Progress();
  p.sessionOnly = true;
  p.loadRaw({ goods: {}, materials: {}, armor: {}, crafted: { knife: true }, ...raw });
  Object.defineProperty(p, 'hunterLevel', { get: () => 99, configurable: true });
  return p;
}

test('an account-paid mount is handed to a hunter once: one traded away is not given back, one bought again is', () => {
  const p = hunter({});
  assert.equal(p.claimMounts(['dash']), true);
  assert.ok(p.ownsMount('dash'));
  assert.deepEqual(p.data.mounts.claimed, ['dash']);
  assert.equal(p.releaseCrafted('dashmount', { transfer: true }), true, 'traded away (made tradeable by the guild master)');
  assert.equal(p.claimMounts(['dash']), false, 'the next login does not hand it back');
  assert.equal(p.ownsMount('dash'), false);
  assert.equal(p.claimMounts(['dash'], 'dash'), true, 'paying for it again in the pay window does');
  assert.ok(p.ownsMount('dash'));
  // A mount a hunter already has from before is marked, so trading it later does not bring it back.
  const old = hunter({ crafted: { knife: true, alphamount: true }, mounts: { owned: ['alpha'], active: 'alpha', gear: true } });
  assert.equal(old.claimMounts(['alpha']), false);
  assert.deepEqual(old.data.mounts.claimed, ['alpha']);
  // The record survives World 1's save check and a reload.
  const kept = sanitizeState({ crafted: { knife: true, alphamount: true }, armor: { mount: 'alphamount' }, mounts: old.data.mounts });
  assert.deepEqual(kept.mounts.claimed, ['alpha']);
  assert.deepEqual(hunter({ crafted: { knife: true }, mounts: kept.mounts }).data.mounts.claimed, ['alpha']);
});

test('the Balance page has a Bound or tradeable sheet with a check box per item, saved in the bound section', () => {
  const bal = src('../src/admin/balance.js');
  assert.match(bal, /\['trade', 'Bound or tradeable'\]/);
  assert.match(bal, /<input type="checkbox" class="bal-bound" data-id="\$\{esc\(c\.id\)\}" \$\{bound \? 'checked' : ''\}/);
  assert.match(bal, /market\.TRADE_ITEMS\.map/, 'every item that could change hands is listed');
  assert.match(bal, /base: market\.boundByDefault\(t\.kind, t\.id\)/);
  assert.match(bal, /if \(on === c\.base\) delete row\[c\.item\];/, 'a choice equal to the default is no edit');
  assert.match(bal, /data-bal="bound-all" data-v="1"/);
  assert.match(src('../src/data/statOverrides.js'), /applyBound\(sanitizeStatOverrides\(raw\)\.bound\);/);
  // The server refuses a listing bound since it was made, and every page reads the live rule.
  const market = src('../server/market.js');
  assert.match(market, /if \(listing && !tradeable\(listing\.kind, listing\.itemId\)\) throw new MarketError\('market_bound'\);/);
  assert.match(src('../src/ui/exchange.js'), /for \(const t of tradeableItems\(\)\)/);
});
