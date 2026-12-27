import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { VARKARN_DEN as V, inVarkarnDen } from '../src/data/varkarnDen.js';
import { VARKARN_SKILLS, VARKARN_STATES, VARKARN_REGROW, VARKARN_RAGE, pickVarkarnSkill, varkarnSkillHits } from '../src/data/varkarn.js';
import { planVarkarnDen } from '../src/world/varkarnDen.js';
import { DEN_LANDINGS } from '../src/data/portals.js';
import { throughGate } from '../src/world/cave.js';
import { inBudgeNest } from '../src/data/budgeNest.js';
import { inTideDen } from '../src/data/tideDen.js';
import { inFishingCharter } from '../src/data/fishingCharter.js';
import { OASIS } from '../src/world/desert.js';
import { MONSTERS, DROPS, MATERIALS, dropsOf } from '../src/data/catalog.js';
import { GOODS } from '../src/data/gathering.js';
import { monsterLevel } from '../src/data/combatStats.js';
import { MONSTER_STATS } from '../src/entities/monsters.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { QUESTS, questById } from '../src/data/quests.js';
import { STATS, createMonsters, zoneAt } from '../server/content.js';
import { World as MmoWorld } from '../server/world.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const plan = planVarkarnDen();
const cell = (x, z) => Math.floor(z - V.oz) * V.w + Math.floor(x - V.ox);
const walkable = (x, z) => inVarkarnDen(x, z) && plan.open[cell(x, z)] === 1;

test('a hunter can walk from the entry gate, down the burrow, to Varkarn in the vault', () => {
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
  assert.ok(found, 'the burrow connects the gate to the vault');
  assert.ok(walkable(V.spawn.x, V.spawn.z) && walkable(V.nest.x, V.nest.z));
  assert.ok(walkable(V.gate.x, V.gate.z - 0.5), 'the exit gate stands on open ground');
});

test('the hollow is a map of its own, clear of the other dens, and walled all round', () => {
  for (const [x, z] of [[V.ox, V.oz], [V.ox + V.w - 1, V.oz + V.d - 1], [V.nest.x, V.nest.z]]) {
    assert.ok(!inBudgeNest(x, z) && !inTideDen(x, z) && !inFishingCharter(x, z));
    assert.equal(zoneAt(x, z), 'cave');
  }
  for (let x = 0; x < V.w; x++) assert.equal(plan.open[x], 0, 'the far wall is closed');
  for (let z = 0; z < 130; z++) {
    assert.equal(plan.open[z * V.w], 0);
    assert.equal(plan.open[z * V.w + V.w - 1], 0);
  }
  for (const [px, pz] of V.pillars) assert.equal(plan.open[pz * V.w + px], 0, 'a pillar stands in the vault');
  assert.ok(plan.vault[cell(V.nest.x, V.nest.z)], 'Varkarn stands in the vault');
  assert.ok(V.ring.r < V.hall.r, 'the ground it keeps to is inside the vault');
});

