/**
 * Gate Pass subscription tracker for the guild ledger. Pure: the admin function hands it the rows of
 * `memberships` and `membership_payments`, and the ledger screen draws what comes back.
 *
 * - Active: a membership that has not run out yet. Inactive: one that has.
 * - A paid account has at least one KLV payment on record; a free-pass account is active on a guild
 *   master's 10-day code alone (no payment).
 * - KLV amounts are stored in atomic units (1 KLV = 1,000,000), summed as BigInt so a large total stays exact.
 */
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
  for (const row of payments) {
    const amount = toAtomic(row.amount_atomic);
    if (amount <= 0n) continue;
    total += amount;
    if (row.user_id) paidBy.add(String(row.user_id));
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
    payingAccounts: paidBy.size,
    totalKlvAtomic: total.toString(),
    monthKlvAtomic: month.toString(),
    totalKlv: formatKlv(total),
    monthKlv: formatKlv(month),
    month: nowMonth,
    months: [...series].map(([key, atomic]) => ({ key, klvAtomic: atomic.toString(), klv: formatKlv(atomic), payments: paidCounts.get(key) || 0 })),
    asOf: new Date(now).toISOString(),
  };
}
