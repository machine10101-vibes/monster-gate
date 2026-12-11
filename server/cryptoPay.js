import {
  SOLANA_MEMO_PROGRAMS, dashToDuffs, hexUtf8, parseCoinbaseSpot, parseCryptoComTicker, parseKrakenTicker,
  readBlockchairDashLock, readDashTransfer, withDashLock,
} from '../supabase/functions/_shared/payChains.js';
import { CRYPTO, TREASURY, cleanAddress, coinById, exchangeMemo, orderIdFromMemo } from '../src/data/cryptoMarket.js';

/**
 * On-chain reading for crypto sales on the Gilantre Exchange.
 *
 * The readers below are pure: they take what a chain's public API returned and say which transfers it made. The
 * client at the bottom fetches that JSON (and live prices) with timeouts and a short price cache. checkOrderPayment
 * decides whether an order's two legs (the seller's share and the treasury fee) were really paid.
 *
 * Nothing here holds a key or sends a transaction: buyers pay sellers and the treasury from their own wallets.
 */

const KLV_HASH = /^[0-9a-f]{64}$/;
const EVM_HASH = /^0x[0-9a-f]{64}$/;
const SOL_SIG = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/;
const DASH_TXID = /^[0-9a-f]{64}$/;
const EARLY_MS = 2 * 60_000;

const big = (v) => {
  try {
    const n = BigInt(String(v ?? '0').split('.')[0]);
    return n > 0n ? n : 0n;
  } catch {
    return 0n;
  }
};

const millis = (v) => {
  if (v === null || v === undefined || v === '') return NaN;
  const n = Number(v);
  if (Number.isFinite(n)) return n < 1e12 ? n * 1000 : n;
  return Date.parse(String(v));
};

/** A transaction id in its canonical form for a chain, or '' when it is not one. */
export function cleanTxId(chain, value) {
  const text = String(value ?? '').trim();
  if (chain === 'cro') {
    const lower = text.toLowerCase();
    const hex = lower.startsWith('0x') ? lower : `0x${lower}`;
    return EVM_HASH.test(hex) ? hex : '';
  }
  if (chain === 'sol') return SOL_SIG.test(text) ? text : '';
  if (chain === 'klv') return KLV_HASH.test(text.toLowerCase()) ? text.toLowerCase() : '';
  if (chain === 'dash') return DASH_TXID.test(text.toLowerCase()) ? text.toLowerCase() : '';
  return '';
}

/** Every reading of a transaction's data field that could hold an order label: as text, base64 or hex. */
function memoOrders(value) {
  const out = new Set();
  const items = Array.isArray(value) ? value : value == null ? [] : [value];
  for (const item of items.slice(0, 8)) {
    const text = String(item ?? '').trim();
    if (!text || text.length > 400) continue;
    const tries = [text, hexUtf8(text)];
    try {
      if (/^[A-Za-z0-9+/=]+$/.test(text)) tries.push(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(text), (c) => c.charCodeAt(0))));
    } catch { /* not base64 */ }
    for (const t of tries) {
      const id = orderIdFromMemo(t);
      if (id) out.add(id);
    }
  }
  return [...out];
}

/**
 * A Klever transaction (api.mainnet.klever.org /v1.0/transaction/<hash>) → { pending } | { error } |
 * { payer, transfers: [{ from, to, amount }], orders: [order ids named in its data], txMillis, hash }.
 * Only KLV transfers count. Receipts (what the chain executed) are preferred over the contracts that were asked for.
 */
