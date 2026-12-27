// Each land of Noreldin has its own ground and its own things standing on it (src/world/landCharacter.js, landDress.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MEADOWS, bloomAt, characterGround, duneAt, roadDepth, stripOf } from '../src/world/landCharacter.js';
import { dressLands, sowMeadows, wayStyle } from '../src/world/landDress.js';
import { buildLandModels, FLOWERS } from '../src/world/landModels.js';
import { landTextures } from '../src/engine/ground.js';
import { LAYER } from '../src/engine/groundSheet.js';
import { blendLandBorders, drawnData } from '../src/world/landBlend.js';
import { generateTile, W, WATER_Y, ZONE } from '../src/world/terrain.js';
import { STARTER, TILES } from '../src/world/tiles.js';
import { openSouthPass, generateSouthford, SOUTH_Z } from '../src/world/southford.js';
import { openSouthfordDesert, OASIS } from '../src/world/desert.js';
import { openRingPasses, openValeSides, generateRing } from '../src/world/ring.js';
import { TILE } from '../src/engine/materials.js';
import { OPEN_GROUND_LOW } from '../src/engine/shadowReach.js';

const oak = generateTile(STARTER);
openSouthPass(oak);
openRingPasses(oak);
const northEdge = new Float32Array(W);
for (let x = 0; x < W; x++) northEdge[x] = oak.H[(W - 1) * W + x];
const south = generateSouthford(northEdge);
openValeSides(south);
openSouthfordDesert(south);
const lands = [
  { role: 'oak', x0: 0, z0: 0, data: oak },
  { role: 'south', x0: 0, z0: SOUTH_Z, data: south, tileId: TILES.find((t) => t.kind === 'southford').id },
  ...generateRing(oak, south),
];
const plan = lands.map((l) => ({ H: l.data.H.slice(), top: l.data.top.slice(), tint: l.data.tint.slice(), pathMask: l.data.pathMask.slice(), zone: l.data.zone.slice() }));
const drawn = characterGround(lands);
blendLandBorders(lands); // as the game does, before anything is stood on it
const byKind = Object.fromEntries(lands.filter((l) => l.kind).map((l) => [l.kind, l]));
const ring = lands.filter((l) => l.role === 'ring');

