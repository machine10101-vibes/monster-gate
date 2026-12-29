import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { END, FALLS, MOTES, READER_KIND, dayNow } from '../src/entities/grand/mobs/starReader.js';
import { ASTRO, READER_U as U, STAFF, starReaderForm } from '../src/entities/grand/starReaderForm.js';
import { strokeOf } from '../src/entities/blow.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { turnBolt } from '../src/systems/boltArt.js';
import { buildProjectileMesh } from '../src/systems/skillfx.js';

/** The Lost Star-Reader's body (src/entities/grand/starReaderForm.js) and how it moves (src/entities/grand/mobs/starReader.js). */
const TYPE = 'starreader';
const TAU = Math.PI * 2;
const DT = 1 / 60;
const real = Date.now;
let clock = 1798286000000;
test.beforeEach(() => { clock = 1798286000000; Date.now = () => clock; });
test.afterEach(() => { Date.now = real; });

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const reader = (stateN = 1, spawnProjectile = () => {}) => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, TYPE, 0, 0);
  return Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, y: 0, serverAuthoritative: true, serverId: 'orrery_test_1', stateN });
};
/** It is told that it is in `state`, and goes on so for `secs`: `each(seconds into it)`. */
function told(m, state, secs, each, speed = 0) {
  m.stateN++;
  m.applyServerAnimState(state);
  for (let i = 0; i < Math.round(secs / DT); i++) {
    clock += 1000 * DT;
    m.t += DT;
    m.z += speed * DT;
    m.animate(DT, 9);
    m.obj.updateMatrixWorld(true);
    each?.(i * DT);
  }
  return m;
}
const at = (g, x = 0, y = 0, z = 0) => g.localToWorld(V(x, y, z).multiplyScalar(U));
const way = (g, x, y, z) => V(x, y, z).transformDirection(g.matrixWorld);
const box = (g) => new THREE.Box3().setFromObject(g, true);
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
/** Which way it looks; where its face is; the end of its staff; and the middle of its astrolabe. */
const looks = (m) => way(m.model.parts.head, 0, 0, 1);
const face = (m) => at(m.model.parts.head, 0, 5, 5);
const tip = (m) => at(m.model.parts.hand, 0, STAFF.star, 0);
const disc = (m) => at(m.model.parts.astro, 0, ASTRO.mid, 2.2);
const M = new THREE.Matrix4();
/** Where each of its stars is, and how big: the great ones, then the one it drops and the one it throws. */
const stars = (m) => Array.from({ length: MOTES }, (_, i) => { const o = m.model.motes[0]; o.getMatrixAt(i, M); return { at: V().setFromMatrixPosition(M).applyMatrix4(o.matrixWorld), big: V().setFromMatrixColumn(M, 0).length() }; });
const [LOOSE, THROWN] = [MOTES - 2, MOTES - 1];
/** One of its two shots from beginning to end: `seen(m, s)`, s seconds from where it goes. */
function shot(n, seen, spawn) {
  const m = reader(1, spawn);
  told(m, 'chase', 1);
  while (strokeOf({ ...m, blow: { n: m.stateN + 1 } }, 2) !== n) m.stateN++;
  let s = -0.8;
  for (const [state, secs] of [['windup', 0.8], ['attack', 0.35], ['recover', 1.6]]) told(m, state, secs, () => { s += DT; seen(m, s); });
  return m;
}
/** What it does by itself in `secs`: `seen(m, habit, how far into it)`, whenever it is wholly about one of them. */
function minding(secs, seen) {
  const m = reader();
  m.t = 0;
  m.applyServerAnimState('idle');
  const did = new Set();
  for (let i = 0; i < secs * 60; i++) {
    clock += 1000 * DT;
    m.t += DT;
    m.animate(DT, 9);
    if (i % 2) continue;
    const n = READER_KIND.habits.indexOf(m.fighting.one);
    m.obj.updateMatrixWorld(true);
    if (n < 0 || m.fighting.habit < 0.95) { seen(m, -1, 0); continue; }
    did.add(n);
    seen(m, n, m.carriage.into);
  }
  assert.deepEqual([...did].sort(), [0, 1, 2, 3], 'it has been about all it does');
}

