import test from 'node:test';
import assert from 'node:assert/strict';
import { createCombatLoot } from '../combat-loot.js';
import { checkClientHit, hitCap, budgetFor, RANGE, DOT_CAP, BUDGET_WINDOW_MS } from '../damageCheck.js';
import { rollMeleeDamage } from '../../src/entities/combatMath.js';

function fixture({ learned = null, weaponDmg = 10 } = {}) {
  let time = 10_000;
  const messages = [];
  const a = { id: 'a', userId: 'ua', zone: 'Oakhollow', x: 0, z: 0 };
  const players = new Map([['a', a]]);
  const monster = { id: 'm1', type: 'slime', zone: 'Oakhollow', x: 2, z: 0, hp: 500, maxHp: 500, level: 2, respawn: 10, drops: [] };
  const engine = createCombatLoot({
    monsters: [monster], players, parties: { partyOf: () => null }, now: () => time,
    hitProfile: () => ({ weaponDmg, learned }),
    persist: { grantOnce: async () => ({ granted: true }) },
    broadcast: (m) => messages.push(m),
  });
  return { engine, a, monster, messages, advance: (ms) => { time += ms; } };
}

test('a solo-identical client hit lands for exactly its damage, crit included', async () => {
  const f = fixture();
  const r = await f.engine.attack(f.a, 'm1', 0, null, { damage: 17, kind: 'melee', crit: true });
  assert.equal(r.damage, 17);
  assert.equal(r.crit, true);
  assert.equal(f.monster.hp, 483);
  const state = f.messages.find((m) => m.type === 'monster_state');
  assert.equal(state.damage, 17);
});

test('every honest solo melee roll fits under the per-hit cap', () => {
  for (const dmg of [6, 10, 22, 36, 66, 91]) {
    const item = { dmg, held: 'blade', kind: 'melee' };
    // Highest roll: heavy combo, a critical, the top of the variance and strong passive stacking.
    const top = rollMeleeDamage(item, 2, { melee: 2.2, crit: 1 }, () => 0.999999).damage;
    assert.ok(top <= hitCap(dmg, 'melee'), `weapon ${dmg}: ${top} <= ${hitCap(dmg, 'melee')}`);
  }
});

test('skills, spells, ranged shots and damage-over-time ticks are accepted', async () => {
  const f = fixture({ learned: { fireball: true } });
  assert.equal((await f.engine.attack(f.a, 'm1', 0, null, { damage: 48, kind: 'spell', skill: 'fireball' })).damage, 48);
  assert.equal((await f.engine.attack(f.a, 'm1', 0, null, { damage: 14, kind: 'ranged' })).damage, 14);
  assert.equal((await f.engine.attack(f.a, 'm1', 0, null, { damage: 3, kind: 'dot' })).damage, 3);
});

test('forged hits are refused', async () => {
  const f = fixture({ learned: {} });
  await assert.rejects(() => f.engine.attack(f.a, 'm1', 0, null, { damage: 5000, kind: 'melee' }), /too strong/);
  await assert.rejects(() => f.engine.attack(f.a, 'm1', 0, null, { damage: 20, kind: 'laser' }), /Unknown hit/);
  await assert.rejects(() => f.engine.attack(f.a, 'm1', 0, null, { damage: 20, kind: 'spell', skill: 'nope' }), /Unknown skill/);
  await assert.rejects(() => f.engine.attack(f.a, 'm1', 0, null, { damage: 20, kind: 'spell', skill: 'fireball' }), /not learned/);
  await assert.rejects(() => f.engine.attack(f.a, 'm1', 0, null, { damage: DOT_CAP + 1, kind: 'dot' }), /too strong/);
  await assert.rejects(() => f.engine.attack(f.a, 'm1', 0, null, { damage: 0, kind: 'melee' }), /Invalid damage/);
  f.monster.x = RANGE.melee + 5;
  await assert.rejects(() => f.engine.attack(f.a, 'm1', 0, null, { damage: 10, kind: 'melee' }), /out of range/);
  assert.equal(f.monster.hp, 500, 'nothing landed');
});

test('a rapid stream of maximum hits runs into the damage budget, which then refills', async () => {
  const f = fixture({ weaponDmg: 10 });
  f.monster.hp = f.monster.maxHp = 100000;
  const cap = hitCap(10, 'melee');
  let landed = 0;
  for (let i = 0; i < 40; i++) {
    try { await f.engine.attack(f.a, 'm1', 0, null, { damage: cap, kind: 'melee' }); landed += cap; } catch (err) { assert.match(err.message, /too fast/); }
  }
  assert.ok(landed <= budgetFor(10), `${landed} <= ${budgetFor(10)}`);
  f.advance(BUDGET_WINDOW_MS + 1);
  assert.equal((await f.engine.attack(f.a, 'm1', 0, null, { damage: cap, kind: 'melee' })).damage, cap);
});

test('one melee swing hits each target once, but a cleave reaches several', async () => {
  const f = fixture();
  await f.engine.attack(f.a, 'm1', 0, 7, { damage: 12, kind: 'melee' });
  await assert.rejects(() => f.engine.attack(f.a, 'm1', 0, 7, { damage: 12, kind: 'melee' }), /already resolved/);
  f.advance(500);
  assert.equal((await f.engine.attack(f.a, 'm1', 0, 8, { damage: 12, kind: 'melee' })).damage, 12);
});

