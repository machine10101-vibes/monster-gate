import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { Progress } from '../src/systems/progress.js';
import { BAG_SLOTS } from '../src/systems/stacks.js';
import { GOODS } from '../src/data/gathering.js';
import { squareBagWithRecord } from '../src/systems/rewardSync.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

function bag(goods = {}) {
  const p = new Progress();
  p.loadRaw({ goods });
  return p;
}

test('a reconnect does not hand back ore and coal already smelted but not yet told to World 1', () => {
  // What happened on 2026-12-17: the bag held 12 iron ore and 13 coal, World 1's record still held 38 and 44,
  // because the smelting that used them up was still waiting to be sent. The join snapshot put 38 and 44 back.
  const p = bag({ iron_ore: 12, coal: 13 });
  const spent = [];
  squareBagWithRecord(p, {
    join: true, goods: { iron_ore: 38, coal: 44 }, materials: {},
    pendingSpend: { goods: { iron_ore: 26, coal: 31 }, materials: {} },
  }, (...a) => spent.push(a));
  assert.equal(p.good('iron_ore'), 12);
  assert.equal(p.good('coal'), 13);
  assert.deepEqual(spent, [], 'the waiting spend already brings the record down');
});

test('a reward the last account save missed still comes back, but never past the bag\'s room', () => {
  const p = bag({ iron_ore: 5 });
  squareBagWithRecord(p, { join: true, goods: { iron_ore: 8 }, materials: {} }, () => assert.fail('nothing to take off'));
  assert.equal(p.good('iron_ore'), 8, 'room in the bag: the missed ore comes back');

  // Fill every slot but the iron ore's own stack, then offer far more ore than the bag holds.
  const fill = Object.keys(GOODS).filter((id) => id !== 'iron_ore' && id !== 'coal' && !GOODS[id].session);
  const full = bag({ iron_ore: 5 });
  for (const id of fill) { if (full.bagSlotsUsed() >= BAG_SLOTS) break; full.addGood(id, 1, false); }
  assert.equal(full.bagSlotsUsed(), BAG_SLOTS, 'the bag is full');
  const room = full.roomFor('good', 'iron_ore');
  const spent = [];
  squareBagWithRecord(full, { join: true, goods: { iron_ore: 200, coal: 50 }, materials: {} }, (...a) => spent.push(a));
  assert.equal(full.good('iron_ore'), 5 + room, 'only what fits in the ore\'s own stack');
  assert.equal(full.good('coal'), 0, 'no slot for coal: none comes in');
  assert.equal(full.bagSlotsUsed(), BAG_SLOTS, 'never past the bag\'s room');
  assert.deepEqual(spent, [['good', 'iron_ore', 200 - 5 - room], ['good', 'coal', 50]], 'what the bag cannot take comes off the record');
});

test('the join snapshot is read with the goods and materials still waiting to be told to World 1', () => {
  const mmo = src('../src/net/mmo.js');
  assert.match(mmo, /this\.rewardSnapshot = \{ \.\.\.msg, pendingGold: this\.unsentGold\(\), pendingSpend: this\.unsentSpend\(\) \};/);
  assert.match(mmo, /unsentSpend\(\) \{/);
  const main = src('../src/main.js');
  assert.match(main, /squareBagWithRecord\(this\.progress, snapshot, /);
  assert.doesNotMatch(main, /data\.goods = mergeCounts\(/, 'goods are no longer merged by the larger count');
});

test('a World 1 reward the bag cannot hold comes off the record, and a full bag tells World 1 its room', () => {
  const main = src('../src/main.js');
  assert.match(main, /if \(added < amount\) \{[\s\S]{0,400}this\.mmo\?\.reportSpend\?\.\(reward\.kind, String\(reward\.id\), amount - added\)/);
  const gather = src('../src/systems/gather.js');
  // What a full bag cannot take World 1 lays on the ground under the hunter, never on the record (server/ground.js spill).
  assert.match(gather, /this\.gatherRoom\(s, catchId\)/, 'a full bag tells World 1 how much it takes');
  assert.equal((gather.match(/^  yieldOf\(/gm) || []).length, 1, 'one yieldOf');
});
