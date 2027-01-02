import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { GEAR, GEAR_DROPS, MATERIALS, MONSTER_SMITH, SETS, corePieces, gearById, setById } from '../src/data/catalog.js';
import { RARE_PROCS, procLine } from '../src/data/rareProcs.js';
import { CAPE_LOOK } from '../src/data/capes.js';
import { buildWeaponVoxels, buildShieldModel, buildNecklaceModel, buildCapeModel } from '../src/entities/weaponModels.js';
import { buildRingModel } from '../src/entities/ringModels.js';
import { BEAST_SETS } from '../src/entities/armorBeasts.js';
import { painterFor } from '../src/entities/armorSets.js';
import { weaponFamily } from '../src/entities/weaponCombat.js';
import { VoxelModel } from '../src/engine/voxel.js';
import { REWARD_GEAR } from '../server/persistence/rewardGear.js';
import { GREAT_TYPES } from '../src/data/greatBosses.js';
import { GRAND_TYPES } from '../src/data/grandBosses.js';

/**
 * Gear of the two giants' dens. The Titan's Fold: Urgoth the Cyclops King, his captains Brakk and Mogra, and the
 * Herdking Hide set. The Emberdeep: Kharzul the Magma Lord, his captains Skorr and Ashara, and the Cindercrust
 * Plate set. Each den forges an armour set, a shield and a weapon rack from its own three materials; each boss
 * drops three rare pieces whole and each captain one.
 */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const DENS = [
  {
    boss: 'cyclopsking', set: 'cyclopsset', level: 75, parts: ['gianthide', 'giantknuckle', 'urgothtusk'], prime: 'urgothtusk',
    armor: ['cychelm', 'cycchest', 'cycarms', 'cyclegs', 'cycboots'], shield: 'cycshield',
    weapons: { cycsword: 'onesword', cycdagger: 'dagger', cychammer: 'hammer', cychammer_twohand: 'twohammer', cycstaff: 'staff', cycbow: 'longbow' },
    drops: { cyclopsking: ['urgothmaul', 'urgotheye', 'urgothmantle'], herdmaster: ['brakkscythe'], stoneseer: ['mograstaff'] },
  },
  {
    boss: 'magmalord', set: 'magmaset', level: 85, parts: ['cinderstone', 'livingember', 'magmaheart'], prime: 'magmaheart',
    armor: ['magmahelm', 'magmachest', 'magmaarms', 'magmalegs', 'magmaboots'], shield: 'magmashield',
    weapons: { magmasword: 'onesword', magmadagger: 'dagger', magmahammer: 'hammer', magmahammer_twohand: 'twohammer', magmastaff: 'staff', magmabow: 'longbow' },
    drops: { magmalord: ['kharzulmaul', 'mountainheart', 'kharzulring'], furnacewarden: ['skorrshield'], flamecaller: ['asharawand'] },
  },
];
const RARE = DENS.flatMap((d) => Object.values(d.drops).flat());
const SLOTS = ['helm', 'chest', 'arms', 'legs', 'boots'];
const filled = (m) => { let n = 0; for (let i = 0; i < m.data.length; i++) if (m.data[i]) n++; return n; };
const GLOW = 0x2000000;
const lit = (m) => { let n = 0; for (let i = 0; i < m.data.length; i++) if (m.data[i] & GLOW) n++; return n; };

test('each den forges a five-piece armour set and a shield from its own three materials', () => {
  for (const d of DENS) {
    const set = setById(d.set);
    assert.ok(set, d.set);
    assert.equal(set.monster, d.boss);
    assert.deepEqual(corePieces(d.set).map((g) => g.id).sort(), [...d.armor].sort());
    assert.deepEqual(d.armor.map((id) => gearById(id).slot), SLOTS);
    for (const id of [...d.armor, d.shield]) {
      const g = gearById(id);
      assert.equal(g.type, 'armor', id);
      assert.equal(g.monster, d.boss, id);
      assert.equal(g.set, d.set, id);
      assert.ok(g.reqLevel >= d.level, `${id} needs hunter level ${d.level}`);
      assert.ok(!g.found && Object.keys(g.recipe).length > 0, `${id} is crafted`);
      assert.ok(g.def > 0, id);
    }
    assert.equal(gearById(d.shield).slot, 'shield');
  }
  assert.equal(SETS.filter((s) => ['cyclopsking', 'magmalord'].includes(s.monster) && s.tier === 'metal').length, 2, 'one forged set for each den');
  assert.deepEqual(SETS.filter((s) => ['cyclopsking', 'magmalord'].includes(s.monster) && s.tier !== 'metal').map((s) => s.id), ['herdkingstalker', 'cindercruststalker'], 'and its slim rogue set');
  // The lava set is the deeper den's: every piece at least as strong as the cyclops piece for the same slot, and
  // both above every other monster's forged piece for that slot but those of the deeper dens that came after.
  const [cyc, magma] = DENS;
  for (let i = 0; i < SLOTS.length; i++) {
    const c = gearById(cyc.armor[i]), m = gearById(magma.armor[i]);
    assert.ok(m.def >= c.def, `${m.id} against ${c.id}`);
    for (const r of GEAR.filter((x) => x.type === 'armor' && x.slot === SLOTS[i] && !x.found && !['cyclopsking', 'magmalord', 'greatsphinx', 'pittyrant', ...GRAND_TYPES, ...GREAT_TYPES].includes(x.monster))) {
      assert.ok(c.def >= r.def, `${c.id} (${c.def}) against ${r.id} (${r.def})`);
    }
  }
});

