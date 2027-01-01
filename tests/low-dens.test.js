import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { DEN_LANDINGS } from '../src/data/portals.js';
import { createMonsters } from '../server/content.js';
import { REWARD_GEAR } from '../server/persistence/rewardGear.js';
import { continentAt } from '../src/world/continents.js';
import { CAS_MAP_MARKS } from '../src/data/casindora.js';
import { CAS_DENS, casDenCell, planDen } from '../src/data/casindoraDens.js';
import { gearById, GEAR_DROPS, MATERIALS, MONSTERS } from '../src/data/catalog.js';
import { GOODS } from '../src/data/gathering.js';
import { CISTERN, GRAND_BOSSES, GRAND_MOBS, RIMEWAKE, SQUIBWORKS, UNDERCAP } from '../src/data/grandBosses.js';
import { LOW_PIECE_CHANCE } from '../src/data/grandGear.js';
import { instanceById, scaleToInstance } from '../src/data/instances.js';
import { LOW_BOSSES, LOW_MOBS } from '../src/data/lowBosses.js';
import { LOW_CAS_DENS } from '../src/data/lowCasDens.js';
import { LOW_DENS } from '../src/data/lowDens.js';
import { LOW_DROPS } from '../src/data/lowGear.js';
import { LOW_QUESTS } from '../src/data/lowQuests.js';
import { QUEST_PLACES } from '../src/data/questPlaces.js';
import { QUEST_BY_ID } from '../src/data/quests.js';

/**
 * Noreldin's two instances for younger hunters (src/data/lowDens.js): the Rimewake under Icewind Reach for a hunter of
 * twenty, and the Dry Cistern by the Oasis for one of thirty. And Casindora's two (src/data/lowCasDens.js): the Undercap
 * under the woods by Thalindel for one of twenty-five, and the Squibworks south of Copperhold's road for one of thirty-five.
 */
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const KITS = { rimewake: RIMEWAKE, drycistern: CISTERN, undercap: UNDERCAP, squibworks: SQUIBWORKS };
const DENS = [...LOW_DENS, ...LOW_CAS_DENS];
const LEVEL = { rimewake: 20, drycistern: 30, undercap: 25, squibworks: 35 };
const MASTER = { rimewake: 'rimejarl', drycistern: 'viperqueen', undercap: 'bolete', squibworks: 'bangbottle' };

/** The cells a hunter can walk to from the gate, wards in `gates` standing. */
function reach(den, gates = []) {
  const { W } = planDen(den), seen = new Set(), key = (x, z) => z * W + x;
  const shut = (x, z) => gates.some((g) => { const dx = den.ox + x + 0.5 - g.x, dz = den.oz + z + 0.5 - g.z; return Math.abs(dx * g.nx + dz * g.nz) < 1 && Math.abs(dx * g.nz - dz * g.nx) < g.half; });
  const run = [[Math.floor(den.spawn.x), Math.floor(den.spawn.z)]];
  seen.add(key(...run[0]));
  for (const [x, z] of run) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const X = x + dx, Z = z + dz;
    if (seen.has(key(X, Z)) || shut(X, Z) || !casDenCell(den.ox + X + 0.5, den.oz + Z + 0.5)?.open) continue;
    seen.add(key(X, Z)); run.push([X, Z]);
  }
  return (x, z) => seen.has(key(Math.floor(x - den.ox), Math.floor(z - den.oz)));
}

