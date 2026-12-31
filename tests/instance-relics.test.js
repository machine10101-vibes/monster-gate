import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createMonsters, gearAppearance } from '../server/content.js';
import { REWARD_GEAR } from '../server/persistence/rewardGear.js';
import { ALL_GEAR_DROPS, GEAR, gearById } from '../src/data/catalog.js';
import { CLASS_LIST } from '../src/data/skills.js';
import { INSTANCES } from '../src/data/instances.js';
import { RELIC_GEAR } from '../src/data/instanceRelics.js';
import { VALE_GEAR_IDS } from '../src/data/valeGoods.js';
import { rollInstanceRelic } from '../src/data/instanceRelicLoot.js';
import { tradeable, listingProblem } from '../src/data/market.js';
import { cleanOffer } from '../src/data/trade.js';
import { Progress } from '../src/systems/progress.js';
import { buildWeaponVoxels, buildNecklaceModel, buildCapeModel } from '../src/entities/weaponModels.js';
import { buildRingModel } from '../src/entities/ringModels.js';
import { buildRelicModel } from '../src/entities/relicModels.js';
import { weaponFamily } from '../src/entities/weaponCombat.js';

test('one fixed class trophy per encounter, including all three gear categories', () => {
  assert.equal(RELIC_GEAR.length, INSTANCES.length * CLASS_LIST.length);
  assert.equal(new Set(RELIC_GEAR.map(g => g.name)).size, RELIC_GEAR.length);
  for (const den of INSTANCES) {
    const rows = RELIC_GEAR.filter(g => g.instance === den.id);
    assert.deepEqual(rows.map(g => g.cls), CLASS_LIST.map(c => c.id));
    assert.ok(rows.every(g => g.monster === den.boss && g.found && !Object.keys(g.recipe).length));
    assert.ok(rows.some(g => g.item) && rows.some(g => ['helm','cape'].includes(g.slot)) && rows.some(g => ['neck','ring'].includes(g.slot)));
  }
});

test('real spawns in World 1 and solo award the same five exclusive 1% drops, never on guards', () => {
  const seen = new Set();
  let eligible = 0;
  for (const m of createMonsters()) {
    const solo = { type: m.type, home: { x: m.homeX, z: m.homeZ }, x: 0, z: 0 };
    const first = rollInstanceRelic(m, () => 0);
    if (!first.length) continue;
    eligible++;
    for (let i = 0; i < 5; i++) {
      const roll = () => (i + 0.5) / 100;
      const drops = rollInstanceRelic(m, roll);
      assert.deepEqual(drops, rollInstanceRelic(solo, roll));
      assert.equal(drops.length, 1);
      assert.equal(gearById(drops[0].id).cls, CLASS_LIST[i].id);
      seen.add(drops[0].id);
    }
    assert.deepEqual(rollInstanceRelic(m, () => 0.05), []);
    assert.deepEqual(rollInstanceRelic({ ...m, homeX: 0, homeZ: 0 }, () => 0), []);
  }
  assert.equal(eligible, INSTANCES.length + 2); // two beetles in each of two final rooms
  assert.deepEqual(seen, new Set(RELIC_GEAR.map(g => g.id)));
});

test('the drop tables, World 1 reward check and SQL allowlist agree', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261230235900_world_reward_low_instances.sql', import.meta.url), 'utf8');
  // Everything a monster drops whole, and what the quartermasters of Glassfall Vale sell (tests/vale-gear.test.js).
  assert.deepEqual(REWARD_GEAR, new Set([...Object.values(ALL_GEAR_DROPS).flat().map(d => d.id), ...VALE_GEAR_IDS]));
  for (const id of REWARD_GEAR) assert.ok(sql.includes("'" + id + "'"), id);
});

test('every rare piece stays transferable after wearing it, even under an obsolete binding override', () => {
  for (const id of [...REWARD_GEAR, 'orcblade'].filter((x) => !VALE_GEAR_IDS.includes(x))) {
    const g = gearById(id);
    const p = new Progress();
    p.sessionOnly = true;
    p.loadRaw({ crafted: { [id]: true }, armor: {}, materials: {}, goods: {} });
    p.meetsReq = () => true;
    assert.ok(p.toggleWear(id), id);
    const row = { kind: 'gear', id, qty: 1 };
    const original = g.boundSet;
    try {
      g.boundSet = true;
      assert.ok(tradeable('gear', id), id);
      assert.equal(listingProblem({ ...row, price: 100 }), null);
      assert.deepEqual(cleanOffer({ items: [row] }).items, [row]);
      assert.ok(p.releaseCrafted(id, { transfer: true }), id);
      assert.ok(!p.worn(id) && !p.crafted(id));
    } finally {
      if (original === undefined) delete g.boundSet;
      else g.boundSet = original;
    }
  }
  assert.ok(!tradeable('gear', GEAR.find(g => g.starter).id));
});

test('all relics have distinct models, valid weapon handling and matching online appearances', () => {
  const shapes = new Set();
  for (const g of RELIC_GEAR) {
    const fn = { ring: buildRingModel, cape: buildCapeModel, neck: buildNecklaceModel, helm: buildRelicModel }[g.slot] || buildWeaponVoxels;
    const { M, size, bowString } = fn(g.id);
    assert.ok(M.data.some(Boolean) && size > 0, g.id);
    const shape = [M.sx,M.sy,M.sz,M.data.reduce((t,v) => t + !!v,0)].join('/');
    assert.ok(!shapes.has(shape), g.id);
    shapes.add(shape);
    if (g.item) {
      assert.equal(weaponFamily(g.item), { dagger:'sword', onesword:'sword', hammer:'hammer', staff:'staff', longbow:'bow' }[g.wtype]);
      assert.equal(gearAppearance({ weapon: g.id }).held, g.id);
      if (g.wtype === 'longbow') assert.ok(bowString);
    } else if (g.slot !== 'ring') {
      assert.equal(gearAppearance({ armor: { [g.slot]: g.id } }).armor[g.slot], g.id);
      if (g.slot === 'neck') assert.ok(fn(g.id, true).M.data.some(Boolean));
    }
  }
});
