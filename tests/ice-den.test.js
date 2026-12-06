import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { ICE_DEN as V, inIceDen } from '../src/data/iceDen.js';
import { inVolcanoDen } from '../src/data/volcanoDen.js';
import { DEN_LANDINGS, isPortalLanding } from '../src/data/portals.js';
import { planIceDen } from '../src/world/iceDen.js';
import { ARCTIC_SPECS } from '../src/world/arctic.js';
import { CEILING_SPIKES, spikeTargets } from '../src/world/volcanoSpikes.js';
import { MONSTERS, DROPS, MATERIALS, GEAR_DROPS, dropsOf, gearById } from '../src/data/catalog.js';
import { monsterLevel, monsterHp } from '../src/data/combatStats.js';
import { MONSTER_STATS } from '../src/entities/monsters.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { buildWeaponVoxels } from '../src/entities/weaponModels.js';
import { buildYetiKing } from '../src/entities/yeti.js';
import { STATS, STARTER_TX, STARTER_TZ, TILE_SIZE, createMonsters, zoneAt } from '../server/content.js';
import { applyMove } from '../server/limits.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const plan = planIceDen();
const cell = (x, z) => Math.floor(z - V.oz) * V.w + Math.floor(x - V.ox);
const walkable = (x, z) => inIceDen(x, z) && plan.open[cell(x, z)] === 1 && plan.deep[cell(x, z)] === 0;

test('a hunter can walk from the entry gate, down the long ice cave, to the Yeti King', () => {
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
      const i = nz * V.w + nx;
      if (!plan.open[i] || plan.deep[i]) continue;
      seen.set(`${nx},${nz}`, d + 1);
      queue.push([nx, nz]);
    }
  }
  const length = seen.get(goal.join());
  assert.ok(length != null, 'the King is reachable on foot');
  assert.ok(length >= 100, `the cave is lengthy (${length} steps)`);
});

test('the hall: a frozen lake you can walk on, crevasses you cannot, and the throne at the far end', () => {
  assert.equal(walkable(V.lake.x, V.lake.z), true, 'the lake is solid ice');
  assert.equal(plan.lake[cell(V.lake.x, V.lake.z)], 1);
  for (const [cx, cz] of V.crevasses) assert.equal(walkable(V.ox + cx, V.oz + cz), false, 'a crevasse drops away');
  assert.ok(V.nest.z < V.lake.z - V.lake.r, 'the King sits beyond the lake');
  assert.ok(V.spawn.z > V.hall.z + V.hall.r + 40, 'the entry is a long way from the hall');
  assert.equal(walkable(V.nest.x, V.nest.z), true);
  assert.ok(V.icefalls.length >= 3 && V.pillars.length >= 4);
});

test('the Giant Snow Wolves guard the cave on open ground, like the Lava Budge Dragons', () => {
  for (const [x, z] of V.wolves) assert.ok(walkable(x, z), `wolf post ${x},${z}`);
  assert.equal(V.wolves.length, 14);
  assert.ok(V.wolves.filter(([, z]) => z > V.oz + V.d / 2).length >= 6, 'the guards line the cave, not just the hall');
});

test('the gate stands at the top of Rimefang Mesa, where the yetis nest, and leaving lands in front of it', () => {
  const spec = ARCTIC_SPECS.rimefang;
  const x0 = (6 - STARTER_TX) * TILE_SIZE;
  const z0 = (3 - STARTER_TZ) * TILE_SIZE;
  const P = { x: x0 + spec.mesa.cx + 0.5, z: z0 + spec.mesa.cz + 0.5 };
  const a = spec.mesa.ramp;
  // The same formula the world builder uses in placeRuneGates.
  assert.ok(Math.abs(V.outer.gate.x - (P.x + Math.cos(a) * 10.5)) < 0.01);
  assert.ok(Math.abs(V.outer.gate.z - (P.z + Math.sin(a) * 10.5)) < 0.01);
  assert.ok(Math.abs(V.outer.gate.yaw - Math.atan2(Math.cos(a), Math.sin(a))) < 0.001);
  assert.ok(Math.hypot(V.outer.landing.x - P.x, V.outer.landing.z - P.z) < spec.mesa.rTop, 'the landing is on the summit');
  assert.ok(Math.hypot(V.outer.landing.x - V.outer.gate.x, V.outer.landing.z - V.outer.gate.z) < 4);
  assert.match(src('../src/world/world.js'), /placeRuneGate\(this, \{ name: 'yeti-gate', x: P\.x \+ Math\.cos\(a\) \* 10\.5, z: P\.z \+ Math\.sin\(a\) \* 10\.5, yaw: Math\.atan2\(Math\.cos\(a\), Math\.sin\(a\)\) \}\)/);
});

