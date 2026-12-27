import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { SOBEKAR_DEN as V, inSobekarDen } from '../src/data/sobekarDen.js';
import { SOBEKAR_SKILLS, SOBEKAR_STATES, SOBEKAR_RAGE, SOBEKAR_LUNGE, pickSobekarSkill, sobekarSkillHits } from '../src/data/sobekar.js';
import { planSobekarDen } from '../src/world/sobekarDen.js';
import { DEN_LANDINGS } from '../src/data/portals.js';
import { throughGate } from '../src/world/cave.js';
import { inBudgeNest } from '../src/data/budgeNest.js';
import { inTideDen } from '../src/data/tideDen.js';
import { inFishingCharter } from '../src/data/fishingCharter.js';
import { inVarkarnDen } from '../src/data/varkarnDen.js';
import { inVelthraDen } from '../src/data/velthraDen.js';
import { inMorrowDen } from '../src/data/morrowgauntDen.js';
import { inBellwardenDen } from '../src/data/bellwardenDen.js';
import { inGrimthreshDen } from '../src/data/grimthreshDen.js';
import { inIceDen } from '../src/data/iceDen.js';
import { inVolcanoDen } from '../src/data/volcanoDen.js';
import { MONSTER_STATS } from '../src/entities/monsters.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { sobekarThink, sobekarState } from '../src/entities/sobekarAI.js';
import { DUR as RAPTOR_DUR } from '../src/entities/sickleRaptorAI.js';
import { questById } from '../src/data/quests.js';
import { QUEST_PLACES } from '../src/data/questPlaces.js';
import { STATS, createMonsters, zoneAt } from '../server/content.js';
import { World as MmoWorld } from '../server/world.js';

/** The Primeval Basin: Sobekar, the River King, behind the monster gate by the Tyrant Rex in the Southmead jungle. */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const plan = planSobekarDen();
const cell = (x, z) => Math.floor(z - V.oz) * V.w + Math.floor(x - V.ox);
const walkable = (x, z) => inSobekarDen(x, z) && plan.open[cell(x, z)] === 1;

test('a hunter can walk from the entry gate, down the gorge, to Sobekar in the flooded basin', () => {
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
  assert.ok(found, 'the gorge connects the gate to the basin');
  assert.ok(walkable(V.spawn.x, V.spawn.z) && walkable(V.nest.x, V.nest.z));
  assert.ok(walkable(V.gate.x, V.gate.z - 0.5), 'the exit gate stands on open ground');
  // His ring is open ground almost everywhere, so his attacks land where a hunter can stand.
  let open = 0;
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    for (const r of [4, 10, 16, V.ring.r - 2]) open += walkable(V.ring.x + Math.cos(a) * r, V.ring.z + Math.sin(a) * r) ? 1 : 0;
  }
  assert.ok(open >= 236, `${open} of 256 ring samples are open`);
  // The nesting grounds are wide enough for a pack to spread out on.
  for (const [hx, hz, hr] of V.hollows) {
    let n = 0;
    for (let i = 0; i < 32; i++) n += walkable(V.ox + hx + Math.cos(i) * (hr - 2), V.oz + hz + Math.sin(i) * (hr - 2)) ? 1 : 0;
    assert.ok(n >= 28, `nesting ground at ${hx},${hz}: ${n} of 32 open`);
  }
});

