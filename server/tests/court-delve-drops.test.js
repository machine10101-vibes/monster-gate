import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../world.js';
import { REWARD_GEAR } from '../persistence/rewardGear.js';
import { createMemoryAdapter } from '../persistence/adapters/memory.js';
import { COURT_DELVE_DROPS, COURT_DELVE_DROP_CHANCE } from '../../src/data/courtDelveGear.js';
import { RELIC_DROPS } from '../../src/data/instanceRelics.js';

function makeWorld() {
  let now = 1_000_000;
  const frames = [];
  const grants = [];
  const ws = { readyState: 1, send: (raw) => frames.push(JSON.parse(raw)) };
  const session = {
    id: 'hunter-1', userId: 'user-1', name: 'Hunter', guest: false, limiter: { allowCombat: () => true, allowMove: () => true },
    x: 0, y: 3, z: 0, yaw: 0, zone: 'Den', hp: 5000, weapon: 'blade', riftClearAt: 0, ws, gone: false,
  };
  const social = { features: [], parties: { partyOf: () => null, parties: new Map() }, onZone() {}, onPose() {}, onLeave() {}, onHp() {} };
  const world = new World({
    env: {}, now: () => now, social,
    persist: {
      loadCharacter: async () => ({ state: { gold: 0, xp: {}, goods: {}, materials: {}, crafted: {}, riftClearAt: 0 } }),
      grantOnce: async (reward) => { grants.push(reward); return { granted: true }; },
    },
  });
  world.players.set(session.id, session);
  return { world, session, frames, grants, advance(ms) { now += ms; } };
}

/** Kills this captain or ruler with every drop roll forced to `roll`, and returns what its body holds. */
async function bodyOf(type, roll) {
  const f = makeWorld();
  const boss = f.world.monsters.find((m) => m.type === type);
  assert.ok(boss, `${type} stands in its den`);
  // The halls before it are cleared, as they must be before a hunter can reach it.
  for (const m of f.world.monsters) if (m !== boss && Math.hypot(m.x - boss.x, m.z - boss.z) < 400 && !m.dead) { m.dead = true; m.hp = 0; }
  Object.assign(f.session, { x: boss.x, z: boss.z + 0.5, y: boss.y, zone: boss.zone });
  const random = Math.random;
  Math.random = () => roll;
  try {
    for (let i = 0; i < 400 && !boss.dead; i++) {
      f.advance(1000);
      boss.hp = Math.min(boss.hp, 1);
      await f.world.combatLoot.attack(f.session, boss.id, 0, i + 1).catch(() => {});
    }
  } finally { Math.random = random; }
  assert.ok(boss.dead, `${type} died`);
  const body = f.frames.find((fr) => fr.type === 'corpse' && fr.monster_id === boss.id);
  assert.ok(body, 'it leaves a body');
  return { f, body };
}

for (const [type, drops] of Object.entries(COURT_DELVE_DROPS)) {
  test(`on World 1 a lucky kill of ${type} pays every rare piece, and looting grants them`, async () => {
    const { f, body } = await bodyOf(type, 0);
    const gear = body.items.filter((i) => i.kind === 'gear').map((i) => i.id);
    const expected = [...drops, ...(RELIC_DROPS[type] || []).slice(0, 1)];
    assert.deepEqual([...gear].sort(), expected.map((d) => d.id).sort());
    await f.world.lootCorpse(f.session, { corpse_id: body.corpse_id, index: 'all', request_id: 'r1' });
    for (const d of expected) assert.ok(f.grants.some((g) => g.kind === 'gear' && g.id === d.id && g.amount === 1), `${d.id} is granted`);
  });

  test(`a roll just over one in fifty on ${type} misses the old gear and only rulers pay a mage trophy`, async () => {
    const { body } = await bodyOf(type, COURT_DELVE_DROP_CHANCE + 0.001);
    assert.deepEqual(body.items.filter(i => i.kind === 'gear').map(i => i.id), (RELIC_DROPS[type] || []).slice(2, 3).map(d => d.id));
  });
}

test('the record store pays each piece into a hunter\'s gear once, and refuses a piece that is not on the list', async () => {
  const USER = '11111111-1111-4111-8111-111111111111';
  const store = createMemoryAdapter();
  await store.create(USER, 'Bren');
  const ids = Object.values(COURT_DELVE_DROPS).flat().map((d) => d.id);
  assert.equal(ids.length, 30);
  for (const id of ids) {
    assert.ok(REWARD_GEAR.has(id), id);
    const first = await store.grantOnce({ rewardId: `kill-0001:${id}`, userId: USER, kind: 'gear', id, amount: 1 });
    assert.equal(first.granted, true, `${id} is paid`);
    const again = await store.grantOnce({ rewardId: `kill-0001:${id}`, userId: USER, kind: 'gear', id, amount: 1 });
    assert.equal(again.granted, false, `${id} is paid once`);
  }
  const { state } = await store.load(USER);
  for (const id of ids) assert.equal(state.crafted[id], true, `${id} is in the record`);
  await assert.rejects(store.grantOnce({ rewardId: 'kill-0002:nosuchblade', userId: USER, kind: 'gear', id: 'nosuchblade', amount: 1 }), /invalid_gear/);
  await assert.rejects(store.grantOnce({ rewardId: 'kill-0003:vaelsaber', userId: USER, kind: 'gear', id: 'vaelsaber', amount: 2 }), /invalid_gear/);
});
