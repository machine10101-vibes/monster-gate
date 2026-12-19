import { tradeable, tradeInfo } from './market.js';

/**
 * Hunter-to-hunter trading: the rules shared by the World 1 server (which enforces them) and the trade window
 * (which explains them). An offer is gold plus up to MAX_ROWS rows of goods, monster parts and gear that both
 * the trading hunter's game and World 1's own record agree they hold.
 */

export const TRADE = {
  /** Hunters must stand this close to open a trade, and stay within `stay`. */
  reach: 14,
  stay: 24,
  requestMs: 30_000,
  maxRows: 16,
  // No ceiling on a purse, so none on what a trade may hand over either.
  maxGold: Number.MAX_SAFE_INTEGER,
  maxQty: 99_999,
};

const ID_RE = /^[a-z0-9_]{1,48}$/;
const int = (v, lo, hi) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo;
};

/** An empty offer. */
export const emptyOffer = () => ({ gold: 0, items: [] });

/**
 * Cleans an offer from the wire: known tradeable items only, merged duplicates, sane quantities. Items are
 * { kind: 'good' | 'material' | 'stock' | 'gear', id, qty }. Never throws.
 */
export function cleanOffer(raw) {
  const out = emptyOffer();
  if (!raw || typeof raw !== 'object') return out;
  out.gold = int(raw.gold, 0, TRADE.maxGold);
  const seen = new Map();
  for (const row of Array.isArray(raw.items) ? raw.items.slice(0, TRADE.maxRows * 2) : []) {
    const kind = String(row?.kind || '');
    const id = String(row?.id || '');
    if (!['good', 'material', 'stock', 'gear'].includes(kind) || !ID_RE.test(id)) continue;
    const t = tradeable(kind, id);
    if (!t) continue;
    const key = `${kind}:${id}`;
    const cap = t.max || TRADE.maxQty;
    const qty = t.stack ? int(row.qty, 1, cap) : 1;
    const prev = seen.get(key);
    if (prev) prev.qty = Math.min(cap, t.stack ? prev.qty + qty : 1);
    else seen.set(key, { kind, id, qty });
  }
  out.items = [...seen.values()].slice(0, TRADE.maxRows);
  return out;
}

/** The offer in the shape the persistence layer takes: { gold, goods, materials, stock, gear }. */
export function offerForStore(offer) {
  const goods = {};
  const materials = {};
  const stock = {};
  const gear = [];
  for (const it of offer.items) {
    if (it.kind === 'good') goods[it.id] = it.qty;
    else if (it.kind === 'material') materials[it.id] = it.qty;
    else if (it.kind === 'stock') stock[it.id] = it.qty;
    else gear.push(it.id);
  }
  return { gold: offer.gold, goods, materials, stock, gear };
}

/** Why an offer cannot be made from a World 1 vault ({ gold, goods, materials, gear[] }), or null. */
export function offerProblem(offer, vault) {
  if ((offer.gold | 0) > (Number(vault?.gold) || 0)) return 'trade_gold';
  for (const it of offer.items) {
    if (it.kind === 'good' && (vault?.goods?.[it.id] || 0) < it.qty) return 'trade_not_owned';
    if (it.kind === 'material' && (vault?.materials?.[it.id] || 0) < it.qty) return 'trade_not_owned';
    if (it.kind === 'stock' && (vault?.stock?.[it.id] || 0) < it.qty) return 'trade_not_owned';
    if (it.kind === 'gear' && !vault?.gear?.includes(it.id)) return 'trade_not_owned';
  }
  return null;
}

/** A one-line summary of an offer, for the confirm screen and toasts. */
export function offerText(offer) {
  const parts = [];
  if (offer.gold) parts.push(`${offer.gold.toLocaleString('en-US')} gold`);
  for (const it of offer.items) {
    const t = tradeInfo(it.kind, it.id);
    parts.push(`${t?.name || it.id}${it.qty > 1 ? ' x' + it.qty : ''}`);
  }
  return parts.length ? parts.join(', ') : 'Nothing';
}

export const TRADE_ERRORS = {
  trade_dead: 'You cannot trade while defeated.',
  trade_far: 'Move closer to that hunter to trade.',
  trade_busy: 'That hunter is already trading or in a match.',
  trade_self: 'You cannot trade with yourself.',
  trade_offline: 'Trading needs the online world and a signed-in hunter.',
  trade_gone: 'That hunter is no longer around.',
  trade_gold: 'You do not hold that much World 1 gold.',
  trade_not_owned: 'World 1 does not hold that many. Items earned in solo play stay in your own save.',
  trade_declined: 'The trade was declined.',
  trade_expired: 'The trade request timed out.',
  trade_left: 'The other hunter left the trade.',
  trade_away: 'You moved too far apart.',
  trade_full: 'That would overfill a hunter\'s gold or a stack. Nothing changed.',
  trade_have_gear: 'A hunter already owns a piece you offered them. Nothing changed.',
  trade_room: 'The other hunter does not have room for all of that.',
  trade_failed: 'The trade could not finish. Nothing changed.',
  trade_rate: 'Slow down a little.',
};

export const tradeMessage = (code) => TRADE_ERRORS[code] || TRADE_ERRORS.trade_failed;