test('Tusk Beetles guard the burrow and Varkarn stands in the vault, in solo play and on World 1', () => {
  assert.ok(V.guards.length >= 12);
  for (const [x, z] of V.guards) assert.ok(walkable(x, z), `a beetle post at ${x},${z} is on open ground`);
  const den = src('../src/world/varkarnDen.js');
  assert.match(den, /V\.guards\.map\(\(\[x, z\]\) => \(\{ type: 'tuskbeetle', x, z, delay: 30 \}\)\)/);
  assert.match(den, /\{ type: 'varkarn', x: V\.nest\.x, z: V\.nest\.z, delay: 120 \}/);
  const list = createMonsters();
  // The Durnhal Deeps (Casindora) keep Tusk Beetles of their own; count the hollow's.
  const beetles = list.filter((m) => m.type === 'tuskbeetle' && inVarkarnDen(m.x, m.z));
  const boss = list.filter((m) => m.type === 'varkarn');
  assert.equal(beetles.length, V.guards.length);
  assert.equal(boss.length, 1);
  for (const m of [...beetles, ...boss]) {
    assert.ok(inVarkarnDen(m.x, m.z), `${m.id} is inside the hollow`);
    assert.equal(m.y, V.floor);
    assert.equal(m.zone, 'cave');
  }
  assert.equal(STATS.varkarn.hp, MONSTER_STATS.varkarn.hp, 'World 1 uses the solo health');
  assert.equal(STATS.tuskbeetle.hp, MONSTER_STATS.tuskbeetle.hp);
  assert.equal(monsterLevel('varkarn'), STATS.varkarn.level);
  assert.equal(monsterLevel('tuskbeetle'), STATS.tuskbeetle.level);
  for (const boss of ['volcanum', 'yetiking', 'grandiose']) assert.ok(STATS.varkarn.hp > STATS[boss].hp, `tougher than ${boss}`);
  assert.ok(MONSTERS.some((m) => m.id === 'varkarn') && MONSTERS.some((m) => m.id === 'tuskbeetle'));
  assert.match(src('../server/combat-loot.js'), /const HEAVY = new Set\(\[[^\]]*'varkarn', 'tuskbeetle'/);
});

test("Varkarn's attacks are marked on the ground and hit everyone in their area", () => {
  assert.deepEqual(Object.keys(VARKARN_SKILLS).sort(), ['charge', 'gore', 'quake', 'trunk']);
  for (const k of Object.keys(VARKARN_SKILLS)) assert.ok(VARKARN_STATES.has(k) && VARKARN_STATES.has(`${k}wind`));
  for (const s of VARKARN_STATES) assert.match(s, /^[a-z][a-z0-9_]{0,23}$/, 'a state the World 1 protocol carries');
  // The gore and the charge are lines ahead of it; the trunk sweep and the quake are rings around it.
  assert.equal(varkarnSkillHits('gore', 0, 0, 0, 0, 6), true);
  assert.equal(varkarnSkillHits('gore', 0, 0, 0, 6, 0), false, 'not to the side');
  assert.equal(varkarnSkillHits('gore', 0, 0, 0, 0, -4), false, 'not behind');
  assert.equal(varkarnSkillHits('charge', 0, 0, 0, 0, 16), true);
  assert.equal(varkarnSkillHits('charge', 0, 0, Math.PI / 2, 16, 0), true, 'the line turns with it');
  assert.equal(varkarnSkillHits('trunk', 0, 0, 0, -5, 0), true);
  assert.equal(varkarnSkillHits('quake', 0, 0, 0, 0, -9), true);
  assert.equal(varkarnSkillHits('quake', 0, 0, 0, 0, 12), false);
  assert.ok(VARKARN_SKILLS.quake.r > VARKARN_SKILLS.trunk.r);
  for (let i = 0; i < 40; i++) {
    const far = pickVarkarnSkill(15, i / 40, null);
    if (far) assert.equal(far, 'charge', 'only the charge reaches a hunter far off');
  }
  assert.equal(pickVarkarnSkill(40, 0.5, null), null, 'nothing reaches across the vault');
  assert.ok(VARKARN_RAGE > 1);
  assert.equal(serverAnimState('varkarn', 'gorewind'), 'gorewind');
  assert.equal(serverAnimState('varkarn', 'quake'), 'quake');
});

test('World 1: Varkarn winds up, strikes every hunter in the area, and its plates regrow when left alone', () => {
  const server = src('../server/world.js');
  assert.match(server, /if \(monster\.type === 'varkarn'\) \{\s*this\.tickVarkarn\(/);
  assert.match(server, /if \(monster\.type === 'giantbudgedragon'\) \{\s*this\.tickGiantBudge\(/);
  const hurt = [];
  const world = Object.create(MmoWorld.prototype);
  world.players = new Map([
    ['a', { id: 'a', x: V.nest.x, y: V.floor, z: V.nest.z + 5, hp: 100 }],
    ['b', { id: 'b', x: V.nest.x + 1.5, y: V.floor, z: V.nest.z + 6, hp: 100 }],
    ['c', { id: 'c', x: V.nest.x + 20, y: V.floor, z: V.nest.z, hp: 100 }],
  ]);
  world.hurtByMonster = (monster, p, dmg) => hurt.push([p.id, dmg]);
  const m = { type: 'varkarn', x: V.nest.x, z: V.nest.z, y: V.floor, homeX: V.nest.x, homeZ: V.nest.z, hp: 4000, maxHp: 4800, state: 'gorewind', attackAt: 900, skillYaw: 0, yaw: 0, lastHurtAt: 1000 };
  const target = world.players.get('a');
  world.tickVarkarn(m, target, 5, 0, 5, 0.1, 1000);
  assert.equal(m.state, 'gore');
  assert.deepEqual(hurt.map((h) => h[0]).sort(), ['a', 'b'], 'both hunters in the line, not the one across the vault');
  assert.equal(hurt[0][1], VARKARN_SKILLS.gore.dmg);
  assert.equal(m.hp, 4000, 'no regrowth while it is being hurt');
  assert.ok(Math.abs(m.z - (V.nest.z + 1.6)) < 0.01 && m.x === V.nest.x, 'the gore carries it forward');
  m.state = 'chargewind';
  m.attackAt = 900;
  m.skillYaw = 0;
  world.tickVarkarn(m, target, 5, 0, 5, 0.1, 1000);
  assert.equal(m.state, 'charge');
  assert.ok(m.z > V.nest.z + 10, 'the charge carries it across the vault');
  assert.ok(Math.hypot(m.x - V.nest.x, m.z - V.nest.z) <= V.ring.r - 2 + 0.01, 'but never out of its ring');
  m.x = V.nest.x;
  m.z = V.nest.z;
  // Left alone past the rest time, it mends.
  const later = 1000 + VARKARN_REGROW.after * 1000 + 1000;
  m.state = 'recover';
  m.recoverAt = later + 5000;
  world.tickVarkarn(m, null, 0, 0, 0, 1, later);
  assert.equal(m.hp, 4000 + Math.floor(4800 * VARKARN_REGROW.perSecond));
  m.hp = 4799;
  world.tickVarkarn(m, null, 0, 0, 0, 1, later);
  assert.equal(m.hp, 4800, 'never past full health');
  // It keeps to its ring: a hunter outside it is not walked to.
  m.state = 'chase';
  m.recoverAt = 0;
  m.x = V.ring.x;
  m.z = V.ring.z + V.ring.r - 2.5;
  const before = m.z;
  world.tickVarkarn(m, { x: m.x, z: V.ring.z + V.ring.r + 30, hp: 100 }, 32.5, 0, 32.5, 0.5, later);
  assert.ok(Math.hypot(m.x - V.nest.x, m.z - V.nest.z) <= V.ring.r, 'still inside the ring');
  assert.ok(m.z <= before + 0.01);
});

test('the gate stands on the sand west of the Oasis and the jump is accepted both ways', () => {
  const g = V.outer.gate;
  const d = Math.hypot(g.x - OASIS.x, g.z - OASIS.z);
  assert.ok(d > OASIS.r + OASIS.shore && d < OASIS.r + OASIS.shore + 30, 'near the Oasis, clear of its water and shore');
  assert.ok(Math.hypot(V.outer.landing.x - g.x, V.outer.landing.z - g.z) < 4, 'the landing is just in front of the gate');
  assert.equal(throughGate(g, V.outer.landing), false, 'a hunter who lands there is not pulled straight back in');
  assert.equal(throughGate(g, { x: g.x - Math.sin(g.yaw) * 0.5, z: g.z - Math.cos(g.yaw) * 0.5 }), true, 'walking into it from the Oasis side enters');
  assert.ok(g.x < OASIS.x && Math.abs(g.z - OASIS.z) < 10, 'west of the water, facing it');
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'varkarn-in' && l.x === V.spawn.x && l.z === V.spawn.z));
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'varkarn-out' && l.x === V.outer.landing.x && l.z === V.outer.landing.z));
  const w = src('../src/world/world.js');
  assert.match(w, /placeRuneGate\(this, \{ name: 'ironhide-gate', x: g\.x, z: g\.z, yaw: g\.yaw \}\)/);
  assert.match(w, /this\.varkarnDen = onEntry\(this, DEN_CARDS\.varkarn, buildVarkarnDen\);/);
  assert.match(src('../src/ui/hud.js'), /cave\.kind === 'varkarn'/);
});

test('Varkarn and the Tusk Beetles drop what the Ironhide gear is made of', () => {
  for (const type of ['varkarn', 'tuskbeetle']) {
    assert.ok(DROPS[type]?.length, `${type} has drops`);
    for (const d of dropsOf(type)) assert.ok(MATERIALS[d.id] || GOODS[d.id] || d.id === 'bones' || d.id === 'gold', d.id);
  }
});

test('the quest line sends a seasoned hunter to the Oasis gate', () => {
  const q = questById('ironhide');
  assert.ok(q);
  assert.deepEqual(q.requires, ['budgenest']);
  assert.equal(q.minLevel, V.level);
  assert.ok(q.steps.some((s) => s.kind === 'visit' && s.spot === 'ironhidehollow'));
  assert.ok(q.steps.some((s) => s.kind === 'kill' && s.types?.includes('tuskbeetle')));
  assert.ok(q.steps.some((s) => s.kind === 'kill' && s.types?.includes('varkarn')));
  assert.match(src('../src/data/questPlaces.js'), /add\('ironhidehollow', VARKARN_DEN\.hall\.x, VARKARN_DEN\.hall\.z,/);
  assert.ok(QUESTS.indexOf(q) > QUESTS.findIndex((x) => x.id === 'budgenest'));
});
