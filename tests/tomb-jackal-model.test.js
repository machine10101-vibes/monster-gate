import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { strokeOf } from '../src/entities/blow.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';
import { TOMB_U as U } from '../src/entities/tombForm.js';
import { JAR, KHOPESH } from '../src/entities/tombJackalForm.js';

const TYPE = 'tombjackal';
const DT = 1 / 60;
// His lamps and the sand that runs out of him go by World 1's clock: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** What the effects are told to throw up: every spark as [x, y, z, colour], every burst whole. */
const hears = () => {
  const seen = { emit: [], burst: [] };
  const fx = new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : (...a) => { if (k === 'emit') seen.emit.push([a[0], a[1], a[2], a[6]]); if (k === 'burst') seen.burst.push(a); return { mesh: new THREE.Object3D() }; }) });
  return { seen, fx };
};
/** A Jackal as World 1 drives him, with nothing round him but flat ground and a hunter. */
function jackal(state = 'idle', { fx = quiet(), id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx, vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, TYPE, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, t: 0, serverAuthoritative: true, serverId: id, stateN: 1 });
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, { speed = 0, seen = () => {} } = {}) {
  for (let s = 0; s < secs - 1e-6; s += DT) {
    clock += DT * 1000;
    m.z += speed * DT;
    if (m.dead) m.deadAnim(DT);
    else {
      m.t += DT;
      m.animate(DT, 9);
    }
    m.obj.updateMatrixWorld(true);
    seen(m);
  }
}
const meshes = (root) => {
  const out = [];
  root.traverse((o) => o.isMesh && out.push(o));
  return out;
};
const at = (o) => o.getWorldPosition(V());
const boxOf = (o) => new THREE.Box3().setFromObject(o, true);
const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
/** The number of one of his blows in a row of them, and that blow from its first moment: `seen(m, s)` each frame, s seconds from the landing. */
function blow(kind, seen, { wind = 0.62, then = 0, ...more } = {}) {
  let n = 2;
  while (strokeOf({ type: TYPE, serverId: 'm1', blow: { n } }, strokesOf(TYPE)) !== kind) n++;
  const m = jackal('chase', more);
  run(m, 1);
  let s = -wind;
  const each = () => seen(m, (s += DT));
  m.stateN = n;
  m.applyServerAnimState('windup');
  assert.equal(m.state, serverAnimState(TYPE, 'windup', kind));
  run(m, wind, { seen: each });
  m.stateN++;
  m.applyServerAnimState('attack');
  run(m, 0.35, { seen: each });
  if (then) {
    m.stateN++;
    m.applyServerAnimState('recover');
    run(m, then, { seen: each });
  }
  return m;
}
/** A place on the khopesh: `y` up it and `z` toward the edge, in his own units. The point, unless it is said. */
const blade = (m, y = KHOPESH.tip, z = -0.8) => m.model.parts.hand.localToWorld(V(0, y * U, z * U));
/** The least and the most of one of `x`, `y`, `z` between two moments of [s, place] pairs. */
const span = (all, from, to, k) => {
  const seen = all.filter(([s]) => s >= from && s <= to).map(([, p]) => p[k]);
  return [Math.min(...seen), Math.max(...seen)];
};
const kill = (m, side = 1) => Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
/** How far he is into the habit `n`, or -1 when he is in another or none. */
const into = (m, n) => (m.fighting?.one === m.model.kind.habits[n] && m.fighting.habit > 0.95 ? 1 : -1);

test('a lean man black with resin, in a mask with lamps in it that is not his head', () => {
  const [a, b] = [MONSTER_BUILDERS[TYPE](), MONSTER_BUILDERS[TYPE]()];
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  assert.ok(tris > 38000 && tris < 48000, `${tris} triangles`);
  for (const k of ['skirts', 'mask', 'jaw', 'ring', 'jar']) assert.ok(a.parts[k], k);
  assert.deepEqual([a.parts.tail.length, a.parts.ears.length, a.parts.strips.length], [3, 2, 2]);
  assert.equal(meshes(a.parts.body)[0].geometry, meshes(b.parts.body)[0].geometry, 'they share the carving');
  assert.ok(a.fire !== b.fire && !JOINT_TYPES.includes(TYPE));
  // The lamps are in the mask, and nowhere else on him.
  const lit = meshes(a.root).filter((o) => o.material === a.fire);
  const masked = new Set(meshes(a.parts.mask));
  assert.ok(lit.length && lit.every((o) => masked.has(o)), `${lit.length} lit`);
  const m = jackal();
  run(m, 0.5);
  const p = m.model.parts;
  const top = boxOf(p.mask).max.y;
  assert.ok(top > 3.6 && top < 4.4, `his ears are ${top} m up`);
  assert.ok(at(p.armL).distanceTo(at(p.armR)) < 1.1, 'and he is narrow');
  // Under it is a man's: no muzzle, and no ears.
  const own = p.head.children.filter((o) => o.isMesh);
  const face = own.reduce((n, o) => Math.max(n, boxOf(o).max.z), -9);
  assert.ok(own.length && face < boxOf(p.mask).max.z - 0.35, `his face comes to ${face}, the mask to ${boxOf(p.mask).max.z}`);
  assert.ok(Math.max(...own.map((o) => boxOf(o).max.y)) < top - 0.7);
});

