/**
 * The guild master's edits to one hunter (the admin function's hunter_edit op, and the ledger's editor).
 *
 * A hunter's save lives in two places that feed each other:
 *   - the account save (hunter_accounts.progress.roster.chars[].hunt), which the player's device merges with its own
 *     copy: per character, whichever side has the newer hunt.savedAt wins whole (XP keeps the higher of the two);
 *   - the World 1 record (characters.state), which the game folds into the hunt as "never less than this" for
 *     gold, XP, goods, materials and owned gear each time the hunter enters World 1.
 *
 * So an edit is written to the account save with a fresh savedAt, and the World 1 record is capped so it cannot
 * raise an edited number back up or hand back gear that was taken away. The player's seat is given up first, so a
 * device that is still playing cannot save over the edit.
 *
 * XP cannot be lowered for good from here: the player's own device keeps the higher number and brings it back.
 *
 * This file is shared by the edge function and the browser, so it must not import game data.
 */

// xp: the most XP a skill can hold (statBounds.js XP_CEILING), as the guild master may make levels take more than the built-in 14,989,596.
export const EDIT_LIMITS = { gold: 1_000_000, stack: 99_999, xp: 200_000_000, entries: 400 };
const ID_RE = /^[A-Za-z0-9_]{1,48}$/;
const SLOT_RE = /^[a-z]{2,12}$/;
const CHAR_ID_RE = /^[A-Za-z0-9_-]{1,32}$/;
/** Never taken away: every hunter's first tool. */
const KEPT_GEAR = new Set(['knife']);

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const int = (v, max) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : null;
};

function counts(raw, max) {
  if (!isObj(raw)) return null;
  const out = {};
  for (const [id, v] of Object.entries(raw).slice(0, EDIT_LIMITS.entries)) {
    const n = int(v, max);
    if (ID_RE.test(id) && n !== null) out[id] = n;
  }
  return Object.keys(out).length ? out : null;
}

/** The edit as it will be applied, or null when nothing in it is usable. Unknown keys are dropped. */
export function sanitizeHuntEdit(raw) {
  if (!isObj(raw)) return null;
  const out = {};
  if (raw.gold !== undefined) {
    const n = int(raw.gold, EDIT_LIMITS.gold);
    if (n !== null) out.gold = n;
  }
  for (const [key, max] of [['xp', EDIT_LIMITS.xp], ['goods', EDIT_LIMITS.stack], ['materials', EDIT_LIMITS.stack]]) {
    const c = counts(raw[key], max);
    if (c) out[key] = c;
  }
  if (isObj(raw.crafted)) {
    const c = {};
    for (const [id, v] of Object.entries(raw.crafted).slice(0, EDIT_LIMITS.entries)) {
      if (ID_RE.test(id) && typeof v === 'boolean' && !(v === false && KEPT_GEAR.has(id))) c[id] = v;
    }
    if (Object.keys(c).length) out.crafted = c;
  }
  if (raw.weapon === null || (typeof raw.weapon === 'string' && ID_RE.test(raw.weapon))) out.weapon = raw.weapon;
  if (isObj(raw.armor)) {
    const a = {};
    for (const [slot, v] of Object.entries(raw.armor).slice(0, 16)) {
      if (SLOT_RE.test(slot) && (v === null || (typeof v === 'string' && ID_RE.test(v)))) a[slot] = v;
    }
    if (Object.keys(a).length) out.armor = a;
  }
  return Object.keys(out).length ? out : null;
}

function setCounts(target, patch) {
  const next = { ...(isObj(target) ? target : {}) };
  for (const [id, n] of Object.entries(patch)) {
    if (n > 0) next[id] = n;
    else delete next[id];
  }
  return next;
}

/** One character's hunt with the (sanitized) edit applied. The hunt passed in is not changed. */
export function applyHuntEdit(hunt, edit, savedAt) {
  const h = { ...(isObj(hunt) ? hunt : {}) };
  if (edit.gold !== undefined) h.gold = edit.gold;
  if (edit.xp) h.xp = { ...(isObj(h.xp) ? h.xp : {}), ...edit.xp };
  if (edit.goods) h.goods = setCounts(h.goods, edit.goods);
  if (edit.materials) h.materials = setCounts(h.materials, edit.materials);
  let crafted = { ...(isObj(h.crafted) ? h.crafted : {}) };
  let armor = { ...(isObj(h.armor) ? h.armor : {}) };
  let weapon = h.weapon ?? null;
  if (edit.crafted) {
    const gone = new Set();
    for (const [id, owned] of Object.entries(edit.crafted)) {
      if (owned) crafted[id] = true;
      else { delete crafted[id]; gone.add(id); }
    }
    if (gone.size) {
      // Gear that is taken away comes off the hunter and out of the storage box too.
      if (gone.has(weapon)) weapon = null;
      for (const [slot, id] of Object.entries(armor)) if (gone.has(id)) delete armor[slot];
      if (Array.isArray(h.storage)) h.storage = h.storage.map((s) => (s && s.k === 'gear' && gone.has(s.id) ? null : s));
      if (isObj(h.quiverLoad) && gone.has(h.quiverLoad.id)) h.quiverLoad = null;
    }
  }
  // Only gear the hunter owns can be put on.
  if (edit.weapon !== undefined && (edit.weapon === null || crafted[edit.weapon])) weapon = edit.weapon;
  if (edit.armor) {
    for (const [slot, id] of Object.entries(edit.armor)) {
      if (id === null) delete armor[slot];
      else if (crafted[id]) armor[slot] = id;
    }
  }
  h.crafted = crafted;
  h.armor = armor;
  h.weapon = weapon;
  h.savedAt = savedAt;
  return h;
}

