import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPvpRuntime } from '../pvp.js';
import { fillMatch, nextMatch } from '../pvpTeams.js';
import { STAND_IN_AGAIN_MS, STAND_IN_ALONE_MS, STAND_IN_MS, STAND_IN_POINTS, STAND_IN_TOP, standInMove, standInSkill } from '../../src/data/standIns.js';
import { matchPoints } from '../../src/data/combatPoints.js';
import { rankLetter } from '../../src/data/pvpRank.js';
import { CHAMPION_SKILLS } from '../../src/data/champions.js';
import { bracketRating, normalizePvpLog } from '../../src/data/pvpLog.js';
import { SKILLS } from '../../src/data/skills.js';
import { xpForLevel } from '../../src/data/gathering.js';

const dice = (seed = 7) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

/** A hall with hunters in it, and a clock that is turned by hand. */
function hall({ names = ['ann'], parties = [], levels = {}, ratings = {}, random = dice() } = {}) {
  const w = { t: 100_000, frames: [], rows: [] };
  w.world = {
    now: () => w.t, players: new Map(), dirty: new Set(),
    social: { parties: { partyOf: (id) => { const p = parties.find((x) => x.includes(id)); return p ? { leader: p[0], members: p.map((m) => ({ id: m })) } : null; } }, onZone() {}, unwelcome: () => false },
    _send: (ws, type, data) => w.frames.push({ to: ws, type, t: w.t, ...structuredClone(data) }),
    sendSnapshot() {}, persistPose() {},
    persist: { saveCharacter: (id, patch) => { w.rows.push({ id, patch: structuredClone(patch) }); return Promise.resolve(); } },
  };
  for (const id of names) {
    w.world.players.set(id, {
      id, ws: id, name: id[0].toUpperCase() + id.slice(1), authed: true, userId: `u-${id}`, zone: 'Oakhollow', x: 60, y: 3, z: 90, yaw: 0, hp: 200, maxHp: 200,
      classId: 'warrior', pvpRating: ratings[id] || 1000, pvpWins: 0, pvpLosses: 0, skillsLearned: Object.fromEntries(Object.keys(SKILLS).map((k) => [k, true])),
      ...Object.fromEntries(['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit'].map((s) => [`${s}Xp`, xpForLevel(levels[id] || 20, s)])),
    });
  }
  w.pvp = createPvpRuntime(w.world, { random, countdownMs: 0 });
  w.p = (id) => w.world.players.get(id);
  w.got = (type, to = 'ann') => w.frames.filter((f) => f.to === to && f.type === type);
  w.last = (type, to = 'ann') => w.got(type, to).at(-1);
  w.wait = (ms) => { for (let left = ms; left > 0; left -= 66) { w.t += Math.min(66, left); w.pvp.tick(); } };
  w.pass = (ms) => { w.t += ms; w.pvp.tick(); };
  w.match = () => w.pvp.matches.values().next().value;
  w.yes = (...ids) => { for (const id of ids) w.pvp.confirm(w.p(id), w.p(id).pvpProposalId, true); };
  /** One side is wounded to death, but for the last blow, which `by` strikes. */
  w.end = (match, by) => {
    const team = match.teams[0].includes(by) ? 0 : 1;
    const foes = match.teams[1 - team].map((id) => w.pvp.champions.get(id) || w.p(id)).filter((p) => !p.pvpDead);
    for (const [i, f] of foes.entries()) {
      if (i) { f.pvpDead = true; f.hp = 0; } else f.hp = 1;
    }
    const me = w.pvp.champions.get(by) || w.p(by);
    for (let i = 0; i < 40 && match.winner === undefined; i++) {
      Object.assign(foes[0], { x: me.x + 1, y: me.y, z: me.z, hp: 1, pvpInvulnUntil: 0 });
      foes[0].mind && (foes[0].mind.flight = null);
      try { w.pvp.attack(me, foes[0].id); } catch { /* not yet */ }
      me.hp = me.maxHp;
      w.wait(300);
    }
    assert.equal(match.winner, team);
  };
  return w;
}
const g = (...ids) => ({ ids });

