import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { SKYREND_DEN as V, inSkyrendDen } from '../src/data/skyrendDen.js';
import { SKYREND_SKILLS, SKYREND_STATES, SKYREND_RAGE, SKYREND_LUNGE, SKYREND_MARKS, pickSkyrendSkill, skyrendLeapTo, skyrendMarks, skyrendSkillHits } from '../src/data/skyrend.js';
import { planSkyrendDen } from '../src/world/skyrendDen.js';
import { DEN_LANDINGS } from '../src/data/portals.js';
import { throughGate } from '../src/world/cave.js';
import { inBudgeNest } from '../src/data/budgeNest.js';
import { inTideDen } from '../src/data/tideDen.js';
import { inFishingCharter } from '../src/data/fishingCharter.js';
import { inVarkarnDen } from '../src/data/varkarnDen.js';
import { inVelthraDen } from '../src/data/velthraDen.js';
import { FALENSTINE } from '../src/data/falenstine.js';
import { REGION, REGION_TILES, inRegion } from '../src/data/falenstineCountry.js';
import { regionTerrain } from '../src/world/falenstineLand.js';
import { MONSTERS, DROPS, MATERIALS, dropsOf } from '../src/data/catalog.js';
import { monsterLevel } from '../src/data/combatStats.js';
import { MONSTER_STATS } from '../src/entities/monsters.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { QUESTS, questById } from '../src/data/quests.js';
import { STATS, createMonsters, zoneAt } from '../server/content.js';
import { World as MmoWorld } from '../server/world.js';

/** The Thunderhold Aerie under Highreach Downs, Skyrend, the Tempest Gryphon, and its Stormfledglings. */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const plan = planSkyrendDen();
const cell = (x, z) => Math.floor(z - V.oz) * V.w + Math.floor(x - V.ox);
const walkable = (x, z) => inSkyrendDen(x, z) && plan.open[cell(x, z)] === 1;

test('a hunter can walk from the entry gate, up the chalk path, to Skyrend on its eyrie', () => {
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
  assert.ok(found, 'the path connects the gate to the eyrie');
  assert.ok(walkable(V.spawn.x, V.spawn.z) && walkable(V.nest.x, V.nest.z));
  assert.ok(walkable(V.gate.x, V.gate.z - 0.5), 'the exit gate stands on open ground');
  // The ring is open ground almost everywhere, so its pounces and lightning land where a hunter can stand.
  let open = 0;
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    for (const r of [4, 10, 16, V.ring.r - 2]) open += walkable(V.ring.x + Math.cos(a) * r, V.ring.z + Math.sin(a) * r) ? 1 : 0;
  }
  assert.ok(open >= 240, `${open} of 256 ring samples are open`);
  // The approach winds: the path swings well to both sides of the straight line from the gate to the eyrie.
  const xs = V.path.map(([x]) => x);
  assert.ok(Math.max(...xs) - Math.min(...xs) >= 30, 'a winding approach');
  assert.ok(V.hollows.length >= 3, 'hollows for the packs');
});

test('the aerie is a map of its own, clear of the other dens, and walled all round', () => {
  for (const [x, z] of [[V.ox, V.oz], [V.ox + V.w - 1, V.oz + V.d - 1], [V.nest.x, V.nest.z]]) {
    assert.ok(!inBudgeNest(x, z) && !inTideDen(x, z) && !inFishingCharter(x, z) && !inVarkarnDen(x, z) && !inVelthraDen(x, z));
    assert.equal(zoneAt(x, z), 'cave');
  }
  for (let x = 0; x < V.w; x++) assert.equal(plan.open[x], 0, 'the far wall is closed');
  for (let z = 0; z < V.d - 12; z++) {
    assert.equal(plan.open[z * V.w], 0);
    assert.equal(plan.open[z * V.w + V.w - 1], 0);
  }
  for (const [px, pz] of V.pillars) assert.equal(plan.open[pz * V.w + px], 0, 'a lightning spire stands on the eyrie');
  assert.ok(plan.hall[cell(V.nest.x, V.nest.z)], 'Skyrend roosts on the eyrie');
  assert.ok(V.ring.r < V.hall.r, 'the ground it keeps to is inside the eyrie');
  assert.ok(V.ring.r >= 22, 'a large arena');
});

