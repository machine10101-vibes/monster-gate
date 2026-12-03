import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GOODS, GOODS_ORDER, TREES, TREE_LIST, TREE_RARES, LEVEL_SKILLS } from '../src/data/gathering.js';
import { hasGoodsModel } from '../src/world/gatherModels.js';
import { NEW_TREE_TYPES, buildTree, buildWorldheart, tagTrees } from '../src/world/treeModels.js';
import { WorldTrees, parseWorldTreeId, worldTreeId } from '../src/world/woodland.js';
import { plantWoodlands } from '../src/world/woodlandPlant.js';
import { W, ZONE } from '../src/world/terrain.js';

const ALL = ['oak', 'pine', 'maple', 'birch', 'willow', 'palm', 'redwood', 'baobab', 'acacia', 'mangrove', 'bloodthorn', 'crystalheart', 'emberwood', 'frostwillow', 'soulroot', 'ironbark', 'sporecap', 'stormcrown', 'voidshade', 'worldheart'];

test('woodcutting has all 20 tree types, each with its own logs', () => {
  assert.deepEqual(Object.keys(TREES).sort(), [...ALL].sort());
  for (const id of ALL) {
    const t = TREES[id];
    assert.equal(t.log, `${id}_logs`, id);
    assert.ok(GOODS[t.log], `${id} logs are a good`);
    assert.ok(GOODS_ORDER.includes(t.log), `${id} logs are listed`);
    assert.ok(hasGoodsModel(t.log), `${id} logs have a model`);
    assert.ok(t.level >= 1 && t.level <= 99 && t.respawn > 0 && t.xp > 0, id);
  }
  // Ordered by level; the Worldheart is the last and hardest.
  for (let i = 1; i < TREE_LIST.length; i++) assert.ok(TREE_LIST[i].level >= TREE_LIST[i - 1].level);
  assert.equal(TREE_LIST.at(-1).id, 'worldheart');
  assert.ok(TREES.ironbark.base < TREES.redwood.base, 'ironbark is tough to harvest');
  assert.equal(TREE_RARES.bloodthorn.id, 'bloodthorn_sap');
  assert.ok(GOODS.bloodthorn_sap && hasGoodsModel('bloodthorn_sap'));
  assert.ok(LEVEL_SKILLS.woodcutting.unlocks.length >= 20);
});

test('every new tree model builds and is tagged with its woodcutting type', () => {
  assert.equal(NEW_TREE_TYPES.length, 12);
  for (const type of NEW_TREE_TYPES) {
    assert.ok(TREES[type], type);
    const parts = buildTree(type, 1);
    assert.equal(parts.treeType, type);
    assert.ok(parts.some((p) => p.kind === 'solid' && p.geo.attributes.position.count > 0), `${type} has a solid mesh`);
    const box = new THREE.Box3();
    for (const p of parts) { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); }
    assert.ok(box.min.y > -0.6 && box.max.y > 1.8 && box.max.y < 9, `${type} stands on the ground (${box.min.y.toFixed(2)}..${box.max.y.toFixed(2)})`);
  }
  for (const glowing of ['crystalheart', 'emberwood', 'voidshade', 'soulroot', 'stormcrown']) {
    assert.ok(buildTree(glowing, 2).some((p) => p.kind === 'glow'), `${glowing} glows`);
  }
  const heart = buildWorldheart(1);
  assert.equal(heart.treeType, 'worldheart');
  const hb = new THREE.Box3();
  for (const p of heart) { p.geo.computeBoundingBox(); hb.union(p.geo.boundingBox); }
  assert.ok(hb.max.y > 15, 'the Worldheart is colossal');
  const list = [[{}], [{}]];
  tagTrees(list, 'pine');
  assert.ok(list.every((parts) => parts.treeType === 'pine'));
});

test('world tree ids round to the half unit and parse back', () => {
  const id = worldTreeId('oak', 101.26, -7.74);
  assert.equal(id, 'wt:oak:101.5:-7.5');
  assert.deepEqual(parseWorldTreeId(id), { type: 'oak', x: 101.5, z: -7.5 });
  assert.equal(parseWorldTreeId('tree_oak_0'), null);
  assert.ok(worldTreeId('crystalheart', -1234.5, -1234.5).length <= 40, 'fits the gather id limit');
});

