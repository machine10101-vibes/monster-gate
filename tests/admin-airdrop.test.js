import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  AIRDROP_LIMITS, applyAccountAirdrop, applyAirdrop, describeAirdrop, raiseWorldState, sanitizeAirdropItems, sanitizeAirdropTargets,
} from '../supabase/functions/_shared/airdrop.js';
import { EDIT_LIMITS } from '../supabase/functions/_shared/adminEdit.js';
import { mergeAccountProgress } from '../supabase/functions/hunter/huntMerge.js';
import { GEAR, isToolGear } from '../src/data/catalog.js';
import { BAG_SLOTS, Progress, STORAGE_SLOTS } from '../src/systems/progress.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const NOW = 1_800_000_000_000;
const U1 = '11111111-2222-4333-8444-555555555555';
const U2 = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const sword = GEAR.find((g) => g.type === 'weapon' && !isToolGear(g));

const progress = () => ({ savedAt: NOW - 5000, roster: { v: 1, last: 'c1', chars: [
  { id: 'c1', name: 'Bram', hunt: { savedAt: NOW - 5000, goods: { oak_logs: 3 }, materials: { budgescale: 9 }, crafted: { knife: true } } },
  { id: 'c2', name: 'Lira', hunt: { savedAt: NOW - 9000, goods: {}, crafted: { knife: true, [sword.id]: true } } },
], deleted: [] } });

test('airdrop items are cleaned: known kinds, plain ids, whole positive amounts, merged, bounded', () => {
  const items = sanitizeAirdropItems([
    { kind: 'goods', id: 'oak_logs', n: 2.7 },
    { kind: 'goods', id: 'oak_logs', n: 3 },
    { kind: 'gear', id: sword.id, n: 5 },
    { kind: 'materials', id: 'budgescale', n: 0 },
    { kind: 'gold', id: 'gold', n: 9 },
    { kind: 'goods', id: 'bad id!', n: 1 },
    { kind: 'materials', id: 'budgescale', n: 10 ** 9 },
  ]);
  assert.deepEqual(items, [
    { kind: 'goods', id: 'oak_logs', n: 5 },
    { kind: 'gear', id: sword.id, n: 1 },
    { kind: 'materials', id: 'budgescale', n: EDIT_LIMITS.stack },
  ]);
  assert.equal(sanitizeAirdropItems([]), null);
  assert.equal(sanitizeAirdropItems('x'), null);
  const many = Array.from({ length: 40 }, (_, i) => ({ kind: 'goods', id: `g${i}`, n: 1 }));
  assert.equal(sanitizeAirdropItems(many).length, AIRDROP_LIMITS.items);
});

test('targets are cleaned: real account ids (ledger acct: prefix allowed), character ids, merged', () => {
  const t = sanitizeAirdropTargets([
    { userId: `acct:${U1}`, charIds: ['c1', 'c1', 'bad id!'] },
    { userId: U1.toUpperCase(), charIds: ['c2'] },
    { userId: 'not-a-uuid', charIds: ['c1'] },
    { userId: U2, charIds: [] },
  ]);
  assert.deepEqual(t, [{ userId: U1, charIds: ['c1', 'c2'] }]);
  assert.equal(sanitizeAirdropTargets([]), null);
});

test('an airdrop adds to counts, gives gear once, and skips gear already owned', () => {
  const before = progress().roster.chars[0].hunt;
  const items = sanitizeAirdropItems([{ kind: 'goods', id: 'oak_logs', n: 4 }, { kind: 'materials', id: 'budgescale', n: 1 }, { kind: 'gear', id: sword.id }, { kind: 'gear', id: 'knife' }]);
  const done = applyAirdrop(before, items, NOW);
  assert.equal(done.hunt.goods.oak_logs, 7);
  assert.equal(done.hunt.materials.budgescale, 10);
  assert.equal(done.hunt.crafted[sword.id], true);
  assert.deepEqual(done.skipped.map((s) => [s.id, s.why]), [['knife', 'owned']]);
  assert.equal(before.goods.oak_logs, 3, 'the hunt passed in is not changed');
  assert.deepEqual(describeAirdrop(done.given), ['4 × oak_logs', '1 × budgescale', sword.id]);
});

