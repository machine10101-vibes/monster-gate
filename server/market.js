import { createBucket } from './limits.js';
import { MARKET, listingProblem, matchItems, tradeable, tradeInfo, CATEGORIES, SORTS, STOCK_IDS } from '../src/data/market.js';
import { marketCodeOf } from './persistence/market.js';
import {
  CRYPTO, TREASURY, cleanAddress, coinById, coinDecimal, cryptoOfferProblem, exchangeMemo, splitAtomic, lotUsdCents,
} from '../src/data/cryptoMarket.js';
import { checkOrderPayment, cleanTxId, createChainClient, usdToAtomic } from './cryptoPay.js';

/**
 * The Gilantre Exchange on World 1.
 *
 * Every trade runs through the persistence market (transactional SQL in production), so items
 * leave a seller the moment they are listed, a listing sells once, buyers pay from the gold the
 * server holds for them, and sellers collect proceeds (less the fee) and expired lots exactly
 * once. Browsing works anywhere; listing, buying, cancelling and collecting need the hunter to be
 * at the Exchange outside Gilantre. Seller account ids never leave the server.
 */

export const MARKET_TYPES = new Set(['market_search', 'market_list', 'market_buy', 'market_cancel', 'market_collect', 'market_mine', 'inv_spend', 'inv_earn',
  'market_wallets', 'market_crypto_quote', 'market_crypto_paid', 'market_crypto_status', 'market_crypto_drop', 'market_crypto_ack']);
/** Mirrors from the hunter's own game: never answered, so the client sends and forgets. */
const MIRRORS = { inv_spend: 'op_spend', inv_earn: 'op_earn' };
const TRADES = new Set(['market_list', 'market_buy', 'market_cancel', 'market_collect', 'market_crypto_quote']);
/** Crypto ops cost more of the hunter's request budget: each can reach a price feed or a chain. */
const COSTLY = new Set(['market_crypto_quote', 'market_crypto_status']);
const WATCH_MS = 20_000;
const CHECK_GAP_MS = 6_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID_RE = /^[a-z0-9_]{1,48}$/;

class MarketError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

const int = (v, lo, hi, d = 0) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d;
};

/** What a client may see of a listing. */
function publicListing(l, userId) {
  const t = tradeInfo(l.kind, l.itemId);
  return {
    id: l.id,
    kind: l.kind,
    itemId: l.itemId,
    name: t?.name || l.itemId,
    // Bound to its hunter since it was listed: it cannot be bought, and the seller can cancel to take it back.
    bound: !tradeable(l.kind, l.itemId),
    qty: l.qty,
    price: l.price,
    unitPrice: l.unitPrice,
    pendingPayout: l.sellerId === userId ? l.pendingPayout : undefined,
    fee: l.fee,
    seller: l.sellerName,
    status: l.status,
    createdAt: l.createdAt,
    expiresAt: l.expiresAt,
    buyer: l.buyerName || null,
    settled: l.settled,
    mine: !!userId && l.sellerId === userId,
    // Crypto terms: the dollar price and the coins. Seller wallets leave the server only inside a buyer's quote.
    cryptoUsdCents: lotUsdCents(l.cryptoUsdCents, l.qty, l.originalQty) || null,
    cryptoChains: l.cryptoUsdCents ? l.cryptoChains || [] : [],
    reserved: !!l.reservedOrder && l.reservedUntil > Date.now(),
    paidCrypto: !!l.cryptoOrder,
  };
}

