/**
 * Player referrals: a player shares their link, and when a player who joined through it buys a Gate Pass
 * the referrer earns 5% of that subscription payment, in the token it was paid in — provided the referrer
 * has a payout wallet connected for that token when the payment confirms (otherwise it is forfeited).
 *
 * Pure helpers shared by the membership edge function, the admin function and the tests.
 */
import { PAY_CHAINS, formatUnits } from './payChains.js';

export const REFERRAL_RATE_PERCENT = 5;
export const REFERRAL_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** Referral codes: the random 8-character ones, or a code the player chose — 4 to 16 letters and digits. */
export const REFERRAL_CODE_MIN = 4;
export const REFERRAL_CODE_MAX = 16;
const CODE = /^[A-Z0-9]{4,16}$/;

/** "abcd-efgh" / " ABCDEFGH " → "ABCDEFGH", or '' when it cannot be a referral code. */
export function normalizeReferralCode(value) {
  const text = String(value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return CODE.test(text) ? text : '';
}

/** Why a code a player typed cannot be their custom code, or '' when it can. */
export function customReferralCodeProblem(value) {
  const raw = String(value ?? '').trim();
  if (/[^A-Za-z0-9]/.test(raw)) return 'Use letters and numbers only.';
  if (raw.length < REFERRAL_CODE_MIN) return `Codes need at least ${REFERRAL_CODE_MIN} characters.`;
  if (raw.length > REFERRAL_CODE_MAX) return `Codes can be ${REFERRAL_CODE_MAX} characters at most.`;
  return '';
}

/** An 8-character code from 8 random bytes (32-letter alphabet, so every byte maps evenly). */
export function makeReferralCode(randomBytes) {
  const bytes = Array.from(randomBytes || []);
  if (bytes.length < 8) throw new Error('need 8 random bytes');
  return bytes.slice(0, 8).map((b) => REFERRAL_ALPHABET[b & 31]).join('');
}

/**
 * Attach an account to the player whose link it signed up through, right when the account is made, so the
 * referral does not depend on the new player later opening the game in the same browser as the link.
 * Best-effort: resolves to { ok, reason } from claim_referral, or null when there was no code or no answer.
 * @param {string|undefined} userId
 * @param {unknown} code
 * @param {{ url?: string, serviceKey?: string, fetchFn?: typeof fetch, timeoutMs?: number }} [options]
 */
export async function claimSignupReferral(userId, code, { url, serviceKey, fetchFn = fetch, timeoutMs = 5000 } = {}) {
  const ref = normalizeReferralCode(code);
  if (!userId || !ref || !url || !serviceKey) return null;
  try {
    const res = await fetchFn(`${url}/rest/v1/rpc/claim_referral`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: serviceKey, authorization: `Bearer ${serviceKey}` },
      body: JSON.stringify({ p_user_id: userId, p_code: ref }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const result = await res.json();
    return result && typeof result === 'object' ? { ok: !!result.ok, reason: result.reason || null } : null;
  } catch {
    return null;
  }
}

/** The referrer's share of a subscription payment, in atomic units (rounded down). */
export function referralReward(amountAtomic) {
  let n = 0n;
  try { n = BigInt(String(amountAtomic ?? 0).split('.')[0]); } catch { n = 0n; }
  return n > 0n ? (n * BigInt(REFERRAL_RATE_PERCENT)) / 100n : 0n;
}

const usd = (value) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
};
const big = (value) => {
  try {
    const n = BigInt(String(value ?? 0).split('.')[0]);
    return n > 0n ? n : 0n;
  } catch {
    return 0n;
  }
};

/**
 * Everything the referral page shows.
 * referrals: [{ referee_id, created_at }]; names: { [referee_id]: hunter name };
 * memberships: [{ user_id, expires_at }]; rewards: referral_rewards rows for this referrer.
 * Referees are never identified by email or id — only their hunter name.
 */
export function summarizeReferrals({ referrals = [], names = {}, memberships = [], rewards = [], now = Date.now() } = {}) {
  const expiry = new Map(memberships.map((m) => [String(m.user_id), Date.parse(m.expires_at || '')]));
  const byReferee = new Map();
  const chains = {};
  for (const id of Object.keys(PAY_CHAINS)) chains[id] = { pending: 0n, paid: 0n, forfeited: 0n };
  const totals = { earnedUsd: 0, paidUsd: 0, pendingUsd: 0, forfeitedUsd: 0, payments: 0 };
  for (const row of rewards) {
    const chain = PAY_CHAINS[row.chain] ? row.chain : null;
    const status = ['pending', 'paid', 'forfeited'].includes(row.status) ? row.status : null;
    if (!chain || !status) continue;
    const amount = big(row.amount_atomic);
    const dollars = usd(row.usd_amount);
    chains[chain][status] += amount;
    totals[`${status}Usd`] += dollars;
    if (status !== 'forfeited') totals.earnedUsd += dollars;
    totals.payments += 1;
    const key = String(row.referee_id);
    const entry = byReferee.get(key) || { earnedUsd: 0, forfeitedUsd: 0, payments: 0 };
    if (status === 'forfeited') entry.forfeitedUsd += dollars;
    else entry.earnedUsd += dollars;
    entry.payments += 1;
    byReferee.set(key, entry);
  }
  const round = (n) => Math.round(n * 100) / 100;
  const referees = referrals.map((r) => {
    const key = String(r.referee_id);
    const expires = expiry.get(key);
    const stats = byReferee.get(key) || { earnedUsd: 0, forfeitedUsd: 0, payments: 0 };
    const name = String(names[key] || '').trim().slice(0, 24);
    return {
      name: name || 'New hunter',
      joinedAt: r.created_at || null,
      active: Number.isFinite(expires) && expires > now,
      payments: stats.payments,
      earnedUsd: round(stats.earnedUsd),
      forfeitedUsd: round(stats.forfeitedUsd),
    };
  });
  const byChain = {};
  for (const [id, sums] of Object.entries(chains)) {
    const { decimals, symbol } = PAY_CHAINS[id];
    byChain[id] = {
      symbol,
      paid: formatUnits(sums.paid, decimals),
      pending: formatUnits(sums.pending, decimals),
      forfeited: formatUnits(sums.forfeited, decimals),
      paidAtomic: sums.paid.toString(),
      pendingAtomic: sums.pending.toString(),
      forfeitedAtomic: sums.forfeited.toString(),
    };
  }
  const history = rewards
    .filter((row) => PAY_CHAINS[row.chain])
    .slice(0, 100)
    .map((row) => ({
      chain: row.chain,
      symbol: PAY_CHAINS[row.chain].symbol,
      amount: formatUnits(row.amount_atomic, PAY_CHAINS[row.chain].decimals),
      usd: usd(row.usd_amount),
      status: row.status,
      from: String(names[String(row.referee_id)] || '').trim().slice(0, 24) || 'New hunter',
      at: row.created_at || null,
      payoutTx: row.payout_tx_hash || null,
    }));
  return {
    rate: REFERRAL_RATE_PERCENT,
    referees,
    history,
    totals: {
      referees: referees.length,
      activeReferees: referees.filter((r) => r.active).length,
      earnedUsd: round(totals.earnedUsd),
      paidUsd: round(totals.paidUsd),
      pendingUsd: round(totals.pendingUsd),
      forfeitedUsd: round(totals.forfeitedUsd),
      payments: totals.payments,
      byChain,
    },
  };
}
