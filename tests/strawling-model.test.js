import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { STRAWLING_SCALE, blowOf, buildStrawling } from '../src/entities/strawling.js';
import { DUR } from '../src/entities/strawlingAI.js';
import { strokeOf } from '../src/entities/blow.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';

/** The Strawling's body (src/entities/strawlingForm.js) and how it moves (src/entities/strawling.js). */
const real = Date.now;
let clock = 1.7e12;
before(() => { Date.now = () => clock; });
after(() => { Date.now = real; });
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const scarecrow = (serverId = 'strawling_1') => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'strawling', 0, 0);
  return Object.assign(m, { spawnT: 0, t: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId, stateN: 1 });
};
const DT = 1 / 60;
function told(m, state, seconds, each, speed = 0) {
  if (state) {
    m.stateN++;
    m.applyServerAnimState(state);
  }
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    clock += DT * 1000;
    m.z += speed * DT;
    m.t += DT;
    m.animate(DT, 9);
    m.obj.updateMatrixWorld(true);
    each?.(i);
  }
  return m;
}
const at = (g) => g.getWorldPosition(new THREE.Vector3());
const way = (g, x, y, z) => new THREE.Vector3(x, y, z).transformDirection(g.matrixWorld);
const seen = (g) => {
  const b = new THREE.Box3();
  g.traverseVisible((o) => {
    if (o.isMesh) b.union(new THREE.Box3().setFromObject(o, true));
  });
  return b;
};
/** One that is about to give blow `n`: 0 scissors, 1 whirls, 2 flops over, 3 dashes a burning handful of itself. */
function about(n) {
  const m = told(scarecrow(), 'chase', 0.8);
  while (strokeOf({ ...m, blow: { n: m.stateN + 1 } }, 4) !== n) m.stateN++;
  return m;
}

test('it stands man-high as if nailed to its post: arms straight out, sickles hanging, a crow on the bar', () => {
  assert.equal(STRAWLING_SCALE, 0.95);
  const m = told(scarecrow(), 'idle', 1);
  const { parts: p } = m.model;
  const b = seen(m.obj);
  assert.ok(b.max.y > 1.9 && b.max.y < 2.8, `it is ${b.max.y.toFixed(2)} m tall with its hat on`);
  for (const [arm, elbow, s] of [[p.armL, p.elbowL, -1], [p.armR, p.elbowR, 1]]) {
    const out = at(elbow).sub(at(arm)).normalize();
    assert.ok(out.x * s > 0.93, `an arm goes out ${(out.x * s).toFixed(2)}`);
  }
  for (const g of [p.hand, p.shield]) assert.ok(way(g, 0, 1, 0).y < -0.9, 'the sickles hang point down');
  assert.ok(Math.abs(p.head.rotation.z) > 0.3, 'its head is on its shoulder');
  assert.ok(p.crow.visible && at(p.crow).y > at(p.armR).y && at(p.crow).distanceTo(at(p.stake)) < 0.6, 'the crow is on the bar');
  assert.ok(!p.wisp.visible && !p.heap.visible);
  // Between one thing and the next it does not stir.
  const its = [p.head, p.hand, p.shield, p.body];
  let was = null;
  for (let i = 0, calm = 0; i < 9000 && calm < 90; i++) {
    told(m, null, DT);
    calm = m.fighting.habit < 0.002 ? calm + 1 : 0;
    if (calm === 60) was = its.map((g) => at(g));
  }
  its.forEach((g, i) => assert.ok(at(g).distanceTo(was[i]) < 0.12, `it moved ${at(g).distanceTo(was[i]).toFixed(2)} m`));
});

test('left alone its head goes right round, an arm slips, it sags in its ropes, and something runs about in it', () => {
  const m = told(scarecrow(), 'idle', 1);
  const { parts: p } = m.model;
  const most = { round: 0, slip: 0, sag: 0, shake: 0 };
  let was = p.body.rotation.z;
  let still = 0;
  let all = 0;
  told(m, null, 150, () => {
    most.round = Math.max(most.round, Math.abs(p.head.rotation.y));
    most.slip = Math.max(most.slip, at(p.elbowR).y - at(p.elbowL).y);
    most.sag = Math.max(most.sag, p.body.rotation.x + p.hip.rotation.x);
    const v = Math.abs(p.body.rotation.z - was) / DT;
    most.shake = Math.max(most.shake, v);
    was = p.body.rotation.z;
    all++;
    if (m.fighting.habit < 0.05) still++;
  });
  assert.ok(most.round > 2.2, `its head turns ${most.round.toFixed(2)}`);
  assert.ok(most.slip > 0.2, `its arm drops ${most.slip.toFixed(2)} m`);
  assert.ok(most.sag > 0.6, `it sags ${most.sag.toFixed(2)}`);
  assert.ok(most.shake > 0.8, `it shakes at ${most.shake.toFixed(2)}`);
  assert.ok(still / all > 0.4, `it is still ${(100 * still / all).toFixed(0)} % of the time`);
});

