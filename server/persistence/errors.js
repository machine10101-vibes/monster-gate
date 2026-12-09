/** Typed failures the world server can switch on. */

export const PersistErrorCodes = {
  INVALID: 'invalid',
  NOT_FOUND: 'not_found',
  CONFLICT: 'conflict',
  NAME_TAKEN: 'name_taken',
  SLOT_LIMIT: 'slot_limit',
  NAME_INVALID: 'name_invalid',
  ALREADY_IMPORTED: 'already_imported',
  UNAVAILABLE: 'unavailable',
  FRIEND_CAP: 'friend_cap',
  ALREADY_FRIENDS: 'already_friends',
  SELF: 'self',
};

export const NAME_TAKEN_MESSAGE = 'That hunter name is already taken.';
export const SLOT_LIMIT_MESSAGE = 'This account already holds as many hunters as it can.';
export const NAME_INVALID_MESSAGE = 'That hunter name is not allowed.';

const CREATE_PROTOCOL_CODES = new Set([
  PersistErrorCodes.NAME_TAKEN,
  PersistErrorCodes.SLOT_LIMIT,
  PersistErrorCodes.NAME_INVALID,
]);

export class PersistenceError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.name = 'PersistenceError';
    this.code = code;
    Object.assign(this, extra);
  }
}

export function invalid(message, extra) {
  return new PersistenceError(PersistErrorCodes.INVALID, message, extra);
}

export function notFound(userId) {
  return new PersistenceError(PersistErrorCodes.NOT_FOUND, 'No character for this account.', { userId });
}

export function conflict(character) {
  return new PersistenceError(PersistErrorCodes.CONFLICT, 'Character version conflict.', { character });
}

export function nameTaken(name) {
  return new PersistenceError(PersistErrorCodes.NAME_TAKEN, NAME_TAKEN_MESSAGE, { name });
}

export function slotLimit(extra) {
  return new PersistenceError(PersistErrorCodes.SLOT_LIMIT, SLOT_LIMIT_MESSAGE, extra);
}

export function nameInvalid(message, extra) {
  return new PersistenceError(PersistErrorCodes.NAME_INVALID, message || NAME_INVALID_MESSAGE, extra);
}

/**
 * Map a create/list failure onto the World 1 hello error frame
 * `{ type: 'error', code: 'slot_limit'|'name_taken'|'name_invalid', message }`.
 * Other persist failures stay `persist`.
 */
export function protocolCreateError(err) {
  const code = err?.code === PersistErrorCodes.INVALID && /name/i.test(err?.message || '')
    ? PersistErrorCodes.NAME_INVALID
    : err?.code;
  if (!CREATE_PROTOCOL_CODES.has(code)) return null;
  const fallback = code === PersistErrorCodes.SLOT_LIMIT
    ? SLOT_LIMIT_MESSAGE
    : code === PersistErrorCodes.NAME_TAKEN
      ? NAME_TAKEN_MESSAGE
      : NAME_INVALID_MESSAGE;
  return { code, message: err.message || fallback };
}

export function alreadyImported(character) {
  return new PersistenceError(PersistErrorCodes.ALREADY_IMPORTED, 'A local save was already imported for this account.', { character });
}

export function unavailable(message, extra) {
  return new PersistenceError(PersistErrorCodes.UNAVAILABLE, message, extra);
}

export function friendCap(userId, extra) {
  return new PersistenceError(PersistErrorCodes.FRIEND_CAP, 'Friends list is full (100).', { userId, ...extra });
}

export function alreadyFriends(userId, otherUserId) {
  return new PersistenceError(PersistErrorCodes.ALREADY_FRIENDS, 'Already friends.', { userId, otherUserId });
}

export function selfFriend() {
  return new PersistenceError(PersistErrorCodes.SELF, 'That hunter is you.');
}

export function hunterNotFound(query) {
  return new PersistenceError(PersistErrorCodes.NOT_FOUND, 'No hunter by that name.', { query });
}
