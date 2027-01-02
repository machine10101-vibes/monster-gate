import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { CORE_SLOTS, DROPS, GEAR, GEAR_DROPS, MATERIALS, MONSTERS, gearById } from '../src/data/catalog.js';
import { CAS_DENS } from '../src/data/casindoraDens.js';
import { GIDRA_BOSSES, GIDRA_MOBS } from '../src/data/gidraBosses.js';
import { GIDRA_QUESTS } from '../src/data/gidraQuests.js';
import { GRAND_BOSSES, GRAND_MOBS, RAID_RESPAWN } from '../src/data/grandBosses.js';
import { RAID_PIECE_CHANCE } from '../src/data/grandGear.js';
import { GOODS } from '../src/data/gathering.js';
import { GID_LANDMARKS } from '../src/data/gidra.js';
import { finderInstance } from '../src/data/groupFinder.js';
import { instanceById, scaleToInstance } from '../src/data/instances.js';
import { QUEST_PLACES } from '../src/data/questPlaces.js';
import { QUEST_BY_ID } from '../src/data/quests.js';
import { RAID_IDS, RAID_MAX, RAID_SIZE, raidHealth } from '../src/data/raids.js';
import { RARE_PROCS } from '../src/data/rareProcs.js';
import { REWARD_GEAR } from '../server/persistence/rewardGear.js';

/**
 * Gidra's three raids (src/data/gidraDens.js): level 350, for ten hunters and more, eight bosses each and guards all the way.
 * Their bodies are in tests/gidra-bodies.test.js, each piece of their gear in tests/grand-gear.test.js, their great attacks in
 * tests/boss-specials.test.js.
 */
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const RAIDS = [['prismvault', 'The Colour of Nothing', 'cracked-brow'], ['jadecourt', 'A Visitor', 'cloud-stair'], ['bonechoir', 'Fifth Voice', 'open-throat']];
const bossesOf = (id) => Object.keys(GIDRA_BOSSES).filter((t) => GRAND_BOSSES[t].den === id);
const posted = (id) => CAS_DENS[id].posts.map((p) => p.type || p[0]);

test('three raids of level 350, for ten hunters and up to twenty', () => {
  assert.deepEqual([...RAID_IDS].sort(), RAIDS.map(([id]) => id).sort());
  assert.deepEqual([RAID_SIZE, RAID_MAX], [10, 20]);
  for (const [id] of RAIDS) {
    assert.ok(CAS_DENS[id].raid && CAS_DENS[id].level === 350, id);
    assert.equal(finderInstance(id)?.boss, bossesOf(id).at(-1), `${id} is in the Group Finder`);
  }
  assert.equal(raidHealth(3), 1, 'fewer than ten are let off nothing');
  assert.equal(raidHealth(10), 1);
  assert.ok(raidHealth(20) > raidHealth(15) && raidHealth(15) > 1, 'and every one over ten is felt');
});

