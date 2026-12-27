import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { strokeOf } from '../src/entities/blow.js';
import { CELL, GAOL_U as U, GLAIVE } from '../src/entities/chainWardenForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';

const TYPE = 'chainwarden';
const DT = 1 / 60;
// His fire and what comes off him go by World 1's clock: here it runs with the frames.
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
/** Krazhul as World 1 drives it, with nothing round it but flat ground and a hunter. */
function krazhul(state = 'idle', { fx = quiet(), id = 'm1' } = {}) {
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
const heat = (mat) => mat.color.r;
/** The number of one of his blows in a row of them, and that blow from its first moment: `seen(m, s)` each frame, s seconds from the landing. */
function blow(kind, seen, { wind = 0.62, then = 0, ...more } = {}) {
  let n = 2;
  while (strokeOf({ type: TYPE, serverId: 'm1', blow: { n } }, strokesOf(TYPE)) !== kind) n++;
  const m = krazhul('chase', more);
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
/** Somewhere on a part of him, by his own units. */
const on = (o, x = 0, y = 0, z = 0) => o.localToWorld(V(x * U, y * U, z * U));
const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
/** The least and the most of one of `x`, `y`, `z` between two moments of [s, place] pairs. */
const span = (all, from, to, k) => {
  const seen = all.filter(([s]) => s >= from && s <= to).map(([, p]) => p[k]);
  return [Math.min(...seen), Math.max(...seen)];
};
const kill = (m, side = 1) => Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
const FOOT = -14.5;
/** The lock on his own face, and the one on the door of the cell. */
const faceLock = (m) => on(m.model.parts.muzzle, 0, -0.9, 10.6);
const cellLock = (m) => on(m.model.parts.shield, 4.1, -4.4, CELL.front + 1.6);
const keyBit = (m) => on(m.model.parts.token, 0, -8.4, 0);
/** How low the foot of the cell is. */
const footOf = (m) => Math.min(...[-8, 8].flatMap((x) => [1.2, 8.2].map((z) => on(m.model.parts.shield, x, FOOT, z).y))) - m.y;

test('he is a gaoler with a cell on his arm and somebody in it, and the lock on his own face is where he cannot see it', () => {
  const [a, b] = [MONSTER_BUILDERS[TYPE](), MONSTER_BUILDERS[TYPE]()];
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  assert.ok(tris > 75000 && tris < 105000, `${tris} triangles`);
  for (const k of ['skirts', 'maw', 'muzzle', 'token', 'keys', 'shield', 'gate', 'inmate']) assert.ok(a.parts[k], k);
  assert.equal(a.parts.links.length, 2);
  assert.equal(a.chains.length, 2);
  assert.ok(a.fire !== b.fire && a.ember !== a.eyes && meshes(a.parts.muzzle).some((o) => o.material === a.ember) && meshes(a.parts.token).some((o) => o.material === a.fire));
  assert.equal(meshes(a.parts.body)[0].geometry, meshes(b.parts.body)[0].geometry, 'they share the carving');
  assert.ok(!JOINT_TYPES.includes(TYPE), 'his wrists and ankles are his own');
  const m = krazhul();
  run(m, 0.5);
  const p = m.model.parts;
  const top = boxOf(p.head).max.y;
  assert.ok(top > 4.4 && top < 5.8, `his horns are ${top} m up`);
  assert.ok(faceLock(m).z > at(p.head).z + 0.8 && Math.abs(faceLock(m).x - at(p.head).x) < 0.4, 'the lock is on the front of him');
  const under = faceLock(m).y - on(p.token, 0, -5, 0).y;
  assert.ok(under > 0.3 && under < 1.6, `and the key hangs ${under} m under it`);
  assert.ok(boxOf(p.inmate).min.z > boxOf(p.shield).min.z && at(p.shield).x < at(p.body).x - 1, 'the cell is on his left arm');
});

test('standing or hunting the glaive points up, the cell is off the floor with its door shut, and what hangs from him hangs down', () => {
  for (const [state, speed] of [['idle', 0], ['wander', 1.4], ['chase', 3.2]]) {
    const m = krazhul(state);
    run(m, 1.5, { speed });
    const p = m.model.parts;
    let looks = 0;
    run(m, 5, { speed, seen: () => {
      assert.ok(way(p.hand, 0, 1, 0).y > 0.4, `${state}: the glaive points ${way(p.hand, 0, 1, 0).y} up`);
      assert.ok(footOf(m) > -0.02 && Math.abs(p.gate.rotation.y) < 0.12, `${state}: the cell is ${footOf(m)} m up, its door ${p.gate.rotation.y} open`);
      assert.ok(way(p.token, 0, -1, 0).y < -0.7, `${state}: the key hangs ${way(p.token, 0, -1, 0).y}`);
      for (const links of p.links) for (const o of links) assert.ok(at(o).y > -0.02, `${state}: a link at ${at(o).y}`);
      const q = p.inmate.position.clone().divideScalar(U);
      assert.ok(Math.abs(q.x) < 2 && q.z > 0 && q.z < CELL.front, `${state}: whoever is in the cell is at ${q.toArray()}`);
      looks++;
    } });
    assert.ok(looks > 200);
    if (speed) for (const links of p.links) assert.ok(at(links.at(-1)).z < at(p.hip).z - 1.4, `${state}: the shackles drag ${at(p.hip).z - at(links.at(-1)).z} m behind him`);
  }
});

test('the glaive goes right over his head and comes straight down, edge first', () => {
  assert.equal(strokesOf(TYPE), 3);
  const { seen, fx } = hears();
  const [tip, edge] = [[], []];
  let bite = 9;
  blow(0, (m, s) => {
    tip.push([s, on(m.model.parts.hand, 0, GLAIVE.tip, 2)]);
    edge.push([s, way(m.model.parts.hand, 0, 0, 1)]);
    if (s > 0) bite = Math.min(bite, boxOf(m.model.parts.hand).min.y - m.y);
  }, { fx });
  assert.ok(span(tip, -0.3, -0.1, 'y')[1] > 7 && span(tip, -0.3, -0.16, 'z')[0] < 0.4, `up and over: ${span(tip, -0.3, -0.1, 'y')} ${span(tip, -0.3, -0.16, 'z')}`);
  assert.ok(span(tip, 0.08, 0.25, 'z')[0] > 4 && span(tip, 0.08, 0.25, 'y')[1] < 0.6 && span(edge, 0.05, 0.25, 'y')[1] < -0.7, `down before him: ${span(tip, 0.08, 0.25, 'z')} ${span(tip, 0.08, 0.25, 'y')} ${span(edge, 0.05, 0.25, 'y')}`);
  assert.ok(bite > -0.4 && bite < 0.15, `it comes to ${bite} m of the floor`);
  assert.equal(seen.burst.filter((b) => b[1] < 0.6 && b[2] > 3).length, 1, 'the floor jumps there once');
});

test('or the hook goes out past you and comes home', () => {
  const hook = [];
  let low = 9;
  blow(1, (m, s) => { hook.push([s, on(m.model.parts.hand, ...GLAIVE.hook)]); low = Math.min(low, boxOf(m.model.parts.hand).min.y - m.y); });
  const out = span(hook, -0.3, -0.05, 'z')[1];
  const home = span(hook, 0.12, 0.3, 'z');
  assert.ok(out > 3 && home[1] < out - 1.2, `out ${out} m, and home to ${home}`);
  assert.ok(span(hook, -0.3, -0.05, 'x')[0] < 0.8 && span(hook, 0.12, 0.3, 'x')[0] > 1.4, `from ${span(hook, -0.3, -0.05, 'x')} to ${span(hook, 0.12, 0.3, 'x')}`);
  assert.ok(span(hook, -0.1, 0.1, 'y')[0] > 0.6 && span(hook, -0.1, 0.1, 'y')[1] < 2.6, `at ${span(hook, -0.1, 0.1, 'y')} m`);
  assert.ok(low > -0.25, `the blade gets to ${low} m of the floor`);
});

test('or he lifts the cell over his head and brings it down on its foot, and whoever is in it gets down first', () => {
  const { seen, fx } = hears();
  const [foot, hides] = [[], []];
  const m = blow(2, (o, s) => { foot.push([s, { y: footOf(o), top: on(o.model.parts.shield, 0, 0, 4).y }]); hides.push([s, { d: o.model.parts.inmate.position.y / U }]); }, { fx, then: 1.6 });
  assert.ok(span(foot, -0.3, -0.1, 'top')[1] > at(m.model.parts.head).y + 0.8, `its middle ${span(foot, -0.3, -0.1, 'top')} m up`);
  assert.ok(span(foot, 0.02, 0.3, 'y')[0] > -0.05 && span(foot, 0.05, 0.25, 'y')[1] < 0.3, `and its foot on the floor: ${span(foot, 0.02, 0.3, 'y')}`);
  assert.ok(span(hides, -0.15, 0.02, 'd')[1] < span(hides, -0.62, -0.58, 'd')[0] - 0.6, `the prisoner from ${span(hides, -0.62, -0.58, 'd')} to ${span(hides, -0.15, 0.02, 'd')}`);
  assert.ok(seen.burst.filter((b) => b[1] < 0.6).length >= 1, 'the floor jumps');
});

test('left alone he tries his key in the wrong door, shakes the cell, prises at his muzzle, and calls for silence', () => {
  const { seen, fx } = hears();
  const m = krazhul('idle', { fx });
  const p = m.model.parts;
  const did = new Set();
  let [inLock, sparks, before, door, still, moved, turns, was, high, reach, raps, up, ducks, stood] = [9, 0, 9, 0, 0, 0, 0, 0, 0, 9, 0, 0, 9, 9];
  let cell = null;
  run(m, 260, { seen: () => {
    const F = m.fighting;
    const n = m.model.kind.habits.indexOf(F?.one);
    door = Math.max(door, Math.abs(p.gate.rotation.y));
    if (n >= 0 && F.habit > 0.95) {
      did.add(n);
      if (n === 0) {
        inLock = Math.min(inLock, keyBit(m).distanceTo(cellLock(m)));
        before = Math.min(before, at(p.token).distanceTo(on(p.head, 0, 0, 14)));
        if (keyBit(m).distanceTo(cellLock(m)) < 0.35) {
          // The cell stands by itself while he is at it.
          const now = at(p.shield);
          if (cell) moved = Math.max(moved, cell.distanceTo(now));
          cell = now;
          still++;
          stood = Math.min(stood, footOf(m));
          sparks += seen.emit.filter((e) => V(e[0], e[1], e[2]).distanceTo(cellLock(m)) < 0.4).length;
        } else cell = null;
      }
      if (n === 1) {
        high = Math.max(high, at(p.shield).y);
        const r = m.model.fighter ? p.armL.rotation.x : 0;
        if (Math.sign(r - was) !== m.dirs) { m.dirs = Math.sign(r - was); turns++; }
        was = r;
      }
      if (n === 2) reach = Math.min(reach, on(p.hand, 0, 12, -9.4).distanceTo(on(p.muzzle, 4.6, -4, 7)));
      if (n === 3) {
        const butt = on(p.hand, 0, GLAIVE.butt, 0).y - m.y;
        if (butt > 0.5) up = 1;
        if (butt < 0.16 && up) { raps++; up = 0; }
        ducks = Math.min(ducks, p.inmate.position.y / U);
      }
    }
    seen.emit.length = 0;
    seen.burst.length = 0;
  } });
  assert.deepEqual([...did].sort(), [0, 1, 2, 3]);
  assert.ok(inLock < 0.2 && still > 30 && moved < 0.02 && Math.abs(stood) < 0.08 && sparks > 5, `the key comes to ${inLock} m of the lock for ${still} frames, the cell moves ${moved} and stands ${stood} m up, ${sparks} sparks`);
  assert.ok(door < 0.15, `and the door never opens: ${door}`);
  assert.ok(before < 1.1, `he holds it up ${before} m from his eyes`);
  assert.ok(high > 3.2 && turns >= 8, `the cell ${high} m up, shaken ${turns} times`);
  assert.ok(reach < 0.5, `the hook comes to ${reach} m of the edge of the muzzle`);
  assert.ok(raps >= 3 && ducks < 5.2, `${raps} raps, and the prisoner gets down to ${ducks}`);
});

test('when he is hurt, whoever is in the cell is delighted', () => {
  const m = krazhul('chase');
  run(m, 2);
  const was = m.model.parts.inmate.position.y;
  m.stateN++;
  m.applyServerAnimState('stagger');
  Object.assign(m, { hitT: 0.34, hitWeight: 1, flashDir: { x: 0, z: -1 } });
  let up = 0;
  run(m, 0.5, { seen: () => { up = Math.max(up, m.model.parts.inmate.position.y); m.hitT = Math.max(0, m.hitT - DT); } });
  assert.ok(up > was + 0.3 * U, `from ${was / U} to ${up / U}`);
});

test('beaten, he hangs his head at last: the key finds its lock, all he has kept in comes out, and the prisoner goes free', () => {
  for (const side of [1, -1]) {
    const { seen, fx } = hears();
    const m = krazhul('chase', { fx });
    run(m, 1);
    const p = m.model.parts;
    kill(m, side);
    run(m, 0.75);
    for (const { knee } of m.model.walk.legs) assert.ok(boxOf(knee).min.y - m.y < 0.2 && at(knee).y - m.y < 0.9, `a knee ${at(knee).y - m.y} m up`);
    assert.ok(Math.abs(footOf(m)) < 0.12 && at(p.hand).distanceTo(at(p.handR)) > 0.4, `the cell stands ${footOf(m)} m up, and the glaive is out of his hand`);
    assert.ok(p.maw.rotation.x < 0.2, 'his mouth is shut yet');
    run(m, 0.67);
    assert.ok(p.gate.rotation.y < -1.4, `the door of the cell is open: ${p.gate.rotation.y}`);
    assert.ok(keyBit(m).distanceTo(faceLock(m)) < 0.45, `the key is ${keyBit(m).distanceTo(faceLock(m))} m from the lock on his face`);
    const kept = heat(m.model.ember);
    seen.emit.length = 0;
    run(m, 0.58);
    assert.ok(at(p.muzzle).distanceTo(at(p.head)) > 1 && keyBit(m).distanceTo(faceLock(m)) < 0.45, 'it is off him, with the key in it');
    assert.ok(p.maw.rotation.x > 0.6 && heat(m.model.ember) > kept, `his mouth is ${p.maw.rotation.x} open`);
    const mouth = on(p.head, 0, 0, 7);
    assert.ok(seen.emit.filter((e) => V(e[0], e[1], e[2]).distanceTo(mouth) < 1.2).length > 40, `${seen.emit.length} sparks`);
    assert.ok(at(p.inmate).distanceTo(at(p.shield)) > 1.2, 'and somebody has come out to look');
    run(m, 1.4);
    assert.ok(way(p.body, 0, 0, 1).y < -0.8, 'on his face');
    for (const k of ['head', 'elbowR', 'legL', 'legR', 'hand', 'muzzle', 'handL', 'keys']) {
      const q = boxOf(p[k]);
      assert.ok(q.min.y - m.y > -0.25 && q.min.y - m.y < 0.7, `${k} lies at ${q.min.y - m.y}`);
    }
    assert.ok(heat(m.model.ember) < 0.3 && heat(m.model.eyes) < 0.3, 'it has all gone out of him');
    assert.ok(at(p.inmate).y > 4 || p.inmate.scale.x < 0.4, `and the prisoner is away: ${at(p.inmate).y}`);
  }
});
