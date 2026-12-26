import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode } from '../protocol.js';
import { createPvpRuntime } from '../pvp.js';
import { ARENAS, ARENA_CENTRE as C } from '../../src/data/arenas.js';
import { BATTLES_KEPT, normalizePvpLog, recordPvpBattle } from '../../src/data/pvpLog.js';
import { openPersistence } from '../store.js';
import { hello, once, open, startWorld } from './lib/helpers.js';
import { land } from './lib/strikes.js';

/** Getting a fight, and what is kept of it: challenges, calls to arms, going again, the last battles and the standings. */
function hall({ names = ['ann', 'bea', 'cal'], parties = [], rows = [], blocked = [] } = {}) {
  const w = { t: 100_000, frames: [], saved: [], rows, reads: 0 };
  w.parties = parties.map((ids) => ({ leader: ids[0], members: ids.map((id) => ({ id })) }));
  w.world = {
    now: () => w.t,
    players: new Map(),
    dirty: new Set(),
    social: {
      parties: { partyOf: (id) => w.parties.find((p) => p.members.some((m) => m.id === id)) || null }, onZone() {},
      unwelcome: (target, actor) => blocked.includes(`${target}>${actor}`),
    },
    _send: (ws, type, data) => w.frames.push({ to: ws, type, ...data }),
    sendSnapshot() {}, persistPose() {},
    persist: {
      saveCharacter: async (id, row) => { w.saved.push({ id, ...row }); },
      pvpStandings: async () => { w.reads++; if (w.rows instanceof Error) throw w.rows; return w.rows; },
    },
  };
  for (const id of names) w.world.players.set(id, { id, ws: id, name: id[0].toUpperCase() + id.slice(1), authed: true, userId: `u-${id}`, zone: 'Oakhollow', x: 60, y: 3, z: 90, yaw: 0, hp: 50, maxHp: 50, pvpRating: 1000, pvpWins: 0, pvpLosses: 0 });
  w.pvp = createPvpRuntime(w.world, { random: () => 0, arenaRandom: () => 0.1, countdownMs: 0, levelOf: () => 20 });
  w.p = (id) => w.world.players.get(id);
  w.got = (id, type) => w.frames.filter((f) => f.to === id && f.type === type);
  w.last = (id, type) => w.got(id, type).at(-1);
  w.accept = (...ids) => { for (const id of ids) w.pvp.confirm(w.p(id), w.last(id, 'pvp_match_found').proposal_id, true); };
  w.fell = (a, b) => {
    Object.assign(w.p(a), { x: C.x + 1, z: C.z + 14 });
    Object.assign(w.p(b), { x: C.x - 1, z: C.z + 14, hp: 1 });
    w.t += 1000;
    return land(w, w.p(a), b);
  };
  w.duel = (a, b) => {
    w.pvp.calls.challenge(w.p(a), b);
    return w.pvp.calls.answer(w.p(b), w.last(b, 'pvp_challenged').id, true);
  };
  return w;
}
const refused = (code, words) => (err) => err.code === code && words.test(err.message);

test('a hunter challenges another, who fights them at once and for no points', async () => {
  const w = hall();
  w.pvp.calls.challenge(w.p('ann'), 'bea');
  assert.equal(w.last('ann', 'pvp_challenge').status, 'sent');
  const asked = w.last('bea', 'pvp_challenged');
  assert.deepEqual([asked.status, asked.from.name, asked.from.rating, asked.expires_in], ['open', 'Ann', 1000, 30_000]);
  assert.throws(() => w.pvp.calls.answer(w.p('cal'), asked.id, true), refused('pvp_challenge', /over/), 'only the one who was asked');
  w.pvp.calls.answer(w.p('bea'), asked.id, true);
  for (const id of ['ann', 'bea']) assert.equal(w.last(id, 'pvp_match_start').friendly, true);
  w.fell('ann', 'bea');
  const result = w.last('bea', 'pvp_result');
  assert.equal(result.friendly, true);
  assert.deepEqual(result.fighters.map((f) => f.points - f.points_before), [0, 0]);
  assert.deepEqual([w.p('ann').pvpRating, w.p('ann').pvpWins, w.p('bea').pvpRating, w.p('bea').pvpLosses], [1000, 0, 1000, 0]);
  assert.equal(w.p('ann').pvpLog.kills, 0, 'a duel for fun is not counted as an arena kill');
  assert.equal(w.p('ann').pvpLog.brackets['1v1'].wins, 0);
  const kept = w.p('ann').pvpLog.recent[0];
  assert.deepEqual([kept.friendly, kept.won, kept.foes, kept.points, kept.kills], [true, true, ['Bea'], 0, 1]);
});

