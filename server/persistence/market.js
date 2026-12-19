import { randomUUID } from 'node:crypto';
import { PersistenceError } from './errors.js';
import { requireUserId } from './ids.js';
import { remainingLotPrice } from '../../src/data/market.js';
import { cryptoOfferProblem, cleanAddress, isTreasury, lotUsdCents } from '../../src/data/cryptoMarket.js';

/**
 * The Gilantre Exchange store. The Supabase adapter calls the transactional SQL functions in
 * supabase/migrations/ (20261127124717_gilantre_exchange.sql, 20261204084052_market_dual_prices.sql and the
 * crypto migrations 20261211120000 and 20261212120000); the memory adapter below mirrors
 * them step for step so the World 1 server and its tests behave the same without a database.
 */

export const MARKET_CODES = ['market_reserved', 'crypto_not_accepted', 'crypto_reserved', 'crypto_paying', 'crypto_order', 'crypto_amount_busy', 'crypto_tx_used', 'crypto_requote_limit', 'crypto_tx_mismatch', 'crypto_wallet_bad', 'crypto_price', 'crypto_coins', 'crypto_wallet', 'market_invalid', 'market_limit', 'market_not_owned', 'market_gone', 'market_own', 'market_gold', 'market_have_gear', 'market_full', 'market_unit_price', 'market_quote', 'character_not_found', 'spend_invalid', 'trade_invalid'];

export const marketError = (code) => new PersistenceError(code, code);

/** Maps a database exception message onto one of the market codes. */
export function marketCodeOf(err) {
  const text = String(err?.message || err?.code || '');
  return MARKET_CODES.find((c) => text.includes(c)) || null;
}

const ID_RE = /^[a-z0-9_]{1,48}$/;
const ATOMIC_RE = /^[1-9][0-9]{0,39}$/;
/** A crypto offer as the store keeps it: { usdCents, chains, wallets } that pass the shared rules. */
const cryptoOfferOk = (c) => !!c && cryptoOfferProblem({ usdCents: c.usdCents, coins: c.chains, wallets: c.wallets }) === null
  && Object.keys(c.wallets || {}).every((k) => c.chains.includes(k));
const BAG = { good: 'goods', material: 'materials', stock: 'stock' };
/** The most of one item a save holds in each bag: a belt holds 99 of each potion (public.market_cap in SQL). */
const CAP = { goods: 99999, materials: 99999, stock: 99 };
const capOf = (kind) => CAP[BAG[kind]] || 99999;

/** A listing as the server and client see it (snake_case columns to camelCase). */
export function listingView(r) {
  if (!r) return null;
  return {
    id: r.id,
    sellerId: r.seller_id,
    sellerName: r.seller_name,
    kind: r.kind,
    itemId: r.item_id,
    qty: r.qty,
    price: r.price,
    fee: r.fee,
    unitPrice: r.unit_price == null ? null : Number(r.unit_price),
    originalQty: r.original_qty == null ? null : Number(r.original_qty),
    pendingPayout: Number(r.pending_payout) || 0,
    status: r.status,
    createdAt: Date.parse(r.created_at) || 0,
    expiresAt: Date.parse(r.expires_at) || 0,
    buyerName: r.buyer_name || null,
    soldAt: r.sold_at ? Date.parse(r.sold_at) : 0,
    settled: !!r.settled,
    cryptoUsdCents: r.crypto_usd_cents == null ? null : Number(r.crypto_usd_cents),
    cryptoChains: Array.isArray(r.crypto_chains) ? r.crypto_chains.slice() : [],
    cryptoWallets: r.crypto_wallets && typeof r.crypto_wallets === 'object' ? { ...r.crypto_wallets } : {},
    reservedUntil: r.reserved_until ? Date.parse(r.reserved_until) : 0,
    reservedOrder: r.reserved_order || null,
    cryptoOrder: r.crypto_order || null,
  };
}

/** A crypto order as the server sees it (snake_case columns to camelCase; atomic amounts stay strings). */
export function orderView(r) {
  if (!r) return null;
  return {
    id: r.id,
    listingId: r.listing_id,
    buyerId: r.buyer_id,
    buyerAccount: r.buyer_account,
    buyerName: r.buyer_name,
    sellerId: r.seller_id,
    sellerName: r.seller_name,
    chain: r.chain,
    payerAddress: r.payer_address || '',
    sellerAddress: r.seller_address,
    feeAddress: r.fee_address,
    sellerAtomic: String(r.seller_atomic),
    feeAtomic: String(r.fee_atomic),
    usdCents: Number(r.usd_cents),
    usdPrice: Number(r.usd_price),
    priceSource: r.price_source || '',
    kind: r.kind,
    itemId: r.item_id,
    qty: Number(r.qty),
    status: r.status,
    createdAt: new Date(r.created_at).toISOString(),
    quoteExpiresAt: new Date(r.quote_expires_at).toISOString(),
    sellerTx: r.seller_tx || '',
    feeTx: r.fee_tx || '',
    settledAt: r.settled_at ? new Date(r.settled_at).toISOString() : null,
    deliveredAt: r.delivered_at ? new Date(r.delivered_at).toISOString() : null,
    note: r.note || '',
  };
}

