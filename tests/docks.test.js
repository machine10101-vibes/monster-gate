import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAS_ORIGIN, CAS_TILE } from '../src/data/casindora.js';
import { CAS_FISH_SPOTS } from '../src/data/casindoraFishing.js';
import { casPlan, genCasTile } from '../src/world/casindoraTerrain.js';
import { COVE_LANDINGS, JETTY, dressCoveLandings, jettyFloor, jettySite, layJetty } from '../src/world/casindoraJetty.js';
import { buildBollard, buildGangplank, buildHarborCrane, buildPierPiece, buildPierStage, buildQuayEdge } from '../src/world/windwardModels.js';
import { WATER_Y } from '../src/world/terrain.js';

const src = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const box = (parts) => {
  const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity, verts: 0 };
  for (const p of parts) {
    const { min, max } = p.geo.boundingBox;
    b.x0 = Math.min(b.x0, min.x); b.x1 = Math.max(b.x1, max.x);
    b.y0 = Math.min(b.y0, min.y); b.y1 = Math.max(b.y1, max.y);
    b.z0 = Math.min(b.z0, min.z); b.z1 = Math.max(b.z1, max.z);
    b.verts += p.geo.attributes.position.count;
  }
  return b;
};

const T = CAS_TILE;
const tiles = new Map();
/** A tile's data and a dressing context that records what is laid. */
function stage(cx, cz) {
  const key = `${cx},${cz}`;
  if (!tiles.has(key)) {
    const g = genCasTile(cx, cz, 64);
    let r = g.next();
    while (!r.done) r = g.next();
    tiles.set(key, r.value);
  }
  const data = tiles.get(key);
  const decks = [], placed = [];
  const idx = (x, z) => Math.min(T - 1, Math.max(0, Math.floor(z))) * T + Math.min(T - 1, Math.max(0, Math.floor(x)));
  const o = {
    data, idx, decks, placed,
    WX: CAS_ORIGIN.x + cx * T, WZ: CAS_ORIGIN.z + cz * T,
    inTile: (x, z) => x >= 0.5 && z >= 0.5 && x < T - 0.5 && z < T - 0.5,
    yAt: (x, z) => data.H[idx(x, z)],
    put: (parts, x, z) => { assert.ok(Array.isArray(parts) && parts.length); placed.push([x, z]); },
    claim() {},
    ctx: { deck: (d) => decks.push(d), circle() {} },
  };
  return o;
}
const pad = (id) => {
  const p = casPlan().pads.find((q) => q.id === id);
  const x = (p.x0 + p.x1) / 2, z = (p.z0 + p.z1) / 2;
  const o = stage(Math.floor(x / T), Math.floor(z / T));
  return { o, lx: x - Math.floor(x / T) * T, lz: z - Math.floor(z / T) * T, hw: (p.x1 - p.x0) / 2, hd: (p.z1 - p.z0) / 2 };
};
/** Every step of the planks can be stood on, the shore is a step away, and the far half lies over water. */
function checkJetty(o, j) {
  const ux = Math.cos(j.a), uz = Math.sin(j.a);
  const at = (t, s = 0) => [j.x + ux * t - uz * s, j.z + uz * t + ux * s];
  const wet = (t, s) => { const [x, z] = at(t, s); return o.data.kind[o.idx(x - o.WX, z - o.WZ)] > 0; };
  for (let t = 0.1; t < j.len - 0.8; t += 0.5) for (const s of [-1, 0, 1]) assert.equal(jettyFloor([j], ...at(t, s)), j.y, `${j.id} planks at ${t}`);
  assert.equal(jettyFloor([j], ...at(j.len + 0.5)), null, 'the head stops at its rail');
  for (const s of [-1.7, 1.7]) assert.equal(jettyFloor([j], ...at(5, s)), null, 'the sides stop at their rails');
  for (let t = 5; t < j.len; t += 1) for (const s of [-1.2, 0, 1.2]) assert.ok(wet(t, s), `${j.id} lies over water ${t} m out`);
  const [x, z] = at(-0.6);
  const ground = o.yAt(x - o.WX, z - o.WZ);
  assert.ok(!wet(-0.6, 0) && Math.abs(j.y - ground) <= 1, `${j.id}: from the shore at ${ground.toFixed(2)} onto planks at ${j.y.toFixed(2)}`);
  assert.ok(j.y - j.w > 0.5 && j.y - j.w < 1.5, 'the planks stand clear of the water');
}

