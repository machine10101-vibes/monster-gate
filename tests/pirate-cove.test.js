import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { PIRATE_COVE as V, coveRockAt, inPirateCove, planPirateCove, pirateCoveFloorAt, coveRampY, coveCaveAt, coveCrew, coveGuardId, coveWardDepth, coveWardSide, coveWardStep, WARD_STANDOFF } from '../src/data/pirateCove.js';
import { PIRATE_KING_SKILLS, PIRATE_KING_STATES, PIRATE_KING_RAGE, PIRATE_KING_LUNGE, pickPirateKingSkill, pirateKingSkillHits } from '../src/data/pirateKing.js';
import { DEN_LANDINGS } from '../src/data/portals.js';
import { DROPS, MONSTERS as BESTIARY } from '../src/data/catalog.js';
import { QUEST_PLACES } from '../src/data/questPlaces.js';
import { questById } from '../src/data/quests.js';
import { throughGate } from '../src/world/cave.js';
import { INSTANCE_THEMES } from '../src/world/instanceLife.js';
import { inBudgeNest } from '../src/data/budgeNest.js';
import { inTideDen } from '../src/data/tideDen.js';
import { inFishingCharter } from '../src/data/fishingCharter.js';
import { inVarkarnDen } from '../src/data/varkarnDen.js';
import { inVelthraDen } from '../src/data/velthraDen.js';
import { inMorrowDen } from '../src/data/morrowgauntDen.js';
import { inBellwardenDen } from '../src/data/bellwardenDen.js';
import { inGrimthreshDen } from '../src/data/grimthreshDen.js';
import { inSobekarDen } from '../src/data/sobekarDen.js';
import { inIceDen } from '../src/data/iceDen.js';
import { inVolcanoDen } from '../src/data/volcanoDen.js';
import { MONSTER_STATS, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { think as kingThink, pirateKingState } from '../src/entities/pirateKingAI.js';
import { serverState as pirateServerState } from '../src/entities/pirateAI.js';
import { STATS, createMonsters, zoneAt } from '../server/content.js';
import { FEL_BOLT } from '../src/data/orcWarband.js';
import { World as MmoWorld, denFloorStep } from '../server/world.js';

/** Blacktide Cove: the Pirate King on the deck of his wreck, behind the monster gate under Blacktide Rock. */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const plan = planPirateCove();
const cell = (x, z) => Math.floor(z - V.oz) * V.w + Math.floor(x - V.ox);
const walkable = (x, z) => inPirateCove(x, z) && plan.open[cell(x, z)] === 1;
const CREW = ['corsair', 'gunner', 'drownedpirate', 'firstmate'];

/**
 * Every cell a hunter can walk to from the entry with the wards in `shut` standing: a flood over the open floor in
 * which no step may climb and no step may pass a standing ward.
 */
function reach(shut = []) {
  const start = [Math.floor(V.spawn.x - V.ox), Math.floor(V.spawn.z - V.oz)];
  const seen = new Set([start.join()]);
  const queue = [start];
  while (queue.length) {
    const [x, z] = queue.shift();
    const here = pirateCoveFloorAt(V.ox + x + 0.5, V.oz + z + 0.5);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= V.w || nz >= V.d || !plan.open[nz * V.w + nx] || seen.has(`${nx},${nz}`)) continue;
      if (Math.abs(pirateCoveFloorAt(V.ox + nx + 0.5, V.oz + nz + 0.5) - here) > 0.6) continue;
      if (shut.some((w) => coveWardStep(w, V.ox + x + 0.5, V.oz + z + 0.5, V.ox + nx + 0.5, V.oz + nz + 0.5))) continue;
      seen.add(`${nx},${nz}`);
      queue.push([nx, nz]);
    }
  }
  return { has: (x, z) => seen.has(`${Math.floor(x - V.ox)},${Math.floor(z - V.oz)}`), size: seen.size };
}

test('a hunter can walk from the entry gate, through the three caves and up the ramp, to the Pirate King on his deck', () => {
  const start = [Math.floor(V.spawn.x - V.ox), Math.floor(V.spawn.z - V.oz)];
  const goal = [Math.floor(V.nest.x - V.ox), Math.floor(V.nest.z - V.oz)];
  const seen = new Set([start.join()]);
  const queue = [start];
  let found = false;
  let onRamp = false;
  while (queue.length) {
    const [x, z] = queue.shift();
    if (x === goal[0] && z === goal[1]) { found = true; break; }
    const here = pirateCoveFloorAt(V.ox + x + 0.5, V.oz + z + 0.5);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= V.w || nz >= V.d || !plan.open[nz * V.w + nx] || seen.has(`${nx},${nz}`)) continue;
      // No step is a climb: the deck is reached by the ramp alone.
      const there = pirateCoveFloorAt(V.ox + nx + 0.5, V.oz + nz + 0.5);
      if (Math.abs(there - here) > 0.6) continue;
      if (plan.ramp[nz * V.w + nx]) onRamp = true;
      seen.add(`${nx},${nz}`);
      queue.push([nx, nz]);
    }
  }
  assert.ok(found, 'the tunnel, the beach and the ramp connect the gate to the deck');
  assert.ok(onRamp, 'and the way up is the ramp');
  assert.ok(walkable(V.spawn.x, V.spawn.z) && walkable(V.nest.x, V.nest.z));
  assert.ok(walkable(V.gate.x, V.gate.z - 0.5), 'the exit gate stands on open ground');
  assert.equal(pirateCoveFloorAt(V.spawn.x, V.spawn.z), V.floor);
  assert.equal(pirateCoveFloorAt(V.nest.x, V.nest.z), V.deck.y, 'he stands on the deck, above the water');
  assert.ok(V.deck.y - V.floor >= 2.5, 'well above it');
});

