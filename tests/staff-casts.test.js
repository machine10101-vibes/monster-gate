import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Player } from '../src/entities/player.js';
import { weaponFamily } from '../src/entities/weaponCombat.js';
import { GEAR } from '../src/data/catalog.js';
import { skillPose } from '../src/entities/skillPoses.js';
import { STAFF_CARRY_GRIP } from '../src/entities/hunterArms.js';

const MAGE = ['fireball', 'flamewave', 'meteor', 'cataclysm', 'inferno', 'frostbolt', 'icenova', 'absolutezero', 'blizzard', 'glacier', 'spark', 'arcanemissiles', 'chainlightning', 'stormcall', 'tempest', 'thunderclap', 'blink', 'summonelemental'];
const STAVES = [...new Set(GEAR.filter(g => g.type === 'weapon' && g.item && weaponFamily(g.item, g.held) === 'staff').map(g => g.held))];

/*
 * A spell is worked through a staff held in both hands low on the shaft: the head is raised or pointed at the
 * target (never levelled out like a spear), the second hand stays on the shaft, and a staff struck down meets
 * the ground instead of sinking into it.
 */
test('mage skills work a staff in both hands, head up, foot above the ground', () => {
  assert.ok(STAVES.length >= 15, `staves in the catalog (${STAVES.length})`);
  const player = new Player({ scene: new THREE.Scene(), monsters: [], time: 0 });
  const toHunter = new THREE.Quaternion();
  const rot = new THREE.Quaternion();
  const shaft = new THREE.Vector3();
  const box = new THREE.Box3();
  const step = () => {
    player.tickStow(1 / 60);
    player.castT = Math.max(0, player.castT - 1 / 60);
    // The game hands the short 'use' state back to idle while the keyed pose plays on.
    if (player.state === 'use' && player.castDur - player.castT > 0.34) player.state = 'idle';
    player.pose(1 / 60);
  };
  for (const held of STAVES) {
    player.setSheath(held);
    player.setHeld(held);
    player.showHeld(null);
    player.drawWeapon();
    player.state = 'idle';
    for (let f = 0; f < 60; f++) step();
    for (const skill of MAGE) {
      assert.ok(skillPose(skill, held), `${skill} has a keyed pose for ${held}`);
      player.castSkillId = skill;
      player.playCast(skill, 0.4);
      let minUp = 1;
      let bothHands = 0;
      let lowest = Infinity;
      let frame = 0;
      while (player.castT > 0) {
        step();
        frame++;
        player.obj.updateMatrixWorld(true);
        const staff = player.model.heldSlot.children[0];
        lowest = Math.min(lowest, box.setFromObject(staff, true).min.y - player.obj.position.y);
        if ((player.castPose?.w || 0) > 0.9) {
          player.pivot.getWorldQuaternion(toHunter).invert();
          shaft.set(0, 0, 1).applyQuaternion(staff.getWorldQuaternion(rot).premultiply(toHunter));
          minUp = Math.min(minUp, shaft.y);
          // The grip slides down from the carry toward the lower part of the shaft for the cast.
          const at = (-staff.position.z - player.heldFootZ) / (player.heldTipZ - player.heldFootZ);
          // (It takes a few frames to slide down from the carry.)
          if (frame > 4) assert.ok(at < STAFF_CARRY_GRIP - 0.08, `${held} ${skill}: grip low on the shaft (${at.toFixed(2)})`);
        }
        if (player.ikW > 0.8) bothHands++;
        if (player.ikW > 0.98) {
          const gap = player.model.heldSlot.localToWorld(new THREE.Vector3(0, 0, player.gripZ)).distanceTo(player.model.offhand.getWorldPosition(new THREE.Vector3()));
          assert.ok(gap < 0.06, `${held} ${skill}: second hand on the shaft (${gap.toFixed(3)})`);
        }
      }
      assert.ok(minUp > 0.25, `${held} ${skill}: the head stays raised, not levelled like a spear (${minUp.toFixed(2)})`);
      assert.ok(bothHands > 3, `${held} ${skill}: both hands on the staff through the cast (${bothHands})`);
      assert.ok(lowest > -0.01, `${held} ${skill}: the staff stays above the ground (${lowest.toFixed(2)})`);
      for (let f = 0; f < 40; f++) step();
    }
  }
});
