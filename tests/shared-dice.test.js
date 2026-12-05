import assert from 'node:assert/strict';
import test from 'node:test';
import { actorDice, actorId, clockEvents, sparkDice } from '../src/engine/sparkDice.js';
import { FX } from '../src/engine/fx.js';

test('a spray at the same spot throws the same sparks on two screens', () => {
  const a = sparkDice(12.3, -4.1, [0xff0000, 0xffffff], 10);
  const b = sparkDice(12.3, -4.1, [0xff0000, 0xffffff], 10);
  for (let i = 0; i < 20; i++) assert.equal(a(), b());
  assert.notEqual(sparkDice(12.3, -4.1, 0xff0000, 10)(), sparkDice(30, -4.1, 0xff0000, 10)());
});

test('two FX particle pools fed the same burst hold the same particles', () => {
  const pool = () => Object.assign(Object.create(FX.prototype), { particles: [] });
  const a = pool();
  const b = pool();
  FX.prototype.burst.call(a, 5, 1, 7, [0xffaa00, 0xffffff], 12, 3);
  FX.prototype.burst.call(b, 5, 1, 7, [0xffaa00, 0xffffff], 12, 3);
  assert.deepEqual(a.particles, b.particles);
});

test('a steady emitter gives off the same events at the same world moments, whatever the frame rate', () => {
  const fast = {};
  const slow = {};
  const seen = { fast: [], slow: [] };
  for (let t = 10; t < 12; t += 1 / 144) for (const e of clockEvents(fast, 20, 'm7:burn', 1, t)) seen.fast.push([e.k, e.R()]);
  for (let t = 10; t < 12; t += 1 / 24) for (const e of clockEvents(slow, 20, 'm7:burn', 1, t)) seen.slow.push([e.k, e.R()]);
  const common = seen.slow.filter(([k]) => seen.fast.some(([j]) => j === k));
  assert.ok(common.length > 30);
  for (const [k, r] of common) assert.equal(seen.fast.find(([j]) => j === k)[1], r);
  // A lower graphics setting keeps a subset of the same events.
  const low = {};
  const lowSeen = [];
  for (let t = 10; t < 12; t += 1 / 60) for (const e of clockEvents(low, 20, 'm7:burn', 0.5, t)) lowSeen.push(e.k);
  assert.ok(lowSeen.length > 5 && lowSeen.length < common.length);
  for (const k of lowSeen) assert.ok(seen.fast.some(([j]) => j === k));
});

test('an actor is known by its World 1 id on every screen', () => {
  const own = { pos: { x: 0, z: 0 }, game: { worldView: { localPlayerId: () => '42' } } };
  const copy = { netId: '42', game: { worldView: { localPlayerId: () => '9' } } };
  assert.equal(actorId(own), actorId(copy));
  assert.equal(actorId({ serverId: 5 }), 'm5');
  assert.equal(actorDice(own, 'swing', 3)(), actorDice(copy, 'swing', 3)());
});
