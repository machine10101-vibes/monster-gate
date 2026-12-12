import * as THREE from 'three';
import { clamp, lerp } from '../engine/voxel.js';

const ARM_X = new THREE.Vector3(1, 0, 0);
const ARM_GRIP = new THREE.Vector3();
const ARM_TARGET = new THREE.Vector3();
const ARM_DIRECTION = new THREE.Vector3();
const ARM_ROT = new THREE.Quaternion();
const ARM_ELBOW = new THREE.Vector3();
const ARM_POLE = new THREE.Vector3();
const ARM_TWIST = new THREE.Quaternion();
const ARM_CROSS = new THREE.Vector3();

/** Grip offset from the elbow, including any flex at the wrist. */
export function armGripOffset(socket) {
  const wrist = socket.parent;
  return ARM_GRIP.copy(socket.position).applyQuaternion(wrist.quaternion).add(wrist.position);
}

/** Bend the elbow to reach the target, then aim the shoulder along that reach. */
export function solveArm(arm, elbow, socket, target, weight, elbowSide = 0) {
  if (target.lengthSq() < 1e-8) return;
  const upper = Math.abs(elbow.position.y);
  const grip = armGripOffset(socket);
  const reach = Math.hypot(grip.y, grip.z);
  const lengthSq = grip.lengthSq();
  const distance = target.length();
  const cosBend = (distance * distance - upper * upper - lengthSq) / (2 * upper * reach);
  const bend = clamp(Math.acos(clamp(cosBend, -1, 1)), 0.04, 2.5);
  const wristAngle = Math.atan2(grip.z, -grip.y);
  const elbowPitch = wristAngle - bend;
  ARM_DIRECTION.copy(grip)
    .applyAxisAngle(ARM_X, elbowPitch)
    .add(elbow.position)
    .applyQuaternion(arm.quaternion)
    .normalize();
  ARM_TARGET.copy(target).normalize();
  ARM_ROT.setFromUnitVectors(ARM_DIRECTION, ARM_TARGET).multiply(arm.quaternion);
  if (elbowSide) {
    // Rotate around the reach axis so the elbow bends beside the ribs.
    ARM_ELBOW.copy(elbow.position).applyQuaternion(ARM_ROT).projectOnPlane(ARM_TARGET);
    ARM_POLE.set(elbowSide, -0.8, -0.55).projectOnPlane(ARM_TARGET);
    if (ARM_ELBOW.lengthSq() > 1e-8 && ARM_POLE.lengthSq() > 1e-8) {
      const sin = ARM_TARGET.dot(ARM_CROSS.crossVectors(ARM_ELBOW, ARM_POLE));
      const cos = ARM_ELBOW.dot(ARM_POLE);
      ARM_TWIST.setFromAxisAngle(ARM_TARGET, Math.atan2(sin, cos));
      ARM_ROT.premultiply(ARM_TWIST);
    }
  }
  arm.quaternion.slerp(ARM_ROT, weight);
  elbow.rotation.x = lerp(elbow.rotation.x, elbowPitch, weight);
}

const GRIP_TARGET = new THREE.Vector3();
const LOCAL_FORWARD = new THREE.Vector3(0, 0, 1);
const UP_AXIS = new THREE.Vector3(0, 1, 0);
const SHAFT_ROT = new THREE.Quaternion();
const BODY_ROT = new THREE.Quaternion();
const HAND_ROT = new THREE.Quaternion();
const SUPPORT_TARGET = new THREE.Vector3();
const CROSSBOW_AIM = new THREE.Vector3();

/** Put the spear outside the right ribs. The forward hand guides it across the front. */
export function braceSpear(model, pitch, extension, twoHandWeight) {
  const { armR, elbowR, hand, upper, heldSlot, torsoBounds } = model;
  GRIP_TARGET.set(
    Math.max(0.11, torsoBounds.max.x + 0.11 - armR.position.x),
    -0.25 + extension * 0.08,
    torsoBounds.max.z + 0.02 + extension * 0.09,
  );
  solveArm(armR, elbowR, hand, GRIP_TARGET, 1, 1);
  // Keep a thrust level with the target even as the hunter leans into it.
  GRIP_TARGET.copy(LOCAL_FORWARD).applyAxisAngle(UP_AXIS, -1.30 - extension * 0.14)
    .applyQuaternion(upper.getWorldQuaternion(BODY_ROT));
  GRIP_TARGET.y = 0;
  GRIP_TARGET.normalize().multiplyScalar(Math.cos(pitch));
  GRIP_TARGET.y = -Math.sin(pitch);
  SHAFT_ROT.setFromUnitVectors(LOCAL_FORWARD, GRIP_TARGET);
  heldSlot.quaternion.copy(hand.getWorldQuaternion(HAND_ROT).invert().multiply(SHAFT_ROT));
  supportWeapon(model, SPEAR_GRIP, twoHandWeight);
}

export const SPEAR_GRIP = 0.58;
export const SPEAR_STANCE_YAW = 1.24;
export const CROSSBOW_STANCE_YAW = 1.12;

