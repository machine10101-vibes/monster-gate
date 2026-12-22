import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { CAS_TILE as T, CAS_ORIGIN, PADS, ROADS } from '../src/data/casindora.js';
import { CAS_DENS, SEWER_STAIR, planDen, inCasDen, casDenFloor, casDenCell, casDenStep, denPosts, deepMineOres, ORES_PER_GALLERY } from '../src/data/casindoraDens.js';
import { FALENSTINE } from '../src/data/falenstine.js';
import { VOLCANO_DEN } from '../src/data/volcanoDen.js';
import { ICE_DEN } from '../src/data/iceDen.js';
import { BUDGE_NEST } from '../src/data/budgeNest.js';
import { VARKARN_DEN } from '../src/data/varkarnDen.js';
import { TIDE_DEN } from '../src/data/tideDen.js';
import { FISHING_CHARTER } from '../src/data/fishingCharter.js';
import { ROCKS } from '../src/data/gathering.js';
import { SETTLEMENT_FOLK } from '../src/world/casindoraTowns.js';
import { throughGate } from '../src/world/cave.js';
import { STATS, createMonsters, createNodes, zoneAt } from '../server/content.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const towns = PADS.filter((p) => p.town);
const ofKind = (k) => towns.filter((p) => p.town === k);

test('Casindora has every kind of settlement asked for', () => {
  assert.ok(ofKind('cyclops').length >= 2, 'cyclops encampments');
  assert.ok(ofKind('dwarf').length >= 2, 'dwarven outskirt cities');
  assert.equal(ofKind('elf-city').length, 1, 'an elven city');
  assert.ok(ofKind('elf').length >= 2, 'elven towns');
  assert.ok(ofKind('orc-camp').length >= 2, 'orc encampments');
  assert.equal(ofKind('orc-village').length, 1, 'one orc village');
  assert.equal(ofKind('fishing').length, 1, 'a fishing village');
  assert.equal(ofKind('mining').length, 1, 'a mining town');
});

test('every settlement sits inside one tile, clear of the other places, with a road or path to it where it is a town', () => {
  const m = 4 / T; // the clearing the dressing keeps round a pad
  for (const p of towns) {
    assert.equal(Math.floor(p.u - p.hu - m), Math.floor(p.u + p.hu + m), `${p.id} straddles a tile edge across`);
    assert.equal(Math.floor(p.v - p.hv - m), Math.floor(p.v + p.hv + m), `${p.id} straddles a tile edge along`);
    for (const q of PADS) {
      if (q === p) continue;
      const apart = Math.abs(p.u - q.u) > p.hu + q.hu || Math.abs(p.v - q.v) > p.hv + q.hv;
      assert.ok(apart, `${p.id} overlaps ${q.id}`);
    }
  }
  const inPad = (p, [u, v]) => Math.abs(u - p.u) <= p.hu + 4 / T && Math.abs(v - p.v) <= p.hv + 4 / T;
  for (const id of ['kragmor', 'grimhollow', 'ironhearth', 'sylvaranth', 'elandor', 'thalindel', 'gorthrak', 'saltmere', 'copperhold']) {
    const p = PADS.find((q) => q.id === id);
    assert.ok(ROADS.some((r) => inPad(p, r.pts[r.pts.length - 1]) || inPad(p, r.pts[0])), `a road reaches ${id}`);
  }
});