/** What the buyer sees of their crypto order, with everything their wallet needs to pay it. */
export function publicOrder(o) {
  const coin = coinById(o.chain);
  const total = BigInt(o.sellerAtomic) + BigInt(o.feeAtomic);
  const memo = exchangeMemo(o.id);
  const t = tradeInfo(o.kind, o.itemId);
  return {
    orderId: o.id,
    listingId: o.listingId,
    chain: o.chain,
    symbol: coin.symbol,
    itemKind: o.kind,
    itemId: o.itemId,
    name: t?.name || o.itemId,
    qty: o.qty,
    seller: o.sellerName,
    status: o.status,
    usdCents: o.usdCents,
    usdPrice: o.usdPrice,
    priceSource: o.priceSource,
    payerAddress: o.payerAddress,
    sellerAddress: o.sellerAddress,
    treasury: o.feeAddress,
    sellerAtomic: o.sellerAtomic,
    feeAtomic: o.feeAtomic,
    totalAtomic: total.toString(),
    sellerAmount: coinDecimal(o.sellerAtomic, o.chain),
    feeAmount: coinDecimal(o.feeAtomic, o.chain),
    totalAmount: coinDecimal(total, o.chain),
    memo,
    memoHex: '0x' + Buffer.from(memo, 'utf8').toString('hex'),
    memoBase64: Buffer.from(memo, 'utf8').toString('base64'),
    createdAt: o.createdAt,
    expiresAt: o.quoteExpiresAt,
    sellerTx: o.sellerTx,
    feeTx: o.feeTx,
    settledAt: o.settledAt,
    delivered: !!o.deliveredAt,
    note: o.note,
  };
}

/** Counts a hunter holds on World 1 that the Exchange can draw on. */
export function vaultOf(state = {}) {
  const pick = (m) => Object.fromEntries(Object.entries(m || {}).filter(([, n]) => Number(n) > 0).map(([k, n]) => [k, Number(n)]));
  return {
    gold: Number(state.gold) || 0,
    goods: pick(state.goods),
    materials: pick(state.materials),
    stock: Object.fromEntries(Object.entries(pick(state.stock)).filter(([id]) => STOCK_IDS.includes(id))),
    gear: Object.entries(state.crafted || {}).filter(([id, on]) => on === true && tradeable('gear', id)).map(([id]) => id),
  };
}

export class WorldMarket {
  constructor(world, { chain = null } = {}) {
    this.world = world;
    /** Prices and on-chain reads for crypto sales (server/cryptoPay.js); tests pass a fake. */
    this.chainClient = chain;
    this.watchTimer = null;
    this.sweeping = null;
    /** order id -> last time its payment was checked, so status polls cannot hammer a chain. */
    this.checkedAt = new Map();
    this.buckets = new WeakMap();
    this.chain = Promise.resolve();
    /** listing id -> seller account, for listings opened since this process started (sale notices). */
    this.sellers = new Map();
  }

  get store() {
    return this.world.persist?.market || null;
  }

  isMarketType(type) {
    return MARKET_TYPES.has(type);
  }

  /** One write at a time on this World 1 process, on top of the database's own row locks. */
  serial(fn) {
    const run = this.chain.then(fn, fn);
    this.chain = run.catch(() => {});
    return run;
  }

  allow(session, cost = 1) {
    let b = this.buckets.get(session);
    if (!b) {
      b = createBucket(3, 8, this.world.now);
      this.buckets.set(session, b);
    }
    return b.take(cost);
  }

  near(session) {
    return Math.hypot((Number(session.x) || 0) - MARKET.plaza.x, (Number(session.z) || 0) - MARKET.plaza.z) <= MARKET.reach;
  }

  reply(session, msg, ok, data = {}, code = '') {
    this.world.sendTo(session, 'market_result', { request_id: String(msg.request_id || ''), op: msg.type, ok, code, ...data });
  }

  async handle(session, msg) {
    try {
      if (!session.userId || session.guest) throw new MarketError('market_offline');
      if (!this.store) throw new MarketError('market_unavailable');
      const mirror = MIRRORS[msg.type];
      if (!this.allow(session, mirror ? 0.5 : COSTLY.has(msg.type) ? 1.5 : 1)) throw new MarketError('market_busy');
      if (TRADES.has(msg.type) && !this.near(session)) throw new MarketError('market_far');
      const op = mirror || msg.type.replace('market_', 'op_');
      const data = await this[op](session, msg);
      if (!mirror) this.reply(session, msg, true, data || {});
    } catch (err) {
      const code = err instanceof MarketError ? err.code : marketCodeOf(err) || 'market_unavailable';
      if (!(err instanceof MarketError) && !marketCodeOf(err)) console.warn('market', msg.type, err?.message || err);
      if (!MIRRORS[msg.type]) this.reply(session, msg, false, {}, code);
    }
  }

