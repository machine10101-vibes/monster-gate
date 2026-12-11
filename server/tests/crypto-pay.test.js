import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  checkOrderPayment, cleanTxId, dashLegPaidBy, legPaidBy, orderTerms, readCronosTx, readKleverTx, readSolanaTx,
  swopusKlvPool, swopusKlvPrice, usdToAtomic,
} from '../cryptoPay.js';
import { PAY_CHAINS } from '../../supabase/functions/_shared/payChains.js';
import {
  CRYPTO_COINS, TREASURY, coinAmount, cryptoOfferProblem, exchangeMemo, orderIdFromMemo, parseUsd, splitAtomic, usdLabel,
} from '../../src/data/cryptoMarket.js';

const ORDER_ID = '0b4e7d3a-6a7f-4f4e-9d53-2f2b0d7f9a11';
const OTHER_ID = '7f1c2d3e-1111-4222-8333-444455556666';
const NOW = Date.parse('2026-12-11T12:00:00Z');
const created = new Date(NOW - 60_000).toISOString();
const expires = new Date(NOW + 14 * 60_000).toISOString();
const hex = (s) => '0x' + Buffer.from(s, 'utf8').toString('hex');
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');

const CRO_BUYER = '0x2222222222222222222222222222222222222222';
const CRO_SELLER = '0x1111111111111111111111111111111111111111';
const KLV_BUYER = 'klv1' + 'q'.repeat(58);
const KLV_SELLER = 'klv1' + 'p'.repeat(58);
const SOL_BUYER = '4Nd1mYBbW9Ux8Lk3bZ6NfFfW3jbCv2Rxk1gwF8hDdY7Q';
const SOL_SELLER = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin';
const DASH_SELLER = 'XcQbHHVMxRFsM8h6ftNZkxiZ5oYU4kx8Ne';

const order = (chain, over = {}) => ({
  id: ORDER_ID, chain, createdAt: created, quoteExpiresAt: expires,
  payerAddress: { cro: CRO_BUYER, klv: KLV_BUYER, sol: SOL_BUYER, dash: '' }[chain],
  sellerAddress: { cro: CRO_SELLER, klv: KLV_SELLER, sol: SOL_SELLER, dash: DASH_SELLER }[chain],
  sellerAtomic: '950', feeAtomic: '50', sellerTx: '', feeTx: '', ...over,
});

test('treasury wallets match the Gate Pass receivers', () => {
  for (const c of ['klv', 'cro', 'sol', 'dash']) assert.equal(TREASURY[c], PAY_CHAINS[c].receiver, c);
  assert.deepEqual(CRYPTO_COINS.map((c) => c.id), ['klv', 'sol', 'cro', 'dash']);
});

test('fee split rounds the 5% up for the treasury and gives the seller the rest', () => {
  assert.deepEqual(splitAtomic(1000n), { fee: 50n, seller: 950n });
  assert.deepEqual(splitAtomic(1001n), { fee: 51n, seller: 950n });
  assert.deepEqual(splitAtomic(1n), { fee: 1n, seller: 0n });
  const { fee, seller } = splitAtomic(123456789012345678901234n);
  assert.equal(fee + seller, 123456789012345678901234n);
  assert.ok(fee * 10000n >= 123456789012345678901234n * 500n);
});

test('USD to coin amounts round up at display places and never underpay', () => {
  assert.equal(usdToAtomic(1000, 2, 'cro'), 5_000000n * 10n ** 12n);
  assert.equal(usdToAtomic(100, 3, 'klv'), 333334n);
  assert.equal(usdToAtomic(100, 30, 'dash'), 3333334n);
  const sol = usdToAtomic(1250, 187.31, 'sol');
  assert.ok(Number(sol) / 1e9 * 187.31 >= 12.5);
  assert.throws(() => usdToAtomic(100, 0, 'sol'));
  assert.throws(() => usdToAtomic(100, 1, 'btc'));
});

