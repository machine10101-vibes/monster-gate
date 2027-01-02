import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createMonsters, STATS } from '../server/content.js';
import { instanceGearRows, previewRow } from '../src/admin/instances.js';
import { GEAR, SETS, gearById, setById } from '../src/data/catalog.js';
import { monsterHitDamage } from '../src/data/combatStats.js';
import { gearInstance } from '../src/data/instanceGear.js';
import { INSTANCES, instanceAt, instanceById, isBossPost } from '../src/data/instances.js';
import { isRaid } from '../src/data/raids.js';
import { applyStatOverrides, clearStatOverrides } from '../src/data/statOverrides.js';
import { effectiveStatLayer } from '../supabase/functions/_shared/statBounds.js';

const apply = (data) => applyStatOverrides(data, { stats: STATS });
const hit = (m) => monsterHitDamage(m.dmg * m.blowMul, m.level);
const allAt = (level) => ({ instances: Object.fromEntries(INSTANCES.map(({ id }) => [id, { level }])) });
afterEach(clearStatOverrides);

test('a world default cannot promote a sewer wraith past Gnawmaw or invert the sword ladder', () => {
  const data = {
    instances: { sewers: { level: 40 }, darksycle: { level: 250 }, volcano: { level: 300 } },
    defaults: { monsters: {
      wraith: { level: 10, hp: 180, dmg: 4 }, darksycledragon: { level: 230, dmg: 22 },
      volcanum: { level: 250, hp: 5000, dmg: 35 },
    } },
  };
  const layer = effectiveStatLayer(data);
  const rows = instanceGearRows(instanceById('sewers'), 40, layer);
  const preview = previewRow(instanceById('darksycle'), 'darksycledragon', 250, layer);
  apply(data);
  const ms = createMonsters();
  const wraith = ms.find((m) => m.type === 'wraith' && instanceAt(m.homeX, m.homeZ)?.id === 'sewers');
  assert.equal(wraith.level, 22);
  assert.equal(STATS.wraith.level, 10);
  const dragon = ms.find((m) => m.type === 'darksycledragon' && m.zone === 'cave');
  assert.deepEqual([dragon.maxHp, hit(dragon)], [preview.hp, preview.blow]);
  assert.deepEqual([preview.hp, preview.blow], [7650, 281]);
  assert.equal(rows.find((r) => r.id === 'relicsewersonesword').power, '28 damage');
  assert.deepEqual(['relicsewersonesword', 'darksword', 'volcsword'].map((id) => gearById(id).item.dmg), [28, 76, 84]);
});

test('all instances agree on boss strength and comparable equipment, from minimum to maximum level', () => {
  const previous = new Map();
  const pieces = GEAR.filter(gearInstance);
  const requirements = () => pieces.map((g) => Object.entries(g).filter(([k]) => k.startsWith('req')));
  const original = requirements();
  for (const level of [1, 40, 150, 250, 330, 999]) {
    const peers = new Map();
    function check(key, value, group) {
      assert.ok(Number.isFinite(value) && value >= (previous.get(key) ?? 0), key + ' at ' + level);
      previous.set(key, value);
      if (!group) return;
      if (peers.has(group)) assert.equal(value, peers.get(group), key + ' in ' + group);
      peers.set(group, value);
    }
    apply(allAt(level));
    const ms = createMonsters().filter((m) => m.zone === 'cave');
    const byHome = Map.groupBy(ms, (m) => instanceAt(m.homeX, m.homeZ));
    for (const inst of INSTANCES) {
      const here = byHome.get(inst);
      const final = m => isBossPost(inst, m.type, m.homeX, m.homeZ);
      const boss = here.find(final);
      assert.equal(boss.level, level, inst.id);
      // A raid's master is made for ten hunters (src/data/raids.js): it grows with the level, and is not one of these.
      const one = (name) => (isRaid(inst.id) ? null : name);
      check(inst.id + ' HP', boss.maxHp, one('boss HP'));
      check(inst.id + ' blow', hit(boss), one('boss blow'));
      for (const m of here) {
        const row = previewRow(inst, m.type, level, {}, 1, {}, final(m));
        assert.deepEqual([m.level, m.maxHp, hit(m)], [row.level, row.hp, row.blow], m.type);
        if (final(m)) continue;
        assert.ok(m.level <= Math.max(1, level - 1) && m.maxHp < boss.maxHp && hit(m) <= hit(boss), m.type);
        check(m.id + ' HP', m.maxHp);
        check(m.id + ' blow', hit(m));
      }
    }
    for (const g of pieces) {
      if (g.type === 'weapon') check(g.id, g.item.dmg, g.wtype);
      else if (g.def != null) check(g.id, g.def, g.slot + '/' + (setById(g.set)?.tier || 'metal'));
      for (const [key, n] of Object.entries(g.bonus || {})) check(g.id + key, n, [g.slot, g.cls, key].join('/'));
    }
    for (const s of SETS.filter(gearInstance)) {
      for (const key of ['hp', 'mana', 'stamina', 'crit', 'spell', 'melee', 'ranged']) {
        if (s[key]) check(s.id + key, s[key], s.tier + '/' + key);
      }
    }
    assert.deepEqual(requirements(), original);
  }
});

test('first level enables the ladder, clearing the last level restores a Balance-only document', () => {
  const base = { monsters: { lavabudgedragon: { hp: 1000, dmg: 20, level: 160 } } };
  const inst = instanceById('volcano');
  const layer = effectiveStatLayer(base);
  const check = (tiered) => {
    const preview = previewRow(inst, 'lavabudgedragon', 300, layer, 1, tiered ? base.monsters : null);
    const gear = instanceGearRows(inst, tiered ? 300 : null, layer);
    apply(tiered ? { ...base, instances: { sewers: { level: 40 } } } : base);
    const dragon = createMonsters().find(m => m.type === 'lavabudgedragon' && instanceAt(m.homeX, m.homeZ) === inst);
    assert.deepEqual([dragon.level, dragon.maxHp, hit(dragon)], [preview.level, preview.hp, preview.blow]);
    assert.equal(gear.find(r => r.id === 'volcsword').power, gearById('volcsword').item.dmg + ' damage');
    if (!tiered) assert.equal(dragon.dmg, 20);
    const damage = gearById('volcsword').item.dmg;
    clearStatOverrides();
    return damage;
  };
  const before = check(false);
  assert.ok(check(true) > before);
  assert.equal(check(false), before);
});
