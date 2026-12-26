import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { buildLavaBudgeDragon, ventOf } from '../src/entities/lavaBudge.js';
import { buildBudgeDragon } from '../src/entities/budge.js';
import { Monster } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';
import { dragonStroke } from '../src/entities/dragonBlow.js';
import { noteBlow } from '../src/entities/blow.js';

/** The brood of the Giant Budge Dragon, green and lava. How they stand, step and fall is in tests/great-dragons.test.js, beside their mother. */
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
function within(o, root) {
  for (; o; o = o.parent) if (o === root) return true;
  return false;
}
/** Trunk, neck and head, without the wings and the tail. */
function trunkOf(m) {
  const { parts: p, root } = m;
  root.updateMatrixWorld(true);
  const all = new THREE.Box3();
  for (const o of [p.bodyG, p.head]) o.traverse((n) => n.isMesh && !p.wings.some((w) => within(n, w)) && !within(n, p.tail[0]) && all.union(new THREE.Box3().setFromObject(n, true)));
  return all;
}

for (const [name, build] of [['Budge Dragon', buildBudgeDragon], ['Lava Budge Dragon', buildLavaBudgeDragon]]) test(`the ${name} is hung on the dragons' skeleton and is the size it always was`, () => {
  const m = build();
  assert.ok(m.kin, 'posed by src/entities/dragonMoves.js');
  const p = m.parts;
  for (const k of ['body', 'bodyG', 'chest', 'necks', 'head', 'jaw', 'tail', 'legs', 'knees', 'paws', 'wings', 'wing', 'wingJoints']) assert.ok(p[k], k);
  assert.ok(m.mat.emissive, 'the brain flashes the material');
  const all = trunkOf(m);
  const s = all.getSize(new THREE.Vector3());
  assert.ok(s.z > 1.7 && s.z < 2.6, `nose to rump ${s.z.toFixed(2)} m`);
  assert.ok(all.max.y > 1.4 && all.max.y < 2.2, `horns at ${all.max.y.toFixed(2)} m`);
});

const quiet = (seen) => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : (...a) => { seen?.(k, a); return { mesh: new THREE.Object3D() }; }) });
const field = (seen) => ({
  scene: new THREE.Scene(), monsters: [], fx: quiet(seen), vfx: quiet(seen), audio: quiet(), hud: quiet(), time: 0,
  shake() {}, punch() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
  world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
  player: { pos: { x: 0, y: 0, z: 30 }, dead: false },
});
const DT = 1 / 60;
function stand(seen) {
  const m = new Monster(field(seen), 'lavabudgedragon', 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'm1' });
  run(m, 0.5, () => { m.state = 'idle'; });
  return m;
}
/** World 1's clock runs with it, or its smoke would all be of one moment. */
let clock = 1000;
function run(m, seconds, each) {
  const now = Date.now;
  Date.now = () => clock * 1000;
  try {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      each?.(i * DT);
      clock += DT;
      m.t += DT;
      m.animate(DT, 30);
    }
  } finally {
    Date.now = now;
  }
}
/** World 1 gives it blow after blow, until this is the one. */
function told(m, n) {
  noteBlow(m, 'chase', 0);
  m.stateN = n;
  noteBlow(m, 'windup', 0);
}
function strike(m, kind, each) {
  for (let n = 1; n < 90 && dragonStroke(m) !== kind; n++) told(m, n);
  assert.equal(dragonStroke(m), kind);
  m.state = 'windup';
  m.t = 0;
  run(m, 1.45, (s) => {
    if (Math.abs(s - 0.55) < DT / 2) noteBlow(m, 'attack', 0);
    each?.(s);
  });
}
const at = (o) => o.getWorldPosition(new THREE.Vector3());

test('the Lava Budge Dragon has four strokes on World 1, the same one on every screen', () => {
  assert.equal(strokesOf('lavabudgedragon'), 4);
  assert.equal(serverAnimState('lavabudgedragon', 'windup'), 'windup');
  assert.equal(serverAnimState('lavabudgedragon', 'attack'), 'bite');
  const seen = new Set();
  const [a, b] = [stand(), stand()];
  for (let n = 1; n < 80; n++) {
    told(a, n);
    told(b, n);
    assert.equal(dragonStroke(a), dragonStroke(b));
    seen.add(dragonStroke(a));
  }
  assert.deepEqual([...seen].sort(), ['bite', 'lash', 'slam', 'spit']);
});

