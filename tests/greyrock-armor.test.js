import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { VoxelModel } from '../src/engine/voxel.js';
import { painterFor } from '../src/entities/armorSets.js';
import { buildHumanoid } from '../src/entities/humanoid.js';
import { buildShieldModel } from '../src/entities/weaponModels.js';

class CheckedGrid extends VoxelModel {
  set(x, y, z, color, glow) {
    assert.ok(this.inside(x, y, z), `outside grid at ${x},${y},${z}`);
    assert.ok(color & 0xffffff, 'missing color');
    super.set(x, y, z, color, glow);
  }
}

function pieces(id) {
  const p = painterFor(id);
  const helm = new CheckedGrid(20, 24, 20);
  const chest = new CheckedGrid(26, 56, 18);
  const arms = new CheckedGrid(14, 30, 14);
  const legs = new CheckedGrid(14, 30, 16);
  const boots = new CheckedGrid(14, 30, 16);
  p.paintHelm(helm, y => y + 1);
  p.paintChest(chest, y => y + 16);
  p.paintArm(arms, arms.set.bind(arms));
  p.paintLeg(legs.set.bind(legs), { legs: true });
  p.paintLeg(boots.set.bind(boots), { boots: true });
  const { M, ox, oy, oz, size } = buildShieldModel(id);
  assert.deepEqual([M.sx, M.sy, M.sz, ox, oy, oz, size], [46, 10, 48, 23, 3, 24, 0.015], `${id} shield mount`);
  return { helm, chest, arms, legs, boots, shield: M };
}

// Follow shared faces on an empty grid so the underlying body can't hide loose trim.
function shape(m, slot) {
  const first = m.data.findIndex(Boolean);
  assert.ok(first >= 0, `empty ${slot}`);
  const seen = new Set([first]);
  for (const index of seen) {
    const x = index % m.sx, y = Math.floor(index / m.sx) % m.sy, z = Math.floor(index / (m.sx * m.sy));
    if (slot === 'legs') assert.ok(y >= 10, 'legs overwrite metal boots');
    if (slot === 'boots') assert.ok(y < 10, 'boots overwrite metal legs');
    for (const d of [-1, 1]) {
      if (m.has(x + d, y, z)) seen.add(m.idx(x + d, y, z));
      if (m.has(x, y + d, z)) seen.add(m.idx(x, y + d, z));
      if (m.has(x, y, z + d)) seen.add(m.idx(x, y, z + d));
    }
  }
  assert.equal(seen.size, m.count(), `loose geometry on ${slot}`);
  return seen;
}

test('copper and iron have distinct, connected models in all six armor slots', () => {
  const copper = pieces('copper'), iron = pieces('iron');
  for (const { legs, boots } of [copper, iron]) {
    assert.ok(boots.has(6, 9, 10) && legs.has(6, 10, 10), 'missing plate at the metal boot seam');
  }
  for (const slot of Object.keys(copper)) {
    const a = shape(copper[slot], slot), b = shape(iron[slot], slot);
    const delta = [...a].filter(i => !b.has(i)).length + [...b].filter(i => !a.has(i)).length;
    assert.ok(delta >= 20, `${slot} differs by only ${delta} voxels`);
  }
});

test('the revised chest plates keep the original animation clearance', () => {
  for (const hd of [false, true]) {
    for (const chest of ['copper', 'iron']) {
      const { torsoBounds } = buildHumanoid({ hd, style: 'real', parts: ['torso'], armor: { chest } });
      const bounds = [...torsoBounds.min.toArray(), ...torsoBounds.max.toArray()];
      assert.deepEqual(bounds.map(n => Math.round(n * 100)), [-24, -9, -21, 24, 69, 21], chest);
    }
  }
});

test('the iron shield points down on the wrist and the back', () => {
  const { shieldBack, shieldG } = buildHumanoid({ style: 'real', armor: { shield: 'iron' } });
  for (const mount of [shieldBack, shieldG]) {
    // Local +Z runs from the center of the shield to the tapered point.
    const tip = new Vector3(0, 0, 1).applyQuaternion(mount.quaternion);
    assert.ok(tip.y < -0.99);
  }
});
