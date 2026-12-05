import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { GRIMTHRESH_DEN as V, inGrimthreshDen } from '../src/data/grimthreshDen.js';
import { GRIMTHRESH_SKILLS, GRIMTHRESH_STATES, GRIMTHRESH_RAGE, GRIMTHRESH_LUNGE, pickGrimthreshSkill, grimthreshBaleAt, grimthreshSkillHits } from '../src/data/grimthresh.js';
import { planGrimthreshDen } from '../src/world/grimthreshDen.js';
import { DEN_LANDINGS } from '../src/data/portals.js';
import { throughGate } from '../src/world/cave.js';
import { inBudgeNest } from '../src/data/budgeNest.js';
import { inTideDen } from '../src/data/tideDen.js';
import { inFishingCharter } from '../src/data/fishingCharter.js';
import { inVarkarnDen } from '../src/data/varkarnDen.js';
import { inVelthraDen } from '../src/data/velthraDen.js';
import { inMorrowDen } from '../src/data/morrowgauntDen.js';
import { inBellwardenDen } from '../src/data/bellwardenDen.js';
import { inIceDen } from '../src/data/iceDen.js';
import { inVolcanoDen } from '../src/data/volcanoDen.js';
import { FALENSTINE } from '../src/data/falenstine.js';
import { REGION, REGION_TILES, YARDS } from '../src/data/falenstineCountry.js';
import { MONSTERS, DROPS, MATERIALS, dropsOf } from '../src/data/catalog.js';
import { monsterLevel } from '../src/data/combatStats.js';
import { MONSTER_STATS } from '../src/entities/monsters.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { QUESTS, questById } from '../src/data/quests.js';
import { STATS, createMonsters, zoneAt } from '../server/content.js';
import { World as MmoWorld } from '../server/world.js';

/** The Last Sheaf: Grimthresh, the Wicker Harvester, under the burned tithe barn in Hollin Fields. */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const plan = planGrimthreshDen();
const cell = (x, z) => Math.floor(z - V.oz) * V.w + Math.floor(x - V.ox);
const walkable = (x, z) => inGrimthreshDen(x, z) && plan.open[cell(x, z)] === 1;

test('a hunter can walk from the entry gate, down the cellars, to Grimthresh in the harvest hall', () => {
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
  assert.ok(found, 'the way down connects the gate to the hall');
  assert.ok(walkable(V.spawn.x, V.spawn.z) && walkable(V.nest.x, V.nest.z));
  assert.ok(walkable(V.gate.x, V.gate.z - 0.5), 'the exit gate stands on open ground');
  // His ring is open ground almost everywhere, so his reaps, slams and rings land where a hunter can stand.
  let open = 0;
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    for (const r of [4, 10, 16, V.ring.r - 2]) open += walkable(V.ring.x + Math.cos(a) * r, V.ring.z + Math.sin(a) * r) ? 1 : 0;
  }
  assert.ok(open >= 240, `${open} of 256 ring samples are open`);
  // The threshing floors are wide enough for a pack to spread out on.
  for (const [hx, hz, hr] of V.hollows) {
    let n = 0;
    for (let i = 0; i < 32; i++) n += walkable(V.ox + hx + Math.cos(i) * (hr - 2), V.oz + hz + Math.sin(i) * (hr - 2)) ? 1 : 0;
    assert.ok(n >= 28, `threshing floor at ${hx},${hz}: ${n} of 32 open`);
  }
});

test('the cellars are a map of their own, clear of every other den, and walled all round', () => {
  for (const [x, z] of [[V.ox, V.oz], [V.ox + V.w - 1, V.oz + V.d - 1], [V.nest.x, V.nest.z]]) {
    for (const inOther of [inBudgeNest, inTideDen, inFishingCharter, inVarkarnDen, inVelthraDen, inMorrowDen, inBellwardenDen, inIceDen, inVolcanoDen]) assert.ok(!inOther(x, z), `${inOther.name} at ${x},${z}`);
    assert.equal(zoneAt(x, z), 'cave');
  }
  for (let x = 0; x < V.w; x++) assert.equal(plan.open[x], 0, 'the far wall is closed');
  for (let z = 0; z < V.d - 12; z++) {
    assert.equal(plan.open[z * V.w], 0);
    assert.equal(plan.open[z * V.w + V.w - 1], 0);
  }
  for (const [px, pz] of V.posts) assert.equal(plan.open[pz * V.w + px], 0, 'a charred post holds up the barn floor');
  assert.ok(plan.hall[cell(V.nest.x, V.nest.z)], 'Grimthresh stands in the hall');
  assert.ok(V.ring.r < V.hall.r, 'the ground he keeps to is inside the hall');
});

