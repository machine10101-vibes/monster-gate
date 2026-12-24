import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { budgeKind, buildBudge } from '../src/entities/budgeModel.js';
import { buildBudgeDragon, buildGiantBudgeDragon, buildLavaBudgeDragon } from '../src/entities/creatures.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const box = (geo) => {
  geo.computeBoundingBox();
  return geo.boundingBox;
};

test('each Budge Dragon kind builds once and stays inside the triangle budget', () => {
  // The green and lava kinds come in packs of a dozen. There is only ever one Giant, 2.7 times as big in the world and cut finer.
  for (const [kind, most] of [['green', 60000], ['lava', 60000], ['giant', 160000]]) {
    const k = budgeKind(kind);
    assert.equal(budgeKind(kind), k, 'cached');
    assert.ok(k.tris > 20000 && k.tris < most, `${kind}: ${k.tris} triangles`);
  }
  // The old dragon carries more: a second horn pair, cheek spikes, a chin beard, barbs.
  assert.ok(budgeKind('giant').geo.head.solid.index.count > budgeKind('green').geo.head.solid.index.count);
  // Lava cracks and the old dragon's veins glow; the green dragon's body does not.
  assert.ok(budgeKind('lava').geo.body.glow);
  assert.ok(budgeKind('giant').geo.body.glow);
  assert.equal(budgeKind('green').geo.body.glow, null);
});

test('the skeleton the brain animates is unchanged: same parts, pivots and size in metres', () => {
  const U = 0.054;
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
  for (const build of [buildBudgeDragon, buildLavaBudgeDragon, buildGiantBudgeDragon]) {
    const m = build();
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
  const k = budgeKind('green');
  const leg = box(k.geo.legFront.solid);
  // Hip at 10 old voxels up: the sole reaches the ground, give or take a claw tip.
  assert.ok(Math.abs(leg.min.y + 10 * 0.054) < 0.03, `sole at ${leg.min.y}`);
  const body = box(k.geo.body.solid);
  assert.ok(body.max.z - body.min.z > 1.2 && body.max.z - body.min.z < 1.9, 'trunk and neck length');
  // Arm, forearm and hand laid out flat, each hung from the end of the one before it.
  const [elbow, wrist] = buildBudge('green').parts.wingJoints[1];
  const span = elbow.position.x + wrist.position.x + box(k.geo.wing[2].solid).max.x;
  assert.ok(span > 1.0 && span < 1.3, `wing span ${span}`);
});

test('dragons of a kind share geometry, and each has its own material', () => {
  const a = buildBudge('green');
  const b = buildBudge('green');
  const mesh = (m) => m.parts.body.children[0];
  assert.equal(mesh(a).geometry, mesh(b).geometry);
  assert.notEqual(a.mat, b.mat);
  assert.equal(mesh(a).userData.sharedGeo, true, 'Monster.dispose leaves shared geometry alone');
  assert.match(src('../src/entities/monsters.js'), /!o\.userData\.sharedGeo\) o\.geometry\.dispose\(\)/);
});
