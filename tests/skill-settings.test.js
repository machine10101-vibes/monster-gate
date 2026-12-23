import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  BUILT_IN_XP, SKILL_IDS, SKILL_RATE_FIELDS, XP_CEILING, cleanSkills, countSkills, describeStatChanges,
  sanitizeStatOverrides, skillXpTable,
} from '../supabase/functions/_shared/statBounds.js';
import { applyStatOverrides, clearStatOverrides, skillUnlockTargets, unlockLevelOf } from '../src/data/statOverrides.js';
import { BUILT_IN_XP_TABLE, FISH, LEVEL_SKILLS, ROCKS, SKILL_ORDER, SMELTS, TREES, cookLevel, levelForXp, xpForLevel } from '../src/data/gathering.js';
import { SKILL_RATES, hitChance, strengthMultiplier, staminaHp, spiritMana } from '../src/data/combatStats.js';
import { METALS } from '../src/data/metals.js';
import { arrowLevel } from '../src/data/fletching.js';
import { ENCHANTS } from '../src/data/enchanting.js';
import { GEAR } from '../src/data/catalog.js';
import { buildLedger, setLedgerSkills } from '../supabase/functions/_shared/ledger.js';
import { diffCount, draftOf, sectionOf } from '../src/admin/skills.js';

test('the skills section keeps only known skills, levels and things, inside their bounds', () => {
  const clean = cleanSkills({
    mining: { xp: { 2: 50, '03': 9, 1: 5, 100: 5, 50: 9e9, 60: -4 }, unlocks: { iron: 5, copper: 500, 'Bad Id': 3 }, rates: { meleePerLevel: 1 } },
    strength: { rates: { meleePerLevel: 5, nope: 1 } },
    sailing: { xp: { 2: 1 } },
  });
  assert.deepEqual(clean.mining.xp, { 2: 50, 50: 2_000_000, 60: 1 });
  assert.deepEqual(clean.mining.unlocks, { iron: 5, copper: 99 });
  assert.equal(clean.mining.rates, undefined, 'mining has no per-level rates');
  assert.deepEqual(clean.strength.rates, { meleePerLevel: SKILL_RATE_FIELDS.strength.meleePerLevel.max });
  assert.equal(clean.sailing, undefined);
  assert.equal(countSkills(clean), 6);
  const doc = sanitizeStatOverrides({ skills: clean });
  assert.ok(doc.skills.mining);
  assert.deepEqual(sanitizeStatOverrides({ skills: {} }).skills, undefined, 'an empty section is left out');
  const lines = describeStatChanges({}, doc);
  assert.ok(lines.some((l) => l.startsWith('skills.mining.unlocks: ')), lines.join('\n'));
  assert.equal(SKILL_IDS.length, SKILL_ORDER.length);
  assert.deepEqual([...SKILL_IDS].sort(), [...SKILL_ORDER].sort());
});

test('the built-in XP table is the game table, and a step table lays over it', () => {
  assert.equal(BUILT_IN_XP_TABLE, BUILT_IN_XP);
  assert.deepEqual(skillXpTable(BUILT_IN_XP, {}), [...BUILT_IN_XP]);
  const table = skillXpTable(BUILT_IN_XP, { 2: 10 });
  assert.equal(table[1], 10);
  assert.equal(table[2], 10 + (BUILT_IN_XP[2] - BUILT_IN_XP[1]), 'later levels keep their own steps');
  const huge = skillXpTable(BUILT_IN_XP, Object.fromEntries(Array.from({ length: 98 }, (_, i) => [i + 2, 2_000_000])));
  assert.equal(huge.at(-1), Math.min(XP_CEILING, 98 * 2_000_000));
});

