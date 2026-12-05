import test from 'node:test';
import assert from 'node:assert/strict';

import { GOODS, LEVEL_SKILLS, ROCKS } from '../src/data/gathering.js';
import { SPECIAL_ORES, SPECIAL_ORE_SITES } from '../src/data/specialOres.js';
import { createNodes, gatherYield } from '../server/content.js';
import { CAS_DENS, inCasDen } from '../src/data/casindoraDens.js';

test('Rune and Dragonite are complete mining resources', () => {
  for (const ore of Object.values(SPECIAL_ORES)) {
    assert.equal(ROCKS[ore.id].ore, ore.ore);
    assert.equal(ROCKS[ore.id].level, ore.level);
    assert.equal(GOODS[ore.ore].kind, 'ore');
    assert.ok(LEVEL_SKILLS.mining.unlocks.some(([level, label]) => level === ore.level && label === `${ore.name} ore`));
  }
});

test('Rune pit is outside Silverleaf village on tile 32', () => {
  const rune = SPECIAL_ORE_SITES.find((site) => site.type === 'rune');
  assert.equal(rune.kind, 'silverleaf');
  assert.equal(rune.pit, true);
  assert.ok(rune.spots.length >= 4);
  for (const [x, z] of rune.spots) {
    assert.ok(Math.hypot(x - 72, z - 70) > 25, 'rune rock must remain outside the village radius');
    assert.ok(x >= 0 && x < 144 && z >= 0 && z < 144, 'rune rock must remain on tile 32');
  }
});

test('Dragonite is scattered around Cinderfall and all deposits are server-authoritative', () => {
  const dragonite = SPECIAL_ORE_SITES.find((site) => site.type === 'dragonite');
  assert.equal(dragonite.kind, 'cinderfall');
  assert.ok(dragonite.spots.length >= 5);
  assert.ok(new Set(dragonite.spots.map(([x, z]) => `${x},${z}`)).size === dragonite.spots.length);

  const nodes = createNodes();
  for (const ore of Object.values(SPECIAL_ORES)) {
    // The Copperhold Deep Mine has four of every ore of its own; count the open-world deposits.
    const deposits = nodes.filter((node) => node.kind === 'mine' && node.type === ore.id && !inCasDen(CAS_DENS.mine, node.x, node.z));
    assert.equal(deposits.length, SPECIAL_ORE_SITES.find((site) => site.type === ore.id).spots.length);
    for (const node of deposits) {
      assert.deepEqual(gatherYield(node), { skill: 'mining', id: ore.ore, amount: 1, xp: ore.xp });
    }
  }
  assert.equal(new Set(nodes.map((node) => node.id)).size, nodes.length, 'gathering node IDs must be unique');
});