/** A world that remembers what was put where, with the same ground rules the real one has. */
function fakeWorld(quality = { scatter: 1 }) {
  const put = [];
  const taken = [];
  const colliders = [];
  const model = (name) => Object.assign([{ name }], { called: name });
  const list = (name, n = 3) => Array.from({ length: n }, () => model(name));
  const L = Object.fromEntries(['hayRoll', 'wall', 'wallEnd', 'milestone', 'milestoneElven', 'snowPole', 'sandCairn', 'emberPost', 'idolStone', 'woodLantern', 'duneGrass', 'marram', 'glass', 'glassBig', 'sastrugi', 'iceRidge', 'lavaCrack'].map((k) => [k, list(k)]));
  L.crags = list('crag', 4);
  L.flowers = Object.fromEntries(Object.keys(FLOWERS).map((k) => [k, list(`flower:${k}`)]));
  L.crops = Object.fromEntries(['wheat', 'barley', 'maize', 'cabbage', 'beans'].map((k) => [k, list(`crop:${k}`)]));
  const J = Object.fromEntries(['palms', 'palmsLean', 'bigLeaves', 'hibiscus', 'ferns', 'tropBush', 'mossRocks'].map((k) => [k, list(k)]));
  const landAt = (x, z) => lands.find((l) => x >= l.x0 && x < l.x0 + W && z >= l.z0 && z < l.z0 + W) || null;
  const heightAt = (x, z) => {
    const l = landAt(x, z);
    return l ? l.data.H[(Math.floor(z) - l.z0) * W + Math.floor(x) - l.x0] : -3;
  };
  const cell = new Map();
  return {
    put, colliders, lands, quality, landAt, heightAt, footAt: heightAt,
    npcSpots: {}, monsterSpawns: [], fishSpots: [], lightSpots: [],
    models: { land: L, jungle: J, arctic: { snowRocks: list('rock') }, volcanic: { rocks: list('rock') }, desert: { rocks: list('rock') }, rocks: list('rock'), fence: list('fence'), cattails: list('cattail'), reeds: list('reed') },
    playable: () => true,
    isWater: (x, z) => heightAt(x, z) < WATER_Y,
    overLedge: () => false,
    occupy(x, z, r) {
      const t = { x, z, r };
      taken.push(t);
      const k = `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
      if (!cell.has(k)) cell.set(k, []);
      cell.get(k).push(t);
    },
    free(x, z, r) {
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++)
        for (const t of cell.get(`${Math.floor(x / 8) + dx},${Math.floor(z / 8) + dz}`) || []) if (Math.hypot(t.x - x, t.z - z) < t.r + r) return false;
      return true;
    },
    circle(x, z, r) { colliders.push({ x, z, r }); },
    putAt(parts, x, z, yaw, scale, opts = {}) { put.push({ what: parts.called, x, z, yaw, scale, opts }); },
  };
}
const world = fakeWorld();
const set = dressLands(world);
const flowers = sowMeadows(world);
const roadAt = (x, z) => {
  const l = world.landAt(x, z);
  return !!l && l.data.pathMask[(Math.floor(z) - l.z0) * W + Math.floor(x) - l.x0] > 0;
};

test('the drawn ground changes and the plan under it does not', () => {
  lands.forEach((l, n) => {
    for (const k of ['H', 'top', 'tint', 'pathMask', 'zone']) assert.deepEqual(l.data[k], plan[n][k], `${l.kind || l.role} ${k}`);
  });
  for (const k of ['bloom', 'dune', 'snow', 'road', 'ember', 'turf', 'crop']) assert.ok(drawn[k] > 500, `${k}: ${drawn[k]}`);
});

test('every green land has flowers of its own, in drifts and not all over', () => {
  for (const l of ring) {
    let green = 0;
    let bloom = 0;
    for (let i = 0; i < W * W; i++) {
      if (l.data.top[i] !== TILE.GRASS && l.data.top[i] !== TILE.FLOWER_GRASS) continue;
      green++;
      if ((bloomAt(l, l.x0 + (i % W), l.z0 + ((i / W) | 0))?.k || 0) > 0.4) bloom++;
    }
    if (green < 3500 || l.arctic || l.volcanic) continue;
    assert.ok(MEADOWS[l.kind], `${l.kind} has ${green} cells of grass and no flowers named for it`);
    const share = bloom / green;
    assert.ok(share > 0.02 && share < 0.5, `${l.kind}: flowers on ${(share * 100).toFixed(0)}% of its grass`);
  }
  for (const def of Object.values(MEADOWS)) for (const k of def.kinds) assert.ok(FLOWERS[k], k);
  // Neighbours that used to be one lawn no longer share a flower list.
  const names = ['harefield', 'northleas', 'goldmead', 'brookside', 'eastleas', 'hayfield', 'longacre'].map((k) => MEADOWS[k].kinds.join());
  assert.equal(new Set(names).size, names.length);
});

test('snow roads are drawn as trodden snow and stay roads on the plan and the map', () => {
  const l = byKind.icewind;
  const { plan: tex } = landTextures(drawnData(l), W, W);
  const width = tex.image.width;
  const pad = (width - W) / 2;
  let packed = 0;
  let road = 0;
  for (let z = 8; z < W - 8; z++) for (let x = 8; x < W - 8; x++) {
    if (drawnData(l).top[z * W + x] !== TILE.PATH) continue;
    road++;
    if (tex.image.data[((z + pad) * width + x + pad) * 4 + 3] % 64 === LAYER.PACKED) packed++;
  }
  assert.ok(road > 300, `the map still has the road: ${road}`);
  assert.ok(packed / road > 0.9, `${packed} of ${road} cells of road are trodden snow`);
  // A road through a meadow is earth.
  const g = byKind.northleas;
  const t2 = landTextures(drawnData(g), W, W).plan.image.data;
  for (let i = 3; i < t2.length; i += 4) assert.notEqual(t2[i] % 64, LAYER.PACKED);
});

test('roads have something along them in every country, and nothing stands on them', () => {
  const styles = new Set();
  for (const l of ring) {
    if (!l.roads.length) continue;
    styles.add(wayStyle(l));
  }
  for (const s of ['wall', 'rail', 'wood', 'jungle', 'snow', 'ash', 'sand', 'elven']) assert.ok(styles.has(s), s);
  assert.ok(set.marks > 200 && set.wall > 150 && set.rail > 60, JSON.stringify(set));
  const solid = /^(crag|wall|wallEnd|fence|milestone|milestoneElven|snowPole|sandCairn|emberPost|idolStone|woodLantern|hayRoll|glass|glassBig|iceRidge|palms|palmsLean)$/;
  for (const p of world.put) if (solid.test(p.what)) assert.ok(!roadAt(p.x, p.z), `${p.what} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} stands on a road`);
  for (const c of world.colliders) assert.ok(!roadAt(c.x, c.z), `something solid at ${c.x.toFixed(1)}, ${c.z.toFixed(1)} blocks a road`);
});

test('a road can be left on either side: no wall runs on for more than a stretch', () => {
  // Walk beside the road from wall to wall: stretches of touching lengths end within twenty metres.
  const walls = world.put.filter((p) => /^(wall|wallEnd|fence)$/.test(p.what));
  const left = new Set(walls);
  while (left.size) {
    const first = left.values().next().value;
    left.delete(first);
    const run = [first];
    for (let i = 0; i < run.length; i++) for (const o of left) if (Math.hypot(o.x - run[i].x, o.z - run[i].z) < 1.9) {
      left.delete(o);
      run.push(o);
    }
    const far = Math.max(...run.map((p) => Math.hypot(p.x - first.x, p.z - first.z)));
    assert.ok(far < 20, `a wall by ${first.x.toFixed(0)}, ${first.z.toFixed(0)} runs ${far.toFixed(0)} m without a gap`);
  }
});

test('crops stand on the ploughed strips only, one kind to a strip', () => {
  assert.ok(set.crops > 300, `${set.crops}`);
  const l = byKind.longacre;
  for (const p of world.put.filter((q) => q.what.startsWith('crop:'))) {
    const lx = Math.floor(p.x) - l.x0;
    const lz = Math.floor(p.z) - l.z0;
    assert.equal(l.data.top[lz * W + lx], TILE.FARMLAND);
    assert.equal(`crop:${stripOf(p.x - l.x0, p.z - l.z0).crop}`, p.what);
  }
});

test('nothing of the new dressing stands in the water, in a town or at a post people and monsters keep', () => {
  const w = fakeWorld();
  const spots = w.put.length;
  assert.equal(spots, 0);
  // Put a hunter's friend and a monster where a crag and a waymark went, and dress the land again.
  const crag = world.put.find((p) => p.what === 'crag');
  const mark = world.put.find((p) => p.what === 'milestone');
  w.npcSpots.keeper = { x: crag.x, z: crag.z };
  w.monsterSpawns = [{ x: mark.x, z: mark.z }];
  dressLands(w);
  assert.ok(!w.put.some((p) => p.what !== 'rock' && !p.what.startsWith('crop') && Math.hypot(p.x - crag.x, p.z - crag.z) < 3), 'the keeper keeps their ground');
  assert.ok(!w.colliders.some((c) => Math.hypot(c.x - mark.x, c.z - mark.z) < 3), 'so does the monster');
  for (const p of world.put) {
    if (p.what === 'rock') continue; // stones hold a road's bank where it stands in a brook
    const l = world.landAt(p.x, p.z);
    const i = (Math.floor(p.z) - l.z0) * W + Math.floor(p.x) - l.x0;
    assert.ok(![ZONE.WATER, ZONE.TOWN, ZONE.MINE, ZONE.GATE].includes(l.data.zone[i]), `${p.what} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
  }
});

