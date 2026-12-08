import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import {
  PAY_CHAINS, DASH_ADDRESS, dashQuoteAtomic, pickDashTag, dashPaymentUri, dashToDuffs, decimalUnits,
  normalizePayer, normalizeTxId, parseCoinbaseSpot, parseKrakenTicker, readDashTransfer, dashTransferPaysQuote,
  readBlockchairDashLock, withDashLock,
} from '../supabase/functions/_shared/payChains.js';
import { DASH_VAULT, checkDashQuote, cleanDashTxid } from '../src/wallet/dashPay.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const VAULT = 'XngU8J2RAvixmeNkdFcDLJ9SjPPkR9W9mB';
const TXID = '963006335fe0690cab40a903b0670a6399b753228595f937c0bdc61ec7d5f92f';

/** A transaction as insight.dash.org returned it for the vault (trimmed), with the amount swapped per test. */
const insightTx = (extra = {}, value = '0.10000000') => ({
  txid: TXID, version: 1, locktime: 0,
  vin: [{ txid: 'ab51797bcfd1364e4ee866c974374211621388d3b5bdbc8e79ea7c187d34cafa', vout: 1, n: 0,
    addr: 'XyTagRFoNrMQZsqHNDytom8fHjMtRjE1MF', valueSat: 9979999548, value: 99.79999548 }],
  vout: [
    { value, n: 0, scriptPubKey: { addresses: [VAULT], type: 'pubkeyhash' } },
    { value: '99.69999321', n: 1, scriptPubKey: { addresses: ['XfjD1SVJ5tVdxGD18XkYaZkUEaVFpJsAFR'], type: 'pubkeyhash' } },
  ],
  blockheight: 2493866, confirmations: 3, time: Date.parse('2026-12-08T10:01:00Z') / 1000,
  blocktime: Date.parse('2026-12-08T10:01:00Z') / 1000, txlock: true, ...extra,
});
const dashQuote = (extra = {}) => ({
  id: '1b4e28ba-2fa1-4d3b-a3f5-ef19b5a7633b', chain: 'dash', payer_address: null, used_at: null,
  amount_atomic: '16709123', created_at: '2026-12-08T10:00:00Z', expires_at: '2026-12-08T10:10:00Z', ...extra,
});
const now = Date.parse('2026-12-08T10:02:00Z');

/** Base58Check: a Dash mainnet pay-to-pubkey-hash address has version byte 0x4c and a valid checksum. */
function dashAddressOk(address) {
  const A = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  let n = 0n;
  for (const c of address) n = n * 58n + BigInt(A.indexOf(c));
  let hex = n.toString(16);
  if (hex.length % 2) hex = `0${hex}`;
  const bytes = Buffer.from(hex, 'hex');
  const sum = createHash('sha256').update(createHash('sha256').update(bytes.subarray(0, 21)).digest()).digest().subarray(0, 4);
  return bytes.length === 25 && bytes[0] === 0x4c && sum.equals(bytes.subarray(21));
}

test('the DASH vault is the DashPay address the guild gave us, and it is a valid mainnet address', () => {
  assert.equal(PAY_CHAINS.dash.receiver, VAULT);
  assert.equal(DASH_VAULT, VAULT, 'client and server name the same vault');
  assert.equal(PAY_CHAINS.dash.decimals, 8);
  assert.ok(dashAddressOk(VAULT));
  assert.match(VAULT, DASH_ADDRESS);
});

test('a DASH quote is the price rounded up to 0.00001 DASH plus a 1–999 duff tag', () => {
  // $5 at $29.925: 0.167084… DASH → 0.16709 DASH, plus the tag.
  assert.equal(dashQuoteAtomic(5, 29.925, 123), 16709123n);
  assert.equal(dashQuoteAtomic(5, 29.925, 1) - 1n, 16709000n, 'the base the edge function hands to create_dash_quote');
  for (const tag of [1, 500, 999]) {
    const atomic = dashQuoteAtomic(48, 29.925, tag);
    assert.ok(Number(atomic) / 1e8 * 29.925 >= 48, 'never below the plan price');
    assert.ok(Number(atomic) / 1e8 * 29.925 < 48.01, 'overpays by under a cent');
  }
  assert.throws(() => dashQuoteAtomic(5, 29.925, 0));
  assert.throws(() => dashQuoteAtomic(5, 29.925, 1000));
  assert.throws(() => dashQuoteAtomic(5, 0, 5));
  const taken = new Set(['16709001', '16709002']);
  assert.equal(pickDashTag(5, 29.925, taken, () => 0), 3, 'skips amounts open quotes hold');
  const all = new Set(Array.from({ length: 999 }, (_, i) => String(16709000 + i + 1)));
  assert.equal(pickDashTag(5, 29.925, all), 0);
});

