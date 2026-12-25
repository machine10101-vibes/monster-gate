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
import { weaponFamily } from '../src/entities/weaponCombat.js';
import { gearReqs } from '../src/data/gearReq.js';
import { GREAT_TYPES } from '../src/data/greatBosses.js';
import { GRAND_TYPES } from '../src/data/grandBosses.js';

/** Gear made from Skyrend, the Tempest Gryphon, and its Stormfledglings: forged from their parts, and two rare drops. */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const PARTS = ['tempesthide', 'stormplume', 'skyrtalon', 'stormquill', 'stormeye', 'fledgedown', 'staticpin'];
const SETS = ['skyrendset', 'skyrendleather', 'skyrendcloth'];
const RARE = ['skyrendglaive', 'skyrendeye'];
// Forged a tier above Velthra: every weapon's damage and armour piece's defence is hers times this, rounded up.
const FACTOR = 1.04;
// The round-2 monsters forged above Skyrend.
const ABOVE = new Set(['quagmaw', 'grimthresh', 'cyclopsking', 'magmalord', 'greatsphinx', 'pittyrant', ...GRAND_TYPES, ...GREAT_TYPES]);
// The monster's own rack and three sets; its slim rogue set is cut from one of them (tests/three-crafts.test.js).
const skyr = GEAR.filter((g) => g.monster === 'skyrend' && !g.stalker);
const forged = skyr.filter((g) => !g.found);
const glow = (m) => { let n = 0; for (let i = 0; i < m.data.length; i++) if (m.data[i] & (1 << 25)) n++; return n; };

test('Skyrend and the Stormfledglings drop parts with models', () => {
  for (const id of PARTS) {
    assert.ok(MATERIALS[id], id);
    assert.ok(MATERIAL_ORDER.includes(id), `${id} is ordered`);
    assert.ok(buildMaterialModel(id), `${id} has a model`);
  }
  assert.deepEqual(DROPS.skyrend.map((d) => d.id), ['tempesthide', 'stormplume', 'skyrtalon', 'stormquill', 'stormeye']);
  assert.deepEqual(DROPS.stormfledgling.map((d) => d.id), ['fledgedown', 'staticpin', 'tempesthide']);
  for (const type of ['skyrend', 'stormfledgling']) for (const d of dropsOf(type)) assert.ok(d.chance > 0 && d.chance <= 1 && d.qty[0] <= d.qty[1], `${type} ${d.id}`);
  assert.equal(GEAR_DROPS.stormfledgling, undefined, 'Stormfledglings drop no finished gear');
  const boss = MONSTERS.find((m) => m.id === 'skyrend');
  assert.equal(boss.level, 400);
  assert.ok(boss.habitat.includes('Thunderhold Shelf') && boss.desc.length > 200, 'desc and habitat');
  assert.ok(boss.lore && boss.lore.length > 400, 'a lore paragraph');
  assert.equal(MONSTERS.find((m) => m.id === 'stormfledgling').level, 190);
});

