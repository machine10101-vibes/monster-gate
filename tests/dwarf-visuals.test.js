import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blackrockPlate } from '../src/entities/armorBlackrock.js';

test('the crown, enamel and guards fit the hunter grids, including mirrored limbs', () => {
  function grid(w, h, d, mirror = false) {
    const cells = new Map();
    const set = (x, y, z, color, glow) => {
      if (mirror) x = w - 1 - x;
      assert.ok(x >= 0 && x < w && y >= 0 && y < h && z >= 0 && z < d, [x, y, z].join(','));
      assert.ok(Number.isInteger(color));
      cells.set([x, y, z].join(','), !!glow);
    };
    return { set, cells };
  }
  const helm = grid(20, 24, 20);
  blackrockPlate.paintHelm(helm, r => r + 1);
  for (const x of [0, 19]) assert.ok(helm.cells.has([x, 20, 9].join(',')), 'crown wing');
  const chest = grid(26, 56, 18);
  blackrockPlate.paintChest(chest, y => y + 16);
  assert.equal(chest.cells.get('12,29,17'), true, 'raised heartcoal');
  for (const mirror of [false, true]) {
    const arm = grid(14, 30, 14, mirror);
    blackrockPlate.paintArm(arm, arm.set);
    assert.equal(arm.cells.get([mirror ? 0 : 13, 23, 6].join(',')), true, 'shoulder seal');
    for (const slot of ['legs', 'boots']) {
      const leg = grid(14, 30, 16, mirror);
      blackrockPlate.paintLeg(leg.set, { [slot]: true });
      assert.ok([...leg.cells.values()].some(Boolean), slot);
    }
  }
});
