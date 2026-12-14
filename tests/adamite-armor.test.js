import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { VoxelModel } from '../src/engine/voxel.js';
import { painterFor } from '../src/entities/armorSets.js';
import { buildHumanoid, refine } from '../src/entities/humanoid.js';
import { carryChest } from '../src/entities/hunterReal.js';
import { roundPart, TORSO_DEPTH } from '../src/entities/hunterForm.js';
import { buildShieldModel } from '../src/entities/weaponModels.js';

const plate = painterFor('adamite');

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

test('Adamite pieces hold together in isolation and the narrowed HD chest retains its trim', () => {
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
  const { M: shield, ox, oy, oz, size } = buildShieldModel('adamite');
  assert.deepEqual([shield.sx, shield.sy, shield.sz, ox, oy, oz, size], [46, 10, 48, 23, 3, 24, 0.015]);
  for (const [label, m] of Object.entries({ helm, chest, arms, legs, boots, shield })) connected(m, label);

  const torso = new Grid(26, 56, 18);
  carryChest(chest, torso.data.slice(), torso);
  const hd = refine(torso);
  roundPart(hd, { power: 2.6, depth: TORSO_DEPTH, row0: -16 });
  connected(hd, 'rounded chest');
});

test('Adamite greaves and boots respect the smithable metal seam', () => {
  for (const slot of ['legs', 'boots']) {
    const rows = new Set();
    plate.paintLeg((x, y) => rows.add(y), { [slot]: true });
    assert.deepEqual([Math.min(...rows), Math.max(...rows), rows.size],
      slot === 'legs' ? [10, 23, 14] : [0, 9, 10]);
  }
});

test('Adamite keeps torso clearance and the sun above the scarab on both mounts', () => {
  for (const hd of [false, true]) {
    const { torsoBounds, shieldG, shieldBack } = buildHumanoid({
      hd, style: 'real', armor: { chest: 'adamite', shield: 'adamite' },
    });
    const bounds = [...torsoBounds.min.toArray(), ...torsoBounds.max.toArray()];
    assert.deepEqual(bounds.map(n => Math.round(n * 100)), [-24, -9, -21, 24, 69, 21]);
    for (const mount of [shieldG, shieldBack]) {
      const sun = new Vector3(0, 0, -1).applyQuaternion(mount.quaternion);
      assert.ok(sun.y > 0.99, 'inverted shield');
    }
  }
});
