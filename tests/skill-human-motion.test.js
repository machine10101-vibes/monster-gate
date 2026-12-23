import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { SKILLS } from '../src/data/skills.js';
import { Player } from '../src/entities/player.js';
import { footBox } from '../src/entities/hunterFeet.js';
import { castBeat, performPose, samplePose, skillPose, SKILL_POSES } from '../src/entities/skillPoses.js';
import { GEAR } from '../src/data/catalog.js';

const DT = 1 / 60;
const noop = new Proxy({}, { get: () => () => {} });
/** Each class with every kind of weapon its skills are posed for. */
const HANDS = { warrior: ['ironsword', 'irongreatsword', 'yetikingaxe'], paladin: ['irononehammer', 'ironhammer'], ranger: ['darkbow', 'darkcrossbow'], mage: ['darkwand', 'darkstaff'], rogue: ['irondagger'] };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function hunter(classId, held) {
  const p = new Player({ scene: new THREE.Scene(), monsters: [], time: 0, fx: noop, audio: noop, gather: { train() {} }, progress: { classId, data: {} } });
  p.pos.set(0, 0, 0);
  p.setLook({});
  p.setArmor({});
  p.setSheath(held);
  p.setHeld(held);
  p.drawWeapon();
  p.item = GEAR.find((g) => g.item?.held === held).item;
  for (let i = 0; i < 60; i++) tick(p);
  return p;
}

function tick(p) {
  p.game.time += DT;
  p.stateT += DT;
  if (p.castT > 0) p.castT = Math.max(0, p.castT - DT);
  p.stride(DT);
  p.tickStow(DT);
  p.pose(DT);
  p.syncObj();
  p.obj.updateMatrixWorld(true);
}

function cast(p, id, each) {
  p.setState('idle');
  for (let i = 0; i < 40; i++) tick(p);
  p.castSkillId = id;
  p.playCast('cast', 0.34);
  p.castSkillId = null;
  while (p.castT > 0) {
    const t = p.castDur - p.castT;
    tick(p);
    if (p.castT > 0) each(t + DT);
  }
}

const casts = (classId) => Object.values(SKILLS).filter((s) => s.classId === classId && s.kind !== 'passive');
const variants = () => Object.entries(SKILL_POSES).flatMap(([id, p]) => [[id, p], ...['heavy', 'staff', 'crossbow'].filter((k) => p[k]).map((k) => [`${id} ${k}`, p[k]])]).filter(([, p]) => !p.cycle);

test('every skill a class can cast is played by its own body timeline, with each weapon', () => {
  for (const [classId, weapons] of Object.entries(HANDS)) for (const held of weapons) {
    const heldKind = hunter(classId, held).heldKind;
    for (const s of casts(classId)) assert.ok(skillPose(s.id, heldKind), `${s.id} with ${held}`);
  }
});

test('a cast runs hips, chest, arm in turn and meets its authored pose on every key', () => {
  for (const [name, pose] of variants()) {
    for (const [u, keyed] of pose.keys) {
      const a = samplePose(pose, u).v;
      const b = performPose(pose, u).v;
      for (const n of Object.keys(keyed)) if (typeof keyed[n] === 'number') assert.ok(Math.abs(a[n] - b[n]) < 1e-6, `${name} ${n} on the key at ${u}`);
    }
  }
  // Half way through the wind of a blow the hips are further round than the chest, and the chest than the arm.
  const pose = SKILL_POSES.crusader;
  const [from, to] = [pose.keys[0], pose.keys[1]];
  const share = (n, v) => (v - from[1][n]) / (to[1][n] - from[1][n]);
  const v = performPose(pose, to[0] / 2).v;
  assert.ok(share('yaw', v.py) > share('yaw', v.yaw) + 0.03, 'hips lead the chest');
  assert.ok(share('yaw', v.yaw) > share('armR', v.armR) + 0.03, 'chest leads the arm');
});

