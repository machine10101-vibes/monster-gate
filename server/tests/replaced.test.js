import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startWorld, open, collect, hello, waitUntil, ANN } from './lib/helpers.js';

test('a second login tells the first socket it was replaced, so it does not bounce back', async () => {
  const srv = await startWorld();
  try {
    const a = await open(srv.url);
    const aMsgs = [];
    collect(a, aMsgs);
    await hello(a, 'ann', { name: 'Ann' });
    const closed = new Promise((resolve) => a.on('close', resolve));
    const b = await open(srv.url);
    await hello(b, 'ann', { name: 'Ann' });
    await closed;
    await waitUntil(() => aMsgs.some((m) => m.type === 'error' && m.code === 'replaced'));
    assert.ok(srv.world.byUser.get(ANN) && !srv.world.byUser.get(ANN).gone, 'the newest socket owns the hunter');
    assert.equal(b.readyState, 1, 'the new socket stays open');
    b.close();
  } finally {
    await srv.close();
  }
});

test('the old login is logged out, never reconnects on its own, and Reconnect is a fresh login', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../../src/net/mmo.js', import.meta.url), 'utf8');
  assert.match(src, /msg\.code === 'replaced'/);
  assert.match(src, /!this\.replacedHold\) this\.schedule\(\)/);
  assert.match(src, /this\.setStatus\('offline', message\)/);
  assert.match(src, /this\.replacedHold = false;\n\s+this\.resumeToken = '';/);
});

test('a replaced device reconnecting on its own is refused and does not kick the new login', async () => {
  const { once } = await import('./lib/helpers.js');
  const srv = await startWorld();
  try {
    const a = await open(srv.url);
    const welcomeA = await hello(a, 'ann', { name: 'Ann' });
    const b = await open(srv.url);
    const bMsgs = [];
    collect(b, bMsgs);
    await hello(b, 'ann', { name: 'Ann' });
    // The old device comes back with its old resume token, as an automatic reconnect does.
    const a2 = await open(srv.url);
    const a2Msgs = [];
    collect(a2, a2Msgs);
    const { encode } = await import('../protocol.js');
    a2.send(encode('hello', { token: 'ann', name: 'Ann', resume: welcomeA.resumeToken }));
    await waitUntil(() => a2Msgs.some((m) => m.type === 'error' && m.code === 'replaced'));
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(b.readyState, 1, 'the new login stays connected');
    assert.ok(!bMsgs.some((m) => m.type === 'error' && m.code === 'replaced'), 'the new login was not kicked');
    // A deliberate fresh login on the old device (no resume token) still takes over.
    const a3 = await open(srv.url);
    await hello(a3, 'ann', { name: 'Ann' });
    await waitUntil(() => bMsgs.some((m) => m.type === 'error' && m.code === 'replaced'));
    a3.close();
    void once;
  } finally {
    await srv.close();
  }
});
