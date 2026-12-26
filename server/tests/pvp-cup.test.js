import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode } from '../protocol.js';
import { createPvpRuntime } from '../pvp.js';
import { createStandings } from '../pvpStandings.js';
import { ARENA_CENTRE as C } from '../../src/data/arenas.js';
import { CUP_CALL_MS, CUP_EVERY_MS, CUP_MOST, CUP_REST_MS, CUP_TELL_MS, CUP_WAIT_MS, advance, cupAfter, cupFoe, cupSize, emptyRounds, normalizeCup, placeOrder, roundName, roundsOf } from '../../src/data/cup.js';
import { EVEN_HEALTH } from '../../src/data/evenFooting.js';
import { titleEarned } from '../../src/data/pvpTitles.js';
import { hello, once, open, startWorld } from './lib/helpers.js';
import { land } from './lib/strikes.js';

const HOUR = Date.UTC(2026, 11, 25, 12);
const dice = (seed = 7) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

/** The Colosseum with `names` in the world, ten minutes past the hour. */
function hall({ names = ['ann'], levels = {}, countdownMs = 0, cup } = {}) {
  const w = { t: HOUR + 10 * 60_000, frames: [], saved: [] };
  const roll = dice();
  w.world = {
    now: () => w.t, players: new Map(), dirty: new Set(), social: { parties: { partyOf: () => null }, onZone() {}, unwelcome: () => false },
    _send: (ws, type, data) => w.frames.push({ to: ws, type, t: w.t, ...structuredClone(data) }), sendSnapshot() {}, persistPose() {},
    persist: { saveCharacter: async (key, patch) => { w.saved.push({ key, ...structuredClone(patch) }); }, pvpStandings: async () => [] },
  };
  w.join = (id) => w.world.players.set(id, {
    id, ws: id, name: id[0].toUpperCase() + id.slice(1), authed: true, userId: `u-${id}`, charId: `c-${id}`, zone: 'Oakhollow', x: 60, y: 3, z: 90, yaw: 0, hp: 150, maxHp: 200, classId: 'warrior', skillsLearned: {},
    pvpRating: 1000, pvpWins: 0, pvpLosses: 0, level: levels[id] || 20,
  }).get(id);
  names.forEach(w.join);
  w.pvp = createPvpRuntime(w.world, { random: () => (w.sure ? 0 : roll()), countdownMs, levelOf: (p) => p.level, cup });
  w.cup = w.pvp.cup;
  w.p = (id = 'ann') => w.world.players.get(id);
  w.got = (type, to = 'ann') => w.frames.filter((f) => f.to === to && f.type === type);
  w.last = (type, to = 'ann') => w.got(type, to).at(-1);
  w.to = (at) => { w.t = at; w.pvp.tick(); };
  w.match = (id = 'ann') => w.pvp.matches.get(w.p(id).pvpMatchId);
  /** Everybody named signs up, is called, answers, and the bracket is drawn. */
  w.begin = (...ids) => {
    for (const id of ids) w.cup.ask(w.p(id), 'enter');
    w.to(w.cup.beginsAt - (cup?.callMs ?? CUP_CALL_MS));
    for (const id of ids) w.cup.ask(w.p(id), 'ready');
    w.to(w.cup.beginsAt);
    w.pvp.tick();
  };
  /** A hunter's match is over at one sure blow, theirs or their opponent's. */
  w.settle = (id, won) => {
    const match = w.match(id);
    w.t += 5000;
    const other = match.players.find((p) => p !== id);
    const foe = w.pvp.champions.get(other) || w.p(other);
    const [by, to] = won ? [w.p(id), foe] : [foe, w.p(id)];
    Object.assign(by, { x: C.x + 1, z: C.z + 14, y: to.y });
    Object.assign(to, { x: C.x - 1, z: C.z + 14, hp: 1, pvpInvulnUntil: 0 });
    w.sure = true;
    land(w, by, to.id);
    w.sure = false;
  };
  w.rest = (ms = CUP_REST_MS) => { for (let left = ms + 100; left > 0; left -= 500) w.to(w.t + 500); };
  return w;
}
const refused = (code, words) => (err) => err.code === code && words.test(err.message);

