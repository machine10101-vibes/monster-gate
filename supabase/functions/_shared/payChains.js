/**
 * Gate Pass payment chains: KLV (Klever), CRO (Cronos EVM), SOL (Solana) and DASH (Dash, paid from the DashPay
 * mobile wallet).
 *
 * Pure helpers shared by the membership edge function and the tests. Nothing here touches the network:
 * the edge function fetches prices and transactions and hands the JSON to these functions to read.
 *
 * CRO and SOL payments carry the quote id on-chain ("MG-GATEPASS:<quote uuid>") — in the EVM transaction's
 * data field on Cronos and in a Memo instruction on Solana. The server only accepts a transfer whose memo
 * names a quote of the signed-in account, so a payment can never be claimed by another account.
 *
 * DASH has no memo a phone wallet can fill in, so each DASH quote gets an amount no other open quote has: the
 * price rounded up to 0.00001 DASH plus a 1–999 duff tag. A transfer pays a quote when one of its outputs sends
 * exactly that amount to the vault inside the quote window. The server only ever matches a transfer against the
 * signed-in account's own quotes, and never hands out an amount another open quote already holds.
 */
export const PAY_CHAINS = Object.freeze({
  klv: Object.freeze({
    id: 'klv', symbol: 'KLV', name: 'Klever', decimals: 6,
    receiver: 'klv1mhrz0thhdsu4rznyfa27c9jr8hwtnf9f4sf8ef2kajgkup4sdhyqfs0wtv',
    explorer: 'https://kleverscan.org/transaction/',
  }),
  cro: Object.freeze({
    id: 'cro', symbol: 'CRO', name: 'Cronos', decimals: 18, chainId: 25,
    receiver: '0x68a42935ee376ef1442581fdd23a021055966cca',
    explorer: 'https://explorer.cronos.org/tx/',
  }),
  sol: Object.freeze({
    id: 'sol', symbol: 'SOL', name: 'Solana', decimals: 9,
    receiver: '6dmC3FVKFiqFjJNmo5oSHwBdKtk7Jbr46B7rFaB63hkM',
    explorer: 'https://solscan.io/tx/',
  }),
  dash: Object.freeze({
    id: 'dash', symbol: 'DASH', name: 'Dash', decimals: 8,
    receiver: 'XngU8J2RAvixmeNkdFcDLJ9SjPPkR9W9mB',
    explorer: 'https://insight.dash.org/insight/tx/',
  }),
});

export const MEMO_PREFIX = 'MG-GATEPASS:';
export const SOLANA_MEMO_PROGRAMS = Object.freeze([
  'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr',
  'Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo',
]);
/** How long after a quote expires a matching transfer is still accepted (wallet approval and clock skew). */
export const LATE_GRACE_MS = 5 * 60_000;
export const EARLY_GRACE_MS = 2 * 60_000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const EVM_ADDRESS = /^0x[0-9a-f]{40}$/;
export const EVM_HASH = /^0x[0-9a-f]{64}$/;
export const SOL_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const SOL_SIGNATURE = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/;
/** Dash mainnet pay-to-pubkey-hash (X…) and pay-to-script-hash (7…) addresses. */
export const DASH_ADDRESS = /^[X7][1-9A-HJ-NP-Za-km-z]{33}$/;
export const DASH_TXID = /^[0-9a-f]{64}$/;
/** DASH quote amounts are rounded up to 1000 duffs (0.00001 DASH); the last three digits are the quote's tag. */
export const DASH_TAG_STEP = 1000n;

export function chainFor(id) {
  return PAY_CHAINS[String(id || 'klv').toLowerCase()] || null;
}

/** Normalise a payer wallet for a chain, or '' when it is not a valid address there. */
export function normalizePayer(chain, address) {
  const text = String(address ?? '').trim();
  if (chain === 'cro') {
    const lower = text.toLowerCase();
    return EVM_ADDRESS.test(lower) ? lower : '';
  }
  if (chain === 'sol') return SOL_ADDRESS.test(text) ? text : '';
  if (chain === 'klv') return /^klv1[02-9ac-hj-np-z]{58}$/.test(text) ? text : '';
  if (chain === 'dash') return DASH_ADDRESS.test(text) ? text : '';
  return '';
}