export function readKleverTx(json, hash) {
  const tx = json?.data?.transaction ?? json?.transaction ?? json?.data ?? json;
  if (!tx || typeof tx !== 'object' || !tx.hash) return { pending: true };
  if (String(tx.hash).toLowerCase() !== hash) return { error: 'The transaction hash does not match.' };
  const chainId = String(tx.chainID ?? tx.chainId ?? '');
  if (chainId && chainId !== '108') return { error: 'This transaction is not on Klever mainnet.' };
  const status = String(tx.status ?? json?.data?.status ?? '').toLowerCase();
  if (['fail', 'failed', 'error', 'invalid'].includes(status)) return { error: 'This Klever transaction failed on-chain.' };
  if (!['success', 'onchain', 'on-chain', 'confirmed'].includes(status)) return { pending: true };
  const code = String(tx.resultCode ?? tx.result_code ?? 'Ok');
  if (code && code.toLowerCase() !== 'ok') return { error: 'This Klever transaction failed on-chain.' };
  const payer = String(tx.sender ?? tx.from ?? '');
  if (!cleanAddress('klv', payer)) return { error: 'This Klever transaction has no sender.' };
  const isKlv = (asset) => !asset || String(asset).toUpperCase() === 'KLV';
  const transfers = [];
  for (const r of Array.isArray(tx.receipts) ? tx.receipts : []) {
    const type = String(r?.typeString ?? r?.type_string ?? '').toLowerCase();
    if (type !== 'transfer' || !isKlv(r?.assetId ?? r?.asset_id)) continue;
    const amount = big(r?.value);
    if (amount > 0n) transfers.push({ from: String(r?.from ?? ''), to: String(r?.to ?? ''), amount });
  }
  if (!transfers.length) {
    for (const c of Array.isArray(tx.contract) ? tx.contract : Array.isArray(tx.contracts) ? tx.contracts : []) {
      const type = String(c?.typeString ?? c?.type_string ?? '');
      if (!(Number(c?.type) === 0 || /^transfer/i.test(type))) continue;
      const p = c?.parameter ?? c?.Parameter ?? {};
      if (!isKlv(p.assetId ?? p.kda ?? p.asset_id)) continue;
      const amount = big(p.amount);
      if (amount > 0n) transfers.push({ from: payer, to: String(p.toAddress ?? p.receiver ?? p.to ?? ''), amount });
    }
  }
  const txMillis = millis(tx.timestamp ?? tx.blockTimestamp ?? tx.createdAt);
  if (!Number.isFinite(txMillis)) return { pending: true };
  return { payer, transfers, orders: memoOrders(tx.data ?? tx.Data), txMillis, hash };
}

/**
 * A Cronos transaction from JSON-RPC (eth_getTransactionByHash, eth_getTransactionReceipt, eth_getBlockByNumber) →
 * { pending } | { error } | { payer, transfers: [{ from, to, amount }], orders, txMillis, hash }.
 */
export function readCronosTx({ tx, receipt, block }, hash) {
  if (!tx) return { pending: true };
  if (String(tx.hash || '').toLowerCase() !== hash) return { error: 'The transaction hash does not match.' };
  if (!tx.blockNumber || !receipt) return { pending: true };
  if (tx.chainId !== undefined && tx.chainId !== null && Number(tx.chainId) !== 25) return { error: 'This transaction is not on Cronos mainnet.' };
  if (String(receipt.status).toLowerCase() !== '0x1') return { error: 'This Cronos transaction failed on-chain.' };
  const payer = String(tx.from || '').toLowerCase();
  let amount = 0n;
  try { amount = BigInt(tx.value); } catch { amount = 0n; }
  const txMillis = block?.timestamp ? Number(BigInt(block.timestamp)) * 1000 : NaN;
  if (!Number.isFinite(txMillis)) return { pending: true };
  const transfers = amount > 0n ? [{ from: payer, to: String(tx.to || '').toLowerCase(), amount }] : [];
  return { payer, transfers, orders: memoOrders(tx.input ?? tx.data), txMillis, hash };
}

/**
 * A Solana transaction (getTransaction, jsonParsed) → { pending } | { error } |
 * { payer, transfers: [{ from, to, amount }], orders, txMillis, hash }. Only System Program SOL transfers count.
 */
export function readSolanaTx(result, signature) {
  if (!result) return { pending: true };
  const sigs = result?.transaction?.signatures;
  if (!Array.isArray(sigs) || sigs[0] !== signature) return { error: 'The transaction signature does not match.' };
  if (result?.meta?.err) return { error: 'This Solana transaction failed on-chain.' };
  const message = result?.transaction?.message || {};
  const keys = Array.isArray(message.accountKeys) ? message.accountKeys : [];
  const payer = typeof keys[0] === 'string' ? keys[0] : String(keys[0]?.pubkey ?? '');
  if (!cleanAddress('sol', payer)) return { error: 'This Solana transaction has no fee payer.' };
  const transfers = [];
  const memos = [];
  for (const ix of Array.isArray(message.instructions) ? message.instructions : []) {
    const program = String(ix?.programId ?? '');
    if (SOLANA_MEMO_PROGRAMS.includes(program) || ix?.program === 'spl-memo') {
      if (typeof ix.parsed === 'string') memos.push(ix.parsed);
      continue;
    }
    if (ix?.program !== 'system' || program !== '11111111111111111111111111111111') continue;
    if (String(ix?.parsed?.type || '') !== 'transfer') continue;
    const info = ix?.parsed?.info || {};
    const amount = big(info.lamports);
    if (amount > 0n) transfers.push({ from: String(info.source ?? ''), to: String(info.destination ?? ''), amount });
  }
  const txMillis = Number(result.blockTime) * 1000;
  if (!Number.isFinite(txMillis) || txMillis <= 0) return { pending: true };
  return { payer, transfers, orders: memoOrders(memos), txMillis, hash: signature };
}

