import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { budgeKind, buildBudge } from '../src/entities/budgeModel.js';
import { buildLavaBudgeDragon } from '../src/entities/creatures.js';
import { buildBudgeDragon } from '../src/entities/budge.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const box = (geo) => {
  geo.computeBoundingBox();
  return geo.boundingBox;
};

test('the Budge Dragon is hung on the dragons\' skeleton and is the size it always was', () => {
  // How it stands, steps and falls is in tests/great-dragons.test.js, beside its mother.
  const m = buildBudgeDragon();
  assert.ok(m.kin, 'posed by src/entities/dragonMoves.js');
  const p = m.parts;
  for (const k of ['body', 'bodyG', 'chest', 'necks', 'head', 'jaw', 'tail', 'legs', 'knees', 'paws', 'wings', 'wing', 'wingJoints']) assert.ok(p[k], k);
  assert.ok(m.mat.emissive, 'the brain flashes the material');
  // Trunk, neck and head, without the wings and the tail.
  m.root.updateMatrixWorld(true);
  const all = new THREE.Box3();
  for (const o of [p.bodyG, p.head]) o.traverse((n) => n.isMesh && !p.wings.some((w) => within(n, w)) && !within(n, p.tail[0]) && all.union(new THREE.Box3().setFromObject(n, true)));
  const s = all.getSize(new THREE.Vector3());
  assert.ok(s.z > 1.7 && s.z < 2.6, `nose to rump ${s.z.toFixed(2)} m`);
  assert.ok(all.max.y > 1.4 && all.max.y < 2.1, `horns at ${all.max.y.toFixed(2)} m`);
});
function within(o, root) {
  for (; o; o = o.parent) if (o === root) return true;
  return false;
}

test('the Lava Budge Dragon builds once and stays inside the triangle budget', () => {
  // They come in packs of a dozen.
  const k = budgeKind('lava');
  assert.equal(budgeKind('lava'), k, 'cached');
  assert.ok(k.tris > 20000 && k.tris < 60000, `${k.tris} triangles`);
  assert.ok(k.geo.body.glow, 'its cracks glow');
});

test('the skeleton the Lava Budge Dragon\'s brain animates is unchanged: same parts, pivots and size in metres', () => {
  const U = 0.054;
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
  {
    const m = buildLavaBudgeDragon();
    const p = m.parts;
    assert.deepEqual(Object.keys(p).sort(), ['body', 'bodyG', 'head', 'jaw', 'legs', 'tail', 'wingJoints', 'wings']);
    assert.equal(p.legs.length, 4);
    assert.equal(p.tail.length, 3);
    assert.equal(p.wings.length, 2);
    near(p.bodyG.position.y, 6 * U);
    near(p.head.position.y, 16 * U);
    near(p.head.position.z, 16 * U);
    near(p.jaw.position.y, -U);
    near(p.legs[0].position.y, 10 * U);
    near(p.tail[0].position.z, -10 * U);
    near(p.tail[1].position.z, -9.5 * U);
    near(p.wings[1].position.x, 5.4 * U);
    assert.ok(m.mat.emissive, 'the brain flashes the material');
  }
});

test('feet stand on the ground and the dragon is as long as it was', () => {
  const k = budgeKind('lava');
  const leg = box(k.geo.legFront.solid);
  // Hip at 10 old voxels up: the sole reaches the ground, give or take a claw tip.
  assert.ok(Math.abs(leg.min.y + 10 * 0.054) < 0.03, `sole at ${leg.min.y}`);
  const body = box(k.geo.body.solid);
  assert.ok(body.max.z - body.min.z > 1.2 && body.max.z - body.min.z < 1.9, 'trunk and neck length');
  // Arm, forearm and hand laid out flat, each hung from the end of the one before it.
  const [elbow, wrist] = buildBudge('lava').parts.wingJoints[1];
  const span = elbow.position.x + wrist.position.x + box(k.geo.wing[2].solid).max.x;
  assert.ok(span > 1.0 && span < 1.3, `wing span ${span}`);
});

test('Lava Budge Dragons share geometry, and each has its own material', () => {
  const a = buildBudge('lava');
  const b = buildBudge('lava');
  const mesh = (m) => m.parts.body.children[0];
  assert.equal(mesh(a).geometry, mesh(b).geometry);
  assert.notEqual(a.mat, b.mat);
  assert.equal(mesh(a).userData.sharedGeo, true, 'Monster.dispose leaves shared geometry alone');
  assert.match(src('../src/entities/monsters.js'), /!o\.userData\.sharedGeo\) o\.geometry\.dispose\(\)/);
});
