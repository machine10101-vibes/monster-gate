import assert from 'node:assert/strict';
import { test } from 'node:test';

/**
 * A browser whose sign-in was revoked (another device signed in) must stop retrying
 * the account save and report `expired`, instead of looping forever behind
 * "awaiting database sync". Isolated test data only: no network, no live records.
 */

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
globalThis.sessionStorage = { getItem: () => null, setItem() {}, removeItem() {} };

let hunterCalls = 0;
let refreshCalls = 0;
let refreshStatus = 400;
globalThis.fetch = async (url, init = {}) => {
  const href = String(url);
  if (href.endsWith('supabase.json')) return { ok: true, json: async () => ({ url: 'https://test.supabase.co', key: 'publishable-test-key' }) };
  if (href.includes('/functions/v1/hunter')) {
    hunterCalls += 1;
    return { status: 401, json: async () => ({ error: 'Sign in again.' }) };
  }
  if (href.includes('grant_type=refresh_token')) {
    refreshCalls += 1;
    return {
      ok: false,
      status: refreshStatus,
      json: async () => ({ error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token: Refresh Token Not Found' }),
      text: async () => '{"error_code":"refresh_token_not_found"}',
    };
  }
  return { ok: false, status: 404, json: async () => ({}) };
};

const { schedulePush } = await import('../src/wallet/cloud.js');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 6000) => {
  const t0 = Date.now();
  while (!fn()) {
    if (Date.now() - t0 > ms) throw new Error('timed out');
    await wait(25);
  }
};

test('a revoked refresh token reports expired, keeps the outbox, and stops retrying', async () => {
  const session = {
    kind: 'email',
    userId: '00000000-0000-4000-8000-0000000000e1',
    accessToken: 'revoked-access',
    refreshToken: 'revoked-refresh',
    expiresAt: new Date(Date.now() + 3600e3).toISOString(),
  };
  const outbox = `mg-cloud-outbox:${session.userId}`;
  const results = [];
  schedulePush(session, { chars: [{ id: 'a', gold: 7 }], savedAt: 5000 }, (r) => results.push(r));
  await until(() => results.length >= 1);
  assert.equal(results[0].error, true);
  assert.equal(results[0].expired, true, 'the game is told the sign-in ended');
  assert.ok(localStorage.getItem(outbox), 'the unsent hunt stays in the outbox on this device');
  const before = hunterCalls + refreshCalls;
  await wait(2600); // longer than the first retry delay
  assert.equal(hunterCalls + refreshCalls, before, 'no retry loop against a dead token');
  assert.equal(results.length, 1);
});

test('an auth server outage (5xx) is not treated as an ended sign-in', async () => {
  refreshStatus = 503;
  const session = {
    kind: 'email',
    userId: '00000000-0000-4000-8000-0000000000e2',
    accessToken: 'access',
    refreshToken: 'refresh',
    expiresAt: new Date(Date.now() + 3600e3).toISOString(),
  };
  const results = [];
  schedulePush(session, { chars: [{ id: 'b', gold: 1 }], savedAt: 6000 }, (r) => results.push(r));
  await until(() => results.length >= 1);
  assert.equal(results[0].error, true);
  assert.notEqual(results[0].expired, true, 'a transient outage keeps retrying');
  // Let the queued retry end on a revoked token so the queue goes quiet.
  refreshStatus = 400;
  await until(() => results.some((r) => r.expired), 8000);
});
