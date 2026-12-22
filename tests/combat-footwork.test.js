import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Player } from '../src/entities/player.js';
import { RemoteHunter } from '../src/entities/remote.js';
import { gait, steerLegs } from '../src/entities/hunterGait.js';

const DT = 1 / 60;
const noop = new Proxy({}, { get: () => () => {} });
const world = (classId) => ({ scene: new THREE.Scene(), monsters: [], time: 0, fx: noop, audio: noop, gather: { train() {} }, progress: { classId, data: {} } });
const item = (held, style) => ({ id: held, held, kind: 'ranged', style, dur: 0.6, stam: 0 });

function armed(held, classId = 'mage') {
  const p = new Player(world(classId));
  p.setLook({});
  p.setArmor({});
  p.setSheath(held);
  p.setHeld(held);
  p.drawWeapon();
  for (let i = 0; i < 60; i++) tick(p);
  return p;
}

/** One frame of the hunter, travelling at vx, vz in the world while facing +z. */
function tick(p, vx = 0, vz = 0) {
  p.game.time += DT;
  p.speed = Math.hypot(vx, vz);
  p.pos.x += vx * DT;
  p.pos.z += vz * DT;
  p.castT = Math.max(0, p.castT - DT);
  p.stateT += DT;
  if (p.state !== 'idle' && p.stateT >= p.stateDur) p.setState('idle');
  p.stride(DT);
  p.tickStow(DT);
  p.pose(DT);
  p.syncObj();
  p.obj.updateMatrixWorld(true);
}

