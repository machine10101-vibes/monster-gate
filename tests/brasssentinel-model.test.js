import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { END, ROD, SENTINEL_KIND, hourNow } from '../src/entities/grand/mobs/brassSentinel.js';
import { HAND, LINK, SENT_BONES, SENT_U as U, WEIGHT } from '../src/entities/grand/sentinelForm.js';
import { noteBlow, strokeOf } from '../src/entities/blow.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { strokesOf } from '../src/entities/serverAnim.js';
import { worldHour } from '../src/world/worldClock.js';

/** The Brass Sentinel's body (src/entities/grand/sentinelForm.js) and how it moves (src/entities/grand/mobs/brassSentinel.js). */
const TYPE = 'brasssentinel';
const TAU = Math.PI * 2;
const DT = 1 / 60;
const real = Date.now;
let clock = 1798286000000;
test.beforeEach(() => { clock = 1798286000000; Date.now = () => clock; });
test.afterEach(() => { Date.now = real; });

const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const sentinel = (stateN = 1) => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, TYPE, 0, 0);
  return Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, y: 0, serverAuthoritative: true, serverId: 'orrery_test_1', stateN });
};
/** It is told that it is in `state`, and goes on so for `secs`: `each(seconds into it)`. */
function told(m, state, secs, each) {
  m.stateN++;
  m.applyServerAnimState(state);
  for (let i = 0; i < Math.round(secs / DT); i++) {
    clock += 1000 * DT;
    m.t += DT;
    m.animate(DT, 9);
    m.obj.updateMatrixWorld(true);
    each?.(i * DT);
  }
}
const at = (g, x = 0, y = 0, z = 0) => g.localToWorld(new THREE.Vector3(x, y, z).multiplyScalar(U));
const way = (g, x, y, z) => new THREE.Vector3(x, y, z).transformDirection(g.matrixWorld);
const box = (g) => new THREE.Box3().setFromObject(g, true);
const point = (m) => at(m.model.parts.hand, 0, HAND.point, 0);
/** One that is about to give the blow `n`, of side, lunge and overhead. */
function about(n) {
  const m = sentinel();
  told(m, 'chase', 0.8);
  while (strokeOf({ ...m, blow: { n: m.stateN + 1 } }, 3) !== n) m.stateN++;
  return m;
}
/** That blow from beginning to end: `seen(m, s)`, s seconds from where it lands. */
function blow(n, seen) {
  const m = about(n);
  let s = -0.55;
  for (const [state, secs] of [['windup', 0.55], ['attack', 0.35], ['recover', 0.55]]) told(m, state, secs, () => { s += DT; seen(m, s); });
  told(m, 'chase', 1);
  return m;
}
/** What it does by itself in `secs`: `seen(m, habit, how far into it)`, whenever it is wholly about one of them. */
function minding(secs, seen) {
  const m = sentinel();
  m.t = 0;
  m.applyServerAnimState('idle');
  const did = new Set();
  for (let i = 0; i < secs * 60; i++) {
    clock += 1000 * DT;
    m.t += DT;
    m.animate(DT, 9);
    if (i % 3) continue;
    const n = SENTINEL_KIND.habits.indexOf(m.fighting.one);
    if (n < 0 || m.fighting.habit < 0.95) { seen(m, -1, 0); continue; }
    did.add(n);
    m.obj.updateMatrixWorld(true);
    seen(m, n, m.carriage.into);
  }
  assert.deepEqual([...did].sort(), [0, 1, 2, 3], 'it has been about all it does');
}

test('it stands like a man, and is a clock: a dial, a pendulum, a weight at each hip, and a sword at its shoulder', () => {
  const b = MONSTER_BUILDERS[TYPE]();
  b.root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'its wrists and ankles are its own');
  const p = b.parts;
  for (const k of ['tube', 'lidU', 'lidD', 'hour', 'minute', 'swing', 'train', 'pinion', 'apron', 'rear', 'capL', 'cogR', 'tasL']) assert.ok(p[k], k);
  assert.equal(p.weights.length, 2);
  // What it looks through is before its head, and its dial on its breast, and its works behind.
  assert.ok(at(p.tube).z > at(p.head).z + 0.1 && at(p.minute).z > at(p.body).z + 0.2 && at(p.train).z < at(p.body).z - 0.1);
  assert.ok(box(p.hand).max.y > box(p.head).max.y, 'its sword stands over its head');
  for (const w of p.weights) assert.ok(box(w).min.y > 0.1 && at(w).y < at(p.hip).y, 'its weights hang clear of the floor');
  // Two of them have one carving between them, and each its own light.
  const o = MONSTER_BUILDERS[TYPE]();
  assert.ok(o.fire !== b.fire && o.mat !== b.mat);
});

