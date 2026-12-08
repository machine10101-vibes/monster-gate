import assert from 'node:assert/strict';
import { once as eventOnce } from 'node:events';
import { test } from 'node:test';
import { FISHING_CHARTER as C, CHARTER_FISH_SPOTS } from '../../src/data/fishingCharter.js';
import { xpForLevel } from '../../src/data/gathering.js';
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