/** Shoulder the stock to the right while the left hand supports the fore-end. */
export function braceCrossbow(model, pitch, aim) {
  const { armR, elbowR, hand, upper, heldSlot, torsoBounds } = model;
  const shoulderX = Math.max(0.35, torsoBounds.max.x + 0.075);
  GRIP_TARGET.set(
    lerp(0.19, shoulderX, aim),
    lerp(0.34, 0.45, aim),
    torsoBounds.max.z + lerp(0.06, 0.005, aim),
  ).sub(armR.position);
  solveArm(armR, elbowR, hand, GRIP_TARGET, 1, 1);

  GRIP_TARGET.set(-0.88, 0.12, 0.46).applyQuaternion(upper.getWorldQuaternion(BODY_ROT));
  CROSSBOW_AIM.set(0, 0, 1).applyAxisAngle(UP_AXIS, -CROSSBOW_STANCE_YAW).applyQuaternion(BODY_ROT);
  CROSSBOW_AIM.y = 0;
  CROSSBOW_AIM.normalize().multiplyScalar(Math.cos(pitch));
  CROSSBOW_AIM.y = -Math.sin(pitch);
  GRIP_TARGET.normalize().lerp(CROSSBOW_AIM, aim).normalize();
  SHAFT_ROT.setFromUnitVectors(LOCAL_FORWARD, GRIP_TARGET);
  heldSlot.quaternion.copy(hand.getWorldQuaternion(HAND_ROT).invert().multiply(SHAFT_ROT));
}

function mountWeaponRotation(upper, hand, slot) {
  upper.getWorldQuaternion(BODY_ROT).multiply(SHAFT_ROT);
  slot.quaternion.copy(hand.getWorldQuaternion(HAND_ROT).invert().multiply(BODY_ROT));
}

export function supportWeapon(model, gripZ, weight) {
  if (weight < 0.01) return;
  const { armL, elbowL, offhand, upper, heldSlot } = model;
  heldSlot.localToWorld(SUPPORT_TARGET.set(0, 0, gripZ));
  upper.worldToLocal(SUPPORT_TARGET).sub(armL.position);
  solveArm(armL, elbowL, offhand, SUPPORT_TARGET, weight, -1);
}

/** Middle guard with the right fist ahead of the chest and room for the left elbow. */
export function guardLongWeapon(model, family, gripZ, roll, sway) {
  const { armR, elbowR, hand, upper, heldSlot, torsoBounds } = model;
  let x = 0.14;
  let y = 0.39;
  let z = torsoBounds.max.z + 0.13;
  if (family === 'crossbow') {
    x = 0.19;
    y = 0.34;
    z = torsoBounds.max.z + 0.06;
    GRIP_TARGET.set(-0.88, 0.12, 0.46);
  } else if (family === 'staff' || family === 'scythe') {
    x = 0.19;
    y = 0.27;
    GRIP_TARGET.set(-0.68, 0.69, 0.23);
  } else if (gripZ < 0) {
    x -= Math.max(0, 0.18 - Math.abs(gripZ)) * 0.85;
    GRIP_TARGET.set(0.86, 0.46, 0.22);
  } else {
    GRIP_TARGET.set(-0.82, 0.51, 0.24);
  }
  SHAFT_ROT.setFromUnitVectors(LOCAL_FORWARD, GRIP_TARGET.normalize())
    .multiply(HAND_ROT.setFromAxisAngle(LOCAL_FORWARD, roll));
  GRIP_TARGET.set(x, y + sway, z).sub(armR.position);
  solveArm(armR, elbowR, hand, GRIP_TARGET, 1, 1);
  mountWeaponRotation(upper, hand, heldSlot);
}

/** How far the torso turns toward the sword side while a greatsword trails. */
export const GREATSWORD_STANCE_YAW = 0.9;
/** The wrist bends this far off square to the forearm; any more is taken up where the hilt sits in the fist. */
const WRIST_BEND = 0.7;
/** The edge of a trailing greatsword rides this far above the ground. */
const TRAIL_CLEARANCE = 0.07;
const PROFILE_BINS = 10;
const PROFILE_POINT = new THREE.Vector3();

/**
 * How far a held blade reaches toward its cutting edge (the model's +X) along its length: pairs of
 * [distance from the grip, reach], measured in the model's own frame before it joins the hand. A
 * trailing greatsword stands on that edge, so this is what has to clear the ground.
 */
export function bladeProfile(object, tipZ) {
  const profile = new Float32Array(PROFILE_BINS * 2);
  if (!(tipZ > 0)) return profile;
  object.updateMatrixWorld(true);
  object.traverse((o) => {
    const at = o.isMesh && o.geometry?.attributes?.position;
    if (!at) return;
    for (let i = 0; i < at.count; i++) {
      PROFILE_POINT.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld);
      if (PROFILE_POINT.z <= 0) continue;
      const bin = Math.min(PROFILE_BINS - 1, Math.floor((PROFILE_POINT.z / tipZ) * PROFILE_BINS));
      profile[bin * 2] = Math.max(profile[bin * 2], PROFILE_POINT.z);
      profile[bin * 2 + 1] = Math.max(profile[bin * 2 + 1], PROFILE_POINT.x);
    }
  });
  return profile;
}

