import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { claimSignupReferral } from '../supabase/functions/_shared/referrals.js';
import { referralPayoutAddress, referralPayoutProblem, groupReferralPayouts } from '../supabase/functions/_shared/subscriptions.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const CRO_A = '0x' + 'a'.repeat(40);
const CRO_B = '0x' + 'b'.repeat(40);

test('sign-up attaches the referral link to the new account at once', async () => {
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body), auth: init.headers.authorization });
    return { ok: true, json: async () => ({ ok: true }) };
  };
  const result = await claimSignupReferral('user-1', ' dragon-slayer ', { url: 'https://x.supabase.co', serviceKey: 'svc', fetchFn });
  assert.deepEqual(result, { ok: true, reason: null });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://x.supabase.co/rest/v1/rpc/claim_referral');
  assert.deepEqual(calls[0].body, { p_user_id: 'user-1', p_code: 'DRAGONSLAYER' });
  assert.equal(calls[0].auth, 'Bearer svc');

  // No code, a code that cannot be one, or no answer: nothing is sent or nothing breaks the sign-up.
  assert.equal(await claimSignupReferral('user-1', '', { url: 'u', serviceKey: 's', fetchFn }), null);
  assert.equal(await claimSignupReferral('user-1', 'ab', { url: 'u', serviceKey: 's', fetchFn }), null);
  assert.equal(calls.length, 1);
  assert.equal(await claimSignupReferral('user-1', 'ABCD2345', { url: 'u', serviceKey: 's', fetchFn: async () => { throw new Error('down'); } }), null);
  assert.equal(await claimSignupReferral('user-1', 'ABCD2345', { url: 'u', serviceKey: 's', fetchFn: async () => ({ ok: false }) }), null);
  assert.deepEqual(await claimSignupReferral('user-1', 'ABCD2345', {
    url: 'u', serviceKey: 's', fetchFn: async () => ({ ok: true, json: async () => ({ ok: false, reason: 'self' }) }),
  }), { ok: false, reason: 'self' });

  const signup = src('../supabase/functions/signup/index.ts');
  assert.match(signup, /claimSignupReferral\(user\.id, body\.ref, \{ url, serviceKey: key \}\)/);
  assert.match(src('../src/site/signup.js'), /ref: referral\(\) \|\| undefined/);
  assert.match(src('../src/wallet/account.js'), /JSON\.stringify\(\{ email, password, ref: pendingReferralCode\(\) \|\| undefined \}\)/);
});

test('the landing sign-up form sends the kept referral code', async () => {
  globalThis.__MG_SITE_TEST__ = true;
  const { createAccount } = await import('../src/site/signup.js');
  let sent = null;
  const fetchFn = async (_url, init) => { sent = JSON.parse(init.body); return { ok: true, status: 200 }; };
  const config = async () => ({ url: 'https://x.supabase.co', key: 'anon' });
  assert.deepEqual(await createAccount('a@b.co', 'password1', { fetchFn, config, referral: () => 'K7QW3MZP' }), { ok: true, email: 'a@b.co' });
  assert.deepEqual(sent, { email: 'a@b.co', password: 'password1', ref: 'K7QW3MZP' });
  await createAccount('a@b.co', 'password1', { fetchFn, config, referral: () => '' });
  assert.deepEqual(sent, { email: 'a@b.co', password: 'password1' }, 'no ref key without a code');
});

test('claiming the same referral code again is applied, not refused', () => {
  const edge = src('../supabase/functions/membership/index.ts');
  assert.match(edge, /if\(data\?\.reason==="already_referred"\)\{[\s\S]*?\.from\("referrals"\)\.select\("code"\)\.eq\("referee_id",id\)[\s\S]*?if\(mine\?\.code===code\)return out\(\{ok:true,reason:null\}\)/);
});

test('a code another player has already used stays theirs when they change it', () => {
  const edge = src('../supabase/functions/membership/index.ts');
  const setCode = edge.slice(edge.indexOf('async function setReferralCode'), edge.indexOf('async function hunterName'));
  assert.match(setCode, /\.from\("referrals"\)\.select\("referee_id"\)\.eq\("code",code\)\.neq\("referrer_id",id\)\.limit\(1\)/);
  // The check runs before both the availability answer and the save.
  assert.ok(setCode.indexOf('.neq("referrer_id",id)') < setCode.indexOf('if(b.check)'));
});

test('a referral payout is recorded only against the wallet that was shown and paid', () => {
  const wallets = new Map([['x', { payout_cro_address: CRO_A }]]);
  const rows = [
    { id: 'r1', referrer_id: 'x', chain: 'cro', status: 'pending', payout_address: CRO_B },
    { id: 'r2', referrer_id: 'x', chain: 'cro', status: 'pending', payout_address: null },
  ];
  assert.equal(referralPayoutAddress(rows[0], wallets), CRO_A, 'the wallet connected now wins');
  assert.equal(referralPayoutAddress(rows[0], new Map()), CRO_B, 'else the wallet it was booked to');
  assert.equal(referralPayoutProblem(rows, wallets, CRO_A, 2), '');
  assert.match(referralPayoutProblem(rows, wallets, CRO_B, 2), /changed their payout wallet/);
  assert.match(referralPayoutProblem(rows, wallets, '', 2), /Reload the ledger/);
  assert.match(referralPayoutProblem(rows.slice(0, 1), wallets, CRO_A, 2), /no longer owed/);
  assert.match(referralPayoutProblem([{ ...rows[0], status: 'paid' }, rows[1]], wallets, CRO_A, 2), /already recorded/);
  assert.match(referralPayoutProblem([rows[0], { ...rows[1], referrer_id: 'y' }], wallets, CRO_A, 2), /different lines/);
  // The ledger line shows the same wallet the check expects.
  const [line] = groupReferralPayouts(rows.map((r) => ({ ...r, amount_atomic: '1000', usd_amount: '0.1' })), wallets, new Map());
  assert.equal(line.address, CRO_A);

  const admin = src('../supabase/functions/admin/index.ts');
  const mark = admin.slice(admin.indexOf('async function markReferralPaid'), admin.indexOf('async function statsGet'));
  assert.match(mark, /referralPayoutProblem\(rows\.data \|\| \[\], wallets, String\(body\.address \|\| ""\), ids\.length\)/);
  assert.ok(mark.indexOf('referralPayoutProblem') < mark.indexOf('mark_referral_rewards_paid'));
  assert.match(src('../src/admin/api.js'), /op: 'referral_paid', rewardIds, payoutTx, address/);
});

test('the referral page and Gate Pass say slot purchases count, and removing a payout wallet asks first', () => {
  const page = src('../src/referral/page.js');
  assert.match(page, /buys a Gate Pass or a character slot/);
  assert.match(page, /remove\.textContent = 'Confirm remove'/);
  assert.match(src('../src/wallet/membership.js'), /before your first Gate Pass or character slot purchase/);
});
