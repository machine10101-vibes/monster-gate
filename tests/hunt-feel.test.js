import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PICKUP_REACH,
  SWING_BUFFER_AT,
  cameraClearDist,
  chainAttack,
  edgeBearing,
  landPunch,
  lowHealth,
  objectiveMark,
  placeFloat,
  staminaDeny,
  swingBufferReady,
  toastHold,
} from '../src/systems/huntFeel.js';

test('a swing keeps a follow-up press after a short startup, and not on the opening click', () => {
  assert.equal(swingBufferReady(0.02, 0.4), false);
  assert.equal(swingBufferReady(SWING_BUFFER_AT * 0.4, 0.4), true);
});

test('holding attack continues a melee chain at the cancel, and a block or an early press does not', () => {
  const sword = { kind: 'melee', id: 'sword' };
  assert.equal(chainAttack({ buffered: null, held: true, item: sword, hit: true, t: 0.72, cancel: 0.7, blocked: false }), sword);
  assert.equal(chainAttack({ buffered: sword, held: false, item: sword, hit: true, t: 0.72, cancel: 0.7, blocked: false }), sword);
  assert.equal(chainAttack({ buffered: null, held: true, item: sword, hit: true, t: 0.4, cancel: 0.7, blocked: false }), null);
  assert.equal(chainAttack({ buffered: null, held: true, item: sword, hit: false, t: 0.8, cancel: 0.7, blocked: false }), null);
  assert.equal(chainAttack({ buffered: null, held: true, item: sword, hit: true, t: 0.8, cancel: 0.7, blocked: true }), null);
  assert.equal(chainAttack({ buffered: null, held: true, item: { kind: 'use' }, hit: true, t: 0.8, cancel: 0.7, blocked: false }), null);
});

test('stamina refusals name the action, and a ready hunter is not refused', () => {
  assert.match(staminaDeny('attack', 2), /swing/);
  assert.match(staminaDeny('evade', 17), /evade/);
  assert.match(staminaDeny('block', 4), /block/);
  assert.equal(staminaDeny('attack', 3), '');
  assert.equal(staminaDeny('evade', 18), '');
  assert.equal(staminaDeny('block', 5), '');
});

test('toasts keep the time they were given, up to twelve seconds', () => {
  assert.equal(toastHold(6200), 6200);
  assert.equal(toastHold(2800), 2800);
  assert.equal(toastHold(undefined), 1500);
  assert.equal(toastHold(99999), 12000);
});

test('floating numbers step upward when they land on each other', () => {
  const a = placeFloat(100, 200, [], 1);
  const b = placeFloat(108, 206, a.recent, 1.1);
  const c = placeFloat(400, 200, b.recent, 1.1);
  assert.equal(a.y, 200);
  assert.equal(b.y, 190);
  assert.equal(c.y, 200);
});

test('low health is the band under 28 percent while the hunter is still standing', () => {
  assert.equal(lowHealth(27, 100), true);
  assert.equal(lowHealth(28, 100), true);
  assert.equal(lowHealth(29, 100), false);
  assert.equal(lowHealth(0, 100), false);
});

test('landings punch harder the faster the hunter was falling', () => {
  assert.equal(landPunch(-2), 0);
  assert.equal(landPunch(-5), 0.08);
  assert.equal(landPunch(-9), 0.22);
});

test('the camera shortens its boom when a ridge crosses the lens and stays put on open ground', () => {
  const look = { x: 0, y: 2, z: 0 };
  const flat = cameraClearDist(look, 0, 0.4, 16, () => 0);
  assert.equal(flat, 16);
  const ridge = cameraClearDist(look, 0, 0.3, 16, (x, z) => (z > 6 ? 12 : 0));
  assert.ok(ridge < 16, ridge);
  assert.ok(ridge >= 16 * 0.42 - 0.001, ridge);
});

test('a visit step and a talk step mark a place, and a kill step does not invent one', () => {
  const spots = { gate: { x: 10, z: 20, r: 14 } };
  const npcs = [{ id: 'guild', x: 4, z: 5 }];
  assert.deepEqual(objectiveMark({ kind: 'visit', spot: 'gate' }, { place: (id) => spots[id], npcs }), { x: 10, z: 20, r: 14 });
  assert.deepEqual(objectiveMark({ kind: 'talk', npc: 'guild' }, { place: (id) => spots[id], npcs }), { x: 4, z: 5, r: 6 });
  assert.deepEqual(objectiveMark({ kind: 'talk', npc: 'guild' }, { place: () => null, npcs: [{ id: 'npc-guild', x: 7, z: 8 }] }), { x: 7, z: 8, r: 6 });
  assert.equal(objectiveMark({ kind: 'kill', types: ['wolf'] }, { place: (id) => spots[id], npcs }), null);
});

test('a far quest sits on the minimap edge, aimed at the place', () => {
  const near = edgeBearing(0, 0, 4, 0, 44);
  assert.equal(near.offmap, false);
  assert.equal(near.x, 4);
  const far = edgeBearing(0, 0, 80, 0, 44);
  assert.equal(far.offmap, true);
  assert.ok(Math.abs(far.x - 22) < 1e-6);
  assert.equal(far.z, 0);
  assert.ok(PICKUP_REACH > 0.8);
});