test('a hit makes a light monster flinch out of its windup', async () => {
  const f = fixture();
  f.monster.state = 'windup';
  await f.engine.attack(f.a, 'm1', 0, null, { damage: 5, kind: 'melee' });
  assert.equal(f.monster.state, 'chase');
  assert.ok(f.monster.stunUntil > 10_000);
});

test('frames without client damage keep the old server roll', async () => {
  const f = fixture();
  const r = await f.engine.attack(f.a, 'm1', 0, null, null);
  assert.ok(r.damage >= 1);
});

test('checkClientHit treats an unknown learned map as no skill check', () => {
  const ok = checkClientHit({ kind: 'spell', skill: 'fireball', damage: 30, weaponDmg: 10, learned: null, dist: 3 });
  assert.equal(ok.ok, true);
});

test('World 1: a skill stun and slow reach the server monster, bounded', async () => {
  const { startWorld, open, hello, waitUntil } = await import('./lib/helpers.js');
  const { encode } = await import('../protocol.js');
  const { MAX_STUN_S } = await import('../world.js');
  let clock = 10_000;
  const srv = await startWorld({ now: () => clock });
  const a = await open(srv.url);
  const wa = await hello(a, 'ann', { name: 'Ann' });
  const monster = srv.world.monsters.find((m) => m.id === 'field_slime_0');
  Object.assign(srv.world.players.get(wa.you.id), { x: monster.x + 3, z: monster.z });
  a.send(encode('monster_status', { monster_id: monster.id, kind: 'stun', time: 99, power: 0 }));
  await waitUntil(() => monster.stunUntil > 0);
  assert.equal(monster.stunUntil, clock + MAX_STUN_S * 1000, 'stun capped');
  a.send(encode('monster_status', { monster_id: monster.id, kind: 'slow', time: 3, power: 0.01 }));
  await waitUntil(() => monster.slowUntil > 0);
  assert.equal(monster.slowMul, 1 / 3, 'slow never below a third of speed');
  // A stunned monster beside its hunter does not wind up.
  monster.state = 'chase';
  clock += 200;
  await new Promise((r) => setTimeout(r, 120));
  assert.notEqual(monster.state, 'windup');
  a.close(); await srv.close();
});

function killFixture({ focus, rejectStats = [] } = {}) {
  const grants = [];
  const messages = [];
  const a = { id: 'a', userId: 'ua', zone: 'Oakhollow', x: 0, z: 0, trainFocus: focus };
  const monster = { id: 'm1', type: 'slime', zone: 'Oakhollow', x: 2, z: 0, hp: 5, maxHp: 5, level: 3, respawn: 10, drops: [] };
  const engine = createCombatLoot({
    monsters: [monster], players: new Map([['a', a]]), parties: { partyOf: () => null }, now: () => 10_000,
    hitProfile: () => ({ weaponDmg: 10, learned: null }),
    xpFor: () => 37, goldFor: () => 9,
    persist: { grantOnce: async (g) => {
      if (g.kind === 'xp' && rejectStats.includes(g.id)) throw new Error('invalid_xp_skill');
      grants.push(g);
      return { granted: true };
    } },
    broadcast: (m) => messages.push(m),
  });
  return { engine, a, grants, messages };
}

test('kill XP: a Strength-only hunter gets exactly the original grant', async () => {
  const f = killFixture({ focus: ['strength'] });
  await f.engine.attack(f.a, 'm1', 0, null, { damage: 5, kind: 'melee' });
  const xp = f.grants.filter((g) => g.kind === 'xp');
  assert.equal(xp.length, 1);
  assert.equal(xp[0].id, 'strength');
  assert.equal(xp[0].amount, 37);
  assert.equal(xp[0].rewardId.endsWith(':xp:ua'), true, 'same reward id as before the split');
});

test('kill XP: two selected stats split it evenly, adding up to the whole', async () => {
  const f = killFixture({ focus: ['attack', 'defense'] });
  await f.engine.attack(f.a, 'm1', 0, null, { damage: 5, kind: 'melee' });
  const xp = f.grants.filter((g) => g.kind === 'xp');
  assert.deepEqual(xp.map((g) => [g.id, g.amount]), [['attack', 19], ['defense', 18]]);
  assert.equal(new Set(xp.map((g) => g.rewardId)).size, 2, 'each share is its own exactly-once grant');
  assert.deepEqual(f.messages.filter((m) => m.type === 'reward_update' && m.kind === 'xp').map((m) => m.id), ['attack', 'defense']);
});

test('kill XP: if the database cannot take Attack/Defense yet, Strength gets it and gold still pays', async () => {
  const f = killFixture({ focus: ['strength', 'attack', 'defense'], rejectStats: ['attack', 'defense'] });
  await f.engine.attack(f.a, 'm1', 0, null, { damage: 5, kind: 'melee' });
  const xp = f.grants.filter((g) => g.kind === 'xp');
  assert.deepEqual(xp.map((g) => g.id), ['strength', 'strength', 'strength']);
  assert.equal(xp.reduce((n, g) => n + g.amount, 0), 37);
  assert.equal(f.grants.filter((g) => g.kind === 'gold').length, 1, 'gold is still paid');
});