test('a Cup begins on the hour and at half past, and a bracket spreads its hunters', () => {
  assert.equal(cupAfter(HOUR), HOUR + CUP_EVERY_MS);
  assert.equal(cupAfter(HOUR - 1), HOUR);
  assert.equal(new Date(cupAfter(HOUR + 1)).getUTCMinutes(), 30);
  assert.deepEqual([1, 8, 9, 16].map(cupSize), [8, 8, 16, 16]);
  for (const size of [8, 16]) {
    const order = placeOrder(size);
    assert.deepEqual([...order].sort((a, b) => a - b), Array.from({ length: size }, (_, i) => i));
    assert.notEqual(order[0] < size / 2, order[1] < size / 2, 'the first two can only meet in the final');
    const quarters = new Set(order.slice(0, 4).map((at) => Math.floor(at / (size / 4))));
    assert.equal(quarters.size, 4, 'four of them are in four quarters');
  }
  assert.deepEqual([0, 1, 2].map((r) => roundName(8, r)), ['Quarter-final', 'Semi-final', 'Final']);
  assert.equal(roundName(16, 0), 'First round');
  assert.deepEqual([0, 1, 2].map((r) => cupFoe(8, r).skill), ['easy', 'even', 'hard']);
  const rounds = emptyRounds(8);
  assert.equal(roundsOf(8), rounds.length);
  assert.equal(advance(rounds, 0, 1, 3), rounds[1][0]);
  assert.deepEqual([rounds[1][0].a, rounds[1][0].b], [undefined, 3]);
  assert.equal(advance(rounds, 2, 0, 3), null);
});

test('one hunter is enough: they are called, answer, and fight their way past three champions to the Cup', () => {
  const w = hall();
  w.cup.ask(w.p(), 'enter');
  assert.equal(w.last('pvp_cup').in, true);
  assert.equal(w.last('pvp_cup').begins_in, 20 * 60_000);
  assert.throws(() => w.cup.ask(w.p(), 'ready'), refused('pvp_cup', /not called/));
  w.to(HOUR + CUP_EVERY_MS - CUP_CALL_MS);
  assert.equal(w.last('pvp_cup').call_ms, CUP_CALL_MS);
  w.cup.ask(w.p(), 'ready');
  assert.equal(w.last('pvp_cup').call_ms, undefined, 'they have answered');
  w.to(HOUR + CUP_EVERY_MS);
  w.pvp.tick();
  const names = [];
  for (const [i, [round, skill]] of [['Quarter-final', 'easy'], ['Semi-final', 'even'], ['Final', 'hard']].entries()) {
    const start = w.last('pvp_match_start');
    assert.deepEqual(start.cup, { round, final: round === 'Final', n: i + 1, of: 3 });
    assert.deepEqual([start.even, start.practice, start.max_hp], [true, skill, EVEN_HEALTH]);
    if (round === 'Final') assert.equal(start.arena, 'grand');
    names.push(start.fighters.find((f) => f.champion).name);
    assert.throws(() => w.pvp.enqueue(w.p(), '1v1'), refused('pvp_state', /already/));
    w.settle('ann', true);
    assert.throws(() => w.pvp.again(w.p()), refused('pvp_state', /goes on by itself/));
    if (round !== 'Final') w.rest();
  }
  assert.equal(new Set(names).size, 3, 'three different champions');
  assert.deepEqual(w.p().pvpCup, { played: 1, rounds: 3, finals: 1, won: 1 });
  assert.deepEqual(w.last('pvp_cup_won'), { ...w.last('pvp_cup_won'), name: 'Ann', you: true, hunters: 1 });
  assert.ok(w.got('pvp_cup').some((f) => f.titles?.includes('cupbearer')));
  assert.deepEqual(w.saved.at(-1), { key: 'c-ann', pvp: { cup: { played: 1, rounds: 3, finals: 1, won: 1 } } }, 'only the Cup\'s own record is written');
  assert.deepEqual([w.p().pvpRating, w.p().pvpWins], [1000, 0], 'no Combat Points and no record move');
  w.pvp.leave(w.p());
  assert.deepEqual([w.p().hp, w.p().maxHp, w.p().zone], [150, 200, 'Oakhollow']);
  w.rest(91_000);
  assert.equal(w.cup.on, null);
  assert.equal(w.last('pvp_cup').last.name, 'Ann');
});