test('the dial has World 1\'s own hour on it, and the hand goes on by the second', () => {
  const m = sentinel();
  told(m, 'idle', 0.5);
  // To the end of a second, when the hand has stopped shaking.
  while (clock % 1000 < 900) told(m, 'idle', DT);
  const h = worldHour(clock - (clock % 1000));
  assert.deepEqual(hourNow(clock).map((v) => v.toFixed(4)), [((h / 12) % 1).toFixed(4), (h % 1).toFixed(4)]);
  const turned = (o) => (((-o.rotation.z / TAU) % 1) + 1) % 1;
  const near = (a, b) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b)) < 0.003;
  assert.ok(near(turned(m.model.parts.minute), h % 1), `${turned(m.model.parts.minute).toFixed(3)} for ${(h % 1).toFixed(3)}`);
  assert.ok(near(turned(m.model.parts.hour), (h / 12) % 1));
  // It moves for a little of each second, and waits for the rest.
  const seen = [];
  let was = m.model.parts.minute.rotation.z;
  told(m, 'idle', 3, () => { const { z } = m.model.parts.minute.rotation; seen.push(Math.abs(z - was)); was = z; });
  const waits = seen.filter((v) => v < 0.002).length / seen.length;
  assert.ok(waits > 0.6 && Math.max(...seen) > 0.03, `it waits ${waits.toFixed(2)} of the time`);
});

test('a blow is the same for the windup and the strike, on every screen, and it has three', () => {
  assert.equal(strokesOf(TYPE), 3);
  assert.deepEqual(SENTINEL_KIND.plain, ['side', 'lunge', 'overhead']);
  const seen = new Set();
  for (let n = 1; n < 60; n++) {
    const [here, there] = [sentinel(n), { type: TYPE, serverId: 'orrery_test_1', serverAuthoritative: true, stateN: n + 1 }];
    noteBlow(here, 'windup');
    const wound = strokeOf(here, 3);
    here.stateN++;
    noteBlow(here, 'attack');
    noteBlow(there, 'attack'); // one that came into sight as the blow fell
    for (const m of [here, there]) assert.equal(strokeOf(m, 3), wound);
    seen.add(wound);
  }
  assert.equal(seen.size, 3);
});

test('it winds up by the tooth: over quickly, and then it waits', () => {
  const turns = [];
  let was = null;
  blow(0, (m, s) => {
    if (s > -0.16) return;
    const { y } = m.model.parts.body.rotation;
    if (was != null) turns.push(Math.abs(y - was) / DT);
    was = y;
  });
  // From fast to slow to fast again, more than once.
  const most = Math.max(...turns);
  let clicks = 0;
  let quick = false;
  for (const v of turns) { if (v > 0.5 * most) { if (!quick) clicks++; quick = true; } else if (v < 0.25 * most) quick = false; }
  assert.ok(clicks >= 2, `${clicks} clicks`);
  for (const k of SENTINEL_KIND.plain) for (const s of [-0.55, -0.4, -0.02, 0, 0.3]) assert.ok(Math.abs(SENTINEL_KIND.time(s, 0.55, k) - s) < (s < -0.2 ? 0.1 : 1e-9), `${k} at ${s}`);
});

test('it cuts across, and its trunk goes on right round, while its feet stay and its head is on you', () => {
  let [round, was, off] = [0, null, 0];
  const side = [];
  const feet = [];
  const m = blow(0, (q, s) => {
    const p = q.model.parts;
    const w = way(p.body, 0, 0, 1);
    const a = Math.atan2(w.x, w.z);
    if (was != null) round += Math.atan2(Math.sin(a - was), Math.cos(a - was));
    was = a;
    if (s > -0.14 && s < 0.12) side.push(point(q).x);
    if (s > 0 && s < 0.7) { const f = way(p.head, 0, 0, 1); off = Math.max(off, Math.abs(Math.atan2(f.x, f.z))); }
    if (s > 0.14 && s < 0.34) feet.push(at(p.footR));
  });
  assert.ok(Math.max(...side) - Math.min(...side) > 3.4, `${(Math.max(...side) - Math.min(...side)).toFixed(1)} m across`);
  assert.ok(round < -TAU + 1 && round > -TAU - 1, `it has gone ${(round / TAU).toFixed(2)} of the way round`);
  assert.ok(off < 0.8, `its head is off you by ${off.toFixed(2)}`);
  const strays = new THREE.Box3().setFromPoints(feet).getSize(new THREE.Vector3());
  assert.ok(Math.hypot(strays.x, strays.z) < 0.3, `its foot goes ${Math.hypot(strays.x, strays.z).toFixed(2)} m`);
  assert.ok(!(m.works.spin > 0), 'and it is where it was');
});