test('whoever is there is spread over both sides, and the first in line is always in it', () => {
  const sides = (q, size, r) => fillMatch(q, size, r).teams.map((t) => t.flatMap((x) => x.ids).sort().join(''));
  assert.equal(fillMatch([], 2), null);
  assert.deepEqual(sides([g('a')], 1), ['a', '']);
  assert.deepEqual(sides([g('a')], 3), ['a', '']);
  assert.deepEqual(sides([g('a'), g('b')], 2), ['a', 'b'], 'two who came alone meet each other');
  assert.deepEqual(sides([g('a', 'b'), g('c')], 2), ['ab', 'c'], 'a party stays together');
  assert.deepEqual(sides([g('a', 'b'), g('c', 'd')], 3), ['ab', 'cd']);
  // Four hunters and no more in 3v3: two a side, the strong with the weak.
  const points = { a: 1400, b: 1000, c: 1300, d: 1100 };
  assert.deepEqual(sides([g('a'), g('b'), g('c'), g('d')], 3, (id) => points[id]), ['ab', 'cd']);
  // Whoever there is no room for waits for the next.
  const three = fillMatch([g('a', 'b', 'c'), g('d', 'e'), g('f', 'x')], 3);
  assert.deepEqual(three.teams.map((t) => t.flatMap((x) => x.ids).join('')), ['abc', 'de']);
  // And a full match is still made the way it always was.
  assert.ok(nextMatch([g('a'), g('b')], 1));
});

test('what champions are worth: less and less, and nothing past rank C', () => {
  assert.deepEqual(Object.keys(STAND_IN_POINTS), CHAMPION_SKILLS.map((s) => s.id));
  assert.deepEqual([900, 1000, 1049, 1050, 1199, 1200, 1800].map(standInSkill), ['easy', 'easy', 'easy', 'even', 'even', 'hard', 'hard']);
  assert.equal(rankLetter(STAND_IN_TOP), 'C');
  assert.equal(rankLetter(STAND_IN_TOP + 1), 'B');
  // Up the ranks by nothing but wins against them.
  let points = 1000;
  let n = 0;
  for (; n < 500; n++) {
    const won = standInMove(points, matchPoints(points, STAND_IN_POINTS[standInSkill(points)]).win);
    if (!won) break;
    points += won;
  }
  assert.equal(points, STAND_IN_TOP);
  assert.ok(n > 25, `${n} wins in a row`);
  assert.equal(standInMove(STAND_IN_TOP, 9), 0);
  assert.equal(standInMove(STAND_IN_TOP, -9), -9);
  assert.equal(standInMove(1500, -20), 0, 'and whoever came further has nothing to lose to them');
});

test('nobody else comes: champions take the empty places, after an offer that says so', () => {
  const w = hall({ names: ['ann', 'bea'] });
  w.pvp.enqueue(w.p('ann'), '2v2');
  assert.equal(w.last('pvp_queue').fill_in, STAND_IN_MS, 'with somebody about who might still come');
  w.pass(STAND_IN_MS - 1000);
  assert.equal(w.got('pvp_match_found').length, 0);
  w.pass(1000);
  const offer = w.last('pvp_match_found');
  assert.deepEqual([offer.mode, offer.required, offer.champions, offer.team_size], ['2v2', 1, 3, 2]);
  w.yes('ann');
  const start = w.last('pvp_match_start');
  assert.equal(start.practice, undefined);
  assert.equal(start.friendly, undefined, 'it is for Combat Points');
  const mine = start.fighters.filter((f) => f.team === start.team);
  assert.equal(mine.length, 2);
  assert.equal(start.fighters.filter((f) => f.champion).length, 3);
  assert.equal(new Set(start.fighters.map((f) => f.name)).size, 4);
  assert.ok(start.fighters.filter((f) => f.champion).every((f) => f.rating === STAND_IN_POINTS.easy));
  assert.equal(w.p('ann').pvpQueued, null);
  // World 1 thinks for them: they come and fight.
  const foe = [...w.pvp.champions.values()].find((c) => c.pvpTeam !== w.p('ann').pvpTeam);
  const from = { x: foe.x, z: foe.z };
  w.wait(4000);
  assert.ok(Math.hypot(foe.x - from.x, foe.z - from.z) > 2, 'they have left the gate');
  // And nobody is told that hunters are fighting, for there is one.
  assert.equal(w.got('pvp_on', 'bea').length, 0);
});

test('with nobody of their levels about a hunter does not wait long', () => {
  const w = hall({ names: ['ann', 'bea'], levels: { bea: 45 } });
  w.pvp.enqueue(w.p('ann'), '1v1');
  assert.equal(w.last('pvp_queue').fill_in, STAND_IN_ALONE_MS);
  w.pass(STAND_IN_ALONE_MS);
  assert.equal(w.last('pvp_match_found').champions, 1);
});

