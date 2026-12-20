import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { skillPointsEarned, nextPointLevel } from '../src/data/talents.js';
import { sanitizeState } from '../server/persistence/schema.js';
import { xpForLevel } from '../src/data/gathering.js';
import { COMBAT_STATS } from '../src/data/combatStats.js';
import { pointsLine } from '../src/ui/skilltree.js';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const spentOf = (state) => Object.values(state.skills.attrs).reduce((n, v) => n + v, 0);
const learned = { v: 2, classId: 'warrior', learned: {}, trained: {}, attrs: { vitality: 3, might: 3 }, weapons: {} };

test('kills no longer grant talent points: 500 kills at Hunter level 1 still earn only the 2 starting points', () => {
  const state = sanitizeState({ name: 'Tester', skills: learned, kills: { goblin: 500 }, xp: {} });
  assert.equal(spentOf(state), 2);
});

test('World 1 keeps talents a hunter paid for with Hunter levels', () => {
  const xp = Object.fromEntries(COMBAT_STATS.map((id) => [id, xpForLevel(2, id)]));
  // Every combat stat at 2 is 5 stat levels gained: Hunter level 2, 3 points.
  const state = sanitizeState({ name: 'Tester', skills: learned, kills: {}, xp });
  assert.equal(spentOf(state), 3);
});

test('a Hunter level 41 hunter can fill a whole 42-point tree', () => {
  assert.ok(skillPointsEarned('paladin', 41) >= 42);
  assert.equal(nextPointLevel(41), 42);
});

test('the Talent Tree names Hunter levels, not kills', () => {
  const pr = { hunterLevel: 4, skillPoints: () => ({ earned: 5, spent: 2, left: 3 }) };
  const line = pointsLine(pr);
  assert.match(line, /3 points ready/);
  assert.match(line, /2 starting \+ 3 from Hunter levels/);
  assert.match(line, /next point at Hunter level 5/);
  assert.doesNotMatch(line, /kill/);
  const tree = src('src/ui/skilltree.js');
  assert.doesNotMatch(tree, /monsters slain/);
  assert.match(src('src/systems/gather.js'), /Talent point earned\. Press K\./);
  assert.doesNotMatch(src('src/main.js'), /Skill point earned/);
});
