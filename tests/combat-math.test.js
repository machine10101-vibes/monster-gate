import test from 'node:test';
import assert from 'node:assert/strict';
import { rollMeleeDamage, attackContactInterval } from '../src/entities/combatMath.js';
import { comboStep } from '../src/entities/attackCombos.js';
import { GEAR } from '../src/data/catalog.js';
import { ITEMS } from '../src/data/items.js';

const weapons = [...ITEMS, ...GEAR.map((gear) => gear.item).filter(Boolean)];
test('shared melee rolls preserve offline variance, crit, combo and modifier formula for every weapon', () => {
  for (const item of weapons.filter((item) => item.kind === 'melee')) {
    for (let combo = 0; combo < 3; combo++) {
      for (const [critRoll, variance] of [[0, 0], [0.5, 0], [0.5, 0.999]]) {
        const values = [critRoll, variance];
        const result = rollMeleeDamage(item, combo, { melee: 1.3, crit: 0.03 }, () => values.shift());
        const crit = critRoll < 0.15;
        const mult = comboStep(item, item.held, combo)?.dmg ?? (combo === 2 ? 1.5 : 1);
        assert.deepEqual(result, { damage: Math.round(item.dmg * mult * (crit ? 1.8 : 1) * (0.9 + variance * 0.25) * 1.3), crit }, item.id);
      }
    }
  }
});
test('contact intervals accept buffered combos including max-speed dual blades and slow hammers', () => {
  for (const item of weapons.filter((item) => ['melee', 'ranged'].includes(item.kind))) {
    const speed = ['dual', 'shortbow'].includes(item.style) ? 0.79 : item.style === 'wand' ? 0.82 : 1;
    for (let combo = 0; combo < 3; combo++) {
      const nextCombo = (combo + 1) % 3;
      const previous = comboStep(item, item.held, combo), next = comboStep(item, item.held, nextCombo);
      const interval = item.dur * speed * (previous.dur * (previous.cancel - previous.hit) + next.dur * next.hit) * 1000;
      assert.ok(attackContactInterval(item, combo, nextCombo, speed) <= interval, item.id);
    }
  }
  assert.ok(attackContactInterval(ITEMS[0], 0, 1) < 450);
  assert.ok(attackContactInterval(ITEMS.find((item) => item.id === 'hammer'), 2, 0) > 450);
});
