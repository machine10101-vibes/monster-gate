import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { SUNLESS_COURT as V, inSunlessCourt, planSunlessCourt, sunlessCourtFloorAt, courtCrew, courtGuardId, courtHallAt, inCourtHall } from '../src/data/sunlessCourt.js';
import { coveWardDepth, coveWardSide, coveWardStep, inPirateCove } from '../src/data/pirateCove.js';
import { DARK_PRINCE_SKILLS, DARK_PRINCE_STATES, DARK_PRINCE_LUNGE, DARK_PRINCE_SCALE, SHADOWGUARD_SCALE, DARK_BLADE_SCALE, HEX_BOLT, pickDarkPrinceSkill, darkPrinceSkillHits } from '../src/data/darkPrince.js';
import { PIRATE_KING_SKILLS } from '../src/data/pirateKing.js';
import { DEN_LANDINGS } from '../src/data/portals.js';
import { DROPS, MATERIALS, MATERIAL_ORDER, MONSTERS as BESTIARY } from '../src/data/catalog.js';
import { QUEST_PLACES } from '../src/data/questPlaces.js';
import { questById } from '../src/data/quests.js';
import { FEL_BOLT } from '../src/data/orcWarband.js';
import { throughGate } from '../src/world/cave.js';
import { INSTANCE_THEMES } from '../src/world/instanceLife.js';
import { inSobekarDen } from '../src/data/sobekarDen.js';
import { inGrimthreshDen } from '../src/data/grimthreshDen.js';
import { inTideDen } from '../src/data/tideDen.js';
import { inVolcanoDen } from '../src/data/volcanoDen.js';
import { MONSTER_STATS, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { FAMILY_BY_TYPE } from '../src/entities/mobFamilies.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { think as princeThink, darkPrinceState } from '../src/entities/darkPrinceAI.js';
import { serverState as elfServerState } from '../src/entities/pirateAI.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { STATS, createMonsters, zoneAt, activityPlace } from '../server/content.js';
import { World as MmoWorld, denFloorStep } from '../server/world.js';

/** The Sunless Court: the dark elves' halls under the sea off Vinecrest, and the Dark Prince before his throne. */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const plan = planSunlessCourt();
const cell = (x, z) => Math.floor(z - V.oz) * V.w + Math.floor(x - V.ox);
const walkable = (x, z) => inSunlessCourt(x, z) && plan.open[cell(x, z)] === 1;
const GUARD = ['darkelfblade', 'darkelfhexer', 'shadowguard'];

/** Every cell a hunter can walk to from the entry with the veils in `shut` standing. */
function reach(shut = []) {
  const start = [Math.floor(V.spawn.x - V.ox), Math.floor(V.spawn.z - V.oz)];
  const seen = new Set([start.join()]);
  const queue = [start];
  while (queue.length) {
    const [x, z] = queue.shift();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= V.w || nz >= V.d || !plan.open[nz * V.w + nx] || seen.has(`${nx},${nz}`)) continue;
      if (shut.some((w) => coveWardStep(w, V.ox + x + 0.5, V.oz + z + 0.5, V.ox + nx + 0.5, V.oz + nz + 0.5))) continue;
      seen.add(`${nx},${nz}`);
      queue.push([nx, nz]);
    }
  }
  return { has: (x, z) => seen.has(`${Math.floor(x - V.ox)},${Math.floor(z - V.oz)}`), size: seen.size };
}

test('a hunter can walk from the entry gate through the three halls to the Dark Prince before his throne', () => {
  assert.ok(walkable(V.spawn.x, V.spawn.z), 'the hunter arrives on open floor');
  assert.ok(walkable(V.nest.x, V.nest.z), 'the Prince stands on open floor');
  const all = reach();
  assert.ok(all.has(V.nest.x, V.nest.z), 'the way runs right through');
  for (const [, x, z] of V.guards) assert.ok(all.has(x, z), `the guard at ${x},${z} can be reached`);
  // Every open cell is part of the one court: no sealed pocket.
  let open = 0;
  for (let i = 0; i < plan.open.length; i++) open += plan.open[i];
  assert.equal(all.size, open);
  // The floor is level, and the same height on the server as under a hunter.
  assert.equal(sunlessCourtFloorAt(V.spawn.x, V.spawn.z), V.floor);
  assert.equal(sunlessCourtFloorAt(V.nest.x, V.nest.z), V.floor);
  assert.equal(sunlessCourtFloorAt(V.ox + 1.5, V.oz + 100.5), null, 'rock');
  assert.equal(sunlessCourtFloorAt(V.ox - 5, V.oz + 100.5), null, 'outside the map');
  // The exit gate stands across the entry hall behind the hunter, and a hunter who arrives is not pulled back out.
  assert.ok(V.gate.z > V.spawn.z && V.gate.x === V.spawn.x);
  assert.ok(walkable(V.gate.x, V.gate.z - 1));
});

