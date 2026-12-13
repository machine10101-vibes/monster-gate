import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createMemoryAdapter } from '../adapters/memory.js';
import { createSupabaseMarket } from '../market.js';
import { TREASURY } from '../../../src/data/cryptoMarket.js';

const S = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';
const CRO_SELLER = '0x1111111111111111111111111111111111111111';
const DASH_SELLER = 'XcQbHHVMxRFsM8h6ftNZkxiZ5oYU4kx8Ne';
const rules = { hours: 72, maxActive: 20, feeBp: 500 };
const code = async (p) => {
  try {
    await p;
    return null;
  } catch (e) {
    return e.code;
  }
};

async function setup() {
  const a = createMemoryAdapter();
  await a.create(S, 'Seller', { state: { gold: 50, goods: { copper_ore: 10 }, materials: {}, crafted: { knife: true } } });
  await a.create(B, 'Buyer', { state: { gold: 500, goods: {}, materials: {}, crafted: {} } });
  await a.create(C, 'Other', { state: { gold: 500, goods: {}, materials: {}, crafted: {} } });
  return a;
}
const crypto = (chains = ['cro', 'dash']) => ({
  usdCents: 1250, chains, wallets: Object.fromEntries(chains.map((c) => [c, c === 'cro' ? CRO_SELLER : DASH_SELLER])),
});
const reserve = (a, listingId, over = {}) => a.market.cryptoReserve({
  listingId, buyerId: B, buyerAccount: B, buyerName: 'Buyer', chain: 'cro', payerAddress: '0x2222222222222222222222222222222222222222',
  sellerAddress: CRO_SELLER, sellerAtomic: '950000000000000000', feeAtomic: '50000000000000000', feeAddress: TREASURY.cro,
  usdPrice: 0.08, priceSource: 'test', quoteMinutes: 15, ...over,
});

test('payout wallets: set, clear, reject treasury and malformed addresses', async () => {
  const a = await setup();
  assert.deepEqual(await a.market.payoutWallets({ accountId: S }), { klv: null, cro: null, sol: null, dash: null });
  const w = await a.market.setPayoutWallet({ accountId: S, chain: 'cro', address: CRO_SELLER.toUpperCase().replace('0X', '0x') });
  assert.equal(w.cro, CRO_SELLER);
  assert.equal(await code(a.market.setPayoutWallet({ accountId: S, chain: 'cro', address: TREASURY.cro })), 'crypto_wallet_bad');
  assert.equal(await code(a.market.setPayoutWallet({ accountId: S, chain: 'cro', address: '0x12' })), 'crypto_wallet_bad');
  assert.equal(await code(a.market.setPayoutWallet({ accountId: S, chain: 'btc', address: 'x' })), 'crypto_wallet_bad');
  assert.equal((await a.market.setPayoutWallet({ accountId: S, chain: 'cro', address: '' })).cro, null);
});

test('a crypto listing keeps its gold price and the seller wallets for the accepted coins', async () => {
  const a = await setup();
  assert.equal(await code(a.market.list({ sellerId: S, sellerName: 'Seller', kind: 'good', itemId: 'copper_ore', qty: 2, price: 40, ...rules, crypto: { ...crypto(), usdCents: 50 } })), 'crypto_coins');
  const { listingId } = await a.market.list({ sellerId: S, sellerName: 'Seller', kind: 'good', itemId: 'copper_ore', qty: 3, price: 90, ...rules, crypto: crypto() });
  const l = await a.market.listing({ listingId });
  assert.equal(l.price, 90);
  assert.equal(l.cryptoUsdCents, 1250);
  assert.deepEqual(l.cryptoChains, ['cro', 'dash']);
  assert.equal(l.cryptoWallets.cro, CRO_SELLER);
  assert.equal((await a.load(S)).state.goods.copper_ore, 7);
});

