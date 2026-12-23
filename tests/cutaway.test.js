import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { makeCutaway, cutHeight, CUT_HEIGHT } from '../src/world/cutaway.js';
import { patchHide, toonMaterial } from '../src/engine/materials.js';

/** The walls of the throne halls step aside between the camera and the hunter (src/world/cutaway.js). */

test('only stone between the hunter and the camera is cut, and less of it the nearer the camera stands', () => {
  assert.equal(cutHeight(-5, 0, 1.3), Infinity, 'the far side of the hunter is never cut');
  assert.equal(cutHeight(0, 0, 1.3), Infinity, 'nor is what they stand beside');
  assert.equal(cutHeight(2, 0, 1.3), CUT_HEIGHT, 'a wall at their back is cut to waist height');
  assert.ok(cutHeight(8, 0, 1.3) > cutHeight(5, 0, 1.3), 'the cut rises toward the camera');
  assert.ok(cutHeight(5, 16, 1.3) > cutHeight(5, 0, 1.3) + 5, 'and to the sides, so the hall keeps its walls');
  // The camera's line of sight to the hunter (1.3 m up) clears the cut all the way to a camera 12 m back and 16 m up.
  const slope = 16 / 12;
  for (let along = 0.5; along < 12; along += 0.5) assert.ok(cutHeight(along, 0, slope) < 1.6 + along * slope, `the view is open ${along} m back`);
});

/** Compile hooks as the renderer calls them, on three's own shader text. */
const compile = (material, lib) => {
  const shader = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader };
  material.onBeforeCompile(shader, null);
  return shader;
};

test('the cut reaches every kind of material the halls are built of', () => {
  const cut = makeCutaway(2);
  const solid = patchHide(toonMaterial({ vertexColors: true }), 'solid');
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  for (const [m, lib] of [[solid, THREE.ShaderLib.toon], [glow, THREE.ShaderLib.basic]]) {
    const w = cut.wrap(m);
    assert.notEqual(w, m, 'the shared material itself is left alone');
    assert.equal(cut.wrap(m), w, 'one copy, whoever asks');
    const s = compile(w, lib);
    assert.ok(s.uniforms.uCutAt && s.uniforms.uCutTo);
    assert.match(s.vertexShader, /vCut = \(modelMatrix \* cutWorld\)\.xyz/);
    assert.match(s.fragmentShader, /cutHeight\(vCut\.xz\)[^\n]*discard/);
    assert.notEqual(w.customProgramCacheKey(), m.customProgramCacheKey?.() ?? '', 'and a program of its own');
  }
  // What the wrapped material already did, it still does.
  assert.match(compile(cut.wrap(solid), THREE.ShaderLib.toon).fragmentShader, /uHideRadius/);
  const section = cut.section([[0, 0, 11], [1, 0, 11]], () => [0.4, 0.4, 0.4]);
  assert.equal(section.geometry.index.count, 12);
  const s = compile(section.material, THREE.ShaderLib.toon);
  assert.match(s.vertexShader, /transformed\.y = uCutAt\.z \+ cutHeight\(position\.xz\)/);
  assert.match(s.fragmentShader, /vCut\.y < 0\.1/);
});

test('the cut follows the camera round the hunter and closes in first person', () => {
  const cut = makeCutaway(2);
  const w = cut.wrap(new THREE.MeshBasicMaterial());
  const { uCutAt, uCutTo } = compile(w, THREE.ShaderLib.basic).uniforms;
  const hunter = { x: 10, y: 2, z: 20 };
  for (let i = 0; i < 60; i++) cut.aim(hunter, { x: 10, y: 18, z: 32 }, 1 / 30);
  assert.ok(uCutAt.value.w > 0.98);
  assert.deepEqual([uCutAt.value.x, uCutAt.value.y, uCutAt.value.z], [10, 20, 2]);
  assert.ok(Math.abs(uCutTo.value.x) < 1e-6 && Math.abs(uCutTo.value.y - 1) < 1e-6);
  cut.aim(hunter, { x: 22, y: 18, z: 20 }, 1 / 30);
  assert.ok(Math.abs(uCutTo.value.x - 1) < 1e-6 && Math.abs(uCutTo.value.y) < 1e-6);
  for (let i = 0; i < 60; i++) cut.aim(hunter, { x: 10, y: 3.6, z: 20.1 }, 1 / 30);
  assert.ok(uCutAt.value.w < 0.02);
});
