import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPvpRuntime } from '../pvp.js';
import { nextMatch } from '../pvpTeams.js';
import { ARENAS, ARENA_CENTRE as C, SUDDEN_DEATH_MS, arenaById } from '../../src/data/arenas.js';
import { POINTS_WIN_FLOOR, matchPoints, rankProgress } from '../../src/data/combatPoints.js';
import { land } from './lib/strikes.js';

/** The Colosseum on its own, with a clock and dice the test holds. */
function hall({ names = ['ann', 'bea'], parties = [], arena = 0, countdownMs = 0, hit = 0, points = {} } = {}) {
  const w = { t: 1000, hit, frames: [], saved: [] };
  const clubs = parties.map((ids) => ({ leader: ids[0], members: ids.map((id) => ({ id })) }));
  w.parties = clubs;
  w.world = {
    now: () => w.t,
    players: new Map(),
    dirty: new Set(),
    social: { parties: { partyOf: (id) => clubs.find((p) => p.members.some((m) => m.id === id)) || null }, onZone() {}, unwelcome: () => false },
    _send: (ws, type, data) => w.frames.push({ to: ws, type, ...data }),
    sendSnapshot() {}, persistPose() {},
    persist: { saveCharacter: async (id, row) => { w.saved.push({ id, ...row }); } },
  };
  for (const id of names) w.world.players.set(id, { id, ws: id, name: id[0].toUpperCase() + id.slice(1), authed: true, userId: `u-${id}`, zone: 'Oakhollow', x: 60, y: 3, z: 90, yaw: 0, hp: 50, maxHp: 50, pvpRating: points[id] });
  w.pvp = createPvpRuntime(w.world, { random: () => w.hit, arenaRandom: () => (arena + 0.5) / ARENAS.length, countdownMs, levelOf: () => 20 });
  w.p = (id) => w.world.players.get(id);
  w.got = (id, type) => w.frames.filter((f) => f.to === id && f.type === type);
  w.last = (id, type) => w.got(id, type).at(-1);
  w.accept = (...ids) => { for (const id of ids) w.pvp.confirm(w.p(id), w.last(id, 'pvp_match_found').proposal_id, true); };
  w.put = (id, x, z) => Object.assign(w.p(id), { x: C.x + x, z: C.z + z });
  w.strike = (a, b) => { w.t += 1000; return land(w, w.p(a), b); };
  /** Two hunters side by side in the open; b struck until down. */
  w.fell = (a, b) => { w.put(a, 1, 14); w.put(b, -1, 14); w.p(b).hp = 1; return w.strike(a, b); };
  w.match = () => [...w.pvp.matches.values()][0];
  return w;
}

const duel = (opts) => {
  const w = hall(opts);
  w.pvp.enqueue(w.p('ann'), '1v1');
  w.pvp.enqueue(w.p('bea'), '1v1');
  w.accept('ann', 'bea');
  return w;
};

test('each match is fought in one of the five coliseums, the same one for everybody in it', () => {
  const seen = new Set();
  for (let arena = 0; arena < ARENAS.length; arena++) {
    const w = duel({ arena });
    const [a, b] = ['ann', 'bea'].map((id) => w.last(id, 'pvp_match_start'));
    assert.equal(a.arena, b.arena);
    assert.equal(a.arena_name, arenaById(a.arena).name);
    assert.deepEqual(a.fighters.map((f) => [f.name, f.team, f.max_hp]), [['Ann', 0, 50], ['Bea', 1, 50]]);
    assert.deepEqual([a.team, b.team], [0, 1]);
    assert.equal(a.pose.x, w.p('ann').x);
    seen.add(a.arena);
  }
  assert.equal(seen.size, 5);
});

test('nobody moves or strikes before the gates open', () => {
  const w = duel({ countdownMs: 9000 });
  assert.equal(w.last('ann', 'pvp_match_start').starts_in, 9000);
  const ann = w.p('ann');
  const from = { x: ann.x, z: ann.z };
  const pose = { x: ann.x, y: 2.2, z: ann.z - 1, yaw: 1 };
  assert.equal(w.pvp.step(ann, pose), null);
  assert.deepEqual({ x: pose.x, z: pose.z, yaw: pose.yaw }, { ...from, yaw: 1 }, 'they may look about them');
  w.put('ann', 1, 14);
  w.put('bea', -1, 14);
  assert.throws(() => w.pvp.attack(ann, 'bea'), (e) => e.code === 'pvp_wait');
  assert.throws(() => w.pvp.roll(ann), (e) => e.code === 'pvp_state');
  w.t += 9000;
  const open = { x: ann.x, y: 2.2, z: ann.z - 1, yaw: 1 };
  assert.equal(w.pvp.step(ann, open), null);
  assert.equal(open.z, ann.z - 1);
  assert.ok(land(w, ann, 'bea').damage > 0);
});

