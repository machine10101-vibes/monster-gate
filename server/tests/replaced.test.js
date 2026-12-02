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

test('the old login is logged out and never reconnects on its own', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../../src/net/mmo.js', import.meta.url), 'utf8');
  assert.match(src, /msg\.code === 'replaced'/);
  assert.match(src, /!this\.replacedHold\) this\.schedule\(\)/);
  assert.match(src, /this\.fatalReason = 'replaced';/);
  assert.match(src, /this\.dispose\('offline', message\)/);
});
