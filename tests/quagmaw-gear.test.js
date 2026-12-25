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

/** Gear made from Quagmaw, the Mire Hydra, and her Boglings: forged from their parts, and two rare drops. */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const PARTS = ['quaghide', 'quagfang', 'quagreed', 'quaglantern', 'quagwisp', 'boglingclay', 'boglinglure'];
const SETS = ['quagmawset', 'quagmawleather', 'quagmawcloth'];
const RARE = ['quagmawspear', 'quagmawlantern'];
// Quagmaw is the second of three new den bosses above Velthra; only Grimthresh ranks above her.
const ABOVE = ['grimthresh', 'cyclopsking', 'magmalord', 'greatsphinx', 'pittyrant', ...GRAND_TYPES, ...GREAT_TYPES];
const FACTOR = 1.08;
// The monster's own rack and three sets; its slim rogue set is cut from one of them (tests/three-crafts.test.js).
const quag = GEAR.filter((g) => g.monster === 'quagmaw' && !g.stalker);
const forged = quag.filter((g) => !g.found);
const glow = (m) => { let n = 0; for (let i = 0; i < m.data.length; i++) if (m.data[i] & (1 << 25)) n++; return n; };
const crafted = (g) => !g.found && Object.keys(g.recipe || {}).length > 0;

test('Quagmaw and the Boglings drop parts with models', () => {
  for (const id of PARTS) {
    assert.ok(MATERIALS[id], id);
    assert.ok(MATERIAL_ORDER.includes(id), `${id} is ordered`);
    const m = buildMaterialModel(id);
    assert.ok(m, `${id} has a model`);
  }
  assert.deepEqual(DROPS.quagmaw.map((d) => d.id), ['quaghide', 'quagreed', 'quagfang', 'quaglantern', 'quagwisp']);
  assert.deepEqual(DROPS.bogling.map((d) => d.id), ['boglingclay', 'boglinglure', 'quaghide']);
  for (const type of ['quagmaw', 'bogling']) for (const d of dropsOf(type)) assert.ok(d.chance > 0 && d.chance <= 1 && d.qty[0] <= d.qty[1], `${type} ${d.id}`);
  assert.equal(GEAR_DROPS.bogling, undefined, 'Boglings drop no finished gear');
  const boss = MONSTERS.find((m) => m.id === 'quagmaw');
  assert.equal(boss.level, 420);
  assert.ok(boss.habitat.includes('Quagmire Hollow') && boss.desc.length > 200 && boss.lore.length > 200, 'lore and habitat');
  assert.equal(MONSTERS.find((m) => m.id === 'bogling').level, 200);
});