test('the wreck: a level deck with rails all round, a sterncastle behind it and one ramp up', () => {
  const D = V.deck;
  for (let z = D.z0; z < D.z1; z++) {
    for (let x = D.x0; x < D.x1; x++) {
      assert.equal(pirateCoveFloorAt(V.ox + x + 0.5, V.oz + z + 0.5), D.y, `deck at ${x},${z}`);
      assert.equal(plan.deck[z * V.w + x], 1);
    }
    // The rails: nobody steps off the side.
    assert.equal(pirateCoveFloorAt(V.ox + D.x0 - 0.5, V.oz + z + 0.5), null);
    assert.equal(pirateCoveFloorAt(V.ox + D.x1 + 0.5, V.oz + z + 0.5), null);
  }
  for (let z = V.castle.z0; z < V.castle.z1; z++) for (let x = V.castle.x0; x < V.castle.x1; x++) assert.equal(plan.open[z * V.w + x], 0, 'the sterncastle is not walked on');
  // The broken southern edge is closed except where the ramp comes up.
  for (let x = D.x0 - 1; x < D.x1 + 1; x++) {
    const open = pirateCoveFloorAt(V.ox + x + 0.5, V.oz + D.z1 + 0.5) !== null;
    assert.equal(open, x >= V.ramp.x0 && x < V.ramp.x1, `the deck's edge at x ${x}`);
  }
  // The ramp runs from the deck down into the shallows without a step.
  assert.ok(Math.abs(coveRampY(V.ramp.z0) - D.y) < 1e-9);
  assert.ok(Math.abs(coveRampY(V.ramp.z1) - V.shallows) < 1e-9);
  let last = D.y;
  for (let z = V.ramp.z0 + 0.5; z < V.ramp.z1; z += 1) {
    const y = pirateCoveFloorAt(V.ox + (V.ramp.x0 + V.ramp.x1) / 2, V.oz + z);
    assert.ok(y <= last && last - y < 0.5, `the ramp at z ${z}`);
    last = y;
  }
  // His whole ring is deck, with room to spare: the lunges and the walk back never leave it.
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    for (const r of [2, 5, V.ring.r - 2]) assert.equal(pirateCoveFloorAt(V.ring.x + Math.cos(a) * r, V.ring.z + Math.sin(a) * r), D.y);
  }
  assert.deepEqual([V.ring.x, V.ring.z], [V.nest.x, V.nest.z], 'the ring is centred on his post');
  // The server's 4 m height band lets his attacks reach a hunter standing in the water beside the hull.
  assert.ok(D.y - V.shallows < 4);
});

