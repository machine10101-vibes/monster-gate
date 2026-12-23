import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSkyrend, buildStormfledgling, SKYREND_SCALE, STORMFLEDGLING_SCALE, WING } from '../src/entities/skyrendModel.js';
import * as skyrend from '../src/entities/skyrendAI.js';
import * as fledgling from '../src/entities/stormfledglingAI.js';
import { SKYREND_SKILLS } from '../src/data/skyrend.js';
import { SKYREND_DEN as V } from '../src/data/skyrendDen.js';
import { planSkyrendDen } from '../src/world/skyrendDen.js';

/** Counts what the model really draws: triangles and meshes (draw calls). */
function cost(model) {
  let tris = 0;
  let meshes = 0;
  model.root.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    tris += o.geometry.index.count / 3;
  });
  return { tris, meshes };
}

/** Plays each state for a while through the game's own animation code and checks every matrix stays finite. */
function exercise(type, model, ai, states, scale, hp = 1) {
  const m = { type, model, obj: model.root, state: 'idle', hp, maxHp: 1, x: 0, y: 0, z: 0, yaw: 0, baseScale: scale, game: null, flash: 0, warn() {}, clearWarn() {} };
  for (const state of states) {
    m.state = state;
    for (let i = 0; i < 90; i++) {
      const r = ai.animate(m, 1 / 60, { t: 3 + i / 60, spd: state === 'chase' ? 3 * scale : 0, dist: 8, hk: 0, lookSm: 0.2, spawnS: 1, lat: 0, bank: 0 });
      assert.ok(Number.isFinite(r?.rootY ?? 0) && Number.isFinite(r?.rootX ?? 0), `${type} ${state}`);
    }
    model.root.updateMatrixWorld(true);
    model.root.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite), `${type} ${state}`));
  }
  const ease = (v) => v * v * (3 - 2 * v);
  for (let u = 0; u < 2.6; u += 1 / 30) ai.dead(m, 1 / 30, { u, ease, side: 1, bs: scale, dissolve: () => 0 });
  model.root.updateMatrixWorld(true);
  model.root.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite), `${type} dead`));
}

test('Skyrend builds within its triangle budget with every part its animation reads', () => {
  const a = buildSkyrend();
  const p = a.parts;
  for (const k of ['body', 'neck', 'mane', 'head', 'jaw', 'crest', 'crestTip', 'crestMat']) assert.ok(p[k], k);
  assert.equal(p.tail.length, 3);
  assert.equal(p.wings.length, 2);
  for (const w of p.wings) for (const k of ['a', 'b', 'c', 'wrist', 'tip']) assert.ok(w[k]?.isObject3D, `wing ${k}`);
  assert.deepEqual(p.wings.map((w) => w.side), [1, -1]);
  for (const legs of [p.fore, p.hind]) {
    assert.equal(legs.length, 2);
    for (const L of legs) assert.ok(L.u.isObject3D && L.l.isObject3D && Math.abs(L.side) === 1);
  }
  // The crest still has a material of its own, so it can be lit alone before a strike.
  assert.ok(p.crest.children.some((c) => c.isMesh && c.material === p.crestMat));
  assert.notEqual(p.crestMat, a.mat);
  assert.equal(SKYREND_SCALE, 2);
  assert.deepEqual(WING.shoulder, [13, 55, 14]);
  const c = cost(a);
  assert.equal(c.tris, a.tris);
  // Before the art pass: 125,316 triangles in 32 meshes. After: 135,852 in 33.
  assert.ok(c.tris < 142000, `${c.tris} triangles`);
  assert.ok(c.meshes <= 34, `${c.meshes} meshes`);
  // Geometry is sculpted once and shared by every spawn.
  const b = buildSkyrend();
  const mesh = (m) => m.parts.head.children.find((o) => o.isMesh).geometry;
  assert.equal(mesh(a), mesh(b));
});

test('the Stormfledgling builds within its triangle budget with every part its animation reads', () => {
  const a = buildStormfledgling();
  const p = a.parts;
  for (const k of ['body', 'tail', 'head', 'jaw']) assert.ok(p[k].isObject3D, k);
  assert.deepEqual(p.wings.map((w) => w.side), [1, -1]);
  assert.equal(p.legs.length, 4);
  assert.equal(p.legs.filter((L) => L.fore).length, 2);
  for (const L of p.legs) assert.ok(L.g.isObject3D);
  assert.equal(STORMFLEDGLING_SCALE, 1.4);
  const c = cost(a);
  // Before the art pass: 11,848 triangles in 15 meshes. After: 12,744 in 15.
  assert.ok(c.tris < 13600, `${c.tris} triangles`);
  assert.ok(c.meshes <= 16, `${c.meshes} meshes`);
});

test('both stay whole through every state: idle, walk, each windup and strike, enraged, death', () => {
  const skills = Object.keys(SKYREND_SKILLS);
  const states = ['idle', 'chase', ...skills.flatMap((k) => [`${k}wind`, k])];
  exercise('skyrend', buildSkyrend(), skyrend, states, SKYREND_SCALE);
  exercise('skyrend', buildSkyrend(), skyrend, states, SKYREND_SCALE, 0.3);
  exercise('stormfledgling', buildStormfledgling(), fledgling, ['idle', 'chase', 'peckwind', 'peck', 'gustwind', 'gust', 'sparkwind', 'spark'], STORMFLEDGLING_SCALE);
});

test('the art pass leaves the ground a hunter walks on alone, and nothing in it is random', () => {
  const { open, hall } = planSkyrendDen();
  // The same open cells as before the art pass.
  let n = 0;
  for (let i = 0; i < open.length; i++) n += open[i];
  assert.equal(n, 4540);
  const src = readFileSync(new URL('../src/world/skyrendDen.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /Math\.random/);
  // Where the cliff has fallen away, east and west of the arena, nothing a hunter could stand on is lost.
  const at = (x, z) => (z | 0) * V.w + (x | 0);
  for (const sd of [-1, 1]) {
    const x = V.hall.x - V.ox + sd * (V.hall.r - 3);
    assert.equal(open[at(x, V.hall.z - V.oz - 2)], 1);
    assert.equal(hall[at(x, V.hall.z - V.oz - 2)], 1);
  }
  assert.match(src, /name = 'skyrend-chalk-strata'/);
  assert.match(src, /new THREE\.InstancedMesh/);
});