/** Normalise a transaction id for a chain, or '' when it is malformed. */
export function normalizeTxId(chain, value) {
  const text = String(value ?? '').trim();
  if (chain === 'cro') {
    const lower = text.toLowerCase();
    const withPrefix = lower.startsWith('0x') ? lower : `0x${lower}`;
    return EVM_HASH.test(withPrefix) ? withPrefix : '';
  }
  if (chain === 'sol') return SOL_SIGNATURE.test(text) ? text : '';
  if (chain === 'dash') return DASH_TXID.test(text.toLowerCase()) ? text.toLowerCase() : '';
  const lower = text.toLowerCase();
  return /^[0-9a-f]{64}$/.test(lower) ? lower : '';
}

/**
 * Atomic token amount for a USD total at a USD price, rounded UP to 6 decimals so the vault never
 * receives less than the plan price and the player sees a tidy 6-place amount.
 */
export function quoteAtomic(usd, price, decimals) {
  const u = Number(usd);
  const p = Number(price);
  if (!Number.isFinite(u) || !Number.isFinite(p) || u <= 0 || p <= 0) throw new Error('invalid quote inputs');
  const micro = BigInt(Math.ceil((u / p) * 1e6));
  if (micro <= 0n) throw new Error('invalid quote amount');
  return decimals >= 6 ? micro * 10n ** BigInt(decimals - 6) : micro / 10n ** BigInt(6 - decimals);
}

const toBig = (value) => {
  try {
    const text = String(value ?? '0').split('.')[0];
    const n = BigInt(text);
    return n > 0n ? n : 0n;
  } catch {
    return 0n;
  }
};

/** "1,234.5678" for an atomic amount (trailing zeros trimmed, at least 2 places, at most `places`). */
export function formatUnits(atomic, decimals, places = 4) {
  const n = toBig(atomic);
  const unit = 10n ** BigInt(decimals);
  const whole = (n / unit).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const frac = String(n % unit).padStart(decimals, '0').slice(0, places).replace(/0+$/, '').padEnd(2, '0');
  return `${whole}.${frac}`;
}

/** Plain decimal text ("1411.290000") for a wallet prompt; exact, no grouping. */
export function decimalUnits(atomic, decimals, places = 6) {
  const n = toBig(atomic);
  const unit = 10n ** BigInt(decimals);
  const frac = String(n % unit).padStart(decimals, '0').slice(0, places);
  return places > 0 ? `${n / unit}.${frac}` : `${n / unit}`;
}

export function paymentMemo(quoteId) {
  if (!UUID.test(String(quoteId || ''))) throw new Error('invalid quote id');
  return `${MEMO_PREFIX}${String(quoteId).toLowerCase()}`;
}

