import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_MOBS } from '../src/data/greatMobs.js';
import { BELL, EYE, HUSK_U as U } from '../src/entities/graveHuskForm.js';
import { strokeOf } from '../src/entities/blow.js';
import { HUSK_KIND } from '../src/entities/graveHusk.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';

const TYPE = 'gravehusk';
const DT = 1 / 60;
// Its bell goes by World 1's clock: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** What the effects are told to throw up: every spark as [x, y, z, colour]. */
const hears = () => {
  const emit = [];
  return { emit, fx: new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : (...a) => { if (k === 'emit') emit.push([a[0], a[1], a[2], a[6]]); return { mesh: new THREE.Object3D() }; }) }) };
};
/** A Husk as World 1 drives it, with nothing round him but flat ground and a hunter. */
function husk(state = 'idle', { fx = quiet(), id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx, vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, screenOf: () => [0, 0, false],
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
/** The lowest of all of it that is to be seen. */
const lowest = (m) => {
  let low = 9;
  m.obj.traverseVisible((o) => { if (o.isMesh) low = Math.min(low, boxOf(o).min.y); });
  return low - m.y;
};
const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
const on = (o, x, y, z) => o.localToWorld(V(x, y, z).multiplyScalar(U));
/** Where the ends of its fingers are, before it and to the side (`x` its right), and over the floor. */
const claw = (m, k) => { const v = at(m.model.parts[`tip${k}`]); return V(v.x - m.x, v.y - m.y, v.z - m.z).applyAxisAngle(V(0, 1, 0), -m.yaw); };
const palm = (m, k) => on(m.model.parts[`hand${k}`], 0, -3.2, 0);
const eye = (m) => on(m.model.parts.head, EYE[0], EYE[1], EYE[2] + 0.75);
const chin = (m) => on(m.model.parts.jaw, 0, -3.5, 2);
/** The number of one of its blows in a row of them, and that blow from its first moment: `seen(m, s)` each frame, s seconds from its landing. */
function strike(kind, seen, { rest = 0, ...more } = {}) {
  const wind = 0.8;
  let n = 2;
  while (strokeOf({ type: TYPE, serverId: 'm1', blow: { n } }, strokesOf(TYPE)) !== kind) n++;
  const m = husk('chase', more);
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
  if (rest) {
    m.stateN++;
    m.applyServerAnimState('recover');
    run(m, rest, { seen: each });
  }
  return m;
}
const kill = (m, side = 1) => Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });

test('it is a dead man in his burying shirt, with a coin on one eye, his own lid on his back and the bell on it', () => {
  const [a, b] = [MONSTER_BUILDERS[TYPE](), MONSTER_BUILDERS[TYPE]()];
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  assert.ok(tris > 30000 && tris < 40000, `${tris} triangles`);
  for (const k of ['skirts', 'coin', 'lid', 'bell', 'clapper', 'jaw', 'tipL', 'tipR']) assert.ok(a.parts[k], k);
  assert.equal(meshes(a.parts.body)[0].geometry, meshes(b.parts.body)[0].geometry, 'they share the carving');
  assert.notEqual(a.fire, b.fire, 'and each has a light of its own');
  assert.ok(!JOINT_TYPES.includes(TYPE));
  assert.deepEqual(a.parts.strikers.map((q) => [q.node, q.kind]), [[a.parts.handR, 'claw'], [a.parts.handL, 'claw']], 'it strikes with its nails');
  const m = husk();
  run(m, 1);
  const p = m.model.parts;
  const top = boxOf(p.bell).max.y;
  assert.ok(top > 2.6 && top < GREAT_MOBS[TYPE].plateY, `its bell hangs ${top} m up, under its name at ${GREAT_MOBS[TYPE].plateY}`);
  assert.ok(at(p.lid).z < at(p.body).z && way(p.lid, 0, 1, 0).y > 0.85, 'the lid is behind it, and upright');
  assert.ok(at(p.coin).distanceTo(eye(m)) < 0.01, 'the coin is on its eye');
  assert.ok(boxOf(p.skirts).min.y > 0.1, `its shirt comes to ${boxOf(p.skirts).min.y} m of the floor`);
});

