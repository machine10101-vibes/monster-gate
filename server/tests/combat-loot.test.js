import test from 'node:test';
import assert from 'node:assert/strict';
import { createCombatLoot } from '../combat-loot.js';
import { splitGold, splitXp } from '../../src/social/rewards.js';

function fixture(mode = 'round_robin', drawIndex = () => 0) {
  let time = 10_000;
  const messages = [];
  const a = { id: 'a', userId: 'ua', zone: 'Oakhollow', x: 0, z: 0, serverDamage: 20 };
  const b = { id: 'b', userId: 'ub', zone: 'Oakhollow', x: 1, z: 0, serverDamage: 20 };
  const players = new Map([['a', a], ['b', b]]);
  const party = { id: 'p', loot: mode, members: [{ id: 'a', joinedAt: 1 }, { id: 'b', joinedAt: 1 }] };
  const parties = {
    partyOf: (id) => ['a','b'].includes(id) ? party : null,
    get: (id) => id === 'p' ? party : null,
  };
  const monster = { id: 'm1', type: 'testbeast', zone: 'Oakhollow', x: 2, z: 0, hp: 20, maxHp: 20, level: 2, respawn: 10, drops: [{ kind: 'good', id: 'hide', amount: 1 }] };
  const grants = [];
  const grantIds = new Set();
  const engine = createCombatLoot({
    monsters: [monster], players, parties, now: () => time,
    drawIndex,
    persist: { grantOnce: async (g) => {
      if (grantIds.has(g.rewardId)) return { granted: false };
      grantIds.add(g.rewardId);
      grants.push(g);
      return { granted: true };
    } },
    broadcast: (m) => messages.push(m),
  });
  return { engine, a, b, monster, grants, messages, advance: (ms) => { time += ms; } };
}

/** A kill leaves a body; a solo grant or a party roll starts when a member loots it. */
async function takeAll(f, who = f.a, which = 'all') {
  const corpse = f.messages.find((m) => m.type === 'corpse');
  assert.ok(corpse, 'the kill leaves a body');
  return f.engine.lootCorpse(who, corpse.corpse_id, which);
}

test('solo-world loot goes to the highest damage contributor', async () => {
  const f = fixture();
  f.a.serverDamage = 10;
  f.b.serverDamage = 25;
  f.monster.hp = f.monster.maxHp = 35;
  // Remove party membership while keeping both hunters in World 1.
  let t = 10_000;
  f.engine = createCombatLoot({
    monsters: [f.monster], players: new Map([['a', f.a], ['b', f.b]]),
    parties: { partyOf: () => null }, now: () => t,
    damageFor: (player) => player.serverDamage,
    persist: { grantOnce: async (g) => { f.grants.push(g); return { granted: true }; } },
    broadcast: (m) => f.messages.push(m),
  });
  await f.engine.attack(f.a, 'm1');
  f.monster.x = 1;
  t += 500;
  await f.engine.attack(f.b, 'm1');
  assert.equal(f.grants.some((g) => g.kind === 'good'), false, 'nothing is granted until the body is looted');
  await assert.rejects(() => takeAll(f, f.a), /not yours/);
  await takeAll(f, f.b);
  assert.equal(f.grants.find((g) => g.kind === 'good').userId, 'ub');
});

