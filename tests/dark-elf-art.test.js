import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from 'three';
import { buildDarkPrince } from '../src/entities/darkElfModel.js';
import { buildPirate } from '../src/entities/pirate.js';
import { buildCursedPirate } from '../src/entities/cursedPirate.js';

function geometry(root) {
  const meshes = [];
  root.traverse(o => { if (o.isMesh) meshes.push(o.geometry); });
  return meshes;
}

test('dark elf equipment follows the arm through a stroke and reuses geometry', () => {
  for (const build of [buildDarkPrince]) {
    const { root, parts } = build();
    const copy = build();
    const shared = geometry(copy.root);
    const meshes = geometry(root);
    assert.ok(meshes.length && meshes.length === shared.length);
    meshes.forEach((mesh, i) => assert.equal(mesh, shared[i]));
    const weapon = parts.sword;
    root.updateMatrixWorld(true);
    const box = new Box3().setFromObject(weapon);
    assert.ok(box.max.y > box.min.y);
    parts.armR.rotation.x -= 1;
    root.updateMatrixWorld(true);
    assert.ok(box.min.distanceTo(new Box3().setFromObject(weapon).min) > 0.05);
  }
});

test('the shared rig keeps pirate gear separate from the Court', () => {
  const blades = new Set();
  for (const build of [buildPirate, buildCursedPirate, buildDarkPrince]) {
    const { parts } = build();
    const [blade] = geometry(parts.sword);
    assert.ok(blade && !blades.has(blade));
    blades.add(blade);
    assert.equal(geometry(parts.hat).length > 0, build === buildPirate || build === buildCursedPirate);
  }
});
