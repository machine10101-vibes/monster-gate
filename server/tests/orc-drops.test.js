import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../world.js';

function makeWorld() {
  let now = 1_000_000;
  const frames = [];
  const grants = [];
  const ws = { readyState: 1, send: (raw) => frames.push(JSON.parse(raw)) };
  const session = {
    id: 'hunter-1', userId: 'user-1', name: 'Hunter', guest: false, limiter: { allowCombat: () => true, allowMove: () => true },
    x: -105.8, y: 3, z: 21.3, yaw: 0, zone: 'Brookside', hp: 500, weapon: 'blade', riftClearAt: 0, ws, gone: false,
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

/** Kills the Brookside orc of this type with every drop roll forced to `roll`, and returns what its body holds. */
async function bodyOf(type, roll) {
  const f = makeWorld();
  const orc = f.world.monsters.find((m) => m.type === type && m.id.startsWith('wild_brookside_'));
  assert.ok(orc, `${type} stands at the Brookside camp`);
  f.session.x = orc.x; f.session.z = orc.z + 0.5; f.session.y = orc.y;
  const random = Math.random;
  Math.random = () => roll;
  try {
    for (let i = 0; i < 200 && !orc.dead; i++) {
      f.advance(1000);
      await f.world.combatLoot.attack(f.session, orc.id, 0, i + 1).catch(() => {});
    }
  } finally { Math.random = random; }
  assert.ok(orc.dead, `the ${type} died`);
  const body = f.frames.find((fr) => fr.type === 'corpse' && fr.monster_id === orc.id);
  assert.ok(body, 'it leaves a body');
  return { f, body };
}

test('on World 1 a lucky kill pays the warrior\'s goods and his great axe, and looting grants them', async () => {
  const { f, body } = await bodyOf('orcwarrior', 0);
  const ids = body.items.map((i) => `${i.kind}:${i.id}`);
  for (const want of ['good:iron_ore', 'good:coal', 'good:iron_bar', 'good:bones', 'gear:orcgreataxe']) assert.ok(ids.includes(want), want);
  await f.world.lootCorpse(f.session, { corpse_id: body.corpse_id, index: 'all', request_id: 'r1' });
  assert.ok(f.grants.some((g) => g.kind === 'gear' && g.id === 'orcgreataxe' && g.amount === 1));
  assert.ok(f.grants.some((g) => g.kind === 'good' && g.id === 'iron_ore'));
});

test('a lucky kill pays the warlock\'s essences and its skull staff', async () => {
  const { body } = await bodyOf('orcwarlock', 0);
  const ids = body.items.map((i) => `${i.kind}:${i.id}`);
  for (const want of ['good:essence_faint', 'good:coal', 'good:essence_lesser', 'good:bones', 'gear:felskullstaff']) assert.ok(ids.includes(want), want);
});

test('an unlucky kill leaves only bones: no weapon, no goods', async () => {
  for (const type of ['orcwarrior', 'orcwarlock']) {
    const { body } = await bodyOf(type, 0.999);
    assert.deepEqual(body.items.map((i) => i.id), ['bones'], type);
  }
});

test('a roll just over one in a hundred pays the goods but not the weapon', async () => {
  const { body } = await bodyOf('orcwarrior', 0.011);
  assert.ok(body.items.some((i) => i.id === 'iron_ore'));
  assert.equal(body.items.some((i) => i.kind === 'gear'), false);
});
