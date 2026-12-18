import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EDIT_LIMITS, applyAccountEdit, applyHuntEdit, capWorldState, describeHuntEdit, sanitizeHuntEdit, worldRecordId } from '../supabase/functions/_shared/adminEdit.js';
import { characterRecordId } from '../server/persistence/ids.js';
import { mergeAccountProgress } from '../supabase/functions/hunter/huntMerge.js';
import { MAX_LEVEL, xpForLevel } from '../src/data/gathering.js';
import { XP_CEILING } from '../supabase/functions/_shared/statBounds.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const NOW = 1_800_000_000_000;
const hunt = () => ({
  savedAt: NOW - 5000, gold: 120, xp: { strength: 5000, mining: 400 },
  goods: { copper_ore: 30 }, materials: { budgescale: 9 },
  crafted: { knife: true, budgeblade: true, budgehelm: true, wolfcape: true },
  weapon: 'budgeblade', armor: { helm: 'budgehelm', cape: 'wolfcape' },
  storage: [{ k: 'gear', id: 'budgehelm', n: 1 }, { k: 'good', id: 'coal', n: 3 }, null],
});
const progress = () => ({ savedAt: NOW - 5000, roster: { v: 1, last: 'c1', chars: [
  { id: 'c1', name: 'Bram', hunt: hunt() }, { id: 'c2', name: 'Lira', hunt: { savedAt: NOW - 9000, gold: 7 } },
], deleted: [] } });

test('an edit is cleaned: bounded numbers, plain ids, nothing else', () => {
  assert.equal(sanitizeHuntEdit(null), null);
  assert.equal(sanitizeHuntEdit({ nonsense: 1, crafted: { knife: false } }), null, 'the knife is never taken');
  const e = sanitizeHuntEdit({
    gold: 9e12, xp: { strength: -4, 'bad id!': 3, mining: 12.9 }, goods: { copper_ore: 1e9 },
    crafted: { budgeblade: false, ironhelm: true, weird: 'yes' }, weapon: null, armor: { helm: null, cape: 'yeticape', 'x y': 'a' },
    hunter: { rank: 9 }, skills: {},
  });
  assert.deepEqual(e, {
    gold: EDIT_LIMITS.gold, xp: { strength: 0, mining: 12 }, goods: { copper_ore: EDIT_LIMITS.stack },
    crafted: { budgeblade: false, ironhelm: true }, weapon: null, armor: { helm: null, cape: 'yeticape' },
  });
  // The guild master can make levels take more XP than the built-in table, up to the hard ceiling.
  assert.equal(EDIT_LIMITS.xp, XP_CEILING, 'the XP ceiling is the most a skill can hold');
  assert.ok(EDIT_LIMITS.xp >= xpForLevel(MAX_LEVEL), 'the built-in level 99 fits under it');
});

test('gold, counts and gear are set; taken gear comes off the hunter and out of storage', () => {
  const before = hunt();
  const after = applyHuntEdit(before, sanitizeHuntEdit({
    gold: 500, goods: { copper_ore: 0, iron_ore: 12 }, materials: { budgescale: 2 },
    crafted: { budgeblade: false, budgehelm: false, yeticape: true }, armor: { cape: 'yeticape', chest: 'notowned' },
  }), NOW);
  assert.equal(after.gold, 500);
  assert.deepEqual(after.goods, { iron_ore: 12 });
  assert.deepEqual(after.materials, { budgescale: 2 });
  assert.deepEqual(after.crafted, { knife: true, wolfcape: true, yeticape: true });
  assert.equal(after.weapon, null);
  assert.deepEqual(after.armor, { cape: 'yeticape' }, 'unowned gear is not put on');
  assert.deepEqual(after.storage, [null, { k: 'good', id: 'coal', n: 3 }, null]);
  assert.equal(after.savedAt, NOW);
  assert.equal(before.gold, 120, 'the stored hunt is not changed in place');
  assert.deepEqual(describeHuntEdit(before, after).sort(), [
    'budgescale 9 → 2', 'cape wolfcape → yeticape', 'copper_ore 30 → 0', 'gave yeticape', 'gold 120 → 500',
    'helm budgehelm → none', 'iron_ore 0 → 12', 'took budgeblade', 'took budgehelm', 'weapon budgeblade → none',
  ]);
});