test('two hunters meet in the final, whatever their levels, and whoever watched the semi-final sees it', () => {
  const w = hall({ names: ['ann', 'bea', 'cal'], levels: { ann: 21, bea: 77 } });
  w.begin('ann', 'bea');
  assert.notEqual(w.match('ann').id, w.match('bea').id);
  w.settle('ann', true);
  w.settle('bea', true);
  w.rest();
  w.pvp.watch.watch(w.p('cal'), { id: w.p('ann').pvpMatchId });
  w.settle('ann', true);
  w.settle('bea', true);
  w.rest();
  const final = w.match('ann');
  assert.equal(final, w.match('bea'));
  assert.deepEqual([final.cup.final, final.even.cap, final.practice], [true, 21, null]);
  assert.equal(w.p('cal').pvpMatchId, final.id, 'the crowd comes along');
  assert.equal(w.pvp.watch.list(w.p('cal')).length, 1);
  w.settle('bea', true);
  assert.deepEqual([w.p('ann').pvpCup, w.p('bea').pvpCup], [{ played: 1, rounds: 2, finals: 1, won: 0 }, { played: 1, rounds: 3, finals: 1, won: 1 }]);
  assert.equal(w.last('pvp_cup_won', 'cal').name, 'Bea', 'everybody hears who won');
  assert.equal(w.p('bea').pvpRating, 1000);
});

test('whoever does not answer the call is left out of it, and hears why', () => {
  const w = hall({ names: ['ann', 'bea'] });
  for (const id of ['ann', 'bea']) w.cup.ask(w.p(id), 'enter');
  w.to(HOUR + CUP_EVERY_MS - CUP_CALL_MS);
  w.cup.ask(w.p('ann'), 'ready');
  w.to(HOUR + CUP_EVERY_MS);
  assert.equal(w.got('pvp_cup', 'bea').filter((f) => f.missed).length, 1);
  assert.equal(w.cup.on.hunters, 1);
  assert.equal(w.p('bea').pvpCup, undefined, 'it does not count as one they fought in');
  const quiet = hall();
  quiet.cup.ask(quiet.p(), 'enter');
  quiet.to(HOUR + CUP_EVERY_MS - CUP_CALL_MS);
  quiet.to(HOUR + CUP_EVERY_MS);
  assert.equal(quiet.cup.on, null, 'and with nobody there, none is held');
});

test('signing up as it is being called is an answer too, and a name can be taken off again', () => {
  const w = hall({ names: ['ann', 'bea'] });
  w.cup.ask(w.p('ann'), 'enter');
  w.to(HOUR + CUP_EVERY_MS - 10_000);
  w.cup.ask(w.p('bea'), 'enter');
  w.cup.ask(w.p('ann'), 'leave');
  assert.equal(w.last('pvp_cup', 'ann').in, false);
  w.to(HOUR + CUP_EVERY_MS);
  assert.deepEqual(w.cup.on.places.filter((x) => x.id).map((x) => x.id), ['bea']);
});

test('the Colosseum\'s level holds here too, and no more than sixteen are let in', () => {
  const w = hall({ names: ['kid', ...Array.from({ length: CUP_MOST + 1 }, (_, i) => `h${i}`)], levels: { kid: 19 } });
  assert.throws(() => w.cup.ask(w.p('kid'), 'enter'), refused('pvp_level', /level 20/));
  for (let i = 0; i < CUP_MOST; i++) w.cup.ask(w.p(`h${i}`), 'enter');
  assert.throws(() => w.cup.ask(w.p(`h${CUP_MOST}`), 'enter'), refused('pvp_cup', /places are taken/));
  assert.throws(() => w.cup.ask({ ...w.p('kid'), guest: true }, 'enter'), refused('auth', /Sign in/));
});

test('sixteen hunters fight four rounds, and only one is left', () => {
  const ids = Array.from({ length: 16 }, (_, i) => `h${i}`);
  const w = hall({ names: ids });
  w.begin(...ids);
  assert.equal(w.pvp.matches.size, 8);
  for (let r = 0; r < 4; r++) {
    for (const m of [...w.pvp.matches.values()]) if (m.winner === undefined) w.settle(m.players[0], true);
    w.rest();
  }
  assert.ok(w.cup.on.done);
  assert.equal(ids.filter((id) => w.p(id).pvpCup.won === 1).length, 1);
  assert.equal(ids.filter((id) => w.p(id).pvpCup.finals === 1).length, 2);
});

