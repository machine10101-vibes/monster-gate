/**
 * World 1 hunter names: every character in World 1 has its own name (case-insensitive). Shared by the membership
 * edge function (live name check during character creation) and the tests. Matches server/persistence/names.js
 * and server/persistence/ids.js.
 */
export const HUNTER_NAME_MIN = 2;
export const HUNTER_NAME_MAX = 14;
export const RESERVED_HUNTER_NAMES = ['admin', 'support', 'gm', 'moderator'];
const NAME_RE = /^[A-Za-z][A-Za-z' -]*$/;

export function cleanHunterName(raw) {
  return String(raw ?? '').replace(/\s+/g, ' ').trim();
}

export function hunterNameProblem(raw) {
  const name = cleanHunterName(raw);
  if (name.length < HUNTER_NAME_MIN) return 'Names need at least 2 letters.';
  if (name.length > HUNTER_NAME_MAX) return 'Names can be 14 characters at most.';
  if (!NAME_RE.test(name)) return 'Use letters, spaces, hyphens and apostrophes only.';
  if (RESERVED_HUNTER_NAMES.includes(name.toLowerCase())) return 'That name is reserved.';
  return '';
}

/**
 * The World 1 record ids an account's character with this name can be saved under: the account's own id (its
 * first character) and the id derived from the account and the name (every other character). Same derivation as
 * characterRecordId in server/persistence/ids.js, using Web Crypto so it runs in Deno and Node.
 */
export async function ownedCharacterIds(accountId, name) {
  const account = String(accountId || '').trim().toLowerCase();
  const key = cleanHunterName(name).toLowerCase();
  const bytes = new TextEncoder().encode(`monster-gate:character:${account}:${key}`);
  const h = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-1', bytes));
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = Array.from(h.subarray(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
  return [account, `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`];
}
