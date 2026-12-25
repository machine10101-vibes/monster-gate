import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGiantSnowWolf } from '../src/entities/wolfModel.js';
import { buildTimberWolf } from '../src/entities/timberWolf.js';
import { animate } from '../src/entities/wolfAI.js';
import { buildYetiKing } from '../src/entities/yeti.js';
import { animateYeti } from '../src/entities/yetiAI.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { buildWeaponVoxels, buildCapeModel, buildBookModel, buildShieldModel } from '../src/entities/weaponModels.js';
import { GEAR } from '../src/data/catalog.js';

function exercise(model, pose, states) {
  const m = { model, obj: model.root, phase: 0, baseScale: 1, game: { fx: { emit() {} } }, type: pose === animate ? 'giantsnowwolf' : 'yetiking' };
  for (const state of states) {
    m.state = state;
    for (let i = 0; i < 30; i++) {
      m.t = i / 60;
      pose(m, 1 / 60, { t: m.t, spd: state === 'chase' ? 5 : 0, dist: 25, hk: 0, lookSm: 0.2, spawnS: 1 });
    }
    model.root.updateMatrixWorld(true);
    model.root.traverse(o => assert.ok(o.matrixWorld.elements.every(Number.isFinite), state));
  }
}

test('snow wolves share a distinct coat and stay articulated through a bite', () => {
  const a = buildGiantSnowWolf(), b = buildGiantSnowWolf();
  const head = m => m.parts.head.children.find(o => o.isMesh).geometry;
  assert.equal(head(a), head(b));
  assert.notEqual(head(a), head(buildTimberWolf()));
  assert.ok(a.tris < 65000);
  exercise(a, animate, ['idle', 'chase', 'howl', 'snapwind', 'snap']);
});

test('the crown and weapon follow the King through the rake and roar', () => {
  const king = buildYetiKing();
  exercise(king, animateYeti, ['idle', 'rakewind', 'rake1', 'roar']);
  for (const [obj, joint] of [[king.parts.axe, king.parts.elbowR], [king.parts.crown, king.parts.head]]) {
    const chain = [];
    obj.traverseAncestors(o => chain.push(o));
    assert.ok(chain.includes(joint));
  }
});

test('all Yeti weapons, accessories and both rare materials have visible geometry', () => {
  for (const g of GEAR.filter(g => g.id.startsWith('yeti') && g.type === 'weapon')) {
    assert.ok(buildWeaponVoxels(g.held)?.M.data.some(Boolean), g.id);
  }
  for (const r of [buildBookModel('yeticloth'), buildShieldModel('yetiset'), buildCapeModel('yeticape')]) {
    assert.ok(r.M.data.some(Boolean));
  }
  for (const id of ['glacierclaw', 'frostheart']) {
    assert.ok(buildMaterialModel(id).getObjectByProperty('isMesh', true), id);
  }
});
