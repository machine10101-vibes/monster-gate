import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { strokeOf } from '../src/entities/blow.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';
import { QUILL, SCALE, SUN_MID, vizierForm } from '../src/entities/sunVizierForm.js';
import { TOMB_U as U } from '../src/entities/tombForm.js';
import { turnBolt } from '../src/systems/boltArt.js';
import { buildProjectileMesh } from '../src/systems/skillfx.js';

const TYPE = 'sunvizier';
const DT = 1 / 60;
// His lights and what comes off them go by World 1's clock: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** The Vizier as World 1 drives him, with nothing round him but flat ground and a hunter. */
function vizier(state = 'idle', { id = 'm1', spawnProjectile = () => {} } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile, screenOf: () => [0, 0, false],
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
const count = (o) => (o.geometry.index.count / 3) * (o.isInstancedMesh ? o.count : 1);
const at = (o) => o.getWorldPosition(V());
const boxOf = (o) => new THREE.Box3().setFromObject(o, true);
const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
const on = (o, x, y, z) => o.localToWorld(V(x, y, z).multiplyScalar(U));
/** What his left fist is shut on; the middle of the sun on his brow. */
const holds = (m) => on(m.model.parts.handL, 1.1, -3.1, 0.2);
const brow = (m) => on(m.model.parts.sun, ...SUN_MID);
/** The outer end of every long feather, his left wing's and then his right's. */
function tips(m) {
  const { quills } = m.model.wings;
  const M = new THREE.Matrix4();
  return Array.from({ length: quills.count }, (_, i) => { quills.getMatrixAt(i, M); return V(0, -QUILL * U, 0).applyMatrix4(M).applyMatrix4(quills.matrixWorld); });
}
const span = (m) => { const x = tips(m).map((q) => q.x); return Math.max(...x) - Math.min(...x); };
/** One of his throws from its first moment: `seen(m, s)` each frame, s seconds from its leaving. */
function cast(kind, seen, more = {}) {
  const wind = 0.8;
  let n = 2;
  while (strokeOf({ type: TYPE, serverId: 'm1', blow: { n } }, strokesOf(TYPE)) !== kind) n++;
  const m = vizier('chase', more);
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
  return m;
}
const kill = (m, side = 1) => Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });

test('he is a falcon in linen and lapis with the sun on his brow, gold wings shut down his back, a staff in one hand and a scale in the other', () => {
  const [a, b] = [MONSTER_BUILDERS[TYPE](), MONSTER_BUILDERS[TYPE]()];
  const tris = meshes(a.root).reduce((n, m) => n + count(m), 0);
  assert.ok(tris > 70000 && tris < 84000, `${tris} triangles`);
  assert.ok(meshes(a.root).length < 40, `${meshes(a.root).length} meshes`);
  for (const k of ['sun', 'rays', 'rod', 'gem', 'cord', 'beam', 'plume', 'heart', 'jaw', 'skirts']) assert.ok(a.parts[k], k);
  assert.equal(a.wings.quills.geometry, b.wings.quills.geometry, 'they share the carving');
  assert.equal(new Set([a.fire, a.sun, a.gem, b.fire, b.sun, b.gem]).size, 6, 'his eyes, the sun and the staff each burn by themselves');
  assert.ok(!JOINT_TYPES.includes(TYPE));
  const m = vizier();
  run(m, 0.5);
  const top = boxOf(m.model.parts.sun).max.y;
  assert.ok(top > 5.2 && top < 6, `the sun stands ${top} m up`);
  assert.ok(span(m) < 2.4, `${span(m)} m across with his wings shut`);
  const [t, back] = [tips(m), way(m.model.parts.body, 0, 0, -1)];
  assert.ok(t.every((q) => q.clone().sub(at(m.model.parts.body)).dot(back) > 0.1), 'behind him');
  assert.ok(Math.min(...t.map((q) => q.y)) - m.y > 0.15, `and clear of the floor: ${Math.min(...t.map((q) => q.y)) - m.y}`);
});

