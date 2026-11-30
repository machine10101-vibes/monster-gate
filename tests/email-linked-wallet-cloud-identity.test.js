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
