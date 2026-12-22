import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildGrandiose } from '../src/entities/grandioseModel.js';
import { animate } from '../src/entities/grandioseAI.js';
import { buildShellscuttler, SCUTTLER_SHELLS } from '../src/entities/bellwardenModel.js';
import { buildTideDen } from '../src/world/tideDen.js';
import { TIDE_DEN } from '../src/data/tideDen.js';

test('Grandiose straightens to swim, opens his jaw, and disappears under the surface', () => {
  const model = buildGrandiose();
  const m = { model, baseScale: TIDE_DEN.scale, y: 0 };
  const { parts, root } = model;
  assert.equal(parts.segs.length, 10);
  assert.equal(parts.fluke.parent, parts.segs.at(-1));
  assert.ok(parts.neck.rotation.x < -0.4);
  assert.ok(model.tris < 230000);
  root.scale.setScalar(m.baseScale);
  function pose(state, spd, sub) {
    Object.assign(m, { state, sub });
    for (let i = 0; i < 60; i++) {
      m.t = i / 60;
      root.position.y = animate(m, 1 / 60, { t: m.t, spd }).rootY;
    }
    return new THREE.Box3().setFromObject(root, true);
  }
  const idle = pose('idle', 0, 0);
  const swim = pose('swim', 5, 0);
  assert.ok(swim.min.z < idle.min.z);
  pose('bitewind', 0, 0);
  assert.ok(parts.jaw.rotation.x > 0.6);
  pose('bite', 0, 0);
  assert.ok(parts.jaw.rotation.x < 0.1);
  assert.ok(pose('under', 0, 1).max.y < TIDE_DEN.water);
});

test('every shell keeps the articulated pincers and reuses its detailed meshes', () => {
  const meshes = root => {
    const items = [];
    root.traverse(o => { if (o.isMesh) items.push(o.geometry); });
    return items;
  };
  for (const shell of SCUTTLER_SHELLS) {
    const a = buildShellscuttler(shell), b = buildShellscuttler(shell);
    assert.equal(a.parts.shellKind, shell);
    assert.equal(a.parts.legs.length, 6);
    assert.ok(a.tris < 45000);
    for (const { a: arm, f } of a.parts.claws) assert.equal(f.parent, arm);
    const copy = meshes(b.root);
    meshes(a.root).forEach((g, i) => assert.equal(g, copy[i]));
  }
});

test('the grotto keeps the shared water clock, separate colours and walkable posts', () => {
  const base = new THREE.MeshBasicMaterial();
  const waterMat = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 1 }, uDeep: { value: new THREE.Color(0) } } });
  const den = buildTideDen({ mats: { terrain: base, glow: base, solid: base }, waterMat, circle() {} });
  const water = den.group.getObjectByName('tide-water').material;
  assert.equal(water.uniforms.uTime, waterMat.uniforms.uTime);
  assert.notEqual(water.uniforms.uDeep, waterMat.uniforms.uDeep);
  assert.ok(den.walkable(TIDE_DEN.platform.x, TIDE_DEN.platform.z));
  const guards = den.posts.filter(p => p.type === 'shellscuttler');
  assert.equal(guards.length, TIDE_DEN.guards.length);
  for (const p of guards) assert.ok(den.walkable(p.x, p.z));
  den.group.visible = true;
  den.update(0.05);
});