test('the scale hangs plumb from his fist whatever he does, and never touches the floor or him', () => {
  for (const [state, speed] of [['idle', 0], ['wander', 1.2], ['chase', 3.1]]) {
    const m = vizier(state);
    run(m, 1.5, { speed });
    const p = m.model.parts;
    let [down, n] = [0, 0];
    run(m, 6, { speed, seen: () => {
      const long = holds(m).distanceTo(at(p.beam));
      assert.ok(Math.abs(long - SCALE.hang * U * m.baseScale) < 0.02, `${state}: ${long} m of cord`);
      assert.ok(at(p.beam).sub(holds(m)).normalize().y < (speed > 2 ? -0.95 : -0.97), `${state}: it hangs at ${at(p.beam).sub(holds(m)).normalize().y}`);
      const ends = [-1, 1].map((k) => on(p.beam, k * SCALE.arm, -0.8, 0));
      p.pans.forEach((o, i) => {
        assert.ok(at(o).distanceTo(ends[i]) < 0.02, `${state}: pan ${i} is on its end of the beam`);
        assert.ok(way(o, 0, 1, 0).y > (speed > 2 ? 0.9 : 0.96), `${state}: and level: ${way(o, 0, 1, 0).y}`);
        assert.ok(boxOf(o).min.y - m.y > 0.4, `${state}: ${boxOf(o).min.y - m.y} m up`);
      });
      if (m.fighting.habit > 0) return;
      down += at(p.pans[0]).y - at(p.pans[1]).y;
      n++;
    } });
    assert.ok(down / n > 0.05, `${state}: the heart is the heavier, by ${down / n} m`);
  }
});

test('his head is a bird’s: it hangs back at every step and catches up all at once, and looks from one thing to the next in jerks', () => {
  const m = vizier('wander');
  run(m, 2, { speed: 1.2 });
  let [slow, all, fast, was] = [0, 0, 0, null];
  run(m, 6, { speed: 1.2, seen: () => {
    const z = at(m.model.parts.head).z;
    if (was != null) { const v = (z - was) / DT; all++; if (v < 0.8) slow++; fast = Math.max(fast, v); }
    was = z;
  } });
  assert.ok(slow / all > 0.5 && fast > 2.2, `at 1.2 m/s it goes slower than 0.8 for ${Math.round((100 * slow) / all)} of every 100 frames, and at ${fast} at its quickest`);
  // Standing: it is still most of the time, and when it goes it goes quickly.
  const q = vizier();
  run(q, 1);
  let [rest, quick, n, last] = [0, 0, 0, null];
  run(q, 40, { seen: () => {
    if (q.fighting.habit > 0) { last = null; return; }
    const f = way(q.model.parts.head, 0, 0, 1);
    if (last) { const v = last.angleTo(f) / DT; n++; if (v < 0.25) rest++; quick = Math.max(quick, v); }
    last = f;
  } });
  assert.ok(rest / n > 0.6 && quick > 4, `at rest ${Math.round((100 * rest) / n)} frames in 100; ${quick} rad/s at its quickest`);
});

