import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blankState, sanitizeState } from '../schema.js';
import { normalizeGauntlet } from '../../../src/data/gauntlet.js';
import { normalizeCup } from '../../../src/data/cup.js';
import { normalizeLessons } from '../../../src/data/lessons.js';
import { normalizeGroups } from '../../../src/data/finderRecord.js';
import { normalizePvpLog } from '../../../src/data/pvpLog.js';
import { normalizeFieldRecord } from '../../../src/data/battlefield.js';

test('Colosseum ratings are bounded and cannot be forged through save import', () => {
  const base = blankState('Ann');
  const stored = sanitizeState({ ...base, pvp: { rating: 99999, wins: 8, losses: 3 } });
  assert.deepEqual(stored.pvp, { rating: 3000, wins: 8, losses: 3, log: normalizePvpLog(null), field: normalizeFieldRecord(null), gauntlet: normalizeGauntlet(null), cup: normalizeCup(null), lessons: normalizeLessons(null), groups: normalizeGroups(null) });
  const imported = sanitizeState({ ...base, pvp: { rating: 3000, wins: 99, losses: 1, field: { marks: 5000, renown: [9000, 9000], feats: { master: 1 }, title: 'glasswarden' } } }, { importMode: true });
  // Nor can a record in Glassfall Vale (src/data/battlefield.js): marks, renown, feats or a title.
  assert.deepEqual(imported.pvp, { rating: 1000, wins: 0, losses: 0, log: normalizePvpLog(null), field: normalizeFieldRecord(null), gauntlet: normalizeGauntlet(null), cup: normalizeCup(null), lessons: normalizeLessons(null), groups: normalizeGroups(null) });
  const kept = sanitizeState({ ...base, pvp: { field: { marks: 12.7, renown: [450, -3], title: 'glasswarden' } } });
  // The Gauntlet's record is kept as earned, and an imported save brings none of its own.
  const ran = { week: '2026-W52', won: 6, ms: 200_000, tries: 3, top: 7, topMs: 250_000, clears: 0, cleared: '', title: 'sandtested' };
  assert.deepEqual(sanitizeState({ ...base, pvp: { gauntlet: ran } }).pvp.gauntlet, normalizeGauntlet(ran));
  assert.equal(normalizeGauntlet(ran).won, 6);
  assert.deepEqual(sanitizeState({ ...base, pvp: { gauntlet: ran } }, { importMode: true }).pvp.gauntlet, normalizeGauntlet(null));
  // Nor what they have cleared with a group (src/data/finderRecord.js).
  const cleared = { n: 4, dens: { budge: [3, 71_000, 74_000], sewers: [1, 0, 0] } };
  assert.deepEqual(sanitizeState({ ...base, pvp: { groups: cleared } }).pvp.groups, cleared);
  assert.deepEqual(sanitizeState({ ...base, pvp: { groups: cleared } }, { importMode: true }).pvp.groups, normalizeGroups(null));
  assert.deepEqual([kept.pvp.field.marks, kept.pvp.field.renown, kept.pvp.field.title], [12, [450, 0], null]);
});
