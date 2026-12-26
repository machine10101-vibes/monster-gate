import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { buildTerrainMeshes, W, ZONE, WATER_SURFACE } from '../src/world/terrain.js';
import { TILE, toonMaterial } from '../src/engine/materials.js';
import { GROUND_GLSL, groundMaterial, landTextures } from '../src/engine/ground.js';
import { LAYER, LAYERS, SHEET_PX, paintSheet, topLayer } from '../src/engine/groundSheet.js';
import { MAX_SHIFT, relaxLedges, shiftAt } from '../src/world/relax.js';
import { shoreField } from '../src/world/shoreField.js';
import { coverChunk } from '../src/world/groundCover.js';
import { layFields } from '../src/world/groundLook.js';
import { drawnCell } from '../src/world/landBlend.js';
import { casPlan, genCasTile, underDeck } from '../src/world/casindoraTerrain.js';
import { buildFarSea, buildTileRivers } from '../src/world/casindoraWater.js';
import { CAS_ORIGIN, CAS_TILE } from '../src/data/casindora.js';
import { dressCasTile } from '../src/world/casindoraDress.js';
import { overLip, TIDE_FALLS } from '../src/world/tideFalls.js';
import { World } from '../src/world/world.js';
import { TILES } from '../src/world/tiles.js';

const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

/** A land of one ground at one height, for the parts of a test to change. */
function plain(h = 2, tile = TILE.GRASS) {
  const n = W * W;
  return {
    H: new Float32Array(n).fill(h),
    zone: new Uint8Array(n),
    top: new Uint8Array(n).fill(tile),
    tint: new Float32Array(n * 3).fill(1),
    forest: new Float32Array(n),
    pathMask: new Float32Array(n),
    slope: new Float32Array(n),
  };
}
const tileOf = (cx, cz) => {
  const g = genCasTile(cx, cz);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
};

test('every kind of ground has its own sheet, painted the same each time', () => {
  assert.equal(Object.keys(LAYER).length, LAYERS);
  for (const [name, tile] of Object.entries(TILE)) {
    if (typeof tile !== 'number') continue;
    const l = topLayer(tile);
    assert.ok(l >= 0 && l < LAYERS, `${name} has a sheet`);
  }
  for (const layer of [LAYER.GRASS, LAYER.COBBLE, LAYER.SAND]) {
    const a = paintSheet(layer);
    assert.equal(a.length, SHEET_PX * SHEET_PX * 4);
    assert.deepEqual(a, paintSheet(layer));
  }
});

test('the ground shader hangs on world position and the shared plan alone', () => {
  assert.doesNotMatch(GROUND_GLSL, /uTime|uCloudTime|uPlayer|random/i);
  assert.match(src('src/world/world.js'), /groundMaterial\(this\.mats\.terrain\)/);
  // Every land and every streamed tile draws with it, and a tile that goes takes its plan with it.
  assert.match(src('src/world/casindoraStream.js'), /o\.userData\.ground\?\.dispose\(\)/);
  assert.match(src('src/world/mapCasPreview.js'), /o\.userData\.ground\?\.dispose\(\)/);
});

test('the plan texture keeps a land and marks where two grounds meet', () => {
  const d = plain();
  for (let z = 40; z < 60; z++) for (let x = 40; x < 60; x++) d.top[z * W + x] = TILE.SAND;
  const { plan, width } = landTextures(d, W, W);
  const at = (x, z) => plan.image.data[((z + 2) * width + x + 2) * 4 + 3];
  assert.equal(at(10, 10), LAYER.GRASS, 'plain turf, nothing to blend');
  assert.equal(at(50, 50), LAYER.SAND, 'the middle of the sand');
  assert.equal(at(40, 50), LAYER.SAND + 128, 'the edge of the sand is blended');
  assert.equal(at(39, 50), LAYER.GRASS + 128, 'and so is the turf beside it');
});