test('Strawlings guard the threshing floors and Grimthresh waits in the hall, in solo play and on World 1', () => {
  assert.ok(V.guards.length >= 12);
  for (const [x, z] of V.guards) assert.ok(walkable(x, z), `a strawling post at ${x},${z} is on open ground`);
  const den = src('../src/world/grimthreshDen.js');
  assert.match(den, /V\.guards\.map\(\(\[x, z\]\) => \(\{ type: 'strawling', x, z, delay: 30 \}\)\)/);
  assert.match(den, /\{ type: 'grimthresh', x: V\.nest\.x, z: V\.nest\.z, delay: 120 \}/);
  const list = createMonsters();
  const pack = list.filter((m) => m.type === 'strawling');
  const boss = list.filter((m) => m.type === 'grimthresh');
  assert.equal(pack.length, V.guards.length);
  assert.equal(boss.length, 1);
  for (const m of [...pack, ...boss]) {
    assert.ok(inGrimthreshDen(m.x, m.z), `${m.id} is inside the cellars`);
    assert.equal(m.y, V.floor);
    assert.equal(m.zone, 'cave');
  }
  assert.equal(STATS.grimthresh.hp, 6000);
  assert.equal(STATS.grimthresh.level, 440);
  assert.equal(STATS.grimthresh.dmg, 19);
  assert.equal(STATS.strawling.hp, 720);
  assert.equal(STATS.strawling.level, 210);
  assert.equal(STATS.grimthresh.hp, MONSTER_STATS.grimthresh.hp, 'World 1 uses the solo health');
  assert.equal(STATS.strawling.hp, MONSTER_STATS.strawling.hp);
  assert.equal(monsterLevel('grimthresh'), STATS.grimthresh.level);
  assert.equal(monsterLevel('strawling'), STATS.strawling.level);
  for (const other of ['volcanum', 'yetiking', 'grandiose', 'varkarn', 'velthra']) assert.ok(STATS.grimthresh.hp > STATS[other].hp, `tougher than ${other}`);
  assert.ok(STATS.grimthresh.level > STATS.velthra.level);
  assert.ok(MONSTERS.some((m) => m.id === 'grimthresh') && MONSTERS.some((m) => m.id === 'strawling'));
  assert.match(src('../server/combat-loot.js'), /const HEAVY = new Set\(\[[^\]]*'grimthresh', 'strawling'/);
});

test("Grimthresh's attacks are marked on the ground, hit everyone in their area, and he has seven of them", () => {
  assert.deepEqual(Object.keys(GRIMTHRESH_SKILLS).sort(), ['bale', 'crows', 'flail', 'pyre', 'reap', 'sheaves', 'slam']);
  for (const k of Object.keys(GRIMTHRESH_SKILLS)) assert.ok(GRIMTHRESH_STATES.has(k) && GRIMTHRESH_STATES.has(`${k}wind`));
  for (const s of GRIMTHRESH_STATES) assert.match(s, /^[a-z][a-z0-9_]{0,23}$/, 'a state the World 1 protocol carries');
  // The reap and the pyre go all the way round him.
  assert.equal(grimthreshSkillHits('reap', 0, 0, 0, 0, -6), true, 'behind him too');
  assert.equal(grimthreshSkillHits('reap', 0, 0, 0, 0, 9), false);
  assert.equal(grimthreshSkillHits('pyre', 0, 0, 0, 10, 0), true);
  // The slam and the crows are lanes ahead of him, the flail a wide band; all turn with him.
  assert.equal(grimthreshSkillHits('slam', 0, 0, 0, 0, 12), true);
  assert.equal(grimthreshSkillHits('slam', 0, 0, 0, 3, 6), false, 'a narrow line');
  assert.equal(grimthreshSkillHits('crows', 0, 0, Math.PI / 2, 20, 0), true, 'the lane turns with him');
  assert.equal(grimthreshSkillHits('crows', 0, 0, 0, 0, -6), false, 'not behind');
  assert.equal(grimthreshSkillHits('flail', 0, 0, 0, 4, 5), true, 'a wide band');
  // The bale lands where it is thrown, not at his feet.
  const at = grimthreshBaleAt(0, 0, 0);
  assert.equal(grimthreshSkillHits('bale', 0, 0, 0, at.x, at.z), true);
  assert.equal(grimthreshSkillHits('bale', 0, 0, 0, 0, 1), false);
  // The roots of grain come up in a ring: right at his feet is safe.
  assert.equal(grimthreshSkillHits('sheaves', 0, 0, 0, 0, 9), true);
  assert.equal(grimthreshSkillHits('sheaves', 0, 0, 0, 0, 2), false, 'safe inside the ring');
  assert.equal(grimthreshSkillHits('sheaves', 0, 0, 0, 0, 15), false, 'safe outside it');
  assert.ok(GRIMTHRESH_SKILLS.crows.slow > 0 && GRIMTHRESH_SKILLS.sheaves.slow > 0, 'the crows and the grain slow you');
  assert.ok(GRIMTHRESH_LUNGE.slam > 0);
  // The pyre only once he rages; the crows and the bale only at a hunter some way off.
  for (let i = 0; i < 40; i++) {
    assert.notEqual(pickGrimthreshSkill(5, i / 40, null, false), 'pyre');
    assert.notEqual(pickGrimthreshSkill(3, i / 40, null, true), 'crows');
    assert.notEqual(pickGrimthreshSkill(3, i / 40, null, true), 'bale');
  }
  assert.ok(Array.from({ length: 40 }, (_, i) => pickGrimthreshSkill(5, i / 40, null, true)).includes('pyre'));
  assert.equal(pickGrimthreshSkill(40, 0.5, null), null, 'nothing reaches across the hall');
  assert.ok(GRIMTHRESH_RAGE > 1);
  assert.equal(serverAnimState('grimthresh', 'slamwind'), 'slamwind');
  assert.equal(serverAnimState('grimthresh', 'pyre'), 'pyre');
  assert.equal(serverAnimState('grimthresh', 'windup'), 'reapwind');
  assert.equal(serverAnimState('strawling', 'windup'), 'slashwind');
});

test('World 1: Grimthresh winds up, strikes every hunter in the area, lunges with the slam, and keeps to his ring', () => {
  const server = src('../server/world.js');
  assert.match(server, /if \(monster\.type === 'grimthresh'\) \{\s*this\.tickGrimthresh\(/);
  const hurt = [];
  const world = Object.create(MmoWorld.prototype);
  world.players = new Map([
    ['a', { id: 'a', x: V.nest.x, y: V.floor, z: V.nest.z + 5, hp: 100 }],
    ['b', { id: 'b', x: V.nest.x + 0.8, y: V.floor, z: V.nest.z + 10, hp: 100 }],
    ['c', { id: 'c', x: V.nest.x + 20, y: V.floor, z: V.nest.z, hp: 100 }],
  ]);
  world.hurtByMonster = (monster, p, dmg) => hurt.push([p.id, dmg]);
  const m = { type: 'grimthresh', x: V.nest.x, z: V.nest.z, y: V.floor, homeX: V.nest.x, homeZ: V.nest.z, hp: 5000, maxHp: 6000, state: 'slamwind', attackAt: 900, skillYaw: 0, yaw: 0, lastHurtAt: 1000 };
  const target = world.players.get('a');
  world.tickGrimthresh(m, target, 5, 0, 5, 0.1, 1000);
  assert.equal(m.state, 'slam');
  assert.deepEqual(hurt.map((h) => h[0]).sort(), ['a', 'b'], 'both hunters in the line, not the one across the hall');
  assert.equal(hurt[0][1], GRIMTHRESH_SKILLS.slam.dmg);
  assert.ok(m.z > V.nest.z + 1, 'the slam carries him forward');
  // The reap catches everyone close all the way round, behind him too.
  hurt.length = 0;
  m.x = V.nest.x;
  m.z = V.nest.z;
  m.state = 'reapwind';
  m.attackAt = 900;
  world.players.get('a').z = V.nest.z - 4;
  world.players.get('b').z = V.nest.z + 14;
  world.tickGrimthresh(m, target, 4, 0, -4, 0.1, 1000);
  assert.deepEqual(hurt.map((h) => h[0]), ['a'], 'only the hunter inside the reap');
  // Enraged, he may call the pyre; calm, never.
  const calm = { ...m, state: 'chase', recoverAt: 0, attackAt: 0, hp: 5000 };
  const picks = new Set();
  for (let i = 0; i < 60; i++) {
    const c = { ...calm };
    world.tickGrimthresh(c, { x: c.x, z: c.z + 5, hp: 100 }, 5, 0, 5, 0.1, 2000 + i);
    picks.add(c.state);
  }
  assert.ok(!picks.has('pyrewind'), 'no pyre above half health');
  // A hunter outside the ring is not walked to.
  m.state = 'chase';
  m.recoverAt = 0;
  m.x = V.ring.x;
  m.z = V.ring.z + V.ring.r - 2.5;
  const before = m.z;
  world.tickGrimthresh(m, { x: m.x, z: V.ring.z + V.ring.r + 30, hp: 100 }, 32.5, 0, 32.5, 0.5, 5000);
  assert.ok(Math.hypot(m.x - V.nest.x, m.z - V.nest.z) <= V.ring.r, 'still inside the ring');
  assert.ok(m.z <= before + 0.01);
});

test('the gate stands in the burned tithe barn in Hollin Fields and the jump is accepted both ways', () => {
  const g = V.outer.gate;
  assert.ok(g.x >= FALENSTINE.ox - REGION.offX && g.x < FALENSTINE.ox - REGION.offX + REGION.size, 'inside the Falenstine Marches');
  const tile = REGION.size / REGION.cols;
  const col = Math.floor((g.x - FALENSTINE.ox + REGION.offX) / tile);
  const row = Math.floor((g.z - FALENSTINE.oz + REGION.offZ) / tile);
  assert.equal(REGION_TILES[row][col], 'Hollin Fields');
  assert.equal(V.outer.local.x + FALENSTINE.ox, g.x);
  assert.equal(V.outer.local.z + FALENSTINE.oz, g.z);
  const yard = YARDS.find((y) => y.id === 'sheaf');
  assert.ok(yard, 'a yard is cleared round the barn');
  const [x0, z0, x1, z1] = yard.rect;
  assert.ok(V.outer.local.x > x0 && V.outer.local.x < x1 && V.outer.local.z > z0 && V.outer.local.z < z1, 'the gate stands in its yard');
  assert.ok(Math.hypot(V.outer.landing.x - g.x, V.outer.landing.z - g.z) < 4, 'the landing is just in front of the gate');
  assert.equal(throughGate(g, V.outer.landing), false, 'a hunter who lands there is not pulled straight back in');
  assert.equal(throughGate(g, { x: g.x - Math.sin(g.yaw) * 0.5, z: g.z - Math.cos(g.yaw) * 0.5 }), true, 'walking into it from the lane enters');
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'sheaf-in' && l.x === V.spawn.x && l.z === V.spawn.z));
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'sheaf-out' && l.x === V.outer.landing.x && l.z === V.outer.landing.z));
  assert.match(src('../src/world/grimthreshDen.js'), /placeRuneGate\(world, \{ name: 'sheaf-gate', x: g\.x, z: g\.z, yaw: g\.yaw \}\)/);
  const w = src('../src/world/world.js');
  assert.match(w, /this\.grimthreshDen = buildGrimthreshDen\(this\);/);
  assert.match(w, /this\.placeSheafGate\(\);/);
  assert.match(src('../src/ui/hud.js'), /cave\.kind === 'grimthresh'/);
});

