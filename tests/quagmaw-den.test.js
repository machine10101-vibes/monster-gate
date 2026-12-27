import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { QUAGMAW_DEN as V, inQuagmawDen } from '../src/data/quagmawDen.js';
import { QUAGMAW_SKILLS, QUAGMAW_STATES, QUAGMAW_RAGE, QUAGMAW_LUNGE, QUAGMAW_MIRE, pickQuagmawSkill, quagmawEruptAt, quagmawPools, quagmawSkillHits } from '../src/data/quagmaw.js';
import { planQuagmawDen } from '../src/world/quagmawDen.js';
import { DEN_LANDINGS } from '../src/data/portals.js';
import { throughGate } from '../src/world/cave.js';
import { inBudgeNest } from '../src/data/budgeNest.js';
import { inTideDen } from '../src/data/tideDen.js';
import { inFishingCharter } from '../src/data/fishingCharter.js';
import { inVarkarnDen } from '../src/data/varkarnDen.js';
import { inVelthraDen } from '../src/data/velthraDen.js';
import { gateSite } from '../src/data/casindora.js';
import { casHeightAt } from '../src/world/casindoraTerrain.js';
import { FALENSTINE } from '../src/data/falenstine.js';
import { REGION, REGION_TILES } from '../src/data/falenstineCountry.js';
import { MONSTERS, DROPS, MATERIALS, dropsOf } from '../src/data/catalog.js';
import { monsterLevel } from '../src/data/combatStats.js';
import { MONSTER_STATS } from '../src/entities/monsters.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { QUESTS, questById } from '../src/data/quests.js';
import { STATS, createMonsters, zoneAt } from '../server/content.js';
import { World as MmoWorld } from '../server/world.js';

/** The Drowned Fen: Quagmaw, the Mire Hydra, her Boglings, and the way down to them from Saltmarch Hollow. */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const plan = planQuagmawDen();
const cell = (x, z) => Math.floor(z - V.oz) * V.w + Math.floor(x - V.ox);
const walkable = (x, z) => inQuagmawDen(x, z) && plan.open[cell(x, z)] === 1;

test('a hunter can walk from the entry gate, along the boardwalks, to Quagmaw in her mire', () => {
  const start = [Math.floor(V.spawn.x - V.ox), Math.floor(V.spawn.z - V.oz)];
  const goal = [Math.floor(V.nest.x - V.ox), Math.floor(V.nest.z - V.oz)];
  const seen = new Set([start.join()]);
  const queue = [start];
  let found = false;
  while (queue.length) {
    const [x, z] = queue.shift();
    if (x === goal[0] && z === goal[1]) { found = true; break; }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= V.w || nz >= V.d || !plan.open[nz * V.w + nx] || seen.has(`${nx},${nz}`)) continue;
      seen.add(`${nx},${nz}`);
      queue.push([nx, nz]);
    }
  }
  assert.ok(found, 'the boardwalk connects the gate to the mire');
  assert.ok(walkable(V.spawn.x, V.spawn.z) && walkable(V.nest.x, V.nest.z));
  assert.ok(walkable(V.gate.x, V.gate.z - 0.5), 'the exit gate stands on open ground');
  // The way in winds: boardwalk and cavern together are far longer than the straight line from the gate to her.
  let len = 0;
  for (let i = 1; i < V.path.length; i++) len += Math.hypot(V.path[i][0] - V.path[i - 1][0], V.path[i][1] - V.path[i - 1][1]);
  const [ex, ez] = V.path[V.path.length - 1];
  len += Math.hypot(V.ox + ex - V.nest.x, V.oz + ez - V.nest.z);
  assert.ok(len > Math.hypot(V.spawn.x - V.nest.x, V.spawn.z - V.nest.z) * 1.15, `a winding approach (${len.toFixed(0)})`);
  for (const [x, z] of V.path) assert.equal(plan.open[z * V.w + x], 1, `the boardwalk at ${x},${z} is open`);
  // Her ring is open ground almost everywhere, so her surge lands where a hunter can stand.
  let open = 0;
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    for (const r of [4, 10, 16, V.ring.r - 2]) open += walkable(V.ring.x + Math.cos(a) * r, V.ring.z + Math.sin(a) * r) ? 1 : 0;
  }
  assert.ok(open >= 240, `${open} of 256 ring samples are open`);
});