/**
 * The whole account save with one character edited: { progress, name, before, after }, or null when the
 * character is not on the roster. `now` is the server clock. The new stamp sits just ahead of both the clock
 * and anything already stored, so the edit is the newest copy of this character anywhere.
 */
export function applyAccountEdit(progress, charId, edit, now) {
  const chars = progress?.roster?.chars;
  if (!Array.isArray(chars) || !CHAR_ID_RE.test(String(charId || ''))) return null;
  const index = chars.findIndex((c) => c && c.id === charId);
  if (index < 0) return null;
  const before = isObj(chars[index].hunt) ? chars[index].hunt : {};
  const savedAt = Math.max(Number(now) || 0, Number(before.savedAt) || 0, Number(progress.savedAt) || 0) + 15_000;
  const after = applyHuntEdit(before, edit, savedAt);
  const nextChars = chars.slice();
  nextChars[index] = { ...chars[index], hunt: after };
  return {
    progress: { ...progress, savedAt, roster: { ...progress.roster, chars: nextChars } },
    name: String(chars[index].name || ''),
    before,
    after,
  };
}

/**
 * The World 1 record's state, capped so it cannot undo the edit: edited gold, XP, goods and materials are brought
 * down to the new number where the record holds more, and gear that was taken away is dropped from it.
 * Returns { state, changed }.
 */
export function capWorldState(state, edit) {
  const s = { ...(isObj(state) ? state : {}) };
  let changed = false;
  if (edit.gold !== undefined && Number(s.gold) > edit.gold) { s.gold = edit.gold; changed = true; }
  for (const key of ['xp', 'goods', 'materials']) {
    if (!edit[key] || !isObj(s[key])) continue;
    const next = { ...s[key] };
    for (const [id, n] of Object.entries(edit[key])) {
      if (Number(next[id]) > n) {
        if (n > 0) next[id] = n; else delete next[id];
        changed = true;
      }
    }
    s[key] = next;
  }
  if (edit.crafted && isObj(s.crafted)) {
    const next = { ...s.crafted };
    for (const [id, owned] of Object.entries(edit.crafted)) if (!owned && next[id]) { delete next[id]; changed = true; }
    s.crafted = next;
  }
  return { state: s, changed };
}

/** Plain lines saying what an edit changed, for the editor's confirmation and the record. */
export function describeHuntEdit(before, after) {
  const lines = [];
  const b = isObj(before) ? before : {}, a = isObj(after) ? after : {};
  if ((Number(b.gold) || 0) !== (Number(a.gold) || 0)) lines.push(`gold ${Number(b.gold) || 0} → ${Number(a.gold) || 0}`);
  for (const key of ['xp', 'goods', 'materials']) {
    const x = isObj(b[key]) ? b[key] : {}, y = isObj(a[key]) ? a[key] : {};
    for (const id of new Set([...Object.keys(x), ...Object.keys(y)])) {
      const from = Number(x[id]) || 0, to = Number(y[id]) || 0;
      if (from !== to) lines.push(`${key === 'xp' ? `${id} xp` : id} ${from} → ${to}`);
    }
  }
  const cb = isObj(b.crafted) ? b.crafted : {}, ca = isObj(a.crafted) ? a.crafted : {};
  for (const id of new Set([...Object.keys(cb), ...Object.keys(ca)])) {
    if (!!cb[id] !== !!ca[id]) lines.push(ca[id] ? `gave ${id}` : `took ${id}`);
  }
  if ((b.weapon ?? null) !== (a.weapon ?? null)) lines.push(`weapon ${b.weapon || 'none'} → ${a.weapon || 'none'}`);
  const ab = isObj(b.armor) ? b.armor : {}, aa = isObj(a.armor) ? a.armor : {};
  for (const slot of new Set([...Object.keys(ab), ...Object.keys(aa)])) {
    if ((ab[slot] || '') !== (aa[slot] || '')) lines.push(`${slot} ${ab[slot] || 'none'} → ${aa[slot] || 'none'}`);
  }
  return lines;
}

/** A character's name as World 1 compares it. */
export const characterKey = (name) => String(name || '').trim().toLowerCase();

/**
 * The id of a character's World 1 record (the same rule as server/persistence/ids.js): the account's first
 * character keeps the account's id, every other one gets an id derived from the account and its name.
 * `sha1` takes a string and resolves to the 20 digest bytes.
 */
export async function worldRecordId(accountId, name, primaryName, sha1) {
  const account = String(accountId || '').trim().toLowerCase();
  if (!primaryName || characterKey(name) === characterKey(primaryName)) return account;
  const h = Uint8Array.from(await sha1(`monster-gate:character:${account}:${characterKey(name)}`));
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = Array.from(h.subarray(0, 16), (v) => v.toString(16).padStart(2, '0')).join('');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`;
}