test('the bell hangs straight whatever it does, and its string goes from that to its wrist in one piece', () => {
  for (const [state, speed] of [['idle', 0], ['wander', 1.2], ['chase', 0], ['chase', 4.1]]) {
    const m = husk(state);
    run(m, 1.5, { speed });
    const p = m.model.parts;
    let least = 1;
    run(m, 5, { speed, seen: () => {
      least = Math.min(least, way(p.bell, 0, 1, 0).y);
      const ends = p.string.map((o) => [at(o), on(o, 0, -1, 0)]);
      assert.ok(ends[0][0].distanceTo(on(p.clapper, 0, BELL.tongue - 0.4, 0)) < 0.01, `${state} ${speed}: it is made fast to the bell`);
      assert.ok(ends.at(-1)[1].distanceTo(on(p.handL, 0, 0.3, 0.6)) < 0.02, `${state} ${speed}: and to its wrist, ${ends.at(-1)[1].distanceTo(on(p.handL, 0, 0.3, 0.6))} m`);
      for (let i = 1; i < ends.length; i++) assert.ok(ends[i][0].distanceTo(ends[i - 1][1]) < 0.01, `${state} ${speed}: piece ${i}`);
      assert.ok(Math.min(...ends.flat().map((v) => v.y)) > m.y, 'and never under the floor');
    } });
    assert.ok(least > (speed > 4 ? 0.8 : 0.9), `${state} ${speed}: the bell hangs at ${least}`);
  }
});

test('it walks on two legs and comes for you on its hands: each is put down in turn, and stays where it was put', () => {
  const walks = husk('wander');
  run(walks, 2, { speed: 1.2 });
  let low = 9;
  run(walks, 3, { speed: 1.2, seen: (m) => { low = Math.min(low, claw(m, 'L').y, claw(m, 'R').y); } });
  assert.ok(low > 0.12, `walking, its nails are ${low} m over the floor`);
  const m = husk('chase');
  run(m, 3, { speed: 4.1 });
  const D = { L: { down: 0, was: null, still: 0, low: 9, steps: 0 }, R: { down: 0, was: null, still: 0, low: 9, steps: 0 } };
  let [both, n, back] = [0, 0, 0];
  run(m, 6, { speed: 4.1, seen: () => {
    n++;
    let touching = 0;
    for (const k of ['L', 'R']) {
      const q = D[k];
      const v = at(m.model.parts[`tip${k}`]);
      q.low = Math.min(q.low, v.y - m.y);
      // Well down, and not on its way.
      const on = v.y - m.y < 0.085;
      if (on) { q.down++; touching++; if (q.was) q.still += Math.abs(v.z - q.was.z) / DT < 0.3; else q.steps++; }
      q.was = on ? v.clone() : null;
    }
    both += touching > 1;
    back = Math.max(back, way(m.model.parts.body, 0, 1, 0).y);
  } });
  for (const [k, q] of Object.entries(D)) {
    assert.ok(q.down > n * 0.12 && q.steps >= 5, `${k}: down ${q.down} of ${n} frames, ${q.steps} times`);
    assert.ok(q.low > -0.06, `${k}: ${q.low} m under the floor`);
    assert.ok(q.still > q.down * 0.7, `${k}: it stays put in ${q.still} of those ${q.down}`);
  }
  assert.ok(both < n * 0.12, `one and then the other: both at once in ${both} of ${n} frames`);
  assert.ok(back < 0.6, `its back is ${back} upright`);
});