test('across a border the ground reads the next land, so the blend runs on', () => {
  const a = { x0: 0, z0: 0, data: plain(2, TILE.GRASS) };
  const b = { x0: W, z0: 0, data: plain(2, TILE.SNOW) };
  const next = drawnCell([a, b], W + 0.5, 3.5);
  assert.equal(next.data.top[next.i], TILE.SNOW);
  assert.equal(drawnCell([a, b], -5, 0), null);
  const { plan, width } = landTextures(a.data, W, W, (x, z) => drawnCell([a, b], x, z));
  assert.equal(plan.image.data[((5 + 2) * width + W - 1 + 2) * 4 + 3], LAYER.GRASS + 128);
});

test('a Casindora tile knows the ground just past its edge as its neighbour will build it', () => {
  const a = tileOf(7, 3);
  const b = tileOf(8, 3);
  for (let z = 0; z < W; z += 3) {
    const c = a.beyond(W, z);
    assert.equal(c.data.top[c.i], b.drawn.top[z * W]);
    assert.ok(Math.abs(c.data.H[c.i] - b.H[z * W]) < 1e-6);
  }
  assert.equal(a.beyond(W + 9, 0), null);
});

test("Casindora's ground is drawn in patches, and what it is made of stays as it was", () => {
  const d = tileOf(10, 4);
  let lone = [0, 0];
  let moved = 0;
  const grass = (t) => (t === TILE.FLOWER_GRASS ? TILE.GRASS : t);
  [d.top, d.drawn.top].forEach((t, k) => {
    for (let z = 1; z < W - 1; z++) for (let x = 1; x < W - 1; x++) {
      const i = z * W + x;
      if (d.pathMask[i] || d.wet[i]) continue;
      if (![i - 1, i + 1, i - W, i + W].some((j) => grass(t[j]) === grass(t[i]))) lone[k]++;
      if (k && d.top[i] !== t[i]) moved++;
    }
  });
  assert.ok(moved > 50 && lone[1] < lone[0] * 0.5, `${lone[0]} lone cells, ${lone[1]} drawn`);
  // Roads and paving are drawn where they are.
  for (let i = 0; i < W * W; i++) if (d.top[i] === TILE.PATH || d.top[i] === TILE.COBBLE) assert.equal(d.drawn.top[i], d.top[i]);
});

test('the ground keeps clear of a bridge deck, and only there', () => {
  const b = casPlan().bridges[0];
  assert.ok(underDeck(b.x, b.z) < b.deck);
  assert.equal(underDeck(b.x + b.span * 2, b.z + b.span * 2), null);
  // Its two ends still meet the road.
  assert.equal(underDeck(b.x + b.dx * b.span * 0.5, b.z + b.dz * b.span * 0.5), null);
});

test('a river is drawn face up', () => {
  const [cx, cz] = [15, 2];
  const m = buildTileRivers(casPlan(), cx, cz);
  const p = m.geometry.getAttribute('position');
  const v = [0, 1, 2].map(() => new THREE.Vector3());
  const n = new THREE.Vector3();
  for (let i = 0; i < m.geometry.index.count; i += 3) {
    v.forEach((q, k) => q.fromBufferAttribute(p, m.geometry.index.getX(i + k)));
    assert.ok(new THREE.Triangle(...v).getNormal(n).y > 0.5, 'from below it is culled');
  }
});

test('a river thins away into the lake or sea it reaches, and has no hard end', () => {
  const plan = casPlan();
  let ends = 0;
  const seen = new Set();
  for (const r of plan.rivers) {
    r.line.pts.forEach(([x, z], i) => {
      if (i && r.inLake[i] && !r.inLake[i - 1]) seen.add(`${Math.floor(x / W)},${Math.floor(z / W)}`);
      if (i && r.level[i] <= 0.3 && r.level[i - 1] > 0.3) seen.add(`${Math.floor(x / W)},${Math.floor(z / W)}`);
    });
  }
  assert.ok(seen.size > 3);
  for (const key of seen) {
    const m = buildTileRivers(plan, ...key.split(',').map(Number));
    if (!m) continue;
    const f = m.geometry.getAttribute('aFlow');
    const ix = m.geometry.index;
    // Every vertex row with a neighbour on one side only is an end of the ribbon.
    const uses = new Map();
    for (let i = 0; i < ix.count; i += 6) for (const v of [ix.getX(i), ix.getX(i + 1)]) uses.set(v, (uses.get(v) || 0) + 1);
    for (const [v, k] of uses) if (k === 1 && f.getW(v) === 0) ends++;
  }
  assert.ok(ends >= 4, `${ends} ends thinned out`);
});

