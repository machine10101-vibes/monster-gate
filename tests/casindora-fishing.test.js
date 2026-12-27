import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { CAS_TILE as T, CAS_ORIGIN, CAS_REGION } from '../src/data/casindora.js';
import { CAS_FISH_SPOTS, CAS_WATER_FISH } from '../src/data/casindoraFishing.js';
import { FALENSTINE } from '../src/data/falenstine.js';
import { FISH } from '../src/data/gathering.js';
import { generateCasTile, groundAt } from '../src/world/casindoraTerrain.js';
import { regionHeight } from '../src/world/falenstineLand.js';
import { createNodes, gatherYield } from '../server/content.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

/** The habitat each kind of water stands for (FISH[id].habitat). */
const HABITAT = { lake: 'lake', ice: 'ice_lake', river: 'river', estuary: 'estuary', sea: 'coast' };
const SALT = new Set(['coast', 'estuary', 'reef', 'reef_seabed', 'cold_seabed', 'deep_reef', 'offshore', 'warm_offshore', 'deep_offshore']);

// The continent's ground, as the game builds it, one tile at a time.
const tiles = new Map();
const inFalenstine = (X, Z) => {
  const cx = Math.floor(X / T);
  const cz = Math.floor(Z / T);
  return cx >= CAS_REGION[0] && cz >= CAS_REGION[1] && cx < CAS_REGION[2] && cz < CAS_REGION[3];
};
function cell(x, z) {
  const X = x - CAS_ORIGIN.x;
  const Z = z - CAS_ORIGIN.z;
  const cx = Math.floor(X / T);
  const cz = Math.floor(Z / T);
  const key = `${cx},${cz}`;
  if (!tiles.has(key)) tiles.set(key, generateCasTile(cx, cz));
  const d = tiles.get(key);
  const i = (Math.floor(Z) - cz * T) * T + (Math.floor(X) - cx * T);
  return { H: d.H[i], kind: d.kind[i], wet: d.wet[i], water: d.water[i], climb: d.climb[i] };
}

test('every Casindora fishing spot has a unique id, a title and catches only what lives in its water', () => {
  assert.ok(CAS_FISH_SPOTS.length >= 30);
  const ids = new Set(CAS_FISH_SPOTS.map((s) => s.id));
  assert.equal(ids.size, CAS_FISH_SPOTS.length);
  for (const s of CAS_FISH_SPOTS) {
    assert.ok(s.title.includes(s.body), s.id);
    assert.deepEqual(s.catches, CAS_WATER_FISH[s.water][s.kind], `${s.id} ${s.water} ${s.kind}`);
    for (const id of s.catches) {
      const fish = FISH[id];
      assert.ok(fish, id);
      assert.equal(fish.tool, s.kind, `${s.id}: ${id} is caught with a ${fish.tool}`);
      assert.equal(fish.habitat, HABITAT[s.water], `${s.id}: ${id} lives in ${fish.habitat}, not ${s.water}`);
    }
  }
});

test('no sea fish in Casindora lakes and rivers, and no freshwater fish in the sea', () => {
  for (const s of CAS_FISH_SPOTS) {
    const salt = s.catches.some((id) => SALT.has(FISH[id].habitat));
    const fresh = s.catches.some((id) => !SALT.has(FISH[id].habitat));
    if (s.water === 'lake' || s.water === 'river' || s.water === 'ice') assert.equal(salt, false, `${s.id} (${s.body}) catches sea fish`);
    if (s.water === 'sea' || s.water === 'estuary') assert.equal(fresh, false, `${s.id} (${s.body}) catches freshwater fish`);
  }
});

test('every kind of water is fished somewhere on the continent', () => {
  const by = {};
  for (const s of CAS_FISH_SPOTS) by[s.water] = (by[s.water] || 0) + 1;
  for (const w of Object.keys(CAS_WATER_FISH)) assert.ok(by[w] >= 2, `${w}: ${by[w] || 0}`);
  for (const body of ['Glasmere', 'Hollowmere', 'The Emerald Pool', 'Sunwell Oasis', 'Frostmere', 'The Aldwater', 'The Vinewater', 'The Coldbrook', 'The Saltwash', 'The Mirewater', 'Saltmere', 'Falenstine Harbour'])
    assert.ok(CAS_FISH_SPOTS.some((s) => s.body === body), body);
});