test('it rakes right across from its shoulder, or takes both hands over its head and digs', () => {
  assert.equal(strokesOf(TYPE), 2);
  const seen = [[], []];
  for (const kind of [0, 1]) {
    const m = strike(kind, (o, s) => seen[kind].push({ s, R: claw(o, 'R'), L: claw(o, 'L'), head: at(o.model.parts.head).y - o.y }), { rest: 0.9 });
    assert.ok(m.model.parts.strikers.length === 2);
  }
  const [drawn, end] = [(k) => seen[k].filter((q) => q.s > -0.3 && q.s < -0.2), (k) => seen[k].filter((q) => q.s > 0.02 && q.s < 0.16)];
  const across = Math.max(...drawn(0).map((q) => q.R.x)) - Math.min(...end(0).map((q) => q.R.x));
  assert.ok(across > 2, `its nails go ${across} m across`);
  const lands = seen[0].filter((q) => Math.abs(q.s) < 0.05);
  assert.ok(Math.max(...lands.map((q) => q.R.z)) > 1.1, `and ${Math.max(...lands.map((q) => q.R.z))} m before it`);
  for (const k of ['L', 'R']) {
    assert.ok(drawn(1).some((q) => q[k].y > q.head + 0.4), `${k}: over its head`);
    const low = Math.min(...end(1).map((q) => q[k].y));
    assert.ok(low < 0.2 && low > -0.06, `${k}: into the floor, ${low}`);
    assert.ok(Math.max(...end(1).map((q) => q[k].z)) > 1.3, `${k}: ${Math.max(...end(1).map((q) => q[k].z))} m before it`);
    // And it hauls them back to it, along the floor.
    const drags = seen[1].filter((q) => q.s > 0.06 && q.s < 0.5 && q[k].y < 0.45).map((q) => q[k].z);
    assert.ok(Math.max(...drags) - Math.min(...drags) > 0.5, `${k}: it drags them back ${Math.max(...drags) - Math.min(...drags)} m`);
  }
});

test('left alone it rings and listens, and digs, and offers its coin, and puts its jaw up, which falls', () => {
  const { emit, fx } = hears();
  const m = husk('idle', { fx });
  const p = m.model.parts;
  const did = [0, 0, 0, 0];
  const G = { rung: 0, pulls: 0, hand: null, low: { L: 9, R: 9 }, dug: 0, looks: 0, palm: 9, sides: [0, 0], home: 0, takes: 9, shut: 1, chin: 9 };
  let [n0, was, shutWas, shuts] = [0, 0, false, 0];
  run(m, 260, { seen: () => {
    const h = m.fighting?.habit || 0;
    const n = h > 0.02 ? m.model.kind.habits.indexOf(m.fighting.one) : -1;
    const fresh = emit.length - n0;
    n0 = emit.length;
    if (n !== 2) assert.ok(at(p.coin).distanceTo(eye(m)) < 0.02, `habit ${n}: its coin is on its eye`);
    if (n < 0) return;
    did[n]++;
    if (n === 0) {
      const swings = Math.hypot(p.clapper.rotation.x, p.clapper.rotation.z);
      G.rung = Math.max(G.rung, swings);
      if (swings > 0.2 && was < 0.05) G.pulls++;
      if (swings > 0.2 || swings < 0.05) was = swings;
    }
    if (n === 1 && h > 0.95) {
      for (const k of ['L', 'R']) G.low[k] = Math.min(G.low[k], claw(m, k).y);
      G.dug += fresh;
    }
    if (n === 2) {
      const c = at(p.coin);
      if (c.distanceTo(eye(m)) > 0.6) {
        G.palm = Math.min(G.palm, c.distanceTo(palm(m, 'R')));
        assert.ok(c.distanceTo(palm(m, 'R')) < 0.3, `the coin is ${c.distanceTo(palm(m, 'R'))} m from its palm`);
        if (h > 0.9) { G.sides[0] = Math.max(G.sides[0], c.x - m.x); G.sides[1] = Math.min(G.sides[1], c.x - m.x); }
        if (h > 0.9) G.flat = Math.max(G.flat ?? 0, Math.abs(way(p.coin, 0, 0, 1).y));
      } else G.takes = Math.min(G.takes, at(p.tipR).distanceTo(eye(m)));
    }
    if (n === 3) {
      const shut = p.jaw.rotation.x < 0.1;
      if (shut && !shutWas) shuts++;
      shutWas = shut;
      G.chin = Math.min(G.chin, at(p.tipR).distanceTo(chin(m)));
    }
  } });
  assert.ok(did.every((n) => n > 200), `${did} frames of each`);
  const times = (n) => Math.round(did[n] / (HUSK_KIND.beat.every * 60 * 0.9));
  assert.ok(G.rung > 0.25 && G.pulls >= 3 * times(0), `it rings ${G.pulls} times in ${times(0)}, at ${G.rung}`);
  assert.ok(G.low.L < 0.12 && G.low.R < 0.12 && G.low.L > -0.06 && G.low.R > -0.06, `both hands to the floor: ${G.low.L}, ${G.low.R}`);
  assert.ok(G.dug > 60, `and ${G.dug} clods out of it`);
  assert.ok(G.takes < 0.35, `its fingers come to ${G.takes} m of its eye`);
  assert.ok(G.sides[0] > 0.5 && G.sides[1] < 0.3 && G.sides[0] - G.sides[1] > 0.7 && G.flat > 0.9, `it holds it out on one side and the other: ${G.sides}, lying ${G.flat} flat`);
  assert.ok(G.chin < 0.35 && shuts >= 2 * times(3), `its fingers come to ${G.chin} m of its chin, and the jaw is shut ${shuts} times in ${times(3)}`);
  assert.ok(p.jaw.rotation.x > 0.1, 'and it is open');
});

