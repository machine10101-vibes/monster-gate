import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { GEAR, GEAR_DROPS, SETS, CORE_SLOTS, gearById, setById, monsterById } from '../src/data/catalog.js';
import { COURT_DELVE_WEAPONS, COURT_DELVE_SETS, COURT_DELVE_DROPS, COURT_DELVE_GEAR_IDS, COURT_DELVE_DROP_CHANCE } from '../src/data/courtDelveGear.js';
import { CLASSES, ROGUE_MASTERY_WTYPE } from '../src/data/skills.js';
import { RARE_PROCS, PROC_MONSTER, procChances } from '../src/data/rareProcs.js';
import { buildWeaponVoxels, gripRoll, DUAL_KINDS, TALL_KINDS, HIP_WEAPONS, WEAPON_SIZE } from '../src/entities/weaponModels.js';
import { weaponFamily, blocksShield } from '../src/entities/weaponCombat.js';
import { comboStyle } from '../src/entities/attackCombos.js';
import { painterFor } from '../src/entities/armorSets.js';
import { COURT_DELVE_ICONS } from '../src/ui/iconsCourtDelve.js';
import { REWARD_GEAR } from '../server/persistence/rewardGear.js';

const src = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

const CAPTAINS = ['shadowguard', 'slagmaster'];
const RULERS = ['darkprince', 'blackrockking'];
const ALL = [...CAPTAINS, ...RULERS];
const CLASS_IDS = ['warrior', 'paladin', 'ranger', 'mage', 'rogue'];
/** The weapon types each class has a mastery for (src/data/skills.js). */
const CLASS_WTYPES = {
  warrior: ['onesword', 'twosword', 'twoaxe', 'twohammer', 'dual', 'hammer'],
  paladin: ['onesword', 'twosword', 'twohammer', 'hammer'],
  ranger: ['shortbow', 'longbow', 'crossbow'],
  mage: ['staff', 'wand'],
  rogue: Object.values(ROGUE_MASTERY_WTYPE),
};
const weaponsOf = (monster) => COURT_DELVE_WEAPONS.filter(w => w.monster === monster).map(w => gearById(w.id));
const filled = (v) => {
  let n = 0;
  for (let i = 0; i < v.M.data.length; i++) if (v.M.data[i]) n++;
  return n;
};
const shape = (v) => {
  const cells = [];
  for (let i = 0; i < v.M.data.length; i++) if (v.M.data[i]) cells.push(i);
  return `${v.M.sx}x${v.M.sy}x${v.M.sz}:${cells.join(',')}`;
};

test('each captain drops five weapons and each ruler five weapons and a five-piece set', () => {
  assert.deepEqual(Object.keys(COURT_DELVE_DROPS).sort(), [...ALL].sort());
  for (const m of ALL) {
    assert.ok(monsterById(m), `${m} is a real monster`);
    assert.equal(GEAR_DROPS[m], COURT_DELVE_DROPS[m], `${m} drops through the shared drop table`);
    const pieces = GEAR_DROPS[m].map((d) => gearById(d.id));
    assert.ok(pieces.every(Boolean), `${m}: every drop is in the catalog`);
    assert.equal(pieces.filter((g) => g.type === 'weapon').length, 5, `${m} drops five weapons`);
    assert.equal(pieces.filter((g) => g.type === 'armor').length, RULERS.includes(m) ? 5 : 0, `${m} armor pieces`);
    for (const d of GEAR_DROPS[m]) assert.equal(d.chance, COURT_DELVE_DROP_CHANCE, `${d.id} drops one kill in fifty`);
    for (const g of pieces) {
      assert.equal(g.monster, m);
      assert.equal(g.found, true, `${g.id} is found, never forged`);
      assert.deepEqual(g.recipe, {}, `${g.id} has no recipe`);
      assert.equal(g.reqSmith, undefined, `${g.id} is not on the forge`);
      assert.ok(REWARD_GEAR.has(g.id), `World 1 may grant ${g.id}`);
    }
  }
  assert.equal(COURT_DELVE_DROP_CHANCE, 0.02);
  assert.equal(COURT_DELVE_GEAR_IDS.length, 30);
  assert.equal(new Set(COURT_DELVE_GEAR_IDS).size, 30);
  assert.equal(COURT_DELVE_WEAPONS.length, 20);
});