test('the basin is a map of its own, clear of every other den, walled all round and flooded', () => {
  for (const [x, z] of [[V.ox, V.oz], [V.ox + V.w - 1, V.oz + V.d - 1], [V.nest.x, V.nest.z]]) {
    for (const inOther of [inBudgeNest, inTideDen, inFishingCharter, inVarkarnDen, inVelthraDen, inMorrowDen, inBellwardenDen, inGrimthreshDen, inIceDen, inVolcanoDen]) assert.ok(!inOther(x, z), `${inOther.name} at ${x},${z}`);
    assert.equal(zoneAt(x, z), 'cave');
  }
  for (let x = 0; x < V.w; x++) assert.equal(plan.open[x], 0, 'the far wall is closed');
  for (let z = 0; z < V.d - 12; z++) {
    assert.equal(plan.open[z * V.w], 0);
    assert.equal(plan.open[z * V.w + V.w - 1], 0);
  }
  for (const [px, pz] of V.posts) assert.equal(plan.open[pz * V.w + px], 0, 'a great fossil rib stands in the basin');
  assert.ok(plan.hall[cell(V.nest.x, V.nest.z)], 'Sobekar lies in the basin');
  assert.ok(plan.wet[cell(V.nest.x, V.nest.z)], 'and the basin is under water');
  assert.ok(!plan.wet[cell(V.spawn.x, V.spawn.z)], 'the gorge is dry');
  assert.ok(!walkable(V.pool.x, V.pool.z), 'the deep pool under the falls cannot be walked into');
  assert.ok(V.ring.r < V.hall.r, 'the ground he keeps to is inside the basin');
});