test('it is a robe and a hood with the sky in them, a chart behind, an astrolabe at its wrist and a sextant for a staff', () => {
  const [a, b] = [MONSTER_BUILDERS[TYPE](), MONSTER_BUILDERS[TYPE]()];
  a.root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'its wrists and ankles are its own');
  const p = a.parts;
  for (const k of ['globe', 'chart', 'astro', 'rete', 'rule', 'pole', 'scrolls', 'ribbon', 'sleeveL', 'sleeveR', 'skirts', 'gun']) assert.ok(p[k], k);
  const tris = meshes(a.root).reduce((n, o) => n + o.geometry.index.count / 3, 0);
  assert.ok(tris > 30000 && tris < 55000, `${tris} triangles`);
  assert.equal(meshes(p.body)[0].geometry, meshes(b.parts.body)[0].geometry, 'they share the carving');
  assert.notEqual(a.moteFire, b.moteFire, 'and each has its own light');
  assert.ok(a.motes.every((o) => o.isInstancedMesh && o.count === MOTES));
  // What it has for a face is all dark and stars, that take no light from the hall.
  assert.ok(meshes(p.globe).every((o) => o.material === a.fire));
  const [hood, globe] = [box(p.head), box(p.globe)];
  assert.ok(globe.min.y > hood.min.y - 0.02 && globe.max.y < hood.max.y, 'it is inside the hood');
  assert.ok(at(p.chart).z < at(p.globe).z - 0.1 && box(p.chart).max.x > 0.35, 'and the chart is behind that, and wider');
});

test('it looks at the sky, whatever it is about; and for you it brings its face down, and two of the stars look', () => {
  for (const [state, speed] of [['idle', 0], ['wander', 1.1]]) {
    const m = told(reader(), state, 2, null, speed);
    told(m, state, 3, () => { if (!(m.fighting.habit > 0)) assert.ok(looks(m).y > 0.55, `${state}: it looks ${looks(m).y} up`); }, speed);
  }
  const m = told(reader(), 'chase', 1.6);
  assert.ok(Math.abs(looks(m).y) < 0.3 && looks(m).z > 0.85, `it looks ${looks(m).toArray()}`);
  const eyes = stars(m).slice(0, 2);
  for (const [i, e] of eyes.entries()) {
    const v = m.model.parts.head.worldToLocal(e.at.clone()).divideScalar(U);
    assert.ok(v.z > 3.6 && Math.abs(v.x - (i ? 1.55 : -1.55)) < 0.3 && Math.abs(v.y - 5.8) < 0.5, `one is at ${v.toArray()}`);
  }
  assert.ok(Math.min(...eyes.map((e) => e.big)) > 1.2 * Math.max(...stars(m).slice(2, LOOSE).map((e) => e.big)), 'and they are the greatest of them');
});

test('the stars stay where they are, whichever way it turns; and are the same for everybody', () => {
  const sky = (yaw) => {
    clock = 1798286000000;
    const m = reader();
    Object.assign(m, { yaw, vyaw: yaw, prevYaw: yaw });
    m.obj.rotation.y = yaw;
    told(m, 'idle', 1);
    return m.model.parts.globe.getWorldQuaternion(new THREE.Quaternion());
  };
  const north = sky(0);
  for (const yaw of [0.7, 2.4, -1.9]) assert.ok(north.angleTo(sky(yaw)) < 0.03, `turned ${yaw}: ${north.angleTo(sky(yaw))}`);
});