test('server attack owns damage, kill, XP, gold, respawn and rejects forged range', async () => {
  const f = fixture();
  f.a.x = 100;
  await assert.rejects(() => f.engine.attack(f.a, 'm1'), /out of range/);
  f.a.x = 0;
  const hit = await f.engine.attack(f.a, 'm1');
  assert.deepEqual(hit, { monster_id: 'm1', damage: 20, hp: 0, killed: true, hit_id: 1 });
  assert.ok(f.messages.some((m) => m.type === 'monster_state' && m.damage === 20 && m.hit_id === 1 && m.attacker_id === 'a'));
  assert.equal(f.monster.dead, true);
  // Each living member's share is then split between Strength, Attack and Defense.
  // The party total is the shared-XP split, not a full solo reward for every hunter.
  const soloXp = Math.max(1, Math.round((f.monster.level || 1) * 12));
  const soloGold = Math.max(1, Math.round((f.monster.level || 1) * 3));
  const xpSplit = splitXp(soloXp, 2, { killerIndex: 0 });
  const goldSplit = splitGold(soloGold, 2, { killerIndex: 0 });
  const xpGrants = f.grants.filter((g) => g.kind === 'xp');
  assert.equal(xpGrants.length, 6);
  for (const [user, share] of [['ua', xpSplit.shares[0]], ['ub', xpSplit.shares[1]]]) {
    const mine = xpGrants.filter((g) => g.userId === user);
    assert.deepEqual(mine.map((g) => g.id).sort(), ['attack', 'defense', 'strength']);
    assert.equal(mine.reduce((n, g) => n + g.amount, 0), share);
  }
  const goldGrants = f.grants.filter((g) => g.kind === 'gold');
  assert.deepEqual(goldGrants.map((g) => g.amount).sort((a, b) => a - b), [...goldSplit.shares].sort((a, b) => a - b));
  assert.equal(f.messages.filter((m) => m.type === 'reward_update' && m.kind === 'xp').length, 6);
  assert.equal(f.messages.filter((m) => m.type === 'reward_update' && m.kind === 'gold').length, 2);
  await assert.rejects(() => f.engine.attack(f.a, 'm1'), /not alive/);
  f.advance(10_001);
  await f.engine.tick();
  assert.equal(f.monster.dead, false);
  assert.equal(f.monster.hp, 20);
});

test('weapon reach is respected without inflating melee attacks to bow range', async () => {
  const f = fixture();
  f.monster.hp = 100;
  f.a.x = -2.4;
  assert.equal((await f.engine.attack(f.a, 'm1')).damage, 20);
  f.advance(500);
  const bow = createCombatLoot({
    monsters: [f.monster], players: new Map([['a', f.a]]), parties: { partyOf: () => null },
    now: () => 20_000, rangeFor: (p) => p.held === 'bow' ? 24 : 6,
    persist: { grantOnce: async () => ({ granted: true }) },
  });
  f.a.held = 'bow';
  f.a.x = -20;
  assert.equal((await bow.attack(f.a, 'm1')).damage, 20);
});

test('overworld combat remains valid across tile labels while isolated realms stay protected', async () => {
  const f = fixture();
  f.a.zone = 'Brookside';
  f.monster.x = 4;
  f.monster.zone = 'Oakhollow';
  assert.equal((await f.engine.attack(f.a, 'm1')).damage, 20);

  const g = fixture();
  g.a.zone = 'cave';
  await assert.rejects(() => g.engine.attack(g.a, 'm1'), /another area/);
});

test('two Rift runs do not share a monster, its kill, or its body', async () => {
  const f = fixture();
  f.monster.zone = 'rift';
  f.monster.riftRunId = 'run-a';
  f.a.zone = 'rift';
  f.a.riftRunId = 'run-b';
  f.b.zone = 'rift';
  f.b.riftRunId = 'run-b';
  await assert.rejects(() => f.engine.attack(f.a, 'm1'), /another area/);

  f.a.riftRunId = 'run-a';
  await f.engine.attack(f.a, 'm1');
  const gold = f.grants.filter((g) => g.kind === 'gold');
  assert.deepEqual(gold.map((g) => g.userId), ['ua']);
  const corpse = f.messages.find((m) => m.type === 'corpse');
  await assert.rejects(() => f.engine.lootCorpse(f.b, corpse.corpse_id, 'all'), /another place/);
  assert.equal((await f.engine.lootCorpse(f.a, corpse.corpse_id, 'all')).ok, true);
});