test('its hand comes out of its sleeve on a rod, and goes in again by the tooth', () => {
  const out = [];
  let [near, far] = [Infinity, -Infinity];
  blow(1, (m, s) => {
    out.push([s, (-m.model.parts.hand.position.y / U) - SENT_BONES.grip]);
    if (s < 0) near = Math.min(near, point(m).z);
    if (s < 0.2) far = Math.max(far, point(m).z);
  });
  const by = (a, b) => out.filter(([s]) => s > a && s < b).map(([, v]) => v);
  assert.ok(Math.max(...by(-0.5, -0.12)) < 0.2, 'it is up its sleeve while it is wound');
  assert.ok(Math.max(...by(0, 0.3)) > ROD.out * 0.9, `it comes ${Math.max(...by(0, 0.3)).toFixed(1)} out`);
  assert.ok(Math.abs(by(0.85, 1)[0]) < 1.5, 'and it is in again');
  assert.ok(far > near + 2, `its point goes ${(far - near).toFixed(1)} m forward`);
});

test('its sword goes up to twelve, and comes down on the floor', () => {
  let [top, up, low] = [0, 0, 9];
  blow(2, (m, s) => {
    const y = point(m).y;
    if (s < 0) { top = Math.max(top, y); up = Math.max(up, way(m.model.parts.hand, 0, 1, 0).y); } else if (s < 0.35) low = Math.min(low, box(m.model.parts.hand).min.y);
  });
  assert.ok(up > 0.93 && top > 5, `${up.toFixed(2)} upright, its point at ${top.toFixed(1)} m`);
  assert.ok(low < 0.15 && low > -0.16, `and down to ${low.toFixed(2)}`);
});

test('left alone it sets its watch, winds itself up, takes off its head to look about with, and salutes', () => {
  const best = { finger: 9, before: 9, sunk: 0, rises: 9, grips: 9, off: 0, held: 9, back: 9, sees: [9, -9] };
  minding(260, (m, n, u) => {
    const p = m.model.parts;
    if (n === 0 && u > 0.36 && u < 0.6) {
      best.finger = Math.min(best.finger, at(p.handL, 0, -3.4, 0).distanceTo(at(p.minute, 0, 3.4, 0)));
      for (const o of [p.elbowL, p.handL]) best.before = Math.min(best.before, p.body.worldToLocal(at(o)).z / U);
    }
    const long = -p.weights[0].position.y / U;
    if (n === 1) { best.sunk = Math.max(best.sunk, long); if (u > 0.66) best.rises = Math.min(best.rises, long); if (u > 0.4 && u < 0.66) best.grips = Math.min(best.grips, Math.hypot(...['x', 'z'].map((k) => at(p.handL, 0, -2.4, 0)[k] - at(p.chains[0])[k]))); }
    const lift = p.head.position.distanceTo(new THREE.Vector3(...SENT_BONES.neck).multiplyScalar(U)) / U;
    if (n === 2) {
      best.off = Math.max(best.off, lift);
      if (u > 0.4 && u < 0.6) { best.held = Math.min(best.held, at(p.handL, 0, -2, 0).distanceTo(at(p.head))); const f = way(p.head, 0, 0, 1); const a = Math.atan2(f.x, f.z); best.sees = [Math.min(best.sees[0], a), Math.max(best.sees[1], a)]; }
    } else if (m.fighting.one === SENTINEL_KIND.habits[2]) { if (m.carriage.into > 0.78 && m.carriage.into < 0.95) best.back = Math.min(best.back, lift); } else assert.ok(lift < 6, `its head is on: ${lift.toFixed(1)}`);
  });
  assert.ok(best.finger < 0.3, `its finger comes within ${best.finger.toFixed(2)} m of the hand of its dial`);
  assert.ok(best.before > 5, `and its arm goes there round its breast, not through it: ${best.before.toFixed(1)} before it`);
  assert.ok(best.sunk > 14 && best.rises < 7 && best.grips < 0.35, `its weight goes down to ${best.sunk.toFixed(1)}, and up to ${best.rises.toFixed(1)}; its hand is within ${best.grips.toFixed(2)} m of the chain`);
  assert.ok(best.off > 14 && best.held < 0.3 && best.back < 0.2, `its head is ${best.off.toFixed(1)} from its neck, ${best.held.toFixed(2)} m from its hand, and back within ${best.back.toFixed(2)}`);
  assert.ok(best.sees[0] < -0.7 && best.sees[1] > 0.6, `it looks from ${best.sees.map((v) => v.toFixed(1))}`);
});