test('the DashPay payment link carries the vault and the exact amount', () => {
  assert.equal(dashPaymentUri(VAULT, 16709123n), `dash:${VAULT}?amount=0.16709123`);
  assert.equal(dashPaymentUri(VAULT, 100000000n), `dash:${VAULT}?amount=1.00000000`);
  const quote = { receiverAddress: VAULT, amount: decimalUnits(16709123n, 8, 8), paymentUri: dashPaymentUri(VAULT, 16709123n) };
  assert.equal(checkDashQuote(quote), `dash:${VAULT}?amount=0.16709123`);
  assert.throws(() => checkDashQuote({ ...quote, receiverAddress: 'Xsomeoneelse11111111111111111111111' }), /unknown vault/);
  assert.throws(() => checkDashQuote({ ...quote, paymentUri: `dash:${VAULT}?amount=0.2` }), /invalid/);
});

test('DASH amounts, addresses and transaction ids are read exactly', () => {
  assert.equal(dashToDuffs('0.10000000'), 10000000n);
  assert.equal(dashToDuffs('99.69999321'), 9969999321n);
  assert.equal(dashToDuffs('0.1'), 10000000n);
  assert.equal(dashToDuffs(0.16709123), 16709123n);
  assert.equal(dashToDuffs('1e5'), null);
  assert.equal(dashToDuffs('-1'), null);
  assert.equal(normalizePayer('dash', VAULT), VAULT);
  assert.equal(normalizePayer('dash', '0x1234567890abcdef1234567890abcdef12345678'), '');
  assert.equal(normalizeTxId('dash', TXID.toUpperCase()), TXID);
  assert.equal(normalizeTxId('dash', `0x${TXID}`), '');
  assert.equal(cleanDashTxid(` ${TXID.toUpperCase()} `), TXID);
  assert.equal(cleanDashTxid('nope'), '');
});

test('DASH price: Coinbase first, Kraken as the fallback (Crypto.com lists no DASH/USD)', () => {
  assert.equal(parseCoinbaseSpot({ data: { amount: '29.925', base: 'DASH', currency: 'USD' } }).price, 29.925);
  const kraken = { error: [], result: { DASHUSD: { a: ['29.962000', '26', '26.000'], c: ['29.961000', '0.33257901'] } } };
  assert.equal(parseKrakenTicker(kraken, 'DASHUSD').price, 29.961);
  assert.equal(parseKrakenTicker({ error: ['EQuery:Unknown asset pair'], result: {} }, 'DASHUSD'), null);
  assert.equal(parseKrakenTicker({ error: [], result: { DASHUSD: { c: ['0'] } } }, 'DASHUSD'), null);
  const fn = src('../supabase/functions/membership/index.ts');
  assert.match(fn, /api\.coinbase\.com\/v2\/prices\/DASH-USD\/spot/);
  assert.match(fn, /api\.kraken\.com\/0\/public\/Ticker\?pair=DASHUSD/);
});

