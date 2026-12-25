import assert from 'node:assert/strict';
import { LEATHER_IDS } from '../src/data/leather.js';
import { plateIdFor } from '../src/data/plates.js';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { DROPS, GEAR, GEAR_DROPS, MATERIALS, MATERIAL_ORDER, MONSTERS, WEAPON_ORDER, SETS as ALL_SETS, corePieces, dropsOf, gearById, setById, weapons, barMetalFor } from '../src/data/catalog.js';
import { RARE_PROCS, PROC_MONSTER } from '../src/data/rareProcs.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { buildWeaponVoxels, buildNecklaceModel, buildShieldModel, buildBookModel, buildTrophies } from '../src/entities/weaponModels.js';
import { BEAST_SETS } from '../src/entities/armorBeasts.js';
import { trophyFamily } from '../src/entities/monsterTrophies.js';
import { weaponFamily } from '../src/entities/weaponCombat.js';
import { gearReqs } from '../src/data/gearReq.js';
import { GREAT_TYPES } from '../src/data/greatBosses.js';
import { GRAND_TYPES } from '../src/data/grandBosses.js';

/** Gear made from Grimthresh, the Wicker Harvester, and his Strawlings: forged from their parts, and two rare drops. */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const PARTS = ['grimwicker', 'grimiron', 'grimrag', 'grimplume', 'grimember', 'grimsheaf', 'grimsack'];
const SETS = ['grimthreshset', 'grimthreshleather', 'grimthreshcloth'];
const RARE = ['grimthreshscythe', 'grimthreshlantern'];
const FACTOR = 1.12;
// The monster's own rack and three sets; its slim rogue set is cut from one of them (tests/three-crafts.test.js).
const grim = GEAR.filter((g) => g.monster === 'grimthresh' && !g.stalker);
const forged = grim.filter((g) => !g.found);
const glow = (m) => { let n = 0; for (let i = 0; i < m.data.length; i++) if (m.data[i] & (1 << 25)) n++; return n; };
/** The Velthra piece each Grimthresh piece answers: the same slot or weapon type in the matching set. */
const VELTH_SET = { grimthreshset: 'velthraset', grimthreshleather: 'velthraleather', grimthreshcloth: 'velthracloth' };
const velthOf = (g) => (g.type === 'weapon'
  ? GEAR.find((x) => x.monster === 'velthra' && x.type === 'weapon' && !x.legend && x.wtype === g.wtype && !x.found)
  : GEAR.find((x) => x.monster === 'velthra' && x.set === VELTH_SET[g.set] && x.slot === g.slot));

// The giants of the Titan's Fold and the Emberdeep (hunter level 75 and 85) came later and outrank the Harvester.
const ABOVE = ['cyclopsking', 'magmalord', 'greatsphinx', 'pittyrant', ...GRAND_TYPES, ...GREAT_TYPES];

test('Grimthresh and the Strawlings drop parts with models', () => {
  for (const id of PARTS) {
    assert.ok(MATERIALS[id], id);
    assert.ok(MATERIAL_ORDER.includes(id), `${id} is ordered`);
    assert.ok(buildMaterialModel(id), `${id} has a model`);
  }
  assert.deepEqual(DROPS.grimthresh.map((d) => d.id), ['grimwicker', 'grimrag', 'grimiron', 'grimplume', 'grimember']);
  assert.deepEqual(DROPS.strawling.map((d) => d.id), ['grimsheaf', 'grimsack', 'grimwicker']);
  for (const type of ['grimthresh', 'strawling']) for (const d of dropsOf(type)) assert.ok(d.chance > 0 && d.chance <= 1 && d.qty[0] <= d.qty[1], `${type} ${d.id}`);
  assert.equal(GEAR_DROPS.strawling, undefined, 'Strawlings drop no finished gear');
  const boss = MONSTERS.find((m) => m.id === 'grimthresh');
  assert.equal(boss.level, 440);
  assert.equal(MONSTERS.find((m) => m.id === 'strawling').level, 210);
  // No id of his clashes with Grimbold the smith.
  for (const g of grim) assert.ok(!g.id.startsWith('grimbold'), g.id);
});