test('every skill lists what its levels open, and the levels match the game before any change', () => {
  for (const id of ['mining', 'smithing', 'fishing', 'cooking', 'woodcutting', 'firemaking', 'fletching', 'enchanting', 'weaving']) {
    const targets = skillUnlockTargets(id);
    assert.ok(targets.length > 0, `${id} has things to open`);
    for (const t of targets) assert.ok(unlockLevelOf(t) >= 1 && unlockLevelOf(t) <= 99, `${id}.${t.id}`);
  }
  assert.equal(skillUnlockTargets('mining').find((t) => t.id === 'iron').obj, ROCKS.iron);
  assert.equal(unlockLevelOf(skillUnlockTargets('fletching').find((t) => t.id === 'iron')), METALS.find((m) => m.id === 'iron').smith);
  for (const id of ['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit']) {
    assert.equal(skillUnlockTargets(id).length, 0);
    assert.ok(SKILL_RATE_FIELDS[id], `${id} has per-level numbers`);
    for (const key of Object.keys(SKILL_RATE_FIELDS[id])) assert.ok(key in SKILL_RATES[id], `${id}.${key}`);
  }
});

test('the game applies a skills section and puts every value back when it is cleared', () => {
  const iron = METALS.find((m) => m.id === 'iron');
  const ironGear = GEAR.filter((g) => g.metal === 'iron' && !g.found && Object.keys(g.recipe || {}).length && g.reqSmith);
  assert.ok(ironGear.length > 0);
  const before = {
    l10: xpForLevel(10, 'mining'), rock: ROCKS.iron.level, smelt: SMELTS.iron.level, smith: iron.smith,
    gear: ironGear.map((g) => g.reqSmith), arrows: arrowLevel(iron), str: strengthMultiplier(11), hit: hitChance(1, 1),
    hp: staminaHp(10), mana: spiritMana(10), cook: cookLevel(FISH.salmon), fire: TREES.birch?.fireLevel,
    ember: ENCHANTS[1].level, mining: LEVEL_SKILLS.mining.unlocks.map(([l]) => l).join(),
  };
  try {
    applyStatOverrides({
      skills: {
        mining: { xp: { 10: 900 }, unlocks: { iron: 5 } },
        smithing: { unlocks: { iron: 25 } },
        fletching: { unlocks: { iron: 40 } },
        strength: { rates: { meleePerLevel: 0.02 } },
        attack: { rates: { hitBase: 0.9 } },
        stamina: { rates: { hpPerLevel: 20 } },
        spirit: { rates: { manaPerLevel: 3 } },
        cooking: { unlocks: { salmon: 12 } },
        firemaking: { unlocks: { birch: 3 } },
        enchanting: { unlocks: { [ENCHANTS[1].id]: 30 } },
      },
    });
    assert.equal(xpForLevel(10, 'mining'), BUILT_IN_XP[8] + 900);
    assert.equal(xpForLevel(10, 'woodcutting'), before.l10, 'other skills keep the built-in curve');
    assert.equal(levelForXp(BUILT_IN_XP[8] + 899, 'mining'), 9);
    assert.equal(ROCKS.iron.level, 5);
    assert.equal(SMELTS.iron.level, 25);
    assert.equal(iron.smith, 25);
    assert.deepEqual(ironGear.map((g) => g.reqSmith), before.gear.map((r) => Math.min(99, r + 25 - before.smith)), 'forged iron gear moves with its metal');
    assert.equal(arrowLevel(iron), 40);
    assert.ok(Math.abs(strengthMultiplier(11) - 1.2) < 1e-9);
    assert.equal(hitChance(1, 1), 0.9);
    assert.equal(staminaHp(10), before.hp * 2);
    assert.equal(spiritMana(10), before.mana * 3);
    assert.equal(cookLevel(FISH.salmon), 12);
    assert.equal(TREES.birch.fireLevel, 3);
    assert.equal(ENCHANTS[1].level, 30);
    assert.ok(LEVEL_SKILLS.mining.unlocks.some(([l, text]) => l === 5 && /iron/i.test(text)), 'the skill page lists iron at 5');
    assert.ok(LEVEL_SKILLS.strength.blurb.includes('2%'));
  } finally {
    clearStatOverrides();
  }
  assert.equal(xpForLevel(10, 'mining'), before.l10);
  assert.equal(ROCKS.iron.level, before.rock);
  assert.equal(SMELTS.iron.level, before.smelt);
  assert.equal(iron.smith, before.smith);
  assert.deepEqual(ironGear.map((g) => g.reqSmith), before.gear);
  assert.equal(arrowLevel(iron), before.arrows);
  assert.equal(strengthMultiplier(11), before.str);
  assert.equal(hitChance(1, 1), before.hit);
  assert.equal(cookLevel(FISH.salmon), before.cook);
  assert.equal(TREES.birch?.fireLevel, before.fire);
  assert.equal(ENCHANTS[1].level, before.ember);
  assert.equal(LEVEL_SKILLS.mining.unlocks.map(([l]) => l).join(), before.mining);
});

