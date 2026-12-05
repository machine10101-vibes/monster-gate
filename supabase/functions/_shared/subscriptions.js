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
 * - A payment's `product` is 'gatepass' or 'slot' (a $3 character slot). Token totals count both; only Gate
 *   Pass payments make an account a paid member. `slots` counts character slot sales.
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

export function summarizeSubscriptions({ memberships = [], payments = [], now = Date.now() } = {}) {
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
  const chainSums = {};
  for (const id of Object.keys(PAY_CHAINS)) chainSums[id] = { total: 0n, month: 0n, payments: 0 };
  for (const row of payments) {
    const amount = toAtomic(row.amount_atomic);
    if (amount <= 0n) continue;
    const isSlot = row.product === 'slot';
    if (isSlot) {
      slots.sales += 1;
      if (row.user_id) slots.accounts.add(String(row.user_id));
      const soldAt = Date.parse(row.created_at || '');
      if (Number.isFinite(soldAt) && monthKey(soldAt) === nowMonth) slots.month += 1;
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
      if (paidBy.has(String(row.user_id))) activePaid++;
      else activeFree++;
      if (expires - now <= 7 * 86_400_000) expiring7d++;
    } else {
      inactive++;
    }
  }
  return {
    active,
    activePaid,
    activeFree,
    inactive,
    expiring7d,
    total: active + inactive,
    payments: payments.length,
    slots: { sales: slots.sales, month: slots.month, accounts: slots.accounts.size },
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
export function groupReferralPayouts(rows = [], wallets = new Map(), names = new Map()) {
  const groups = new Map();
  for (const row of rows) {
    const chain = PAY_CHAINS[row.chain] ? row.chain : null;
    const amount = toAtomic(row.amount_atomic);
    if (!chain || amount <= 0n) continue;
    const key = `${row.referrer_id}:${chain}`;
    const current = wallets.get?.(String(row.referrer_id))?.[`payout_${chain}_address`];
    const g = groups.get(key) || {
      referrer: String(names.get?.(String(row.referrer_id)) || '').slice(0, 24) || 'Hunter',
      chain, symbol: PAY_CHAINS[chain].symbol, address: current || row.payout_address || '',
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
