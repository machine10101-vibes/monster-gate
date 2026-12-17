import test from 'node:test';
import assert from 'node:assert/strict';
import { METALS } from '../src/data/metals.js';
import { buildWeaponVoxels, WEAPON_SIZE } from '../src/entities/weaponModels.js';
import { VOXEL_GLOW } from '../src/engine/voxel.js';

test('smithable mauls have nine distinct connected profiles on the original grip', () => {
  const profiles = new Set();
  for (const { id, rank } of METALS) {
    const { M, ox, oy, oz, size } = buildWeaponVoxels(id + 'hammer');
    assert.equal(size, WEAPON_SIZE);
    assert.equal(oz, 7);
    assert.ok(M.sz <= 85);
    assert.ok(M.has(ox, oy, oz));
    assert.equal(M.data.some(v => v & VOXEL_GLOW), rank >= 7, id);
    const profile = new Set();
    const reached = new Set([M.idx(ox, oy, oz)]);
    for (const i of reached) {
      const x = i % M.sx, y = Math.floor(i / M.sx) % M.sy, z = Math.floor(i / (M.sx * M.sy));
      profile.add(x - ox + 100 * z);
      for (const d of [-1, 1]) {
        if (M.has(x + d, y, z)) reached.add(M.idx(x + d, y, z));
        if (M.has(x, y + d, z)) reached.add(M.idx(x, y + d, z));
        if (M.has(x, y, z + d)) reached.add(M.idx(x, y, z + d));
      }
    }
    assert.equal(reached.size, M.count(), id);
    profiles.add([...profile].sort().join(','));
  }
  assert.equal(profiles.size, 9);
});