test('nothing green grows out of the snowfields of Casindora', () => {
  const list = (home) => new Proxy({}, { get: (_, k) => (typeof k === 'string' ? (k === 'arctic' && !home ? list('arctic') : [Object.assign([{}], { tag: `${home || ''}${k}` })]) : undefined) });
  const [cx, cz] = [8, 1];
  const data = tileOf(cx, cz);
  const x0 = 1152 + cx * W;
  const z0 = (cz - 5) * W;
  const at = [];
  const ctx = new Proxy({ place: (parts, x, y, z) => at.push([parts.tag || parts[0]?.tag, x, z]) }, { get: (o, k) => o[k] || (() => {}) });
  for (const step of dressCasTile({ models: list('') }, { info: { cx, cz, x0, z0 } }, data, ctx, casPlan())) void step;
  let snowy = 0;
  for (const [tag, x, z] of at) {
    const i = Math.floor(z - z0) * W + Math.floor(x - x0);
    if (data.drawn.top[i] !== TILE.SNOW && data.drawn.top[i] !== TILE.ICE) continue;
    if (/snowPines|frostPines/.test(tag)) snowy++;
    assert.doesNotMatch(String(tag), /^(pines|oaks|autumn|giants|bushes|ferns|flowers)$/, `at ${x}, ${z}`);
  }
  assert.ok(snowy > 10, `${snowy} pines stand in the snow`);
});

test('a gentle beach on stepped ground slopes to the water, with a waterline that wanders', () => {
  const d = plain(1, TILE.SAND);
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
    d.H[z * W + x] = z < 70 ? 0.6 - Math.max(0, z - 66) * 0.08 : -1;
    if (z >= 70) d.zone[z * W + x] = ZONE.WATER;
  }
  const shift = relaxLedges(d);
  const line = [];
  for (let x = 10; x < 134; x++) line.push(shift[(70 * (W + 1) + x) * 2 + 1]);
  assert.ok(Math.max(...line) - Math.min(...line) > 0.3, 'a ruler-straight shore');
  const g = buildTerrainMeshes(d, groundMaterial(toonMaterial()), { shift, outside: () => null });
  g.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  for (const x of [30.4, 61.7, 100.2]) {
    let last = null;
    for (let z = 60; z < 71.4; z += 0.2) {
      ray.set(new THREE.Vector3(x, 20, z), new THREE.Vector3(0, -1, 0));
      const y = ray.intersectObject(g, true)[0]?.point.y;
      assert.ok(y != null, `a hole at ${x}, ${z}`);
      if (last != null && last > WATER_SURFACE - 0.02) assert.ok(last - y < 0.3, `a step of ${last - y} at ${x}, ${z}`);
      last = y;
    }
  }
});

