import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { JOINT_TYPES, kneeLift, poseJoints } from '../src/entities/limbJoints.js';
import { serverAnimState } from '../src/entities/serverAnim.js';

const built = new Map();
const model = (type) => built.get(type) || built.set(type, MONSTER_BUILDERS[type]()).get(type);
const pitch = (o, root) => (o && o !== root ? o.rotation.x + pitch(o.parent, root) : 0);
const run = (m, secs = 1) => {
  let y = 0;
  for (let i = 0; i < secs * 60; i++) y = poseJoints(m, 1 / 60, 0);
  return y;
};

/** The lowest point of either foot, before the body is moved to meet the ground. */
const lowest = (mod) => {
  const v = new THREE.Vector3();
  let y = Infinity;
  mod.root.updateMatrixWorld(true);
  for (const L of mod.joints.legs) {
    L.foot.traverse((o) => {
      const at = o.isMesh && o.geometry.attributes.position;
      for (let i = 0; at && i < at.count; i++) y = Math.min(y, v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld).y);
    });
  }
  return y;
};
const heightOf = (mod) => new THREE.Box3().setFromObject(mod.root).max.y;

test('every monster on a jointed rig has a foot on each leg', () => {
  for (const type of JOINT_TYPES) {
    const m = model(type);
    const legs = m.parts.kneeL ? 2 : m.parts.legs.length;
    assert.equal(m.joints.legs.length, legs, `${type} feet`);
    for (const L of m.joints.legs) assert.ok(L.foot.children.length, `${type} has an empty foot`);
  }
});

test('a cut limb keeps its outline: nothing is lost at the wrist or the ankle', () => {
  // The models build() returns are cut already, so the outline is checked against the sculpt's own size.
  for (const [type, height] of [['corsair', 1.71], ['orcscout', 1.9]]) {
    const m = model(type);
    const box = new THREE.Box3().setFromObject(m.root, true);
    assert.ok(Math.abs(box.min.y) < 0.07, `${type} stands on the ground: ${box.min.y}`);
    assert.ok(box.max.y > height * 0.8, `${type} is whole`);
  }
});

test('the planted foot lies flat however the leg is bent, and the body rides on it', () => {
  for (const type of ['darkdwarfwarrior', 'corsair', 'demonknight', 'snowyeti', 'cyclopsking']) {
    const mod = MONSTER_BUILDERS[type]();
    const p = mod.parts;
    p.legL.rotation.x = -0.4;
    p.kneeL.rotation.x = 0.1;
    p.legR.rotation.x = 0.4;
    p.kneeR.rotation.x = 0.7;
    const y = run({ model: mod, state: 'chase' });
    const [front, back] = mod.joints.legs;
    assert.ok(Math.abs(pitch(front.foot, mod.root)) < 0.3, `${type} front foot ${pitch(front.foot, mod.root)}`);
    assert.ok(pitch(back.foot, mod.root) > 0.1, `${type} back foot leaves the ground off its toes`);
    const off = lowest(mod) + y;
    assert.ok(Math.abs(off) < heightOf(mod) * 0.035, `${type} touches the ground with its lower foot: ${off}`);
  }
});

test('a free hand hangs toward the ground as the forearm comes forward', () => {
  const mod = MONSTER_BUILDERS.darkdwarfwarrior();
  mod.parts.elbowL.rotation.x = -0.8;
  mod.parts.armL.rotation.x = 0;
  run({ model: mod, state: 'idle' });
  const hand = mod.joints.hands.find((h) => !h.grip);
  assert.ok(hand.g.rotation.x > 0.3, `hand ${hand.g.rotation.x}`);
});

test("the yetis' claws hang below the hand instead of standing out in front of it", () => {
  for (const type of ['snowyeti', 'yetiking']) {
    const mod = model(type);
    const wrist = mod.parts.wristL;
    const box = new THREE.Box3();
    wrist.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.computeBoundingBox();
      box.union(o.geometry.boundingBox);
    });
    assert.ok(-box.min.y > box.max.z * 1.8, `${type}: down ${-box.min.y}, forward ${box.max.z}`);
  }
});

test('the knee folds while the leg swings through, not while it bears weight', () => {
  // The thigh swings back as sin(c): from a quarter turn (behind) to three quarters (ahead) the foot is in the air.
  assert.ok(kneeLift(Math.PI * 0.75) > 0.9);
  assert.equal(kneeLift(Math.PI * 1.5), 0);
  assert.equal(kneeLift(0), 0);
});

test('World 1 plays the strike of a Snow Yeti', () => {
  assert.equal(serverAnimState('snowyeti', 'windup'), 'rakewind');
  assert.equal(serverAnimState('snowyeti', 'attack'), 'rake1');
});