test('the court is a map of its own, clear of every other den, walled all round', () => {
  for (let x = 0; x < V.w; x++) {
    assert.equal(plan.open[x], 0, 'north wall');
    assert.equal(plan.open[V.w + x], 0, 'north wall');
  }
  for (let z = 0; z < V.d; z++) {
    assert.equal(plan.open[z * V.w], 0, 'west wall');
    assert.equal(plan.open[z * V.w + V.w - 1], 0, 'east wall');
  }
  for (const [x, z] of [[V.ox, V.oz], [V.ox + V.w - 1, V.oz + V.d - 1], [V.nest.x, V.nest.z], [V.spawn.x, V.spawn.z]]) {
    assert.ok(inSunlessCourt(x, z));
    for (const other of [inPirateCove, inSobekarDen, inGrimthreshDen, inTideDen, inVolcanoDen]) assert.equal(other(x, z), false, `${other.name} at ${x},${z}`);
    assert.equal(zoneAt(x, z), 'cave');
  }
  assert.equal(activityPlace({ zone: 'cave', x: V.nest.x, z: V.nest.z }), 'sunlesscourt', 'its hunters are counted as one place of their own');
  assert.equal(inSunlessCourt(V.ox - 1, V.oz + 10), false);
  // The dais and what stands in the halls cannot be walked through.
  assert.equal(walkable(V.ox + (V.dais.x0 + V.dais.x1) / 2, V.oz + (V.dais.z0 + V.dais.z1) / 2), false, 'the dais');
  for (const [px, pz, , kind] of V.posts) assert.equal(walkable(V.ox + px, V.oz + pz), false, `a ${kind} at ${px},${pz}`);
  // None of them stands in the way through or on the ground the Prince keeps to, and neither does the dais.
  assert.ok(V.nest.z - V.ring.r > V.dais.z1, 'his ring stops short of the dais');
  assert.ok(V.ring.r < V.hall.r - 6, 'and well inside the wall of his hall');
  for (const [px, pz, pr, kind] of V.posts) {
    if (pz >= V.way.z0) assert.ok(Math.abs(px - V.way.x) - pr >= V.way.half - 1 || kind === 'well', `the ${kind} at ${px},${pz} leaves the way clear`);
    assert.ok(Math.hypot(V.ox + px - V.ring.x, V.oz + pz - V.ring.z) - pr > V.ring.r, `the ${kind} at ${px},${pz} is outside his ring`);
  }
});

test('three halls of dark elves lie between the gate and the throne, each with its own crew', () => {
  assert.deepEqual(V.halls.map((h) => h.id), ['gallery', 'cloister', 'veils', 'throne']);
  assert.equal(V.guards.length, 20);
  for (const crew of [1, 2, 3]) {
    const hall = V.halls.find((h) => h.crew === crew);
    const ids = courtCrew(crew);
    assert.ok(ids.length >= 6, `${hall.name} is held by ${ids.length}`);
    for (const i of ids) {
      const [type, x, z] = V.guards[i];
      assert.equal(courtHallAt(x, z), hall, `the ${type} at ${x},${z} stands in ${hall.name}`);
      assert.ok(inCourtHall(hall, x - V.ox, z - V.oz));
    }
    assert.ok(ids.some((i) => V.guards[i][0] === 'darkelfhexer') && ids.some((i) => V.guards[i][0] === 'darkelfblade'), 'blades in front, hexers behind');
  }
  assert.deepEqual(courtCrew(3).filter((i) => V.guards[i][0] === 'shadowguard').length, 1, 'the Shadowguard holds the last hall');
  assert.equal(V.guards.filter((g) => g[0] === 'shadowguard').length, 1);
  for (const [type, x, z] of V.guards) {
    assert.ok(GUARD.includes(type), type);
    assert.ok(walkable(x, z), `a ${type} post at ${x},${z} is on open floor`);
    assert.ok(Math.hypot(x - V.spawn.x, z - V.spawn.z) > STATS[type].aggro, 'a hunter is not set upon the moment they arrive');
    assert.ok(Math.hypot(x - V.ring.x, z - V.ring.z) > V.ring.r + 10, 'none of them stands near his ring');
  }
});