test('Sickleclaw Raptors guard the gorge and Sobekar waits in the basin, in solo play and on World 1', () => {
  assert.equal(V.guards.length, 15);
  for (const [x, z] of V.guards) assert.ok(walkable(x, z), `a raptor post at ${x},${z} is on open ground`);
  const den = src('../src/world/sobekarDen.js');
  assert.match(den, /V\.guards\.map\(\(\[x, z\]\) => \(\{ type: 'sickleraptor', x, z, delay: 30 \}\)\)/);
  assert.match(den, /\{ type: 'sobekar', x: V\.nest\.x, z: V\.nest\.z, delay: 120 \}/);
  const list = createMonsters();
  const pack = list.filter((m) => m.type === 'sickleraptor');
  const boss = list.filter((m) => m.type === 'sobekar');
  assert.equal(pack.length, V.guards.length);
  assert.equal(boss.length, 1);
  for (const m of [...pack, ...boss]) {
    assert.ok(inSobekarDen(m.x, m.z), `${m.id} is inside the basin`);
    assert.equal(m.y, V.floor);
    assert.equal(m.zone, 'cave');
  }
  // The levels the gate was asked for: the River King 120, his raptors 55.
  assert.equal(STATS.sobekar.level, 120);
  assert.equal(STATS.sickleraptor.level, 55);
  for (const type of ['sobekar', 'sickleraptor']) {
    for (const k of ['hp', 'dmg', 'speed']) assert.equal(STATS[type][k], MONSTER_STATS[type][k], `World 1 uses the solo ${k} of ${type}`);
  }
  assert.ok(STATS.sobekar.hp > STATS.trex.hp, 'a gate boss is a longer fight than the Rex outside');
  assert.ok(STATS.sobekar.level < STATS.trex.level);
  assert.match(src('../server/combat-loot.js'), /const HEAVY = new Set\(\[[^\]]*'sobekar', 'sickleraptor'/);
});

test("Sobekar's attacks are marked on the ground, hit everyone in their area, and he has seven of them", () => {
  assert.deepEqual(Object.keys(SOBEKAR_SKILLS).sort(), ['quake', 'rake', 'roar', 'rush', 'snap', 'tail', 'torrent']);
  for (const k of Object.keys(SOBEKAR_SKILLS)) assert.ok(SOBEKAR_STATES.has(k) && SOBEKAR_STATES.has(`${k}wind`));
  for (const s of SOBEKAR_STATES) assert.match(s, /^[a-z][a-z0-9_]{0,23}$/, 'a state the World 1 protocol carries');
  for (const s of Object.values(SOBEKAR_SKILLS)) assert.ok(['circle', 'line', 'ring'].includes(s.shape), 'a shape the ground marker can draw');
  // The tail and the roar go all the way round him.
  assert.equal(sobekarSkillHits('tail', 0, 0, 0, 0, -6), true, 'behind him too');
  assert.equal(sobekarSkillHits('tail', 0, 0, 0, 0, 10), false);
  assert.equal(sobekarSkillHits('roar', 0, 0, 0, 10, 0), true);
  // The snap, the rush and the torrent are lanes ahead of him, the rake a wide band; all turn with him.
  assert.equal(sobekarSkillHits('snap', 0, 0, 0, 0, 9), true);
  assert.equal(sobekarSkillHits('snap', 0, 0, 0, 3, 6), false, 'a narrow line');
  assert.equal(sobekarSkillHits('torrent', 0, 0, Math.PI / 2, 22, 0), true, 'the lane turns with him');
  assert.equal(sobekarSkillHits('torrent', 0, 0, 0, 0, -6), false, 'not behind');
  assert.equal(sobekarSkillHits('rake', 0, 0, 0, 4, 5), true, 'a wide band');
  assert.equal(sobekarSkillHits('rush', 0, 0, 0, 0, 18), true);
  // The quake runs out in a ring: right under his chest is safe.
  assert.equal(sobekarSkillHits('quake', 0, 0, 0, 0, 9), true);
  assert.equal(sobekarSkillHits('quake', 0, 0, 0, 0, 2), false, 'safe inside the ring');
  assert.equal(sobekarSkillHits('quake', 0, 0, 0, 0, 15), false, 'safe outside it');
  assert.ok(SOBEKAR_SKILLS.torrent.slow > 0, 'the torrent slows you');
  assert.ok(SOBEKAR_LUNGE.snap > 0 && SOBEKAR_LUNGE.rush > SOBEKAR_LUNGE.snap);
  // The roar only once he rages; the rush and the torrent only at a hunter some way off.
  for (let i = 0; i < 40; i++) {
    assert.notEqual(pickSobekarSkill(5, i / 40, null, false), 'roar');
    assert.notEqual(pickSobekarSkill(3, i / 40, null, true), 'rush');
    assert.notEqual(pickSobekarSkill(3, i / 40, null, true), 'torrent');
  }
  assert.ok(Array.from({ length: 40 }, (_, i) => pickSobekarSkill(5, i / 40, null, true)).includes('roar'));
  const far = new Set(Array.from({ length: 40 }, (_, i) => pickSobekarSkill(15, i / 40, null, false)));
  assert.ok(far.has('rush') && far.has('torrent'), 'a hunter who stands off is charged and drenched');
  assert.equal(pickSobekarSkill(40, 0.5, null), null, 'nothing reaches across the basin');
  assert.notEqual(pickSobekarSkill(5, 0, 'snap', false), 'snap', 'never the same attack twice running');
  assert.ok(SOBEKAR_RAGE > 1);
  assert.equal(serverAnimState('sobekar', 'torrentwind'), 'torrentwind');
  assert.equal(serverAnimState('sobekar', 'roar'), 'roar');
  assert.equal(serverAnimState('sobekar', 'windup'), 'snapwind');
  assert.equal(serverAnimState('sickleraptor', 'windup'), 'pouncewind');
  assert.equal(serverAnimState('sickleraptor', 'attack'), 'pounce');
  assert.ok(RAPTOR_DUR.pouncewind > 0.3, 'the pounce can be seen coming');
});

test('World 1: Sobekar winds up, strikes every hunter in the area, lunges with the rush, and keeps to his ring', () => {
  const server = src('../server/world.js');
  assert.match(server, /if \(monster\.type === 'sobekar'\) \{\s*this\.tickSobekar\(/);
  const hurt = [];
  const world = Object.create(MmoWorld.prototype);
  world.players = new Map([
    ['a', { id: 'a', x: V.nest.x, y: V.floor, z: V.nest.z + 8, hp: 100 }],
    ['b', { id: 'b', x: V.nest.x + 0.8, y: V.floor, z: V.nest.z + 16, hp: 100 }],
    ['c', { id: 'c', x: V.nest.x + 20, y: V.floor, z: V.nest.z, hp: 100 }],
  ]);
  world.hurtByMonster = (monster, p, dmg) => hurt.push([p.id, dmg]);
  const m = { type: 'sobekar', x: V.nest.x, z: V.nest.z, y: V.floor, homeX: V.nest.x, homeZ: V.nest.z, hp: 2500, maxHp: 2800, state: 'rushwind', attackAt: 900, skillYaw: 0, yaw: 0, lastHurtAt: 1000 };
  const target = world.players.get('a');
  world.tickSobekar(m, target, 8, 0, 8, 0.1, 1000);
  assert.equal(m.state, 'rush');
  assert.deepEqual(hurt.map((h) => h[0]).sort(), ['a', 'b'], 'both hunters in the lane, not the one across the basin');
  assert.equal(hurt[0][1], SOBEKAR_SKILLS.rush.dmg);
  assert.ok(m.z > V.nest.z + 6, 'the rush carries him down the lane');
  assert.ok(Math.hypot(m.x - V.ring.x, m.z - V.ring.z) <= V.ring.r, 'but never out of his ring');
  // The tail catches everyone close all the way round, behind him too.
  hurt.length = 0;
  m.x = V.nest.x;
  m.z = V.nest.z;
  m.state = 'tailwind';
  m.attackAt = 900;
  world.players.get('a').z = V.nest.z - 5;
  world.players.get('b').z = V.nest.z + 14;
  world.tickSobekar(m, target, 5, 0, -5, 0.1, 1000);
  assert.deepEqual(hurt.map((h) => h[0]), ['a'], 'only the hunter inside the sweep');
  // Enraged, he may roar; calm, never.
  const calm = { ...m, state: 'chase', recoverAt: 0, attackAt: 0, hp: 2500 };
  const picks = new Set();
  for (let i = 0; i < 80; i++) {
    const c = { ...calm };
    world.tickSobekar(c, { x: c.x, z: c.z + 5, hp: 100 }, 5, 0, 5, 0.1, 2000 + i);
    picks.add(c.state);
  }
  assert.ok(!picks.has('roarwind'), 'no roar above half health');
  // A hunter outside the ring is not walked to.
  m.state = 'chase';
  m.recoverAt = 0;
  m.x = V.ring.x;
  m.z = V.ring.z + V.ring.r - 2.5;
  const before = m.z;
  world.tickSobekar(m, { x: m.x, z: V.ring.z + V.ring.r + 30, hp: 100 }, 32.5, 0, 32.5, 0.5, 5000);
  assert.ok(Math.hypot(m.x - V.nest.x, m.z - V.nest.z) <= V.ring.r, 'still inside the ring');
  assert.ok(m.z <= before + 0.01);
});

test('solo, Sobekar marks an attack, lands it on the hunter and rests; a World 1 strike shoves the local hunter', () => {
  const warns = [];
  const hurts = [];
  const quiet = new Proxy({}, { get: () => () => ({}) });
  const g = { audio: quiet, fx: quiet, vfx: quiet, shake() {}, punch() {}, world: { heightAt: () => V.floor }, hud: quiet, screenOf: () => [0, 0] };
  const P = { pos: { x: V.nest.x, y: V.floor, z: V.nest.z + 5 }, dead: false, hurt: (dmg) => { hurts.push(dmg); return true; }, knock: { set(x, y, z) { this.v = [x, y, z]; } }, game: g };
  g.player = P;
  const m = { type: 'sobekar', x: V.nest.x, z: V.nest.z, y: V.floor, yaw: 0, state: 'chase', t: 0, hp: 2800, maxHp: 2800, home: { x: V.nest.x, z: V.nest.z }, def: MONSTER_STATS.sobekar, skillCd: 0, game: g, warn: (...a) => warns.push(a), clearWarn() {} };
  const ctx = () => ({ g, P, dist: Math.hypot(P.pos.x - m.x, P.pos.z - m.z), sees: true, toP: Math.atan2(P.pos.x - m.x, P.pos.z - m.z) });
  sobekarThink(m, 0.016, ctx());
  assert.match(m.state, /wind$/, 'he winds up');
  assert.equal(warns.length, 1, 'and the attack is marked on the ground');
  const skill = m.state.slice(0, -4);
  // The hunter stands where every close attack reaches (snap, rake and tail at 5; the quake's ring starts at 4.2).
  m.t = SOBEKAR_SKILLS[skill].wind + 0.01;
  sobekarThink(m, 0.016, ctx());
  assert.equal(m.state, skill);
  assert.deepEqual(hurts, [SOBEKAR_SKILLS[skill].dmg]);
  m.t = SOBEKAR_SKILLS[skill].strike + 0.01;
  sobekarThink(m, 0.016, ctx());
  assert.equal(m.state, 'recover');
  // World 1: the server says the torrent landed; the hunter standing down the lane is thrown along it and slowed.
  const w = { ...m, state: 'idle', windAt: null };
  P.pos.z = V.nest.z + 15;
  sobekarState(w, 'torrentwind');
  sobekarState(w, 'torrent');
  assert.ok(P.knock.v[2] > 0, 'thrown down the lane');
  assert.ok(P.chillT > 0, 'and slowed');
});

test('the gate stands by the Tyrant Rex in the Southmead jungle and the jump is accepted both ways', () => {
  const g = V.outer.gate;
  assert.ok(Math.hypot(V.outer.landing.x - g.x, V.outer.landing.z - g.z) < 4, 'the landing is just in front of the gate');
  assert.equal(throughGate(g, V.outer.landing), false, 'a hunter who lands there is not pulled straight back in');
  assert.equal(throughGate(g, { x: g.x - Math.sin(g.yaw) * 0.5, z: g.z - Math.cos(g.yaw) * 0.5 }), true, 'walking into it enters');
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'basin-in' && l.x === V.spawn.x && l.z === V.spawn.z));
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'basin-out' && l.x === V.outer.landing.x && l.z === V.outer.landing.z));
  // The Rex's post on World 1: the gate is a short walk from it, out in the open world (not in any den).
  const rex = createMonsters().find((m) => m.type === 'trex');
  assert.ok(rex, 'the Tyrant Rex is on World 1');
  const d = Math.hypot(rex.x - g.x, rex.z - g.z);
  assert.ok(d > 8 && d < 30, `the gate is ${d.toFixed(1)} from the Rex's post`);
  assert.notEqual(zoneAt(g.x, g.z), 'cave');
  assert.match(src('../src/world/sobekarDen.js'), /placeRuneGate\(world, \{ name: 'basin-gate', x: g\.x, z: g\.z, yaw: g\.yaw \}\)/);
  const w = src('../src/world/world.js');
  assert.match(w, /this\.sobekarDen = onEntry\(this, DEN_CARDS\.sobekar, buildSobekarDen\);/);
  assert.match(w, /this\.placeBasinGate\(\);/);
  assert.match(src('../src/ui/hud.js'), /cave\.kind === 'sobekar'/);
});

test('the rib arches over the gorge fade when the hunter walks under them', () => {
  const den = src('../src/world/sobekarDen.js');
  assert.match(den, /update\(dt, at = null, game = null\) \{\n {6}if \(!group\.visible\) return;\n {6}if \(at\) for \(const a of archGroups\) a\.visible = Math\.hypot\(a\.position\.x - at\.x, a\.position\.z - at\.z\) > 9;/);
});

test('the quest line sends a hunter through the gate, past the raptors, to the River King', () => {
  const q = questById('primevalbasin');
  assert.ok(q);
  assert.equal(q.line, 'gate');
  assert.ok(q.minLevel >= V.level, 'not offered before the basin can be survived');
  const kinds = q.steps.map((s) => s.kind);
  assert.deepEqual(kinds, ['talk', 'visit', 'kill', 'kill', 'talk']);
  assert.deepEqual(q.steps[2].types, ['sickleraptor']);
  assert.deepEqual(q.steps[3].types, ['sobekar']);
  const spot = QUEST_PLACES[q.steps[1].spot];
  assert.ok(spot, 'the visit step names a real place');
  assert.ok(inSobekarDen(spot.x, spot.z), 'and it is inside the basin');
});
