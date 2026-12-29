import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WebSocket } from 'ws';
import { encode } from '../protocol.js';
import { ANN, BEA, CAL, collect, hello, once, open, startWorld, waitUntil } from './lib/helpers.js';
import { openPersistence } from '../store.js';

const DAN = '44444444-4444-4444-8444-444444444444';

async function helloAndWait(ws, token, type, extra = {}) {
  const pending = once(ws, type, extra.timeoutMs || 3000);
  const caps = extra.caps === undefined ? ['queue', 'idle'] : extra.caps;
  ws.send(encode('hello', { token, name: extra.name, resume: extra.resume, caps }));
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
    isStaff: async (id) => id === CAL,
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

test('a failed support_staff lookup does not skip the queue', async () => {
  const srv = await startWorld({
    maxPlayers: 1,
    isStaff: async () => { throw new Error('unavailable'); },
  });
  try {
    const a = await open(srv.url);
    const b = await open(srv.url);
    await hello(a, 'ann', { name: 'Ann' });
    const status = await helloAndWait(b, 'cal', 'queue_status', { name: 'Cal' });
    assert.equal(status.position, 1);
    assert.equal(srv.world.players.size, 1);
    assert.equal(srv.world.joinQueue.size, 1);
    assert.equal(srv.world.byUser.get(CAL), undefined);
    a.close();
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
    await hello(a, 'ann', { name: 'Ann', caps: ['queue', 'idle'] });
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

test('old clients get zone_full while queued and retry the same spot', async () => {
  const srv = await startWorld({ maxPlayers: 1, queueGraceMs: 5_000 });
  try {
    const a = await open(srv.url);
    const b = await open(srv.url);
    const bMsgs = [];
    collect(b, bMsgs);
    await hello(a, 'ann', { name: 'Ann' });
    b.send(encode('hello', { token: 'bea', name: 'Bea' }));
    await waitUntil(() => bMsgs.some((m) => m.type === 'error' && m.code === 'zone_full'));
    assert.match(bMsgs.find((m) => m.code === 'zone_full').message, /World 1 is full/i);
    assert.ok(!bMsgs.some((m) => m.type === 'welcome'));
    assert.equal(srv.world.joinQueue.size, 1);
    assert.equal(srv.world.joinQueue.positionOf(BEA), 1);
    b.close();
    await waitUntil(() => srv.world.joinQueue.entry(BEA)?.disconnectedAt > 0);

    const b2 = await open(srv.url);
    const b2Msgs = [];
    collect(b2, b2Msgs);
    b2.send(encode('hello', { token: 'bea', name: 'Bea' }));
    await waitUntil(() => b2Msgs.some((m) => m.type === 'error' && m.code === 'zone_full'));
    assert.equal(srv.world.joinQueue.size, 1);
    assert.equal(srv.world.joinQueue.positionOf(BEA), 1);

    const welcome = once(b2, 'welcome');
    a.close();
    const joined = await welcome;
    assert.equal(joined.you.name, 'Bea');
    b2.close();
  } finally {
    await srv.close();
  }
});

test('grace hold is one per account across a second device', async () => {
  const srv = await startWorld({ maxPlayers: 1, queueGraceMs: 5_000 });
  try {
    const a = await open(srv.url);
    const b = await open(srv.url);
    const c = await open(srv.url);
    await hello(a, 'ann', { name: 'Ann' });
    await helloAndWait(b, 'bea', 'queue_status', { name: 'Bea' });
    await helloAndWait(c, 'cal', 'queue_status', { name: 'Cal' });
    b.close();
    await waitUntil(() => srv.world.joinQueue.entry(BEA)?.disconnectedAt > 0);
    const b2 = await open(srv.url);
    const b3 = await open(srv.url);
    const first = helloAndWait(b2, 'bea', 'queue_status', { name: 'Bea' });
    b3.send(encode('hello', { token: 'bea', name: 'Bea', caps: ['queue', 'idle'] }));
    await first;
    await waitUntil(() => srv.world.joinQueue.size === 2);
    assert.equal(srv.world.joinQueue.positionOf(BEA), 1);
    assert.equal(srv.world.joinQueue.positionOf(CAL), 2);
    a.close();
    b2.close();
    b3.close();
    c.close();
  } finally {
    await srv.close();
  }
});

test('MAX_CONN_PER_IP includes queued connections', async () => {
  const srv = await startWorld({ maxPlayers: 1, maxConnPerIp: 2 });
  try {
    const a = await open(srv.url);
    const b = await open(srv.url);
    await hello(a, 'ann', { name: 'Ann' });
    await helloAndWait(b, 'bea', 'queue_status', { name: 'Bea' });
    const c = new WebSocket(srv.url);
    const cMsgs = [];
    collect(c, cMsgs);
    await waitUntil(() => cMsgs.some((m) => m.type === 'error' && m.code === 'rate') || c.readyState === 3);
    const refused = cMsgs.find((m) => m.type === 'error' && m.code === 'rate');
    if (refused) assert.match(refused.message, /too many connections/i);
    else assert.equal(c.readyState, 3);
    assert.equal(srv.world.joinQueue.size, 1);
    a.close();
    b.close();
  } finally {
    await srv.close();
  }
});

test('queued floods close the socket but keep the account place', async () => {
  const srv = await startWorld({ maxPlayers: 1, queueGraceMs: 5_000 });
  try {
    const a = await open(srv.url);
    const b = await open(srv.url);
    await hello(a, 'ann', { name: 'Ann' });
    await helloAndWait(b, 'bea', 'queue_status', { name: 'Bea' });
    b.send(encode('move', { x: 72, z: 72 }));
    b.send(encode('chat', { channel: 'world', text: 'hi' }));
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(b.readyState, 1, 'a stray action is dropped, not kicked');
    assert.equal(srv.world.joinQueue.size, 1);
    for (let i = 0; i < 20; i++) b.send(encode('chat', { channel: 'world', text: 'flood' }));
    await waitUntil(() => b.readyState !== 1);
    // Her end reads closed as soon as the server says so; the server's own end is a moment behind.
    await waitUntil(() => srv.world.joinQueue.entry(BEA)?.disconnectedAt);
    assert.equal(srv.world.joinQueue.size, 1);
    assert.ok(srv.world.joinQueue.entry(BEA)?.disconnectedAt);
    a.close();
  } finally {
    await srv.close();
  }
});

test('clients without idle caps are not idle-kicked', async () => {
  let t = Date.now();
  const srv = await startWorld({
    maxPlayers: 2,
    tickMs: 20,
    now: () => t,
    idleKickMs: 200,
    idleWarningMs: 80,
    idleKickLegacyMs: 0,
  });
  try {
    const a = await open(srv.url);
    const aMsgs = [];
    collect(a, aMsgs);
    await hello(a, 'ann', { name: 'Ann', caps: [] });
    t += 400;
    await new Promise((r) => setTimeout(r, 50));
    assert.ok(!aMsgs.some((m) => m.type === 'idle_warning' || m.type === 'idle_kick'));
    assert.ok(srv.world.byUser.get(ANN));
    a.close();
  } finally {
    await srv.close();
  }
});

test('IDLE_KICK_LEGACY_MS kicks old clients without idle_warning', async () => {
  let t = Date.now();
  const srv = await startWorld({
    maxPlayers: 1,
    tickMs: 20,
    now: () => t,
    idleKickMs: 200,
    idleWarningMs: 80,
    idleKickLegacyMs: 200,
  });
  try {
    const a = await open(srv.url);
    const b = await open(srv.url);
    const aMsgs = [];
    collect(a, aMsgs);
    await hello(a, 'ann', { name: 'Ann', caps: [] });
    await helloAndWait(b, 'bea', 'queue_status', { name: 'Bea' });
    const admitted = once(b, 'queue_admitted', 4000);
    t += 90;
    await new Promise((r) => setTimeout(r, 50));
    assert.ok(!aMsgs.some((m) => m.type === 'idle_warning' || m.type === 'idle_kick'));
    assert.ok(srv.world.byUser.get(ANN));
    t += 130;
    await waitUntil(() => !srv.world.byUser.get(ANN), 2000);
    assert.ok(!aMsgs.some((m) => m.type === 'idle_warning' || m.type === 'idle_kick'));
    await admitted;
    assert.ok(srv.world.byUser.get(BEA));
    b.close();
  } finally {
    await srv.close();
  }
});

test('queued hunters do not create a character until admitted', async () => {
  const persist = await openPersistence({ memory: true });
  let creates = 0;
  const origCreate = persist.createCharacter.bind(persist);
  persist.createCharacter = async (...args) => {
    creates += 1;
    return origCreate(...args);
  };
  const srv = await startWorld({ maxPlayers: 1, persist });
  try {
    const a = await open(srv.url);
    const b = await open(srv.url);
    await hello(a, 'ann', { name: 'Ann' });
    const afterAnn = creates;
    assert.ok(afterAnn >= 1);
    await helloAndWait(b, 'bea', 'queue_status', { name: 'Bea' });
    assert.equal(creates, afterAnn, 'Bea must not be created while queued');
    assert.equal((await persist.listCharacters(BEA)).length, 0);
    const welcome = once(b, 'welcome');
    a.close();
    const joined = await welcome;
    assert.equal(joined.you.name, 'Bea');
    assert.ok(creates > afterAnn);
    assert.equal((await persist.listCharacters(BEA)).length, 1);
    b.close();
  } finally {
    await srv.close();
  }
});

test('a queued resume keeps the stored hunter name and does not create', async () => {
  const persist = await openPersistence({ memory: true });
  let creates = 0;
  const origCreate = persist.createCharacter.bind(persist);
  persist.createCharacter = async (...args) => {
    creates += 1;
    return origCreate(...args);
  };
  const srv = await startWorld({ maxPlayers: 1, persist });
  try {
    const first = await open(srv.url);
    const welcome = await hello(first, 'bea', { name: 'Bea' });
    first.close();
    await waitUntil(() => !srv.world.byUser.has(BEA));
    assert.equal((await persist.listCharacters(BEA)).length, 1);

    const a = await open(srv.url);
    await hello(a, 'ann', { name: 'Ann' });
    const afterAnn = creates;
    const b = await open(srv.url);
    const status = await helloAndWait(b, 'bea', 'queue_status', {
      name: 'Zed',
      resume: welcome.resumeToken,
    });
    assert.equal(status.position, 1);
    assert.equal(creates, afterAnn, 'resume must not create while queued');
    assert.equal((await persist.listCharacters(BEA))[0].name, 'Bea');

    const admitted = once(b, 'queue_admitted');
    const again = once(b, 'welcome');
    a.close();
    await admitted;
    const joined = await again;
    assert.equal(joined.resumed, true);
    assert.equal(joined.you.name, 'Bea');
    assert.equal(srv.world.byUser.get(BEA).name, 'Bea');
    assert.equal(creates, afterAnn, 'resume must load the stored row, not create');
    assert.equal((await persist.listCharacters(BEA)).length, 1);
    b.close();
  } finally {
    await srv.close();
  }
});

void DAN;
