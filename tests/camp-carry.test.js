import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { campCarry } from '../src/world/camp.js';

test('the character-select hunters carry staffs, scythes and two-handed axes as they are carried in the world', () => {
  assert.equal(campCarry('axe'), 'axe');
  assert.equal(campCarry('yetikingaxe'), 'axe');
  assert.equal(campCarry('scythe'), 'scythe');
  assert.equal(campCarry('staff'), 'staff');
  for (const kind of ['pickaxe', 'blade', 'irononehammer', 'wand', 'bow']) assert.equal(campCarry(kind), null, kind);
  const camp = readFileSync(new URL('../src/world/camp.js', import.meta.url), 'utf8');
  // The same carry poses and grip points as the hunter in the world (src/entities/player.js).
  assert.match(camp, /carryAxe\(m, this\.carryRoll, sway, 1\)/);
  assert.match(camp, /carryScythe\(m, sway, 1\)/);
  assert.match(camp, /carryStaff\(m, this\.carryRoll, sway, 1\)/);
  assert.match(camp, /AXE_CARRY_GRIP/);
});
