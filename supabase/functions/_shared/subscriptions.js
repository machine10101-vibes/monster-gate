/**
 * Gate Pass subscription tracker for the guild ledger. Pure: the admin function hands it the rows of
 * `memberships` and `membership_payments`, and the ledger screen draws what comes back.
 *
 * - Active: a membership that has not run out yet. Inactive: one that has.
 * - A paid account has at least one KLV payment on record; a free-pass account is active on a guild
 *   master's 10-day code alone (no payment).
 * - KLV amounts are stored in atomic units (1 KLV = 1,000,000), summed as BigInt so a large total stays exact.
 * - Payments can also be in CRO (18 decimals) or SOL (9 decimals). The KLV fields count KLV only; `chains`
 *   carries the total and this-month figure for every token.
 * - A payment's `product` is 'gatepass', 'slot' (a $5 character slot), 'mount_horse' ($5), 'mount_alpha' ($15) or a
 *   token warhorse ('mount_dash', 'mount_solana', 'mount_klever', 'mount_cronos': $10 each, in its own token only).
 *   Token totals count all of them; only Gate Pass payments make an account a paid member. `slots` counts character
 *   slot sales and `mounts` riding stable mount sales.
 * - Every purchase is also listed one by one (`purchases`) with its dollar price from its quote, and every account
 *   that has or had a Gate Pass or bought anything is listed in `subscribers`. Dollar figures add all three tokens.
 */
import { PAY_CHAINS, formatUnits } from './payChains.js';

export const KLV_DECIMALS = 6;
const UNIT = 10n ** BigInt(KLV_DECIMALS);
const MONTHS = 6;

const monthKey = (ms) => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

const toAtomic = (value) => {
  try {
    const n = BigInt(String(value ?? 0).split('.')[0]);
    return n > 0n ? n : 0n;
  } catch {
    return 0n;
  }
};

/** "1,234.5" style text for an atomic KLV amount, trimming useless trailing zeros but keeping at least 2 places. */
export function formatKlv(atomic) {
  const n = toAtomic(atomic);
  const whole = n / UNIT;
  const frac = String(n % UNIT).padStart(KLV_DECIMALS, '0').slice(0, 4).replace(/0+$/, '').padEnd(2, '0');
  return `${whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${frac}`;
}

/** The riding stable mounts that are sold for crypto, by payment product. */
const MOUNT_LABELS = {
  mount_horse: 'Mount · Bay Riding Horse',
  mount_alpha: 'Mount · Alpha Warhorse',
  mount_dash: 'Mount · Dash Alpha Warhorse',
  mount_solana: 'Mount · Solana Alpha Warhorse',
  mount_klever: 'Mount · Klever Alpha Warhorse',
  mount_cronos: 'Mount · Cronos Alpha Warhorse',
};
const isMount = (product) => typeof product === 'string' && Object.hasOwn(MOUNT_LABELS, product);
/** A payment's product, whatever the row says: 'slot', a mount, or (the default) 'gatepass'. */
const productOf = (row) => (row?.product === 'slot' || isMount(row?.product) ? row.product : 'gatepass');

/** What was bought: a character slot, a mount, or a Gate Pass named by its term. */
export function productLabel(product, days) {
  if (product === 'slot') return 'Character slot';
  if (isMount(product)) return MOUNT_LABELS[product];
  const d = Number(days) || 0;
  if (d === 30) return 'Gate Pass · 1 month';
  if (d === 180) return 'Gate Pass · 6 months';
  if (d === 365) return 'Gate Pass · 12 months';
  return d > 0 ? `Gate Pass · ${d} days` : 'Gate Pass';
}

const cents = (usd) => Math.round((Number(usd) || 0) * 100);
const dollars = (c) => Math.round(c) / 100;

/**
 * Every real-money purchase (Gate Pass terms and character slots, in KLV, CRO or SOL), newest first, with what it
 * cost in dollars, who bought it and the transaction on the token's explorer. quotes: Map quote id → { usd_amount,
 * duration_days }; people: Map user id → { email, name }.
 */
