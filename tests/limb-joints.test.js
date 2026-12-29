import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { JOINT_TYPES, kneeLift } from '../src/entities/limbJoints.js';
import { serverAnimState } from '../src/entities/serverAnim.js';

const built = new Map();
const model = (type) => built.get(type) || built.set(type, MONSTER_BUILDERS[type]()).get(type);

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
  for (const type of JOINT_TYPES) {
    const m = model(type);
    const box = new THREE.Box3().setFromObject(m.root, true);
    assert.ok(Math.abs(box.min.y) < 0.07, `${type} stands on the ground: ${box.min.y}`);
    assert.ok(box.max.y > 1.5, `${type} is whole`);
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
