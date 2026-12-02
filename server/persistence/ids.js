import { createHash } from 'node:crypto';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUserId(value) {
  return UUID_RE.test(String(value || '').trim());
}

export function requireUserId(userId) {
  const id = String(userId || '').trim();
  if (!UUID_RE.test(id)) {
    const err = new Error('userId must be an auth.users UUID.');
    err.code = 'invalid';
    throw err;
  }
  return id.toLowerCase();
}

/** A character's name as compared between records: trimmed and lower-cased. */
export function characterKey(name) {
  return String(name || '').trim().toLowerCase();
}

/**
 * The id World 1 saves a character's record under. An account's first character keeps the account's own id (so
 * every record made before characters were split stays where it is); every other character of the same account
 * gets its own id, derived from the account and the character's name, so the same character always finds the
 * same record. Same shape as a UUID, and never the account's own id.
 */
export function characterRecordId(accountId, name, primaryName) {
  const account = requireUserId(accountId);
  if (!primaryName || characterKey(name) === characterKey(primaryName)) return account;
  const h = createHash('sha1').update(`monster-gate:character:${account}:${characterKey(name)}`).digest();
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString('hex');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`;
}
