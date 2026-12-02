import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildHeld } from '../src/entities/humanoid.js';
import { BOW_READY_PITCH, placeSheath, TALL_KINDS } from '../src/entities/weaponModels.js';
import { aimCursorCss, cursorKindForHeld } from '../src/ui/weaponCursor.js';
import { buildSubject } from '../src/ui/catalog.js';

test('only bow, crossbow and staff get a centered crosshair, including subpath releases', () => {
  const base = 'https://example.test/monster-gate/';
  for (const held of ['bow', 'budgebow', 'darkcrossbow', 'staff']) {
    assert.equal(aimCursorCss(cursorKindForHeld(held), 1, base), 'url("https://example.test/monster-gate/cursors/aim-crosshair-32.svg") 16 16, crosshair');
    assert.match(aimCursorCss(cursorKindForHeld(held), 2, base), /64\.svg"\) 32 32, crosshair$/);
  }
  for (const held of ['wand', 'blade', 'hammer', null]) assert.equal(aimCursorCss(cursorKindForHeld(held), 1, base), null);
});

test('bows keep their string behind the grip when wielded and lie flat on the back', () => {
  const idleQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), BOW_READY_PITCH);
  for (const kind of TALL_KINDS) {
    const bow = buildHeld(kind);
    const s = bow.getObjectByName('bowString').userData;
    const mid = new THREE.Vector3(...s.top).lerp(new THREE.Vector3(...s.bottom), 0.5);
    assert.ok(mid.clone().applyQuaternion(idleQ).z < 0, kind);
    placeSheath(bow, kind);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(bow.quaternion);
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(bow.quaternion);
    assert.ok(up.y > 0.8 && Math.abs(up.z) < 1e-6 && Math.abs(forward.z) < 1e-6, kind);
    assert.deepEqual(bow.scale.toArray(), [1, 1, 1], kind);
  }
});

test('hunter and dragon closeups contain geometry above and below the frame center', () => {
  for (const spec of [{kind: 'portrait', look: {hero: true}, armor: {}}, {kind: 'monsterPortrait', id: 'budgedragon'}]) {
    const { spin, radius } = buildSubject(spec);
    const box = new THREE.Box3().setFromObject(spin);
    assert.ok(box.min.y < 0 && box.max.y > 0);
    assert.ok(Number.isFinite(radius) && radius > 0);
  }
});
