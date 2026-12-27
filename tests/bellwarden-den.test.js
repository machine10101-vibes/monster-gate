import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { BELLWARDEN_DEN as V, inBellwardenDen } from '../src/data/bellwardenDen.js';
import { BELLWARDEN_SKILLS, BELLWARDEN_STATES, BELLWARDEN_RAGE, BELLWARDEN_LUNGE, pickBellwardenSkill, bellwardenSkillHits } from '../src/data/bellwarden.js';
import { planBellwardenDen } from '../src/world/bellwardenDen.js';
import { DEN_LANDINGS } from '../src/data/portals.js';
import { throughGate } from '../src/world/cave.js';
import { inBudgeNest } from '../src/data/budgeNest.js';
import { inTideDen } from '../src/data/tideDen.js';
import { inFishingCharter } from '../src/data/fishingCharter.js';
import { inVarkarnDen } from '../src/data/varkarnDen.js';
import { gateSite } from '../src/data/casindora.js';
import { casHeightAt } from '../src/world/casindoraTerrain.js';
import { FALENSTINE } from '../src/data/falenstine.js';
import { MONSTERS, DROPS, MATERIALS, dropsOf } from '../src/data/catalog.js';
import { monsterLevel } from '../src/data/combatStats.js';
import { MONSTER_STATS } from '../src/entities/monsters.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { QUESTS, questById } from '../src/data/quests.js';
import { STATS, createMonsters, zoneAt } from '../server/content.js';
import { World as MmoWorld } from '../server/world.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const plan = planBellwardenDen();
const cell = (x, z) => Math.floor(z - V.oz) * V.w + Math.floor(x - V.ox);
const walkable = (x, z) => inBellwardenDen(x, z) && plan.open[cell(x, z)] === 1;

test('a hunter can walk from the entry gate, down the tide tunnel, to Bellwarden in the drowned church', () => {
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
  assert.ok(found, 'the tunnel connects the gate to the church');
  assert.ok(walkable(V.spawn.x, V.spawn.z) && walkable(V.nest.x, V.nest.z));
  assert.ok(walkable(V.gate.x, V.gate.z - 0.5), 'the exit gate stands on open ground');
  // The tunnel winds: its centre line turns back and forth across the cave, not one straight run.
  const xs = V.path.map(([x]) => x);
  assert.ok(Math.max(...xs) - Math.min(...xs) >= 25, 'the tunnel winds from side to side');
  for (const [x, z] of V.hollows) assert.equal(plan.open[z * V.w + x], 1, `a grotto at ${x},${z} is open`);
});

test('the belfry is a map of its own, clear of the other dens, and walled all round', () => {
  assert.ok(V.w <= 90 && V.d <= 180);
  assert.equal(V.ox, 1900);
  assert.equal(V.oz, 800);
  for (const [x, z] of [[V.ox, V.oz], [V.ox + V.w - 1, V.oz + V.d - 1], [V.nest.x, V.nest.z]]) {
    assert.ok(!inBudgeNest(x, z) && !inTideDen(x, z) && !inFishingCharter(x, z) && !inVarkarnDen(x, z));
    assert.equal(zoneAt(x, z), 'cave');
  }
  for (let x = 0; x < V.w; x++) {
    assert.equal(plan.open[x], 0, 'the far wall is closed');
    // The near wall is closed but for the entry hall, which the exit gate spans.
    if (plan.open[(V.d - 1) * V.w + x]) assert.ok(Math.abs(V.ox + x + 0.5 - V.gate.x) <= 7, 'only behind the exit gate');
  }
  for (let z = 0; z < V.d; z++) {
    assert.equal(plan.open[z * V.w], 0);
    assert.equal(plan.open[z * V.w + V.w - 1], 0);
  }
  for (const [px, pz] of V.pillars) assert.equal(plan.open[pz * V.w + px], 0, 'a broken pillar stands in the nave');
  assert.ok(plan.church[cell(V.nest.x, V.nest.z)], 'Bellwarden stands in the church');
  assert.ok(V.ring.r < V.hall.r, 'the ground it keeps to is inside the church');
  assert.ok(V.water > V.floor, 'the church floor is flooded');
});