  async op_search(session, msg) {
    const f = {
      q: String(msg.q || '').slice(0, 60),
      category: CATEGORIES.some((c) => c.id === msg.category) ? msg.category : 'all',
      sub: ID_RE.test(String(msg.sub || '')) ? msg.sub : '',
      family: ID_RE.test(String(msg.family || '')) ? msg.family : '',
      minLevel: int(msg.minLevel, 0, 999),
      maxLevel: int(msg.maxLevel, 0, 999),
    };
    const filtered = f.q || f.category !== 'all' || f.sub || f.family || f.minLevel || f.maxLevel;
    const items = filtered ? matchItems(f).map((t) => ({ kind: t.kind, id: t.id })) : null;
    const sort = SORTS.some((s) => s.id === msg.sort) ? msg.sort : 'price';
    const page = int(msg.page, 0, 500);
    const res = await this.store.search({
      items,
      minPrice: int(msg.minPrice, 0, MARKET.maxPrice),
      maxPrice: int(msg.maxPrice, 0, MARKET.maxPrice),
      sort,
      offset: page * MARKET.pageSize,
      limit: MARKET.pageSize,
    });
    return { total: res.total, page, pageSize: MARKET.pageSize, listings: res.rows.map((l) => publicListing(l, session.charId || session.userId)) };
  }

  async op_mine(session) {
    const sellerId = session.charId || session.userId;
    const [rows, row, { due, expired }] = await Promise.all([
      this.store.mine({ sellerId }), this.world.persist.loadCharacter(sellerId), this.store.summary({ sellerId }),
    ]);
    const listings = rows.map((l) => publicListing(l, sellerId));
    const out = { listings, due, expired, vault: vaultOf(row?.state), rules: { feeBp: MARKET.feeBp, maxActive: MARKET.maxActive, hours: MARKET.hours } };
    // Listings belong to the character that made them. Tell the hunter what their other characters have waiting,
    // so lots listed (or expired) on another character are never mistaken for lost.
    out.others = await this.otherCharacters(session, sellerId).catch((err) => {
      console.warn('market other characters', err?.message || err);
      return [];
    });
    if (this.cryptoReady()) {
      // Crypto extras never block the hunter's own listings: a database without the crypto tables answers without them.
      const extra = await Promise.all([
        this.store.cryptoSales({ sellerId }), this.store.cryptoBuyerOrders({ buyerId: sellerId }), this.store.payoutWallets({ accountId: session.userId }),
      ]).catch((err) => {
        console.warn('market crypto mine', err?.message || err);
        return null;
      });
      if (extra) {
        const [sales, orders, wallets] = extra;
        out.cryptoSales = sales.map(publicOrder);
        out.cryptoOrders = orders.filter((o) => o.status === 'pending' || o.status === 'unfilled' || (o.status === 'paid' && !o.deliveredAt)).map(publicOrder);
        out.wallets = wallets;
      }
      out.crypto = { feeBp: CRYPTO.feeBp, minUsdCents: CRYPTO.minUsdCents, maxUsdCents: CRYPTO.maxUsdCents, quoteMinutes: CRYPTO.quoteMinutes };
    }
    return out;
  }

  /** The account's other characters with listings: name, open lots, expired lots to take back, gold to collect. */
  async otherCharacters(session, sellerId) {
    if (!session.userId || !this.world.persist?.listCharacters) return [];
    const chars = (await this.world.persist.listCharacters(session.userId))
      .filter((c) => c?.userId && c.userId !== sellerId).slice(0, 8);
    const now = Date.now();
    const out = [];
    for (const c of chars) {
      const rows = await this.store.mine({ sellerId: c.userId });
      if (!rows.length) continue;
      const open = rows.filter((l) => l.status === 'active' && l.expiresAt > now).length;
      const expired = rows.filter((l) => l.status === 'active' && l.expiresAt <= now).length;
      const due = rows.reduce((sum, l) => sum + (l.pendingPayout || 0) + (l.status === 'sold' && !l.settled ? l.price - l.fee : 0), 0);
      if (open || expired || due) out.push({ name: String(c.name || 'Another hunter').slice(0, 24), open, expired, due });
    }
    return out;
  }

