import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { MORROW_DEN as V, inMorrowDen } from '../src/data/morrowgauntDen.js';
import { MORROW_SKILLS, MORROW_STATES, MORROW_RAGE, MORROW_LUNGE, pickMorrowSkill, morrowSkillHits, tollCentre } from '../src/data/morrowgaunt.js';
import { planMorrowDen } from '../src/world/morrowgauntDen.js';
import { DEN_LANDINGS } from '../src/data/portals.js';
import { throughGate } from '../src/world/cave.js';
import { inBudgeNest } from '../src/data/budgeNest.js';
import { inTideDen } from '../src/data/tideDen.js';
import { inFishingCharter } from '../src/data/fishingCharter.js';
import { inVarkarnDen } from '../src/data/varkarnDen.js';
import { REGION, YARDS, ROADS } from '../src/data/falenstineCountry.js';
import { FALENSTINE as F } from '../src/data/falenstine.js';
import { regionTerrain } from '../src/world/falenstineLand.js';
import { MONSTERS } from '../src/data/catalog.js';
import { monsterLevel } from '../src/data/combatStats.js';
import { MONSTER_STATS } from '../src/entities/monsters.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { familyOf } from '../src/entities/mobFamilies.js';
import { QUESTS, questById } from '../src/data/quests.js';
import { STATS, createMonsters, zoneAt } from '../server/content.js';
import { World as MmoWorld } from '../server/world.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const plan = planMorrowDen();
const cell = (x, z) => Math.floor(z - V.oz) * V.w + Math.floor(x - V.ox);
const walkable = (x, z) => inMorrowDen(x, z) && plan.open[cell(x, z)] === 1;

test('a hunter can walk from the entry gate, down the passage grave, to Morrowgaunt in the burial chamber', () => {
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
  assert.ok(found, 'the passage connects the gate to the chamber');
  assert.ok(walkable(V.spawn.x, V.spawn.z) && walkable(V.nest.x, V.nest.z));
  assert.ok(walkable(V.gate.x, V.gate.z - 0.5), 'the exit gate stands on open ground');
});

test('the barrow is a map of its own in its assigned band, clear of the Rift and the other dens, and walled all round', () => {
  assert.ok(V.ox >= 1600 && V.ox + V.w <= 1690 && V.w <= 90 && V.d <= 180, 'inside x 1600..1690, at most 90 by 180');
  for (const [x, z] of [[V.ox, V.oz], [V.ox + V.w - 1, V.oz + V.d - 1], [V.nest.x, V.nest.z], [V.spawn.x, V.spawn.z]]) {
    assert.ok(!inBudgeNest(x, z) && !inTideDen(x, z) && !inFishingCharter(x, z) && !inVarkarnDen(x, z));
    assert.equal(zoneAt(x, z), 'cave');
  }
  // The Rift (x 1600..1636, z 800..836) and the colosseum (x 1700.., z 800..) never share a cell with it.
  assert.ok(V.oz >= 836, 'north of the Rift');
  assert.ok(V.ox + V.w <= 1700, 'west of the colosseum');
  for (let x = 0; x < V.w; x++) assert.equal(plan.open[x], 0, 'the far wall is closed');
  for (let z = 0; z < V.d; z++) {
    assert.equal(plan.open[z * V.w], 0);
    assert.equal(plan.open[z * V.w + V.w - 1], 0);
  }
  for (const [sx, sz] of V.stones) assert.equal(plan.open[Math.floor(sz) * V.w + Math.floor(sx)], 0, 'a standing stone of the ring');
  assert.ok(plan.vault[cell(V.nest.x, V.nest.z)], 'Morrowgaunt stands in the burial chamber');
  assert.ok(V.ring.r < V.hall.r, 'the ground it keeps to is inside the chamber');
  assert.equal(V.level, 75);
});