test('World 1 keeps hunters out of the stone, the lava and the stands', () => {
  const w = duel({ arena: 1 });
  const ann = w.p('ann');
  const go = (fx, fz, x, z) => { w.put('ann', fx, fz); return w.pvp.step(ann, { x: C.x + x, y: 2.2, z: C.z + z, yaw: 0 }); };
  assert.equal(go(0, 14, 0, 13.5), null);
  assert.equal(go(0, 8.4, 0, 7.8), null, 'over the bridge');
  assert.equal(go(3.2, 7.6, 3.4, 7), 'pvp_bounds', 'into the lava');
  assert.equal(go(0, 2.2, 0, 1.2), 'pvp_bounds', 'into the anvil');
  assert.equal(go(0, 18.5, 0, 19.2), 'pvp_bounds', 'into the stands');
  assert.equal(go(15, 1.6, 15, -1.6), 'pvp_bounds', 'through the forge');
});

test('a wall stops a strike; a barricade does not', () => {
  const w = duel({ arena: 0 });
  w.p('ann').combatWeapon = 'budgebow';
  w.put('ann', 0, 5);
  w.put('bea', 0, -5);
  assert.throws(() => w.strike('ann', 'bea'), (e) => e.code === 'pvp_sight');
  w.put('ann', 0, 11);
  w.put('bea', 0, 7);
  assert.ok(w.strike('ann', 'bea').damage > 0);
});

test('hunters sign up for team fights alone and are put in even teams', () => {
  const names = ['ann', 'bea', 'cal', 'dan'];
  const w = hall({ names, points: { ann: 1600, bea: 1000, cal: 1100, dan: 1500 } });
  for (const id of names.slice(0, 3)) w.pvp.enqueue(w.p(id), '2v2');
  assert.equal(w.got('ann', 'pvp_match_found').length, 0);
  assert.deepEqual([w.last('ann', 'pvp_waiting').waiting, w.last('ann', 'pvp_waiting').needed], [3, 4]);
  w.pvp.enqueue(w.p('dan'), '2v2');
  w.accept(...names);
  const teams = [0, 1].map((t) => names.filter((id) => w.p(id).pvpTeam === t));
  assert.deepEqual(teams, [['ann', 'bea'], ['cal', 'dan']], 'the strongest is not put with the second strongest');
  assert.equal(new Set(names.map((id) => `${w.p(id).x},${w.p(id).z}`)).size, 4);
});

test('a party of two stays together in 3v3 and is given a third', () => {
  const names = ['ann', 'bea', 'cal', 'dan', 'eve', 'fox'];
  const w = hall({ names, parties: [['ann', 'bea']] });
  assert.throws(() => w.pvp.enqueue(w.p('bea'), '3v3'), (e) => e.code === 'pvp_team', 'the leader signs the party up');
  w.pvp.enqueue(w.p('ann'), '3v3');
  for (const id of names.slice(2)) w.pvp.enqueue(w.p(id), '3v3');
  w.accept(...names);
  assert.equal(w.p('ann').pvpTeam, w.p('bea').pvpTeam);
  for (const t of [0, 1]) assert.equal(names.filter((id) => w.p(id).pvpTeam === t).length, 3);
  const big = hall({ names: ['ann', 'bea', 'cal'], parties: [['ann', 'bea', 'cal']] });
  assert.throws(() => big.pvp.enqueue(big.p('ann'), '2v2'), /A 2v2 team holds 2 hunters/);
  big.pvp.enqueue(big.p('bea'), '1v1');
  assert.equal(big.p('bea').pvpQueued, '1v1', 'anyone may duel, whatever their party');
});

test('teams are made of whole groups, longest waiting first', () => {
  const q = (...sizes) => sizes.map((n, i) => ({ ids: Array.from({ length: n }, (_, k) => `${i}.${k}`) }));
  assert.equal(nextMatch(q(1), 1), null);
  assert.deepEqual(nextMatch(q(1, 1, 1), 1).picks, [0, 1]);
  assert.equal(nextMatch(q(2, 1), 2), null);
  assert.deepEqual(nextMatch(q(2, 1, 1, 2), 2).picks, [0, 1, 2]);
  assert.deepEqual(nextMatch(q(3, 2, 2, 1), 3).picks, [0, 1, 3]);
  assert.equal(nextMatch(q(2, 2, 2), 3), null, 'three pairs do not make two threes');
  for (const [size, queue] of [[2, q(1, 1, 1, 1)], [3, q(2, 1, 2, 1)], [3, q(1, 1, 1, 3)], [3, q(1, 2, 1, 1, 1)]]) {
    const m = nextMatch(queue, size);
    for (const team of m.teams) assert.equal(team.reduce((n, g) => n + g.ids.length, 0), size);
  }
});

