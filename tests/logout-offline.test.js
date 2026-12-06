import test from 'node:test';
import assert from 'node:assert/strict';
import { MmoClient } from '../src/net/mmo.js';

function link(state = {}) {
  const c = Object.create(MmoClient.prototype);
  Object.assign(c, { closed: false, fatal: false, replacedHold: false, authHold: false, ws: null, you: null }, state);
  return c;
}
const ready = { ws: { readyState: 1 }, you: { guest: false } };

test('waitForWorld resolves true at once while World 1 is signed in', async () => {
  assert.equal(await link(ready).waitForWorld(5000), true);
});

test('waitForWorld gives up at once while the link is held and will not come back by itself', async () => {
  for (const hold of [{ replacedHold: true }, { authHold: true }, { fatal: true }, { closed: true }]) {
    const t = Date.now();
    assert.equal(await link(hold).waitForWorld(5000), false);
    assert.ok(Date.now() - t < 100, JSON.stringify(hold));
  }
});

test('waitForWorld resolves true when the link comes back in time, false when it does not', async () => {
  const back = link();
  setTimeout(() => Object.assign(back, ready), 300);
  assert.equal(await back.waitForWorld(3000), true);
  const t = Date.now();
  assert.equal(await link().waitForWorld(600), false);
  assert.ok(Date.now() - t < 1500);
});
