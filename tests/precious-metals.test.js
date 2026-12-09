import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  EVADE_CAP, GOLD_DEPOSIT_CHANCE, MAX_UPGRADE, PRECIOUS_HOMES, SILVER_DEPOSIT_CHANCE, UPGRADES,
  critFromUpgrade, evadeFromUpgrades, normalizeUpgrades, rollDepositType, upgradeable, upgradedName,
} from '../src/data/preciousMetals.js';
import { GOODS, GOODS_ORDER, ROCKS, SMELTS } from '../src/data/gathering.js';
import { METALS, miningUnlocks, smithingUnlocks } from '../src/data/metals.js';
import { gearById } from '../src/data/catalog.js';
import { tradeable } from '../src/data/market.js';
import { Progress } from '../src/systems/progress.js';
import { gatherYield } from '../server/content.js';
import { nodeView } from '../server/protocol.js';
import { upgradeBonusText } from '../src/ui/forge.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('every ore rock above copper can grow back as silver (2%) or gold (1%); copper and coal never do', () => {
  assert.equal(SILVER_DEPOSIT_CHANCE, 0.02);
  assert.equal(GOLD_DEPOSIT_CHANCE, 0.01);
  const above = METALS.filter((m) => m.ore && m.id !== 'copper').map((m) => m.id);
  assert.deepEqual([...PRECIOUS_HOMES].sort(), above.sort());
  for (const home of above) {
    assert.equal(rollDepositType(home, 0), 'gold');
    assert.equal(rollDepositType(home, 0.0099), 'gold');
    assert.equal(rollDepositType(home, 0.01), 'silver');
    assert.equal(rollDepositType(home, 0.0299), 'silver');
    assert.equal(rollDepositType(home, 0.03), home);
    assert.equal(rollDepositType(home, 0.99), home);
  }
  for (const home of ['copper', 'coal']) assert.equal(rollDepositType(home, 0), home);
  // Over many rolls the shares come out near 1% and 2%.
  let gold = 0;
  let silver = 0;
  const N = 100000;
  for (let i = 0; i < N; i++) {
    const t = rollDepositType('iron', (i + 0.5) / N);
    if (t === 'gold') gold++;
    else if (t === 'silver') silver++;
  }
  assert.equal(gold, N * 0.01);
  assert.equal(silver, N * 0.02);
});

test('silver and gold deposits, ores and bars: Mining 20 and 40, smelted at the smithy, traded at the Exchange', () => {
  assert.equal(ROCKS.silver.level, 20);
  assert.equal(ROCKS.gold.level, 40);
  assert.equal(ROCKS.silver.ore, 'silver_ore');
  assert.equal(ROCKS.gold.ore, 'gold_ore');
  for (const id of ['silver_ore', 'gold_ore', 'silver_bar', 'gold_bar']) {
    assert.ok(GOODS[id], `${id} is a good`);
    assert.ok(GOODS_ORDER.includes(id), `${id} shows in the bag`);
    assert.ok(tradeable('good', id), `${id} can be listed at the Exchange`);
  }
  assert.ok(GOODS.gold_bar.price > GOODS.silver_bar.price);
  assert.ok(GOODS.silver_bar.price > GOODS.mithril_bar.price, 'silver keeps more value than a mid-tier bar');
  assert.deepEqual(SMELTS.silver.ins, [['silver_ore', 1]]);
  assert.equal(SMELTS.silver.out, 'silver_bar');
  assert.equal(SMELTS.silver.level, 20);
  assert.deepEqual(SMELTS.gold.ins, [['gold_ore', 1]]);
  assert.equal(SMELTS.gold.out, 'gold_bar');
  assert.equal(SMELTS.gold.level, 40);
  // The smithy lists recipes by level.
  const levels = Object.values(SMELTS).map((r) => r.level);
  assert.deepEqual(levels, [...levels].sort((a, b) => a - b));
  assert.ok(miningUnlocks().some(([lv, name]) => lv === 20 && /Silver/.test(name)));
  assert.ok(miningUnlocks().some(([lv, name]) => lv === 40 && /Gold/.test(name)));
  assert.ok(smithingUnlocks().some(([lv, name]) => lv === 20 && /Silver/.test(name)));
  assert.ok(smithingUnlocks().some(([lv, name]) => lv === 40 && /Gold/.test(name)));
  // World 1 grants the deposit's own ore.
  assert.equal(gatherYield({ kind: 'mine', type: 'silver', home: 'iron' }).id, 'silver_ore');
  assert.equal(gatherYield({ kind: 'mine', type: 'gold', home: 'mithril' }).id, 'gold_ore');
});

test('nodes tell clients the rock\'s own ore, so a silver or gold deposit is matched and redrawn', () => {
  const v = nodeView({ id: 'ore_iron_5', kind: 'mine', type: 'gold', home: 'iron', x: 1, y: 2, z: 3, zone: 'Oakhollow', ready: true, respawnAt: 0 });
  assert.equal(v.type, 'gold');
  assert.equal(v.home, 'iron');
  assert.equal(nodeView({ id: 'tree_1', kind: 'chop', type: 'oak', x: 0, y: 0, z: 0, ready: true }).home, undefined);
  const mmo = src('../src/net/mmo.js');
  assert.match(mmo, /retypeRock\?\.\(local, remote\.type\)/);
  const site = src('../src/world/gatherSite.js');
  assert.match(site, /export function retypeRock/);
  assert.match(site, /home: type,/);
});