test('every settlement has its own people, each standing on the settlement and with something to say', () => {
  // The orc war camps are hostile: orc scouts, a warrior and a warlock hold them (solo play), not townsfolk.
  for (const p of ofKind('orc-camp')) assert.ok(!SETTLEMENT_FOLK[p.id], `${p.id} is a war camp`);
  const camps = src('../src/world/casindoraTowns.js');
  assert.match(camps, /type = 'orcscout'/);
  for (const type of ['orcwarrior', 'orcwarlock']) assert.match(camps, new RegExp(`'${type}'`));
  assert.match(camps, /game\.spawner\.spawn\(posts\[k\]\.type/);
  for (const p of towns) {
    if (p.town === 'orc-camp') continue;
    const folk = SETTLEMENT_FOLK[p.id];
    assert.ok(folk && folk.length >= 2, `${p.id} has folk`);
    const keys = new Set();
    for (const [key, name, title, dx, dz, look, lines] of folk) {
      assert.ok(!keys.has(key), `${p.id}: ${key} is unique`);
      keys.add(key);
      assert.ok(name && title, `${p.id}: ${key} is named`);
      assert.ok(Math.abs(dx) <= p.hu * T && Math.abs(dz) <= p.hv * T, `${p.id}: ${key} stands on the settlement`);
      assert.ok(look && typeof look === 'object', `${p.id}: ${key} has a look`);
      assert.ok(Array.isArray(lines) && lines.length >= 1, `${p.id}: ${key} talks`);
    }
  }
  const cyclops = ofKind('cyclops').flatMap((p) => SETTLEMENT_FOLK[p.id]);
  assert.ok(cyclops.every((f) => f[5].eyes === 'one'), 'cyclopes have one eye');
  const orcs = ofKind('orc-village').flatMap((p) => SETTLEMENT_FOLK[p.id]);
  assert.ok(orcs.every((f) => f[5].tusks), 'orcs have tusks');
});

const DENS = Object.values(CAS_DENS);
const box = (d) => [d.ox, d.oz, d.ox + d.w, d.oz + d.d];

test('the three instances have maps of their own, clear of every other den and of Casindora', () => {
  const others = [
    [800, 800, 840, 832], [1600, 800, 1636, 836], [1700, 800, 1740, 840],
    ...[VOLCANO_DEN, ICE_DEN, BUDGE_NEST, VARKARN_DEN, TIDE_DEN, FISHING_CHARTER].map(box),
    [1720 + 270, 800, 1720 + 270 + 300, 1100], // the castle keep's far bound, generously
    [CAS_ORIGIN.x, CAS_ORIGIN.z, CAS_ORIGIN.x + 20 * T, CAS_ORIGIN.z + 10 * T],
  ];
  const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  for (const d of DENS) {
    for (const o of others) assert.ok(!hit(box(d), o), `${d.kind} overlaps ${o}`);
    for (const e of DENS) if (e !== d) assert.ok(!hit(box(d), box(e)), `${d.kind} overlaps ${e.kind}`);
  }
});

test('every open cell of each instance can be walked to from the way in, never stepping more than a stair, never above the climb cap', () => {
  for (const d of DENS) {
    const P = planDen(d);
    const start = Math.floor(d.spawn.z) * P.W + Math.floor(d.spawn.x);
    assert.equal(P.open[start], 1, `${d.kind}: the spawn is open`);
    assert.equal(P.open[Math.floor(d.gate.z - 1) * P.W + Math.floor(d.gate.x)], 1, `${d.kind}: the way out is open`);
    const seen = new Uint8Array(P.W * P.D);
    const q = [start];
    seen[start] = 1;
    let worst = 0;
    while (q.length) {
      const i = q.pop();
      const x = i % P.W;
      const z = (i - x) / P.W;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= P.W || nz >= P.D) continue;
        const j = nz * P.W + nx;
        if (!P.open[j] || seen[j]) continue;
        worst = Math.max(worst, Math.abs(P.floor[j] - P.floor[i]));
        seen[j] = 1;
        q.push(j);
      }
    }
    let open = 0;
    let missed = 0;
    for (let i = 0; i < P.W * P.D; i++) {
      if (!P.open[i]) continue;
      open++;
      if (!seen[i]) missed++;
      assert.ok(P.floor[i] < 9, `${d.kind}: floors stay under the climb cap`);
    }
    assert.ok(open > 3000, `${d.kind} is big (${open} open cells)`);
    assert.equal(missed, 0, `${d.kind}: ${missed} open cells cannot be reached`);
    assert.ok(worst < 0.5, `${d.kind}: steepest step ${worst}`);
  }
});

test('the instances are giant: the Deeps the largest, and every one many caverns big', () => {
  const area = (d) => planDen(d).open.reduce((n, v) => n + v, 0);
  assert.ok(CAS_DENS.deeps.rooms.length >= 8);
  assert.ok(CAS_DENS.sewers.rooms.length >= 8);
  assert.ok(CAS_DENS.mine.rooms.length >= 8);
  assert.ok(area(CAS_DENS.deeps) > area(CAS_DENS.sewers) && area(CAS_DENS.deeps) > area(CAS_DENS.mine));
});