test('Shellscuttlers guard the tunnel and Bellwarden stands in the nave, in solo play and on World 1', () => {
  assert.ok(V.guards.length >= 12);
  for (const [x, z] of V.guards) assert.ok(walkable(x, z), `a scuttler post at ${x},${z} is on open ground`);
  const den = src('../src/world/bellwardenDen.js');
  assert.match(den, /V\.guards\.map\(\(\[x, z\]\) => \(\{ type: 'shellscuttler', x, z, delay: 30 \}\)\)/);
  assert.match(den, /\{ type: 'bellwarden', x: V\.nest\.x, z: V\.nest\.z, delay: 120 \}/);
  const list = createMonsters();
  // The Drowned Grotto keeps Shellscuttlers of its own (tidescuttler_*); count the belfry's.
  const crabs = list.filter((m) => m.type === 'shellscuttler' && /^shellscuttler_\d+$/.test(m.id));
  const boss = list.filter((m) => m.type === 'bellwarden');
  assert.equal(crabs.length, V.guards.length);
  assert.equal(boss.length, 1);
  for (const m of [...crabs, ...boss]) {
    assert.ok(inBellwardenDen(m.x, m.z), `${m.id} is inside the belfry`);
    assert.equal(m.y, V.floor);
    assert.equal(m.zone, 'cave');
  }
  assert.equal(STATS.bellwarden.hp, MONSTER_STATS.bellwarden.hp, 'World 1 uses the solo health');
  assert.equal(STATS.shellscuttler.hp, MONSTER_STATS.shellscuttler.hp);
  assert.equal(monsterLevel('bellwarden'), STATS.bellwarden.level);
  assert.equal(monsterLevel('shellscuttler'), STATS.shellscuttler.level);
  assert.ok(MONSTERS.some((m) => m.id === 'bellwarden') && MONSTERS.some((m) => m.id === 'shellscuttler'));
  assert.match(src('../server/combat-loot.js'), /const HEAVY = new Set\(\[[^\]]*'bellwarden', 'shellscuttler'/);
});

test("Bellwarden's attacks are marked on the ground and hit everyone in their area", () => {
  assert.deepEqual(Object.keys(BELLWARDEN_SKILLS).sort(), ['crush', 'spray', 'surge', 'sweep', 'toll']);
  for (const k of Object.keys(BELLWARDEN_SKILLS)) assert.ok(BELLWARDEN_STATES.has(k) && BELLWARDEN_STATES.has(`${k}wind`));
  for (const s of BELLWARDEN_STATES) assert.match(s, /^[a-z][a-z0-9_]{0,23}$/, 'a state the World 1 protocol carries');
  // The crush, surge and spray are lines ahead of it; the sweep and the toll are rings around it.
  assert.equal(bellwardenSkillHits('crush', 0, 0, 0, 0, 5), true);
  assert.equal(bellwardenSkillHits('crush', 0, 0, 0, 6, 0), false, 'not to the side');
  assert.equal(bellwardenSkillHits('crush', 0, 0, 0, 0, -4), false, 'not behind');
  assert.equal(bellwardenSkillHits('surge', 0, 0, 0, 0, 17), true);
  assert.equal(bellwardenSkillHits('surge', 0, 0, Math.PI / 2, 17, 0), true, 'the line turns with it');
  assert.equal(bellwardenSkillHits('spray', 0, 0, 0, 3.5, 12), true, 'the spray is a wide band');
  assert.equal(bellwardenSkillHits('sweep', 0, 0, 0, -5, 0), true);
  assert.equal(bellwardenSkillHits('toll', 0, 0, 0, 0, -10), true);
  assert.equal(bellwardenSkillHits('toll', 0, 0, 0, 0, 14), false);
  assert.ok(BELLWARDEN_SKILLS.toll.r > BELLWARDEN_SKILLS.sweep.r, 'the toll reaches furthest of the rings');
  for (let i = 0; i < 40; i++) {
    const far = pickBellwardenSkill(16, i / 40, null);
    if (far) assert.equal(far, 'surge', 'only the surge reaches a hunter far off');
  }
  assert.equal(pickBellwardenSkill(40, 0.5, null), null, 'nothing reaches across the church');
  assert.notEqual(pickBellwardenSkill(5, 0, 'crush'), 'crush', 'never the same attack twice when another would do');
  assert.ok(BELLWARDEN_RAGE > 1);
  assert.equal(serverAnimState('bellwarden', 'tollwind'), 'tollwind');
  assert.equal(serverAnimState('bellwarden', 'surge'), 'surge');
  assert.equal(serverAnimState('bellwarden', 'attack'), 'crush');
  assert.equal(serverAnimState('shellscuttler', 'windup'), 'pinchwind');
});

test('World 1: Bellwarden winds up, strikes every hunter in the area, lunges, and keeps to the nave', () => {
  const server = src('../server/world.js');
  assert.match(server, /if \(monster\.type === 'bellwarden'\) \{\s*this\.tickBellwarden\(/);
  const hurt = [];
  const world = Object.create(MmoWorld.prototype);
  world.players = new Map([
    ['a', { id: 'a', x: V.nest.x, y: V.floor, z: V.nest.z + 5, hp: 100 }],
    ['b', { id: 'b', x: V.nest.x + 1.5, y: V.floor, z: V.nest.z + 6, hp: 100 }],
    ['c', { id: 'c', x: V.nest.x + 20, y: V.floor, z: V.nest.z, hp: 100 }],
  ]);
  world.hurtByMonster = (monster, p, dmg) => hurt.push([p.id, dmg]);
  const m = { type: 'bellwarden', x: V.nest.x, z: V.nest.z, y: V.floor, homeX: V.nest.x, homeZ: V.nest.z, hp: 4000, maxHp: 5400, state: 'crushwind', attackAt: 900, skillYaw: 0, yaw: 0, lastHurtAt: 1000 };
  const target = world.players.get('a');
  world.tickBellwarden(m, target, 5, 0, 5, 0.1, 1000);
  assert.equal(m.state, 'crush');
  assert.deepEqual(hurt.map((h) => h[0]).sort(), ['a', 'b'], 'both hunters under the claw, not the one across the nave');
  assert.equal(hurt[0][1], BELLWARDEN_SKILLS.crush.dmg);
  assert.ok(Math.abs(m.z - (V.nest.z + BELLWARDEN_LUNGE.crush)) < 0.01 && m.x === V.nest.x, 'the crush carries it a step forward');
  m.state = 'surgewind';
  m.attackAt = 900;
  m.skillYaw = 0;
  world.tickBellwarden(m, target, 5, 0, 5, 0.1, 1000);
  assert.equal(m.state, 'surge');
  assert.ok(m.z > V.nest.z + 10, 'the tidal surge carries it down the nave');
  assert.ok(Math.hypot(m.x - V.nest.x, m.z - V.nest.z) <= V.ring.r - 2 + 0.01, 'but never out of its ring');
  // The toll catches the hunter across the nave too.
  hurt.length = 0;
  m.x = V.nest.x;
  m.z = V.nest.z;
  world.players.get('c').x = V.nest.x + 10;
  m.state = 'tollwind';
  m.attackAt = 900;
  world.tickBellwarden(m, target, 5, 0, 5, 0.1, 1000);
  assert.equal(m.state, 'toll');
  assert.deepEqual(hurt.map((h) => h[0]).sort(), ['a', 'b', 'c']);
  // It keeps to its ring: a hunter outside it is not walked to.
  m.state = 'chase';
  m.recoverAt = 0;
  m.x = V.ring.x;
  m.z = V.ring.z + V.ring.r - 2.5;
  const before = m.z;
  world.tickBellwarden(m, { x: m.x, z: V.ring.z + V.ring.r + 30, hp: 100 }, 32.5, 0, 32.5, 0.5, 2000);
  assert.ok(Math.hypot(m.x - V.nest.x, m.z - V.nest.z) <= V.ring.r, 'still inside the ring');
  assert.ok(m.z <= before + 0.01);
});

test('the gate stands on Greywatch Strand and the jump is accepted both ways', () => {
  const g = V.outer.gate;
  // The gate stands out in Casindora's wilds, on its own level pad.
  const site = gateSite('belfry');
  assert.equal(g.x, site.x);
  assert.equal(g.z, site.z);
  for (const [dx, dz] of [[0, 0], [-10, -10], [10, 10], [-10, 10], [10, -10]]) {
    assert.ok(Math.abs(casHeightAt(site.pad.u * 144 + dx, site.pad.v * 144 + dz) - site.y) < 0.05, `level ground at ${dx},${dz}`);
  }
  assert.ok(Math.hypot(V.outer.landing.x - g.x, V.outer.landing.z - g.z) < 4, 'the landing is just in front of the gate');
  assert.equal(throughGate(g, V.outer.landing), false, 'a hunter who lands there is not pulled straight back in');
  assert.equal(throughGate(g, { x: g.x - Math.sin(g.yaw) * 0.5, z: g.z - Math.cos(g.yaw) * 0.5 }), true, 'walking into it enters');
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'belfry-in' && l.x === V.spawn.x && l.z === V.spawn.z));
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'belfry-out' && l.x === V.outer.landing.x && l.z === V.outer.landing.z));
  const w = src('../src/world/world.js');
  assert.match(w, /placeRuneGate\(this, \{ name: 'belfry-gate', x: g\.x, z: g\.z, yaw: g\.yaw \}\)/);
  assert.match(w, /this\.bellwardenDen = onEntry\(this, DEN_CARDS\.bellwarden, buildBellwardenDen\);/);
  assert.match(src('../src/ui/hud.js'), /cave\.kind === 'bellwarden'/);
});

test('Bellwarden and the Shellscuttlers drop what the Tidetoll gear is made of', () => {
  for (const type of ['bellwarden', 'shellscuttler']) {
    assert.ok(DROPS[type]?.length, `${type} has drops`);
    for (const d of dropsOf(type)) assert.ok(MATERIALS[d.id] || d.id === 'bones' || d.id === 'gold', d.id);
  }
});

test('the quest line sends a seasoned hunter down to the drowned church', () => {
  const q = questById('belfry');
  assert.ok(q);
  assert.deepEqual(q.requires, ['ironhide']);
  assert.equal(q.minLevel, V.level);
  assert.ok(q.steps.some((s) => s.kind === 'visit' && s.spot === 'sunkenbelfry'));
  assert.ok(q.steps.some((s) => s.kind === 'kill' && s.types?.includes('shellscuttler')));
  assert.ok(q.steps.some((s) => s.kind === 'kill' && s.types?.includes('bellwarden')));
  assert.match(src('../src/data/questPlaces.js'), /\['sunkenbelfry', BELLWARDEN_DEN, /);
  assert.ok(QUESTS.indexOf(q) > QUESTS.findIndex((x) => x.id === 'ironhide'));
});
