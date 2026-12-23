import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildQuagmaw, buildBogling, QUAGMAW_SCALE, BOGLING_SCALE, QUAGMAW_VENTS, QUAGMAW_MOUTHS } from '../src/entities/quagmawModel.js';
import * as fen from '../src/entities/quagmawFenAI.js';
import { QUAGMAW_SKILLS } from '../src/data/quagmaw.js';
import { QUAGMAW_DEN as V } from '../src/data/quagmawDen.js';
import { planQuagmawDen } from '../src/world/quagmawDen.js';

/** The Drowned Fen art pass: the Bogling and Quagmaw keep their rigs and their cost, and the fen keeps its floor. */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const meshes = (root) => {
  let n = 0;
  root.traverse((o) => { if (o.isMesh) n++; });
  return n;
};
const finite = (model, label) => {
  model.root.updateMatrixWorld(true);
  model.root.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite), label));
};
/** Runs a monster through `states` with the fen's own animation code, checking every matrix stays finite. */
function exercise(type, model, states, hp = 1) {
  const m = { type, model, obj: model.root, state: 'idle', hp, maxHp: 1, flash: 0, x: 3, y: 0, z: 5, yaw: 0.4, baseScale: type === 'quagmaw' ? QUAGMAW_SCALE : BOGLING_SCALE, game: null, home: { x: 3, z: 5 } };
  for (const state of states) {
    m.state = state;
    for (let i = 0; i < 90; i++) {
      const r = fen.animate(m, 1 / 60, { t: 2 + i / 60, spd: state === 'chase' ? 3 : 0, dist: 6, hk: 0, lookSm: 0.2, spawnS: 1, lat: 0, bank: 0 });
      assert.ok(Number.isFinite(r.rootY) && Number.isFinite(r.rootX), `${type} ${state} root`);
    }
    finite(model, `${type} ${state}`);
    assert.ok(model.mat.emissive.toArray().every((v) => Number.isFinite(v) && v >= 0 && v < 0.2), `${type} ${state}: the windup glow stays a tint, not a wash`);
  }
  const c = { u: 0, ease: (v) => v * v * (3 - 2 * v), side: 1, bs: m.baseScale, dissolve: () => 0, fl: { land: true } };
  for (c.u = 0; c.u < 3; c.u += 1 / 30) fen.dead(m, 1 / 30, c);
  finite(model, `${type} dead`);
}

test('the Bogling keeps its rig and its cost, and moves through every state', () => {
  const b = buildBogling();
  // Before the art pass: 7,880 triangles in 15 meshes.
  assert.ok(b.tris > 7880 && b.tris <= 8800, `bogling triangles ${b.tris}`);
  assert.ok(meshes(b.root) <= 15, `bogling meshes ${meshes(b.root)}`);
  for (const k of ['body', 'head', 'jaw', 'lure', 'tail']) assert.ok(b.parts[k]?.isObject3D, `bogling part ${k}`);
  assert.equal(b.parts.legs.length, 4);
  for (const L of b.parts.legs) assert.ok(L.u.isObject3D && L.l.isObject3D && Math.abs(L.side) === 1 && (L.row === 0 || L.row === 1));
  // The lure and the eyes glow (their own unlit meshes), so a Bogling shows in the dark of the fen.
  for (const k of ['head', 'lure']) assert.ok(b.parts[k].children.filter((o) => o.isMesh).length === 2, `${k} has a glowing part`);
  assert.equal(BOGLING_SCALE, 1.35);
  exercise('bogling', b, ['idle', 'chase', 'bitewind', 'bite', 'slamwind', 'slam', 'spitwind', 'spit', 'recover']);
});

test('Quagmaw keeps her rig and her cost, and moves through every state, calm and enraged', () => {
  const q = buildQuagmaw();
  // Before the art pass: 125,764 triangles in 47 meshes.
  assert.ok(q.tris > 125764 && q.tris <= 140000, `quagmaw triangles ${q.tris}`);
  assert.ok(meshes(q.root) <= 47, `quagmaw meshes ${meshes(q.root)}`);
  const p = q.parts;
  assert.ok(p.body.isObject3D && p.vents.isObject3D && p.ventMat.isMaterial);
  assert.equal(p.tail.length, 3);
  assert.equal(p.legs.length, 4);
  assert.deepEqual(p.necks.map((n) => n.kind), ['gator', 'toad', 'eel']);
  for (const n of p.necks) {
    assert.equal(n.segs.length, 4);
    assert.ok(n.head.isObject3D && n.jaw.isObject3D && n.jaw.parent === n.head && n.head.parent === n.segs[3]);
    // Each head has eyes (or the eel's lit jaw) that glow.
    assert.ok(n.head.children.some((o) => o.isMesh && o.material.isMeshBasicMaterial), `${n.kind} head glows`);
  }
  for (const c of p.vents.children) if (c.isMesh) assert.equal(c.material, p.ventMat);
  assert.equal(QUAGMAW_SCALE, 2);
  // Where the effects come from has not moved.
  assert.equal(QUAGMAW_VENTS.length, 12);
  assert.deepEqual(QUAGMAW_MOUTHS.gator.map((v) => +v.toFixed(2)), [0, 7.5, 5.8]);
  const states = ['idle', 'chase', ...Object.keys(QUAGMAW_SKILLS).flatMap((k) => [`${k}wind`, k]), 'recover'];
  exercise('quagmaw', q, states);
  exercise('quagmaw', buildQuagmaw(), states, 0.3);
});

test('the fen is redressed without moving its floor, and takes its own light from the sky', () => {
  const plan = planQuagmawDen();
  const count = (a) => a.reduce((s, v) => s + v, 0);
  // The walkable floor, the boardwalk, the mire and the pools are what they were before the art pass.
  assert.deepEqual([count(plan.open), count(plan.walk), count(plan.mire), count(plan.pool), count(plan.hall)], [4752, 323, 253, 112, 3006]);
  assert.equal(V.water, 2.2);
  const den = src('../src/world/quagmawDen.js');
  assert.match(den, /game\.sky\.denMood = MOOD/);
  assert.match(src('../src/world/sky.js'), /const mood = this\.denMood;\s*this\.denMood = null;/);
  // Repeated props are instanced, and nothing in the builder rolls its own dice.
  assert.match(den, /new THREE\.InstancedMesh/);
  assert.doesNotMatch(den, /Math\.random/);
  assert.doesNotMatch(src('../src/entities/quagmawModel.js'), /Math\.random/);
});