test('every boss and captain drops one weapon for each class, of a type that class trains', () => {
  assert.deepEqual(Object.keys(CLASSES).sort(), [...CLASS_IDS].sort(), 'the five classes');
  for (const m of ALL) {
    const ws = weaponsOf(m);
    assert.deepEqual(ws.map((g) => g.cls).sort(), [...CLASS_IDS].sort(), `${m}: one weapon for each class`);
    for (const g of ws) {
      assert.ok(CLASS_WTYPES[g.cls].includes(g.wtype), `${g.id}: a ${g.cls} trains ${g.wtype}`);
      assert.match(g.item.desc, new RegExp(`\\b${g.cls[0].toUpperCase()}${g.cls.slice(1)}'s\\b`), `${g.id} says whose it is`);
    }
    assert.equal(new Set(ws.map((g) => g.wtype)).size, 5, `${m}: five different kinds of weapon`);
  }
});

test('the weapons are a quarter stronger than forged gear of their den, the rulers\' stronger than the captains\'', () => {
  const forged = (monster, wtype) => GEAR.find((g) => g.monster === monster && g.wtype === wtype && !g.found);
  for (const g of COURT_DELVE_WEAPONS.map((w) => gearById(w.id))) {
    const ruler = RULERS.includes(g.monster);
    // Captains stand at the River King's level, rulers just under the Tyrant Rex's.
    const peer = forged(ruler ? 'trex' : 'sobekar', g.wtype) || forged('sobekar', g.wtype);
    const top = forged('volcanum', g.wtype) || forged('volcanum', 'twosword');
    if (peer) assert.ok(g.item.dmg >= peer.item.dmg * 1.12 && g.item.dmg <= peer.item.dmg * 1.4, `${g.id} ${g.item.dmg} against ${peer.id} ${peer.item.dmg}`);
    assert.ok(g.item.dmg <= top.item.dmg * 1.15, `${g.id} ${g.item.dmg} stays near Volcanum's ${top.id} ${top.item.dmg}`);
    assert.ok(g.reqLevel >= 28 && g.reqLevel <= 40, `${g.id} Strength ${g.reqLevel}`);
    const second = g.reqAttack || g.reqAgility || g.reqSpirit;
    assert.ok(second >= 30 && second <= 44, `${g.id} second requirement ${second}`);
    assert.equal(!!g.reqAgility, g.cls === 'ranger', `${g.id} Agility`);
    assert.equal(!!g.reqSpirit, g.cls === 'mage', `${g.id} Spirit`);
    assert.equal(!!g.reqAttack, !['ranger', 'mage'].includes(g.cls), `${g.id} Attack`);
    const row = g.stats.find(([k]) => k === 'Requires')[1];
    assert.match(row, new RegExp(`^(Attack|Agility|Spirit) ${second}, Strength ${g.reqLevel}$`), `${g.id} requirement row`);
    assert.deepEqual(g.stats[0], ['Damage', g.item.dmg]);
    assert.equal(g.item.icon, g.id);
    assert.equal(g.held, g.id);
    assert.equal(g.item.held, g.id);
    if (g.cls === 'mage') assert.ok(g.item.spell && g.item.proj && g.item.shotLabel, `${g.id} throws a spell`);
  }
  const dmg = (id) => gearById(id).item.dmg;
  assert.ok(dmg('noctyrgreatsword') > dmg('vaelgreatsword'));
  assert.ok(dmg('noctyrblade') > dmg('vaelsaber'));
  assert.ok(dmg('blackrockaxe') > dmg('gorrimaxe'));
  assert.ok(dmg('blackrockhammer') > dmg('gorrimhammer'));
  assert.ok(dmg('blackrockstaff') > dmg('noctyrstaff') && dmg('blackrockbow') > dmg('noctyrbow'), 'the deeper den drops the stronger');
  assert.ok(dmg('gorrimdagger') > dmg('vaeldagger') && dmg('gorrimwand') > dmg('vaelwand'));
});