export const CRYPTO_CHAINS = ['klv', 'cro', 'sol', 'dash'];
/** Pending crypto orders stay open this long after their quote runs out (late payments still count). */
export const CRYPTO_LATE_MS = 30 * 60_000;

const unitRate = l => l.qty > 1 ? (l.unit_price ?? l.price / l.qty) : l.price;

/** Sorts and pages listing rows the same way for both stores. */
export function sortRows(rows, sort) {
  const by = {
    price: (a, b) => a.price - b.price || a.created_at.localeCompare(b.created_at),
    price_desc: (a, b) => b.price - a.price || a.created_at.localeCompare(b.created_at),
    unit: (a, b) => unitRate(a) - unitRate(b) || a.price - b.price,
    new: (a, b) => b.created_at.localeCompare(a.created_at),
  }[sort] || ((a, b) => a.price - b.price);
  return rows.slice().sort(by);
}

/**
 * In-memory market, sharing the memory adapter's character rows.
 * getRow(userId) -> row; writeState(userId, state) bumps the version.
 */
export function createMemoryMarket({ getRow, writeState, now = () => Date.now() }) {
  const listings = new Map();
  const orders = new Map();
  const wallets = new Map();
  const iso = (t) => new Date(t).toISOString();
  const open = (l) => l.status === 'active' && Date.parse(l.expires_at) > now();
  /** A listing a crypto buyer is paying for: no gold sale, cancel or expiry return until the hold lapses. */
  const held = (l) => !!l.reserved_order && !!l.reserved_until && Date.parse(l.reserved_until) > now();
  const holdFor = (l, orderId, until) => {
    l.reserved_order = orderId;
    l.reserved_until = iso(until);
    if (Date.parse(l.expires_at) < until + 60_000) l.expires_at = iso(until + 60_000);
  };
  const release = (l, orderId) => {
    if (l && l.reserved_order === orderId) {
      l.reserved_order = null;
      l.reserved_until = null;
    }
  };
  const txTaken = (hash, orderId) => !!hash && [...orders.values()].some((o) => o.id !== orderId && (o.seller_tx === hash || o.fee_tx === hash));
  const stateOf = (userId) => {
    const row = getRow(requireUserId(userId));
    if (!row) throw marketError('character_not_found');
    return JSON.parse(JSON.stringify(row.state || {}));
  };
  const credit = (state, kind, id, qty) => {
    if (kind === 'gear') {
      state.crafted = { ...(state.crafted || {}), [id]: true };
      return;
    }
    const bag = BAG[kind];
    state[bag] = { ...(state[bag] || {}) };
    state[bag][id] = Math.min(CAP[bag], (Number(state[bag][id]) || 0) + qty);
  };

  return {
    async list({ sellerId, sellerName, kind, itemId, qty, price, hours, maxActive, feeBp, unitPrice = null, crypto = null }) {
      if (crypto && !cryptoOfferOk(crypto)) throw marketError('crypto_coins');
      if (!['good', 'material', 'stock', 'gear'].includes(kind) || !ID_RE.test(itemId || '') || !(qty >= 1 && qty <= 9999) || (kind === 'gear' && qty !== 1)
        || !(price >= 1 && price <= 1_000_000) || !(hours >= 1 && hours <= 168) || !(feeBp >= 0 && feeBp <= 2000) || !(maxActive >= 1 && maxActive <= 100)) throw marketError('market_invalid');
      if (unitPrice != null && (qty < 2 || kind === 'gear' || !Number.isInteger(unitPrice) || unitPrice < 1
        || unitPrice > 1_000_000 || price > unitPrice * qty)) throw marketError('market_unit_price');
      const state = stateOf(sellerId);
      const active = [...listings.values()].filter((l) => l.seller_id === sellerId && open(l)).length;
      if (active >= maxActive) throw marketError('market_limit');
      if (kind === 'gear') {
        if (state.crafted?.[itemId] !== true) throw marketError('market_not_owned');
        delete state.crafted[itemId];
      } else {
        const have = Number(state[BAG[kind]]?.[itemId]) || 0;
        if (have < qty) throw marketError('market_not_owned');
        state[BAG[kind]] = { ...state[BAG[kind]], [itemId]: have - qty };
      }
      const version = writeState(sellerId, state);
      const id = randomUUID();
      const t = now();
      listings.set(id, {
        id, seller_id: sellerId, seller_name: sellerName, kind, item_id: itemId, qty, price,
        unit_price: unitPrice, original_qty: qty, original_price: price, lot_fee_bp: feeBp, pending_payout: 0,
        fee: Math.floor((price * feeBp) / 10000), status: 'active', created_at: iso(t), expires_at: iso(t + hours * 3600_000),
        buyer_id: null, buyer_name: null, sold_at: null, settled: false,
        crypto_usd_cents: crypto ? crypto.usdCents : null, crypto_chains: crypto ? crypto.chains.slice() : null,
        crypto_wallets: crypto ? { ...crypto.wallets } : null, reserved_until: null, reserved_order: null, crypto_order: null,
      });
      return { listingId: id, version };
    },

    async buy({ listingId, buyerId, buyerName, purchase = null, expectedQty, expectedPrice }) {
      const l = listings.get(listingId);
      if (!l || !open(l)) throw marketError('market_gone');
      if (l.seller_id === buyerId) throw marketError('market_own');
      if (held(l)) throw marketError('market_reserved');
      if (purchase != null && purchase !== 'lot' && !(purchase === 'one' && l.unit_price != null)) throw marketError('market_quote');
      const single = purchase === 'one';
      const qty = single ? 1 : l.qty;
      const price = single ? l.unit_price : l.price;
      const fee = single ? Math.floor(price * l.lot_fee_bp / 10000) : l.fee;
      if (purchase != null && (expectedQty !== qty || expectedPrice !== price)) throw marketError('market_quote');
      const state = stateOf(buyerId);
      const gold = Number(state.gold) || 0;
      if (gold < price) throw marketError('market_gold');
      if (l.kind === 'gear' && state.crafted?.[l.item_id] === true) throw marketError('market_have_gear');
      if (l.kind !== 'gear' && (Number(state[BAG[l.kind]]?.[l.item_id]) || 0) + qty > capOf(l.kind)) throw marketError('market_full');
      state.gold = gold - price;
      credit(state, l.kind, l.item_id, qty);
      const version = writeState(buyerId, state);
      const remaining = l.qty - qty;
      if (remaining) {
        l.qty = remaining;
        l.price = remainingLotPrice(l.original_price, l.original_qty, remaining);
        l.fee = Math.floor(l.price * l.lot_fee_bp / 10000);
        l.pending_payout += price - fee;
      } else {
        Object.assign(l, { status: 'sold', price, fee, buyer_id: buyerId, buyer_name: buyerName, sold_at: iso(now()) });
      }
      return { kind: l.kind, itemId: l.item_id, qty, price, version, remaining, payout: price - fee };
    },

    async cancel({ listingId, sellerId }) {
      const l = listings.get(listingId);
      if (!l || l.seller_id !== sellerId || l.status !== 'active') throw marketError('market_gone');
      if (held(l)) throw marketError('market_reserved');
      const state = stateOf(sellerId);
      if (l.kind !== 'gear' && (Number(state[BAG[l.kind]]?.[l.item_id]) || 0) + l.qty > capOf(l.kind)) throw marketError('market_full');
      credit(state, l.kind, l.item_id, l.qty);
      const version = writeState(sellerId, state);
      Object.assign(l, { status: 'cancelled', settled: true });
      return { kind: l.kind, itemId: l.item_id, qty: l.qty, version };
    },

    async collect({ sellerId }) {
      const state = stateOf(sellerId);
      let gold = 0;
      const items = [];
      for (const l of listings.values()) {
        if (l.seller_id !== sellerId) continue;
        const due = l.pending_payout + (l.status === 'sold' && !l.settled ? l.price - l.fee : 0);
        if (due > 0) {
          gold += due;
          l.pending_payout = 0;
          if (l.status === 'sold') l.settled = true;
        }
        if (l.status === 'active' && Date.parse(l.expires_at) <= now()) {
          if (l.kind !== 'gear' && (Number(state[BAG[l.kind]]?.[l.item_id]) || 0) + l.qty > capOf(l.kind)) continue;
          credit(state, l.kind, l.item_id, l.qty);
          items.push({ kind: l.kind, id: l.item_id, qty: l.qty });
          Object.assign(l, { status: 'expired', settled: true });
        }
      }
      if (gold > 0) state.gold = (Number(state.gold) || 0) + gold;
      const version = gold > 0 || items.length ? writeState(sellerId, state) : getRow(sellerId).version;
      return { gold, items, version };
    },

    async spend({ userId, gold = 0, goods = {}, materials = {}, gear = [] }) {
      if (!(Number.isSafeInteger(gold) && gold >= 0)) throw marketError('spend_invalid');
      const state = stateOf(userId);
      const lower = (bag, map) => {
        for (const [k, v] of Object.entries(map || {})) {
          if (!ID_RE.test(k) || !(Number(v) >= 0)) throw marketError('spend_invalid');
          const have = Number(state[bag]?.[k]) || 0;
          if (have > 0) state[bag] = { ...state[bag], [k]: Math.max(0, have - Number(v)) };
        }
      };
      if (gold > 0) state.gold = Math.max(0, (Number(state.gold) || 0) - gold);
      lower('goods', goods);
      lower('materials', materials);
      for (const g of gear || []) {
        if (!ID_RE.test(g)) throw marketError('spend_invalid');
        if (state.crafted) delete state.crafted[g];
      }
      return { version: writeState(userId, state) };
    },

    /** Gold the hunter earned in their own game: raises World 1's record by that much, with no ceiling. */
    async earn({ userId, gold = 0 }) {
      if (!(Number.isSafeInteger(gold) && gold > 0)) throw marketError('spend_invalid');
      const state = stateOf(userId);
      state.gold = Math.min(Number.MAX_SAFE_INTEGER, (Number(state.gold) || 0) + gold);
      return { version: writeState(userId, state) };
    },

    /**
     * Swaps two hunters' offers in one step: each side gives its offer and receives the other's. Either everything
     * moves or nothing does.
     */
    async trade({ aId, bId, aOffer, bOffer }) {
      if (!aId || !bId || aId === bId) throw marketError('trade_invalid');
      const check = (o) => {
        if (!o || !(Number.isSafeInteger(o.gold) && o.gold >= 0)) throw marketError('trade_invalid');
        for (const [bag, map] of [['goods', o.goods], ['materials', o.materials], ['stock', o.stock]]) {
          for (const [k, v] of Object.entries(map || {})) if (!ID_RE.test(k) || !(Number(v) >= 1 && Number(v) <= CAP[bag])) throw marketError('trade_invalid');
        }
        for (const g of o.gear || []) if (!ID_RE.test(g)) throw marketError('trade_invalid');
      };
      check(aOffer);
      check(bOffer);
      const sa = stateOf(aId);
      const sb = stateOf(bId);
      const apply = (state, out, inn) => {
        const gold = Number(state.gold) || 0;
        if (gold < out.gold) throw marketError('market_gold');
        state.gold = gold - out.gold + inn.gold;
        for (const [kind, bag] of [['goods', 'goods'], ['materials', 'materials'], ['stock', 'stock']]) {
          for (const [k, v] of Object.entries(out[kind] || {})) {
            const have = Number(state[bag]?.[k]) || 0;
            if (have < v) throw marketError('market_not_owned');
            state[bag] = { ...state[bag], [k]: have - v };
          }
        }
        for (const g of out.gear || []) {
          if (state.crafted?.[g] !== true) throw marketError('market_not_owned');
          state.crafted = { ...state.crafted };
          delete state.crafted[g];
        }
        for (const [kind, bag] of [['goods', 'goods'], ['materials', 'materials'], ['stock', 'stock']]) {
          for (const [k, v] of Object.entries(inn[kind] || {})) {
            const have = Number(state[bag]?.[k]) || 0;
            if (have + v > CAP[bag]) throw marketError('market_full');
            state[bag] = { ...(state[bag] || {}), [k]: have + v };
          }
        }
        for (const g of inn.gear || []) {
          if (state.crafted?.[g] === true) throw marketError('market_have_gear');
          state.crafted = { ...(state.crafted || {}), [g]: true };
        }
      };
      apply(sa, aOffer, bOffer);
      apply(sb, bOffer, aOffer);
      const aVersion = writeState(aId, sa);
      const bVersion = writeState(bId, sb);
      return { aVersion, bVersion };
    },

    async search({ items = null, minPrice = 0, maxPrice = 0, sort = 'price', offset = 0, limit = 24, excludeSeller = null }) {
      const allow = items ? new Set(items.map((t) => t.kind + ':' + t.id)) : null;
      let rows = [...listings.values()].filter((l) => open(l)
        && (!allow || allow.has(l.kind + ':' + l.item_id))
        && (!minPrice || l.price >= minPrice) && (!maxPrice || l.price <= maxPrice)
        && (!excludeSeller || l.seller_id !== excludeSeller));
      rows = sortRows(rows, sort);
      return { total: rows.length, rows: rows.slice(offset, offset + limit).map(listingView) };
    },

    async mine({ sellerId }) {
      const rows = [...listings.values()].filter((l) => l.seller_id === sellerId && (l.status === 'active' || !l.settled || l.pending_payout > 0))
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
      return rows.map(listingView);
    },

    async summary({ sellerId }) {
      const rows = [...listings.values()].filter(l => l.seller_id === sellerId);
      return {
        due: rows.reduce((sum, l) => sum + l.pending_payout + (l.status === 'sold' && !l.settled ? l.price - l.fee : 0), 0),
        expired: rows.filter(l => l.status === 'active' && Date.parse(l.expires_at) <= now()).length,
      };
    },

    async listing({ listingId }) {
      return listingView(listings.get(listingId) || null);
    },

    /** The account's payout wallets for crypto sales: { klv, cro, sol, dash } (null where none is set). */
    async payoutWallets({ accountId }) {
      const w = wallets.get(requireUserId(accountId)) || {};
      return { klv: w.klv || null, cro: w.cro || null, sol: w.sol || null, dash: w.dash || null };
    },

    async setPayoutWallet({ accountId, chain, address }) {
      if (!CRYPTO_CHAINS.includes(chain)) throw marketError('crypto_wallet_bad');
      const clean = address == null || address === '' ? null : cleanAddress(chain, address);
      if (clean === '' || (clean && isTreasury(chain, clean))) throw marketError('crypto_wallet_bad');
      const id = requireUserId(accountId);
      wallets.set(id, { ...(wallets.get(id) || {}), [chain]: clean });
      return this.payoutWallets({ accountId: id });
    },

    /**
     * Hold a listing for a crypto buyer and open their order. A buyer re-quoting replaces their own unpaid order;
     * anyone else waits until the hold lapses.
     */
    async cryptoReserve({ listingId, buyerId, buyerAccount, buyerName, chain, payerAddress = '', sellerAddress, sellerAtomic, feeAtomic, feeAddress, usdPrice, priceSource = '', quoteMinutes = 15 }) {
      if (!CRYPTO_CHAINS.includes(chain) || !ATOMIC_RE.test(String(sellerAtomic)) || !ATOMIC_RE.test(String(feeAtomic))
        || !(quoteMinutes >= 1 && quoteMinutes <= 60) || !(Number(usdPrice) > 0)) throw marketError('market_invalid');
      const l = listings.get(listingId);
      if (!l || !open(l)) throw marketError('market_gone');
      if (l.seller_id === buyerId) throw marketError('market_own');
      if (!l.crypto_chains?.includes(chain)) throw marketError('crypto_not_accepted');
      if (l.crypto_wallets?.[chain] !== sellerAddress) throw marketError('crypto_not_accepted');
      const state = stateOf(buyerId);
      if (l.kind === 'gear' && state.crafted?.[l.item_id] === true) throw marketError('market_have_gear');
      // Unpaid quotes by this buyer on this listing: a 30-minute window, then a wait until 2 hours after the first.
      const firstAt = Math.min(...[...orders.values()].filter((o) => o.listing_id === l.id && o.buyer_id === buyerId
        && ['pending', 'replaced', 'expired'].includes(o.status) && !o.seller_tx && !o.fee_tx
        && Date.parse(o.created_at) > now() - 2 * 3600_000).map((o) => Date.parse(o.created_at)));
      if (Number.isFinite(firstAt) && firstAt < now() - 30 * 60_000) throw marketError('crypto_requote_limit');
      if (held(l)) {
        const prior = orders.get(l.reserved_order);
        if (!prior || prior.buyer_id !== buyerId) throw marketError('crypto_reserved');
        if (prior.seller_tx || prior.fee_tx) throw marketError('crypto_paying');
        prior.status = 'replaced';
        release(l, prior.id);
      }
      if (chain === 'dash') {
        const clash = [...orders.values()].some((o) => o.status === 'pending' && o.chain === 'dash'
          && ((o.seller_address === sellerAddress && o.seller_atomic === String(sellerAtomic)) || (o.fee_address === feeAddress && o.fee_atomic === String(feeAtomic))));
        if (clash) throw marketError('crypto_amount_busy');
      }
      const t = now();
      const id = randomUUID();
      const row = {
        id, listing_id: l.id, buyer_id: buyerId, buyer_account: buyerAccount, buyer_name: buyerName, seller_id: l.seller_id, seller_name: l.seller_name,
        chain, payer_address: payerAddress || null, seller_address: sellerAddress, fee_address: feeAddress,
        seller_atomic: String(sellerAtomic), fee_atomic: String(feeAtomic), usd_cents: lotUsdCents(l.crypto_usd_cents, l.qty, l.original_qty), usd_price: Number(usdPrice), price_source: priceSource,
        kind: l.kind, item_id: l.item_id, qty: l.qty, status: 'pending', created_at: iso(t), quote_expires_at: iso(t + quoteMinutes * 60_000),
        seller_tx: null, fee_tx: null, settled_at: null, delivered_at: null, note: null,
      };
      orders.set(id, row);
      holdFor(l, id, t + quoteMinutes * 60_000);
      return orderView(row);
    },

    async cryptoOrder({ orderId }) {
      return orderView(orders.get(orderId) || null);
    },

    /** The buyer reports the transaction(s) their wallet sent. The hold stretches so the payment can confirm. */
    async cryptoRecordTx({ orderId, buyerId, sellerTx = null, feeTx = null, payingMinutes = 45 }) {
      const o = orders.get(orderId);
      if (!o || o.buyer_id !== buyerId || o.status !== 'pending') throw marketError('crypto_order');
      if (txTaken(sellerTx, o.id) || txTaken(feeTx, o.id)) throw marketError('crypto_tx_used');
      if (sellerTx) o.seller_tx = sellerTx;
      if (feeTx) o.fee_tx = feeTx;
      const l = listings.get(o.listing_id);
      if (l && l.status === 'active' && (l.reserved_order === o.id || !held(l))) holdFor(l, o.id, Math.max(Date.parse(l.reserved_until || 0) || 0, now() + payingMinutes * 60_000));
      return orderView(o);
    },

    /**
     * Both legs are confirmed on-chain: hand the item to the buyer and close the listing. If the listing is gone (it
     * sold or was cancelled after the hold lapsed), the order is marked 'unfilled' for the guild master to resolve.
     */
    async cryptoSettle({ orderId, sellerTx, feeTx }) {
      const o = orders.get(orderId);
      if (!o || o.status !== 'pending') throw marketError('crypto_order');
      if (txTaken(sellerTx, o.id) || txTaken(feeTx, o.id)) throw marketError('crypto_tx_used');
      o.seller_tx = sellerTx;
      o.fee_tx = feeTx;
      const l = listings.get(o.listing_id);
      const free = l && l.status === 'active' && l.qty === o.qty && (l.reserved_order === o.id || !held(l));
      if (!free) {
        const shrank = l && l.status === 'active' && l.qty !== o.qty;
        Object.assign(o, { status: 'unfilled', settled_at: iso(now()), note: shrank ? 'Paid on-chain after part of the lot sold for gold.' : 'Paid on-chain after the listing closed.' });
        return { status: 'unfilled', order: orderView(o) };
      }
      const state = stateOf(o.buyer_id);
      if (o.kind === 'gear') state.crafted = { ...(state.crafted || {}), [o.item_id]: true };
      else {
        const bag = BAG[o.kind];
        state[bag] = { ...(state[bag] || {}) };
        state[bag][o.item_id] = Math.min(CAP[bag] || 99999, (Number(state[bag][o.item_id]) || 0) + o.qty);
      }
      const version = writeState(o.buyer_id, state);
      Object.assign(l, { status: 'sold', buyer_id: o.buyer_id, buyer_name: o.buyer_name, sold_at: iso(now()), settled: true, crypto_order: o.id });
      release(l, o.id);
      Object.assign(o, { status: 'paid', settled_at: iso(now()) });
      return { status: 'paid', order: orderView(o), version };
    },

    /** An unpaid order ran past its window: close it and free the listing. */
    async cryptoExpire({ orderId }) {
      const o = orders.get(orderId);
      if (!o || o.status !== 'pending') return null;
      o.status = 'expired';
      release(listings.get(o.listing_id), o.id);
      return orderView(o);
    },

    /** Pending orders the watcher should check: anything not yet past its late window, oldest first. */
    async cryptoOpen({ limit = 50 } = {}) {
      return [...orders.values()].filter((o) => o.status === 'pending')
        .sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(0, limit).map(orderView);
    },

    /** A buyer's open and recently settled orders, newest first. */
    async cryptoBuyerOrders({ buyerId }) {
      const since = now() - 7 * 86_400_000;
      return [...orders.values()].filter((o) => o.buyer_id === buyerId && Date.parse(o.created_at) > since && o.status !== 'replaced')
        .sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 20).map(orderView);
    },

    /** The buyer's client has put these purchases in its bag. */
    async cryptoAck({ buyerId, orderIds }) {
      for (const id of orderIds || []) {
        const o = orders.get(id);
        if (o && o.buyer_id === buyerId && o.status === 'paid' && !o.delivered_at) o.delivered_at = iso(now());
      }
    },

    /** A seller's crypto sales of the last two weeks, newest first. */
    async cryptoSales({ sellerId }) {
      const since = now() - 14 * 86_400_000;
      return [...orders.values()].filter((o) => o.seller_id === sellerId && o.status === 'paid' && Date.parse(o.settled_at) > since)
        .sort((a, b) => b.settled_at.localeCompare(a.settled_at)).slice(0, 20).map(orderView);
    },

    /** Test hook: move a listing's expiry into the past. */
    _expire(listingId) {
      const l = listings.get(listingId);
      if (l) l.expires_at = iso(now() - 1000);
    },
    /** Test hook: let a crypto hold lapse. */
    _lapse(listingId) {
      const l = listings.get(listingId);
      if (l?.reserved_until) l.reserved_until = iso(now() - 1000);
    },
  };
}

