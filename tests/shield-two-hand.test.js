import test from 'node:test';
import assert from 'node:assert/strict';
import { blocksShield } from '../src/entities/weaponCombat.js';
import { ITEMS } from '../src/data/items.js';
import { GEAR } from '../src/data/catalog.js';
import { Progress } from '../src/systems/progress.js';

const item = (id) => ITEMS.find((i) => i.id === id);

test('two-handed, bow, staff and dual weapons rule out a shield', () => {
  for (const id of ['axe', 'hammer', 'bow', 'crossbow', 'dual']) assert.equal(blocksShield(item(id)), true, id);
  for (const g of GEAR.filter((x) => x.type === 'weapon' && /greatsword|spear|scythe/.test(x.id))) assert.equal(blocksShield(g.item), true, g.id);
});

test('one-handed weapons, tools and an empty hand leave the shield free', () => {
  for (const id of ['blade', 'pick', 'stone', 'empty']) assert.equal(blocksShield(item(id)), false, id);
  assert.equal(blocksShield(null), false);
  for (const g of GEAR.filter((x) => x.type === 'weapon' && x.item?.style === 'swordshield')) assert.equal(blocksShield(g.item), false, g.id);
});

function hunter() {
  const pr = new Progress();
  pr.data.armor = pr.data.armor || {};
  return pr;
}

test('wearing a two-handed weapon puts the shield away, and a shield is refused while it is worn', () => {
  const shield = GEAR.find((g) => g.slot === 'shield' && !g.reqLevel);
  const twoH = GEAR.find((g) => g.type === 'weapon' && g.item?.style === 'twohand' && !g.reqLevel && !g.reqSmith);
  const oneH = GEAR.find((g) => g.type === 'weapon' && g.item?.style === 'swordshield' && !g.reqLevel && !g.reqSmith);
  const pr = hunter();
  for (const g of [shield, twoH, oneH]) { pr.data.crafted[g.id] = true; }
  pr.meetsReq = () => true;
  pr.toggleWear(oneH.id);
  pr.toggleWear(shield.id);
  assert.equal(pr.data.armor.shield, shield.id, 'shield goes on with a one-hander');
  pr.toggleWear(twoH.id);
  assert.equal(pr.data.weapon, twoH.id);
  assert.equal(pr.data.armor.shield ?? null, null, 'two-hander stows the shield');
  pr.toggleWear(shield.id);
  assert.equal(pr.data.armor.shield ?? null, null, 'shield refused while a two-hander is worn');
  pr.toggleWear(twoH.id);
  pr.toggleWear(shield.id);
  assert.equal(pr.data.armor.shield, shield.id, 'bare hands may carry a shield');
});

test('older saves with both are normalised', () => {
  const shield = GEAR.find((g) => g.slot === 'shield' && !g.reqLevel);
  const twoH = GEAR.find((g) => g.type === 'weapon' && g.item?.style === 'twohand' && !g.reqLevel && !g.reqSmith);
  const pr = hunter();
  pr.data.weapon = twoH.id;
  pr.data.armor.shield = shield.id;
  assert.equal(pr.enforceShieldRule(), true);
  assert.equal(pr.data.armor.shield, null);
  assert.equal(pr.enforceShieldRule(), false);
});