test('a smithing level the Balance page sets on a piece still wins', () => {
  const piece = GEAR.find((g) => g.metal === 'iron' && !g.found && Object.keys(g.recipe || {}).length && g.reqSmith);
  const was = piece.reqSmith;
  try {
    applyStatOverrides({ skills: { smithing: { unlocks: { iron: 30 } } }, gear: { [piece.id]: { reqSmith: 33 } } });
    assert.equal(piece.reqSmith, 33);
  } finally {
    clearStatOverrides();
  }
  assert.equal(piece.reqSmith, was);
});

test('the guild ledger counts levels on the same curve as the game', () => {
  const miningOf = (xp) => buildLedger({ accounts: [{
    user_id: '11111111-1111-4111-8111-111111111111', email: 'ann@hunt.test', updated_at: new Date(0).toISOString(), created_at: new Date(0).toISOString(),
    progress: { roster: { chars: [{ id: 'c1', name: 'Ann', hunt: { gold: 1, kills: {}, skills: { classId: 'warrior' }, xp: { mining: xp } } }] } },
  }] }).players[0].roster[0].skills.find((s) => s.id === 'mining').level;
  try {
    setLedgerSkills(null);
    for (const xp of [0, 95, 96, 1000, 50_000, BUILT_IN_XP.at(-1)]) assert.equal(miningOf(xp), levelForXp(xp), `${xp} XP`);
    setLedgerSkills({ mining: { xp: { 2: 10, 3: 10 } } });
    assert.equal(miningOf(20), 3);
  } finally {
    setLedgerSkills(null);
  }
});

test('the admin Skills page drafts, diffs and builds the section it saves', () => {
  const saved = sanitizeStatOverrides({ skills: { fishing: { unlocks: { trout: 9 } } } });
  const draft = draftOf(saved);
  assert.deepEqual(draft.fishing.unlocks, { trout: 9 });
  assert.equal(diffCount(sectionOf(draft), cleanSkills(saved.skills)), 0);
  draft.mining.unlocks.iron = 5;
  draft.strength.rates.meleePerLevel = 0.02;
  draft.fishing.unlocks = {};
  const next = sectionOf(draft);
  assert.deepEqual(next, { strength: { rates: { meleePerLevel: 0.02 } }, mining: { unlocks: { iron: 5 } } });
  assert.equal(diffCount(next, cleanSkills(saved.skills)), 3);
});

test('the admin dashboard has a Skills page for the guild master only', () => {
  const main = readFileSync(new URL('../src/admin/main.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../admin.html', import.meta.url), 'utf8');
  assert.match(main, /'skills'/);
  assert.match(main, /state\.tab === 'skills' && state\.canPromote/);
  assert.match(main, /\['balance', 'skills', 'spawns', 'portals', 'instances', 'traffic'\]\.includes\(state\.tab\) && !state\.canPromote/);
  assert.match(html, /data-tab="skills"/);
  const balance = readFileSync(new URL('../src/admin/balance.js', import.meta.url), 'utf8');
  assert.match(balance, /'xpRate', 'skills', 'bound'\]/, 'resetting the Balance page keeps the skill settings');
});
