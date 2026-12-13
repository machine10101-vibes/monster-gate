/**
 * Crypto sales on the Gilantre Exchange: rules shared by the World 1 server (which enforces them) and the client
 * (which explains them).
 *
 * A seller can let a listing also be bought for crypto: they set one price in US dollars and tick the coins they
 * accept. A buyer picks one of those coins and gets a live quote. The payment is never held by the game:
 *   - 95% goes straight from the buyer's wallet to the seller's payout wallet for that coin;
 *   - 5% (the Exchange fee, as for gold sales) goes to the Monster Gate treasury, the same wallets that receive
 *     Gate Pass subscriptions.
 * World 1 reserves the listing for the buyer while they pay, reads both transfers on-chain, and only then hands the
 * item over. Every payment names its order on-chain ("MG-EXCHANGE:<order id>"), except DASH, which DashPay cannot
 * label: each DASH order asks for amounts no other open DASH order asks for, and is matched by those amounts.
 */

export const CRYPTO = Object.freeze({
  /** Exchange fee in basis points: the same 5% as gold sales. */
  feeBp: 500,
  /** Price range in US cents. Below $1 a Solana seller's fresh wallet could not receive the transfer (rent). */
  minUsdCents: 100,
  maxUsdCents: 500_000,
  /** How long a quote holds the listing for its buyer. */
  quoteMinutes: 15,
  /** Once a payment is seen, the hold is stretched to this, so the second transfer or a slow chain can land. */
  payingMinutes: 45,
  /** A transfer sent this long after the quote ran out is not accepted (the price has moved). */
  lateMinutes: 30,
});

export const EXCHANGE_MEMO_PREFIX = 'MG-EXCHANGE:';

/**
 * The game treasury: the very wallets Gate Pass payments go to (supabase/functions/_shared/payChains.js; a test
 * holds them equal). The client checks every quote against these, so the fee can never be sent anywhere else.
 */
export const TREASURY = Object.freeze({
  klv: 'klv1mhrz0thhdsu4rznyfa27c9jr8hwtnf9f4sf8ef2kajgkup4sdhyqfs0wtv',
  cro: '0x68a42935ee376ef1442581fdd23a021055966cca',
  sol: '6dmC3FVKFiqFjJNmo5oSHwBdKtk7Jbr46B7rFaB63hkM',
  dash: 'XngU8J2RAvixmeNkdFcDLJ9SjPPkR9W9mB',
});

/**
 * The coins, in the order they are offered. `oneTx`: the seller's share and the fee go in one signed transaction;
 * otherwise the buyer approves two transfers (the fee first, then the seller's share).
 */
export const CRYPTO_COINS = Object.freeze([
  Object.freeze({ id: 'klv', symbol: 'KLV', name: 'Klever', decimals: 6, places: 6, color: '#a24bff', oneTx: true, wallet: 'Klever Wallet', explorer: 'https://kleverscan.org/transaction/' }),
  Object.freeze({ id: 'sol', symbol: 'SOL', name: 'Solana', decimals: 9, places: 6, color: '#14c88f', oneTx: true, wallet: 'Phantom or Solflare', explorer: 'https://solscan.io/tx/' }),
  Object.freeze({ id: 'cro', symbol: 'CRO', name: 'Cronos', decimals: 18, places: 6, color: '#2f7bf6', oneTx: false, wallet: 'MetaMask or Crypto.com Onchain', explorer: 'https://explorer.cronos.org/tx/' }),
  Object.freeze({ id: 'dash', symbol: 'DASH', name: 'Dash', decimals: 8, places: 8, color: '#008de4', oneTx: false, wallet: 'DashPay', explorer: 'https://insight.dash.org/insight/tx/' }),
]);
export const COIN_IDS = CRYPTO_COINS.map((c) => c.id);
const COIN = Object.fromEntries(CRYPTO_COINS.map((c) => [c.id, c]));
export const coinById = (id) => COIN[String(id || '').toLowerCase()] || null;

const EVM_ADDRESS = /^0x[0-9a-f]{40}$/;
const SOL_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const KLV_ADDRESS = /^klv1[02-9ac-hj-np-z]{58}$/;
const DASH_ADDRESS = /^[X7][1-9A-HJ-NP-Za-km-z]{33}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A payout or payer wallet in its canonical form for a coin, or '' when it is not a wallet on that chain. */
export function cleanAddress(chain, address) {
  const text = String(address ?? '').trim();
  if (chain === 'cro') {
    const lower = text.toLowerCase();
    return EVM_ADDRESS.test(lower) ? lower : '';
  }
  if (chain === 'sol') return SOL_ADDRESS.test(text) ? text : '';
  if (chain === 'klv') return KLV_ADDRESS.test(text) ? text : '';
  if (chain === 'dash') return DASH_ADDRESS.test(text) ? text : '';
  return '';
}

/** Treasury wallets cannot be a seller's payout: the fee and the sale would be indistinguishable. */
export const isTreasury = (chain, address) => !!address && TREASURY[chain] === cleanAddress(chain, address);

/** The on-chain label of an order's payment. */
export function exchangeMemo(orderId) {
  if (!UUID.test(String(orderId || ''))) throw new Error('invalid order id');
  return EXCHANGE_MEMO_PREFIX + String(orderId).toLowerCase();
}

/** The order an on-chain label names, or ''. Only an exact label counts. */
export function orderIdFromMemo(text) {
  const m = /^MG-EXCHANGE:([0-9a-f-]{36})$/i.exec(String(text ?? '').trim());
  return m && UUID.test(m[1]) ? m[1].toLowerCase() : '';
}

