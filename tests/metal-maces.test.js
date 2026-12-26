import test from 'node:test';
import assert from 'node:assert/strict';
import { METALS } from '../src/data/metals.js';
import { VOXEL_GLOW } from '../src/engine/voxel.js';
import { buildWeaponVoxels, WEAPON_SIZE } from '../src/entities/weaponModels.js';

test('metal maces keep a solid grip, four matching faces and a head of their own, and only rune and dragonite burn', () => {
  const heads = [];
  for (const { id } of METALS) {
    const { M, ox, oy, oz, size, fine } = buildWeaponVoxels(id + 'onehammer');
    assert.ok(fine && size < WEAPON_SIZE / 2, `${id} is sculpted at the fine grain`);
    const metres = (z) => (z - oz) * size;
    // As long in the hand as they always were: butt to finial, measured from the grip.
    assert.ok(Math.abs(metres(1) + 0.15) < 0.012, `${id} butt ${metres(1)}`);
    assert.ok(Math.abs(metres(M.sz - 1) - 0.64) < 0.02, `${id} finial ${metres(M.sz - 1)}`);
    const at = (x, y, z) => M.data[M.idx(ox + x, oy + y, oz + z)] || 0;
    for (let z = 2 - oz; z < M.sz - oz - 2; z++) assert.ok(at(0, 0, z) || at(-1, 0, z), `${id} is solid at ${z}`);
    const cells = new Set();
    let glow = 0;
    const r = Math.min(ox, oy) - 1;
    for (let z = Math.round(0.36 / size); z <= 0.6 / size; z++) for (let x = 0; x < r; x++) for (let y = 0; y < r; y++) {
      const v = at(x, y, z);
      assert.equal(v, at(-y - 1, x, z), `${id} ${x},${y},${z}`);
      if (v) cells.add(`${x},${y},${z}`);
      if (v & VOXEL_GLOW) glow++;
    }
    assert.equal(glow > 0, id === 'rune' || id === 'dragonite', id);
    for (const [other, was] of heads) {
      const both = [...cells].filter((c) => was.has(c)).length;
      assert.ok(both / (cells.size + was.size - both) < 0.85, `${id} and ${other} have the same head`);
    }
    heads.push([id, cells]);
  }
  assert.equal(heads.length, METALS.length);
});