test('every chosen character gets it; the account save is the newest copy and beats the device', () => {
  const stored = progress();
  const items = sanitizeAirdropItems([{ kind: 'goods', id: 'oak_logs', n: 2 }, { kind: 'gear', id: sword.id }]);
  const done = applyAccountAirdrop(stored, ['c1', 'c2', 'ghost'], items, NOW);
  assert.ok(done.changed);
  const [bram, lira, ghost] = done.results;
  assert.equal(bram.given.length, 2);
  assert.deepEqual(lira.skipped.map((s) => s.id), [sword.id], 'Lira already owns the sword');
  assert.equal(ghost.missing, true);
  const chars = done.progress.roster.chars;
  assert.equal(chars[0].hunt.goods.oak_logs, 5);
  assert.equal(chars[1].hunt.goods.oak_logs, 2);
  assert.ok(chars[0].hunt.savedAt > NOW && done.progress.savedAt === chars[0].hunt.savedAt);
  // A device still holding the old copy, saved a moment before the airdrop, does not undo it.
  const device = progress();
  device.roster.chars[0].hunt.savedAt = NOW + 2000;
  device.savedAt = NOW + 2000;
  const merged = mergeAccountProgress(done.progress, device);
  assert.equal(merged.roster.chars.find((c) => c.id === 'c1').hunt.goods.oak_logs, 5);
  assert.equal(stored.roster.chars[0].hunt.goods.oak_logs, 3, 'the stored save passed in is not changed');
  // Nothing new to give: nothing is written.
  const again = applyAccountAirdrop(progress(), ['c2'], sanitizeAirdropItems([{ kind: 'gear', id: sword.id }]), NOW);
  assert.equal(again.changed, false);
});

test('the World 1 record is raised by what was given and never lowered', () => {
  const r = raiseWorldState({ gold: 50, goods: { oak_logs: 1 }, crafted: { knife: true } }, [
    { kind: 'goods', id: 'oak_logs', n: 4 }, { kind: 'materials', id: 'budgescale', n: 2 }, { kind: 'gear', id: sword.id, n: 1 },
  ]);
  assert.ok(r.changed);
  assert.deepEqual(r.state.goods, { oak_logs: 5 });
  assert.deepEqual(r.state.materials, { budgescale: 2 });
  assert.equal(r.state.crafted[sword.id], true);
  assert.equal(r.state.gold, 50);
});

test('a full bag still takes the airdrop, holds it past 40 slots, and returns to 40 once room is made', () => {
  const p = new Progress();
  p.sessionOnly = true;
  // A full bag: 40 one-slot logs.
  const hunt = { goods: { oak_logs: BAG_SLOTS }, materials: {}, crafted: {}, weapon: null, armor: {}, storage: Array.from({ length: STORAGE_SLOTS }, () => null) };
  const items = sanitizeAirdropItems([{ kind: 'gear', id: sword.id }, { kind: 'materials', id: 'budgescale', n: 3 }]);
  const { hunt: dropped } = applyAirdrop(hunt, items, NOW);
  p.loadRaw(dropped);
  assert.equal(p.crafted(sword.id), true, 'the airdropped sword is in the bag');
  assert.equal(p.count('budgescale'), 3, 'the airdropped parts are in the bag');
  assert.equal(p.bagSlotsUsed(), BAG_SLOTS + 2, 'the bag holds more than its slots');
  assert.equal(BAG_SLOTS, 40, 'the bag itself is no bigger');
  // Over the limit nothing new fits...
  assert.equal(p.roomFor('good', 'copper_ore'), 0);
  assert.equal(p.wouldFit({ goods: { copper_ore: 1 } }), false);
  // ...but the hunter can still put things down, and once two slots are cleared the bag is at its usual 40.
  assert.ok(p.wouldFit({ goods: { oak_logs: -1 } }));
  p.takeGood('oak_logs', 2);
  assert.equal(p.bagSlotsUsed(), BAG_SLOTS);
  assert.equal(p.roomFor('good', 'copper_ore'), 0, 'full again, not bigger: the airdrop added no room');
  p.takeGood('oak_logs', 1);
  assert.equal(p.roomFor('good', 'copper_ore'), 1);
  assert.equal(p.crafted(sword.id), true);
});

test('only the guild master can airdrop, the seat is given up before the save, and both writes are versioned', () => {
  const fn = src('../supabase/functions/admin/index.ts');
  const op = fn.slice(fn.indexOf('body.op === "airdrop"'));
  assert.match(op.slice(0, 400), /user\.role !== "master"/);
  const body = fn.slice(fn.indexOf('async function airdropAccount('));
  const seat = body.indexOf('writeAccountSession('), write = body.indexOf('.from("hunter_accounts")\n      .update(');
  assert.ok(seat > 0 && write > seat, 'the seat is given up before the save is written');
  assert.match(body, /\.eq\("revision", revision\)/);
  assert.match(body, /\.eq\("version", version\)/);
  assert.match(body, /raiseWorldState\(/);
});
