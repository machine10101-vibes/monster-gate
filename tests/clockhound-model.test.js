import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GRAND_MOBS } from '../src/data/grandBosses.js';
import { glance } from '../src/entities/beastMoves.js';
import { CLOCK } from '../src/entities/grand/clockhoundForm.js';
import { CLOCKHOUND, DONE } from '../src/entities/grand/mobs/clockhound.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

/** The Clockwork Hound's body (src/entities/grand/clockhoundForm.js) and how it goes (src/entities/grand/mobs/clockhound.js, src/entities/wolfRig.js). */
const HOUND = 'clockhound';
const { scale: BIG } = GRAND_MOBS[HOUND];
const U = 0.05;
const DT = 1 / 60;
const TAU = Math.PI * 2;
// It keeps World 1's time: here that runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** A Clockwork Hound as World 1 drives it, with nothing round it but flat ground and a hunter. */
function hound(state = 'chase', id = 'm1') {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, HOUND, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, t: 0, serverAuthoritative: true, serverId: id, stateN: 1, y: 0 });
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, { speed = 0, seen = () => {} } = {}) {
  for (let i = 0; i < Math.round(secs / DT); i++) {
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
const parts = (m) => m.model.parts;
/** The point (x, y, z) of `o`, in its own units, from where the hound stands: metres of the world. */
const at = (m, o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z).multiplyScalar(U)).sub(m.obj.position);
const nose = (m) => at(m, parts(m).head, 0, -0.6, 10.4);
const sole = (m, i) => { const { [i]: L } = m.model.walk.legs; return at(m, L.toes || L.foot).y - (L.toes ? L.ball : L.sole) * BIG; };
/** How far its neck is out: 1 as it stands. */
const neck = (m) => at(m, parts(m).neck).distanceTo(at(m, parts(m).swivel)) / (Math.hypot(...CLOCK.head) * U * BIG);
const waist = (m) => parts(m).waist.scale.z;
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const lowest = (m, but = []) => Math.min(...meshes(m.model.root).filter((o) => !but.includes(o.parent)).map((o) => new THREE.Box3().setFromObject(o, true).min.y)) - m.y;
/** The number World 1 has to be at for the dice to give the blow `name`. */
function numberOf(name) {
  for (let n = 1; n < 60; n++) {
    const m = hound();
    m.stateN = n;
    m.applyServerAnimState('windup');
    if (m.state === `${name}wind`) return n;
  }
  return assert.fail(`World 1 never gives it a ${name}`);
}
/** One of its blows, from its first moment until it is itself again: `seen(m, s)`, s seconds from the landing. */
function blow(name, seen) {
  const n = numberOf(name);
  const m = hound();
  run(m, 0.8);
  m.stateN = n - 1;
  let s = -0.55;
  for (const [state, secs] of [['windup', 0.55], ['attack', 0.35], ['recover', 0.55]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { seen: () => { s += DT; seen(m, s); } });
  }
  m.applyServerAnimState('chase');
  run(m, 1);
  return m;
}
/** Left alone as its habit `n` comes round (they are a minute ahead of its clock, nine seconds each): `seen(m, u)`, u from 0 to 1 through it. */
const EVERY = 9;
function habit(n, seen) {
  const m = hound('idle');
  const from = CLOCKHOUND.habits.slice(0, n).reduce((a, h) => a + h[0], 0);
  let k = 9;
  for (; k < 900; k++) { const { what } = glance(m, k * EVERY + 0.1, EVERY); if (what >= from && what < from + CLOCKHOUND.habits[n][0]) break; }
  // Two seconds before it, by its own clock.
  run(m, DT);
  const by = k * EVERY - 60 - 2 - m.works.now;
  clock += by * 1000;
  m.t += by;
  run(m, 2);
  run(m, EVERY, { seen: () => seen(m, glance(m, m.t + 60, EVERY).into) });
  return m;
}

test('a hound that is an engine: on four paws, with a key, a drum and two springs, and each with a light of its own', () => {
  const [a, b] = [MONSTER_BUILDERS[HOUND](), MONSTER_BUILDERS[HOUND]()];
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.length < 50, `${one.length} meshes`);
  assert.ok(!JOINT_TYPES.includes(HOUND));
  assert.ok(one.every((m, i) => m.geometry === two[i].geometry && m.userData.sharedGeo), 'the carving is shared');
  assert.ok(a.flame !== b.flame && a.mat !== b.mat, 'and the light is not');
  const p = a.parts;
  for (const k of ['body', 'head', 'jaw', 'key', 'drum', 'waist', 'rump']) assert.ok(meshes(p[k]).length, k);
  for (const [k, n] of [['coils', 2], ['lames', 4], ['cogs', 4], ['tail', 3]]) assert.ok(p[k].length === n && p[k].every((o) => meshes(o).length), k);
  // It burns in its eyes, its ribs and its mainspring.
  for (const o of [p.head, p.drum]) assert.ok(o.children.some((m) => m.isMesh && m.material === a.flame));
  const m = hound();
  run(m, 1.5);
  for (let i = 0; i < 4; i++) assert.ok(Math.abs(sole(m, i)) < 0.03, `foot ${i}: ${sole(m, i).toFixed(3)} m`);
  assert.ok(Math.abs(neck(m) - 1) < 0.06 && Math.abs(waist(m) - 1) < 0.06, 'both its springs are at rest');
  assert.ok(at(m, parts(m).key, 0, 6, 0).y > at(m, parts(m).body).y + 0.5, 'and its key stands up out of its back');
});