export function purchaseLog(payments = [], quotes = new Map(), people = new Map(), limit = 500) {
  const rows = [];
  for (const row of payments) {
    const amount = toAtomic(row.amount_atomic);
    if (amount <= 0n) continue;
    const chain = PAY_CHAINS[row.chain] ? row.chain : 'klv';
    const q = quotes.get?.(String(row.quote_id)) || null;
    const product = productOf(row);
    const days = product === 'gatepass' ? Number(q?.duration_days) || 0 : 0;
    const usd = q && q.usd_amount != null ? Number(q.usd_amount) : null;
    const who = people.get?.(String(row.user_id)) || {};
    const tx = String(row.tx_hash || '');
    rows.push({
      at: row.created_at || null,
      product,
      label: productLabel(product, days),
      days,
      chain,
      symbol: PAY_CHAINS[chain].symbol,
      amount: formatUnits(amount, PAY_CHAINS[chain].decimals, 6),
      usd: Number.isFinite(usd) ? usd : null,
      userId: row.user_id ? String(row.user_id) : '',
      email: String(who.email || ''),
      hunter: String(who.name || ''),
      tx,
      url: tx ? `${PAY_CHAINS[chain].explorer}${tx}` : '',
    });
  }
  rows.sort((a, b) => (Date.parse(b.at || '') || 0) - (Date.parse(a.at || '') || 0));
  return rows.slice(0, limit);
}

/**
 * The Gate Pass of every account that ever had one: active or ended, paid or on a free pass, when it ends, and
 * what that account has paid in total (dollars, by token). Active ones first, soonest to end first.
 */
function currentlyPaid(membership, bought, now) {
  // Older records may not include the field. An explicit null means no current paid term.
  return membership && Object.hasOwn(membership, 'paid_expires_at')
    ? Date.parse(membership.paid_expires_at || '') > now : !!bought;
}

export function subscriberList(memberships = [], purchases = [], people = new Map(), now = Date.now()) {
  const paid = new Map();
  for (const p of purchases) {
    if (!p.userId) continue;
    const m = paid.get(p.userId) || { usd: 0, gatepass: 0, slots: 0, mounts: 0, last: null, tokens: new Set() };
    m.usd += cents(p.usd);
    if (p.product === 'slot') m.slots += 1;
    else if (isMount(p.product)) m.mounts += 1;
    else m.gatepass += 1;
    m.tokens.add(p.symbol);
    if (!m.last || (Date.parse(p.at || '') || 0) > (Date.parse(m.last.at || '') || 0)) m.last = p;
    paid.set(p.userId, m);
  }
  const byUser = new Map(memberships.map(m => [String(m.user_id), m]));
  const ids = new Set([...byUser.keys(), ...paid.keys()]);
  const rows = [];
  for (const id of ids) {
    const m = byUser.get(id) || null;
    const expires = Date.parse(m?.expires_at || '');
    const active = Number.isFinite(expires) && expires > now;
    const p = paid.get(id);
    const who = people.get?.(id) || {};
    rows.push({
      userId: id,
      email: String(who.email || ''),
      hunter: String(who.name || ''),
      status: m ? (active ? 'active' : 'ended') : 'none',
      kind: active ? (currentlyPaid(m, p?.gatepass, now) ? 'paid' : 'free') : m ? (p?.gatepass ? 'paid' : 'free') : 'none',
      expiresAt: Number.isFinite(expires) ? new Date(expires).toISOString() : null,
      daysLeft: active ? Math.ceil((expires - now) / 86_400_000) : 0,
      usd: p ? dollars(p.usd) : 0,
      gatepassBuys: p?.gatepass || 0,
      slotBuys: p?.slots || 0,
      mountBuys: p?.mounts || 0,
      tokens: p ? [...p.tokens] : [],
      lastBuy: p?.last ? { at: p.last.at, label: p.last.label, symbol: p.last.symbol } : null,
    });
  }
  const rank = { active: 0, ended: 1, none: 2 };
  rows.sort((a, b) => rank[a.status] - rank[b.status] || (a.status === 'active' ? a.daysLeft - b.daysLeft : (Date.parse(b.expiresAt || '') || 0) - (Date.parse(a.expiresAt || '') || 0)));
  return rows;
}

