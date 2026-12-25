import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_LEVEL, xpForLevel } from '../../src/data/gathering.js';
import { PVP_LEVEL, PVP_TIERS, pvpTier, tierRange } from '../../src/data/pvpTiers.js';
import { encode } from '../protocol.js';
import { createPvpRuntime } from '../pvp.js';
import { collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

/** Who may enter the Colosseum, and whom they meet there: level 20, then tiers of ten levels. */
const statsAt = (level) => Object.fromEntries(['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit'].map((s) => [`${s}Xp`, xpForLevel(level, s)]));

function hall(levels, { parties = [] } = {}) {
  const w = { t: 100_000, frames: [] };
  w.parties = parties.map((ids) => ({ leader: ids[0], members: ids.map((id) => ({ id })) }));
  w.world = {
    now: () => w.t, players: new Map(), dirty: new Set(),
    social: { parties: { partyOf: (id) => w.parties.find((p) => p.members.some((m) => m.id === id)) || null }, onZone() {}, unwelcome: () => false },
    _send: (ws, type, data) => w.frames.push({ to: ws, type, ...data }),
    sendSnapshot() {}, persistPose() {}, persist: { saveCharacter: async () => {} },
  };
  for (const [id, level] of Object.entries(levels)) {
    w.world.players.set(id, { id, ws: id, name: id[0].toUpperCase() + id.slice(1), authed: true, userId: `u-${id}`, zone: 'Oakhollow', x: 60, y: 3, z: 90, yaw: 0, hp: 50, maxHp: 50, ...statsAt(level) });
  }
  w.pvp = createPvpRuntime(w.world, { random: () => 0, arenaRandom: () => 0.1, countdownMs: 0 });
  w.p = (id) => w.world.players.get(id);
  w.got = (id, type) => w.frames.filter((f) => f.to === id && f.type === type);
  w.last = (id, type) => w.got(id, type).at(-1);
  w.offered = () => Object.keys(levels).filter((id) => w.p(id).pvpProposalId);
  w.accept = (...ids) => { for (const id of ids) w.pvp.confirm(w.p(id), w.last(id, 'pvp_match_found').proposal_id, true); };
  return w;
}
const refused = (words) => (err) => err.code === 'pvp_level' && words.test(err.message);

test('the tiers run in tens from level 20 to the highest there is, with no gap and no level in two', () => {
  assert.deepEqual(PVP_TIERS.map(tierRange), ['20–29', '30–39', '40–49', '50–59', '60–69', '70–79', '80–89', '90–99']);
  for (let level = 1; level <= MAX_LEVEL; level++) {
    const within = PVP_TIERS.filter((t) => level >= t.from && level <= t.to);
    assert.equal(within.length, level < PVP_LEVEL ? 0 : 1, `level ${level}`);
    assert.equal(pvpTier(level), within[0] || null, `level ${level}`);
  }
  assert.equal(pvpTier(undefined), null);
});

test('below level 20 there is no list, no practice and no duel, either way', () => {
  const w = hall({ ann: 19, bea: 20 });
  assert.throws(() => w.pvp.enqueue(w.p('ann'), '1v1'), refused(/opens at level 20\. You are level 19/));
  assert.throws(() => w.pvp.practice(w.p('ann'), { mode: '1v1' }), refused(/You are level 19/));
  assert.throws(() => w.pvp.calls.challenge(w.p('ann'), 'bea'), (err) => /You are level 19/.test(err.message));
  w.t += 5000;
  assert.throws(() => w.pvp.calls.challenge(w.p('bea'), 'ann'), (err) => /Ann is level 19/.test(err.message));
  assert.equal(w.pvp.matches.size, 0);
  assert.ok(!w.p('ann').pvpQueued);
  // The level that opens it.
  Object.assign(w.p('ann'), statsAt(20));
  assert.equal(w.pvp.enqueue(w.p('ann'), '1v1'), true);
  assert.equal(w.last('ann', 'pvp_queue').tier, 20);
});

test('a party with somebody too young in it goes nowhere, and is told who', () => {
  const w = hall({ ann: 25, bea: 12 }, { parties: [['ann', 'bea']] });
  assert.throws(() => w.pvp.enqueue(w.p('ann'), '2v2'), refused(/Bea is level 12/));
  assert.throws(() => w.pvp.practice(w.p('ann'), { mode: '2v2' }), refused(/Bea is level 12/));
  assert.ok(!w.p('ann').pvpQueued && !w.p('bea').pvpQueued && !w.p('ann').pvpProposalId);
});

test('hunters are matched only within their tier, the first to come first', () => {
  const w = hall({ ann: 29, bea: 30, cal: 39, dan: 99, eve: 20 });
  for (const id of ['ann', 'bea', 'dan']) w.pvp.enqueue(w.p(id), '1v1');
  w.pvp.tick();
  assert.deepEqual(w.offered(), [], '29, 30 and 99 are three tiers');
  assert.deepEqual(['ann', 'bea', 'dan'].map((id) => w.last(id, 'pvp_waiting').waiting), [1, 1, 1], 'each hears of their own tier');
  w.pvp.enqueue(w.p('cal'), '1v1');
  assert.deepEqual(w.offered(), ['bea', 'cal']);
  w.pvp.enqueue(w.p('eve'), '1v1');
  assert.deepEqual(w.offered(), ['ann', 'bea', 'cal', 'eve']);
  w.accept('bea', 'cal');
  w.accept('ann', 'eve');
  assert.deepEqual([...w.pvp.matches.values()].map((m) => [...m.players].sort()), [['bea', 'cal'], ['ann', 'eve']]);
  assert.deepEqual(w.pvp.queues.get('1v1').map((g) => [g.ids, g.tier]), [[['dan'], 90]]);
});

test('a full team is not made up out of two tiers', () => {
  const w = hall({ ann: 21, bea: 22, cal: 23, dan: 34, eve: 24 });
  for (const id of ['ann', 'bea', 'cal', 'dan']) w.pvp.enqueue(w.p(id), '2v2');
  assert.deepEqual(w.offered(), []);
  w.pvp.enqueue(w.p('eve'), '2v2');
  assert.deepEqual(w.offered(), ['ann', 'bea', 'cal', 'eve']);
});

test('a party signs up in one tier or not at all; practice and duels ask only for level 20', () => {
  const w = hall({ ann: 29, bea: 31, cal: 90 }, { parties: [['ann', 'bea']] });
  assert.throws(() => w.pvp.enqueue(w.p('ann'), '2v2'), refused(/one level tier\. You are in 20–29, Bea in 30–39/));
  assert.ok(!w.p('ann').pvpQueued && !w.p('bea').pvpQueued);
  w.pvp.enqueue(w.p('ann'), '1v1');
  w.pvp.cancel(w.p('ann'));
  w.pvp.practice(w.p('ann'), { mode: '2v2' });
  assert.deepEqual(w.offered(), ['ann', 'bea']);
  w.pvp.cancel(w.p('ann'));
  w.t += 5000;
  w.pvp.calls.challenge(w.p('ann'), 'cal');
  w.pvp.calls.answer(w.p('cal'), w.last('cal', 'pvp_challenged').id, true);
  assert.equal([...w.pvp.matches.values()][0].friendly, true);
});

test('whoever said yes to an offer that fell through is first again in the same tier', () => {
  const w = hall({ ann: 41, bea: 42, cal: 43, dan: 55 });
  w.pvp.enqueue(w.p('dan'), '1v1');
  w.pvp.enqueue(w.p('ann'), '1v1');
  w.pvp.enqueue(w.p('bea'), '1v1');
  w.accept('ann');
  w.pvp.confirm(w.p('bea'), w.last('bea', 'pvp_match_found').proposal_id, false);
  assert.deepEqual([w.last('ann', 'pvp_queue').status, w.last('ann', 'pvp_queue').tier], ['queued', 40]);
  // A level gained on the list does not move them off it.
  Object.assign(w.p('ann'), statsAt(50));
  w.pvp.enqueue(w.p('cal'), '1v1');
  assert.deepEqual(w.offered(), ['ann', 'cal']);
});

test('a call to arms, and the count of who is waiting, reach the tier they are about', () => {
  const w = hall({ ann: 45, bea: 47, cal: 52, dan: 9 });
  w.pvp.enqueue(w.p('ann'), '1v1');
  assert.deepEqual(['ann', 'bea', 'cal', 'dan'].map((id) => w.got(id, 'pvp_call').length), [0, 1, 0, 0]);
  // Another tier's call does not wait for the first to be old.
  w.pvp.enqueue(w.p('cal'), '1v1');
  assert.equal(w.got('bea', 'pvp_call').length, 1);
  assert.equal(w.pvp.queues.get('1v1').length, 2);
  for (const id of ['bea', 'dan']) w.pvp.status(w.p(id));
  assert.equal(w.last('bea', 'pvp_status').waiting['1v1'], 1);
});

test('World 1 goes by the levels it has for a hunter, and says what they are', async () => {
  const srv = await startWorld({ pvpLevelOf: undefined, monsters: [] });
  const sockets = [];
  try {
    const frames = {};
    const you = {};
    for (const id of ['ann', 'bea']) {
      const ws = await open(srv.url);
      sockets.push(ws);
      collect(ws, frames[id] = []);
      you[id] = srv.world.players.get((await hello(ws, id, { name: id })).you.id);
    }
    sockets[0].send(encode('pvp_queue', { mode: '1v1' }));
    await waitUntil(() => frames.ann.some((m) => m.type === 'error'));
    const err = frames.ann.find((m) => m.type === 'error');
    assert.deepEqual([err.code, err.message], ['pvp_level', 'The Colosseum opens at level 20. You are level 1.']);
    for (const p of Object.values(you)) Object.assign(p, statsAt(20));
    for (const ws of sockets) ws.send(encode('pvp_queue', { mode: '1v1' }));
    await waitUntil(() => ['ann', 'bea'].every((id) => frames[id].some((m) => m.type === 'pvp_match_found')));
  } finally {
    for (const ws of sockets) ws.terminate();
    await srv.close();
  }
});