test('the fen is a map of its own, clear of the other dens, walled all round, with a large flooded arena', () => {
  for (const [x, z] of [[V.ox, V.oz], [V.ox + V.w - 1, V.oz + V.d - 1], [V.nest.x, V.nest.z]]) {
    assert.ok(!inBudgeNest(x, z) && !inTideDen(x, z) && !inFishingCharter(x, z) && !inVarkarnDen(x, z) && !inVelthraDen(x, z));
    assert.equal(zoneAt(x, z), 'cave');
  }
  for (let x = 0; x < V.w; x++) assert.equal(plan.open[x], 0, 'the far wall is closed');
  for (let z = 0; z < V.d - 12; z++) {
    assert.equal(plan.open[z * V.w], 0);
    assert.equal(plan.open[z * V.w + V.w - 1], 0);
  }
  for (const [px, pz] of V.pillars) assert.equal(plan.open[pz * V.w + px], 0, 'a bog-oak root stands in the arena');
  assert.ok(plan.hall[cell(V.nest.x, V.nest.z)], 'Quagmaw lies in the arena');
  assert.ok(V.ring.r < V.hall.r, 'the ground she keeps to is inside the arena');
  assert.ok(V.hall.r >= 30, 'a vast arena');
  assert.ok(plan.mire[cell(V.nest.x, V.nest.z)], 'she lies in the mire at its heart');
  let hollows = 0;
  for (const [hx, hz, hr] of V.hollows) hollows += plan.open[hz * V.w + hx] && plan.open[hz * V.w + Math.round(hx + (hx < V.w / 2 ? -1 : 1) * hr * 0.6)] ? 1 : 0;
  assert.ok(hollows >= 3, 'flooded hollows open off the boardwalk');
});

