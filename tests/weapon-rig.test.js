import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Player } from '../src/entities/player.js';
import { RemoteHunter } from '../src/entities/remote.js';
import { haftCarry, weaponFamily } from '../src/entities/weaponCombat.js';
import { SUPPORT_FAMILIES } from '../src/entities/hunterArms.js';
import { ITEMS } from '../src/data/items.js';
import { GEAR } from '../src/data/catalog.js';
import { comboStep, comboStyle } from '../src/entities/attackCombos.js';
import { DUAL_KINDS, HIP_WEAPONS } from '../src/entities/weaponModels.js';
test('back carry and wrist grips stay aligned across the weapon catalog', () => {
  const player = new Player({ scene: new THREE.Scene(), monsters: [], time: 0 });
  player.setArmor({ chest: 'iron', shield: 'iron' });
  const m = player.model;
  const carried = new Set();
  const trailed = new Set();
  const scythes = new Set();
  const staves = new Set();
  const axes = new Set();
  const hammers = new Set();
  const bows = new Set();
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
    for (const stowed of slot.children) {
      assert.deepEqual(stowed.getWorldScale(new THREE.Vector3()).toArray().map(scale => Math.round(scale * 1000)), [1000, 1000, 1000], held);
    }
    if (slot === m.backSlot) {
      const bounds = new THREE.Box3().setFromObject(slot, true);
      const center = bounds.getCenter(new THREE.Vector3());
      assert.ok(Math.abs(center.x - player.obj.position.x) < 0.027, held);
      const shield = new THREE.Box3().setFromObject(m.shieldBack, true);
      assert.ok(!bounds.intersectsBox(shield), held);
    }
    player.drawWeapon();
    player.state = 'idle';
    const family = weaponFamily(item, held);
    const spear = family === 'spear';
    // A greatsword at rest trails low at the sword-hand side and takes a moment longer to settle there.
    const trailing = family === 'heavy' && comboStyle({}, held) === 'greatsword';
    // A bow stays up for a moment after the draw before it is lowered to the carry.
    for (let f = 0; f < (trailing ? 70 : family === 'bow' ? 80 : SUPPORT_FAMILIES.has(family) ? 35 : 2); f++) {
      player.tickStow(1 / 60);
      player.pose(1 / 60);
    }
    if (spear) assertSpearClearsTorso(m, held);
    if (trailing) {
      assertTrailingGreatsword(player, held);
      trailed.add(held);
    } else if (family === 'scythe') {
      assertScytheCarry(player, held);
      scythes.add(held);
    } else if (family === 'staff') {
      assertStaffCarry(player, held);
      staves.add(held);
    } else if (haftCarry(held)) {
      assertAxeCarry(player, held);
      (haftCarry(held) === 'hammer' ? hammers : axes).add(held);
    } else if (family === 'bow') {
      assertBowCarry(player, held);
      bows.add(held);
    } else if (SUPPORT_FAMILIES.has(family) && !spear) assertForwardGuard(m, held);
    assert.equal(m.hand.parent, m.wristR);
    assert.equal(m.offhand.parent, m.wristL);
    assert.equal(m.heldSlot.children.length > 0, true, held);
    assert.deepEqual(m.heldSlot.children[0].scale.toArray(), [1, 1, 1], held);
    if (DUAL_KINDS.has(held)) assert.deepEqual(m.offhand.children[0].scale.toArray(), [-1, 1, 1], held);
    let swingIk = 0;
    for (let i = 0; i < 3; i++) {
      const step = comboStep(item, held, i);
      player.state = 'attack';
      player.attackItem = item;
      player.attackStep = step;
      player.attackHitFrac = step.hit;
      player.stateDur = item.dur * step.dur;
      for (let f = 0; f <= 16; f++) {
        player.stateT = f * player.stateDur / 16;
        // The game loop runs the draw alongside the swing, so the first step starts from the scabbard.
        player.tickStow(1/60);
        player.pose(1/60);
        if (spear) assertSpearClearsTorso(m, held);
        assert.ok(!m.torsoBounds.containsPoint(upperGrip(m, m.hand)), `${held} step ${i + 1} frame ${f}: primary grip enters chest`);
        assert.ok(m.heldSlot.matrixWorld.elements.every(Number.isFinite), held);
        for (const joint of [m.armR,m.armL,m.elbowR,m.elbowL,m.wristR,m.wristL]) {
          assert.ok(joint.quaternion.toArray().every(Number.isFinite), held);
        }
        swingIk = Math.max(swingIk, player.ikW);
        // The bow comes up off the carry for the shot: upright on the line by the release.
        if (family === 'bow' && player.stateT >= player.attackHitFrac * player.stateDur && player.stateT < (player.attackHitFrac + 0.1) * player.stateDur) {
          const toHunter = player.pivot.getWorldQuaternion(new THREE.Quaternion()).invert();
          const limb = new THREE.Vector3(0, 1, 0).applyQuaternion(m.heldSlot.getWorldQuaternion(new THREE.Quaternion()).premultiply(toHunter));
          assert.ok(limb.y > 0.8, `${held} step ${i + 1}: the bow is up for the shot (${limb.y.toFixed(2)})`);
        }
        if (player.ikW > .98) {
          const gap = m.heldSlot.localToWorld(new THREE.Vector3(0,0,player.gripZ)).distanceTo(m.offhand.getWorldPosition(new THREE.Vector3()));
          assert.ok(gap < 0.06, `${held} step ${i + 1} support gap ${gap.toFixed(3)}`);
        }
      }
    }
    // The second hand comes onto a scythe's haft for the swing.
    if (axes.has(held) || hammers.has(held)) {
      assert.ok(swingIk > 0.9, `${held}: both hands on the haft in the swing (${swingIk.toFixed(2)})`);
      assert.ok(Math.abs(m.heldSlot.children[0].position.z) < 0.05, `${held}: the hands go back to the foot of the haft for the swing`);
    }
    if (family === 'scythe') assert.ok(swingIk > 0.9, `${held}: both hands on the haft in the swing (${swingIk.toFixed(2)})`);
  }
  assert.ok(carried.size > 100);
  assert.ok(scythes.size >= 15, `every scythe is carried in one hand (${scythes.size})`);
  for (const held of ['axe', 'yetikingaxe']) assert.ok(axes.has(held), `${held} is carried in one hand`);
  for (const held of ['hammer', 'ironhammer', 'holyhammer_twohand', 'urgothmaul', 'kharzulmaul']) assert.ok(hammers.has(held), `${held} is carried in one hand by mid-haft`);
  for (const held of ['irononehammer', 'holyhammer', 'pickaxe']) assert.ok(!hammers.has(held) && !axes.has(held), `${held} is a one-handed weapon`);
  assert.ok(staves.size >= 15, `every staff is carried in one hand (${staves.size})`);
  assert.ok(bows.size >= 25, `every bow is carried in one hand (${bows.size})`);
  assert.ok(trailed.size >= 30, `every greatsword trails (${trailed.size})`);
  for (const held of ['irongreatsword', 'budgegreatsword', 'darkgreatsword', 'ninegates']) assert.ok(trailed.has(held), held);
});