test('the cove is a map of its own, clear of every other den, walled all round, with a flooded grotto', () => {
  for (const [x, z] of [[V.ox, V.oz], [V.ox + V.w - 1, V.oz + V.d - 1], [V.nest.x, V.nest.z]]) {
    for (const inOther of [inBudgeNest, inTideDen, inFishingCharter, inVarkarnDen, inVelthraDen, inMorrowDen, inBellwardenDen, inGrimthreshDen, inSobekarDen, inIceDen, inVolcanoDen]) assert.ok(!inOther(x, z), `${inOther.name} at ${x},${z}`);
    assert.equal(zoneAt(x, z), 'cave');
  }
  for (let x = 0; x < V.w; x++) assert.equal(plan.open[x], 0, 'the far wall is closed');
  for (let z = 0; z < V.d - 14; z++) {
    assert.equal(plan.open[z * V.w], 0);
    assert.equal(plan.open[z * V.w + V.w - 1], 0);
  }
  for (const [px, pz] of V.posts) assert.equal(plan.open[Math.floor(pz) * V.w + Math.floor(px)], 0, 'a sea stack or a piece of the wreck stands there');
  assert.ok(!plan.wet[cell(V.spawn.x, V.spawn.z)], 'the tunnel is dry');
  assert.equal(pirateCoveFloorAt(V.ox + 30.5, V.oz + 40.5), V.shallows, 'the grotto is flooded round the wreck');
  assert.equal(pirateCoveFloorAt(V.ox + 45.5, V.oz + 70.5), V.floor, 'and has a dry beach');
  assert.equal(pirateCoveFloorAt(V.ox - 1, V.oz + 5), null);
  // The same plan on every machine: it is built from whole-number hashes only.
  const data = src('../src/data/pirateCove.js');
  assert.match(data, /Math\.imul\(/);
  assert.doesNotMatch(data, /Math\.random\(/);
});

test('the crew guards the way and the Pirate King waits on his deck, in solo play and on World 1', () => {
  assert.equal(V.guards.length, 25);
  for (const [type, x, z, crew] of V.guards) {
    assert.ok(Number.isInteger(crew) && crew >= 0 && crew <= 4, 'each belongs to a crew, or to none');
    assert.ok(CREW.includes(type), type);
    assert.ok(walkable(x, z), `a ${type} post at ${x},${z} is on open ground`);
    assert.ok(Math.hypot(x - V.spawn.x, z - V.spawn.z) > STATS[type].aggro, 'a hunter is not set upon the moment they arrive');
    assert.ok(Math.hypot(x - V.ring.x, z - V.ring.z) > V.ring.r, 'none of them stands in his ring');
  }
  const den = src('../src/world/pirateCove.js');
  assert.match(den, /V\.guards\.map\(\(\[type, x, z\]\) => \(\{ type, x, z, delay: V\.crewRespawn \}\)\)/);
  assert.match(den, /\{ type: 'pirateking', x: V\.nest\.x, z: V\.nest\.z, delay: 120 \}/);
  const list = createMonsters();
  const crew = list.filter((m) => CREW.includes(m.type));
  const boss = list.filter((m) => m.type === 'pirateking');
  assert.equal(crew.length, V.guards.length);
  assert.equal(boss.length, 1);
  for (const m of [...crew, ...boss]) {
    assert.ok(inPirateCove(m.x, m.z), `${m.id} is inside the cove`);
    assert.equal(m.y, pirateCoveFloorAt(m.x, m.z), `${m.id} stands on the floor`);
    assert.equal(m.zone, 'cave');
  }
  assert.equal(boss[0].y, V.deck.y);
  assert.equal(new Set(list.map((m) => m.id)).size, list.length, 'every monster id is its own');
  assert.equal(STATS.pirateking.level, 140);
  assert.equal(STATS.corsair.level, 60);
  assert.equal(STATS.drownedpirate.level, 70);
  assert.equal(STATS.gunner.level, 62);
  assert.equal(STATS.firstmate.level, 95);
  assert.equal(crew.filter((m) => m.type === 'firstmate').length, 1, 'one First Mate');
  assert.ok(STATS.firstmate.hp > STATS.drownedpirate.hp * 2 && STATS.firstmate.hp < STATS.pirateking.hp / 2, 'an elite, not a second boss');
  assert.ok(STATS.gunner.hp < STATS.corsair.hp, 'the gunners are the ones to reach first');
  for (const type of ['pirateking', ...CREW]) {
    for (const k of ['hp', 'dmg', 'speed']) assert.equal(STATS[type][k], MONSTER_STATS[type][k], `World 1 uses the solo ${k} of ${type}`);
    assert.equal(typeof MONSTER_BUILDERS[type], 'function', `${type} has a model, so the codex and the guild master's catalogue can draw it`);
    assert.ok(DROPS[type]?.length >= 3, `${type} drops something`);
    assert.ok(BESTIARY.some((b) => b.id === type), `${type} is in the bestiary`);
  }
  assert.ok(STATS.pirateking.hp > STATS.sobekar.hp, 'the Pirate King is a longer fight than the River King');
  assert.ok(STATS.corsair.hp > STATS.cursedpirate.hp * 2, 'his crew are far harder than the pirates on the shore');
  assert.match(src('../server/combat-loot.js'), /const HEAVY = new Set\(\[[^\]]*'pirateking', 'drownedpirate', 'firstmate'/);
});

test("the Pirate King's attacks are marked on the deck, hit everyone in their area, and he has six of them", () => {
  assert.deepEqual(Object.keys(PIRATE_KING_SKILLS), ['cleave', 'sweep', 'shot', 'board', 'powder', 'tide']);
  for (const [k, s] of Object.entries(PIRATE_KING_SKILLS)) {
    assert.ok(s.wind >= 0.7, `${k}: a hunter has time to read it`);
    assert.ok(s.dmg > 0 && s.strike > 0);
    assert.ok(PIRATE_KING_STATES.has(k) && PIRATE_KING_STATES.has(`${k}wind`));
  }
  assert.ok(PIRATE_KING_RAGE > 1);
  // The cleave: a short lane in front of him.
  assert.ok(pirateKingSkillHits('cleave', 0, 0, 0, 0, 5));
  assert.ok(!pirateKingSkillHits('cleave', 0, 0, 0, 0, -4), 'not behind him');
  assert.ok(!pirateKingSkillHits('cleave', 0, 0, 0, 4, 4), 'not out to the side');
  // The sweep: all round, close.
  assert.ok(pirateKingSkillHits('sweep', 0, 0, 0, -4, -4));
  assert.ok(!pirateKingSkillHits('sweep', 0, 0, 0, 0, 8));
  // The shot: a long narrow lane.
  assert.ok(pirateKingSkillHits('shot', 0, 0, 0, 0.5, 20));
  assert.ok(!pirateKingSkillHits('shot', 0, 0, 0, 3, 20));
  // The powder ring: safe at his feet, deadly further out.
  assert.ok(!pirateKingSkillHits('powder', 0, 0, 0, 0, 2), 'close in is safe');
  assert.ok(pirateKingSkillHits('powder', 0, 0, 0, 0, 7));
  assert.ok(!pirateKingSkillHits('powder', 0, 0, 0, 0, 11));
  // Yaw turns the lanes.
  assert.ok(pirateKingSkillHits('shot', 0, 0, Math.PI / 2, 15, 0));
  // What he picks: nothing out of reach, guns at range, steel up close, the tide only once enraged.
  assert.equal(pickPirateKingSkill(40, 0.5), null);
  for (let i = 0; i < 20; i++) {
    const far = pickPirateKingSkill(18, i / 20);
    assert.equal(far, 'shot');
    const near = pickPirateKingSkill(2, i / 20);
    assert.ok(['cleave', 'sweep'].includes(near), near);
    assert.notEqual(pickPirateKingSkill(5, i / 20, 'cleave'), 'cleave', 'never the same attack twice running');
    assert.notEqual(pickPirateKingSkill(5, i / 20, null, false), 'tide');
  }
  const raged = new Set();
  for (let i = 0; i < 40; i++) raged.add(pickPirateKingSkill(5, i / 40, null, true));
  assert.ok(raged.has('tide'), 'enraged, the black tide rises');
  assert.deepEqual(Object.keys(PIRATE_KING_LUNGE).sort(), ['board', 'cleave']);
  // The longest lunge from anywhere he may stand still ends on the deck.
  assert.ok(V.ring.r - 2 <= Math.min(V.nest.x - V.ox - V.deck.x0, V.ox + V.deck.x1 - V.nest.x, V.nest.z - V.oz - V.deck.z0, V.oz + V.deck.z1 - V.nest.z));
});

test('World 1: the Pirate King winds up, strikes every hunter in the area, lunges across the deck, and keeps to it', () => {
  const server = src('../server/world.js');
  assert.match(server, /if \(monster\.type === 'pirateking'\) \{\s*this\.tickPirateKing\(/);
  assert.match(server, /PIRATE_KING_STATES\.has\(monster\.state\)/, 'a stagger does not cut his windup short');
  const hurt = [];
  const world = Object.create(MmoWorld.prototype);
  world.players = new Map([
    ['a', { id: 'a', x: V.nest.x, y: V.deck.y, z: V.nest.z + 8, hp: 100 }],
    ['b', { id: 'b', x: V.nest.x + 0.6, y: V.deck.y, z: V.nest.z + 11, hp: 100 }],
    ['c', { id: 'c', x: V.nest.x + 8, y: V.deck.y, z: V.nest.z, hp: 100 }],
    // In the water right under the rail: within the height band, so a lane that crosses them still lands.
    ['d', { id: 'd', x: V.nest.x, y: V.shallows, z: V.nest.z + 12.5, hp: 100 }],
  ]);
  world.hurtByMonster = (monster, p, dmg) => hurt.push([p.id, dmg]);
  const m = { type: 'pirateking', x: V.nest.x, z: V.nest.z, y: V.deck.y, homeX: V.nest.x, homeZ: V.nest.z, hp: 4000, maxHp: 4800, state: 'boardwind', attackAt: 900, skillYaw: 0, yaw: 0 };
  const target = world.players.get('a');
  world.tickPirateKing(m, target, 8, 0, 8, 0.1, 1000);
  assert.equal(m.state, 'board');
  assert.deepEqual(hurt.map((h) => h[0]).sort(), ['a', 'b', 'd'], 'everyone down the lane, not the hunter off to the side');
  assert.equal(hurt[0][1], PIRATE_KING_SKILLS.board.dmg);
  assert.ok(m.z > V.nest.z + 5, 'the boarding rush carries him down the deck');
  assert.equal(pirateCoveFloorAt(m.x, m.z), V.deck.y, 'and he is still on it');
  assert.ok(Math.hypot(m.x - V.ring.x, m.z - V.ring.z) <= V.ring.r - 2 + 1e-9);
  // The powder ring spares the hunter at his feet.
  hurt.length = 0;
  m.x = V.nest.x;
  m.z = V.nest.z;
  m.state = 'powderwind';
  m.attackAt = 900;
  world.players.get('a').z = V.nest.z + 2;
  world.players.get('b').z = V.nest.z + 7;
  world.tickPirateKing(m, target, 2, 0, 2, 0.1, 1000);
  assert.deepEqual(hurt.map((h) => h[0]).sort(), ['b', 'c'], 'the ring catches those further out');
  // Calm, he never calls the tide; enraged, he may.
  const picks = (hp) => {
    const seen = new Set();
    for (let i = 0; i < 200; i++) {
      const c = { ...m, state: 'chase', recoverAt: 0, attackAt: 0, hp, lastSkill: null };
      world.tickPirateKing(c, { x: c.x, z: c.z + 5, hp: 100 }, 5, 0, 5, 0.1, 2000 + i);
      seen.add(c.state);
    }
    return seen;
  };
  assert.ok(!picks(4000).has('tidewind'), 'no tide above half health');
  assert.ok(picks(1000).has('tidewind'), 'the tide below it');
  // A hunter on the beach is shot at, not walked to: he does not come down off his deck.
  m.state = 'chase';
  m.recoverAt = 0;
  m.hp = 4000;
  for (let i = 0; i < 400; i++) {
    const beach = { x: V.nest.x, y: V.floor, z: V.nest.z + 40, hp: 100 };
    world.tickPirateKing(m, beach, Math.hypot(beach.x - m.x, beach.z - m.z), beach.x - m.x, beach.z - m.z, 0.1, 5000 + i * 100);
    assert.equal(pirateCoveFloorAt(m.x, m.z), V.deck.y, 'still on the deck');
    assert.ok(Math.hypot(m.x - V.nest.x, m.z - V.nest.z) <= V.ring.r);
  }
});

test('World 1: the crew keep to the floor a hunter walks on, and climb the ramp after one', () => {
  const home = V.guards[0];
  // Into the rock: no. Along the tunnel: yes, at floor height.
  assert.equal(denFloorStep('corsair', home[1], home[2], V.ox + 1.5, V.oz + 100.5), null);
  assert.equal(denFloorStep('corsair', home[1], home[2], home[1] + 0.5, home[2]), V.floor);
  // Through the ship's side: no. Up the ramp and onto the deck: yes, at their own heights.
  assert.equal(denFloorStep('drownedpirate', home[1], home[2], V.ox + V.deck.x0 - 0.5, V.oz + 30.5), null);
  const mid = V.oz + (V.ramp.z0 + V.ramp.z1) / 2;
  const y = denFloorStep('corsair', home[1], home[2], V.ox + 45, mid);
  assert.ok(y > V.shallows && y < V.deck.y, `halfway up the ramp is ${y}`);
  assert.equal(denFloorStep('corsair', home[1], home[2], V.ox + 45, V.oz + 40), V.deck.y);
  // A monster from somewhere else is not checked against the cove.
  assert.equal(denFloorStep('boar', 50, 40, 51, 40), undefined);
});

test('pirates show their strokes on World 1: the server states map to the cuts each one makes', () => {
  assert.equal(serverAnimState('pirate', 'windup'), 'windO');
  assert.equal(serverAnimState('pirate', 'attack'), 'strikeO');
  assert.equal(serverAnimState('corsair', 'windup'), 'windS');
  assert.equal(serverAnimState('corsair', 'attack'), 'strikeS');
  assert.equal(serverAnimState('cursedpirate', 'windup'), 'windC');
  assert.equal(serverAnimState('cursedpirate', 'attack'), 'strikeC1');
  assert.equal(serverAnimState('drownedpirate', 'windup'), 'windG');
  assert.equal(serverAnimState('drownedpirate', 'attack'), 'strikeG');
  assert.equal(serverAnimState('gunner', 'windup'), 'windP');
  assert.equal(serverAnimState('gunner', 'attack'), 'strikeP');
  assert.equal(serverAnimState('firstmate', 'windup'), 'windO');
  assert.equal(serverAnimState('firstmate', 'attack'), 'strikeO');
  assert.equal(serverAnimState('pirateking', 'boardwind'), 'boardwind', 'his own states pass straight through');
  assert.equal(serverAnimState('corsair', 'chase'), 'chase');
  // The recovery pose follows the stroke that was made.
  const quiet = new Proxy({}, { get: () => () => ({}) });
  const m = { type: 'corsair', x: 0, y: 0, z: 0, yaw: 0, game: { fx: quiet, vfx: quiet, audio: quiet } };
  pirateServerState(m, 'windS');
  assert.equal(m.atk, 'side');
  // The gunner's windup marks the lane of the shot on the floor, as wide and as long as the server judges it.
  const marks = [];
  const gun = { type: 'gunner', x: 0, y: 0, z: 0, yaw: 0, game: { fx: quiet, vfx: quiet, audio: quiet }, warn: (...a) => marks.push(a), clearWarn() { marks.push('clear'); } };
  pirateServerState(gun, 'windP');
  assert.equal(gun.atk, 'shot');
  assert.equal(marks[0][0], 'line');
  assert.equal(marks[0][1], FEL_BOLT.width);
  assert.ok(marks[0][2] >= FEL_BOLT.reach, 'the mark runs as far as the ball does');
  assert.match(src('../server/world.js'), /const bolt = monster\.type === 'orcwarlock' \|\| monster\.type === 'gunner' \|\| /);
  const mon = src('../src/entities/monsters.js');
  assert.match(mon, /FAMILY_BY_TYPE\.get\(this\.type\)\?\.serverState\?\.\(this, next\);/, 'a family may show a server state its own way');
});

test('solo, the Pirate King marks an attack, lands it on the hunter and rests; a World 1 strike shoves the local hunter', () => {
  const warns = [];
  const hurts = [];
  const quiet = new Proxy({}, { get: () => () => ({}) });
  const g = { audio: quiet, fx: quiet, vfx: quiet, shake() {}, punch() {}, world: { heightAt: () => V.deck.y }, hud: quiet, screenOf: () => [0, 0] };
  const P = { pos: { x: V.nest.x, y: V.deck.y, z: V.nest.z + 5 }, dead: false, hurt: (dmg) => { hurts.push(dmg); return true; }, knock: { set(x, y, z) { this.v = [x, y, z]; } }, game: g };
  g.player = P;
  const m = { type: 'pirateking', x: V.nest.x, z: V.nest.z, y: V.deck.y, yaw: 0, state: 'chase', t: 0, hp: 3200, maxHp: 3200, home: { x: V.nest.x, z: V.nest.z }, def: MONSTER_STATS.pirateking, skillCd: 0, game: g, warn: (...a) => warns.push(a), clearWarn() {} };
  const ctx = () => ({ g, P, dist: Math.hypot(P.pos.x - m.x, P.pos.z - m.z), sees: true, toP: Math.atan2(P.pos.x - m.x, P.pos.z - m.z) });
  kingThink(m, 0.016, ctx());
  assert.match(m.state, /wind$/, 'he winds up');
  assert.equal(warns.length, 1, 'and the attack is marked on the deck');
  const skill = m.state.slice(0, -4);
  // At 5 the hunter is inside every attack he can pick from there (cleave, sweep and the powder ring).
  m.t = PIRATE_KING_SKILLS[skill].wind + 0.01;
  kingThink(m, 0.016, ctx());
  assert.equal(m.state, skill);
  assert.deepEqual(hurts, [PIRATE_KING_SKILLS[skill].dmg]);
  m.t = PIRATE_KING_SKILLS[skill].strike + 0.01;
  kingThink(m, 0.016, ctx());
  assert.equal(m.state, 'recover');
  // World 1: the server says the shot landed; the hunter standing down the lane is thrown along it.
  const w = { ...m, x: V.nest.x, z: V.nest.z, yaw: 0, state: 'idle', windAt: null };
  P.pos.z = V.nest.z + 15;
  P.knock.v = null;
  pirateKingState(w, 'shotwind');
  pirateKingState(w, 'shot');
  assert.ok(P.knock.v && P.knock.v[2] > 0, 'thrown down the lane');
});

test('the gate stands in the cave mouth of Blacktide Rock on the Shellbeach coast and the jump is accepted both ways', () => {
  const g = V.outer.gate;
  assert.ok(Math.hypot(V.outer.landing.x - g.x, V.outer.landing.z - g.z) < 4, 'the landing is just in front of the gate');
  assert.equal(throughGate(g, V.outer.landing), false, 'a hunter who lands there is not pulled straight back in');
  assert.equal(throughGate(g, { x: g.x - Math.sin(g.yaw) * 0.5, z: g.z - Math.cos(g.yaw) * 0.5 }), true, 'walking into it enters');
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'cove-in' && l.x === V.spawn.x && l.z === V.spawn.z));
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'cove-out' && l.x === V.outer.landing.x && l.z === V.outer.landing.z));
  // Shellbeach: x -432..-288, z 288..432. Out in the open world, and no nearer the other ways in and out than a few strides.
  assert.ok(g.x > -432 && g.x < -288 && g.z > 288 && g.z < 432);
  assert.notEqual(zoneAt(g.x, g.z), 'cave');
  for (const l of DEN_LANDINGS) if (!l.id.startsWith('cove-')) assert.ok(Math.hypot(l.x - g.x, l.z - g.z) > 16, `clear of ${l.id}`);
  // No monster of the open world is posted on the gate.
  for (const m of createMonsters()) if (m.zone !== 'cave') assert.ok(Math.hypot(m.x - g.x, m.z - g.z) > 12, `${m.id} is posted clear of the gate`);
  assert.match(src('../src/world/pirateCove.js'), /placeRuneGate\(world, \{ name: 'cove-gate', x: g\.x, z: g\.z, yaw: g\.yaw, clear: \{ lane: M\.inset \+ 16, half: M\.half \+ 2 \}, clearAlso: \[\{ x: R\.x, z: R\.z, r: R\.r \* 1\.05 \}\] \}\)/);
  const w = src('../src/world/world.js');
  assert.match(w, /if \(!this\.pirateCove \|\| !this\.lands\?\.some\(\(l\) => l\.kind === 'shellbeach'\)\) return;/, 'placed with the Shellbeach land');
  assert.match(w, /this\.pirateCove = onEntry\(this, DEN_CARDS\.piratecove, buildPirateCove\);/);
  assert.match(w, /this\.placeCoveGate\(\);/);
  assert.match(w, /if \(this\.pirateCove\?\.contains\(x, z\)\) return this\.pirateCove\.heightAt\(x, z\);/);
  assert.match(w, /if \(this\.pirateCove\?\.contains\(x, z\)\) return this\.pirateCove\.walkable\(x, z\);/);
  assert.match(src('../src/ui/hud.js'), /cave\.kind === 'piratecove'/);
  assert.ok(QUEST_PLACES.blacktidecove && QUEST_PLACES['cove-door'], 'quests can send a hunter there');
});

test('Blacktide Rock is a sheer hill with a level bay cut into it for the cave mouth', () => {
  const R = V.outer.rock;
  const M = R.mouth;
  const g = V.outer.gate;
  const f = [Math.sin(g.yaw), Math.cos(g.yaw)];
  // A point `along` strides out in front of the gate and `across` strides to its landward side.
  const at = (along, across, ground = 0) => coveRockAt(g.x + f[0] * along + f[1] * across, g.z + f[1] * along - f[0] * across, ground);
  // The whole rock stands on the Shellbeach tile, and the gate a few strides inside its edge.
  assert.ok(R.x - R.r * 1.2 > -430 && R.x + R.r * 1.2 < -290 && R.z - R.r * 1.2 > 290 && R.z + R.r * 1.2 < 430);
  assert.ok(Math.abs(Math.hypot(g.x - R.x, g.z - R.z) - (R.r - M.inset)) < 0.2, 'the gate stands `inset` inside the edge');
  assert.ok(R.r >= 20 && R.h >= 20, 'a giant of a rock');
  const crown = coveRockAt(R.x, R.z, 0);
  assert.ok(crown.stone && crown.h >= R.h - 3, `the crown stands ${crown.h} high`);
  // Sheer all round: the first rock inside the edge already stands a cliff over the ground, whatever the ground.
  let faces = 0;
  let mouth = 0;
  for (let k = 0; k < 96; k++) {
    const a = (k / 96) * Math.PI * 2;
    let edge = null;
    let first = null;
    for (let r = R.r * 1.3; r > R.r * 0.6 && !edge; r -= 0.25) {
      // Asked over dry ground: over sea the seaward side of the mouth answers nothing at all.
      const hit = coveRockAt(R.x + Math.cos(a) * r, R.z + Math.sin(a) * r, 2);
      if (hit) first ||= hit;
      if (hit && !hit.bay) edge = r;
    }
    // The bearings that run in through the cave mouth meet sand first.
    if (first?.bay) {
      mouth++;
      continue;
    }
    assert.ok(edge, 'every other bearing meets the rock');
    assert.ok(edge > R.r * 0.8 && edge < R.r * 1.2, 'an uneven outline, not a wild one');
    for (const ground of [-1.5, 0.5, 3, 5]) {
      const hit = coveRockAt(R.x + Math.cos(a) * (edge - 0.3), R.z + Math.sin(a) * (edge - 0.3), ground);
      if (!hit || hit.bay) continue;
      assert.ok(hit.stone && hit.h >= Math.max(ground, 0) + 7, `no way up at bearing ${k}`);
      faces++;
    }
    assert.equal(coveRockAt(R.x + Math.cos(a) * R.r * 1.6, R.z + Math.sin(a) * R.r * 1.6, 0), null, 'the sea beyond it is left alone');
  }
  assert.ok(faces > 250, `${faces} faces checked`);
  assert.ok(mouth >= 4 && mouth < 24, `the mouth opens one side only (${mouth} of 96 bearings)`);
  // The bay: level sand under the gate, at the landing, and back to where the dark begins; rock behind and both sides.
  for (const [along, across] of [[0, 0], [3.4, 0], [-M.back + 0.5, 0], [0, M.dry - 0.5], [0, -M.dry + 0.5], [M.inset - 1, 0], [2, M.half - 0.5]]) {
    const hit = at(along, across, 2);
    assert.ok(hit && !hit.stone && hit.h === M.floor, `sand at ${along}, ${across}`);
  }
  assert.ok(M.floor > 0.5 && M.floor < 2, 'the sand lies just over the tide');
  assert.ok(M.half > 4.6 + 1.5, 'the mouth is wider than the gate (4.6 a side)');
  assert.ok(M.roof > 10 + 1.5, 'and its roof hangs over the gate (10 high)');
  assert.ok(at(-M.back - 2, 0).h > M.floor + M.roof, 'the rock over the cave stands above its roof');
  assert.ok(at(0, M.half + 1.5).h > M.floor + 9 && at(0, -M.half - 1.5).h > M.floor + 9, 'walls either side of the gate');
  // Right on the water: on the seaward side of the mouth the sea is left to run in; under the gate it is filled.
  assert.equal(at(2, -M.dry - 1, -1), null);
  assert.equal(at(0, 0, -1).h, M.floor);
  assert.equal(at(2, -M.dry - 1, 2).h, M.floor, 'where that side is dry land it is levelled like the rest');
  // In front of the rock the sand eases back into the shore as it lies, and the sea is not filled.
  const apron = at(M.inset + 5, 0, 3);
  assert.ok(apron && !apron.stone && apron.h > M.floor && apron.h < 3);
  assert.equal(at(M.inset + 5, 0, -1), null);
  // The land builder raises it after the coasts are shaped, on the tile that says so, and the gate asks for a clear way in.
  const jungle = src('../src/world/jungle.js');
  assert.match(jungle, /shellbeach: \{[^]*?seaRock: true,/);
  assert.match(jungle, /export function raiseSeaRock\(lands, reslope\) \{/);
  assert.match(src('../src/world/ring.js'), /shapeCoasts\(lands\);\n  raiseSeaRock\(lands, reslope\);/);
  const den = src('../src/world/pirateCove.js');
  assert.match(den, /dark\.name = 'cove-mouth-dark';/);
  assert.match(den, /mouthStone\(413, 'slab'/);
});

test('the cove has its own air and wall decor, kept off the wreck', () => {
  const t = INSTANCE_THEMES.piratecove;
  assert.ok(t && t.motes.size > 0 && t.motes.size < 0.3);
  assert.equal(t.hoard, false, 'his gold is the wreck\'s own');
  const den = src('../src/world/pirateCove.js');
  assert.match(den, /\.\.\.DEN_CARDS\.piratecove,/);
  assert.match(den, /noDecor\(x, z\) \{/);
  assert.match(src('../src/world/instanceLife.js'), /if \(den\.noDecor\?\.\(x, z\)\) return false;/);
});

test('the quest line sends a hunter through the gate, past the crew, to the Pirate King', () => {
  const q = questById('blacktidecove');
  assert.ok(q);
  assert.equal(q.line, 'gate');
  assert.ok(q.minLevel >= V.level, 'not offered before the cove can be survived');
  assert.deepEqual(q.steps.map((s) => s.kind), ['talk', 'kill', 'visit', 'kill', 'kill', 'kill', 'talk']);
  assert.deepEqual(q.steps.filter((s) => s.kind === 'kill').map((s) => s.types), [['corsair', 'gunner'], ['drownedpirate'], ['firstmate'], ['pirateking']]);
  // Every hunt in it can be finished from what stands in the cove, in the order the wards allow: the caves' crews
  // first (the beach is behind them), then the drowned on the beach, the First Mate at the gangway, and the King.
  const crew = V.guards.reduce((n, [type]) => ({ ...n, [type]: (n[type] || 0) + 1 }), {});
  assert.ok(q.steps[1].count <= crew.corsair + crew.gunner && q.steps[3].count <= crew.drownedpirate && q.steps[4].count <= crew.firstmate);
  const caveCrews = V.guards.filter(([type, , , c]) => (type === 'corsair' || type === 'gunner') && c >= 1 && c <= 3).length;
  assert.ok(q.steps[1].count <= caveCrews, 'the first hunt is done by the time the third cave is clear');
  const spot = QUEST_PLACES[q.steps[2].spot];
  assert.ok(spot, 'the visit step names a real place');
  assert.ok(inPirateCove(spot.x, spot.z), 'and it is inside the cove');
  assert.ok(coveWardDepth(V.wards[2], spot.x, spot.z) > 0, 'past the last cave: the visit is the grotto, reached by clearing all three');
});

test('three caves of pirates lie between the gate and the grotto, each with its own crew', () => {
  assert.deepEqual(V.caves.map((c) => c.id), ['powder', 'quarters', 'hoard']);
  assert.deepEqual(V.caves.map((c) => c.crew), [1, 2, 3]);
  for (const cave of V.caves) {
    const crew = coveCrew(cave.crew);
    assert.ok(crew.length >= 5, `${cave.name} is held by a crew, not a pair`);
    const types = crew.map((i) => V.guards[i][0]);
    assert.ok(types.includes('gunner') && types.some((t) => t !== 'gunner'), `${cave.name}: guns behind steel`);
    for (const i of crew) {
      const [, x, z] = V.guards[i];
      // In the cave, or on its doorstep: the Powder Store keeps two corsairs at the way in.
      assert.ok(coveCaveAt(x, z) === cave || Math.hypot(x - V.ox - cave.x, z - V.oz - cave.z) < cave.r + 4, `guard ${i} is posted in ${cave.name}`);
      for (const other of V.caves) if (other !== cave) assert.notEqual(coveCaveAt(x, z), other);
    }
    // Each cave is a real chamber: far wider than the way into it.
    assert.ok(cave.r >= V.halfWidth * 3);
    assert.ok(walkable(V.ox + cave.x, V.oz + cave.z));
    for (const [lx, lz] of cave.lobes) assert.equal(coveCaveAt(V.ox + lx, V.oz + lz), cave, 'its side chambers are part of it');
  }
  // The caves come in order along the way in, and the way winds: no cave can be seen from the one before.
  const zs = V.caves.map((c) => c.z);
  assert.ok(zs[0] > zs[1] && zs[1] > zs[2] && zs[2] > V.hall.z - V.oz);
  assert.ok(Math.abs(V.caves[0].x - V.caves[1].x) > 20 && Math.abs(V.caves[1].x - V.caves[2].x) > 20);
  assert.equal(coveCaveAt(V.spawn.x, V.spawn.z), null, 'the entry hall is no cave');
  assert.equal(coveCaveAt(V.nest.x, V.nest.z), null);
  // The gangway has its own watch: the First Mate and two guns.
  assert.deepEqual(coveCrew(4).map((i) => V.guards[i][0]).sort(), ['firstmate', 'gunner', 'gunner']);
  assert.equal(coveGuardId(0), `cove${V.guards[0][0]}_0`);
  const ids = new Set(createMonsters().map((m) => m.id));
  V.guards.forEach((g, i) => assert.ok(ids.has(coveGuardId(i)), `World 1 names guard ${i} as the client does`));
});

test('a ward shuts the way out of each cave until its crew is down: no way round, and never a way back barred', () => {
  assert.deepEqual(V.wards.map((w) => w.crew), [1, 2, 3, 4]);
  const all = reach();
  assert.ok(all.has(V.nest.x, V.nest.z));
  V.wards.forEach((ward, k) => {
    assert.ok(Math.abs(Math.hypot(ward.nx, ward.nz) - 1) < 1e-9, 'its normal is a unit vector');
    assert.ok(walkable(ward.x, ward.z), 'it hangs across open floor');
    const held = reach([ward]);
    assert.ok(!held.has(V.nest.x, V.nest.z), `${ward.name}: the King cannot be reached while it stands`);
    // Its crew can all be reached and fought with it standing, and so can everything before it.
    for (const i of coveCrew(ward.crew)) {
      const [, x, z] = V.guards[i];
      assert.ok(held.has(x, z), `guard ${i} of ${ward.name} is on the hunter's side of it`);
      assert.ok(coveWardDepth(ward, x, z) < -2, 'and stands clear of the curtain');
    }
    // The next crew, and every later ward, is beyond it.
    const next = V.wards[k + 1];
    if (next) {
      assert.ok(!held.has(next.x, next.z), `${next.name} lies beyond ${ward.name}`);
      for (const i of coveCrew(next.crew)) assert.ok(!held.has(V.guards[i][1], V.guards[i][2]));
    }
    // The curtain spans the whole way: the rock closes within its half-width on both sides.
    for (const dir of [-1, 1]) {
      let d = 0;
      while (d <= ward.half && walkable(ward.x + -ward.nz * d * dir, ward.z + ward.nx * d * dir)) d += 0.25;
      assert.ok(d <= ward.half, `${ward.name}: rock within ${ward.half} to side ${dir}`);
    }
  });
  // A step into a standing ward is cut short in front of it; along it, away from it and out through it are free.
  const w = V.wards[0];
  const at = (depth, side = 0) => [w.x + w.nx * depth - w.nz * side, w.z + w.nz * depth + w.nx * side];
  const stopped = coveWardStep(w, ...at(-1), ...at(0.4));
  assert.ok(stopped);
  assert.ok(Math.abs(coveWardDepth(w, stopped.x, stopped.z) + WARD_STANDOFF) < 1e-9, 'held a stride short of the curtain');
  assert.ok(Math.abs(coveWardSide(w, stopped.x, stopped.z)) < 1e-9, 'and not shoved sideways');
  assert.equal(coveWardStep(w, ...at(-3), ...at(-2)), null, 'walking up to it');
  assert.equal(coveWardStep(w, ...at(-1, 0), ...at(-1, 2)), null, 'walking along it');
  assert.equal(coveWardStep(w, ...at(2), ...at(-2)), null, 'walking out through it');
  assert.equal(coveWardStep(w, ...at(1), ...at(3)), null, 'a hunter already past it goes on');
  assert.ok(coveWardStep(w, ...at(-0.72), ...at(-0.6)), 'leaning on it does not creep through');
  // A hunter thrown clean across it (a knockback, a dash) is still set down in front of it.
  const thrown = coveWardStep(w, ...at(-2), ...at(5));
  assert.ok(thrown && coveWardDepth(w, thrown.x, thrown.z) < 0);
  // The den keeps the wards from World 1's word, so they stand or fall on every screen together.
  const den = src('../src/world/pirateCove.js');
  assert.match(den, /game\.mmo\.entities\?\.monsters/);
  assert.match(den, /ids: coveCrew\(w\.crew\)\.map\(coveGuardId\)/);
  assert.match(den, /!seen\.has\(id\) \|\| \(seen\.get\(id\)\.alive !== false/, 'a guard not yet heard of counts as standing');
  assert.match(src('../src/main.js'), /this\.world\.den\.update\?\.\(dt, this\.player\?\.pos, this\);/);
});