test('each den forges a one-handed blade, a dagger, a maul in one hand and in two, a staff and a longbow', () => {
  for (const d of DENS) {
    for (const [id, wtype] of Object.entries(d.weapons)) {
      const g = gearById(id);
      assert.ok(g, id);
      assert.equal(g.type, 'weapon', id);
      assert.equal(g.wtype, wtype, id);
      assert.equal(g.monster, d.boss, id);
      assert.ok(g.reqLevel >= d.level, `${id} needs hunter level ${d.level}`);
      assert.ok(!g.found && Object.keys(g.recipe).length > 0, `${id} is crafted`);
      assert.equal(g.item.held, id, `${id} is held as itself`);
      assert.equal(g.item.icon, id);
    }
    const forgedWeapons = GEAR.filter((g) => g.type === 'weapon' && g.monster === d.boss && !g.found).map((g) => g.id).sort();
    assert.deepEqual(forgedWeapons, Object.keys(d.weapons).sort(), 'no half-wired weapon hides in the catalog');
    const [sword, dagger, hammer, two, staff, bow] = Object.keys(d.weapons);
    assert.ok(gearById(dagger).item.dmg < gearById(sword).item.dmg, 'the dagger is the lighter blade');
    assert.equal(weaponFamily(gearById(sword).item), 'sword');
    assert.equal(weaponFamily(gearById(hammer).item), 'hammer');
    assert.equal(gearById(two).item.style, 'twohand');
    assert.notEqual(gearById(hammer).item.style, 'twohand');
    assert.ok(gearById(two).item.dmg > gearById(hammer).item.dmg);
    assert.equal(gearById(staff).item.style, 'staff');
    assert.ok(gearById(staff).item.proj, 'the staff throws a bolt');
    assert.equal(gearById(bow).item.kind, 'ranged');
    assert.equal(gearById(bow).item.style, 'longbow');
  }
  // The deeper den's weapons hit harder, like for like.
  const [cyc, magma] = DENS.map((d) => Object.keys(d.weapons));
  for (let i = 0; i < cyc.length; i++) assert.ok(gearById(magma[i]).item.dmg > gearById(cyc[i]).item.dmg, `${magma[i]} against ${cyc[i]}`);
});

test('recipes take only the den\'s own materials and smithed bars (plates and leather for light armor), and every piece a part of the boss or his herd', () => {
  for (const d of DENS) {
    assert.ok(MONSTER_SMITH[d.boss] > 0);
    for (const id of d.parts) assert.ok(MATERIALS[id], `${id} is a material`);
    const forged = GEAR.filter((g) => g.monster === d.boss && !g.found && !g.stalker);
    assert.equal(forged.length, d.armor.length + 1 + Object.keys(d.weapons).length);
    for (const g of forged) {
      for (const mat of Object.keys(g.recipe)) assert.ok(d.parts.includes(mat) || (g.light ? /_(plate|leather)$/ : /_bar$/).test(mat), `${g.id} needs ${mat}`);
      assert.ok(Object.keys(g.recipe).some((mat) => d.parts.includes(mat)), `${g.id} takes a part from the den`);
      for (const n of Object.values(g.recipe)) assert.ok(Number.isInteger(n) && n > 0, g.id);
    }
    // The boss's own part goes into the centrepieces: helm, chest, shield and every weapon.
    for (const id of [d.armor[0], d.armor[1], d.shield, ...Object.keys(d.weapons)]) assert.ok(gearById(id).recipe[d.prime] > 0, `${id} takes ${d.prime}`);
  }
});

