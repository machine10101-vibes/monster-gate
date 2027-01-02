import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';
import { createMonsters, STATS } from '../content.js';
import { applyStatOverrides, clearStatOverrides } from '../../src/data/statOverrides.js';
import { GEAR, GEAR_DROPS, corePieces, dropsOf, forgeable, gearById } from '../../src/data/catalog.js';
import { armorDefense, armorReduction, mitigatedDamage } from '../../src/data/combatStats.js';
import { GOODS, xpForLevel } from '../../src/data/gathering.js';
import { gearReqs } from '../../src/data/gearReq.js';
import { finderLevel } from '../../src/data/groupFinder.js';
import { gearInstance } from '../../src/data/instanceGear.js';
import { INSTANCES, instanceAt } from '../../src/data/instances.js';
import { rollInstanceRelic } from '../../src/data/instanceRelicLoot.js';
import { RELIC_CLASSES, RELIC_CHANCE } from '../../src/data/instanceRelics.js';
import { Progress } from '../../src/systems/progress.js';
import config from '../../agent-logs/instance-gameplay/world-157.json' with { type: 'json' };

afterEach(clearStatOverrides);
const apply = () => applyStatOverrides(config, { stats: STATS });

test('every instance reward has a usable source and attainable requirements on the published ladder', () => {
  apply();
  const cave = createMonsters().filter(m => m.zone === 'cave');
  for (const inst of INSTANCES) {
    const level = finderLevel(inst.id);
    const drops = new Set();
    for (const m of cave.filter(m => instanceAt(m.homeX, m.homeZ) === inst)) {
      for (const d of [...dropsOf(m.type), ...(GEAR_DROPS[m.type] || [])]) {
        if (d.chance > 0) drops.add(d.id);
      }
      // Some rooms share a species. Only count relic rolls from actual boss positions in this instance.
      for (const i of RELIC_CLASSES.keys()) {
        for (const d of rollInstanceRelic(m, () => (i + 0.5) * RELIC_CHANCE)) drops.add(d.id);
      }
    }
    const rewards = GEAR.filter(g => gearInstance(g) === inst);
    assert.ok(rewards.length, inst.id);
    for (const g of rewards) {
      const label = inst.id + '/' + g.id;
      assert.ok(gearReqs(g).every(r => r.level <= level), label + ' equip');
      assert.ok(g.def || g.item?.dmg || Object.values(g.bonus || {}).some(n => n > 0), label + ' stats');
      if (g.found) assert.ok(drops.has(g.id), label + ' drop');
      if (forgeable(g)) {
        assert.ok((g.reqSmith || 0) <= level, label + ' craft');
        for (const id of Object.keys(g.recipe)) assert.ok(GOODS[id] || drops.has(id), label + '/' + id);
      }
    }
  }
});

test('first-clear weapons consume locally obtainable parts and level-appropriate bars', () => {
  apply();
  for (const [id, level, bar, materials] of [
    ['brinemaul', 20, 'iron_bar', { brinetusk: 2, rimeiron: 6 }],
    ['cisternkey', 30, 'steel_bar', { urnshell: 3, viperscale: 6 }],
    ['sextonspade', 25, 'iron_bar', { bellowskin: 2, capleather: 6 }],
    ['kegmaul', 35, 'steel_bar', { powdertusk: 2, kettlecopper: 6 }],
    ['inkblotscythe', 70, 'adamite_bar', { livingink: 5, looseleaf: 6 }],
  ]) {
    const g = gearById(id);
    const p = new Progress();
    p.sessionOnly = true;
    const load = smithing => p.loadRaw({
      xp: { smithing: xpForLevel(smithing, 'smithing'), strength: xpForLevel(level, 'strength') },
      goods: { [bar]: 3 }, materials: { ...materials },
    });
    load(level - 1);
    assert.equal(p.craftLock(g), 'smith:' + level);
    assert.equal(p.craft(id), false);
    load(level);
    assert.equal(p.craftLock(g), '');
    assert.ok(p.craft(id));
    assert.equal(p.data.weapon, id);
    for (const cost of [bar, ...Object.keys(materials)]) assert.equal(p.stockOf(cost), 0);
  }
});

test('better armor continues to reduce monster damage after 13 defense, within the armor ceiling', () => {
  apply();
  const suit = id => Object.fromEntries(corePieces(id).map(g => [g.slot, g.id]));
  const sets = ['iron', 'rimejarlset', 'noctyrset', 'darksyceset', 'volcanumset'].map(suit);
  assert.equal(armorReduction(sets[0]), 0.24);
  const damage = armor => mitigatedDamage(500, 99, armorReduction(armor));
  for (const [i, armor] of sets.entries()) {
    assert.ok(armorDefense(armor) > 0);
    if (i) assert.ok(damage(armor) < damage(sets[i - 1]));
  }
  applyStatOverrides({ gear: { ironchest: { def: 200 } } }, { stats: STATS });
  assert.equal(armorReduction(sets[0]), 0.58);
});

test('rare weapons offer stamina savings at equal base damage', () => {
  apply();
  for (const [rare, ordinary] of [
    ['relicvarkarnonesword', 'varksword'], ['relicvarkarnhammer', 'varkhammer'],
    ['relicvarkarndagger', 'varkdagger'], ['relicrimewakestaff', 'hrodvarstaff'],
    ['relicdarksyclelongbow', 'darkbow'],
  ]) {
    const a = gearById(rare).item, b = gearById(ordinary).item;
    assert.equal(a.dmg, b.dmg, rare);
    assert.equal(a.stam, b.stam - 1, rare);
  }
});
