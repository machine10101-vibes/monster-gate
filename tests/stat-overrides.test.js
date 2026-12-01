import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { sanitizeStatOverrides, describeStatChanges, countStatOverrides, MONSTER_FIELDS, GEAR_FIELDS } from '../supabase/functions/_shared/statBounds.js';
import { applyStatOverrides, clearStatOverrides, appliedStatCount } from '../src/data/statOverrides.js';
import { DROPS, GEAR, GEAR_DROPS, MONSTERS, gearById } from '../src/data/catalog.js';
import { monsterLevel } from '../src/data/combatStats.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('a save keeps only known fields, inside their limits, with sane ids', () => {
  const doc = sanitizeStatOverrides({
    monsters: {
      volcanum: { hp: 99999999, dmg: -5, speed: 'fast', aggro: 40.7, level: 300.4, bogus: 1, goldMin: 50, goldMax: 10 },
      'Bad Id!': { hp: 10 },
    },
    gear: { demonsword: { dmg: 30, reach: 99, reqLevel: 5.6, arc: null } },
    drops: { slime: { slimegel: 2, other: 0.123456 } },
    gearDrops: { demonknight: { demonsword: -1 } },
    extra: { nope: 1 },
  });
  assert.deepEqual(doc.monsters.volcanum, { hp: MONSTER_FIELDS.hp.max, dmg: 0, aggro: 40.7, level: 300, goldMin: 50, goldMax: 50 });
  assert.equal(doc.monsters['Bad Id!'], undefined);
  assert.deepEqual(doc.gear.demonsword, { dmg: 30, reach: GEAR_FIELDS.reach.max, reqLevel: 6 });
  assert.deepEqual(doc.drops.slime, { slimegel: 1, other: 0.1235 });
  assert.deepEqual(doc.gearDrops.demonknight, { demonsword: 0 });
  assert.equal(doc.extra, undefined);
  assert.deepEqual(sanitizeStatOverrides(null), { monsters: {}, gear: {}, drops: {}, gearDrops: {} });
  assert.deepEqual(sanitizeStatOverrides('junk'), { monsters: {}, gear: {}, drops: {}, gearDrops: {} });
  assert.equal(countStatOverrides(doc), 6 + 3 + 2 + 1);
});

test('the change log says what moved, old to new', () => {
  const lines = describeStatChanges({ monsters: { slime: { hp: 10 } } }, { monsters: { slime: { hp: 20 }, boar: { dmg: 4 } }, gear: { ironsword: { dmg: 9 } } });
  assert.deepEqual(lines, ['monsters.slime.hp: 10 -> 20', 'monsters.boar.dmg: default -> 4', 'gear.ironsword.dmg: default -> 9']);
});

