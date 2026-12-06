import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode } from '../protocol.js';
import { ANN, BEA, collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

const LOOK = { skin: 2, hair: 3, tunic: 1, style: 0 };

test('the World 1 record keeps the gear and look the hunter really has, and a join shows it from the first frame', async (t) => {
  const srv = await startWorld();
  const a = await open(srv.url);
  t.after(async () => { a.terminate(); await srv.close(); });
  // A stale record: no gear at all, as World 1 held for hunters whose gear was made in their own game.
  await srv.persist.createCharacter(ANN, 'Ann', { state: { gold: 10, armor: {}, weapon: null, crafted: { knife: true } } });
  srv.persist.adapter.loadRoster = async () => ({ chars: [
    { name: 'Ann', look: LOOK, hunt: { weapon: 'demonsword', armor: { chest: 'darkchest', helm: 'budgehelm' }, skills: { classId: 'warrior' } } },
  ] });
  const welcome = await hello(a, 'ann', { name: 'Ann' });
  const p = srv.world.players.get(welcome.you.id);
  assert.equal(p.weapon, 'demonsword');
  assert.deepEqual(p.armor, { chest: 'darkchest', helm: 'budgehelm' });
  await srv.world.persistPose(p, true);
  let row = (await srv.persist.loadCharacter(ANN)).state;
  assert.equal(row.weapon, 'demonsword', 'the account save’s weapon is written to the record');
  assert.deepEqual(row.armor, { chest: 'darkchest', helm: 'budgehelm' });
  assert.equal(row.look?.cls, undefined, 'the class is not stored in the look');

  // The hunter changes gear: the live report wins over the (older) account save, and a slot taken off clears.
  a.send(encode('gear_report', { weapon: 'copperonehammer', armor: { chest: 'darkchest' } }));
  await waitUntil(() => p.weapon === 'copperonehammer');
  await srv.world.refreshAppearance(p);
  assert.equal(p.weapon, 'copperonehammer', 'a later roster read does not undo the live report');
  await srv.world.persistPose(p, true);
  row = (await srv.persist.loadCharacter(ANN)).state;
  assert.equal(row.weapon, 'copperonehammer');
  assert.deepEqual(row.armor, { chest: 'darkchest' }, 'the helm taken off is gone from the record');
});

test('gold earned in the hunter’s own game reaches the World 1 record, with no ceiling, and never lowers it', async (t) => {
  const srv = await startWorld();
  const a = await open(srv.url);
  const msgs = [];
  collect(a, msgs);
  t.after(async () => { a.terminate(); await srv.close(); });
  await srv.persist.createCharacter(ANN, 'Ann', { state: { gold: 999_000, goods: {}, materials: {}, crafted: {} } });
  await hello(a, 'ann', { name: 'Ann' });
  await waitUntil(() => msgs.some((m) => m.type === 'reward_snapshot'));
  const snap = msgs.find((m) => m.type === 'reward_snapshot');
  assert.equal(snap.join, true, 'the join snapshot is marked so the client squares its purse once');
  assert.equal(snap.gold, 999_000);
  a.send(encode('inv_earn', { gold: 2_000_000 }));
  await waitUntil(async () => (await srv.persist.loadCharacter(ANN)).state.gold === 2_999_000);
  a.send(encode('inv_earn', { gold: -500 }));
  a.send(encode('inv_earn', { gold: 'lots' }));
  await new Promise((r) => setTimeout(r, 150));
  const row = await srv.persist.loadCharacter(ANN);
  assert.equal(row.state.gold, 2_999_000, 'a negative or unreadable report changes nothing');
  assert.equal(row.gold, 2_999_000, 'the gold column holds the full figure too');
  // A spend past the old limit lowers it by the full amount.
  a.send(encode('inv_spend', { gold: 1_500_000 }));
  await waitUntil(async () => (await srv.persist.loadCharacter(ANN)).state.gold === 1_499_000);
});

test('World 1 gold rewards pay in full past the old 1,000,000 limit', async (t) => {
  const srv = await startWorld();
  t.after(() => srv.close());
  await srv.persist.createCharacter(BEA, 'Bea', { state: { gold: 999_990, goods: {}, materials: {}, crafted: {} } });
  await srv.persist.grantOnce({ rewardId: 'test:uncapped:1', userId: BEA, kind: 'gold', id: 'gold', amount: 50 });
  assert.equal((await srv.persist.loadCharacter(BEA)).state.gold, 1_000_040);
});
