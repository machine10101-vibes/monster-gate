import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_MOBS } from '../src/data/greatMobs.js';
import { strokeOf } from '../src/entities/blow.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { FLITS } from '../src/entities/mothCaller.js';
import { LAMP, MOTH_U as U, STAFF, mothCallerForm } from '../src/entities/mothCallerForm.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';
import { turnBolt } from '../src/systems/boltArt.js';
import { buildProjectileMesh } from '../src/systems/skillfx.js';

/** The Moth-Caller's body (src/entities/mothCallerForm.js) and what it does with it (src/entities/mothCaller.js). */
const TYPE = 'mothcaller';
const DT = 1 / 60;
// The small moths go round by World 1's clock: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** A Caller as World 1 drives it, with nothing round it but flat ground and a hunter. */
function caller(state = 'idle', { spawnProjectile = () => {} } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, TYPE, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, t: 0, serverAuthoritative: true, serverId: 'm1', stateN: 1 });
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
const at = (o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z).multiplyScalar(U));
const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
const boxOf = (o) => new THREE.Box3().setFromObject(o, true);
const light = (m) => at(m.model.parts.lamp, 0, LAMP.mid, 0);
const palm = (m) => at(m.model.parts.handL, 0, -2, 0);
const face = (m) => at(m.model.parts.head, 0, 5, 5);
const bright = (mat) => mat.color.r;
/** Where each of the small ones is, and how big. */
const M = new THREE.Matrix4();
const flits = (m) => Array.from({ length: FLITS }, (_, i) => { const o = m.model.flits[0]; o.getMatrixAt(i, M); return { at: V().setFromMatrixPosition(M).applyMatrix4(o.matrixWorld), big: V().setFromMatrixColumn(M, 0).length() }; });
const out = (m) => flits(m).filter((f) => f.big > 0.2);
/** How far apart the tips of its two fore wings are. */
const span = (m) => at(m.model.parts.wingL, 4, -31, 0).distanceTo(at(m.model.parts.wingR, -4, -31, 0));
/** One of its two casts from the first moment: `seen(m, s)` each frame, s seconds from its leaving. */
function cast(kind, seen, { rest = 0, ...more } = {}) {
  const wind = 0.8;
  let n = 2;
  while (strokeOf({ type: TYPE, serverId: 'm1', blow: { n } }, strokesOf(TYPE)) !== kind) n++;
  const m = caller('chase', more);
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

test('it is a silk moth in a robe: four wings, two plumes, a pair of hands at prayer, and nine small ones round a lantern', () => {
  const [a, b] = [MONSTER_BUILDERS[TYPE](), MONSTER_BUILDERS[TYPE]()];
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  assert.ok(tris > 38000 && tris < 55000, `${tris} triangles`);
  for (const k of ['skirts', 'lamp', 'wingL', 'wingR', 'hindL', 'hindR', 'plumeL', 'plumeR', 'palpL', 'palpR', 'midL', 'midR', 'sleeveL', 'sleeveR']) assert.ok(a.parts[k], k);
  assert.equal(meshes(a.parts.body)[0].geometry, meshes(b.parts.body)[0].geometry, 'they share the carving');
  assert.equal(new Set([a.fire, a.lampFire, a.flitFire, ...a.eyes, b.lampFire]).size, 8, 'and each light goes out by itself');
  assert.equal(a.flits.length, 2);
  assert.ok(a.flits.every((o) => o.isInstancedMesh && o.count === FLITS));
  assert.ok(!JOINT_TYPES.includes(TYPE));
  const m = caller();
  run(m, 1);
  const { parts: p } = m.model;
  assert.ok(boxOf(p.head).max.y < GREAT_MOBS[TYPE].plateY, 'its name stands over its head');
  for (const k of ['wingL', 'hindR']) assert.ok(boxOf(p[k]).min.y > 0 && at(p[k]).z < at(p.head).z, `${k} is folded down its back, off the floor`);
});

test('the lantern hangs straight down from the branch, out to the side of its face, and the small ones go round that', () => {
  for (const [state, speed] of [['idle', 0], ['wander', 1], ['chase', 3]]) {
    const m = caller(state);
    run(m, 1.5, { speed });
    const { parts: p } = m.model;
    run(m, 5, { speed, seen: () => {
      if (m.fighting.habit > 0) return;
      assert.ok(at(p.lamp).distanceTo(at(p.hand, ...STAFF.lamp)) < 0.001, `${state}: it hangs from the end of it`);
      assert.ok(way(p.lamp, 0, -1, 0).y < -0.85, `${state}: down is ${way(p.lamp, 0, -1, 0).y}`);
      assert.ok(way(p.hand, 0, 1, 0).y > 0.9, `${state}: the staff is ${way(p.hand, 0, 1, 0).y} upright`);
      assert.ok(light(m).x - face(m).x > 0.5, `${state}: the light is ${light(m).x - face(m).x} m to the side`);
      const far = flits(m).map((f) => f.at.distanceTo(light(m)));
      // They are left behind a little when it runs.
      assert.ok(Math.max(...far) < 1.6 && far.every((d) => d > 0.06), `${state}: they are ${far.map((d) => d.toFixed(2))} m from it`);
    } });
  }
});

test('they are called to the light, or on to its palm; four eyes open behind it; and they go from there, all together', () => {
  assert.equal(strokesOf(TYPE), 2);
  for (const kind of [0, 1]) {
    const seen = [];
    const shots = [];
    const m = cast(kind, (o, s) => {
      const f = out(o);
      seen.push({ s, n: f.length, close: Math.max(0, ...f.map((q) => q.at.distanceTo(kind ? palm(o) : light(o)))), light: light(o), palm: palm(o), span: span(o), eyes: Math.min(...o.model.eyes.map(bright)), gun: at(o.model.parts.gun) });
    }, { spawnProjectile: (o) => shots.push(o) });
    assert.ok(m);
    const rest = seen[0];
    const [drawn, end] = [seen.filter((q) => q.s > -0.3 && q.s < -0.2), seen.filter((q) => q.s > 0.02 && q.s < 0.2)];
    const last = drawn.at(-1);
    assert.ok(drawn.every((q) => q.n === FLITS && q.close < 0.95), `${kind}: all of them, within ${last.close} m`);
    assert.ok(last.span > rest.span + 1.2 && last.eyes > rest.eyes + 0.4, `${kind}: its wings go from ${rest.span} to ${last.span} m, their eyes from ${rest.eyes} to ${last.eyes}`);
    assert.ok(end.every((q) => q.n === 0), `${kind}: and they are gone`);
    if (kind === 0) {
      const high = Math.max(...seen.map((q) => q.light.y));
      assert.ok(high > rest.light.y + 0.6, `up goes the light: ${rest.light.y} to ${high}`);
      assert.ok(Math.max(...end.map((q) => q.light.z)) > last.light.z + 0.4 && end.at(-1).light.y < high - 0.6, 'and at you');
    } else assert.ok(Math.max(...end.map((q) => q.palm.z)) > last.palm.z + 0.3, `it puts them out before it: ${last.palm.z} to ${Math.max(...end.map((q) => q.palm.z))}`);
    assert.equal(shots.length, 1);
    const [o] = shots;
    assert.equal(o.kind, 'mothbolt');
    const from = Math.min(...seen.filter((q) => Math.abs(q.s) < 0.06).map((q) => q.gun.distanceTo(V(o.x, o.y, o.z))));
    assert.ok(from < 0.5, `they start ${from} m from where they were`);
    const flying = buildProjectileMesh(o);
    let flock = null;
    flying.traverse((n) => { if (n.name === 'flock') flock = n; });
    assert.equal(flock.children.length, FLITS, 'the very ones');
    const geos = new Set(['flitR', 'flitL'].flatMap((k) => Object.values(mothCallerForm().geos[k])));
    assert.ok(meshes(flock).length && meshes(flock).every((n) => geos.has(n.geometry)));
    const go = V(o.vx, o.vy, o.vz).normalize();
    const places = [];
    for (const age of [0.1, 0.3, 0.55]) {
      turnBolt(flying, age);
      flying.updateMatrixWorld(true);
      for (const c of flock.children) assert.ok(way(c, 0, 0, 1).dot(go) > 0.8 && way(c, 0, 1, 0).y > 0.7, 'noses first and right side up');
      places.push(flock.children[2].getWorldPosition(V()));
    }
    assert.ok(places[0].distanceTo(places[1]) > 0.12, 'and none of them straight');
  }
});

test('they come out of the paper again one after another, and the light with them', () => {
  for (const kind of [0, 1]) {
    const T = [];
    let dark = 9;
    const m = cast(kind, (o, s) => {
      if (s < 0.05) return;
      const n = out(o).length;
      if (n && T[n] == null) T[n] = s;
      dark = Math.min(dark, bright(o.model.lampFire));
    }, { rest: 1.6 });
    assert.ok(T[1] > 0.35 && T[FLITS] < 1.5 && T[FLITS] - T[1] > 0.4, `the first at ${T[1]} s, the last at ${T[FLITS]}`);
    assert.ok(dark < 0.65 && bright(m.model.lampFire) > 0.85, `${dark}, and then ${bright(m.model.lampFire)}`);
  }
});

test('left alone it gets a feeler in the light, holds a service and forgets it, has one of them on its finger, and shows its wings', () => {
  const m = caller();
  const { parts: p } = m.model;
  const did = [0, 0, 0, 0];
  const G = { near: 9, back: 0, side: [0, 0], high: 0, hand: 9, still: 0, wide: 0, floor: 9 };
  let was = V();
  run(m, 280, { seen: () => {
    G.floor = Math.min(G.floor, boxOf(p.hand).min.y);
    const n = m.fighting?.habit > 0.95 ? m.model.kind.habits.indexOf(m.fighting.one) : -1;
    if (n < 0) return;
    did[n]++;
    if (n === 0) {
      const d = Math.min(...['plumeL', 'plumeR'].map((k) => at(p[k], k === 'plumeL' ? -2.6 : 2.6, 12, 0).distanceTo(light(m))));
      G.near = Math.min(G.near, d);
      if (G.near < 0.45) G.back = Math.max(G.back, d);
    }
    if (n === 1) {
      G.side[0] = Math.min(G.side[0], light(m).x - m.x);
      G.side[1] = Math.max(G.side[1], light(m).x - m.x);
      G.high = Math.max(G.high, light(m).y - at(p.head).y);
    }
    if (n === 2) {
      const f = flits(m)[0].at;
      const d = f.distanceTo(at(p.handL, 0.9, -5.6, 0));
      G.hand = Math.min(G.hand, d);
      if (d < 0.12 && f.distanceTo(was) < 0.02) G.still++;
      was = f;
    }
    if (n === 3) G.wide = Math.max(G.wide, span(m));
  } });
  assert.ok(did.every((n) => n > 60), `${did} frames of each`);
  assert.ok(G.near < 0.36 && G.back > 0.9, `it comes to ${G.near} m of the light, and starts back ${G.back}`);
  assert.ok(G.side[0] < -0.2 && G.side[1] > 1 && G.high > 1.1, `the light goes from ${G.side[0]} to ${G.side[1]} m, and ${G.high} m over its chin`);
  assert.ok(G.hand < 0.1 && G.still > 60, `one sits on its finger for ${G.still} frames`);
  assert.ok(G.wide > 3, `its wings open ${G.wide} m`);
  assert.ok(G.floor > -0.02, `the foot of the staff is never under the floor: ${G.floor}`);
});

test('dead, it goes after the lantern, which rolls away; the light goes out, and then the eyes, one by one; and the small ones settle on it', () => {
  for (const side of [1, -1]) {
    const m = caller('chase');
    run(m, 1);
    const { parts: p } = m.model;
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    const T = {};
    const eyes = [];
    let low = 9;
    run(m, 4, { seen: () => {
      const u = m.deadT;
      const f = (k, ok) => { if (!(k in T) && ok) T[k] = +u.toFixed(2); };
      f('lamp', boxOf(p.lamp).min.y < 0.2);
      f('knees', at(p.body).y < 1.3);
      f('down', at(p.head).y < 1);
      f('out', bright(m.model.lampFire) < 0.2);
      m.model.eyes.forEach((e, i) => { if (eyes[i] == null && bright(e) < 0.12) eyes[i] = u; });
      if (u > 0.1) for (const o of [p.body, p.head, p.skirts, p.handL, p.handR, p.sleeveL, p.sleeveR, p.wingL, p.wingR, p.lamp, p.hand]) low = Math.min(low, boxOf(o).min.y);
    } });
    assert.ok(T.lamp < T.knees + 0.4 && T.knees < T.down && T.down < T.out, JSON.stringify(T));
    assert.ok(eyes.every((t, i) => t > (i ? eyes[i - 1] : T.out)), `the eyes go at ${eyes}`);
    assert.ok(low > -0.12, `${low} m under the floor`);
    assert.ok(light(m).z - m.z > at(p.handL, 0, -6, 0).z - m.z, 'its hand does not get there');
    assert.ok(light(m).distanceTo(at(p.handL, 0, -6, 0)) < 1.6, `by ${light(m).distanceTo(at(p.handL, 0, -6, 0))} m`);
    for (const k of ['wingL', 'wingR']) assert.ok(boxOf(p[k]).max.y < 1.9 && Math.abs(way(p[k], 0, 0, 1).y) > 0.7, `${k} lies over it, ${boxOf(p[k]).max.y} m high`);
    const wings = ['wingL', 'wingR', 'hindL', 'hindR'].map((k) => boxOf(p[k]).expandByScalar(0.12));
    assert.equal(flits(m).filter((f) => f.big > 0.4 && wings.some((b) => b.containsPoint(f.at))).length, FLITS, 'all nine are on its wings');
    assert.ok(boxOf(p.hand).max.y < 0.7, `the staff lies on the floor: ${boxOf(p.hand).max.y}`);
    assert.ok(m.lasts > 4, `${m.lasts} s`);
  }
});
