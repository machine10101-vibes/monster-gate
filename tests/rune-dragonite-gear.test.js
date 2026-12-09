import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { METALS, METAL_BY_ID, pickaxePower } from '../src/data/metals.js';
import { gearById, weapons, armorPieces, WEAPON_LABEL } from '../src/data/catalog.js';
import { SMELTS, GOODS } from '../src/data/gathering.js';
import { buildWeaponVoxels } from '../src/entities/weaponModels.js';
import { bestPickaxe } from '../src/systems/gather.js';

test('Rune and Dragonite smelt from their own ores into bars', () => {
  for (const id of ['rune', 'dragonite']) {
    const m = METAL_BY_ID[id];
    assert.ok(SMELTS[id].ins.some(([good]) => good === `${id}_ore`));
    assert.ok(GOODS[`${id}_bar`]);
    assert.ok(GOODS[`${id}_ore`], 'the ore good still comes from the special ore site');
    assert.ok(m.smith > METAL_BY_ID.platinum.smith && m.smith <= 99);
  }
});

test('Rune and Dragonite each have a full plate set and every weapon, all forgeable', () => {
  for (const id of ['rune', 'dragonite']) {
    assert.equal(armorPieces(id).length, 6);
    for (const kind of ['sword', 'greatsword', 'spear', 'hammer', 'onehammer', 'pickaxe', 'hatchet']) {
      const g = gearById(`${id}${kind}`);
      assert.ok(g, `${id}${kind}`);
      assert.ok(g.recipe[`${id}_bar`] > 0);
    }
  }
  assert.ok(gearById('dragonitesword').item.dmg > gearById('runesword').item.dmg);
  assert.ok(gearById('runesword').item.dmg > gearById('platinumsword').item.dmg);
});

test('every metal has a forgeable pickaxe with its own 3D model', () => {
  assert.equal(WEAPON_LABEL.pickaxe, 'Pickaxe');
  const picks = weapons('smith').filter((g) => g.wtype === 'pickaxe');
  assert.equal(picks.length, METALS.length);
  for (const m of METALS) {
    const vox = buildWeaponVoxels(`${m.id}pickaxe`);
    assert.ok(vox, m.id);
  }
});

test('the best pickaxe a hunter owns speeds mining', () => {
  assert.equal(bestPickaxe({ crafted: () => false }), null);
  const pr = { crafted: (id) => id === 'copperpickaxe' || id === 'runepickaxe' };
  const best = bestPickaxe(pr);
  assert.equal(best.metal.id, 'rune');
  assert.equal(best.held, 'runepickaxe');
  assert.ok(pickaxePower(METAL_BY_ID.dragonite) > pickaxePower(METAL_BY_ID.rune));
  assert.equal(pickaxePower(METAL_BY_ID.copper), 1);
});

test('every metal has a forgeable hatchet with its own 3D model, listed in the forge', () => {
  assert.equal(WEAPON_LABEL.hatchet, 'Hatchet');
  const hatchets = weapons('smith').filter((g) => g.wtype === 'hatchet');
  assert.equal(hatchets.length, METALS.length);
  for (const m of METALS) {
    const g = gearById(`${m.id}hatchet`);
    assert.ok(g.recipe[`${m.id}_bar`] > 0, g.id);
    assert.equal(g.reqSmith, gearById(`${m.id}pickaxe`).reqSmith, 'forged at the same Smithing level as the pickaxe');
    assert.ok(buildWeaponVoxels(`${m.id}hatchet`), m.id);
  }
  assert.match(readFileSync(new URL('../src/ui/forge.js', import.meta.url), 'utf8'), /\['hatchet', 'Hatchets'\]/);
});