test('memos, prices and offers parse strictly', () => {
  assert.equal(orderIdFromMemo(exchangeMemo(ORDER_ID)), ORDER_ID);
  assert.equal(orderIdFromMemo('MG-GATEPASS:' + ORDER_ID), '');
  assert.equal(parseUsd('$12.50'), 1250);
  assert.ok(Number.isNaN(parseUsd('abc')));
  assert.equal(usdLabel(123456), '$1,234.56');
  assert.equal(coinAmount(1_500000000n, 'sol'), '1.50');
  assert.equal(coinAmount(1_234567891n, 'sol'), '1.234567');
  assert.equal(cryptoOfferProblem({ usdCents: 1250, coins: ['cro'], wallets: { cro: CRO_SELLER } }), null);
  assert.equal(cryptoOfferProblem({ usdCents: 1250, coins: ['cro'], wallets: { cro: TREASURY.cro } }), 'crypto_wallet_treasury');
  assert.equal(cryptoOfferProblem({ usdCents: 99, coins: ['cro'], wallets: { cro: CRO_SELLER } }), 'crypto_price');
  assert.equal(cryptoOfferProblem({ usdCents: 1250, coins: ['cro', 'sol'], wallets: { cro: CRO_SELLER } }), 'crypto_wallet');
});

test('transaction ids are cleaned per chain', () => {
  assert.equal(cleanTxId('cro', 'AB'.repeat(32)), '0x' + 'ab'.repeat(32));
  assert.equal(cleanTxId('klv', 'AB'.repeat(32)), 'ab'.repeat(32));
  assert.equal(cleanTxId('dash', 'zz'), '');
  assert.equal(cleanTxId('sol', '5'.repeat(88)), '5'.repeat(88));
});

const croTx = (over = {}) => ({
  tx: { hash: '0x' + 'a'.repeat(64), from: CRO_BUYER.toUpperCase().replace('0X', '0x'), to: CRO_SELLER, value: '0x3b6', blockNumber: '0x10', chainId: '0x19', input: hex(exchangeMemo(ORDER_ID)), ...over.tx },
  receipt: { status: '0x1', ...over.receipt },
  block: { timestamp: '0x' + Math.floor(NOW / 1000).toString(16), ...over.block },
});

test('Cronos: a seller leg pays in full from the quoted wallet with the order memo', () => {
  const read = readCronosTx(croTx(), '0x' + 'a'.repeat(64));
  assert.equal(read.payer, CRO_BUYER);
  assert.deepEqual(read.orders, [ORDER_ID]);
  assert.equal(read.transfers[0].amount, 950n);
  const terms = orderTerms(order('cro'));
  assert.deepEqual(legPaidBy(terms, 'seller', read, NOW), { ok: true });
  assert.equal(legPaidBy(terms, 'fee', read, NOW).ok, false, 'the seller transfer does not pay the fee');
  assert.equal(legPaidBy({ ...terms, sellerAtomic: '951' }, 'seller', read, NOW).ok, false);
  assert.equal(legPaidBy({ ...terms, payerAddress: KLV_BUYER }, 'seller', read, NOW).ok, false);
  const other = readCronosTx(croTx({ tx: { input: hex(exchangeMemo(OTHER_ID)) } }), '0x' + 'a'.repeat(64));
  assert.equal(legPaidBy(terms, 'seller', other, NOW).ok, false);
  const noMemo = readCronosTx(croTx({ tx: { input: '0x' } }), '0x' + 'a'.repeat(64));
  assert.equal(legPaidBy(terms, 'seller', noMemo, NOW).ok, true, 'an absent memo is pinned by payer, amount and window');
  const late = readCronosTx(croTx({ block: { timestamp: '0x' + Math.floor((NOW + 50 * 60_000) / 1000).toString(16) } }), '0x' + 'a'.repeat(64));
  assert.equal(legPaidBy(terms, 'seller', late, NOW + 60 * 60_000).ok, false);
  assert.equal(readCronosTx(croTx({ receipt: { status: '0x0' } }), '0x' + 'a'.repeat(64)).error !== undefined, true);
  assert.equal(readCronosTx(croTx({ tx: { blockNumber: null } }), '0x' + 'a'.repeat(64)).pending, true);
  assert.equal(readCronosTx(croTx({ tx: { chainId: '0x1' } }), '0x' + 'a'.repeat(64)).error !== undefined, true);
});