test('its key goes round by a tooth twice in a second, and its tail beats the time', () => {
  // Between its habits.
  const turns = [];
  const swing = [];
  let was = null;
  habit(4, (q, u) => {
    if (u > 0.9) return;
    const { y } = parts(q).key.rotation;
    if (was !== null) turns.push(y - was);
    was = y;
    swing.push(parts(q).tail[0].rotation.y);
  });
  const waits = turns.filter((v) => Math.abs(v) < 0.002).length / turns.length;
  assert.ok(waits > 0.55 && waits < 0.9, `it waits ${waits.toFixed(2)} of the time`);
  const all = turns.reduce((a, b) => a + b, 0) / (TAU / 14) / (turns.length * DT);
  assert.ok(all > 1.7 && all < 2.3, `${all.toFixed(1)} teeth to the second`);
  const beats = swing.filter((v, i) => i && v * swing[i - 1] < 0).length / (swing.length * DT);
  assert.ok(beats > 1.6 && beats < 2.4 && Math.max(...swing) > 0.2, `${beats.toFixed(1)} beats to the second, ${Math.max(...swing).toFixed(2)}`);
});

test('World 1 gives it all three of its blows, and two screens the same one', () => {
  const seen = new Set();
  for (let n = 1; n < 60; n++) {
    const [a, b] = [hound('chase', 'k7'), hound('chase', 'k7')].map((m) => { m.stateN = n; m.applyServerAnimState('windup'); return m.state; });
    assert.equal(a, b);
    seen.add(a);
  }
  assert.deepEqual([...seen].sort(), ['bitewind', 'pouncewind', 'snapwind']);
});

test('the pounce: its waist is drawn shut, and flung open as it leaves the floor', () => {
  let [shut, long, off, low, high] = [9, 0, 0, 9, 0];
  blow('pounce', (m, s) => {
    const w = waist(m);
    const y = at(m, parts(m).body).y;
    if (s < -0.2) { shut = Math.min(shut, w); low = Math.min(low, y); }
    else if (s < 0.05) {
      long = Math.max(long, w);
      high = Math.max(high, y);
      off = Math.max(off, Math.min(sole(m, 0), sole(m, 1), sole(m, 2), sole(m, 3)));
    }
  });
  assert.ok(shut < 0.6, `drawn to ${shut.toFixed(2)}`);
  assert.ok(long > 1.5, `and out to ${long.toFixed(2)}`);
  assert.ok(high - low > 0.7, `from ${low.toFixed(2)} to ${high.toFixed(2)} m`);
  assert.ok(off > 0.12, `all four feet of it are off the floor: ${off.toFixed(2)} m`);
});

test('the bite: what it has hold of it gives a quarter turn, by two clicks', () => {
  let gape = 0;
  let shut = 9;
  const turn = [];
  blow('bite', (m, s) => {
    const p = parts(m);
    if (s < -0.02) gape = Math.max(gape, p.jaw.rotation.x);
    if (s > 0.02 && s < 0.3) shut = Math.min(shut, p.jaw.rotation.x);
    if (s > 0.04 && s < 0.4) turn.push(p.head.rotation.z);
  });
  assert.ok(gape > 0.6 && shut < 0.12, `its jaws: ${gape.toFixed(2)}, ${shut.toFixed(2)}`);
  assert.ok(Math.max(...turn) > TAU / 4 - 0.12, `it turns ${Math.max(...turn).toFixed(2)}`);
  // Twice quick, and in between it holds.
  const quick = turn.map((v, i) => (i ? v - turn[i - 1] > 0.09 : false));
  assert.equal(quick.filter((v, i) => v && !quick[i - 1]).length, 2);
});

