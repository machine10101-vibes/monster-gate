import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Spawner } from '../src/entities/monsters.js';
import { MmoClient } from '../src/net/mmo.js';

class FakeSocket {
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.sent = [];
    this.listeners = {};
    queueMicrotask(() => {
      this.readyState = 1;
      this._emit('open');
    });
  }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  send(data) { this.sent.push(String(data)); }
  close() {
    this.readyState = 3;
    this._emit('close');
  }
  _emit(type, ev = {}) { for (const fn of this.listeners[type] || []) fn(ev); }
  push(msg) { this._emit('message', { data: JSON.stringify(msg) }); }
}

const mob = (type, extra = {}) => ({ type, x: 0, z: 0, ...extra });

/** A Spawner whose client fills do nothing, on a game whose World 1 socket is `ws`. */
function rig(monsters, ws = { readyState: 1 }) {
  const game = { world: {}, monsters, mmo: { ws, you: { guest: false } } };
  const spawner = new Spawner(game);
  spawner.fillChickens = () => {};
  spawner.fillKnights = () => {};
  spawner.timer = 1e9;
  return { game, spawner };
}

test('World 1 culls every monster this browser made, not only region packs', () => {
  const brood = ['slime', 'voidslime', 'wraith', 'boar', 'budgedragon', 'chicken', 'tiger', 'orcscout']
    .map((type) => mob(type));
  const world = mob('slime', { serverAuthoritative: true, serverId: 'm1' });
  const falling = mob('boar', { dead: true });
  const debug = mob('slime', { debugSpawn: true });
  const puppet = mob('wraith', { puppet: true });
  const { spawner } = rig([...brood, world, falling, debug, puppet]);
  spawner.update(1 / 60);
  for (const m of brood) assert.equal(m.remove, true, `${m.type} is culled`);
  for (const m of [world, falling, debug, puppet]) assert.notEqual(m.remove, true, `${m.type} stays`);
});

test('the World 1 cull runs again after a reconnect', () => {
  const ws = { readyState: 1 };
  const { game, spawner } = rig([mob('slime')], ws);
  spawner.update(1 / 60);
  assert.equal(game.monsters[0].remove, true);
  game.monsters = [];

  // Socket down: the client refills on its own.
  ws.readyState = 3;
  spawner.update(1 / 60);
  const refilled = mob('boar');
  game.monsters.push(refilled);

  // Back online: the refill goes too.
  ws.readyState = 1;
  spawner.update(1 / 60);
  assert.equal(refilled.remove, true, 'cull re-runs on the next live session');

  // And a fresh session armed by the welcome alone (no offline tick in between) culls again.
  const missed = mob('wraith');
  game.monsters.push(missed);
  spawner.update(1 / 60);
  assert.notEqual(missed.remove, true, 'one cull per session, not every tick');
  spawner.resetOnlineCull();
  spawner.update(1 / 60);
  assert.equal(missed.remove, true);
});

test('solo and guest hunts keep their own monsters', () => {
  const offline = rig([mob('slime')], { readyState: 3 });
  offline.spawner.update(1 / 60);
  assert.notEqual(offline.game.monsters[0].remove, true);
  const guest = rig([mob('slime')]);
  guest.game.mmo.you.guest = true;
  guest.spawner.update(1 / 60);
  assert.notEqual(guest.game.monsters[0].remove, true);
});

test('a reconnect forgets the last session\'s monsters until the new world has spoken', async () => {
  const resets = [];
  const disposed = [];
  const game = {
    character: { name: 'Ann' },
    wallet: { kind: 'account' },
    monsters: [],
    spawner: { resetOnlineCull: () => resets.push('reset'), spawn: () => null },
  };
  const client = new MmoClient(game, null, {
    url: 'ws://world.test', WebSocket: FakeSocket, token: 'ann-token', guest: false,
    fetch: async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) }),
  });
  client.connect();
  await new Promise((r) => setTimeout(r, 0));
  const welcome = { v: 1, type: 'welcome', protocol: 1, you: { id: 'u_ann', name: 'Ann', guest: false }, online: 1 };
  client.ws.push(welcome);
  assert.equal(resets.length, 1, 'a welcome re-arms the cull');
  client.ws.push({ v: 1, type: 'snapshot', players: [], entities: { monsters: [{ id: 'm1', type: 'slime', x: 400, z: 400, hp: 10 }] } });
  assert.equal(client.entitiesSeen, true);

  // The socket drops; while it is down the client refills a boar right where the world's slime stood.
  const ws = client.ws;
  ws.close();
  assert.equal(client.entitiesSeen, false, 'a closed socket forgets what the world said');
  assert.deepEqual(client.entities.monsters, []);
  const refill = { type: 'slime', x: 400, z: 400, dispose: () => disposed.push('refill') };
  game.monsters.push(refill);

  // Reconnect: the welcome must neither adopt the refill under the stale id nor drop by the stale list.
  client.openSocket();
  await new Promise((r) => setTimeout(r, 0));
  client.ws.push(welcome);
  assert.equal(resets.length, 2);
  assert.equal(refill.serverAuthoritative, undefined, 'not adopted from the last session\'s list');
  assert.equal(game.monsters.length, 1);

  // The new session's first snapshot drops the refill, since the world runs nothing there now.
  client.ws.push({ v: 1, type: 'snapshot', players: [], entities: { monsters: [] } });
  assert.deepEqual(disposed, ['refill']);
  assert.equal(game.monsters.length, 0);
  client.dispose();
});