test('each spot is on its own kind of water and its bank is dry, walkable ground just above it', () => {
  for (const s of CAS_FISH_SPOTS) {
    const reach = Math.hypot(s.x - s.standX, s.z - s.standZ);
    assert.ok(reach >= 1.5 && reach <= 6, `${s.id}: water ${reach.toFixed(1)} from the bank`);
    if (inFalenstine(s.x - CAS_ORIGIN.x, s.z - CAS_ORIGIN.z)) {
      // Falenstine's own ground: the water is below the sea's surface, the bank above it.
      const lx = s.x - FALENSTINE.ox;
      const lz = s.z - FALENSTINE.oz;
      const h = regionHeight(lx, lz);
      assert.ok(h < s.y - 0.5, `${s.id}: water bed ${h}`);
      const bank = regionHeight(s.standX - FALENSTINE.ox, s.standZ - FALENSTINE.oz);
      assert.ok(bank > 0.6 && Math.abs(bank - s.standY) < 0.3, `${s.id}: bank ${bank}`);
      continue;
    }
    const w = cell(s.x, s.z);
    const b = cell(s.standX, s.standZ);
    if (s.water === 'ice') {
      // Frozen Frostmere: the hole and the hunter are both on the ice.
      assert.ok(groundAt(s.x - CAS_ORIGIN.x, s.z - CAS_ORIGIN.z).frozen, `${s.id} hole not on ice`);
      assert.ok(groundAt(s.standX - CAS_ORIGIN.x, s.standZ - CAS_ORIGIN.z).frozen, `${s.id} stand not on ice`);
      assert.ok(Math.abs(w.H - s.y) < 0.05 && Math.abs(b.H - s.standY) < 0.05, s.id);
      continue;
    }
    const kind = { lake: 2, river: 3, estuary: 3, sea: 1 }[s.water];
    assert.equal(w.kind, kind, `${s.id} (${s.body}): water kind ${w.kind}`);
    assert.ok(Math.abs(w.water - s.y) < 0.05, `${s.id}: surface ${w.water} vs ${s.y}`);
    if (s.water !== 'sea') assert.equal(w.wet, 1, `${s.id}: too shallow`);
    if (s.water === 'lake') assert.equal(groundAt(s.x - CAS_ORIGIN.x, s.z - CAS_ORIGIN.z).lake?.name, s.body, s.id);
    assert.equal(b.kind, 0, `${s.id}: bank in water`);
    assert.equal(b.wet, 0, `${s.id}: bank wet`);
    assert.equal(b.climb, 1, `${s.id}: bank too steep`);
    assert.ok(b.H > 0.45 && b.H > s.y, `${s.id}: bank ${b.H} vs water ${s.y}`);
    assert.ok(Math.abs(b.H - s.standY) < 0.3, `${s.id}: standY ${s.standY} vs ground ${b.H}`);
  }
});

test('the server makes a node for every Casindora spot and grants only that water\'s fish', () => {
  const nodes = new Map(createNodes().map((n) => [n.id, n]));
  for (const s of CAS_FISH_SPOTS) {
    const n = nodes.get(s.id);
    assert.ok(n, s.id);
    assert.equal(n.kind, s.kind);
    assert.deepEqual(n.catches, s.catches);
    assert.ok(Math.hypot(n.x - s.x, n.z - s.z) < 0.01);
    for (const id of s.catches) assert.equal(gatherYield(n, id)?.id, id, `${s.id} ${id}`);
    for (const id of ['tuna', 'stingray', 'tigershark', 'baitfish', 'shrimp', 'trout', 'salmon', 'pikeminnow', 'pike', 'sturgeon']) {
      if (!s.catches.includes(id)) assert.equal(gatherYield(n, id), null, `${s.id} granted ${id}`);
    }
  }
});

test('the client builds the spots with their server ids and keeps the banks clear of dressing', () => {
  const g = src('../src/world/gatherSite.js');
  assert.match(src('../src/world/world.js'), /\*casindoraSteps\(\) \{[\s\S]*?buildCasindoraFishing\(this\);/, 'laid with the rest of the continent');
  assert.match(g, /serverId: f\.id/);
  // A Casindora lake or river spot must not reuse the Oakhollow dock rule ('lake') or Southford's ('river').
  assert.match(g, /`cas-\$\{f\.water\}`/);
  assert.match(src('../src/world/casindoraDress.js'), /CAS_FISH_SPOTS/);
});