test('struck, it shuts its eye, and the hand of its dial flies round and comes back', () => {
  const m = sentinel();
  told(m, 'chase', 1);
  const open = m.works.lids;
  m.hitT = 0.34;
  m.flashDir = { x: 0, z: -1 };
  let [shut, flies] = [1, 0];
  for (let i = 0; i < 120; i++) { m.hitT = Math.max(0, m.hitT - DT); told(m, 'chase', DT); shut = Math.min(shut, m.works.lids); flies = Math.max(flies, Math.abs(m.works.off.x)); }
  assert.ok(open > 0.6 && shut < 0.2, `its lids go from ${open.toFixed(2)} to ${shut.toFixed(2)}`);
  assert.ok(flies > 0.8 && Math.abs(m.works.off.x) < 0.2, `its hand goes ${flies.toFixed(1)} round`);
});

test('struck down its weights run to the floor, it goes round slower and slower, falls, and its head comes off', () => {
  for (const side of [1, -1]) {
    const m = sentinel();
    told(m, 'chase', 1);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1], keepBody: true });
    const p = m.model.parts;
    const speeds = [];
    let was = p.body.rotation.y;
    let least = 9;
    let laid = null;
    let glow = null;
    for (let i = 1; i <= 60 * 3.1; i++) {
      clock += 1000 * DT;
      m.deadAnim(DT);
      m.obj.updateMatrixWorld(true);
      const u = i * DT;
      if (u < END.whirl) speeds.push(Math.abs(p.body.rotation.y - was) / DT);
      was = p.body.rotation.y;
      if (i % 5 === 0) for (const o of [p.hand, p.head, ...p.weights, p.capL, p.capR, p.hip]) least = Math.min(least, box(o).min.y);
      if (Math.abs(u - END.frees + 0.03) < DT / 2) laid = p.weights.map((w) => at(w, 0, -WEIGHT.long, 0).y);
      if (Math.abs(u - 2.2) < DT / 2) glow = m.model.fire.color.r;
    }
    const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    assert.ok(mean(speeds.slice(4, 20)) > 3 * mean(speeds.slice(-20)), 'it runs down');
    for (const y of laid) assert.ok(Math.abs(y) < 0.14, `a weight stands on the floor: ${y.toFixed(2)}`);
    assert.ok(least > -0.14, `as low as ${least.toFixed(2)}`);
    assert.ok(Math.abs(way(p.body, 0, 1, 0).y) < 0.3, 'it lies');
    assert.ok(at(p.head).distanceTo(at(p.body, ...SENT_BONES.neck)) > 0.5 && box(p.head).min.y < 0.1, 'its head has come off, and is on the floor');
    for (const w of p.weights) assert.ok(Math.abs(way(w, 0, 1, 0).y) < 0.2, 'its weights lie');
    assert.ok(glow > 0.3 && m.model.fire.color.r < 0.05, `its eye goes out, from ${glow.toFixed(2)}`);
    // Its chains lie after them.
    const links = p.weights[0].links[0];
    const v = new THREE.Vector3();
    const M = new THREE.Matrix4();
    for (let i = 0; i < links.count; i++) { links.getMatrixAt(i, M); v.setFromMatrixPosition(M).applyMatrix4(links.matrixWorld); assert.ok(v.y > -0.05 && v.y < 0.25, `link ${i} at ${v.y.toFixed(2)}`); }
    assert.ok(links.count * LINK > 20);
  }
});