for (const [id, series, landmark] of RAIDS) {
  test(`${id}: eight bosses, the last of them level 350, and guards before every one`, () => {
    const bosses = bossesOf(id);
    const posts = posted(id);
    assert.equal(bosses.length, 8);
    assert.deepEqual(bosses.map((t) => GRAND_BOSSES[t].level), [343, 344, 345, 346, 347, 348, 349, 350]);
    for (const t of bosses) {
      assert.equal(posts.filter((p) => p === t).length, 1, `${t} is there once`);
      assert.equal(GRAND_BOSSES[t].main === true, t === bosses.at(-1), t);
      assert.ok(Object.keys(GRAND_BOSSES[t].skills).length >= 4, `${t} has a fight of its own`);
    }
    const kinds = Object.keys(GIDRA_MOBS).filter((t) => posts.includes(t));
    assert.equal(kinds.length, 4, 'four kinds of guard');
    assert.ok(posts.filter((p) => GRAND_MOBS[p]).length >= 40, 'and plenty of each');
    assert.ok(RAID_RESPAWN >= 1800, 'nobody is back before the group is through');
  });

  test(`${id}: every boss leaves whole pieces, and between them there is a weapon for every class`, () => {
    const bosses = bossesOf(id);
    const all = [];
    for (const t of bosses) {
      const last = t === bosses.at(-1);
      assert.ok(GEAR_DROPS[t].length >= 2, `${t} has at least two things to hope for`);
      for (const d of GEAR_DROPS[t]) {
        const g = gearById(d.id);
        all.push(g);
        assert.ok(g.found && g.monster === t && Object.keys(g.recipe).length === 0, `${d.id} is found and never forged`);
        const chance = last ? RAID_PIECE_CHANCE / 2 : RAID_PIECE_CHANCE;
        assert.equal(d.chance, ['neck', 'ring', 'cape'].includes(g.slot) ? chance / 2 : chance, d.id);
        assert.ok(REWARD_GEAR.has(d.id), `World 1 may grant ${d.id}`);
      }
      assert.ok(DROPS[t].some((d) => d.chance === 1), `${t} always leaves something`);
      assert.ok(RARE_PROCS[t], `${t}'s gear has something of its own`);
    }
    const arms = all.filter((g) => g.type === 'weapon');
    assert.equal(arms.length, 9);
    assert.deepEqual([...new Set(arms.map((g) => g.cls))].sort(), ['mage', 'paladin', 'ranger', 'rogue', 'warrior']);
    assert.equal(all.filter((g) => ['neck', 'ring', 'cape'].includes(g.slot)).length, 6, 'six trinkets');
    assert.equal(all.filter((g) => g.slot === 'shield').length, 1, 'a shield');
    for (const slot of CORE_SLOTS) assert.equal(all.filter((g) => g.slot === slot).length, 2, `two suits: ${slot}`);
    for (const t of Object.keys(GIDRA_MOBS).filter((m) => posted(id).includes(m))) for (const d of DROPS[t]) assert.ok(MATERIALS[d.id] || GOODS[d.id], d.id);
    for (const t of [...bosses, ...new Set(posted(id).filter((p) => GIDRA_MOBS[p]))]) assert.ok(MONSTERS.find((m) => m.id === t)?.desc.length > 120, `${t} has a page in the bestiary`);
  });

  test(`${id}: three quests, one opening the next, go to its gate, its last hall and every boss`, () => {
    const line = GIDRA_QUESTS.filter((q) => q.series === series);
    assert.equal(line.length, 3);
    line.forEach((q, k) => assert.deepEqual(q.requires, k ? [line[k - 1].id] : []));
    const asked = {};
    for (const s of line.flatMap((q) => q.steps)) if (s.kind === 'kill') for (const t of s.types) asked[t] = s.count;
    const posts = posted(id);
    for (const t of new Set(posts)) assert.ok(asked[t] > 0 && asked[t] <= posts.filter((p) => p === t).length, `${t}: one trip is enough`);
    const seen = line.flatMap((q) => q.steps.filter((s) => s.kind === 'visit').map((s) => s.spot));
    assert.ok(seen.includes(`${id}-gate`));
    for (const spot of seen) assert.ok(QUEST_PLACES[spot], spot);
    for (const q of line) assert.ok(QUEST_BY_ID[q.id].reward.xp > 0 && q.minLevel >= 90, q.id);
  });

  test(`${id}: its gate stands at a landmark of Gidra, clear of every other den`, () => {
    const den = CAS_DENS[id];
    assert.ok(GID_LANDMARKS.some((m) => m.id === landmark), landmark);
    const gate = QUEST_PLACES[`${id}-gate`];
    assert.ok(Math.hypot(gate.x - den.outer.gate.x, gate.z - den.outer.gate.z) < 8);
    assert.match(src('../src/world/world.js'), new RegExp(`CAS_DENS\\.${id}, '${id}-gate'`));
    for (const [name, o] of Object.entries(CAS_DENS)) {
      if (o === den) continue;
      assert.ok(Math.max(o.ox - (den.ox + den.w), den.ox - (o.ox + o.w), o.oz - (den.oz + den.d), den.oz - (o.oz + o.d)) >= 90, `clear of ${name}`);
    }
  });
}

test('it is the best there is: no weapon of its kind outside the raids hits harder', () => {
  const ours = GEAR.filter((g) => g.type === 'weapon' && GIDRA_BOSSES[g.monster] && !g.instance);
  for (const g of ours) for (const o of GEAR) {
    if (o.type !== 'weapon' || o.wtype !== g.wtype || GIDRA_BOSSES[o.monster] || o.reqLevel > 99) continue;
    assert.ok((g.item.dmg ?? 0) >= (o.item.dmg ?? 0), `${g.id} ${g.item.dmg} and ${o.id} ${o.item.dmg}`);
  }
});

test('the three who send hunters there stand at their camp behind the Landing', () => {
  const camp = src('../src/world/gidraCamp.js');
  for (const giver of new Set(GIDRA_QUESTS.map((q) => q.giverNpc))) assert.ok(camp.includes(`id: '${giver}'`), giver);
});

test('what is worn from them adds no more to a hit than the best there was, so World 1\'s limits on one still hold', () => {
  const theirs = (g) => !!GIDRA_BOSSES[g.monster];
  const most = (kind, slot, who) => Math.max(0, ...GEAR.filter((g) => g.type !== 'weapon' && g.slot === slot && who(g)).map((g) => g.bonus?.[kind] || 0));
  for (const kind of ['melee', 'ranged', 'spell']) for (const slot of ['helm', 'neck', 'ring', 'cape', 'shield', 'book', 'quiver']) {
    assert.ok(most(kind, slot, theirs) <= most(kind, slot, (g) => !theirs(g)), `${kind} from the ${slot}: ${most(kind, slot, theirs)}`);
  }
});

test('with the instance levels on, a raid keeps its eight bosses and its guards as they were made, and all of them move with its level', () => {
  for (const id of RAID_IDS) {
    const inst = instanceById(id);
    const at = (type, to) => scaleToInstance(inst, type, 0, 0, to);
    for (const type of inst.own) {
      const own = GIDRA_BOSSES[type] || GIDRA_MOBS[type];
      const { level, hp, dmg } = at(type, 350);
      assert.deepEqual([level, hp, dmg], [own.level, own.hp, own.dmg], type);
      assert.ok(at(type, 60).hp < hp && at(type, 60).level < 61 && at(type, 500).hp > hp, type);
    }
    const bosses = inst.own.filter((t) => GIDRA_BOSSES[t]);
    for (const to of [20, 99, 350]) assert.ok(Math.min(...bosses.map((t) => at(t, to).hp)) > 2 * Math.max(...inst.own.filter((t) => GIDRA_MOBS[t]).map((t) => at(t, to).hp)), 'no boss is as soon over as a guard');
  }
});