/** The steepest fall, as the sine of the angle below level, that keeps the whole edge off the ground. */
function trailDrop(profile, tipZ, height) {
  const clears = (drop) => {
    const level = Math.sqrt(1 - drop * drop);
    if (!profile) return height - tipZ * drop >= TRAIL_CLEARANCE;
    for (let i = 0; i < profile.length; i += 2) {
      if (height - profile[i] * drop - profile[i + 1] * level < TRAIL_CLEARANCE) return false;
    }
    return true;
  };
  let low = 0.22;
  let high = 0.8;
  if (clears(high)) return high;
  for (let pass = 0; pass < 7; pass++) {
    const mid = (low + high) / 2;
    if (clears(mid)) low = mid;
    else high = mid;
  }
  return low;
}

const TRAIL_DIR = new THREE.Vector3();
const TRAIL_EDGE = new THREE.Vector3();
const TRAIL_FACE = new THREE.Vector3();
const TRAIL_BASIS = new THREE.Matrix4();
const TRAIL_GRIP = new THREE.Vector3();
const TRAIL_ARM = new THREE.Quaternion();
const TRAIL_WRIST = new THREE.Quaternion();
const TRAIL_SLOT = new THREE.Quaternion();
const DOWN = new THREE.Vector3(0, -1, 0);
const FIST_POINT = new THREE.Vector3();
const FIST_FOREARM = new THREE.Vector3();
const FIST_AXIS = new THREE.Vector3();
const FIST_SQUARE = new THREE.Vector3();
const FIST_WANT = new THREE.Vector3();
const FIST_BODY = new THREE.Quaternion();
const FIST_ELBOW = new THREE.Quaternion();
const FIST_TURN = new THREE.Quaternion();

/**
 * Turn the fist so the hilt runs through it. `axis` is the hilt in the torso's frame. The fist is free
 * to roll about the forearm, as a forearm does, and bends at the wrist up to WRIST_BEND.
 */
function turnFist(upper, elbow, socket, axis) {
  const wrist = socket.parent;
  upper.getWorldQuaternion(FIST_BODY).invert();
  elbow.getWorldQuaternion(FIST_ELBOW).premultiply(FIST_BODY);
  FIST_FOREARM.set(0, -1, 0).applyQuaternion(FIST_ELBOW);
  FIST_AXIS.set(0, 0, 1).applyQuaternion(FIST_ELBOW);
  // A closed fist grips the same either way round, so take the nearer turn.
  FIST_SQUARE.copy(axis).projectOnPlane(FIST_FOREARM);
  if (FIST_SQUARE.lengthSq() < 1e-6) FIST_SQUARE.copy(FIST_AXIS);
  FIST_SQUARE.normalize();
  const way = FIST_SQUARE.dot(FIST_AXIS) < 0 ? -1 : 1;
  FIST_SQUARE.multiplyScalar(way);
  const bend = clamp(Math.asin(clamp(axis.dot(FIST_FOREARM) * way, -1, 1)), -WRIST_BEND, WRIST_BEND);
  FIST_WANT.copy(FIST_SQUARE).multiplyScalar(Math.cos(bend)).addScaledVector(FIST_FOREARM, Math.sin(bend));
  FIST_TURN.setFromUnitVectors(FIST_AXIS, FIST_WANT);
  wrist.quaternion.copy(FIST_ELBOW).invert().multiply(FIST_TURN).multiply(FIST_ELBOW);
}

/** Bring a fist onto `point` of the hilt (torso frame) and close it round the hilt's axis. */
function seatFist(upper, arm, elbow, socket, point, axis, side) {
  // Turning the wrist moves the fist, so reach and turn until both hold.
  for (let pass = 0; pass < 3; pass++) {
    solveArm(arm, elbow, socket, FIST_POINT.copy(point).sub(arm.position), 1, side);
    turnFist(upper, elbow, socket, axis);
  }
  solveArm(arm, elbow, socket, FIST_POINT.copy(point).sub(arm.position), 1, side);
}

/**
 * Carry a drawn greatsword low at the sword-hand side: both fists on the hilt at the belt, the blade
 * angled down and back on its edge with the point just off the ground, as if its weight were dragging
 * behind the hunter. The sword hand holds nearer the guard with the elbow drawn back; the other hand
 * holds the pommel end. `tipZ` is the blade's length from the grip and `profile` its bladeProfile,
 * `hipHeight` the height of the torso's origin above the feet. `weight` eases the sword arm and the blade in from the keyed pose;
 * `supportWeight` is how firmly the second hand is on the hilt.
 */