test('Klever: one transaction pays seller and treasury, memo in data', () => {
  const hash = 'c'.repeat(64);
  const json = { data: { transaction: {
    hash, chainID: '108', status: 'success', resultCode: 'Ok', sender: KLV_BUYER, timestamp: Math.floor(NOW / 1000),
    data: [b64(exchangeMemo(ORDER_ID))],
    receipts: [
      { typeString: 'Transfer', assetId: 'KLV', from: KLV_BUYER, to: KLV_SELLER, value: 950 },
      { typeString: 'Transfer', assetId: 'KLV', from: KLV_BUYER, to: TREASURY.klv, value: 50 },
      { typeString: 'Transfer', assetId: 'USDT-23V8', from: KLV_BUYER, to: TREASURY.klv, value: 999999 },
    ],
  } } };
  const read = readKleverTx(json, hash);
  assert.deepEqual(read.orders, [ORDER_ID]);
  assert.equal(read.transfers.length, 2);
  const terms = orderTerms(order('klv'));
  assert.equal(legPaidBy(terms, 'seller', read, NOW).ok, true);
  assert.equal(legPaidBy(terms, 'fee', read, NOW).ok, true);
  const contractsOnly = readKleverTx({ data: { transaction: { ...json.data.transaction, receipts: [],
    contract: [{ type: 0, parameter: { toAddress: KLV_SELLER, amount: 950 } }, { type: 0, parameter: { toAddress: TREASURY.klv, amount: 49 } }] } } }, hash);
  assert.equal(legPaidBy(terms, 'seller', contractsOnly, NOW).ok, true);
  assert.equal(legPaidBy(terms, 'fee', contractsOnly, NOW).ok, false, 'an underpaid fee fails');
  assert.equal(readKleverTx({ data: { transaction: { ...json.data.transaction, status: 'fail' } } }, hash).error !== undefined, true);
  assert.equal(readKleverTx({ data: { transaction: { ...json.data.transaction, status: 'pending' } } }, hash).pending, true);
  assert.equal(readKleverTx({ data: { transaction: { ...json.data.transaction, chainID: '109' } } }, hash).error !== undefined, true);
});

