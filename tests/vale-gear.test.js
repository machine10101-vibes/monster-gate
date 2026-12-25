import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { REWARD_GEAR } from '../server/persistence/rewardGear.js';
import { GEAR, gearById } from '../src/data/catalog.js';
import { CAPE_LOOK } from '../src/data/capes.js';
import { COMPANIES, STANDINGS, normalizeFieldRecord } from '../src/data/battlefield.js';
import { VALE_GEAR_IDS, VALE_GOODS, VALE_QUARTERMASTERS, goodState, valeGood } from '../src/data/valeGoods.js';
import { VALE_PLATE, VALE_SOURCE } from '../src/data/valeGear.js';
import { tradeable } from '../src/data/market.js';
import { painterFor } from '../src/entities/armorSets.js';
import { Progress } from '../src/systems/progress.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('each company sells a suit of plate, three arms and its standard, and every piece is in the catalogue', () => {
  assert.equal(VALE_QUARTERMASTERS.length, COMPANIES.length);
  for (const c of [0, 1]) {
    const mine = VALE_GOODS.filter((g) => g.company === c).map((g) => gearById(g.id));
    assert.ok(mine.every(Boolean), 'every piece on the list exists');
    assert.deepEqual(mine.filter((g) => g.set).map((g) => g.slot).sort(), ['arms', 'boots', 'chest', 'helm', 'legs']);
    assert.deepEqual(mine.filter((g) => g.type === 'weapon').map((g) => g.wtype).sort(), ['longbow', 'onesword', 'staff']);
    assert.equal(mine.filter((g) => g.slot === 'cape').length, 1);
    for (const g of mine) {
      assert.equal(g.vale, c);
      assert.equal(g.monster, VALE_SOURCE);
      assert.ok(g.found && g.bound && !Object.keys(g.recipe).length, `${g.id} is bought, not forged`);
      assert.ok(g.desc.length > 30, g.id);
    }
  }
  assert.equal(new Set(GEAR.map((g) => g.id)).size, GEAR.length, 'no id is used twice');
  assert.deepEqual(GEAR.filter((g) => g.vale != null).map((g) => g.id).sort(), [...VALE_GEAR_IDS].sort());
});

test('the plate, the standards and the arms each have something to be drawn with', () => {
  for (const set of Object.keys(VALE_PLATE)) {
    const armour = painterFor(set);
    for (const k of ['paintHelm', 'paintChest', 'paintArm', 'paintLeg']) assert.equal(typeof armour[k], 'function', `${set} ${k}`);
  }
  for (const id of ['cinderstandard', 'stormstandard']) assert.ok(CAPE_LOOK[id], id);
  for (const g of GEAR.filter((x) => x.vale != null && x.type === 'weapon')) {
    const form = GEAR.find((x) => x.vale == null && x.held === g.held);
    assert.ok(form, `${g.id} borrows a form the game has`);
    assert.equal(g.item.held, g.held);
    assert.equal(g.item.id, g.id);
    assert.ok(g.item.dmg < form.item.dmg, `${g.id} is weaker than the weapon whose form it borrows`);
  }
});

test('a piece is bound to the hunter who bought it and is always shown in the catalogue', () => {
  const p = new Progress();
  p.sessionOnly = true;
  for (const id of VALE_GEAR_IDS) {
    assert.ok(!tradeable('gear', id), id);
    assert.ok(p.gearSeen(gearById(id)), id);
  }
});

test('the quartermaster asks for standing, marks and laurels, in that order, and sells a piece once', () => {
  const blade = valeGood('cinderblade');
  const rec = (over) => normalizeFieldRecord({ marks: 500, laurels: 50, renown: [9000, 0], ...over });
  assert.equal(goodState(null, rec()).ok, false);
  assert.equal(goodState(blade, rec()).ok, true);
  assert.match(goodState(blade, rec(), true).why, /already/);
  assert.match(goodState(blade, rec({ renown: [0, 9000] })).why, new RegExp(STANDINGS[blade.standing].name));
  assert.match(goodState(blade, rec({ marks: blade.marks - 1 })).why, /1 more Vale Mark/);
  assert.match(goodState(blade, rec({ laurels: 0 })).why, /Laurels/);
  for (const g of VALE_GOODS) assert.ok(g.marks > 0 && g.standing >= 1 && g.standing < STANDINGS.length, g.id);
});

test('World 1 and its database may grant every piece, and the migration only adds them', () => {
  for (const id of VALE_GEAR_IDS) assert.ok(REWARD_GEAR.has(id), id);
  const fn = (s) => s.slice(s.search(/create or replace function public\.grant_world_reward\(/i));
  const lines = (s) => s.split('\n').map((l) => l.replace(/,$/, ''));
  const before = lines(fn(src('../supabase/migrations/20261224130506_world_reward_great_instances_gear.sql')));
  const after = lines(fn(src('../supabase/migrations/20261225120000_world_reward_vale_gear.sql')));
  assert.deepEqual(before.filter((l) => !after.includes(l)), [], 'nothing is taken out');
  const added = after.filter((l) => !before.includes(l)).filter((l) => !l.trim().startsWith('--')).join('\n');
  assert.deepEqual([...added.matchAll(/'([a-z_0-9]+)'/g)].map((m) => m[1]).sort(), [...VALE_GEAR_IDS].sort());
  assert.equal(added.replace(/'[a-z_0-9]+'/g, '').replace(/[\s,]/g, ''), '', 'and only ids are added');
});
