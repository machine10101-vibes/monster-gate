import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { buildSlime, buildBoar, buildWraith } from '../src/entities/gateBrood.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const meshes = (root) => {
  const out = [];
  root.traverse((o) => o.isMesh && out.push(o));
  return out;
};
const tris = (root) => meshes(root).reduce((n, m) => n + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);
const glows = (root) => meshes(root).some((m) => m.material.isMeshBasicMaterial);
const box = (root) => new THREE.Box3().setFromObject(root);
const near = (a, b, label) => assert.ok(Math.abs(a - b) < 1e-9, `${label}: ${a} vs ${b}`);

test('the slimes and the wraith are still one body that monsters.js squashes and sways', () => {
  for (const [name, m] of [['Gate Slime', buildSlime('green')], ['Void Slime', buildSlime('purple')], ['Gate Wraith', buildWraith()]]) {
    assert.ok(m.root.isObject3D, name);
    assert.equal(m.body, m.parts.body, `${name}: body is the posed part`);
    assert.equal(m.body.parent, m.root);
    assert.deepEqual(m.body.position.toArray(), [0, 0, 0], `${name}: body pivots at the ground`);
    assert.ok(m.mat.emissive, `${name}: a material that can flash`);
  }
  assert.equal(buildSlime().parts.body.children.length, buildSlime('green').parts.body.children.length, 'green is the default');
});

test('the Thorn Boar keeps the joints its gait was written for', () => {
  const S = 0.065;
  const { root, mat, parts } = buildBoar();
  assert.ok(mat.emissive);
  near(parts.body.position.y, 9 * S, 'body');
  assert.deepEqual(parts.head.position.toArray(), [0, 18 * S, 12 * S]);
  assert.deepEqual(parts.tail.position.toArray(), [0, 15 * S, -14 * S]);
  assert.equal(parts.legs.length, 4);
  // Front-left, front-right, back-left, back-right: the walk and the charge pair them by index.
  [[-4.5, 8], [4.5, 8], [-4.5, -8], [4.5, -8]].forEach(([x, z], i) => assert.deepEqual(parts.legs[i].position.toArray(), [x * S, 10 * S, z * S], `leg ${i}`));
  for (const p of [parts.body, parts.head, parts.tail, ...parts.legs]) assert.equal(p.parent, root);
  // Front and hind legs are different sculpts.
  assert.equal(meshes(parts.legs[0])[0].geometry, meshes(parts.legs[1])[0].geometry);
  assert.notEqual(meshes(parts.legs[0])[0].geometry, meshes(parts.legs[2])[0].geometry);
  const b = box(root);
  assert.ok(Math.abs(b.min.y) < 0.04, `hooves on the ground (${b.min.y})`);
  assert.ok(b.max.z > 1.6 && b.max.z < 2, `snout reaches about as far as it did (${b.max.z})`);
});

test('each stands where the old model stood, at about its size', () => {
  const slime = box(buildSlime('green').root);
  assert.ok(Math.abs(slime.min.y) < 0.02, 'slime rests on the ground');
  assert.ok(slime.max.x - slime.min.x > 0.95 && slime.max.x - slime.min.x < 1.25, `slime width ${slime.max.x - slime.min.x}`);
  assert.ok(Math.abs(slime.max.x + slime.min.x) < 0.1, 'slime is centred on its hit circle');
  const voidS = box(buildSlime('purple').root);
  assert.ok(voidS.max.y > slime.max.y - 0.2 && voidS.max.y < 1.2, `void slime height ${voidS.max.y}`);
  const wraith = box(buildWraith().root);
  assert.ok(wraith.max.y > 1.9 && wraith.max.y < 2.2, `wraith height ${wraith.max.y}`);
  assert.ok(wraith.min.y >= 0 && wraith.min.y < 0.15, 'the tail hangs to where it did');
});

test('they are sculpted fine, within a budget a pack can afford', () => {
  // The old box models were 2,400 (slimes), 6,900 (boar) and 3,800 (wraith) triangles.
  const budget = { slime: [12000, 24000], voidslime: [12000, 24000], boar: [25000, 50000], wraith: [20000, 42000] };
  const built = { slime: buildSlime('green'), voidslime: buildSlime('purple'), boar: buildBoar(), wraith: buildWraith() };
  for (const [k, [lo, hi]] of Object.entries(budget)) {
    const n = tris(built[k].root);
    assert.ok(n > lo && n < hi, `${k}: ${n} triangles`);
  }
  assert.equal(glows(built.slime.root), false, 'the Gate Slime does not glow');
  assert.ok(glows(built.voidslime.root), 'Void Slime: burning eyes, stars and crystal tips');
  assert.ok(glows(built.boar.parts.head), 'Thorn Boar: red eyes');
  assert.equal(glows(built.boar.parts.body), false);
  assert.ok(glows(built.wraith.root), 'Gate Wraith: eyes, runes and the Gate shard');
  assert.notEqual(meshes(built.slime.root)[0].geometry, meshes(built.voidslime.root)[0].geometry, 'two different slimes');
});

test('a pack shares one sculpt: each spawn is a clone with its own material', () => {
  for (const build of [() => buildSlime('green'), () => buildSlime('purple'), buildBoar, buildWraith]) {
    const a = build();
    const b = build();
    assert.notEqual(a.root, b.root);
    assert.notEqual(a.mat, b.mat, 'a hit flash on one must not light the others');
    const ma = meshes(a.root);
    const mb = meshes(b.root);
    assert.equal(ma.length, mb.length);
    ma.forEach((m, i) => {
      assert.equal(m.geometry, mb[i].geometry, 'shared geometry');
      assert.equal(m.userData.sharedGeo, true, 'Monster.dispose() must leave shared geometry alone');
      if (!m.material.isMeshBasicMaterial) assert.equal(m.material, a.mat);
    });
    assert.notEqual(a.parts.body, b.parts.body, 'posed per monster');
  }
  const one = buildBoar();
  const two = buildBoar();
  one.parts.legs[0].rotation.x = 0.5;
  assert.ok(Math.abs(two.parts.legs[0].rotation.x) < 1e-12);
});

test('monsters.js builds the Gate brood from the new sculpts', () => {
  const monsters = src('../src/entities/monsters.js');
  assert.match(monsters, /import \{ buildSlime, buildBoar, buildWraith \} from '\.\/gateBrood\.js';/);
  assert.match(monsters, /!o\.userData\.sharedGeo\) o\.geometry\.dispose\(\)/);
  assert.doesNotMatch(src('../src/entities/creatures.js'), /export function build(Slime|Boar|Wraith)\b/, 'the old box models are gone');
});