export function trailGreatsword(model, gripZ, tipZ, profile, hipHeight, sway, weight, supportWeight) {
  if (weight < 0.005) return;
  const { armR, elbowR, hand, armL, elbowL, offhand, upper, heldSlot, torsoBounds } = model;
  const wristR = hand.parent;
  // The second grip lies toward the pommel. Arms are short, so both fists meet in front of the belt and
  // the hilt lies across it, pommel toward the far hip, as low as the two arms reach with elbows bent.
  const second = gripZ < 0 ? gripZ : -0.17;
  const front = torsoBounds.max.z + 0.09;
  SUPPORT_TARGET.set(-0.07, 0.2 + sway, front);
  limitReach(SUPPORT_TARGET, armL.position, (Math.abs(elbowL.position.y) + armGripOffset(offhand).length()) * 0.94);
  // Steep enough that the edge comes down to the ground, whatever the blade's length and curve.
  // The hilt's own fall from the second grip to the sword hand is small, so one pass settles it.
  let drop = 0.45;
  for (let pass = 0; pass < 2; pass++) drop = trailDrop(profile, tipZ, hipHeight + SUPPORT_TARGET.y + second * drop);
  const level = Math.sqrt(1 - drop * drop);
  // Across the belt and out past the hip. The torso is turned toward the sword (GREATSWORD_STANCE_YAW),
  // so in the hunter's own frame this runs back along the sword-hand side.
  TRAIL_DIR.set(0.97 * level, -drop, -0.24 * level).normalize();
  // The blade is broad across its own X; stand it on its cutting edge.
  TRAIL_EDGE.copy(DOWN).projectOnPlane(TRAIL_DIR).normalize();
  TRAIL_FACE.crossVectors(TRAIL_DIR, TRAIL_EDGE);
  SHAFT_ROT.setFromRotationMatrix(TRAIL_BASIS.makeBasis(TRAIL_EDGE, TRAIL_FACE, TRAIL_DIR));
  GRIP_TARGET.copy(SUPPORT_TARGET).addScaledVector(TRAIL_DIR, -second);
  GUIDE_POINT.copy(GRIP_TARGET);
  limitReach(GUIDE_POINT, armR.position, (Math.abs(elbowR.position.y) + armGripOffset(hand).length()) * 0.94);
  GUIDE_POINT.z = Math.max(GUIDE_POINT.z, torsoBounds.max.z + 0.05);
  GRIP_TARGET.copy(GUIDE_POINT);

  // Remember the keyed pose, solve the carry in full, then ease between them.
  TRAIL_ARM.copy(armR.quaternion);
  TRAIL_WRIST.copy(wristR.quaternion);
  TRAIL_SLOT.copy(heldSlot.quaternion);
  const elbowFrom = elbowR.rotation.x;
  seatFist(upper, armR, elbowR, hand, GRIP_TARGET, TRAIL_DIR, 1);
  mountWeaponRotation(upper, hand, heldSlot);
  if (weight < 0.995) {
    armR.quaternion.copy(TRAIL_ARM.slerp(armR.quaternion, weight));
    wristR.quaternion.copy(TRAIL_WRIST.slerp(wristR.quaternion, weight));
    elbowR.rotation.x = lerp(elbowFrom, elbowR.rotation.x, weight);
    heldSlot.quaternion.copy(TRAIL_SLOT.slerp(heldSlot.quaternion, weight));
  }
  if (supportWeight < 0.01) return;
  // The second hand follows the hilt wherever the sword arm has it.
  heldSlot.updateWorldMatrix(true, false);
  heldSlot.localToWorld(TRAIL_GRIP.set(0, 0, second));
  upper.worldToLocal(TRAIL_GRIP);
  TRAIL_DIR.set(0, 0, 1).applyQuaternion(heldSlot.getWorldQuaternion(TRAIL_SLOT))
    .applyQuaternion(upper.getWorldQuaternion(BODY_ROT).invert());
  if (supportWeight > 0.99) seatFist(upper, armL, elbowL, offhand, TRAIL_GRIP, TRAIL_DIR, -1);
  else solveArm(armL, elbowL, offhand, TRAIL_GRIP.sub(armL.position), supportWeight, -1);
}

const CARRY_SHAFT = new THREE.Vector3();
const CARRY_BLADE = new THREE.Vector3();
const CARRY_SIDE = new THREE.Vector3();
const CARRY_BASIS = new THREE.Matrix4();
const FORWARD = new THREE.Vector3(0, 0, 1);

/** Where the fist closes on a carried scythe's haft, as a share of the haft's length from its foot. */
export const SCYTHE_CARRY_GRIP = 0.42;

/**
 * Carry a scythe in the weapon hand alone, as one is carried walking out to a field: the arm low at the
 * weapon-hand side, the fist round the middle of the haft (the player slides the scythe through the hand,
 * SCYTHE_CARRY_GRIP), the haft running forward and a little down past the hip, and the blade at the front
 * hanging toward the ground (the model's blade runs along its -X). The other hand is free; it joins the haft
 * for a swing. `weight` eases the carry in from the keyed pose after a draw or a swing.
 */