test('the crow goes up when it wakes, its own way however it turns, and comes back when it has stood for a while', () => {
  const m = told(scarecrow(), 'idle', 1);
  const { crow } = m.model.parts;
  const path = [];
  told(m, 'chase', 1.2, () => { m.yaw += 0.06; path.push(at(crow)); });
  assert.ok(path.at(-1).y > 3, `it is up at ${path.at(-1).y.toFixed(2)} m`);
  const steps = path.slice(1).map((v, i) => v.clone().sub(path[i]));
  // Never thrown about by what it has left: each moment it goes on the way it was going.
  for (let i = 10; i < steps.length; i++) assert.ok(steps[i].length() < 0.14 && steps[i].angleTo(steps[i - 1]) < 0.15, `it jerks at ${i}: ${steps[i].length().toFixed(3)} m`);
  told(m, null, 1.2);
  assert.ok(!crow.visible, 'it is gone');
  told(m, 'idle', 1);
  assert.ok(!crow.visible, 'it waits');
  told(m, null, 3.8);
  assert.ok(crow.visible && at(crow).distanceTo(at(m.model.parts.stake)) < 0.6, 'it is back');
});

test('it comes on like a puppet: elbows out, and what is below them swinging loose, its head rolling after the rest', () => {
  for (const v of [1.4, 4.2]) {
    const m = told(scarecrow(), 'chase', 2, null, v);
    const { parts: p } = m.model;
    const S = { out: 9, fore: [9, -9], roll: [9, -9] };
    told(m, null, 3, () => {
      for (const [arm, elbow, s] of [[p.armL, p.elbowL, -1], [p.armR, p.elbowR, 1]]) S.out = Math.min(S.out, at(elbow).sub(at(arm)).normalize().x * s);
      S.fore = [Math.min(S.fore[0], p.elbowR.rotation.x), Math.max(S.fore[1], p.elbowR.rotation.x)];
      S.roll = [Math.min(S.roll[0], p.head.rotation.z), Math.max(S.roll[1], p.head.rotation.z)];
    }, v);
    assert.ok(S.out > 0.45, `at ${v} m/s its elbows come in to ${S.out.toFixed(2)}`);
    assert.ok(S.fore[1] - S.fore[0] > 0.3, `its forearm swings ${(S.fore[1] - S.fore[0]).toFixed(2)}`);
    assert.ok(S.roll[1] - S.roll[0] > 0.3, `its head rolls ${(S.roll[1] - S.roll[0]).toFixed(2)}`);
  }
});

test('World 1 has it scissor, whirl, flop over, or dash a burning handful of itself', () => {
  assert.equal(strokesOf('strawling'), 4);
  for (const n of [0, 1, 2, 3]) assert.deepEqual([serverAnimState('strawling', 'windup', n), serverAnimState('strawling', 'attack', n)], ['slashwind', 'slash']);
  const [cut, whirl, flop, wisp] = [0, 1, 2, 3].map((n) => {
    const m = about(n);
    const { parts: p } = m.model;
    const S = { wide: 0, near: 9, spun: 0, lean: [9, -9], burns: 0, low: 9, high: 0, hot: 0, jaw: 0 };
    const base = m.model.fire.color.r;
    const each = () => {
      const apart = at(p.handL).distanceTo(at(p.handR));
      S.wide = Math.max(S.wide, apart);
      S.near = Math.min(S.near, apart);
      S.spun = Math.max(S.spun, Math.abs(m.spun || 0));
      const lean = p.hip.rotation.x + p.body.rotation.x;
      S.lean = [Math.min(S.lean[0], lean), Math.max(S.lean[1], lean)];
      if (p.wisp.visible) S.burns++;
      S.low = Math.min(S.low, seen(m.model.root).min.y);
      S.high = Math.max(S.high, at(p.wisp).y);
      S.hot = Math.max(S.hot, m.model.fire.color.r - base);
      S.jaw = Math.max(S.jaw, p.jaw.rotation.x);
    };
    told(m, 'windup', 0.55, each);
    assert.ok(m.blow.phase === 'wind');
    told(m, 'attack', 0.1, each);
    S.hits = Math.max(at(p.handL).z, at(p.handR).z);
    told(m, null, 0.25, each);
    assert.ok(S.low > -0.05, `blow ${n} goes ${S.low.toFixed(2)} m into the floor`);
    assert.ok(S.hits > 0.45, `blow ${n} is ${S.hits.toFixed(2)} m out as it lands`);
    assert.ok(S.hot > 0.15 && S.jaw > 0.25, `the fire in it flares by ${S.hot.toFixed(2)}, its mouth opens ${S.jaw.toFixed(2)}`);
    return S;
  });
  assert.ok(cut.wide - cut.near > 0.9, `its sickles close by ${(cut.wide - cut.near).toFixed(2)} m`);
  assert.ok(whirl.spun > Math.PI * 3 && whirl.wide > 1.4 && !cut.spun && !flop.spun && !wisp.spun, `it goes round ${whirl.spun.toFixed(1)} with its hands ${whirl.wide.toFixed(2)} m apart`);
  assert.ok(flop.lean[0] < -0.5 && flop.lean[1] > 1.1 && cut.lean[1] < 1, `it bends from ${flop.lean[0].toFixed(2)} to ${flop.lean[1].toFixed(2)}`);
  assert.ok(wisp.burns > 12 && !cut.burns && !whirl.burns && !flop.burns && wisp.high > 1.9, `the burning straw is out for ${wisp.burns} frames, ${wisp.high.toFixed(2)} m up`);
});

