import test from 'node:test';
import assert from 'node:assert/strict';
import { VoxelModel } from '../src/engine/voxel.js';
import { painterFor } from '../src/entities/armorSets.js';
import { refine } from '../src/entities/humanoid.js';
import { carryArmor, carryChest } from '../src/entities/hunterReal.js';
import { ARM_FORM_ARMORED, roundPart, TORSO_DEPTH } from '../src/entities/hunterForm.js';

const plate = painterFor('titanium');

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

test('Titanium pieces hold together in isolation and the narrowed HD chest retains its trim', () => {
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
  for (const [label, m] of Object.entries({ helm, chest, arms, legs, boots })) connected(m, label);

  const torso = new Grid(26, 56, 18);
  carryChest(chest, torso.data.slice(), torso);
  const hd = refine(torso);
  roundPart(hd, { power: 2.6, depth: TORSO_DEPTH, row0: -16 });
  connected(hd, 'rounded chest');

  const arm = new Grid(14, 34, 14);
  carryArmor(arms, arm.data.slice(), arm, 'arm');
  const gauntlet = refine(arm);
  roundPart(gauntlet, { form: ARM_FORM_ARMORED, core: true });
  connected(gauntlet, 'rounded shoulder');
});

test('Titanium greaves and boots respect the smithable metal seam', () => {
  for (const slot of ['legs', 'boots']) {
    const rows = new Set();
    plate.paintLeg((x, y) => rows.add(y), { [slot]: true });
    assert.deepEqual([Math.min(...rows), Math.max(...rows), rows.size],
      slot === 'legs' ? [10, 23, 14] : [0, 9, 10]);
  }
});