/** When a transfer may have been sent to count for an order: from just before the quote to a while after it ran out. */
export function orderWindow(order) {
  const from = Date.parse(order.createdAt) - EARLY_MS;
  const to = Date.parse(order.quoteExpiresAt) + CRYPTO.lateMinutes * 60_000;
  return { from, to };
}

const sumTo = (read, from, to) => read.transfers.filter((t) => t.to === to && (!from || t.from === from)).reduce((a, t) => a + t.amount, 0n);

/**
 * Does one read transaction pay one leg of an order? `leg` is 'seller' or 'fee'.
 * Returns { ok: true } or { ok: false, reason, pending? }.
 */
export function legPaidBy(order, leg, read, now = Date.now()) {
  if (!read || read.pending) return { ok: false, pending: true, reason: 'Waiting for the network to confirm the payment.' };
  if (read.error) return { ok: false, reason: read.error };
  // The label is checked whenever the chain's API shows one. Without it the payment is still pinned: it must come from
  // the quoted wallet, pay this seller and the treasury in full inside the window, and a transaction pays one order only.
  if (read.orders.length && !read.orders.includes(String(order.id).toLowerCase())) return { ok: false, reason: 'This transaction carries another order’s payment reference.' };
  if (order.payerAddress && read.payer !== order.payerAddress) return { ok: false, reason: 'The payment came from a different wallet than the one quoted.' };
  const to = leg === 'seller' ? order.sellerAddress : order.treasury;
  const want = BigInt(leg === 'seller' ? order.sellerAtomic : order.feeAtomic);
  if (sumTo(read, order.payerAddress, to) < want) {
    return { ok: false, reason: leg === 'seller' ? 'The seller’s share was not sent in full to the seller’s wallet.' : 'The 5% Exchange fee was not sent in full to the Monster Gate treasury.' };
  }
  const w = orderWindow(order);
  if (read.txMillis < w.from || read.txMillis > w.to || read.txMillis > now + 60_000) {
    return { ok: false, reason: 'The payment was sent outside this order’s quote window.' };
  }
  return { ok: true };
}

/** Does a Dash transaction (Insight shape, already lock-checked) send exactly `atomic` duffs to `address` in the window? */
export function dashLegPaidBy(order, leg, tx) {
  const address = leg === 'seller' ? order.sellerAddress : order.treasury;
  const want = BigInt(leg === 'seller' ? order.sellerAtomic : order.feeAtomic);
  const txid = String(tx?.txid || '').toLowerCase();
  if (!DASH_TXID.test(txid)) return { ok: false, reason: 'Not a Dash transaction.' };
  const read = readDashTransfer(tx, txid, address);
  if (read.pending) return { ok: false, pending: true, reason: 'Waiting for Dash to lock the payment.' };
  if (read.error) return { ok: false, reason: read.error };
  if (!read.amounts.some((a) => a === want)) return { ok: false, reason: 'This transaction does not send the exact DASH amount of the order.' };
  const w = orderWindow(order);
  if (read.txMillis < w.from || read.txMillis > w.to) return { ok: false, reason: 'The payment was sent outside this order’s quote window.' };
  return { ok: true, txid };
}