/** @param {{memberships?: Record<string, unknown>[], payments?: Record<string, unknown>[], quotes?: Map<string, Record<string, unknown>>, people?: Map<string, {email: string, name: string}>, now?: number}} input */
export function summarizeSubscriptions({ memberships = [], payments = [], quotes = new Map(), people = new Map(), now = Date.now() } = {}) {
  const paidBy = new Set();
  let total = 0n;
  let month = 0n;
  const nowMonth = monthKey(now);
  const series = new Map();
  for (let i = MONTHS - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - i);
    series.set(monthKey(d.getTime()), 0n);
  }
  const paidCounts = new Map();
  const slots = { sales: 0, month: 0, accounts: new Set() };
  const mounts = { sales: 0, month: 0, accounts: new Set() };
  const chainSums = {};
  for (const id of Object.keys(PAY_CHAINS)) chainSums[id] = { total: 0n, month: 0n, payments: 0 };
  for (const row of payments) {
    const amount = toAtomic(row.amount_atomic);
    if (amount <= 0n) continue;
    const product = productOf(row);
    if (product !== 'gatepass') {
      const sold = product === 'slot' ? slots : mounts;
      sold.sales += 1;
      if (row.user_id) sold.accounts.add(String(row.user_id));
      const soldAt = Date.parse(row.created_at || '');
      if (Number.isFinite(soldAt) && monthKey(soldAt) === nowMonth) sold.month += 1;
    } else if (row.user_id) paidBy.add(String(row.user_id));
    const chain = PAY_CHAINS[row.chain] ? row.chain : 'klv';
    const sums = chainSums[chain];
    sums.total += amount;
    sums.payments += 1;
    const paidAt = Date.parse(row.created_at || '');
    if (Number.isFinite(paidAt) && monthKey(paidAt) === nowMonth) sums.month += amount;
    if (chain !== 'klv') continue;
    total += amount;
    const at = Date.parse(row.created_at || '');
    if (!Number.isFinite(at)) continue;
    const key = monthKey(at);
    if (key === nowMonth) month += amount;
    if (series.has(key)) {
      series.set(key, series.get(key) + amount);
      paidCounts.set(key, (paidCounts.get(key) || 0) + 1);
    }
  }
  let active = 0;
  let activePaid = 0;
  let activeFree = 0;
  let inactive = 0;
  let expiring7d = 0;
  for (const row of memberships) {
    const expires = Date.parse(row.expires_at || '');
    if (Number.isFinite(expires) && expires > now) {
      active++;
      if (currentlyPaid(row, paidBy.has(String(row.user_id)), now)) activePaid++;
      else activeFree++;
      if (expires - now <= 7 * 86_400_000) expiring7d++;
    } else {
      inactive++;
    }
  }
  // Dollars: what every purchase cost when it was bought (its quote), across all three tokens.
  const purchases = purchaseLog(payments, quotes, people, payments.length);
  const usd = { total: 0, month: 0, gatepass: 0, slots: 0, mounts: 0, byChain: {}, byProduct: {} };
  for (const id of Object.keys(PAY_CHAINS)) usd.byChain[id] = { total: 0, month: 0 };
  const usdMonths = new Map([...series.keys()].map((k) => [k, { usd: 0, buys: 0, chains: {} }]));
  for (const p of purchases) {
    const c = cents(p.usd);
    const at = Date.parse(p.at || '');
    const key = Number.isFinite(at) ? monthKey(at) : '';
    usd.total += c;
    usd.byChain[p.chain].total += c;
    if (p.product === 'slot') usd.slots += c;
    else if (isMount(p.product)) usd.mounts += c;
    else usd.gatepass += c;
    const prod = usd.byProduct[p.label] || { label: p.label, buys: 0, usd: 0, month: 0 };
    prod.buys += 1;
    prod.usd += c;
    if (key === nowMonth) {
      usd.month += c;
      usd.byChain[p.chain].month += c;
      prod.month += 1;
    }
    usd.byProduct[p.label] = prod;
    const m = usdMonths.get(key);
    if (m) {
      m.usd += c;
      m.buys += 1;
      m.chains[p.symbol] = (m.chains[p.symbol] || 0) + 1;
    }
  }
  const monthBuys = purchases.filter((p) => monthKey(Date.parse(p.at || '') || 0) === nowMonth).length;
  return {
    usdTotal: dollars(usd.total),
    usdMonth: dollars(usd.month),
    usdGatePass: dollars(usd.gatepass),
    usdSlots: dollars(usd.slots),
    usdMounts: dollars(usd.mounts),
    buysMonth: monthBuys,
    products: Object.values(usd.byProduct).map((p) => ({ ...p, usd: dollars(p.usd) })).sort((a, b) => b.usd - a.usd),
    usdMonths: [...usdMonths].map(([key, m]) => ({ key, usd: dollars(m.usd), buys: m.buys, chains: m.chains })),
    purchases: purchases.slice(0, 500),
    subscribers: subscriberList(memberships, purchases, people, now),
    active,
    activePaid,
    activeFree,
    inactive,
    expiring7d,
    total: active + inactive,
    payments: purchases.length,
    unpriced: purchases.filter(p => p.usd == null).length,
    slots: { sales: slots.sales, month: slots.month, accounts: slots.accounts.size },
    mounts: { sales: mounts.sales, month: mounts.month, accounts: mounts.accounts.size },
    payingAccounts: paidBy.size,
    totalKlvAtomic: total.toString(),
    monthKlvAtomic: month.toString(),
    totalKlv: formatKlv(total),
    monthKlv: formatKlv(month),
    month: nowMonth,
    chains: Object.fromEntries(Object.entries(chainSums).map(([id, sums]) => [id, {
      symbol: PAY_CHAINS[id].symbol,
      total: formatUnits(sums.total, PAY_CHAINS[id].decimals),
      month: formatUnits(sums.month, PAY_CHAINS[id].decimals),
      payments: sums.payments,
      usd: dollars(usd.byChain[id].total),
      usdMonth: dollars(usd.byChain[id].month),
    }])),
    months: [...series].map(([key, atomic]) => ({ key, klvAtomic: atomic.toString(), klv: formatKlv(atomic), payments: paidCounts.get(key) || 0 })),
    asOf: new Date(now).toISOString(),
  };
}