test('the legs work the way the hunter travels, not the way they face', () => {
  const swing = (ahead, across, key) => {
    let lo = 9;
    let hi = -9;
    for (let c = 0; c < 6.3; c += 0.1) {
      const v = gait(c, 0.9, {}, ahead, across)[key];
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    return hi - lo;
  };
  assert.equal(swing(1, 0, 'legLz'), 0, 'walking ahead keeps the feet in line');
  assert.ok(swing(0, 1, 'legLz') > 0.7, 'a sidestep reaches out to the side');
  assert.ok(swing(-1, 0, 'legL') > 0.9, 'backing off takes full steps');
  // Planted, the foot passes back under a hunter going forward and forward under one backing off.
  const planted = (ahead) => gait(2.5 * Math.PI / 2 + 0.5, 0.9, {}, ahead).legL - gait(2.5 * Math.PI / 2 + 0.9, 0.9, {}, ahead).legL;
  assert.ok(planted(1) * planted(-1) < 0, 'opposite ways');
  const way = { ahead: 1, across: 0, back: false, turn: 0 };
  for (let i = 0; i < 60; i++) steerLegs(way, 4, 0, DT);
  assert.ok(way.turn > 0.7 && way.turn < 1, `hips turn toward a sidestep (${way.turn.toFixed(2)})`);
  for (let i = 0; i < 60; i++) steerLegs(way, 0.6, -4, DT);
  assert.ok(way.back && Math.abs(way.turn) < 0.3, 'and face forward again when backing off');
  for (let i = 0; i < 120; i++) steerLegs(way, 0, 0, DT);
  assert.ok(Math.abs(way.turn) < 0.01 && way.ahead > 0.99, 'standing squares them up');
});

test('shooting and casting on the move the feet step, on the floor, while standing they hold the stance', () => {
  for (const [held, style, cls, skill] of [['darkbow', 'longbow', 'ranger', 'aimedshot'], ['darkstaff', 'staff', 'mage', 'fireball'], ['wand', 'wand', 'mage', 'fireball']]) {
    for (const [vx, vz] of [[0, 1.3], [0, -1.3], [1.3, 0], [-1.3, 0]]) {
      for (const how of ['attack', 'cast']) {
        const p = armed(held, cls);
        let lo = 9;
        let hi = -9;
        let low = 9;
        for (let f = 0; f < 120; f++) {
          if (how === 'attack' && p.state !== 'attack') p.beginAttack(item(held, style), 1, true);
          if (how === 'cast' && p.castT <= 0) {
            p.castSkillId = skill;
            p.playCast('cast', 0.34);
          }
          tick(p, vx, vz);
          if (f < 40) continue;
          const m = p.model;
          const gap = m.ankleL.getWorldPosition(new THREE.Vector3()).sub(m.ankleR.getWorldPosition(new THREE.Vector3()));
          const along = (gap.x * vx + gap.z * vz) / 1.3;
          lo = Math.min(lo, along);
          hi = Math.max(hi, along);
          low = Math.min(low, p.lowestSole() - p.obj.position.y);
        }
        assert.ok(hi > 0.15 && lo < -0.15, `${held} ${how} moving ${vx},${vz}: the feet pass each other (${lo.toFixed(2)}..${hi.toFixed(2)})`);
        assert.ok(low > -0.02, `${held} ${how} moving ${vx},${vz}: no foot through the floor (${low.toFixed(3)})`);
      }
    }
  }
});

test('no cast or shot throws the weapon or a hand across the body in one frame', () => {
  const q = new THREE.Quaternion();
  const read = (p) => ({
    axis: new THREE.Vector3(0, 0, 1).applyQuaternion(p.model.heldSlot.getWorldQuaternion(q)),
    hand: p.model.hand.getWorldPosition(new THREE.Vector3()),
  });
  const follow = (p, frames, name) => {
    let was = read(p);
    for (let f = 0; f < frames; f++) {
      tick(p);
      const now = read(p);
      const turn = now.axis.angleTo(was.axis);
      assert.ok(turn < 0.5, `${name}: the weapon turned ${(turn * 57.3).toFixed(0)} degrees in a frame`);
      assert.ok(now.hand.distanceTo(was.hand) < 0.32, `${name}: the fist jumped ${now.hand.distanceTo(was.hand).toFixed(2)} m`);
      was = now;
    }
    for (let i = 0; i < 40; i++) tick(p);
  };
  for (const [held, style, cls, skills] of [
    ['darkstaff', 'staff', 'mage', ['fireball', 'frostbolt', 'meteor', 'chainlightning', 'thunderclap']],
    ['wand', 'wand', 'mage', ['fireball', 'flamewave', 'glacier', 'inferno', 'stormcall']],
    ['darkbow', 'longbow', 'ranger', ['aimedshot', 'multishot', 'howl']],
    ['darkcrossbow', 'crossbow', 'ranger', ['aimedshot', 'callwolf', 'venomburst']],
  ]) {
    const p = armed(held, cls);
    // (The wand's third step whirls the whole body round, weapon and all.)
    for (let c = 0; c < (held === 'wand' ? 2 : 3); c++) {
      p.beginAttack(item(held, style), c, true);
      follow(p, 50, `${held} chain ${c + 1}`);
    }
    for (const id of skills) {
      p.castSkillId = id;
      p.playCast('cast', 0.34);
      follow(p, Math.round(p.castDur * 60) + 10, `${held} ${id}`);
    }
  }
});

test('a loosed bow springs back, hums and comes to rest; the arrow waits for the fingers', () => {
  const p = armed('darkbow', 'ranger');
  const limbs = p.bowStr.parent;
  assert.ok(Math.abs(limbs.scale.y - 1) < 1e-6);
  p.beginAttack(item('darkbow', 'longbow'), 0, true);
  let bent = 0;
  let drawnWithArrow = false;
  while (p.state === 'attack') {
    tick(p);
    bent = Math.max(bent, 1 - limbs.scale.y);
    if (p.nockArrow.visible && p.stateT / p.stateDur > 0.55) drawnWithArrow = true;
    if (p.stateT / p.stateDur > p.attackHitFrac + 0.05) assert.ok(!p.nockArrow.visible, 'the arrow has gone');
  }
  assert.ok(bent > 0.04, 'the limbs bend with the draw');
  assert.ok(drawnWithArrow, 'an arrow is on the string at full draw');
  for (let i = 0; i < 40; i++) tick(p);
  assert.ok(Math.abs(limbs.scale.y - 1) < 1e-6 && !(p.twangT < 0.3), 'and it rests');
});

test('another hunter\'s footwork is the same on this screen as on their own', () => {
  const remote = new RemoteHunter({ ...world('ranger') }, 'steps', 'Scout');
  remote.driven = true;
  let x = 0;
  for (let i = 0; i < 150; i++) {
    x += 4.7 * DT;
    remote.present({ x, y: 0, z: 0, yaw: 0, move: 1, anim: 0, hp: 20, act: { s: 'idle', t: i * DT, d: 0, c: 0, hk: 'darkbow' } });
    remote.update(DT);
  }
  const own = armed('darkbow', 'ranger');
  for (let i = 0; i < 150; i++) tick(own, 4.7, 0);
  assert.ok(remote.body.way.turn > 0.7, 'their hips turn into the sidestep too');
  assert.ok(Math.abs(remote.body.way.turn - own.way.turn) < 0.02 && Math.abs(remote.body.way.across - own.way.across) < 0.02);
});
