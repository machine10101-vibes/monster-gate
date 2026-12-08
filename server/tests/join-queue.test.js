import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode } from '../protocol.js';
import { ANN, BEA, CAL, collect, hello, once, open, startWorld, waitUntil } from './lib/helpers.js';

const DAN = '44444444-4444-4444-8444-444444444444';

async function helloAndWait(ws, token, type, extra = {}) {
  const pending = once(ws, type, extra.timeoutMs || 3000);
  ws.send(encode('hello', { token, name: extra.name, resume: extra.resume }));
  return pending;
}

test('healthz reports player count, queue length, and the cap', async () => {
  const srv = await startWorld({ maxPlayers: 40 });
  try {
    const res = await fetch(`http://127.0.0.1:${srv.port}/healthz`);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.players, 0);
    assert.equal(body.queue, 0);
    assert.equal(body.maxPlayers, 40);
  } finally {
    await srv.close();
  }
});

test('the world cap queues overflow instead of refusing', async () => {
  const srv = await startWorld({ maxPlayers: 1 });
  try {
    const a = await open(srv.url);
    const b = await open(srv.url);
    const bMsgs = [];
    collect(b, bMsgs);
    await hello(a, 'ann', { name: 'Ann' });
    const status = await helloAndWait(b, 'bea', 'queue_status', { name: 'Bea' });
    assert.equal(status.position, 1);
    assert.equal(status.etaMinutes, null);
    assert.ok(!bMsgs.some((m) => m.type === 'welcome'));
    assert.equal(srv.world.players.size, 1);
    assert.equal(srv.world.joinQueue.size, 1);
    const health = await (await fetch(`http://127.0.0.1:${srv.port}/healthz`)).json();
    assert.equal(health.players, 1);
    assert.equal(health.queue, 1);
    assert.equal(health.maxPlayers, 1);
    a.close();
    b.close();
  } finally {
    await srv.close();
  }
});

test('FIFO: the first waiter is admitted when a slot opens', async () => {
  const srv = await startWorld({ maxPlayers: 1 });
  try {
    const a = await open(srv.url);
    const b = await open(srv.url);
    const c = await open(srv.url);
    await hello(a, 'ann', { name: 'Ann' });
    const bStatus = await helloAndWait(b, 'bea', 'queue_status', { name: 'Bea' });
    const cStatus = await helloAndWait(c, 'cal', 'queue_status', { name: 'Cal' });
    assert.equal(bStatus.position, 1);
    assert.equal(cStatus.position, 2);
    const admitted = once(b, 'queue_admitted');
    const welcome = once(b, 'welcome');
    a.close();
    await admitted;
    const joined = await welcome;
    assert.equal(joined.you.name, 'Bea');
    await waitUntil(() => srv.world.joinQueue.size === 1);
    assert.equal(srv.world.joinQueue.positionOf(CAL), 1);
    assert.ok(srv.world.byUser.get(BEA));
    b.close();
    c.close();
  } finally {
    await srv.close();
  }
});

test('one spot per account: a second tab reuses the place and cannot jump', async () => {
  const srv = await startWorld({ maxPlayers: 1 });
  try {
    const a = await open(srv.url);
    const b1 = await open(srv.url);
    await hello(a, 'ann', { name: 'Ann' });
    await helloAndWait(b1, 'bea', 'queue_status', { name: 'Bea' });
    const c = await open(srv.url);
    await helloAndWait(c, 'cal', 'queue_status', { name: 'Cal' });
    assert.equal(srv.world.joinQueue.size, 2);
    assert.equal(srv.world.joinQueue.positionOf(BEA), 1);

    const b2 = await open(srv.url);
    const b2Status = await helloAndWait(b2, 'bea', 'queue_status', { name: 'Bea' });
    assert.equal(b2Status.position, 1);
    assert.equal(srv.world.joinQueue.size, 2);
    assert.equal(srv.world.joinQueue.positionOf(BEA), 1);
    assert.equal(srv.world.joinQueue.positionOf(CAL), 2);
    await waitUntil(() => b1.readyState !== 1);
    a.close();
    b2.close();
    c.close();
  } finally {
    await srv.close();
  }
});

