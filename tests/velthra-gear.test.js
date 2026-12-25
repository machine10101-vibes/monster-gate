import assert from 'node:assert/strict';
import { LEATHER_IDS } from '../src/data/leather.js';
import { plateIdFor } from '../src/data/plates.js';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { DROPS, GEAR, GEAR_DROPS, MATERIALS, MATERIAL_ORDER, MONSTERS, WEAPON_ORDER, corePieces, dropsOf, gearById, setById, weapons, barMetalFor } from '../src/data/catalog.js';
import { RARE_PROCS, PROC_MONSTER } from '../src/data/rareProcs.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { buildWeaponVoxels, buildNecklaceModel, buildShieldModel, buildBookModel, buildTrophies } from '../src/entities/weaponModels.js';
import { BEAST_SETS } from '../src/entities/armorBeasts.js';
import { trophyFamily } from '../src/entities/monsterTrophies.js';
import { gearReqs } from '../src/data/gearReq.js';
import { GREAT_TYPES } from '../src/data/greatBosses.js';
import { GRAND_TYPES } from '../src/data/grandBosses.js';

/** Gear grown from Velthra, the Briar Queen, and her Thornlings: forged from their parts, and two rare drops. */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const PARTS = ['briarbark', 'blackthorn', 'queenwing', 'crimsonbloom', 'heartsap', 'thornlingcane', 'thornlingseed'];
const SETS = ['velthraset', 'velthraleather', 'velthracloth'];
const RARE = ['velthrascythe', 'velthrabloom'];
// The monster's own rack and three sets; its slim rogue set is cut from one of them (tests/three-crafts.test.js).
const velth = GEAR.filter((g) => g.monster === 'velthra' && !g.stalker);
const forged = velth.filter((g) => !g.found);
const glow = (m) => { let n = 0; for (let i = 0; i < m.data.length; i++) if (m.data[i] & (1 << 25)) n++; return n; };

test('Velthra and the Thornlings drop parts with models', () => {
  for (const id of PARTS) {
    assert.ok(MATERIALS[id], id);
    assert.ok(MATERIAL_ORDER.includes(id), `${id} is ordered`);
    const m = buildMaterialModel(id);
    assert.ok(m, `${id} has a model`);
  }
  assert.deepEqual(DROPS.velthra.map((d) => d.id), ['briarbark', 'queenwing', 'blackthorn', 'crimsonbloom', 'heartsap']);
  assert.deepEqual(DROPS.thornling.map((d) => d.id), ['thornlingcane', 'thornlingseed', 'briarbark']);
  for (const type of ['velthra', 'thornling']) for (const d of dropsOf(type)) assert.ok(d.chance > 0 && d.chance <= 1 && d.qty[0] <= d.qty[1], `${type} ${d.id}`);
  assert.equal(GEAR_DROPS.thornling, undefined, 'Thornlings drop no finished gear');
  const boss = MONSTERS.find((m) => m.id === 'velthra');
  assert.equal(boss.level, 380);
  assert.ok(boss.habitat.includes('Oldroot Forest') && boss.desc.length > 200, 'lore and habitat');
  assert.equal(MONSTERS.find((m) => m.id === 'thornling').level, 180);
});