test('upgrades: weapons and armor only, +1 and +2 with silver, +3 with gold', () => {
  assert.equal(MAX_UPGRADE, 3);
  assert.equal(UPGRADES[1].bar, 'silver_bar');
  assert.equal(UPGRADES[2].bar, 'silver_bar');
  assert.equal(UPGRADES[3].bar, 'gold_bar');
  assert.ok(upgradeable(gearById('ironsword')));
  assert.ok(upgradeable(gearById('ironchest')));
  assert.ok(upgradeable(gearById('ironshield')));
  assert.ok(!upgradeable(gearById('ironpickaxe')));
  assert.ok(!upgradeable(gearById('ironhatchet')));
  assert.ok(!upgradeable(gearById('knife')));
  assert.deepEqual(normalizeUpgrades({ ironsword: 2, ironchest: 9, ironhelm: 0, ironlegs: -1, 'bad id!': 2, ironboots: '1' }), { ironsword: 2, ironchest: 3, ironboots: 1 });
  assert.deepEqual(normalizeUpgrades(null), {});
  assert.deepEqual(normalizeUpgrades([1, 2]), {});
  assert.equal(upgradedName('Iron Sword', 2), 'Iron Sword +2');
  assert.equal(upgradedName('Iron Sword', 0), 'Iron Sword');
  // 0.5% crit a step on a weapon; 1% evade a step on each worn piece of armor.
  assert.ok(Math.abs(critFromUpgrade('ironsword', { ironsword: 3 }) - 0.015) < 1e-12);
  const ev = evadeFromUpgrades(['ironhelm', 'ironchest', 'ironsword'], { ironhelm: 1, ironchest: 3, ironsword: 3 }, gearById);
  assert.ok(Math.abs(ev - 0.04) < 1e-12, `evade ${ev}`);
  const all = ['ironhelm', 'ironchest', 'ironarms', 'ironlegs', 'ironboots', 'ironshield'];
  const full = evadeFromUpgrades(all, Object.fromEntries(all.map((id) => [id, 3])), gearById);
  assert.ok(Math.abs(full - 0.18) < 1e-12 && full <= EVADE_CAP);
  assert.equal(upgradeBonusText(gearById('ironsword'), 1), '+0.5% crit');
  assert.equal(upgradeBonusText(gearById('ironchest'), 2), '+2% evade');
});

test('a hunter upgrades a piece at the forge, spending bars, and it adds crit and evade', () => {
  const p = new Progress();
  p.sessionOnly = true;
  p.data.crafted.ironsword = true;
  p.data.crafted.ironchest = true;
  p.data.crafted.ironpickaxe = true;
  p.data.weapon = 'ironsword';
  p.data.armor.chest = 'ironchest';
  const baseCrit = p.gearBonus.crit;
  assert.equal(p.gearBonus.evade, 0);
  assert.equal(p.upgradeOf('ironsword'), 0);
  assert.match(p.upgradeBlock('ironsword'), /Smithing 20/);
  p.data.xp.smithing = 1e9;
  assert.match(p.upgradeBlock('ironsword'), /silver bar/);
  assert.match(p.upgradeBlock('ironpickaxe'), /weapons and armor/);
  p.data.goods.silver_bar = 3;
  assert.equal(p.upgradeBlock('ironsword'), '');
  assert.equal(p.upgradeGear('ironsword').upgrade, 1);
  assert.equal(p.good('silver_bar'), 2);
  assert.equal(p.upgradeGear('ironsword').upgrade, 2);
  assert.equal(p.good('silver_bar'), 0);
  assert.match(p.upgradeBlock('ironsword'), /gold bar/);
  p.data.goods.gold_bar = 1;
  assert.equal(p.upgradeGear('ironsword').upgrade, 3);
  assert.equal(p.good('gold_bar'), 0);
  assert.match(p.upgradeBlock('ironsword'), /Already at \+3/);
  assert.equal(p.upgradeGear('ironsword'), null);
  assert.ok(Math.abs(p.gearBonus.crit - baseCrit - 0.015) < 1e-12);
  p.data.goods.silver_bar = 1;
  p.upgradeGear('ironchest');
  assert.ok(Math.abs(p.gearBonus.evade - 0.01) < 1e-12);
  // Upgrades survive a reload, and leave with the piece.
  p.loadRaw(JSON.parse(JSON.stringify(p.data)));
  assert.equal(p.upgradeOf('ironsword'), 3);
  assert.equal(p.upgradeOf('ironchest'), 1);
  p.data.weapon = null;
  assert.ok(p.releaseCrafted('ironsword'));
  assert.equal(p.upgradeOf('ironsword'), 0);
});

test('the forge has an Upgrade tab and the smithy and bag know the new metals', () => {
  const forge = src('../src/ui/forge.js');
  assert.match(forge, /\['upgrade', 'Upgrade'\]/);
  assert.match(forge, /pr\.upgradeGear\(g\.id\)/);
  const smithy = src('../src/ui/smithy.js');
  assert.match(smithy, /PRECIOUS_LIST\.map\(\(p\) => p\.bar\)/);
  const bag = src('../src/ui/bag.js');
  assert.match(bag, /upgradedName\(g\.name/);
});

test('silver and gold deposits cannot be placed from the admin map; ores above copper placed there can still turn', async () => {
  const { resourceNode } = await import('../server/content.js');
  const { oreChoices } = await import('../src/admin/resourcePlace.js');
  assert.equal(resourceNode({ id: 'res_s', kind: 'ore', type: 'silver', x: 1, z: 1 }), null);
  assert.equal(resourceNode({ id: 'res_g', kind: 'ore', type: 'gold', x: 1, z: 1 }), null);
  const iron = resourceNode({ id: 'res_i', kind: 'ore', type: 'iron', x: 1, z: 1 });
  assert.equal(iron.home, 'iron');
  const ids = oreChoices().map((o) => o.id);
  assert.ok(ids.includes('iron'));
  assert.ok(!ids.includes('silver') && !ids.includes('gold'));
});
