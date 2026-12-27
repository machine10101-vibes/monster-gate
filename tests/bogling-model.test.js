import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { BOGLING_SCALE, blowOf, buildBogling } from '../src/entities/bogling.js';
import { DUR } from '../src/entities/boglingAI.js';
import { strokeOf } from '../src/entities/blow.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';

/** The Bogling's body (src/entities/boglingForm.js) and how it moves (src/entities/bogling.js). */
const real = Date.now;
let clock = 1.7e12;
before(() => { Date.now = () => clock; });
after(() => { Date.now = real; });
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const newt = (serverId = 'bogling_1') => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'bogling', 0, 0);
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
/** Of what is to be seen: its tongue is put away when it is in. */
const box = (g) => {
  const b = new THREE.Box3();
  g.traverseVisible((o) => {
    if (!o.isMesh) return;
    o.geometry.computeBoundingBox();
    b.union(new THREE.Box3().setFromObject(o, true));
  });
  return b;
};
/** One that is about to give blow `n`: 0 bites, 1 shoots out its tongue, 2 throws itself down, 3 spits. */
function about(n) {
  const m = told(newt(), 'chase', 0.6);
  while (strokeOf({ ...m, blow: { n: m.stateN + 1 } }, 4) !== n) m.stateN++;
  return m;
}

test('it stands on four webbed feet out to the sides of it, its tail along the ground and its lights over its nose', () => {
  const b = buildBogling();
  b.root.updateMatrixWorld(true);
  const { parts: p, walk: W } = b;
  assert.equal(BOGLING_SCALE, 1.35);
  for (const L of W.legs) {
    assert.ok(Math.abs(at(L.foot).y - L.sole) < 0.02, `a foot at ${at(L.foot).y}`);
    assert.ok(Math.abs(at(L.foot).x) > Math.abs(at(L.hip).x) + 0.2, 'it sprawls');
    assert.ok(at(L.knee).y > at(L.foot).y + 0.2, 'its elbows and knees are up');
    assert.ok(new THREE.Vector3(0, 1, 0).transformDirection(L.foot.matrixWorld).y > 0.999, 'its feet are flat');
  }
  assert.ok(Math.abs(box(b.root).min.y) < 0.01);
  assert.ok(box(p.tail[3]).min.y < 0.06, 'its tail lies on the ground');
  for (const l of p.lures) assert.ok(at(l.lamp).z > at(p.eyes[0]).z && at(l.lamp).y > at(p.eyes[0]).y, 'its lights hang before its eyes');
  assert.ok(!p.tongue.visible && !p.tip.visible, 'its tongue is in');
  assert.notEqual(p.gold, p.fire, 'its eyes and its lights are lit apart');
});

test('it walks as a newt does: a forefoot with the hind foot across from it, its body swinging and its tail after it', () => {
  for (const v of [1.1, 3.8]) {
    const m = told(newt(), 'chase', 2, null, v);
    const { body, rump, tail } = m.model.parts;
    let [with_, against] = [0, 0];
    const swing = { body: [9, -9], tail: [9, -9] };
    told(m, null, 4, () => {
      const up = m.model.walk.legs.map((L) => L.u < 1);
      for (const [a, b, c] of [[0, 3, 2], [1, 2, 3]]) {
        if (up[a] !== up[b]) against++;
        else if (up[a] !== up[c]) with_++;
      }
      const y = { body: body.rotation.y, tail: body.rotation.y + rump.rotation.y + tail.reduce((s, g) => s + g.rotation.y, 0) };
      for (const k in y) swing[k] = [Math.min(swing[k][0], y[k]), Math.max(swing[k][1], y[k])];
    }, v);
    assert.ok(with_ > 1.4 * against, `at ${v} m/s its feet go across from each other ${with_} times to ${against}`);
    assert.ok(swing.body[1] - swing.body[0] > 0.2, `its body swings ${(swing.body[1] - swing.body[0]).toFixed(2)}`);
    assert.ok(swing.tail[1] - swing.tail[0] > swing.body[1] - swing.body[0], 'its tail swings further');
  }
});

test('World 1 has it bite, shoot out its tongue, throw itself down on its belly, or spit', () => {
  assert.equal(strokesOf('bogling'), 4);
  for (const n of [0, 1, 2, 3]) assert.deepEqual([serverAnimState('bogling', 'windup', n), serverAnimState('bogling', 'attack', n)], ['bitewind', 'bite']);
  const [bite, lick, flop, spit] = [0, 1, 2, 3].map((n) => {
    const m = about(n);
    const { head, jaw, tongue, tip, pouch, body, eyes, lures } = m.model.parts;
    const y0 = at(head).y;
    const seen = { rears: 0, jaw: 0, tongue: 0, pouch: 0, belly: 9, eyes: 9, hands: 0, low: 9, swing: [9, -9] };
    const each = () => {
      seen.rears = Math.max(seen.rears, at(head).y - y0);
      seen.jaw = Math.max(seen.jaw, jaw.rotation.x);
      if (tip.visible) seen.tongue = Math.max(seen.tongue, at(tip).distanceTo(at(tongue)));
      seen.pouch = Math.max(seen.pouch, pouch.scale.y);
      seen.belly = Math.min(seen.belly, box(body.children[0]).min.y);
      seen.eyes = Math.min(seen.eyes, eyes[0].position.y / eyes[0].high);
      seen.hands = Math.max(seen.hands, Math.min(...m.model.walk.legs.slice(0, 2).map((L) => at(L.foot).y)));
      seen.low = Math.min(seen.low, box(m.model.root).min.y);
      seen.swing = [Math.min(seen.swing[0], lures[0].stalk.rotation.x), Math.max(seen.swing[1], lures[0].stalk.rotation.x)];
    };
    told(m, 'windup', 0.55, each);
    // (Where they are as the blow lands.)
    told(m, 'attack', 0.35, each);
    assert.ok(seen.low > -0.08, `blow ${n} goes ${seen.low.toFixed(2)} m into the floor`);
    assert.ok(seen.swing[1] - seen.swing[0] > 0.4, `its lights swing ${(seen.swing[1] - seen.swing[0]).toFixed(2)}`);
    return seen;
  });
  assert.ok(bite.jaw > 0.6 && bite.eyes < 0.75 && lick.eyes < 0.75, `it gapes ${bite.jaw.toFixed(2)} and swallows with its eyes`);
  assert.ok(lick.tongue > 1.6 && bite.tongue === 0 && flop.tongue === 0 && spit.tongue === 0, `its tongue goes out ${lick.tongue.toFixed(2)} m`);
  assert.ok(flop.rears > 0.5 && flop.hands > 0.6 && flop.belly < 0.06 && bite.rears < 0.25, `it rears ${flop.rears.toFixed(2)} m, its hands ${flop.hands.toFixed(2)} m up, and comes down to ${flop.belly.toFixed(2)}`);
  assert.ok(spit.pouch > 1.9 && bite.pouch < 1.6, `its throat swells to ${spit.pouch.toFixed(2)} of itself`);
});

