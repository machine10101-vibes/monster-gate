import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BRACKET_RATING, bracketRating, dayKey, normalizePvpLog, pvpView, recordPvpKill, recordPvpResult, weekKey } from '../src/data/pvpLog.js';
import { characterTabList } from '../src/ui/charTabs.js';
import { blankState, sanitizeState } from '../server/persistence/schema.js';

const DAY = 86_400_000;
const MON = Date.UTC(2026, 11, 7, 12); // Monday 2026-12-07

test('weeks are ISO (Monday start, UTC) and days are UTC', () => {
  assert.equal(dayKey(MON), '2026-12-07');
  assert.equal(weekKey(MON), weekKey(MON + 6 * DAY - 13 * 3600_000), 'Sunday night is the same week');
  assert.notEqual(weekKey(MON), weekKey(MON - DAY), 'Sunday before is the previous week');
  assert.equal(weekKey(Date.UTC(2026, 0, 1)), '2026-W01');
  assert.equal(weekKey(Date.UTC(2027, 0, 1)), '2026-W53');
});

test('results and kills fill today, roll into yesterday, and reset weekly per bracket', () => {
  let log = recordPvpResult(null, '2v2', true, MON);
  log = recordPvpKill(log, MON);
  log = recordPvpResult(log, '2v2', false, MON);
  let v = pvpView(log, MON);
  assert.deepEqual(v.today, { kills: 1, wins: 1, losses: 1 });
  assert.deepEqual(v.yesterday, { kills: 0, wins: 0, losses: 0 });
  assert.deepEqual(v.brackets['2v2'], { rating: 1000, wins: 1, losses: 1, weekWins: 1, weekLosses: 1 });
  assert.deepEqual(v.brackets['1v1'], { rating: 1000, wins: 0, losses: 0, weekWins: 0, weekLosses: 0 });

  v = pvpView(log, MON + DAY);
  assert.deepEqual(v.today, { kills: 0, wins: 0, losses: 0 }, 'a new day starts at zero');
  assert.deepEqual(v.yesterday, { kills: 1, wins: 1, losses: 1 });
  log = recordPvpResult(log, '2v2', true, MON + DAY);
  v = pvpView(log, MON + DAY);
  assert.equal(v.today.wins, 1);
  assert.equal(v.yesterday.wins, 1, 'yesterday survives the first match of the new day');
  assert.equal(pvpView(log, MON + 3 * DAY).yesterday.wins, 0, 'stale days read as zero');

  const nextWeek = pvpView(log, MON + 7 * DAY).brackets['2v2'];
  assert.deepEqual(nextWeek, { rating: 1000, wins: 2, losses: 1, weekWins: 0, weekLosses: 0 }, 'this week resets, lifetime stays');
  log = recordPvpResult(log, '2v2', false, MON + 7 * DAY);
  assert.deepEqual(pvpView(log, MON + 7 * DAY).brackets['2v2'], { rating: 1000, wins: 2, losses: 2, weekWins: 0, weekLosses: 1 });
  assert.equal(log.kills, 1);
});

test('each bracket keeps its own rating, bounded like the hunter rating', () => {
  let log = recordPvpResult(null, '2v2', true, MON, 16);
  log = recordPvpResult(log, '3v3', false, MON, -12);
  assert.equal(bracketRating(log, '1v1'), BRACKET_RATING, 'an unplayed bracket starts at 1000');
  assert.equal(bracketRating(log, '2v2'), 1016);
  assert.equal(bracketRating(log, '3v3'), 988);
  assert.equal(pvpView(log, MON + 14 * DAY).brackets['2v2'].rating, 1016, 'the rating does not reset with the week');
  assert.equal(bracketRating(recordPvpResult(null, '1v1', true, MON, 99999), '1v1'), 3000);
  assert.equal(bracketRating({ brackets: { '1v1': { rating: -50 } } }, '1v1'), 100);
  assert.equal(bracketRating({ brackets: { '1v1': { rating: 'x' } } }, '1v1'), BRACKET_RATING);
});

test('saved records are bounded and cannot be forged through import', () => {
  const forged = normalizePvpLog({ kills: -4, day: 'nope', brackets: { '1v1': { wins: 1e9, week: 'x' }, '9v9': { wins: 3 } }, extra: 1 });
  assert.equal(forged.kills, 0);
  assert.equal(forged.day, '');
  assert.equal(forged.brackets['1v1'].wins, 100000);
  assert.equal(forged.brackets['1v1'].week, '');
  assert.equal(forged.brackets['9v9'], undefined);
  assert.equal(forged.extra, undefined);
  const base = blankState('Ann');
  const log = recordPvpResult(null, '3v3', true, MON);
  assert.deepEqual(sanitizeState({ ...base, pvp: { rating: 1200, wins: 1, losses: 0, log } }).pvp.log, log);
  assert.deepEqual(sanitizeState({ ...base, pvp: { rating: 1200, wins: 1, losses: 0, log } }, { importMode: true }).pvp.log, normalizePvpLog(null));
});

test('character screen tabs: Skills and PvP for all, Pet for rangers only, no Reputation', () => {
  const ids = (cls) => characterTabList({ progress: { classId: cls } }).map(([id]) => id);
  const labels = characterTabList({ progress: { classId: 'ranger' } }).map(([, l]) => l);
  assert.deepEqual(labels, ['Character', 'Inventory', 'Stats', 'Talent Tree', 'Skills', 'PvP', 'Pet']);
  assert.ok(!ids('warrior').includes('pet'));
  assert.ok(!ids(null).includes('pet'));
  assert.ok(ids('warrior').includes('pvp') && ids('warrior').includes('spellbook'));
  assert.ok(!labels.some((l) => /reputation/i.test(l)));
  const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
  assert.match(hud, /name === 'pvp'\)[\s\S]*?mountPvp\(body, game\)/);
  assert.match(hud, /name === 'pet'\)[\s\S]*?mountPet\(body, game\)/);
  const gear = readFileSync(new URL('../src/ui/gear.js', import.meta.url), 'utf8');
  assert.match(gear, /characterTabs\(game, 'gear'\)/);
});
