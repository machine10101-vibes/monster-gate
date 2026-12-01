import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../world.js';

test('basic ranged shots are relayed cosmetically, validated and rate limited', () => {
  const sent = [];
  const fake = Object.create(World.prototype);
  let t = 1000;
  fake.now = () => t;
  fake.aoi = 64;
  fake.fxByUser = new Map();
  fake._send = (ws, type, body) => sent.push({ to: ws.id, type, body });
  const a = { id: 'a', authed: true, ws: { id: 'a' }, x: 10, y: 3, z: 10, yaw: 0 };
  const b = { id: 'b', authed: true, ws: { id: 'b' }, x: 12, y: 3, z: 10, yaw: 0, zone: a.zone };
  fake.players = new Map([['a', a], ['b', b]]);
  fake.relayShot(a, { weapon: 'bow', yaw: 1.2, x: 999 });
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0], { to: 'b', type: 'shot', body: { caster_id: 'a', weapon: 'bow', x: 10, y: 3, z: 10, yaw: 1.2 } });
  fake.relayShot(a, { weapon: 'bow', yaw: 1.2 });
  assert.equal(sent.length, 1, 'rate limited');
  t += 200;
  fake.relayShot(a, { weapon: 'rocket', yaw: 1 });
  assert.equal(sent.length, 1, 'unknown weapon ignored');
  fake.relayShot(a, { weapon: 'wand', yaw: 0.5 });
  assert.equal(sent.length, 2);
});

test('relay limits are remembered per account for reconnects', () => {
  const fake = Object.create(World.prototype);
  fake.now = () => 1000;
  fake.aoi = 64;
  fake.fxByUser = new Map();
  fake._send = () => {};
  const a = { id: 'a', userId: 'u1', authed: true, ws: {}, x: 0, y: 0, z: 0 };
  fake.players = new Map([['a', a]]);
  fake.relayShot(a, { weapon: 'bow', yaw: 0 });
  assert.equal(fake.fxByUser.get('u1').shotFxAt, 1000);
});
