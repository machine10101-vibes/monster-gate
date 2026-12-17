import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  PAY_CHAINS, quoteAtomic, formatUnits, decimalUnits, paymentMemo, utf8Hex, hexUtf8, quoteIdFromMemo,
  normalizePayer, normalizeTxId, parseCryptoComTicker, parseCoinbaseSpot, readCronosTransfer,
  readSolanaTransfer, transferPaysQuote,
} from '../supabase/functions/_shared/payChains.js';
import {
  normalizeReferralCode, makeReferralCode, referralReward, summarizeReferrals,
} from '../supabase/functions/_shared/referrals.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const QUOTE = '1b4e28ba-2fa1-4d3b-a3f5-ef19b5a7633b';
const CRO_PAYER = '0x1234567890abcdef1234567890abcdef12345678';
const SOL_PAYER = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';
const now = Date.parse('2026-12-05T10:00:00Z');
const quote = (chain, extra = {}) => ({
  id: QUOTE, chain, used_at: null,
  payer_address: chain === 'cro' ? CRO_PAYER : SOL_PAYER,
  amount_atomic: chain === 'cro' ? '1411290000000000000000' : '87199000',
  created_at: '2026-12-05T09:58:00Z', expires_at: '2026-12-05T10:08:00Z', ...extra,
});

test('the vaults are the addresses the guild gave us', () => {
  assert.equal(PAY_CHAINS.cro.receiver, '0x68a42935ee376ef1442581FDd23A021055966cca'.toLowerCase());
  assert.equal(PAY_CHAINS.sol.receiver, '6dmC3FVKFiqFjJNmo5oSHwBdKtk7Jbr46B7rFaB63hkM');
  assert.equal(PAY_CHAINS.klv.receiver, 'klv1mhrz0thhdsu4rznyfa27c9jr8hwtnf9f4sf8ef2kajgkup4sdhyqfs0wtv');
  assert.equal(PAY_CHAINS.cro.chainId, 25);
});

test('quotes round up to 6 places in each token\'s own units', () => {
  // $48 at $0.034 / CRO = 1411.764705… CRO → 1411.764706 CRO in wei
  assert.equal(quoteAtomic(48, 0.034, 18), 1_411_764_706n * 10n ** 12n);
  assert.equal(quoteAtomic(5, 57.34, 9), 87_200n * 1000n);
  assert.equal(quoteAtomic(5, 0.002, 6), 2_500_000_000n);
  assert.throws(() => quoteAtomic(5, 0, 9));
  assert.equal(decimalUnits(quoteAtomic(48, 0.034, 18), 18), '1411.764706');
  assert.equal(formatUnits('1411764706000000000000', 18), '1,411.7647');
  assert.equal(formatUnits(0, 9), '0.00');
});

test('memo round-trips through EVM data and rejects anything else', () => {
  const memo = paymentMemo(QUOTE);
  assert.equal(memo, `MG-GATEPASS:${QUOTE}`);
  assert.equal(hexUtf8(utf8Hex(memo)), memo);
  assert.equal(quoteIdFromMemo(memo), QUOTE);
  assert.equal(quoteIdFromMemo(`x${memo}`), '');
  assert.equal(quoteIdFromMemo('MG-GATEPASS:not-a-uuid'), '');
  assert.throws(() => paymentMemo('nope'));
});

test('addresses and transaction ids are normalised per chain', () => {
  assert.equal(normalizePayer('cro', CRO_PAYER.toUpperCase().replace('0X', '0x')), CRO_PAYER);
  assert.equal(normalizePayer('cro', '0x123'), '');
  assert.equal(normalizePayer('sol', SOL_PAYER), SOL_PAYER);
  assert.equal(normalizePayer('sol', 'O0Il'), '');
  assert.equal(normalizeTxId('cro', 'AB'.repeat(32)), `0x${'ab'.repeat(32)}`);
  assert.equal(normalizeTxId('sol', '5'.repeat(88)), '5'.repeat(88));
  assert.equal(normalizeTxId('klv', 'f'.repeat(64)), 'f'.repeat(64));
});

test('price feeds: Crypto.com primary, stale or broken data refused', () => {
  const ticker = { result: { data: [{ i: 'CRO_USD', a: '0.03406', t: now - 5000 }] } };
  assert.equal(parseCryptoComTicker(ticker, 'CRO_USD', now).price, 0.03406);
  assert.equal(parseCryptoComTicker(ticker, 'SOL_USD', now), null);
  assert.equal(parseCryptoComTicker({ result: { data: [{ i: 'CRO_USD', a: '0.03', t: now - 3_600_000 }] } }, 'CRO_USD', now), null);
  assert.equal(parseCryptoComTicker({ result: { data: [{ i: 'CRO_USD', a: '-1', t: now }] } }, 'CRO_USD', now), null);
  assert.equal(parseCoinbaseSpot({ data: { amount: '57.3' } }).price, 57.3);
  assert.equal(parseCoinbaseSpot({}), null);
});

