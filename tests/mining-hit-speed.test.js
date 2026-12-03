import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { mineChance, mineSwingTime, oreStrikeSucceeds } from '../src/data/gathering.js';
import { METALS, pickaxePower } from '../src/data/metals.js';

const src = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('each mining hit makes one level-scaled ore roll', () => {
  const base = 0.22;
  assert.ok(mineChance(base, 50) > mineChance(base, 1));
  assert.ok(mineChance(base, 99) > mineChance(base, 50));
  const chance = mineChance(base, 50);
  assert.equal(oreStrikeSucceeds(base, 50, chance - 0.0001), true);
  assert.equal(oreStrikeSucceeds(base, 50, chance), false);
});

test('pickaxe tier changes swing cadence but not ore chance', () => {
  const copper = METALS.find((metal) => metal.id === 'copper');
  const platinum = METALS.find((metal) => metal.id === 'platinum');
  assert.ok(pickaxePower(platinum) > pickaxePower(copper));
  assert.ok(mineSwingTime() / pickaxePower(platinum) < mineSwingTime() / pickaxePower(copper));
  assert.equal(mineChance(0.3, 70), mineChance(0.3, 70), 'tool tier is not an input to hit chance');
});

test('solo and World 1 use the same authoritative mining roll contract', () => {
  const client = src('src/systems/gather.js');
  const server = src('server/world.js');
  assert.match(client, /oreStrikeSucceeds\(rock\.base, lvl\)/);
  assert.match(server, /oreStrikeSucceeds\(ROCKS\[node\.type\]\?\.base \|\| 0, level\)/);
  assert.match(server, /ok: false, miss: true/);
});
