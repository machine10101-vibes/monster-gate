/**
 * Airdrops: the guild master sends items straight into chosen characters' bags (the admin function's airdrop op,
 * and the Accounts page's airdrop panel, which previews with the same rules).
 *
 * An airdrop only ever adds. It lands even in a full bag: the bag holds more than its 40 slots until the hunter
 * makes room, and the game never takes anything back for being over (src/systems/progress.js fitsBag only refuses
 * a change that would use more slots than are in use already). The bag's size never changes: nothing here touches
 * it, so once the hunter has put things away the bag is back to its usual 40.
 *
 * Like an edit (adminEdit.js), the airdrop is written to the account save with a fresh savedAt after the player's
 * seat is given up, so a device still playing cannot save over it. The World 1 record is raised by the same
 * amounts (it is a floor the game folds in, and what the Exchange can draw on), never lowered.
 *
 * This file is shared by the edge function and the browser, so it must not import game data.
 */
import { EDIT_LIMITS } from './adminEdit.js';

export const AIRDROP_LIMITS = { items: 20, accounts: 50, chars: 200 };
const KINDS = new Set(['gear', 'goods', 'materials']);
const ID_RE = /^[A-Za-z0-9_]{1,48}$/;
const CHAR_ID_RE = /^[A-Za-z0-9_-]{1,32}$/;
const USER_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** The items as they will be sent: [{ kind, id, n }], same kind and id merged, or null when none is usable. */
export function sanitizeAirdropItems(raw) {
  if (!Array.isArray(raw)) return null;
  const byKey = new Map();
  for (const it of raw.slice(0, AIRDROP_LIMITS.items * 4)) {
    if (!isObj(it) || !KINDS.has(it.kind) || !ID_RE.test(String(it.id || ''))) continue;
    const n = it.kind === 'gear' ? 1 : Math.floor(Number(it.n));
    if (!Number.isFinite(n) || n < 1) continue;
    const key = `${it.kind}:${it.id}`;
    const prev = byKey.get(key);
    if (prev) prev.n = it.kind === 'gear' ? 1 : Math.min(EDIT_LIMITS.stack, prev.n + n);
    else if (byKey.size < AIRDROP_LIMITS.items) byKey.set(key, { kind: it.kind, id: String(it.id), n: Math.min(EDIT_LIMITS.stack, n) });
  }
  return byKey.size ? [...byKey.values()] : null;
}

/** Who gets it: [{ userId, charIds }], or null. Duplicate accounts and characters are merged. */
export function sanitizeAirdropTargets(raw) {
  if (!Array.isArray(raw)) return null;
  const byUser = new Map();
  let chars = 0;
  for (const t of raw.slice(0, AIRDROP_LIMITS.accounts * 2)) {
    const raw = String(isObj(t) ? t.userId || '' : '').trim();
    const userId = (raw.startsWith('acct:') ? raw.slice(5) : raw).toLowerCase();
    if (!USER_ID_RE.test(userId) || !Array.isArray(t.charIds)) continue;
    if (!byUser.has(userId) && byUser.size >= AIRDROP_LIMITS.accounts) continue;
    const set = byUser.get(userId) || new Set();
    for (const c of t.charIds.slice(0, 16)) {
      if (chars >= AIRDROP_LIMITS.chars) break;
      if (CHAR_ID_RE.test(String(c || '')) && !set.has(String(c))) { set.add(String(c)); chars++; }
    }
    if (set.size) byUser.set(userId, set);
  }
  return byUser.size ? [...byUser].map(([userId, set]) => ({ userId, charIds: [...set] })) : null;
}

/**
 * One character's hunt with the items added: { hunt, given, skipped }. Counts add to what is there (up to the
 * stack limit); gear the hunter already owns is skipped (a hunter owns one of each piece), as is gear in the
 * storage box. The hunt passed in is not changed.
 */