test('an arena match does not share its monster or its kill with the ground outside', async () => {
  const outside = fixture();
  outside.monster.zone = 'colosseum:m1';
  outside.a.zone = 'Oakhollow';
  await assert.rejects(() => outside.engine.attack(outside.a, 'm1'), /another area/);

  const inside = fixture();
  inside.monster.zone = 'colosseum:m1';
  inside.a.zone = 'colosseum:m1';
  inside.b.zone = 'Oakhollow';
  await inside.engine.attack(inside.a, 'm1');
  const gold = inside.grants.filter((g) => g.kind === 'gold');
  assert.equal(gold.length, 1);
  assert.equal(gold[0].userId, 'ua');
});

test('party loot always opens a roll box and awards the winning roller once', async () => {
  const f = fixture();
  await f.engine.attack(f.a, 'm1');
  await takeAll(f);
  const roll = f.messages.find((m) => m.type === 'loot_roll');
  assert.ok(roll);
  assert.equal(roll.auto_roll, true);
  await f.engine.choose(f.a, roll.roll_id, 'greed');
  await f.engine.choose(f.b, roll.roll_id, 'pass');
  const drop = f.grants.find((g) => g.kind === 'good');
  assert.equal(drop.userId, 'ua');
  assert.equal(f.grants.filter((g) => g.kind === 'good').length, 1);
});

test('legacy Need and Greed are equal entries independent of submission order', async () => {
  const f = fixture('need_greed');
  await f.engine.attack(f.a, 'm1');
  await takeAll(f);
  const roll = f.messages.find((m) => m.type === 'loot_roll');
  assert.ok(roll);
  await f.engine.choose(f.b, roll.roll_id, 'greed');
  await f.engine.choose(f.a, roll.roll_id, 'need');
  assert.equal(f.grants.find((g) => g.kind === 'good').userId, 'ua');
});

test('all-pass still awards the item once; duplicate and forged choices fail', async () => {
  const f = fixture('need_greed');
  await f.engine.attack(f.a, 'm1');
  await takeAll(f);
  const roll = f.messages.find((m) => m.type === 'loot_roll');
  await assert.rejects(() => f.engine.choose({ id: 'intruder' }, roll.roll_id, 'need'), /Authenticated hunter/);
  await f.engine.choose(f.a, roll.roll_id, 'pass');
  await assert.rejects(() => f.engine.choose(f.a, roll.roll_id, 'need'), /Choice already/);
  await f.engine.choose(f.b, roll.roll_id, 'pass');
  assert.equal(f.grants.find((g) => g.kind === 'good').userId, 'ua');
});

test('a silent member rolls automatically and can win', async () => {
  const f = fixture('need_greed', n => n - 1);
  await f.engine.attack(f.a, 'm1');
  await takeAll(f);
  const roll = f.messages.find((m) => m.type === 'loot_roll');
  await f.engine.choose(f.a, roll.roll_id, 'greed');
  f.advance(20_001);
  await f.engine.tick();
  assert.equal(f.grants.filter((g) => g.kind === 'good').length, 1);
  assert.equal(f.grants.find(g => g.kind === 'good').userId, 'ub');
  assert.equal(f.engine.pendingRolls(), 0);
});

test('the first draw position can win even if it submits last', async () => {
  const f = fixture('need_greed');
  await f.engine.attack(f.a, 'm1');
  await takeAll(f);
  const roll = f.messages.find((m) => m.type === 'loot_roll');
  await f.engine.choose(f.b, roll.roll_id, 'need');
  await f.engine.choose(f.a, roll.roll_id, 'need');
  assert.equal(f.grants.find((g) => g.kind === 'good').userId, 'ua');
});

test('forged session objects cannot attack or submit loot choices', async () => {
  const f = fixture('need_greed');
  await assert.rejects(() => f.engine.attack({ ...f.a }, 'm1'), /Authenticated hunter/);
  await f.engine.attack(f.a, 'm1');
  await takeAll(f);
  const roll = f.messages.find((m) => m.type === 'loot_roll');
  await assert.rejects(() => f.engine.choose({ ...f.b }, roll.roll_id, 'need'), /Authenticated hunter/);
});