/**
 * Splits a buyer's total (atomic units, BigInt) into the treasury fee and the seller's share. The fee rounds up,
 * so the treasury never receives less than 5%; the seller gets everything else.
 */
export function splitAtomic(total, feeBp = CRYPTO.feeBp) {
  const t = BigInt(total);
  if (t <= 0n) throw new Error('invalid total');
  const fee = (t * BigInt(feeBp) + 9999n) / 10000n;
  return { fee, seller: t - fee };
}

/** "$12.50" for a price in cents. */
/**
 * A lot's current dollar price: the listed price, prorated once items sold one at a time for gold (never below $1).
 * Mirrors market_crypto_lot_cents in supabase/migrations/20261212120000_exchange_crypto_fixes.sql.
 */
export function lotUsdCents(usdCents, qty, originalQty) {
  const u = usdCents == null ? null : Number(usdCents);
  if (u == null || !Number.isFinite(u)) return u;
  const q = Number(qty) || 0;
  const o = Number(originalQty) || 0;
  if (!(o > q) || q < 1) return u;
  return Math.max(100, Math.ceil((u * q) / o));
}

export function usdLabel(cents) {
  const n = Math.max(0, Math.round(Number(cents) || 0));
  return `$${Math.floor(n / 100).toLocaleString('en-US')}.${String(n % 100).padStart(2, '0')}`;
}

/** Cents from what a player typed ("12", "12.5", "$12.50"), or NaN. */
export function parseUsd(text) {
  const clean = String(text ?? '').replace(/[$,\s]/g, '');
  if (!/^\d{1,7}(\.\d{0,2})?$/.test(clean)) return NaN;
  const [whole, frac = ''] = clean.split('.');
  return Number(whole) * 100 + Number(frac.padEnd(2, '0') || 0);
}

/** "1,234.567891" for an atomic amount of a coin (trailing zeros trimmed, at least 2 places). */
export function coinAmount(atomic, chain) {
  const c = coinById(chain);
  if (!c) return '';
  let n;
  try { n = BigInt(String(atomic ?? '0')); } catch { n = 0n; }
  if (n < 0n) n = 0n;
  const unit = 10n ** BigInt(c.decimals);
  const whole = (n / unit).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const frac = String(n % unit).padStart(c.decimals, '0').slice(0, c.places).replace(/0+$/, '').padEnd(2, '0');
  return `${whole}.${frac}`;
}

/** Exact decimal text of an atomic amount ("0.03120587"), no grouping: what a wallet or payment link takes. */
export function coinDecimal(atomic, chain) {
  const c = coinById(chain);
  const n = BigInt(String(atomic ?? '0'));
  const unit = 10n ** BigInt(c.decimals);
  return `${n / unit}.${String(n % unit).padStart(c.decimals, '0')}`;
}

/**
 * Checks a seller's crypto offer: a dollar price in range and at least one accepted coin, each with a payout wallet.
 * Returns an error code or null. `wallets` maps coin id to the seller's payout address.
 */
export function cryptoOfferProblem({ usdCents, coins, wallets = {} } = {}) {
  if (!Number.isInteger(usdCents) || usdCents < CRYPTO.minUsdCents || usdCents > CRYPTO.maxUsdCents) return 'crypto_price';
  if (!Array.isArray(coins) || !coins.length || coins.length > COIN_IDS.length || new Set(coins).size !== coins.length
    || coins.some((c) => !COIN[c])) return 'crypto_coins';
  for (const c of coins) {
    const a = cleanAddress(c, wallets[c]);
    if (!a) return 'crypto_wallet';
    if (isTreasury(c, a)) return 'crypto_wallet_treasury';
  }
  return null;
}

export const CRYPTO_ERRORS = {
  crypto_price: `Set a crypto price between ${usdLabel(CRYPTO.minUsdCents)} and ${usdLabel(CRYPTO.maxUsdCents)}.`,
  crypto_coins: 'Pick at least one coin buyers can pay with.',
  crypto_wallet: 'Add a payout wallet for every coin you accept, so the sale reaches you.',
  crypto_wallet_treasury: 'That is the Monster Gate treasury wallet. Use your own wallet.',
  crypto_wallet_bad: 'That is not a wallet address on that chain. Check it and try again.',
  crypto_not_accepted: 'The seller does not take that coin for this listing.',
  crypto_reserved: 'Another hunter is paying for this listing right now. Try again in a few minutes.',
  crypto_paying: 'You already sent a payment for this listing. Wait for it to confirm.',
  crypto_order: 'That crypto order is not open any more.',
  crypto_price_feed: 'The live price for that coin is not available right now. Try again in a moment.',
  crypto_amount_busy: 'Many DASH payments are open right now. Try again in a minute.',
  crypto_tx: 'That is not a transaction id from this chain.',
  crypto_tx_used: 'That transaction already paid for another order.',
  crypto_payer: 'Connect the wallet you will pay from, so the payment can be matched to you.',
  crypto_requote_limit: 'You have held this listing for a while without paying. Try it again later.',
  crypto_tx_mismatch: 'That transaction does not pay this order. Check the transaction id.',
  crypto_unavailable: 'Crypto payments are not available right now. Gold still works.',
  market_reserved: 'A hunter is paying for this listing in crypto. It can be bought or cancelled again if their payment does not arrive.',
};
