import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { MOUNT_ORDER } from '../src/data/mounts.js';
import { buildSubject } from '../src/ui/catalog.js';
import { setForPortrait } from '../src/ui/ridingStable.js';
import { buildHorseModel, disposeHorseModel } from '../src/world/horseModels.js';

// No mount is cut off at the edge of its picture, on its card in the stable or in the menus: a new body that is wider than the old
// one loses its tusks and its feet there first.

/** How far out in the picture the outermost corner of it is: 1 is the edge. */
function reach(root, camera) {
  root.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  const view = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const [m, v] = [new THREE.Matrix4(), new THREE.Vector3()];
  const out = [0, 0];
  root.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    m.multiplyMatrices(view, o.matrixWorld);
    const at = o.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i).applyMatrix4(m);
      out[0] = Math.max(out[0], Math.abs(v.x));
      out[1] = Math.max(out[1], Math.abs(v.y));
    }
  });
  return out.map((n) => +n.toFixed(3));
}

test('every mount is whole on its card in the stable', () => {
  for (const kind of MOUNT_ORDER) {
    const horse = buildHorseModel(kind);
    const camera = new THREE.PerspectiveCamera(24, 320 / 230, 0.05, 60);
    setForPortrait(horse, kind, camera);
    const [x, y] = reach(horse.root, camera);
    assert.ok(x < 0.99 && y < 0.99, `${kind}: ${x} across, ${y} up`);
    disposeHorseModel(horse);
  }
});

test('every mount is whole in the menus, and fills its picture', () => {
  for (const id of MOUNT_ORDER) {
    const s = buildSubject({ kind: 'mount', id });
    const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 200);
    const away = (s.radius / Math.sin((28 * Math.PI) / 360)) * 1.04;
    camera.position.set(0, Math.sin(s.pitch) * away, Math.cos(s.pitch) * away);
    camera.lookAt(0, 0, 0);
    s.spin.rotation.y = s.yaw;
    const [x, y] = reach(s.spin, camera);
    assert.ok(x < 0.99 && y < 0.99, `${id}: ${x} across, ${y} up`);
    assert.ok(Math.max(x, y) > 0.7, `${id}: ${x} across, ${y} up`);
    s.release();
  }
});