test('Solana: system transfers to both wallets plus the memo program', () => {
  const sig = '5'.repeat(88);
  const result = {
    blockTime: Math.floor(NOW / 1000), meta: { err: null },
    transaction: { signatures: [sig], message: { accountKeys: [{ pubkey: SOL_BUYER }], instructions: [
      { program: 'system', programId: '11111111111111111111111111111111', parsed: { type: 'transfer', info: { source: SOL_BUYER, destination: SOL_SELLER, lamports: 950 } } },
      { program: 'system', programId: '11111111111111111111111111111111', parsed: { type: 'transfer', info: { source: SOL_BUYER, destination: TREASURY.sol, lamports: 50 } } },
      { program: 'spl-memo', programId: 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr', parsed: exchangeMemo(ORDER_ID) },
    ] } },
  };
  const read = readSolanaTx(result, sig);
  const terms = orderTerms(order('sol'));
  assert.equal(legPaidBy(terms, 'seller', read, NOW).ok, true);
  assert.equal(legPaidBy(terms, 'fee', read, NOW).ok, true);
  assert.equal(readSolanaTx({ ...result, meta: { err: { x: 1 } } }, sig).error !== undefined, true);
  assert.equal(readSolanaTx(null, sig).pending, true);
});

const dashTx = (address, value, over = {}) => ({
  txid: 'd'.repeat(64), time: Math.floor(NOW / 1000), txlock: true,
  vout: [{ value, scriptPubKey: { addresses: [address] } }], ...over,
});

test('DASH: each leg needs its exact amount at its address, InstantSend-locked, in the window', () => {
  const terms = orderTerms(order('dash', { sellerAtomic: '100000123', feeAtomic: '5000456' }));
  assert.equal(dashLegPaidBy(terms, 'seller', dashTx(DASH_SELLER, '1.00000123')).ok, true);
  assert.equal(dashLegPaidBy(terms, 'seller', dashTx(DASH_SELLER, '1.00000124')).ok, false);
  assert.equal(dashLegPaidBy(terms, 'fee', dashTx(TREASURY.dash, '0.05000456')).ok, true);
  assert.equal(dashLegPaidBy(terms, 'fee', dashTx(DASH_SELLER, '0.05000456')).ok, false);
  assert.equal(dashLegPaidBy(terms, 'seller', dashTx(DASH_SELLER, '1.00000123', { txlock: false, confirmations: 0 })).pending, true);
  assert.equal(dashLegPaidBy(terms, 'seller', dashTx(DASH_SELLER, '1.00000123', { time: Math.floor((NOW - 3600_000) / 1000) })).ok, false);
});

function fakeClient({ reads = {}, dash = {} } = {}) {
  return {
    async read(chain, hash) { return reads[hash] ?? { pending: true }; },
    async dashTxs(address) { return dash[address] ?? { txs: [] }; },
    async dashTx(txid) { return { tx: Object.values(dash).flatMap((d) => d.txs || []).find((t) => t.txid === txid) }; },
    async dashLocked(tx) { return tx; },
  };
}

test('checkOrderPayment: both legs must be confirmed; an unreachable chain is never "not paid"', async () => {
  const feeHash = '0x' + 'f'.repeat(64);
  const sellerHash = '0x' + 'a'.repeat(64);
  const sellerRead = readCronosTx(croTx(), sellerHash);
  const feeRead = readCronosTx(croTx({ tx: { hash: feeHash, to: TREASURY.cro, value: '0x32' } }), feeHash);
  const o = order('cro', { sellerTx: sellerHash, feeTx: feeHash });
  assert.deepEqual(await checkOrderPayment(fakeClient({ reads: { [sellerHash]: sellerRead, [feeHash]: feeRead } }), o, NOW), { paid: true, sellerTx: sellerHash, feeTx: feeHash });
  const half = await checkOrderPayment(fakeClient({ reads: { [sellerHash]: sellerRead } }), o, NOW);
  assert.equal(half.paid, false);
  assert.equal(half.seller.ok, true);
  assert.equal(half.fee.pending, true);
  const down = await checkOrderPayment({ read: async () => ({ unreachable: true }) }, o, NOW);
  assert.deepEqual([down.paid, down.unreachable], [false, true]);
  const nothing = await checkOrderPayment(fakeClient(), order('cro'), NOW);
  assert.equal(nothing.paid, false);
});

test('checkOrderPayment finds DASH legs by scanning both addresses for the exact amounts', async () => {
  const o = order('dash', { sellerAtomic: '100000123', feeAtomic: '5000456' });
  const seller = dashTx(DASH_SELLER, '1.00000123', { txid: '1'.repeat(64) });
  const fee = dashTx(TREASURY.dash, '0.05000456', { txid: '2'.repeat(64) });
  const noise = dashTx(DASH_SELLER, '1.00000999', { txid: '3'.repeat(64) });
  const r = await checkOrderPayment(fakeClient({ dash: { [DASH_SELLER]: { txs: [noise, seller] }, [TREASURY.dash]: { txs: [fee] } } }), o, NOW);
  assert.deepEqual(r, { paid: true, sellerTx: '1'.repeat(64), feeTx: '2'.repeat(64) });
  const part = await checkOrderPayment(fakeClient({ dash: { [DASH_SELLER]: { txs: [seller] } } }), o, NOW);
  assert.deepEqual([part.paid, part.seller.ok, part.fee.ok], [false, true, false]);
});

test('Swopus KLV price from the KLV/USDT pool reserves', () => {
  const found = swopusKlvPool({ data: [{ pair_id: 7, base_asset_id: 'KLV', quote_asset_id: 'USDT-23V8', base_decimals: 6, quote_decimals: 6 }, { pair_id: 8, base_asset_id: 'KFI', quote_asset_id: 'USDT-23V8' }] });
  assert.equal(found.pairId, '7');
  const p = swopusKlvPrice(found.pool, found.pairId, { data: [{ pair_id: 7, reserve0: 1_000_000_000_000, reserve1: 2_500_000_000 }] }, NOW);
  assert.ok(Math.abs(p.price - 0.0025) < 1e-12);
  assert.equal(swopusKlvPrice(found.pool, found.pairId, { data: [{ pair_id: 7, reserve0: 1, reserve1: 1 }], stale: true }, NOW), null);
  assert.equal(swopusKlvPool({ data: [] }), null);
});
