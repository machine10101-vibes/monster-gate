import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blendWoodEdges, woodEdgeOffset } from '../src/world/woodEdge.js';
import { W, ZONE } from '../src/world/terrain.js';
import { TILE } from '../src/engine/materials.js';
import { WorldTrees } from '../src/world/woodland.js';

/** Two flat wild lands side by side, the west one a thick oak wood and the east one bare or a pine wood. */
function twoLands({ eastTrees = false, town = false } = {}) {
  const land = (x0, kind) => ({
    kind, x0, z0: 0,
    data: { H: new Float32Array(W * W).fill(3), zone: new Uint8Array(W * W).fill(town && x0 ? ZONE.TOWN : ZONE.FIELD), top: new Uint8Array(W * W).fill(TILE.GRASS), pathMask: new Float32Array(W * W) },
  });
  const lands = [land(0, 'west'), land(W, 'east')];
  const oak = Object.assign([{ geo: {} }], { treeType: 'oak' });
  const pine = Object.assign([{ geo: {} }], { treeType: 'pine' });
  const world = {
    lands, treeLog: [], treeDots: [], buckets: new Map(), placed: [], taken: [], colliders: [],
    // As the game keeps them: people by name, the rest in lists.
    npcSpots: { keeper: { x: 10, z: 10 } }, monsterSpawns: [{ x: 20, z: 20 }], fishSpots: [],
    landAt: (x, z) => lands.find((l) => x >= l.x0 && x < l.x0 + W && z >= 0 && z < W) || null,
    free(x, z, r) { return !this.taken.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < (t.r + r) ** 2); },
    occupy(x, z, r) { this.taken.push({ x, z, r }); },
    circle(x, z, r) { this.colliders.push({ x, z, r }); },
    overLedge: () => false,
    isWater: () => false,
    place(parts, x, y, z, rotY, scale, opts = {}) {
      const t = { parts, x, y, z, rotY, scale, opts, refs: [], node: null, keep: false };
      this.treeLog.push(t);
      this.placed.push(t);
    },
    putAt(parts, x, z, rotY, scale, opts) { this.place(parts, x, 3, z, rotY, scale, opts); },
    unplaceTree(t, clear) { t.gone = true; t.cleared = !!clear; },
  };
  const plant = (parts, x0, x1) => {
    for (let z = 2; z < W; z += 4) for (let x = x0 + 2; x < x1; x += 4) { world.place(parts, x + 0.5, 3, z + 0.5, 0, 1); world.occupy(x + 0.5, z + 0.5, 1.2); }
  };
  plant(oak, 0, W);
  if (eastTrees) plant(pine, W, 2 * W);
  world.placed.length = 0;
  return { world, oak, pine };
}

test('the wood edge wanders to both sides of the tile line and comes back to it at the corners', () => {
  let lo = 0, hi = 0;
  for (let z = 0; z < W; z += 1) {
    const off = woodEdgeOffset(W, true, W, z + 0.5);
    lo = Math.min(lo, off);
    hi = Math.max(hi, off);
  }
  assert.ok(hi > 6 && lo < -6, `the edge wanders both ways (${lo.toFixed(1)}..${hi.toFixed(1)})`);
  assert.ok(Math.abs(woodEdgeOffset(W, true, W, 0.5)) < 1.5 && Math.abs(woodEdgeOffset(W, true, W, W - 0.5)) < 1.5);
  // The same place always gives the same edge: every hunter sees the same wood.
  assert.equal(woodEdgeOffset(W, true, W + 3.5, 40.5), woodEdgeOffset(W, true, W + 3.5, 40.5));
});

test('a thick wood and the bare land beside it meet on a wandering edge, not on the tile line', () => {
  const { world, oak } = twoLands();
  const done = blendWoodEdges(world);
  assert.ok(done.planted > 12, `oaks planted out: ${done.planted}`);
  assert.ok(done.cleared > 12, `oaks making way: ${done.cleared}`);
  assert.equal(done.turned, 0);
  const out = world.placed;
  assert.ok(out.every((t) => t.parts === oak && t.x > W && t.x < W + 23), 'only oaks, only on the bare side, only near the line');
  // Where the wood now ends, stretch by stretch along the border.
  const standing = world.treeLog.filter((t) => !t.gone);
  const edge = [];
  for (let z = 18; z < W - 18; z += 12) edge.push(Math.max(...standing.filter((t) => t.z >= z && t.z < z + 12).map((t) => t.x - W)));
  assert.ok(Math.max(...edge) > 5 && Math.min(...edge) < -5, `the wood's edge lies on both sides of the line: ${edge.map((d) => d.toFixed(0))}`);
  for (const t of out) for (const u of out) if (t !== u) assert.ok(Math.hypot(t.x - u.x, t.z - u.z) > 1.4, 'no two planted on top of each other');
  assert.equal(world.treeDots.length, done.planted);
  assert.equal(world.colliders.length, done.planted);
  assert.ok(world.treeLog.filter((t) => t.gone).every((t) => t.cleared), 'a tree that makes way leaves its ground free');
});