test('a full weapon rack and three armour sets are forged from those parts and the bars, or the leather and plates, for their level', () => {
  const types = new Set(weapons('velthra').map((g) => g.wtype));
  for (const t of WEAPON_ORDER.filter((w) => w !== 'twoaxe')) assert.ok(types.has(t), `a Velthra ${t}`);
  assert.ok(forged.length >= 11 + 1 + 16 + 1);
  for (const g of forged) {
    assert.ok(g.id.startsWith('velth'), g.id);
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
  assert.equal(gearById('velthshield').set, 'velthraset');
  assert.equal(gearById('velthbook').set, 'velthracloth');
  assert.equal(gearById('velthstaff').item.proj, 'sapbolt');
  assert.match(src('../src/systems/skillfx.js'), /sapbolt: \{/, 'the sap bolt has a look of its own');
  assert.match(src('../src/systems/skillfx.js'), /case 'sapbolt':/, 'and an impact');
});

// Skyrend, Quagmaw and Grimthresh (round 2) are forged a tier above Velthra; their own gear tests rank them over her.
const ABOVE = new Set(['skyrend', 'quagmaw', 'grimthresh', 'cyclopsking', 'magmalord', 'greatsphinx', 'pittyrant', ...GRAND_TYPES, ...GREAT_TYPES]);
test('Velthra gear outranks Varkarn gear, the strongest below her', () => {
  for (const g of forged.filter((x) => x.type === 'weapon')) {
    const rivals = GEAR.filter((x) => x.type === 'weapon' && !x.legend && x.wtype === g.wtype && x.monster !== 'velthra' && !ABOVE.has(x.monster) && !x.found && Object.keys(x.recipe || {}).length);
    for (const r of rivals) assert.ok(g.item.dmg >= r.item.dmg, `${g.id} (${g.item.dmg}) against ${r.id} (${r.item.dmg})`);
  }
  for (const slot of ['helm', 'chest', 'arms', 'legs', 'boots', 'shield']) {
    const mine = forged.find((g) => g.set === 'velthraset' && g.slot === slot);
    const vark = GEAR.find((g) => g.set === 'varkarnset' && g.slot === slot);
    assert.ok(mine.def > vark.def, `${mine.id} over ${vark.id}`);
  }
});

test('every weapon, the shield, the book and the armour have a model of their own', () => {
  for (const g of forged.filter((x) => x.type === 'weapon')) {
    const v = buildWeaponVoxels(g.held);
    assert.ok(v?.M?.data?.some(Boolean), `${g.id} has a model`);
  }
  assert.ok(buildShieldModel('velthraset'), 'the Briarheart Aegis');
  assert.ok(buildBookModel('velthracloth'), 'the grimoire');
  for (const id of SETS) {
    assert.ok(BEAST_SETS.includes(id), `${id} is painted on the hunter`);
    assert.equal(trophyFamily(id), 'velth');
  }
  for (const slot of ['helm', 'chest', 'arms', 'legs', 'boots']) assert.ok(buildTrophies('velthraset', slot).length > 0, `${slot} trophies`);
});

test('Velthra drops her Scythe and her Bloom, one kill in a hundred each, with the Briar Bloom proc', () => {
  assert.deepEqual(GEAR_DROPS.velthra, [{ id: 'velthrascythe', chance: 0.01 }, { id: 'velthrabloom', chance: 0.01 }]);
  for (const id of RARE) {
    const g = gearById(id);
    assert.equal(g.monster, 'velthra');
    assert.equal(g.found, true, `${id} is found, not forged`);
    assert.deepEqual(g.recipe, {});
    assert.equal(PROC_MONSTER[id], 'velthra');
    assert.ok(g.desc.includes(`chance of ${RARE_PROCS.velthra.name}`), `${id} describes its proc`);
    assert.ok(gearReqs(g).length >= 2, 'asks for more than Strength');
  }
  const scythe = gearById('velthrascythe');
  assert.equal(scythe.wtype, 'scythe');
  assert.equal(scythe.item.style, 'twohand');
  assert.ok(scythe.item.dmg > gearById('volcanumwing').item.dmg, 'stronger than the Volcanum Wing');
  assert.ok(scythe.item.dmg > gearById('velthscythe').item.dmg, 'stronger than the forged scythe');
  const v = buildWeaponVoxels('velthrascythe');
  assert.ok(glow(v.M) > 50, 'sap glows in the scythe');
  const bloom = gearById('velthrabloom');
  assert.equal(bloom.slot, 'neck');
  for (const worn of [false, true]) {
    const n = buildNecklaceModel('velthrabloom', worn);
    assert.ok(n?.M?.data?.some(Boolean) && glow(n.M) > 10, `necklace (${worn ? 'worn' : 'flat'}) with a glowing heart`);
  }
  assert.match(src('../src/systems/rareProcs.js'), /\n {2}velthra\(game, m, dmg, x, y, z\)/);
  assert.match(src('../src/ui/icons.js'), /ART\.velthrascythe = \[/);
  assert.match(src('../src/ui/icons.js'), /ART\.velthrabloom = \[/);
  const sql = src('../supabase/migrations/20261205001033_world_reward_casindora_drops.sql');
  for (const id of RARE) assert.ok(sql.includes(`'${id}'`), `World 1 may grant ${id}`);
});
