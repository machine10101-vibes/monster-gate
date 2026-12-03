import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world/world.js';
import { kitFor } from '../src/world/enrich.js';

// The oasis camp tent was one model where a list of models was expected, so a rare detail roll placed a single
// loose part and the load failed ("{} is not iterable") on iPad, whose math rolled into that branch.
test('every biome detail kit hands placement whole models, never loose parts', () => {
  const w = Object.create(World.prototype);
  w.makeModels();
  for (const biome of ['meadow', 'forest', 'arctic', 'volcanic', 'oasis', 'jungle', 'strand', 'coast']) {
    const kit = kitFor(biome, w.models);
    const lists = Object.entries(kit).filter(([k]) => k !== 'camp');
    if (kit.camp) lists.push(['camp.tent', kit.camp.tent], ['camp.crates', kit.camp.crates]);
    for (const [k, list] of lists) {
      if (!list) continue;
      assert.ok(Array.isArray(list), `${biome}.${k} is a list`);
      for (const model of list) {
        assert.ok(Array.isArray(model), `${biome}.${k} holds whole models`);
        for (const part of model) assert.ok(part && part.geo, `${biome}.${k} model parts have geometry`);
      }
    }
  }
});
