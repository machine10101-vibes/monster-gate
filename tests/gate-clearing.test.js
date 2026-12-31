import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { GATE_CLEARANCE, clearGateGrounds, gateZones, markGateDressing, outsideZone } from '../src/world/gateClearing.js';
import { PORTALS } from '../src/data/portals.js';
import { OAK_TRAINER_CAMPS } from '../src/world/trainerCamps.js';
import { GATE } from '../src/world/terrain.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

/** A world with one rune gate facing +z and a pending instance bucket of 1-unit props. */
function fakeWorld(props) {
  const geo = new THREE.BoxGeometry(1, 2, 1);
  const bucket = { geo, kind: 'solid', matrices: props.map(([x, z, s = 1, y = 0]) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s))) };
  const group = {};
  const colliders = props.map(([x, z]) => ({ type: 'c', x, z, r: 0.4 }));
  return {
    group,
    instances: new Map([['k', bucket]]),
    buckets: new Map([['0,0', colliders.slice()]]),
    runeGates: [{ name: 'g', x: 0, z: 0, y: 0, yaw: 0, mapParent: group }],
    heightAt: () => 0,
    bucket,
  };
}
const alive = (w) => w.bucket.matrices.map((m) => m.elements[0] !== 0);

test('the clear ground is a disc and a lane out through the opening', () => {
  const zone = { x: 0, z: 0, dir: { x: 0, z: 1 }, ...GATE_CLEARANCE.rune };
  assert.ok(outsideZone(zone, 0, 0) < 0);
  assert.ok(outsideZone(zone, 0, 7) <= 0, 'in the lane in front');
  assert.ok(outsideZone(zone, 0, -7) > 2, 'behind a rune gate is not its lane');
  assert.ok(outsideZone(zone, 6, 6) > 0);
  const arch = { x: 0, z: 0, dir: { x: 1, z: 0 }, ...GATE_CLEARANCE.portal };
  assert.ok(outsideZone(arch, -5, 0) <= 0 && outsideZone(arch, 5, 0) <= 0, 'an arch is walked through both ways');
});

test('props in a gate are taken out with their colliders; the gate\'s own dressing and props up on a cliff stay', () => {
  const w = fakeWorld([[1, 1], [0, 6], [9, 9], [0, -6], [2, 2, 1, 6], [-2, 1]]);
  markGateDressing(w, -2, 1);
  const removed = clearGateGrounds(w);
  assert.deepEqual(alive(w), [false, false, true, true, true, true]);
  assert.equal(removed.length, 2);
  const left = w.buckets.get('0,0').map((c) => [c.x, c.z]);
  assert.deepEqual(left, [[9, 9], [0, -6], [2, 2], [-2, 1]]);
});

test('a big prop reaching into the clear ground is taken out, a small one at the same spot is not', () => {
  const zone = { ...GATE_CLEARANCE.rune };
  const x = zone.r + 1.2;
  const w = fakeWorld([[x, 0, 0.5], [x, 3, 6]]);
  clearGateGrounds(w);
  assert.deepEqual(alive(w), [true, false]);
});

test('every overworld gate is cleared, after everything else is placed', () => {
  const world = src('../src/world/world.js');
  const fin = world.slice(world.indexOf('  *finalize() {'));
  assert.match(fin.slice(0, 300), /clearGateGrounds\(this\)/);
  const zones = gateZones({ waygate: { x: 1, z: 2, y: 0 }, teleports: PORTALS.map((p) => ({ ...p, y: 0 })), runeGates: [], heightAt: () => 0 });
  assert.equal(zones.length, PORTALS.length + 1);
});

test('no trainer camp crowds a portal or the Monster Gate', () => {
  for (const c of OAK_TRAINER_CAMPS) {
    for (const p of PORTALS) assert.ok(Math.hypot(c.x - p.x, c.z - p.z) > 12, `${c.id} by ${p.id}`);
    assert.ok(Math.hypot(c.x - GATE.x, c.z - GATE.z) > 14, `${c.id} by the gate`);
  }
});