test('he weighs whoever it is, and the pan goes down; and the noon goes from the head of his staff, or he opens his wings and bows and it goes from his brow', () => {
  assert.equal(strokesOf(TYPE), 2);
  for (const kind of [0, 1]) {
    const seen = [];
    const shots = [];
    let left = null;
    const before = vizier('chase');
    run(before, 1);
    const calm = span(before);
    cast(kind, (m, s) => {
      const p = m.model.parts;
      seen.push({ s, tip: at(p.pans[0]).y - at(p.pans[1]).y, gem: at(p.gem), up: way(p.rod, 0, 1, 0), wide: span(m), lean: way(p.body, 0, 1, 0).z, sun: m.model.sun.color.r, lamp: m.model.gem.color.r, rays: p.rays.scale.x, fist: holds(m) });
      if (s > -0.02 && !left) left = kind ? brow(m) : at(p.gem);
    }, { spawnProjectile: (o) => shots.push(o) });
    assert.equal(shots.length, 1);
    const [o] = shots;
    assert.equal(o.kind, 'noonlance');
    assert.ok(V(o.x, o.y, o.z).distanceTo(left) < 1, `it goes from ${[o.x, o.y, o.z]}, and the light was at ${left.toArray()}`);
    const [drawn, end] = [seen.filter((q) => q.s > -0.3 && q.s < -0.2), seen.filter((q) => q.s > 0 && q.s < 0.16)];
    const most = (all, k) => Math.max(...all.map((q) => q[k]));
    assert.ok(most(drawn, 'tip') > seen[0].tip + 0.25, `the pan goes down: ${seen[0].tip} to ${most(drawn, 'tip')}`);
    if (kind === 0) {
      assert.ok(drawn.every((q) => q.up.y > 0.9) && Math.max(...drawn.map((q) => q.gem.y)) > 5.6, `up: ${Math.max(...drawn.map((q) => q.gem.y))} m`);
      assert.ok(end.at(-1).up.z > 0.9 && Math.abs(end.at(-1).up.y) < 0.35 && end.at(-1).gem.z > 1.6, `and level: ${end.at(-1).up.toArray()}, ${end.at(-1).gem.z} m before him`);
      assert.ok(most(end, 'lamp') > most(seen.slice(0, 5), 'lamp') + 0.3, 'and it blazes');
    } else {
      assert.ok(most(drawn, 'wide') > 5 && most(drawn, 'wide') > 2 * calm, `${calm} m across, and then ${most(drawn, 'wide')}`);
      assert.ok(drawn.at(-1).lean < 0 && end.at(-1).lean > 0.2, `back, and down: ${drawn.at(-1).lean} ${end.at(-1).lean}`);
      assert.ok(most(end, 'sun') > most(seen.slice(0, 5), 'sun') + 0.2 && most(end, 'rays') > 0.85, 'and it blazes, with its rays out');
    }
    const flying = buildProjectileMesh(o);
    const { spear, halo } = vizierForm().geos;
    const has = (geos) => meshes(flying).filter((n) => Object.values(geos).includes(n.geometry));
    assert.ok(has(spear).length && has(halo).length, 'a spear of light with a ring round it');
    const go = V(o.vx, o.vy, o.vz).normalize();
    const ring = has(halo)[0];
    const turns = [];
    for (const age of [0.05, 0.12]) {
      turnBolt(flying, age);
      flying.updateMatrixWorld(true);
      assert.ok(way(has(spear)[0], 0, 0, 1).dot(go) > 0.99 && way(ring, 0, 0, 1).dot(go) > 0.99, 'point first');
      turns.push(way(ring, 0, 1, 0));
    }
    assert.ok(turns[0].angleTo(turns[1]) > 0.4, 'and the ring goes round');
  }
});

test('left alone he eats the heart out of the pan and gets another, preens, opens his wings to the light, and turns his head over to see how far off you are', () => {
  const m = vizier();
  const p = m.model.parts;
  const did = [0, 0, 0, 0];
  const G = { bill: 9, none: 0, stray: 0, again: 0, one: 0, other: 0, wide: 0, over: 1, back: 0 };
  let had = 1;
  run(m, 170, { seen: () => {
    const n = m.fighting?.habit > 0.95 ? m.model.kind.habits.indexOf(m.fighting.one) : -1;
    const heart = p.heart.scale.x;
    if (heart < 0.1 && m.model.kind.habits.indexOf(m.fighting?.one) !== 0) G.stray++;
    if (n === 0) {
      if (heart > 0.6) G.bill = Math.min(G.bill, at(p.heart).distanceTo(on(p.head, 0, 2, 6.2)));
      if (heart < 0.1) G.none++;
    }
    if (had < 0.1 && heart >= 0.1) G.again++;
    had = heart;
    if (n < 0) return;
    did[n]++;
    const mid = at(p.body).x;
    const t = tips(m).map((q) => Math.abs(q.x - mid));
    const [a, b] = [Math.max(...t.slice(0, t.length / 2)), Math.max(...t.slice(t.length / 2))];
    if (n === 1 && a - b > G.one - G.other) { G.one = a; G.other = b; G.back = Math.abs(way(p.head, 0, 0, 1).x); }
    if (n === 2) G.wide = Math.max(G.wide, span(m));
    if (n === 3) G.over = Math.min(G.over, way(p.head, 0, 1, 0).y);
  } });
  assert.ok(did.every((n) => n > 60), `${did} frames of each`);
  assert.ok(G.bill < 0.03 && G.none > 20 && G.again >= 1 && !G.stray, `in his bill (${G.bill} m), gone for ${G.none} frames, and back ${G.again} times; ${G.stray} at other times`);
  assert.ok(G.one > G.other + 0.4 && G.back > 0.7, `one wing out: ${G.one} and ${G.other} m; his bill is turned ${G.back} to it`);
  assert.ok(G.wide > 5, `both of them: ${G.wide} m`);
  assert.ok(G.over < 0.2, `his head goes over to ${G.over}`);
});

