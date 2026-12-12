import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MARKET } from '../../src/data/market.js';
import { TREASURY, splitAtomic } from '../../src/data/cryptoMarket.js';
import { readCronosTx, readSolanaTx, usdToAtomic } from '../cryptoPay.js';
import { ANN, BEA, collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';
import { encode } from '../protocol.js';

const CRO_SELLER = '0x1111111111111111111111111111111111111111';
const CRO_BUYER = '0x2222222222222222222222222222222222222222';
const SOL_SELLER = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin';
const SOL_BUYER = '4Nd1mYBbW9Ux8Lk3bZ6NfFfW3jbCv2Rxk1gwF8hDdY7Q';
const DASH_SELLER = 'XcQbHHVMxRFsM8h6ftNZkxiZ5oYU4kx8Ne';
const AT = { x: MARKET.plaza.x, z: MARKET.plaza.z };

/** A chain client whose prices and transactions the test controls. */
function fakeChain() {
  const reads = new Map();
  const dash = new Map();
  return {
    reads,
    dash,
    prices: { cro: 0.1, sol: 150, klv: 0.003, dash: 25 },
    async price(chain) { return { price: this.prices[chain], source: 'Test', sourceTime: new Date().toISOString() }; },
    async read(_chain, hash) { return reads.get(hash) ?? { pending: true }; },
    async dashTxs(address) { return { txs: dash.get(address) || [] }; },
    async dashTx(txid) { return { tx: [...dash.values()].flat().find((t) => t.txid === txid) }; },
    async dashLocked(tx) { return tx; },
  };
}

async function market() {
  const chain = fakeChain();
  const srv = await startWorld({ cryptoChain: chain });
  await srv.persist.createCharacter(ANN, 'Ann', { state: { gold: 10, goods: { copper_ore: 10 }, materials: {}, crafted: { budgehelm: true } } });
  await srv.persist.createCharacter(BEA, 'Bea', { state: { gold: 500, goods: {}, materials: {}, crafted: {} } });
  const a = await open(srv.url);
  const b = await open(srv.url);
  const am = [];
  const bm = [];
  collect(a, am);
  collect(b, bm);
  await hello(a, 'ann', { name: 'Ann' });
  await hello(b, 'bea', { name: 'Bea' });
  let n = 0;
  const ask = async (ws, box, type, body = {}) => {
    const request_id = `c${++n}`;
    ws.send(encode(type, { ...body, request_id }));
    await waitUntil(() => box.some((m) => m.type === 'market_result' && m.request_id === request_id), 3000);
    return box.find((m) => m.type === 'market_result' && m.request_id === request_id);
  };
  for (const id of [ANN, BEA]) Object.assign(srv.world.byUser.get(id), AT);
  // Crypto quotes cost more of the request budget; refill it so the test is not rate limited.
  const refill = () => { srv.world.market.buckets = new WeakMap(); };
  return { srv, chain, a, b, am, bm, ask, refill, close: async () => { a.close(); b.close(); await srv.close(); } };
}

const evmTx = (hash, to, value, now = Date.now()) => readCronosTx({
  tx: { hash, from: CRO_BUYER, to, value: '0x' + BigInt(value).toString(16), blockNumber: '0x1', chainId: '0x19', input: '0x' },
  receipt: { status: '0x1' }, block: { timestamp: '0x' + Math.floor(now / 1000).toString(16) },
}, hash);

test('CRO: list for crypto, quote, hold, pay both legs, item delivered and seller told', async (t) => {
  const m = await market();
  t.after(() => m.close());
  // No payout wallet yet: the listing is refused.
  const noWallet = await m.ask(m.a, m.am, 'market_list', { kind: 'good', itemId: 'copper_ore', qty: 3, price: 90, crypto: { usdCents: 1250, chains: ['cro'] } });
  assert.equal(noWallet.code, 'crypto_wallet');
  assert.equal((await m.ask(m.a, m.am, 'market_wallets', { chain: 'cro', address: TREASURY.cro })).code, 'crypto_wallet_treasury');
  assert.equal((await m.ask(m.a, m.am, 'market_wallets', { chain: 'cro', address: 'nope' })).code, 'crypto_wallet_bad');
  const w = await m.ask(m.a, m.am, 'market_wallets', { chain: 'cro', address: CRO_SELLER });
  assert.equal(w.wallets.cro, CRO_SELLER);
  const listed = await m.ask(m.a, m.am, 'market_list', { kind: 'good', itemId: 'copper_ore', qty: 3, price: 90, crypto: { usdCents: 1250, chains: ['cro'] } });
  assert.equal(listed.ok, true, listed.code);
  assert.deepEqual([listed.cryptoUsdCents, listed.cryptoChains], [1250, ['cro']]);

  const found = await m.ask(m.b, m.bm, 'market_search', { q: 'copper' });
  const row = found.listings[0];
  assert.deepEqual([row.cryptoUsdCents, row.cryptoChains, row.price, row.reserved], [1250, ['cro'], 90, false]);
  assert.equal(JSON.stringify(found).includes(CRO_SELLER), false, 'seller wallets stay off the browse list');

  assert.equal((await m.ask(m.b, m.bm, 'market_crypto_quote', { listingId: row.id, chain: 'cro' })).code, 'crypto_payer');
  assert.equal((await m.ask(m.b, m.bm, 'market_crypto_quote', { listingId: row.id, chain: 'sol', payerAddress: SOL_BUYER })).code, 'crypto_not_accepted');
  m.refill();
  const q = await m.ask(m.b, m.bm, 'market_crypto_quote', { listingId: row.id, chain: 'cro', payerAddress: CRO_BUYER });
  assert.equal(q.ok, true, q.code);
  const o = q.order;
  const total = usdToAtomic(1250, 0.1, 'cro');
  const split = splitAtomic(total);
  assert.deepEqual([o.sellerAtomic, o.feeAtomic, o.totalAtomic], [split.seller.toString(), split.fee.toString(), total.toString()]);
  assert.deepEqual([o.sellerAddress, o.treasury, o.payerAddress, o.symbol], [CRO_SELLER, TREASURY.cro, CRO_BUYER, 'CRO']);
  assert.equal(o.totalAmount, '125.000000000000000000');
  assert.equal(o.memo, `MG-EXCHANGE:${o.orderId}`);

  // While held, nobody can take it for gold and the seller cannot cancel it.
  assert.equal((await m.ask(m.b, m.bm, 'market_buy', { listingId: row.id })).code, 'market_reserved');
  assert.equal((await m.ask(m.a, m.am, 'market_cancel', { listingId: row.id })).code, 'market_reserved');
  assert.equal((await m.ask(m.b, m.bm, 'market_search', { q: 'copper' })).listings[0].reserved, true);

  const feeHash = '0x' + 'f'.repeat(64);
  const sellerHash = '0x' + 'a'.repeat(64);
  assert.equal((await m.ask(m.b, m.bm, 'market_crypto_paid', { orderId: o.orderId, sellerTx: 'bad' })).code, 'crypto_tx');
  // The fee arrives first: the order waits for the seller's share.
  m.chain.reads.set(feeHash, evmTx(feeHash, TREASURY.cro, o.feeAtomic));
  const half = await m.ask(m.b, m.bm, 'market_crypto_paid', { orderId: o.orderId, feeTx: feeHash });
  assert.equal(half.ok, true, half.code);
  assert.deepEqual([half.order.status, half.check.fee.ok, half.check.seller.ok], ['pending', true, false]);
  assert.equal((await m.ask(m.a, m.am, 'market_crypto_drop', { orderId: o.orderId })).code, 'crypto_order', 'only the buyer can drop it');
  assert.equal((await m.ask(m.b, m.bm, 'market_crypto_drop', { orderId: o.orderId })).code, 'crypto_paying');

  m.refill();
  m.chain.reads.set(sellerHash, evmTx(sellerHash, CRO_SELLER, o.sellerAtomic));
  const done = await m.ask(m.b, m.bm, 'market_crypto_paid', { orderId: o.orderId, sellerTx: sellerHash });
  assert.equal(done.ok, true, done.code);
  assert.equal(done.order.status, 'paid');
  await waitUntil(() => m.bm.some((x) => x.type === 'market_notice' && x.kind === 'crypto_bought'));
  await waitUntil(() => m.am.some((x) => x.type === 'market_notice' && x.kind === 'crypto_sold'));
  const bought = m.bm.find((x) => x.kind === 'crypto_bought');
  assert.deepEqual([bought.itemKind, bought.itemId, bought.qty, bought.orderId], ['good', 'copper_ore', 3, o.orderId]);
  assert.equal(m.am.find((x) => x.kind === 'crypto_sold').sellerTx, sellerHash);
  assert.equal((await m.srv.persist.loadCharacter(BEA)).state.goods.copper_ore, 3);
  assert.equal((await m.srv.persist.loadCharacter(BEA)).state.gold, 500, 'no gold moves on a crypto sale');

  m.refill();
  const sellerMine = await m.ask(m.a, m.am, 'market_mine');
  assert.equal(sellerMine.ok, true, sellerMine.code);
  assert.equal(sellerMine.cryptoSales.length, 1);
  assert.equal(sellerMine.cryptoSales[0].sellerTx, sellerHash);
  assert.equal(sellerMine.due, 0);
  const buyerMine = await m.ask(m.b, m.bm, 'market_mine');
  assert.equal(buyerMine.ok, true, buyerMine.code);
  assert.deepEqual(buyerMine.cryptoOrders.map((x) => [x.orderId, x.status, x.delivered]), [[o.orderId, 'paid', false]]);
  await m.ask(m.b, m.bm, 'market_crypto_ack', { orderIds: [o.orderId] });
  assert.equal((await m.ask(m.b, m.bm, 'market_mine')).cryptoOrders.length, 0);
});

test('SOL: one transaction pays both legs; a wrong payer or short fee never settles', async (t) => {
  const m = await market();
  t.after(() => m.close());
  await m.ask(m.a, m.am, 'market_wallets', { chain: 'sol', address: SOL_SELLER });
  const l = await m.ask(m.a, m.am, 'market_list', { kind: 'gear', itemId: 'budgehelm', qty: 1, price: 300, crypto: { usdCents: 3000, chains: ['sol'] } });
  assert.equal(l.ok, true, l.code);
  const q = (await m.ask(m.b, m.bm, 'market_crypto_quote', { listingId: l.listingId, chain: 'sol', payerAddress: SOL_BUYER })).order;
  const sig = (c) => c.repeat(88);
  const solTx = (signature, payer, fee) => readSolanaTx({
    blockTime: Math.floor(Date.now() / 1000), meta: { err: null },
    transaction: { signatures: [signature], message: { accountKeys: [payer], instructions: [
      { program: 'system', programId: '11111111111111111111111111111111', parsed: { type: 'transfer', info: { source: payer, destination: SOL_SELLER, lamports: Number(q.sellerAtomic) } } },
      { program: 'system', programId: '11111111111111111111111111111111', parsed: { type: 'transfer', info: { source: payer, destination: TREASURY.sol, lamports: fee } } },
      { program: 'spl-memo', programId: 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr', parsed: q.memo },
    ] } },
  }, signature);
  // A visible transaction that does not pay this order (short fee, someone else's wallet) is refused, not stored.
  m.chain.reads.set(sig('2'), solTx(sig('2'), SOL_BUYER, Number(q.feeAtomic) - 1));
  const short = await m.ask(m.b, m.bm, 'market_crypto_paid', { orderId: q.orderId, sellerTx: sig('2') });
  assert.deepEqual([short.ok, short.code], [false, 'crypto_tx_mismatch']);
  m.chain.reads.set(sig('4'), solTx(sig('4'), SOL_SELLER, Number(q.feeAtomic)));
  const stranger = await m.ask(m.b, m.bm, 'market_crypto_paid', { orderId: q.orderId, sellerTx: sig('4') });
  assert.deepEqual([stranger.ok, stranger.code], [false, 'crypto_tx_mismatch']);
  // A transaction not yet visible is stored, and the watcher settles it once it confirms.
  const sent = await m.ask(m.b, m.bm, 'market_crypto_paid', { orderId: q.orderId, sellerTx: sig('3') });
  assert.deepEqual([sent.ok, sent.order.status, sent.order.sellerTx], [true, 'pending', sig('3')]);
  m.chain.reads.set(sig('3'), solTx(sig('3'), SOL_BUYER, Number(q.feeAtomic)));
  await m.srv.world.market.sweep();
  await waitUntil(() => m.bm.some((x) => x.type === 'market_notice' && x.kind === 'crypto_bought'));
  assert.equal((await m.srv.persist.loadCharacter(BEA)).state.crafted.budgehelm, true);
});

test('DASH: two exact-amount payments found by the watcher; an unpaid quote can be dropped', async (t) => {
  const m = await market();
  t.after(() => m.close());
  await m.ask(m.a, m.am, 'market_wallets', { chain: 'dash', address: DASH_SELLER });
  const l = await m.ask(m.a, m.am, 'market_list', { kind: 'good', itemId: 'copper_ore', qty: 2, price: 50, crypto: { usdCents: 500, chains: ['dash'] } });
  const q1 = (await m.ask(m.b, m.bm, 'market_crypto_quote', { listingId: l.listingId, chain: 'dash' })).order;
  const base = splitAtomic(usdToAtomic(500, 25, 'dash'));
  assert.ok(BigInt(q1.sellerAtomic) > base.seller && BigInt(q1.sellerAtomic) < base.seller + 1000n, 'seller amount carries a tag');
  assert.ok(BigInt(q1.feeAtomic) > base.fee && BigInt(q1.feeAtomic) < base.fee + 1000n, 'fee amount carries a tag');
  const dropped = await m.ask(m.b, m.bm, 'market_crypto_drop', { orderId: q1.orderId });
  assert.equal(dropped.order.status, 'expired');
  assert.equal((await m.ask(m.b, m.bm, 'market_search', { q: 'copper' })).listings[0].reserved, false);

  m.refill();
  const q = (await m.ask(m.b, m.bm, 'market_crypto_quote', { listingId: l.listingId, chain: 'dash' })).order;
  const duffs = (atomic) => `${BigInt(atomic) / 100000000n}.${(BigInt(atomic) % 100000000n).toString().padStart(8, '0')}`;
  const tx = (id, address, atomic) => ({ txid: id.repeat(64), time: Math.floor(Date.now() / 1000), txlock: true, vout: [{ value: duffs(atomic), scriptPubKey: { addresses: [address] } }] });
  m.chain.dash.set(DASH_SELLER, [tx('1', DASH_SELLER, q.sellerAtomic)]);
  await m.srv.world.market.sweep();
  assert.equal((await m.srv.persist.market.cryptoOrder({ orderId: q.orderId })).status, 'pending', 'the fee is still missing');
  m.chain.dash.set(TREASURY.dash, [tx('2', TREASURY.dash, BigInt(q.feeAtomic) + 1n)]);
  await m.srv.world.market.sweep();
  assert.equal((await m.srv.persist.market.cryptoOrder({ orderId: q.orderId })).status, 'pending', 'an inexact fee does not count');
  m.chain.dash.set(TREASURY.dash, [tx('3', TREASURY.dash, q.feeAtomic)]);
  await m.srv.world.market.sweep();
  const paid = await m.srv.persist.market.cryptoOrder({ orderId: q.orderId });
  assert.deepEqual([paid.status, paid.sellerTx, paid.feeTx], ['paid', '1'.repeat(64), '3'.repeat(64)]);
  assert.equal((await m.srv.persist.loadCharacter(BEA)).state.goods.copper_ore, 2);
});

test('the watcher expires a quote nobody paid and frees the listing', async (t) => {
  const m = await market();
  t.after(() => m.close());
  await m.ask(m.a, m.am, 'market_wallets', { chain: 'cro', address: CRO_SELLER });
  const l = await m.ask(m.a, m.am, 'market_list', { kind: 'good', itemId: 'copper_ore', qty: 1, price: 20, crypto: { usdCents: 200, chains: ['cro'] } });
  const q = (await m.ask(m.b, m.bm, 'market_crypto_quote', { listingId: l.listingId, chain: 'cro', payerAddress: CRO_BUYER })).order;
  const realNow = Date.now;
  Date.now = () => realNow() + 50 * 60_000;
  try {
    await m.srv.world.market.sweep();
  } finally {
    Date.now = realNow;
  }
  assert.equal((await m.srv.persist.market.cryptoOrder({ orderId: q.orderId })).status, 'expired');
  await waitUntil(() => m.bm.some((x) => x.type === 'market_notice' && x.kind === 'crypto_expired'));
  const sold = await m.ask(m.b, m.bm, 'market_buy', { listingId: l.listingId });
  assert.equal(sold.ok, true, sold.code);
});

test('a reported transfer still confirming is not expired at the late deadline; an unpaid quote is', async (t) => {
  const m = await market();
  t.after(() => m.close());
  await m.ask(m.a, m.am, 'market_wallets', { chain: 'cro', address: CRO_SELLER });
  const l = await m.ask(m.a, m.am, 'market_list', { kind: 'good', itemId: 'copper_ore', qty: 3, price: 90, crypto: { usdCents: 1250, chains: ['cro'] } });
  const q = (await m.ask(m.b, m.bm, 'market_crypto_quote', { listingId: l.listingId, chain: 'cro', payerAddress: CRO_BUYER })).order;
  // The fee transfer is sent but not visible yet (the fake chain answers "pending").
  const paid = await m.ask(m.b, m.bm, 'market_crypto_paid', { orderId: q.orderId, feeTx: '0x' + 'f'.repeat(64) });
  assert.equal(paid.ok, true, paid.code);
  const wm = m.srv.world.market;
  const stored = await m.srv.persist.market.cryptoOrder({ orderId: q.orderId });
  const past = new Date(Date.now() - 2 * 3600_000).toISOString(); // well past the 30-minute late window
  const kept = await wm.checkOrder({ ...stored, quoteExpiresAt: past }, { force: true });
  assert.equal(kept.order.status, 'pending');
  assert.equal((await m.srv.persist.market.cryptoOrder({ orderId: q.orderId })).status, 'pending');
  const bare = await wm.checkOrder({ ...stored, sellerTx: null, feeTx: null, quoteExpiresAt: past }, { force: true });
  assert.equal(bare.order.status, 'expired');
});
