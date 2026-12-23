import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import { archLine, stepAside } from '../src/world/denSight.js';
import { placeRuneGate } from '../src/world/runeGate.js';
import { tendExitGate } from '../src/world/cave.js';

const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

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
    const code = src(`world/${den}.js`);
    assert.match(code, /add\(arches\[[^\]]+\], OX \+ lx, FLOOR - 0\.\d, OZ \+ lz, along, 1\)/, den);
    assert.match(code, /const nx = Math\.cos\(along\);\s+const nz = -Math\.sin\(along\);/, den);
    assert.match(code, /stepAside\(archSight, game\.camera\.position, at, 3\.6\)/, den);
  }
});

test("the trilithons of Morrowgaunt's den span the passage too, their lantern and colliders with them", () => {
  const code = src('world/morrowgauntDen.js');
  assert.match(code, /const along = Math\.atan2\(bx - ax, bz - az\);\s+const nx = Math\.cos\(along\);\s+const nz = -Math\.sin\(along\);/);
  assert.match(code, /add\(trilithon\[arches % 2\], x, FLOOR - 0\.1, z, along, 0\.98\)/);
  assert.match(code, /world\.circle\(x \+ nx \* sd \* 4\.4, z \+ nz \* sd \* 4\.4, 0\.9\)/);
  assert.match(code, /lights\.push\(\{ x: x \+ nx \* 0\.5, y: FLOOR \+ 2\.2, z: z \+ nz \* 0\.5/);
  // One between the camera and the hunter is not drawn; the rest are.
  assert.match(code, /for \(const \{ g \} of archSight\) g\.visible = true;\s+if \(at && game\?\.camera\) stepAside\(archSight, game\.camera\.position, at, 3\.6\);/);
});

test('an arch steps aside once the hunter is through it, not while they walk up to it', () => {
  const geometry = { boundingBox: { min: { x: -5.2, y: 0, z: -0.9 }, max: { x: 5.2, y: 6.6, z: 0.9 } } };
  const g = { position: { x: 0, y: 1.6, z: 0 }, rotation: { y: Math.PI }, children: [{ geometry }], visible: true };
  const list = [{ g, line: archLine(g) }];
  // The follow camera: about 14 m up and 11 m south of a hunter who walks north (down in z).
  const seen = (z) => { g.visible = true; stepAside(list, { x: 0, y: 16, z: z + 11 }, { x: 0, y: 1.7, z }, 3.6); return g.visible; };
  assert.ok(seen(12) && seen(6) && seen(3));
  assert.ok(!seen(-2) && !seen(-5));
  assert.ok(seen(-14));
});

test('the exit gate of a den steps aside while the camera is on its far side, with its light and a mark on the ground left', () => {
  const inside = new THREE.Group();
  const outside = new THREE.Group();
  const world = { group: outside, den: { group: inside }, circle() {}, heightAt: () => 0 };
  const exit = placeRuneGate(world, { name: 'some-den-gate', parent: inside, x: 40, z: 100, y: 1.7, yaw: Math.PI, collide: false });
  const other = placeRuneGate(world, { name: 'outer-gate', x: 40, z: 100, yaw: Math.PI, collide: false });
  const mark = exit.group.getObjectByName('gate-pool');
  const drawn = (site) => site.group.children.filter((o) => !o.isLight && o !== mark).map((o) => o.visible);
  const lit = (site) => site.group.visible && site.group.children.filter((o) => o.isLight).every((o) => o.visible);
  assert.ok(drawn(exit).length > 3);
  exit.group.updateMatrixWorld(true);
  const at = mark.getWorldPosition(new THREE.Vector3());
  assert.ok(at.z < 100 && at.z > 98 && Math.abs(at.x - 40) < 1e-6 && at.y > 1.7);
  assert.equal(other.group.getObjectByName('gate-pool'), undefined);
  // The swirl's shader is the gate's own, less the fade at the foot of the arch.
  assert.doesNotMatch(mark.material.fragmentShader, /fade/);
  assert.match(mark.material.fragmentShader, /uAlpha \* \(1\.0 - smoothstep\(1\.56, 2\.60, r\)\);/);
  // Behind the gate (where the follow camera is when a hunter arrives), beside it on the far side, then past it.
  for (const [cam, shown] of [[{ x: 40, y: 15, z: 104 }, false], [{ x: 45, y: 15, z: 101 }, false], [{ x: 40, y: 15, z: 90 }, true]]) {
    tendExitGate(world, cam);
    assert.ok(drawn(exit).every((v) => v === shown), JSON.stringify(cam));
    // The way out never goes unmarked: its swirl lies on the ground, on the hunter's side, while the gate is not drawn.
    assert.equal(mark.visible, !shown);
    // Turning a light on or off makes every lit material compile again.
    assert.ok(lit(exit));
    // A gate out in the world is none of its business.
    assert.ok(drawn(other).every(Boolean));
  }
});

test('the game tends the exit gate of whichever den it is in, right after the den itself', () => {
  assert.match(src('main.js'), /this\.world\.den\.update\?\.\(dt, this\.player\?\.pos, this\);\s+if \(this\.world\.realm === 'cave'\) tendExitGate\(this\.world, this\.camera\.position\);/);
  // Every den puts its exit gate in its own group, which is how it is found, facing the hunter's side (north).
  const dens = readdirSync(new URL('../src/world/', import.meta.url)).filter((f) => /placeRuneGate\(world, \{ name: [^,]*, parent: group/.test(src(`world/${f}`)));
  assert.ok(dens.length >= 15, dens.join());
  for (const f of dens) {
    assert.match(src(`world/${f}`), /placeRuneGate\(world, \{ name: [^,]*(?:-gate|-den-gate)['`], parent: group, x: [^,]+, z: [^,]+, y: .+, yaw: Math\.PI, collide: false \}\);/, f);
    // No den keeps a rule of its own beside it.
    assert.doesNotMatch(src(`world/${f}`), /exitGate/, f);
  }
});