export function carryScythe(model, sway, weight) {
  if (weight < 0.005) return;
  const { armR, elbowR, hand, upper, heldSlot, torsoBounds } = model;
  const wristR = hand.parent;
  CARRY_SHAFT.set(0.1, -0.15, 0.98).normalize();
  // Blade down, square to the haft.
  CARRY_BLADE.copy(DOWN).addScaledVector(CARRY_SHAFT, -DOWN.dot(CARRY_SHAFT)).normalize();
  CARRY_SIDE.copy(CARRY_BLADE).negate();
  SHAFT_ROT.setFromRotationMatrix(CARRY_BASIS.makeBasis(CARRY_SIDE, TRAIL_FACE.crossVectors(CARRY_SHAFT, CARRY_SIDE), CARRY_SHAFT));
  GRIP_TARGET.set(Math.max(0.27, torsoBounds.max.x + 0.11), 0.07 + sway, torsoBounds.max.z - 0.02);
  limitReach(GRIP_TARGET, armR.position, (Math.abs(elbowR.position.y) + armGripOffset(hand).length()) * 0.96);
  TRAIL_ARM.copy(armR.quaternion);
  TRAIL_WRIST.copy(wristR.quaternion);
  TRAIL_SLOT.copy(heldSlot.quaternion);
  const elbowFrom = elbowR.rotation.x;
  seatFist(upper, armR, elbowR, hand, GRIP_TARGET, CARRY_SHAFT, 1);
  mountWeaponRotation(upper, hand, heldSlot);
  if (weight < 0.995) {
    armR.quaternion.copy(TRAIL_ARM.slerp(armR.quaternion, weight));
    wristR.quaternion.copy(TRAIL_WRIST.slerp(wristR.quaternion, weight));
    elbowR.rotation.x = lerp(elbowFrom, elbowR.rotation.x, weight);
    heldSlot.quaternion.copy(TRAIL_SLOT.slerp(heldSlot.quaternion, weight));
  }
}

/** How far the front limb of a carried bow dips below level (radians), short of a long bow's tip reaching the ground. */
export const BOW_CARRY_DIP = 0.3;
/** A carried bow's front tip stays this far above the ground. */
const BOW_TIP_CLEAR = 0.2;

/**
 * How far to dip the front limb of a carried bow: BOW_CARRY_DIP, or less when a bow reaching `limb` from the
 * grip, held `gripHeight` above the ground, would put its tip nearer the ground than BOW_TIP_CLEAR.
 */
export function bowCarryDip(limb, gripHeight) {
  if (!(limb > 0) || !(gripHeight > 0)) return BOW_CARRY_DIP;
  const room = (gripHeight - BOW_TIP_CLEAR) / limb;
  return room >= 1 ? BOW_CARRY_DIP : Math.min(BOW_CARRY_DIP, Math.asin(Math.max(0, room)));
}

/**
 * Carry a bow at rest the way an archer walks with one: in the bow hand alone, the arm hanging at that side
 * with a soft elbow, the fist closed round the riser and the limbs running fore and aft (the model's +Y, the
 * upper limb, in front), the front of the bow (its +Z, where an arrow flies) turned toward the ground so the
 * string rides on top, and the front limb dipping `dip` below level. The other hand is free; for a shot or a
 * skill the bow comes back up onto the line. `swing` carries the fist forward and back with the stride.
 * `weight` eases the carry in from the keyed pose after a shot and out again as the bow comes up.
 */
export function carryBow(model, dip, swing, weight) {
  if (weight < 0.005) return;
  const { armR, elbowR, hand, upper, heldSlot, torsoBounds } = model;
  const wristR = hand.parent;
  // The riser runs through the fist along the limbs, the front limb dipping toward the ground.
  CARRY_SHAFT.set(0.03, -Math.sin(dip), Math.cos(dip)).normalize();
  // The bow faces the ground, square to the limbs: the string is on top.
  CARRY_BLADE.copy(DOWN).addScaledVector(CARRY_SHAFT, -DOWN.dot(CARRY_SHAFT)).normalize();
  CARRY_SIDE.crossVectors(CARRY_SHAFT, CARRY_BLADE);
  SHAFT_ROT.setFromRotationMatrix(CARRY_BASIS.makeBasis(CARRY_SIDE, CARRY_SHAFT, CARRY_BLADE));
  // The arm hangs almost straight, the fist just off the hip and a little forward of the shoulder.
  const reach = Math.abs(elbowR.position.y) + armGripOffset(hand).length();
  GRIP_TARGET.set(Math.max(armR.position.x + 0.03, torsoBounds.max.x + 0.08), armR.position.y - reach * 0.9, armR.position.z + 0.07 + swing);
  limitReach(GRIP_TARGET, armR.position, reach * 0.96);
  TRAIL_ARM.copy(armR.quaternion);
  TRAIL_WRIST.copy(wristR.quaternion);
  TRAIL_SLOT.copy(heldSlot.quaternion);
  const elbowFrom = elbowR.rotation.x;
  seatFist(upper, armR, elbowR, hand, GRIP_TARGET, CARRY_SHAFT, 1);
  mountWeaponRotation(upper, hand, heldSlot);
  if (weight < 0.995) {
    armR.quaternion.copy(TRAIL_ARM.slerp(armR.quaternion, weight));
    wristR.quaternion.copy(TRAIL_WRIST.slerp(wristR.quaternion, weight));
    elbowR.rotation.x = lerp(elbowFrom, elbowR.rotation.x, weight);
    heldSlot.quaternion.copy(TRAIL_SLOT.slerp(heldSlot.quaternion, weight));
  }
}