test('Rift chest items use the same per-item draw and durable replay protection', async () => {
  const f = fixture();
  const chest = [
    { kind: 'gold', id: 'gold', amount: 38 },
    { kind: 'good', id: 'copper_ore', amount: 2 },
    { kind: 'good', id: 'birch_logs', amount: 1 },
  ];
  await f.engine.distribute(chest, [f.a, f.b], 'p', 'rift:run-1:chest');
  for (const [index, roll] of f.messages.filter((m) => m.type === 'loot_roll').entries()) {
    const winner = index % 2 ? f.b : f.a;
    const loser = winner === f.a ? f.b : f.a;
    await f.engine.choose(winner, roll.roll_id, 'greed');
    await f.engine.choose(loser, roll.roll_id, 'pass');
  }
  const chestGold = f.grants.filter((g) => g.kind === 'gold');
  assert.equal(chestGold.length, 2);
  assert.equal(chestGold.reduce((n, g) => n + g.amount, 0), 38, 'chest gold is split, not paid in full to each hunter');
  assert.equal(f.grants.find((g) => g.id === 'copper_ore').userId, 'ua');
  assert.equal(f.grants.find((g) => g.id === 'birch_logs').userId, 'ub');
  const before = f.grants.length;
  await f.engine.distribute(chest, [f.a, f.b], 'p', 'rift:run-1:chest');
  assert.equal(f.grants.length, before);
});

test('Rift chest uses the same draw for legacy party modes', async () => {
  const f = fixture('need_greed');
  await f.engine.distribute([{ kind: 'good', id: 'copper_ore', amount: 2 }], [f.a, f.b], 'p', 'rift:run-2:chest');
  const roll = f.messages.find((m) => m.type === 'loot_roll');
  assert.ok(roll);
  await f.engine.choose(f.b, roll.roll_id, 'greed');
  await f.engine.choose(f.a, roll.roll_id, 'need');
  assert.equal(f.grants.find((g) => g.kind === 'good').userId, 'ua');
});

test('the second draw position can win regardless of legacy Need', async () => {
  const f = fixture('need_greed', n => n - 1);
  await f.engine.attack(f.a, 'm1');
  await takeAll(f);
  const roll = f.messages.find((m) => m.type === 'loot_roll');
  await f.engine.choose(f.b, roll.roll_id, 'greed');
  await f.engine.choose(f.a, roll.roll_id, 'need');
  assert.equal(f.grants.find((g) => g.kind === 'good').userId, 'ub');
});

test('weapon contact timing allows a cleave once per target and rejects duplicate, stale and rapid swings', async () => {
  let time = 0;
  const player = { id: 'p', userId: 'u', weapon: 'blade', x: 0, z: 0 };
  const monsters = ['a', 'b'].map((id) => ({ id, hp: 1000, x: 1, z: 0 }));
  const engine = createCombatLoot({ monsters, players: new Map([['p', player]]), now: () => time,
    cooldownFor: () => 200, damageFor: () => ({ damage: 12, crit: true }) });
  assert.equal((await engine.attack(player, 'a', 0, 1)).crit, true);
  assert.equal((await engine.attack(player, 'b', 0, 1)).damage, 12);
  await assert.rejects(engine.attack(player, 'a', 0, 1), /already resolved/);
  await assert.rejects(engine.attack(player, 'a', 1, 2), /not ready/);
  time = 200;
  await engine.attack(player, 'a', 1, 2);
  time = 210;
  await assert.rejects(engine.attack(player, 'b', 0, 1), /not ready/);
  time = 400;
  await engine.attack(player, 'a', 2, 3);
  time = 551;
  await assert.rejects(engine.attack(player, 'b', 2, 3), /not ready/);
  assert.equal(monsters[0].hp, 964);
  assert.equal(monsters[1].hp, 988);
});