test('Boglings guard the boardwalk and Quagmaw waits in the mire, in solo play and on World 1', () => {
  assert.ok(V.guards.length >= 12);
  for (const [x, z] of V.guards) assert.ok(walkable(x, z), `a bogling post at ${x},${z} is on open ground`);
  const den = src('../src/world/quagmawDen.js');
  assert.match(den, /V\.guards\.map\(\(\[x, z\]\) => \(\{ type: 'bogling', x, z, delay: 30 \}\)\)/);
  assert.match(den, /\{ type: 'quagmaw', x: V\.nest\.x, z: V\.nest\.z, delay: 120 \}/);
  const list = createMonsters();
  const pack = list.filter((m) => m.type === 'bogling');
  const boss = list.filter((m) => m.type === 'quagmaw');
  assert.equal(pack.length, V.guards.length);
  assert.equal(boss.length, 1);
  for (const m of [...pack, ...boss]) {
    assert.ok(inQuagmawDen(m.x, m.z), `${m.id} is inside the fen`);
    assert.equal(m.y, V.floor);
    assert.equal(m.zone, 'cave');
  }
  assert.equal(STATS.quagmaw.hp, MONSTER_STATS.quagmaw.hp, 'World 1 uses the solo health');
  assert.equal(STATS.bogling.hp, MONSTER_STATS.bogling.hp);
  assert.equal(STATS.quagmaw.level, 420);
  assert.equal(STATS.quagmaw.hp, 5800);
  assert.equal(STATS.quagmaw.dmg, 18);
  assert.equal(STATS.bogling.level, 200);
  assert.equal(STATS.bogling.hp, 680);
  assert.equal(monsterLevel('quagmaw'), STATS.quagmaw.level);
  assert.equal(monsterLevel('bogling'), STATS.bogling.level);
  for (const other of ['volcanum', 'yetiking', 'grandiose', 'varkarn', 'velthra']) assert.ok(STATS.quagmaw.hp > STATS[other].hp, `tougher than ${other}`);
  assert.ok(STATS.quagmaw.level > STATS.velthra.level);
  assert.ok(MONSTERS.some((m) => m.id === 'quagmaw') && MONSTERS.some((m) => m.id === 'bogling'));
  assert.match(src('../server/combat-loot.js'), /const HEAVY = new Set\(\[[^\]]*'quagmaw', 'bogling'/);
});

test("Quagmaw's attacks are marked on the ground, hit everyone in their area, and she has six of them", () => {
  assert.deepEqual(Object.keys(QUAGMAW_SKILLS).sort(), ['bite', 'gas', 'ignite', 'spit', 'submerge', 'sweep']);
  for (const k of Object.keys(QUAGMAW_SKILLS)) assert.ok(QUAGMAW_STATES.has(k) && QUAGMAW_STATES.has(`${k}wind`));
  for (const s of QUAGMAW_STATES) assert.match(s, /^[a-z][a-z0-9_]{0,23}$/, 'a state the World 1 protocol carries');
  // The bite is a band ahead of her; the sweep and the ignite are rings round her; the gas a cone.
  assert.equal(quagmawSkillHits('bite', 0, 0, 0, 0, 5), true);
  assert.equal(quagmawSkillHits('bite', 0, 0, 0, 0, -4), false, 'not behind');
  assert.equal(quagmawSkillHits('sweep', 0, 0, 0, -7, 0), true, 'all the way round');
  assert.equal(quagmawSkillHits('sweep', 0, 0, 0, 0, 11), false);
  assert.equal(quagmawSkillHits('gas', 0, 0, 0, 0, 10), true);
  assert.equal(quagmawSkillHits('gas', 0, 0, 0, 9, 3), false, 'a cone, not a ring');
  assert.equal(quagmawSkillHits('gas', 0, 0, Math.PI / 2, 10, 0), true, 'the cone turns with her');
  assert.equal(quagmawSkillHits('ignite', 0, 0, 0, 8, -6), true);
  // The spit lands on three marked pools ahead; between them is safe.
  const pools = quagmawPools(0, 0, 0);
  assert.equal(pools.length, 3);
  for (const p of pools) assert.equal(quagmawSkillHits('spit', 0, 0, 0, p.x, p.z), true);
  assert.equal(quagmawSkillHits('spit', 0, 0, 0, 0, 2), false, 'not at her feet');
  assert.ok(QUAGMAW_MIRE.life > 3 && QUAGMAW_MIRE.slow > 0, 'the pools linger and slow');
  // The surge is judged where she comes up, never out of her ring.
  const up = quagmawEruptAt(0, 0, 0);
  assert.equal(quagmawSkillHits('submerge', 0, 0, 0, up.x, up.z), true, 'where she comes up');
  assert.equal(quagmawSkillHits('submerge', 0, 0, 0, 0, 0), false, 'not where she sank');
  for (let i = 0; i < 16; i++) {
    const yaw = (i / 16) * Math.PI * 2;
    const at = quagmawEruptAt(V.ring.x + Math.sin(yaw) * 15, V.ring.z + Math.cos(yaw) * 15, yaw, V.ring);
    assert.ok(Math.hypot(at.x - V.ring.x, at.z - V.ring.z) <= V.ring.r - 2 + 1e-6);
  }
  assert.ok(QUAGMAW_LUNGE.submerge > 0);
  // The ignite only once she rages; the surge and the spit only at a hunter some way off.
  for (let i = 0; i < 40; i++) {
    assert.notEqual(pickQuagmawSkill(5, i / 40, null, false), 'ignite');
    assert.notEqual(pickQuagmawSkill(3, i / 40, null, true), 'submerge');
    assert.notEqual(pickQuagmawSkill(3, i / 40, null, true), 'spit');
  }
  assert.ok(Array.from({ length: 40 }, (_, i) => pickQuagmawSkill(5, i / 40, null, true)).includes('ignite'));
  assert.equal(pickQuagmawSkill(40, 0.5, null), null, 'nothing reaches across the fen');
  assert.ok(QUAGMAW_RAGE > 1);
  assert.equal(serverAnimState('quagmaw', 'gaswind'), 'gaswind');
  assert.equal(serverAnimState('quagmaw', 'submerge'), 'submerge');
  assert.equal(serverAnimState('quagmaw', 'windup'), 'bitewind');
  assert.equal(serverAnimState('bogling', 'windup'), 'bitewind');
});

test('World 1: Quagmaw winds up, strikes every hunter in the area, surges, and her pools keep hurting', () => {
  const server = src('../server/world.js');
  assert.match(server, /if \(monster\.type === 'quagmaw'\) \{\s*this\.tickQuagmaw\(/);
  const hurt = [];
  const world = Object.create(MmoWorld.prototype);
  world.players = new Map([
    ['a', { id: 'a', x: V.nest.x, y: V.floor, z: V.nest.z + 5, hp: 100 }],
    ['b', { id: 'b', x: V.nest.x - 5, y: V.floor, z: V.nest.z - 3, hp: 100 }],
    ['c', { id: 'c', x: V.nest.x + 20, y: V.floor, z: V.nest.z, hp: 100 }],
  ]);
  world.hurtByMonster = (monster, p, dmg) => hurt.push([p.id, dmg]);
  const m = { type: 'quagmaw', x: V.nest.x, z: V.nest.z, y: V.floor, homeX: V.nest.x, homeZ: V.nest.z, hp: 5000, maxHp: 5800, state: 'sweepwind', attackAt: 900, skillYaw: 0, yaw: 0, lastHurtAt: 1000 };
  const target = world.players.get('a');
  world.tickQuagmaw(m, target, 5, 0, 5, 0.1, 1000);
  assert.equal(m.state, 'sweep');
  assert.deepEqual(hurt.map((h) => h[0]).sort(), ['a', 'b'], 'both hunters in the sweep, not the one across the fen');
  assert.equal(hurt[0][1], QUAGMAW_SKILLS.sweep.dmg);
  // The surge is judged where she comes up, and carries her there, never out of her ring.
  hurt.length = 0;
  m.x = V.nest.x;
  m.z = V.nest.z - 4;
  m.state = 'submergewind';
  m.attackAt = 900;
  const up = quagmawEruptAt(m.x, m.z, 0, V.ring);
  world.players.get('a').z = up.z;
  world.players.get('b').z = m.z - 8;
  world.players.get('b').x = m.x;
  world.tickQuagmaw(m, target, 5, 0, 5, 0.1, 1000);
  assert.equal(m.state, 'submerge');
  assert.deepEqual(hurt.map((h) => h[0]), ['a'], 'only the hunter where she comes up');
  assert.ok(Math.hypot(m.x - V.ring.x, m.z - V.ring.z) <= V.ring.r, 'inside the ring');
  // The spit leaves pools that hurt a hunter standing in one, once a second, until they dry up.
  hurt.length = 0;
  m.x = V.nest.x;
  m.z = V.nest.z;
  m.state = 'spitwind';
  m.attackAt = 900;
  const pools = quagmawPools(m.x, m.z, 0);
  world.players.get('a').x = pools[0].x;
  world.players.get('a').z = pools[0].z;
  world.players.get('b').x = V.nest.x + 18;
  world.tickQuagmaw(m, target, 5, 0, 5, 0.1, 1000);
  assert.equal(m.state, 'spit');
  assert.ok(m.mire?.length === 3, 'three pools on the water');
  const first = hurt.filter((h) => h[0] === 'a').length;
  assert.ok(first >= 1, 'the gobbet lands on the hunter in the pool');
  world.tickQuagmaw(m, target, 5, 0, 5, 0.1, 1500);
  assert.equal(hurt.filter((h) => h[0] === 'a').length, first, 'no second tick within the second');
  world.tickQuagmaw(m, target, 5, 0, 5, 0.1, 2100);
  assert.equal(hurt.filter((h) => h[0] === 'a').length, first + 1, 'the pool burns again');
  assert.ok(hurt.some((h) => h[0] === 'a' && h[1] === QUAGMAW_MIRE.dmg));
  assert.ok(!hurt.some((h) => h[0] === 'b'), 'the hunter on dry ground is not hurt');
  world.tickQuagmaw(m, target, 5, 0, 5, 0.1, 1000 + QUAGMAW_MIRE.life * 1000 + 100);
  assert.equal(m.mire.length, 0, 'the pools dry up');
});

test('the gate stands among the reeds of Saltmarch Hollow and the jump is accepted both ways', () => {
  const g = V.outer.gate;
  // The gate stands out in Casindora's wilds, on its own level pad.
  const site = gateSite('fen');
  assert.equal(g.x, site.x);
  assert.equal(g.z, site.z);
  for (const [dx, dz] of [[0, 0], [-10, -10], [10, 10], [-10, 10], [10, -10]]) {
    assert.ok(Math.abs(casHeightAt(site.pad.u * 144 + dx, site.pad.v * 144 + dz) - site.y) < 0.05, `level ground at ${dx},${dz}`);
  }
  assert.ok(Math.hypot(V.outer.landing.x - g.x, V.outer.landing.z - g.z) < 4, 'the landing is just in front of the gate');
  assert.equal(throughGate(g, V.outer.landing), false, 'a hunter who lands there is not pulled straight back in');
  assert.equal(throughGate(g, { x: g.x - Math.sin(g.yaw) * 0.5, z: g.z - Math.cos(g.yaw) * 0.5 }), true, 'walking into it from the glade enters');
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'quagmaw-in' && l.x === V.spawn.x && l.z === V.spawn.z));
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'quagmaw-out' && l.x === V.outer.landing.x && l.z === V.outer.landing.z));
  const w = src('../src/world/world.js');
  assert.match(w, /this\.quagmawDen = onEntry\(this, DEN_CARDS\.quagmaw, buildQuagmawDen\);/);
  assert.match(w, /this\.placeFenGate\(\);/);
  assert.match(src('../src/world/quagmawDen.js'), /placeRuneGate\(world, \{ name: 'fen-gate', x: g\.x, z: g\.z, yaw: g\.yaw \}\)/);
  assert.match(src('../src/ui/hud.js'), /cave\.kind === 'quagmaw'/);
});

