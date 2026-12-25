import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blankState, sanitizeState } from '../schema.js';
import { normalizePvpLog } from '../../../src/data/pvpLog.js';
import { normalizeFieldRecord } from '../../../src/data/battlefield.js';

test('Colosseum ratings are bounded and cannot be forged through save import', () => {
  const base = blankState('Ann');
  const stored = sanitizeState({ ...base, pvp: { rating: 99999, wins: 8, losses: 3 } });
  assert.deepEqual(stored.pvp, { rating: 3000, wins: 8, losses: 3, log: normalizePvpLog(null), field: normalizeFieldRecord(null) });
  const imported = sanitizeState({ ...base, pvp: { rating: 3000, wins: 99, losses: 1, field: { marks: 5000, renown: [9000, 9000], feats: { master: 1 }, title: 'glasswarden' } } }, { importMode: true });
  // Nor can a record in Glassfall Vale (src/data/battlefield.js): marks, renown, feats or a title.
  assert.deepEqual(imported.pvp, { rating: 1000, wins: 0, losses: 0, log: normalizePvpLog(null), field: normalizeFieldRecord(null) });
  const kept = sanitizeState({ ...base, pvp: { field: { marks: 12.7, renown: [450, -3], title: 'glasswarden' } } });
  assert.deepEqual([kept.pvp.field.marks, kept.pvp.field.renown, kept.pvp.field.title], [12, [450, 0], null]);
});
