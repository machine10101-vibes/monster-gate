import test from 'node:test';
import assert from 'node:assert/strict';
import { cloudHuntAllowed } from '../src/wallet/cloud.js';

test('email account is the cloud-save identity, including a linked Klever wallet', () => {
  const emailSession = { kind: 'email', userId: 'account-123', accessToken: 'test-token' };
  const linkedWalletSession = { ...emailSession, address: 'klv1linkedwallet', linkedWallet: 'klv1linkedwallet' };
  assert.equal(cloudHuntAllowed(emailSession), true);
  assert.equal(cloudHuntAllowed(linkedWalletSession), true);
});

test('wallet-only and guest sessions cannot create a separate cloud-save identity', () => {
  assert.equal(cloudHuntAllowed({ kind: 'wallet', address: 'klv1unlinked' }), false);
  assert.equal(cloudHuntAllowed({ kind: 'guest', address: 'guest:local' }), false);
  assert.equal(cloudHuntAllowed(null), false);
});

test('superseded pending save reports failure and retains the newest outbox snapshot', async () => {
  const { schedulePush } = await import('../src/wallet/cloud.js');
  const session = { kind: 'email', userId: 'queue-test-account', accessToken: 'test-token' };
  const store = new Map();
  const originalStorage = globalThis.localStorage;
  const originalSetTimeout = globalThis.setTimeout;
  const originalClearTimeout = globalThis.clearTimeout;
  let firstResult = null;
  try {
    globalThis.localStorage = {
      getItem: key => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, value),
      removeItem: key => store.delete(key),
    };
    // Keep this a unit test: no network call or actual cloud write.
    globalThis.setTimeout = () => 1;
    globalThis.clearTimeout = () => {};
    schedulePush(session, { savedAt: 1, gold: 10 }, result => { firstResult = result; });
    schedulePush(session, { savedAt: 2, gold: 20 }, () => {});
    assert.deepEqual(firstResult, { error: true, superseded: true });
    assert.deepEqual(JSON.parse(store.get('mg-cloud-outbox:queue-test-account')), { savedAt: 2, gold: 20 });
  } finally {
    globalThis.localStorage = originalStorage;
    globalThis.setTimeout = originalSetTimeout;
    globalThis.clearTimeout = originalClearTimeout;
  }
});