  async op_list(session, msg) {
    const kind = String(msg.kind || '');
    const itemId = String(msg.itemId || '');
    const qty = Number(msg.qty);
    const price = Number(msg.price);
    const unitPrice = msg.unitPrice == null ? null : Number(msg.unitPrice);
    const problem = listingProblem({ kind, id: itemId, qty, price, unitPrice });
    if (problem) throw new MarketError(problem);
    let crypto = null;
    if (msg.crypto) {
      if (!this.cryptoReady()) throw new MarketError('crypto_unavailable');
      const usdCents = Number(msg.crypto.usdCents);
      const chains = Array.isArray(msg.crypto.chains) ? msg.crypto.chains.map(String).slice(0, 4) : [];
      // Payouts go to the wallets saved on the hunter's account, never to an address sent with the listing.
      const saved = await this.store.payoutWallets({ accountId: session.userId });
      const wallets = Object.fromEntries(chains.map((c) => [c, saved[c] || '']));
      const bad = cryptoOfferProblem({ usdCents, coins: chains, wallets });
      if (bad) throw new MarketError(bad);
      crypto = { usdCents, chains, wallets: Object.fromEntries(chains.map((c) => [c, cleanAddress(c, wallets[c])])) };
    }
    const r = await this.serial(() => this.store.list({
      crypto,
      sellerId: session.charId || session.userId,
      sellerName: String(session.name || 'Hunter').slice(0, 24),
      kind,
      itemId,
      qty,
      price,
      unitPrice,
      hours: MARKET.hours,
      maxActive: MARKET.maxActive,
      feeBp: MARKET.feeBp,
    }));
    if (r.listingId) this.sellers.set(r.listingId, session.charId || session.userId);
    return { listingId: r.listingId, kind, itemId, qty, price, cryptoUsdCents: crypto?.usdCents || null, cryptoChains: crypto?.chains || [] };
  }

  async op_buy(session, msg) {
    const id = String(msg.listingId || '');
    if (!UUID.test(id)) throw new MarketError('market_gone');
    const purchase = msg.purchase ?? null;
    const expectedQty = Number(msg.expectedQty);
    const expectedPrice = Number(msg.expectedPrice);
    if (purchase != null && (!['one', 'lot'].includes(purchase)
      || !Number.isInteger(expectedQty) || expectedQty < 1 || expectedQty > MARKET.maxQty
      || !Number.isInteger(expectedPrice) || expectedPrice < 1 || expectedPrice > MARKET.maxPrice)) throw new MarketError('market_quote');
    // An item the guild master bound to its hunter after it was listed no longer changes hands.
    const listing = await this.store.listing({ listingId: id });
    if (listing && !tradeable(listing.kind, listing.itemId)) throw new MarketError('market_bound');
    const r = await this.serial(() => this.store.buy({ listingId: id, buyerId: session.charId || session.userId,
      buyerName: String(session.name || 'Hunter').slice(0, 24), purchase, expectedQty, expectedPrice }));
    this.notifySeller(id, r);
    return { listingId: id, kind: r.kind, itemId: r.itemId, qty: r.qty, price: r.price, remaining: r.remaining };
  }

  async op_cancel(session, msg) {
    const id = String(msg.listingId || '');
    if (!UUID.test(id)) throw new MarketError('market_gone');
    const r = await this.serial(() => this.store.cancel({ listingId: id, sellerId: session.charId || session.userId }));
    return { listingId: id, kind: r.kind, itemId: r.itemId, qty: r.qty };
  }

  async op_collect(session) {
    const r = await this.serial(() => this.store.collect({ sellerId: session.charId || session.userId }));
    return { gold: r.gold, items: r.items || [] };
  }

