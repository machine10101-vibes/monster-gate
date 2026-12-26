import test from 'node:test';
import assert from 'node:assert/strict';
import { buildYetiKing } from '../src/entities/yeti.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { buildWeaponVoxels, buildCapeModel, buildBookModel, buildShieldModel } from '../src/entities/weaponModels.js';
import { GEAR } from '../src/data/catalog.js';

test('the crown and weapon are carried by the King', () => {
  const king = buildYetiKing();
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
