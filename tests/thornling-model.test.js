import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { buildThornling, roseOf } from '../src/entities/thornling.js';
import { THORNLING_ROSES } from '../src/entities/thornlingForm.js';
import { strokeOf } from '../src/entities/blow.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';

/** The Thornling's body (src/entities/thornlingForm.js) and how it moves (src/entities/thornling.js). */
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
let clock = 1e6;
Date.now = () => clock;
const one = (serverId = 'thornling_1', stateN = 1) => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'thornling', 0, 0);
  return Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId, stateN });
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
}
const at = (g) => g.getWorldPosition(new THREE.Vector3());
const box = (g) => new THREE.Box3().setFromObject(g, true);
const up = (g) => new THREE.Vector3(0, 1, 0).transformDirection(g.matrixWorld);
/** One that is about to give blow `n`: 0 snaps, 1 reaps with its scythes, 2 bursts its rose. */
function about(n) {
  const m = one();
  told(m, 'chase', 0.6);
  while (strokeOf({ ...m, blow: { n: m.stateN + 1 } }, 3) !== n) m.stateN++;
  return m;
}
function struckDown(m, side, seconds, each) {
  Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    clock += DT * 1000;
    m.deadAnim(DT);
    m.obj.updateMatrixWorld(true);
    each?.(i);
  }
}

test('it stands on the points of six canes, its seed showing through its cage, under any of three roses', () => {
  for (const kind of THORNLING_ROSES) {
    const c = buildThornling(kind);
    c.root.updateMatrixWorld(true);
    assert.equal(c.walk.legs.length, 6);
    assert.ok(c.tris > 25000 && c.tris < 38000, `${kind}: ${c.tris} triangles`);
    for (const L of c.walk.legs) assert.ok(Math.abs(at(L.foot).y - L.sole) < 0.02, `${kind}: a foot at ${at(L.foot).y}`);
    const all = box(c.root);
    assert.ok(all.min.y > -0.03, `${kind} stands ${all.min.y} m into the floor`);
    assert.ok(all.max.y > 1.2 && all.max.y < 1.8, `${kind} is ${all.max.y.toFixed(2)} m to the tips of its feelers`);
    const glow = c.parts.body.children.find((o) => o.material === c.parts.fire);
    assert.ok(glow.geometry.index.count / 3 > 600, 'its seed can be seen between the canes');
    assert.notEqual(c.parts.eyes, c.parts.fire, 'its eyes and its seed are lit apart');
  }
});

test('the rose it wears goes by its name on World 1, and is the same on every screen', () => {
  assert.deepEqual([0, 1, 2, 3].map((i) => roseOf({ serverId: `thornling_${i}` })), ['crimson', 'blush', 'dusk', 'crimson']);
  assert.equal(new Set(Array.from({ length: 40 }, (_, i) => roseOf({ serverId: `briar-${i}x` }))).size, 3);
  assert.equal(new Set(Array.from({ length: 12 }, (_, i) => roseOf({ home: { x: 20 + i, z: 90 } }))).size, 3, 'with no name, by where it stands');
  for (let i = 0; i < 3; i++) for (const n of [1, 9]) {
    const m = one(`thornling_${i}`, n);
    told(m, 'idle', 0.1);
    assert.equal(m.model.parts.roseKind, THORNLING_ROSES[i]);
    assert.equal(m.model.parts.petals[0].children[0].geometry, buildThornling(THORNLING_ROSES[i]).parts.petals[0].children[0].geometry);
  }
});

test('it runs three legs at a time, and its face stays level while it does', () => {
  const m = one();
  told(m, 'chase', 0.5);
  let least = 6;
  let level = 1;
  told(m, null, 4, (i) => {
    if (i < 60) return;
    least = Math.min(least, m.model.walk.legs.filter((L) => L.u >= 1).length);
    level = Math.min(level, up(m.model.parts.head).y);
  }, 4.2);
  assert.ok(least >= 3, `${least} down`);
  assert.ok(level > 0.95, `its face tips to ${level.toFixed(2)}`);
});

