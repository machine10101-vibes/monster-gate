import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createJoinQueue, createConnTracker, createStaffLookup, isMeaningfulInput, parseWorldMaxPlayers,
  parseIdleKickLegacyMs, parseMaxConnPerIp, DEFAULT_WORLD_MAX_PLAYERS, DEFAULT_QUEUE_GRACE_MS, DEFAULT_IDLE_KICK_MS,
  DEFAULT_MAX_CONN_PER_IP, DEFAULT_IDLE_KICK_LEGACY_MS, STAFF_CACHE_MS,
} from '../queue.js';

const ANN = '11111111-1111-4111-8111-111111111111';
const BEA = '22222222-2222-4222-8222-222222222222';
const CAL = '33333333-3333-4333-8333-333333333333';

function ident(userId, name = 'Hunter') {
  return { userId, name, guest: false };
}

function session(userId) {
  return { userId, queued: false, gone: false, ws: { readyState: 1 } };
}

test('WORLD_MAX_PLAYERS defaults to 40 and can change without code edits', () => {
  assert.equal(parseWorldMaxPlayers({}), DEFAULT_WORLD_MAX_PLAYERS);
  assert.equal(parseWorldMaxPlayers({ WORLD_MAX_PLAYERS: '12' }), 12);
  assert.equal(parseWorldMaxPlayers({ WORLD_MAX_PLAYERS: 'nope' }), DEFAULT_WORLD_MAX_PLAYERS);
  assert.equal(parseWorldMaxPlayers({}, 2), 2);
  assert.equal(DEFAULT_QUEUE_GRACE_MS, 120_000);
  assert.equal(DEFAULT_IDLE_KICK_MS, 15 * 60_000);
  assert.equal(parseIdleKickLegacyMs({}), DEFAULT_IDLE_KICK_LEGACY_MS);
  assert.equal(parseIdleKickLegacyMs({ IDLE_KICK_LEGACY_MS: '0' }), 0);
  assert.equal(parseIdleKickLegacyMs({ IDLE_KICK_LEGACY_MS: '1800000' }), 1_800_000);
});

test('support_staff lookup is cached and fails closed', async () => {
  let t = 1000;
  let hits = 0;
  const staff = new Set([CAL]);
  const lookup = async (id) => {
    hits += 1;
    if (id === BEA) throw new Error('db down');
    return staff.has(id);
  };
  const gate = createStaffLookup({ lookup, now: () => t, ttlMs: 60_000 });
  assert.equal(STAFF_CACHE_MS, 60_000);
  assert.equal(await gate.isStaff('not-a-uuid'), false);
  assert.equal(hits, 0);
  assert.equal(await gate.isStaff(CAL), true);
  assert.equal(await gate.isStaff(CAL.toUpperCase()), true);
  assert.equal(hits, 1);
  assert.equal(gate.peek(CAL), true);
  assert.equal(await gate.isStaff(ANN), false);
  assert.equal(hits, 2);
  assert.equal(await gate.isStaff(BEA), false);
  assert.equal(hits, 3);
  assert.equal(gate.peek(BEA), false);
  t += 59_000;
  assert.equal(await gate.isStaff(CAL), true);
  assert.equal(hits, 3);
  t += 2_000;
  assert.equal(gate.peek(CAL), false);
  assert.equal(await gate.isStaff(CAL), true);
  assert.equal(hits, 4);
});

test('FIFO order, one spot per account, and reconnect does not jump', () => {
  const q = createJoinQueue({ maxPlayers: 1, graceMs: 50_000 });
  const a = session(ANN), b = session(BEA), c = session(CAL);
  q.enqueue(a, { token: 'ann' }, ident(ANN, 'Ann'));
  q.enqueue(b, { token: 'bea' }, ident(BEA, 'Bea'));
  q.enqueue(c, { token: 'cal' }, ident(CAL, 'Cal'));
  assert.equal(q.size, 3);
  assert.equal(q.positionOf(ANN), 1);
  assert.equal(q.positionOf(BEA), 2);
  assert.equal(q.positionOf(CAL), 3);

  const again = session(BEA);
  q.enqueue(again, { token: 'bea' }, ident(BEA, 'Bea'));
  assert.equal(q.size, 3);
  assert.equal(q.positionOf(BEA), 2);
  assert.equal(q.entry(BEA).session, again);

  const first = q.takeNextConnected();
  assert.equal(first.userId, ANN);
  assert.equal(q.positionOf(BEA), 1);
  assert.equal(q.positionOf(CAL), 2);
});

