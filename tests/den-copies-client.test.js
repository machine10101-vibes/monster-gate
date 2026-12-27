import assert from 'node:assert/strict';
import test from 'node:test';
import { MmoClient, denCopyLine } from '../src/net/mmo.js';

class FakeSocket { constructor() { this.readyState = 1; } send() {} close() {} addEventListener() {} }
const view = new Proxy({}, { get: () => () => {} });

/** A hunter in the Budge Nest, whose screen has a dragon and one of the lesser ones. */
function inside() {
  const made = [];
  const toasts = [];
  const model = (type, x) => ({ type, realm: 'cave', dead: false, x, z: 0, hp: 50, applied: [], applyServerState(s) { this.applied.push(s); this.hp = s.hp; this.serverAuthoritative = true; } });
  const game = {
    monsters: [], hud: { toast: (t) => toasts.push(t) }, world: { realm: 'cave', den: { contains: () => true } },
    spawner: { spawn(type, x) { const m = model(type, x); made.push(m); game.monsters.push(m); return m; } },
  };
  const client = new MmoClient(game, view, { url: 'ws://world.test', WebSocket: FakeSocket, guest: false });
  client.you = { guest: false, id: 'you' };
  const row = (id, type, x, hp) => ({ id, type, zone: 'cave', x, z: 0, hp, alive: hp > 0 });
  const tell = (monsters) => client.onFrame(JSON.stringify({ v: 1, type: 'snapshot', players: [], entities: { monsters, nodes: [], fires: [] }, online: 1, zone: 'cave' }));
  return { client, game, made, toasts, row, tell };
}

test('put into another copy of the instance, the screen keeps its models and takes the new monsters for its own', () => {
  const w = inside();
  w.tell([w.row('giantbudge_0', 'giantbudgedragon', 0, 640), w.row('nestbudge_1', 'budgedragon', 30, 64)]);
  assert.equal(w.made.length, 2);
  const [boss, small] = w.made;
  w.tell([w.row('giantbudge_0@d1', 'giantbudgedragon', 4, 77), w.row('nestbudge_1@d1', 'budgedragon', 33, 64)]);
  assert.equal(w.made.length, 2, 'no model is built a second time');
  assert.deepEqual([boss.serverId, small.serverId], ['giantbudge_0@d1', 'nestbudge_1@d1']);
  assert.equal(boss.hp, 77);
  // And back into the world's own, or a third.
  w.tell([w.row('giantbudge_0', 'giantbudgedragon', 0, 640), w.row('nestbudge_1@d2', 'budgedragon', 30, 0)]);
  assert.equal(boss.serverId, 'giantbudge_0');
  assert.equal(small.serverId, 'nestbudge_1@d1', 'one that is down there is not stood up here');
  assert.equal(w.made.length, 2);
});

test('a hunter is told whose instance it is', () => {
  const w = inside();
  w.client.onFrame(JSON.stringify({ v: 1, type: 'den_copy', instance: 'budge', party: false }));
  w.client.onFrame(JSON.stringify({ v: 1, type: 'den_copy', instance: 'nowhere', party: false }));
  assert.deepEqual(w.toasts, ['The Budge Nest: you have it to yourself. Only your party can join you.']);
  assert.match(denCopyLine({ instance: 'ice', party: true }), /^The Frozen Throne: only your party/);
  assert.match(denCopyLine({ instance: 'ice', why: 'joined', party: true }), /with your party/);
  assert.match(denCopyLine({ instance: 'ice', why: 'parted' }), /on your own/);
});