test('from the results of their own match a hunter may go and see the other, and is fetched when theirs begins', () => {
  const w = hall({ names: ['ann', 'bea'] });
  w.begin('ann', 'bea');
  assert.throws(() => w.pvp.watch.watch(w.p('ann'), { id: w.match('bea').id }), refused('pvp_state', /Finish/), 'not out of a match that is still open');
  w.settle('ann', true);
  w.t += 3000;
  w.pvp.watch.watch(w.p('ann'), { id: w.match('bea').id });
  assert.equal(w.match('ann'), w.match('bea'));
  assert.equal(w.p('ann').pvpWatching, true);
  assert.equal(w.p('ann').maxHp, 200, 'in the stands with their own health');
  assert.equal(w.cup.inCup(w.p('ann')), true);
  w.rest();
  assert.equal(w.match('ann').cup.round, 'Semi-final');
  assert.deepEqual([w.p('ann').pvpWatching || false, w.p('ann').maxHp, w.p('ann').pvpOwnMax], [false, EVEN_HEALTH, 200]);
  // Nor does having fallen keep anybody from it: they are on their feet again as soon as they leave the sand.
  w.settle('bea', false);
  assert.equal(w.p('bea').hp, 0);
  w.t += 3000;
  w.pvp.watch.watch(w.p('bea'), { id: w.match('ann').id });
  assert.deepEqual([w.p('bea').pvpWatching, w.p('bea').hp, w.match('bea').id], [true, 150, w.match('ann').id]);
});

test('a hunter who comes back into the world reads at once how the Cup stands, and another of the same account does not', () => {
  const w = hall({ names: ['ann', 'bea'] });
  w.cup.ask(w.p('ann'), 'enter');
  w.frames.length = 0;
  w.pvp.resume(w.p('bea'));
  assert.equal(w.got('pvp_cup', 'bea').length, 0, 'it is nothing to them');
  w.pvp.resume(w.join('ann'));
  assert.equal(w.last('pvp_cup').in, true);
  const other = Object.assign(w.join('ann'), { charId: 'c-other', name: 'Other' });
  w.frames.length = 0;
  w.pvp.resume(other);
  assert.equal(w.got('pvp_cup').length, 0);
  // The one who is there takes the place that the account had put a name down for.
  w.cup.ask(other, 'enter');
  assert.deepEqual([w.last('pvp_cup').in, w.last('pvp_cup').names], [true, ['Other']]);
});

test('whoever wins with their last breath goes on to the next round all the same', () => {
  const w = hall();
  w.begin('ann');
  w.settle('ann', true);
  // As sudden death can end it: both are down, and one of them held out longest.
  w.p().hp = 0;
  w.p().pvpDead = true;
  w.rest();
  assert.equal(w.match().cup.round, 'Semi-final');
  assert.deepEqual([w.p().hp, w.p().pvpDead || false], [EVEN_HEALTH, false]);
});

test('a hunter who walks out, or is not there when their next round is due, is out, and the bracket goes on', () => {
  const w = hall({ names: ['ann', 'bea'] });
  w.begin('ann', 'bea');
  w.pvp.leave(w.p('ann'));
  assert.equal(w.cup.inCup(w.p('ann')), false);
  assert.deepEqual([w.p('ann').hp, w.p('ann').maxHp], [150, 200]);
  w.settle('bea', true);
  w.pvp.leave(w.p('bea'));
  assert.throws(() => w.pvp.enqueue(w.p('bea'), '1v1'), refused('pvp_cup', /still in the Cup/));
  assert.throws(() => w.pvp.calls.challenge(w.p('ann'), 'bea'), refused('pvp_challenge', /in the Cup/));
  // Off into a rift just as the semi-final is due.
  w.p('bea').riftRunId = 'r1';
  w.rest();
  assert.equal(w.cup.inCup(w.p('bea')), true, 'they have a little longer');
  w.rest(CUP_WAIT_MS);
  assert.equal(w.cup.inCup(w.p('bea')), false);
  w.rest(CUP_REST_MS * 2);
  assert.ok(w.cup.on.done, 'the champions fight it out');
  assert.ok(w.last('pvp_cup_won', 'bea').champion);
  assert.deepEqual(w.p('bea').pvpCup, { played: 1, rounds: 1, finals: 0, won: 0 });
});

test('a hunter may withdraw between two rounds, and the other goes through without a fight', () => {
  const w = hall({ names: ['ann', 'bea'] });
  w.begin('ann', 'bea');
  for (let r = 0; r < 2; r++) { w.settle('ann', true); w.settle('bea', true); if (!r) w.rest(); }
  w.cup.ask(w.p('ann'), 'leave');
  w.rest();
  assert.deepEqual(w.p('bea').pvpCup, { played: 1, rounds: 2, finals: 1, won: 1 }, 'the Cup is theirs, but no round for a fight they never had');
});