  /** Mirrors spending from the hunter's own game. Only ever lowers what World 1 holds. */
  async op_spend(session, msg) {
    const map = (m) => {
      const out = {};
      for (const [k, v] of Object.entries(m && typeof m === 'object' ? m : {}).slice(0, 60)) if (ID_RE.test(k)) out[k] = int(v, 0, 99999);
      return out;
    };
    const gear = (Array.isArray(msg.gear) ? msg.gear : []).filter((g) => ID_RE.test(String(g))).slice(0, 30);
    const spend = { userId: session.charId || session.userId, gold: int(msg.gold, 0, Number.MAX_SAFE_INTEGER), goods: map(msg.goods), materials: map(msg.materials), gear };
    if (!spend.gold && !Object.keys(spend.goods).length && !Object.keys(spend.materials).length && !gear.length) return null;
    await this.serial(() => this.store.spend(spend));
    return null;
  }

  /**
   * Mirrors gold the hunter earned in their own game (quests, bounties, sales to merchants), so World 1's record
   * holds the same purse as the hunter's own. A purse has no ceiling. Only ever raises what World 1 holds.
   */
  async op_earn(session, msg) {
    const gold = int(msg.gold, 0, Number.MAX_SAFE_INTEGER);
    if (!gold || !this.store.earn) return null;
    await this.serial(() => this.store.earn({ userId: session.charId || session.userId, gold }));
    return null;
  }

  // -------------------------------------------------------------------------------------------------------------
  // Crypto sales. The buyer's wallet pays 95% to the seller's payout wallet and the 5% fee to the Monster Gate
  // treasury; World 1 only quotes, holds the listing, reads both transfers on-chain and then hands over the item.

  cryptoReady() {
    return !!this.store?.cryptoReserve && !!this.pay;
  }

  get pay() {
    if (!this.chainClient && this.world.env?.EXCHANGE_CRYPTO !== 'off') this.chainClient = createChainClient({ env: this.world.env || process.env });
    return this.chainClient;
  }

  sessionFor(charId) {
    return [...(this.world.players?.values() || [])].find((p) => (p.charId || p.userId) === charId) || null;
  }

  /** The hunter's payout wallets, or with { chain, address } sets one ('' clears it). */
  async op_wallets(session, msg) {
    if (!this.cryptoReady()) throw new MarketError('crypto_unavailable');
    if (msg.chain != null) {
      const chain = String(msg.chain);
      const address = String(msg.address ?? '').trim();
      if (address && !cleanAddress(chain, address)) throw new MarketError('crypto_wallet_bad');
      if (address && TREASURY[chain] === cleanAddress(chain, address)) throw new MarketError('crypto_wallet_treasury');
      return { wallets: await this.store.setPayoutWallet({ accountId: session.userId, chain, address }) };
    }
    return { wallets: await this.store.payoutWallets({ accountId: session.userId }) };
  }

