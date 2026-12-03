import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULT_PVP_RATING, RANK_FLOORS, RANK_LETTERS, rankIndex, rankLetter } from '../src/data/pvpRank.js';

test('hunter rank comes from the PvP rating alone', () => {
  assert.equal(rankLetter(DEFAULT_PVP_RATING), 'F');
  assert.equal(rankLetter(undefined), 'F');
  assert.equal(RANK_FLOORS.length, RANK_LETTERS.length);
  RANK_FLOORS.forEach((floor, i) => {
    assert.equal(rankIndex(floor), i);
    if (i) assert.equal(rankIndex(floor - 1), i - 1);
  });
  assert.equal(rankLetter(3000), 'S');
});

test('rank no longer feeds HP, spirit, skill damage or hunt rewards', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const cast = readFileSync(new URL('../src/systems/skillcast.js', import.meta.url), 'utf8');
  assert.doesNotMatch(main, /this\.rank\s*\*/);
  assert.doesNotMatch(main, /this\.rank\s*=\s*/);
  assert.doesNotMatch(cast, /rank\s*\*\s*0\.06/);
});