for (const den of DENS) {
  const land = LOW_DENS.includes(den) ? 'Noreldin' : 'Casindora';
  const kit = KITS[den.kind], posts = kit.posts();
  const bosses = Object.keys(LOW_BOSSES).filter((t) => LOW_BOSSES[t].den === den.kind);

  test(`${den.name}: level ${LEVEL[den.kind]}, on ${land}, three bosses, nobody above its level`, () => {
    assert.equal(den.land ?? 'Casindora', land);
    assert.equal(CAS_DENS[den.kind], den);
    assert.equal(den.level, LEVEL[den.kind]);
    assert.equal(bosses.length, 3);
    assert.deepEqual(bosses.filter((t) => LOW_BOSSES[t].main), [MASTER[den.kind]]);
    const top = LEVEL[den.kind];
    const guards = Object.keys(LOW_MOBS).filter((t) => LOW_MOBS[t].den === den.kind);
    for (const t of bosses) assert.ok(LOW_BOSSES[t].level <= top && LOW_BOSSES[t].level >= top - 1, `${t} is of the instance's level`);
    // Once the guild master sets any instance's level, all are tiered: the guards must count as guards, not as named bosses.
    const at = (t) => scaleToInstance(instanceById(den.kind), t, (LOW_BOSSES[t] || LOW_MOBS[t]).level, top, top);
    const least = Math.min(...bosses.map((t) => at(t).hp));
    for (const t of guards) assert.ok(at(t).hp < least / 2 && at(t).level >= top * 0.4 && at(t).level < top * 0.6, `${t} is tiered as a guard`);
    for (const t of bosses) assert.equal(posts.filter((p) => p.type === t).length, 1, `one ${t}`);
    for (const p of posts) assert.equal((GRAND_MOBS[p.type] || GRAND_BOSSES[p.type]).den, den.kind);
    assert.equal(instanceById(den.kind).boss, MASTER[den.kind]);
  });

  test(`${den.name}: every hall can be walked to, and each ward shuts the way until its crew is down`, () => {
    const open = reach(den);
    for (const p of posts) assert.ok(open(p.x, p.z), `${p.type} can be walked to`);
    const wards = kit.gates;
    assert.equal(wards.length, 2);
    const boss = posts.find((p) => p.type === MASTER[den.kind]);
    for (const w of wards) assert.ok(!reach(den, [w])(boss.x, boss.z), 'one ward shut keeps the master in');
    for (const crew of [1, 2]) assert.ok(posts.some((p) => p.crew === crew), `crew ${crew} stands`);
    // The first crew can be reached with every ward shut; the second only once the first ward is open.
    const shut = reach(den, wards);
    for (const p of posts) assert.equal(shut(p.x, p.z), p.crew === 1, `${p.type} is on its own side of the wards`);
  });

  test(`${den.name}: World 1 posts it, lets a hunter in and out, and its gate stands on ${land}`, () => {
    const g = den.outer.gate;
    if (land === 'Noreldin') assert.ok(g.x > -720 && g.x < 720 && g.z > -720 && g.z < 720, 'on Noreldin');
    else assert.equal(continentAt(g.x), 'casindora');
    for (const way of ['in', 'out']) assert.ok(DEN_LANDINGS.some((l) => l.id === `${den.kind}-${way}`));
    const here = createMonsters().filter((m) => m.x > den.ox && m.x < den.ox + den.w && m.z > den.oz && m.z < den.oz + den.d);
    assert.equal(here.length, posts.length);
    for (const m of createMonsters()) if (m.zone !== 'cave') assert.ok(Math.hypot(m.x - g.x, m.z - g.z) > 12, `${m.id} is posted clear of the gate`);
  });

  test(`${den.name}: every class goes home with something, and the walk-in gear is at the hunter's own level`, () => {
    const ids = bosses.flatMap((t) => (GEAR_DROPS[t] || []).map((d) => ({ ...d, boss: t })));
    const found = ids.filter((d) => !gearById(d.id).instance).map((d) => ({ ...d, g: gearById(d.id) }));
    for (const { id, chance, g } of found) {
      assert.equal(chance, ['neck', 'ring', 'cape'].includes(g.slot) ? LOW_PIECE_CHANCE / 2 : LOW_PIECE_CHANCE, id);
      assert.ok(REWARD_GEAR.has(id), `World 1 may grant ${id}`);
      const asks = Object.entries(g).filter(([k]) => /^req[A-Z]/.test(k)).map(([, v]) => v);
      assert.ok(asks.length && Math.max(...asks) <= LEVEL[den.kind], `${id} can be worn at ${LEVEL[den.kind]}`);
      assert.ok(g.name.length > 3 && g.desc.length > 40, `${id} is described`);
    }
    const arms = found.filter((d) => d.g.type === 'weapon').map((d) => d.g);
    assert.equal(arms.length, 5, 'five weapons');
    assert.deepEqual([...new Set(arms.map((g) => g.cls))].sort(), ['mage', 'paladin', 'ranger', 'rogue', 'warrior'], 'one for each class');
    for (const t of [...bosses, ...Object.keys(LOW_MOBS).filter((m) => LOW_MOBS[m].den === den.kind)]) {
      assert.ok(LOW_DROPS[t]?.length, `${t} leaves something for the pack`);
      for (const { id } of LOW_DROPS[t]) assert.ok(MATERIALS[id] || GOODS[id], id);
      assert.ok(MONSTERS.find((m) => m.id === t)?.desc.length > 80, `${t} has a page in the catalog`);
    }
  });
}

test('the four are no bigger than a short evening, clear of every other den, and named on the map', () => {
  for (const den of DENS) {
    assert.ok(den.w * den.d <= 160 * 220);
    for (const [name, o] of Object.entries(CAS_DENS)) {
      if (o === den) continue;
      const apart = Math.max(o.ox - (den.ox + den.w), den.ox - (o.ox + o.w), o.oz - (den.oz + den.d), den.oz - (o.oz + o.d));
      assert.ok(apart >= 90, `${den.kind} lies clear of ${name}`);
    }
    assert.ok(QUEST_PLACES[`${den.kind}-gate`], 'a quest can send a hunter to its gate');
  }
  assert.match(src('../src/ui/mapLabels.js'), /LOW_DENS\.map/);
  for (const [den, pad] of [['undercap', 'hollow-stump'], ['squibworks', 'powder-door']]) {
    assert.ok(CAS_MAP_MARKS.some((m) => JSON.stringify(m).includes(CAS_DENS[den].area)), `${den} is marked on Casindora's map`);
    assert.match(src('../src/world/casindoraDress.js'), new RegExp(`case '${pad}':\\s*dress`));
    assert.match(src('../src/world/world.js'), new RegExp(`CAS_DENS\\.${den}, '${den}-gate'`));
  }
  assert.match(src('../src/world/world.js'), /placeProwGate\(this\);\s*placeWellheadGate\(this\);/);
});

test('two quests each, one opening the next, go to every boss', () => {
  for (const [series, den] of [['The Long Row', 'rimewake'], ['The Dry Season', 'drycistern'], ['Market Day', 'undercap'], ['Short Fuses', 'squibworks']]) {
    const line = LOW_QUESTS.filter((q) => q.series === series);
    assert.equal(line.length, 2);
    assert.deepEqual(line[0].requires, []);
    assert.deepEqual(line[1].requires, [line[0].id]);
    const asked = new Set(line.flatMap((q) => q.steps.filter((s) => s.kind === 'kill').flatMap((s) => s.types)));
    for (const t of Object.keys(LOW_BOSSES)) if (LOW_BOSSES[t].den === den) assert.ok(asked.has(t), `${t} is asked for`);
    for (const q of line) {
      assert.ok(q.level <= LEVEL[den] && QUEST_BY_ID[q.id].reward.xp > 0, q.id);
      for (const s of q.steps) if (s.kind === 'visit') assert.ok(QUEST_PLACES[s.spot], s.spot);
    }
  }
});