test('recreated Player counters can restart at one without bypassing server cadence', async () => {
  let time = 10000;
  const player = { id: 'p', userId: 'u', x: 0, z: 0 };
  const monster = { id: 'm', hp: 1000, x: 1, z: 0 };
  const engine = createCombatLoot({ monsters: [monster], players: new Map([['p', player]]),
    now: () => time, cooldownFor: () => 250 });
  await engine.attack(player, 'm', 0, 99);
  await assert.rejects(engine.attack(player, 'm', 0, 1), /not ready/);
  time += 300;
  await engine.attack(player, 'm', 0, 1);
  await assert.rejects(engine.attack(player, 'm', 0, 1), /already resolved/);
  time += 300;
  await engine.attack(player, 'm', 0, 1); // Another new Player, same ID as the last swing.
  assert.equal(monster.hp, 976);
});


test('a kill grants XP and gold but leaves the drops on the body', async () => {
  const f = fixture();
  await f.engine.attack(f.a, 'm1');
  assert.equal(f.grants.some((g) => g.kind === 'good'), false);
  const corpse = f.messages.find((m) => m.type === 'corpse');
  assert.deepEqual(corpse.items.map((i) => [i.kind, i.id, i.amount]), [['good', 'hide', 1]]);
  assert.equal(corpse.monster_id, 'm1');
  assert.equal(corpse.party, true);
  assert.equal(f.engine.openCorpses(), 1);
});

test('a solo hunter takes items one by one and the body closes when it is empty', async () => {
  let t = 10_000;
  const a = { id: 'a', userId: 'ua', zone: 'Oakhollow', x: 0, z: 0 };
  const monster = { id: 'm1', type: 'beast', name: 'Beast', zone: 'Oakhollow', x: 2, z: 0, hp: 20, maxHp: 20, level: 1, respawn: 10,
    drops: [{ kind: 'good', id: 'hide', amount: 1 }, { kind: 'material', id: 'budgescale', amount: 2 }, { kind: 'good', id: 'bones', amount: 1 }] };
  const grants = []; const messages = [];
  const engine = createCombatLoot({ monsters: [monster], players: new Map([['a', a]]), parties: { partyOf: () => null }, now: () => t,
    damageFor: () => 50, persist: { grantOnce: async (g) => { grants.push(g); return { granted: true }; } }, broadcast: (m) => messages.push(m) });
  await engine.attack(a, 'm1');
  const corpse = messages.find((m) => m.type === 'corpse');
  assert.equal(corpse.items.length, 3);
  assert.equal(corpse.party, false);
  await engine.lootCorpse(a, corpse.corpse_id, 1);
  assert.deepEqual(grants.filter((g) => g.kind === 'material').map((g) => [g.id, g.amount]), [['budgescale', 2]]);
  const update = messages.find((m) => m.type === 'corpse_update');
  assert.deepEqual(update.items.map((i) => i.id), ['hide', 'bones']);
  await assert.rejects(() => engine.lootCorpse(a, corpse.corpse_id, 1), /already been looted/);
  await engine.lootCorpse(a, corpse.corpse_id, 'all');
  assert.equal(grants.filter((g) => g.kind === 'good').length, 2);
  assert.ok(messages.some((m) => m.type === 'corpse_gone' && m.corpse_id === corpse.corpse_id));
  assert.equal(engine.openCorpses(), 0);
  await assert.rejects(() => engine.lootCorpse(a, corpse.corpse_id, 'all'), /nothing left/);
});

