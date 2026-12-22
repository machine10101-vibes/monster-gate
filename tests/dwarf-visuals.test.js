import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from 'three';
import { buildDarkDwarfAxe, buildDarkDwarfBolt, buildSlagmaster, buildBlackRock, CROSSBOW_MUZZLE } from '../src/entities/darkDwarfModel.js';
import { buildDarkDwarfHunter, buildDarkDwarfCannoneer, buildDarkDwarfWarrior } from '../src/entities/darkRaiders.js';

function geometry(root) {
  const list = [];
  root.traverse(o => { if (o.isMesh) list.push(o.geometry); });
  return list;
}

test('the seven dwarves share geometry between spawns and keep weapons on their moving mounts', () => {
  for (const build of [buildDarkDwarfAxe, buildDarkDwarfBolt, buildSlagmaster, buildBlackRock,
    buildDarkDwarfHunter, buildDarkDwarfCannoneer, buildDarkDwarfWarrior]) {
    const { root, parts } = build();
    const first = geometry(root);
    const next = geometry(build().root);
    assert.equal(first.length, next.length);
    first.forEach((g, i) => assert.equal(g, next[i]));
    const weapon = parts.gun ?? parts.sword ?? parts.hand;
    assert.ok(geometry(weapon).length);
    root.updateMatrixWorld(true);
    const rest = new Box3().setFromObject(weapon);
    const mount = build === buildDarkDwarfBolt ? parts.armL : parts.gun ? parts.body : parts.armR;
    if (parts.muzzle) assert.equal(parts.muzzle.parent, weapon);
    mount.rotation.x -= 1.1;
    root.updateMatrixWorld(true);
    assert.ok(rest.min.distanceTo(new Box3().setFromObject(weapon).min) > 0.04);
  }
});

test('upgraded gear keeps the bolt origin and the hidden boulder', () => {
  const bolt = buildDarkDwarfBolt().parts;
  assert.equal(bolt.gun.parent, bolt.handL);
  assert.equal(bolt.sword.visible, false);
  assert.deepEqual(bolt.gun.userData.muzzle, CROSSBOW_MUZZLE);
  const king = buildBlackRock().parts;
  assert.equal(king.boulder.visible, false);
  assert.equal(king.sword.parent, king.handR);
  assert.equal(king.cape.parent, king.body);
});
