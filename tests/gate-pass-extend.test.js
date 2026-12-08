import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  gatePassAccountCopy,
  gatePassKind,
  previewStatusFor,
} from '../src/wallet/gatePassCopy.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const now = Date.parse('2026-12-08T12:00:00Z');

test('Gate Pass copy covers active, expired, and never-had states', () => {
  const active = gatePassAccountCopy(previewStatusFor('active', now), now);
  assert.equal(gatePassKind(previewStatusFor('active', now), now), 'active');
  assert.match(active.status, /Active until/);
  assert.equal(active.buyLabel, 'Extend pass');
  assert.equal(active.codeLabel, 'Enter a 10-day code');

  const expired = gatePassAccountCopy(previewStatusFor('expired', now), now);
  assert.equal(expired.kind, 'expired');
  assert.match(expired.status, /Expired /);
  assert.equal(expired.buyLabel, 'Buy Membership');
  assert.equal(expired.codeLabel, 'Enter a 10-day code');

  const never = gatePassAccountCopy(previewStatusFor('never', now), now);
  assert.equal(never.kind, 'never');
  assert.match(never.status, /No Gate Pass on this account/);
  assert.equal(never.buyLabel, 'Buy Membership');
  assert.equal(never.codeLabel, 'Enter a 10-day code');
});

test('world join still skips the overlay for an active pass unless Extend is requested', () => {
  const membership = src('../src/wallet/membership.js');
  assert.match(membership, /if \(status\.active && !openAnyway\) return true/);
  assert.match(membership, /export function extendMembership/);
  assert.match(membership, /forceOpen: true/);
  assert.match(membership, /consumeGateIntent\(\)/);
  assert.match(membership, /intent === 'extend'/);
});

test('expired and never-had accounts still sign in; only World 1 join checks the pass', () => {
  const main = src('../src/main.js');
  const account = src('../src/wallet/account.js');
  assert.match(main, /const allowed = await ensureMembership\(account, this\)/);
  assert.match(main, /this\.openSocialSignIn\(\)/);
  assert.doesNotMatch(account, /ensureMembership/);
  assert.match(account, /functions\/v1\/signup/);
  assert.match(src('../src/wallet/membership.js'), /codeBody\.hidden = false/);
  assert.match(src('../src/wallet/gatePassCopy.js'), /Enter a 10-day code/);
  assert.match(src('../src/wallet/membership.js'), /codeHeading\.textContent = copy\.codeLabel/);
});

test('redeem still uses op redeem and then re-reads membership status', () => {
  const membership = src('../src/wallet/membership.js');
  assert.match(membership, /post\(currentSession, \{ op: 'redeem', code \}\)/);
  assert.match(membership, /post\(currentSession, \{ op: 'status' \}\)/);
  assert.match(membership, /10 days added\. Your Gate Pass is active until/);
  assert.match(membership, /paintAccountStatus\(\)/);
});

test('server redeem and paid plans stack onto remaining time (MG Developer #2 confirmed)', () => {
  const pass = src('../supabase/migrations/20261124122703_admin_account_access_facts.sql');
  const paid = src('../supabase/migrations/20261205200000_gate_pass_multichain_referrals.sql');
  assert.match(pass, /expires_at = greatest\(public\.memberships\.expires_at, now\(\)\) \+ interval '10 days'/);
  assert.match(paid, /expires_at = greatest\(public\.memberships\.expires_at, now\(\)\) \+ make_interval\(days => q\.duration_days\)/);
  assert.match(src('../supabase/functions/membership/index.ts'), /op==="redeem"\)return redeemPassCode/);
});