test('a full weapon rack and three armour sets are forged from those parts and the bars, or the leather and plates, for their level', () => {
  const types = new Set(weapons('skyrend').map((g) => g.wtype));
  for (const t of WEAPON_ORDER.filter((w) => w !== 'twoaxe')) assert.ok(types.has(t), `a Skyrend ${t}`);
  assert.ok(forged.length >= 11 + 1 + 16 + 1);
  for (const g of forged) {
    assert.ok(g.id.startsWith('skyr'), g.id);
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
  assert.equal(gearById('skyrshield').set, 'skyrendset');
  assert.equal(gearById('skyrbook').set, 'skyrendcloth');
  assert.equal(gearById('skyrstaff').item.proj, 'bolt');
  assert.equal(gearById('skyrwand').item.proj, 'spark');
});

test("every Skyrend weapon and armour piece is Velthra's times 1.04, rounded up, and asks a little more", () => {
  const velth = GEAR.filter((g) => g.monster === 'velthra' && !g.found);
  const pairs = [
    ['skyrsword', 'velthsword'], ['skyrgreatsword', 'velthgreatsword'], ['skyrdual', 'velthdual'], ['skyrhammer', 'velthhammer'],
    ['skyrhammer_twohand', 'velthhammer_twohand'], ['skyrspear', 'velthspear'], ['skyrscythe', 'velthscythe'], ['skyrstaff', 'velthstaff'],
    ['skyrwand', 'velthwand'], ['skyrshortbow', 'velthshortbow'], ['skyrbow', 'velthbow'], ['skyrcrossbow', 'velthcrossbow'],
  ];
  for (const [mine, hers] of pairs) {
    const a = gearById(mine);
    const b = gearById(hers);
    assert.equal(a.item.dmg, Math.ceil(b.item.dmg * FACTOR), `${mine} damage`);
    assert.ok(a.item.dmg > b.item.dmg, `${mine} over ${hers}`);
    assert.ok((a.reqLevel || 0) > (b.reqLevel || 0), `${mine} asks a higher level than ${hers}`);
  }
  for (const g of forged.filter((x) => x.type === 'armor' && x.def > 0)) {
    const hers = velth.find((v) => v.type === 'armor' && v.slot === g.slot && v.set === g.set.replace('skyrend', 'velthra'));
    assert.ok(hers, `a Velthra ${g.slot} to match ${g.id}`);
    assert.equal(g.def, Math.ceil(hers.def * FACTOR), `${g.id} defence`);
    assert.ok(g.def > hers.def, `${g.id} over ${hers.id}`);
  }
});

test('Skyrend gear outranks every other forged monster gear but the round-2 monsters above it', () => {
  for (const g of forged.filter((x) => x.type === 'weapon')) {
    const rivals = GEAR.filter((x) => x.type === 'weapon' && !x.legend && x.wtype === g.wtype && x.monster !== 'skyrend' && !ABOVE.has(x.monster) && !x.found && Object.keys(x.recipe || {}).length);
    for (const r of rivals) assert.ok(g.item.dmg > r.item.dmg, `${g.id} (${g.item.dmg}) against ${r.id} (${r.item.dmg})`);
  }
  for (const slot of ['helm', 'chest', 'arms', 'legs', 'boots', 'shield']) {
    const mine = forged.find((g) => g.set === 'skyrendset' && g.slot === slot);
    for (const r of GEAR.filter((x) => x.type === 'armor' && x.slot === slot && x.monster !== 'skyrend' && !ABOVE.has(x.monster) && !x.found && Object.keys(x.recipe || {}).length)) {
      assert.ok(mine.def >= r.def, `${mine.id} (${mine.def}) against ${r.id} (${r.def})`);
    }
  }
});

test('every weapon, the shield, the book and the armour have a model of their own', () => {
  for (const g of forged.filter((x) => x.type === 'weapon')) {
    const v = buildWeaponVoxels(g.held);
    assert.ok(v?.M?.data?.some(Boolean), `${g.id} has a model`);
  }
  assert.ok(glow(buildWeaponVoxels('skyrgreatsword').M) > 100, 'lightning in the greatsword');
  assert.ok(buildShieldModel('skyrendset'), 'the Tempest Aegis');
  assert.ok(buildBookModel('skyrendcloth'), 'the grimoire');
  for (const id of SETS) {
    assert.ok(BEAST_SETS.includes(id), `${id} is painted on the hunter`);
    assert.equal(trophyFamily(id), 'skyr');
  }
  for (const slot of ['helm', 'chest', 'arms', 'legs', 'boots']) assert.ok(buildTrophies('skyrendset', slot).length > 0, `${slot} trophies`);
});

test('Skyrend drops Pinionbolt and the Eye of the Tempest, one kill in a hundred each, with the Thunderstrike proc', () => {
  assert.deepEqual(GEAR_DROPS.skyrend, [{ id: 'skyrendglaive', chance: 0.01 }, { id: 'skyrendeye', chance: 0.01 }]);
  for (const id of RARE) {
    const g = gearById(id);
    assert.equal(g.monster, 'skyrend');
    assert.equal(g.found, true, `${id} is found, not forged`);
    assert.deepEqual(g.recipe, {});
    assert.equal(PROC_MONSTER[id], 'skyrend');
    assert.ok(g.desc.includes(`chance of ${RARE_PROCS.skyrend.name}`), `${id} describes its proc`);
    assert.ok(gearReqs(g).length >= 2, 'asks for more than Strength');
  }
  const glaive = gearById('skyrendglaive');
  assert.equal(glaive.wtype, 'spear');
  assert.equal(glaive.item.style, 'twohand');
  assert.equal(weaponFamily(glaive.item, glaive.held), 'spear', 'wielded as a polearm');
  assert.ok(glaive.item.dmg > gearById('velthrascythe').item.dmg, 'stronger than the Briar Queen\'s Scythe');
  assert.ok(glaive.item.dmg > gearById('skyrspear').item.dmg, 'stronger than the forged spear');
  const v = buildWeaponVoxels('skyrendglaive');
  assert.ok(glow(v.M) > 50, 'lightning in the glaive');
  const eye = gearById('skyrendeye');
  assert.equal(eye.slot, 'neck');
  assert.ok(eye.def > gearById('velthrabloom').def || eye.bonus.spell > gearById('velthrabloom').bonus.spell, 'above the Bloodbloom');
  for (const worn of [false, true]) {
    const n = buildNecklaceModel('skyrendeye', worn);
    assert.ok(n?.M?.data?.some(Boolean) && glow(n.M) > 10, `necklace (${worn ? 'worn' : 'flat'}) with a glowing eye`);
  }
  assert.match(src('../src/systems/rareProcs.js'), /\n {2}skyrend\(game, m, dmg, x, y, z\)/);
  assert.match(src('../src/ui/icons.js'), /ART\.skyrendglaive = \[/);
  assert.match(src('../src/ui/icons.js'), /ART\.skyrendeye = \[/);
  const sql = src('../supabase/migrations/20261205075714_world_reward_casindora_round2_drops.sql');
  for (const id of RARE) assert.ok(sql.includes(`'${id}'`), `World 1 may grant ${id}`);
  for (const id of ['velthrascythe', 'velthrabloom', 'bellwardenclaw', 'bellwardenknell']) assert.ok(sql.includes(`'${id}'`), `still grants ${id}`);
});