test('a challenge can be turned down, withdrawn, left to run out and answered by one back', async () => {
  const w = hall();
  w.pvp.calls.challenge(w.p('ann'), 'bea');
  w.pvp.calls.answer(w.p('bea'), w.last('bea', 'pvp_challenged').id, false);
  assert.deepEqual([w.last('ann', 'pvp_challenge').status, w.last('ann', 'pvp_challenge').message], ['declined', 'Bea said not now.']);
  w.t += 5000;
  assert.throws(() => w.pvp.calls.challenge(w.p('ann'), 'bea'), refused('pvp_challenge', /not now/), 'and is not asked again at once');
  w.t += 60_000;
  w.pvp.tick();
  w.pvp.calls.challenge(w.p('ann'), 'bea');
  assert.throws(() => w.pvp.calls.challenge(w.p('cal'), 'bea'), refused('pvp_challenge', /already has/));
  w.pvp.calls.withdraw(w.p('ann'));
  assert.equal(w.last('bea', 'pvp_challenged').status, 'gone');
  w.t += 3000;
  w.pvp.calls.challenge(w.p('ann'), 'bea');
  w.t += 30_000;
  w.pvp.tick();
  assert.equal(w.last('ann', 'pvp_challenge').status, 'expired');
  assert.equal(w.pvp.calls.challenges.size, 0);
  w.pvp.calls.challenge(w.p('ann'), 'bea');
  w.t += 3000;
  w.pvp.calls.challenge(w.p('bea'), 'ann');
  assert.equal(w.pvp.matches.size, 1, 'two hunters who challenge each other are fighting');
});

test('nobody is challenged who cannot or will not fight', async () => {
  const w = hall({ blocked: ['u-cal>u-ann'] });
  assert.throws(() => w.pvp.calls.challenge(w.p('ann'), 'ann'), refused('pvp_challenge', /yourself/));
  assert.throws(() => w.pvp.calls.challenge(w.p('ann'), 'nobody'), refused('pvp_challenge', /not online/));
  assert.throws(() => w.pvp.calls.challenge(w.p('ann'), 'cal'), refused('pvp_challenge', /not taking challenges/), 'a hunter who blocked them does not hear of it, nor is it said why');
  w.t += 3000;
  w.pvp.calls.prefs(w.p('bea'), { duels: false });
  assert.throws(() => w.pvp.calls.challenge(w.p('ann'), 'bea'), refused('pvp_challenge', /not taking challenges/));
  w.pvp.calls.prefs(w.p('bea'), {});
  w.p('bea').riftRunId = 'r1';
  w.t += 3000;
  assert.throws(() => w.pvp.calls.challenge(w.p('ann'), 'bea'), refused('pvp_challenge', /in the middle/));
  w.p('bea').riftRunId = null;
  assert.throws(() => w.pvp.calls.challenge(w.p('ann'), 'bea'), refused('pvp_challenge', /Wait a moment/));
  w.t += 3000;
  w.pvp.calls.challenge(w.p('ann'), 'bea');
  w.world.players.get('ann').gone = true;
  assert.throws(() => w.pvp.calls.answer(w.p('bea'), w.last('bea', 'pvp_challenged').id, true), refused('pvp_challenge', /no longer online/));
});

test('a duel takes both off the lists they were waiting on, but never a party with them', async () => {
  const w = hall({ names: ['ann', 'bea', 'cal', 'dan'], parties: [['cal', 'dan']] });
  w.pvp.enqueue(w.p('bea'), '1v1');
  w.duel('ann', 'bea');
  assert.equal(w.pvp.queues.get('1v1').length, 0);
  assert.equal(w.pvp.matches.size, 1);
  w.pvp.enqueue(w.p('cal'), '3v3');
  w.p('ann').pvpMatchId = null;
  w.p('ann').zone = 'Oakhollow';
  w.t += 3000;
  assert.throws(() => w.pvp.calls.challenge(w.p('ann'), 'dan'), refused('pvp_challenge', /signed up with their party/));
});