export function utf8Hex(text) {
  return `0x${Array.from(new TextEncoder().encode(String(text)), (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export function hexUtf8(hex) {
  const clean = String(hex || '').replace(/^0x/i, '');
  if (!clean || clean.length % 2 || /[^0-9a-f]/i.test(clean)) return '';
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return '';
  }
}

/** The quote id named by a Gate Pass memo, or ''. Only an exact memo counts. */
export function quoteIdFromMemo(text) {
  const match = /^MG-GATEPASS:([0-9a-f-]{36})$/i.exec(String(text ?? '').trim());
  return match && UUID.test(match[1]) ? match[1].toLowerCase() : '';
}

const millis = (value) => {
  if (value === null || value === undefined || value === '') return NaN;
  const n = Number(value);
  if (Number.isFinite(n)) return n < 1e12 ? n * 1000 : n;
  return Date.parse(String(value));
};

/** Crypto.com Exchange v1 public ticker → { price, sourceTime } (null if missing, invalid or older than 10 min). */
export function parseCryptoComTicker(json, instrument, now = Date.now()) {
  const rows = json?.result?.data;
  if (!Array.isArray(rows)) return null;
  const row = rows.find((item) => String(item?.i || '') === instrument);
  if (!row) return null;
  const price = Number(row.a);
  if (!Number.isFinite(price) || price <= 0) return null;
  const at = millis(row.t);
  if (Number.isFinite(at) && (now - at > 10 * 60_000 || at - now > 2 * 60_000)) return null;
  return { price, sourceTime: new Date(Number.isFinite(at) ? at : now).toISOString(), source: 'Crypto.com' };
}

/**
 * DASH amount for a USD total: rounded UP to 0.00001 DASH, plus `tag` duffs (1–999) so that no two open quotes
 * ask for the same amount. Always at least the plan price.
 */
export function dashQuoteAtomic(usd, price, tag) {
  const t = BigInt(tag);
  if (t < 1n || t >= DASH_TAG_STEP) throw new Error('invalid dash tag');
  const u = Number(usd);
  const p = Number(price);
  if (!Number.isFinite(u) || !Number.isFinite(p) || u <= 0 || p <= 0) throw new Error('invalid quote inputs');
  const steps = BigInt(Math.ceil((u / p) * 1e5));
  if (steps <= 0n) throw new Error('invalid quote amount');
  return steps * DASH_TAG_STEP + t;
}

/** Pick a 1–999 duff tag whose amount no open quote holds. `taken` is a Set of amount strings; '' if all are taken. */
export function pickDashTag(usd, price, taken, random = Math.random) {
  const start = 1 + Math.floor(random() * 999);
  for (let i = 0; i < 999; i++) {
    const tag = ((start - 1 + i) % 999) + 1;
    if (!taken.has(dashQuoteAtomic(usd, price, tag).toString())) return tag;
  }
  return 0;
}

/** A DASH payment link for DashPay and other Dash wallets (BIP21 style): dash:<address>?amount=<DASH>. */
export function dashPaymentUri(address, atomic) {
  return `dash:${address}?amount=${decimalUnits(atomic, 8, 8)}`;
}

/** "0.12345678" (DASH, as Insight prints vout values) → duffs as BigInt; null when it is not a plain amount. */
export function dashToDuffs(value) {
  const text = typeof value === 'number' ? value.toFixed(8) : String(value ?? '').trim();
  const match = /^(\d{1,12})(?:\.(\d{1,8}))?$/.exec(text);
  if (!match) return null;
  return BigInt(match[1]) * 100_000_000n + BigInt((match[2] || '').padEnd(8, '0'));
}

/** Kraken public ticker → { price } (fallback source for DASH). */
export function parseKrakenTicker(json, pair, now = Date.now()) {
  const row = json?.result?.[pair];
  const price = Number(row?.c?.[0]);
  if (!Array.isArray(json?.error) || json.error.length || !Number.isFinite(price) || price <= 0) return null;
  return { price, sourceTime: new Date(now).toISOString(), source: 'Kraken' };
}

/** Coinbase spot price → { price } (fallback source for SOL, first source for DASH). */
export function parseCoinbaseSpot(json, now = Date.now()) {
  const price = Number(json?.data?.amount);
  if (!Number.isFinite(price) || price <= 0) return null;
  return { price, sourceTime: new Date(now).toISOString(), source: 'Coinbase' };
}

function inWindow(txMillis, quote, now) {
  if (!Number.isFinite(txMillis)) return false;
  const from = Date.parse(quote.created_at) - EARLY_GRACE_MS;
  const to = Date.parse(quote.expires_at) + LATE_GRACE_MS;
  return txMillis >= from && txMillis <= to && txMillis <= now + 60_000;
}

/**
 * Read a Cronos transfer from JSON-RPC results (eth_getTransactionByHash, eth_getTransactionReceipt,
 * eth_getBlockByNumber). Returns { pending: true } until it is mined, { error } when it can never pay
 * a Gate Pass, or { payer, amount, quoteId, txMillis, hash } for a successful transfer to the vault.
 */
export function readCronosTransfer({ tx, receipt, block }, hash, receiver = PAY_CHAINS.cro.receiver) {
  if (!tx) return { pending: true };
  if (String(tx.hash || '').toLowerCase() !== hash) return { error: 'The transaction hash does not match.' };
  if (!tx.blockNumber || !receipt) return { pending: true };
  if (tx.chainId !== undefined && tx.chainId !== null && Number(tx.chainId) !== PAY_CHAINS.cro.chainId) {
    return { error: 'This transaction is not on Cronos mainnet.' };
  }
  if (String(receipt.status).toLowerCase() !== '0x1') return { error: 'This Cronos transaction failed on-chain.' };
  if (String(tx.to || '').toLowerCase() !== receiver) return { error: 'This transaction was not sent to the Monster Gate CRO vault.' };
  let amount = 0n;
  try { amount = BigInt(tx.value); } catch { amount = 0n; }
  if (amount <= 0n) return { error: 'This transaction did not send CRO.' };
  const quoteId = quoteIdFromMemo(hexUtf8(tx.input ?? tx.data));
  if (!quoteId) return { error: 'This transaction does not carry a Gate Pass payment reference.' };
  const txMillis = block?.timestamp ? Number(BigInt(block.timestamp)) * 1000 : NaN;
  if (!Number.isFinite(txMillis)) return { pending: true };
  return { payer: String(tx.from || '').toLowerCase(), amount, quoteId, txMillis, hash };
}

function solKey(entry) {
  return typeof entry === 'string' ? entry : String(entry?.pubkey ?? '');
}

/**
 * Read a Solana transfer from getTransaction (encoding jsonParsed). Sums the payer's system transfers to
 * the vault and reads the Gate Pass memo. Same result shapes as readCronosTransfer.
 */
export function readSolanaTransfer(result, signature, receiver = PAY_CHAINS.sol.receiver) {
  if (!result) return { pending: true };
  const sigs = result?.transaction?.signatures;
  if (!Array.isArray(sigs) || sigs[0] !== signature) return { error: 'The transaction signature does not match.' };
  if (result?.meta?.err) return { error: 'This Solana transaction failed on-chain.' };
  const message = result?.transaction?.message || {};
  const keys = Array.isArray(message.accountKeys) ? message.accountKeys : [];
  const payer = solKey(keys[0]);
  if (!SOL_ADDRESS.test(payer)) return { error: 'The Solana transaction has no fee payer.' };
  let amount = 0n;
  let memo = '';
  for (const ix of Array.isArray(message.instructions) ? message.instructions : []) {
    const program = String(ix?.programId ?? '');
    if (SOLANA_MEMO_PROGRAMS.includes(program) || ix?.program === 'spl-memo') {
      const text = typeof ix.parsed === 'string' ? ix.parsed : '';
      if (quoteIdFromMemo(text)) memo = text;
      continue;
    }
    if (ix?.program !== 'system' || program !== '11111111111111111111111111111111') continue;
    const type = String(ix?.parsed?.type || '');
    const info = ix?.parsed?.info || {};
    if (type !== 'transfer' || info.destination !== receiver || info.source !== payer) continue;
    try { amount += BigInt(String(info.lamports ?? 0)); } catch { /* ignore */ }
  }
  if (amount <= 0n) return { error: 'This transaction did not send SOL to the Monster Gate vault.' };
  const quoteId = quoteIdFromMemo(memo);
  if (!quoteId) return { error: 'This transaction does not carry a Gate Pass payment reference.' };
  const txMillis = Number(result.blockTime) * 1000;
  if (!Number.isFinite(txMillis) || txMillis <= 0) return { pending: true };
  return { payer, amount, quoteId, txMillis, hash: signature };
}

/**
 * Read a Dash transaction from the Insight API (insight.dash.org/insight-api/tx/<txid>, or one entry of
 * /txs?address=). Returns { pending: true } until it is InstantSend-locked or mined, { error } when it never pays
 * the vault, or { amounts, payer, txMillis, hash } where amounts are the duff values of each output to the vault.
 */
export function readDashTransfer(tx, txid, receiver = PAY_CHAINS.dash.receiver) {
  if (!tx) return { pending: true };
  if (String(tx.txid || '').toLowerCase() !== txid) return { error: 'The transaction id does not match.' };
  const amounts = [];
  for (const out of Array.isArray(tx.vout) ? tx.vout : []) {
    const to = out?.scriptPubKey?.addresses;
    if (!Array.isArray(to) || to.length !== 1 || to[0] !== receiver) continue;
    const duffs = dashToDuffs(out.value);
    if (duffs && duffs > 0n) amounts.push(duffs);
  }
  if (!amounts.length) return { error: 'This transaction did not send DASH to the Monster Gate vault.' };
  const settled = tx.txlock === true || Number(tx.confirmations) >= 1;
  if (!settled) return { pending: true };
  const txMillis = Number(tx.time || tx.blocktime) * 1000;
  if (!Number.isFinite(txMillis) || txMillis <= 0) return { pending: true };
  const payer = String(tx.vin?.[0]?.addr || '');
  return { amounts, payer: DASH_ADDRESS.test(payer) ? payer : '', txMillis, hash: txid };
}

/**
 * Blockchair's view of one Dash transaction: is it InstantSend-locked (or mined), and when was it first seen?
 * Insight's `txlock` misses today's InstantSend locks, so this is how a payment is accepted within seconds.
 * Returns null when the answer does not describe `txid`.
 */
export function readBlockchairDashLock(json, txid) {
  const entry = json?.data?.[txid];
  const tx = entry?.transaction;
  if (!tx || String(tx.hash || '').toLowerCase() !== txid) return null;
  const mined = Number(tx.block_id) >= 0;
  const seen = Date.parse(String(tx.time || '').replace(' ', 'T') + 'Z');
  return { locked: tx.is_instant_lock === true || mined, millis: Number.isFinite(seen) && seen > 0 ? seen : null };
}

/** Mark an Insight transaction as settled from a Blockchair lock (see readBlockchairDashLock). */
export function withDashLock(tx, lock) {
  if (!tx || !lock?.locked) return tx;
  return { ...tx, txlock: true, ...(lock.millis ? { time: Math.floor(lock.millis / 1000) } : {}) };
}

/** Does a Dash transfer pay this DASH quote? One output must send exactly the quoted amount inside the window. */
export function dashTransferPaysQuote(transfer, quote, now = Date.now()) {
  if (!transfer || transfer.error || transfer.pending) return { ok: false, reason: transfer?.error || 'pending' };
  if (!quote || quote.chain !== 'dash') return { ok: false, reason: 'This payment reference does not belong to your account.' };
  const want = toBig(quote.amount_atomic);
  if (want <= 0n || !transfer.amounts.some((a) => a === want)) {
    return { ok: false, reason: 'This transaction does not send the exact DASH amount of your quote.' };
  }
  if (!inWindow(transfer.txMillis, quote, now)) return { ok: false, reason: 'The payment was sent outside the quote window. Contact support with the transaction id.' };
  return { ok: true, amount: want };
}

/**
 * Does a transfer pay this quote? `quote` is a membership_quotes row (chain, payer_address,
 * amount_atomic, created_at, expires_at, used_at).
 */
export function transferPaysQuote(transfer, quote, now = Date.now()) {
  if (!transfer || transfer.error || transfer.pending) return { ok: false, reason: transfer?.error || 'pending' };
  if (!quote) return { ok: false, reason: 'This payment reference does not belong to your account.' };
  if (transfer.quoteId !== String(quote.id).toLowerCase()) return { ok: false, reason: 'This payment is for a different quote.' };
  if (quote.chain !== 'cro' && quote.chain !== 'sol') return { ok: false, reason: 'Wrong chain for this quote.' };
  if (transfer.payer !== quote.payer_address) return { ok: false, reason: 'The payment came from a different wallet than the one quoted.' };
  if (transfer.amount < toBig(quote.amount_atomic)) return { ok: false, reason: 'The payment is less than the quoted amount.' };
  if (!inWindow(transfer.txMillis, quote, now)) return { ok: false, reason: 'The payment was sent outside the quote window. Contact support with the transaction id.' };
  return { ok: true };
}