test('the instances have monsters on open floor, the same ones in solo play and on World 1', () => {
  const list = createMonsters();
  for (const d of DENS) {
    const posts = denPosts(d);
    assert.ok(posts.length >= 8, `${d.kind} has monsters`);
    const P = planDen(d);
    for (const p of posts) {
      assert.ok(STATS[p.type], `${p.type} is a server monster`);
      assert.ok(inCasDen(d, p.x, p.z));
      assert.equal(P.open[Math.floor(p.z - d.oz) * P.W + Math.floor(p.x - d.ox)], 1, `${d.kind}: ${p.type} post is open`);
      assert.equal(zoneAt(p.x, p.z, 'over'), 'cave');
    }
    const served = list.filter((m) => m.id.startsWith(`${d.kind}_`));
    assert.equal(served.length, posts.length, `World 1 runs ${d.kind}'s monsters`);
    for (const m of served) assert.equal(m.y, casDenFloor(d, m.x, m.z));
    const spawnX = d.ox + d.spawn.x;
    const spawnZ = d.oz + d.spawn.z;
    d.posts.forEach((spec, i) => {
      const p = posts[i];
      const P = planDen(d);
      const room = P.room[Math.floor(p.z - d.oz) * P.W + Math.floor(p.x - d.ox)];
      assert.equal(room ? d.rooms[room - 1].id : null, spec[1], `${d.kind} ${spec[0]} stands in ${spec[1]}`);
      assert.ok(Math.hypot(p.x - spawnX, p.z - spawnZ) > 4, `${d.kind} ${spec[1]} is not on the landing`);
    });
  }
  const hall = denPosts(CAS_DENS.deeps).filter((_, i) => CAS_DENS.deeps.posts[i][1] === 'gatehall');
  assert.ok(hall.filter((p) => p.type === 'tuskbeetle').length >= 4, 'the Gatehall has tusk beetles');
  const hub = CAS_DENS.sewers.posts.filter((p) => p[1] === 'hub').map((p) => p[0]);
  assert.ok(hub.includes('voidslime') && hub.includes('wraith') && hub.includes('slime'), 'the Overflow Hub has slimes and a wraith');
  const shaft = CAS_DENS.mine.posts.filter((p) => p[1] === 'shaft');
  assert.ok(shaft.length >= 2, 'Shaft Bottom has monsters');
  const builder = src('../src/world/casindoraDens.js');
  assert.match(builder, /posts: denPosts\(def\)/, 'solo play stocks the same posts');
});

test('instance monsters stay on open floor: a step into lava or a wall is refused', () => {
  const dragon = createMonsters().find((m) => m.id.startsWith('deeps_lavabudgedragon_'));
  assert.ok(dragon);
  const home = casDenCell(dragon.homeX, dragon.homeZ);
  assert.equal(home.open, true);
  assert.equal(home.den.kind, 'deeps');
  const magma = CAS_DENS.deeps.rooms.find((r) => r.id === 'magma');
  const lavaX = CAS_DENS.deeps.ox + magma.x;
  const lavaZ = CAS_DENS.deeps.oz + magma.z;
  assert.equal(casDenStep(dragon.homeX, dragon.homeZ, lavaX, lavaZ), false, 'the magma rift lake is not a stand');
  assert.equal(casDenStep(dragon.homeX, dragon.homeZ, dragon.x, dragon.z), true);
  assert.equal(casDenStep(72, 72, 80, 80), null, 'an overworld monster is not an instance monster');
  const sewer = createMonsters().find((m) => m.id.startsWith('sewers_'));
  assert.equal(casDenStep(sewer.homeX, sewer.homeZ, dragon.x, dragon.z), false, 'a sewer monster cannot step into the Deeps');
});