test('on the landing tour its own three attacks run the same poses, each landing as its strike begins', () => {
  for (const name of ['bite', 'slam', 'spit']) {
    const m = Object.assign(newt(), { serverAuthoritative: false, blow: null, state: `${name}wind`, t: DUR[`${name}wind`] - 0.1 });
    const before = blowOf(m);
    assert.ok(Math.abs(before.s + 0.1) < 1e-9, `${name}: ${before.s}`);
    Object.assign(m, { state: name, t: 0.05 });
    assert.deepEqual([blowOf(m).s, blowOf(m).way], [0.05, before.way]);
    Object.assign(m, { state: 'recover', t: 0.1 });
    assert.ok(Math.abs(blowOf(m).s - DUR[name] - 0.1) < 1e-9);
    Object.assign(m, { state: 'chase' });
    assert.equal(blowOf(m), null);
  }
});

test('left alone it croaks, fishes with its lights, takes a fly, dozes on its belly, and shakes itself', () => {
  const m = told(newt(), 'chase', 1);
  const p = m.model.parts;
  const open = p.eyes[0].lid.rotation.x;
  told(m, 'idle', 1);
  const did = {};
  let low = 9;
  told(m, null, 170, (i) => {
    const B = m.bog;
    if (B.habit && B.does > 0.5 && p.tip.visible) (did[B.habit] ||= {}).tongue = true;
    if (i % 6 || !B.habit || B.does < 0.9) return;
    const s = Object.assign(did[B.habit] ||= {}, { belly: 9, shut: -9, pouch: 0, lamps: 9, dark: 9, ...did[B.habit] });
    low = Math.min(low, box(m.model.root).min.y);
    s.belly = Math.min(s.belly, box(p.body.children[0]).min.y);
    s.shut = Math.max(s.shut, p.eyes[0].lid.rotation.x);
    s.pouch = Math.max(s.pouch, p.pouch.scale.y);
    s.lamps = Math.min(s.lamps, at(p.lures[0].lamp).y - at(p.eyes[0]).y);
    s.dark = Math.min(s.dark, p.fire.color.r);
  });
  assert.deepEqual(Object.keys(did).sort(), ['croaks', 'dozes', 'fishes', 'flies', 'shakes']);
  assert.ok(low > -0.06, `it goes ${low.toFixed(2)} m into the floor`);
  assert.ok(did.croaks.pouch > 1.9 && did.dozes.pouch < 1.4, `its throat swells to ${did.croaks.pouch.toFixed(2)}`);
  assert.ok(did.fishes.lamps < 0.2 && did.croaks.lamps > 0.3, `its lights come down to ${did.fishes.lamps.toFixed(2)} m over its eyes`);
  assert.ok(did.flies.tongue && !did.croaks.tongue && !did.dozes.tongue, 'it has the fly with its tongue');
  assert.ok(did.dozes.belly < 0.08 && did.dozes.shut > 0.8 && open < 0 && did.dozes.dark < 0.5, `it lies ${did.dozes.belly.toFixed(2)} m off the ground with its lids at ${did.dozes.shut.toFixed(2)}`);
});

test('struck down it lies on its back with its tongue out and its lights gone', () => {
  for (const side of [1, -1]) {
    const m = told(newt(), 'chase', 0.5);
    const { parts: p } = m.model;
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    let low = 9;
    let high = 0;
    for (let i = 0; i < 2.4 / DT; i++) {
      clock += DT * 1000;
      m.deadAnim(DT);
      m.obj.updateMatrixWorld(true);
      // (The ground a body comes down on is never lower than the water: m.y.)
      low = Math.min(low, box(m.obj).min.y - m.y);
      high = Math.max(high, at(p.body).y - m.y);
    }
    assert.ok(low > -0.2, `it goes ${low.toFixed(2)} m into the floor`);
    assert.ok(high < 0.9, `it is thrown ${high.toFixed(2)} m up`);
    assert.ok(box(p.body.children[0]).min.y - m.y < 0.08, 'it is on the ground');
    const up = new THREE.Vector3(0, 1, 0).transformDirection(p.body.matrixWorld).y;
    assert.ok(up < -0.95, `it is over on its back (${up.toFixed(2)})`);
    assert.ok(p.tip.visible && p.eyes[0].lid.rotation.x > 0.2 && p.fire.color.r < 0.2 && p.gold.color.r < 0.2);
  }
});