const croTx = (over = {}) => ({
  tx: {
    hash: `0x${'a'.repeat(64)}`, from: CRO_PAYER, to: PAY_CHAINS.cro.receiver, chainId: '0x19',
    value: `0x${(1411290000000000000000n).toString(16)}`, input: utf8Hex(paymentMemo(QUOTE)), blockNumber: '0x10', ...over.tx,
  },
  receipt: { status: '0x1', ...over.receipt },
  block: { timestamp: `0x${Math.floor(Date.parse('2026-12-05T10:01:00Z') / 1000).toString(16)}`, ...over.block },
});

test('a Cronos transfer pays only its own quote, from the quoted wallet, in full and on time', () => {
  const hash = `0x${'a'.repeat(64)}`;
  const t = readCronosTransfer(croTx(), hash);
  assert.equal(t.quoteId, QUOTE);
  assert.equal(t.payer, CRO_PAYER);
  assert.deepEqual(transferPaysQuote(t, quote('cro'), now), { ok: true });
  assert.equal(readCronosTransfer({ tx: null }, hash).pending, true);
  assert.equal(readCronosTransfer({ tx: { ...croTx().tx, blockNumber: null } }, hash).pending, true);
  assert.match(readCronosTransfer(croTx({ receipt: { status: '0x0' } }), hash).error, /failed/);
  assert.match(readCronosTransfer(croTx({ tx: { to: CRO_PAYER } }), hash).error, /vault/);
  assert.match(readCronosTransfer(croTx({ tx: { input: '0x' } }), hash).error, /reference/);
  assert.match(readCronosTransfer(croTx({ tx: { chainId: '0x1' } }), hash).error, /Cronos mainnet/);
  assert.equal(transferPaysQuote({ ...t, amount: t.amount - 1n }, quote('cro'), now).ok, false);
  assert.equal(transferPaysQuote({ ...t, payer: `0x${'9'.repeat(40)}` }, quote('cro'), now).ok, false);
  assert.equal(transferPaysQuote(t, quote('cro', { id: '00000000-0000-4000-8000-000000000000' }), now).ok, false);
  assert.equal(transferPaysQuote({ ...t, txMillis: Date.parse('2026-12-05T11:00:00Z') }, quote('cro'), now + 3_600_000).ok, false, 'sent long after the quote expired');
  assert.equal(transferPaysQuote(t, null, now).ok, false, 'someone else\'s quote is not found for this account');
});