test('he stands to attention, he stalks low, and what hangs from him hangs', () => {
  const tall = {};
  for (const [state, speed] of [['idle', 0], ['chase', 2.8]]) {
    const m = jackal(state);
    run(m, 1.5, { speed });
    const p = m.model.parts;
    let [n, h] = [0, 0];
    run(m, 4, { speed, seen: () => {
      if (m.fighting.habit > 0) return;
      for (const [k, o] of [['ring', p.ring], ['strip', p.strips[0]], ['other strip', p.strips[1]]]) assert.ok(way(o, 0, -1, 0).y < -0.7, `${state}: the ${k} hangs at ${way(o, 0, -1, 0).y}`);
      assert.ok(boxOf(p.tail[2]).min.y > m.y + 0.05, `${state}: his tail comes to ${boxOf(p.tail[2]).min.y - m.y} m`);
      h += at(p.head).y - m.y;
      n++;
    } });
    tall[state] = h / n;
  }
  assert.ok(tall.idle > tall.chase + 0.1, `${tall.idle} m to the neck, and ${tall.chase}`);
});

test('he sets his feet, draws the hook right back, and brings it flat across', () => {
  assert.equal(strokesOf(TYPE), 3);
  const [tip, flat] = [[], []];
  let low = 9;
  blow(0, (m, s) => { tip.push([s, blade(m)]); flat.push([s, way(m.model.parts.hand, 1, 0, 0)]); if (Math.abs(s) < 0.12) low = Math.min(low, boxOf(m.model.parts.hand).min.y - m.y); });
  assert.ok(span(tip, -0.32, -0.16, 'z')[0] < -2 && span(tip, -0.32, -0.16, 'x')[1] > 2, `drawn back: ${span(tip, -0.32, -0.16, 'z')} ${span(tip, -0.32, -0.16, 'x')}`);
  assert.ok(span(tip, -0.06, 0.08, 'z')[1] > 3 && span(tip, 0.02, 0.2, 'x')[0] < -2, `and across: ${span(tip, -0.06, 0.08, 'z')} ${span(tip, 0.02, 0.2, 'x')}`);
  const y = span(tip, -0.05, 0.08, 'y');
  assert.ok(y[0] > 0.9 && y[1] < 1.6 && low > 0.7, `at the height of a hunter's chest: ${y}, the lowest of it ${low}`);
  assert.ok(span(flat, -0.05, 0.08, 'y')[1] < -0.9, `and flat: ${span(flat, -0.05, 0.08, 'y')}`);
});

test('or he steps in with the point', () => {
  const [tip, foot] = [[], []];
  blow(1, (m, s) => { tip.push([s, blade(m)]); foot.push([s, at(m.model.parts.footR)]); });
  assert.ok(span(tip, -0.3, -0.16, 'z')[0] < 1.6 && span(tip, -0.02, 0.1, 'z')[1] > 4.4, `the point goes from ${span(tip, -0.3, -0.16, 'z')} to ${span(tip, -0.02, 0.1, 'z')}`);
  const y = span(tip, 0, 0.1, 'y');
  assert.ok(y[0] > 0.9 && y[1] < 1.7 && Math.abs(span(tip, 0.02, 0.1, 'x')[0]) < 0.8, `at ${y} m, ${span(tip, 0.02, 0.1, 'x')} to the side`);
  assert.ok(span(foot, 0.05, 0.2, 'z')[0] > span(foot, -0.3, -0.2, 'z')[1] + 1.2, `and his foot with it: ${span(foot, 0.05, 0.2, 'z')}`);
});

test('or he chops down on one knee, and the hook goes into the floor', () => {
  const { seen, fx } = hears();
  const [tip, edge, neck] = [[], [], []];
  let bite = 9;
  blow(2, (m, s) => { tip.push([s, blade(m, 26, 4)]); edge.push([s, way(m.model.parts.hand, 0, 0, 1)]); neck.push([s, at(m.model.parts.head)]); if (s > 0) bite = Math.min(bite, boxOf(m.model.parts.hand).min.y - m.y); }, { fx });
  assert.ok(span(tip, -0.3, -0.16, 'y')[1] > 3.2 && span(tip, 0.05, 0.25, 'z')[0] > 3.2, `over his head and down before him: ${span(tip, -0.3, -0.16, 'y')} ${span(tip, 0.05, 0.25, 'z')}`);
  assert.ok(span(edge, 0.05, 0.25, 'y')[1] < -0.9 && bite > -0.2 && bite < 0.08, `edge first, to ${bite} m of the floor`);
  assert.ok(span(neck, 0.1, 0.25, 'y')[1] < span(neck, -0.3, -0.16, 'y')[0] - 0.3, `and goes down with it: ${span(neck, 0.1, 0.25, 'y')}`);
  assert.equal(seen.burst.filter((b) => b[1] < 0.5 && b[2] > 3).length, 1, 'the floor jumps there once');
});

