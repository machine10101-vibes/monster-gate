import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { VELTHRA_DEN as V, inVelthraDen } from '../src/data/velthraDen.js';
import { VELTHRA_SKILLS, VELTHRA_STATES, VELTHRA_RAGE, VELTHRA_LUNGE, pickVelthraSkill, velthraLeapTo, velthraSkillHits } from '../src/data/velthra.js';
import { planVelthraDen } from '../src/world/velthraDen.js';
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
const plan = planVelthraDen();
const cell = (x, z) => Math.floor(z - V.oz) * V.w + Math.floor(x - V.ox);
const walkable = (x, z) => inVelthraDen(x, z) && plan.open[cell(x, z)] === 1;

test('a hunter can walk from the entry gate, down the root tunnel, to Velthra in the hollow', () => {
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
  assert.ok(found, 'the tunnel connects the gate to the hollow');
  assert.ok(walkable(V.spawn.x, V.spawn.z) && walkable(V.nest.x, V.nest.z));
  assert.ok(walkable(V.gate.x, V.gate.z - 0.5), 'the exit gate stands on open ground');
  // Her ring is open ground almost everywhere, so her lunges and leaps land where a hunter can stand.
  let open = 0;
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    for (const r of [4, 10, 16, V.ring.r - 2]) open += walkable(V.ring.x + Math.cos(a) * r, V.ring.z + Math.sin(a) * r) ? 1 : 0;
  }
  assert.ok(open >= 240, `${open} of 256 ring samples are open`);
});

test('the hollow is a map of its own, clear of the other dens, and walled all round', () => {
  for (const [x, z] of [[V.ox, V.oz], [V.ox + V.w - 1, V.oz + V.d - 1], [V.nest.x, V.nest.z]]) {
    assert.ok(!inBudgeNest(x, z) && !inTideDen(x, z) && !inFishingCharter(x, z) && !inVarkarnDen(x, z));
    assert.equal(zoneAt(x, z), 'cave');
  }
  for (let x = 0; x < V.w; x++) assert.equal(plan.open[x], 0, 'the far wall is closed');
  // The side walls hold all the way down to the entry hall, where the exit gate spans the way out (as at Varkarn's).
  for (let z = 0; z < V.d - 12; z++) {
    assert.equal(plan.open[z * V.w], 0);
    assert.equal(plan.open[z * V.w + V.w - 1], 0);
  }
  for (const [px, pz] of V.pillars) assert.equal(plan.open[pz * V.w + px], 0, 'a great root stands in the hollow');
  assert.ok(plan.hall[cell(V.nest.x, V.nest.z)], 'Velthra stands in the hollow');
  assert.ok(V.ring.r < V.hall.r, 'the ground she keeps to is inside the hollow');
});