const solTx = (over = {}) => ({
  blockTime: Math.floor(Date.parse('2026-12-05T10:01:00Z') / 1000),
  meta: { err: null, ...over.meta },
  transaction: {
    signatures: ['5'.repeat(88)],
    message: {
      accountKeys: [{ pubkey: SOL_PAYER, signer: true }, { pubkey: PAY_CHAINS.sol.receiver }],
      instructions: over.instructions || [
        { program: 'spl-memo', programId: 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr', parsed: paymentMemo(QUOTE) },
        { program: 'system', programId: '11111111111111111111111111111111', parsed: { type: 'transfer', info: { source: SOL_PAYER, destination: PAY_CHAINS.sol.receiver, lamports: 87199000 } } },
      ],
    },
  },
});

test('a Solana transfer pays only its own quote, with the memo, from the fee payer', () => {
  const sig = '5'.repeat(88);
  const t = readSolanaTransfer(solTx(), sig);
  assert.equal(t.amount, 87199000n);
  assert.deepEqual(transferPaysQuote(t, quote('sol'), now), { ok: true });
  assert.equal(readSolanaTransfer(null, sig).pending, true);
  assert.match(readSolanaTransfer(solTx({ meta: { err: { InstructionError: [0, 'x'] } } }), sig).error, /failed/);
  assert.match(readSolanaTransfer(solTx({ instructions: [solTx().transaction.message.instructions[1]] }), sig).error, /reference/);
  assert.match(readSolanaTransfer(solTx({ instructions: [solTx().transaction.message.instructions[0]] }), sig).error, /vault/);
  assert.match(readSolanaTransfer(solTx(), '6'.repeat(88)).error, /signature/);
});

test('referral codes, the 5% share and the referral page summary', () => {
  assert.equal(normalizeReferralCode(' abcd-efgh '), 'ABCDEFGH');
  assert.equal(normalizeReferralCode('ABC'), '', 'too short');
  assert.equal(normalizeReferralCode('A'.repeat(17)), '', 'too long');
  assert.equal(normalizeReferralCode('hunter-gate'), 'HUNTERGATE', 'custom codes are allowed');
  assert.match(makeReferralCode([0, 1, 2, 3, 255, 254, 31, 32]), /^[A-HJ-NP-Z2-9]{8}$/);
  assert.equal(referralReward('1411290000000000000000'), 70564500000000000000n);
  assert.equal(referralReward(19), 0n);
  const s = summarizeReferrals({
    referrals: [{ referee_id: 'a', created_at: '2026-12-01T00:00:00Z' }, { referee_id: 'b', created_at: '2026-12-02T00:00:00Z' }],
    names: { a: 'Brakka', b: '' },
    memberships: [{ user_id: 'a', expires_at: '2027-01-01T00:00:00Z' }],
    rewards: [
      { referee_id: 'a', chain: 'cro', amount_atomic: '70564500000000000000', usd_amount: '2.40', status: 'pending' },
      { referee_id: 'a', chain: 'klv', amount_atomic: '125000000', usd_amount: '0.25', status: 'paid' },
      { referee_id: 'b', chain: 'sol', amount_atomic: '4359950', usd_amount: '0.25', status: 'forfeited' },
    ],
    now,
  });
  assert.equal(s.rate, 5);
  assert.deepEqual(s.referees.map((r) => [r.name, r.active, r.earnedUsd, r.forfeitedUsd]), [['Brakka', true, 2.65, 0], ['New hunter', false, 0, 0.25]]);
  assert.equal(s.totals.earnedUsd, 2.65);
  assert.equal(s.totals.paidUsd, 0.25);
  assert.equal(s.totals.pendingUsd, 2.4);
  assert.equal(s.totals.forfeitedUsd, 0.25);
  assert.equal(s.totals.byChain.cro.pending, '70.5645');
  assert.equal(s.totals.byChain.klv.paid, '125.00');
  assert.equal(s.totals.byChain.sol.forfeited, '0.0043');
  assert.ok(!JSON.stringify(s).includes('"a"'), 'referee ids never reach the page');
});

test('the edge function routes CRO and SOL through on-chain checks and one activation path', () => {
  const edge = src('../supabase/functions/membership/index.ts');
  assert.match(edge, /db\.rpc\("activate_membership_payment"/);
  assert.doesNotMatch(edge, /db\.rpc\("activate_membership_service"/);
  assert.match(edge, /transferPaysQuote\(transfer,q\)/);
  assert.match(edge, /\.eq\("id",transfer\.quoteId\)\.eq\("user_id",id\)/, 'the memo quote must belong to the signed-in account');
  for (const op of ['referral', 'referral-claim', 'referral-payout', 'blockhash']) assert.ok(edge.includes(`"${op}"`), op);
  const sql = src('../supabase/migrations/20261205090426_gate_pass_multichain_referrals.sql');
  assert.match(sql, /floor\(v_quoted \* 5 \/ 100\)/);
  assert.match(sql, /case when v_payout is null then 'forfeited' else 'pending' end/);
  assert.match(sql, /p_amount_atomic < v_quoted/);
  assert.match(sql, /already_subscribed/);
});

test('the guild ledger keeps KLV totals KLV-only and adds CRO and SOL, and groups payouts owed', async () => {
  const { summarizeSubscriptions, groupReferralPayouts } = await import('../supabase/functions/_shared/subscriptions.js');
  const s = summarizeSubscriptions({
    memberships: [],
    payments: [
      { user_id: 'a', amount_atomic: '100000000', created_at: '2026-12-02T00:00:00Z' },
      { user_id: 'b', chain: 'cro', amount_atomic: '1411290000000000000000', created_at: '2026-12-03T00:00:00Z' },
      { user_id: 'c', chain: 'sol', amount_atomic: '87200000', created_at: '2026-11-03T00:00:00Z' },
    ],
    now,
  });
  assert.equal(s.totalKlv, '100.00');
  assert.equal(s.payingAccounts, 3);
  assert.equal(s.chains.cro.total, '1,411.29');
  assert.equal(s.chains.cro.month, '1,411.29');
  assert.equal(s.chains.sol.month, '0.00');
  assert.equal(s.chains.sol.payments, 1);
  const owed = groupReferralPayouts([
    { id: 'r1', referrer_id: 'x', chain: 'cro', amount_atomic: '1000000000000000000', usd_amount: '0.25', payout_address: '0xold' },
    { id: 'r2', referrer_id: 'x', chain: 'cro', amount_atomic: '500000000000000000', usd_amount: '0.25' },
  ], new Map([['x', { payout_cro_address: CRO_PAYER }]]), new Map([['x', 'Brakka']]));
  assert.deepEqual(owed.map((g) => [g.referrer, g.symbol, g.amount, g.usd, g.address, g.rewardIds.join()]), [['Brakka', 'CRO', '1.50', 0.5, CRO_PAYER, 'r1,r2']]);
});

test('the Gate Pass window has KLV, CRO, SOL and DASH logo buttons under "Pay with" that switch the payment option', () => {
  const gate = src('../src/wallet/membership.js');
  assert.match(gate, /node\('span', 'mg-gatepass-sectionlabel', 'Pay with'\)/);
  assert.match(gate, /for \(const id of onlyChain \? \[onlyChain\] : \['klv', 'cro', 'sol', 'dash'\]\)/);
  assert.match(gate, /tokenLogoImg\(id, 34, 'mg-gatepass-paylogo'\)/);
  assert.match(gate, /button\.addEventListener\('click', \(\) => switchChain\(id\)\)/);
  assert.match(gate, /paymentPanel\.append\([^)]*footnote, payWith, dashPanel\)/, 'Pay with sits at the bottom of the Gate Pass (the DASH panel is ordered above it in CSS)');
  assert.match(src('../src/wallet/membership.css'), /\.mg-gatepass-payment-panel > \.mg-gatepass-paywith \{ order:1; \}/);
  assert.match(gate, /post\(currentSession, \{ op: 'quote', product, chain, plan: requestedPlanId, \.\.\.\(needsWallet\(chain\) \? \{ payerAddress: chainWallets\[chain\] \} : \{\}\) \}\)/);
  assert.match(gate, /: \{ op: 'watch', chain, txHash: paymentHash \};/);
  const pay = src('../src/wallet/chainPay.js');
  assert.match(pay, /CRO_VAULT = '0x68a42935ee376ef1442581fdd23a021055966cca'/);
  assert.match(pay, /SOL_VAULT = '6dmC3FVKFiqFjJNmo5oSHwBdKtk7Jbr46B7rFaB63hkM'/);
  assert.match(pay, /data: quote\.memoHex/, 'the CRO transfer carries the quote memo');
  assert.match(pay, /new TransactionInstruction\(\{ programId: new PublicKey\(MEMO_PROGRAM\)/, 'the SOL transfer carries the quote memo');
  const logos = src('../src/ui/tokenLogos.js');
  assert.match(logos, /cro-logo\.png/);
  assert.match(logos, /sol-logo\.png/);
  assert.match(logos, /dash-logo\.png/);
});

test('Settings opens the referral page, which shows the link, referrals, totals and payout wallets', () => {
  const hud = src('../src/ui/hud.js');
  // The Game Menu holds the button; the HUD opens the page.
  assert.match(src('../src/ui/options.js'), /button\('Refer & Earn', \{ id: 'set-referral', className: 'gm-btn', onClick: \(\) => open\('referral'\) \}\)/);
  assert.match(hud, /name === 'referral'/);
  assert.match(hud, /import\('\.\.\/referral\/page\.js'\)/);
  const page = src('../src/referral/page.js');
  assert.match(page, /request\(\{ op: 'referral' \}\)/);
  assert.match(page, /op: 'referral-payout', payout: \{ \[chain\]: address \}/);
  for (const text of ['Payout wallets', 'Hunters referred', 'Total earned', 'Received', 'Copy link', 'Customize code']) assert.ok(page.includes(text), text);
  assert.match(page, /connectCronosWallet\(\{ switchChain: false \}\)/);
  assert.match(page, /connectSolanaWallet\(\)/);
  assert.match(src('../src/main.js'), /captureReferralFromUrl\(\);/);
  assert.match(src('../src/wallet/membership.js'), /let currentSession = await claimPendingReferral\(session\);/);
});

test('a ?ref= link is kept on this device, cleaned from the address bar and turned back into a link', async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  let replaced = '';
  globalThis.history = { state: null, replaceState: (_s, _t, url) => { replaced = url; } };
  try {
    const { captureReferralFromUrl, pendingReferralCode, clearPendingReferral, referralLink } = await import('../src/referral/capture.js');
    assert.equal(captureReferralFromUrl({ search: '?debug=1&ref=k7qw-3mzp', pathname: '/', hash: '' }), 'K7QW3MZP');
    assert.equal(replaced, '/?debug=1');
    assert.equal(pendingReferralCode(), 'K7QW3MZP');
    assert.equal(pendingReferralCode(Date.now() + 31 * 86_400_000), '', 'expires after 30 days');
    clearPendingReferral();
    assert.equal(pendingReferralCode(), '');
    assert.equal(captureReferralFromUrl({ search: '?ref=bad', pathname: '/', hash: '' }), '');
    assert.equal(pendingReferralCode(), '');
    assert.equal(referralLink('K7QW3MZP', { origin: 'https://monstergate.online' }), 'https://monstergate.online/?ref=K7QW3MZP');
  } finally {
    delete globalThis.localStorage;
    delete globalThis.history;
  }
});

test('the guild ledger lists referral payouts owed and records them as paid', () => {
  const view = src('../src/admin/view.js');
  assert.match(view, /Referral payouts owed/);
  assert.match(view, /data-payout-index="\$\{i\}"/);
  assert.match(src('../src/admin/main.js'), /markReferralPaid\(session, group\.rewardIds, tx, group\.address\)/);
  assert.match(src('../supabase/functions/admin/index.ts'), /if \(body\.op === "referral_paid"\) \{[\s\S]*?user\.role !== "master"/);
});

test('the Gate Pass window has a referral code box for newcomers, under the free pass code', async () => {
  const gate = src('../src/wallet/membership.js');
  // Shown for the Gate Pass, not for character slot or mount purchases (one-time buys).
  assert.match(gate, /\.\.\.\(oneTime \? \[\] : \[codePanel, referPanel\]\)/);
  assert.match(gate, /const oneTime = isSlot \|\| !!mount;/);
  assert.match(gate, /Invited by a player\? Enter their referral code/);
  // Typed codes go through the same server claim as ?ref= links, normalised like them.
  assert.match(gate, /const code = normalizeCode\(referInput\.value\);/);
  assert.match(gate, /post\(currentSession, \{ op: 'referral-claim', code \}\)/);
  // A code already taken from an invite link shows as applied instead of asking again.
  assert.match(gate, /if \(result\.data\?\.ok\) linkReferral = code;/);
  assert.match(gate, /if \(linkReferral\) lockReferral\(linkReferral,/);
  // Every refusal the server gives has its own message.
  const sql = src('../supabase/migrations/20261205090426_gate_pass_multichain_referrals.sql');
  const reasons = [...sql.matchAll(/'reason', '([a-z_]+)'/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(reasons)].sort(), ['already_referred', 'already_subscribed', 'circular', 'invalid', 'self']);
  for (const reason of reasons) assert.ok(reason === 'invalid' || gate.includes(`case '${reason}':`), reason);
  const { normalizeCode } = await import('../src/referral/capture.js');
  assert.equal(normalizeCode(' abcd-2345 '), 'ABCD2345');
  assert.equal(normalizeCode('abc'), '');
});

test('players can choose their own referral code, and every code is unique', async () => {
  const { customReferralCodeProblem } = await import('../supabase/functions/_shared/referrals.js');
  assert.equal(customReferralCodeProblem('Dragon7'), '');
  assert.match(customReferralCodeProblem('abc'), /at least 4/);
  assert.match(customReferralCodeProblem('a'.repeat(17)), /16 characters at most/);
  assert.match(customReferralCodeProblem('no spaces'), /letters and numbers only/);
  const fn = src('../supabase/functions/membership/index.ts');
  assert.match(fn, /if\(b\.op==="referral-code"\)return setReferralCode\(db,id,b\);/);
  assert.match(fn, /reason:"taken"/);
  assert.match(fn, /error\.code==="23505"/, 'a code saved at the same moment by someone else is reported as taken');
  const sql = src('../supabase/migrations/20261205151923_custom_referral_codes_unique_names.sql');
  assert.match(sql, /add constraint referral_codes_code_check check \(code ~ '\^\[A-Z0-9\]\{4,16\}\$'\)/);
  assert.match(sql, /p_code !~ '\^\[A-Z0-9\]\{4,16\}\$'/);
  const page = src('../src/referral/page.js');
  assert.match(page, /op: 'referral-code', code, check: true/);
  assert.match(page, /op: 'referral-code', code \}/);
});

test('the referral page has no second referrals list under the payout wallets', () => {
  const page = src('../src/referral/page.js');
  assert.doesNotMatch(page, /Your referrals \(/);
  assert.doesNotMatch(page, /mg-referral-people/);
  assert.match(page, /const sections = \[intro, stats, wallets\];/);
  assert.match(page, /stat\('Hunters referred'/);
});