test('two different woods trade trees across the line, each keeping its own away from it', () => {
  const { world, oak, pine } = twoLands({ eastTrees: true });
  const before = world.treeLog.length;
  const done = blendWoodEdges(world);
  assert.ok(done.turned > 40, `trees turned: ${done.turned}`);
  const gone = world.treeLog.filter((t) => t.gone);
  assert.equal(gone.length, done.turned + done.cleared);
  assert.ok(done.cleared < done.turned / 4, `two woods as thick as each other clear next to nothing: ${done.cleared}`);
  assert.equal(world.treeLog.length, before + done.turned + done.planted);
  const pinesWest = world.placed.filter((t) => t.parts === pine && t.x < W);
  const oaksEast = world.placed.filter((t) => t.parts === oak && t.x > W);
  assert.ok(pinesWest.length > 10 && oaksEast.length > 10, `both ways: ${pinesWest.length} pines west, ${oaksEast.length} oaks east`);
  // Each new tree stands exactly where the old one stood.
  for (const t of world.placed.filter((p) => p.turned && gone.some((g) => g.x === p.x && g.z === p.z))) assert.ok(Math.abs(t.x - W) < 23);
  assert.ok(!world.treeLog.some((t) => !t.gone && !t.turned && t.parts === oak && t.x > W));
});

test('near a border every tree stands on its own kind of ground: pines on the snow, oaks on the grass', () => {
  const { world, oak, pine } = twoLands({ eastTrees: true });
  const [west, east] = world.lands;
  // The east land is snow country, with a rim of grass inside its own edge between z 40 and z 80, as the plan
  // gives the snow lands; and the drawn border sends a lobe of snow 20 cells into the west land below z 30.
  east.data.top.fill(TILE.SNOW);
  for (let z = 40; z < 80; z++) for (let x = 0; x < 24; x++) east.data.top[z * W + x] = TILE.GRASS;
  west.look = { top: west.data.top.slice() };
  for (let z = 0; z < 30; z++) for (let x = W - 20; x < W; x++) west.look.top[z * W + x] = TILE.SNOW;
  const done = blendWoodEdges(world);
  const standing = world.treeLog.filter((t) => !t.gone);
  const rim = standing.filter((t) => t.x > W && t.x < W + 24 && t.z >= 40 && t.z < 80);
  assert.ok(rim.length > 40 && rim.every((t) => t.parts === oak), 'oaks on the snow land\'s rim of grass');
  const lobe = standing.filter((t) => t.x > W - 20 && t.x < W && t.z < 30);
  assert.ok(lobe.length > 20 && lobe.every((t) => t.parts === pine), 'pines on the snow drawn into the oak wood');
  const snow = standing.filter((t) => t.x > W + 24);
  assert.ok(snow.every((t) => t.parts === pine), 'no oak anywhere on the snow');
  assert.ok(standing.filter((t) => t.x < W - 20).every((t) => t.parts === oak), 'no pine in the meadow behind');
  assert.ok(done.suited > 60, `trees that changed for the ground: ${done.suited}`);
});

test('nothing is planted in a town, on a road or in water, and kept trees are left alone', () => {
  const town = twoLands({ town: true });
  assert.equal(blendWoodEdges(town.world).planted, 0, 'no trees in a town');
  const road = twoLands();
  road.world.lands[1].data.pathMask.fill(1);
  assert.equal(blendWoodEdges(road.world).planted, 0, 'no trees on a road');
  const sea = twoLands();
  sea.world.lands[1].data.H.fill(-1);
  assert.equal(blendWoodEdges(sea.world).planted, 0, 'no trees in the sea');
  const kept = twoLands({ eastTrees: true });
  for (const t of kept.world.treeLog) t.keep = true;
  const done = blendWoodEdges(kept.world);
  assert.equal(done.turned + done.planted + done.cleared, 0, 'kept trees neither turn, seed nor make way');
});

test('a tree taken out before the world is drawn is forgotten by the woodcutting list', () => {
  const trees = new WorldTrees({});
  const refs = [{ bucket: { matrices: [] }, index: 0 }];
  const node = trees.add('oak', 10.5, 3, 20.5, 0, 1, refs);
  assert.equal(trees.near(10.5, 20.5, 2).length, 1);
  trees.remove(node, refs);
  assert.equal(trees.list.length, 0);
  assert.equal(trees.byId.size, 0);
  assert.equal(trees.near(10.5, 20.5, 2).length, 0);
});

test('the world blends its wood edges last, after everything is built', () => {
  const src = readFileSync(new URL('../src/world/world.js', import.meta.url), 'utf8');
  const blend = src.indexOf('blendWoodEdges(this)');
  assert.ok(blend > src.indexOf('plantWoodlands(this)') && blend > src.indexOf('buildFishingVillage(this)'));
  const end = src.indexOf('this.finalize();', blend);
  assert.ok(end > blend);
  // After it come only the small growth passes, which plant no trees and build nothing.
  const after = [...src.slice(blend, end).matchAll(/(\w+)\(this\)/g)].map((m) => m[1]);
  assert.deepEqual(after, ['blendWoodEdges', 'dressShores', 'sowMeadows']);
});