test('every player is given the same land, and graphics quality changes only the flowers', () => {
  const again = fakeWorld();
  dressLands(again);
  const low = fakeWorld({ scatter: 0.5 });
  const lowSet = dressLands(low);
  const fewer = sowMeadows(low);
  const key = (w) => w.colliders.map((c) => `${c.x.toFixed(3)},${c.z.toFixed(3)},${c.r.toFixed(3)}`).join('|');
  assert.equal(key(again), key(world));
  assert.equal(key(low), key(world), 'what stops a step is the same on every machine');
  const { flowers: _, ...rest } = lowSet;
  assert.deepEqual(rest, set);
  assert.ok(fewer < flowers * 0.7 && fewer > 0);
});

test('the oasis is a garden, and the desert has dunes', () => {
  const by = world.put.filter((p) => Math.hypot(p.x - OASIS.x, p.z - OASIS.z) < OASIS.r + 22);
  assert.ok(by.filter((p) => /palms/.test(p.what)).length > 15);
  assert.ok(by.length > 400, `${by.length}`);
  assert.equal(byKind.greenbowl.detailBiome(...[...Array(W * W).keys()].filter((i) => byKind.greenbowl.data.top[i] === TILE.GRASS).slice(0, 1).flatMap((i) => [i % W, (i / W) | 0])), 'garden');
  let lee = 0;
  let sun = 0;
  for (let x = 0; x < 200; x++) for (let z = 300; z < 420; z += 3) {
    const d = duneAt(x, z);
    if (d.tall < 0.6) continue;
    if (d.lee > 0) lee++;
    else sun++;
  }
  assert.ok(lee > 100 && sun > lee * 2, `${sun} on the slopes, ${lee} in the lee`);
});