test('dead he goes down on his knees and then on his face with his wings spread on the floor, and the sun drops off his brow, rolls away, and goes out', () => {
  for (const side of [1, -1]) {
    const m = vizier('chase');
    run(m, 1);
    const p = m.model.parts;
    kill(m, side);
    const T = {};
    const track = [];
    let low = 9;
    let level = 9;
    run(m, 4.2, { seen: () => {
      const u = m.deadT;
      const f = (k, ok) => { if (!(k in T) && ok) T[k] = +u.toFixed(2); };
      const sun = brow(m);
      if (u < 0.5) level = Math.min(level, Math.abs(at(p.pans[0]).y - at(p.pans[1]).y));
      f('knees', at(m.model.walk.legs[0].knee).y - m.y < 0.5);
      f('face', on(p.head, 0, 1.6, 6.8).y - m.y < 0.5);
      f('off', sun.distanceTo(at(p.head)) > 2);
      f('flat', 'off' in T && Math.abs(way(p.sun, 0, 0, 1).y) > 0.98);
      f('dark', m.model.sun.color.r < 0.1);
      if (u > 1.15) track.push(sun);
      if (Math.round(u * 60) % 4 === 0) low = Math.min(low, boxOf(m.obj).min.y - m.y);
    } });
    assert.ok(level < 0.06, `for once it comes level: ${level} m`);
    assert.ok(T.knees < T.face && T.face < 1.6 && T.off < T.flat && T.flat < T.dark && T.dark < 3.5, JSON.stringify(T));
    const gone = track.at(-1).distanceTo(track[0]);
    assert.ok(gone > 1 && gone < 4, `it rolls ${gone} m`);
    assert.ok(track.slice(-30).every((q) => q.distanceTo(track.at(-1)) < 0.02), 'and lies still');
    assert.ok(low > -0.1, `side ${side}: ${low} m under the floor`);
    assert.ok(boxOf(p.body).max.y - m.y < 2.2, `he lies ${boxOf(p.body).max.y - m.y} m high`);
    const t = tips(m);
    assert.ok(span(m) > 5 && t.every((q) => q.y - m.y < 0.35 && q.y - m.y > -0.05), `his wings lie ${span(m)} m across, ${Math.max(...t.map((q) => q.y - m.y))} m up at most`);
    for (const k of ['beam', 'plume', 'heart']) assert.ok(boxOf(p[k]).min.y - m.y > -0.08 && boxOf(p[k]).min.y - m.y < 0.15, `${k} on the floor: ${boxOf(p[k]).min.y - m.y}`);
    assert.ok(m.lasts > 3.9, `${m.lasts} s`);
  }
});

test('a picture of him has his eyes open and his scale in his hand', () => {
  const m = MONSTER_BUILDERS[TYPE]();
  m.root.updateMatrixWorld(true);
  assert.ok(m.fire.color.r > 0.6 && m.sun.color.r > 0.5, `${m.fire.color.r} ${m.sun.color.r}`);
  assert.ok(Math.abs(on(m.parts.handL, 1.1, -3.1, 0.2).distanceTo(at(m.parts.beam)) - SCALE.hang * U) < 0.01);
});
