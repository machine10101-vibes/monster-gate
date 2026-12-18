import assert from 'node:assert/strict';
import { test } from 'node:test';
import { VoxelModel } from '../src/engine/voxel.js';
import { painterFor } from '../src/entities/armorSets.js';
import { BEAST_SETS, PLATE_SIGNATURES } from '../src/entities/armorBeasts.js';

const MONSTER_SOFT = ['sobekarleather', 'sobekarcloth', 'budgeleather', 'budgecloth', 'darkleather', 'darkcloth', 'volcanumleather', 'volcanumcloth', 'yetileather', 'yeticloth', 'varkarnleather', 'varkarncloth', 'morrowgauntleather', 'morrowgauntcloth', 'bellwardenleather', 'bellwardencloth', 'velthraleather', 'velthracloth', 'skyrendleather', 'skyrendcloth', 'quagmawleather', 'quagmawcloth', 'grimthreshleather', 'grimthreshcloth', 'raptorleather', 'raptorcloth', 'rexleather', 'rexcloth'];
const MONSTER_PLATE = ['budgeset', 'darksyceset', 'volcanumset', 'yetiset', 'rexset', 'varkarnset', 'morrowgauntset', 'bellwardenset', 'velthraset', 'skyrendset', 'quagmawset', 'grimthreshset', 'sobekarset'];

/** The set of filled voxels each painter produces on an empty canvas, as a string key set. */
function shapes(id) {
  const p = painterFor(id);
  const H = new VoxelModel(20, 24, 20);
  p.paintHelm(H, (r) => r + 1);
  const T = new VoxelModel(26, 56, 18);
  p.paintChest(T, (y) => y + 16);
  const A = new VoxelModel(14, 30, 14);
  p.paintArm(A, (x, y, z, c, g) => A.set(x, y, z, c, g));
  const L = new VoxelModel(14, 30, 16);
  p.paintLeg((x, y, z, c, g) => L.set(x, y, z, c, g), { legs: true, boots: true });
  const keys = (M) => {
    const s = new Set();
    for (let z = 0; z < M.sz; z++) for (let y = 0; y < M.sy; y++) for (let x = 0; x < M.sx; x++) if (M.has(x, y, z)) s.add(`${x},${y},${z}`);
    return s;
  };
  return { helm: keys(H), chest: keys(T), arm: keys(A), leg: keys(L) };
}

const diff = (a, b) => {
  let d = 0;
  for (const k of a) if (!b.has(k)) d++;
  for (const k of b) if (!a.has(k)) d++;
  return d;
};

test('every monster leather, cloth and plate set has its own painter', () => {
  for (const id of [...MONSTER_SOFT, 'rexset', 'varkarnset', 'morrowgauntset', 'bellwardenset', 'velthraset', 'skyrendset', 'quagmawset', 'grimthreshset', 'sobekarset']) assert.ok(BEAST_SETS.includes(id), `${id} is bespoke`);
  for (const id of ['budgeset', 'darksyceset', 'volcanumset', 'yetiset']) assert.ok(PLATE_SIGNATURES[id], `${id} has a signature`);
  for (const id of [...MONSTER_SOFT, ...MONSTER_PLATE]) assert.ok(painterFor(id), id);
});

test('no two monster sets share a silhouette: helm, chest and arm shapes all differ', () => {
  const all = [...MONSTER_SOFT, ...MONSTER_PLATE];
  const S = Object.fromEntries(all.map((id) => [id, shapes(id)]));
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      const a = S[all[i]];
      const b = S[all[j]];
      for (const part of ['helm', 'chest', 'arm']) {
        assert.ok(diff(a[part], b[part]) >= 40, `${all[i]} and ${all[j]} ${part} differ by ${diff(a[part], b[part])} voxels`);
      }
    }
});

test('bespoke sets never paint black holes and cover the hunter belt, sleeves and boots', () => {
  for (const id of BEAST_SETS) {
    const p = painterFor(id);
    const T = new VoxelModel(26, 56, 18);
    p.paintChest(T, (y) => y + 16);
    const A = new VoxelModel(14, 30, 14);
    p.paintArm(A, (x, y, z, c, g) => A.set(x, y, z, c, g));
    const L = new VoxelModel(14, 30, 16);
    p.paintLeg((x, y, z, c, g) => L.set(x, y, z, c, g), { legs: true, boots: true });
    for (const M of [T, A, L])
      for (let i = 0; i < M.data.length; i++) if (M.data[i]) assert.notEqual(M.data[i] & 0xffffff, 0, `${id} painted pure black at ${i}`);
    // Belt band, upper arm and shin are all painted by the set itself.
    assert.ok(T.has(12, 16 + 2, 15), `${id} covers the belt buckle`);
    assert.ok(A.has(2, 18, 6) && A.has(1, 24, 6), `${id} covers the sleeve and shoulder`);
    assert.ok(L.has(2, 8, 6) && L.has(2, 18, 6), `${id} covers shin and thigh`);
  }
});

// Paint on empty grids so the body, an adjoining slot or a trophy cannot hide loose trim.
test('Budge Dragon and Darksycle pieces fit their own slots and form one face-connected shape', () => {
  class CheckedModel extends VoxelModel {
    set(x, y, z, color, glow) {
      assert.ok(this.inside(x, y, z), `outside grid at ${x},${y},${z}`);
      super.set(x, y, z, color, glow);
    }
  }
  for (const id of ['budgeset', 'budgeleather', 'budgecloth', 'darksyceset', 'darkleather', 'darkcloth']) {
    const p = painterFor(id);
    const helm = new CheckedModel(20, 24, 20);
    const chest = new CheckedModel(26, 56, 18);
    const arms = new CheckedModel(14, 30, 14);
    const legs = new CheckedModel(14, 30, 16);
    const boots = new CheckedModel(14, 30, 16);
    p.paintHelm(helm, (r) => r + 1);
    p.paintChest(chest, (y) => y + 16);
    p.paintArm(arms, arms.set.bind(arms));
    p.paintLeg(legs.set.bind(legs), { legs: true });
    p.paintLeg(boots.set.bind(boots), { boots: true });

    for (const [slot, m] of Object.entries({ helm, chest, arms, legs, boots })) {
      const first = m.data.findIndex(Boolean);
      assert.ok(first >= 0, `${id} ${slot} is empty`);
      const seen = new Set([first]);
      for (const i of seen) {
        const x = i % m.sx, y = Math.floor(i / m.sx) % m.sy, z = Math.floor(i / (m.sx * m.sy));
        if (m === boots) assert.ok(y < 12, `${id} boots overwrite legs`);
        if (m === legs) assert.ok(y >= 12, `${id} legs overwrite boots`);
        for (const d of [-1, 1]) {
          if (m.has(x + d, y, z)) seen.add(m.idx(x + d, y, z));
          if (m.has(x, y + d, z)) seen.add(m.idx(x, y + d, z));
          if (m.has(x, y, z + d)) seen.add(m.idx(x, y, z + d));
        }
      }
      assert.equal(seen.size, m.count(), `${id} ${slot} has detached voxels`);
    }
  }
});