  /** Price a listing in one coin at the live rate and hold it for this buyer while they pay. */
  async op_crypto_quote(session, msg) {
    if (!this.cryptoReady()) throw new MarketError('crypto_unavailable');
    const id = String(msg.listingId || '');
    if (!UUID.test(id)) throw new MarketError('market_gone');
    const chain = String(msg.chain || '');
    const coin = coinById(chain);
    if (!coin) throw new MarketError('crypto_not_accepted');
    const listing = await this.store.listing({ listingId: id });
    if (!listing || listing.status !== 'active' || listing.expiresAt <= Date.now()) throw new MarketError('market_gone');
    if (!tradeable(listing.kind, listing.itemId)) throw new MarketError('market_bound');
    if (!listing.cryptoUsdCents || !listing.cryptoChains.includes(chain)) throw new MarketError('crypto_not_accepted');
    // KLV, SOL and CRO payments are matched to the wallet that sends them; DASH by its exact amounts.
    const payer = chain === 'dash' ? '' : cleanAddress(chain, msg.payerAddress);
    if (chain !== 'dash' && !payer) throw new MarketError('crypto_payer');
    const price = await this.pay.price(chain).catch(() => null);
    if (!price?.price) throw new MarketError('crypto_price_feed');
    const total = usdToAtomic(lotUsdCents(listing.cryptoUsdCents, listing.qty, listing.originalQty), price.price, chain);
    const split = splitAtomic(total, CRYPTO.feeBp);
    if (split.seller <= 0n || split.fee <= 0n) throw new MarketError('crypto_price');
    const buyerId = session.charId || session.userId;
    // A DASH payment carries no memo: before a new quote replaces this buyer's earlier one, make sure nothing was sent.
    if (listing.reservedOrder && listing.reservedUntil > Date.now()) {
      const prior = await this.store.cryptoOrder({ orderId: listing.reservedOrder });
      if (prior?.status === 'pending' && prior.buyerId === buyerId && prior.chain === 'dash') {
        const seen = await checkOrderPayment(this.pay, prior).catch(() => ({ unreachable: true }));
        if (seen.unreachable || seen.paid || seen.seller?.ok || seen.fee?.ok) throw new MarketError('crypto_paying');
      }
    }
    let order = null;
    for (let tries = 0; !order; tries++) {
      // DASH has no memo: a small random tag (1-999 duffs on each leg) makes the amounts this order's own.
      const tagS = chain === 'dash' ? BigInt(1 + Math.floor(Math.random() * 999)) : 0n;
      const tagF = chain === 'dash' ? BigInt(1 + Math.floor(Math.random() * 999)) : 0n;
      try {
        order = await this.serial(() => this.store.cryptoReserve({
          listingId: id, buyerId, buyerAccount: session.userId, buyerName: String(session.name || 'Hunter').slice(0, 24), chain,
          payerAddress: payer, sellerAddress: listing.cryptoWallets[chain], sellerAtomic: (split.seller + tagS).toString(),
          feeAtomic: (split.fee + tagF).toString(), feeAddress: TREASURY[chain], usdPrice: price.price,
          priceSource: String(price.source || ''), quoteMinutes: CRYPTO.quoteMinutes,
        }));
      } catch (err) {
        if (chain !== 'dash' || marketCodeOf(err) !== 'crypto_amount_busy' || tries >= 5) throw err;
      }
    }
    return { order: publicOrder(order) };
  }

  /** The buyer's wallet sent the payment: record its transaction id(s) and check them right away. */
  async op_crypto_paid(session, msg) {
    const orderId = String(msg.orderId || '');
    if (!UUID.test(orderId)) throw new MarketError('crypto_order');
    const order = await this.store.cryptoOrder({ orderId });
    if (!order || order.buyerId !== (session.charId || session.userId)) throw new MarketError('crypto_order');
    const coin = coinById(order.chain);
    const sellerTx = msg.sellerTx ? cleanTxId(order.chain, msg.sellerTx) : '';
    const feeTx = msg.feeTx ? cleanTxId(order.chain, msg.feeTx) : coin.oneTx ? sellerTx : '';
    if ((msg.sellerTx && !sellerTx) || (msg.feeTx && !feeTx) || (!sellerTx && !feeTx)) throw new MarketError('crypto_tx');
    // One transaction pays both legs on KLV and SOL; on CRO and DASH the legs are separate transactions.
    if (!coin.oneTx && sellerTx && sellerTx === feeTx) throw new MarketError('crypto_tx');
    // A visible transaction must pay this order (memo, payer, receivers) before it is stored: nobody can park
    // someone else's transaction id on their own order. One still on its way is stored and checked by the watcher.
    if (order.chain !== 'dash' && order.status === 'pending') {
      const probe = await checkOrderPayment(this.pay, { ...order, sellerTx: sellerTx || order.sellerTx, feeTx: feeTx || order.feeTx }).catch(() => ({ unreachable: true }));
      const wrong = (leg, tx) => tx && probe[leg] && !probe[leg].ok && !probe[leg].pending;
      if (!probe.unreachable && (wrong('seller', sellerTx) || wrong('fee', feeTx))) throw new MarketError('crypto_tx_mismatch');
    }
    const saved = await this.serial(() => this.store.cryptoRecordTx({ orderId, buyerId: order.buyerId, sellerTx: sellerTx || null, feeTx: feeTx || null, payingMinutes: CRYPTO.payingMinutes }));
    this.checkedAt.delete(orderId);
    const check = await this.checkSoon(saved);
    return { order: publicOrder(check.order || saved), check: check.legs };
  }