/** Where the fist closes on a carried two-handed axe's haft, as a share of the haft's length from its foot. */
export const AXE_CARRY_GRIP = 0.45;

/**
 * Carry a two-handed axe in the weapon hand alone, as the scythe is carried: the arm low at the weapon-hand
 * side, the fist about halfway down the haft (the player slides the axe through the hand, AXE_CARRY_GRIP),
 * the haft running forward and a little down past the hip with the head in front, and the blade standing
 * upright (`roll` turns a head that spreads along the model's X instead of its Y onto its edge). The other hand is free; it joins the haft for a swing.
 * `weight` eases the carry in from the keyed pose after a draw or a swing.
 */
export function carryAxe(model, roll, sway, weight) {
  if (weight < 0.005) return;
  const { armR, elbowR, hand, upper, heldSlot, torsoBounds } = model;
  const wristR = hand.parent;
  CARRY_SHAFT.set(0.1, -0.12, 0.98).normalize();
  CARRY_SIDE.set(1, 0, 0).projectOnPlane(CARRY_SHAFT).normalize();
  SHAFT_ROT.setFromRotationMatrix(CARRY_BASIS.makeBasis(CARRY_SIDE, TRAIL_FACE.crossVectors(CARRY_SHAFT, CARRY_SIDE), CARRY_SHAFT))
    .multiply(HAND_ROT.setFromAxisAngle(LOCAL_FORWARD, roll));
  GRIP_TARGET.set(Math.max(0.27, torsoBounds.max.x + 0.11), 0.07 + sway, torsoBounds.max.z - 0.02);
  limitReach(GRIP_TARGET, armR.position, (Math.abs(elbowR.position.y) + armGripOffset(hand).length()) * 0.96);
  TRAIL_ARM.copy(armR.quaternion);
  TRAIL_WRIST.copy(wristR.quaternion);
  TRAIL_SLOT.copy(heldSlot.quaternion);
  const elbowFrom = elbowR.rotation.x;
  seatFist(upper, armR, elbowR, hand, GRIP_TARGET, CARRY_SHAFT, 1);
  mountWeaponRotation(upper, hand, heldSlot);
  if (weight < 0.995) {
    armR.quaternion.copy(TRAIL_ARM.slerp(armR.quaternion, weight));
    wristR.quaternion.copy(TRAIL_WRIST.slerp(wristR.quaternion, weight));
    elbowR.rotation.x = lerp(elbowFrom, elbowR.rotation.x, weight);
    heldSlot.quaternion.copy(TRAIL_SLOT.slerp(heldSlot.quaternion, weight));
  }
}

/**
 * Where along a staff the staff hand holds it, as a share of the length from its foot: near the middle while
 * it is carried, lower down (the head well clear of the hands) while a spell is worked through it.
 */
export const STAFF_CARRY_GRIP = 0.47;
export const STAFF_CAST_GRIP = 0.3;
const STAFF_SIDE = new THREE.Vector3(1, 0, 0);
const STAFF_FACE = new THREE.Vector3();

/**
 * Carry a staff in one hand by the middle of its shaft (STAFF_CARRY_GRIP, slid there in player.js): the fist at
 * the staff-hand hip, the head forward and up at about shoulder height, the foot trailing low behind clear of the
 * ground. The other hand is free. `weight` eases it in from the keyed pose.
 */
export function carryStaff(model, roll, sway, weight) {
  if (weight < 0.005) return;
  const { armR, elbowR, hand, upper, heldSlot, torsoBounds } = model;
  const wristR = hand.parent;
  CARRY_SHAFT.set(0.07, 0.56 + sway, 0.82).normalize();
  CARRY_SIDE.copy(STAFF_SIDE).projectOnPlane(CARRY_SHAFT).normalize();
  SHAFT_ROT.setFromRotationMatrix(CARRY_BASIS.makeBasis(CARRY_SIDE, STAFF_FACE.crossVectors(CARRY_SHAFT, CARRY_SIDE), CARRY_SHAFT))
    .multiply(HAND_ROT.setFromAxisAngle(LOCAL_FORWARD, roll));
  GRIP_TARGET.set(Math.max(0.29, torsoBounds.max.x + 0.11), 0.1 + sway, torsoBounds.max.z - 0.02);
  limitReach(GRIP_TARGET, armR.position, (Math.abs(elbowR.position.y) + armGripOffset(hand).length()) * 0.96);
  TRAIL_ARM.copy(armR.quaternion);
  TRAIL_WRIST.copy(wristR.quaternion);
  TRAIL_SLOT.copy(heldSlot.quaternion);
  const elbowFrom = elbowR.rotation.x;
  seatFist(upper, armR, elbowR, hand, GRIP_TARGET, CARRY_SHAFT, 1);
  mountWeaponRotation(upper, hand, heldSlot);
  if (weight < 0.995) {
    armR.quaternion.copy(TRAIL_ARM.slerp(armR.quaternion, weight));
    wristR.quaternion.copy(TRAIL_WRIST.slerp(wristR.quaternion, weight));
    elbowR.rotation.x = lerp(elbowFrom, elbowR.rotation.x, weight);
    heldSlot.quaternion.copy(TRAIL_SLOT.slerp(heldSlot.quaternion, weight));
  }
}