test('a body can only be looted up close, by an owner, and expires', async () => {
  const f = fixture();
  await f.engine.attack(f.a, 'm1');
  const corpse = f.messages.find((m) => m.type === 'corpse');
  f.b.x = 40;
  await assert.rejects(() => f.engine.lootCorpse(f.b, corpse.corpse_id, 'all'), /closer/);
  const stranger = { id: 'c', userId: 'uc', zone: 'Oakhollow', x: 1, z: 0 };
  await assert.rejects(() => f.engine.lootCorpse(stranger, corpse.corpse_id, 'all'), /Authenticated hunter/);
  f.advance(300_001);
  await f.engine.tick();
  assert.equal(f.engine.openCorpses(), 0);
  assert.ok(f.messages.some((m) => m.type === 'corpse_gone'));
});

test('in a party every member can loot the body but each item goes to a roll', async () => {
  for (const mode of ['round_robin', 'need_greed']) {
    const f = fixture(mode, n => n - 1);
    await f.engine.attack(f.a, 'm1');
    const corpse = f.messages.find((m) => m.type === 'corpse');
    assert.equal(f.messages.some((m) => m.type === 'loot_roll'), false, 'no roll until someone loots');
    // The party member who did not strike can open it.
    await f.engine.lootCorpse(f.b, corpse.corpse_id, 'all');
    const roll = f.messages.find((m) => m.type === 'loot_roll');
    assert.ok(roll, `${mode}: the item is rolled for`);
    assert.deepEqual(roll.members.sort(), ['a', 'b']);
    assert.equal(f.grants.some((g) => g.kind === 'good'), false, 'nothing is granted before the roll resolves');
    await f.engine.choose(f.a, roll.roll_id, 'greed');
    await f.engine.choose(f.b, roll.roll_id, 'need');
    assert.equal(f.grants.find((g) => g.kind === 'good').userId, 'ub');
  }
});

test('a defeated hunter cannot attack or loot, and a downed party member takes no share', async () => {
  const down = fixture();
  down.b.hp = 0;
  await down.engine.attack(down.a, 'm1');
  const soloXp = Math.max(1, Math.round((down.monster.level || 1) * 12));
  const xp = down.grants.filter((g) => g.kind === 'xp');
  assert.ok(xp.every((g) => g.userId === 'ua'));
  assert.equal(xp.reduce((n, g) => n + g.amount, 0), soloXp);
  assert.equal(down.grants.filter((g) => g.kind === 'gold').length, 1);
  const corpse = down.messages.find((m) => m.type === 'corpse');
  down.a.hp = 0;
  await assert.rejects(() => down.engine.lootCorpse(down.a, corpse.corpse_id, 'all'), /defeated/);
  const fresh = fixture();
  fresh.a.hp = 0;
  await assert.rejects(() => fresh.engine.attack(fresh.a, 'm1'), /defeated/);
  assert.equal(fresh.monster.hp, 20);
});

test('a defeated hunter cannot need or greed', async () => {
  const f = fixture();
  await f.engine.attack(f.a, 'm1');
  await takeAll(f, f.b);
  const roll = f.messages.find((m) => m.type === 'loot_roll');
  f.a.hp = 0;
  await assert.rejects(() => f.engine.choose(f.a, roll.roll_id, 'need'), /roll for loot while defeated/);
  assert.equal(f.messages.some((m) => m.type === 'loot_roll_progress'), false);
});