test('it bites with its horns first: down under the chin, and up through it', () => {
  // Beside one that only stands there, moment by moment: its head is never still, so where it is at any one of them proves nothing.
  const from = clock;
  const heads = (go) => {
    clock = from;
    const m = stand();
    const out = [];
    go(m, () => {
      m.obj.updateMatrixWorld(true);
      out.push(at(m.model.parts.head));
    });
    return out;
  };
  const bite = heads((m, see) => strike(m, 'bite', see));
  const rest = heads((m, see) => run(m, 1.45, see));
  const most = (a, b, n) => Math.max(...bite.slice(Math.round(a / DT), Math.round(b / DT)).map(n));
  const down = most(0, 0.5, (h, i) => rest[i].y - h.y);
  const far = most(0.5, 0.75, (h, i) => h.z - rest[i + Math.round(0.5 / DT)].z);
  assert.ok(far > 0.3, `the head goes ${far.toFixed(2)} m out`);
  assert.ok(down > 0.03, `and first ${down.toFixed(2)} m down`);
});

test('it coughs up fire over its own forefeet, from between its jaws, as the blow lands', () => {
  const sparks = [];
  let now = -1;
  const m = stand((k, a) => k === 'emit' && now >= 0 && sparks.push([now, ...a]));
  let mouth = 0;
  strike(m, 'spit', (s) => {
    now = s;
    if (s > 0.5 && s < 0.8) mouth = Math.max(mouth, m.model.parts.jaw.rotation.x);
  });
  assert.ok(mouth > 0.6, `its jaws are open ${mouth.toFixed(2)}`);
  const gout = sparks.filter((p) => p[0] > 0.48 && p[0] < 0.88 && p[6] > 2);
  assert.ok(gout.length > 25, `${gout.length} of them`);
  for (const [, x, y, z, vx, , vz, , , life] of gout) {
    assert.ok(y > 0.1 && y < 2.4 && z > 0.8, `out of its mouth: ${[x, y, z].map((v) => v.toFixed(2))}`);
    assert.ok(Math.hypot(x + vx * life, z + vz * life) < 7, 'and no further than it is felt');
  }
  assert.ok(sparks.filter((p) => p[0] > 1.1 && p[6] > 2).length === 0, 'and it is over');
});

test('it smokes from three chimneys that ride on its back', () => {
  const m = stand();
  m.obj.updateMatrixWorld(true);
  const vents = [0, 1, 2].map((i) => ventOf(m, i).clone());
  assert.ok(Math.abs(vents[0].x + vents[1].x) < 0.1 && vents[0].x < vents[1].x, 'one behind each shoulder');
  assert.ok(vents[2].z < vents[0].z, 'and one over the hips');
  for (const v of vents) assert.ok(v.y > 1.2 && v.y < 2.6, `at ${v.y.toFixed(2)} m`);
  const smoke = [];
  const puffing = stand((k, a) => k === 'plume' && smoke.push(a));
  run(puffing, 6, () => { puffing.state = 'idle'; });
  assert.ok(smoke.length > 6 && smoke.length < 60, `${smoke.length} puffs`);
});

test('left alone it finds something to do, and drops it the moment a hunter is seen', () => {
  const m = stand();
  const done = new Set();
  run(m, 90, () => {
    m.state = 'idle';
    if (m.drake.habit) done.add(m.drake.habit.i);
  });
  assert.deepEqual([...done].sort(), [0, 1, 2], 'shakes itself, noses about, lets off steam');
  for (let i = 0; i < 3000 && !(m.drake.habit?.u > 1); i++) run(m, DT, () => { m.state = 'idle'; });
  assert.ok(m.drake.habit);
  run(m, 0.6, () => { m.state = 'chase'; });
  assert.equal(m.drake.habit, null);
  assert.ok(m.drake.mood < 0.05);
});

test('killed, it goes cold: every light in it out but the last of its belly', () => {
  const m = stand();
  const glow = () => m.model.parts.flue.map((f) => f.color.r);
  const lit = glow();
  m.dead = true;
  m.t = 0;
  for (let i = 0; i < 1.2 / DT; i++) m.deadAnim(DT);
  const out = glow();
  assert.ok(lit.every((v) => v > 0.35), `alight ${lit.map((v) => v.toFixed(2))}`);
  assert.ok(out.every((v, i) => v < lit[i] * 0.75), `out ${out.map((v) => v.toFixed(2))}`);
});

test('Monster.dispose leaves the pieces they share alone', () => {
  assert.match(src('../src/entities/monsters.js'), /!o\.userData\.sharedGeo\) o\.geometry\.dispose\(\)/);
});
