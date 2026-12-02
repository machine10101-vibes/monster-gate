import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Player } from '../src/entities/player.js';
import { ITEMS } from '../src/data/items.js';
import { GEAR } from '../src/data/catalog.js';
import { comboStep } from '../src/entities/attackCombos.js';
import { DUAL_KINDS, HIP_WEAPONS } from '../src/entities/weaponModels.js';
test('back carry and wrist grips stay aligned across the weapon catalog', () => {
  const player = new Player({ scene: new THREE.Scene(), monsters: [], time: 0 });
  player.setArmor({ chest: 'iron', shield: 'iron' });
  const m = player.model;
  const carried = new Set();
  const catalog = GEAR.filter(gear => gear.type === 'weapon' && gear.item);
  const hotbar = ITEMS.filter(item => ['melee', 'ranged'].includes(item.kind))
    .map(item => ({ held: item.held, item }));
  for (const gear of [...catalog, ...hotbar]) {
    const { held, item } = gear;
    if (!held || carried.has(held)) continue;
    carried.add(held);
    player.setSheath(held);
    player.setHeld(held);
    player.showHeld(null);
    for (const part of [player.pivot, m.hip, m.upper]) part.rotation.set(0,0,0);
    m.hip.position.x = 0;
    player.obj.updateMatrixWorld(true);
    const slot = HIP_WEAPONS.has(held) ? m.hipSlot : m.backSlot;
    assert.equal(slot.children.length, DUAL_KINDS.has(held) ? 2 : 1, held);
    if (slot === m.backSlot) {
      const bounds = new THREE.Box3().setFromObject(slot, true);
      const center = bounds.getCenter(new THREE.Vector3());
      assert.ok(Math.abs(center.x - player.obj.position.x) < 0.027, held);
      const shield = new THREE.Box3().setFromObject(m.shieldBack, true);
      assert.ok(!bounds.intersectsBox(shield), held);
    }
    player.drawWeapon();
    player.state = 'idle';
    for (let f = 0; f < 2; f++) player.pose(1/60);
    assert.equal(m.hand.parent, m.wristR);
    assert.equal(m.offhand.parent, m.wristL);
    assert.equal(m.heldSlot.children.length > 0, true, held);
    for (let i = 0; i < 3; i++) {
      const step = comboStep(item, held, i);
      player.state = 'attack';
      player.attackItem = item;
      player.attackStep = step;
      player.attackHitFrac = step.hit;
      player.stateDur = item.dur * step.dur;
      for (let f = 0; f <= 16; f++) {
        player.stateT = f * player.stateDur / 16;
        player.pose(1/60);
        assert.ok(m.heldSlot.matrixWorld.elements.every(Number.isFinite), held);
        for (const joint of [m.armR,m.armL,m.elbowR,m.elbowL,m.wristR,m.wristL]) {
          assert.ok(joint.quaternion.toArray().every(Number.isFinite), held);
        }
        if (player.ikW > .98) {
          const gap = m.heldSlot.localToWorld(new THREE.Vector3(0,0,player.gripZ)).distanceTo(m.offhand.getWorldPosition(new THREE.Vector3()));
          assert.ok(gap < 0.06, `${held} step ${i + 1} support gap ${gap.toFixed(3)}`);
        }
      }
    }
  }
  assert.ok(carried.size > 100);
});
