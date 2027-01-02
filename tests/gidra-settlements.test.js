/** Gidra's cities, towns, villages and camps: their plans, their people, the roads between them and what prowls outside. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HERDS, cowPosts } from '../src/data/cows.js';
import { GID_BIOMES, GID_GRID, GID_MAP_MARKS, GID_ORIGIN, GID_TILE as T, gidToWorld, gidraPlace } from '../src/data/gidra.js';
import { GID_FOLK, GID_PEOPLES } from '../src/data/gidraFolk.js';
import { GID_ROADS, GID_SETTLEMENTS } from '../src/data/gidraSettlements.js';
import { continentAt } from '../src/world/continents.js';
import { gidHeightAt, gidPlan, gidWaterAt } from '../src/world/gidraTerrain.js';
import { ROOM, paveAt, roomOf, townPlan, wallsOf } from '../src/world/gidraTownPlan.js';
import { folkDefs, townModel } from '../src/world/gidraTowns.js';
import { casindoraModels } from '../src/world/casindoraModels.js';
import { casindoraTownModels } from '../src/world/casindoraTownModels.js';
import { STATS } from '../server/content.js';
import { OVERWORLD_POSTS } from '../server/overworld-posts.js';
import { ROAM_SPOTS } from '../server/roam-spots.js';

const friendly = GID_SETTLEMENTS.filter((s) => s.kind !== 'hostile');
const hostile = GID_SETTLEMENTS.filter((s) => s.kind === 'hostile');
const REGIONS = Object.entries(OVERWORLD_POSTS).filter(([k]) => k.startsWith('gid-'));

test('three cities, ten towns, and villages and camps over every country of Gidra, no two on the same ground', () => {
  const count = (kind) => GID_SETTLEMENTS.filter((s) => s.kind === kind).length;
  assert.deepEqual([count('city'), count('town'), count('village'), count('camp'), count('hostile')], [3, 10, 4, 7, 8]);
  assert.equal(new Set(GID_SETTLEMENTS.map((s) => s.id)).size, GID_SETTLEMENTS.length);
  const lived = new Set(friendly.map((s) => GID_GRID[Math.floor(s.v)][Math.floor(s.u)]));
  for (const code of Object.keys(GID_BIOMES)) if (code !== 'S') assert.ok(lived.has(code), `nobody lives in ${GID_BIOMES[code].name}`);
  for (const a of GID_SETTLEMENTS) for (const b of GID_SETTLEMENTS) if (a !== b) assert.ok(Math.hypot(a.u - b.u, a.v - b.v) * T > a.r + b.r + 6, `${a.id} and ${b.id}`);
});

test('each stands on its own level ground, dry, and is named where a hunter stands in it', () => {
  const marks = new Map(GID_MAP_MARKS.map((m) => [m[0], m]));
  for (const s of GID_SETTLEMENTS) {
    const at = gidToWorld(s.u, s.v);
    assert.equal(gidraPlace(at.x, at.z, 'x'), s.name);
    assert.equal(marks.get(s.name)[3], s.kind === 'city' ? 'city' : s.kind === 'town' ? 'town' : 'minor');
    const hs = [];
    for (let a = 0; a < 16; a++) for (const d of [0, s.r * 0.5, s.r - 1]) {
      const [X, Z] = [s.u * T + Math.sin(a) * d, s.v * T + Math.cos(a) * d];
      assert.equal(gidWaterAt(X, Z), null, `${s.id} is wet at ${X},${Z}`);
      hs.push(gidHeightAt(X, Z));
    }
    assert.ok(Math.max(...hs) - Math.min(...hs) < 1.2, `${s.id} falls ${Math.max(...hs) - Math.min(...hs)}`);
  }
});

test('the roads join every town, village and friendly camp to Hydra\'s Landing', () => {
  const reach = (pts, s) => pts.some(([u, v]) => Math.hypot(u - s.u, v - s.v) * T < s.r);
  const lines = GID_ROADS.map((r) => gidPlan().roads.find((q) => q.id === r.id).line.pts.map(([x, z]) => [x / T, z / T]));
  const met = new Set(['landing']);
  const taken = new Set();
  for (let more = true; more;) {
    more = false;
    lines.forEach((pts, i) => {
      if (taken.has(i)) return;
      const joins = GID_SETTLEMENTS.some((s) => met.has(s.id) && reach(pts, s)) || [...taken].some((j) => pts.some(([u, v]) => lines[j].some(([a, b]) => Math.hypot(u - a, v - b) * T < 5)));
      if (!joins) return;
      taken.add(i);
      more = true;
      for (const s of GID_SETTLEMENTS) if (reach(pts, s)) met.add(s.id);
    });
  }
  assert.equal(taken.size, GID_ROADS.length);
  for (const s of friendly) assert.ok(met.has(s.id), `no road to ${s.name}`);
});

test('every piece a town is built of has the room its plan gives it', () => {
  const M = { ...casindoraModels(), towns: casindoraTownModels() };
  const seen = new Set();
  const out = [];
  for (const s of GID_SETTLEMENTS) for (const p of townPlan(s.id).pieces) {
    // What the whole world uses (`M.`) is made with the world.
    if (!ROOM[p.m] || p.m.startsWith('M.')) continue;
    const key = `${p.m} ${p.v} ${s.style}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const { b } = roomOf(p.m, p.v);
    const size = [Infinity, Infinity, -Infinity, -Infinity];
    for (const part of [townModel(p.m, p.v, s.style, M)].flat(3)) {
      if (!part?.geo) continue;
      part.geo.computeBoundingBox();
      const { min, max } = part.geo.boundingBox;
      size[0] = Math.min(size[0], min.x);
      size[1] = Math.min(size[1], min.z);
      size[2] = Math.max(size[2], max.x);
      size[3] = Math.max(size[3], max.z);
    }
    assert.ok(Number.isFinite(size[0]), `${key} has no model`);
    const over = Math.max(b[0] - size[0], b[1] - size[1], size[2] - b[2], size[3] - b[3]);
    // A crane's arm reaches out high overhead.
    if (over >= 0.5 && p.m !== 'C.crane') out.push(`${key} stands ${over.toFixed(2)} out of its room: ${size.map((v) => v.toFixed(1))} in ${b}`);
  }
  assert.deepEqual(out, []);
  assert.ok(seen.size > 90);
});

test('its people: everyone has a place, in the open, in reach, and a name of their own', () => {
  const ids = new Set();
  const names = new Map();
  let all = 0;
  for (const s of friendly) {
    const { folk } = GID_FOLK[s.id];
    const defs = folkDefs(s.id);
    assert.ok(defs.length >= folk.length, `${s.id}: ${defs.length} of ${folk.length} found a place`);
    assert.ok(defs.length >= { city: 20, town: 12, village: 6, camp: 2 }[s.kind], `${s.id}: ${defs.length}`);
    for (const [name] of folk) {
      assert.ok(!names.has(name), `${name} lives in ${names.get(name)} and ${s.id}`);
      names.set(name, s.id);
    }
    const plan = townPlan(s.id);
    const walls = plan.pieces.filter((p) => p.m !== 'stall').map((p) => wallsOf(p));
    for (const d of defs) {
      assert.ok(!ids.has(d.id), d.id);
      ids.add(d.id);
      assert.ok(d.lines.length && d.lines.every((l) => l.length > 2 && l.length < 260), d.id);
      const [x, z] = [d.x - GID_ORIGIN.x - plan.x, d.z - GID_ORIGIN.z - plan.z];
      assert.ok(Math.hypot(x, z) < s.r + 1, `${d.id} stands outside`);
      for (const { c, b } of walls) assert.ok(c.every(([cx, cz, r]) => Math.hypot(cx - x, cz - z) > r + 0.3) && b.every(([cx, cz, hw, hd]) => Math.abs(cx - x) > hw + 0.3 || Math.abs(cz - z) > hd + 0.3), `${d.id} stands in a wall`);
      // The exchange alone asks World 1 how near a hunter stands, and it knows only Gilantre's.
      assert.notEqual(d.service, 'exchange');
    }
    all += defs.length;
  }
  for (const s of hostile) assert.ok(!GID_FOLK[s.id], `nobody friendly lives in ${s.id}`);
  for (const P of Object.values(GID_FOLK)) assert.ok(GID_PEOPLES[P.people]);
  assert.ok(all > 220, `${all}`);
  const services = new Set(friendly.flatMap((s) => folkDefs(s.id).map((d) => d.service)));
  for (const k of ['market', 'tavern', 'storage', 'trainer', 'stablemaster', 'forge', 'alchemy']) assert.ok(services.has(k), `no ${k} on Gidra`);
});

test('streets run to every door', () => {
  for (const s of friendly) {
    const plan = townPlan(s.id);
    for (const d of plan.doors) {
      let best = 99;
      for (let k = 0; k <= 7; k += 0.5) best = Math.min(best, paveAt(plan, plan.x + d.x + Math.sin(d.rot) * k, plan.z + d.z + Math.cos(d.rot) * k));
      assert.ok(best < 0.5, `${s.id}: a door at ${d.x.toFixed(1)},${d.z.toFixed(1)} opens ${best.toFixed(1)} from any street`);
    }
  }
});

test('packs prowl every country, each on dry ground at its own height, and none at a friendly gate', () => {
  const posts = REGIONS.flatMap(([region, list]) => list.map(([type, x, z, y], i) => ({ region, type, x, z, y, id: `wild_${region}_${type}_${i}` })));
  assert.ok(posts.length > 190, `${posts.length}`);
  const roamed = new Set();
  for (const p of posts) {
    assert.ok(STATS[p.type], p.type);
    assert.equal(continentAt(p.x, p.z), 'gidra');
    const [X, Z] = [p.x - GID_ORIGIN.x, p.z - GID_ORIGIN.z];
    assert.equal(gidWaterAt(X, Z), null, `${p.id} stands in water`);
    // World 1's height is the built ground's, which slopes where two cells meet.
    const round = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dz) => gidHeightAt(Math.floor(X) + 0.5 + dx, Math.floor(Z) + 0.5 + dz)));
    assert.ok(p.y > Math.min(...round) - 0.1 && p.y < Math.max(...round) + 0.1, `${p.id}: post at ${p.y}, ground at ${round[4].toFixed(2)} (node scripts/gen-gidra-posts.mjs)`);
    for (const s of friendly) assert.ok(Math.hypot(X - s.u * T, Z - s.v * T) > s.r + 18, `${p.id} stands at the gate of ${s.name}`);
    for (const h of HERDS) assert.ok(Math.hypot(p.x - h.pen.cx, p.z - h.pen.cz) > 20, `${p.id} stands in the ${h.id} herd`);
    if (ROAM_SPOTS[p.id]) roamed.add(p.id);
    const code = GID_GRID[Math.floor(Z / T)][Math.floor(X / T)];
    if (code !== 'S') roamed.add(code);
  }
  for (const code of Object.keys(GID_BIOMES)) if (code !== 'S') assert.ok(roamed.has(code), `nothing lives in ${GID_BIOMES[code].name}`);
  const still = posts.filter((p) => !ROAM_SPOTS[p.id]);
  assert.ok(still.length < 6, `${still.length} never move (node scripts/gen-roam-spots.mjs wild_gid-): ${still.map((p) => p.id)}`);
});

test('the hostile camps are held, each by its own', () => {
  const WHO = { orc: /^orc/, darkelf: /^darkelf/, darkdwarf: /^darkdwarf/, cyclops: /^cyclops/, pirate: /pirate$/, cursed: /^cursedpirate/, demon: /demon$/ };
  for (const s of hostile) {
    const posts = OVERWORLD_POSTS[`gid-${s.id}`];
    assert.ok(posts.length >= 3, s.id);
    for (const [type, x, z] of posts) {
      assert.match(type, WHO[s.who], s.id);
      const at = gidToWorld(s.u, s.v);
      assert.ok(Math.hypot(x - at.x, z - at.z) <= s.r + 3.1, `${s.id}: the ${type} stands outside its camp`);
    }
  }
});

test('the herds of Gidra graze level, dry pastures outside the towns', () => {
  const mine = HERDS.filter((h) => continentAt(h.pen.cx, h.pen.cz) === 'gidra');
  assert.equal(mine.length, 4);
  for (const h of mine) {
    const hs = [];
    for (let x = -h.pen.hx; x <= h.pen.hx; x++) for (let z = -h.pen.hz; z <= h.pen.hz; z++) {
      const [X, Z] = [h.pen.cx - GID_ORIGIN.x + x, h.pen.cz - GID_ORIGIN.z + z];
      assert.equal(gidWaterAt(X, Z), null, h.id);
      hs.push(gidHeightAt(X, Z));
    }
    assert.ok(Math.max(...hs) - Math.min(...hs) < 1.5, `${h.id} falls ${Math.max(...hs) - Math.min(...hs)}`);
    assert.ok(cowPosts().filter((c) => c.herd === h.id).length === h.head);
  }
});