test('World 1 has it snap, reap with both scythes, or burst its rose', () => {
  assert.equal(strokesOf('thornling'), 3);
  for (const n of [0, 1, 2]) assert.deepEqual([serverAnimState('thornling', 'windup', n), serverAnimState('thornling', 'attack', n)], ['bitewind', 'bite']);
  const does = [0, 1, 2].map((n) => {
    const m = about(n);
    const { head, jaws, rose, toes, petals, fire } = m.model.parts;
    const [z0, y0] = [at(head).z, at(head).y];
    const seen = { out: -9, high: -9, jaws: 0, scythes: 0, tips: -9, shut: 9, open: -9, hot: 0, faces: 0, low: 9 };
    const each = () => {
      seen.out = Math.max(seen.out, at(head).z - z0);
      seen.high = Math.max(seen.high, at(head).y - y0);
      seen.jaws = Math.max(seen.jaws, jaws[0].rotation.y);
      seen.scythes = Math.max(seen.scythes, Math.min(at(toes[0]).y, at(toes[1]).y));
      seen.tips = Math.max(seen.tips, at(toes[0]).z);
      seen.shut = Math.min(seen.shut, petals[0].rotation.x);
      seen.open = Math.max(seen.open, petals[0].rotation.x);
      seen.hot = Math.max(seen.hot, fire.color.r);
      seen.faces = Math.max(seen.faces, up(rose).z);
      seen.low = Math.min(seen.low, box(m.model.root).min.y);
    };
    told(m, 'windup', 0.55, each);
    seen.before = { jaws: jaws[0].rotation.y, shut: petals[0].rotation.x };
    told(m, 'attack', 0.35, each);
    assert.ok(seen.low > -0.08, `blow ${n} goes ${seen.low.toFixed(2)} m into the floor`);
    return seen;
  });
  const [snap, reap, burst] = does;
  assert.ok(snap.out > 0.6 && snap.jaws > 0.7, `its head shoots out ${snap.out.toFixed(2)} m with its jaws at ${snap.jaws.toFixed(2)}`);
  assert.ok(reap.high > 0.4 && reap.scythes > 1.1 && snap.scythes < 0.3 && burst.scythes < 0.3, `it rears ${reap.high.toFixed(2)} m, its scythes ${reap.scythes.toFixed(2)} m up`);
  assert.ok(reap.tips > snap.tips, 'and brings them down in front of it');
  assert.ok(burst.shut < 0.15 && burst.open > 1.2, `the rose shuts to ${burst.shut.toFixed(2)} and opens to ${burst.open.toFixed(2)}`);
  assert.ok(burst.faces > 0.6 && burst.hot > 1.6 && snap.hot < burst.hot, `it faces the hunter (${burst.faces.toFixed(2)}), the seed at ${burst.hot.toFixed(2)}`);
});

test('struck, its rose snaps shut; left alone it folds up into a rose bush on the ground', () => {
  const m = one();
  told(m, 'chase', 1);
  const open = m.model.parts.petals[0].rotation.x;
  m.hitT = 0.34;
  let shut = 9;
  told(m, null, 0.4, () => { m.hitT = Math.max(0, m.hitT - DT); shut = Math.min(shut, m.model.parts.petals[0].rotation.x); });
  assert.ok(shut < open * 0.4, `from ${open.toFixed(2)} to ${shut.toFixed(2)}`);
  told(m, 'idle', 0.1);
  let low = 9;
  let hid = null;
  const did = new Set();
  told(m, null, 80, (i) => {
    if (m.briar.does > 0.9) did.add(m.briar.habit);
    if (i % 6 || m.briar.habit !== 'hides' || m.briar.does < 0.05) return;
    const b = box(m.model.root);
    low = Math.min(low, b.min.y);
    if (m.briar.does > 0.98) hid = { body: box(m.model.parts.body.children[0]).min.y, open: m.model.parts.petals[0].rotation.x, feet: m.model.walk.legs.map((L) => Math.hypot(at(L.foot).x, at(L.foot).z)) };
  });
  assert.deepEqual([...did].sort(), ['hides', 'preens', 'shakes', 'sways']);
  assert.ok(low > -0.08, `it goes ${low.toFixed(2)} m into the floor`);
  assert.ok(hid.body < 0.06 && hid.open > 0.9, `it sits ${hid.body.toFixed(2)} m from the ground with its rose at ${hid.open.toFixed(2)}`);
  assert.ok(Math.max(...hid.feet) < 0.95, `its legs are drawn in (${hid.feet.map((v) => v.toFixed(2))})`);
});

test('struck down it lies flat, its seed out, withered, its petals on the ground round it', () => {
  for (const side of [1, -1]) {
    const m = one();
    told(m, 'chase', 0.5);
    const { parts, walk, mat } = m.model;
    const lit = parts.fire.color.r;
    let low = 9;
    // (The ground a body comes down on is never lower than the water: m.y.)
    struckDown(m, side, 2.6, () => { low = Math.min(low, box(parts.body).min.y - m.y); });
    const cage = box(parts.body.children[0]).min.y - m.y;
    assert.ok(low > -0.06, `it goes ${low.toFixed(2)} m into the floor`);
    assert.ok(cage < 0.1, `its cage is ${cage.toFixed(2)} m off the ground`);
    assert.ok(box(m.obj).max.y - m.y < 1.15, `it is ${(box(m.obj).max.y - m.y).toFixed(2)} m high`);
    for (const L of walk.legs) assert.ok(at(L.foot).y - m.y < 0.1, 'its feet are on the ground');
    for (const l of parts.petals) assert.ok(at(l).y - m.y < 0.08, `a petal is ${(at(l).y - m.y).toFixed(2)} m up`);
    assert.ok(parts.fire.color.r < lit * 0.2 && parts.eyes.color.r < 0.2, 'its light is out');
    assert.ok(mat.color.r < 0.75 && mat.color.g < mat.color.r, 'it has withered');
  }
});
