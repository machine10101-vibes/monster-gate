import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from 'three';
import { buildDarkBlade, buildDarkHexer, buildShadowguard, buildDarkPrince } from '../src/entities/darkElfModel.js';
import { buildDarkElfMage, buildDarkElfRogue, buildDarkElfScout } from '../src/entities/darkRaiders.js';
import { buildPirate } from '../src/entities/pirate.js';
import { buildCursedPirate } from '../src/entities/cursedPirate.js';

function geometry(root) {
  const meshes = [];
  root.traverse(o => { if (o.isMesh) meshes.push(o.geometry); });
  return meshes;
}

test('dark elf equipment follows the arm through a stroke and reuses geometry', () => {
  for (const build of [buildDarkBlade, buildDarkHexer, buildShadowguard, buildDarkPrince,
    buildDarkElfScout, buildDarkElfRogue, buildDarkElfMage]) {
    const { root, parts } = build();
    const copy = build();
    const shared = geometry(copy.root);
    const meshes = geometry(root);
    assert.ok(meshes.length && meshes.length === shared.length);
    meshes.forEach((mesh, i) => assert.equal(mesh, shared[i]));
    const caster = build === buildDarkHexer;
    const weapon = caster ? parts.orb : parts.sword ?? parts.elbowR.getObjectByName('dagger') ?? parts.hand;
    if (caster) assert.equal(parts.sword.children.length, 0);
    if (build === buildDarkElfRogue) assert.ok(parts.elbowL.getObjectByName('dagger'));
    root.updateMatrixWorld(true);
    const box = new Box3().setFromObject(weapon);
    assert.ok(box.max.y > box.min.y);
    (caster ? parts.armL : parts.armR).rotation.x -= 1;
    root.updateMatrixWorld(true);
    assert.ok(box.min.distanceTo(new Box3().setFromObject(weapon).min) > 0.05);
  }
});

test('the shared rig keeps pirate gear separate from the Court', () => {
  const blades = new Set();
  for (const build of [buildPirate, buildCursedPirate, buildDarkBlade, buildShadowguard, buildDarkPrince]) {
    const { parts } = build();
    const [blade] = geometry(parts.sword);
    assert.ok(blade && !blades.has(blade));
    blades.add(blade);
    assert.equal(geometry(parts.hat).length > 0, build === buildPirate || build === buildCursedPirate);
  }
});

test('no hair shows through the top of the Shadowguard helm or the Hexer hood', () => {
  // The brightest colour on the upper fifth of the head piece itself, under whatever is worn over it.
  const crown = (build) => {
    const { parts } = build();
    // The head piece is the one hung first; the helm, the hood and the hair come after it.
    const g = geometry(parts.head)[0];
    const { position: p, color: c } = g.attributes;
    g.computeBoundingBox();
    const line = g.boundingBox.max.y - (g.boundingBox.max.y - g.boundingBox.min.y) * 0.2;
    let bright = 0;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > line) bright = Math.max(bright, (c.getX(i) + c.getY(i) + c.getZ(i)) / 3);
    return bright;
  };
  const hair = crown(buildDarkBlade);
  assert.ok(crown(buildShadowguard) < hair * 0.4, `helm ${crown(buildShadowguard)} against hair ${hair}`);
  assert.ok(crown(buildDarkHexer) < hair * 0.4, `hood ${crown(buildDarkHexer)} against hair ${hair}`);
});