/** Does any output of an Insight transaction send exactly `atomic` duffs to `address`? (Before the lock check.) */
export function dashHasExactOutput(tx, address, atomic) {
  const want = BigInt(atomic);
  return (Array.isArray(tx?.vout) ? tx.vout : []).some((o) => {
    const to = o?.scriptPubKey?.addresses;
    return Array.isArray(to) && to.length === 1 && to[0] === address && dashToDuffs(o.value) === want;
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Prices

const KLV_ASSET = 'KLV';
const USDT_ASSET = 'USDT-23V8';
const assetOf = (v) => (typeof v === 'string' ? v : String(v?.asset_id ?? v?.assetId ?? v?.id ?? v?.ticker ?? v?.symbol ?? ''));
const rows = (j) => {
  const root = j?.data ?? j;
  if (Array.isArray(root)) return root;
  for (const k of ['pools', 'items', 'results', 'list', 'reserves']) if (Array.isArray(root?.[k])) return root[k];
  return [];
};
const firstNumber = (v, ...keys) => {
  for (const k of keys) {
    const n = Number(v?.[k]);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return null;
};

/** The Swopus KLV/USDT pool out of /api/public/pools: { pool, pairId } or null. Same pool the Gate Pass prices KLV from. */
export function swopusKlvPool(json) {
  const pool = rows(json).find((p) => {
    const a = assetOf(p?.base_asset_id ?? p?.baseAssetId ?? p?.token0 ?? p?.base_token);
    const b = assetOf(p?.quote_asset_id ?? p?.quoteAssetId ?? p?.token1 ?? p?.quote_token);
    return (a === KLV_ASSET && b === USDT_ASSET) || (a === USDT_ASSET && b === KLV_ASSET);
  });
  const pairId = pool?.pair_id ?? pool?.pairId ?? pool?.id;
  return pool && pairId != null ? { pool, pairId: String(pairId) } : null;
}

/** USD per KLV from a Swopus pool and its /api/pools/reserves answer, or null when stale or incomplete. */
export function swopusKlvPrice(pool, pairId, json, now = Date.now()) {
  const list = rows(json);
  const reserve = list.find((r) => String(r?.pair_id ?? r?.pairId ?? r?.id) === pairId) ?? list[0];
  if (!reserve) return null;
  const meta = json?.data && !Array.isArray(json.data) ? json.data : json;
  const lag = Number(meta?.indexer_lag_blocks ?? reserve?.indexer_lag_blocks ?? 0);
  const stale = meta?.stale === true || String(meta?.stale ?? '').toLowerCase() === 'true' || reserve?.stale === true;
  if (stale || (Number.isFinite(lag) && lag > 20)) return null;
  const base = assetOf(pool?.base_asset_id ?? pool?.baseAssetId ?? pool?.token0 ?? pool?.base_token);
  const d0 = Number(pool?.base_decimals ?? pool?.token0_decimals ?? pool?.token0?.decimals ?? 6);
  const d1 = Number(pool?.quote_decimals ?? pool?.token1_decimals ?? pool?.token1?.decimals ?? 6);
  if (![d0, d1].every((d) => Number.isInteger(d) && d >= 0 && d <= 18)) return null;
  const r0 = firstNumber(reserve, 'reserve0_raw', 'reserve0', 'reserve_0');
  const r1 = firstNumber(reserve, 'reserve1_raw', 'reserve1', 'reserve_1');
  if (!r0 || !r1) return null;
  const ratio = (r1 / 10 ** d1) / (r0 / 10 ** d0);
  const price = base === KLV_ASSET ? ratio : 1 / ratio;
  if (!Number.isFinite(price) || price <= 0) return null;
  const at = millis(reserve?.ts ?? reserve?.updated_at ?? meta?.ts);
  return { price, sourceTime: new Date(Number.isFinite(at) && at <= now + 120_000 ? at : now).toISOString(), source: 'Swopus' };
}

/**
 * Atomic amount of a coin worth `usdCents` at `price` USD per coin, rounded up to the coin's display places so the
 * seller never receives less than the listed price.
 */
export function usdToAtomic(usdCents, price, chain) {
  const c = coinById(chain);
  const p = Number(price);
  if (!c || !Number.isFinite(p) || p <= 0 || !(usdCents > 0)) throw new Error('invalid quote inputs');
  const steps = BigInt(Math.ceil((usdCents / 100 / p) * 10 ** c.places));
  if (steps <= 0n) throw new Error('invalid quote amount');
  return steps * 10n ** BigInt(c.decimals - c.places);
}

// ---------------------------------------------------------------------------------------------------------------
// Network client

/**
 * Fetches prices and transactions. `fetch` and the endpoint URLs can be replaced (tests, or a private RPC through
 * CRONOS_RPC_URL / SOLANA_RPC_URL / DASH_INSIGHT_URL). Every call times out; an unreachable chain reads as
 * { unreachable: true }, never as "not paid".
 */
export function createChainClient({ fetch = globalThis.fetch, env = process.env, now = () => Date.now() } = {}) {
  const urls = {
    klever: env.KLEVER_API_URL || 'https://api.mainnet.klever.org',
    cronos: env.CRONOS_RPC_URL || 'https://evm.cronos.org',
    solana: env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com',
    insight: env.DASH_INSIGHT_URL || 'https://insight.dash.org/insight-api',
    dashLock: env.DASH_LOCK_URL || 'https://api.blockchair.com/dash/dashboards/transaction/',
    swopus: env.SWOPUS_API_URL || 'https://api4.swopus.com',
  };
  const cache = new Map();

  async function request(url, init = {}, timeout = 9000) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeout);
    try {
      const r = await fetch(url, { ...init, signal: ctl.signal, headers: { accept: 'application/json', 'cache-control': 'no-cache', ...(init.headers || {}) } });
      if (r.status === 404) return { missing: true };
      if (r.status === 204) return { json: null };
      if (!r.ok) return { failed: true };
      return { json: await r.json() };
    } catch {
      return { failed: true };
    } finally {
      clearTimeout(timer);
    }
  }
  const getJson = async (url) => (await request(url)).json ?? null;
  async function rpc(url, method, params) {
    const r = await request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }, 10_000);
    if (r.failed || r.missing || r.json?.error) return { failed: true };
    return { result: r.json?.result ?? null };
  }

  async function freshPrice(chain) {
    if (chain === 'klv') {
      const found = swopusKlvPool(await getJson(`${urls.swopus}/api/public/pools`));
      if (!found) return null;
      return swopusKlvPrice(found.pool, found.pairId, await getJson(`${urls.swopus}/api/pools/reserves?pair_ids=${encodeURIComponent(found.pairId)}`), now());
    }
    if (chain === 'dash') {
      return parseCoinbaseSpot(await getJson('https://api.coinbase.com/v2/prices/DASH-USD/spot'), now())
        || parseKrakenTicker(await getJson('https://api.kraken.com/0/public/Ticker?pair=DASHUSD'), 'DASHUSD', now());
    }
    const instrument = chain === 'cro' ? 'CRO_USD' : 'SOL_USD';
    const p = parseCryptoComTicker(await getJson(`https://api.crypto.com/exchange/v1/public/get-tickers?instrument_name=${instrument}`), instrument, now());
    if (p) return p;
    // Coinbase as a fallback for SOL only: its CRO book is thin and can sit far from the market.
    return chain === 'sol' ? parseCoinbaseSpot(await getJson('https://api.coinbase.com/v2/prices/SOL-USD/spot'), now()) : null;
  }

  return {
    urls,
    /** Live USD price of a coin: { price, sourceTime, source } or null. Cached for 15 seconds. */
    async price(chain) {
      const hit = cache.get(chain);
      if (hit && now() - hit.at < 15_000) return hit.value;
      const value = await freshPrice(chain);
      if (value) cache.set(chain, { at: now(), value });
      return value;
    },

    /** Read a transaction on a memo chain (klv, cro, sol): the reader's result, or { unreachable }. */
    async read(chain, hash) {
      if (chain === 'klv') {
        const r = await request(`${urls.klever}/v1.0/transaction/${hash}`);
        if (r.missing) return { pending: true };
        if (r.failed) return { unreachable: true };
        return readKleverTx(r.json, hash);
      }
      if (chain === 'cro') {
        const tx = await rpc(urls.cronos, 'eth_getTransactionByHash', [hash]);
        if (tx.failed) return { unreachable: true };
        if (!tx.result?.blockNumber) return readCronosTx({ tx: tx.result, receipt: null, block: null }, hash);
        const [receipt, block] = await Promise.all([
          rpc(urls.cronos, 'eth_getTransactionReceipt', [hash]),
          rpc(urls.cronos, 'eth_getBlockByNumber', [tx.result.blockNumber, false]),
        ]);
        if (receipt.failed || block.failed) return { unreachable: true };
        return readCronosTx({ tx: tx.result, receipt: receipt.result, block: block.result }, hash);
      }
      if (chain === 'sol') {
        const r = await rpc(urls.solana, 'getTransaction', [hash, { encoding: 'jsonParsed', commitment: 'confirmed', maxSupportedTransactionVersion: 0 }]);
        if (r.failed) return { unreachable: true };
        return readSolanaTx(r.result, hash);
      }
      return { error: 'Unknown chain.' };
    },

    /** Recent transactions touching a Dash address (newest first, two pages), or { unreachable }. */
    async dashTxs(address, sinceMillis) {
      const out = [];
      for (const page of [0, 1]) {
        const r = await request(`${urls.insight}/txs?address=${encodeURIComponent(address)}&pageNum=${page}`);
        if (r.failed) return page === 0 ? { unreachable: true } : { txs: out };
        const txs = Array.isArray(r.json?.txs) ? r.json.txs : [];
        out.push(...txs);
        const oldest = Math.min(...txs.map((t) => Number(t?.time) || Infinity));
        if (!txs.length || oldest * 1000 < sinceMillis) break;
      }
      return { txs: out };
    },

    /** One Dash transaction by id, or { pending } before Insight has it, or { unreachable }. */
    async dashTx(txid) {
      const r = await request(`${urls.insight}/tx/${txid}`);
      if (r.missing) return { pending: true };
      if (r.failed) return { unreachable: true };
      return { tx: r.json };
    },

    /** Insight's view of a Dash transaction, marked settled when Dash has InstantSend-locked it (Blockchair). */
    async dashLocked(tx) {
      if (tx?.txlock === true || Number(tx?.confirmations) >= 1) return tx;
      const txid = String(tx?.txid || '').toLowerCase();
      const r = await request(urls.dashLock + txid, {}, 8000);
      const lock = r.json ? readBlockchairDashLock(r.json, txid) : null;
      return withDashLock(tx, lock);
    },
  };
}