const upperGrip = (model, hand) => model.upper.worldToLocal(hand.getWorldPosition(new THREE.Vector3()));

function assertSpearClearsTorso(model, label) {
  const { torsoBounds, heldSlot, upper, hand, elbowR } = model;
  const leadGrip = upperGrip(model, hand);
  const front = new THREE.Vector3(0, 0, 1);
  const forward = upper.worldToLocal(heldSlot.localToWorld(front)).sub(leadGrip).normalize();
  const tail = leadGrip.clone().addScaledVector(forward, -3);
  const shaft = new THREE.Ray(tail, forward);
  const hit = shaft.intersectBox(torsoBounds.clone().expandByScalar(0.03), new THREE.Vector3());
  assert.ok(!hit || hit.distanceTo(tail) > 6, `${label}: spear passes through the torso`);
  assert.ok(leadGrip.x > torsoBounds.max.x + 0.06, `${label}: right grip is under the arm`);
  assert.ok(leadGrip.y < model.armR.position.y && elbowR.rotation.x < -0.3, label);
}

/**
 * A greatsword at rest: both fists closed on the hilt in front of the belt, the blade angled down and back
 * at the sword-hand side on its edge, the point just off the ground, the torso turned toward the sword.
 */
function assertTrailingGreatsword(player, label) {
  const model = player.model;
  const { torsoBounds, hand, offhand, heldSlot, wristR, wristL, upper, hip } = model;
  player.obj.updateMatrixWorld(true);
  const right = upperGrip(model, hand);
  const left = upperGrip(model, offhand);
  for (const [name, grip] of [['sword hand', right], ['second hand', left]]) {
    assert.ok(grip.z > torsoBounds.max.z + 0.03, `${label}: ${name} is in front of the belt`);
    assert.ok(grip.y > -0.05 && grip.y < 0.34, `${label}: ${name} is at the belt, not the chest (${grip.y.toFixed(2)})`);
    assert.ok(!torsoBounds.containsPoint(grip), `${label}: ${name} is outside the body`);
  }
  assert.ok(right.x > left.x && right.y < left.y, `${label}: the hilt lies across the belt, pommel toward the far hip`);
  // Both fists are on the hilt, and the hilt runs through them.
  const second = heldSlot.localToWorld(new THREE.Vector3(0, 0, player.gripZ));
  const gap = second.distanceTo(offhand.getWorldPosition(new THREE.Vector3()));
  assert.ok(gap < 0.02, `${label}: second hand is off the hilt by ${gap.toFixed(3)}`);
  const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(heldSlot.getWorldQuaternion(new THREE.Quaternion()));
  for (const [name, wrist] of [['sword', wristR], ['second', wristL]]) {
    const through = Math.abs(new THREE.Vector3(0, 0, 1).applyQuaternion(wrist.getWorldQuaternion(new THREE.Quaternion())).dot(axis));
    assert.ok(through > 0.84, `${label}: the hilt runs through the ${name} fist (${through.toFixed(2)})`);
  }
  // The test stands the hunter facing +z with the sword arm at +x.
  assert.ok(axis.z < -0.6, `${label}: the blade trails behind (${axis.z.toFixed(2)})`);
  assert.ok(axis.x > 0.15, `${label}: on the sword-hand side (${axis.x.toFixed(2)})`);
  assert.ok(axis.y < -0.18, `${label}: angled down (${axis.y.toFixed(2)})`);
  const edge = new THREE.Vector3(1, 0, 0).applyQuaternion(heldSlot.getWorldQuaternion(new THREE.Quaternion()));
  assert.ok(edge.y < -0.8, `${label}: the blade stands on its edge`);
  const low = new THREE.Box3().setFromObject(heldSlot, true).min.y - player.obj.position.y;
  assert.ok(low > 0 && low < 0.3, `${label}: the blade drags just off the ground (${low.toFixed(2)})`);
  assert.ok(upper.rotation.y + hip.rotation.y > 0.6, `${label}: the torso turns toward the sword`);
}