/** Supabase market: thin calls onto the SQL functions, plus the browse query. */
export function createSupabaseMarket(db) {
  const call = async (fn, args) => {
    const { data, error } = await db.rpc(fn, args);
    if (error) {
      const code = marketCodeOf(error);
      if (code) throw marketError(code);
      throw new PersistenceError('unavailable', error.message || 'Market unavailable.');
    }
    return Array.isArray(data) ? data[0] : data;
  };
  return {
    async list({ sellerId, sellerName, kind, itemId, qty, price, hours, maxActive, feeBp, unitPrice = null, crypto = null }) {
      if (crypto && !cryptoOfferOk(crypto)) throw marketError('crypto_coins');
      const args = { p_seller: sellerId, p_seller_name: sellerName, p_kind: kind, p_item_id: itemId, p_qty: qty, p_price: price, p_hours: hours, p_max_active: maxActive, p_fee_bp: feeBp };
      const r = crypto ? await call('market_list_crypto', { ...args, p_unit_price: unitPrice, p_usd_cents: crypto.usdCents, p_chains: crypto.chains, p_wallets: crypto.wallets })
        : unitPrice == null ? await call('market_list', args) : await call('market_list_dual', { ...args, p_unit_price: unitPrice });
      return { listingId: r?.listing_id, version: Number(r?.version) || undefined };
    },
    async buy({ listingId, buyerId, buyerName, purchase = null, expectedQty, expectedPrice }) {
      const args = { p_listing: listingId, p_buyer: buyerId, p_buyer_name: buyerName };
      const r = purchase == null ? await call('market_buy', args) : await call('market_buy_quoted', {
        ...args, p_purchase: purchase, p_expected_qty: expectedQty, p_expected_price: expectedPrice,
      });
      return { kind: r.kind, itemId: r.item_id, qty: r.qty, price: r.price, version: Number(r.version) || undefined,
        remaining: Number(r.remaining) || 0, payout: r.payout == null ? undefined : Number(r.payout) };
    },
    async cancel({ listingId, sellerId }) {
      const r = await call('market_cancel', { p_listing: listingId, p_seller: sellerId });
      return { kind: r.kind, itemId: r.item_id, qty: r.qty, version: Number(r.version) || undefined };
    },
    async collect({ sellerId }) {
      const r = await call('market_collect', { p_seller: sellerId });
      return { gold: Number(r?.gold) || 0, items: Array.isArray(r?.items) ? r.items : [], version: Number(r?.version) || undefined };
    },
    async earn({ userId, gold = 0 }) {
      const r = await call('inventory_earn', { p_user: userId, p_gold: gold });
      return { version: Number(r?.version) || undefined };
    },
    async spend({ userId, gold = 0, goods = {}, materials = {}, gear = [] }) {
      const r = await call('inventory_spend', { p_user: userId, p_gold: gold, p_goods: goods, p_materials: materials, p_gear: gear });
      return { version: Number(r?.version) || undefined };
    },
    async trade({ aId, bId, aOffer, bOffer }) {
      const r = await call('market_trade', { p_a: aId, p_b: bId, p_a_offer: aOffer, p_b_offer: bOffer });
      return { aVersion: Number(r?.a_version) || undefined, bVersion: Number(r?.b_version) || undefined };
    },
    async search({ items = null, minPrice = 0, maxPrice = 0, sort = 'price', offset = 0, limit = 24, excludeSeller = null }) {
      let q = db.from('market_listings').select('*', { count: 'exact' }).eq('status', 'active').gt('expires_at', new Date().toISOString());
      if (items) {
        if (!items.length) return { total: 0, rows: [] };
        q = q.in('item_id', [...new Set(items.map((t) => t.id))].slice(0, 400));
      }
      if (minPrice) q = q.gte('price', minPrice);
      if (maxPrice) q = q.lte('price', maxPrice);
      if (excludeSeller) q = q.neq('seller_id', excludeSeller);
      const unit = sort === 'unit';
      if (sort === 'new') q = q.order('created_at', { ascending: false });
      else q = q.order('price', { ascending: sort !== 'price_desc' });
      q = unit ? q.range(0, 299) : q.range(offset, offset + limit - 1);
      const { data, error, count } = await q;
      if (error) throw new PersistenceError('unavailable', error.message || 'Market unavailable.');
      const allow = items ? new Set(items.map((t) => t.kind + ':' + t.id)) : null;
      let rows = (data || []).filter((r) => !allow || allow.has(r.kind + ':' + r.item_id));
      if (unit) rows = sortRows(rows, 'unit').slice(offset, offset + limit);
      return { total: count ?? rows.length, rows: rows.map(listingView) };
    },
    async summary({ sellerId }) {
      const r = await call('market_summary', { p_seller: sellerId });
      return { due: Number(r?.due) || 0, expired: Number(r?.expired) || 0 };
    },
    async mine({ sellerId }) {
      const { data, error } = await db.from('market_listings').select('*').eq('seller_id', sellerId)
        .or('status.eq.active,settled.eq.false,pending_payout.gt.0').order('created_at', { ascending: false }).limit(100);
      if (error) throw new PersistenceError('unavailable', error.message || 'Market unavailable.');
      return (data || []).map(listingView);
    },
    async listing({ listingId }) {
      const { data, error } = await db.from('market_listings').select('*').eq('id', listingId).maybeSingle();
      if (error) throw new PersistenceError('unavailable', error.message || 'Market unavailable.');
      return listingView(data || null);
    },
    async payoutWallets({ accountId }) {
      const { data, error } = await db.from('market_payout_wallets').select('klv,cro,sol,dash').eq('account_id', requireUserId(accountId)).maybeSingle();
      if (error) throw new PersistenceError('unavailable', error.message || 'Market unavailable.');
      return { klv: data?.klv || null, cro: data?.cro || null, sol: data?.sol || null, dash: data?.dash || null };
    },
    async setPayoutWallet({ accountId, chain, address }) {
      if (!CRYPTO_CHAINS.includes(chain)) throw marketError('crypto_wallet_bad');
      const clean = address == null || address === '' ? null : cleanAddress(chain, address);
      if (clean === '' || (clean && isTreasury(chain, clean))) throw marketError('crypto_wallet_bad');
      const r = await call('market_set_payout_wallet', { p_account: requireUserId(accountId), p_chain: chain, p_address: clean || '' });
      return { klv: r?.klv || null, cro: r?.cro || null, sol: r?.sol || null, dash: r?.dash || null };
    },
    async cryptoReserve({ listingId, buyerId, buyerAccount, buyerName, chain, payerAddress = '', sellerAddress, sellerAtomic, feeAtomic, feeAddress, usdPrice, priceSource = '', quoteMinutes = 15 }) {
      if (!CRYPTO_CHAINS.includes(chain) || !ATOMIC_RE.test(String(sellerAtomic)) || !ATOMIC_RE.test(String(feeAtomic))) throw marketError('market_invalid');
      const r = await call('market_crypto_reserve', {
        p_listing: listingId, p_buyer: buyerId, p_buyer_account: buyerAccount, p_buyer_name: buyerName, p_chain: chain, p_payer: payerAddress || '',
        p_seller_address: sellerAddress, p_seller_atomic: String(sellerAtomic), p_fee_atomic: String(feeAtomic), p_fee_address: feeAddress,
        p_usd_price: Number(usdPrice), p_price_source: priceSource, p_quote_minutes: quoteMinutes,
      });
      return orderView(r);
    },
    async cryptoOrder({ orderId }) {
      const { data, error } = await db.from('market_crypto_orders').select('*').eq('id', orderId).maybeSingle();
      if (error) throw new PersistenceError('unavailable', error.message || 'Market unavailable.');
      return orderView(data || null);
    },
    async cryptoRecordTx({ orderId, buyerId, sellerTx = null, feeTx = null, payingMinutes = 45 }) {
      const r = await call('market_crypto_record_tx', { p_order: orderId, p_buyer: buyerId, p_seller_tx: sellerTx || '', p_fee_tx: feeTx || '', p_paying_minutes: payingMinutes });
      return orderView(r);
    },
    async cryptoSettle({ orderId, sellerTx, feeTx }) {
      const r = await call('market_crypto_settle', { p_order: orderId, p_seller_tx: sellerTx, p_fee_tx: feeTx });
      const order = await this.cryptoOrder({ orderId });
      return { status: r?.result === 'paid' ? 'paid' : 'unfilled', order, version: Number(r?.version) || undefined };
    },
    async cryptoExpire({ orderId }) {
      const r = await call('market_crypto_expire', { p_order: orderId });
      return orderView(r || null);
    },
    async cryptoOpen({ limit = 50 } = {}) {
      const { data, error } = await db.from('market_crypto_orders').select('*').eq('status', 'pending').order('created_at', { ascending: true }).limit(limit);
      if (error) throw new PersistenceError('unavailable', error.message || 'Market unavailable.');
      return (data || []).map(orderView);
    },
    async cryptoBuyerOrders({ buyerId }) {
      const { data, error } = await db.from('market_crypto_orders').select('*').eq('buyer_id', buyerId).neq('status', 'replaced')
        .gt('created_at', new Date(Date.now() - 7 * 86_400_000).toISOString()).order('created_at', { ascending: false }).limit(20);
      if (error) throw new PersistenceError('unavailable', error.message || 'Market unavailable.');
      return (data || []).map(orderView);
    },
    async cryptoAck({ buyerId, orderIds }) {
      if (!orderIds?.length) return;
      await call('market_crypto_ack', { p_buyer: buyerId, p_orders: orderIds });
    },
    async cryptoSales({ sellerId }) {
      const { data, error } = await db.from('market_crypto_orders').select('*').eq('seller_id', sellerId).eq('status', 'paid')
        .gt('settled_at', new Date(Date.now() - 14 * 86_400_000).toISOString()).order('settled_at', { ascending: false }).limit(20);
      if (error) throw new PersistenceError('unavailable', error.message || 'Market unavailable.');
      return (data || []).map(orderView);
    },
  };
}
