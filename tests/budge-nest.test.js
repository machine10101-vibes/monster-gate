import assert from 'node:assert/strict';
import { LEATHER_IDS } from '../src/data/leather.js';
import { plateIdFor } from '../src/data/plates.js';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { BUDGE_NEST as V, inBudgeNest, budgeNestFloor } from '../src/data/budgeNest.js';
import { inIceDen } from '../src/data/iceDen.js';
import { inVolcanoDen } from '../src/data/volcanoDen.js';
import { DEN_LANDINGS, isPortalLanding } from '../src/data/portals.js';
import { planBudgeNest, onNestRing } from '../src/world/budgeNest.js';
import { GATE } from '../src/world/terrain.js';
import { throughGate } from '../src/world/cave.js';
import { MONSTERS, DROPS, MATERIALS, MATERIAL_ORDER, GEAR, dropsOf, barMetalFor } from '../src/data/catalog.js';
import { monsterLevel, monsterHp } from '../src/data/combatStats.js';
import { MONSTER_STATS } from '../src/entities/monsters.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { GIANT_BUDGE_SKILLS, GIANT_BUDGE_STATES, giantSkillHits, pickGiantSkill } from '../src/data/giantBudge.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { STATS, createMonsters, zoneAt } from '../server/content.js';
import { applyMove } from '../server/limits.js';
import { QUESTS, questById } from '../src/data/quests.js';
import { Journal } from '../src/systems/journal.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const plan = planBudgeNest();
const cell = (x, z) => Math.floor(z - V.oz) * V.w + Math.floor(x - V.ox);
const walkable = (x, z) => inBudgeNest(x, z) && plan.open[cell(x, z)] === 1 && !onNestRing(x, z);

test('a hunter can climb from the entry gate, up the mountain path, into the nest', () => {
  const start = [Math.floor(V.spawn.x - V.ox), Math.floor(V.spawn.z - V.oz)];
  const goal = [Math.floor(V.nest.x - V.ox), Math.floor(V.nest.z - V.oz)];
  const seen = new Map([[start.join(), 0]]);
  const queue = [start];
  while (queue.length) {
    const [x, z] = queue.shift();
    const d = seen.get(`${x},${z}`);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= V.w || nz >= V.d || seen.has(`${nx},${nz}`)) continue;
      if (!walkable(V.ox + nx + 0.5, V.oz + nz + 0.5)) continue;
      seen.set(`${nx},${nz}`, d + 1);
      queue.push([nx, nz]);
    }
  }
  const length = seen.get(goal.join());
  assert.ok(length != null, 'the Giant is reachable on foot, through the opening of its nest');
  assert.ok(length >= 90, `the climb is lengthy (${length} steps)`);
});

test('the path climbs to a summit: flat at the gate, ten higher on top', () => {
  assert.equal(budgeNestFloor(V.spawn.x, V.spawn.z), V.floor);
  assert.equal(budgeNestFloor(V.nest.x, V.nest.z), V.floor + V.climb);
  let last = -Infinity;
  for (let z = V.oz + V.d - 1; z >= V.oz; z -= 4) {
    const h = budgeNestFloor(V.ox, z);
    assert.ok(h >= last - 1e-9, 'never drops on the way up');
    last = h;
  }
  // Steady enough for the World 1 server, which refuses a monster that jumps more than 3 in a step.
  for (let z = V.oz; z < V.oz + V.d - 1; z++) assert.ok(Math.abs(budgeNestFloor(V.ox, z) - budgeNestFloor(V.ox, z + 1)) < 0.5);
});