test('whoever was ready goes back to the front when somebody else was not', () => {
  const w = hall({ names: ['ann', 'bea', 'cal'] });
  w.pvp.enqueue(w.p('ann'), '1v1');
  w.pvp.enqueue(w.p('bea'), '1v1');
  w.accept('ann');
  w.pvp.enqueue(w.p('cal'), '1v1');
  w.pvp.confirm(w.p('bea'), w.last('bea', 'pvp_match_found').proposal_id, false);
  assert.equal(w.last('bea', 'pvp_queue').status, 'cancelled');
  assert.equal(w.last('ann', 'pvp_queue').status, 'queued');
  w.pvp.tick();
  w.accept('ann', 'cal');
  assert.equal(w.p('ann').pvpMatchId, w.p('cal').pvpMatchId);
  assert.equal(w.p('bea').pvpQueued, null);
});

test('the team with the last hunter standing wins, and the results tell the whole battle', () => {
  const names = ['ann', 'bea', 'cal', 'dan'];
  const w = hall({ names, parties: [['ann', 'bea'], ['cal', 'dan']] });
  w.pvp.enqueue(w.p('ann'), '2v2');
  w.pvp.enqueue(w.p('cal'), '2v2');
  w.accept(...names);
  // Bea wounds Cal, Ann brings Cal down.
  w.put('bea', 1, 14);
  w.put('cal', -1, 14);
  const first = w.strike('bea', 'cal').damage;
  w.fell('ann', 'cal');
  assert.equal(w.match().winner, undefined, 'Dan still stands');
  w.put('dan', -1, 14);
  w.t += 1000;
  w.pvp.roll(w.p('dan'));
  w.t -= 900; // inside Dan's evade
  assert.equal(w.strike('ann', 'dan').evaded, true);
  w.fell('dan', 'ann');
  assert.equal(w.match().winner, undefined, 'Bea still stands');
  w.fell('bea', 'dan');
  const r = w.last('cal', 'pvp_result');
  assert.equal(r.winner, 0);
  assert.equal(r.reason, 'complete');
  assert.ok(r.duration_ms > 0 && r.exit_in > 0);
  const row = (id) => r.fighters.find((f) => f.id === id);
  assert.equal(r.fighters.length, 4);
  assert.deepEqual([row('ann').kills, row('ann').standing, row('bea').kills, row('bea').assists, row('bea').standing], [1, false, 1, 1, true]);
  assert.equal(row('bea').dealt, Math.round(first + 1));
  assert.equal(row('cal').taken, Math.round(first + 1));
  assert.deepEqual([row('ann').strikes, row('ann').hits, row('dan').evades], [2, 1, 1]);
  assert.equal(r.fighters.filter((f) => f.mvp).length, 1);
  assert.equal(r.fighters.find((f) => f.mvp).team, 0);
  for (const id of names) {
    const won = id === 'ann' || id === 'bea';
    assert.equal(row(id).points - row(id).points_before, won ? 16 : -16);
    assert.equal(w.p(id).pvpRating, row(id).points);
    assert.equal(w.saved.find((s) => s.id === `u-${id}`).pvp.rating, row(id).points, 'and saved');
  }
  // Everyone stays with the results until they choose to go, or the hall is swept.
  assert.ok(names.every((id) => w.p(id).pvpMatchId));
  w.pvp.leave(w.p('ann'));
  assert.equal(w.p('ann').zone, 'Oakhollow');
  assert.equal(w.p('ann').hp, 50, 'back as they came');
  assert.ok(w.p('cal').pvpMatchId, 'one leaving sends nobody else home');
  w.t += r.exit_in;
  w.pvp.tick();
  assert.ok(names.every((id) => !w.p(id).pvpMatchId));
  assert.equal(w.pvp.matches.size, 0);
  assert.equal(w.got('ann', 'pvp_match_end').length, 1);
});

test('walking out on a team that fights on is a loss, even if they win', () => {
  const names = ['ann', 'bea', 'cal', 'dan'];
  const w = hall({ names, parties: [['ann', 'bea'], ['cal', 'dan']] });
  w.pvp.enqueue(w.p('ann'), '2v2');
  w.pvp.enqueue(w.p('cal'), '2v2');
  w.accept(...names);
  w.pvp.leave(w.p('ann'));
  assert.equal(w.match().winner, undefined, 'Bea fights on');
  assert.equal(w.last('cal', 'pvp_out').id, 'ann');
  w.fell('bea', 'cal');
  w.fell('bea', 'dan');
  assert.equal(w.match().winner, 0);
  assert.deepEqual([w.p('ann').pvpWins, w.p('ann').pvpLosses, w.p('bea').pvpWins], [0, 1, 1]);
  assert.ok(w.p('ann').pvpRating < 1000 && w.p('bea').pvpRating > 1000);
  assert.equal(w.last('ann', 'pvp_match_end').won, false);
});

