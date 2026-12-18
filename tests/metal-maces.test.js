import test from 'node:test';
import assert from 'node:assert/strict';
import { METALS } from '../src/data/metals.js';
import { VOXEL_GLOW } from '../src/engine/voxel.js';
import { buildWeaponVoxels, WEAPON_SIZE } from '../src/entities/weaponModels.js';

test('metal maces keep a solid grip, four matching faces and a tier-specific inlay', () => {
  const marks = new Set();
  for (const { id } of METALS) {
    const { M, ox, oy, oz, size } = buildWeaponVoxels(id + 'onehammer');
    assert.deepEqual([size, oz], [WEAPON_SIZE, 11]);
    const at = (x, y, z) => M.data[M.idx(ox + x, oy + y, oz + z)];
    for (let z = -10; z <= 42; z++) assert.ok(at(0, 0, z), id);
    const mark = [];
    for (let z = 24; z <= 40; z++) {
      for (let x = 0; x < 10; x++) for (let y = 0; y < 10; y++) {
        assert.equal(at(x, y, z), at(-y - 1, x, z), id);
        if (x < 3 && y >= 8) mark.push(at(x, y, z));
      }
    }
    marks.add(mark.join(','));
    assert.equal(mark.some(cell => cell & VOXEL_GLOW), id === 'rune' || id === 'dragonite', id);
  }
  assert.equal(marks.size, METALS.length);
});