test('practice and lists give way to the Cup, and neither costs a hunter their place in it', () => {
  const w = hall({ names: ['ann', 'bea'] });
  w.cup.ask(w.p(), 'enter');
  w.pvp.enqueue(w.p(), '1v1');
  w.pvp.practice(w.p(), { mode: '1v1', skill: 'easy' });
  w.to(HOUR + CUP_EVERY_MS - CUP_CALL_MS);
  assert.ok(w.last('pvp_cup').call_ms, 'called out of practice');
  w.cup.ask(w.p(), 'ready');
  assert.equal(w.p().pvpQueued, null, 'off the list');
  w.to(HOUR + CUP_EVERY_MS);
  w.pvp.tick();
  assert.ok(w.match().cup);
  assert.equal(w.p().pvpOwnMax, 200);
});

test('a lost connection keeps the hunter\'s place in the Cup as in any match', () => {
  const w = hall();
  w.begin('ann');
  const was = w.p();
  w.pvp.disconnect(was);
  w.world.players.delete('ann');
  w.t += 5000;
  const back = w.join('ann');
  assert.ok(w.pvp.rejoin(back));
  w.pvp.resume(back);
  assert.ok(w.last('pvp_match_start').cup);
  w.settle('ann', true);
  assert.equal(w.p().pvpCup.rounds, 1);
  assert.equal(w.cup.inCup(w.p()), true);
});

test('free hunters hear of a Cup once somebody is in it, and only those who want to', () => {
  const w = hall({ names: ['ann', 'bea', 'cal', 'dee'], levels: { dee: 12 } });
  w.p('cal').pvpPrefs = { calls: false };
  w.to(HOUR + CUP_EVERY_MS - CUP_TELL_MS);
  assert.equal(w.got('pvp_cup_soon', 'bea').length, 0, 'nobody is in it');
  w.cup.ask(w.p('ann'), 'enter');
  w.to(w.t + 1000);
  w.to(w.t + 1000);
  assert.equal(w.got('pvp_cup_soon', 'bea').length, 1);
  assert.deepEqual([w.last('pvp_cup_soon', 'bea').name, w.last('pvp_cup_soon', 'bea').n], ['Ann', 1]);
  for (const id of ['ann', 'cal', 'dee']) assert.equal(w.got('pvp_cup_soon', id).length, 0, id);
});

test('a Cup that is still on when the next is due puts nobody out', () => {
  const w = hall({ names: ['ann', 'bea'], cup: { every: 60_000, callMs: 5000 } });
  w.begin('ann');
  w.cup.ask(w.p('bea'), 'enter');
  w.to(w.cup.beginsAt);
  assert.equal(w.last('pvp_cup', 'bea').in, true);
  assert.equal(w.cup.on.hunters, 1);
  assert.ok(w.last('pvp_cup', 'bea').begins_in > 0);
});

test('the record is kept in bounds, the titles are read off it, and the board ranks by Cups won', async () => {
  assert.deepEqual(normalizeCup(null), { played: 0, rounds: 0, finals: 0, won: 0 });
  assert.deepEqual(normalizeCup({ played: 2, finals: 9, won: 50, rounds: '3' }), { played: 2, rounds: 3, finals: 2, won: 2 });
  assert.ok(titleEarned('cupbearer', { cup: { played: 1, finals: 1, won: 1 } }));
  assert.ok(!titleEarned('cupkeeper', { cup: { played: 4, finals: 4, won: 4 } }));
  const cup = (won, finals, rounds) => ({ played: 9, won, finals, rounds });
  const rows = [['Ann', cup(1, 2, 9)], ['Bea', cup(2, 2, 6)], ['Cal', cup(1, 3, 7)], ['Dee', cup(0, 0, 0)]].map(([name, c]) => ({ key: name, name, pvp: { cup: c } }));
  const board = createStandings({ players: new Map(), persist: { pvpStandings: async () => rows } }, { now: () => HOUR, send() {} });
  assert.deepEqual((await board.table('cup')).map((r) => r.name), ['Bea', 'Cal', 'Ann']);
});

test('over the wire: World 1 says that it holds the Cup, takes a name and gives it back', async (t) => {
  const { url, close } = await startWorld({ monsters: [], pvpCountdownMs: 0 });
  t.after(close);
  const a = await open(url);
  t.after(() => a.close());
  const ann = await hello(a, 'ann', { name: 'Ann' });
  assert.equal(ann.pvp_cup, true);
  assert.deepEqual(ann.you.pvp_cup, normalizeCup(null));
  for (const [what, inIt] of [['enter', true], ['leave', false]]) {
    const told = once(a, 'pvp_cup');
    a.send(encode('pvp_cup', { do: what }));
    assert.equal((await told).in, inIt);
  }
  const status = once(a, 'pvp_status');
  a.send(encode('pvp_status', {}));
  assert.equal((await status).cup.every, CUP_EVERY_MS);
});
