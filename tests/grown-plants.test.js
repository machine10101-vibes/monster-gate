import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildAshTree } from '../src/world/volcanicModels.js';
import { buildDeadTree, buildFrostBush, buildFrostFlower, buildFrostPine } from '../src/world/arcticModels.js';
import { buildBush, buildGiant, buildLilyPad, buildLog, buildOak, buildPine, buildStump } from '../src/world/models.js';
import { NEW_TREE_TYPES, buildTree, buildWorldheart } from '../src/world/treeModels.js';
import { buildBamboo, buildBananas, buildBroadleaf, buildHibiscus, buildJungleGiants, buildMangrove, buildPalms, buildPalmsLean, buildPalmsShort, buildTropBush } from '../src/world/jungleModels.js';
import { VoxelModel } from '../src/engine/voxel.js';
import { SKIN } from '../src/engine/skins.js';
import { grownAll } from '../src/world/grownMesh.js';
import { sound } from './support/geometry.js';

/** Everything that grows, with the most triangles one of its shapes may take where it stands in numbers. */
const PLANTS = {
  pine: [2200, () => [1, 2, 3].map((s) => buildPine(s))],
  'snow pine': [2800, () => [11, 12, 13].map((s) => buildPine(s, true))],
  'frost pine': [3700, () => [buildFrostPine(1, 5, 6), buildFrostPine(4, 7, 7)]],
  oak: [4800, () => ['green', 'light', 'autumn'].map((c, i) => buildOak(i + 1, c))],
  giant: [14500, () => [1, 2].map((s) => buildGiant(s))],
  bush: [1700, () => [1, 2, 3].map((s) => buildBush(s, s === 2))],
  stump: [3000, () => [1, 2].map((s) => buildStump(s))],
  log: [1800, () => [1, 2, 3, 4].map((s) => buildLog(s))],
  'lily pad': [800, () => [1, 2, 3].map((s) => buildLilyPad(s, s === 3))],
  'dead tree': [2300, () => [1, 2].map((s) => buildDeadTree(s))],
  'frost bush': [1100, () => [buildFrostBush(1)]],
  'frost flower': [900, () => [1, 2].map((s) => buildFrostFlower(s))],
  'ash tree': [4400, () => [1, 2].map((s) => buildAshTree(s))],
  palm: [4700, () => [...buildPalms(), ...buildPalmsLean(), ...buildPalmsShort()]],
  'jungle giant': [11500, buildJungleGiants],
  broadleaf: [4200, buildBroadleaf],
  banana: [3300, buildBananas],
  mangrove: [6800, buildMangrove],
  'jungle bush': [2200, () => [...buildTropBush(), ...buildHibiscus()]],
  bamboo: [5500, buildBamboo],
};

const body = (parts) => parts.reduce((n, p) => n + (p.geo.userData.core ?? p.geo.index.count) / 3, 0);

for (const [name, [most, make]] of Object.entries(PLANTS)) {
  test(`${name}: each shape is whole, within its share of the frame, and the same for every hunter`, () => {
    const [once, again] = [make(), make()];
    once.forEach((parts, k) => {
      assert.ok(body(parts) <= most, `${name} ${k + 1} takes ${body(parts)} triangles of ${most}`);
      parts.forEach((p, i) => {
        sound(p.geo, `${name} ${k + 1} ${p.kind}`, p.kind === 'solid', true);
        assert.deepEqual(p.geo.attributes.position.array, again[k][i].geo.attributes.position.array);
        assert.deepEqual(p.geo.attributes.color.array, again[k][i].geo.attributes.color.array);
      });
    });
  });
}

test('every wood a hunter can fell is whole', () => {
  for (const type of NEW_TREE_TYPES) buildTree(type, 1).forEach((p) => sound(p.geo, `${type} ${p.kind}`, p.kind === 'solid', true));
  buildWorldheart(1).forEach((p) => sound(p.geo, `worldheart ${p.kind}`, p.kind === 'solid', true));
});

test('a grid comes out as one closed, rounded skin that knows leaf from wood and lights its glow', () => {
  const M = new VoxelModel(8, 8, 8);
  for (let x = 1; x < 7; x++) for (let y = 1; y < 7; y++) for (let z = 1; z < 7; z++) M.set(x, y, z, y > 3 ? 0x4c9a3c : 0x6a4a30);
  const [part] = grownAll([[M, 0.25, 4, 0, 4]], { sink: false });
  assert.equal(part.kind, 'solid');
  sound(part.geo, 'block');
  const p = part.geo.attributes.position.array;
  const edges = new Map();
  const at = (i) => [0, 1, 2].map((k) => p[i * 3 + k].toFixed(3)).join();
  const idx = part.geo.index.array;
  for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) {
    const [a, b] = [at(idx[i + k]), at(idx[i + ((k + 1) % 3)])];
    if (a === b) continue;
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    edges.set(key, (edges.get(key) || 0) + 1);
  }
  assert.ok([...edges.values()].every((n) => n % 2 === 0), 'no gap in it anywhere');
  // Its corners are drawn in: nothing reaches as far out as the corner of the block it came from.
  let far = 0;
  for (let i = 0; i < p.length; i += 3) far = Math.max(far, Math.hypot(p[i], p[i + 1] - 1, p[i + 2]));
  assert.ok(far < Math.hypot(0.75, 0.75, 0.75) * 0.95 && far > 0.75, `reaches ${far.toFixed(2)}`);
  const skins = new Set();
  const s = part.geo.attributes.aSkin.array;
  for (let i = 2; i < s.length; i += 3) skins.add(Math.round(s[i]));
  assert.deepEqual([...skins].sort((a, b) => a - b), [SKIN.ROUGH, SKIN.LEAF].sort((a, b) => a - b));
});