test('Thornlings guard the tunnel and Velthra waits in the hollow, in solo play and on World 1', () => {
  assert.ok(V.guards.length >= 12);
  for (const [x, z] of V.guards) assert.ok(walkable(x, z), `a thornling post at ${x},${z} is on open ground`);
  const den = src('../src/world/velthraDen.js');
  assert.match(den, /V\.guards\.map\(\(\[x, z\]\) => \(\{ type: 'thornling', x, z, delay: 30 \}\)\)/);
  assert.match(den, /\{ type: 'velthra', x: V\.nest\.x, z: V\.nest\.z, delay: 120 \}/);
  const list = createMonsters();
  const pack = list.filter((m) => m.type === 'thornling');
  const boss = list.filter((m) => m.type === 'velthra');
  assert.equal(pack.length, V.guards.length);
  assert.equal(boss.length, 1);
  for (const m of [...pack, ...boss]) {
    assert.ok(inVelthraDen(m.x, m.z), `${m.id} is inside the hollow`);
    assert.equal(m.y, V.floor);
    assert.equal(m.zone, 'cave');
  }
  assert.equal(STATS.velthra.hp, MONSTER_STATS.velthra.hp, 'World 1 uses the solo health');
  assert.equal(STATS.thornling.hp, MONSTER_STATS.thornling.hp);
  assert.equal(monsterLevel('velthra'), STATS.velthra.level);
  assert.equal(monsterLevel('thornling'), STATS.thornling.level);
  for (const other of ['volcanum', 'yetiking', 'grandiose', 'varkarn']) assert.ok(STATS.velthra.hp > STATS[other].hp, `tougher than ${other}`);
  assert.ok(STATS.velthra.level > STATS.varkarn.level);
  assert.ok(MONSTERS.some((m) => m.id === 'velthra') && MONSTERS.some((m) => m.id === 'thornling'));
  assert.match(src('../server/combat-loot.js'), /const HEAVY = new Set\(\[[^\]]*'velthra', 'thornling'/);
});

test("Velthra's attacks are marked on the ground, hit everyone in their area, and she has six of them", () => {
  assert.deepEqual(Object.keys(VELTHRA_SKILLS).sort(), ['bloom', 'flurry', 'impale', 'leap', 'pollen', 'thorns']);
  for (const k of Object.keys(VELTHRA_SKILLS)) assert.ok(VELTHRA_STATES.has(k) && VELTHRA_STATES.has(`${k}wind`));
  for (const s of VELTHRA_STATES) assert.match(s, /^[a-z][a-z0-9_]{0,23}$/, 'a state the World 1 protocol carries');
  // Flurry, impale, thorns and pollen are bands ahead of her; the bloom is a ring round her; the leap lands ahead.
  assert.equal(velthraSkillHits('flurry', 0, 0, 0, 0, 4), true);
  assert.equal(velthraSkillHits('flurry', 0, 0, 0, 0, -4), false, 'not behind');
  assert.equal(velthraSkillHits('impale', 0, 0, 0, 0, 11), true);
  assert.equal(velthraSkillHits('impale', 0, 0, 0, 3, 6), false, 'a narrow line');
  assert.equal(velthraSkillHits('thorns', 0, 0, Math.PI / 2, 18, 0), true, 'the line turns with her');
  assert.equal(velthraSkillHits('pollen', 0, 0, 0, 3.5, 6), true, 'a wide band');
  assert.equal(velthraSkillHits('bloom', 0, 0, 0, -8, 0), true);
  assert.equal(velthraSkillHits('bloom', 0, 0, 0, 0, 12), false);
  assert.equal(velthraSkillHits('leap', 0, 0, 0, 0, VELTHRA_SKILLS.leap.lunge), true, 'where she lands');
  assert.equal(velthraSkillHits('leap', 0, 0, 0, 0, 0), false, 'not where she took off');
  // A leap never carries her out of her ring.
  for (let i = 0; i < 16; i++) {
    const yaw = (i / 16) * Math.PI * 2;
    const at = velthraLeapTo(V.ring.x + Math.sin(yaw) * 15, V.ring.z + Math.cos(yaw) * 15, yaw, V.ring);
    assert.ok(Math.hypot(at.x - V.ring.x, at.z - V.ring.z) <= V.ring.r - 2 + 1e-6);
  }
  assert.ok(VELTHRA_LUNGE.impale > 0 && VELTHRA_LUNGE.leap > 0);
  // The bloom only once she rages; the leap and thorns only at a hunter some way off.
  for (let i = 0; i < 40; i++) {
    assert.notEqual(pickVelthraSkill(5, i / 40, null, false), 'bloom');
    assert.notEqual(pickVelthraSkill(3, i / 40, null, true), 'leap');
  }
  assert.ok(Array.from({ length: 40 }, (_, i) => pickVelthraSkill(5, i / 40, null, true)).includes('bloom'));
  assert.equal(pickVelthraSkill(40, 0.5, null), null, 'nothing reaches across the hollow');
  assert.ok(VELTHRA_RAGE > 1);
  assert.equal(serverAnimState('velthra', 'impalewind'), 'impalewind');
  assert.equal(serverAnimState('velthra', 'bloom'), 'bloom');
  assert.equal(serverAnimState('velthra', 'windup'), 'flurrywind');
  assert.equal(serverAnimState('thornling', 'windup'), 'bitewind');
});

test('World 1: Velthra winds up, strikes every hunter in the area, lunges, and keeps to her ring', () => {
  const server = src('../server/world.js');
  assert.match(server, /if \(monster\.type === 'velthra'\) \{\s*this\.tickVelthra\(/);
  const hurt = [];
  const world = Object.create(MmoWorld.prototype);
  world.players = new Map([
    ['a', { id: 'a', x: V.nest.x, y: V.floor, z: V.nest.z + 5, hp: 100 }],
    ['b', { id: 'b', x: V.nest.x + 0.8, y: V.floor, z: V.nest.z + 9, hp: 100 }],
    ['c', { id: 'c', x: V.nest.x + 20, y: V.floor, z: V.nest.z, hp: 100 }],
  ]);
  world.hurtByMonster = (monster, p, dmg) => hurt.push([p.id, dmg]);
  const m = { type: 'velthra', x: V.nest.x, z: V.nest.z, y: V.floor, homeX: V.nest.x, homeZ: V.nest.z, hp: 5000, maxHp: 5400, state: 'impalewind', attackAt: 900, skillYaw: 0, yaw: 0, lastHurtAt: 1000 };
  const target = world.players.get('a');
  world.tickVelthra(m, target, 5, 0, 5, 0.1, 1000);
  assert.equal(m.state, 'impale');
  assert.deepEqual(hurt.map((h) => h[0]).sort(), ['a', 'b'], 'both hunters in the line, not the one across the hollow');
  assert.equal(hurt[0][1], VELTHRA_SKILLS.impale.dmg);
  assert.ok(m.z > V.nest.z + 1, 'the impale carries her forward');
  // The leap is judged where she lands, and carries her there, never out of her ring.
  hurt.length = 0;
  m.x = V.nest.x;
  m.z = V.nest.z + 12;
  m.state = 'leapwind';
  m.attackAt = 900;
  const land = velthraLeapTo(m.x, m.z, 0, V.ring);
  world.players.get('a').z = land.z;
  world.players.get('b').z = m.z;
  world.tickVelthra(m, target, 5, 0, 5, 0.1, 1000);
  assert.equal(m.state, 'leap');
  assert.deepEqual(hurt.map((h) => h[0]), ['a'], 'only the hunter where she lands');
  assert.ok(Math.hypot(m.x - V.ring.x, m.z - V.ring.z) <= V.ring.r, 'inside the ring');
  // A hunter outside the ring is not walked to.
  m.state = 'chase';
  m.recoverAt = 0;
  m.x = V.ring.x;
  m.z = V.ring.z + V.ring.r - 2.5;
  const before = m.z;
  world.tickVelthra(m, { x: m.x, z: V.ring.z + V.ring.r + 30, hp: 100 }, 32.5, 0, 32.5, 0.5, 5000);
  assert.ok(Math.hypot(m.x - V.nest.x, m.z - V.nest.z) <= V.ring.r, 'still inside the ring');
  assert.ok(m.z <= before + 0.01);
});

test('the gate stands under the great elm in Elmstead Wood and the jump is accepted both ways', () => {
  const g = V.outer.gate;
  // The gate stands out in Casindora's wilds, on its own level pad.
  const site = gateSite('briarheart');
  assert.equal(g.x, site.x);
  assert.equal(g.z, site.z);
  for (const [dx, dz] of [[0, 0], [-10, -10], [10, 10], [-10, 10], [10, -10]]) {
    assert.ok(Math.abs(casHeightAt(site.pad.u * 144 + dx, site.pad.v * 144 + dz) - site.y) < 0.05, `level ground at ${dx},${dz}`);
  }
  assert.ok(Math.hypot(V.outer.landing.x - g.x, V.outer.landing.z - g.z) < 4, 'the landing is just in front of the gate');
  assert.equal(throughGate(g, V.outer.landing), false, 'a hunter who lands there is not pulled straight back in');
  assert.equal(throughGate(g, { x: g.x - Math.sin(g.yaw) * 0.5, z: g.z - Math.cos(g.yaw) * 0.5 }), true, 'walking into it from the clearing enters');
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'velthra-in' && l.x === V.spawn.x && l.z === V.spawn.z));
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'velthra-out' && l.x === V.outer.landing.x && l.z === V.outer.landing.z));
  const w = src('../src/world/world.js');
  assert.match(w, /placeRuneGate\(this, \{ name: 'briarheart-gate', x: g\.x, z: g\.z, yaw: g\.yaw \}\)/);
  assert.match(w, /this\.velthraDen = onEntry\(this, DEN_CARDS\.velthra, buildVelthraDen\);/);
  assert.match(src('../src/ui/hud.js'), /cave\.kind === 'velthra'/);
});

test('Velthra and the Thornlings drop what the Briarheart gear is made of', () => {
  for (const type of ['velthra', 'thornling']) {
    assert.ok(DROPS[type]?.length, `${type} has drops`);
    for (const d of dropsOf(type)) assert.ok(MATERIALS[d.id] || d.id === 'bones' || d.id === 'gold', d.id);
  }
});

test('the quest line sends a hunter who has beaten Varkarn down under the elm', () => {
  const q = questById('briarheart');
  assert.ok(q);
  assert.deepEqual(q.requires, ['ironhide']);
  assert.equal(q.minLevel, V.level);
  assert.ok(q.steps.some((s) => s.kind === 'visit' && s.spot === 'briarhearthollow'));
  assert.ok(q.steps.some((s) => s.kind === 'kill' && s.types?.includes('thornling')));
  assert.ok(q.steps.some((s) => s.kind === 'kill' && s.types?.includes('velthra')));
  assert.match(src('../src/data/questPlaces.js'), /\['briarhearthollow', VELTHRA_DEN, /);
  assert.ok(QUESTS.indexOf(q) > QUESTS.findIndex((x) => x.id === 'ironhide'));
});