test('a hold blocks gold buys, cancels and other crypto buyers; the holder may re-quote until paying', async () => {
  const a = await setup();
  const { listingId } = await a.market.list({ sellerId: S, sellerName: 'Seller', kind: 'good', itemId: 'copper_ore', qty: 3, price: 90, ...rules, crypto: crypto() });
  assert.equal(await code(reserve(a, listingId, { chain: 'sol' })), 'crypto_not_accepted');
  assert.equal(await code(reserve(a, listingId, { sellerAddress: '0x3333333333333333333333333333333333333333' })), 'crypto_not_accepted');
  assert.equal(await code(reserve(a, listingId, { buyerId: S })), 'market_own');
  const first = await reserve(a, listingId);
  assert.equal(first.status, 'pending');
  const second = await reserve(a, listingId);
  assert.equal((await a.market.cryptoOrder({ orderId: first.id })).status, 'replaced');
  assert.equal(await code(reserve(a, listingId, { buyerId: C, buyerAccount: C, buyerName: 'Other' })), 'crypto_reserved');
  assert.equal(await code(a.market.buy({ listingId, buyerId: C, buyerName: 'Other' })), 'market_reserved');
  assert.equal(await code(a.market.cancel({ listingId, sellerId: S })), 'market_reserved');
  assert.equal(await code(a.market.cryptoRecordTx({ orderId: second.id, buyerId: C, sellerTx: '0xaa' })), 'crypto_order');
  await a.market.cryptoRecordTx({ orderId: second.id, buyerId: B, sellerTx: '0xaa', feeTx: '0xbb' });
  assert.ok((await a.market.listing({ listingId })).reservedUntil > Date.now() + 40 * 60_000);
  assert.equal(await code(reserve(a, listingId)), 'crypto_paying');
});

test('settle hands over the item and closes the listing once; the purchase is delivered then acked', async () => {
  const a = await setup();
  const { listingId } = await a.market.list({ sellerId: S, sellerName: 'Seller', kind: 'good', itemId: 'copper_ore', qty: 3, price: 90, ...rules, crypto: crypto() });
  const o = await reserve(a, listingId);
  const r = await a.market.cryptoSettle({ orderId: o.id, sellerTx: '0xaa', feeTx: '0xbb' });
  assert.equal(r.status, 'paid');
  assert.ok(r.version);
  assert.equal((await a.load(B)).state.goods.copper_ore, 3);
  const l = await a.market.listing({ listingId });
  assert.deepEqual([l.status, l.settled, l.buyerName, l.cryptoOrder, l.reservedOrder], ['sold', true, 'Buyer', o.id, null]);
  assert.equal(await code(a.market.cryptoSettle({ orderId: o.id, sellerTx: '0xaa', feeTx: '0xbb' })), 'crypto_order');
  assert.equal((await a.market.collect({ sellerId: S })).gold, 0, 'a crypto sale pays no gold');
  const mine = await a.market.cryptoBuyerOrders({ buyerId: B });
  assert.equal(mine[0].status, 'paid');
  assert.equal(mine[0].deliveredAt, null);
  await a.market.cryptoAck({ buyerId: B, orderIds: [o.id] });
  assert.ok((await a.market.cryptoBuyerOrders({ buyerId: B }))[0].deliveredAt);
  const sales = await a.market.cryptoSales({ sellerId: S });
  assert.deepEqual([sales.length, sales[0].sellerTx, sales[0].feeTx], [1, '0xaa', '0xbb']);
});

test('a transaction pays one order only; DASH amounts are unique among open orders', async () => {
  const a = await setup();
  const one = await a.market.list({ sellerId: S, sellerName: 'Seller', kind: 'good', itemId: 'copper_ore', qty: 1, price: 30, ...rules, crypto: crypto() });
  const two = await a.market.list({ sellerId: S, sellerName: 'Seller', kind: 'good', itemId: 'copper_ore', qty: 1, price: 30, ...rules, crypto: crypto() });
  const o1 = await reserve(a, one.listingId);
  await a.market.cryptoSettle({ orderId: o1.id, sellerTx: '0xaa', feeTx: '0xbb' });
  const o2 = await reserve(a, two.listingId);
  assert.equal(await code(a.market.cryptoRecordTx({ orderId: o2.id, buyerId: B, sellerTx: '0xaa' })), 'crypto_tx_used');
  assert.equal(await code(a.market.cryptoSettle({ orderId: o2.id, sellerTx: '0xcc', feeTx: '0xbb' })), 'crypto_tx_used');
  await a.market.cryptoExpire({ orderId: o2.id });
  const dash = { chain: 'dash', sellerAddress: DASH_SELLER, feeAddress: TREASURY.dash, sellerAtomic: '1000001', feeAtomic: '50001' };
  await reserve(a, two.listingId, dash);
  const three = await a.market.list({ sellerId: S, sellerName: 'Seller', kind: 'good', itemId: 'copper_ore', qty: 1, price: 30, ...rules, crypto: crypto() });
  assert.equal(await code(reserve(a, three.listingId, { ...dash, buyerId: C, buyerAccount: C })), 'crypto_amount_busy');
  assert.ok(await reserve(a, three.listingId, { ...dash, buyerId: C, buyerAccount: C, sellerAtomic: '1000002', feeAtomic: '50002' }));
});

