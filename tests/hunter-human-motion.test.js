import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { COMBOS, RANGED, comboStep, sampleStep, stepLunge } from '../src/entities/attackCombos.js';
import { GEAR } from '../src/data/catalog.js';
import { Player } from '../src/entities/player.js';
import { RemoteHunter } from '../src/entities/remote.js';

const DT = 1 / 60;
const noop = new Proxy({}, { get: () => () => {} });
const world = (classId) => ({ scene: new THREE.Scene(), monsters: [], time: 0, fx: noop, audio: noop, gather: { train() {} }, progress: { classId, data: {} } });
/** Every way of fighting, in the hands of a class that uses it. */
const WEAPONS = {
  ironsword: 'warrior', irononehammer: 'paladin', irongreatsword: 'paladin', yetikingaxe: 'warrior', ironhammer: 'paladin', yetispear: 'warrior',
  raptorscythe: 'warrior', darkdual: 'warrior', tigerclaws: 'rogue', irondagger: 'rogue', darkbow: 'ranger', darkshortbow: 'ranger',
  darkcrossbow: 'ranger', darkstaff: 'mage', darkwand: 'mage',
};

function armed(held) {
  const p = new Player(world(WEAPONS[held]));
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

function tick(p, vz = 0) {
  p.game.time += DT;
  p.speed = Math.abs(vz);
  p.pos.x += Math.sin(p.yaw) * vz * DT;
  p.pos.z += Math.cos(p.yaw) * vz * DT;
  p.stateT += DT;
  p.stride(DT);
  p.tickStow(DT);
  p.pose(DT);
  p.syncObj();
  p.obj.updateMatrixWorld(true);
}

/** The three-step chain; each(step, tt, combo) after every frame. */
function chain(p, each, combos = [0, 1, 2]) {
  for (const c of combos) {
    const step = comboStep(p.item, p.heldKind, c);
    Object.assign(p, { attackItem: p.item, combo: c, attackHit: true, attackStep: step, attackHitFrac: step.hit });
    p.setState('attack', p.item.dur * step.dur);
    while (p.stateT < p.stateDur) {
      tick(p, stepLunge(step, p.stateT / p.stateDur));
      each?.(step, p.stateT / p.stateDur, c);
    }
  }
  p.setState('idle');
}

test('a swing runs up from the ground: hips, then chest, then arm, then wrist, all together at contact', () => {
  for (const [style, steps] of Object.entries(COMBOS)) {
    for (let c = 0; c < 3; c++) {
      const step = comboStep({ kind: 'melee', held: style === 'sword' ? 'blade' : style }, undefined, c);
      const wound = step.keys.filter((k) => k.t < step.hit).at(-1);
      const contact = step.keys.find((k) => k.t === step.hit);
      const name = `${style} ${c + 1}`;
      // How much of the strike each part still has to go, a little before contact.
      const t = step.hit - (step.hit - wound.t) * 0.35;
      const at = sampleStep(step, t);
      const left = (channel, key) => Math.abs((contact.p[key] - at[channel]) / (contact.p[key] - wound.p[key]));
      if (Math.abs(contact.p.ty - wound.p.ty) > 0.25) {
        assert.ok(left('py', 'ty') < left('ty', 'ty'), `${name}: hips ahead of the chest`);
        if (Math.abs(contact.p.aR - wound.p.aR) > 0.25) assert.ok(left('ty', 'ty') < left('aR', 'aR'), `${name}: chest ahead of the arm`);
      }
      const hit = sampleStep(step, step.hit);
      for (const k of ['aR', 'aL', 'eR', 'ty', 'wp', 'wy']) assert.ok(Math.abs(hit[k] - contact.p[k]) < 1e-6, `${name}: ${k} is where the blow needs it`);
      assert.ok(steps[c].hit === step.hit);
    }
  }
});

test('no part of a step ever runs backwards in time or jumps', () => {
  for (const [kind, set] of [['melee', COMBOS], ['ranged', RANGED]]) {
    for (const style of Object.keys(set)) {
      for (let c = 0; c < 3; c++) {
        const step = comboStep({ kind, style, held: style === 'sword' ? 'blade' : style === 'longbow' ? 'darkbow' : style }, undefined, c);
        let was = sampleStep(step, 0);
        for (let i = 1; i <= 400; i++) {
          const now = sampleStep(step, i / 400);
          for (const k of ['aR', 'aL', 'ty', 'py', 'ln', 'lL', 'lR', 'wp']) assert.ok(Math.abs(now[k] - was[k]) < 0.2, `${style} ${c + 1} ${k} jumps at ${i / 400}`);
          was = { ...now };
        }
      }
    }
  }
});

test('with every weapon a planted foot holds its ground, one foot steps at a time and the eyes stay ahead', () => {
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  for (const held of Object.keys(WEAPONS)) {
    const p = armed(held);
    let last = null;
    let drag = 0;
    let both = 0;
    let gaze = 0;
    let steps = 0;
    let frames = 0;
    let sink = 0;
    chain(p, () => {
      const s = p.steps;
      const feet = s.feet.map((f) => ({ x: f.x, z: f.z, u: f.u }));
      if (s.on && last) {
        feet.forEach((f, i) => {
          if (f.u >= 1 && last[i].u >= 1) drag += Math.hypot(f.x - last[i].x, f.z - last[i].z);
          if (f.u < 1 && last[i].u >= 1) steps++;
        });
        if (feet[0].u < 0.75 && feet[1].u < 0.75) both++;
      }
      last = s.on ? feet : null;
      if (s.on) sink = Math.min(sink, p.lowestSole());
      v.set(0, 0, 1).applyQuaternion(p.model.head.getWorldQuaternion(q));
      gaze += Math.abs(Math.atan2(Math.sin(Math.atan2(v.x, v.z) - p.yaw - p.pivot.rotation.y), Math.cos(Math.atan2(v.x, v.z) - p.yaw - p.pivot.rotation.y)));
      frames++;
    });
    assert.ok(drag < 0.03, `${held}: planted feet slid ${(drag * 100).toFixed(1)} cm over the chain`);
    assert.ok(steps >= 3, `${held}: the feet step (${steps})`);
    assert.ok(both <= frames * 0.08, `${held}: both feet off the floor for ${both} of ${frames} frames`);
    assert.ok(sink > -0.07, `${held}: a sole ${(sink * 100).toFixed(1)} cm under the floor`);
    assert.ok(gaze / frames < 0.27, `${held}: the head is ${(gaze / frames * 57.3).toFixed(0)} degrees off the target on average`);
  }
});

test('the great overhead blows land on the ground in front of the hunter and stay there', () => {
  const v = new THREE.Vector3();
  for (const held of ['irononehammer', 'irongreatsword', 'yetikingaxe', 'ironhammer']) {
    const p = armed(held);
    let seen = 0;
    chain(p, (step, tt) => {
      if (tt < step.hit + 0.06 || tt > step.ground) return;
      seen++;
      p.model.heldSlot.localToWorld(v.set(0, 0, p.heldTipZ || 1));
      const ahead = (v.x - p.pos.x) * Math.sin(p.yaw) + (v.z - p.pos.z) * Math.cos(p.yaw);
      assert.ok(ahead > 0.9, `${held}: the head is ${ahead.toFixed(2)} m ahead at ${tt.toFixed(2)}`);
      assert.ok(v.y > -0.05 && v.y < 0.75, `${held}: the head is ${v.y.toFixed(2)} m up at ${tt.toFixed(2)}`);
    }, [2]);
    assert.ok(seen >= 3, `${held}: the blow stays down`);
  }
});

test('standing, the weight shifts over feet that do not move; turning, the feet step round', () => {
  const p = armed('ironsword');
  for (let i = 0; i < 90; i++) tick(p);
  const was = p.steps.feet.map((f) => [f.x, f.z]);
  let lo = 9;
  let hi = -9;
  for (let i = 0; i < 600; i++) {
    tick(p);
    lo = Math.min(lo, p.model.hip.position.x);
    hi = Math.max(hi, p.model.hip.position.x);
  }
  assert.ok(hi - lo > 0.02, 'the hips sway');
  p.steps.feet.forEach((f, i) => assert.ok(Math.hypot(f.x - was[i][0], f.z - was[i][1]) < 0.03, 'over still feet'));
  for (let i = 0; i < 90; i++) {
    p.yaw += (1.8 - p.yaw) * 0.2;
    tick(p);
  }
  for (const f of p.steps.feet) assert.ok(Math.abs(f.yaw - p.yaw) < 0.6, 'the feet came round');
});

test('another hunter\'s steps through a swing are the same on this screen as on their own', () => {
  const held = 'irongreatsword';
  const own = armed(held);
  const remote = new RemoteHunter({ ...world('paladin') }, 'swings', 'Knight');
  remote.driven = true;
  const show = (act) => {
    remote.present({ x: own.pos.x, y: 0, z: own.pos.z, yaw: own.yaw, move: 0, anim: 0, hp: 20, act: { hk: held, ...act } });
    remote.update(DT);
  };
  for (let i = 0; i < 90; i++) {
    tick(own);
    show({ s: 'idle', t: i * DT, d: 0, c: 0 });
  }
  let worst = 0;
  let n = 0;
  let told = -1;
  chain(own, (step, tt, c) => {
    // The world tells every screen of a swing the moment it begins.
    if (c !== told) remote.playSwing(c, own.stateDur, held, own.yaw);
    told = c;
    show({ s: 'attack', t: own.stateT, d: own.stateDur, c });
    if (own.steps.on && remote.body.steps?.on) {
      n++;
      own.steps.feet.forEach((f, i) => { worst = Math.max(worst, Math.hypot(f.x - remote.body.steps.feet[i].x, f.z - remote.body.steps.feet[i].z)); });
    }
  });
  assert.ok(n > 40, `both screens plant the feet (${n} frames)`);
  assert.ok(worst < 0.12, `the feet are at most ${(worst * 100).toFixed(0)} cm apart between the two screens`);
});