test('a queued hunter who reconnects inside the grace window keeps their place', async () => {
  const srv = await startWorld({ maxPlayers: 1, queueGraceMs: 5_000 });
  try {
    const a = await open(srv.url);
    const b = await open(srv.url);
    await hello(a, 'ann', { name: 'Ann' });
    await helloAndWait(b, 'bea', 'queue_status', { name: 'Bea' });
    const c = await open(srv.url);
    await helloAndWait(c, 'cal', 'queue_status', { name: 'Cal' });
    b.close();
    await waitUntil(() => srv.world.joinQueue.entry(BEA)?.disconnectedAt > 0);
    assert.equal(srv.world.joinQueue.positionOf(BEA), 1);

    const b2 = await open(srv.url);
    const status = await helloAndWait(b2, 'bea', 'queue_status', { name: 'Bea' });
    assert.equal(status.position, 1);
    assert.equal(srv.world.joinQueue.positionOf(CAL), 2);
    a.close();
    b2.close();
    c.close();
  } finally {
    await srv.close();
  }
});

test('staff skip the queue and do not occupy a cap slot', async () => {
  const srv = await startWorld({
    maxPlayers: 1,
    env: { STAFF_USER_IDS: CAL },
  });
  try {
    const a = await open(srv.url);
    const staff = await open(srv.url);
    const b = await open(srv.url);
    await hello(a, 'ann', { name: 'Ann' });
    const staffWelcome = await hello(staff, 'cal', { name: 'Cal' });
    assert.equal(staffWelcome.you.name, 'Cal');
    const bStatus = await helloAndWait(b, 'bea', 'queue_status', { name: 'Bea' });
    assert.equal(bStatus.position, 1);
    assert.equal(srv.world.players.size, 2);
    assert.equal(srv.world.joinQueue.size, 1);
    assert.equal(srv.world.joinQueue.occupied(srv.world.players), 1);
    const health = await (await fetch(`http://127.0.0.1:${srv.port}/healthz`)).json();
    assert.equal(health.players, 2);
    assert.equal(health.queue, 1);
    a.close();
    staff.close();
    b.close();
  } finally {
    await srv.close();
  }
});

test('an expired Gate Pass is refused before queueing', async () => {
  let allow = true;
  const srv = await startWorld({
    maxPlayers: 1,
    verifyMembership: async () => allow,
  });
  try {
    const a = await open(srv.url);
    await hello(a, 'ann', { name: 'Ann' });
    allow = false;
    const d = await open(srv.url);
    const msgs = [];
    collect(d, msgs);
    const err = once(d, 'error');
    d.send(encode('hello', { token: 'dan', name: 'Dan' }));
    const refused = await err;
    assert.equal(refused.code, 'auth');
    assert.match(refused.message, /membership/i);
    assert.ok(!msgs.some((m) => m.type === 'queue_status'));
    assert.equal(srv.world.joinQueue.size, 0);
    a.close();
    d.close();
  } finally {
    await srv.close();
  }
});

test('queue_leave drops that hunter and the next waiter is admitted on leave', async () => {
  const srv = await startWorld({ maxPlayers: 1 });
  try {
    const a = await open(srv.url);
    const b = await open(srv.url);
    const c = await open(srv.url);
    await hello(a, 'ann', { name: 'Ann' });
    await helloAndWait(b, 'bea', 'queue_status', { name: 'Bea' });
    await helloAndWait(c, 'cal', 'queue_status', { name: 'Cal' });
    b.send(encode('queue_leave'));
    await waitUntil(() => srv.world.joinQueue.size === 1);
    assert.equal(srv.world.joinQueue.positionOf(CAL), 1);
    assert.equal(srv.world.players.size, 1);

    const admitted = once(c, 'queue_admitted');
    const welcome = once(c, 'welcome');
    a.close();
    await admitted;
    const joined = await welcome;
    assert.equal(joined.you.name, 'Cal');
    assert.equal(srv.world.joinQueue.size, 0);
    c.close();
  } finally {
    await srv.close();
  }
});

test('idle hunters get a warning then an idle_kick that frees a slot', async () => {
  let t = Date.now();
  const srv = await startWorld({
    maxPlayers: 1,
    tickMs: 20,
    now: () => t,
    idleKickMs: 200,
    idleWarningMs: 80,
  });
  try {
    const a = await open(srv.url);
    const b = await open(srv.url);
    const aMsgs = [];
    collect(a, aMsgs);
    await hello(a, 'ann', { name: 'Ann' });
    await helloAndWait(b, 'bea', 'queue_status', { name: 'Bea' });
    const admitted = once(b, 'queue_admitted', 4000);
    t += 90;
    await waitUntil(() => aMsgs.some((m) => m.type === 'idle_warning'), 2000);
    t += 130;
    await waitUntil(() => aMsgs.some((m) => m.type === 'idle_kick'), 2000);
    await admitted;
    assert.ok(srv.world.byUser.get(BEA));
    b.close();
  } finally {
    await srv.close();
  }
});

void DAN;