test('every piece carries its owner\'s proc, and each proc has an effect', () => {
  const fx = src('../src/systems/rareProcs.js');
  for (const m of ALL) {
    const proc = RARE_PROCS[m];
    assert.ok(proc && proc.name && proc.text && proc.bonus > 0, `${m} has a proc`);
    assert.match(fx, new RegExp(`\\n  ${m}\\(game, m, dmg, x, y, z\\) \\{`), `${m}'s proc has an effect`);
    for (const d of GEAR_DROPS[m]) {
      const g = gearById(d.id);
      assert.equal(PROC_MONSTER[d.id], m, `${d.id} calls ${m}'s proc`);
      assert.ok(g.desc.includes(`${g.type === 'weapon' ? 12 : 3}% chance of ${proc.name}`), `${d.id} says so`);
    }
  }
  assert.ok(RARE_PROCS.darkprince.bonus > RARE_PROCS.shadowguard.bonus && RARE_PROCS.blackrockking.bonus > RARE_PROCS.slagmaster.bonus);
  // The Prince's blade in hand and his whole regalia on: 12% and five pieces at 3%.
  const worn = COURT_DELVE_SETS[0].pieces.map((p) => p[1]);
  assert.ok(Math.abs(procChances('noctyrgreatsword', worn).darkprince - 0.27) < 1e-9);
});

test('the two sets are five found pieces each, worn by any class', () => {
  assert.deepEqual(COURT_DELVE_SETS.map((s) => [s.id, s.monster]), [['noctyrset', 'darkprince'], ['blackrockset', 'blackrockking']]);
  for (const def of COURT_DELVE_SETS) {
    const set = setById(def.id);
    assert.ok(SETS.includes(set));
    assert.equal(set.tier, 'metal');
    assert.equal(set.role, 'Any class');
    const pieces = GEAR.filter((g) => g.set === def.id);
    assert.deepEqual(pieces.map((g) => g.slot), [...CORE_SLOTS], `${def.id} has the five core pieces and no shield`);
    for (const g of pieces) {
      assert.equal(g.type, 'armor');
      assert.equal(g.reqDefense, def.reqDefense, `${g.id} needs Defense`);
      assert.equal(g.reqLevel, undefined, `${g.id} needs no Strength, so a Mage may wear it`);
      assert.ok(g.def >= 4, `${g.id} defense`);
    }
    // The bonus line says what the set gives.
    const said = [];
    if (set.hp) said.push(`+${set.hp} max health`);
    if (set.mana) said.push(`+${set.mana} max mana`);
    if (set.stamina) said.push(`+${set.stamina} max stamina`);
    if (set.crit) said.push(`+${Math.round(set.crit * 100)}% critical chance`);
    assert.equal(set.bonus, `Full set: ${said.slice(0, -1).join(', ')} and ${said.at(-1)}.`);
    assert.ok(set.hp > 0 && set.mana > 0 && set.stamina > 0, `${def.id} gives every class something`);
    assert.match(src('../src/ui/catalog.js'), /COURT_DELVE_SETS\.map\(\(s\) => \[s\.id, s\.blurb\]\)/);
    assert.ok(def.blurb.length > 200);
  }
  const total = (id) => GEAR.filter((g) => g.set === id).reduce((n, g) => n + g.def, 0);
  // Better than forged plate of their level, the King's the heavier.
  assert.ok(total('noctyrset') > total('rexset') - 0 && total('noctyrset') > GEAR.filter((g) => g.set === 'sobekarset' && g.slot !== 'shield').reduce((n, g) => n + g.def, 0));
  assert.ok(total('blackrockset') > total('noctyrset'));
  assert.ok(total('blackrockset') <= GEAR.filter((g) => g.set === 'grandioseset' && g.slot !== 'shield').reduce((n, g) => n + g.def, 0) + 8);
});

test('each set has a plate of its own', () => {
  const noctyr = painterFor('noctyrset');
  const blackrock = painterFor('blackrockset');
  for (const p of [noctyr, blackrock]) for (const fn of ['paintHelm', 'paintChest', 'paintArm', 'paintLeg']) assert.equal(typeof p[fn], 'function', fn);
  assert.notEqual(noctyr, blackrock);
  for (const other of ['demonset', 'holyset', 'ironset']) {
    assert.notEqual(noctyr, painterFor(other));
    assert.notEqual(blackrock, painterFor(other));
  }
  for (const file of ['armorNoctyr.js', 'armorBlackrock.js']) {
    const text = src(`../src/entities/${file}`);
    assert.doesNotMatch(text, /PLACEHOLDER/, `${file} is sculpted`);
    assert.doesNotMatch(text, /from '\.\/armorKnights\.js'/, `${file} is not another set's plate`);
  }
});

