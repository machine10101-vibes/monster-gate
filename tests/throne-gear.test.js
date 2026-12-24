import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { GEAR, GEAR_DROPS, gearById, monsterById } from '../src/data/catalog.js';
import { THRONE_GEAR, THRONE_GEAR_IDS, THRONE_DROPS, THRONE_DROP_CHANCE } from '../src/data/throneGear.js';
import { RELIC_GEAR } from '../src/data/instanceRelics.js';
import { RARE_PROCS, PROC_MONSTER } from '../src/data/rareProcs.js';
import { CAPE_LOOK } from '../src/data/capes.js';
import { buildWeaponVoxels, buildNecklaceModel, buildCapeModel, gripRoll, HIP_WEAPONS } from '../src/entities/weaponModels.js';
import { buildRingModel } from '../src/entities/ringModels.js';
import { weaponFamily, blocksShield } from '../src/entities/weaponCombat.js';
import { comboStyle } from '../src/entities/attackCombos.js';
import { THRONE_ICONS } from '../src/ui/iconsThrone.js';
import { REWARD_GEAR } from '../server/persistence/rewardGear.js';

/** What the Holy Juggernaut, the Shadow King and their marshals drop whole. */

const src = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const OWNERS = { holyjuggernaut: 4, dawnmarshal: 1, shadowking: 4, hellmarshal: 1 };
const WEAPONS = THRONE_GEAR.filter((g) => g.type === 'weapon').map((g) => gearById(g.id));

test('each lord drops his weapon, his cape and two trinkets, and each marshal a weapon, one kill in a hundred', () => {
  assert.equal(THRONE_DROP_CHANCE, 0.01);
  assert.deepEqual(Object.keys(THRONE_DROPS).sort(), Object.keys(OWNERS).sort());
  for (const [monster, n] of Object.entries(OWNERS)) {
    assert.ok(monsterById(monster));
    assert.equal(GEAR_DROPS[monster], THRONE_DROPS[monster], `${monster} drops through the shared table`);
    assert.equal(GEAR_DROPS[monster].length, n);
    for (const d of GEAR_DROPS[monster]) {
      const g = gearById(d.id);
      assert.equal(d.chance, THRONE_DROP_CHANCE);
      assert.deepEqual([g.monster, g.found, Object.keys(g.recipe).length, g.reqSmith], [monster, true, 0, undefined], `${d.id} is found, never forged`);
      assert.ok(REWARD_GEAR.has(d.id), `World 1 may grant ${d.id}`);
      const proc = RARE_PROCS[monster];
      assert.equal(PROC_MONSTER[d.id], monster);
      assert.ok(g.desc.includes(`% chance of ${proc.name}`), `${d.id} says what it does`);
    }
    if (n === 4) assert.deepEqual(GEAR_DROPS[monster].map((d) => gearById(d.id)).map((g) => g.slot || g.type).sort(), ['cape', 'neck', 'ring', 'weapon']);
    assert.match(src('../src/systems/rareProcs.js'), new RegExp(`\\n  ${monster}\\(game, m, dmg, x, y, z\\) \\{`), `${monster}'s proc has an effect`);
  }
  assert.equal(new Set(THRONE_GEAR_IDS).size, 10);
  const names = GEAR.map((g) => g.name);
  for (const g of THRONE_GEAR) assert.equal(names.filter((n) => n === g.name).length, 1, `${g.name} is the only one of its name`);
});

test('both instances drop five class trophies like every other', () => {
  for (const [instance, boss] of [['dawnthrone', 'holyjuggernaut'], ['hellthrone', 'shadowking']]) {
    const pieces = RELIC_GEAR.filter((g) => g.instance === instance);
    assert.equal(pieces.length, 5);
    assert.equal(new Set(pieces.map((g) => g.cls)).size, 5, 'one for each class');
    for (const g of pieces) assert.ok(g.monster === boss && REWARD_GEAR.has(g.id), g.id);
  }
});

