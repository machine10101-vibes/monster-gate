import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { buildSnowYeti, buildYetiKing, YETI_S } from '../src/entities/yeti.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const RIG = ['body', 'head', 'jaw', 'cloth', 'armL', 'armR', 'elbowL', 'elbowR', 'legL', 'legR', 'kneeL', 'kneeR'];
const meshes = (root) => {
  const out = [];
  root.traverse((o) => o.isMesh && out.push(o));
  return out;
};
const tris = (root) => meshes(root).reduce((n, m) => n + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);

test('the Ravenous Snow Yeti shares the King\'s sculpt on the same skeleton, without his crown or axe', () => {
  const yeti = buildSnowYeti();
  const king = buildYetiKing();
  for (const k of RIG) {
    assert.ok(yeti.parts[k], `Snow Yeti part ${k}`);
    assert.ok(king.parts[k], `King part ${k}`);
    // yetiAI.js poses both by these joints, so they must sit in the same place.
    assert.deepEqual(yeti.parts[k].position.toArray(), king.parts[k].position.toArray(), `${k} joint`);
  }
  assert.equal(yeti.parts.crown, undefined, 'no crown');
  assert.equal(yeti.parts.axe, undefined, 'no axe');
  assert.ok(king.parts.crown && king.parts.axe);
  assert.equal(YETI_S, 0.04);
  const model = src('../src/entities/yetiKing.js');
  assert.match(model, /export const buildSnowYetiModel = \(\) => build\(false\)/);
  assert.doesNotMatch(src('../src/entities/yeti.js'), /yetiDetail|furClump/, 'the old speckled painters are gone');
});

test('the Snow Yeti is drawn finer than it was, with glowing eyes, for no more triangles', () => {
  const yeti = buildSnowYeti();
  const n = tris(yeti.root);
  assert.ok(n > 100000, `a dense sculpt (${n})`);
  assert.ok(n < 183000, `no heavier than the model it replaces (${n})`);
  assert.ok(n < tris(buildYetiKing().root), 'lighter than the King');
  assert.ok(meshes(yeti.parts.head).some((m) => m.material.isMeshBasicMaterial), 'lit eyes');
  // On screen (scale 2) its voxels are smaller than the old model's 0.04 x 2.
  assert.match(src('../src/entities/yetiKing.js'), /snow: 1\.15/);
});

test('yetis spawn four at a time: each is a clone that shares the carved geometry and owns its material', () => {
  const a = buildSnowYeti();
  const b = buildSnowYeti();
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
  for (const k of RIG) assert.notEqual(a.parts[k], b.parts[k], `${k} is posed per yeti`);
  const k1 = buildYetiKing();
  const k2 = buildYetiKing();
  assert.equal(meshes(k1.root)[0].geometry, meshes(k2.root)[0].geometry);
  assert.notEqual(meshes(k1.root)[0].geometry, ma[0].geometry, 'the King keeps his own sculpt');
  assert.ok(meshes(k1.parts.axe).every((m) => m.userData.sharedGeo));
  assert.match(src('../src/entities/monsters.js'), /!o\.userData\.sharedGeo\) o\.geometry\.dispose\(\)/);
});