test('hunters who are free hear that somebody is waiting, without a name, and not too often', () => {
  const w = hall({ names: ['ann', 'bea', 'cal', 'dan', 'eve'] });
  w.pvp.calls.prefs(w.p('cal'), { calls: false });
  w.p('dan').riftRunId = 'r1';
  // One who waits for hunters, however long it takes: with champions in the empty places nobody waits as long as this.
  w.pvp.calls.prefs(w.p('ann'), { fill: false });
  w.pvp.enqueue(w.p('ann'), '2v2');
  assert.deepEqual(['ann', 'bea', 'cal', 'dan', 'eve'].map((id) => w.got(id, 'pvp_call').length), [0, 1, 0, 0, 1]);
  const { to, type, ...call } = w.last('bea', 'pvp_call');
  assert.deepEqual(call, { mode: '2v2', waiting: 1, needed: 3 }, `${to} ${type}`);
  // Off the list and on again in a moment is not called out twice, and is once the time has passed.
  w.pvp.cancel(w.p('ann'));
  w.t += 5000;
  w.pvp.enqueue(w.p('ann'), '2v2');
  assert.equal(w.got('bea', 'pvp_call').length, 1);
  w.t += 41_000;
  w.pvp.tick();
  assert.equal(w.got('bea', 'pvp_call').length, 2);
  w.t += 60_000;
  w.pvp.tick();
  assert.equal(w.got('bea', 'pvp_call').length, 2);
  w.t += 120_000;
  w.pvp.tick();
  assert.equal(w.got('bea', 'pvp_call').length, 3, 'and now and then while they still wait');
  // A match that is made at once is no call to anybody.
  w.pvp.cancel(w.p('ann'));
  w.t += 400_000;
  w.pvp.enqueue(w.p('ann'), '1v1');
  w.pvp.enqueue(w.p('bea'), '1v1');
  const n = w.got('eve', 'pvp_call').length;
  w.t += 60_000;
  w.pvp.tick();
  assert.equal(w.got('eve', 'pvp_call').length, n);
});

test('from the results a hunter goes straight back on the list, and a leader takes the party', () => {
  const w = hall({ names: ['ann', 'bea', 'cal', 'dan'], parties: [['ann', 'bea']] });
  w.pvp.enqueue(w.p('ann'), '2v2');
  w.pvp.enqueue(w.p('cal'), '2v2');
  w.pvp.enqueue(w.p('dan'), '2v2');
  w.accept('ann', 'bea', 'cal', 'dan');
  assert.throws(() => w.pvp.again(w.p('ann')), refused('pvp_state', /Finish this battle/));
  w.fell('ann', 'cal');
  w.fell('ann', 'dan');
  assert.throws(() => w.pvp.again(w.p('bea')), refused('pvp_team', /leader/));
  assert.ok(w.p('bea').pvpMatchId, 'and is still there');
  w.pvp.again(w.p('ann'));
  assert.deepEqual(['ann', 'bea', 'cal', 'dan'].map((id) => [w.p(id).pvpQueued ?? null, !!w.p(id).pvpMatchId]), [['2v2', false], ['2v2', false], [null, true], [null, true]]);
  assert.equal(w.p('ann').zone, 'Oakhollow');
  w.pvp.again(w.p('cal'));
  w.pvp.again(w.p('dan'));
  assert.equal(w.last('dan', 'pvp_match_found').mode, '2v2');
});

test('after a duel the same two go again once both have asked, and hear when the other has gone', async () => {
  const w = hall();
  w.duel('ann', 'bea');
  const first = w.last('ann', 'pvp_match_start').match_id;
  w.fell('ann', 'bea');
  w.pvp.again(w.p('bea'));
  assert.deepEqual(w.last('ann', 'pvp_again').ids, ['bea']);
  w.pvp.again(w.p('ann'));
  const second = w.last('ann', 'pvp_match_start');
  assert.notEqual(second.match_id, first);
  assert.equal(second.friendly, true);
  assert.equal(w.got('ann', 'pvp_again').some((f) => f.gone), false);
  assert.equal(w.p('bea').hp, 50);
  w.fell('bea', 'ann');
  w.pvp.leave(w.p('bea'));
  assert.equal(w.last('ann', 'pvp_again').gone, true);
  assert.throws(() => w.pvp.again(w.p('ann')), refused('pvp_challenge', /gone home/));
  w.pvp.leave(w.p('ann'));
  assert.deepEqual([w.p('ann').x, w.p('ann').z, w.p('ann').zone, w.pvp.matches.size], [60, 90, 'Oakhollow', 0], 'home is where they were before the first duel');
});

test('the last battles are kept with the record, newest first, and nothing else gets in', () => {
  const w = hall();
  w.pvp.enqueue(w.p('ann'), '1v1');
  w.pvp.enqueue(w.p('bea'), '1v1');
  w.accept('ann', 'bea');
  w.fell('ann', 'bea');
  const row = w.p('bea').pvpLog.recent[0];
  assert.deepEqual([row.mode, row.arena, row.won, row.points, row.foes, row.mates], ['1v1', ARENAS[0].id, false, -16, ['Ann'], []]);
  assert.equal(w.saved.find((s) => s.id === 'u-bea').pvp.log.recent[0].points, -16);
  let log = null;
  for (let i = 1; i <= BATTLES_KEPT + 4; i++) log = recordPvpBattle(log, { at: i, mode: '1v1', foes: ['<b>Bad</b>\n', null], won: 1, points: 9999 });
  assert.equal(log.recent.length, BATTLES_KEPT);
  assert.equal(log.recent[0].at, BATTLES_KEPT + 4);
  assert.deepEqual([log.recent[0].foes, log.recent[0].won, log.recent[0].points], [['bBad/b'], false, 200]);
  assert.deepEqual(normalizePvpLog({ recent: ['x', { at: 1, mode: '9v9' }, { mode: '1v1' }] }).recent, []);
  assert.deepEqual(normalizePvpLog(null).recent, [], 'a record from before this has none, and is otherwise as it was');
});