test('the nest is a ring of branches open toward the path, with the Giant in the middle', () => {
  const R = V.ring;
  assert.equal(walkable(V.nest.x, V.nest.z), true);
  assert.equal(onNestRing(R.x, R.z - R.r), true, 'the back of the nest is a wall');
  assert.equal(onNestRing(R.x - R.r, R.z), true);
  assert.equal(onNestRing(R.x, R.z + R.r), false, 'the opening faces the path');
  assert.ok(Math.hypot(R.x - V.summit.x, R.z - V.summit.z) + R.r < V.summit.r + 2, 'on the summit');
  const nest = src('../src/world/budgeNest.js');
  assert.match(src('../src/world/denCards.js'), /budge: lair\('budge', BUDGE_NEST, \{[^}]*outdoor: true/);
  for (const marker of ['cloud sea', 'the nest', 'Eggs at the back of the nest', 'Whole trees laid along the top of the wall']) assert.ok(nest.includes(marker), marker);
});

test('Green Budge Dragons guard the path on open ground, below the summit', () => {
  assert.equal(V.guards.length, 13);
  for (const [x, z] of V.guards) assert.ok(walkable(x, z), `guard post ${x},${z}`);
  assert.ok(V.guards.filter(([, z]) => z > V.summit.z + V.summit.r).length >= 10, 'most stand along the path');
});

test('Oakhollow\'s Monster Gate is now a rune gate facing the town, and it leads to the nest', () => {
  assert.deepEqual({ x: V.outer.gate.x, z: V.outer.gate.z }, { x: GATE.x, z: GATE.z });
  assert.equal(V.outer.gate.yaw, 0);
  assert.ok(V.outer.landing.z > GATE.z && Math.hypot(V.outer.landing.x - GATE.x, V.outer.landing.z - GATE.z) < 4, 'leaving lands in front of it, on the town side');
  // Walking north into the opening from the town side enters; standing beside a pillar does not.
  assert.equal(throughGate(V.outer.gate, { x: GATE.x, z: GATE.z - 0.5 }), true);
  assert.equal(throughGate(V.outer.gate, { x: GATE.x + 4, z: GATE.z - 0.5 }), false);
  assert.equal(throughGate(V.outer.gate, { x: GATE.x, z: GATE.z + 4 }), false);
  const w = src('../src/world/world.js');
  assert.match(w, /placeRuneGate\(this, \{ name: 'oakhollow-gate', x: GATE\.x, z: GATE\.z, yaw: 0 \}\)/);
  assert.doesNotMatch(w, /M\.buildGate\(/, 'the old arch is gone');
  assert.doesNotMatch(w, /portalMat/);
  assert.match(w, /return \[this\.cave, this\.volcano, this\.iceDen, this\.budgeNest, this\.tideDen, this\.fishingCharter, this\.falenstineKeep, this\.varkarnDen, this\.morrowDen, this\.bellwardenDen, this\.velthraDen, this\.skyrendDen, this\.quagmawDen, this\.grimthreshDen, this\.sobekarDen, this\.pirateCove, this\.sunlessCourt, \.\.\.\(this\.throneDens \|\| \[\]\), \.\.\.\(this\.casDens \|\| \[\]\)\]\.filter\(Boolean\);/);
  assert.match(src('../src/world/cave.js'), /game\.sky\.indoors = !den\.outdoor;/, 'daylight stays on under the open sky');
});

test('the nest has its own map, clear of the other dens and arenas', () => {
  for (const [x, z] of [[V.ox, V.oz], [V.ox + V.w - 1, V.oz + V.d - 1]]) {
    assert.equal(inVolcanoDen(x, z), false);
    assert.equal(inIceDen(x, z), false);
    assert.ok(!(x >= 800 && x < 840 && z >= 800 && z < 832), 'not the Darksycle den');
    assert.ok(x < 1600, 'not the rift or the colosseum');
  }
});

test('World 1 runs the nest: zone, landings, the Giant and thirteen guards at the right height', () => {
  assert.equal(zoneAt(V.spawn.x, V.spawn.z, 'over'), 'cave');
  assert.equal(zoneAt(V.nest.x, V.nest.z, 'over'), 'cave');
  const now = 5000;
  for (const id of ['budge-in', 'budge-out']) {
    const d = DEN_LANDINGS.find((l) => l.id === id);
    assert.ok(d, id);
    assert.equal(isPortalLanding(d.x, d.z), true);
    const r = applyMove({ x: 60, y: 3, z: 60, movedAt: now - 1000 }, { x: d.x, y: 2, z: d.z, yaw: 0 }, now);
    assert.equal(r.teleport, false, `${id} is accepted`);
  }
  const list = createMonsters();
  const guards = list.filter((m) => m.id.startsWith('nestbudge_'));
  const giant = list.filter((m) => m.type === 'giantbudgedragon');
  assert.equal(guards.length, 13);
  assert.equal(giant.length, 1);
  for (const m of [...guards, ...giant]) {
    assert.equal(m.zone, 'cave');
    assert.ok(inBudgeNest(m.x, m.z), `${m.id} is inside the nest`);
    assert.equal(m.y, budgeNestFloor(m.x, m.z), `${m.id} stands on the path`);
    assert.equal(m.maxHp, monsterHp(STATS[m.type].hp));
  }
  assert.ok(guards.every((m) => m.type === 'budgedragon'), 'the guards are Green Budge Dragons');
});

test('the Giant is the first Monster Gate boss: level 15, far bigger and tougher than its young', () => {
  assert.equal(monsterLevel('giantbudgedragon'), 15);
  assert.equal(STATS.giantbudgedragon.level, 15);
  assert.equal(STATS.giantbudgedragon.hp, MONSTER_STATS.giantbudgedragon.hp, 'World 1 uses the solo health');
  assert.ok(MONSTER_STATS.giantbudgedragon.hp >= MONSTER_STATS.budgedragon.hp * 8);
  const lower = MONSTERS.filter((m) => m.id !== 'giantbudgedragon' && ['volcanum', 'yetiking'].includes(m.id));
  for (const boss of lower) assert.ok(boss.level > 15, `${boss.id} is a later gate`);
  const mon = src('../src/entities/monsters.js');
  assert.match(mon, /type === 'giantbudgedragon' \? 2\.7 :/, 'drawn about three times a Green Budge Dragon');
  assert.match(mon, /case 'giantbudgedragon': \{\s*\[mvx, mvz\] = giantBudgeThink\(/);
  assert.match(src('../src/entities/giantBudge.js'), /export function buildGiantBudgeDragon\(\)/);
});

test('its three attacks hit everyone in their area at once, on the server and in solo play', () => {
  assert.deepEqual(Object.keys(GIANT_BUDGE_SKILLS).sort(), ['gust', 'slam', 'sweep']);
  // A tail sweep catches hunters on every side, not just the one it faces.
  const ring = [[3, 0], [-3, 0], [0, 3], [0, -3], [3.5, 3.5]];
  for (const [x, z] of ring) assert.equal(giantSkillHits('sweep', 0, 0, 0, x, z), true);
  assert.equal(giantSkillHits('sweep', 0, 0, 0, 9, 0), false);
  // The gust is a band ahead of it.
  assert.equal(giantSkillHits('gust', 0, 0, 0, 0, 8), true);
  assert.equal(giantSkillHits('gust', 0, 0, 0, 1.5, 4), true);
  assert.equal(giantSkillHits('gust', 0, 0, 0, 0, -5), false, 'not behind it');
  assert.equal(giantSkillHits('gust', 0, 0, 0, 6, 4), false, 'not beside the band');
  // The slam reaches further than the sweep.
  assert.ok(GIANT_BUDGE_SKILLS.slam.r > GIANT_BUDGE_SKILLS.sweep.r);
  assert.equal(pickGiantSkill(20, 0.5), null);
  assert.equal(pickGiantSkill(9, 0.5), 'gust');
  assert.notEqual(pickGiantSkill(3, 0, 'sweep'), 'sweep', 'never the same twice running when another reaches');
  for (const k of Object.keys(GIANT_BUDGE_SKILLS)) assert.ok(GIANT_BUDGE_STATES.has(k) && GIANT_BUDGE_STATES.has(`${k}wind`));
  for (const s of GIANT_BUDGE_STATES) assert.match(s, /^[a-z][a-z0-9_]{0,23}$/, 'a state the World 1 protocol carries');
  const server = src('../server/world.js');
  assert.match(server, /if \(monster\.type === 'giantbudgedragon'\) \{\s*this\.tickGiantBudge\(/);
  assert.match(server, /for \(const p of this\.fighters\(monster\)\) \{[\s\S]{0,200}kit\.hits\(winding,[\s\S]{0,120}this\.hurtByMonster\(monster, p, skill\.dmg, t\);/, 'every hunter in the area is hurt, of those who are in this copy of the instance');
  assert.equal(serverAnimState('giantbudgedragon', 'sweepwind'), 'sweepwind');
  assert.equal(serverAnimState('giantbudgedragon', 'attack'), 'slam');
});

test('only the Giant drops the Giant Budge Horn, and every piece of Budge gear needs exactly one', () => {
  assert.ok(MATERIALS.giantbudgehorn);
  assert.ok(MATERIAL_ORDER.includes('giantbudgehorn'));
  assert.ok(buildMaterialModel('giantbudgehorn'), 'it has a 3D model for the bag and the catalog');
  const horn = DROPS.giantbudgedragon.find((d) => d.id === 'giantbudgehorn');
  assert.ok(horn && horn.chance > 0 && horn.chance < 1, 'a chance, not a certainty');
  for (const [type, drops] of Object.entries(DROPS)) {
    if (type !== 'giantbudgedragon') assert.ok(!drops.some((d) => d.id === 'giantbudgehorn'), `${type} does not drop it`);
  }
  for (const d of dropsOf('giantbudgedragon')) assert.ok(MATERIALS[d.id] || d.id === 'bones' || d.id === 'gold', d.id);
  const budge = GEAR.filter((g) => g.monster === 'budgedragon' && Object.keys(g.recipe || {}).length);
  assert.ok(budge.filter((g) => g.type === 'weapon').length >= 10);
  assert.ok(budge.filter((g) => g.type === 'armor').length >= 5);
  for (const g of budge) {
    assert.equal(g.recipe.giantbudgehorn, 1, `${g.id} needs one Giant Budge Horn`);
    // Everything else in the recipe is dropped by the Green Budge Dragons, but for the bars a smith adds, a leatherworker's leather and plates, or a weaver's cloth.
    for (const part of Object.keys(g.recipe)) {
      const metal = barMetalFor(g.reqSmith);
      const bought = g.light ? [plateIdFor(metal.id), ...LEATHER_IDS] : [metal.barId];
      if (part !== 'giantbudgehorn' && !bought.includes(part) && !(g.tailored && part.endsWith('_cloth'))) assert.ok(DROPS.budgedragon.some((d) => d.id === part), `${g.id}: ${part} drops from Green Budge Dragons`);
    }
  }
});

test('the nest quest follows The Eternal War and opens at hunter level 15', () => {
  const q = questById('budgenest');
  assert.ok(q);
  assert.deepEqual(q.requires, ['keepassault']);
  assert.equal(q.minLevel, 15);
  assert.ok(q.steps.some((s) => s.kind === 'visit' && s.spot === 'budgenest'));
  assert.ok(q.steps.some((s) => s.kind === 'kill' && s.types?.includes('giantbudgedragon')));
  assert.ok(q.steps.some((s) => s.kind === 'kill' && s.types?.includes('budgedragon')));
  assert.match(src('../src/data/questPlaces.js'), /add\('budgenest', BUDGE_NEST\.summit\.x, BUDGE_NEST\.summit\.z,/);
  const done = Object.fromEntries(QUESTS.filter((x) => x.id !== 'budgenest').map((x) => [x.id, { started: true, done: true }]));
  const make = (level) => {
    const progress = { data: { journal: { quests: { ...done } } }, hunterLevel: level, save() {} };
    const j = new Journal(progress);
    j.rebind();
    return j;
  };
  assert.equal(make(14).status('budgenest'), 'locked', 'too low a level');
  assert.equal(make(14).start('budgenest'), null);
  assert.notEqual(make(15).status('budgenest'), 'locked', 'opens at 15');
});