test('the water on Low covers the same ground as on High, with no slivers between wide and narrow cells', () => {
  const d = plain(3, TILE.SAND);
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
    const r = Math.hypot(x - 70, z - 66) + Math.sin(x * 0.4) * 3;
    if (r < 30) d.H[z * W + x] = r < 14 ? -4 : -1; // a step in the bed far from any bank is drawn off the plan too
  }
  const land = { x0: 0, z0: 0, data: d, shift: relaxLedges(d) };
  const of = (id) => {
    const group = new THREE.Group();
    const w = Object.assign(Object.create(World.prototype), { lands: [land], group, quality: { id } });
    w.buildWater();
    return group.children.find((m) => m.name === 'mg-water' && m.geometry.index.count > 0);
  };
  const measure = (m) => {
    const p = m.geometry.getAttribute('position');
    const ix = m.geometry.index;
    // Every edge of the sheet's inside is shared by two triangles that run it in opposite directions.
    const edges = new Map();
    const key = (i) => `${p.getX(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let area = 0;
    for (let i = 0; i < ix.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => ix.getX(i + k));
      area += Math.abs((p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a)) - (p.getX(c) - p.getX(a)) * (p.getZ(b) - p.getZ(a))) / 2;
      for (const [u, v] of [[a, b], [b, c], [c, a]]) edges.set(`${key(u)}>${key(v)}`, 1);
    }
    let open = 0;
    for (const e of edges.keys()) if (!edges.has(e.split('>').reverse().join('>'))) open++;
    return { area, open, tris: ix.count / 3 };
  };
  const low = measure(of('low'));
  const high = measure(of('high'));
  assert.ok(Math.abs(low.area - high.area) < 0.01, `${low.area} against ${high.area}`);
  assert.equal(low.open, high.open, 'an edge that only one side draws is a crack');
  assert.ok(low.tris < high.tris * 0.75, `${low.tris} of ${high.tris} triangles`);
});

test('the river runs to the very lip of the falls at Mirrormere', () => {
  const { lip, lake } = TIDE_FALLS;
  for (let x = lip.x - lip.w / 2 + 0.5; x < lip.x + lip.w / 2 - 0.4; x++) assert.ok(overLip(x, lip.z, -0.8), `dry at ${x}`);
  assert.ok(!overLip(lip.x, lip.z + 1, lake.bed) && !overLip(lip.x, lip.z, lake.surface - 1), 'the lake keeps its own water');
  assert.ok(!overLip(lip.x + lip.w / 2 + 1, lip.z, 0.2), 'and none lies out over the rock');
});

test('in rolling country the bank runs into the water with no wall between', () => {
  const d = plain(3, TILE.SAND);
  d.smooth = true;
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
    d.H[z * W + x] = Math.min(3, Math.max(-1.5, (Math.abs(x - 72) - 6) * 0.5));
    if (d.H[z * W + x] < 0.2) d.zone[z * W + x] = ZONE.WATER;
  }
  const g = buildTerrainMeshes(d, groundMaterial(toonMaterial()), { smooth: true, outside: () => null });
  g.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  let last = null;
  for (let x = 60; x < 84; x += 0.25) {
    ray.set(new THREE.Vector3(x + 0.01, 20, 40.5), new THREE.Vector3(0, -1, 0));
    const y = ray.intersectObject(g, true)[0]?.point.y;
    assert.ok(y != null, `a hole at ${x}`);
    if (last != null) assert.ok(Math.abs(y - last) < 0.3, `a step of ${Math.abs(y - last)} at ${x}`);
    last = y;
  }
});

test('banks are drawn in slopes, never far from the plan, and not at a land border', () => {
  const d = plain(3);
  // A bank running down the land at an angle.
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) if (x + z > 140) d.H[z * W + x] = 1;
  const shift = relaxLedges(d, { ox: 144, oz: 288 });
  assert.deepEqual(shift, relaxLedges(d, { ox: 144, oz: 288 }), 'the same for everyone');
  let far = 0;
  let moved = 0;
  for (const v of shift) {
    assert.ok(Number.isFinite(v) && Math.abs(v) <= MAX_SHIFT + 1e-6);
    far = Math.max(far, Math.abs(v));
    if (v) moved++;
  }
  assert.ok(far > 0.15 && moved > 100, `the bank is moved (${moved}, ${far})`);
  const vw = W + 1;
  for (let k = 0; k <= W; k++) for (const v of [k, W * vw + k, k * vw, k * vw + W]) assert.equal(shift[v * 2] || shift[v * 2 + 1], 0);
  assert.deepEqual(shiftAt(shift, W, W, 0, 20.5, [9, 9]), [0, 0]);
  // Cobbles, fields and town ground keep their straight sides.
  d.top.fill(TILE.COBBLE);
  assert.ok(relaxLedges(d).every((v) => v === 0));
});

test('the plan keeps its heights: the drawn ground is a copy', () => {
  const d = plain(3);
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) if (x + z > 140) d.H[z * W + x] = 1;
  const before = { H: d.H.slice(), top: d.top.slice(), tint: d.tint.slice(), zone: d.zone.slice() };
  buildTerrainMeshes(d, groundMaterial(toonMaterial()), { shift: relaxLedges(d), outside: () => 2 });
  for (const k of Object.keys(before)) assert.deepEqual(d[k], before[k], k);
});

test('every wet cell near a bank has a bed under it, and ground above the water is never left out', () => {
  const d = plain(1.5);
  for (let z = 60; z < 80; z++) for (let x = 60; x < 80; x++) {
    d.H[z * W + x] = x < 64 ? 0.5 : -0.5;
    d.zone[z * W + x] = ZONE.WATER;
    d.top[z * W + x] = TILE.SAND;
  }
  const g = buildTerrainMeshes(d, groundMaterial(toonMaterial()), { outside: () => 1.5 });
  g.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const hit = (x, z) => {
    ray.set(new THREE.Vector3(x, 20, z), new THREE.Vector3(0, -1, 0));
    return ray.intersectObject(g, true)[0]?.point.y ?? null;
  };
  for (let z = 60.5; z < 80; z += 1) for (let x = 60.5; x < 80; x += 1) assert.ok(hit(x, z) != null, `a hole at ${x}, ${z}`);
  // The shelf stands out of the water though the plan calls it water: it was a hole to the sky.
  assert.ok(hit(61.5, 70.5) > WATER_SURFACE);
  assert.ok(hit(70.5, 70.5) < WATER_SURFACE);
});

test('the water deepens smoothly from its banks', () => {
  const f = shoreField(40, 40, (x) => x < 10, () => 2.4);
  assert.equal(f.shore(10, 20), 0);
  assert.equal(f.shore(14, 20), 4);
  let last = -1;
  for (let x = 10; x < 24; x++) {
    const d = f.deep(x, 20);
    assert.ok(d >= last - 1e-6, 'never shallower further out');
    assert.ok(d - Math.max(0, last) < 0.75, 'and never a step');
    last = d;
  }
  assert.ok(last > 2.2);
  // A cell in the corner of a bank has all four corners on the shore. Its middle is not.
  assert.ok(f.middle(10, 20)[0] > 0.4);
});

test('ground cover is the same for everyone, on dry open ground only', () => {
  const data = plain(2);
  for (let z = 0; z < 8; z++) for (let x = 0; x < 4; x++) data.H[(z + 16) * W + x + 16] = -1;
  for (let z = 0; z < 8; z++) data.zone[(z + 16) * W + 23] = ZONE.FARM;
  const land = { x0: 0, z0: 0, data };
  const a = coverChunk(land, 2, 2);
  assert.deepEqual(a, coverChunk(land, 2, 2));
  assert.ok(a.blade.length > 80);
  for (let i = 0; i < a.blade.length; i += 8) {
    assert.ok(a.blade[i] >= 19.9 && a.blade[i] <= 23.1, 'none in the water or the farm');
    assert.equal(a.blade[i + 1], 2, 'on the ground');
  }
  assert.equal(coverChunk(land, 2, 2, { blocked: () => true }).blade.length, 0, 'none through a floor');
  assert.equal(coverChunk({ x0: 0, z0: 0, data: plain(2, TILE.BRICK) }, 2, 2).blade.length, 0, 'none on paving');
  // It follows the hunter only in how far it is drawn.
  const code = src('src/world/groundCover.js');
  assert.doesNotMatch(code, /Math\.random|performance\.now|Date\.now/);
});

test("Gilantre's fields are drawn whole and leave the plan alone", () => {
  const lands = TILES.filter((t) => t.kind === 'gilantreNe' || t.kind === 'gilantreSe').map((t) => ({ kind: t.kind, x0: 432, z0: t.kind === 'gilantreNe' ? 0 : W, data: plain(2) }));
  for (const l of lands) for (let i = 0; i < W * W; i += 2) l.data.top[i] = TILE.FARMLAND;
  const plan = lands.map((l) => l.data.top.slice());
  const plots = layFields(lands);
  assert.ok(plots.length >= 10, `${plots.length} plots`);
  lands.forEach((l, k) => assert.deepEqual(l.data.top, plan[k]));
  // No ploughed cell stands by itself.
  for (const l of lands) {
    const t = l.look.top;
    for (let z = 1; z < W - 1; z++) for (let x = 1; x < W - 1; x++) {
      const i = z * W + x;
      if (t[i] === TILE.FARMLAND) assert.ok([i - 1, i + 1, i - W, i + W].some((j) => t[j] === TILE.FARMLAND));
    }
  }
});

test('the land fades into the foot of the sky, and the water with it', () => {
  const sky = src('src/world/sky.js');
  assert.match(sky, /col = mix\(col, uFog, haze/);
  assert.match(sky, /u\.uFog\.value\.copy\(this\.fog\.color\)/);
  assert.match(sky, /toneMapped: false/);
  assert.match(src('src/world/world.js'), /#include <colorspace_fragment>\s*#include <fog_fragment>/);
});

test('no wall stands out of the ground it belongs to, along a border as well as inside a land', () => {
  const d = plain();
  // Ground that climbs in half and whole steps, as the snow shore does, right across the border rows.
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) d.H[z * W + x] = 1 + Math.round((Math.sin(x * 0.55) + Math.sin(z * 0.4 + x * 0.2) + 2) * 1.2) / 2;
  const g = buildTerrainMeshes(d, groundMaterial(toonMaterial()), { outside: () => null });
  const tops = new Map();
  const walls = [];
  g.traverse((m) => {
    const p = m.geometry?.attributes.position;
    const f = m.geometry?.attributes.aFace;
    if (!f) return;
    for (let i = 0; i < p.count; i++) {
      const key = `${Math.round(p.getX(i) * 4)},${Math.round(p.getZ(i) * 4)}`;
      if (f.getY(i) < 1.5) tops.set(key, Math.max(tops.get(key) ?? -9, p.getY(i)));
      else if (i % 4 > 1) walls.push([key, p.getY(i)]);
    }
  });
  assert.ok(tops.size > W * W * 0.9);
  const boards = walls.filter(([key, y]) => tops.has(key) && y > tops.get(key) + 0.03);
  assert.equal(boards.length, 0, `${boards.length} wall corners stand clear of the ground`);
});

test('the far sea keeps out from under a Casindora tile that is built, and comes back when it goes', () => {
  const sea = buildFarSea(new THREE.MeshBasicMaterial());
  const p = sea.geometry.attributes.position;
  const at = (x, z) => {
    for (let i = 0; i < p.count; i += 4) if (x >= p.getX(i) && x < p.getX(i + 2) && z >= p.getZ(i) && z < p.getZ(i + 2)) return p.getY(i);
    return null;
  };
  const mid = (cx, cz) => [CAS_ORIGIN.x + (cx + 0.5) * CAS_TILE, CAS_ORIGIN.z + (cz + 0.5) * CAS_TILE];
  assert.ok(at(...mid(3, 4)) > 0.2);
  sea.userData.under(3, 4, true);
  assert.ok(at(...mid(3, 4)) < -3, 'out of the way');
  for (const [cx, cz] of [[2, 4], [4, 4], [3, 3], [3, 5], [-4, -4]]) assert.ok(at(...mid(cx, cz)) > 0.2, 'and only there');
  sea.userData.under(3, 4, false);
  assert.ok(at(...mid(3, 4)) > 0.2);
});

test('a beach that shelves half a unit a cell has a shore without teeth', async () => {
  const { relaxLedges } = await import('../src/world/relax.js');
  const W = 144;
  for (const [a, b] of [[1, 2], [1, 1], [2, 3], [1, 4]]) {
    const long = Math.hypot(a, b);
    const H = Float32Array.from({ length: W * W }, (_, i) => Math.max(-0.5, Math.min(1, Math.round((((a * ((i % W) - 70) + b * (Math.floor(i / W) - 70)) / long) * 0.35) * 2) / 2)));
    const shift = relaxLedges({ H, zone: new Uint8Array(W * W), top: new Uint8Array(W * W) });
    const wet = (x, z) => H[z * W + x] < 0.3;
    const off = [];
    for (let z = 20; z < 124; z++) for (let x = 20; x < 124; x++) {
      const n = wet(x - 1, z - 1) + wet(x, z - 1) + wet(x - 1, z) + wet(x, z);
      if (n && n < 4) off.push((a * (x + shift[(z * (W + 1) + x) * 2]) + b * (z + shift[(z * (W + 1) + x) * 2 + 1])) / long);
    }
    const mean = off.reduce((p, q) => p + q, 0) / off.length;
    assert.ok(off.length > 100);
    assert.ok(Math.max(...off.map((v) => Math.abs(v - mean))) < 0.36, `the shore along ${a}:${b} strays from its line`);
  }
});
