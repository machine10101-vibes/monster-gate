import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { VoxelModel, VOXEL_GLOW } from '../src/engine/voxel.js';
import { painterFor } from '../src/entities/armorSets.js';
import { buildHumanoid, refine } from '../src/entities/humanoid.js';
import { carryChest } from '../src/entities/hunterReal.js';
import { roundPart, TORSO_DEPTH } from '../src/entities/hunterForm.js';
import { buildShieldModel } from '../src/entities/weaponModels.js';

const plate = painterFor('varkarnset');

class Grid extends VoxelModel {
  set(x, y, z, color, glow) {
    assert.ok(this.inside(x, y, z), `clipped cell at ${x},${y},${z}`);
    assert.ok(color & 0xffffff, 'missing armor color');
    super.set(x, y, z, color, glow);
  }
}

// Require face contact. An edge or a corner alone can separate in the HD pass.
function connected(m, label) {
  const first = m.data.findIndex(Boolean);
  assert.ok(first >= 0, `empty ${label}`);
  const seen = new Set([first]);
  for (const i of seen) {
    const x = i % m.sx, y = Math.floor(i / m.sx) % m.sy, z = Math.floor(i / (m.sx * m.sy));
    for (const d of [-1, 1]) {
      if (m.has(x + d, y, z)) seen.add(m.idx(x + d, y, z));
      if (m.has(x, y + d, z)) seen.add(m.idx(x, y + d, z));
      if (m.has(x, y, z + d)) seen.add(m.idx(x, y, z + d));
    }
  }
  assert.equal(seen.size, m.count(), `detached ${label} trim`);
}

test('Ironhide pieces hold together in isolation and the narrowed HD chest retains its trim', () => {
  const helm = new Grid(20, 24, 20);
  const chest = new Grid(26, 56, 18);
  const arms = new Grid(14, 30, 14);
  const legs = new Grid(14, 30, 16);
  const boots = new Grid(14, 30, 16);
  plate.paintHelm(helm, y => y + 1);
  plate.paintChest(chest, y => y + 16);
  plate.paintArm(arms, arms.set.bind(arms));
  plate.paintLeg(legs.set.bind(legs), { legs: true });
  plate.paintLeg(boots.set.bind(boots), { boots: true });
  const { M: shield, ox, oy, oz, size } = buildShieldModel('varkarnset');
  assert.deepEqual([shield.sx, shield.sy, shield.sz, ox, oy, oz, size], [50, 13, 59, 25, 3, 32, 0.015]);
  for (const [label, m] of Object.entries({ helm, chest, arms, legs, boots, shield })) connected(m, label);

  const torso = new Grid(26, 56, 18);
  carryChest(chest, torso.data.slice(), torso);
  const hd = refine(torso);
  roundPart(hd, { power: 2.6, depth: TORSO_DEPTH, row0: -16 });
  connected(hd, 'rounded chest');
});

test('Ironhide greaves and boots respect the monster armor seam', () => {
  for (const slot of ['legs', 'boots']) {
    const rows = new Set();
    plate.paintLeg((x, y) => rows.add(y), { [slot]: true });
    assert.deepEqual([Math.min(...rows), Math.max(...rows), rows.size],
      slot === 'legs' ? [12, 23, 12] : [0, 11, 12]);
  }
});

test('Ironhide keeps torso clearance and the crown above the trunk on both mounts', () => {
  for (const hd of [false, true]) {
    const { torsoBounds, shieldG, shieldBack } = buildHumanoid({
      hd, style: 'real', armor: { chest: 'varkarnset', shield: 'varkarnset' },
    });
    const bounds = [...torsoBounds.min.toArray(), ...torsoBounds.max.toArray()].map(n => Math.round(n * 100));
    const [back] = bounds.splice(2, 1);
    assert.deepEqual(bounds, [-24, -12, 24, 69, 24]);
    // The tips of the spines on its back are rounded off on the detailed figure (hd): closer to the body, never further out.
    assert.ok(back >= -27 && back <= (hd ? -26 : -27), `back ${back}`);
    for (const mount of [shieldG, shieldBack]) {
      const crown = new Vector3(0, 0, -1).applyQuaternion(mount.quaternion);
      assert.ok(crown.y > 0.99, 'inverted shield');
    }
  }
});

test('Ironhide has exposed, paired ruby eyes and a visible amber core', () => {
  const helm = new Grid(20, 24, 20);
  const chest = new Grid(26, 56, 18);
  plate.paintHelm(helm, y => y + 1);
  plate.paintChest(chest, y => y + 16);
  for (const grid of [helm, chest]) {
    const lit = new Set();
    for (let x = 0; x < grid.sx; x++) for (let y = 0; y < grid.sy; y++) {
      let z = grid.sz - 1;
      while (z >= 0 && !grid.has(x, y, z)) z--;
      if (z < 0 || !(grid.data[grid.idx(x, y, z)] & VOXEL_GLOW)) continue;
      lit.add(x);
      assert.ok(grid.data[grid.idx(grid.sx - 1 - x, y, z)] & VOXEL_GLOW, 'asymmetric glow');
    }
    if (grid === helm) assert.deepEqual([...lit], [4, 5, 6, 7, 12, 13, 14, 15]);
    else assert.ok(lit.has(12) && lit.has(13));
  }
});