test('the arches over the way down fade when the hunter walks under them', () => {
  const den = src('../src/world/grimthreshDen.js');
  assert.match(den, /update\(dt, at = null\) \{\n {6}if \(!group\.visible\) return;\n {6}if \(at\) for \(const a of archGroups\) a\.visible = Math\.hypot\(a\.position\.x - at\.x, a\.position\.z - at\.z\) > 9;/);
});

test('Grimthresh and the Strawlings drop what the Wickerheart gear is made of', () => {
  for (const type of ['grimthresh', 'strawling']) {
    assert.ok(DROPS[type]?.length, `${type} has drops`);
    for (const d of dropsOf(type)) assert.ok(MATERIALS[d.id] || d.id === 'bones' || d.id === 'gold', d.id);
  }
});

test('the quest line sends a hunter who has beaten Varkarn down under the tithe barn', () => {
  const q = questById('lastsheaf');
  assert.ok(q);
  assert.equal(q.giver, 'Mira');
  assert.deepEqual(q.requires, ['ironhide']);
  assert.equal(q.minLevel, V.level);
  assert.ok(q.steps.some((s) => s.kind === 'visit' && s.spot === 'lastsheaf'));
  assert.ok(q.steps.some((s) => s.kind === 'kill' && s.types?.includes('strawling')));
  assert.ok(q.steps.some((s) => s.kind === 'kill' && s.types?.includes('grimthresh')));
  assert.match(src('../src/data/questPlaces.js'), /\['lastsheaf', GRIMTHRESH_DEN, /);
  assert.ok(QUESTS.indexOf(q) > QUESTS.findIndex((x) => x.id === 'ironhide'));
  const boss = MONSTERS.find((m) => m.id === 'grimthresh');
  assert.ok(boss.habitat.includes('Hollin Fields') && boss.desc.length > 200 && boss.lore.length > 300, 'lore, desc and habitat');
});
