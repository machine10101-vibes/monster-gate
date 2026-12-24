import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { CAS_DENS, planDen, denPosts, casDenCell } from '../src/data/casindoraDens.js';
import { CAS_ORIGIN, CAS_TILE, PADS } from '../src/data/casindora.js';
import { coveWardStep } from '../src/data/pirateCove.js';
import { FOLD, CYCLOPS_KING, CYCLOPS_KING_SKILLS, CYCLOPS_KING_RING, CYCLOPS_KING_ID, FOLD_CREW_RESPAWN } from '../src/data/cyclopsKing.js';
import { DEEP, MAGMA_LORD, MAGMA_LORD_SKILLS, MAGMA_LORD_RING, MAGMA_LORD_ID, EMBER_CREW_RESPAWN } from '../src/data/magmaLord.js';
import { PIT, PIT_TYRANT, PIT_TYRANT_SKILLS, PIT_TYRANT_RING, PIT_TYRANT_ID, HELL_CREW_RESPAWN } from '../src/data/pitTyrant.js';
import { TOMB, GREAT_SPHINX, GREAT_SPHINX_SKILLS, GREAT_SPHINX_RING, GREAT_SPHINX_ID, TOMB_CREW_RESPAWN } from '../src/data/greatSphinx.js';
import { DEN_LANDINGS } from '../src/data/portals.js';
import { THRONE_HALLS } from '../src/data/throneHalls.js';
import { DROPS, MATERIALS, MATERIAL_ORDER, MONSTERS as BESTIARY } from '../src/data/catalog.js';
import { QUEST_PLACES } from '../src/data/questPlaces.js';
import { questById } from '../src/data/quests.js';
import { INSTANCE_THEMES } from '../src/world/instanceLife.js';
import { MONSTER_STATS, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { FAMILY_BY_TYPE } from '../src/entities/mobFamilies.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { STATS, createMonsters, zoneAt } from '../server/content.js';

/**
 * The Titan's Fold under Oneye Mesa, the Emberdeep under Cindereye Camp, the Hellmaw under the Broken Seal and the
 * Tomb of Riddles under the Buried Sphinx: instances of giants, each three halls of a crew behind a ward, one keeper
 * or two, and a boss kept to the last hall.
 */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

const DENS = [
  {
    key: 'titanfold', kit: FOLD, boss: 'cyclopsking', bossId: CYCLOPS_KING_ID, bossKit: CYCLOPS_KING, skills: CYCLOPS_KING_SKILLS, ring: CYCLOPS_KING_RING, rage: 'gaze',
    mobs: ['cyclopsbrute', 'cyclopshurler'], minis: ['herdmaster', 'stoneseer'], shooters: ['cyclopshurler', 'stoneseer'], mats: ['gianthide', 'giantknuckle', 'urgothtusk'],
    pad: 'oneye', spot: 'titanfold-gate', last: 'hearth', respawn: FOLD_CREW_RESPAWN, level: 75,
  },
  {
    key: 'emberdeep', kit: DEEP, boss: 'magmalord', bossId: MAGMA_LORD_ID, bossKit: MAGMA_LORD, skills: MAGMA_LORD_SKILLS, ring: MAGMA_LORD_RING, rage: 'firestorm',
    mobs: ['cinderthrall', 'embercaster'], minis: ['furnacewarden', 'flamecaller'], shooters: ['embercaster', 'flamecaller'], mats: ['cinderstone', 'livingember', 'magmaheart'],
    pad: 'cindereye', spot: 'emberdeep-gate', last: 'heart', respawn: EMBER_CREW_RESPAWN, level: 85,
  },
  {
    key: 'riddletomb', kit: TOMB, boss: 'greatsphinx', bossId: GREAT_SPHINX_ID, bossKit: GREAT_SPHINX, skills: GREAT_SPHINX_SKILLS, ring: GREAT_SPHINX_RING, rage: 'sungaze',
    mobs: ['tombjackal', 'embalmer'], minis: ['sunvizier'], shooters: ['embalmer', 'sunvizier'], mats: ['gravelinen', 'jackalfang', 'sunplume'],
    pad: 'buried-sphinx', spot: 'riddletomb-gate', last: 'sanctum', respawn: TOMB_CREW_RESPAWN, level: 90,
  },
  {
    key: 'hellmaw', kit: PIT, boss: 'pittyrant', bossId: PIT_TYRANT_ID, bossKit: PIT_TYRANT, skills: PIT_TYRANT_SKILLS, ring: PIT_TYRANT_RING, rage: 'hellbreath',
    mobs: ['hellbrute', 'hellcaller'], minis: ['chainwarden'], shooters: ['hellcaller'], mats: ['hellhide', 'ravagerclaw', 'tyranthorn'],
    pad: 'broken-seal', spot: 'hellmaw-gate', last: 'throne', respawn: HELL_CREW_RESPAWN, level: 95,
  },
];

/** Every cell a hunter can walk to from the way in with the wards in `shut` standing. */
function reach(V, plan, shut = []) {
  const start = [Math.floor(V.spawn.x), Math.floor(V.spawn.z)];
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

for (const D of DENS) {
  const V = CAS_DENS[D.key];
  const plan = planDen(V);
  const posts = denPosts(V);
  const types = [...D.mobs, ...D.minis, D.boss];

  test(`${V.name}: a Casindora instance on a map of its own, clear of every other den`, () => {
    assert.equal(V.kind, D.key);
    assert.equal(V.level, D.level);
    assert.equal(D.kit.den, V);
    for (const other of [...Object.values(CAS_DENS), ...THRONE_HALLS]) {
      if (other === V) continue;
      const apart = Math.max(Math.abs(other.ox - V.ox) - (other.ox > V.ox ? V.w : other.w), Math.abs(other.oz - V.oz) - (other.oz > V.oz ? V.d : other.d));
      assert.ok(apart >= 96, `${V.kind} and ${other.kind} are ${apart} apart`);
    }
    assert.equal(zoneAt(V.ox + V.spawn.x, V.oz + V.spawn.z), 'cave');
    assert.ok(casDenCell(V.ox + V.spawn.x, V.oz + V.spawn.z)?.open, 'a hunter arrives on open floor');
    assert.ok(INSTANCE_THEMES[D.key], 'it has its own sound and air');
    assert.match(src('../src/ui/hud.js'), new RegExp(`const keeper = \\{[^}]*\\b${D.key}: '[^\\n]*\\}\\[cave\\.kind\\]`), 'and its own minimap labels');
    assert.match(src('../src/world/casindoraDens.js'), new RegExp(`${D.key}:`), 'the client builds it');
    assert.match(src('../src/world/world.js'), new RegExp(`cas\\.${D.key}`), 'and the world keeps it');
  });

  test(`${V.name}: the gate stands on the camp's own ground and the jump is listed both ways`, () => {
    const pad = PADS.find((p) => p.id === D.pad);
    const on = (x, z) => Math.abs((x - CAS_ORIGIN.x) / CAS_TILE - pad.u) <= pad.hu && Math.abs((z - CAS_ORIGIN.z) / CAS_TILE - pad.v) <= pad.hv;
    assert.ok(on(V.outer.gate.x, V.outer.gate.z), 'the gate is on the camp pad');
    assert.ok(on(V.outer.landing.x, V.outer.landing.z), 'and so is its landing');
    assert.equal(V.outer.y, pad.level);
    assert.ok(DEN_LANDINGS.some((l) => l.id === `${D.key}-out` && l.x === V.outer.landing.x && l.z === V.outer.landing.z));
    assert.ok(DEN_LANDINGS.some((l) => l.id === `${D.key}-in`));
    const spot = QUEST_PLACES[D.spot];
    assert.ok(spot && Math.hypot(spot.x - V.outer.landing.x, spot.z - V.outer.landing.z) < 1, 'quests can send a hunter to it');
    assert.ok(QUEST_PLACES[`${D.key}-${D.last}`], 'and to the last hall');
  });

  test(`${V.name}: three crews, each with a ward that shuts the way on, and the boss alone behind the last`, () => {
    assert.equal(posts.length, 24);
    assert.equal(posts.filter((p) => p.type === D.boss).length, 1);
    assert.deepEqual([...new Set(posts.map((p) => p.type))].sort(), [...types].sort());
    for (const mini of D.minis) assert.equal(posts.filter((p) => p.type === mini).length, 1, `one ${mini}`);
    assert.equal(D.kit.gates.length, 3);
    assert.equal(D.kit.bossId, D.bossId);
    assert.equal(D.bossId, `${D.key}_${D.boss}_${posts.findIndex((p) => p.type === D.boss)}`);
    const all = new Set();
    for (const n of [1, 2, 3]) {
      const crew = D.kit.crew(n);
      assert.ok(crew.length >= 6, `crew ${n} is a fight: ${crew.length}`);
      for (const i of crew) {
        assert.ok(!all.has(i));
        all.add(i);
        assert.notEqual(posts[i].type, D.boss);
      }
    }
    assert.equal(all.size, posts.length - 1, 'every giant but the boss belongs to a crew');
    assert.ok(D.minis.some((m) => D.kit.crew(3).some((i) => posts[i].type === m)), 'a keeper holds the third hall');
    if (D.minis.length > 1) assert.ok(D.minis.some((m) => D.kit.crew(2).some((i) => posts[i].type === m)), 'and another the second');

    const open = reach(V, plan);
    for (const p of posts) assert.ok(open.has(p.x, p.z), `${p.type} stands on floor a hunter can reach`);
    const boss = posts.find((p) => p.type === D.boss);
    // With every ward up a hunter reaches the first crew and nobody else.
    const shut = reach(V, plan, D.kit.gates);
    for (const i of D.kit.crew(1)) assert.ok(shut.has(posts[i].x, posts[i].z), 'the first crew can be reached');
    for (const n of [2, 3]) for (const i of D.kit.crew(n)) assert.ok(!shut.has(posts[i].x, posts[i].z), `crew ${n} is behind a ward`);
    assert.ok(!shut.has(boss.x, boss.z), 'and so is the boss');
    // Each ward alone shuts off everything after it.
    const last = reach(V, plan, [D.kit.gates[2]]);
    for (const i of D.kit.crew(3)) assert.ok(last.has(posts[i].x, posts[i].z));
    assert.ok(!last.has(boss.x, boss.z), 'the last ward is the boss\'s door');
  });

  test(`${V.name}: the boss has six attacks, the last only in a rage, and keeps to a ring of open floor`, () => {
    const names = Object.keys(D.skills);
    assert.equal(names.length, 6);
    assert.ok(D.skills[D.rage].rage, `${D.rage} waits for the rage`);
    for (const name of names) {
      const s = D.skills[name];
      assert.ok(s.wind > 0.5 && s.strike > 0 && s.dmg > 0, `${name} is telegraphed and hurts`);
      assert.ok(D.bossKit.states.has(name) && D.bossKit.states.has(`${name}wind`));
    }
    for (let r = 0; r < 1; r += 0.01) for (const d of [2, 6, 12, 20]) {
      const calm = D.bossKit.pick(d, r, null, false);
      assert.notEqual(calm, D.rage, 'the rage attack never comes while he is unhurt');
      if (d <= 12) assert.ok(D.skills[calm], `he has an answer at ${d}`);
    }
    const picked = new Set();
    for (let r = 0; r < 1; r += 0.01) for (const d of [2, 6, 12, 20]) picked.add(D.bossKit.pick(d, r, null, true));
    assert.equal(picked.size, 6, `in a rage he uses all of them: ${[...picked]}`);
    // Each attack strikes somewhere in front of him, and not everywhere.
    for (const name of names) {
      let hits = 0;
      let cells = 0;
      for (let x = -30; x <= 30; x += 2) for (let z = -30; z <= 30; z += 2) { cells++; if (D.bossKit.hits(name, 0, 0, 0, x, z)) hits++; }
      assert.ok(hits > 0 && hits < cells * 0.6, `${name} can be stepped out of: ${hits}/${cells}`);
    }
    const boss = posts.find((p) => p.type === D.boss);
    assert.ok(Math.hypot(boss.x - D.ring.x, boss.z - D.ring.z) < D.ring.r / 2, "his post is well inside his ring");
    for (let a = 0; a < 6.28; a += 0.2) for (const r of [0, D.ring.r * 0.5, D.ring.r - 2.5]) {
      assert.ok(casDenCell(D.ring.x + Math.cos(a) * r, D.ring.z + Math.sin(a) * r)?.open, 'the ring is floor');
    }
    assert.ok(D.kit.inside(boss.x, boss.z));
  });

  test(`${V.name}: every monster has a body, a brain, stats on both sides and a place in the bestiary`, () => {
    for (const type of types) {
      const entry = BESTIARY.find((m) => m.id === type);
      assert.ok(entry, `${type} is in the bestiary`);
      assert.ok(MONSTER_STATS[type], `${type} has client stats`);
      assert.ok(MONSTER_BUILDERS[type], `${type} has a model`);
      assert.ok(FAMILY_BY_TYPE.get(type), `${type} has a brain`);
      assert.ok(STATS[type], `${type} lives on World 1`);
      assert.equal(STATS[type].hp, MONSTER_STATS[type].hp, `${type} hp agrees`);
      assert.equal(STATS[type].dmg, MONSTER_STATS[type].dmg, `${type} dmg agrees`);
      assert.equal(STATS[type].name, entry.name);
      assert.ok(DROPS[type]?.length, `${type} drops something`);
      assert.ok(STATS[type].level >= D.level);
    }
    assert.equal(STATS[D.boss].respawn, 120);
    for (const type of [...D.mobs, ...D.minis]) assert.equal(STATS[type].respawn, D.respawn);
    assert.ok(FAMILY_BY_TYPE.get(D.boss).DEFS[D.boss].radius >= 2, 'the boss is a giant');
    for (const type of D.mobs) assert.ok(FAMILY_BY_TYPE.get(type).DEFS[type].radius >= 0.9, `${type} is larger than a hunter`);
    // World 1 states show as the right strokes.
    assert.equal(serverAnimState(D.boss, 'windup'), `${Object.keys(D.skills)[0]}wind`);
    for (const name of Object.keys(D.skills)) assert.equal(serverAnimState(D.boss, name), name);
    for (const type of D.shooters) {
      assert.match(src('../src/entities/pirateAI.js'), new RegExp(`const SHOOTERS = new Set\\(\\[[^\\]]*'${type}'`));
      assert.match(src('../server/world.js'), new RegExp(`GIANT_SHOOTERS = new Set\\(\\[[^\\]]*'${type}'`));
    }
  });

  test(`${V.name}: three new materials, dropped by its monsters, each with a model`, () => {
    for (const id of D.mats) {
      assert.ok(MATERIALS[id], id);
      assert.ok(MATERIAL_ORDER.includes(id));
      assert.ok(buildMaterialModel(id), `${id} has a model`);
    }
    const dropped = (type) => DROPS[type].map((d) => d.id ?? d[0]);
    assert.ok(dropped(D.boss).includes(D.mats[2]), 'the boss carries the rarest');
    for (const type of D.mobs) assert.ok(dropped(type).some((id) => D.mats.includes(id)), `${type} drops the den's materials`);
  });

  test(`${V.name}: a gate quest walks a hunter through it`, () => {
    const q = questById(D.key);
    assert.ok(q);
    assert.equal(q.line, 'gate');
    assert.equal(q.minLevel, D.level);
    assert.deepEqual(q.steps.filter((s) => s.kind === 'visit').map((s) => s.spot), [D.spot, `${D.key}-${D.last}`]);
    assert.deepEqual(q.steps.filter((s) => s.kind === 'kill').map((s) => s.types), [D.mobs, ...D.minis.map((m) => [m]), [D.boss]]);
    assert.equal(q.steps.at(-1).kind, 'talk');
  });

  test(`${V.name}: World 1 posts every monster, and each crew shares a name`, () => {
    const mine = createMonsters().filter((m) => m.id.startsWith(`${D.key}_`));
    assert.equal(mine.length, posts.length);
    for (const n of [1, 2, 3]) for (const i of D.kit.crew(n)) {
      const m = mine.find((x) => x.id === D.kit.guardId(i));
      assert.ok(m, `guard ${i}`);
      assert.equal(m.crew, `${D.key}${n}`);
      assert.equal(m.zone, 'cave');
    }
    assert.equal(mine.find((m) => m.id === D.bossId).crew, undefined);
  });
}
