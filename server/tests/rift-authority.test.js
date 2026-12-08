import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../world.js';

function makeWorld({ x = 80, z = 98 } = {}) {
  let now = 1_000_000;
  const frames = [];
  const grants = [];
  const grantIds = new Set();
  const ws = { readyState: 1, send: (raw) => frames.push(JSON.parse(raw)) };
  const session = {
    id: 'hunter-1', userId: 'user-1', name: 'Hunter', guest: false,
    x, y: 3, z, yaw: 0, zone: 'Oakhollow', hp: 20, weapon: 'blade', riftClearAt: 0,
    ws, gone: false,
  };
  const social = {
    features: [],
    parties: { partyOf: () => null, parties: new Map() },
    onZone() {}, onPose() {}, onLeave() {}, onHp() {},
  };
  const world = new World({
    env: {},
    now: () => now,
    social,
    persist: {
      loadCharacter: async () => ({
        state: {
          gold: grants.filter((g) => g.kind === 'gold').reduce((sum, g) => sum + g.amount, 0),
          xp: {}, goods: {}, materials: {}, crafted: {}, riftClearAt: session.riftClearAt || 0,
        },
      }),
      saveCharacter: async () => ({}),
      grantOnce: async (reward) => {
        if (grantIds.has(reward.rewardId)) return { granted: false };
        grantIds.add(reward.rewardId);
        grants.push(reward);
        return { granted: true };
      },
    },
  });
  world.players.set(session.id, session);
  return {
    world, session, frames, grants,
    advance(ms) { now += ms; return now; },
    setNow(value) { now = value; return now; },
  };
}

test('Rift entry is server-validated and all waves are server-owned', async () => {
  const f = makeWorld();
  f.session.x = 500;
  await assert.rejects(() => f.world.enterRift(f.session), /Stand beside/);
  f.session.x = 80;
  await f.world.enterRift(f.session);
  const run = [...f.world.riftRuns.values()][0];
  assert.equal(run.wave, 1);
  assert.equal(f.session.zone, 'rift');
  assert.ok(f.world.monsters.some((m) => m.riftRunId === run.id && m.hp > 0));

  while (!run.completed) {
    for (const monster of f.world.monsters) {
      if (monster.riftRunId === run.id) {
        monster.hp = 0;
        monster.dead = true;
        monster.respawnAt = 0;
      }
    }
    const start = f.advance(1);
    f.world.tickRiftRuns(start);
    f.setNow(run.pendingAt + 1);
    f.world.tickRiftRuns(run.pendingAt + 1);
  }
  assert.equal(run.wave, 3);
  assert.ok(f.frames.some((frame) => frame.type === 'rift_chest_ready'));
});

test('Rift chest claims distribute gold and each item once through reward persistence', async () => {
  const f = makeWorld();
  await f.world.enterRift(f.session);
  const run = [...f.world.riftRuns.values()][0];
  run.completed = true;
  run.chest = { x: 1617.5, z: 817.5 };
  f.session.x = run.chest.x;
  f.session.z = run.chest.z;

  await f.world.claimRiftChest(f.session);
  assert.equal(f.grants.filter((g) => g.kind === 'gold').length, 1);
  assert.equal(f.grants.filter((g) => g.kind === 'good').length, 2);
  assert.equal(run.claimed, true);
  await assert.rejects(() => f.world.claimRiftChest(f.session), /not ready/);
  assert.ok(f.frames.some((frame) => frame.type === 'reward_snapshot' && frame.riftClearAt === f.session.riftClearAt));
  assert.ok(f.frames.some((frame) => frame.type === 'rift_chest_result' && frame.ok));
  f.session.riftRunId = null;
  f.session.zone = 'Oakhollow';
  f.session.x = 80;
  f.session.z = 98;
  await assert.rejects(() => f.world.enterRift(f.session), /still recovering/);
});

test('an expired Rift returns the hunter to the Waygate', async () => {
  const f = makeWorld();
  await f.world.enterRift(f.session);
  const run = [...f.world.riftRuns.values()][0];
  assert.equal(f.session.zone, 'rift');
  f.world.tickRiftRuns(run.expiresAt);
  assert.equal(f.session.zone, 'Oakhollow');
  assert.equal(f.session.x, 80);
  assert.equal(f.session.z, 98);
  assert.equal(f.session.riftRunId, null);
  assert.equal(f.world.riftRuns.size, 0);
  assert.ok(!f.world.monsters.some((m) => m.riftRunId === run.id));
  assert.ok(f.frames.some((frame) => frame.type === 'rift_expired'));
});

test('a defeated hunter cannot open the Rift', async () => {
  const f = makeWorld();
  f.session.hp = 0;
  await assert.rejects(() => f.world.enterRift(f.session), /cannot enter the Rift/);
  assert.equal(f.world.riftRuns.size, 0);
});

test('a den monster does not strike or obey a hunter standing outside it', () => {
  const f = makeWorld();
  const boss = f.world.monsters.find((m) => m.zone === 'cave' && m.type === 'velthra');
  f.session.x = boss.x;
  f.session.z = boss.z;
  f.session.hp = 40;
  f.session.limiter = { allowCombat: () => true, allowMove: () => true };
  f.world.hurtByMonster(boss, f.session, 20, f.world.now());
  assert.equal(f.session.hp, 40, 'the strike stays inside the den');
  f.world.monsterStatus(f.session, { monster_id: boss.id, kind: 'stun', time: 2 });
  assert.equal(boss.stunUntil || 0, 0, 'a stun cannot cross the den seam');
  const before = boss.x;
  f.world.moveMonster(f.session, { id: boss.id, x: boss.x + 0.2, y: boss.y, z: boss.z, yaw: 0 });
  assert.equal(boss.x, before, 'a hunter outside the den cannot steer the boss');
  f.session.zone = 'cave';
  f.session.hp = 0;
  f.world.monsterStatus(f.session, { monster_id: boss.id, kind: 'stun', time: 2 });
  f.world.moveMonster(f.session, { id: boss.id, x: boss.x + 0.2, y: boss.y, z: boss.z, yaw: 0 });
  assert.equal(boss.stunUntil || 0, 0);
  assert.equal(boss.x, before, 'a defeated hunter cannot steer the boss');
  f.session.hp = 40;
  f.world.monsterStatus(f.session, { monster_id: boss.id, kind: 'stun', time: 2 });
  assert.ok(boss.stunUntil > f.world.now());
});

test('server validates monster movement bounds and assigns one movement controller', async () => {
  const f = makeWorld();
  await f.world.enterRift(f.session);
  const monster = f.world.monsters.find((entry) => entry.riftRunId);
  const before = { x: monster.x, y: monster.y, z: monster.z };
  f.world.moveMonster(f.session, {
    id: monster.id, x: before.x + 0.5, y: before.y, z: before.z, yaw: 0.2,
  });
  assert.equal(monster.controllerId, f.session.id);
  assert.equal(monster.x, before.x + 0.5);
  const acceptedX = monster.x;
  f.world.moveMonster(f.session, {
    id: monster.id, x: before.x + 100, y: before.y, z: before.z, yaw: 0.2,
  });
  assert.equal(monster.x, acceptedX);
});