test('no cast hops higher or whirls faster than a person can', () => {
  for (const [name, pose] of variants()) {
    let last = null;
    let high = 0;
    for (let t = 0; t <= pose.dur; t += DT) {
      const { v } = performPose(pose, t / pose.dur);
      high = Math.max(high, v.hop || 0);
      if (last != null) assert.ok(Math.abs(v.spin || 0) - Math.abs(last) < 0.55, `${name} turns ${((v.spin - last) / DT / Math.PI / 2).toFixed(1)} times a second`);
      last = v.spin || 0;
    }
    // Only Divine Ascension is lifted by its light, and hangs there.
    assert.ok(high <= (pose.floats ? 0.46 : 0.25), `${name} hops ${high.toFixed(2)}`);
  }
});

test('the leaping skills are flown, and their blow lands with the feet', () => {
  for (const id of ['leap', 'worldsplitter', 'charge', 'disengage']) {
    const pose = SKILL_POSES[id];
    assert.equal(castBeat(pose), pose.land, id);
    for (const k of ['heavy', 'crossbow']) if (pose[k]) assert.equal(pose[k].land, pose.land, `${id} ${k}`);
    assert.ok(pose.land < pose.dur, `${id} has a landing after the flight`);
  }
  for (const id of ['leap', 'worldsplitter']) {
    const pose = SKILL_POSES[id];
    const up = samplePose(pose, (pose.land / pose.dur) * 0.6).v;
    const down = samplePose(pose, pose.land / pose.dur).v;
    assert.ok(up.armR < -2.3 && down.armR > -1.2 && down.crouch > 0.2, `${id} comes down with the weapon and gives at the knees`);
  }
});

for (const [classId, weapons] of Object.entries(HANDS)) {
  test(`${classId} casts: feet hold the floor, eyes stay on the foe, the weapon stays in front and above ground`, () => {
    const at = new THREE.Vector3();
    const q = new THREE.Quaternion();
    for (const held of weapons) {
      const p = hunter(classId, held);
      const m = p.model;
      const base = p.lowestSole();
      for (const s of casts(classId)) {
        const name = `${s.id} with ${held}`;
        const heavyBlow = ['earthquake', 'worldsplitter', 'execute', 'judgment', 'lightbringer', 'consecration'].includes(s.id);
        const pose = skillPose(s.id, p.heldKind);
        let last = null;
        let drag = 0;
        cast(p, s.id, (t) => {
          assert.ok(p.lowestSole() - base > -0.012, `${name}: sole ${(p.lowestSole() - base).toFixed(3)} under the floor`);
          const spin = p.pivot.rotation.y;
          m.head.getWorldQuaternion(q);
          at.set(0, 0, 1).applyQuaternion(q);
          assert.ok(Math.abs(wrap(Math.atan2(at.x, at.z) - p.yaw - spin)) < 0.62, `${name}: looks away from the foe at ${t.toFixed(2)}`);
          const feet = p.steps.feet.map((f, i) => {
            const box = footBox(m, i ? 1 : -1);
            return { down: f.y < 0.015 && f.u >= 1, at: new THREE.Vector3(0, box.y0, (box.z0 + box.z1) / 2).applyMatrix4((i ? m.ankleR : m.ankleL).matrixWorld) };
          });
          if (last) feet.forEach((f, i) => { if (f.down && last[i].down) drag += Math.hypot(f.at.x - last[i].at.x, f.at.z - last[i].at.z); });
          last = feet;
          // Driven into the ground, the weapon lies out in front until it is heaved up: never flips round behind.
          if (heavyBlow && t > castBeat(pose) + 0.05 && t < pose.dur * 0.62) {
            at.set(0, 0, 1).transformDirection(m.heldSlot.matrixWorld);
            assert.ok(at.z > 0.35, `${name}: weapon points ${at.z.toFixed(2)} along the line of fire at ${t.toFixed(2)}`);
          }
        });
        assert.ok(drag < 1.1, `${name}: planted feet slid ${drag.toFixed(2)}`);
      }
    }
  });
}
