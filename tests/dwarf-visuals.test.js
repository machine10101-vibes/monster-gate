import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from 'three';
import { blackrockPlate } from '../src/entities/armorBlackrock.js';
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
  assert.equal(bolt.levelled, true);
  assert.deepEqual(bolt.gun.userData.muzzle, CROSSBOW_MUZZLE);
  const king = buildBlackRock().parts;
  assert.equal(king.boulder.visible, false);
  assert.equal(king.shouldered, true);
  assert.equal(king.sword.parent, king.handR);
  assert.equal(king.cape.parent, king.body);
});

test('the crown, enamel and guards fit the hunter grids, including mirrored limbs', () => {
  function grid(w, h, d, mirror = false) {
    const cells = new Map();
    const set = (x, y, z, color, glow) => {
      if (mirror) x = w - 1 - x;
      assert.ok(x >= 0 && x < w && y >= 0 && y < h && z >= 0 && z < d, [x, y, z].join(','));
      assert.ok(Number.isInteger(color));
      cells.set([x, y, z].join(','), !!glow);
    };
    return { set, cells };
  }
  const helm = grid(20, 24, 20);
  blackrockPlate.paintHelm(helm, r => r + 1);
  for (const x of [0, 19]) assert.ok(helm.cells.has([x, 20, 9].join(',')), 'crown wing');
  const chest = grid(26, 56, 18);
  blackrockPlate.paintChest(chest, y => y + 16);
  assert.equal(chest.cells.get('12,29,17'), true, 'raised heartcoal');
  for (const mirror of [false, true]) {
    const arm = grid(14, 30, 14, mirror);
    blackrockPlate.paintArm(arm, arm.set);
    assert.equal(arm.cells.get([mirror ? 0 : 13, 23, 6].join(',')), true, 'shoulder seal');
    for (const slot of ['legs', 'boots']) {
      const leg = grid(14, 30, 16, mirror);
      blackrockPlate.paintLeg(leg.set, { [slot]: true });
      assert.ok([...leg.cells.values()].some(Boolean), slot);
    }
  }
});