test('hunters always come before champions, and two who came alone are set against each other', () => {
  const w = hall({ names: ['ann', 'bea', 'cal', 'dan'] });
  w.pvp.enqueue(w.p('ann'), '1v1');
  w.pass(40_000);
  w.pvp.enqueue(w.p('bea'), '1v1');
  assert.equal(w.last('pvp_match_found').champions, undefined);
  w.yes('ann', 'bea');
  assert.equal(w.pvp.champions.size, 0);
  // Three wait for a 2v2: one place is empty, and one champion takes it.
  const v = hall({ names: ['ann', 'bea', 'cal', 'dan'] });
  v.pvp.enqueue(v.p('ann'), '2v2');
  v.pass(20_000);
  v.pvp.enqueue(v.p('bea'), '2v2');
  v.pvp.enqueue(v.p('cal'), '2v2');
  v.pass(25_000);
  for (const id of ['ann', 'bea', 'cal']) assert.equal(v.last('pvp_match_found', id).champions, 1, id);
  v.yes('ann', 'bea', 'cal');
  assert.deepEqual(v.match().teams.map((t) => t.length), [2, 2]);
  assert.equal(v.match().hunters.length, 3);
  // Two of them on opposite sides, each with a champion beside them. That is a fight between hunters: others may come and see it.
  const u = hall({ names: ['ann', 'bea', 'eve'] });
  u.pvp.enqueue(u.p('ann'), '2v2');
  u.pvp.enqueue(u.p('bea'), '2v2');
  u.pass(STAND_IN_MS);
  u.yes('ann', 'bea');
  assert.notEqual(u.p('ann').pvpTeam, u.p('bea').pvpTeam);
  assert.equal(u.got('pvp_on', 'eve').length, 1);
});

test('a hunter who would rather wait for hunters is left to it: always, or only this time', () => {
  const w = hall({ names: ['ann', 'bea'] });
  w.pvp.calls.prefs(w.p('ann'), { fill: false });
  w.pvp.enqueue(w.p('ann'), '1v1');
  assert.equal(w.last('pvp_queue').fill_in, undefined);
  w.pass(STAND_IN_MS * 3);
  assert.equal(w.got('pvp_match_found').length, 0);
  // They change their mind while they wait, and hear what it comes to.
  w.pvp.calls.prefs(w.p('ann'), {});
  assert.equal(w.last('pvp_waiting').fill_in, 0);
  w.pass(66);
  assert.equal(w.last('pvp_match_found').champions, 1);
  // Not with champions, but still on the list.
  w.pvp.confirm(w.p('ann'), w.p('ann').pvpProposalId, false, true);
  assert.equal(w.last('pvp_queue').status, 'queued');
  assert.equal(w.last('pvp_queue').fill_in, undefined);
  assert.equal(w.p('ann').pvpQueued, '1v1');
  w.pass(STAND_IN_MS * 2);
  assert.equal(w.got('pvp_match_found').length, 1);
  w.pvp.enqueue(w.p('bea'), '1v1');
  assert.equal(w.got('pvp_match_found').length, 2, 'and is matched with the first hunter who comes');
  // One who says plainly no is off it.
  w.pvp.confirm(w.p('bea'), w.p('bea').pvpProposalId, false);
  assert.equal(w.p('bea').pvpQueued, null);
  assert.equal(w.p('ann').pvpQueued, '1v1');
});

test('whoever practises or watches meanwhile is left at it until they are done', () => {
  const w = hall();
  w.pvp.enqueue(w.p('ann'), '1v1');
  w.pvp.practice(w.p('ann'), { mode: '1v1', skill: 'easy' });
  w.pass(STAND_IN_MS);
  assert.equal(w.got('pvp_match_found').length, 0);
  w.pvp.leave(w.p('ann'));
  w.pass(66);
  assert.equal(w.last('pvp_match_found').champions, 1);
});

test('a win against champions moves points, is kept as what it was, and goes no further than rank C', () => {
  for (const [rating, gain] of [[1000, 16], [STAND_IN_TOP - 3, 3], [1500, 0]]) {
    const w = hall({ ratings: { ann: rating } });
    w.pvp.enqueue(w.p('ann'), '1v1');
    w.pass(STAND_IN_ALONE_MS);
    w.yes('ann');
    w.end(w.match(), 'ann');
    const ann = w.p('ann');
    assert.equal(ann.pvpRating, rating + gain, `from ${rating}`);
    assert.equal(ann.pvpWins, 1);
    const [last] = normalizePvpLog(ann.pvpLog).recent;
    assert.deepEqual([last.champions, last.won, last.points, last.friendly], [true, true, gain, undefined]);
    assert.ok(w.rows.every((r) => r.id === 'u-ann'), 'a champion has nothing to save');
    const row = w.last('pvp_result').fighters.find((f) => f.champion);
    assert.equal(row.points, row.points_before);
  }
});

