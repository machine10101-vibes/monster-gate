import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAS_TILE as T, CAS_REGION, SEA_LEVEL, PADS, CANYONS, LAKES, casindoraPlace, casToWorld } from '../src/data/casindora.js';
import { casPlan, generateCasTile, groundAt, nearestOn, codeAt } from '../src/world/casindoraTerrain.js';

const plan = casPlan();
const RX0 = CAS_REGION[0] * T;
const RZ0 = CAS_REGION[1] * T;
const RX1 = CAS_REGION[2] * T;
const RZ1 = CAS_REGION[3] * T;
const inRegion = (x, z, pad = 2) => x >= RX0 - pad && x <= RX1 + pad && z >= RZ0 - pad && z <= RZ1 + pad;

test('every river runs downhill from its source to a lake or the sea, never rising', () => {
  assert.ok(plan.rivers.length >= 6);
  for (const r of plan.rivers) {
    for (let i = 1; i < r.level.length; i++) assert.ok(r.level[i] <= r.level[i - 1] + 1e-6, `${r.id} rises at ${i}`);
    const end = r.level[r.level.length - 1];
    if (r.to) {
      const lake = plan.lakes.find((l) => l.id === r.to);
      assert.ok(Math.abs(end - lake.level) < 0.01, `${r.id} ends at ${lake.id}'s level`);
    } else {
      assert.ok(Math.abs(end - SEA_LEVEL) < 0.01, `${r.id} reaches the sea`);
      const [x, z] = r.line.pts[r.line.pts.length - 1];
      let sea = false;
      for (let a = 0; a < 16 && !sea; a++) sea = groundAt(x + Math.cos(a * 0.39) * 12, z + Math.sin(a * 0.39) * 12).h < SEA_LEVEL;
      assert.ok(sea, `${r.id} mouth opens on the sea`);
    }
  }
});

test('waterfalls drop where a river falls far, and every river leaving a lake starts at its level', () => {
  assert.ok(plan.falls.length >= 3, `falls ${plan.falls.length}`);
  for (const f of plan.falls) assert.ok(f.top - f.bottom >= 1.4);
  for (const r of plan.rivers) {
    if (!r.from) continue;
    const lake = plan.lakes.find((l) => l.id === r.from);
    assert.ok(Math.abs(r.level[0] - lake.level) < 0.01, `${r.id} leaves ${lake.id} at its level`);
  }
});

test('roads are walkable everywhere: no step a hunter cannot climb', () => {
  for (const r of plan.roads) {
    for (let i = 1; i < r.prof.length; i++) assert.ok(Math.abs(r.prof[i] - r.prof[i - 1]) <= 0.33, `${r.id} step at ${i}`);
  }
});

test('the road network is connected: every road starts in Falenstine country, on another road or at a place', () => {
  const onPad = (x, z) => plan.pads.some((p) => x >= p.x0 && x < p.x1 && z >= p.z0 && z < p.z1);
  for (const r of plan.roads) {
    const [x, z] = r.line.pts[0];
    const joined = inRegion(x, z) || onPad(x, z) || plan.roads.some((o) => o !== r && nearestOn(o.line, x, z, 4));
    assert.ok(joined, `${r.id} starts nowhere`);
  }
});

test('bridges carry roads over rivers with clearance', () => {
  assert.ok(plan.bridges.length >= 4);
  for (const b of plan.bridges) {
    assert.ok(b.deck >= b.water + 2.1, `${b.name} deck clears the water`);
    assert.ok(b.span > b.width);
  }
});

test('Durnhal Hold: the gate terrace stands above the hold town, joined by the Kingstair and the King\'s Road', () => {
  const gate = plan.pads.find((p) => p.id === 'durnhal-gate');
  const town = plan.pads.find((p) => p.id === 'durnhal-town');
  assert.ok(gate.level > town.level + 4);
  const stair = plan.roads.find((r) => r.id === 'durnhal-stair');
  assert.ok(Math.abs(stair.prof[0] - town.level) < 0.01);
  assert.ok(Math.abs(stair.prof[stair.prof.length - 1] - gate.level) < 0.01);
  const kings = plan.roads.find((r) => r.id === 'kings-north');
  assert.ok(inRegion(...kings.line.pts[0]), "the King's Road leaves Falenstine");
  assert.ok(Math.abs(kings.prof[kings.prof.length - 1] - town.level) < 0.01, "the King's Road reaches the hold");
  // The mountain over the hold is the highest ground on the continent.
  assert.ok(groundAt(8.55 * T, 2.25 * T).h > 40);
});

test('several mining canyons, each cut below the land around it', () => {
  assert.ok(CANYONS.length >= 4);
  for (const c of plan.canyons) {
    const [x, z] = c.line.pts[Math.floor(c.line.pts.length / 2)];
    const floor = groundAt(x, z).h;
    assert.ok(floor < c.floor + 1.5, `${c.id} floor ${floor.toFixed(1)}`);
  }
});

test('every biome of the continent is present', () => {
  const seen = new Set();
  for (let z = 0; z < 10; z++) for (let x = 0; x < 20; x++) seen.add(codeAt(x, z));
  for (const c of 'MFJHPIVWECLR') assert.ok(seen.has(c), `biome ${c}`);
});

test('a streamed tile holds the hold town level and marks its water', () => {
  const town = PADS.find((p) => p.id === 'durnhal-town');
  const cx = Math.floor(town.u);
  const cz = Math.floor(town.v);
  const d = generateCasTile(cx, cz);
  assert.equal(d.H.length, T * T);
  const lx = Math.floor((town.u - cx) * T);
  const lz = Math.floor((town.v - cz) * T);
  assert.ok(Math.abs(d.H[lz * T + lx] - town.level) < 0.05);
  assert.equal(d.wet[lz * T + lx], 0);
  // The Glasmere tile has lake water at the lake's level.
  const lake = LAKES.find((l) => l.id === 'glasmere');
  const g = generateCasTile(Math.floor(lake.u), Math.floor(lake.v));
  const gi = Math.floor((lake.v % 1) * T) * T + Math.floor((lake.u % 1) * T);
  assert.equal(g.kind[gi], 2);
  assert.ok(Math.abs(g.water[gi] - lake.level) < 0.01);
});

test('place names on the HUD', () => {
  const p = casToWorld(8.2, 3.53);
  assert.equal(casindoraPlace(p.x, p.z), 'Durnhal Hold');
  const q = casToWorld(10.6, 3.36);
  assert.equal(casindoraPlace(q.x, q.z), 'Glasmere');
});