/** The order fields the checks need, from a stored order. */
export function orderTerms(o) {
  return {
    id: o.id,
    chain: o.chain,
    payerAddress: o.chain === 'dash' ? '' : o.payerAddress,
    sellerAddress: o.sellerAddress,
    treasury: TREASURY[o.chain],
    sellerAtomic: String(o.sellerAtomic),
    feeAtomic: String(o.feeAtomic),
    createdAt: o.createdAt,
    quoteExpiresAt: o.quoteExpiresAt,
  };
}

/**
 * Check an order's payment on-chain. `client` is a chain client; `order` a stored order with any transaction ids the
 * buyer reported. Returns { paid: true, sellerTx, feeTx } when both legs are confirmed, otherwise
 * { paid: false, seller, fee, unreachable? } with each leg's { ok, reason, pending }.
 */
export async function checkOrderPayment(client, order, now = Date.now()) {
  const terms = orderTerms(order);
  if (order.chain === 'dash') return checkDash(client, order, terms);
  const hashes = [...new Set([order.sellerTx, order.feeTx].filter(Boolean))];
  if (!hashes.length) return { paid: false, seller: { ok: false, pending: true }, fee: { ok: false, pending: true } };
  const reads = new Map();
  for (const h of hashes) {
    const r = await client.read(order.chain, h);
    if (r.unreachable) return { paid: false, unreachable: true, seller: { ok: false, pending: true }, fee: { ok: false, pending: true } };
    reads.set(h, r);
  }
  const leg = (which, hash) => {
    if (!hash) return { ok: false, pending: true, reason: 'Waiting for this transfer.' };
    return legPaidBy(terms, which, reads.get(hash), now);
  };
  const seller = leg('seller', order.sellerTx);
  const fee = leg('fee', order.feeTx);
  return seller.ok && fee.ok ? { paid: true, sellerTx: order.sellerTx, feeTx: order.feeTx } : { paid: false, seller, fee };
}