test('Quagmaw and the Boglings drop what the Mirehide gear is made of, and she has her lore', () => {
  for (const type of ['quagmaw', 'bogling']) {
    assert.ok(DROPS[type]?.length, `${type} has drops`);
    for (const d of dropsOf(type)) assert.ok(MATERIALS[d.id] || d.id === 'bones' || d.id === 'gold', d.id);
  }
  const boss = MONSTERS.find((m) => m.id === 'quagmaw');
  assert.ok(boss.habitat.includes('Quagmire Hollow') && boss.desc.length > 300 && boss.lore.length > 400, 'desc, habitat and lore');
});

test('the quest line sends a hunter who has beaten Varkarn down into the fen', () => {
  const q = questById('drownedfen');
  assert.ok(q);
  assert.equal(q.giver, 'Mira');
  assert.deepEqual(q.requires, ['ironhide']);
  assert.equal(q.minLevel, V.level);
  assert.ok(q.steps.some((s) => s.kind === 'visit' && s.spot === 'drownedfen'));
  assert.ok(q.steps.some((s) => s.kind === 'kill' && s.types?.includes('bogling')));
  assert.ok(q.steps.some((s) => s.kind === 'kill' && s.types?.includes('quagmaw')));
  assert.match(src('../src/data/questPlaces.js'), /\['drownedfen', QUAGMAW_DEN, /);
  assert.ok(QUESTS.indexOf(q) > QUESTS.findIndex((x) => x.id === 'ironhide'));
});