test('each weapon has a model of its own, held and swung the way its kind is', () => {
  const FAMILY = { dagger: 'sword', twosword: 'heavy', twohammer: 'heavy', staff: 'staff' };
  const COMBO = { dagger: 'sword', twosword: 'greatsword', twohammer: 'hammer' };
  const player = src('../src/entities/player.js');
  const fx = src('../src/systems/skillfx.js');
  assert.deepEqual(WEAPONS.map((g) => g.wtype).sort(), ['dagger', 'staff', 'twohammer', 'twosword']);
  for (const g of WEAPONS) {
    const v = buildWeaponVoxels(g.held);
    assert.ok(v?.M, `${g.id} has a model`);
    assert.equal(weaponFamily(g.item, g.held), FAMILY[g.wtype]);
    assert.equal(weaponFamily({ kind: g.item.kind }, g.held), FAMILY[g.wtype], `${g.id}: the same from its id alone, as on another hunter`);
    if (COMBO[g.wtype]) assert.equal(comboStyle(g.item, g.held), COMBO[g.wtype]);
    assert.equal(blocksShield(g.item), g.wtype !== 'dagger');
    assert.equal(HIP_WEAPONS.has(g.held), g.wtype === 'dagger');
    assert.equal(gripRoll(g.held), ['dagger', 'twosword'].includes(g.wtype) ? -Math.PI / 2 : 0, `${g.id}: a blade leads with its edge`);
    assert.ok(v.M.data[v.M.idx(v.ox, v.oy, v.oz)], `${g.id}: the hand closes on the grip`);
    assert.ok(v.M.sz - v.oz > v.oz, `${g.id}: most of it stands above the hand`);
    const length = v.M.sz * v.size;
    if (g.wtype === 'dagger') assert.ok(length > 0.6 && length < 1.2, `${g.id} is ${length.toFixed(2)}m long`);
    else assert.ok(length > 1.6 && length < 2.6, `${g.id} is ${length.toFixed(2)}m long`);
    if (g.item.kind !== 'melee') continue;
    const trail = new RegExp(`\\n  ${g.id}: \\{ b: \\[[^\\]]+\\], t: \\[([^\\]]+)\\]`).exec(player);
    const top = (v.M.sz - v.oz) * v.size;
    const tip = Number(trail?.[1].split(',')[2]);
    assert.ok(tip <= top + 0.05 && tip > top * 0.55, `${g.id} trail ends at ${tip}m, the weapon at ${top.toFixed(2)}m`);
    assert.match(player, new RegExp(`const BLADES = new Set\\(\\[[^\\]]*'${g.id}'`));
    assert.match(fx, new RegExp(`\\n  ${g.id}: \\{ c: 0x[0-9a-f]{6}, h: 0x[0-9a-f]{6} \\}`), `${g.id} has its slash colours`);
  }
  // Finished arms outdo forged ones of their level.
  assert.ok(gearById('juggernautmaul').item.dmg > gearById('holyhammer').item.dmg);
  assert.match(src('../src/systems/skillfx.js'), /lightbolt/);
});

test('each cape and trinket has a model of its own', () => {
  const shape = (M) => { let n = 0; for (const v of M.data) if (v) n++; return `${M.sx}x${M.sy}x${M.sz}:${n}`; };
  const seen = new Set();
  for (const id of ['dawnspiremantle', 'shadowkingshroud']) {
    assert.equal(CAPE_LOOK[id].style, 'throne');
    const s = shape(buildCapeModel(id).M);
    assert.ok(!seen.has(s), id);
    seen.add(s);
  }
  for (const id of ['oathstar', 'eclipseheart']) assert.ok(buildNecklaceModel(id), id);
  for (const id of ['juggernautring', 'shadowkingring']) assert.ok(buildRingModel(id), id);
});

test('every piece has a bag icon drawn in the game\'s palette', () => {
  const icons = src('../src/ui/icons.js');
  const pal = new Set([.../const PAL = \{([\s\S]*?)\n\};/.exec(icons)[1].matchAll(/(\w): '#/g)].map((m) => m[1]));
  assert.match(icons, /THRONE_ICONS/);
  assert.deepEqual(Object.keys(THRONE_ICONS).sort(), [...THRONE_GEAR_IDS].sort());
  assert.equal(new Set(Object.values(THRONE_ICONS).map((r) => r.join(''))).size, 10);
  for (const [id, rows] of Object.entries(THRONE_ICONS)) {
    assert.deepEqual([rows.length, ...new Set(rows.map((r) => r.length))], [16, 16], id);
    for (const ch of rows.join('')) assert.ok(ch === '.' || pal.has(ch), `${id} uses ${ch}`);
  }
});

test('the database migration only adds the throne gear and its trophies to what World 1 may grant', () => {
  const before = src('../supabase/migrations/20261223110952_world_reward_instance_relics.sql');
  const after = src('../supabase/migrations/20261223173054_world_reward_throne_gear.sql');
  const fn = (s) => s.slice(s.search(/create or replace function public\.grant_world_reward\(/i));
  const ids = (s) => [...s.matchAll(/'([a-z_0-9]+)'/g)].map((m) => m[1]);
  const added = [...THRONE_GEAR_IDS, ...RELIC_GEAR.filter((g) => ['dawnthrone', 'hellthrone'].includes(g.instance)).map((g) => g.id)];
  const old = ids(fn(before));
  assert.deepEqual(ids(fn(after)).filter((id) => !old.includes(id)).sort(), [...added].sort(), 'exactly those twenty');
  const strip = (s) => added.reduce((t, id) => t.replaceAll(`'${id}'`, ''), fn(s)).replace(/[,\s]+/g, ' ');
  assert.equal(strip(after), strip(before), 'nothing else in grant_world_reward changes');
  const newest = src('../supabase/migrations/20261224120000_world_reward_great_instances_gear.sql');
  for (const id of REWARD_GEAR) assert.ok(fn(newest).includes(`'${id}'`), `${id} can be granted`);
});
