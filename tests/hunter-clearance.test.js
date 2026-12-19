import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildHeld, buildHumanoid } from '../src/entities/humanoid.js';
import { STAFF_CAST_GRIP, clearFreeHand, clearStaffShaft, solveArm } from '../src/entities/hunterArms.js';
import { Player } from '../src/entities/player.js';

/*
 * A hunter's own body is in the way of their hands and weapons: a staff worked low on its shaft, a free fist drawn
 * across the chest and a blade driven down are each kept out of it (src/entities/hunterArms.js, player.js).
 */

const inside = (p, b, pad = 0) =>
  p.x > b.min.x - pad && p.x < b.max.x + pad && p.y > b.min.y - pad && p.y < b.max.y + pad && p.z > b.min.z - pad && p.z < b.max.z + pad;

/** Put a fist at `at` in the chest's frame with the arm's own solver. */
function reach(m, side, at) {
  const arm = side < 0 ? m.armL : m.armR;
  const elbow = side < 0 ? m.elbowL : m.elbowR;
  const socket = side < 0 ? m.offhand : m.hand;
  m.root.updateWorldMatrix(true, true);
  solveArm(arm, elbow, socket, at.clone().sub(arm.position), 1, side);
  m.root.updateWorldMatrix(true, true);
}

test('a staff held low for a spell is turned so no part of its shaft runs through the body', () => {
  const m = buildHumanoid({ hd: true, style: 'real', kit: 'mage', armor: {} });
  const staff = buildHeld('darkstaff');
  const box = new THREE.Box3().setFromObject(staff);
  const foot = box.min.z;
  const tip = box.max.z;
  staff.position.z = -(foot + (tip - foot) * STAFF_CAST_GRIP);
  m.heldSlot.add(staff);
  // The fist in front of the belly and the head pitched out at the target: the length below the fist goes back
  // through the body.
  reach(m, 1, new THREE.Vector3(0.06, 0.15, 0.3));
  const upperQ = m.upper.getWorldQuaternion(new THREE.Quaternion());
  const want = upperQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.6, 0, 0)));
  m.heldSlot.quaternion.copy(m.hand.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(want));
  m.root.updateWorldMatrix(true, true);
  const footZ = foot + staff.position.z;
  const tipZ = tip + staff.position.z;
  const through = () => {
    let worst = 0;
    for (let i = 0; i <= 32; i++) {
      const s = footZ + ((tipZ - footZ) * i) / 32;
      if (Math.abs(s) < 0.1) continue;
      const p = m.upper.worldToLocal(m.heldSlot.localToWorld(new THREE.Vector3(0, 0, s)));
      if (inside(p, m.torsoBounds)) worst++;
    }
    return worst;
  };
  const rise = () => new THREE.Vector3(0, 0, 1).applyQuaternion(m.heldSlot.getWorldQuaternion(new THREE.Quaternion())).y;
  const fistBefore = m.hand.getWorldPosition(new THREE.Vector3());
  assert.ok(through() > 0, 'the posed shaft starts out through the body');
  assert.ok(clearStaffShaft(m, footZ, tipZ), 'the shaft is moved');
  m.root.updateWorldMatrix(true, true);
  assert.equal(through(), 0, 'no part of the shaft is left inside the body');
  assert.ok(rise() > 0.3, `the head stays raised (${rise().toFixed(2)})`);
  assert.ok(m.hand.getWorldPosition(new THREE.Vector3()).distanceTo(fistBefore) < 0.32, 'the fist moves at most out to the hip');
  // Clear of the body already, it is left exactly as it is.
  const q = m.heldSlot.quaternion.clone();
  assert.equal(clearStaffShaft(m, footZ, tipZ), false);
  assert.ok(m.heldSlot.quaternion.angleTo(q) < 1e-6);
});

test('a free fist drawn into the chest is brought out in front of it', () => {
  const m = buildHumanoid({ hd: true, style: 'real', kit: 'rogue', armor: {} });
  reach(m, -1, new THREE.Vector3(0, 0.3, 0.06));
  const fist = () => m.upper.worldToLocal(m.offhand.getWorldPosition(new THREE.Vector3()));
  assert.ok(inside(fist(), m.torsoBounds), 'the posed fist starts inside the chest');
  assert.ok(clearFreeHand(m));
  m.root.updateWorldMatrix(true, true);
  assert.ok(!inside(fist(), m.torsoBounds, 0.03), `the fist is out of the chest (${fist().toArray().map((n) => n.toFixed(2))})`);
  // A fist already clear is not moved.
  const arm = m.armL.quaternion.clone();
  assert.equal(clearFreeHand(m), false);
  assert.ok(m.armL.quaternion.angleTo(arm) < 1e-6);
});

test('a blade driven down stops on the ground instead of sinking into it', () => {
  const player = new Player({ scene: new THREE.Scene(), monsters: [], time: 0 });
  player.setHeld('ironsword');
  player.showHeld('ironsword');
  player.pose(1 / 60);
  const m = player.model;
  assert.ok(m.heldSlot.children.length, 'a sword is in the hand');
  // Point the blade straight down from the fist: most of it would be under the floor.
  const down = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0));
  player.obj.updateMatrixWorld(true);
  m.heldSlot.quaternion.copy(m.hand.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(down));
  player.obj.updateMatrixWorld(true);
  const low = () => new THREE.Box3().setFromObject(m.heldSlot).min.y - player.obj.position.y;
  assert.ok(low() < -0.1, `the posed blade starts in the ground (${low().toFixed(2)})`);
  assert.ok(player.keepHeldOffFloor());
  player.obj.updateMatrixWorld(true);
  assert.ok(low() > -0.005, `the blade ends on the ground (${low().toFixed(3)})`);
  assert.ok(low() < 0.08, 'and only just turned up enough to meet it');
});