test('a loss to them costs points, and one between hunters counts in full with champions beside them', () => {
  const w = hall({ ratings: { ann: 1300 } });
  w.pvp.enqueue(w.p('ann'), '1v1');
  w.pass(STAND_IN_ALONE_MS);
  w.yes('ann');
  const m = w.match();
  const foe = m.players.find((id) => w.pvp.champions.has(id));
  assert.equal(w.pvp.champions.get(foe).skill.id, 'hard');
  w.end(m, foe);
  assert.equal(w.p('ann').pvpRating, 1300 + matchPoints(1300, 1300).loss);
  assert.equal(w.p('ann').pvpLosses, 1);
  const v = hall({ names: ['ann', 'bea'], ratings: { ann: 1500, bea: 1500 } });
  v.pvp.enqueue(v.p('ann'), '2v2');
  v.pvp.enqueue(v.p('bea'), '2v2');
  v.pass(STAND_IN_MS);
  v.yes('ann', 'bea');
  v.end(v.match(), 'ann');
  assert.equal(v.p('ann').pvpRating, 1516);
  assert.equal(v.p('bea').pvpRating, 1484);
  assert.equal(bracketRating(v.p('ann').pvpLog, '2v2') > 1000, true);
  assert.equal(normalizePvpLog(v.p('ann').pvpLog).recent[0].champions, undefined);
});

test('walking out on champions is a loss, and they do not fight on with nobody there', () => {
  const w = hall();
  w.pvp.enqueue(w.p('ann'), '3v3');
  w.pass(STAND_IN_ALONE_MS);
  w.yes('ann');
  w.wait(500);
  w.pvp.leave(w.p('ann'));
  assert.equal(w.p('ann').pvpMatchId, null);
  assert.equal(w.pvp.matches.size, 0);
  assert.equal(w.pvp.champions.size, 0);
  assert.ok(w.p('ann').pvpRating < 1000);
  assert.equal(w.last('pvp_match_end').won, false);
  // Whoever has fallen may go home and still win, by the champion who fights on for them.
  w.pvp.enqueue(w.p('ann'), '2v2');
  w.pass(STAND_IN_ALONE_MS);
  w.yes('ann');
  const m = w.match();
  const before = w.p('ann').pvpRating;
  const mate = m.teams[w.p('ann').pvpTeam].find((id) => id !== 'ann');
  Object.assign(w.p('ann'), { hp: 0, pvpDead: true });
  w.pvp.leave(w.p('ann'));
  assert.equal(m.winner, undefined);
  w.end(m, mate);
  assert.ok(w.p('ann').pvpRating > before);
  assert.equal(w.last('pvp_match_end').won, true);
});

test('straight on from the results the next one is not long in coming', () => {
  const w = hall({ names: ['ann', 'bea'] });
  w.pvp.enqueue(w.p('ann'), '1v1');
  w.pass(STAND_IN_MS);
  w.yes('ann');
  w.end(w.match(), 'ann');
  w.pvp.again(w.p('ann'));
  assert.equal(w.last('pvp_queue').fill_in, STAND_IN_AGAIN_MS);
});

test('there are only so many champions: whoever they cannot come to waits for the next that are free', () => {
  const names = Array.from({ length: 10 }, (_, i) => `h${i}`);
  const w = hall({ names });
  const five = (id) => { w.pvp.enqueue(w.p(id), '3v3'); w.pvp.queues.get('3v3').at(-1).fillAt = w.t; w.pass(66); return !!w.p(id).pvpProposalId; };
  for (const id of names.slice(0, 8)) { assert.ok(five(id), id); w.yes(id); }
  // Offered to the ninth, they are spoken for before that one has answered.
  assert.ok(five('h8'));
  assert.equal(five('h9'), false);
  assert.equal(w.p('h9').pvpQueued, '3v3', 'and still on the list');
  w.pvp.confirm(w.p('h8'), w.p('h8').pvpProposalId, false);
  w.pass(66);
  assert.ok(w.p('h9').pvpProposalId);
  w.yes('h9');
  assert.equal(w.pvp.champions.size, 45);
});
