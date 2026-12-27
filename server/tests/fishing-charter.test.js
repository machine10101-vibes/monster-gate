import assert from 'node:assert/strict';
import { once as eventOnce } from 'node:events';
import { test } from 'node:test';
import { FISHING_CHARTER as C, CHARTER_FISH_SPOTS } from '../../src/data/fishingCharter.js';
import { xpForLevel } from '../../src/data/gathering.js';
import { TACKLE_SHOP, tacklePrice } from '../../src/data/fishingTackle.js';
import { TOWN_RETURN } from '../../src/data/portals.js';
import { encode } from '../protocol.js';
import { ANN, collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

test('World 1 charges the Windward fare once, resumes offshore, grants catches, and returns free', async (t) => {
  let time = 20_000;
  const srv = await startWorld({ now: () => time, monsters: [] });
  const sockets = [];
  t.after(async () => { for (const ws of sockets) ws.terminate(); await srv.close(); });
  const messages = [];
  const connect = async () => {
    const ws = await open(srv.url);
    sockets.push(ws);
    collect(ws, messages);
    return [ws, await hello(ws, 'ann', { name: 'Ann' })];
  };
  const request = async (ws, type, request_id, body = {}) => {
    ws.send(encode(type, { request_id, ...body }));
    const responseType = type === 'gather' ? 'gather_result' : 'social_result';
    const reply = () => messages.find((msg) => msg.type === responseType && msg.request_id === request_id);
    await waitUntil(reply);
    return reply();
  };
  let [ws, welcome] = await connect();
  let session = srv.world.players.get(welcome.you.id);
  assert.equal((await request(ws, 'charter_book', 'not_at_docks')).ok, false);
  Object.assign(session, C.captain);
  assert.equal((await request(ws, 'charter_book', 'no_gold')).ok, false);
  await srv.persist.saveCharacter(ANN, {
    gold: 110,
    xp: { fishing: xpForLevel(72) },
    journal: { ownedTools: { ocean_reel: true } },
  }, { immediate: true });
  assert.equal((await request(ws, 'charter_book', 'first_fare')).ok, true);
  assert.equal((await request(ws, 'charter_book', 'second_fare')).ok, false);
  const squid = CHARTER_FISH_SPOTS.find((spot) => spot.catches.includes('giant_squid'));
  assert.equal((await request(ws, 'gather', 'early', { node_id: squid.id })).ok, false);
  const paid = (await srv.persist.loadCharacter(ANN)).state;
  assert.equal(paid.gold, 35);
  assert.equal(paid.hunter.charter, true);
  assert.equal(paid.hunter.x, C.spawn.x);
  time += C.crossingSeconds * 1000 + 1;
  const closed = eventOnce(ws, 'close');
  ws.close();
  await closed;
  await waitUntil(() => !srv.world.players.has(welcome.you.id));
  [ws, welcome] = await connect();
  assert.equal(welcome.pose.zone, 'cave');
  assert.equal(welcome.pose.x, C.spawn.x);
  session = srv.world.players.get(welcome.you.id);
  Object.assign(session, { x: squid.standX, z: squid.standZ });
  assert.equal((await request(ws, 'gather', 'deep-catch', { node_id: squid.id, catch_id: 'giant_squid' })).reward_id, 'giant_squid');
  assert.equal((await srv.persist.loadCharacter(ANN)).state.goods.giant_squid, 1);
  Object.assign(session, C.returnCaptain);
  assert.equal((await request(ws, 'charter_return', 'home')).ok, true);
  const ashore = (await srv.persist.loadCharacter(ANN)).state;
  assert.equal(ashore.gold, 35);
  assert.equal(ashore.hunter.charter, undefined);
  assert.equal(ashore.hunter.x, C.return.x);
  assert.equal(ashore.hunter.realm, 'over');
});

test('a hunter leaves the charter by Tome, but steps sent from the docks before the crossing ended do not bring them back', async (t) => {
  let time = 20_000;
  const srv = await startWorld({ now: () => time, monsters: [] });
  const ws = await open(srv.url);
  t.after(async () => { ws.terminate(); await srv.close(); });
  const messages = [];
  collect(ws, messages);
  const welcome = await hello(ws, 'ann', { name: 'Ann' });
  const session = srv.world.players.get(welcome.you.id);
  await srv.persist.saveCharacter(ANN, { gold: 200 }, { immediate: true });
  const request = async (type, request_id) => {
    ws.send(encode(type, { request_id }));
    const reply = () => messages.find((msg) => msg.type === 'social_result' && msg.request_id === request_id);
    await waitUntil(reply);
    return reply();
  };
  const settle = async (x, z, zone) => {
    time += 1000;
    ws.send(encode('move', { x, y: 1.4, z, yaw: 0, move: 0, hp: 20, zone }));
    const mark = `pong_${time}`;
    ws.send(encode('ping', { t: mark }));
    await waitUntil(() => messages.some((msg) => msg.type === 'pong' && msg.t === mark));
  };
  Object.assign(session, C.captain);
  assert.equal((await request('charter_book', 'out')).ok, true);
  time += C.crossingSeconds * 1000 + 1;
  // Beside the village portal, which World 1 takes for a landing: still ashore on their own screen.
  await settle(660, -484, 'Windward Haven');
  assert.equal(session.charterActive, true);
  assert.equal(session.x, C.spawn.x);
  await settle(C.spawn.x, C.spawn.z + 1, 'cave');
  assert.equal(session.z, C.spawn.z + 1);
  // Nowhere else on land will do.
  await settle(300, 300, 'Oakhollow');
  assert.equal(session.charterActive, true);
  await settle(TOWN_RETURN.x, TOWN_RETURN.z, 'Oakhollow');
  assert.equal(session.charterActive, false);
  assert.equal(session.x, TOWN_RETURN.x);
  assert.notEqual(session.zone, 'cave');
  await settle(TOWN_RETURN.x + 1, TOWN_RETURN.z, 'Oakhollow');
  assert.equal(session.x, TOWN_RETURN.x + 1);
  // And no way back aboard but the captain.
  await settle(C.spawn.x, C.spawn.z, 'cave');
  assert.equal(session.x, TOWN_RETURN.x + 1);
});

test('the fishing supplies stall takes the price once, records the tool, and the next catch is allowed', async (t) => {
  let time = 20_000;
  const srv = await startWorld({ now: () => time, monsters: [] });
  const ws = await open(srv.url);
  t.after(async () => { ws.terminate(); await srv.close(); });
  const messages = [];
  collect(ws, messages);
  const welcome = await hello(ws, 'ann', { name: 'Ann' });
  const session = srv.world.players.get(welcome.you.id);
  let n = 0;
  const buy = async (tool) => {
    const request_id = `buy_${++n}`;
    ws.send(encode('tackle_buy', { request_id, tool }));
    const reply = () => messages.find((msg) => msg.type === 'social_result' && msg.request_id === request_id);
    await waitUntil(reply);
    return reply();
  };
  const state = async () => (await srv.persist.loadCharacter(ANN)).state;
  const price = tacklePrice('ocean_reel');
  await srv.persist.saveCharacter(ANN, { gold: price + 20, xp: { fishing: xpForLevel(20) }, journal: { ownedTools: { fishnet: true } } }, { immediate: true });
  assert.equal((await buy('ocean_reel')).ok, false, 'not from across the world');
  Object.assign(session, { x: TACKLE_SHOP.x - 2, z: TACKLE_SHOP.z, zone: 'Windward Haven' });
  for (const bad of ['shears', '__proto__', '', null]) assert.equal((await buy(bad)).ok, false, String(bad));
  assert.equal((await buy('large_net')).ok, false, 'too dear');
  assert.equal((await state()).gold, price + 20);
  // Two presses at once are one sale.
  const both = await Promise.all([buy('ocean_reel'), buy('ocean_reel')]);
  assert.equal(both.filter((r) => r.ok && r.paid === price).length, 1);
  assert.equal((await buy('ocean_reel')).paid, 0, 'asked again after a lost reply: theirs, and free');
  const after = await state();
  assert.equal(after.gold, 20);
  assert.deepEqual(after.journal.ownedTools, { fishnet: true, ocean_reel: true });
  // Gold earned just before counts.
  ws.send(encode('inv_earn', { gold: 100 }));
  assert.equal((await buy('fishrod')).paid, tacklePrice('fishrod'));
  assert.equal((await state()).gold, 120 - tacklePrice('fishrod'));
  // Tuna off the middle pier wants the ocean reel.
  const node = srv.world.nodes.find((x) => x.zone === 'Windward Haven' && JSON.stringify(x).includes('tuna'));
  Object.assign(session, { x: node.x, z: node.z });
  ws.send(encode('gather', { request_id: 'tuna', node_id: node.id, catch_id: 'tuna' }));
  await waitUntil(() => messages.some((msg) => msg.type === 'gather_result' && msg.request_id === 'tuna'));
  assert.equal(messages.find((msg) => msg.request_id === 'tuna').reward_id, 'tuna');
});