test('each boss drops exactly three rare pieces whole and each captain exactly one, one kill in a hundred', () => {
  for (const d of DENS) {
    for (const [type, ids] of Object.entries(d.drops)) {
      assert.deepEqual(GEAR_DROPS[type].map((x) => x.id), ids, type);
      assert.equal(ids.length, type === d.boss ? 3 : 1, type);
      for (const drop of GEAR_DROPS[type]) {
        assert.equal(drop.chance, 0.01, `${type} ${drop.id}`);
        const g = gearById(drop.id);
        assert.ok(g, drop.id);
        assert.equal(g.monster, type, `${drop.id} is ${type}'s`);
        assert.ok(g.found, `${drop.id} is found, not forged`);
        assert.deepEqual(g.recipe, {}, `${drop.id} has no recipe`);
        assert.ok(REWARD_GEAR.has(drop.id), `World 1 may grant ${drop.id}`);
        assert.ok(RARE_PROCS[type], `${type}'s pieces have a proc`);
        assert.ok(g.desc.includes(procLine(RARE_PROCS[type])), `${drop.id} says what it does`);
      }
    }
  }
  assert.equal(new Set(RARE).size, 10);
  assert.equal(gearById('urgothmaul').wtype, 'twohammer');
  assert.equal(gearById('urgotheye').slot, 'neck');
  assert.equal(gearById('urgothmantle').slot, 'cape');
  assert.equal(gearById('brakkscythe').wtype, 'scythe');
  assert.equal(gearById('mograstaff').wtype, 'staff');
  assert.equal(gearById('kharzulmaul').wtype, 'twohammer');
  assert.equal(gearById('mountainheart').slot, 'neck');
  assert.equal(gearById('kharzulring').slot, 'ring');
  assert.equal(gearById('skorrshield').slot, 'shield');
  assert.equal(gearById('asharawand').wtype, 'wand');
  // A boss's own maul outdoes the one a hunter can forge from his den.
  assert.ok(gearById('urgothmaul').item.dmg > gearById('cychammer_twohand').item.dmg);
  assert.ok(gearById('kharzulmaul').item.dmg > gearById('magmahammer_twohand').item.dmg);
  assert.ok(gearById('kharzulmaul').item.dmg > gearById('urgothmaul').item.dmg);
  const fx = src('../src/systems/rareProcs.js');
  for (const type of DENS.flatMap((d) => Object.keys(d.drops))) assert.match(fx, new RegExp(`\\n  ${type}\\(game, m, dmg, x, y, z\\) \\{`));
  // Later migrations only ever add to the list: the newest carries every piece the server may grant.
  const sql = src('../supabase/migrations/20270102100000_world_reward_mid_casindora.sql');
  for (const id of REWARD_GEAR) assert.ok(sql.includes(`'${id}'`), `${id} can be granted`);
});

test('every piece has a model of its own', () => {
  const shapes = new Map();
  const note = (id, v) => {
    assert.ok(v && v.M, `${id} has a model`);
    assert.ok(filled(v.M) > 800, `${id} is sculpted (${filled(v.M)} voxels)`);
    const key = `${v.M.sx}x${v.M.sy}x${v.M.sz}:${filled(v.M)}`;
    assert.ok(!shapes.has(key), `${id} is not ${shapes.get(key)} again`);
    shapes.set(key, id);
    return v;
  };
  for (const d of DENS) {
    for (const id of Object.keys(d.weapons)) {
      const v = note(id, buildWeaponVoxels(id));
      assert.ok(v.M.sz > v.M.sx || id.endsWith('bow'), `${id} stands along the grip`);
    }
    note(d.shield, buildShieldModel(d.set));
    assert.ok(BEAST_SETS.includes(d.set), `${d.set} has painters`);
  }
  for (const id of ['urgothmaul', 'brakkscythe', 'mograstaff', 'kharzulmaul', 'asharawand']) note(id, buildWeaponVoxels(id));
  for (const id of ['urgothmaul', 'kharzulmaul']) {
    const v = buildWeaponVoxels(id);
    assert.ok(v.M.sz * v.size > 1.6 && v.M.sz * v.size < 2.6, `${id} is a two-handed length`);
  }
  note('skorrshield', buildShieldModel(gearById('skorrshield').set));
  for (const id of ['urgotheye', 'mountainheart']) {
    const flat = note(id, buildNecklaceModel(id, false));
    const worn = note(`${id} worn`, buildNecklaceModel(id, true));
    assert.ok(worn.M.sz > flat.M.sz, `${id} loops back round the neck when worn`);
  }
  note('kharzulring', buildRingModel('kharzulring'));
  assert.equal(CAPE_LOOK.urgothmantle.style, 'hide');
  note('urgothmantle', buildCapeModel('urgothmantle'));
  // The fire shows: the lava gear glows, and so does the cyclops's eye wherever it is set.
  for (const id of ['magmasword', 'magmadagger', 'magmahammer', 'magmahammer_twohand', 'magmastaff', 'magmabow', 'kharzulmaul', 'asharawand', 'cycstaff', 'mograstaff']) assert.ok(lit(buildWeaponVoxels(id).M) > 20, `${id} glows`);
  for (const id of ['cycsword', 'cycdagger', 'cychammer', 'cycbow', 'urgothmaul', 'brakkscythe']) assert.equal(lit(buildWeaponVoxels(id).M), 0, `${id} is bone, hide and iron`);
  assert.ok(lit(buildShieldModel('magmaset').M) > 50 && lit(buildShieldModel('skorrshield').M) > 50);
});