test('Glasmere Landing has a jetty out over the lake, and it can be walked', () => {
  const { o, lx, lz, hw, hd } = pad('glasmere-landing');
  const site = jettySite(o, lx, lz, { from: Math.min(hw, hd), to: Math.max(hw, hd) + 45 });
  assert.ok(site, 'open water within reach');
  checkJetty(o, layJetty(o, 'glasmere-landing', site));
  assert.equal(o.decks.length, 1);
  assert.equal(o.decks[0].lights.length, 2, 'the arch and the head light the boards');
});

test("Saltmere's two jetties keep clear of the anglers and of each other", () => {
  const { o, lx, lz, hw, hd } = pad('saltmere');
  const best = jettySite(o, lx, lz, { from: Math.min(hw, hd), to: Math.max(hw, hd) + 40 });
  const ux = Math.cos(best.a), uz = Math.sin(best.a);
  const js = [-1, 1].map((s) => layJetty(o, 'saltmere', { ...best, x: best.x - uz * s * 6, z: best.z + ux * s * 6 }, { boat: s }));
  js.forEach((j) => checkJetty(o, j));
  for (const f of CAS_FISH_SPOTS) for (const j of js) {
    const jx = Math.cos(j.a), jz = Math.sin(j.a);
    for (const [x, z] of [[f.x, f.z], [f.standX, f.standZ]]) {
      const t = (x - j.x) * jx + (z - j.z) * jz, s = -(x - j.x) * jz + (z - j.z) * jx;
      assert.ok(t < -1.5 || t > j.len + 1.5 || Math.abs(s) > j.hw + 1.5, `${f.id} is clear of the jetty`);
    }
  }
});

test('Gullhaven, whose houses stand inland, has its jetty down on the cove', () => {
  for (const c of COVE_LANDINGS) {
    const cx = Math.floor(c.X / T), cz = Math.floor(c.Z / T);
    const o = stage(cx, cz);
    dressCoveLandings(o, cx * T, cz * T);
    assert.equal(o.decks.length, 1, c.id);
    checkJetty(o, o.decks[0]);
  }
  assert.ok(COVE_LANDINGS.some((c) => c.id === 'gullhaven'));
});

test('jetties come and go with their tile', () => {
  const stream = src('src/world/casindoraStream.js');
  assert.match(stream, /jettyFloor\(this\.jetties, x, z\)/);
  assert.match(stream, /world\.lightSpots\.filter\(\(l\) => !out\.has\(l\)\)/);
  assert.match(stream, /this\.jetties = this\.jetties\.filter\(\(j\) => !tile\.jetties\.includes\(j\)\)/);
  assert.equal(JETTY.piece * JETTY.count, 12);
});

test('every dock is laid from the shared pieces', () => {
  for (const f of ['gatherSite', 'casindoraJetty', 'fishingVillage', 'voyageStage']) assert.match(src(`src/world/${f}.js`), /buildPierPiece/, f);
  assert.match(src('src/world/voyageStage.js'), /buildQuayEdge/);
  for (const f of ['gatherModels', 'casindoraModels']) assert.doesNotMatch(src(`src/world/${f}.js`), /function buildDock/, f);
});

test('gangplanks, quays, bollards and the crane build to size', () => {
  for (const [run, rise] of [[2.4, 2.7], [6.7, 2.7], [5.3, 2.3]]) {
    const b = box(buildGangplank({ run, rise }));
    assert.ok(Math.abs(b.x1 - run) < 0.6 && b.y1 > rise + 0.8 && b.y1 < rise + 1.5, `gangplank ${JSON.stringify(b)}`);
  }
  for (const len of [8, 5, 4]) for (const steps of [false, true]) {
    const b = box(buildQuayEdge({ len, steps }));
    assert.ok(Math.abs(b.x1 - b.x0 - len) < 0.01, 'lengths butt without a gap or an overlap');
    assert.ok(b.y0 < WATER_Y - 1.4 - 1 && b.y1 < 0.8);
  }
  assert.ok(box(buildBollard(1)).y1 < 1);
  assert.ok(box(buildHarborCrane()).z1 > 4.5, 'the jib reaches out over the water');
  // More detail than before, but no heavier than a tablet can carry.
  for (const o of [{}, { berth: 1 }, { head: true }, { shore: true }]) assert.ok(box(buildPierPiece(o)).verts < 70000);
  assert.ok(box(buildPierStage({ gangway: -1 })).verts < 170000);
});