test('a battle nobody can finish is finished for them', () => {
  const w = duel();
  w.p('bea').hp = 40;
  w.t += SUDDEN_DEATH_MS - 1;
  w.pvp.tick();
  assert.equal(w.p('ann').hp, 50);
  for (let i = 0; i < 40 && w.match().winner === undefined; i++) { w.t += 1000; w.pvp.tick(); }
  assert.equal(w.match().winner, 0, 'the hunter in better shape is the last standing');
  assert.ok(w.got('ann', 'pvp_hit').every((f) => f.sudden));
  // Both fall to the same wound: whoever was in better shape has it.
  const even = duel();
  even.p('ann').hp = 1;
  even.p('bea').hp = 2;
  even.t += SUDDEN_DEATH_MS;
  even.pvp.tick();
  assert.equal(even.match().winner, 1);
  assert.equal(even.last('ann', 'pvp_result').reason, 'sudden');
});

test('winners always gain Combat Points, more for a harder fight', () => {
  assert.deepEqual(matchPoints(1000, 1000), { win: 16, loss: -16 });
  assert.ok(matchPoints(1000, 1400).win > 25);
  assert.equal(matchPoints(2000, 1000).win, POINTS_WIN_FLOOR);
  assert.equal(rankProgress(1000).letter, 'F');
  assert.equal(rankProgress(1000).into, 0);
  assert.equal(rankProgress(1050).into, 0.5);
  assert.equal(rankProgress(1100).letter, 'E');
  assert.deepEqual([rankProgress(2500).next, rankProgress(2500).into], [null, 1]);
  assert.equal(rankProgress(900).into, 0);
});

test('the sign-up panel can ask how busy the Colosseum is', () => {
  const w = hall({ names: ['ann', 'bea', 'cal'] });
  w.pvp.enqueue(w.p('ann'), '3v3');
  w.pvp.status(w.p('cal'));
  assert.deepEqual(w.last('cal', 'pvp_status').waiting, { '1v1': 0, '2v2': 0, '3v3': 1 });
  assert.equal(w.pvp.status(w.p('cal')), false, 'not more than a couple of times a second');
});

test('audit: defeated teammates cannot sign up or hold other teams in a ready check', () => {
  const w = hall({ parties: [['ann','bea']] });
  w.p('bea').hp = 0;
  assert.throws(() => w.pvp.enqueue(w.p('ann'), '2v2'), /recover|feet/i);
  assert.ok(!w.p('ann').pvpQueued);
  w.p('bea').hp = 50;
  w.pvp.enqueue(w.p('ann'), '2v2');
  w.p('bea').hp = 0;
  w.pvp.tick();
  assert.ok(!w.p('ann').pvpQueued && !w.p('bea').pvpQueued);
});

test('audit: an open party practice proposal cannot be overwritten by ranked signup', () => {
  const w = hall({ parties: [['ann','bea']] });
  w.t = 100000;
  w.pvp.practice(w.p('ann'), {mode:'2v2'});
  const offer = w.p('bea').pvpProposalId;
  assert.ok(offer);
  assert.throws(() => w.pvp.enqueue(w.p('bea'), '1v1'), /offer|queued|activity/i);
  assert.equal(w.p('bea').pvpProposalId, offer);
  w.accept('bea');
  assert.ok(w.match().practice);
});

test('audit: solo 2v2 entries are invalid once the two hunters form a party, while 1v1 stays solo', () => {
  const w = hall();
  for (const id of ['ann','bea']) w.pvp.enqueue(w.p(id), '2v2');
  w.parties.push({leader:'ann', members:[{id:'ann'},{id:'bea'}]});
  w.pvp.tick();
  assert.ok(!w.p('ann').pvpQueued && !w.p('bea').pvpQueued);
  w.pvp.enqueue(w.p('bea'), '1v1');
  w.pvp.tick();
  assert.equal(w.p('bea').pvpQueued, '1v1');
});

test('audit: a party breaking up during confirmation releases the other team immediately without losing its place', () => {
  const w = hall({ names: ['ann', 'bea', 'cal', 'dan'], parties: [['ann', 'bea'], ['cal', 'dan']] });
  for (const id of ['ann', 'cal']) w.pvp.enqueue(w.p(id), '2v2');
  w.accept('ann');
  w.parties.shift();
  w.accept('cal');
  for (const id of ['ann', 'bea', 'cal', 'dan']) assert.ok(!w.p(id).pvpProposalId);
  for (const id of ['cal', 'dan']) assert.equal(w.p(id).pvpQueued, '2v2');
  for (const id of ['ann', 'bea']) assert.ok(!w.p(id).pvpQueued);
  assert.equal(w.pvp.matches.size, 0);
});
