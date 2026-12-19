import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { campCarry } from '../src/world/camp.js';

test('the character-select hunters carry staffs, scythes, two-handed axes and bows as they are carried in the world', () => {
  assert.equal(campCarry('axe'), 'axe');
  assert.equal(campCarry('yetikingaxe'), 'axe');
  assert.equal(campCarry('scythe'), 'scythe');
  assert.equal(campCarry('staff'), 'staff');
  for (const kind of ['bow', 'budgebow', 'budgeshortbow']) assert.equal(campCarry(kind), 'bow', kind);
  for (const kind of ['pickaxe', 'blade', 'irononehammer', 'wand']) assert.equal(campCarry(kind), null, kind);
  const camp = readFileSync(new URL('../src/world/camp.js', import.meta.url), 'utf8');
  // The same carry poses and grip points as the hunter in the world (src/entities/player.js).
  assert.match(camp, /carryAxe\(m, this\.carryRoll, sway, 1\)/);
  assert.match(camp, /carryScythe\(m, sway, 1\)/);
  assert.match(camp, /carryStaff\(m, this\.carryRoll, sway, 1\)/);
  assert.match(camp, /AXE_CARRY_GRIP/);
  // A bow hangs in the bow hand, string up and facing the ground, as Player.carryBowAtRest carries it.
  assert.match(camp, /carryBow\(m, bowCarryDip\(this\.limbY, this\.bowGripH\), sway, 1\)/);
});

test('menu pictures of a hunter (character sheet, inspect) carry a bow as in the world, not held out like a sword', () => {
  const catalog = readFileSync(new URL('../src/ui/catalog.js', import.meta.url), 'utf8');
  assert.match(catalog, /const bowHeld = spec\.held && weaponFamily\(\{ kind: 'melee' \}, spec\.held\) === 'bow';/);
  assert.match(catalog, /h\.armR\.rotation\.x = bowHeld \? 0 : -0\.85;/);
  assert.match(catalog, /if \(bowHeld\) \{\s*h\.root\.updateMatrixWorld\(true\);\s*carryBow\(h, BOW_CARRY_DIP, 0, 1\);/);
});