/**
 * Pending referral rewards grouped per referrer and token, for the guild master's payout list.
 * rows: referral_rewards (id, referrer_id, chain, amount_atomic, usd_amount, payout_address, created_at);
 * wallets: Map referrer id → referral_codes row (current payout wallets); names: Map referrer id → hunter name.
 */
/** Where a pending reward is paid: the referrer's payout wallet for its token now, else the one it was booked to. */
export function referralPayoutAddress(row, wallets = new Map()) {
  const chain = PAY_CHAINS[row?.chain] ? row.chain : null;
  if (!chain) return '';
  return String(wallets.get?.(String(row.referrer_id))?.[`payout_${chain}_address`] || row.payout_address || '');
}

/**
 * Why a "mark paid" for these reward rows must be refused, or '' when it may be recorded. Every row must still
 * be pending, belong to one referrer and token, and still pay to `address`, the wallet the guild master was
 * shown and sent to (the referrer may have changed it since the ledger was loaded).
 */
export function referralPayoutProblem(rows = [], wallets = new Map(), address = '', expected = 0) {
  if (!rows.length || rows.length !== expected) return 'Some of these referral payments are no longer owed. Reload the ledger.';
  if (rows.some((r) => r.status !== 'pending')) return 'Some of these referral payments were already recorded. Reload the ledger.';
  const first = rows[0];
  if (rows.some((r) => String(r.referrer_id) !== String(first.referrer_id) || r.chain !== first.chain)) {
    return 'These referral payments belong to different lines. Reload the ledger.';
  }
  const paidTo = String(address || '').trim();
  if (!paidTo) return 'Reload the ledger, then record the payout again.';
  if (rows.some((r) => referralPayoutAddress(r, wallets) !== paidTo)) {
    return 'The referrer changed their payout wallet. Reload the ledger and pay the wallet it shows now.';
  }
  return '';
}

export function groupReferralPayouts(rows = [], wallets = new Map(), names = new Map()) {
  const groups = new Map();
  for (const row of rows) {
    const chain = PAY_CHAINS[row.chain] ? row.chain : null;
    const amount = toAtomic(row.amount_atomic);
    if (!chain || amount <= 0n) continue;
    const key = `${row.referrer_id}:${chain}`;
    const g = groups.get(key) || {
      referrer: String(names.get?.(String(row.referrer_id)) || '').slice(0, 24) || 'Hunter',
      chain, symbol: PAY_CHAINS[chain].symbol, address: referralPayoutAddress(row, wallets),
      atomic: 0n, usd: 0, rewardIds: [], since: row.created_at || null,
    };
    g.atomic += amount;
    g.usd += Number(row.usd_amount) || 0;
    g.rewardIds.push(String(row.id));
    groups.set(key, g);
  }
  return [...groups.values()].map((g) => ({
    referrer: g.referrer, chain: g.chain, symbol: g.symbol, address: g.address,
    amount: formatUnits(g.atomic, PAY_CHAINS[g.chain].decimals, 6),
    usd: Math.round(g.usd * 100) / 100, rewardIds: g.rewardIds, rewards: g.rewardIds.length, since: g.since,
  }));
}