test('a full weapon rack and three armour sets are forged from those parts and the bars, or the leather and plates, for their level', () => {
  const types = new Set(weapons('grimthresh').map((g) => g.wtype));
  for (const t of WEAPON_ORDER.filter((w) => w !== 'twoaxe')) assert.ok(types.has(t), `a Grimthresh ${t}`);
  assert.equal(forged.filter((g) => g.type === 'weapon' && g.wtype !== 'twohammer').length, 12, 'twelve weapons');
  assert.ok(gearById('grimhammer_twohand'), 'and the two-handed maul');
  assert.ok(forged.length >= 12 + 1 + 16 + 1);
  for (const g of forged) {
    assert.ok(g.id.startsWith('grim'), g.id);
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
  assert.equal(gearById('grimshield').set, 'grimthreshset');
  assert.equal(gearById('grimbook').set, 'grimthreshcloth');
  assert.equal(gearById('grimstaff').item.proj, 'wickerbolt');
  assert.match(src('../src/systems/skillfx.js'), /wickerbolt: \{/, 'the burning wisp has a look of its own');
  assert.match(src('../src/systems/skillfx.js'), /case 'wickerbolt':/, 'and an impact');
});

/**
 * Weapons hit for Velthra's damage times 1.12, rounded up. Armour values are small, so 1.04 and 1.08 round to the same
 * numbers: Skyrend's armour is Velthra's + 1, Quagmaw's + 2, and Grimthresh's the larger of x1.12 rounded up and + 3.
 * Books carry no defence.
 */
const armourDef = (hers) => (hers > 0 ? Math.max(Math.ceil(hers * FACTOR), hers + 3) : 0);
test("Grimthresh weapons are Velthra's times 1.12 rounded up, his armour at least Velthra's + 3, and all ask a little more", () => {
  for (const g of forged.filter((x) => x.wtype !== 'twohammer')) {
    const v = velthOf(g);
    assert.ok(v, `${g.id} has a Velthra counterpart`);
    const mine = g.type === 'weapon' ? g.item.dmg : g.def;
    const hers = g.type === 'weapon' ? v.item.dmg : v.def;
    const want = g.type === 'weapon' ? Math.ceil(hers * FACTOR) : armourDef(hers);
    assert.equal(mine, want, `${g.id} (${mine}) from ${v.id} (${hers})`);
    if (hers > 0) assert.ok(mine > hers, `${g.id} outranks ${v.id}`);
    assert.ok((g.reqLevel || 0) > (v.reqLevel || 0), `${g.id} asks more than ${v.id}`);
  }
  assert.ok(gearById('grimhammer_twohand').item.dmg > gearById('velthhammer_twohand').item.dmg);
  for (const [mine, hers] of [['grimthreshset', 'velthraset'], ['grimthreshleather', 'velthraleather'], ['grimthreshcloth', 'velthracloth']]) {
    const a = ALL_SETS.find((s) => s.id === mine);
    const b = ALL_SETS.find((s) => s.id === hers);
    for (const k of ['hp', 'mana', 'stamina', 'spell', 'ranged', 'crit']) if (b[k] > 0) assert.ok(a[k] > b[k], `${mine} ${k}: ${a[k]} over ${b[k]}`);
  }
});

test('Grimthresh weapons and armour outrank the forged gear of every other monster', () => {
  for (const g of forged.filter((x) => x.type === 'weapon')) {
    const rivals = GEAR.filter((x) => x.type === 'weapon' && !x.legend && x.wtype === g.wtype && x.monster !== 'grimthresh' && !ABOVE.includes(x.monster) && !x.found && Object.keys(x.recipe || {}).length);
    for (const r of rivals) assert.ok(g.item.dmg > r.item.dmg, `${g.id} (${g.item.dmg}) against ${r.id} (${r.item.dmg})`);
  }
  // Every armour piece outranks the forged piece in the same slot of the same kind (plate, leather or cloth) from any
  // other monster, Skyrend's (Velthra + 1) and Quagmaw's (Velthra + 2) included once they are merged in.
  const tierOf = (g) => ALL_SETS.find((s) => s.id === g.set)?.tier;
  for (const mine of forged.filter((g) => g.type === 'armor' && g.def > 0)) {
    const rivals = GEAR.filter((x) => x.type === 'armor' && x.slot === mine.slot && tierOf(x) === tierOf(mine) && x.monster !== 'grimthresh' && !ABOVE.includes(x.monster) && !x.found && Object.keys(x.recipe || {}).length);
    assert.ok(rivals.length > 0, `${mine.id} has rivals`);
    for (const r of rivals) assert.ok(mine.def > r.def, `${mine.id} (${mine.def}) against ${r.id} (${r.def})`);
    // Skyrend's piece is Velthra's + 1 and Quagmaw's + 2: at + 3 or more this one is above both.
    assert.ok(mine.def >= velthOf(mine).def + 3, `${mine.id} is at least Velthra + 3`);
  }
});

test('every weapon, the shield, the book and the armour have a model of their own', () => {
  for (const g of forged.filter((x) => x.type === 'weapon')) {
    const v = buildWeaponVoxels(g.held);
    assert.ok(v?.M?.data?.some(Boolean), `${g.id} has a model`);
    assert.notEqual(weaponFamily(g.item, g.held), 'tool', `${g.id} handles like a weapon`);
  }
  assert.ok(glow(buildWeaponVoxels('grimhammer_twohand').M) > 50, 'a fire burns in the maul');
  assert.ok(buildShieldModel('grimthreshset'), 'the Wickerheart Pavise');
  assert.ok(buildBookModel('grimthreshcloth'), 'the almanac');
  for (const id of SETS) {
    assert.ok(BEAST_SETS.includes(id), `${id} is painted on the hunter`);
    assert.equal(trophyFamily(id), 'grim');
  }
  for (const slot of ['helm', 'chest', 'arms', 'legs', 'boots']) assert.ok(buildTrophies('grimthreshset', slot).length > 0, `${slot} trophies`);
  assert.match(src('../src/ui/icons.js'), /ART\.grimsword = /);
});

test('Grimthresh drops his Scythe and his Lantern, one kill in a hundred each, with the Harvest Pyre proc', () => {
  assert.deepEqual(GEAR_DROPS.grimthresh, [{ id: 'grimthreshscythe', chance: 0.01 }, { id: 'grimthreshlantern', chance: 0.01 }]);
  for (const id of RARE) {
    const g = gearById(id);
    assert.equal(g.monster, 'grimthresh');
    assert.equal(g.found, true, `${id} is found, not forged`);
    assert.deepEqual(g.recipe, {});
    assert.equal(PROC_MONSTER[id], 'grimthresh');
    assert.ok(g.desc.includes(`chance of ${RARE_PROCS.grimthresh.name}`), `${id} describes its proc`);
    assert.ok(gearReqs(g).length >= 2, 'asks for more than Strength');
  }
  const scythe = gearById('grimthreshscythe');
  assert.equal(scythe.wtype, 'scythe');
  assert.equal(scythe.item.style, 'twohand');
  assert.equal(weaponFamily(scythe.item, scythe.held), 'scythe');
  assert.ok(scythe.item.dmg > gearById('velthrascythe').item.dmg, 'stronger than the Briar Queen\'s scythe');
  assert.ok(scythe.item.dmg > gearById('grimscythe').item.dmg, 'stronger than the forged scythe');
  const v = buildWeaponVoxels('grimthreshscythe');
  assert.ok(glow(v.M) > 50, 'coals glow in the blade');
  const lantern = gearById('grimthreshlantern');
  assert.equal(lantern.slot, 'neck');
  assert.ok(lantern.def > gearById('velthrabloom').def);
  for (const worn of [false, true]) {
    const n = buildNecklaceModel('grimthreshlantern', worn);
    assert.ok(n?.M?.data?.some(Boolean) && glow(n.M) > 10, `necklace (${worn ? 'worn' : 'flat'}) with a burning gourd`);
  }
  assert.match(src('../src/systems/rareProcs.js'), /\n {2}grimthresh\(game, m, dmg, x, y, z\) \{/);
  assert.match(src('../src/ui/icons.js'), /ART\.grimthreshscythe = \[/);
  assert.match(src('../src/ui/icons.js'), /ART\.grimthreshlantern = \[/);
  const sql = src('../supabase/migrations/20261205075714_world_reward_casindora_round2_drops.sql');
  for (const id of RARE) assert.ok(sql.includes(`'${id}'`), `World 1 may grant ${id}`);
  // The combined round-two migration adds only the three new monsters' rare drops to the list before it.
  const prev = src('../supabase/migrations/20261205001033_world_reward_casindora_drops.sql');
  const body = (s) => s.slice(s.search(/CREATE OR REPLACE FUNCTION/i));
  assert.equal(body(sql), body(prev).replace("'bellwardenclaw','bellwardenknell'\n", "'bellwardenclaw','bellwardenknell',\n      'skyrendglaive','skyrendeye',\n      'quagmawspear','quagmawlantern',\n      'grimthreshscythe','grimthreshlantern'\n"));
});