test('left alone he presents arms, listens, holds the jar to his ear, and tries the mask', () => {
  const { seen, fx } = hears();
  const m = jackal('idle', { fx });
  const p = m.model.parts;
  const did = [0, 0, 0, 0];
  const G = { arms: 0, heel: 0, stamps: 0, out: 9, left: 0, right: 0, split: 0, ear: 9, jarUp: 0, had: 0, spare: 0, mask: 0, grip: 9 };
  run(m, 190, { seen: () => {
    const n = [0, 1, 2, 3].find((k) => into(m, k) > 0);
    const jar = at(p.jar).y - at(p.hip).y;
    if (n !== 2 && !(m.fighting.habit > 0) && jar > 0.1) G.spare++;
    if (n === undefined) return;
    did[n]++;
    if (n === 0) {
      const up = way(p.hand, 0, 1, 0);
      if (up.y > 0.97 && Math.abs(blade(m, 20, 0).x - at(p.head).x) < 0.6) G.arms++;
      G.heel = Math.max(G.heel, boxOf(p.footR).min.y - m.y);
      G.out = Math.min(G.out, up.y);
    }
    if (n === 1) {
      const f = way(p.head, 0, 0, 1);
      const yaw = Math.atan2(f.x, f.z);
      G.left = Math.min(G.left, yaw);
      G.right = Math.max(G.right, yaw);
      G.split = Math.max(G.split, Math.abs(p.ears[0].rotation.y + p.ears[1].rotation.y));
    }
    if (n === 2) {
      const mid = p.jar.localToWorld(V(...JAR.mid).multiplyScalar(U));
      G.ear = Math.min(G.ear, mid.distanceTo(p.head.localToWorld(V(-5, 5, 0).multiplyScalar(U))));
      G.jarUp = Math.max(G.jarUp, jar);
      if (jar > 0.4) G.had = Math.max(G.had, mid.distanceTo(p.handL.localToWorld(V(0.8 * U, -2.6 * U, 0))));
    }
    if (n === 3) {
      G.mask = Math.max(G.mask, at(p.mask).distanceTo(at(p.head)));
      G.grip = Math.min(G.grip, p.handL.localToWorld(V(0, -3.4 * U, 0)).distanceTo(p.mask.localToWorld(V(0, 2.6 * U, 8 * U))));
    }
  } });
  assert.ok(did.every((n) => n > 60), `${did} frames of each`);
  assert.ok(G.arms > 60 && G.heel > 0.12 && G.out < 0, `the blade up before his face for ${G.arms} frames, his heel to ${G.heel} m, and the blade down to ${G.out}`);
  assert.ok(G.left < -0.7 && G.right > 0.7 && G.split > 0.8, `he looks ${G.left} and ${G.right}, his ears ${G.split} apart`);
  assert.ok(G.ear < 0.4 && G.jarUp > 1 && G.had < 0.2 && !G.spare, `the jar comes to ${G.ear} m of his ear, ${G.had} from his palm, and is off its hook ${G.spare} frames at other times`);
  assert.ok(G.mask > 0.02 && G.mask < 0.12 && G.grip < 0.2, `the mask gives ${G.mask} m, his hand is ${G.grip} from it`);
  assert.ok(seen.emit.length > 200, 'and sand runs out of him all the while');
});

test('dead, he kneels, lays the blade before him and bows; the mask comes off him, and its lamps go out last', () => {
  for (const side of [1, -1]) {
    const m = jackal('chase');
    run(m, 1);
    const p = m.model.parts;
    kill(m, side);
    const T = {};
    let low = 9;
    run(m, 4, { seen: () => {
      const u = m.deadT;
      const f = (k, ok) => { if (!(k in T) && ok) T[k] = +u.toFixed(2); };
      f('blade', boxOf(p.hand).max.y - m.y < 0.4);
      f('off', at(p.mask).distanceTo(at(p.head)) > 0.4);
      f('down', at(p.body).y - m.y < 0.7);
      f('dark', m.model.fire.color.r < 0.1);
      low = Math.min(low, boxOf(m.obj).min.y - m.y);
    } });
    assert.ok(T.blade < T.off && T.off < T.down && T.down < T.dark && T.dark < 3.3, JSON.stringify(T));
    assert.ok(low > -0.1, `side ${side}: ${low} m under the floor`);
    assert.ok(boxOf(m.obj).max.y - m.y < 1.7 && at(p.head).x * side > 1, `he lies ${boxOf(m.obj).max.y - m.y} m high, his head at ${at(p.head).x}`);
    assert.ok(at(p.mask).distanceTo(at(p.head)) > 1 && Math.abs(boxOf(p.mask).min.y - m.y) < 0.06, 'the mask by itself on the floor');
    assert.ok(Math.abs(way(p.mask, 1, 0, 0).y) > 0.8, 'on its side');
    assert.ok(m.lasts > 4, `${m.lasts} s`);
  }
});
