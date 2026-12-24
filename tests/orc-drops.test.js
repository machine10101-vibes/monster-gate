import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { DROPS, GEAR_DROPS, MATERIALS, dropsOf, gearById } from '../src/data/catalog.js';
import { GOODS } from '../src/data/gathering.js';
import { RARE_PROCS, PROC_MONSTER } from '../src/data/rareProcs.js';
import { buildWeaponVoxels } from '../src/entities/weaponModels.js';
import { SHAFT } from '../src/entities/staffKit.js';
import { REWARD_GEAR } from '../server/persistence/rewardGear.js';

const src = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the Orc Warrior and the Orc Warlock drop common goods the game already has', () => {
  for (const type of ['orcwarrior', 'orcwarlock']) {
    assert.ok(DROPS[type].length >= 2, `${type} has drops of its own`);
    for (const d of DROPS[type]) {
      assert.ok(GOODS[d.id] || MATERIALS[d.id], `${d.id} is a real item`);
      assert.ok(d.chance > 0 && d.chance <= 1 && d.qty[0] >= 1 && d.qty[1] >= d.qty[0]);
      assert.ok(['Common', 'Uncommon', 'Rare'].includes(d.rate));
    }
    assert.ok(dropsOf(type).some((d) => d.id === 'bones'), 'and still leaves bones');
  }
});

test('each drops one weapon, one kill in a hundred, and nothing else whole', () => {
  assert.deepEqual(GEAR_DROPS.orcwarrior, [{ id: 'orcgreataxe', chance: 0.01 }]);
  assert.deepEqual(GEAR_DROPS.orcwarlock, [{ id: 'felskullstaff', chance: 0.01 }]);
  const axe = gearById('orcgreataxe');
  const staff = gearById('felskullstaff');
  for (const [g, monster] of [[axe, 'orcwarrior'], [staff, 'orcwarlock']]) {
    assert.equal(g.type, 'weapon');
    assert.equal(g.monster, monster);
    assert.equal(g.found, true, `${g.id} is found, not forged`);
    assert.deepEqual(g.recipe, {});
    assert.equal(g.reqLevel, 6);
    assert.ok(REWARD_GEAR.has(g.id), `World 1 may grant ${g.id}`);
    assert.ok(RARE_PROCS[monster] && PROC_MONSTER[g.id] === monster, `${g.id} carries its orc's proc`);
    assert.ok(g.desc.includes(`chance of ${RARE_PROCS[monster].name}`));
    assert.ok(src('../src/ui/icons.js').includes(`ART.${g.item.icon} = [`), `${g.id} has an icon`);
  }
  assert.equal(axe.wtype, 'twoaxe');
  assert.equal(axe.item.style, 'twohand');
  assert.equal(staff.wtype, 'staff');
  assert.equal(staff.item.proj, 'felbolt');
  // Stronger than the forged gear of their level, far below the next boss drops.
  assert.ok(axe.item.dmg > gearById('irongreatsword').item.dmg && axe.item.dmg < 30);
  assert.ok(staff.item.dmg > gearById('budgestaff').item.dmg && staff.item.dmg < gearById('darkstaff').item.dmg);
});

test('both weapons have a model, gripped at the origin, and their procs an effect', () => {
  const GLOW = 1 << 25;
  const lit = (v) => {
    let n = 0;
    for (let z = 0; z < v.M.sz; z++) for (let y = 0; y < v.M.sy; y++) for (let x = 0; x < v.M.sx; x++) if (v.M.get(x, y, z) & GLOW) n++;
    return n;
  };
  const axe = buildWeaponVoxels('orcgreataxe');
  const staff = buildWeaponVoxels('felskullstaff');
  for (const v of [axe, staff]) {
    assert.ok(v.oz > 5 && v.M.sz - v.oz > 80, 'most of the weapon stands above the grip');
    assert.ok(v.M.sz * v.size > 1.6 && v.M.sz * v.size < 2.6, 'a two-handed length');
  }
  // The axe head lies flat (wide in x, thin in y), so EDGE_HOLD stands it on edge in the hand.
  assert.ok(axe.M.sx > axe.M.sy * 4);
  assert.match(src('../src/entities/weaponModels.js'), /'orcblade', 'orcgreataxe',/);
  assert.equal(lit(axe), 0);
  assert.ok(lit(staff) > 100, 'fel fire burns on the staff');
  assert.ok(staff.M.sz - staff.oz > SHAFT.head + 20, 'the skull and its fire stand above the shared shaft');
  const fx = src('../src/systems/rareProcs.js');
  assert.match(fx, /\n  orcwarrior\(game, m, dmg, x, y, z\) \{/);
  assert.match(fx, /\n  orcwarlock\(game, m, dmg, x, y, z\) \{/);
  assert.match(src('../src/entities/player.js'), /\n  orcgreataxe: \{ b: \[/);
});

test('the database migration only adds the two orc weapons to the gear World 1 may grant', () => {
  const before = src('../supabase/migrations/20261218150000_world_reward_sobekar_gear.sql');
  const after = src('../supabase/migrations/20261219145836_world_reward_orc_warband_gear.sql');
  const fn = (s) => s.slice(s.indexOf('CREATE OR REPLACE FUNCTION public.grant_world_reward('));
  const list = "'sobekaraegis','sobekarfang','sobekarbow','sobekarquiver'\n";
  assert.ok(fn(before).includes(list));
  assert.equal(fn(after), fn(before).replace(list, "'sobekaraegis','sobekarfang','sobekarbow','sobekarquiver',\n      'orcgreataxe','felskullstaff'\n"));
  // Later migrations only ever add to the list: everything World 1 may grant is on the newest one.
  const newest = src('../supabase/migrations/20261224120000_world_reward_great_instances_gear.sql');
  for (const id of REWARD_GEAR) assert.ok(fn(newest).includes(`'${id}'`), `${id} can be granted`);
});
