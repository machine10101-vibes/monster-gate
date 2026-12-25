import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { World } from '../world.js';

function makeWorld({ beforeGrant = async () => {} } = {}) {
  let now = 1_000_000;
  const frames = [];
  const grants = [];
  const grantIds = new Set();
  const ws = { readyState: 1, send: (raw) => frames.push(JSON.parse(raw)) };
  const session = {
    id: 'hunter-1', userId: 'user-1', name: 'Hunter', guest: false, limiter: { allowCombat: () => true, allowMove: () => true },
    x: 60, y: 3, z: 40.5, yaw: 0, zone: 'Oakhollow', hp: 20, weapon: 'blade', riftClearAt: 0, ws, gone: false,
  };
  const social = { features: [], parties: { partyOf: () => null, parties: new Map() }, onZone() {}, onPose() {}, onLeave() {}, onHp() {} };
  const world = new World({
    env: {}, now: () => now, social,
    persist: {
      loadCharacter: async () => ({ state: { gold: 0, xp: {}, goods: {}, materials: {}, crafted: {}, riftClearAt: 0 } }),
      grantOnce: async (reward) => {
        await beforeGrant(reward);
        if (grantIds.has(reward.rewardId)) return { granted: false };
        grantIds.add(reward.rewardId);
        grants.push(reward);
        return { granted: true };
      },
    },
  });
  world.players.set(session.id, session);
  return { world, session, frames, grants, advance(ms) { now += ms; } };
}

async function slaySlime(f) {
  const slime = f.world.monsters.find((m) => m.id === 'field_slime_0');
  slime.x = 60; slime.z = 40;
  for (let i = 0; i < 60 && !slime.dead; i++) {
    f.advance(1000);
    await f.world.combatLoot.attack(f.session, slime.id, 0, i + 1).catch(() => {});
  }
  assert.ok(slime.dead, 'the slime died');
  return slime;
}

test('a real server kill leaves a body with bones, and the loot_corpse handler pays them', async () => {
  const f = makeWorld();
  const slime = await slaySlime(f);
  const body = f.frames.find((fr) => fr.type === 'corpse');
  assert.ok(body, 'the hunter is told about the body');
  assert.equal(body.monster_id, slime.id);
  assert.ok(body.items.some((i) => i.id === 'bones' && i.kind === 'good'), 'every monster leaves bones');
  assert.equal(f.grants.some((g) => g.id === 'bones'), false, 'nothing is paid until the body is looted');
  await f.world.lootCorpse(f.session, { corpse_id: body.corpse_id, index: 'all', request_id: 'r1' });
  assert.ok(f.grants.some((g) => g.kind === 'good' && g.id === 'bones' && g.userId === 'user-1'));
  assert.ok(f.frames.some((fr) => fr.type === 'loot_corpse_result' && fr.ok === true && fr.request_id === 'r1'));
  assert.ok(f.frames.some((fr) => fr.type === 'corpse_gone' && fr.corpse_id === body.corpse_id));
});

test('the loot_corpse handler refuses guests and malformed requests, and is routed', async () => {
  const f = makeWorld();
  await assert.rejects(() => f.world.lootCorpse({ ...f.session, guest: true }, { corpse_id: 'x', index: 0 }), /Sign in/);
  await assert.rejects(() => f.world.lootCorpse(f.session, { corpse_id: 7, index: 0 }), /Invalid body/);
  await assert.rejects(() => f.world.lootCorpse(f.session, { corpse_id: 'x', index: 'abc' }), /Invalid loot item/);
  await assert.rejects(() => f.world.lootCorpse(f.session, { corpse_id: 'nope', index: 0 }), /nothing left/);
  assert.match(readFileSync(new URL('../world.js', import.meta.url), 'utf8'), /msg\.type === 'loot_corpse'\) this\.lootCorpse\(session, msg\)/);
});