test('the two armour sets paint every piece, each in its own shape', () => {
  const paint = (id) => {
    const p = painterFor(id);
    const H = new VoxelModel(20, 24, 20), T = new VoxelModel(26, 56, 18), A = new VoxelModel(14, 30, 14), L = new VoxelModel(14, 30, 16), B = new VoxelModel(14, 30, 16);
    p.paintHelm(H, (r) => r + 1);
    p.paintChest(T, (y) => y + 16);
    p.paintArm(A, (x, y, z, c, g) => A.set(x, y, z, c, g));
    p.paintLeg((x, y, z, c, g) => L.set(x, y, z, c, g), { legs: true, boots: false });
    p.paintLeg((x, y, z, c, g) => B.set(x, y, z, c, g), { legs: false, boots: true });
    return { H, T, A, L, B };
  };
  const cyc = paint('cyclopsset'), magma = paint('magmaset');
  for (const [set, parts] of [['cyclopsset', cyc], ['magmaset', magma]]) {
    for (const [k, m] of Object.entries(parts)) {
      assert.ok(filled(m) > 300, `${set} ${k} is painted (${filled(m)})`);
      for (let i = 0; i < m.data.length; i++) assert.notEqual(m.data[i] && (m.data[i] & 0xffffff) === 0 ? 0 : 1, 0, `${set} ${k} paints no pure black`);
    }
  }
  // Basalt with molten seams glows on every piece; the hide set only where the eye is set (helm and chest).
  for (const [k, m] of Object.entries(magma)) assert.ok(lit(m) > 10, `magmaset ${k} has molten seams`);
  assert.ok(lit(cyc.H) > 0 && lit(cyc.T) > 0);
  assert.equal(lit(cyc.A) + lit(cyc.L) + lit(cyc.B), 0);
  const differ = (a, b) => { let n = 0; for (let i = 0; i < a.data.length; i++) if (!!a.data[i] !== !!b.data[i]) n++; return n; };
  for (const k of ['H', 'T', 'A', 'L', 'B']) assert.ok(differ(cyc[k], magma[k]) >= 40, `${k} differs in shape between the two sets`);
});

test('the new gear is wired into the hands, the trails and the icons', () => {
  const models = src('../src/entities/weaponModels.js');
  assert.match(models, /'cycsword', 'magmasword',/, 'the blades are stood on edge in the hand');
  assert.match(models, /'cychammer', 'magmahammer',/, 'the mauls are turned to strike with a face');
  assert.match(models, /'cycbow', 'magmabow',/, 'the longbows are held tall');
  assert.match(src('../src/entities/weaponCombat.js'), /'cychammer', 'magmahammer',/);
  const player = src('../src/entities/player.js');
  for (const id of ['cycsword', 'cycdagger', 'cychammer', 'urgothmaul', 'brakkscythe', 'magmasword', 'magmadagger', 'magmahammer', 'kharzulmaul']) {
    assert.match(player, new RegExp(`\\n  ${id}: \\{ b: \\[`), `${id} has a trail`);
    assert.ok(player.includes(`'${id}'`), `${id} is a blade`);
  }
  const icons = src('../src/ui/icons.js');
  for (const id of RARE) {
    const m = icons.match(new RegExp(`\\nART\\.${id} = \\[\\n((?:  '[^']*',\\n){16})\\];`));
    assert.ok(m, `${id} has an icon of its own`);
    for (const row of m[1].trim().split('\n')) assert.equal(row.trim().length, 19, `${id} icon rows are 16 wide`);
  }
  // The forged blades, mauls, staves and bows are drawn for themselves, not recoloured from another den's.
  const drawn = new Set();
  for (const p of ['cyc', 'magma']) for (const t of ['sword', 'hammer', 'staff', 'bow']) {
    const m = icons.match(new RegExp(`\\nART\\.${p}${t} = \\[\\n((?:  '[^']{16}',\\n){16})\\];`));
    assert.ok(m, `${p}${t} has an icon of its own`);
    assert.ok(!drawn.has(m[1]), `${p}${t} is not another weapon's picture`);
    drawn.add(m[1]);
  }
  for (const id of ['cychammer_twohand', 'magmahammer_twohand']) assert.ok(icons.includes(`ART.${id} = `), `${id} has an icon`);
  for (const id of ['cycdagger', 'magmadagger']) assert.ok(icons.includes(`  ${id}: duskDagger(`), `${id} has an icon`);
});