test('its chart goes round once in World 1\'s day', () => {
  const m = told(reader(), 'idle', 1);
  const seen = [];
  for (const add of [0, 300000, 300000, 300000, 300000]) { clock += add; told(m, 'idle', DT); seen.push([dayNow(clock), m.model.parts.chart.rotation.z]); }
  for (const [day, z] of seen) { const off = z + TAU * day; assert.ok(Math.abs(off - TAU * Math.round(off / TAU)) < 0.03, `${day} of the day, and ${-z / TAU} round`); }
  assert.ok(Math.abs(((seen[1][0] - seen[0][0] + 1) % 1) - 0.25) < 0.01, 'a quarter of it in five minutes');
});

test('it takes your height off the astrolabe and lets the star out of that; or it reaches one down and lets it off the end of its staff', () => {
  for (const n of [0, 1]) {
    const seen = [];
    const shots = [];
    shot(n, (m, s) => seen.push({ s, star: stars(m)[THROWN], tip: tip(m), disc: disc(m), face: face(m), up: way(m.model.parts.hand, 0, 1, 0), net: m.model.parts.rete.rotation.z, pole: m.model.parts.pole.scale.x, gun: at(m.model.parts.gun), looks: looks(m) }), (o) => shots.push(o));
    const when = (a, b) => seen.filter((q) => q.s >= a && q.s <= b);
    const [first, ready, gone] = [seen[0], when(-0.12, -0.04), when(0.03, 0.3)];
    assert.ok(ready.every((q) => q.star.big > 0.9), `${n}: there is a star, ${ready[0].star.big}`);
    assert.ok(gone.every((q) => q.star.big < 0.01), 'and it goes');
    assert.ok(seen.every((q) => q.up.y > 0.3), `the staff is never held at the floor: ${Math.min(...seen.map((q) => q.up.y))}`);
    if (n === 0) {
      assert.ok(ready.every((q) => q.star.at.distanceTo(q.disc) < 0.08), 'in the middle of the astrolabe');
      assert.ok(ready.every((q) => Math.abs(q.disc.y - q.face.y) < 0.4 && q.disc.z > q.face.z + 0.1), `that is before its face: ${ready[0].disc.toArray()}, ${ready[0].face.toArray()}`);
      assert.ok(Math.abs(ready.at(-1).net - first.net) > 6, `the net of it has gone ${(ready.at(-1).net - first.net) / TAU} times round`);
      assert.ok(Math.abs(when(0.05, 0.1).at(-1).net - when(0, 0.05)[0].net) < 0.2, 'and stands still as the star goes');
      assert.ok(Math.max(...gone.map((q) => q.disc.z)) > ready[0].disc.z + 0.2, 'it is held out at you');
    } else {
      assert.ok(when(-0.62, -0.5).every((q) => q.star.at.y > q.tip.y + 1) && when(-0.44, -0.2).every((q) => q.looks.y > 0.4), 'one is over the staff, and it looks up to it');
      assert.ok(ready.every((q) => q.star.at.distanceTo(q.tip) < 0.12), 'and comes down to the end of that');
      assert.ok(ready[0].tip.y > first.tip.y + 0.4, `which goes up ${ready[0].tip.y - first.tip.y} m`);
      assert.ok(Math.min(...gone.map((q) => q.tip.y)) < ready[0].tip.y - 0.6 && Math.max(...gone.map((q) => q.tip.z)) > ready[0].tip.z + 0.6, 'and down at you');
      assert.ok(when(0.2, 0.4).every((q) => q.pole < 0.4) && seen.at(-1).pole > 0.85, `the light at the end of it is spent, ${when(0.2, 0.4)[0].pole}, and comes back, ${seen.at(-1).pole}`);
    }
    assert.equal(shots.length, 1);
    const [o] = shots;
    assert.equal(o.kind, 'starbolt');
    const from = Math.min(...seen.filter((q) => Math.abs(q.s) < 0.07).map((q) => q.gun.distanceTo(V(o.x, o.y, o.z))));
    assert.ok(from < 0.5, `it starts ${from} m from where it was`);
  }
});