test('Stormfledglings guard the path and Skyrend waits on the eyrie, in solo play and on World 1', () => {
  assert.ok(V.guards.length >= 12);
  for (const [x, z] of V.guards) assert.ok(walkable(x, z), `a stormfledgling post at ${x},${z} is on open ground`);
  const den = src('../src/world/skyrendDen.js');
  assert.match(den, /V\.guards\.map\(\(\[x, z\]\) => \(\{ type: 'stormfledgling', x, z, delay: 30 \}\)\)/);
  assert.match(den, /\{ type: 'skyrend', x: V\.nest\.x, z: V\.nest\.z, delay: 120 \}/);
  const list = createMonsters();
  const pack = list.filter((m) => m.type === 'stormfledgling');
  const boss = list.filter((m) => m.type === 'skyrend');
  assert.equal(pack.length, V.guards.length);
  assert.equal(boss.length, 1);
  for (const m of [...pack, ...boss]) {
    assert.ok(inSkyrendDen(m.x, m.z), `${m.id} is inside the aerie`);
    assert.equal(m.y, V.floor);
    assert.equal(m.zone, 'cave');
  }
  assert.equal(STATS.skyrend.hp, 5600);
  assert.equal(STATS.skyrend.dmg, 18);
  assert.equal(STATS.skyrend.level, 400);
  assert.equal(STATS.stormfledgling.level, 190);
  assert.equal(STATS.stormfledgling.hp, 640);
  assert.equal(STATS.skyrend.hp, MONSTER_STATS.skyrend.hp, 'World 1 uses the solo health');
  assert.equal(STATS.stormfledgling.hp, MONSTER_STATS.stormfledgling.hp);
  assert.equal(monsterLevel('skyrend'), STATS.skyrend.level);
  assert.equal(monsterLevel('stormfledgling'), STATS.stormfledgling.level);
  assert.ok(STATS.skyrend.hp > STATS.velthra.hp && STATS.skyrend.level > STATS.velthra.level, 'above Velthra');
  assert.ok(MONSTERS.some((m) => m.id === 'skyrend') && MONSTERS.some((m) => m.id === 'stormfledgling'));
  assert.match(src('../server/combat-loot.js'), /const HEAVY = new Set\(\[[^\]]*'skyrend', 'stormfledgling'/);
});

test("Skyrend's attacks are marked on the ground, hit everyone in their area, and it has six of them", () => {
  assert.deepEqual(Object.keys(SKYREND_SKILLS).sort(), ['clap', 'gale', 'pounce', 'rake', 'storm', 'tempest']);
  for (const k of Object.keys(SKYREND_SKILLS)) assert.ok(SKYREND_STATES.has(k) && SKYREND_STATES.has(`${k}wind`));
  for (const s of SKYREND_STATES) assert.match(s, /^[a-z][a-z0-9_]{0,23}$/, 'a state the World 1 protocol carries');
  // Rake and gale are bands ahead of it; the clap a ring round it; the pounce lands ahead; lightning on its marks.
  assert.equal(skyrendSkillHits('rake', 0, 0, 0, 0, 4), true);
  assert.equal(skyrendSkillHits('rake', 0, 0, 0, 0, -4), false, 'not behind');
  assert.equal(skyrendSkillHits('gale', 0, 0, 0, 3.5, 12), true, 'a long, wide band');
  assert.equal(skyrendSkillHits('gale', 0, 0, Math.PI / 2, 12, 0), true, 'the band turns with it');
  assert.equal(skyrendSkillHits('clap', 0, 0, 0, -8, 0), true);
  assert.equal(skyrendSkillHits('clap', 0, 0, 0, 0, 12), false);
  assert.equal(skyrendSkillHits('pounce', 0, 0, 0, 0, SKYREND_SKILLS.pounce.lunge), true, 'where it lands');
  assert.equal(skyrendSkillHits('pounce', 0, 0, 0, 0, 0), false, 'not where it took off');
  // Lightning lands on its marks and nowhere between them.
  assert.equal(SKYREND_MARKS.storm.length, 8);
  for (const m of skyrendMarks('storm', 0, 0, 0)) assert.equal(skyrendSkillHits('storm', 0, 0, 0, m.x, m.z), true);
  assert.equal(skyrendSkillHits('storm', 0, 0, 0, 0, 0), false, 'not under its own feet');
  assert.equal(skyrendSkillHits('storm', 0, 0, 0, 0, -10), false, 'not behind');
  const turned = skyrendMarks('storm', 0, 0, Math.PI / 2);
  assert.ok(turned.every((m) => m.x > 0), 'the marks turn with it');
  assert.ok(skyrendMarks('tempest', 0, 0, 0).length >= 12, 'two rings of lightning when it rages');
  assert.equal(skyrendSkillHits('tempest', 0, 0, 0, 0, 5.2), true);
  // A pounce never carries it out of its ring.
  for (let i = 0; i < 16; i++) {
    const yaw = (i / 16) * Math.PI * 2;
    const at = skyrendLeapTo(V.ring.x + Math.sin(yaw) * 15, V.ring.z + Math.cos(yaw) * 15, yaw, V.ring);
    assert.ok(Math.hypot(at.x - V.ring.x, at.z - V.ring.z) <= V.ring.r - 2 + 1e-6);
  }
  assert.ok(SKYREND_LUNGE.pounce > 0);
  // The tempest only once it rages; the pounce and storm only at a hunter some way off.
  for (let i = 0; i < 40; i++) {
    assert.notEqual(pickSkyrendSkill(5, i / 40, null, false), 'tempest');
    assert.notEqual(pickSkyrendSkill(3, i / 40, null, true), 'pounce');
    assert.notEqual(pickSkyrendSkill(3, i / 40, null, true), 'storm');
  }
  assert.ok(Array.from({ length: 40 }, (_, i) => pickSkyrendSkill(5, i / 40, null, true)).includes('tempest'));
  assert.equal(pickSkyrendSkill(40, 0.5, null), null, 'nothing reaches across the eyrie');
  assert.ok(SKYREND_RAGE > 1);
  assert.equal(serverAnimState('skyrend', 'galewind'), 'galewind');
  assert.equal(serverAnimState('skyrend', 'storm'), 'storm');
  assert.equal(serverAnimState('skyrend', 'windup'), 'rakewind');
  assert.equal(serverAnimState('stormfledgling', 'windup'), 'peckwind');
});

test('World 1: Skyrend winds up, strikes every hunter in the area, pounces, and keeps to its ring', () => {
  const server = src('../server/world.js');
  assert.match(server, /if \(monster\.type === 'skyrend'\) \{\s*this\.tickSkyrend\(/);
  const hurt = [];
  const world = Object.create(MmoWorld.prototype);
  world.players = new Map([
    ['a', { id: 'a', x: V.nest.x, y: V.floor, z: V.nest.z + 5, hp: 100 }],
    ['b', { id: 'b', x: V.nest.x + 2.5, y: V.floor, z: V.nest.z + 11, hp: 100 }],
    ['c', { id: 'c', x: V.nest.x + 20, y: V.floor, z: V.nest.z, hp: 100 }],
  ]);
  world.hurtByMonster = (monster, p, dmg) => hurt.push([p.id, dmg]);
  const m = { type: 'skyrend', x: V.nest.x, z: V.nest.z, y: V.floor, homeX: V.nest.x, homeZ: V.nest.z, hp: 5000, maxHp: 5600, state: 'galewind', attackAt: 900, skillYaw: 0, yaw: 0, lastHurtAt: 1000 };
  const target = world.players.get('a');
  world.tickSkyrend(m, target, 5, 0, 5, 0.1, 1000);
  assert.equal(m.state, 'gale');
  assert.deepEqual(hurt.map((h) => h[0]).sort(), ['a', 'b'], 'both hunters in the gale, not the one across the eyrie');
  assert.equal(hurt[0][1], SKYREND_SKILLS.gale.dmg);
  // The pounce is judged where it lands, and carries it there, never out of its ring.
  hurt.length = 0;
  m.x = V.nest.x;
  m.z = V.nest.z + 8;
  m.state = 'pouncewind';
  m.attackAt = 900;
  const land = skyrendLeapTo(m.x, m.z, 0, V.ring);
  world.players.get('a').z = land.z;
  world.players.get('b').z = m.z - 3;
  world.players.get('b').x = m.x;
  world.tickSkyrend(m, target, 5, 0, 5, 0.1, 1000);
  assert.equal(m.state, 'pounce');
  assert.deepEqual(hurt.map((h) => h[0]), ['a'], 'only the hunter where it lands');
  assert.ok(m.z > V.nest.z + 9, 'the pounce carries it forward');
  assert.ok(Math.hypot(m.x - V.ring.x, m.z - V.ring.z) <= V.ring.r, 'inside the ring');
  // The storm lands on its marks: a hunter on a mark is struck, one beside it is not.
  hurt.length = 0;
  m.x = V.nest.x;
  m.z = V.nest.z;
  m.state = 'stormwind';
  m.attackAt = 900;
  const [mark] = skyrendMarks('storm', m.x, m.z, 0);
  world.players.get('a').x = mark.x;
  world.players.get('a').z = mark.z;
  world.players.get('b').x = m.x + 9;
  world.players.get('b').z = m.z - 6;
  world.tickSkyrend(m, target, 6, 0, 6, 0.1, 1000);
  assert.equal(m.state, 'storm');
  assert.deepEqual(hurt.map((h) => h[0]), ['a']);
  // A hunter outside the ring is not walked to.
  m.state = 'chase';
  m.recoverAt = 0;
  m.x = V.ring.x;
  m.z = V.ring.z + V.ring.r - 2.5;
  const before = m.z;
  world.tickSkyrend(m, { x: m.x, z: V.ring.z + V.ring.r + 30, hp: 100 }, 32.5, 0, 32.5, 0.5, 5000);
  assert.ok(Math.hypot(m.x - V.nest.x, m.z - V.nest.z) <= V.ring.r, 'still inside the ring');
  assert.ok(m.z <= before + 0.01);
});

test('the gate stands on the open down of Highreach Downs and the jump is accepted both ways', () => {
  const g = V.outer.gate;
  assert.ok(inRegion(g.x, g.z), 'inside the Falenstine Marches');
  // Highreach Downs is the north-west tile of the Marches (REGION_TILES row 0, column 0).
  assert.equal(REGION_TILES[0][0], 'Highreach Downs');
  assert.ok(V.outer.local.x >= -144 && V.outer.local.x < 0 && V.outer.local.z >= -288 && V.outer.local.z < -144, 'on Highreach Downs');
  assert.equal(g.x, FALENSTINE.ox + V.outer.local.x);
  assert.equal(g.z, FALENSTINE.oz + V.outer.local.z);
  // Open, flat, walkable ground: no trees, no water, and the land barely rises round it.
  const T = regionTerrain();
  const heights = [];
  for (let dz = -6; dz <= 6; dz += 2)
    for (let dx = -6; dx <= 6; dx += 2) {
      const i = (V.outer.local.z + dz + REGION.offZ) * T.size + V.outer.local.x + dx + REGION.offX;
      assert.ok(T.forest[i] < 0.28, `no forest at ${dx},${dz}`);
      heights.push(T.H[i]);
    }
  assert.ok(Math.max(...heights) - Math.min(...heights) < 1.5, 'flat ground round the gate');
  assert.ok(Math.hypot(V.outer.landing.x - g.x, V.outer.landing.z - g.z) < 4, 'the landing is just in front of the gate');
  assert.equal(throughGate(g, V.outer.landing), false, 'a hunter who lands there is not pulled straight back in');
  assert.equal(throughGate(g, { x: g.x - Math.sin(g.yaw) * 0.5, z: g.z - Math.cos(g.yaw) * 0.5 }), true, 'walking into it from the down enters');
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'skyrend-in' && l.x === V.spawn.x && l.z === V.spawn.z));
  assert.ok(DEN_LANDINGS.some((l) => l.id === 'skyrend-out' && l.x === V.outer.landing.x && l.z === V.outer.landing.z));
  assert.match(src('../src/world/skyrendDen.js'), /placeRuneGate\(world, \{ name: 'aerie-gate', x: g\.x, z: g\.z, yaw: g\.yaw \}\)/);
  const w = src('../src/world/world.js');
  assert.match(w, /this\.skyrendDen = buildSkyrendDen\(this\);/);
  assert.match(w, /this\.placeAerieGate\(\);/);
  assert.match(src('../src/ui/hud.js'), /cave\.kind === 'skyrend'/);
  // Arches over the path fade as the hunter passes under them, so the follow camera never loses sight of them.
  assert.match(src('../src/world/skyrendDen.js'), /update\(dt, at = null\) \{[^]*?archGroups\) a\.visible = Math\.hypot\(/);
});

test('Skyrend and the Stormfledglings drop what the Tempest gear is made of', () => {
  for (const type of ['skyrend', 'stormfledgling']) {
    assert.ok(DROPS[type]?.length, `${type} has drops`);
    for (const d of dropsOf(type)) assert.ok(MATERIALS[d.id] || d.id === 'bones' || d.id === 'gold', d.id);
  }
});

test('the quest line sends a hunter who has beaten Varkarn up onto Highreach Downs', () => {
  const q = questById('thunderhold');
  assert.ok(q);
  assert.equal(q.giver, 'Mira');
  assert.deepEqual(q.requires, ['ironhide']);
  assert.equal(q.minLevel, V.level);
  assert.ok(q.steps.some((s) => s.kind === 'visit' && s.spot === 'thunderholdaerie'));
  assert.ok(q.steps.some((s) => s.kind === 'kill' && s.types?.includes('stormfledgling')));
  assert.ok(q.steps.some((s) => s.kind === 'kill' && s.types?.includes('skyrend')));
  assert.match(src('../src/data/questPlaces.js'), /\['thunderholdaerie', SKYREND_DEN, /);
  assert.ok(QUESTS.indexOf(q) > QUESTS.findIndex((x) => x.id === 'ironhide'));
});