function fakeTree() {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mats = { solid: new THREE.MeshBasicMaterial(), glow: new THREE.MeshBasicMaterial(), window: new THREE.MeshBasicMaterial() };
  const world = { group: new THREE.Group(), mats };
  const base = new THREE.Matrix4().makeTranslation(10, 2, 20);
  const bucket = { geo, matrices: [new THREE.Matrix4(), base] };
  bucket.mesh = new THREE.InstancedMesh(geo, mats.solid, 2);
  bucket.mesh.setMatrixAt(1, base);
  const trees = new WorldTrees(world);
  const node = trees.add('willow', 10, 2, 20, 0, 1, [{ bucket, index: 1 }]);
  return { world, trees, node, bucket };
}

test('felling a world tree hides its instance and shows a stump; it regrows', () => {
  const { world, trees, node, bucket } = fakeTree();
  const m = new THREE.Matrix4();
  assert.equal(trees.near(11, 21, 3)[0], node);
  assert.equal(trees.near(40, 40, 3).length, 0);
  trees.aim(node, 14, 20);
  assert.ok(node.standX > 10 && Math.abs(node.standZ - 20) < 1e-9, 'stands on the hunter side');

  node.ready = false;
  node.respawnT = 2;
  node.full.visible = false;
  node.dead.visible = true;
  bucket.mesh.getMatrixAt(1, m);
  assert.equal(new THREE.Vector3().setFromMatrixScale(m).x, 0, 'trunk and canopy hidden');
  assert.equal(world.group.children.length, 1, 'a stump stands in its place');
  assert.equal(node.dead.visible, true);

  trees.tick(1);
  assert.equal(node.ready, false);
  trees.tick(1.5);
  assert.equal(node.ready, true);
  assert.equal(node.dead.visible, false);
  for (let i = 0; i < 20; i++) trees.tick(0.1);
  bucket.mesh.getMatrixAt(1, m);
  assert.ok(m.equals(bucket.matrices[1]), 'back to its original matrix');
  assert.equal(trees.active.size, 0);
});

test('new trees are planted by biome: willows by water, acacias on dry ground, ironbark by the mines', () => {
  const H = new Float32Array(W * W).fill(2);
  const zone = new Uint8Array(W * W).fill(ZONE.FIELD);
  for (let z = 60; z < 84; z++) for (let x = 60; x < 84; x++) H[z * W + x] = -1; // a lake
  for (let z = 20; z < 26; z++) for (let x = 20; x < 26; x++) zone[z * W + x] = ZONE.MINE;
  const data = { H, zone, pathMask: new Uint8Array(W * W), slope: new Float32Array(W * W) };
  const placed = [];
  const occupied = [];
  const model = (t) => { const p = [{ geo: {}, kind: 'solid' }]; p.treeType = t; return [p]; };
  const world = {
    lands: [{ kind: 'brookside', x0: 0, z0: 0, data }, { kind: 'sunspill', x0: W, z0: 0, data }],
    models: { woodland: { willow: model('willow'), acacia: model('acacia'), baobab: model('baobab'), ironbark: model('ironbark') }, jungle: {} },
    treeDots: [],
    free: (x, z, r) => !occupied.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r),
    occupy: (x, z, r) => occupied.push({ x, z, r }),
    circle() {},
    putAt: (parts, x, z) => placed.push({ type: parts.treeType, x, z }),
  };
  const counts = plantWoodlands(world);
  assert.ok(counts.willow > 0 && counts.acacia > 0 && counts.ironbark > 0, JSON.stringify(counts));
  const lake = (p) => Math.max(Math.abs((p.x % W) - 72), Math.abs(p.z - 72)); // distance in cells from the square lake's centre
  for (const p of placed.filter((q) => q.type === 'willow')) assert.ok(p.x < W && lake(p) >= 12 && lake(p) < 19, 'willow on the brookside lakeshore');
  for (const p of placed.filter((q) => q.type === 'acacia')) assert.ok(p.x >= W && lake(p) > 16, 'acacia on dry sunspill ground');
  for (const p of placed.filter((q) => q.type === 'ironbark')) assert.ok(Math.hypot(((p.x % W) + W) % W - 23, p.z - 23) < 22, 'ironbark by a mine');
});