test('a rejected kill XP grant cannot suppress a corpse or its loot', async () => {
  const f = makeWorld({ beforeGrant: async (reward) => {
    if (reward.kind === 'xp') throw new Error('invalid input syntax for type bigint');
  } });
  const slime = await slaySlime(f);
  const body = f.frames.findIndex((fr) => fr.type === 'corpse' && fr.monster_id === slime.id);
  const death = f.frames.findIndex((fr) => fr.type === 'monster_state' && fr.id === slime.id && fr.alive === false);
  assert.ok(body >= 0 && body < death);
  assert.ok(f.frames[death].respawn_at > 0);
  assert.ok(f.grants.some((reward) => reward.kind === 'gold'));
  await f.world.lootCorpse(f.session, { corpse_id: f.frames[body].corpse_id, index: 'all' });
  assert.ok(f.grants.some((reward) => reward.id === 'bones'));
});

test('loot all preserves a failed item and retries it without duplicating paid loot', async () => {
  let unavailable = true;
  const f = makeWorld({ beforeGrant: async (reward) => {
    if (unavailable && reward.id === 'bones') throw new Error('reward store unavailable');
  } });
  await slaySlime(f);
  const body = f.frames.find((fr) => fr.type === 'corpse');
  const request = { corpse_id: body.corpse_id, index: 'all' };
  await assert.rejects(() => f.world.lootCorpse(f.session, request), /reward store unavailable/);
  assert.equal(f.frames.some((fr) => fr.type === 'corpse_gone'), false);
  unavailable = false;
  await f.world.lootCorpse(f.session, request);
  const items = f.grants.filter((g) => g.rewardId.startsWith('corpse:'));
  assert.equal(items.length, body.items.length);
  assert.equal(new Set(items.map((g) => g.rewardId)).size, body.items.length);
  assert.ok(f.frames.some((fr) => fr.type === 'corpse_gone'));
});

test('a hen killed on World 1 pays what a hen is worth: a coin or two and a little XP', async () => {
  const f = makeWorld();
  const hen = f.world.monsters.find((m) => m.type === 'chicken');
  assert.ok(hen, 'World 1 runs the hens');
  hen.x = 60; hen.z = 40;
  for (let i = 0; i < 30 && !hen.dead; i++) {
    f.advance(1000);
    await f.world.combatLoot.attack(f.session, hen.id, 0, i + 1).catch(() => {});
  }
  assert.ok(hen.dead, 'the hen died');
  const body = f.frames.find((fr) => fr.type === 'corpse' && fr.monster_id === hen.id);
  assert.ok(body, 'it leaves a body to loot, like any World 1 monster');
  assert.ok(body.items.some((i) => i.id === 'feather'), 'feathers, for fletching');
  const paid = (kind) => f.frames.filter((fr) => fr.type === 'reward_update' && fr.kind === kind).reduce((n, fr) => n + fr.amount, 0);
  const gold = paid('gold');
  assert.ok(gold >= 1 && gold <= 2, `a coin or two, not a monster's purse (${gold})`);
  assert.equal(paid('xp'), 3, 'a hen is not worth a slime\'s XP');
});

test('a cow killed on World 1 always leaves its hide, and looting pays it into the bag', async () => {
  const f = makeWorld();
  const cow = f.world.monsters.find((m) => m.type === 'cow');
  assert.ok(cow, 'World 1 runs the cows');
  cow.x = 60; cow.z = 40;
  for (let i = 0; i < 60 && !cow.dead; i++) {
    f.advance(1000);
    await f.world.combatLoot.attack(f.session, cow.id, 0, i + 1).catch(() => {});
  }
  assert.ok(cow.dead, 'the cow died');
  const body = f.frames.find((fr) => fr.type === 'corpse' && fr.monster_id === cow.id);
  const hide = body?.items.find((i) => i.id === 'cowhide' && i.kind === 'material');
  assert.ok(hide && hide.amount >= 1 && hide.amount <= 2);
  await f.world.lootCorpse(f.session, { corpse_id: body.corpse_id, index: 'all', request_id: 'c1' });
  assert.ok(f.grants.some((g) => g.kind === 'material' && g.id === 'cowhide' && g.amount === hide.amount));
});