test('dead, it hears the bell, and lies back on its lid and folds its hands, and its light goes out', () => {
  for (const side of [1, -1]) {
    const { emit, fx } = hears();
    const m = husk('chase', { fx });
    run(m, 1);
    const p = m.model.parts;
    kill(m, side);
    const T = {};
    let [low, rings] = [9, 0];
    const n0 = emit.length;
    run(m, 4, { seen: () => {
      const u = m.deadT;
      const f = (k, ok) => { if (!(k in T) && ok) T[k] = +u.toFixed(2); };
      if (u < 0.6) rings = Math.max(rings, Math.abs(p.clapper.rotation.x));
      f('rings', Math.abs(p.clapper.rotation.x) > 0.2);
      f('goes', way(p.lid, 0, 1, 0).y < 0.6);
      f('lies', Math.abs(way(p.lid, 0, 0, -1).y) > 0.995);
      f('folds', [['L', 1], ['R', 1]].every(([k]) => palm(m, k).distanceTo(on(p.body, 0, 8, 5.4)) < 0.2));
      f('shuts', u > 1.5 && p.jaw.rotation.x < 0.02);
      f('cold', m.model.fire.color.r < 0.1);
      if (u > 0.1) low = Math.min(low, lowest(m));
    } });
    assert.ok(T.rings < 0.3 && T.rings < T.goes && T.goes < T.lies && T.lies < T.folds && T.folds < T.shuts + 0.2 && T.shuts < T.cold && T.cold < 3.4, JSON.stringify(T));
    assert.ok(low > -0.06, `side ${side}: ${low} m under the floor`);
    assert.ok(way(p.lid, 0, 0, -1).y < -0.995 && boxOf(p.lid).min.y - m.y < 0.05, 'it is on its lid, and that is on the floor');
    assert.ok(way(p.head, 0, 0, 1).y > 0.9, 'it looks up');
    assert.ok(at(p.coin).distanceTo(eye(m)) < 0.01, 'with what it has for the ferryman');
    for (const k of ['L', 'R']) assert.ok(Math.abs(way(p[`hand${k}`], 0, -1, 0).y) < 0.3, `${k}: its hand lies flat, ${way(p[`hand${k}`], 0, -1, 0).y}`);
    assert.ok(emit.length - n0 > 30, `and it goes up: ${emit.length - n0}`);
    assert.ok(Math.max(...p.string.map((o) => at(o).y)) - m.y < 1.4, 'the string lies with it');
    assert.ok(m.lasts > 3.9, `${m.lasts} s`);
  }
});