test('a full weapon rack and three armour sets are forged from those parts and the bars, or the leather and plates, for their level', () => {
  const types = new Set(weapons('quagmaw').map((g) => g.wtype));
  for (const t of WEAPON_ORDER.filter((w) => w !== 'twoaxe')) assert.ok(types.has(t), `a Quagmaw ${t}`);
  assert.ok(forged.length >= 11 + 1 + 16 + 1);
  for (const g of forged) {
    assert.ok(g.id.startsWith('quag'), g.id);
    assert.ok(crafted(g), `${g.id} is crafted`);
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
  assert.equal(gearById('quagshield').set, 'quagmawset');
  assert.equal(gearById('quagbook').set, 'quagmawcloth');
  assert.equal(gearById('quagstaff').item.proj, 'wispbolt');
  assert.equal(gearById('quagwand').item.proj, 'wispbolt');
  assert.match(src('../src/systems/skillfx.js'), /wispbolt: \{/, 'the wisp bolt has a look of its own');
  assert.match(src('../src/systems/skillfx.js'), /case 'wispbolt':/, 'and an impact');
  assert.match(src('../src/systems/skillfx.js'), /mudspit: \{/, 'the Bogling spit has a look of its own');
  assert.match(src('../src/systems/skillfx.js'), /case 'mudspit':/, 'and an impact');
});

// Armour values are small, so a plain x1.08 can round to Skyrend's x1.04: armour is also at least Velthra's + 2.
test('every Quagmaw piece is the matching Velthra piece times 1.08, rounded up (armour at least two over), and strictly stronger', () => {
  const velth = GEAR.filter((g) => g.monster === 'velthra' && !g.stalker && crafted(g));
  const setOf = { velthraset: 'quagmawset', velthraleather: 'quagmawleather', velthracloth: 'quagmawcloth' };
  let pairs = 0;
  for (const v of velth) {
    const mine = v.type === 'weapon'
      ? forged.find((g) => g.type === 'weapon' && g.wtype === v.wtype && (g.id.endsWith('_twohand') === v.id.endsWith('_twohand')))
      : forged.find((g) => g.set === setOf[v.set] && g.slot === v.slot);
    assert.ok(mine, `a Quagmaw match for ${v.id}`);
    if (v.type === 'weapon') {
      assert.equal(mine.item.dmg, Math.ceil(v.item.dmg * FACTOR), `${mine.id} damage`);
      assert.ok(mine.item.dmg > v.item.dmg, `${mine.id} over ${v.id}`);
    } else if (v.def > 0) {
      assert.equal(mine.def, Math.max(Math.ceil(v.def * FACTOR), v.def + 2), `${mine.id} defence`);
      assert.ok(mine.def > v.def, `${mine.id} over ${v.id}`);
    } else {
      assert.ok(mine.bonus.mana > v.bonus.mana && mine.bonus.spell > v.bonus.spell, `${mine.id} over ${v.id}`);
    }
    assert.ok((mine.reqLevel || 0) > (v.reqLevel || 0), `${mine.id} asks a little more than ${v.id}`);
    assert.ok((mine.reqLevel || 0) - (v.reqLevel || 0) <= 4, `${mine.id} only a little more`);
    pairs++;
  }
  assert.ok(pairs >= 29, `${pairs} pairs`);
  for (const [v, q] of Object.entries(setOf)) {
    const a = setById(v);
    const b = setById(q);
    for (const k of ['hp', 'mana', 'stamina', 'spell', 'crit']) assert.ok(b[k] >= a[k], `${q} ${k}`);
  }
});

test('Quagmaw gear outranks every other monster\'s forged gear but Grimthresh\'s', () => {
  for (const g of forged.filter((x) => x.type === 'weapon')) {
    const rivals = GEAR.filter((x) => x.type === 'weapon' && !x.legend && x.wtype === g.wtype && x.monster && x.monster !== 'quagmaw' && !ABOVE.includes(x.monster) && crafted(x) && x.id.endsWith('_twohand') === g.id.endsWith('_twohand'));
    for (const r of rivals) assert.ok(g.item.dmg > r.item.dmg, `${g.id} (${g.item.dmg}) against ${r.id} (${r.item.dmg})`);
  }
  for (const g of forged.filter((x) => x.type === 'armor' && x.def > 0)) {
    const tier = setById(g.set).tier;
    const rivals = GEAR.filter((x) => x.type === 'armor' && x.slot === g.slot && x.monster && x.monster !== 'quagmaw' && !ABOVE.includes(x.monster) && crafted(x) && x.set && setById(x.set)?.tier === tier);
    for (const r of rivals) assert.ok(g.def > r.def, `${g.id} (${g.def}) against ${r.id} (${r.def})`);
  }
});

test('every weapon, the shield, the book and the armour have a model of their own', () => {
  for (const g of forged.filter((x) => x.type === 'weapon')) {
    const v = buildWeaponVoxels(g.held);
    assert.ok(v?.M?.data?.some(Boolean), `${g.id} has a model`);
  }
  assert.ok(glow(buildWeaponVoxels('quagstaff').M) > 20, 'wisp-light burns in the staff');
  assert.ok(buildShieldModel('quagmawset'), 'the Mirehide Bulwark');
  assert.ok(buildBookModel('quagmawcloth'), 'the codex');
  for (const id of SETS) {
    assert.ok(BEAST_SETS.includes(id), `${id} is painted on the hunter`);
    assert.equal(trophyFamily(id), 'quag');
  }
  for (const slot of ['helm', 'chest', 'arms', 'legs', 'boots']) assert.ok(buildTrophies('quagmawset', slot).length > 0, `${slot} trophies`);
  assert.equal(weaponFamily(gearById('quaghammer').item, 'quaghammer'), weaponFamily(gearById('velthhammer').item, 'velthhammer'), 'the maul is held one-handed, like Velthra\'s');
});

test('Quagmaw drops her Jawspear and her Wisp-Lantern, one kill in a hundred each, with the Mire Maw proc', () => {
  assert.deepEqual(GEAR_DROPS.quagmaw, [{ id: 'quagmawspear', chance: 0.01 }, { id: 'quagmawlantern', chance: 0.01 }]);
  for (const id of RARE) {
    const g = gearById(id);
    assert.equal(g.monster, 'quagmaw');
    assert.equal(g.found, true, `${id} is found, not forged`);
    assert.deepEqual(g.recipe, {});
    assert.equal(PROC_MONSTER[id], 'quagmaw');
    assert.ok(g.desc.includes(`chance of ${RARE_PROCS.quagmaw.name}`), `${id} describes its proc`);
    assert.ok(gearReqs(g).length >= 2, 'asks for more than Strength');
  }
  const spear = gearById('quagmawspear');
  assert.equal(spear.wtype, 'spear');
  assert.equal(spear.item.style, 'twohand');
  assert.equal(weaponFamily(spear.item, 'quagmawspear'), 'spear');
  assert.equal(spear.item.dmg, Math.ceil(gearById('velthrascythe').item.dmg * FACTOR), 'Velthra\'s rare weapon times 1.08');
  assert.ok(spear.item.dmg > gearById('quagspear').item.dmg, 'stronger than the forged spear');
  const v = buildWeaponVoxels('quagmawspear');
  assert.ok(glow(v.M) > 30, 'marsh gas glows in the jaw');
  const lantern = gearById('quagmawlantern');
  assert.equal(lantern.slot, 'neck');
  assert.ok(lantern.def > gearById('velthrabloom').def, 'over Velthra\'s Bloom');
  for (const worn of [false, true]) {
    const n = buildNecklaceModel('quagmawlantern', worn);
    assert.ok(n?.M?.data?.some(Boolean) && glow(n.M) > 10, `necklace (${worn ? 'worn' : 'flat'}) with a burning flame`);
  }
  assert.match(src('../src/systems/rareProcs.js'), /\n {2}quagmaw\(game, m, dmg, x, y, z\)/);
  assert.match(src('../src/ui/icons.js'), /ART\.quagmawspear = \[/);
  assert.match(src('../src/ui/icons.js'), /ART\.quagmawlantern = \[/);
  const sql = src('../supabase/migrations/20261205075714_world_reward_casindora_round2_drops.sql');
  for (const id of RARE) assert.ok(sql.includes(`'${id}'`), `World 1 may grant ${id}`);
});
