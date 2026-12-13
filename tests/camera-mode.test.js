import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  CAMERA_MODES, FREE_CAM, clampFreePitch, freeCameraPose, freeClearDist, isFirstPerson, readCameraMode, writeCameraMode, zoomFreeDist,
} from '../src/engine/cameraMode.js';

const store = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};
const flat = () => 0;
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('the classic camera is the first option and the default; the free orbit camera is the second', () => {
  assert.deepEqual(CAMERA_MODES.map((m) => m.id), ['classic', 'free']);
  const s = store();
  assert.equal(readCameraMode(s), 'classic');
  assert.equal(writeCameraMode('free', s), 'free');
  assert.equal(readCameraMode(s), 'free');
  assert.equal(writeCameraMode('anything', s), 'classic');
  assert.equal(readCameraMode(s), 'classic');
  assert.equal(readCameraMode(null), 'classic');
});

test('the free camera zooms from far back all the way in to first person and back out', () => {
  let d = FREE_CAM.defaultDist;
  for (let i = 0; i < 80; i++) d = zoomFreeDist(d, 1);
  assert.equal(d, FREE_CAM.maxDist, 'pulls far back');
  for (let i = 0; i < 80; i++) d = zoomFreeDist(d, -1);
  assert.equal(d, 0, 'zooms all the way in');
  assert.ok(isFirstPerson(d));
  d = zoomFreeDist(d, 1);
  assert.ok(d > FREE_CAM.firstPerson && d < 4, `one step out of first person lands just behind the head (${d})`);
  assert.equal(zoomFreeDist(12, 0), 12);
});

test('the free camera tilts from below the shoulder to nearly overhead, no further', () => {
  assert.equal(clampFreePitch(-5), FREE_CAM.minPitch);
  assert.equal(clampFreePitch(5), FREE_CAM.maxPitch);
  assert.ok(FREE_CAM.minPitch < 0, 'can look up from low down');
  assert.ok(FREE_CAM.maxPitch > 1.3, 'can look nearly straight down on ground mechanics');
});

test('the orbit camera circles the head at its distance, on every side', () => {
  const foot = { x: 10, y: 2, z: -4 };
  for (const yaw of [0, Math.PI / 2, Math.PI, -2]) {
    const pose = freeCameraPose(foot, yaw, 0.4, 12, flat);
    assert.equal(pose.firstPerson, false);
    assert.deepEqual(pose.target, { x: 10, y: 2 + FREE_CAM.headY, z: -4 });
    const p = pose.position;
    const d = Math.hypot(p.x - pose.target.x, p.y - pose.target.y, p.z - pose.target.z);
    assert.ok(Math.abs(d - 12) < 1e-9, `distance ${d}`);
    assert.ok(Math.abs(Math.atan2(p.x - 10, p.z + 4) - Math.atan2(Math.sin(yaw), Math.cos(yaw))) < 1e-9, 'orbits to the yaw');
  }
});

test('looking up from low down, the camera slides in along the ground instead of sinking under it', () => {
  const foot = { x: 0, y: 0, z: 0 };
  const pose = freeCameraPose(foot, 0, -0.5, 20, flat);
  assert.ok(pose.position.y >= FREE_CAM.groundClear - 1e-9, `above the ground (${pose.position.y})`);
  assert.ok(pose.dist < 20 && pose.dist >= 0.6, `pulled in (${pose.dist})`);
  // A hill behind the hunter stops the camera short of it.
  const hill = (x, z) => (z > 5 ? 30 : 0);
  assert.ok(freeClearDist({ x: 0, y: 1.5, z: 0 }, 0, 0.3, 20, hill) <= 5);
});

test('zoomed all the way in, the camera is at the eyes looking out along the view', () => {
  const foot = { x: 3, y: 1, z: 3 };
  const pose = freeCameraPose(foot, 0, 0, 0, flat);
  assert.equal(pose.firstPerson, true);
  assert.deepEqual(pose.position, { x: 3, y: 1 + FREE_CAM.eyeY, z: 3 });
  // Camera yaw 0 sits on +z of the hunter, so the eyes look toward -z.
  assert.ok(pose.target.z < pose.position.z);
  const up = freeCameraPose(foot, 0, -0.5, 0, flat);
  assert.ok(up.target.y > up.position.y, 'tilting the camera low looks up');
});

test('the game wires the camera setting, the input and first person', () => {
  const main = src('../src/main.js');
  const options = src('../src/ui/options.js');
  const input = src('../src/engine/input.js');
  assert.match(options, /label: 'Camera'/);
  assert.match(options, /choice\('gfx-switch set-camera', CAMERA_MODES/);
  assert.match(main, /positionFreeCamera\(dt\)/);
  assert.match(main, /showOwnModel\(!pose\.firstPerson\)/);
  assert.match(input, /this\.freeCam = readCameraMode\(\) === 'free'/);
  assert.match(input, /pinchMoved\(\)/);
});
