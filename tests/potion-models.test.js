import test from 'node:test';
import assert from 'node:assert/strict';
import { GRAND_FLASKS } from '../src/data/grandGear.js';
import { POTION_STYLES, bottleHeight, paintPotion, potionStyle, radiusAt } from '../src/world/potionModels.js';

const HELD = ['potion', 'manapotion', 'potion_medium', 'potion_large', 'potion_great', ...Object.keys(GRAND_FLASKS)];

test('every potion has its own bottle: a profile that rises from foot to lip, liquid below the neck', () => {
  for (const id of HELD) {
    const st = POTION_STYLES[id];
    assert.ok(st, id);
    for (let i = 1; i < st.profile.length; i++) assert.ok(st.profile[i][0] > st.profile[i - 1][0], `${id} profile rises`);
    const neck = st.profile[st.profile.length - 3][0];
    assert.ok(st.fill > 2 && st.fill < neck, `${id} filled below the neck`);
    assert.equal(radiusAt(st, -1), 0);
  }
  assert.equal(new Set(HELD.map((id) => JSON.stringify(POTION_STYLES[id].profile))).size, HELD.length, 'no two share a shape');
  assert.equal(potionStyle('nope'), POTION_STYLES.potion);
});

test('a painted bottle has glowing brew, a stopper above the lip, and is no wider than its glass', () => {
  for (const id of HELD) {
    const st = potionStyle(id);
    const cells = [];
    paintPotion((a, b, h, c, glow) => cells.push({ a, b, h, c, glow }), id, { res: 2, glass: 'shell' });
    const lip = st.profile[st.profile.length - 1][0] * 2;
    assert.ok(cells.some((v) => v.glow && v.h < st.fill * 2), `${id} brew`);
    assert.ok(cells.some((v) => v.h >= lip), `${id} stopper`);
    assert.ok(cells.every((v) => v.h < Math.ceil(bottleHeight(st) * 2)));
    const maxR = Math.max(...st.profile.map((p) => p[1])) * 2 * (st.square ? Math.SQRT2 : 1) + 1;
    assert.ok(cells.every((v) => Math.hypot(v.a + 0.5, v.b + 0.5) <= maxR), `${id} inside its glass`);
    const voxel = [];
    paintPotion((a, b, h, c) => voxel.push(c), id, { res: 2, glass: 'voxel' });
    if (st.metal) assert.equal(voxel.length, cells.length, `${id}: a metal flask is solid either way`);
    else assert.ok(voxel.length > cells.length, `${id}: the voxel-only bottle paints its glass too`);
  }
});