  /** Where the buyer's payment stands. Checks the chain at most every few seconds per order. */
  async op_crypto_status(session, msg) {
    const orderId = String(msg.orderId || '');
    if (!UUID.test(orderId)) throw new MarketError('crypto_order');
    const order = await this.store.cryptoOrder({ orderId });
    if (!order || order.buyerId !== (session.charId || session.userId)) throw new MarketError('crypto_order');
    if (order.status !== 'pending') return { order: publicOrder(order) };
    const check = await this.checkSoon(order);
    return { order: publicOrder(check.order || order), check: check.legs };
  }

  /** The buyer closed an unpaid quote: free the listing. Refused once any payment is seen. */
  async op_crypto_drop(session, msg) {
    const orderId = String(msg.orderId || '');
    if (!UUID.test(orderId)) throw new MarketError('crypto_order');
    const order = await this.store.cryptoOrder({ orderId });
    if (!order || order.buyerId !== (session.charId || session.userId)) throw new MarketError('crypto_order');
    if (order.status !== 'pending') return { order: publicOrder(order) };
    if (order.sellerTx || order.feeTx) throw new MarketError('crypto_paying');
    if (order.chain === 'dash') {
      const seen = await checkOrderPayment(this.pay, order).catch(() => ({ unreachable: true }));
      if (seen.unreachable || seen.paid || seen.seller?.ok || seen.fee?.ok) throw new MarketError('crypto_paying');
    }
    const r = await this.serial(() => this.store.cryptoExpire({ orderId }));
    return { order: publicOrder(r || order) };
  }

  /** The buyer's game put these crypto purchases in its bag. */
  async op_crypto_ack(session, msg) {
    const ids = (Array.isArray(msg.orderIds) ? msg.orderIds : []).map(String).filter((v) => UUID.test(v)).slice(0, 20);
    if (ids.length) await this.store.cryptoAck({ buyerId: session.charId || session.userId, orderIds: ids });
    return { acked: ids };
  }

  /** A check that answers the hunter within a few seconds; a slow chain keeps going and settles in the background. */
  checkSoon(order) {
    let timer;
    const late = new Promise((resolve) => { timer = setTimeout(() => resolve({ order, legs: null }), 6000); });
    return Promise.race([this.checkOrder(order), late]).finally(() => clearTimeout(timer));
  }

  /**
   * Check one pending order on-chain, settle it when both legs are paid, and expire it when its window has passed
   * with nothing paid. Returns { order, legs }.
   */
  async checkOrder(order, { force = false } = {}) {
    const now = Date.now();
    const last = this.checkedAt.get(order.id) || 0;
    if (!force && now - last < CHECK_GAP_MS) return { order, legs: null };
    this.checkedAt.set(order.id, now);
    let result;
    try {
      result = await checkOrderPayment(this.pay, order, now);
    } catch (err) {
      console.warn('crypto check', order.id, err?.message || err);
      return { order, legs: null };
    }
    const legs = { seller: result.seller ? { ok: !!result.seller.ok, pending: !!result.seller.pending, reason: result.seller.reason || '' } : { ok: true },
      fee: result.fee ? { ok: !!result.fee.ok, pending: !!result.fee.pending, reason: result.fee.reason || '' } : { ok: true }, unreachable: !!result.unreachable };
    if (result.paid) {
      const settled = await this.settle(order, result.sellerTx, result.feeTx);
      return { order: settled || order, legs };
    }
    const lateBy = Date.parse(order.quoteExpiresAt) + CRYPTO.lateMinutes * 60_000;
    // Nothing paid by the end of the late window, or only one leg a day after it: the order closes.
    const nothing = !result.seller?.ok && !result.fee?.ok;
    // A reported transfer still confirming is not "nothing": it gets the same day as a half-paid order.
    const inFlight = (order.sellerTx && result.seller?.pending) || (order.feeTx && result.fee?.pending);
    if (!result.unreachable && ((nothing && !inFlight && now > lateBy) || now > lateBy + 86_400_000)) {
      const expired = await this.serial(() => this.store.cryptoExpire({ orderId: order.id })).catch(() => null);
      this.checkedAt.delete(order.id);
      const s = this.sessionFor(order.buyerId);
      if (expired && s) this.world.sendTo(s, 'market_notice', { kind: 'crypto_expired', orderId: order.id, ...this.noticeItem(order) });
      return { order: expired || order, legs };
    }
    return { order, legs };
  }