test('the den has its own map, clear of the other dens and arenas', () => {
  for (const [x, z] of [[V.ox, V.oz], [V.ox + V.w - 1, V.oz + V.d - 1]]) {
    assert.equal(inVolcanoDen(x, z), false);
    assert.ok(!(x >= 800 && x < 840 && z >= 800 && z < 832), 'not the Darksycle den');
    assert.ok(x < 1600, 'not the rift or the colosseum');
  }
});

test('World 1 runs the den: zone, landings, the King and fourteen Giant Snow Wolves', () => {
  assert.equal(zoneAt(V.spawn.x, V.spawn.z, 'over'), 'cave');
  assert.equal(zoneAt(V.nest.x, V.nest.z, 'over'), 'cave');
  const ids = DEN_LANDINGS.map((d) => d.id);
  assert.ok(ids.includes('ice-in') && ids.includes('ice-out'));
  const now = 5000;
  for (const id of ['ice-in', 'ice-out']) {
    const d = DEN_LANDINGS.find((l) => l.id === id);
    assert.equal(isPortalLanding(d.x, d.z), true);
    const r = applyMove({ x: 60, y: 3, z: 60, movedAt: now - 1000 }, { x: d.x, y: 2, z: d.z, yaw: 0 }, now);
    assert.equal(r.teleport, false, `${id} is accepted`);
  }
  const list = createMonsters();
  // The den's own pack; Giant Snow Wolves also roam the open ice of Casindora.
  const wolves = list.filter((m) => m.type === 'giantsnowwolf' && !m.id.startsWith('wild_'));
  const king = list.filter((m) => m.type === 'yetiking');
  assert.equal(wolves.length, 14);
  assert.equal(king.length, 1);
  for (const m of [...wolves, ...king]) {
    assert.equal(m.zone, 'cave');
    assert.ok(inIceDen(m.x, m.z), `${m.id} is inside the den`);
    assert.equal(m.maxHp, monsterHp(STATS[m.type].hp));
  }
  assert.equal(serverAnimState('giantsnowwolf', 'attack'), 'snap');
  assert.equal(serverAnimState('giantsnowwolf', 'windup'), 'snapwind');
  assert.equal(serverAnimState('yetiking', 'attack'), 'rake1');
  assert.equal(serverAnimState('yetiking', 'windup'), 'rakewind');
});