test('Gloamhounds run the passage and Morrowgaunt stands in the chamber, in solo play and on World 1', () => {
  assert.ok(V.guards.length >= 12);
  for (const [x, z] of V.guards) assert.ok(walkable(x, z), `a hound post at ${x},${z} is on open ground`);
  const den = src('../src/world/morrowgauntDen.js');
  assert.match(den, /V\.guards\.map\(\(\[x, z\]\) => \(\{ type: 'gloamhound', x, z, delay: 30 \}\)\)/);
  assert.match(den, /\{ type: 'morrowgaunt', x: V\.nest\.x, z: V\.nest\.z, delay: 120 \}/);
  const list = createMonsters();
  const hounds = list.filter((m) => m.type === 'gloamhound');
  const boss = list.filter((m) => m.type === 'morrowgaunt');
  assert.equal(hounds.length, V.guards.length);
  assert.equal(boss.length, 1);
  for (const m of [...hounds, ...boss]) {
    assert.ok(inMorrowDen(m.x, m.z), `${m.id} is inside the barrow`);
    assert.equal(m.y, V.floor);
    assert.equal(m.zone, 'cave');
  }
  assert.equal(STATS.morrowgaunt.hp, MONSTER_STATS.morrowgaunt.hp, 'World 1 uses the solo health');
  assert.equal(STATS.gloamhound.hp, MONSTER_STATS.gloamhound.hp);
  assert.equal(STATS.morrowgaunt.dmg, MONSTER_STATS.morrowgaunt.dmg);
  assert.equal(monsterLevel('morrowgaunt'), STATS.morrowgaunt.level);
  assert.equal(monsterLevel('gloamhound'), STATS.gloamhound.level);
  assert.ok(STATS.morrowgaunt.level > STATS.varkarn.level && STATS.morrowgaunt.hp > STATS.varkarn.hp, 'a step past Varkarn');
  assert.ok(familyOf('morrowgaunt') && familyOf('gloamhound'), 'both have a brain');
  const m = MONSTERS.find((x) => x.id === 'morrowgaunt');
  assert.ok(m && m.lore && m.desc && m.habitat.includes('Wyndmere Moor'));
  assert.ok(MONSTERS.some((x) => x.id === 'gloamhound'));
  assert.match(src('../server/combat-loot.js'), /const HEAVY = new Set\(\[[^\]]*'morrowgaunt', 'gloamhound'/);
});

test("Morrowgaunt's five attacks are marked on the ground and hit everyone in their area", () => {
  assert.deepEqual(Object.keys(MORROW_SKILLS).sort(), ['bellow', 'charge', 'stamp', 'sweep', 'toll']);
  for (const k of Object.keys(MORROW_SKILLS)) assert.ok(MORROW_STATES.has(k) && MORROW_STATES.has(`${k}wind`));
  for (const s of MORROW_STATES) assert.match(s, /^[a-z][a-z0-9_]{0,23}$/, 'a state the World 1 protocol carries');
  // The sweep, charge and bellow are bands ahead; the stamp is a ring round it; the toll a circle well ahead.
  assert.equal(morrowSkillHits('sweep', 0, 0, 0, 0, 5), true);
  assert.equal(morrowSkillHits('sweep', 0, 0, 0, 0, -4), false, 'not behind');
  assert.equal(morrowSkillHits('charge', 0, 0, 0, 0, 18), true);
  assert.equal(morrowSkillHits('charge', 0, 0, Math.PI / 2, 18, 0), true, 'the line turns with it');
  assert.equal(morrowSkillHits('charge', 0, 0, 0, 8, 8), false, 'not to the side');
  assert.equal(morrowSkillHits('stamp', 0, 0, 0, 0, -8), true);
  assert.equal(morrowSkillHits('stamp', 0, 0, 0, 0, 13), false);
  assert.equal(morrowSkillHits('bellow', 0, 0, 0, 0, 12), true);
  const c = tollCentre(0, 0, 0);
  assert.equal(morrowSkillHits('toll', 0, 0, 0, c.x, c.z), true, 'the toll lands well ahead of it');
  assert.equal(morrowSkillHits('toll', 0, 0, 0, 0, 1), false, 'stand close and it misses');
  for (let i = 0; i < 40; i++) {
    const far = pickMorrowSkill(17, i / 40, null);
    if (far) assert.equal(far, 'charge', 'only the charge reaches a hunter far off');
    const close = pickMorrowSkill(2, i / 40, null);
    assert.notEqual(close, 'toll', 'the toll is never thrown at a hunter underfoot');
  }
  assert.equal(pickMorrowSkill(40, 0.5, null), null, 'nothing reaches across the chamber');
  assert.ok(MORROW_RAGE > 1);
  assert.equal(serverAnimState('morrowgaunt', 'tollwind'), 'tollwind');
  assert.equal(serverAnimState('morrowgaunt', 'stamp'), 'stamp');
  assert.equal(serverAnimState('gloamhound', 'windup'), 'pouncewind');
  assert.equal(serverAnimState('gloamhound', 'attack'), 'pounce');
});

test('World 1: Morrowgaunt winds up, strikes every hunter in the area and keeps to its ring', () => {
  const server = src('../server/world.js');
  assert.match(server, /if \(monster\.type === 'morrowgaunt'\) \{\s*this\.tickMorrowgaunt\(/);
  const hurt = [];
  const world = Object.create(MmoWorld.prototype);
  world.players = new Map([
    ['a', { id: 'a', x: V.nest.x, y: V.floor, z: V.nest.z + 9, hp: 100 }],
    ['b', { id: 'b', x: V.nest.x - 5, y: V.floor, z: V.nest.z - 5, hp: 100 }],
    ['c', { id: 'c', x: V.nest.x + 20, y: V.floor, z: V.nest.z, hp: 100 }],
  ]);
  world.hurtByMonster = (monster, p, dmg) => hurt.push([p.id, dmg]);
  const m = { type: 'morrowgaunt', x: V.nest.x, z: V.nest.z, y: V.floor, homeX: V.nest.x, homeZ: V.nest.z, hp: 5000, maxHp: 5200, state: 'stampwind', attackAt: 900, skillYaw: 0, yaw: 0 };
  const target = world.players.get('a');
  world.tickMorrowgaunt(m, target, 9, 0, 9, 0.1, 1000);
  assert.equal(m.state, 'stamp');
  assert.deepEqual(hurt.map((h) => h[0]).sort(), ['a', 'b'], 'everyone in the ring of grave-fire, not the one across the chamber');
  assert.equal(hurt[0][1], MORROW_SKILLS.stamp.dmg);
  hurt.length = 0;
  m.state = 'tollwind';
  m.attackAt = 900;
  world.tickMorrowgaunt(m, target, 9, 0, 9, 0.1, 1000);
  assert.deepEqual(hurt.map((h) => h[0]), ['a'], 'the toll catches the hunter standing off, not the one behind it');
  m.state = 'chargewind';
  m.attackAt = 900;
  m.skillYaw = 0;
  world.tickMorrowgaunt(m, target, 9, 0, 9, 0.1, 1000);
  assert.equal(m.state, 'charge');
  assert.ok(m.z > V.nest.z + MORROW_LUNGE.charge - 5, 'the charge carries it across the chamber');
  assert.ok(Math.hypot(m.x - V.nest.x, m.z - V.nest.z) <= V.ring.r - 2 + 0.01, 'but never out of its ring');
});

test('the gate stands in a clearing on Wyndmere Moor at the end of the Barrow Track, and the jump works both ways', () => {
  const g = V.outer.gate;
  // City-local position: the north-east tile of the Falenstine Marches.
  const lx = g.x - F.ox;
  const lz = g.z - F.oz;
  assert.ok(Math.abs(lx - V.outer.local.x) < 0.01 && Math.abs(lz - V.outer.local.z) < 0.01);
  assert.ok(lx >= 300 && lx <= 420 && lz >= -280 && lz <= -160, 'on Wyndmere Moor');
  const yard = YARDS.find((y) => y.id === 'barrow');
  assert.ok(yard && lx > yard.rect[0] && lx < yard.rect[2] && lz > yard.rect[1] && lz < yard.rect[3], 'in the barrow clearing');
  const road = ROADS.find((r) => r.id === 'barrow');
  const end = road.pts[road.pts.length - 1];
  assert.ok(Math.hypot(end[0] - lx, end[1] - lz) < 6, 'the Barrow Track ends at the gate');
  // Clear, level, dry ground round the gate.
  const T = regionTerrain();
  for (let dz = -6; dz <= 6; dz += 2)
    for (let dx = -6; dx <= 6; dx += 2) {
      const i = (lz + dz + REGION.offZ) * T.size + lx + dx + REGION.offX;
      assert.ok(T.forest[i] < 0.28, `no wood at ${dx},${dz}`);
      assert.ok(T.H[i] > 1.3, 'above the water');
    }
  assert.ok(Math.hypot(V.outer.landing.x - g.x, V.outer.landing.z - g.z) < 4, 'the landing is just in front of the gate');
  assert.equal(throughGate(g, V.outer.landing), false, 'a hunter who lands there is not pulled straight back in');
  assert.equal(throughGate(g, { x: g.x - Math.sin(g.yaw) * 0.5, z: g.z - Math.cos(g.yaw) * 0.5 }), true, 'walking into it enters');
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'morrowgaunt-in' && l.x === V.spawn.x && l.z === V.spawn.z));
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'morrowgaunt-out' && l.x === V.outer.landing.x && l.z === V.outer.landing.z));
  assert.match(src('../src/world/morrowgauntDen.js'), /placeRuneGate\(world, \{ name: 'barrow-gate', x: g\.x, z: g\.z, yaw: g\.yaw \}\)/);
  const w = src('../src/world/world.js');
  assert.match(w, /this\.morrowDen = onEntry\(this, DEN_CARDS\.morrowgaunt, buildMorrowDen\);/);
  assert.match(w, /this\.placeBarrowGate\(\);/);
  assert.match(src('../src/ui/hud.js'), /cave\.kind === 'morrowgaunt'/);
});

test('the quest line sends a seasoned hunter after Varkarn to the moor gate', () => {
  const q = questById('barrow');
  assert.ok(q);
  assert.deepEqual(q.requires, ['ironhide']);
  assert.equal(q.minLevel, V.level);
  assert.ok(q.steps.some((s) => s.kind === 'visit' && s.spot === 'antleredbarrow'));
  assert.ok(q.steps.some((s) => s.kind === 'kill' && s.types?.includes('gloamhound')));
  assert.ok(q.steps.some((s) => s.kind === 'kill' && s.types?.includes('morrowgaunt')));
  assert.match(src('../src/data/questPlaces.js'), /\['antleredbarrow', MORROW_DEN, /);
  assert.ok(QUESTS.indexOf(q) > QUESTS.findIndex((x) => x.id === 'ironhide'));
});
