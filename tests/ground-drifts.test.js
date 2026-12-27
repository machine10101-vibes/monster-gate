import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { LAYER, SHEET_MEAN, topLayer } from '../src/engine/groundSheet.js';
import { TILE } from '../src/engine/materials.js';
import { buildSnowMound } from '../src/world/arcticModels.js';
import { buildSastrugi } from '../src/world/landModels.js';
import { W } from '../src/world/terrain.js';
import { buildAshMound } from '../src/world/volcanicModels.js';
import { groundTint, wearGround } from '../src/world/wearGround.js';

const DRIFTS = { 'snow mound': [buildSnowMound, LAYER.SNOW], 'ash mound': [buildAshMound, LAYER.ASH], sastrugi: [buildSastrugi, LAYER.SNOW] };

test('a drift is a swell of the ground: its hem lies under the surface in the ground\'s own colour, and it faces the sky', () => {
  for (const [name, [build, layer]] of Object.entries(DRIFTS)) for (const seed of [1, 2, 3]) {
    const { geo, kind } = build(seed)[0];
    assert.equal(kind, 'solid');
    assert.equal(geo.userData.wears, layer, name);
    const [p, n, c] = ['position', 'normal', 'color'].map((k) => geo.attributes[k]);
    let hem = 0;
    let top = 0;
    for (let i = 0; i < p.count; i++) {
      assert.ok(n.getY(i) > 0, `${name} ${seed}: a corner faces down`);
      top = Math.max(top, p.getY(i));
      if (p.getY(i) > -0.04) continue;
      hem++;
      for (let k = 0; k < 3; k++) assert.ok(Math.abs(c.getComponent(i, k) / SHEET_MEAN[layer][k] - 1) < 0.08, `${name} ${seed}: hem colour ${k}`);
    }
    assert.ok(hem >= 20 && top > 0.15 && top < 0.7, `${name} ${seed}: hem ${hem}, top ${top}`);
    const v = [0, 1, 2].map(() => new THREE.Vector3());
    for (let k = 0; k < geo.index.count; k += 3) {
      v.forEach((q, j) => q.fromBufferAttribute(p, geo.index.getX(k + j)));
      assert.ok(v[1].sub(v[0]).cross(v[2].sub(v[0])).y > -1e-6, `${name} ${seed}: a face is turned over`);
    }
  }
});

test('each copy of a drift wears the tint of the ground under it', () => {
  assert.equal(topLayer(TILE.SNOW), LAYER.SNOW);
  const top = new Uint8Array(W * W).fill(TILE.SNOW);
  const tint = new Float32Array(W * W * 3).fill(0.5);
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) if (x >= 40) {
    top[z * W + x] = TILE.GRASS;
    tint.fill(9, (z * W + x) * 3, (z * W + x) * 3 + 3);
  }
  const lands = [{ x0: 100, z0: 200, data: { top, tint } }];
  assert.deepEqual(groundTint(lands, LAYER.SNOW, 110.5, 210.5), [0.5, 0.5, 0.5]);
  assert.deepEqual(groundTint(lands, LAYER.SNOW, 139.5, 210.5), [0.5, 0.5, 0.5], 'grass beside it is left out');
  assert.equal(groundTint(lands, LAYER.SNOW, 160.5, 210.5), null);
  assert.equal(groundTint(lands, LAYER.SNOW, 5, 5), null, 'no land there');
  const { geo } = buildSnowMound(1)[0];
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), 2);
  mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(110.5, 0, 210.5));
  mesh.setMatrixAt(1, new THREE.Matrix4().makeTranslation(160.5, 0, 210.5));
  wearGround(mesh, geo, lands);
  assert.deepEqual([...mesh.instanceColor.array], [0.5, 0.5, 0.5, 1, 1, 1]);
  const plain = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 1);
  wearGround(plain, plain.geometry, lands);
  assert.equal(plain.instanceColor, null, 'what is not heaped from the ground keeps its own colour');
});