test('a Dash transfer pays a DASH quote only with an output of exactly the quoted amount, locked and on time', () => {
  const paid = readDashTransfer(insightTx({}, '0.16709123'), TXID);
  assert.deepEqual(paid.amounts, [16709123n]);
  assert.equal(paid.payer, 'XyTagRFoNrMQZsqHNDytom8fHjMtRjE1MF');
  assert.deepEqual(dashTransferPaysQuote(paid, dashQuote(), now), { ok: true, amount: 16709123n });

  // InstantSend lock or one confirmation settles it; neither means keep watching.
  assert.deepEqual(readDashTransfer(insightTx({ txlock: false, confirmations: 0 }, '0.16709123'), TXID), { pending: true });
  assert.ok(readDashTransfer(insightTx({ txlock: false, confirmations: 1 }, '0.16709123'), TXID).amounts);
  assert.ok(readDashTransfer(insightTx({ txlock: true, confirmations: 0 }, '0.16709123'), TXID).amounts);

  // Wrong amount: one duff short, one duff over, or another quote's tag.
  for (const value of ['0.16709122', '0.16709124', '0.16709456']) {
    const t = readDashTransfer(insightTx({}, value), TXID);
    assert.equal(dashTransferPaysQuote(t, dashQuote(), now).ok, false, value);
  }
  // Not to the vault at all.
  const elsewhere = insightTx();
  elsewhere.vout = [elsewhere.vout[1]];
  assert.match(readDashTransfer(elsewhere, TXID).error, /did not send DASH to the Monster Gate vault/);
  // Another transaction's id.
  assert.match(readDashTransfer(insightTx(), 'f'.repeat(64)).error, /does not match/);
  // Outside the quote window (2 min early grace, 5 min late grace).
  const early = readDashTransfer(insightTx({ time: Date.parse('2026-12-08T09:57:00Z') / 1000 }, '0.16709123'), TXID);
  assert.equal(dashTransferPaysQuote(early, dashQuote(), now).ok, false);
  const late = readDashTransfer(insightTx({ time: Date.parse('2026-12-08T10:16:00Z') / 1000 }, '0.16709123'), TXID);
  assert.equal(dashTransferPaysQuote(late, dashQuote(), Date.parse('2026-12-08T10:17:00Z')).ok, false);
  // A non-DASH quote is never paid by a Dash transfer.
  assert.equal(dashTransferPaysQuote(paid, dashQuote({ chain: 'sol' }), now).ok, false);
});

test('the migration adds DASH without touching the other chains, and picks quote amounts under a lock', () => {
  const sql = src('../supabase/migrations/20261208100156_gate_pass_dash.sql');
  assert.match(sql, /membership_quotes_chain_check\s+check \(chain in \('klv','cro','sol','dash'\)\)/);
  assert.match(sql, /membership_payments_chain_check\s+check \(chain in \('klv','cro','sol','dash'\)\)/);
  assert.match(sql, /referral_rewards_chain_check\s+check \(chain in \('klv','cro','sol','dash'\)\)/);
  assert.match(sql, /chain = 'dash' and payer_address is null and amount_atomic > 0/);
  assert.match(sql, /chain = 'dash' and tx_hash ~ '\^\[0-9a-f\]\{64\}\$'/);
  assert.match(sql, /add column if not exists payout_dash_address text/);
  assert.match(sql, /pg_advisory_xact_lock\(hashtext\('membership_quotes:dash'\)\)/);
  assert.match(sql, /created_at > now\(\) - interval '30 minutes'/, 'amounts stay unique across a whole quote window and its grace');
  assert.match(sql, /p_chain not in \('klv','cro','sol','dash'\)/);
  assert.match(sql, /when 'sol' then payout_sol_address else payout_dash_address end/);
  assert.match(sql, /when 'sol' then c\.payout_sol_address else c\.payout_dash_address end/);
  assert.doesNotMatch(sql, /\bdrop (table|column)\b/i, 'nothing is removed');
  for (const fn of ['create_dash_quote', 'activate_membership_payment', 'mark_referral_rewards_paid']) {
    assert.match(sql, new RegExp(`revoke all on function public\\.${fn}\\([^)]*\\) from public, anon, authenticated`));
  }
});

