import assert from 'node:assert/strict';
import test from 'node:test';
import { xpForLevel } from '../../src/data/gathering.js';
import { encode } from '../protocol.js';
import { ANN, BEA, collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

test('a defeated hunter stays down until they stand up at a portal', async () => {
  const srv = await startWorld({ monsters: [] });
  const ws = await open(srv.url);
  const welcome = await hello(ws, 'ann', { name: 'Ann' });
  const session = srv.world.players.get(welcome.you.id);
  Object.assign(session, { x: 140, z: 40, y: 3, hp: 30, zone: 'Oakhollow' });
  const step = (x, hp) => srv.world.move(session, {
    type: 'move', x, y: 3, z: x === 72 ? 73 : 40, yaw: 0, hp, zone: 'Oakhollow',
  });
  step(141, 55);
  assert.equal(session.hp, 55);
  session.hp = 0;
  step(142, 90);
  assert.equal(session.hp, 0);
  assert.equal(session.x, 142);
  step(72, 40);
  assert.equal(session.hp, 40);
  assert.equal(Math.round(session.x), 72);
  ws.close();
  await srv.close();
});

test('a defeated hunter does not swing, cast, light a fire, or inspect', async () => {
  const srv = await startWorld({ monsters: [] });
  const a = await open(srv.url);
  const b = await open(srv.url);
  const seenA = [];
  const seenB = [];
  collect(a, seenA);
  collect(b, seenB);
  const wa = await hello(a, 'ann', { name: 'Ann' });
  const wb = await hello(b, 'bea', { name: 'Bea' });
  const ann = srv.world.players.get(wa.you.id);
  const bea = srv.world.players.get(wb.you.id);
  Object.assign(ann, { x: 140, z: 40, y: 3, hp: 0, zone: 'Oakhollow' });
  Object.assign(bea, { x: 141, z: 40, y: 3, hp: 20, zone: 'Oakhollow' });
  ann.skillsLearned = { shieldbash: true };
  srv.world.relaySwing(ann, { combo: 1, dur: 0.4 });
  srv.world.relaySkillCast(ann, { skill: 'shieldbash' });
  srv.world.lightFire(ann, { tree: 'birch', x: 140, y: 3, z: 40 });
  srv.world.inspect(ann, { target_id: bea.id });
  assert.equal(seenB.some((m) => m.type === 'swing' || m.type === 'skill_cast'), false);
  assert.equal(srv.world.fires.length, 0);
  await waitUntil(() => seenA.some((m) => m.type === 'inspect_result' && /defeated/.test(m.message || '')));
  ann.hp = 20;
  srv.world.relaySwing(ann, { combo: 1, dur: 0.4 });
  srv.world.relaySkillCast(ann, { skill: 'shieldbash' });
  srv.world.lightFire(ann, { tree: 'birch', x: 140, y: 3, z: 40 });
  srv.world.inspect(ann, { target_id: bea.id });
  await waitUntil(() => seenB.some((m) => m.type === 'swing') && seenB.some((m) => m.type === 'skill_cast'));
  assert.equal(srv.world.fires.length, 1);
  await waitUntil(() => seenA.some((m) => m.type === 'inspect_result' && m.ok));
  a.close();
  b.close();
  await srv.close();
});

test('World 1 fishing requires the Tide Ledger tool, and a den node stays in its den', async () => {
  const srv = await startWorld({ monsters: [] });
  const ws = await open(srv.url);
  const welcome = await hello(ws, 'ann', { name: 'Ann' });
  const session = srv.world.players.get(welcome.you.id);
  const sea = srv.world.byNode.get('fish_sea_0');
  const lake = srv.world.byNode.get('fish_lake_0');
  Object.assign(session, { x: sea.x, z: sea.z, y: sea.y, zone: sea.zone, hp: 20 });
  await srv.persist.saveCharacter(ANN, { xp: { fishing: xpForLevel(20) } }, { immediate: true });
  await assert.rejects(
    () => srv.world.gather(session, { type: 'gather', node_id: sea.id, catch_id: 'tuna' }),
    /ocean fishing reel/,
  );
  assert.equal((await srv.persist.loadCharacter(ANN)).state.goods?.tuna, undefined);
  srv.persist.adapter.loadRoster = async () => ({
    chars: [{ name: 'Ann', hunt: { journal: { ownedTools: { ocean_reel: true } } } }],
  });
  await srv.world.gather(session, { type: 'gather', node_id: sea.id, catch_id: 'tuna', request_id: 'tuna' });
  assert.equal((await srv.persist.loadCharacter(ANN)).state.goods.tuna, 1);
  Object.assign(session, { x: lake.x, z: lake.z, zone: 'cave' });
  await assert.rejects(
    () => srv.world.gather(session, { type: 'gather', node_id: lake.id, catch_id: 'shrimp' }),
    /not in this place/,
  );
  ws.close();
  await srv.close();
});

test('trout needs the fishing pole from Pip, and the pole catches it', async () => {
  const srv = await startWorld({ monsters: [] });
  const ws = await open(srv.url);
  try {
    const messages = [];
    collect(ws, messages);
    const welcome = await hello(ws, 'bea', { name: 'Bea' });
    const session = srv.world.players.get(welcome.you.id);
    const trout = srv.world.byNode.get('fish_lake_2');
    Object.assign(session, { x: trout.x, z: trout.z, y: trout.y, zone: trout.zone, hp: 20 });
    await srv.persist.saveCharacter(BEA, { xp: { fishing: xpForLevel(3) } }, { immediate: true });
    ws.send(encode('gather', { node_id: trout.id, catch_id: 'trout', request_id: 'no-pole' }));
    await waitUntil(() => messages.some((m) => m.request_id === 'no-pole' || (m.type === 'error' && /fishing pole/i.test(m.message || ''))));
    assert.ok(!messages.some((m) => m.request_id === 'no-pole' && m.reward_id === 'trout'), 'no pole, no trout');
    await srv.persist.saveCharacter(BEA, { journal: { ownedTools: { fishrod: true } } }, { immediate: true });
    ws.send(encode('gather', { node_id: trout.id, catch_id: 'trout', request_id: 'trout' }));
    await waitUntil(() => messages.some((m) => m.request_id === 'trout'));
    const reply = messages.find((m) => m.request_id === 'trout');
    assert.equal(reply.reward_id, 'trout', reply.message || 'trout catch failed');
  } finally {
    ws.close();
    await srv.close();
  }
});