test('disconnect grace resumes the same position; expiry drops the place', () => {
  let t = 1000;
  const q = createJoinQueue({ maxPlayers: 1, graceMs: 200, now: () => t });
  const a = session(ANN), b = session(BEA), c = session(CAL);
  q.enqueue(a, {}, ident(ANN));
  q.enqueue(b, {}, ident(BEA));
  q.enqueue(c, {}, ident(CAL));
  q.markDisconnected(a, t);
  assert.equal(q.takeHeadIfReady(), null);
  assert.equal(q.positionOf(ANN), 1);
  assert.equal(q.peekConnected().userId, BEA);

  t += 50;
  const resume = session(ANN);
  q.attach(q.entry(ANN), resume, {}, ident(ANN));
  assert.equal(q.positionOf(ANN), 1);
  assert.equal(q.peekConnected().userId, ANN);

  q.markDisconnected(resume, t);
  t += 250;
  q.expire(t);
  assert.equal(q.size, 2);
  assert.equal(q.positionOf(ANN), 0);
  assert.equal(q.positionOf(BEA), 1);
});

test('staff skip the cap and occupied count', () => {
  const players = new Map();
  players.set('u_ann', { id: 'u_ann', userId: ANN, authed: true });
  const q = createJoinQueue({
    maxPlayers: 1,
    isStaff: (id) => id === CAL,
  });
  assert.equal(q.isStaff(CAL), true);
  assert.equal(q.occupied(players), 1);
  assert.equal(q.hasRoom(players), false);
  players.set('u_cal', { id: 'u_cal', userId: CAL, authed: true, staff: true });
  assert.equal(q.occupied(players), 1);
  assert.equal(q.hasRoom(players), false);
});

test('eta is null until a slot-open interval exists', () => {
  const q = createJoinQueue({ maxPlayers: 1 });
  q.enqueue(session(ANN), {}, ident(ANN));
  assert.equal(q.etaMinutes(1), null);
  q.recordSlotOpen(1000);
  assert.equal(q.etaMinutes(1), null);
  q.recordSlotOpen(1000 + 120_000);
  assert.equal(q.etaMinutes(1), 2);
  assert.equal(q.etaMinutes(2), 4);
});

test('queue_status is throttled to about once per 5s with a trailing send', () => {
  const sent = [];
  let t = 0;
  const timers = [];
  const orig = setTimeout;
  globalThis.setTimeout = (fn, ms) => {
    const handle = { fn, ms, t: t + ms };
    timers.push(handle);
    return handle;
  };
  try {
    const q = createJoinQueue({
      maxPlayers: 1,
      statusThrottleMs: 5000,
      now: () => t,
      onStatus: (_session, payload) => sent.push({ t, ...payload }),
    });
    const row = q.enqueue(session(ANN), {}, ident(ANN));
    q.pushStatus(row, true);
    t = 1000;
    q.pushStatus(row);
    q.pushStatus(row);
    assert.equal(sent.length, 1);
    assert.equal(timers.length, 1);
    t = timers[0].t;
    timers[0].fn();
    assert.equal(sent.length, 2);
    assert.equal(sent[1].position, 1);
  } finally {
    globalThis.setTimeout = orig;
  }
});

test('standing still is not meaningful input; a walk or chat is', () => {
  const p = { x: 72, z: 72 };
  assert.equal(isMeaningfulInput({ type: 'ping' }, p), false);
  assert.equal(isMeaningfulInput({ type: 'move', x: 72, z: 72, move: 0, anim: 0 }, p), false);
  assert.equal(isMeaningfulInput({ type: 'move', x: 74, z: 72, move: 0.4, anim: 0 }, p), true);
  assert.equal(isMeaningfulInput({ type: 'chat', text: 'hi' }, p), true);
});

test('legacy clients are not idle-kicked unless IDLE_KICK_LEGACY_MS is set', () => {
  const q = createJoinQueue({ idleKickMs: 100, idleKickLegacyMs: 0, idleWarningMs: 50 });
  const old = { authed: true, caps: { queue: false, idle: false }, lastInput: 0, helloAt: 0 };
  assert.equal(q.idleAction(old, 1_000), null);
  const modern = { authed: true, caps: { queue: true, idle: true }, lastInput: 0, helloAt: 0 };
  assert.equal(q.idleAction(modern, 60), 'warn');
  assert.equal(q.idleAction(modern, 150), 'kick');
  const fallback = createJoinQueue({ idleKickMs: 100, idleKickLegacyMs: 500, idleWarningMs: 50 });
  assert.equal(fallback.idleAction(old, 400), null);
  assert.equal(fallback.idleAction(old, 500), 'kick');
});

test('MAX_CONN_PER_IP defaults to 4 and counts live sockets', () => {
  assert.equal(parseMaxConnPerIp({}), DEFAULT_MAX_CONN_PER_IP);
  assert.equal(DEFAULT_IDLE_KICK_LEGACY_MS, 0);
  const tracker = createConnTracker({ maxPerIp: 2 });
  const a = { ip: '10.0.0.1' }, b = { ip: '10.0.0.1' }, c = { ip: '10.0.0.1' };
  assert.equal(tracker.allowed('10.0.0.1'), true);
  tracker.add(a);
  tracker.add(b);
  assert.equal(tracker.allowed('10.0.0.1'), false);
  tracker.remove(a);
  assert.equal(tracker.allowed('10.0.0.1'), true);
  void c;
});