test('every weapon has a sculpted model of its own, held the way its kind is held', () => {
  const FAMILY = { onesword: 'sword', dagger: 'sword', twosword: 'heavy', twoaxe: 'heavy', twohammer: 'heavy', hammer: 'hammer', dual: 'dual', staff: 'staff', wand: 'magic', shortbow: 'bow', longbow: 'bow', crossbow: 'crossbow' };
  const COMBO = { onesword: 'sword', dagger: 'sword', twosword: 'greatsword', twoaxe: 'axe', twohammer: 'hammer', hammer: 'hammer', dual: 'dual' };
  const shapes = new Set(GEAR.filter((g) => g.type === 'weapon' && !COURT_DELVE_GEAR_IDS.includes(g.id)).map((g) => g.held).filter((h, i, a) => a.indexOf(h) === i).map((h) => buildWeaponVoxels(h)).filter(Boolean).map(shape));
  for (const file of ['weaponsCourt.js', 'weaponsDelve.js']) assert.doesNotMatch(src(`../src/entities/${file}`), /PLACEHOLDER/, `${file} is sculpted`);
  for (const w of COURT_DELVE_WEAPONS) {
    const g = gearById(w.id);
    const v = buildWeaponVoxels(g.held);
    assert.ok(v && v.M, `${g.id} has a model`);
    assert.ok(filled(v) > 400, `${g.id} is sculpted (${filled(v)} voxels)`);
    assert.ok(filled(v) <= 20000, `${g.id} fits the detailed mesher (${filled(v)} voxels)`);
    const s = shape(v);
    assert.ok(!shapes.has(s), `${g.id} has a shape of its own`);
    shapes.add(s);
    // The same answer from the item and from the held id alone (another hunter's figure knows only the id).
    assert.equal(weaponFamily(g.item, g.held), FAMILY[g.wtype], `${g.id} family`);
    assert.equal(weaponFamily({ kind: g.item.kind }, g.held), FAMILY[g.wtype], `${g.id} family from its id alone`);
    if (COMBO[g.wtype]) assert.equal(comboStyle(g.item, g.held), COMBO[g.wtype], `${g.id} combo`);
    assert.equal(blocksShield(g.item), !['onesword', 'dagger', 'hammer', 'wand'].includes(g.wtype), `${g.id} and a shield`);
    const length = v.M.sz * v.size;
    const twoHanded = ['twosword', 'twoaxe', 'twohammer', 'staff'].includes(g.wtype);
    if (twoHanded) assert.ok(length > 1.6 && length < 2.6, `${g.id} is ${length.toFixed(2)}m long`);
    if (['onesword', 'hammer', 'dagger', 'wand', 'dual'].includes(g.wtype)) assert.ok(length > 0.7 && length < 1.9, `${g.id} is ${length.toFixed(2)}m long`);
    // Blades and axe heads lie flat in the model and are stood on edge in the hand; a hammer's bar is stood up.
    const rolled = ['onesword', 'dagger', 'twosword', 'twoaxe', 'dual', 'hammer'].includes(g.wtype);
    assert.equal(gripRoll(g.held), rolled ? -Math.PI / 2 : 0, `${g.id} roll in the hand`);
    if (['onesword', 'twosword', 'twoaxe', 'dual'].includes(g.wtype)) assert.ok(v.M.sx > v.M.sy, `${g.id} lies flat: ${v.M.sx} wide, ${v.M.sy} thick`);
    assert.equal(DUAL_KINDS.has(g.held), g.wtype === 'dual', `${g.id} off hand`);
    assert.equal(TALL_KINDS.has(g.held), ['shortbow', 'longbow'].includes(g.wtype), `${g.id} stands tall`);
    assert.equal(HIP_WEAPONS.has(g.held), ['onesword', 'dagger', 'hammer'].includes(g.wtype), `${g.id} on the hip`);
    if (['shortbow', 'longbow'].includes(g.wtype)) {
      assert.ok(v.bowString && v.bowString.top[1] > 0.3 && v.bowString.bottom[1] < -0.3 && v.bowString.top[2] < 0, `${g.id} is strung behind the riser`);
      assert.ok(v.M.sy > v.M.sz, `${g.id} stands along y`);
    } else {
      assert.ok(v.oz > 4 && v.M.sz - v.oz > v.oz, `${g.id}: most of it stands above the grip`);
    }
  }
  assert.ok(WEAPON_SIZE > 0);
});