test('what flies at you is the very star', () => {
  const g = buildProjectileMesh({ kind: 'starbolt', vx: 0, vy: -1, vz: 12 });
  const geos = new Set(['pole', 'mote'].flatMap((k) => Object.values(starReaderForm().geos[k])));
  assert.ok(meshes(g).length === 4 && meshes(g).every((o) => geos.has(o.geometry)));
  const small = meshes(g)[1];
  const was = small.getWorldPosition(V());
  turnBolt(g, 0.3);
  g.updateMatrixWorld(true);
  assert.ok(small.getWorldPosition(V()).distanceTo(was) > 0.02, 'and what follows it goes round behind');
});

test('it goes by its staff, which stands on the floor; and the astrolabe hangs straight down from its wrist', () => {
  for (const [state, speed] of [['idle', 0], ['wander', 1.1], ['chase', 3]]) {
    const m = told(reader(), state, 1.5, null, speed);
    let low = 9;
    told(m, state, 4, () => {
      const y = box(m.model.parts.hand).min.y;
      low = Math.min(low, y);
      assert.ok(y > -0.01, `${state}: its foot is ${y} m up`);
      if (m.fighting.habit > 0) return;
      assert.ok(way(m.model.parts.hand, 0, 1, 0).y > 0.93, `${state}: it is ${way(m.model.parts.hand, 0, 1, 0).y} upright`);
      assert.ok(way(m.model.parts.astro, 0, 1, 0).y > 0.85, `${state}: it hangs ${way(m.model.parts.astro, 0, 1, 0).y}`);
    }, speed);
    if (state !== 'chase') assert.ok(low < 0.05, `${state}: it comes down to ${low} m`);
  }
});

test('left alone it takes a reading, counts them and loses its place, tells your fortune, and drops one, and puts it back', () => {
  const G = { over: -9, near: 9, pokes: 0, was: 0, side: [9, -9], down: 9, no: [9, -9], out: 9, held: 0, back: 9, low: 9 };
  minding(320, (m, n, u) => {
    G.low = Math.min(G.low, box(m.model.parts.hand).min.y);
    if (n === 0 && u > 0.36 && u < 0.56) { G.over = Math.max(G.over, disc(m).y - face(m).y); G.near = Math.min(G.near, disc(m).distanceTo(face(m))); }
    if (n === 1) {
      const y = tip(m).y;
      if (y > 3.3 && G.was <= 3.3) G.pokes++;
      G.was = y;
      if (u > 0.16 && u < 0.5) G.side = [Math.min(G.side[0], tip(m).x), Math.max(G.side[1], tip(m).x)];
    }
    if (n === 2 && u > 0.3 && u < 0.7) { G.down = Math.min(G.down, looks(m).y); if (u > 0.48 && u < 0.62) G.no = [Math.min(G.no[0], looks(m).x), Math.max(G.no[1], looks(m).x)]; }
    if (n === 3) {
      const s = stars(m)[LOOSE];
      if (u < FALLS.out[0] || u > FALLS.in + 0.04) { assert.ok(s.big < 0.01, `at ${u} there is none out`); return; }
      const palm = at(m.model.parts.handL, 0.8, -2, 0);
      if (u > FALLS.held + 0.03 && u < 0.5) { assert.ok(s.big > 0.9 && s.at.distanceTo(palm) < 0.2, `it is ${s.at.distanceTo(palm)} m from its palm`); G.held++; }
      if (u > FALLS.held && u < 0.5) G.out = Math.min(G.out, s.at.y - face(m).y);
      if (u > FALLS.lifts[1] && u < FALLS.in + 0.02) G.back = Math.min(G.back, s.at.distanceTo(face(m)));
    }
  });
  assert.ok(G.over > 0.05 && G.near < 0.75, `the astrolabe comes ${G.over} m over its face, and ${G.near} m from it`);
  assert.ok(G.side[1] - G.side[0] > 0.5, `it counts from ${G.side}`);
  assert.ok(G.down < 0.05 && G.no[1] - G.no[0] > 0.3, `it looks you in the face, ${G.down}, and shakes its head ${G.no}`);
  assert.ok(G.held > 40 && G.out < -0.2 && G.back < 0.35, `it falls ${G.out} m, is held for ${G.held}, and goes back to within ${G.back} m`);
  assert.ok(G.low > -0.01, `its staff is never in the floor: ${G.low}`);
});