export const SUPPORT_FAMILIES = new Set(['heavy', 'spear', 'scythe', 'crossbow', 'staff']);

/** Measure support along the model's +z shaft in its unposed frame. */
export function supportGripZ(family, bounds) {
  if (family === 'spear') return SPEAR_GRIP;
  if (family === 'scythe' || family === 'crossbow') return 0.42;
  if (family === 'staff') return 0.36;
  return bounds.min.z < -0.15 ? Math.max(-0.2, bounds.min.z + 0.09) : 0.19;
}

const LEAD_POINT = new THREE.Vector3();
const GUIDE_POINT = new THREE.Vector3();
const GRIP_DELTA = new THREE.Vector3();
const GRIP_CORRECTION = new THREE.Vector3();
const ORIGINAL_SHAFT = new THREE.Vector3();
const FINAL_SHAFT = new THREE.Vector3();

function clearTorso(point, bounds, side) {
  const front = bounds.max.z + 0.05;
  const left = bounds.min.x - 0.05;
  const right = bounds.max.x + 0.05;
  if (point.z >= front || point.x <= left || point.x >= right ||
      point.y > bounds.max.y + 0.045 || point.y < bounds.min.y - 0.045) return false;
  const outside = side > 0 ? right : left;
  // Behind the front plate, route the grip around its nearest legitimate edge.
  if (side * point.x > 0.22 && Math.abs(outside - point.x) < front - point.z) point.x = outside;
  else point.z = front;
  return true;
}

function limitReach(point, shoulder, reach) {
  GRIP_CORRECTION.copy(point).sub(shoulder);
  if (GRIP_CORRECTION.lengthSq() > reach * reach) {
    point.copy(shoulder).add(GRIP_CORRECTION.setLength(reach));
  }
}

/** Preserve the keyed swing unless a grip would visibly enter the chest. */
export function clearAttackGrip(model, gripZ, twoHanded) {
  const { armR, armL, elbowR, elbowL, hand, offhand, heldSlot, upper, torsoBounds } = model;
  const length = Math.abs(gripZ);
  upper.worldToLocal(hand.getWorldPosition(LEAD_POINT));
  heldSlot.getWorldQuaternion(SHAFT_ROT);
  if (twoHanded) {
    heldSlot.localToWorld(GUIDE_POINT.set(0, 0, gripZ));
    upper.worldToLocal(GUIDE_POINT);
    ORIGINAL_SHAFT.copy(GUIDE_POINT).sub(LEAD_POINT).normalize();
  }
  const movedLead = clearTorso(LEAD_POINT, torsoBounds, 1);
  const movedGuide = twoHanded && clearTorso(GUIDE_POINT, torsoBounds, -1);
  if (!movedLead && !movedGuide) return;

  const rightReach = (Math.abs(elbowR.position.y) + armGripOffset(hand).length()) * 0.99;
  const leftReach = (Math.abs(elbowL.position.y) + armGripOffset(offhand).length()) * 0.99;
  // Project onto both arms' reach and the fixed distance between the grips.
  for (let pass = 0; pass < 18; pass++) {
    limitReach(LEAD_POINT, armR.position, rightReach);
    clearTorso(LEAD_POINT, torsoBounds, 1);
    if (!twoHanded) continue;
    limitReach(GUIDE_POINT, armL.position, leftReach);
    clearTorso(GUIDE_POINT, torsoBounds, -1);
    GRIP_DELTA.copy(GUIDE_POINT).sub(LEAD_POINT);
    const gap = GRIP_DELTA.length();
    if (gap < 1e-5) break;
    GRIP_DELTA.multiplyScalar((gap - length) / (2 * gap));
    LEAD_POINT.add(GRIP_DELTA);
    GUIDE_POINT.sub(GRIP_DELTA);
  }
  if (twoHanded) {
    FINAL_SHAFT.copy(GUIDE_POINT).sub(LEAD_POINT).normalize();
    upper.getWorldQuaternion(BODY_ROT);
    ORIGINAL_SHAFT.applyQuaternion(BODY_ROT);
    FINAL_SHAFT.applyQuaternion(BODY_ROT);
    SHAFT_ROT.premultiply(ARM_TWIST.setFromUnitVectors(ORIGINAL_SHAFT, FINAL_SHAFT));
  }
  GRIP_TARGET.copy(LEAD_POINT).sub(armR.position);
  solveArm(armR, elbowR, hand, GRIP_TARGET, 1, 1);
  heldSlot.quaternion.copy(hand.getWorldQuaternion(HAND_ROT).invert().multiply(SHAFT_ROT));
}