test('expired orders free the listing; a payment after the listing closed is marked unfilled', async () => {
  const a = await setup();
  const { listingId } = await a.market.list({ sellerId: S, sellerName: 'Seller', kind: 'good', itemId: 'copper_ore', qty: 2, price: 60, ...rules, crypto: crypto() });
  const o = await reserve(a, listingId);
  assert.equal((await a.market.cryptoOpen()).length, 1);
  assert.equal((await a.market.cryptoExpire({ orderId: o.id })).status, 'expired');
  assert.equal(await a.market.cryptoExpire({ orderId: o.id }), null);
  assert.equal((await a.market.listing({ listingId })).reservedOrder, null);
  const late = await reserve(a, listingId, { buyerId: C, buyerAccount: C, buyerName: 'Other' });
  a.market._lapse(listingId);
  await a.market.buy({ listingId, buyerId: B, buyerName: 'Buyer' });
  const r = await a.market.cryptoSettle({ orderId: late.id, sellerTx: '0xdd', feeTx: '0xee' });
  assert.equal(r.status, 'unfilled');
  assert.equal(r.order.status, 'unfilled');
  assert.equal((await a.load(C)).state.goods.copper_ore, undefined);
  assert.equal((await a.market.cryptoOpen()).length, 0);
});

function spyDb(results = {}) {
  const calls = [];
  const builder = (table) => {
    const q = { table, ops: [] };
    const chain = new Proxy({}, {
      get(_, op) {
        if (op === 'then') return (res) => res({ data: results[table] || [], error: null, count: 0 });
        if (op === 'maybeSingle') return async () => ({ data: (results[table] || [])[0] || null, error: null });
        return (...args) => {
          q.ops.push([op, ...args]);
          return chain;
        };
      },
    });
    calls.push(q);
    return chain;
  };
  return {
    calls,
    from: builder,
    async rpc(fn, args) {
      calls.push({ fn, args });
      return { data: results[fn] ?? [], error: null };
    },
  };
}

test('Supabase adapter calls the crypto SQL functions with their declared parameters', async () => {
  const sql = readFileSync(new URL('../../../supabase/migrations/20261211120000_exchange_crypto_sales.sql', import.meta.url), 'utf8');
  const params = (fn) => {
    const m = sql.match(new RegExp(`function public\\.${fn}\\(([^)]*)\\)`));
    return m[1].split(',').map((p) => p.trim().split(/\s+/)[0]).filter(Boolean).sort();
  };
  const order = { id: 'o1', listing_id: 'l1', buyer_id: B, seller_id: S, chain: 'cro', seller_atomic: '95', fee_atomic: '5', usd_cents: 100, usd_price: 1, kind: 'good', item_id: 'x', qty: 1, status: 'paid', created_at: new Date().toISOString(), quote_expires_at: new Date().toISOString() };
  const db = spyDb({ market_list_crypto: [{ listing_id: 'l1', version: 3 }], market_crypto_reserve: [order], market_crypto_record_tx: [order],
    market_crypto_settle: [{ result: 'paid', version: 7 }], market_crypto_orders: [order], market_set_payout_wallet: [{ cro: CRO_SELLER }] });
  const m = createSupabaseMarket(db);
  const listed = await m.list({ sellerId: S, sellerName: 'Seller', kind: 'good', itemId: 'copper_ore', qty: 1, price: 10, ...rules, crypto: crypto(['cro']) });
  assert.deepEqual(listed, { listingId: 'l1', version: 3 });
  assert.equal((await m.setPayoutWallet({ accountId: S, chain: 'cro', address: CRO_SELLER })).cro, CRO_SELLER);
  await m.cryptoReserve({ listingId: 'l1', buyerId: B, buyerAccount: B, buyerName: 'Buyer', chain: 'cro', sellerAddress: CRO_SELLER, sellerAtomic: '95', feeAtomic: '5', feeAddress: TREASURY.cro, usdPrice: 1 });
  await m.cryptoRecordTx({ orderId: 'o1', buyerId: B, sellerTx: '0xaa' });
  const settled = await m.cryptoSettle({ orderId: 'o1', sellerTx: '0xaa', feeTx: '0xbb' });
  assert.deepEqual([settled.status, settled.version, settled.order.id], ['paid', 7, 'o1']);
  await m.cryptoExpire({ orderId: 'o1' });
  await m.cryptoAck({ buyerId: B, orderIds: ['o1'] });
  for (const c of db.calls.filter((c) => c.fn)) assert.deepEqual(Object.keys(c.args).sort(), params(c.fn), c.fn);
  assert.deepEqual(db.calls.filter((c) => c.fn).map((c) => c.fn), ['market_list_crypto', 'market_set_payout_wallet', 'market_crypto_reserve',
    'market_crypto_record_tx', 'market_crypto_settle', 'market_crypto_expire', 'market_crypto_ack']);
  assert.equal(await code(m.setPayoutWallet({ accountId: S, chain: 'cro', address: TREASURY.cro })), 'crypto_wallet_bad');
});