test('struck, its hood goes back and its chart round', () => {
  const m = told(reader(), 'chase', 1.5);
  const [was, z] = [looks(m).y, m.model.parts.chart.rotation.z];
  Object.assign(m, { hitT: 0.34, flashDir: V(0, 0, -1) });
  let [up, round] = [-9, 0];
  told(m, 'chase', 0.6, () => { up = Math.max(up, looks(m).y); round = Math.max(round, Math.abs(m.model.parts.chart.rotation.z - z)); });
  assert.ok(up > was + 0.1 && round > 0.4, `${up - was}, and ${round}`);
});

test('dead, there is nobody in the robe: the stars go up out of it and stand over it a while; its slippers stay, and its chart rolls off', () => {
  for (const side of [1, -1]) {
    const m = told(reader(), 'chase', 1);
    const p = m.model.parts;
    const [y, feet] = [m.y, ['footL', 'footR'].map((k) => at(p[k]))];
    const staff = tip(m).y;
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    let low = 9;
    const lines = [];
    const T = {};
    for (let i = 0; i < 4.2 * 60; i++) {
      clock += 1000 * DT;
      m.deadAnim(DT);
      m.obj.updateMatrixWorld(true);
      const u = m.deadT;
      if (i % 4 === 0) for (const o of [p.body, p.skirts, p.head, p.hand, p.chart, p.scrolls]) low = Math.min(low, box(o).min.y - m.y);
      m.model.threads[0].getMatrixAt(4, M);
      if (V().setFromMatrixColumn(M, 1).length() > 1) lines.push(u);
      if (u > 2.2 && !T.up) T.up = stars(m).slice(0, LOOSE);
      if (u > 1.4 && !T.heap) T.heap = [box(p.body).max.y - m.y, box(p.skirts).max.y - m.y];
    }
    assert.ok(T.up.every((s) => s.at.y - m.y > 1.9 && s.big > 0.8), `they are ${T.up.map((s) => (s.at.y - m.y).toFixed(1))} m up`);
    assert.ok(lines[0] > END.goes[1] && lines.at(-1) < END.fades[1], `and joined from ${lines[0]} to ${lines.at(-1)}`);
    assert.ok(stars(m).every((s) => s.big < 0.01) && p.globe.scale.x < 0.01, 'and then there are none, and none in the hood');
    assert.ok(T.heap[0] < 0.85 && T.heap[1] < 0.4, `what it had on is ${T.heap} m high`);
    for (const [i, k] of ['footL', 'footR'].entries()) assert.ok(at(p[k]).distanceTo(feet[i]) < 0.5 && way(p[k], 0, 1, 0).y > 0.98, `${k} stands where it stood`);
    assert.ok(Math.abs(way(p.chart, 0, 0, 1).y) > 0.98 && at(p.chart).y - m.y < 0.12, `the chart lies flat, ${at(p.chart).y - m.y} m up`);
    assert.ok(way(p.chart, 0, 0, 1).y > 0.98, 'with its writing up');
    assert.ok(side * at(p.chart).x > 0.6, `off to the side, ${at(p.chart).x} m`);
    assert.ok(box(p.hand).max.y - m.y < 0.4 && staff > 2, `the staff lies on the floor, ${box(p.hand).max.y - m.y} m`);
    assert.ok(low > -0.14, `${low} m in the floor`);
    assert.ok(Number.isFinite(y));
  }
});