/**
 * A scythe at rest: carried in the weapon hand alone round the middle of the haft, the other hand off it,
 * the haft running forward past the hip with the blade end in front, and the blade hanging toward the
 * ground without touching it.
 */
/**
 * A two-handed axe or hammer at rest: carried in the weapon hand alone about halfway down the haft, the other hand off
 * it, the haft running forward past the hip with the head in front, the blade upright, clear of the ground.
 */
function assertAxeCarry(player, label) {
  const model = player.model;
  const { torsoBounds, hand, offhand } = model;
  player.obj.updateMatrixWorld(true);
  assert.ok(player.ikW < 0.05, `${label}: one hand on the haft at rest (${player.ikW.toFixed(2)})`);
  const axe = model.heldSlot.children[0];
  const foot = player.heldFootZ;
  const held = (-axe.position.z - foot) / (player.heldTipZ - foot);
  assert.ok(held > 0.38 && held < 0.55, `${label}: held about halfway down the haft (${held.toFixed(2)})`);
  const support = axe.localToWorld(new THREE.Vector3(0, 0, player.gripZ));
  const gap = support.distanceTo(offhand.getWorldPosition(new THREE.Vector3()));
  assert.ok(gap > 0.2, `${label}: the free hand is off the haft (${gap.toFixed(2)})`);
  assert.ok(!torsoBounds.containsPoint(upperGrip(model, hand)), `${label}: the grip is outside the body`);
  const toHunter = player.pivot.getWorldQuaternion(new THREE.Quaternion()).invert();
  const rot = axe.getWorldQuaternion(new THREE.Quaternion()).premultiply(toHunter);
  const shaft = new THREE.Vector3(0, 0, 1).applyQuaternion(rot);
  const blade = (player.heldWideX ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).applyQuaternion(rot);
  assert.ok(shaft.z > 0.8, `${label}: the head leads (${shaft.z.toFixed(2)})`);
  assert.ok(Math.abs(blade.y) > 0.8, `${label}: the blade stands upright (${blade.y.toFixed(2)})`);
  const low = new THREE.Box3().setFromObject(axe, true).min.y - player.obj.position.y;
  assert.ok(low > 0.03, `${label}: the axe clears the ground (${low.toFixed(2)})`);
}

