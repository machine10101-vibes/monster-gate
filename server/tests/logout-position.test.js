import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WebSocket } from 'ws';
import { MARKET } from '../../src/data/market.js';
import { MmoClient } from '../../src/net/mmo.js';
import { encode } from '../protocol.js';
import { createMemoryPersistence } from '../store.js';
import { ANN, hello, once, open, startWorld, waitUntil } from './lib/helpers.js';

const plaza = { x: MARKET.plaza.x, y: 5, z: MARKET.plaza.z, yaw: 0, realm: 'over' };
const near = { ...plaza, x: plaza.x + 1 };
const pose = row => [row.state.hunter.x, row.state.hunter.z];

test('a fresh login waits for the final World 1 position even when the DB write is already running', async t => {
  const persist = createMemoryPersistence();
  await persist.createCharacter(ANN, 'Ann', { state: { hunter: plaza } });
  let entered, release;
  const writing = new Promise(resolve => { entered = resolve; });
  const blocked = new Promise(resolve => { release = resolve; });
  const save = persist.adapter.save.bind(persist.adapter);
  persist.adapter.save = async (...args) => { entered(); await blocked; return save(...args); };
  const srv = await startWorld({ persist, monsters: [], nodes: [] });
  const a = await open(srv.url), b = await open(srv.url);
  t.after(async () => { release(); a.terminate(); b.terminate(); await srv.close(); });
  const w = await hello(a, 'ann', { name: 'Ann' });
  a.send(encode('move', near));
  await waitUntil(() => srv.world.players.get(w.you.id).x === near.x);
  a.close();
  await writing;
  let welcome = false;
  b.on('message', data => { if (JSON.parse(String(data)).type === 'welcome') welcome = true; });
  const rejoin = hello(b, 'ann', { name: 'Ann' });
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(welcome, false, 'do not use the stale row while the accepted move is being written');
  release();
  const next = await rejoin;
  assert.deepEqual([next.pose.x, next.pose.z], [near.x, near.z]);
});

test('logout confirms the accepted Exchange location and a new World process restores it', async t => {
  const persist = createMemoryPersistence();
  await persist.createCharacter(ANN, 'Ann', { state: { hunter: plaza, gold: 27, xp: { attack: 99 } } });
  let srv = await startWorld({ persist, monsters: [], nodes: [] });
  const game = { character: { name: 'Ann' }, player: { pos: { ...near } }, logoutPosePending: true };
  const view = { emitMove(opts) { assert.equal(opts.forLogout, true); client.sendMove(near); } };
  const client = new MmoClient(game, view, { url: srv.url, WebSocket, token: 'ann' });
  game.mmo = client;
  let fresh;
  t.after(async () => { client.dispose(); fresh?.terminate(); await srv.close(); });
  client.openSocket();
  await waitUntil(() => client.you);
  const response = await client.saveLogoutPosition();
  assert.equal(response.ok, true, 'World 1 acknowledges on the same authenticated socket');
  const row = await persist.loadCharacter(ANN);
  assert.deepEqual(pose(row), [near.x, near.z]);
  assert.equal(row.state.gold, 27);
  assert.equal(row.state.xp.attack, 99);
  client.dispose();
  await srv.close();
  srv = await startWorld({ persist: createMemoryPersistence({ adapter: persist.adapter }), monsters: [], nodes: [] });
  fresh = await open(srv.url);
  const w = await hello(fresh, 'ann', { name: 'Ann' });
  assert.deepEqual([w.pose.x, w.pose.z], [near.x, near.z]);
});

test('World 1 does not report a stale location or a failed write as saved', async t => {
  let now = 20_000;
  const srv = await startWorld({ monsters: [], nodes: [], now: () => now });
  const a = await open(srv.url);
  t.after(async () => { a.terminate(); await srv.close(); });
  await hello(a, 'ann', { name: 'Ann' });
  let reply = once(a, 'social_result');
  a.send(encode('logout_position', { x: plaza.x, z: plaza.z, request_id: 'stale' }));
  assert.equal((await reply).code, 'logout_position_stale');
  const save = srv.persist.saveCharacter;
  srv.persist.saveCharacter = async () => { throw new Error('database unavailable'); };
  try {
    now += 1100;
    reply = once(a, 'social_result');
    a.send(encode('logout_position', { x: 72, z: 72.5, request_id: 'db-error' }));
    assert.equal((await reply).code, 'logout_position_failed');
  } finally { srv.persist.saveCharacter = save; }
});