test('on the landing tour its own two attacks run the same poses, each landing as its strike begins', () => {
  for (const name of ['slash', 'throw']) {
    const m = Object.assign(scarecrow(), { serverAuthoritative: false, blow: null, state: `${name}wind`, t: DUR[`${name}wind`] - 0.1 });
    const first = blowOf(m);
    assert.ok(Math.abs(first.s + 0.1) < 1e-9, `${name}: ${first.s}`);
    Object.assign(m, { state: name, t: 0.05 });
    assert.deepEqual([blowOf(m).s, blowOf(m).way], [0.05, first.way]);
    Object.assign(m, { state: 'recover', t: 0.1 });
    assert.ok(Math.abs(blowOf(m).s - DUR[name] - 0.1) < 1e-9);
    assert.equal(blowOf(m).way === 'wisp', name === 'throw');
    Object.assign(m, { state: 'chase' });
    assert.equal(blowOf(m), null);
  }
});

test('struck, its head flies about on its neck and its fire flares', () => {
  const m = told(scarecrow(), 'chase', 1.5);
  const { parts: p, fire } = m.model;
  const [z0, hot] = [p.head.rotation.z, fire.color.r];
  Object.assign(m, { hitT: 0.34, flashDir: { x: 0.4, z: -1 }, hitWeight: 1 });
  let [most, lit] = [0, 0];
  told(m, null, 0.4, () => {
    most = Math.max(most, Math.abs(p.head.rotation.z - z0) + Math.abs(p.head.rotation.x));
    lit = Math.max(lit, fire.color.r - hot);
    m.hitT = Math.max(0, m.hitT - DT);
  });
  assert.ok(most > 0.2, `its head goes ${most.toFixed(2)}`);
  assert.ok(lit > 0.03, `its fire goes up ${lit.toFixed(3)}`);
});

test('its strings cut, it comes apart where it stands into a heap of straw, and the fire in it goes out', () => {
  for (const side of [1, -1]) {
    const m = told(scarecrow(), 'chase', 1);
    const { parts: p, fire } = m.model;
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    let most = 0;
    for (let i = 0; i < 132; i++) {
      clock += DT * 1000;
      m.deadAnim(DT);
      m.obj.updateMatrixWorld(true);
      most = Math.max(most, fire.color.r);
    }
    assert.ok(m.boneFall.all.length >= 10 && m.boneFall.all.every((q) => q.free), 'nothing holds together');
    for (const k of ['head', 'hat', 'hand', 'shield', 'stake', 'armL', 'armR', 'legL', 'legR', 'kneeL', 'kneeR', 'skirts', 'body', 'hip']) {
      const b = seen(p[k]);
      assert.ok(b.min.y > m.y - 0.06 && b.min.y < m.y + 0.35, `its ${k} lies at ${(b.min.y - m.y).toFixed(2)} m`);
      const far = Math.hypot(at(p[k]).x - m.x, at(p[k]).z - m.z);
      assert.ok(far < 1.9, `its ${k} is ${far.toFixed(2)} m away`);
    }
    const heap = seen(p.heap);
    assert.ok(p.heap.visible && heap.max.y - heap.min.y > 0.12 && heap.max.x - heap.min.x > 1, 'the straw is in a heap');
    assert.ok(most > 1 && fire.color.r < 0.15, `its fire flared to ${most.toFixed(2)} and is down to ${fire.color.r.toFixed(2)}`);
    assert.ok(!p.wisp.visible);
  }
});

test('every one is carved the same', () => {
  const [a, b] = [buildStrawling(), buildStrawling()];
  assert.equal(a.tris, b.tris);
  const one = (m) => { const out = []; m.root.traverse((o) => { if (o.isMesh) out.push(o.geometry); }); return out; };
  one(a).forEach((g, i) => assert.equal(g, one(b)[i]));
});