test('a full bag leaves corpse items on the body; a part-full bag takes only what fits', async () => {
  let t = 10_000;
  const a = { id: 'a', userId: 'ua', zone: 'Oakhollow', x: 0, z: 0 };
  const monster = { id: 'm1', type: 'sandworm', name: 'Sand Worm', zone: 'Oakhollow', x: 2, z: 0, hp: 20, maxHp: 20, level: 1, respawn: 10,
    drops: [{ kind: 'material', id: 'wormhide', amount: 5 }, { kind: 'good', id: 'bones', amount: 1 }] };
  const grants = []; const messages = [];
  const grantIds = new Set();
  const engine = createCombatLoot({ monsters: [monster], players: new Map([['a', a]]), parties: { partyOf: () => null }, now: () => t,
    damageFor: () => 50,
    persist: { grantOnce: async (g) => {
      if (grantIds.has(g.rewardId)) return { granted: false };
      grantIds.add(g.rewardId); grants.push(g); return { granted: true };
    } },
    broadcast: (m) => messages.push(m) });
  await engine.attack(a, 'm1');
  const corpse = messages.find((m) => m.type === 'corpse');
  const items = () => grants.filter((g) => g.kind === 'material' || g.kind === 'good');

  // No room at all: nothing granted, nothing leaves the body, the hunter is told.
  const none = await engine.lootCorpse(a, corpse.corpse_id, 'all', { 0: 0, 1: 0 });
  assert.equal(none.ok, false);
  assert.equal(none.code, 'bag_full');
  assert.equal(none.message, 'No inventory space');
  assert.equal(items().length, 0);
  assert.equal(engine.openCorpses(), 1);
  assert.equal(messages.some((m) => m.type === 'corpse_update'), false);

  // Room for 2 of the 5 parts: 2 are granted, 3 stay on the body for everyone to see.
  const some = await engine.lootCorpse(a, corpse.corpse_id, 0, { 0: 2 });
  assert.equal(some.code, 'bag_full');
  assert.deepEqual(items().map((g) => [g.id, g.amount]), [['wormhide', 2]]);
  const update = messages.filter((m) => m.type === 'corpse_update').at(-1);
  assert.deepEqual(update.items.map((i) => [i.id, i.amount]), [['wormhide', 3], ['bones', 1]]);

  // With room again the rest comes, under a new reward id so the grant is not refused as a repeat.
  const rest = await engine.lootCorpse(a, corpse.corpse_id, 'all', { 0: 3, 1: 1 });
  assert.equal(rest.ok, true);
  assert.equal(rest.code, undefined);
  assert.deepEqual(items().map((g) => [g.id, g.amount]), [['wormhide', 2], ['wormhide', 3], ['bones', 1]]);
  assert.equal(new Set(items().map((g) => g.rewardId)).size, 3);
  assert.equal(engine.openCorpses(), 0);
});

test('an older client that sends no bag room still takes everything', async () => {
  const f = fixture();
  f.engine = createCombatLoot({
    monsters: [f.monster], players: new Map([['a', f.a]]), parties: { partyOf: () => null }, now: () => 10_000,
    damageFor: () => 50, persist: { grantOnce: async (g) => { f.grants.push(g); return { granted: true }; } },
    broadcast: (m) => f.messages.push(m),
  });
  await f.engine.attack(f.a, 'm1');
  const r = await takeAll(f);
  assert.equal(r.ok, true);
  assert.equal(f.grants.filter((g) => g.kind === 'good').length, 1);
});

test('each of four members can win with one tap, even when other members stay silent', async () => {
  for (let i = 0; i < 4; i++) {
    const players = new Map(Array.from('abcd', id => [id, { id, userId: 'u' + id }]));
    const grants = [], rolls = [];
    let time = 1;
    const engine = createCombatLoot({
      players, monsters: [], parties: { get: () => ({ id: 'party' }) }, now: () => time,
      drawIndex: n => { assert.equal(n, 4); return i; },
      persist: { grantOnce: async g => { grants.push(g); return { granted: true }; } },
      broadcast: m => { if (m.type === 'loot_roll') rolls.push(m); },
    });
    await engine.distribute(['ore', 'logs'].map(id => ({ id, amount: 1, kind: 'good' })), [...players.values()], 'party', 'test');
    assert.equal(rolls.length, 2);
    for (const r of rolls) {
      assert.equal(r.ttl_ms, 20000);
      assert.equal(r.auto_roll, true);
      await engine.choose(players.get('a'), r.roll_id, 'need');
    }
    time += 20001;
    await Promise.all([engine.tick(), engine.tick()]);
    assert.deepEqual(grants.map(g => g.userId), Array(2).fill('u' + 'abcd'[i]));
    assert.equal(engine.pendingRolls(), 0);
  }
});
