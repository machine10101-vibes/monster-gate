import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { strokeOf } from '../src/entities/blow.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { CLEAVER, PIT_U, TONGUE } from '../src/entities/ravagerForm.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';

const TYPE = 'hellbrute';
const DT = 1 / 60;
// Its fire and what comes off it go by World 1's clock: here it runs with the frames.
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
/** A Ravager as World 1 drives it, with nothing round it but flat ground and a hunter. */
function ravager(state = 'idle', { fx = quiet(), id = 'm1' } = {}) {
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
/** The number of one of its blows in a row of them, and that blow from its first moment: `seen(m, s)` each frame, s seconds from the landing. */
function blow(kind, seen, { wind = 0.62, then = 0, ...more } = {}) {
  let n = 2;
  while (strokeOf({ type: TYPE, serverId: 'm1', blow: { n } }, strokesOf(TYPE)) !== kind) n++;
  const m = ravager('chase', more);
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
/** A place on the cleaver, `y` up it and `z` toward the edge, by its own units. */
const blade = (m, y = 22, z = 0) => m.model.parts.hand.localToWorld(V(0, y * PIT_U, z * PIT_U));
/** The least and the most of one of `x`, `y`, `z` between two moments of [s, place] pairs. */
const span = (all, from, to, k) => {
  const seen = all.filter(([s]) => s >= from && s <= to).map(([, p]) => p[k]);
  return [Math.min(...seen), Math.max(...seen)];
};
const gape = (m) => m.model.parts.gob.rotation.x;
const tip = (m) => m.model.parts.tongue.at(-1).localToWorld(V(0, 0, TONGUE.lengths.at(-1) * PIT_U));
const kill = (m, side = 1) => Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
/** Of rays at the belly from `way` (1 before it, -1 behind it), how many end in its fire. */
const burning = (m, way) => {
  const ray = new THREE.Raycaster();
  const p = m.model.parts;
  let n = 0;
  for (let x = -7; x <= 7; x++) for (let y = -2; y <= 5; y++) {
    const to = p.body.localToWorld(V(x * PIT_U, y * PIT_U, way * 0.3));
    ray.set(to.clone().add(V(0, 0.4, way * 5)), V(0, -0.4, -way * 5).normalize());
    if (ray.intersectObject(m.model.root, true)[0]?.object.material === m.model.fire) n++;
  }
  return n;
};

test('it is all shoulder, and there is a second mouth in its belly with the fire of the pit behind the teeth', () => {
  const [a, b] = [MONSTER_BUILDERS[TYPE](), MONSTER_BUILDERS[TYPE]()];
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  assert.ok(tris > 60000 && tris < 86000, `${tris} triangles`);
  for (const k of ['skirts', 'jaw', 'gob', 'quills', 'ring', 'snack']) assert.ok(a.parts[k], k);
  assert.equal(a.parts.tongue.length, 5);
  assert.ok(a.fire !== b.fire && a.eyes !== a.fire && meshes(a.parts.head).some((o) => o.material === a.eyes));
  assert.equal(meshes(a.parts.body)[0].geometry, meshes(b.parts.body)[0].geometry, 'they share the carving');
  assert.ok(!JOINT_TYPES.includes(TYPE), 'its wrists and ankles are its own');
  const m = ravager();
  run(m, 0.5);
  const p = m.model.parts;
  const top = boxOf(p.head).max.y;
  assert.ok(top > 3 && top < 4.6, `its horns are ${top} m up`);
  assert.ok(at(p.armL).distanceTo(at(p.armR)) > 2.2, `${at(p.armL).distanceTo(at(p.armR))} m from shoulder to shoulder`);
  assert.ok(at(p.head).y < Math.max(boxOf(p.armL).max.y, boxOf(p.armR).max.y) && at(p.head).z > at(p.armL).z + 0.5, 'its head hangs before its shoulders, not on them');
  assert.ok(!p.snack.visible, 'nothing in its hand yet');
  p.tongue[0].visible = false;
  p.gob.rotation.x = 0;
  m.obj.updateMatrixWorld(true);
  const shut = burning(m, 1);
  p.gob.rotation.x = 0.8;
  m.obj.updateMatrixWorld(true);
  assert.ok(burning(m, 1) > shut + 20, `${shut} of 120 looks meet the fire with it shut, ${burning(m, 1)} with it open`);
  assert.equal(burning(m, -1), 0, 'and none of it shows through its back');
});

test('the cleaver is kept to the side of both its mouths, the ring on it hangs straight down, and the quills rise as it hunts', () => {
  const lie = {};
  for (const [state, speed] of [['idle', 0], ['chase', 2.8]]) {
    const m = ravager(state);
    run(m, 1.5, { speed });
    const p = m.model.parts;
    let [n, lies] = [0, 0];
    run(m, 4, { speed, seen: () => {
      if (m.fighting.habit > 0) return;
      const [x, face] = [boxOf(p.hand).min.x, at(p.head).x];
      assert.ok(x > face + 0.3, `${state}: the cleaver comes to ${x - face} m of the middle of its face`);
      // The ring turns on a pin: as low as that lets it hang.
      const down = V(0, -1, 0).transformDirection(p.ring.matrixWorld);
      const pin = V(1, 0, 0).transformDirection(p.ring.matrixWorld);
      const most = -Math.sqrt(1 - pin.y ** 2);
      assert.ok(down.y < most + 0.14, `${state}: the ring hangs at ${down.y} of ${most}`);
      lies += p.quills.rotation.x;
      n++;
    } });
    lie[state] = lies / n;
  }
  assert.ok(lie.chase > lie.idle + 0.2, `the quills lie at ${lie.idle}, and stand at ${lie.chase}`);
});

test('it hews across at the height of a hunter, and the belly snaps after it', () => {
  assert.equal(strokesOf(TYPE), 3);
  const [way, mouth] = [[], []];
  let low = 9;
  blow(0, (m, s) => { way.push([s, blade(m)]); mouth.push([s, { d: gape(m) }]); if (Math.abs(s) < 0.12) low = Math.min(low, boxOf(m.model.parts.hand).min.y - m.y); });
  assert.ok(span(way, -0.32, -0.16, 'x')[1] > 3 && span(way, -0.32, -0.16, 'z')[0] < -0.6, `hauled back: ${span(way, -0.32, -0.16, 'x')} ${span(way, -0.32, -0.16, 'z')}`);
  assert.ok(span(way, -0.06, 0.06, 'z')[1] > 3 && span(way, 0.05, 0.2, 'x')[0] < -2, `and across: ${span(way, -0.06, 0.06, 'z')} ${span(way, 0.05, 0.2, 'x')}`);
  const y = span(way, -0.06, 0.06, 'y');
  assert.ok(low > 0.1 && y[0] > 0.7 && y[1] < 1.6, `its middle ${y} m up, the lowest of it ${low}`);
  assert.ok(span(mouth, -0.15, 0.02, 'd')[1] > 0.4 && span(mouth, 0.1, 0.24, 'd')[0] < 0.05, `open ${span(mouth, -0.15, 0.02, 'd')} and shut ${span(mouth, 0.1, 0.24, 'd')}`);
});

test('or it comes down with the cleaver, and puts the claws of the other hand on the floor beside it', () => {
  const { seen, fx } = hears();
  const [way, claws, edge] = [[], [], []];
  let bite = 9;
  blow(1, (m, s) => {
    way.push([s, blade(m)]);
    claws.push([s, { y: boxOf(m.model.parts.handL).min.y - m.y }]);
    edge.push([s, V(0, 0, 1).transformDirection(m.model.parts.hand.matrixWorld)]);
    if (s > 0) bite = Math.min(bite, boxOf(m.model.parts.hand).min.y - m.y);
  }, { fx });
  assert.ok(span(way, -0.3, -0.12, 'y')[1] > 5.4 && span(way, -0.3, -0.12, 'z')[0] < 0.2, `over and behind its head: ${span(way, -0.3, -0.12, 'y')} ${span(way, -0.3, -0.12, 'z')}`);
  assert.ok(span(way, 0.05, 0.25, 'z')[0] > 2.8 && span(edge, 0.05, 0.25, 'y')[1] < -0.85, `and down before it, edge first: ${span(way, 0.05, 0.25, 'z')} ${span(edge, 0.05, 0.25, 'y')}`);
  assert.ok(bite > -0.3 && bite < 0.1, `the edge comes to ${bite} m of the floor`);
  assert.ok(span(claws, -0.3, -0.2, 'y')[0] > 2 && span(claws, 0.05, 0.25, 'y')[0] > -0.15 && span(claws, 0.05, 0.25, 'y')[1] < 0.3, `its claws: ${span(claws, 0.05, 0.25, 'y')} m up`);
  assert.equal(seen.burst.filter((b) => b[1] < 0.6 && b[2] > 2.4).length, 1, 'the floor jumps there once');
});

test('or it goes for the hunter mouth first: wide open as it comes, and shut as it lands, with the cleaver held out of the way', () => {
  const [mouth, side, tongue] = [[], [], []];
  blow(2, (m, s) => { mouth.push([s, { d: gape(m) }]); side.push([s, { d: boxOf(m.model.parts.hand).min.x - at(m.model.parts.gob).x }]); tongue.push([s, { d: tip(m).z - boxOf(m.model.parts.gob).max.z }]); });
  assert.ok(span(mouth, -0.3, -0.1, 'd')[1] > 0.66 && span(mouth, 0, 0.15, 'd')[0] < 0.05, `open ${span(mouth, -0.3, -0.1, 'd')}, shut ${span(mouth, 0, 0.15, 'd')}`);
  assert.ok(span(side, -0.3, 0.1, 'd')[0] > 0.7, `the cleaver ${span(side, -0.3, 0.1, 'd')} m to the side`);
  assert.ok(span(tongue, -0.3, -0.1, 'd')[1] > -0.1, `and the tongue is out: ${span(tongue, -0.3, -0.1, 'd')}`);
});

test('left alone it feeds the belly a helmet, whets the cleaver, has it out with the belly, and lets it lick the edge', () => {
  const { seen, fx } = hears();
  const m = ravager('idle', { fx });
  const p = m.model.parts;
  const did = new Set();
  const lip = () => p.gob.localToWorld(V(0, 4.4 * PIT_U, 9 * PIT_U));
  let [fed, held, crumbs, near, sparks, yaps, slap, licks, was, spare] = [9, 0, 0, 9, 0, 0, 9, 9, 0, 0];
  run(m, 190, { seen: () => {
    const F = m.fighting;
    const n = m.model.kind.habits.indexOf(F?.one);
    if (!(n >= 0 && F.habit > 0.3) && p.snack.visible) spare++;
    if (n >= 0 && F.habit > 0.95) {
      did.add(n);
      if (n === 0) {
        if (p.snack.visible) { held++; fed = Math.min(fed, at(p.snack).distanceTo(p.body.localToWorld(V(0, 2 * PIT_U, 5 * PIT_U)))); }
        else crumbs += seen.emit.filter((e) => e[3] === 0xb08d52).length;
      }
      if (n === 1) {
        // How near the middle of its forearm comes to the edge.
        const q = p.hand.worldToLocal(at(p.elbowL).lerp(at(p.handL), 0.75)).divideScalar(PIT_U);
        near = Math.min(near, Math.hypot(q.x, q.z - CLEAVER.edge[2]));
        sparks += seen.emit.filter((e) => V(e[0], e[1], e[2]).distanceTo(at(p.handL)) < 1.2).length;
      }
      if (n === 2) {
        if (gape(m) < 0.1 && was >= 0.1) yaps++;
        slap = Math.min(slap, p.handL.localToWorld(V(0, -4 * PIT_U, 0)).distanceTo(lip()));
      }
      if (n === 3) {
        const q = p.hand.worldToLocal(tip(m)).divideScalar(PIT_U);
        if (q.y > CLEAVER.edge[0] && q.y < CLEAVER.edge[1]) licks = Math.min(licks, Math.hypot(q.x, q.z - CLEAVER.edge[2]));
      }
    }
    was = gape(m);
    seen.emit.length = 0;
    seen.burst.length = 0;
  } });
  assert.deepEqual([...did].sort(), [0, 1, 2, 3]);
  assert.ok(held > 30 && fed < 0.5 && crumbs > 5 && !spare, `it has the helmet ${held} frames, it goes in to ${fed} m, ${crumbs} bits come out, and ${spare} frames of it at other times`);
  assert.ok(near < 5 && sparks > 20, `the iron comes to ${near} of the edge, with ${sparks} sparks`);
  assert.ok(yaps >= 4 && slap < 0.8, `the belly has ${yaps} words, and the hand comes to ${slap} m of its lip`);
  assert.ok(licks < 5, `the tongue comes to ${licks} of the edge`);
});

test('struck, it is the belly that howls, and the quills go up', () => {
  const m = ravager('chase');
  run(m, 1);
  const was = m.model.parts.quills.rotation.x;
  m.stateN++;
  m.applyServerAnimState('stagger');
  Object.assign(m, { hitT: 0.34, hitWeight: 1, flashDir: { x: 0, z: -1 } });
  let [open, up] = [0, 0];
  run(m, 0.5, { seen: () => { open = Math.max(open, gape(m)); up = Math.max(up, m.model.parts.quills.rotation.x); m.hitT = Math.max(0, m.hitT - DT); } });
  assert.ok(open > 0.5 && up > was + 0.05, `open ${open}, the quills from ${was} to ${up}`);
});

test('beaten, it goes over on its back; the mouth gives up its fire, falls shut and is the last of it to go out', () => {
  for (const side of [1, -1]) {
    const { seen, fx } = hears();
    const m = ravager('chase', { fx });
    run(m, 1);
    const p = m.model.parts;
    kill(m, side);
    run(m, 1.25);
    assert.ok(V(0, 0, 1).transformDirection(p.body.matrixWorld).y > 0.8, 'on its back');
    assert.ok(gape(m) > 0.6 && heat(m.model.fire) > 1.2 && heat(m.model.eyes) < 0.3, `the mouth ${gape(m)}, its fire ${heat(m.model.fire)}, its eyes ${heat(m.model.eyes)}`);
    seen.emit.length = 0;
    run(m, 0.5);
    assert.ok(seen.emit.filter((e) => e[1] > 0.8).length > 15, `${seen.emit.length} sparks go up out of it`);
    run(m, 0.65);
    assert.ok(gape(m) < 0.25 && heat(m.model.fire) < 0.3, `shut ${gape(m)} and out ${heat(m.model.fire)}`);
    for (const k of ['head', 'body', 'armL', 'armR', 'legL', 'legR', 'hand', 'quills']) {
      const q = boxOf(p[k]);
      assert.ok(q.min.y - m.y > -0.3 && q.min.y - m.y < 0.9, `${k} lies at ${q.min.y - m.y}`);
    }
    assert.ok(at(p.hand).distanceTo(at(p.handR)) > 0.4, 'the cleaver is out of its hand');
  }
});