const CARRY_TARGET = new THREE.Vector3();
const CARRY_ROT = new THREE.Quaternion();
const CARRY_HAND = new THREE.Quaternion();

/**
 * Take the weapon hand to the scabbard or the back carry, turning the weapon
 * to lie as it does when stowed. A twin blade takes the other hand with it.
 * A stowed hip weapon rides forward with the hand and slides home as it lets go.
 */
export function reachCarried(model, grip, weight) {
  if (!grip) return;
  const { armR, elbowR, hand, armL, elbowL, offhand, upper, heldSlot } = model;
  const w = Math.max(0, Math.min(1, weight));
  const [stowed, twin] = grip.slot.children;
  if (stowed && grip.meet) stowed.position.copy(grip.pos).addScaledVector(grip.meet, w * w);
  if (twin && grip.twinMeet) twin.position.copy(grip.twin).addScaledVector(grip.twinMeet, w * w);
  if (w < 0.005) return;
  grip.slot.updateWorldMatrix(true, false);
  upper.updateWorldMatrix(true, false);
  CARRY_TARGET.copy(grip.pos);
  if (grip.meet) CARRY_TARGET.add(grip.meet);
  grip.slot.localToWorld(CARRY_TARGET);
  upper.worldToLocal(CARRY_TARGET).sub(armR.position);
  solveArm(armR, elbowR, hand, CARRY_TARGET, w, 1);
  armR.updateMatrixWorld(true);
  grip.slot.getWorldQuaternion(CARRY_ROT).multiply(grip.quat);
  heldSlot.quaternion.slerp(hand.getWorldQuaternion(CARRY_HAND).invert().multiply(CARRY_ROT), w);
  if (grip.twin) {
    CARRY_TARGET.copy(grip.twin);
    if (grip.twinMeet) CARRY_TARGET.add(grip.twinMeet);
    grip.slot.localToWorld(CARRY_TARGET);
    upper.worldToLocal(CARRY_TARGET).sub(armL.position);
    solveArm(armL, elbowL, offhand, CARRY_TARGET, w, -1);
  }
}

/** Leave a stowed weapon exactly at rest once the hand is away. */
export function settleCarried(grip) {
  if (!grip) return;
  const [stowed, twin] = grip.slot.children;
  if (stowed) stowed.position.copy(grip.pos);
  if (twin && grip.twin) twin.position.copy(grip.twin);
}

/**
 * The moment of letting go: the weapon is seated where the hands actually
 * hold it, however far the reach got, and slides home from there.
 */
export function seatCarried(model, grip) {
  const { heldSlot, offhand } = model;
  grip.slot.updateWorldMatrix(true, false);
  heldSlot.updateWorldMatrix(true, false);
  grip.meet = grip.slot.worldToLocal(heldSlot.getWorldPosition(new THREE.Vector3())).sub(grip.pos);
  if (grip.twin) {
    offhand.updateWorldMatrix(true, false);
    grip.twinMeet = grip.slot.worldToLocal(offhand.getWorldPosition(new THREE.Vector3())).sub(grip.twin);
  }
}

const PULL_GRIP = new THREE.Vector3();
const PULL_TARGET = new THREE.Vector3();
const PULL_ROT = new THREE.Quaternion();
const PULL_HAND = new THREE.Quaternion();

/**
 * Bring a long weapon's second grip within `reachFraction` of the left arm's length, keeping the strike's
 * direction: the lead hand gives way toward the left shoulder by `weight` of the gap. A fraction short of 1
 * leaves the support elbow bent; it reaches straight only when the caller allows the full length.
 */
export function pullLeadGrip(model, gripZ, weight, reachFraction = 0.99) {
  const { armR, elbowR, hand, armL, elbowL, offhand, upper, heldSlot } = model;
  const reach = (Math.abs(elbowL.position.y) + armGripOffset(offhand).length()) * reachFraction;
  heldSlot.getWorldQuaternion(PULL_ROT);
  for (let i = 0; i < 3; i++) {
    heldSlot.localToWorld(PULL_GRIP.set(0, 0, gripZ));
    upper.worldToLocal(PULL_GRIP).sub(armL.position);
    const distance = PULL_GRIP.length();
    if (distance <= reach) break;
    const correction = PULL_GRIP.multiplyScalar((reach - distance) / distance);
    upper.worldToLocal(hand.getWorldPosition(PULL_TARGET)).sub(armR.position).addScaledVector(correction, weight);
    solveArm(armR, elbowR, hand, PULL_TARGET, 1, 1);
    heldSlot.quaternion.copy(hand.getWorldQuaternion(PULL_HAND).invert().multiply(PULL_ROT));
    heldSlot.updateWorldMatrix(true, false);
  }
}