test('a veil shuts the way out of each hall until its crew is down: no way round, and never a way back barred', () => {
  assert.equal(V.wards.length, 3);
  const full = reach();
  V.wards.forEach((w, k) => {
    assert.ok(courtCrew(w.crew).length > 0);
    assert.equal(V.halls.find((h) => h.crew === w.crew).name, w.name);
    // It stands on open floor in the way, and reaches both walls of it.
    assert.ok(walkable(w.x, w.z));
    assert.equal(walkable(w.x + w.half + 0.6, w.z), false, 'the wall on one side');
    assert.equal(walkable(w.x - w.half - 0.6, w.z), false, 'and on the other');
    // With it standing, the hall before it can be reached and nothing beyond it can.
    const held = reach([w]);
    const hall = V.halls.find((h) => h.crew === w.crew);
    const [, gx, gz] = V.guards[courtCrew(w.crew)[0]];
    assert.ok(held.has(gx, gz), `${hall.name} itself is open`);
    assert.equal(held.has(V.nest.x, V.nest.z), false, 'the Prince is beyond it');
    const next = V.wards[k + 1];
    if (next) assert.equal(held.has(next.x, next.z - 2), false, 'so is the next hall');
    assert.ok(held.size < full.size);
    // Going toward the Prince is barred; coming back never is.
    assert.ok(coveWardStep(w, w.x, w.z + 0.6, w.x, w.z - 0.6), 'a step through it from the entry side is cut short');
    assert.equal(coveWardStep(w, w.x, w.z - 0.6, w.x, w.z + 0.6), null, 'a step back out stands');
    assert.ok(coveWardDepth(w, w.x, w.z + 3) < 0 && coveWardDepth(w, w.x, w.z - 3) > 0, 'the entry side is the side a hunter comes from');
    assert.equal(Math.abs(coveWardSide(w, w.x + 2, w.z)), 2);
  });
  // The veils come in the order a hunter meets them.
  assert.ok(V.wards[0].z > V.wards[1].z && V.wards[1].z > V.wards[2].z && V.wards[2].z > V.nest.z + V.hall.r);
  const den = src('../src/world/sunlessCourt.js');
  assert.match(den, /courtGuardId/, 'the den reads a crew by the ids World 1 gives its guards');
  assert.match(den, /`sunlesscourt:\$\{i\}`/, 'and by its own posts in a local hunt');
});