test('the standings rank everyone who has fought, by all points or by bracket, with whoever is here as they stand now', async () => {
  const bracket = (rating, wins, losses) => ({ brackets: { '1v1': { rating, wins, losses } } });
  const rows = [
    { key: 'u-ann', name: 'Ann', cls: 'mage', pvp: { rating: 1010, wins: 1, losses: 0, log: bracket(1010, 1, 0) } },
    { key: 'u-zed', name: 'Zed', cls: 'rogue', pvp: { rating: 1300, wins: 9, losses: 2, log: bracket(900, 0, 2) } },
  ];
  const w = hall({ rows });
  Object.assign(w.p('ann'), { pvpRating: 1500, pvpWins: 8, pvpLosses: 1, classId: 'mage', pvpLog: normalizePvpLog(bracket(1200, 3, 0)) });
  await w.pvp.standings(w.p('ann'), 'all');
  const all = w.last('ann', 'pvp_standings');
  assert.deepEqual(all.rows, [
    { place: 1, name: 'Ann', cls: 'mage', online: true, points: 1500, wins: 8, losses: 1, me: true },
    { place: 2, name: 'Zed', cls: 'rogue', online: false, points: 1300, wins: 9, losses: 2 },
  ], 'nobody\'s saved key is sent, and those who never fought are not listed');
  assert.deepEqual([all.total, all.you.place], [2, 1]);
  await w.pvp.standings(w.p('bea'), '1v1');
  const duels = w.last('bea', 'pvp_standings');
  assert.deepEqual(duels.rows.map((r) => [r.name, r.points, r.wins]), [['Ann', 1200, 3], ['Zed', 900, 0]]);
  assert.equal(duels.you, null);
  assert.equal(w.reads, 1, 'read once a minute at most');
  w.t += 61_000;
  w.rows = new Error('down');
  const warn = console.warn;
  console.warn = () => {};
  await w.pvp.standings(w.p('bea'), 'nonsense');
  console.warn = warn;
  assert.deepEqual([w.last('bea', 'pvp_standings').board, w.last('bea', 'pvp_standings').rows.length], ['all', 2], 'and what was read last still stands when it cannot be');
});

test('the store lists only hunters who have fought, best first', async () => {
  const store = await openPersistence({ memory: true });
  const ids = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333'];
  for (const [i, name] of ['Ann', 'Bea', 'Cal'].entries()) await store.createCharacter(ids[i], name);
  await store.saveCharacter(ids[0], { pvp: { rating: 1016, wins: 1, losses: 0 } }, { immediate: true });
  await store.saveCharacter(ids[1], { pvp: { rating: 1200, wins: 4, losses: 1 } }, { immediate: true });
  assert.deepEqual((await store.pvpStandings()).map((r) => [r.name, r.pvp.rating]), [['Bea', 1200], ['Ann', 1016]]);
  await store.close();
});

test('over the wire: a challenge by name, one the other has shut out, and the standings', async (t) => {
  const { url, world, close } = await startWorld({ monsters: [], pvpCountdownMs: 0 });
  t.after(close);
  const [a, b] = [await open(url), await open(url)];
  t.after(() => { a.close(); b.close(); });
  const ann = await hello(a, 'ann', { name: 'Ann' });
  const bea = await hello(b, 'bea', { name: 'Bea' });
  assert.equal(ann.pvp_duels, true, 'the page is told that this World 1 holds duels');
  const [sa, sb] = [world.players.get(ann.you.id), world.players.get(bea.you.id)];
  world.social.blocked.set(sb.userId, new Set([sa.userId]));
  const no = once(a, 'error');
  a.send(encode('pvp_challenge', { target_id: 'bea' }));
  assert.match((await no).message, /not taking challenges/);
  world.social.blocked.clear();
  sa.pvpChallengeAt = undefined;
  const asked = once(b, 'pvp_challenged');
  a.send(encode('pvp_challenge', { target_id: 'bea' }));
  const begins = [a, b].map((ws) => once(ws, 'pvp_match_start'));
  b.send(encode('pvp_challenge_answer', { id: (await asked).id, accept: true }));
  for (const m of await Promise.all(begins)) assert.equal(m.friendly, true);
  const table = once(a, 'pvp_standings');
  a.send(encode('pvp_standings', { board: '1v1' }));
  assert.deepEqual([(await table).board, (await table).rows], ['1v1', []]);
});