test('levels: the wolves are 150, the King is 300 and the largest of the yetis', () => {
  assert.equal(monsterLevel('giantsnowwolf'), 150);
  assert.equal(monsterLevel('yetiking'), 300);
  assert.equal(MONSTERS.find((m) => m.id === 'yetiking').level, 300);
  assert.equal(STATS.giantsnowwolf.level, 150);
  assert.equal(STATS.yetiking.level, 300);
  assert.equal(STATS.yetiking.hp, MONSTER_STATS.yetiking.hp, 'World 1 uses the solo health');
  assert.equal(STATS.giantsnowwolf.hp, MONSTER_STATS.giantsnowwolf.hp);
  assert.ok(MONSTER_STATS.yetiking.hp > MONSTER_STATS.snowyeti.hp * 10);
  const mon = src('../src/entities/monsters.js');
  assert.match(mon, /type === 'yetiking' \? 3\.2 :/, 'drawn bigger than a Snow Yeti (2)');
  assert.match(mon, /case 'snowyeti':\s*case 'yetiking': \{/, 'fights with the yeti brain');
});

test('the King wears a frozen crown and carries a giant frozen axe, and drops it one kill in a hundred', () => {
  const yeti = src('../src/entities/yeti.js');
  assert.match(yeti, /export function buildYetiKing\(\)/);
  // The King has his own sculpt on the Snow Yeti's skeleton: the crown and the axe are built there.
  const king = src('../src/entities/yetiKing.js');
  assert.match(king, /headG\.add\(crown\)/);
  assert.match(king, /buildWeaponVoxels\('yetikingaxe'\)/);
  assert.match(king, /parts\.elbowR\.add\(grip\)/);
  const built = buildYetiKing();
  assert.ok(built.parts.crown && built.parts.axe, 'crown on his head and axe in his fist');
  for (const k of ['body', 'head', 'jaw', 'cloth', 'armL', 'armR', 'elbowL', 'elbowR', 'legL', 'legR', 'kneeL', 'kneeR']) assert.ok(built.parts[k], `Snow Yeti part ${k}`);
  const axe = buildWeaponVoxels('yetikingaxe');
  assert.ok(axe && axe.M.sz > 150, 'a long haft');
  const gear = gearById('yetikingaxe');
  assert.equal(gear.type, 'weapon');
  assert.equal(gear.monster, 'yetiking');
  assert.equal(gear.found, true);
  assert.equal(gear.item.style, 'twohand');
  assert.deepEqual(GEAR_DROPS.yetiking, [{ id: 'yetikingaxe', chance: 0.01 }]);
  for (const t of ['giantsnowwolf', 'yetiking']) {
    for (const d of DROPS[t]) assert.ok(MATERIALS[d.id], d.id);
    assert.ok(dropsOf(t).some((d) => d.id === 'bones'));
  }
});

test('the King brings icicles down from the roof of the hall: telegraphed, on open ground, never on him', () => {
  const den = { walkable };
  let seed = 3;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const P = { x: V.lake.x + 4, z: V.lake.z - 6 };
  const king = { x: V.nest.x, z: V.nest.z };
  const t = spikeTargets(den, P, { x: 0, z: -1.2 }, king, 6, rng);
  assert.ok(t.length >= 4);
  for (const q of t) {
    assert.ok(walkable(q.x, q.z));
    assert.ok(Math.hypot(q.x - king.x, q.z - king.z) > 4);
  }
  const s = src('../src/world/volcanoSpikes.js');
  assert.match(s, /boss: 'yetiking',\s*area: ICE_DEN\.hall,\s*build: buildIcicle,/);
  assert.match(s, /for \(const den of w\?\.dens \|\| \[\]\) if \(CEILINGS\[den\.kind\]\) updateDen\(game, w, den, dt\);/);
  assert.ok(CEILING_SPIKES.warn >= 1.2);
  const d = src('../src/world/iceDen.js');
  for (const marker of ['frozen lake', 'crevasses', 'frozen falls', 'roof light', 'cold mist', 'Icicles hang from the lip of every wall', "The Yeti King's throne"]) assert.ok(d.includes(marker), marker);
});

test('the World 1 database migration only adds the Yeti King axe to the gear rewards', () => {
  const before = src('../supabase/migrations/20261201025044_world_reward_attack_defense_xp.sql');
  const after = src('../supabase/migrations/20261201133921_world_reward_yeti_king_axe.sql');
  const fn = (s) => s.slice(s.indexOf('create or replace function public.grant_world_reward('));
  const list = "'holyhelm','holychest','holyarms','holylegs','holyboots','holyhammer','ashenbrand'\n";
  const next = "'holyhelm','holychest','holyarms','holylegs','holyboots','holyhammer','ashenbrand',\n      'yetikingaxe'\n";
  assert.ok(fn(before).includes(list));
  assert.equal(fn(after), fn(before).replace(list, next), 'nothing else in grant_world_reward changes');
  // Every gear drop World 1 can roll is on the newest list (later migrations only ever add to it).
  const newest = src('../supabase/migrations/20261205130000_world_reward_casindora_round2_drops.sql');
  const fnAny = (s) => s.slice(s.search(/create or replace function public\.grant_world_reward\(/i));
  for (const drops of Object.values(GEAR_DROPS)) for (const d of drops) assert.ok(fnAny(newest).includes(`'${d.id}'`), `${d.id} can be granted`);
});