test('the dark elves guard the halls and the Dark Prince waits before his throne, in solo play and on World 1', () => {
  const den = src('../src/world/sunlessCourt.js');
  assert.match(den, /V\.guards\.map\(\(\[type, x, z\]\) => \(\{ type, x, z, delay: V\.crewRespawn \}\)\)/);
  assert.match(den, /\{ type: 'darkprince', x: V\.nest\.x, z: V\.nest\.z, delay: 120 \}/);
  const list = createMonsters();
  const guard = list.filter((m) => GUARD.includes(m.type));
  const boss = list.filter((m) => m.type === 'darkprince');
  assert.equal(guard.length, V.guards.length);
  assert.equal(boss.length, 1);
  for (const m of [...guard, ...boss]) {
    assert.ok(inSunlessCourt(m.x, m.z), `${m.id} is inside the court`);
    assert.equal(m.y, V.floor, `${m.id} stands on the floor`);
    assert.equal(m.zone, 'cave');
  }
  V.guards.forEach(([type, x, z, crew], i) => {
    const m = list.find((mm) => mm.id === courtGuardId(i));
    assert.ok(m, courtGuardId(i));
    assert.deepEqual([m.type, m.x, m.z, m.crew], [type, x, z, `court${crew}`]);
    assert.equal(m.respawn, V.crewRespawn);
  });
  assert.equal(boss[0].crew, undefined, 'the Prince answers to nobody');
  assert.deepEqual([boss[0].x, boss[0].z], [V.nest.x, V.nest.z]);
  assert.equal(new Set(list.map((m) => m.id)).size, list.length, 'every monster id is its own');
  assert.deepEqual([STATS.darkelfblade.level, STATS.darkelfhexer.level, STATS.shadowguard.level, STATS.darkprince.level], [68, 70, 105, 160]);
  assert.ok(STATS.shadowguard.hp > STATS.darkelfblade.hp * 2 && STATS.shadowguard.hp < STATS.darkprince.hp / 2, 'an elite, not a second boss');
  assert.ok(STATS.darkelfhexer.hp < STATS.darkelfblade.hp, 'the hexers are the ones to reach first');
  assert.ok(STATS.darkprince.hp > STATS.pirateking.hp && STATS.darkelfblade.hp > STATS.corsair.hp, 'a step up from Blacktide Cove');
  for (const type of ['darkprince', ...GUARD]) {
    for (const k of ['hp', 'dmg', 'speed']) assert.equal(STATS[type][k], MONSTER_STATS[type][k], `World 1 uses the solo ${k} of ${type}`);
    assert.equal(typeof MONSTER_BUILDERS[type], 'function', `${type} has a model, so the codex and the guild master's catalogue can draw it`);
    assert.ok(FAMILY_BY_TYPE.has(type), `${type} has a brain and an animation`);
    assert.ok(DROPS[type]?.length >= 2, `${type} drops something`);
    const entry = BESTIARY.find((b) => b.id === type);
    assert.ok(entry, `${type} is in the bestiary`);
    assert.equal(entry.level, STATS[type].level);
    assert.equal(entry.name, STATS[type].name);
  }
  assert.ok(DARK_PRINCE_SCALE > SHADOWGUARD_SCALE && SHADOWGUARD_SCALE > DARK_BLADE_SCALE, 'the Prince stands over his captain, and the captain over the guard');
  assert.match(src('../server/combat-loot.js'), /const HEAVY = new Set\(\[[^\]]*'darkprince', 'shadowguard'/);
  assert.match(src('../scripts/gen-roam-spots.mjs'), /const KITS = new Set\(\[[^\]]*'darkprince'/);
});

test('what the court carries: three parts of its own, each with a model, and none of the pirates\' gold', () => {
  const ids = new Set(['darkprince', ...GUARD].flatMap((t) => DROPS[t].map((d) => d.id)));
  assert.deepEqual([...ids].sort(), ['eclipseshard', 'moonsilver', 'shadowsilk']);
  for (const id of ids) {
    assert.ok(MATERIALS[id]?.name && MATERIALS[id].desc, id);
    assert.ok(MATERIAL_ORDER.includes(id), `${id} is ordered`);
    assert.ok(buildMaterialModel(id), `${id} has a model for the bag and the Exchange`);
  }
  assert.equal(DROPS.darkprince.find((d) => d.id === 'eclipseshard').chance, 1, 'the Prince always leaves a shard');
  assert.equal(DROPS.darkelfblade.some((d) => d.id === 'eclipseshard'), false);
});

test("the Dark Prince's attacks are marked on the floor, hit everyone in their area, and he has six of them", () => {
  assert.deepEqual(Object.keys(DARK_PRINCE_SKILLS), ['rend', 'crescent', 'lance', 'shadowstep', 'eclipse', 'nightfall']);
  assert.equal(DARK_PRINCE_STATES.size, 12);
  assert.deepEqual(DARK_PRINCE_LUNGE, { rend: 1.6, shadowstep: 10 });
  for (const [k, s] of Object.entries(DARK_PRINCE_SKILLS)) {
    assert.ok(['line', 'circle', 'ring'].includes(s.shape), k);
    assert.ok(s.wind >= 0.7, `${k}: time to see the mark and move`);
    assert.ok(s.dmg > 0 && s.knock > 0 && s.strike > 0);
    assert.ok(s.range < V.ring.r * 2, `${k} is thrown inside his hall`);
  }
  // His numbers are his own, not the Pirate King's with new names.
  const mine = Object.values(DARK_PRINCE_SKILLS).map((s) => `${s.dmg}/${s.wind}/${s.r ?? s.l}`);
  const kings = Object.values(PIRATE_KING_SKILLS).map((s) => `${s.dmg}/${s.wind}/${s.r ?? s.l}`);
  assert.equal(mine.filter((v) => kings.includes(v)).length, 0);
  // A lane down the hall, a circle round him, and a ring that spares the hunter at his feet.
  assert.equal(darkPrinceSkillHits('lance', 0, 0, 0, 0.5, 20), true);
  assert.equal(darkPrinceSkillHits('lance', 0, 0, 0, 4, 20), false, 'off the lane');
  assert.equal(darkPrinceSkillHits('lance', 0, 0, 0, 0, -6), false, 'behind him');
  assert.equal(darkPrinceSkillHits('crescent', 0, 0, 1.2, -4, -4), true, 'all round, whichever way he faces');
  assert.equal(darkPrinceSkillHits('crescent', 0, 0, 0, 8, 0), false);
  assert.equal(darkPrinceSkillHits('eclipse', 0, 0, 0, 0, 1.5), false, 'safe close in');
  assert.equal(darkPrinceSkillHits('eclipse', 0, 0, 0, 0, 7), true);
  assert.equal(darkPrinceSkillHits('eclipse', 0, 0, 0, 0, 11), false, 'and right out');
  assert.equal(darkPrinceSkillHits('nightfall', 0, 0, 0, 6, 6), true);
  assert.equal(darkPrinceSkillHits('nosuch', 0, 0, 0, 0, 1), false);
  // What he picks: nothing out of reach, never the same twice running, night only once the sun is out.
  assert.equal(pickDarkPrinceSkill(60, 0.5), null);
  for (let d = 1; d <= 24; d += 0.5) {
    for (let r = 0; r < 1; r += 0.1) {
      const calm = pickDarkPrinceSkill(d, r, null, false);
      assert.ok(calm, `something reaches a hunter at ${d}`);
      assert.notEqual(calm, 'nightfall');
      const s = DARK_PRINCE_SKILLS[calm];
      assert.ok(d <= s.range && d >= (s.min || 0));
      const again = pickDarkPrinceSkill(d, r, calm, false);
      const choices = Object.values(DARK_PRINCE_SKILLS).filter((k) => d <= k.range && d >= (k.min || 0) && !k.rage).length;
      if (choices > 1) assert.notEqual(again, calm);
    }
  }
  const enraged = new Set();
  for (let r = 0; r < 1; r += 0.02) enraged.add(pickDarkPrinceSkill(5, r, null, true));
  assert.ok(enraged.has('nightfall'));
});

test('World 1: the Dark Prince winds up, strikes every hunter in the area, steps through the dark, and keeps to his hall', () => {
  const server = src('../server/world.js');
  assert.match(server, /if \(monster\.type === 'darkprince'\) \{\s*this\.tickDarkPrince\(/);
  assert.match(server, /DARK_PRINCE_STATES\.has\(monster\.state\)/, 'a stagger does not cut his windup short');
  const hurt = [];
  const world = Object.create(MmoWorld.prototype);
  world.players = new Map([
    ['a', { id: 'a', x: V.nest.x, y: V.floor, z: V.nest.z + 8, hp: 100 }],
    ['b', { id: 'b', x: V.nest.x + 0.6, y: V.floor, z: V.nest.z + 11, hp: 100 }],
    ['c', { id: 'c', x: V.nest.x + 8, y: V.floor, z: V.nest.z, hp: 100 }],
  ]);
  world.hurtByMonster = (monster, p, dmg) => hurt.push([p.id, dmg]);
  const m = { type: 'darkprince', x: V.nest.x, z: V.nest.z, y: V.floor, homeX: V.nest.x, homeZ: V.nest.z, hp: 3000, maxHp: 3600, state: 'shadowstepwind', attackAt: 900, skillYaw: 0, yaw: 0 };
  const target = world.players.get('a');
  world.tickDarkPrince(m, target, 8, 0, 8, 0.1, 1000);
  assert.equal(m.state, 'shadowstep');
  assert.deepEqual(hurt.map((h) => h[0]).sort(), ['a', 'b'], 'everyone down the lane, not the hunter off to the side');
  assert.equal(hurt[0][1], DARK_PRINCE_SKILLS.shadowstep.dmg);
  assert.ok(m.z > V.nest.z + 5, 'the step carries him down the hall');
  assert.equal(sunlessCourtFloorAt(m.x, m.z), V.floor, 'and he is still on its floor');
  assert.ok(Math.hypot(m.x - V.ring.x, m.z - V.ring.z) <= V.ring.r - 2 + 1e-9);
  // The eclipse spares the hunter at his feet.
  hurt.length = 0;
  Object.assign(m, { x: V.nest.x, z: V.nest.z, state: 'eclipsewind', attackAt: 900 });
  world.players.get('a').z = V.nest.z + 2;
  world.players.get('b').z = V.nest.z + 7;
  world.tickDarkPrince(m, target, 2, 0, 2, 0.1, 1000);
  assert.deepEqual(hurt.map((h) => h[0]).sort(), ['b', 'c'], 'the ring catches those further out');
  // Calm, night never falls; enraged, it may.
  const picks = (hp) => {
    const seen = new Set();
    for (let i = 0; i < 200; i++) {
      const c = { ...m, state: 'chase', recoverAt: 0, attackAt: 0, hp, lastSkill: null };
      world.tickDarkPrince(c, { x: c.x, z: c.z + 5, hp: 100 }, 5, 0, 5, 0.1, 2000 + i);
      seen.add(c.state);
    }
    return seen;
  };
  assert.ok(!picks(3000).has('nightfallwind'), 'no nightfall above half health');
  assert.ok(picks(900).has('nightfallwind'), 'nightfall below it');
  // A hunter back in the Hall of Veils is not followed out of the throne hall.
  Object.assign(m, { state: 'chase', recoverAt: 0, hp: 3000 });
  for (let i = 0; i < 400; i++) {
    const far = { x: V.nest.x, y: V.floor, z: V.nest.z + 50, hp: 100 };
    world.tickDarkPrince(m, far, Math.hypot(far.x - m.x, far.z - m.z), far.x - m.x, far.z - m.z, 0.1, 5000 + i * 100);
    assert.equal(sunlessCourtFloorAt(m.x, m.z), V.floor, 'still on open floor');
    assert.ok(Math.hypot(m.x - V.nest.x, m.z - V.nest.z) <= V.ring.r);
  }
});

test('World 1: the guard keep to the floor a hunter walks on', () => {
  const home = V.guards[0];
  assert.equal(denFloorStep('darkelfblade', home[1], home[2], V.ox + 1.5, V.oz + 100.5), null, 'not into the rock');
  assert.equal(denFloorStep('darkelfblade', home[1], home[2], home[1] + 0.5, home[2]), V.floor);
  const [px, pz] = V.posts[0];
  assert.equal(denFloorStep('darkelfblade', home[1], home[2], V.ox + px, V.oz + pz), null, 'nor through a column');
  assert.equal(denFloorStep('shadowguard', home[1], home[2], V.ox + 45, V.oz + 12), null, 'nor onto the dais');
  assert.equal(denFloorStep('boar', 50, 40, 51, 40), undefined, 'a monster from somewhere else is not checked against the court');
});

test('dark elves show their strokes on World 1: the server states map to the cuts each one makes', () => {
  assert.equal(serverAnimState('darkelfblade', 'windup'), 'windS');
  assert.equal(serverAnimState('darkelfblade', 'attack'), 'strikeS');
  assert.equal(serverAnimState('darkelfhexer', 'windup'), 'windP');
  assert.equal(serverAnimState('darkelfhexer', 'attack'), 'strikeP');
  assert.equal(serverAnimState('shadowguard', 'windup'), 'windO');
  assert.equal(serverAnimState('shadowguard', 'attack'), 'strikeO');
  assert.equal(serverAnimState('darkprince', 'windup'), 'rendwind');
  assert.equal(serverAnimState('darkprince', 'attack'), 'rend');
  assert.equal(serverAnimState('darkprince', 'eclipsewind'), 'eclipsewind', 'his own states pass straight through');
  assert.equal(serverAnimState('darkelfblade', 'chase'), 'chase');
  const quiet = new Proxy({}, { get: () => () => ({}) });
  // The hexer's windup marks the lane of the bolt on the floor, and the mark covers what the server judges.
  const marks = [];
  const hex = { type: 'darkelfhexer', x: 0, y: 0, z: 0, yaw: 0, game: { fx: quiet, vfx: quiet, audio: quiet }, warn: (...a) => marks.push(a), clearWarn() { marks.push('clear'); } };
  elfServerState(hex, 'windP');
  assert.equal(hex.atk, 'shot');
  assert.equal(marks[0][0], 'line');
  assert.ok(marks[0][1] >= FEL_BOLT.width, 'the mark is no narrower than the bolt\'s path');
  assert.ok(marks[0][2] >= FEL_BOLT.reach, 'and runs as far as the bolt does');
  assert.deepEqual([marks[0][1], marks[0][2]], [HEX_BOLT.markWidth, HEX_BOLT.markLength]);
  assert.match(src('../server/world.js'), /const bolt = monster\.type === 'orcwarlock' \|\| monster\.type === 'gunner' \|\| monster\.type === 'darkelfhexer'/);
  // The bolt a screen draws is the hexer's own, on every screen: the family draws it from the server's aim.
  const ai = src('../src/entities/pirateAI.js');
  assert.match(ai, /const SHOOTERS = new Set\(\['gunner', 'darkelfhexer'/);
  assert.match(ai, /'hexbolt'/);
  assert.match(src('../src/systems/skillfx.js'), /hexbolt/);
});

test('solo, the Dark Prince marks an attack, lands it on the hunter and rests; a World 1 strike shoves the local hunter', () => {
  const warns = [];
  const hurts = [];
  const quiet = new Proxy({}, { get: () => () => ({}) });
  const g = { audio: quiet, fx: quiet, vfx: quiet, shake() {}, punch() {}, world: { heightAt: () => V.floor }, hud: quiet, screenOf: () => [0, 0] };
  const P = { pos: { x: V.nest.x, y: V.floor, z: V.nest.z + 5 }, dead: false, hurt: (dmg) => { hurts.push(dmg); return true; }, knock: { set(x, y, z) { this.v = [x, y, z]; } }, game: g };
  g.player = P;
  const m = { type: 'darkprince', x: V.nest.x, z: V.nest.z, y: V.floor, yaw: 0, state: 'chase', t: 0, hp: 3600, maxHp: 3600, home: { x: V.nest.x, z: V.nest.z }, def: MONSTER_STATS.darkprince, skillCd: 0, game: g, warn: (...a) => warns.push(a), clearWarn() {} };
  const ctx = () => ({ g, P, dist: Math.hypot(P.pos.x - m.x, P.pos.z - m.z), sees: true, toP: Math.atan2(P.pos.x - m.x, P.pos.z - m.z) });
  princeThink(m, 0.016, ctx());
  assert.match(m.state, /wind$/, 'he winds up');
  assert.equal(warns.length, 1, 'and the attack is marked on the floor');
  const skill = m.state.slice(0, -4);
  // At 5 the hunter is inside every attack he can pick from there (rend, crescent and the eclipse ring).
  m.t = DARK_PRINCE_SKILLS[skill].wind + 0.01;
  princeThink(m, 0.016, ctx());
  assert.equal(m.state, skill);
  assert.deepEqual(hurts, [DARK_PRINCE_SKILLS[skill].dmg]);
  m.t = DARK_PRINCE_SKILLS[skill].strike + 0.01;
  princeThink(m, 0.016, ctx());
  assert.equal(m.state, 'recover');
  // World 1: the server says the lance landed; the hunter standing down the lane is thrown along it.
  const w = { ...m, x: V.nest.x, z: V.nest.z, yaw: 0, state: 'idle', windAt: null };
  P.pos.z = V.nest.z + 15;
  P.knock.v = null;
  darkPrinceState(w, 'lancewind');
  darkPrinceState(w, 'lance');
  assert.ok(P.knock.v && P.knock.v[2] > 0, 'thrown down the lane');
});

test('the gate stands on the sea bed at the foot of the Drowned Stair in Vinecrest and the jump is accepted both ways', () => {
  const g = V.outer.gate;
  const S = V.outer.stair;
  assert.ok(Math.hypot(V.outer.landing.x - g.x, V.outer.landing.z - g.z) < 4, 'the landing is just in front of the gate');
  assert.equal(throughGate(g, V.outer.landing), false, 'a hunter who lands there is not pulled straight back in');
  assert.equal(throughGate(g, { x: g.x - Math.sin(g.yaw) * 0.5, z: g.z - Math.cos(g.yaw) * 0.5 }), true, 'walking into it enters');
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'court-in' && l.x === V.spawn.x && l.z === V.spawn.z));
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'court-out' && l.x === V.outer.landing.x && l.z === V.outer.landing.z));
  // Vinecrest: x 0..144, z -432..-288. Out in the open world, and no nearer the other ways in and out than a few strides.
  assert.ok(g.x > 0 && g.x < 144 && g.z > -432 && g.z < -288);
  assert.notEqual(zoneAt(g.x, g.z), 'cave');
  for (const l of DEN_LANDINGS) if (!l.id.startsWith('court-')) assert.ok(Math.hypot(l.x - g.x, l.z - g.z) > 16, `clear of ${l.id}`);
  for (const m of createMonsters()) if (m.zone !== 'cave') assert.ok(Math.hypot(m.x - g.x, m.z - g.z) > 12, `${m.id} is posted clear of the gate`);
  // The gate faces up the stair, on the round floor, with the stair coming down to it.
  assert.ok(Math.sin(g.yaw) > 0.99, 'it looks east, up the stair');
  assert.ok(Math.hypot(g.x - S.well.x, g.z - S.z) < S.well.r - 3 && g.x < S.well.x, 'at the back of the round floor');
  assert.ok(Math.hypot(V.outer.landing.x - S.well.x, V.outer.landing.z - S.z) < S.well.r - 1, 'and the landing is on it');
  const w = src('../src/world/world.js');
  assert.match(w, /if \(!this\.sunlessCourt \|\| !this\.lands\?\.some\(\(l\) => l\.kind === 'vinecrest'\)\) return;/, 'placed with the Vinecrest land');
  assert.match(w, /this\.sunlessCourt = onEntry\(this, DEN_CARDS\.sunlesscourt, buildSunlessCourt\);/);
  assert.match(w, /this\.placeSunlessGate\(\);/);
  assert.match(w, /if \(this\.sunlessCourt\?\.contains\(x, z\)\) return this\.sunlessCourt\.heightAt\(x, z\);/);
  assert.match(w, /if \(this\.sunlessCourt\?\.contains\(x, z\)\) return this\.sunlessCourt\.walkable\(x, z\);/);
  assert.match(src('../src/ui/hud.js'), /cave\.kind === 'sunlesscourt'/);
  assert.ok(QUEST_PLACES.sunlesscourt && QUEST_PLACES['court-door'], 'quests can send a hunter there');
  const den = src('../src/world/sunlessCourt.js');
  assert.match(den, /const site = placeRuneGate\(world, \{/);
  assert.match(den, /name: 'sunless-gate',/);
  assert.match(den, /y: S\.floor,/, 'the gate stands on the floor of the well, not on the sea bed beside it');
});

test('the court has its own air and wall decor', () => {
  const t = INSTANCE_THEMES.sunlesscourt;
  assert.ok(t && t.motes && t.wall.length && t.clutter.length);
  assert.equal(t.hoard, false, 'the throne is the hall\'s own; no heap of gold is laid against it');
  assert.match(src('../src/world/sunlessCourt.js'), /\.\.\.DEN_CARDS\.sunlesscourt,/);
});

test('the quest line sends a hunter down the stair, past the guard, to the Dark Prince', () => {
  const q = questById('sunlesscourt');
  assert.ok(q, 'Mira has the quest');
  assert.equal(q.giverNpc, 'guild');
  assert.deepEqual(q.steps.map((s) => s.kind), ['talk', 'visit', 'kill', 'kill', 'visit', 'kill', 'talk']);
  assert.deepEqual(q.steps.filter((s) => s.kind === 'visit').map((s) => s.spot), ['court-door', 'sunlesscourt']);
  assert.deepEqual(q.steps.filter((s) => s.kind === 'kill').map((s) => s.types), [['darkelfblade', 'darkelfhexer'], ['shadowguard'], ['darkprince']]);
  const guards = V.guards.filter((g) => g[0] !== 'shadowguard').length;
  assert.ok(q.steps[2].count <= guards, 'no more are asked for than one pass through the halls meets');
  for (const s of q.steps) for (const line of s.lines || []) assert.ok(line.split(/\s+/).length <= 60, `a spoken line of ${s.id} is short enough to read`);
  // The stair's foot is the place the second step sends a hunter to.
  const door = QUEST_PLACES['court-door'];
  assert.ok(Math.hypot(door.x - V.outer.landing.x, door.z - V.outer.landing.z) < 0.2);
});

test('the World 1 lance draws both streaks from the rendered black sun', () => {
  const model = MONSTER_BUILDERS.darkprince();
  const orb = model.parts.orb;
  const from = orb.getWorldPosition(orb.position.clone());
  const streaks = [];
  const game = { vfx: { streak: (a, b) => streaks.push([a, b]), flash() {}, puff() {} }, fx: { emit() {} } };
  const m = { model, game, x: 0, y: 0, z: 0, yaw: 0, clearWarn() {}, warn() {} };
  darkPrinceState(m, 'lancewind');
  darkPrinceState(m, 'lance');
  assert.equal(streaks.length, 2);
  for (const [a, b] of streaks) {
    assert.ok(from.distanceTo(a) < 1e-5);
    assert.equal(b.z, DARK_PRINCE_SKILLS.lance.l);
  }
});
