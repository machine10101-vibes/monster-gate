import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { haftSlide } from '../src/entities/hunterArms.js';
import { campCarry } from '../src/world/camp.js';

test('the character-select hunters carry staffs, scythes, two-handed axes, two-handed hammers and bows as they are carried in the world', () => {
  assert.equal(campCarry('axe'), 'axe');
  assert.equal(campCarry('yetikingaxe'), 'axe');
  for (const kind of ['hammer', 'ironhammer', 'holyhammer_twohand', 'urgothmaul', 'kharzulmaul']) assert.equal(campCarry(kind), 'hammer', kind);
  assert.equal(campCarry('scythe'), 'scythe');
  assert.equal(campCarry('staff'), 'staff');
  for (const kind of ['bow', 'budgebow', 'budgeshortbow']) assert.equal(campCarry(kind), 'bow', kind);
  for (const kind of ['pickaxe', 'blade', 'irononehammer', 'holyhammer', 'budgemaul', 'wand']) assert.equal(campCarry(kind), null, kind);
  const camp = readFileSync(new URL('../src/world/camp.js', import.meta.url), 'utf8');
  // The same carry poses and grip points as the hunter in the world (src/entities/player.js).
  assert.match(camp, /carryAxe\(m, this\.carryRoll, sway, 1\)/);
  assert.match(camp, /carryScythe\(m, sway, 1\)/);
  assert.match(camp, /carryStaff\(m, this\.carryRoll, sway, 1\)/);
  assert.match(camp, /haftSlide\(this\.carry, foot, tip\)/);
  // A bow hangs in the bow hand, string up and facing the ground, as Player.carryBowAtRest carries it.
  assert.match(camp, /carryBow\(m, bowCarryDip\(this\.limbY, this\.bowGripH\), sway, 1\)/);
});

test('menu pictures of a hunter (character sheet, inspect) carry a bow as in the world, not held out like a sword', () => {
  const catalog = readFileSync(new URL('../src/ui/catalog.js', import.meta.url), 'utf8');
  assert.match(catalog, /const bowHeld = spec\.held && weaponFamily\(\{ kind: 'melee' \}, spec\.held\) === 'bow';/);
  assert.match(catalog, /h\.armR\.rotation\.x = bowHeld \? 0 : -0\.85;/);
  assert.match(catalog, /if \(bowHeld\) \{\s*h\.root\.updateMatrixWorld\(true\);\s*carryBow\(h, BOW_CARRY_DIP, 0, 1\);/);
});

test('menu pictures of a hunter hold a two-handed axe or hammer by the middle of the haft', () => {
  const catalog = readFileSync(new URL('../src/ui/catalog.js', import.meta.url), 'utf8');
  assert.match(catalog, /weapon\.position\.z = haftSlide\(haft, box\.min\.z, box\.max\.z\);/);
  assert.match(catalog, /if \(haft\) \{\s*h\.root\.updateMatrixWorld\(true\);\s*carryAxe\(h, haftRoll, 0, 1\);/);
  // The slide puts the fist about halfway along, whatever the haft's length.
  for (const [foot, tip] of [[-0.09, 1.1], [-0.36, 1.67]]) {
    const held = (kind) => (-haftSlide(kind, foot, tip) - foot) / (tip - foot);
    assert.ok(held('hammer') > 0.35 && held('hammer') < 0.5);
    assert.ok(held('axe') > 0.4 && held('axe') < 0.5);
  }
});