test('the snap: its forepaws stay where they are, and its head goes out a yard and more', () => {
  let [from, far, long, still] = [0, 0, 0, 9];
  let feet = null;
  const moved = [0, 0, 0, 0];
  let when = 9;
  const m = blow('snap', (q, s) => {
    const n = nose(q);
    if (s < -0.5) from = n.z;
    if (s < -0.1) still = Math.min(still, neck(q));
    if (n.z > far) [far, when] = [n.z, s];
    long = Math.max(long, neck(q));
    if (s > -0.02 && s < 0.3) {
      const now = q.model.walk.legs.map((L) => at(q, L.foot));
      if (feet) now.forEach((v, i) => { moved[i] = Math.max(moved[i], v.distanceTo(feet[i])); });
      feet ||= now;
      assert.ok(n.y > 0.5 && n.y < 1.8, `at what it is after: ${n.y.toFixed(2)} m up`);
    }
  });
  assert.ok(still < 0.75, `its neck is drawn in first: ${still.toFixed(2)}`);
  assert.ok(long > 2.2, `and out to ${long.toFixed(2)} times itself`);
  assert.ok(far - from > 1.1, `its nose goes ${(far - from).toFixed(2)} m`);
  assert.ok(when > -0.02 && when < 0.12, `and is there as World 1 says: ${when.toFixed(2)} s`);
  assert.ok(Math.max(moved[0], moved[1]) < 0.02 && Math.max(moved[2], moved[3]) < 0.3, `it is braced: ${moved.map((v) => v.toFixed(2))} m`);
  assert.ok(Math.abs(neck(m) - 1) < 0.1, 'and it is wound in again');
});

test('its neck is joined up, however long it is: the skull sits on the end of it and the rings along it', () => {
  blow('snap', (m) => {
    const p = parts(m);
    const [a, b, c] = [at(m, p.neck), at(m, p.bend), at(m, p.swivel)];
    assert.ok(at(m, p.head).distanceTo(c) < 0.001);
    p.lames.forEach((g, i) => {
      const [from, to] = i < 2 ? [a, b] : [b, c];
      const v = at(m, g);
      const off = v.distanceTo(from) + v.distanceTo(to) - from.distanceTo(to);
      assert.ok(off < 0.004, `ring ${i} is ${off.toFixed(3)} m off its line`);
    });
    p.coils.forEach((g, i) => { const end = at(m, g, 0, CLOCK.coil, 0); assert.ok(end.distanceTo(i ? c : b) < 0.004, `spring ${i} stops short`); });
  });
});

test('in no blow, and in no habit, does any of it go through the floor', () => {
  for (const name of ['pounce', 'bite', 'snap']) blow(name, (m, s) => { const y = lowest(m); assert.ok(y > -0.07, `${name} at ${s.toFixed(2)} s: ${y.toFixed(2)} m in the floor`); });
  for (const n of [0, 1, 2, 3, 5]) habit(n, (m, u) => { const y = lowest(m); assert.ok(y > -0.07, `habit ${n} at ${u.toFixed(2)}: ${y.toFixed(2)} m in the floor`); });
});

test('left alone it runs down, and reaches round and winds its own key with its teeth', () => {
  let dim = 9;
  let held = 0;
  let before = null;
  let turned = 0;
  let after = null;
  habit(0, (q, u) => {
    const { key } = parts(q);
    const lit = q.model.flame.color.r;
    if (u > 0.2 && u < 0.32) dim = Math.min(dim, lit);
    if (u > 0.43 && u < 0.7) {
      before ??= key.rotation.y;
      turned = key.rotation.y - before;
      if (nose(q).distanceTo(at(q, key, 0, 6.2, 0)) < 0.16 * BIG) held += DT;
    }
    if (u > 0.97) after ??= [lit, neck(q)];
  });
  assert.ok(dim < 0.35, `its lamps go down: ${dim.toFixed(2)}`);
  assert.ok(held > 1, `it has the key in its teeth for ${held.toFixed(1)} s`);
  assert.ok(turned > 4.6, `and turns it: ${turned.toFixed(1)}`);
  assert.ok(after[0] > 0.85 && Math.abs(after[1] - 1) < 0.08, `and they come up again, and its neck is its own length: ${after.map((v) => v.toFixed(2))}`);
});