/**
 * A bow at rest: carried in the bow hand alone, the arm hanging at that side, the limbs running fore and aft
 * with the front limb a little low, the bow facing the ground so the string rides on top, clear of the ground,
 * and the other hand off it.
 */
function assertBowCarry(player, label) {
  const model = player.model;
  const { torsoBounds, hand, offhand, heldSlot, armR } = model;
  player.obj.updateMatrixWorld(true);
  assert.ok(player.bowCarryW > 0.99, `${label}: lowered to the carry (${(player.bowCarryW ?? 0).toFixed(2)})`);
  assert.ok(player.ikW < 0.05, `${label}: one hand on the bow at rest (${player.ikW.toFixed(2)})`);
  const toHunter = player.pivot.getWorldQuaternion(new THREE.Quaternion()).invert();
  const rot = heldSlot.getWorldQuaternion(new THREE.Quaternion()).premultiply(toHunter);
  const limb = new THREE.Vector3(0, 1, 0).applyQuaternion(rot);
  const face = new THREE.Vector3(0, 0, 1).applyQuaternion(rot);
  assert.ok(limb.z > 0.85 && limb.y < -0.1, `${label}: the limbs run fore and aft, the front one low (${limb.z.toFixed(2)}, ${limb.y.toFixed(2)})`);
  assert.ok(face.y < -0.85, `${label}: the bow faces the ground (${face.y.toFixed(2)})`);
  const s = player.bowStr.userData;
  const string = heldSlot.localToWorld(new THREE.Vector3(...s.top).lerp(new THREE.Vector3(...s.bottom), 0.5));
  const grip = heldSlot.getWorldPosition(new THREE.Vector3());
  assert.ok(string.y > grip.y + 0.05, `${label}: the string rides on top (${(string.y - grip.y).toFixed(2)})`);
  // The arm hangs: the fist well below the shoulder, beside the body.
  const fist = upperGrip(model, hand);
  assert.ok(!torsoBounds.containsPoint(fist), `${label}: the grip is outside the body`);
  assert.ok(armR.position.y - fist.y > 0.4, `${label}: the bow arm hangs (${(armR.position.y - fist.y).toFixed(2)})`);
  const gap = string.distanceTo(offhand.getWorldPosition(new THREE.Vector3()));
  assert.ok(gap > 0.2, `${label}: the free hand is off the string (${gap.toFixed(2)})`);
  const low = new THREE.Box3().setFromObject(heldSlot.children[0], true).min.y - player.obj.position.y;
  assert.ok(low > 0.1, `${label}: the bow clears the ground (${low.toFixed(2)})`);
}

function assertScytheCarry(player, label) {
  const model = player.model;
  const { torsoBounds, hand, offhand, heldSlot } = model;
  player.obj.updateMatrixWorld(true);
  assert.ok(player.ikW < 0.05, `${label}: one hand on the haft at rest (${player.ikW.toFixed(2)})`);
  const scythe = heldSlot.children[0];
  const held = -scythe.position.z / player.heldTipZ;
  assert.ok(held > 0.35 && held < 0.5, `${label}: held near the middle of the haft (${held.toFixed(2)})`);
  const support = scythe.localToWorld(new THREE.Vector3(0, 0, player.gripZ));
  const gap = support.distanceTo(offhand.getWorldPosition(new THREE.Vector3()));
  assert.ok(gap > 0.2, `${label}: the free hand is off the haft (${gap.toFixed(2)})`);
  const right = upperGrip(model, hand);
  assert.ok(!torsoBounds.containsPoint(right), `${label}: the grip is outside the body`);
  const toHunter = player.pivot.getWorldQuaternion(new THREE.Quaternion()).invert();
  const rot = scythe.getWorldQuaternion(new THREE.Quaternion()).premultiply(toHunter);
  const shaft = new THREE.Vector3(0, 0, 1).applyQuaternion(rot);
  const blade = new THREE.Vector3(-1, 0, 0).applyQuaternion(rot);
  assert.ok(shaft.z > 0.8 && shaft.y < 0, `${label}: the blade end leads, a little low (${shaft.z.toFixed(2)}, ${shaft.y.toFixed(2)})`);
  assert.ok(blade.y < -0.8, `${label}: the blade hangs toward the ground (${blade.y.toFixed(2)})`);
  const low = new THREE.Box3().setFromObject(scythe, true).min.y - player.obj.position.y;
  assert.ok(low > 0.03, `${label}: the blade clears the ground (${low.toFixed(2)})`);
}

