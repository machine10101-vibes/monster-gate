import assert from 'node:assert/strict';
import { LEATHER_IDS } from '../src/data/leather.js';
import { plateIdFor } from '../src/data/plates.js';
import { test } from 'node:test';
import { DROPS, GEAR, GEAR_DROPS, MATERIALS, MATERIAL_ORDER, MONSTERS, WEAPON_ORDER, corePieces, dropsOf, gearById, setById, weapons, barMetalFor } from '../src/data/catalog.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { GREAT_TYPES } from '../src/data/greatBosses.js';
import { GRAND_TYPES } from '../src/data/grandBosses.js';

/** Gear cut from Varkarn the Unbreakable and its Tusk Beetle guards: forged from their parts, never dropped whole. */

const PARTS = ['ironhideplate', 'colossusfur', 'varkarntusk', 'rubyfacet', 'veincrystal', 'beetleshell', 'beetletusk'];
const SETS = ['varkarnset', 'varkarnleather', 'varkarncloth'];
// The monster's own rack and three sets; its slim rogue set is cut from one of them (tests/three-crafts.test.js).
const vark = GEAR.filter((g) => g.monster === 'varkarn' && !g.stalker);

test('Varkarn and the Tusk Beetles drop parts with models, and no finished gear', () => {
  for (const id of PARTS) {
    assert.ok(MATERIALS[id], id);
    assert.ok(MATERIAL_ORDER.includes(id), `${id} is ordered`);
    assert.ok(buildMaterialModel(id), `${id} has a model`);
  }
  assert.deepEqual(DROPS.varkarn.map((d) => d.id), ['ironhideplate', 'colossusfur', 'varkarntusk', 'rubyfacet', 'veincrystal', 'beetlewhistle']);
  assert.deepEqual(DROPS.tuskbeetle.map((d) => d.id), ['beetleshell', 'beetletusk', 'ironhideplate']);
  for (const type of ['varkarn', 'tuskbeetle']) {
    for (const d of dropsOf(type)) assert.ok(d.chance > 0 && d.chance <= 1 && d.qty[0] <= d.qty[1], `${type} ${d.id}`);
  }
  assert.equal(GEAR_DROPS.tuskbeetle, undefined, 'the beetles drop no finished gear');
  // Varkarn's two rare drops: a one-handed hammer and a cape, one kill in a hundred each, never forged.
  assert.deepEqual(GEAR_DROPS.varkarn, [{ id: 'varkarnhammer', chance: 0.01 }, { id: 'varkarncape', chance: 0.01 }]);
  const hammer = gearById('varkarnhammer'), cape = gearById('varkarncape');
  assert.equal(hammer.wtype, 'hammer');
  assert.equal(hammer.item.style, 'swordshield', 'one-handed: it takes a shield');
  assert.ok(hammer.item.dmg > gearById('varkhammer').item.dmg);
  assert.equal(cape.slot, 'cape');
  for (const g of [hammer, cape]) {
    assert.equal(g.found, true);
    assert.deepEqual(g.recipe, {});
    assert.match(g.desc, /chance of Quake/);
  }
  assert.equal(MONSTERS.find((m) => m.id === 'varkarn').level, 340);
  assert.equal(MONSTERS.find((m) => m.id === 'tuskbeetle').level, 160);
});

test('a full weapon rack and three armour sets are forged from those parts and the bars, or the leather and plates, for their level', () => {
  const types = new Set(weapons('varkarn').filter((g) => !g.found).map((g) => g.wtype));
  for (const t of WEAPON_ORDER.filter((w) => w !== 'twoaxe')) assert.ok(types.has(t), `a Varkarn ${t}`);
  assert.ok(vark.length >= 11 + 1 + 16 + 1);
  const rare = new Set(GEAR_DROPS.varkarn.map((d) => d.id));
  for (const g of vark.filter((g) => !g.found)) {
    assert.ok(g.id.startsWith('vark'), g.id);
    if (rare.has(g.id)) continue;
    assert.ok(!g.found && Object.keys(g.recipe).length > 0, `${g.id} is crafted`);
    // Its own parts, and the metal every monster piece takes for its level: bars at the forge, plates and leather for leather armor, cloth for cloth armor.
    const metal = barMetalFor(g.reqSmith);
    const bar = g.light ? plateIdFor(metal.id) : g.tailored ? Object.keys(g.recipe).find((k) => k.endsWith('_cloth')) : metal.barId;
    assert.ok(g.recipe[bar] > 0, `${g.id} takes ${bar}`);
    for (const mat of Object.keys(g.recipe)) assert.ok(PARTS.includes(mat) || mat === bar || (g.light && LEATHER_IDS.includes(mat)), `${g.id} needs ${mat}`);
  }
  for (const id of SETS) {
    assert.ok(setById(id), id);
    assert.equal(corePieces(id).length, 5, `${id} has five pieces`);
  }
  assert.equal(gearById('varkshield').set, 'varkarnset');
  assert.equal(gearById('varkbook').set, 'varkarncloth');
});

// Velthra (level 380) is the one den boss above Varkarn; velthra-gear.test.js ranks her gear over this.
test('Varkarn gear outranks the gear of every other den boss', () => {
  // Bosses that come after Varkarn (a higher monster level) are meant to outrank it in turn.
  // So are the giants of the Titan's Fold and the Emberdeep: lower monster levels, but dens for hunters of level 75
  // and 85, far past Varkarn's; and those who come after them.
  const later = new Set([...MONSTERS.filter((m) => m.level > 340).map((m) => m.id), 'cyclopsking', 'magmalord', 'greatsphinx', 'pittyrant', ...GRAND_TYPES, ...GREAT_TYPES]);
  for (const g of vark.filter((x) => x.type === 'weapon')) {
    const rivals = GEAR.filter((x) => x.type === 'weapon' && !x.legend && x.wtype === g.wtype && x.monster !== 'varkarn' && x.monster !== 'velthra' && !later.has(x.monster) && !x.found && Object.keys(x.recipe || {}).length);
    for (const r of rivals) assert.ok(g.item.dmg >= r.item.dmg, `${g.id} (${g.item.dmg}) against ${r.id} (${r.item.dmg})`);
  }
});