test('the Deep Mine holds every ore there is, mirrored on World 1 with the same ids', () => {
  const ores = deepMineOres();
  // Silver and gold deposits are not placed: World 1 turns a regrown rock into one now and then.
  const kinds = Object.keys(ROCKS).filter((k) => !ROCKS[k].precious);
  for (const k of kinds) assert.equal(ores.filter((o) => o.type === k).length, ORES_PER_GALLERY, `${ORES_PER_GALLERY} ${k}`);
  const nodes = createNodes();
  const ids = new Set();
  for (const n of nodes) {
    assert.ok(!ids.has(n.id), `${n.id} is unique`);
    ids.add(n.id);
  }
  const P = planDen(CAS_DENS.mine);
  for (const o of ores) {
    const n = nodes.find((x) => x.id === `ore_${o.type}_${o.i}`);
    assert.ok(n, `World 1 has ${o.type} ${o.i}`);
    assert.deepEqual([n.x, n.z, n.kind, n.type], [o.x, o.z, 'mine', o.type]);
    // A hunter can stand beside it.
    const near = [];
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) near.push(P.open[Math.floor(o.z - CAS_DENS.mine.oz + dz) * P.W + Math.floor(o.x - CAS_DENS.mine.ox + dx)]);
    assert.ok(near.some(Boolean), `${o.type} ${o.i} can be reached`);
  }
  for (let a = 0; a < ores.length; a++) for (let b = a + 1; b < ores.length; b++) {
    assert.ok(Math.hypot(ores[a].x - ores[b].x, ores[a].z - ores[b].z) > 3, 'rocks do not crowd each other');
  }
});

test('each instance has a door in the open world, walked into from its landing, and the way out lands there', () => {
  for (const d of DENS) {
    const { gate, landing } = d.outer;
    // A door opens the way it faces (south, unless it says otherwise: the Sundered Door is in a west wall and
    // faces east). Walking into it from the landing reaches it; standing beside it does not.
    const yaw = gate.yaw || 0;
    const out = { x: Math.sin(yaw), z: Math.cos(yaw) };
    assert.equal(throughGate(gate, { x: gate.x - out.x * 0.5, z: gate.z - out.z * 0.5 }), true, `${d.kind} door`);
    assert.equal(throughGate(gate, { x: gate.x - out.x * 0.5 + out.z * 4, z: gate.z - out.z * 0.5 - out.x * 4 }), false);
    const ahead = (landing.x - gate.x) * out.x + (landing.z - gate.z) * out.z;
    assert.ok(ahead > 0 && Math.hypot(landing.x - gate.x, landing.z - gate.z) < 7, `${d.kind} landing is in front`);
  }
  const pad = (id) => PADS.find((p) => p.id === id);
  const onPad = (p, x, z, m = 0) => Math.abs((x - CAS_ORIGIN.x) / T - p.u) <= p.hu + m && Math.abs((z - CAS_ORIGIN.z) / T - p.v) <= p.hv + m;
  assert.ok(onPad(pad('durnhal-gate'), CAS_DENS.deeps.outer.gate.x, CAS_DENS.deeps.outer.gate.z, 0.02), 'the Deeps open at the Gate of Durnhal');
  assert.ok(onPad(pad('copperhold'), CAS_DENS.mine.outer.gate.x, CAS_DENS.mine.outer.gate.z), 'the Deep Mine opens in Copperhold');
  assert.ok(onPad(pad('blackrock-door'), CAS_DENS.blackrock.outer.gate.x, CAS_DENS.blackrock.outer.gate.z, 0.01), 'the Blackrock Delve opens at the Sundered Door');
  assert.ok(onPad(pad('blackrock-door'), CAS_DENS.blackrock.outer.landing.x, CAS_DENS.blackrock.outer.landing.z), 'and its landing is in the bay');
  const s = CAS_DENS.sewers.outer.gate;
  assert.ok(s.x >= FALENSTINE.ox && s.x < FALENSTINE.ox + FALENSTINE.w && s.z >= FALENSTINE.oz && s.z < FALENSTINE.oz + FALENSTINE.d, 'the sewers open in Falenstine');
  assert.deepEqual([s.x, Math.round(s.z + 0.4)], [FALENSTINE.ox + SEWER_STAIR.lx, FALENSTINE.oz + SEWER_STAIR.lz]);
  assert.match(src('../src/world/falenstine.js'), /casindoraTownModels\(\)\.sewerEntrance/, 'the sewer stair is built in the city');
});

test('the world registers the instances: ground, walking, the den list and the lazy build on entry', () => {
  const w = src('../src/world/world.js');
  assert.match(w, /buildCasindoraDens\(this\)/);
  assert.match(w, /\.\.\.\(this\.casDens \|\| \[\]\)/);
  assert.match(w, /this\.den\.prepare\?\.\(\);/);
  assert.match(w, /cas\.mine\.registerNodes\(\);/);
});
