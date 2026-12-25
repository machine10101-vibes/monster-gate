import assert from 'node:assert/strict';
import { LEATHER_IDS } from '../src/data/leather.js';
import { plateIdFor } from '../src/data/plates.js';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { DROPS, GEAR, GEAR_DROPS, MATERIALS, MATERIAL_ORDER, MONSTERS, WEAPON_ORDER, corePieces, dropsOf, gearById, setById, weapons, barMetalFor } from '../src/data/catalog.js';
import { RARE_PROCS } from '../src/data/rareProcs.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { buildWeaponVoxels } from '../src/entities/weaponModels.js';
import { painterFor } from '../src/entities/armorSets.js';
import { BEAST_SETS } from '../src/entities/armorBeasts.js';

/** Gear cut from Bellwarden, the Drowned Belfry, and its Shellscuttlers: forged from their parts, save two rare finds. */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const PARTS = ['coralplate', 'belfrystone', 'bellclaw', 'bellbronze', 'tidelight', 'scuttlershell', 'brinegland'];
const SETS = ['bellwardenset', 'bellwardenleather', 'bellwardencloth'];
const RARES = ['bellwardenclaw', 'bellwardenknell'];
// The monster's own rack and three sets; its slim rogue set is cut from one of them (tests/three-crafts.test.js).
const bell = GEAR.filter((g) => g.monster === 'bellwarden' && !g.stalker);
const crafted = bell.filter((g) => !g.found);

test('Bellwarden and the Shellscuttlers drop parts with models', () => {
  for (const id of PARTS) {
    assert.ok(MATERIALS[id], id);
    assert.ok(MATERIAL_ORDER.includes(id), `${id} is ordered`);
    assert.ok(buildMaterialModel(id), `${id} has a model`);
  }
  assert.deepEqual(DROPS.bellwarden.map((d) => d.id), ['coralplate', 'belfrystone', 'bellclaw', 'bellbronze', 'tidelight']);
  assert.deepEqual(DROPS.shellscuttler.map((d) => d.id), ['scuttlershell', 'brinegland', 'coralplate']);
  for (const type of ['bellwarden', 'shellscuttler']) for (const d of dropsOf(type)) assert.ok(d.chance > 0 && d.chance <= 1 && d.qty[0] <= d.qty[1], `${type} ${d.id}`);
  assert.equal(GEAR_DROPS.shellscuttler, undefined, 'the scuttlers drop no finished gear');
  assert.equal(MONSTERS.find((m) => m.id === 'bellwarden').level, 380);
  assert.equal(MONSTERS.find((m) => m.id === 'shellscuttler').level, 180);
});

test('a full weapon rack and three armour sets are forged from those parts and the bars, or the leather and plates, for their level', () => {
  const types = new Set(weapons('bellwarden').map((g) => g.wtype));
  for (const t of WEAPON_ORDER.filter((w) => w !== 'twoaxe')) assert.ok(types.has(t), `a Bellwarden ${t}`);
  assert.ok(crafted.length >= 11 + 1 + 16 + 1);
  for (const g of crafted) {
    assert.ok(g.id.startsWith('bell'), g.id);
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
    assert.ok(BEAST_SETS.includes(id), `${id} is bespoke`);
    assert.ok(painterFor(id), `${id} renders on the hunter`);
  }
  assert.equal(gearById('bellshield').set, 'bellwardenset');
  assert.equal(gearById('bellbook').set, 'bellwardencloth');
  for (const g of crafted.filter((x) => x.type === 'weapon')) assert.ok(buildWeaponVoxels(g.id), `${g.id} has a model`);
});

test('Bellwarden gear stands with the best den gear but never above Varkarn', () => {
  for (const g of crafted.filter((x) => x.type === 'weapon')) {
    const vark = GEAR.find((x) => x.type === 'weapon' && x.monster === 'varkarn' && x.wtype === g.wtype && !x.found);
    assert.ok(vark, `a Varkarn ${g.wtype} to compare with`);
    assert.ok(g.item.dmg <= vark.item.dmg, `${g.id} (${g.item.dmg}) does not outrank ${vark.id} (${vark.item.dmg})`);
  }
});

test('two rare drops, one kill in a hundred each, with the Tidetoll proc and their own models', () => {
  assert.deepEqual(GEAR_DROPS.bellwarden.map((d) => d.id), RARES);
  for (const d of GEAR_DROPS.bellwarden) assert.equal(d.chance, 0.01);
  for (const id of RARES) {
    const g = gearById(id);
    assert.ok(g && g.found, `${id} is found, not forged`);
    assert.match(g.desc, /Tidetoll/, `${id} names its proc`);
  }
  assert.equal(gearById('bellwardenclaw').type, 'weapon');
  assert.equal(gearById('bellwardenknell').slot, 'neck');
  assert.ok(buildWeaponVoxels('bellwardenclaw'), 'the claw has a model');
  assert.equal(RARE_PROCS.bellwarden.name, 'Tidetoll');
  assert.match(src('../src/systems/rareProcs.js'), /\n {2}bellwarden\(game, m, dmg, x, y, z\) \{/, 'the proc has its own visuals');
  const sql = src('../supabase/migrations/20261205001033_world_reward_casindora_drops.sql');
  for (const id of RARES) assert.ok(sql.includes(`'${id}'`), `World 1 may grant ${id}`);
});