test('overrides change monsters, gear and drops, and removing them restores the built-in numbers', () => {
  const defs = { slime: { hp: 18, dmg: 2, speed: 2.6, aggro: 9, gold: [1, 3] } };
  const stats = { slime: { hp: 18, dmg: 2, speed: 2.6, aggro: 9, level: 1, respawn: 12 } };
  const sword = GEAR.find((g) => g.type === 'weapon' && g.item?.kind === 'melee' && g.item.dmg > 0);
  const armor = GEAR.find((g) => g.type === 'armor' && g.def > 0);
  const drop = DROPS.slimeless || Object.entries(DROPS).find(([, list]) => list.length)?.[1][0];
  const dropType = Object.keys(DROPS).find((k) => DROPS[k][0] === drop);
  const gdropType = Object.keys(GEAR_DROPS)[0];
  const gdrop = GEAR_DROPS[gdropType][0];
  const was = {
    sword: { ...sword.item }, swordStats: sword.stats, armor: armor.def, level: MONSTERS.find((m) => m.id === 'volcanum').level,
    drop: drop.chance, gdrop: gdrop.chance,
  };
  const n = applyStatOverrides({
    monsters: { slime: { hp: 99, dmg: 7, speed: 4, aggro: 20, level: 12, respawn: 5, goldMin: 8, goldMax: 9 }, volcanum: { level: 250 } },
    gear: { [sword.id]: { dmg: 77, reach: 3.3, reqLevel: 12 }, [armor.id]: { def: 40 } },
    drops: { [dropType]: { [drop.id]: 0.5 } },
    gearDrops: { [gdropType]: { [gdrop.id]: 0.25 } },
  }, { defs, stats, version: 7 });
  assert.equal(n, 8 + 1 + 3 + 1 + 1 + 1);
  assert.equal(appliedStatCount(), n);
  assert.deepEqual(defs.slime, { hp: 99, dmg: 7, speed: 4, aggro: 20, gold: [8, 9] });
  assert.deepEqual(stats.slime, { hp: 99, dmg: 7, speed: 4, aggro: 20, level: 12, respawn: 5 });
  assert.equal(monsterLevel('volcanum'), 250, 'the level cache follows');
  assert.equal(sword.item.dmg, 77);
  assert.equal(sword.item.reach, 3.3);
  assert.equal(gearById(sword.id).item.dmg, 77, 'the same object the player reads');
  assert.equal(sword.stats.find((r) => r[0] === 'Damage')[1], 77, 'the catalog card follows');
  assert.equal(sword.stats.find((r) => r[0] === 'Requires')[1], 'Strength 12');
  assert.equal(armor.def, 40);
  assert.equal(drop.chance, 0.5);
  assert.equal(gdrop.chance, 0.25);

  // A second document replaces the first completely.
  applyStatOverrides({ monsters: { slime: { hp: 5 } } }, { defs, stats });
  assert.equal(defs.slime.dmg, 2, 'the earlier damage override is gone');
  assert.equal(defs.slime.hp, 5);
  assert.equal(sword.item.dmg, was.sword.dmg);
  assert.equal(monsterLevel('volcanum'), was.level);

  clearStatOverrides();
  assert.equal(defs.slime.hp, 18);
  assert.deepEqual(sword.item, was.sword);
  assert.equal(sword.stats, was.swordStats);
  assert.equal(armor.def, was.armor);
  assert.equal(drop.chance, was.drop);
  assert.equal(gdrop.chance, was.gdrop);
  assert.equal(appliedStatCount(), 0);
});

test('unknown ids and fields a piece does not have are ignored, not invented', () => {
  const bow = GEAR.find((g) => g.type === 'weapon' && g.item?.kind === 'ranged');
  const before = JSON.stringify(bow.item);
  applyStatOverrides({ gear: { [bow.id]: { reach: 5, arc: 2 }, nosuchgear: { dmg: 4 } }, monsters: { nosuchmonster: { hp: 5 } }, drops: { slime: { nosuchitem: 0.4 } } }, { defs: {}, stats: {} });
  assert.equal(JSON.stringify(bow.item), before, 'a ranged weapon has no reach or arc to change');
  assert.equal(gearById('nosuchgear'), undefined);
  clearStatOverrides();
});

test('the game loads the balance in the browser and the ledger edits it', () => {
  assert.match(src('../src/main.js'), /startStatOverrides\(\);/);
  const load = src('../src/net/statLoad.js');
  assert.match(load, /rest\/v1\/stat_overrides\?id=eq\.1&select=data,version/);
  assert.match(load, /applyStatOverrides\(row\.data, \{ defs: DEFS, version \}\)/);
  const ledger = src('../src/admin/main.js');
  assert.match(ledger, /TABS = \[.*'balance'\]/);
  assert.match(ledger, /import\('\.\/balance\.js'\)\.then\(\(m\) => m\.mountBalance\(stage, session\)\)/);
  const fn = src('../supabase/functions/admin/index.ts');
  assert.match(fn, /if \(body\.op === "stats_get" \|\| body\.op === "stats_save"\) \{\s*const user = await seatStaff\(admin, body\);[\s\S]*?user\.role !== "master"/);
  assert.match(fn, /\.eq\("id", 1\)\.eq\("version", version\)/, 'a stale save cannot overwrite a newer one');
  assert.match(fn, /from\("stat_override_log"\)\.insert\(/, 'every change is logged');
  const sql = src('../supabase/migrations/20261201170000_stat_overrides.sql');
  assert.match(sql, /enable row level security/);
  assert.match(sql, /grant select on public\.stat_overrides to anon, authenticated;/);
  assert.doesNotMatch(sql, /grant (all|insert|update|delete)[^;]*stat_overrides to (anon|authenticated)/, 'players can read, never write');
  assert.match(sql, /revoke all on public\.stat_override_log from anon, authenticated;/);
});