test('a road is trodden in its middle and worn at its hems', () => {
  const m = new Float32Array(W * W);
  for (let z = 0; z < W; z++) for (let x = 60; x < 65; x++) m[z * W + x] = 1;
  assert.equal(roadDepth(m, 59, 70), 0);
  assert.equal(roadDepth(m, 60, 70), 1);
  assert.equal(roadDepth(m, 61, 70), 2);
  assert.equal(roadDepth(m, 62, 70), 3);
});

test('the new models are sound and light enough to stand in numbers', () => {
  const m = buildLandModels();
  const tris = (parts) => parts.reduce((n, p) => n + p.geo.index.count / 3, 0);
  const each = (v, fn, path = '') => {
    if (Array.isArray(v) && v[0]?.geo) fn(v, path);
    else for (const [k, q] of Object.entries(v)) each(q, fn, `${path}/${k}`);
  };
  each(m, (parts, path) => {
    for (const p of parts) for (const c of p.geo.attributes.position.array) assert.ok(Number.isFinite(c), path);
    const box = parts[0].geo.boundingBox;
    assert.ok(box.min.y < 0.02 && box.min.y > -0.6, `${path} stands on the ground (${box.min.y.toFixed(2)})`);
    if (/flowers|crops|Grass|marram/.test(path)) assert.ok(tris(parts) <= 560, `${path}: ${tris(parts)}`);
    else assert.ok(tris(parts) < 10500, `${path}: ${tris(parts)}`);
  });
});

test('the game runs all of it, and says what it did', () => {
  const src = readFileSync(new URL('../src/world/world.js', import.meta.url), 'utf8');
  const at = (s) => {
    const i = src.indexOf(s);
    assert.ok(i > 0, s);
    return i;
  };
  assert.ok(at('characterGround(this.lands)') < at('blendLandBorders(this.lands)'), 'the ground is given its character before the borders are blended');
  assert.ok(at('dressLands(this)') < at('enrichWorld(this);'), 'the woods grow round walls and crags');
  assert.ok(at('sowMeadows(this)') < at('this.finalize();'));
});

test('no ground lies as low as the floor under which the open world drops no shadows', () => {
  for (const l of lands) assert.ok(l.data.H.reduce((a, b) => Math.min(a, b)) > OPEN_GROUND_LOW + 2);
});