  noticeItem(o) {
    const t = tradeInfo(o.kind, o.itemId);
    return { itemKind: o.kind, itemId: o.itemId, name: t?.name || o.itemId, qty: o.qty, chain: o.chain, symbol: coinById(o.chain)?.symbol || '' };
  }

  async settle(order, sellerTx, feeTx) {
    let r;
    try {
      r = await this.serial(() => this.store.cryptoSettle({ orderId: order.id, sellerTx, feeTx }));
    } catch (err) {
      console.warn('crypto settle', order.id, err?.code || err?.message || err);
      return null;
    }
    this.checkedAt.delete(order.id);
    const o = r.order || order;
    const buyer = this.sessionFor(o.buyerId);
    if (r.status === 'paid') {
      if (buyer) this.world.sendTo(buyer, 'market_notice', { kind: 'crypto_bought', orderId: o.id, listingId: o.listingId, ...this.noticeItem(o) });
      const seller = this.sessionFor(o.sellerId);
      this.sellers.delete(o.listingId);
      if (seller) {
        this.world.sendTo(seller, 'market_notice', { kind: 'crypto_sold', orderId: o.id, listingId: o.listingId, ...this.noticeItem(o),
          amount: coinDecimal(o.sellerAtomic, o.chain), sellerTx: o.sellerTx, buyer: o.buyerName });
      }
    } else if (buyer) {
      this.world.sendTo(buyer, 'market_notice', { kind: 'crypto_unfilled', orderId: o.id, ...this.noticeItem(o) });
    }
    return o;
  }

  /** One pass over the pending orders. Never runs twice at once. */
  sweep() {
    if (this.sweeping) return this.sweeping;
    this.sweeping = (async () => {
      try {
        const open = await this.store.cryptoOpen({ limit: 200 });
        for (const o of open) await this.checkOrder(o, { force: true });
      } catch (err) {
        if (!this.sweepWarned) console.warn('crypto watcher', err?.message || err);
        this.sweepWarned = true;
      } finally {
        this.sweeping = null;
      }
    })();
    return this.sweeping;
  }

  startWatcher() {
    if (this.watchTimer || !this.store?.cryptoOpen || this.world.env?.EXCHANGE_CRYPTO === 'off') return;
    this.watchTimer = setInterval(() => void this.sweep(), WATCH_MS);
    if (this.watchTimer.unref) this.watchTimer.unref();
  }

  stopWatcher() {
    if (this.watchTimer) clearInterval(this.watchTimer);
    this.watchTimer = null;
  }

  /** Tells an online seller their listing sold. They collect the gold at the Exchange. */
  notifySeller(listingId, r) {
    const sellerId = this.sellers.get(listingId);
    if (!r.remaining) this.sellers.delete(listingId);
    if (!sellerId) return;
    const s = [...(this.world.players?.values() || [])].find((p) => (p.charId || p.userId) === sellerId);
    if (!s) return;
    const t = tradeInfo(r.kind, r.itemId);
    this.world.sendTo(s, 'market_notice', { kind: 'sold', listingId, itemId: r.itemId, name: t?.name || r.itemId, qty: r.qty, price: r.price, payout: r.payout ?? r.price - Math.floor((r.price * MARKET.feeBp) / 10000) });
  }
}

