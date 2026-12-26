import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CAMP_RADIUS, CLIFF, FALLS, GATE_Z, POND,
  buildCampPeaks, buildCampTerrain, campHeight, campSurface, peakHeight, wayHalf,
} from '../src/world/campScenery.js';

test('the stage round the fire is level, so hunters stand on the ground', () => {
  for (let a = 0; a < 6.28; a += 0.2) for (const r of [0, 3, 6.4, 8, 10]) assert.ok(Math.abs(campHeight(Math.cos(a) * r, Math.sin(a) * r)) < 1e-9);
});

test('the way to the gate is level and paved', () => {
  let slabs = 0;
  let cells = 0;
  for (let z = -8; z > GATE_Z; z -= 0.5) {
    assert.ok(Math.abs(campHeight(0, z)) < 0.05, `way is level at z=${z}`);
    assert.ok(wayHalf(z) >= 1.9);
    for (let x = -1.5; x <= 1.5; x += 0.3) {
      cells++;
      if (campSurface(x, z, 0).kind === 'slab') slabs++;
    }
  }
  assert.ok(slabs / cells > 0.5, 'most of the way is flagstone');
});

test('the land rises behind the camp and stays low under the camera', () => {
  assert.ok(campHeight(18, -22) > 1.5);
  for (let x = -20; x <= 20; x += 4) assert.ok(campHeight(x, 16) < 1.2, 'front stays below the camera');
});

test('a cliff stands over a pond that holds water', () => {
  const fx = (FALLS.x0 + FALLS.x1) / 2;
  assert.ok(campHeight(fx, CLIFF.z - 2) > 5, 'cliff top');
  assert.ok(campHeight(POND.x, POND.z) < POND.level, 'pond floor is under the water');
  assert.equal(campSurface(POND.x, POND.z, campHeight(POND.x, POND.z)).kind, 'bed');
  assert.ok(campHeight(fx, CLIFF.z - 2) < campHeight(fx + 3, CLIFF.z - 2), 'the stream runs in a notch');
});

test('camp terrain and peaks build into solid, finite geometry', () => {
  const land = buildCampTerrain(0.6);
  const pos = land.attributes.position;
  assert.ok(pos.count > 8000);
  assert.equal(land.attributes.color.count, pos.count);
  assert.equal(land.attributes.aLand.count, pos.count);
  // One skin whose corners are shared (about two faces to a corner), not a tile and its walls for every square, and
  // dead level under the hunters.
  assert.ok(land.index.count / 3 > pos.count * 1.8, 'the ground is one skin');
  for (let i = 0; i < pos.count; i++) if (Math.hypot(pos.getX(i), pos.getZ(i)) < 10) assert.ok(Math.abs(pos.getY(i)) < 1e-6);
  for (let i = 0; i < pos.count; i += 97) {
    assert.ok(Number.isFinite(pos.getY(i)));
    assert.ok(Math.hypot(pos.getX(i), pos.getZ(i)) <= CAMP_RADIUS + 1);
  }
  const peaks = buildCampPeaks(3);
  assert.ok(peaks.attributes.position.count > 2000);
  assert.ok(peakHeight(0, -70) > 6, 'mountains stand behind the trees');
});