/**
 * A carried staff: one hand round the middle of the shaft at the hip, the head forward and up, the foot
 * trailing low behind without touching the ground, and the other hand off the shaft.
 */
function assertStaffCarry(player, label) {
  const model = player.model;
  const { torsoBounds, hand, offhand, heldSlot } = model;
  player.obj.updateMatrixWorld(true);
  assert.ok(player.ikW < 0.05, `${label}: one hand on the staff when carried (${player.ikW.toFixed(2)})`);
  const staff = heldSlot.children[0];
  const held = (-staff.position.z - player.heldFootZ) / (player.heldTipZ - player.heldFootZ);
  assert.ok(held > 0.4 && held < 0.55, `${label}: held near the middle of the shaft (${held.toFixed(2)})`);
  const support = heldSlot.localToWorld(new THREE.Vector3(0, 0, player.gripZ));
  const gap = support.distanceTo(offhand.getWorldPosition(new THREE.Vector3()));
  assert.ok(gap > 0.2, `${label}: the free hand is off the shaft (${gap.toFixed(2)})`);
  assert.ok(!torsoBounds.containsPoint(upperGrip(model, hand)), `${label}: the grip is outside the body`);
  const toHunter = player.pivot.getWorldQuaternion(new THREE.Quaternion()).invert();
  const shaft = new THREE.Vector3(0, 0, 1).applyQuaternion(staff.getWorldQuaternion(new THREE.Quaternion()).premultiply(toHunter));
  assert.ok(shaft.z > 0.6 && shaft.y > 0.35, `${label}: the head rides forward and up (${shaft.z.toFixed(2)}, ${shaft.y.toFixed(2)})`);
  const low = new THREE.Box3().setFromObject(staff, true).min.y - player.obj.position.y;
  assert.ok(low > 0.03, `${label}: the foot clears the ground (${low.toFixed(2)})`);
}

function assertForwardGuard(model, label) {
  const { torsoBounds, hand, offhand, elbowR, elbowL } = model;
  const right = upperGrip(model, hand);
  const left = upperGrip(model, offhand);
  assert.ok(right.z > torsoBounds.max.z + 0.045, `${label}: main grip is in front of the chest`);
  assert.ok(left.z > torsoBounds.max.z + 0.045, `${label}: support grip is in front of the chest`);
  assert.ok(elbowR.rotation.x < -0.26 && elbowL.rotation.x < -0.24, `${label}: both elbows bend in guard`);
  assert.ok(upperGrip(model, elbowR).x > 0.14 && upperGrip(model, elbowL).x < -0.14, label);
}

test('remote hunter spear stays under the right arm in guard and through a thrust', () => {
  const remote = new RemoteHunter({ scene: new THREE.Scene() }, 'rig-test', 'Scout');
  remote.driven = true;
  remote.setAppearance({ held: 'darkspear', armor: { chest: 'iron' } });
  for (let frame = 0; frame <= 30; frame++) {
    remote.present({ x: 4, y: 0, z: 4, yaw: Math.PI / 4, move: 0, state: frame === 0 ? 0 : 1, attack_u: frame / 30 });
    remote.update(1 / 60);
    assertSpearClearsTorso(remote.model, `remote spear frame ${frame}`);
  }
});

test('the woodcutting axe is not edge-rolled in the hand, so its bit chops instead of the flat hitting the wood', async () => {
  const { gripRoll, swingRoll } = await import('../src/entities/weaponModels.js');
  assert.equal(gripRoll('axe'), 0);
  assert.equal(swingRoll('axe'), false);
  assert.equal(gripRoll('blade'), -Math.PI / 2, 'swords still stand on their edge');
});
