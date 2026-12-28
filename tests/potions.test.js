import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { ITEMS } from '../src/data/items.js';
import { GOODS } from '../src/data/gathering.js';
import { POTION_SHOP } from '../src/ui/hud.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const TIERS = ['potion_medium', 'potion_large', 'potion_great'];

test('the original healing potion is now the Small Health Potion, with the same id and effect', () => {
  const small = ITEMS.find((i) => i.id === 'potion');
  assert.equal(small.name, 'Small Health Potion');
  assert.equal(small.heal, 20);
  assert.equal(small.kind, 'use');
});

test('medium, large and great health potions heal more and cost more at each step', () => {
  const heals = [ITEMS.find((i) => i.id === 'potion').heal, ...TIERS.map((id) => GOODS[id].heal)];
  assert.deepEqual(heals, [20, 35, 50, 75]);
  const prices = ['potion', ...TIERS].map((id) => POTION_SHOP[id].price);
  assert.deepEqual([...prices].sort((a, b) => a - b), prices, 'the shop price rises with the size');
  assert.equal(GOODS.potion_great.heal, 75, 'the Great potion restores three quarters of a hunter\'s health');
  for (const id of TIERS) {
    assert.equal(GOODS[id].drink, true);
    assert.match(GOODS[id].name, /Health Potion$/);
    assert.ok(POTION_SHOP[id].good, `${id} is sold as a bag good`);
  }
});

test('the larger potions are saved, drunk and shown like the other bag goods', async () => {
  const { sanitizeState } = await import('../server/persistence/schema.js');
  const s = sanitizeState({ goods: { potion_medium: 3, potion_great: 1 } });
  assert.equal(s.goods.potion_medium, 3);
  assert.equal(s.goods.potion_great, 1);
  assert.match(src('../src/entities/player.js'), /if \(good\.drink\) \{[\s\S]{0,200}this\.beginSip\(good\.id\);/);
  assert.match(src('../src/ui/bag.js'), /action = g\.drink \? 'Drink' : 'Eat';/);
  for (const id of TIERS) {
    assert.match(src('../src/ui/uiArt.js'), new RegExp(`^  ${id}: `, 'm'));
    assert.match(src('../src/world/gatherModels.js'), new RegExp(`${id}: \\(\\) => potionBottle`));
  }
  assert.match(src('../src/main.js'), /if \(offer\?\.good\) return this\.buyPotionGood\(id, offer\);/);
});
