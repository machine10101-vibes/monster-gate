/**
 * Character creation copy.
 *
 * Do not scatter hunter-name sentences through the UI; swap values here.
 *
 * slot_limit, name_taken and name_invalid are MG Social's draft pending
 * Brandon's approval. Inline rule strings stay [placeholder] until Social
 * writes those too.
 */
export const CHARACTER_CREATE_COPY_DRAFT = true;
export const CHARACTER_CREATE_COPY_SOURCE = "MG Social (draft, pending Brandon's approval)";

export const HUNTER_NAME_MIN = 2;
export const HUNTER_NAME_MAX = 14;
export const HUNTER_NAME_RE = /^[A-Za-z][A-Za-z' -]*$/;
export const RESERVED_HUNTER_NAMES = ['admin', 'support', 'gm', 'moderator'];

export const CHARACTER_CREATE_COPY = {
  tooShort: '[placeholder] Names need at least 2 letters.',
  tooLong: '[placeholder] Names can be 14 characters at most.',
  charset: '[placeholder] Use letters, spaces, hyphens and apostrophes only.',
  reserved: '[placeholder] That name is reserved.',
  duplicate: '[placeholder] You already have a character with that name.',
  needClass: '[placeholder] Choose a class before creating your character.',
  slotLimitLocal: '[placeholder] Every character slot on this account is in use.',
  // MG Social draft pending Brandon's approval.
  slot_limit: 'All your character slots are full. Buy an extra slot for $5, or delete a character to make room.',
  name_taken: "That name's already taken. Try another one.",
  name_invalid: 'Names need 2 to 14 letters. Spaces, apostrophes and hyphens are fine, and a few names are reserved.',
};

export function hunterNameIssue(raw) {
  const name = String(raw ?? '').replace(/\s+/g, ' ').trim();
  if (name.length < HUNTER_NAME_MIN) return 'tooShort';
  if (name.length > HUNTER_NAME_MAX) return 'tooLong';
  if (!HUNTER_NAME_RE.test(name)) return 'charset';
  if (RESERVED_HUNTER_NAMES.includes(name.toLowerCase())) return 'reserved';
  return '';
}

export function hunterNameMessage(raw, copy = CHARACTER_CREATE_COPY) {
  const issue = hunterNameIssue(raw);
  return issue ? copy[issue] : '';
}

export function characterCreateServerMessage(code, copy = CHARACTER_CREATE_COPY) {
  const key = String(code || '');
  if (key === 'slot_limit') return copy.slot_limit;
  if (key === 'name_taken') return copy.name_taken;
  if (key === 'name_invalid') return copy.name_invalid;
  return '';
}

/** Map membership name-check / name-reserve `{ reason }` onto the RPC error codes. */
export function nameServiceErrorCode(result) {
  if (!result || result.available) return '';
  if (result.reason === 'taken') return 'name_taken';
  if (result.reason === 'invalid') return 'name_invalid';
  if (result.reason === 'slot_limit' || result.error === 'slot_limit') return 'slot_limit';
  return 'name_taken';
}

export function nameServiceErrorMessage(result, copy = CHARACTER_CREATE_COPY) {
  const code = nameServiceErrorCode(result);
  return characterCreateServerMessage(code, copy) || String(result?.error || copy.name_taken);
}
