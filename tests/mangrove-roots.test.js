// Mangroves stand on wide prop roots: they grow only where the ground reaches them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world/world.js';
import { VoxelModel } from '../src/engine/voxel.js';
import { buildMangrove } from '../src/world/jungleModels.js';

const on = (heightAt) => (x, z, r = 2) => World.prototype.rootsHold.call({ heightAt }, x, z, r);

test('roots hold on a level beach and at the edge of the water, however deep it is', () => {
  assert.ok(on(() => 1)(0, 0));
  assert.ok(on((x) => (x > 0.5 ? -1.6 : 0.8))(0, 0), 'the roots on the sea side stand in the water');
});

test('roots do not hold on the lip of a cliff, or against its foot', () => {
  assert.ok(!on((x) => (x > 1 ? 0.3 : 3.5))(0, 0), 'they would hang over the drop');
  assert.ok(!on((x) => (x > 1 ? 3.5 : 0.8))(0, 0), 'they would run into the wall');
});

test('every root of a mangrove is one with the tree or stands in the ground, on a sloping beach too', () => {
  // The models are read as they are carved: the wood of each tree, then its leaves.
  const carved = new Set();
  const { set } = VoxelModel.prototype;
  VoxelModel.prototype.set = function (...a) {
    carved.add(this);
    return set.apply(this, a);
  };
  let trees;
  try {
    trees = buildMangrove();
  } finally {
    VoxelModel.prototype.set = set;
  }
  const woods = [...carved].filter((_, i) => i % 2 === 0);
  assert.equal(woods.length, 3);
  for (const [t, m] of woods.entries()) {
    const foot = Math.min(...trees[t].map((p) => p.geo.boundingBox.min.y));
    const seen = new Set();
    for (let start = 0; start < m.data.length; start++) {
      if (!m.data[start] || seen.has(start)) continue;
      const todo = [start];
      seen.add(start);
      let low = Infinity;
      while (todo.length) {
        const i = todo.pop();
        const x = i % m.sx;
        const y = Math.floor(i / m.sx) % m.sy;
        const z = Math.floor(i / (m.sx * m.sy));
        low = Math.min(low, y);
        for (let c = 0; c < 27; c++) {
          const n = [x + (c % 3) - 1, y + (Math.floor(c / 3) % 3) - 1, z + Math.floor(c / 9) - 1];
          if (!m.get(...n) || seen.has(m.idx(...n))) continue;
          seen.add(m.idx(...n));
          todo.push(m.idx(...n));
        }
      }
      // The beach may fall a block across the roots' spread.
      assert.ok(foot + low * 0.2 <= -1, `a piece of root starts ${(foot + low * 0.2).toFixed(1)} from the trunk's foot, tied to nothing`);
    }
  }
});