/* Exchange audit, 2026-12-12: settle, holds and lot prices. */
async function clocked() {
  let t = Date.now();
  const a = createMemoryAdapter({ now: () => t });
  await a.create(S, 'Seller', { state: { gold: 0, goods: { copper_ore: 10 }, materials: {}, crafted: {} } });
  await a.create(B, 'Buyer', { state: { gold: 500, goods: {}, materials: {}, crafted: {} } });
  await a.create(C, 'Other', { state: { gold: 500, goods: {}, materials: {}, crafted: {} } });
  const { listingId } = await a.market.list({ sellerId: S, sellerName: 'Seller', kind: 'good', itemId: 'copper_ore', qty: 10, price: 900, unitPrice: 100, ...rules,
    crypto: { usdCents: 1000, chains: ['cro'], wallets: { cro: CRO_SELLER } } });
  return { a, listingId, later: (ms) => { t += ms; } };
}
const buyOne = (a, listingId) => a.market.buy({ listingId, buyerId: C, buyerName: 'Other', purchase: 'one', expectedQty: 1, expectedPrice: 100 });

test('a crypto sale of the rest of a lot keeps the gold owed for earlier single sales', async () => {
  const { a, listingId } = await clocked();
  await buyOne(a, listingId);
  assert.equal((await a.market.summary({ sellerId: S })).due, 95);
  const o = await reserve(a, listingId);
  assert.equal(o.qty, 9);
  assert.equal((await a.market.cryptoSettle({ orderId: o.id, sellerTx: '0x' + '1'.repeat(64), feeTx: '0x' + '2'.repeat(64) })).status, 'paid');
  assert.equal((await a.market.summary({ sellerId: S })).due, 95, 'the 95 gold from the single sale is still owed');
  assert.equal((await a.market.collect({ sellerId: S })).gold, 95);
  assert.equal((await a.load(B)).state.goods.copper_ore, 9);
});

test('a late crypto payment for a lot that shrank is unfilled, never more items than the listing holds', async () => {
  const { a, listingId, later } = await clocked();
  const o = await reserve(a, listingId);
  assert.equal(o.qty, 10);
  later(16 * 60_000); // the 15-minute hold lapses unpaid
  await buyOne(a, listingId);
  const r = await a.market.cryptoSettle({ orderId: o.id, sellerTx: '0x' + '1'.repeat(64), feeTx: '0x' + '2'.repeat(64) });
  assert.equal(r.status, 'unfilled');
  assert.match(r.order.note, /part of the lot/);
  assert.equal((await a.load(B)).state.goods.copper_ore || 0, 0);
  assert.equal((await a.load(C)).state.goods.copper_ore, 1);
  assert.equal((await a.market.listing({ listingId })).qty, 9);
});

test('one buyer cannot hold a listing forever with fresh quotes', async () => {
  const { a, listingId, later } = await clocked();
  // Switching coins or re-quoting inside the first 30 minutes is free.
  for (let i = 0; i < 4; i++) {
    await reserve(a, listingId);
    later(5 * 60_000);
  }
  later(11 * 60_000); // 31 minutes after the first quote
  assert.equal(await code(reserve(a, listingId)), 'crypto_requote_limit');
  later(16 * 60_000); // the last hold lapses; the seller and gold buyers are free again
  assert.equal((await buyOne(a, listingId)).qty, 1);
  assert.equal(await code(reserve(a, listingId)), 'crypto_requote_limit', 'still waiting out the 2 hours');
  later(2 * 3600_000);
  assert.equal((await reserve(a, listingId)).qty, 9, 'quotes again after the wait');
});

test('the dollar price of a lot is prorated after single-item gold sales', async () => {
  const { a, listingId } = await clocked();
  await buyOne(a, listingId);
  await buyOne(a, listingId);
  const o = await reserve(a, listingId);
  assert.deepEqual([o.qty, o.usdCents], [8, 800]);
  assert.equal((await a.market.listing({ listingId })).originalQty, 10);
});

test('the crypto SQL fixes mirror the memory store', () => {
  const sql = readFileSync(new URL('../../../supabase/migrations/20261212120000_exchange_crypto_fixes.sql', import.meta.url), 'utf8');
  const settle = sql.slice(sql.indexOf('function public.market_crypto_settle'));
  assert.doesNotMatch(settle, /pending_payout\s*=\s*0/, 'settle must not wipe uncollected gold');
  assert.match(settle, /l\.qty <> o\.qty/);
  assert.match(sql, /crypto_requote_limit/);
  assert.match(sql, /market_crypto_lot_cents\(l\.crypto_usd_cents, l\.qty, l\.original_qty\)/);
});