async function checkDash(client, order, terms) {
  const since = Date.parse(order.createdAt) - EARLY_MS;
  const find = async (leg, known) => {
    const address = leg === 'seller' ? terms.sellerAddress : terms.treasury;
    const want = leg === 'seller' ? terms.sellerAtomic : terms.feeAtomic;
    let candidates;
    if (known) {
      const r = await client.dashTx(known);
      if (r.unreachable) return { unreachable: true };
      candidates = r.tx ? [r.tx] : [];
    } else {
      const r = await client.dashTxs(address, since);
      if (r.unreachable) return { unreachable: true };
      candidates = r.txs.filter((tx) => dashHasExactOutput(tx, address, want));
    }
    let last = { ok: false, pending: true, reason: 'Waiting for this DASH payment.' };
    for (const tx of candidates) {
      const v = dashLegPaidBy(terms, leg, await client.dashLocked(tx));
      if (v.ok) return v;
      if (!v.pending || known) last = v;
    }
    return last;
  };
  const seller = await find('seller', order.sellerTx);
  const fee = await find('fee', order.feeTx);
  if (seller.unreachable || fee.unreachable) return { paid: false, unreachable: true, seller: { ok: false, pending: true }, fee: { ok: false, pending: true } };
  return seller.ok && fee.ok ? { paid: true, sellerTx: seller.txid, feeTx: fee.txid } : { paid: false, seller, fee };
}

export { exchangeMemo };
