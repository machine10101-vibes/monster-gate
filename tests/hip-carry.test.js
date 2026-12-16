import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Player } from '../src/entities/player.js';
import { GEAR } from '../src/data/catalog.js';
import { HIP_WEAPONS } from '../src/entities/weaponModels.js';

const HIP_KINDS = [...new Set(GEAR.filter((g) => HIP_WEAPONS.has(g.held)).map((g) => g.held)), 'blade', 'hammer'];
const MACES = new Set(['hammer', ...GEAR.filter((g) => g.wtype === 'hammer').map((g) => g.held)]);

/** The stowed weapon, the left leg and the grip, measured in the hip's own frame with the body at rest. */
function hipCarry(player, kind) {
  const m = player.model;
  player.setSheath(kind);
  player.setHeld(kind);
  player.showHeld(null);
  for (const part of [player.pivot, m.hip, m.upper]) part.rotation.set(0, 0, 0);
  m.hip.position.x = 0;
  player.obj.updateMatrixWorld(true);
  const toHip = m.hip.matrixWorld.clone().invert();
  const weapon = m.hipSlot.children[0];
  return {
    weapon: new THREE.Box3().setFromObject(weapon, true).applyMatrix4(toHip),
    leg: new THREE.Box3().setFromObject(m.legL, true).applyMatrix4(toHip),
    grip: weapon.position.clone().add(m.hipSlot.position),
    point: new THREE.Vector3(0, 0, 1).applyQuaternion(weapon.quaternion),
  };
}

test('one-handed swords and maces hang from the belt, close against the hip and thigh', () => {
  for (const armor of [{}, { chest: 'iron', legs: 'iron' }, { chest: 'budgecloth', legs: 'budgecloth' }]) {
    const player = new Player({ scene: new THREE.Scene(), monsters: [], time: 0 });
    player.setArmor(armor);
    for (const kind of HIP_KINDS) {
      const label = `${kind} ${JSON.stringify(armor)}`;
      const { weapon, leg, grip, point } = hipCarry(player, kind);
      // Against the body: the inner face rests on the outside of the leg (or the belt and skirt over it), never in it.
      assert.ok(weapon.max.x <= leg.min.x + 0.002, `${label}: clear of the thigh (${weapon.max.x.toFixed(3)} vs ${leg.min.x.toFixed(3)})`);
      assert.ok(leg.min.x - weapon.max.x < 0.07, `${label}: close to the body (gap ${(leg.min.x - weapon.max.x).toFixed(3)})`);
      // The grip at the belt, a little in front of the hip joint, ahead of the hanging hand.
      assert.ok(grip.y > -0.05 && grip.y < 0.12, `${label}: grip at the belt (${grip.y.toFixed(3)})`);
      assert.ok(grip.z > 0.1, `${label}: grip in front of the hip (${grip.z.toFixed(3)})`);
      // Down and back along the thigh, never through the ground.
      assert.ok(point.y < -0.15 && point.z < 0 && Math.abs(point.x) < 0.01, `${label}: hangs down and back (${point.toArray().map((v) => v.toFixed(2))})`);
      assert.ok(weapon.min.y - leg.min.y > 0.04, `${label}: clears the ground (${(weapon.min.y - leg.min.y).toFixed(3)})`);
      // Not far behind the hunter: it leans back no further than it must, either hanging at its natural angle
      // (a scabbard about 26° back, a mace nearly straight down) or just clearing the ground.
      const lean = Math.acos(-point.y);
      const natural = lean < (MACES.has(kind) ? 0.22 : 0.46);
      const justClear = weapon.min.y - leg.min.y < 0.1;
      assert.ok(natural || justClear, `${label}: leans ${lean.toFixed(2)} with ${(weapon.min.y - leg.min.y).toFixed(3)} to spare`);
      assert.ok(-weapon.min.z < 1.15, `${label}: reaches ${(-weapon.min.z).toFixed(2)} behind the hip`);
    }
  }
});

test('a one-handed blade too long for any belt rides on the back', () => {
  const player = new Player({ scene: new THREE.Scene(), monsters: [], time: 0 });
  assert.equal(HIP_WEAPONS.has('demonsword'), false);
  player.setSheath('demonsword');
  player.setHeld('demonsword');
  player.showHeld(null);
  assert.equal(player.model.hipSlot.children.length, 0);
  assert.equal(player.model.backSlot.children.length, 1);
});