export function applyAirdrop(hunt, items, savedAt) {
  const h = { ...(isObj(hunt) ? hunt : {}) };
  const given = [];
  const skipped = [];
  const crafted = { ...(isObj(h.crafted) ? h.crafted : {}) };
  const counts = { goods: { ...(isObj(h.goods) ? h.goods : {}) }, materials: { ...(isObj(h.materials) ? h.materials : {}) } };
  for (const it of items) {
    if (it.kind === 'gear') {
      if (crafted[it.id]) { skipped.push({ ...it, why: 'owned' }); continue; }
      crafted[it.id] = true;
      // Gear given back after being put in the box would be counted as stored, not carried: make it carried.
      if (Array.isArray(h.storage) && h.storage.some((s) => s && s.k === 'gear' && s.id === it.id)) {
        h.storage = h.storage.map((s) => (s && s.k === 'gear' && s.id === it.id ? null : s));
      }
      given.push({ ...it });
      continue;
    }
    const pool = counts[it.kind];
    const had = Math.max(0, Math.floor(Number(pool[it.id]) || 0));
    const next = Math.min(EDIT_LIMITS.stack, had + it.n);
    if (next <= had) { skipped.push({ ...it, why: 'full' }); continue; }
    pool[it.id] = next;
    given.push({ ...it, n: next - had });
  }
  h.crafted = crafted;
  h.goods = counts.goods;
  h.materials = counts.materials;
  if (given.length) h.savedAt = savedAt;
  return { hunt: h, given, skipped };
}

/**
 * The whole account save with the items added to each named character: { progress, results }, where each result
 * is { charId, name, given, skipped } and a character not on the roster has { charId, missing: true }.
 * `now` is the server clock; the new stamp sits ahead of anything stored, as an edit's does.
 */
export function applyAccountAirdrop(progress, charIds, items, now) {
  const chars = progress?.roster?.chars;
  if (!Array.isArray(chars)) return null;
  const savedAt = Math.max(Number(now) || 0, Number(progress.savedAt) || 0,
    ...chars.map((c) => Number(c?.hunt?.savedAt) || 0)) + 15_000;
  const nextChars = chars.slice();
  const results = [];
  for (const charId of charIds) {
    const index = chars.findIndex((c) => c && c.id === charId);
    if (index < 0) { results.push({ charId, missing: true, given: [], skipped: [] }); continue; }
    const done = applyAirdrop(nextChars[index].hunt, items, savedAt);
    nextChars[index] = { ...nextChars[index], hunt: done.hunt };
    results.push({ charId, name: String(chars[index].name || ''), given: done.given, skipped: done.skipped });
  }
  const any = results.some((r) => r.given.length);
  return {
    progress: any ? { ...progress, savedAt, roster: { ...progress.roster, chars: nextChars } } : progress,
    results,
    changed: any,
  };
}

/** The World 1 record's state raised by what was given (never lowered): { state, changed }. */
export function raiseWorldState(state, given) {
  const s = { ...(isObj(state) ? state : {}) };
  let changed = false;
  for (const it of given) {
    if (it.kind === 'gear') {
      const c = { ...(isObj(s.crafted) ? s.crafted : {}) };
      if (!c[it.id]) { c[it.id] = true; s.crafted = c; changed = true; }
      continue;
    }
    const pool = { ...(isObj(s[it.kind]) ? s[it.kind] : {}) };
    pool[it.id] = Math.min(EDIT_LIMITS.stack, Math.max(0, Math.floor(Number(pool[it.id]) || 0)) + it.n);
    s[it.kind] = pool;
    changed = true;
  }
  return { state: s, changed };
}

/** Plain words for what a character got, for the panel's result and the record. */
export function describeAirdrop(list, nameOf = (kind, id) => id) {
  return list.map((it) => (it.kind === 'gear' ? nameOf(it.kind, it.id) : `${it.n} × ${nameOf(it.kind, it.id)}`));
}
