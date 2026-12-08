/**
 * Shared Help & Support constants and input sanitizers.
 * The SQL functions are authoritative; this copy is for the edge function and tests.
 */

export const CATEGORIES = Object.freeze([
  'bug', 'account', 'payment', 'gate_pass', 'report_player', 'feedback', 'other',
]);
export const STATUSES = Object.freeze(['open', 'pending_player', 'resolved', 'closed']);
export const PRIORITIES = Object.freeze(['low', 'normal', 'high', 'urgent']);
export const SOURCES = Object.freeze(['app', 'player_report', 'chat_report']);
export const REPORT_SOURCES = Object.freeze(['player_report', 'chat_report']);

export const SUBJECT_MIN = 1;
export const SUBJECT_MAX = 120;
export const BODY_MIN = 1;
export const BODY_MAX = 4000;
export const CLIENT_INFO_MAX_BYTES = 16384;
export const CHAT_LINES_MAX = 20;
export const CHAT_LINE_MAX_CHARS = 300;
export const TICKETS_PER_DAY = 5;
export const OPEN_TICKETS_MAX = 3;
export const MESSAGES_PER_HOUR = 30;
export const LIST_LIMIT_DEFAULT = 50;
export const LIST_LIMIT_MAX = 100;

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const CHAT_LINE_KEYS = ['chat-lines', 'chat_lines', 'chatLines'];

export function trimText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function utf8Bytes(text) {
  return new TextEncoder().encode(String(text || '')).length;
}

export function isUuid(value) {
  return typeof value === 'string' && UUID_RE.test(value);
}

function clipLine(value) {
  return String(value ?? '').trim().slice(0, CHAT_LINE_MAX_CHARS);
}

/** Pull a chat-lines array from any of the accepted keys. */
export function chatLinesFrom(context) {
  if (!context || typeof context !== 'object' || Array.isArray(context)) return null;
  for (const key of CHAT_LINE_KEYS) {
    if (Object.prototype.hasOwnProperty.call(context, key)) return context[key];
  }
  return null;
}

/**
 * Truncate chat-lines (at most 20 × 300 chars) and reject payloads over 16 KB.
 * Returns a plain object, or null when the payload is still too large.
 */
export function sanitizeContext(raw) {
  if (raw == null) return {};
  if (typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = { ...raw };
  const lines = chatLinesFrom(out);
  for (const key of CHAT_LINE_KEYS) delete out[key];
  if (Array.isArray(lines)) {
    out['chat-lines'] = lines.slice(0, CHAT_LINES_MAX).map(clipLine);
  }
  if (utf8Bytes(JSON.stringify(out)) > CLIENT_INFO_MAX_BYTES) return null;
  return out;
}

function clipField(raw, key, alt) {
  const value = raw[key] ?? (alt ? raw[alt] : undefined);
  if (typeof value !== 'string') return undefined;
  const text = value.trim().slice(0, 200);
  return text || undefined;
}

/** App tickets only keep a small, known client_info shape, then the 16 KB cap. */
export function pickClientInfo(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const info = {};
  const version = clipField(src, 'version');
  const browser = clipField(src, 'browser');
  const device = clipField(src, 'device');
  const characterId = clipField(src, 'characterId', 'character_id');
  const characterName = clipField(src, 'characterName', 'character_name');
  const world = clipField(src, 'world');
  if (version) info.version = version;
  if (browser) info.browser = browser;
  if (device) info.device = device;
  if (characterId) info.characterId = characterId;
  if (characterName) info.characterName = characterName;
  if (world) info.world = world;
  return sanitizeContext(info);
}

export function validCategory(value) {
  return CATEGORIES.includes(value);
}

export function validStatus(value) {
  return STATUSES.includes(value);
}

export function validPriority(value) {
  return PRIORITIES.includes(value);
}

export function validSource(value) {
  return SOURCES.includes(value);
}

export function validReportSource(value) {
  return REPORT_SOURCES.includes(value);
}

export function validSubject(value) {
  const text = trimText(value);
  return text.length >= SUBJECT_MIN && text.length <= SUBJECT_MAX;
}

export function validBody(value) {
  const text = trimText(value);
  return text.length >= BODY_MIN && text.length <= BODY_MAX;
}

export function clampLimit(value, fallback = LIST_LIMIT_DEFAULT) {
  const n = Number(value);
  if (!Number.isInteger(n)) return fallback;
  return Math.min(LIST_LIMIT_MAX, Math.max(1, n));
}

export function clampOffset(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) return 0;
  return Math.min(100000, n);
}
