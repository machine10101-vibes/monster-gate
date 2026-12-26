import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { sanitizeStatOverrides, describeStatChanges, countStatOverrides, countStatDefaults, effectiveStatLayer, MONSTER_FIELDS, GEAR_FIELDS, GEAR_REQ_FIELDS } from '../supabase/functions/_shared/statBounds.js';
import { gearReqs, reqText, unmetReqs } from '../src/data/gearReq.js';
import { Progress } from '../src/systems/progress.js';
import { xpForLevel } from '../src/data/gathering.js';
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
  const empty = { monsters: {}, gear: {}, drops: {}, gearDrops: {}, recipes: {} };
  assert.deepEqual(sanitizeStatOverrides(null), { ...empty, defaults: empty });
  assert.deepEqual(sanitizeStatOverrides('junk'), { ...empty, defaults: empty });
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
  assert.match(src('../src/main.js'), /startStatOverrides\(\(\) => game\.balanceChanged\(\)\);/);
  const load = src('../src/net/statLoad.js');
  assert.match(load, /rest\/v1\/stat_overrides\?id=eq\.1&select=data,version/);
  assert.match(load, /applyStatOverrides\(row\.data, \{ defs: DEFS, version \}\)/);
  const ledger = src('../src/admin/main.js');
  assert.match(ledger, /TABS = \[.*'balance'/);
  assert.match(ledger, /import\('\.\/balance\.js'\)\.then\(\(m\) => m\.mountBalance\(stage, session\)\)/);
  const fn = src('../supabase/functions/admin/index.ts');
  assert.match(fn, /if \(body\.op === "stats_get" \|\| body\.op === "stats_save"\) \{\s*const user = await seatStaff\(admin, body\);[\s\S]*?user\.role !== "master"/);
  assert.match(fn, /\.eq\("id", 1\)\.eq\("version", version\)/, 'a stale save cannot overwrite a newer one');
  assert.match(fn, /from\("stat_override_log"\)\.insert\(/, 'every change is logged');
  const sql = src('../supabase/migrations/20261201141212_stat_overrides.sql');
  assert.match(sql, /enable row level security/);
  assert.match(sql, /grant select on public\.stat_overrides to anon, authenticated;/);
  assert.doesNotMatch(sql, /grant (all|insert|update|delete)[^;]*stat_overrides to (anon|authenticated)/, 'players can read, never write');
  assert.match(sql, /revoke all on public\.stat_override_log from anon, authenticated;/);
});

test('every piece of gear can ask for Attack, Strength, Defense, Agility and Spirit, and equipping checks them all', () => {
  assert.deepEqual(GEAR_REQ_FIELDS.map((r) => r.stat), ['attack', 'strength', 'defense', 'agility', 'spirit']);
  for (const r of GEAR_REQ_FIELDS) assert.ok(GEAR_FIELDS[r.field], r.field);
  const doc = sanitizeStatOverrides({ gear: { ironsword: { reqAttack: 20, reqLevel: 10, reqDefense: 5.4, reqAgility: -3, reqSpirit: 2000 } } });
  assert.deepEqual(doc.gear.ironsword, { reqAttack: 20, reqLevel: 10, reqDefense: 5, reqAgility: 0, reqSpirit: 999 });
  try {
    applyStatOverrides({ gear: { ironsword: { reqAttack: 20, reqLevel: 10, reqSpirit: 5 } } });
    const g = gearById('ironsword');
    assert.deepEqual(gearReqs(g).map((r) => `${r.stat}:${r.level}`), ['attack:20', 'strength:10', 'spirit:5']);
    assert.equal(reqText(g), 'Attack 20, Strength 10, Spirit 5');
    assert.ok(g.stats.some(([k, v]) => k === 'Requires' && v === 'Attack 20, Strength 10, Spirit 5'), 'the catalog line shows them');
    const p = new Progress();
    p.loadRaw({ xp: { attack: xpForLevel(20), strength: xpForLevel(10), spirit: xpForLevel(4) } });
    assert.deepEqual(unmetReqs(g, (s) => p.level(s)).map((r) => r.stat), ['spirit']);
    assert.equal(p.meetsReq(g), false, 'one stat short is still locked');
    p.loadRaw({ xp: { attack: xpForLevel(20), strength: xpForLevel(10), spirit: xpForLevel(5) } });
    assert.equal(p.meetsReq(g), true);
  } finally {
    clearStatOverrides();
  }
  for (const [file, re] of [
    ['../src/main.js', /unmetReqs\(g, \(stat\) => this\.progress\.level\(stat\)\)/],
    ['../src/ui/gear.js', /unmetReqs\(gear, \(stat\) => pr\.level\(stat\)\)/],
    ['../src/ui/catalog.js', /unmetReqs\(g, \(stat\) => pr\.level\(stat\)\)/],
  ]) assert.match(src(file), re, file);
});

test('the guild master can make the current numbers the new defaults; overrides sit on top; originals come back', () => {
  const doc = sanitizeStatOverrides({ defaults: { monsters: { slime: { hp: 50, dmg: 4 } }, gearDrops: { yetiking: { yetikingaxe: 0.02 } } }, monsters: { slime: { dmg: 9 } } });
  assert.equal(countStatOverrides(doc), 1);
  assert.equal(countStatDefaults(doc), 3);
  assert.deepEqual(effectiveStatLayer(doc).monsters.slime, { hp: 50, dmg: 9 }, 'the override wins over the default');
  assert.deepEqual(describeStatChanges(sanitizeStatOverrides({}), doc).sort(), [
    'defaults.gearDrops.yetiking.yetikingaxe: default -> 0.02', 'defaults.monsters.slime.dmg: default -> 4', 'defaults.monsters.slime.hp: default -> 50', 'monsters.slime.dmg: default -> 9',
  ]);
  const defs = { slime: { hp: 18, dmg: 2, speed: 2.6, aggro: 9, gold: [1, 3] } };
  try {
    applyStatOverrides(doc, { defs });
    assert.equal(defs.slime.hp, 50);
    assert.equal(defs.slime.dmg, 9);
    assert.equal(GEAR_DROPS.yetiking.find((d) => d.id === 'yetikingaxe').chance, 0.02);
    // Clearing the override goes back to the new default, not the built-in number.
    applyStatOverrides({ defaults: doc.defaults }, { defs });
    assert.equal(defs.slime.dmg, 4);
  } finally {
    clearStatOverrides();
  }
  assert.equal(defs.slime.hp, 18, 'and restoring brings back the original');
  const bal = src('../src/admin/balance.js');
  for (const act of ['make-default', 'make-default-all', 'reset-row', 'reset-all']) assert.ok(bal.includes(`data-bal="${act}"`), act);
  // There is no separate "original": the default is the only number a value goes back to.
  for (const act of ['restore-row', 'restore-all']) assert.ok(!bal.includes(`data-bal="${act}"`), act);
  assert.doesNotMatch(bal, /· original /);
});

test('the balance list shows each monster at its current level (the one its instance has, else edit, default or built-in) and runs lowest to highest', () => {
  const bal = src('../src/admin/balance.js');
  assert.match(bal, /const levelOf = \(c\) => c\.at\?\.level \|\| Number\(rowDraft\('monsters', c\.id\)\.level \?\? rowDefault\('monsters', c\.id\)\.level \?\? c\.base\.level\)/);
  assert.match(bal, /if \(ui\.section === 'monsters'\) list\.sort\(\(a, b\) => levelOf\(a\) - levelOf\(b\)/);
  assert.match(bal, /<small>\$\{esc\(subOf\(c\)\)\}<\/small>/, 'the list card');
  assert.match(bal, /\$\{esc\(card\.id\)\} · \$\{esc\(subOf\(card\)\)\}/, 'the detail header');
  assert.doesNotMatch(bal, /esc\(c(ard)?\.sub \|\| ''\)/, 'nothing prints the built-in level any more');
});

test('worn gear the hunter no longer meets comes off when the guild master raises its requirement', () => {
  try {
    const p = new Progress();
    p.loadRaw({ xp: { strength: xpForLevel(55), attack: xpForLevel(50) }, crafted: { volcchest: true, volcanumwing: true, copperhelm: true },
      weapon: 'volcanumwing', armor: { chest: 'volcchest', helm: 'copperhelm' } });
    assert.deepEqual(p.takeOffUnmet().map((g) => g.id), [], 'every requirement met: nothing comes off');
    applyStatOverrides({ gear: { volcchest: { reqLevel: 60 }, volcanumwing: { reqAttack: 60 } } });
    const off = p.takeOffUnmet().map((g) => g.id).sort();
    assert.deepEqual(off, ['volcanumwing', 'volcchest']);
    assert.equal(p.data.weapon, null);
    assert.equal(p.data.armor.chest, null);
    assert.equal(p.data.armor.helm, 'copperhelm', 'a piece still met stays on');
    assert.equal(p.crafted('volcchest'), true, 'taken off, not lost');
    assert.equal(p.toggleWear('volcchest', { force: true }), false, 'and it cannot be put back on below the new level');
  } finally {
    clearStatOverrides();
  }
});

test('a new balance reaches a hunter already playing: World 1 says so, the game fetches it and rebuilds its gear', () => {
  const load = src('../src/net/statLoad.js');
  assert.match(load, /export function startStatOverrides\(onChange = null\)/);
  assert.match(load, /applyStatOverrides\(row\.data, \{ defs: DEFS, version \}\);\s*writeCache\(\{ data: row\.data, version \}\);\s*applied\(\);/);
  const mmo = src('../src/net/mmo.js');
  assert.match(mmo, /msg\.type === 'balance'[\s\S]{0,200}refreshStatOverrides\(\)/);
  const main = src('../src/main.js');
  assert.match(main, /startStatOverrides\(\(\) => game\.balanceChanged\(\)\)/);
  assert.match(main, /balanceChanged\(\) \{[\s\S]{0,200}this\.takeOffUnmetGear\(\);\s*this\.applyGear\(\);/);
  // Loading a hunter takes off what they no longer meet before the gear is put on.
  assert.equal((main.match(/this\.takeOffUnmetGear\(\);\s*this\.applyGear\(true\);/g) || []).length, 2);
  const world = src('../server/world.js');
  assert.match(world, /this\._send\(p\.ws, 'balance', \{ version \}\)/);
});

test('balance cards show the stats in force now (edit, else default), not the built-in numbers', () => {
  const bal = src('../src/admin/balance.js');
  assert.match(bal, /const gearNow = \(c, f\) => Number\(rowDraft\('gear', c\.id\)\[f\] \?\? rowDefault\('gear', c\.id\)\[f\] \?\? c\.base\[f\]\)/);
  assert.match(bal, /if \(c\.base\.def != null\) return `\$\{fmt\(gearNow\(c, 'def'\)\)\} def`;/);
  assert.match(bal, /if \(c\.base\.dmg != null\) return `\$\{fmt\(gearNow\(c, 'dmg'\)\)\} dmg`;/);
  assert.match(bal, /<small class="bal-scan">\$\{esc\(scanOf\(c\)\)\}<\/small>/);
  assert.doesNotMatch(bal, /esc\(c\.dossier\.scan\)/, 'the built-in line is no longer drawn on the card');
  assert.match(bal, /scan\.textContent = scanOf\(card\)/, 'the line follows the box while typing');
});