test('every melee weapon leaves a swing trail of its own colour that ends at its point', () => {
  const player = src('../src/entities/player.js');
  const fx = src('../src/systems/skillfx.js');
  for (const w of COURT_DELVE_WEAPONS.filter((x) => x.it.kind === 'melee')) {
    const trail = new RegExp(`\\n  ${w.id}: \\{ b: \\[([^\\]]+)\\], t: \\[([^\\]]+)\\], col: 0x[0-9a-f]{6}, hot: 0x[0-9a-f]{6} \\},`).exec(player);
    assert.ok(trail, `${w.id} has a trail`);
    const v = buildWeaponVoxels(w.id);
    const top = (v.M.sz - v.oz) * v.size;
    const [, , bz] = trail[1].split(',').map(Number);
    const [, , tz] = trail[2].split(',').map(Number);
    assert.ok(tz > bz && tz <= top + 0.05 && tz > top * 0.55, `${w.id} trail ends at ${tz}m, the weapon at ${top.toFixed(2)}m`);
    assert.match(player, new RegExp(`const BLADES = new Set\\(\\[[^\\]]*'${w.id}'`), `${w.id} is a blade`);
    assert.match(fx, new RegExp(`\\n  ${w.id}: \\{ c: 0x[0-9a-f]{6}, h: 0x[0-9a-f]{6} \\},`), `${w.id} has its slash colours`);
  }
});

test('every weapon has a bag icon drawn in the game\'s palette', () => {
  const icons = src('../src/ui/icons.js');
  const pal = new Set([.../const PAL = \{([\s\S]*?)\n\};/.exec(icons)[1].matchAll(/(\w): '#/g)].map((m) => m[1]));
  assert.ok(pal.size > 40);
  assert.match(icons, /Object\.assign\(ART, COURT_DELVE_ICONS\);/);
  assert.deepEqual(Object.keys(COURT_DELVE_ICONS).sort(), COURT_DELVE_WEAPONS.map((w) => w.id).sort());
  const seen = new Set();
  for (const [id, rows] of Object.entries(COURT_DELVE_ICONS)) {
    assert.equal(rows.length, 16, `${id} rows`);
    let inked = 0;
    for (const row of rows) {
      assert.equal(row.length, 16, `${id} row width`);
      for (const ch of row) {
        if (ch === '.') continue;
        assert.ok(pal.has(ch), `${id} uses ${ch}`);
        inked++;
      }
    }
    assert.ok(inked >= 24, `${id} is drawn`);
    assert.ok(!seen.has(rows.join('')), `${id} is its own picture`);
    seen.add(rows.join(''));
  }
});

test('the database migration only adds the thirty pieces to the gear World 1 may grant', () => {
  const before = src('../supabase/migrations/20261222095334_world_reward_giant_gear.sql');
  const after = src('../supabase/migrations/20261222145749_world_reward_court_delve_gear.sql');
  const fn = (s) => s.slice(s.indexOf('CREATE OR REPLACE FUNCTION public.grant_world_reward('));
  const list = "      'kharzulmaul','mountainheart','kharzulring','skorrshield','asharawand'\n";
  assert.ok(fn(before).includes(list));
  const added = fn(after).slice(fn(before).indexOf(list) + list.length - 1, fn(after).length - (fn(before).length - fn(before).indexOf(list) - list.length));
  assert.equal(fn(after), fn(before).replace(list, `      'kharzulmaul','mountainheart','kharzulring','skorrshield','asharawand'${added}`), 'nothing else in grant_world_reward changes');
  const ids = [...added.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
  assert.deepEqual([...ids].sort(), [...COURT_DELVE_GEAR_IDS].sort(), 'exactly the thirty pieces');
  const current = src('../supabase/migrations/20261224120000_world_reward_great_instances_gear.sql');
  for (const id of REWARD_GEAR) assert.ok(fn(current).includes(`'${id}'`), `${id} can be granted`);
  assert.equal([...fn(current).matchAll(/'([a-z_0-9]+)'(?=[,\n])/g)].filter((m) => REWARD_GEAR.has(m[1])).length, REWARD_GEAR.size, 'and the server list names nothing else');
});
