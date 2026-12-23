import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { archLine } from '../src/world/denSight.js';

/** The arches over the ways of the dens stand across the way, not along it. */

test('an arch laid out like the dens do spans the way: a leg on each side, none in the path', () => {
  const geometry = { boundingBox: { min: { x: -5.8, y: 0, z: -0.8 }, max: { x: 5.8, y: 9, z: 0.8 } } };
  for (const [dx, dz] of [[0, -1], [-11, -12], [18, -8], [6, 14]]) {
    const along = Math.atan2(dx, dz);
    const line = archLine({ position: { x: 0, y: 1.7, z: 0 }, rotation: { y: along }, children: [{ geometry }] });
    const len = Math.hypot(dx, dz);
    // How far each point lies along the way: nothing. The legs come out where the dens put their colliders (5.2 to 5.4).
    for (const [x, , z] of line) assert.ok(Math.abs((x * dx + z * dz) / len) < 1e-9);
    for (const [x, , z] of line.slice(-2)) assert.ok(Math.abs(Math.hypot(x, z) - 5.22) < 0.01);
  }
});

test('every den with arches turns them with the way, and puts the colliders at the same two sides', () => {
  for (const den of ['skyrendDen', 'quagmawDen', 'grimthreshDen', 'sobekarDen', 'velthraDen']) {
    const src = readFileSync(new URL(`../src/world/${den}.js`, import.meta.url), 'utf8');
    assert.match(src, /add\(arches\[[^\]]+\], OX \+ lx, FLOOR - 0\.\d, OZ \+ lz, along, 1\)/, den);
    assert.match(src, /const nx = Math\.cos\(along\);\s+const nz = -Math\.sin\(along\);/, den);
    assert.match(src, /stepAside\(archSight, game\.camera\.position, at, 3\.6\)/, den);
  }
});

test('the exit gate of those dens steps aside while the camera is on its far side', () => {
  for (const den of ['skyrend', 'quagmaw', 'grimthresh', 'sobekar', 'velthra']) {
    const src = readFileSync(new URL(`../src/world/${den}Den.js`, import.meta.url), 'utf8');
    // The name the gate is placed under is the one it is looked up by, or it would never be found.
    assert.match(src, new RegExp(`placeRuneGate\\(world, \\{ name: '${den}-den-gate', parent: group`), den);
    assert.match(src, new RegExp(`const exitGate = group\\.getObjectByName\\('${den}-den-gate'\\);`), den);
    assert.match(src, /update\(dt, at = null, game = null\) \{[^]*?if \(exitGate && game\?\.camera\) exitGate\.visible = game\.camera\.position\.z < gateZ - 0\.6;/, den);
  }
});
