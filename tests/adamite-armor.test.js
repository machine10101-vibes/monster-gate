import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildHumanoid } from '../src/entities/humanoid.js';
import { buildShieldModel } from '../src/entities/weaponModels.js';
import { painterFor } from '../src/entities/armorSets.js';
import { adamiteArmor } from '../src/entities/armorAdamite.js';
import { GEAR } from '../src/data/catalog.js';

const full = { helm:'adamite', chest:'adamite', arms:'adamite', legs:'adamite', boots:'adamite', shield:'adamite' };

test('Adamite registers a dedicated painter without changing the set identity', () => {
  assert.equal(painterFor('adamite'), adamiteArmor);
  assert.notEqual(painterFor('mithril'), adamiteArmor);
  for (const slot of Object.keys(full)) assert.ok(GEAR.some(g => g.id.startsWith('adamite') && g.slot === slot), slot);
});

test('Adamite shield has a bounded, connected voxel mesh', () => {
  const { M } = buildShieldModel('adamite');
  assert.ok(M.count() > 1000);
  assert.ok(M.sx <= 48 && M.sz <= 48 && M.sy <= 10);
  const first = M.data.findIndex(Boolean);
  const reached = new Set([first]);
  for (const i of reached) for (const step of [1,-1,M.sx,-M.sx,M.sx*M.sy,-M.sx*M.sy]) {
    const n = i + step;
    if (M.data[n]) reached.add(n);
  }
  assert.equal(reached.size,M.count());
});

test('Adamite armor and shield build in both LODs, including mixed-tier boots and legs', () => {
  for (const hd of [false,true]) for (const armor of [full,{ ...full, boots:'iron' },{ ...full, legs:'mithril' }]) {
    const m = buildHumanoid({ hero:true, style:'real', hd, armor });
    let triangles=0;
    m.root.traverse(x=>{if(x.isMesh && x.geometry){const a=x.geometry.getAttribute('position');assert.ok(a.count>0);triangles+=(x.geometry.index?.count??a.count)/3;}});
    assert.ok(triangles>1000 && triangles<180000, triangles);
  }
});