test('the edited character is the newest copy, so the player\'s device takes it and does not save over it', () => {
  const stored = progress();
  const done = applyAccountEdit(stored, 'c1', sanitizeHuntEdit({ gold: 5, crafted: { budgeblade: false } }), NOW);
  assert.equal(done.name, 'Bram');
  assert.ok(done.after.savedAt > NOW && done.progress.savedAt === done.after.savedAt);
  assert.equal(done.progress.roster.chars[1].hunt.gold, 7, 'other characters are untouched');
  assert.equal(stored.roster.chars[0].hunt.gold, 120);
  assert.equal(applyAccountEdit(stored, 'nope', { gold: 1 }, NOW), null);
  // The device still holds the old hunt, saved a moment before the edit: the server merge keeps the edit.
  const device = progress();
  device.roster.chars[0].hunt.savedAt = NOW + 2000;
  device.savedAt = NOW + 2000;
  const merged = mergeAccountProgress(done.progress, device);
  const bram = merged.roster.chars.find((c) => c.id === 'c1').hunt;
  assert.equal(bram.gold, 5);
  assert.equal(bram.crafted.budgeblade, undefined);
});

test('the World 1 record is capped so it cannot hand the old numbers or gear back', () => {
  const state = { gold: 900, xp: { strength: 9000 }, goods: { copper_ore: 50, coal: 5 }, materials: { budgescale: 1 }, crafted: { budgeblade: true, volcanumwing: true } };
  const { state: next, changed } = capWorldState(state, sanitizeHuntEdit({ gold: 100, goods: { copper_ore: 0 }, materials: { budgescale: 4 }, crafted: { budgeblade: false, yeticape: true } }));
  assert.equal(changed, true);
  assert.equal(next.gold, 100);
  assert.deepEqual(next.goods, { coal: 5 });
  assert.deepEqual(next.materials, { budgescale: 1 }, 'a record below the new number is left alone');
  assert.deepEqual(next.crafted, { volcanumwing: true });
  assert.deepEqual(next.xp, { strength: 9000 });
  assert.equal(capWorldState(state, { gold: 5000 }).changed, false);
});

test('a character\'s World 1 record id matches the world server\'s own rule', async () => {
  const sha1 = async (text) => createHash('sha1').update(text).digest();
  const account = '00000000-0000-4000-8000-000000000001';
  assert.equal(await worldRecordId(account, 'Bram', 'bram ', sha1), account);
  assert.equal(await worldRecordId(account, 'Bram', '', sha1), account);
  for (const name of ['Lira', ' lira', 'Ser Odd']) {
    assert.equal(await worldRecordId(account, name, 'Bram', sha1), characterRecordId(account, name, 'Bram'));
  }
});

test('only the guild master can read or edit a hunter, and the edit gives up the player\'s seat first', () => {
  const fn = src('../supabase/functions/admin/index.ts');
  const block = fn.slice(fn.indexOf('body.op === "hunter_get"'));
  assert.match(block.slice(0, 500), /user\.role !== "master"/);
  const edit = fn.slice(fn.indexOf('async function hunterEdit('));
  const seat = edit.indexOf('writeAccountSession('), write = edit.indexOf('.from("hunter_accounts")\n    .update(');
  assert.ok(seat > 0 && write > seat, 'the seat is given up before the save is written');
  assert.match(edit, /\.eq\("revision", revision\)/, 'a save that changed underneath is refused');
  assert.match(edit, /version: version \+ 1/, 'the World 1 record is versioned');
});
