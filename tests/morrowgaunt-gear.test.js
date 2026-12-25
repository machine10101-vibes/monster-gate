import assert from 'node:assert/strict';
import { LEATHER_IDS } from '../src/data/leather.js';
import { plateIdFor } from '../src/data/plates.js';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { DROPS, GEAR, GEAR_DROPS, MATERIALS, MATERIAL_ORDER, MONSTERS, WEAPON_ORDER, corePieces, dropsOf, gearById, setById, weapons, barMetalFor } from '../src/data/catalog.js';
import { RARE_PROCS, PROC_MONSTER, procChances, PROC_CHANCE } from '../src/data/rareProcs.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { buildWeaponVoxels, buildShieldModel, buildBookModel, buildTrophies } from '../src/entities/weaponModels.js';
import { buildRingModel } from '../src/entities/ringModels.js';
import { trophyFamily } from '../src/entities/monsterTrophies.js';
import { gearReqs } from '../src/data/gearReq.js';

/** Gear cut from Morrowgaunt, the Barrow Stag, and its Gloamhounds: forged from their parts, bar two rare finds. */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const PARTS = ['morrowantler', 'gravebone', 'peathide', 'barrowbronze', 'shroudcloth', 'gravelight', 'houndfang', 'gloamchain'];
const SETS = ['morrowgauntset', 'morrowgauntleather', 'morrowgauntcloth'];
const RARE = ['morrowgauntscythe', 'morrowgauntring'];
// The monster's own rack and three sets; its slim rogue set is cut from one of them (tests/three-crafts.test.js).
const morrow = GEAR.filter((g) => g.monster === 'morrowgaunt' && !g.stalker);
const forged = morrow.filter((g) => !g.found);
const glow = (m) => { let n = 0; for (let i = 0; i < m.data.length; i++) if (m.data[i] & (1 << 25)) n++; return n; };
const solids = (m) => m.data.reduce((n, v) => n + (v ? 1 : 0), 0);

test('Morrowgaunt and the Gloamhounds drop parts with models', () => {
  for (const id of PARTS) {
    assert.ok(MATERIALS[id], id);
    assert.ok(MATERIAL_ORDER.includes(id), `${id} is ordered`);
    assert.ok(buildMaterialModel(id), `${id} has a model`);
  }
  for (const type of ['morrowgaunt', 'gloamhound']) {
    assert.ok(DROPS[type]?.length >= 2, `${type} drops parts`);
    for (const d of DROPS[type]) assert.ok(PARTS.includes(d.id), `${type} drops ${d.id}`);
    for (const d of dropsOf(type)) {
      assert.ok(d.chance > 0 && d.chance <= 1 && d.qty[0] <= d.qty[1], `${type} ${d.id}`);
    }
  }
  assert.equal(GEAR_DROPS.gloamhound, undefined, 'the hounds drop no finished gear');
  assert.equal(MONSTERS.find((m) => m.id === 'morrowgaunt').level, 360);
  assert.equal(MONSTERS.find((m) => m.id === 'gloamhound').level, 170);
});

test('a full weapon rack and three armour sets are forged from those parts and the bars, or the leather and plates, for their level', () => {
  const types = new Set(weapons('morrowgaunt').filter((g) => !g.found).map((g) => g.wtype));
  for (const t of WEAPON_ORDER.filter((w) => w !== 'twoaxe')) assert.ok(types.has(t), `a Morrowgaunt ${t}`);
  assert.ok(forged.length >= 11 + 1 + 16 + 1);
  for (const g of forged) {
    assert.ok(g.id.startsWith('morrow'), g.id);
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
  assert.equal(gearById('morrowshield').set, 'morrowgauntset');
  assert.equal(gearById('morrowbook').set, 'morrowgauntcloth');
});

test('Morrowgaunt weapons outrank Varkarn\'s, a step further on', () => {
  for (const g of forged.filter((x) => x.type === 'weapon')) {
    const vark = GEAR.find((x) => x.type === 'weapon' && x.monster === 'varkarn' && x.wtype === g.wtype && !x.found);
    if (vark) assert.ok(g.item.dmg > vark.item.dmg, `${g.id} (${g.item.dmg}) against ${vark.id} (${vark.item.dmg})`);
  }
});

test('two rare finds, one kill in a hundred each, carry the Grave Toll proc', () => {
  assert.deepEqual(GEAR_DROPS.morrowgaunt, [{ id: 'morrowgauntscythe', chance: 0.01 }, { id: 'morrowgauntring', chance: 0.01 }]);
  for (const id of RARE) {
    const g = gearById(id);
    assert.equal(g.monster, 'morrowgaunt');
    assert.equal(g.found, true, `${id} is found, not forged`);
    assert.deepEqual(g.recipe, {});
    assert.equal(PROC_MONSTER[id], 'morrowgaunt');
    assert.ok(g.desc.includes(`chance of ${RARE_PROCS.morrowgaunt.name}`), `${id} describes its proc`);
    assert.ok(gearReqs(g).length >= 1);
  }
  const scythe = gearById('morrowgauntscythe');
  assert.equal(scythe.wtype, 'scythe');
  assert.ok(scythe.item.dmg > gearById('morrowscythe').item.dmg, 'beats the forged scythe');
  assert.equal(gearById('morrowgauntring').slot, 'ring');
  assert.deepEqual(procChances('morrowgauntscythe', ['morrowgauntring']), { morrowgaunt: PROC_CHANCE.weapon + PROC_CHANCE.piece });
  assert.match(src('../src/systems/rareProcs.js'), /\n {2}morrowgaunt\(game, m, dmg, x, y, z\) \{/, 'the proc has a visual');
});

test('every piece has a model: sculpted weapons, the rare scythe and ring, shield, book and trophies', () => {
  for (const g of morrow.filter((x) => x.type === 'weapon' && !x.instance)) {
    const w = buildWeaponVoxels(g.held || g.id);
    assert.ok(w?.M && solids(w.M) > 100, `${g.id} is sculpted`);
  }
  assert.ok(buildWeaponVoxels('morrowhammer_twohand')?.M, 'the two-handed hammer');
  assert.ok(glow(buildWeaponVoxels('morrowgauntscythe').M) > 100, 'grave-fire burns on the rare scythe');
  const ring = buildRingModel('morrowgauntring');
  assert.ok(ring?.M && solids(ring.M) > 20);
  for (const set of SETS) assert.equal(trophyFamily(set), 'morrow');
  for (const slot of ['helm', 'chest', 'arms', 'legs']) assert.ok(buildTrophies('morrowgauntset', slot).length >= 1, slot);
  assert.ok(solids(buildShieldModel('morrowgauntset').M) > 100);
  assert.ok(solids(buildBookModel('morrowgauntcloth').M) > 50);
  const icons = src('../src/ui/icons.js');
  for (const g of morrow.filter((x) => x.type === 'weapon' && !x.instance && !x.id.endsWith('_twohand'))) assert.ok(icons.includes(g.id), `${g.id} has an icon`);
});
