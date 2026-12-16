import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { VoxelModel, VOXEL_GLOW } from '../src/engine/voxel.js';
import { painterFor } from '../src/entities/armorSets.js';
import { buildHumanoid, refine } from '../src/entities/humanoid.js';
import { carryArmor, carryChest } from '../src/entities/hunterReal.js';
import { ARM_FORM_ARMORED, roundPart, TORSO_DEPTH } from '../src/entities/hunterForm.js';
import { buildShieldModel } from '../src/entities/weaponModels.js';

const plate = painterFor('rune');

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

test('Rune pieces hold together in isolation and the narrowed HD chest retains its trim', () => {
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
  const { M: shield, ox, oy, oz, size } = buildShieldModel('rune');
  assert.deepEqual([shield.sx, shield.sy, shield.sz, ox, oy, oz, size], [46, 10, 48, 23, 3, 24, 0.015]);
  for (const [label, m] of Object.entries({ helm, chest, arms, legs, boots, shield })) connected(m, label);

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

test('Rune greaves and boots respect the smithable metal seam', () => {
  for (const slot of ['legs', 'boots']) {
    const rows = new Set();
    plate.paintLeg((x, y) => rows.add(y), { [slot]: true });
    assert.deepEqual([Math.min(...rows), Math.max(...rows), rows.size],
      slot === 'legs' ? [10, 23, 14] : [0, 9, 10]);
  }
});

test('Rune keeps torso clearance and the inscription upright on both mounts', () => {
  for (const hd of [false, true]) {
    const { torsoBounds, shieldG, shieldBack } = buildHumanoid({
      hd, style: 'real', armor: { chest: 'rune', shield: 'rune' },
    });
    const bounds = [...torsoBounds.min.toArray(), ...torsoBounds.max.toArray()];
    assert.deepEqual(bounds.map(n => Math.round(n * 100)), [-24, -9, -21, 24, 69, 21]);
    for (const mount of [shieldG, shieldBack]) {
      const top = new Vector3(0, 0, -1).applyQuaternion(mount.quaternion);
      assert.ok(top.y > 0.99, 'inverted shield');
    }
  }
});

test('Rune has exposed, paired eye slits and a visible inscription', () => {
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
    if (grid === helm) {
      for (const x of [7, 12]) assert.ok(grid.data[grid.idx(x, 7, 17)] & VOXEL_GLOW, 'covered eye slit');
    } else assert.ok(lit.has(12) && lit.has(13));
  }
});

test('Rune gauntlet stays behind the face of the shield when guarding', () => {
  const { root, shieldG, fistL } = buildHumanoid({
    hd: true, style: 'real', armor: { arms: 'rune', shield: 'rune' },
  });
  const point = new Vector3();
  for (const tilt of [Math.PI / 2, 2.72]) {
    shieldG.rotation.set(tilt, 0, -0.34);
    root.updateMatrixWorld(true);
    const frame = shieldG.children[0].matrixWorld.clone().invert();
    let furthest = -Infinity;
    fistL.traverse(o => {
      if (!o.isMesh) return;
      const matrix = frame.clone().multiply(o.matrixWorld);
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        furthest = Math.max(furthest, point.fromBufferAttribute(pos, i).applyMatrix4(matrix).y);
      }
    });
    assert.ok(Number.isFinite(furthest) && furthest < 0, `gauntlet reaches ${furthest}`);
  }
});

test('Rune Shield has an upright central stroke and twelve legible rim marks', () => {
  const { M, ox, oz } = buildShieldModel('rune');
  const marks = new Set();
  let tail = 0;
  for (let x = 0; x < M.sx; x++) for (let z = 0; z < M.sz; z++) {
    let y = M.sy - 1;
    while (y >= 0 && !M.has(x, y, z)) y--;
    if (y < 0 || !(M.data[M.idx(x, y, z)] & VOXEL_GLOW)) continue;
    const dx = x + 0.5 - ox, dz = z + 0.5 - oz;
    const r = Math.hypot(dx, dz);
    if (r >= 13 && r < 17.5) {
      const sector = Math.round(Math.atan2(dx, -dz) / (Math.PI / 6));
      marks.add((sector + 12) % 12);
    }
    if (Math.abs(dx) < 1 && dz > 4 && dz < 8) tail++;
  }
  assert.equal(marks.size, 12);
  assert.equal(tail, 8);
});