test('the edge function quotes DASH through create_dash_quote and finds payments in the vault by amount', () => {
  const fn = src('../supabase/functions/membership/index.ts');
  assert.match(fn, /if\(chain==="dash"\)return dashQuote\(db,id,b\);/);
  assert.match(fn, /db\.rpc\("create_dash_quote",/);
  assert.match(fn, /paymentUri:dashPaymentUri\(c\.receiver,atomic\)/);
  assert.match(fn, /if\(chain==="dash"&&\(b\.op==="watch"\|\|b\.op==="verify"\)\)return watchDashPayment/);
  assert.match(fn, /eq\("user_id",id\)\.eq\("chain","dash"\)/, 'only the signed-in account’s own DASH quote is matched');
  assert.match(fn, /`\/txs\?address=\$\{c\.receiver\}&pageNum=\$\{page\}`/);
  assert.match(fn, /dashTransferPaysQuote\(transfer,q\)/);
  assert.match(fn, /activatePayment\(db,id,target,null as any,txid,\{amount:verdict\.amount\},"dash",c\.receiver\)/);
  assert.match(fn, /dash:row\.payout_dash_address\|\|null/);
  assert.match(fn, /for\(const chain of \["klv","cro","sol","dash"\]\)/);
  const admin = src('../supabase/functions/admin/index.ts');
  assert.match(admin, /payout_sol_address, payout_dash_address/);
});

test('the Gate Pass window pays DASH from DashPay: link on a phone, QR code on a computer, and watches by itself', () => {
  const gate = src('../src/wallet/membership.js');
  assert.match(gate, /dash: \{ symbol: 'DASH', name: 'Dash', wallet: 'DashPay'/);
  assert.match(gate, /const needsWallet = \(chain\) => chain !== 'dash';/);
  assert.match(gate, /window\.location\.href = checkDashQuote\(quote\)/);
  assert.match(gate, /dashQrImage\(uri\)/);
  assert.match(gate, /\{ op: 'watch', chain, quoteId: watchedQuote\.quoteId, \.\.\.\(dashTxid \? \{ txHash: dashTxid \} : \{\}\) \}/);
  assert.match(gate, /rememberPending\(currentSession, 'dash', '', product, quote\)/, 'reopening the window resumes the watch');
  assert.ok(existsSync(new URL('../public/brand/dash-logo.png', import.meta.url)), 'the Dash logo is in public/brand');
  const logos = src('../src/ui/tokenLogos.js');
  assert.match(logos, /dash: Object\.freeze\(\{ id: 'dash', symbol: 'DASH', name: 'Dash', file: 'dash-logo\.png' \}\)/);
  const page = src('../src/referral/page.js');
  assert.match(page, /const CHAINS = \['klv', 'cro', 'sol', 'dash'\];/);
});

// The first real DashPay payment (a character slot, 2026-12-08): Insight saw it at once but never marked it
// locked, while Blockchair reported the InstantSend lock. These are the two answers, trimmed to the fields read.
const REAL_TXID = 'b01c075086e3ec28da3f7b0775c11f65e2e72271eda28dd7b86c4337ceb138f8';
const realInsightTx = () => ({
  txid: REAL_TXID,
  vin: [{ addr: 'Xqcx6amWbo8VDmeNDQNyxAkNniVVhNnsqA', valueSat: 100321574, value: 1.00321574 }],
  vout: [
    { value: '0.10057747', n: 0, scriptPubKey: { addresses: ['XngU8J2RAvixmeNkdFcDLJ9SjPPkR9W9mB'], type: 'pubkeyhash' } },
    { value: '0.90263600', n: 1, scriptPubKey: { addresses: ['XjAANgbyE8aNiNsdghiiQ2C5oTcJJcgBBk'], type: 'pubkeyhash' } },
  ],
  blockheight: -1, confirmations: 0, time: 1796726210, txlock: false,
});
const realBlockchair = { data: { [REAL_TXID]: { transaction: {
  block_id: -1, hash: REAL_TXID, time: '2026-12-08 10:32:57', is_instant_lock: true, output_total: 100321347,
} } } };

test('an InstantSend-locked DashPay payment is accepted at once even though Insight does not mark it locked', () => {
  const quote = { chain: 'dash', amount_atomic: '10057747', created_at: '2026-12-08T10:32:34.976Z', expires_at: '2026-12-08T10:42:34.739Z' };
  const now = Date.parse('2026-12-08T10:33:10Z');
  const insight = readDashTransfer(realInsightTx(), REAL_TXID);
  assert.deepEqual(insight, { pending: true }, 'Insight alone leaves it waiting for a block');
  const lock = readBlockchairDashLock(realBlockchair, REAL_TXID);
  assert.deepEqual(lock, { locked: true, millis: Date.parse('2026-12-08T10:32:57Z') });
  const transfer = readDashTransfer(withDashLock(realInsightTx(), lock), REAL_TXID);
  assert.equal(transfer.txMillis, Date.parse('2026-12-08T10:32:57Z'), 'the time is when Dash first saw it, not when Insight was asked');
  assert.deepEqual(dashTransferPaysQuote(transfer, quote, now), { ok: true, amount: 10057747n });

  // Not locked yet, a different transaction, or no answer: nothing changes and the block confirmation still counts.
  const unlocked = { data: { [REAL_TXID]: { transaction: { ...realBlockchair.data[REAL_TXID].transaction, is_instant_lock: false } } } };
  assert.equal(readBlockchairDashLock(unlocked, REAL_TXID).locked, false);
  assert.deepEqual(readDashTransfer(withDashLock(realInsightTx(), readBlockchairDashLock(unlocked, REAL_TXID)), REAL_TXID), { pending: true });
  assert.equal(readBlockchairDashLock(realBlockchair, 'f'.repeat(64)), null);
  assert.equal(readBlockchairDashLock({ data: [] }, REAL_TXID), null);
  const mined = { data: { [REAL_TXID]: { transaction: { ...realBlockchair.data[REAL_TXID].transaction, is_instant_lock: false, block_id: 2585253 } } } };
  assert.equal(readBlockchairDashLock(mined, REAL_TXID).locked, true);

  const fn = src('../supabase/functions/membership/index.ts');
  assert.match(fn, /const lock=await dashInstantLock\(txid\);/);
  assert.match(fn, /if\(lock\?\.locked\)transfer=readDashTransfer\(withDashLock\(tx,lock\),txid,c\.receiver\);/);
});

test('the payment buttons keep their labels while the window checks, so the row does not slide on a phone', () => {
  const gate = src('../src/wallet/membership.js');
  assert.doesNotMatch(gate, /checkNow\.textContent = `Checking/);
  assert.doesNotMatch(gate, /checkNow\.textContent = 'Checking/);
  assert.equal((gate.match(/checkNow\.setAttribute\('aria-busy', 'true'\)/g) || []).length, 2);
});

test('a pasted DASH transaction id can pay an earlier unused quote of the same account and product', () => {
  // The first real payment: the window was reopened after its 45-minute memory, made a new quote, and the
  // pasted transaction id (which pays the earlier quote's amount) was checked only against the new one.
  const fn = src('../supabase/functions/membership/index.ts');
  assert.match(fn, /if\(!verdict\.ok&&hash\)\{/);
  assert.match(fn, /\.eq\("user_id",id\)\.eq\("chain","dash"\)\.eq\("product",q\.product\)\s*\.is\("used_at",null\)/);
  assert.match(fn, /\.in\("amount_atomic",transfer\.amounts\.map\(String\)\)/);
  assert.match(fn, /return activatePayment\(db,id,target,null as any,txid,\{amount:verdict\.amount\},"dash",c\.receiver\);/);
  // Each candidate still needs the exact amount inside its own quote window.
  const earlier = { chain: 'dash', amount_atomic: '10057747', created_at: '2026-12-08T10:32:34.976Z', expires_at: '2026-12-08T10:42:34.739Z' };
  const later = { chain: 'dash', amount_atomic: '10032681', created_at: '2026-12-08T11:35:55.936Z', expires_at: '2026-12-08T11:45:55.875Z' };
  const mined = readDashTransfer({ ...realInsightTx(), confirmations: 23, time: 1796726298, blockheight: 2585253 }, REAL_TXID);
  const now = Date.parse('2026-12-08T11:50:00Z');
  assert.equal(dashTransferPaysQuote(mined, later, now).ok, false);
  assert.deepEqual(dashTransferPaysQuote(mined, earlier, now), { ok: true, amount: 10057747n });
});

test('the DASH panel never uses the game-wide .phone class (the rotate-your-phone icon: 50px wide and spinning)', () => {
  // Live on a phone the panel took the global `.phone` rule from style.css and spun, one word wide.
  const gate = src('../src/wallet/membership.js');
  const css = src('../src/wallet/membership.css');
  assert.doesNotMatch(gate, /classList\.toggle\('phone'/);
  assert.doesNotMatch(css, /\.phone\b/);
  assert.match(gate, /dashPanel\.classList\.toggle\('mg-gatepass-dash-phone', phone\)/);
  assert.match(src('../src/style.css'), /\.phone \{\s*width: 50px;[\s\S]*?animation: rot /, 'the global rule this avoids');
  assert.match(css, /\.mg-gatepass-watchtext \{ min-height: calc\(2lh\); \}/, 'the watch message keeps two lines so the card does not bounce');
  // On a phone the action row's Open DashPay is the only way to open the wallet: no second button, no copy row.
  assert.match(css, /\.mg-gatepass-dash\.mg-gatepass-dash-phone \.mg-gatepass-dashrow,\s*\.mg-gatepass-dash\.mg-gatepass-dash-phone \.mg-gatepass-dashopen \{ display: none; \}/);
  assert.match(gate, /Tap Open DashPay below and send exactly/);
});