test('it points with a foot up, dead still; it sits while its head goes right round; and it lies down', () => {
  let [up, stirs, was] = [0, 0, null];
  habit(1, (m, u) => {
    if (u < 0.2 || u > 0.55) return;
    up = Math.max(up, sole(m, 0));
    const now = nose(m);
    if (was) stirs = Math.max(stirs, now.distanceTo(was));
    was = now;
  });
  assert.ok(up > 0.25, `its foot is ${up.toFixed(2)} m up`);
  assert.ok(stirs < 0.006, `it moves ${stirs.toFixed(4)} m in a frame`);

  let [low, round, last] = [9, 0, null];
  const ways = new Set();
  habit(2, (m, u) => {
    const p = parts(m);
    if (u > 0.2 && u < 0.7) low = Math.min(low, at(m, p.rump).y);
    if (u < 0.17 || u > 0.68) return;
    const f = V(0, 0, 1).transformDirection(p.head.matrixWorld);
    const a = Math.atan2(f.x, f.z);
    if (last !== null) { let d = a - last; d -= Math.round(d / TAU) * TAU; round += d; }
    last = a;
    ways.add(((Math.round((a / TAU) * 4) % 4) + 4) % 4);
  });
  assert.ok(low < 1.05, `it sits: ${low.toFixed(2)} m`);
  assert.equal(ways.size, 4, 'its head looks every way');
  assert.ok(Math.abs(Math.abs(round) - TAU) < 0.5, `and goes once round: ${round.toFixed(2)}`);

  let flat = 9;
  habit(3, (m) => { flat = Math.min(flat, at(m, parts(m).body).y); });
  assert.ok(flat < 1, `it lies down: ${flat.toFixed(2)} m`);
});

test('struck, it is jolted shut, and its lamps go down', () => {
  const m = hound();
  run(m, 0.8);
  Object.assign(m, { hitT: 0.34, flashDir: { x: 0, z: -1 } });
  let [short, dark, whirls] = [9, 9, 0];
  let was = parts(m).key.rotation.y;
  run(m, 0.34, { seen: () => { short = Math.min(short, neck(m)); dark = Math.min(dark, m.model.flame.color.r); const { y } = parts(m).key.rotation; whirls = Math.min(whirls, y - was); was = y; m.hitT = Math.max(0, m.hitT - DT); } });
  assert.ok(short < 0.82, `its neck is knocked in to ${short.toFixed(2)}`);
  assert.ok(dark < 0.75, `its lamps: ${dark.toFixed(2)}`);
  assert.ok(whirls < -0.2, `and its key lets slip: ${whirls.toFixed(2)}`);
});

test('its end: over on its side, running yet; its key is out and its neck lets go; and then it has run down', () => {
  for (const side of [1, -1]) {
    const m = hound();
    run(m, 0.7);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [], keepBody: true });
    const p = parts(m);
    run(m, DONE.down + 0.12);
    const over = V(0, 1, 0).transformDirection(p.body.matrixWorld);
    assert.ok(Math.abs(over.y) < 0.2 && over.x * side < -0.9, `it is on its side: ${over.toArray().map((v) => v.toFixed(2))}`);
    // Its feet go, and go slower.
    const way = (secs) => { let sum = 0; let was = null; run(m, secs, { seen: () => { const now = m.model.walk.legs.map((L) => at(m, L.foot)); if (was) now.forEach((v, i) => { sum += v.distanceTo(was[i]); }); was = now; } }); return sum / secs; };
    const fast = way(0.4);
    const slow = way(0.4);
    assert.ok(fast > 2 && slow < fast, `its feet go ${fast.toFixed(1)} and ${slow.toFixed(1)} m a second`);
    assert.ok(neck(m) > 1.6, `its neck has let go: ${neck(m).toFixed(2)}`);
    run(m, DONE.out - 1.56 + 0.1);
    assert.ok(way(0.1) < 0.4, 'and it has stopped');
    const low = lowest(m, [p.key]);
    assert.ok(low > -0.03 && low < 0.14, `on the floor: ${low.toFixed(2)} m`);
    const key = new THREE.Box3().setFromObject(p.key, true).min.y - m.y;
    assert.ok(key > -0.05 && key < 0.2, `its key is on the floor too: ${key.toFixed(2)} m`);
    assert.ok(at(m, p.key).distanceTo(at(m, p.body)) > 0.6, 'and not in its back');
    assert.ok(m.model.flame.color.r < 0.1, 'its lamps are out');
    assert.ok(m.obj.scale.x > 0.99 * BIG, 'and it is all still there');
    m.loot = null;
    run(m, DONE.gone + DONE.dust - DONE.out);
    assert.ok(m.obj.scale.x < 0.02, `and then it is not: ${m.obj.scale.x}`);
  }
});
