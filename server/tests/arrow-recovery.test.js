import test from 'node:test';
import assert from 'node:assert/strict';
import { createCombatLoot } from '../combat-loot.js';

function field({ party = false, drops = [{ kind: 'good', id: 'bones', amount: 1 }], roll = () => 0 } = {}) {
  let time = 1_000_000;
  const sent = [];
  const grants = [];
  const hunter = (id) => ({ id, userId: 'user-' + id, x: 0, y: 0, z: 0, zone: 'Oakhollow', hp: 20, held: 'bow', joinedAt: 1 });
  const a = hunter('a');
  const b = hunter('b');
  const players = new Map([[a.id, a], [b.id, b]]);
  const mob = { id: 'm1', type: 'slime', level: 1, hp: 10, maxHp: 10, x: 5, y: 0, z: 0, zone: 'Oakhollow', respawn: 5 };
  const p = { id: 'p1', members: [{ id: 'a', joinedAt: 1 }, { id: 'b', joinedAt: 2 }] };
  const loot = createCombatLoot({
    monsters: [mob], players, now: () => time,
    parties: { partyOf: () => (party ? p : null), get: () => (party ? p : null) },
    persist: { grantOnce: async (r) => { grants.push(r); return { granted: true }; } },
    damageFor: () => 10, dropsFor: () => drops, arrowRandom: roll,
    broadcast: (frame, to) => { for (const t of to || [a, b]) sent.push({ to: t.id, ...frame }); },
  });
  const shoot = (who, n, arrow = 'iron_arrow') => {
    let counted = 0;
    for (let i = 0; i < n; i++) { time += 600; if (loot.arrowShot(who, 'm1', arrow)) counted++; }
    return counted;
  };
  const goods = () => grants.filter((g) => g.kind === 'good').map((g) => [g.userId, g.id, g.amount]);
  return { a, b, mob, loot, sent, goods, shoot, wait: (ms) => { time += ms; }, body: (id) => sent.find((f) => f.type === 'corpse' && f.to === id) };
}

test('arrows shot at a monster are found on its body, each at 50%', async () => {
  let n = 0;
  const f = field({ roll: () => (n++ % 2 ? 0.9 : 0.1) });
  assert.equal(f.shoot(f.a, 6), 6);
  await f.loot.attack(f.a, 'm1');
  const arrows = f.body('a').items.find((it) => it.id === 'iron_arrow');
  assert.equal(arrows.amount, 3);
  assert.equal(arrows.own, true);
  await f.loot.lootCorpse(f.a, f.body('a').corpse_id, 'all');
  assert.deepEqual(f.goods(), [['user-a', 'bones', 1], ['user-a', 'iron_arrow', 3]]);
  assert.equal(f.loot.openCorpses(), 0);
});

test('a monster with no drops still leaves a body for the arrows, and none when every arrow broke', async () => {
  const some = field({ drops: [] });
  some.shoot(some.a, 1);
  await some.loot.attack(some.a, 'm1');
  assert.deepEqual(some.body('a').items.map((it) => it.id), ['iron_arrow']);
  const none = field({ drops: [], roll: () => 0.5 });
  none.shoot(none.a, 5);
  await none.loot.attack(none.a, 'm1');
  assert.equal(none.body('a'), undefined);
});

test('in a party the arrows go to the hunter who shot them, with no roll', async () => {
  const f = field({ party: true });
  f.shoot(f.a, 2);
  f.shoot(f.b, 3, 'steel_arrow');
  await f.loot.attack(f.a, 'm1');
  assert.deepEqual(f.body('a').items.map((it) => it.id), ['bones', 'iron_arrow']);
  assert.deepEqual(f.body('b').items.map((it) => it.id), ['bones', 'steel_arrow']);
  const id = f.body('a').corpse_id;
  const theirs = f.body('b').items[1].i;
  await assert.rejects(() => f.loot.lootCorpse(f.a, id, theirs), /already been looted/, 'nobody takes another hunter\'s arrows');
  await f.loot.lootCorpse(f.a, id, 'all');
  assert.deepEqual(f.goods(), [['user-a', 'iron_arrow', 2]]);
  assert.deepEqual(f.sent.filter((s) => s.type === 'loot_roll' && s.to === 'a').map((s) => s.item.id), ['bones']);
  assert.ok(f.sent.some((s) => s.type === 'corpse_gone' && s.to === 'a'), 'the body goes from a screen with nothing left on it');
  assert.ok(!f.sent.some((s) => s.type === 'corpse_gone' && s.to === 'b'));
  await f.loot.lootCorpse(f.b, id, 'all');
  assert.deepEqual(f.goods().at(-1), ['user-b', 'steel_arrow', 3]);
  assert.equal(f.loot.openCorpses(), 0);
});

test('a stranger who helped gets only their own arrows, and the owner keeps the loot', async () => {
  const f = field();
  f.shoot(f.b, 2);
  await f.loot.attack(f.a, 'm1');
  assert.deepEqual(f.body('b').items.map((it) => it.id), ['iron_arrow']);
  assert.deepEqual(f.body('a').items.map((it) => it.id), ['bones']);
  await assert.rejects(() => f.loot.lootCorpse(f.b, f.body('b').corpse_id, f.body('a').items[0].i), /already been looted/);
});

test('made-up arrow counts are refused', () => {
  const f = field();
  let counted = 0;
  for (let i = 0; i < 50; i++) if (f.loot.arrowShot(f.a, 'm1', 'iron_arrow')) counted++;
  assert.equal(counted, 5, 'no faster than a bow can shoot');
  f.wait(10_000);
  assert.equal(f.loot.arrowShot(f.a, 'm1', 'gold'), false);
  assert.equal(f.loot.arrowShot(f.a, 'nobody', 'iron_arrow'), false);
  f.a.held = 'sword';
  assert.equal(f.loot.arrowShot(f.a, 'm1', 'iron_arrow'), false);
  f.a.held = 'bow';
  f.a.x = 90;
  assert.equal(f.loot.arrowShot(f.a, 'm1', 'iron_arrow'), false);
});

test('a monster that comes back starts with no arrows in it', async () => {
  const f = field({ drops: [] });
  f.shoot(f.a, 2);
  await f.loot.attack(f.a, 'm1');
  f.wait(60_000);
  await f.loot.tick();
  assert.equal(f.mob.dead, false);
  f.sent.length = 0;
  await f.loot.attack(f.a, 'm1');
  assert.equal(f.body('a'), undefined);
});
