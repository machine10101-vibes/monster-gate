/** Character names match the client roster rules in src/systems/roster.js. */

import { nameInvalid } from './errors.js';

export const NAME_MIN = 2;
export const NAME_MAX = 14;
export const NAME_RE = /^[A-Za-z][A-Za-z' -]*$/;
export const RESERVED_HUNTER_NAMES = ['admin', 'support', 'gm', 'moderator'];

export function cleanName(raw) {
  return String(raw ?? '').replace(/\s+/g, ' ').trim();
}

export function nameProblem(raw) {
  const name = cleanName(raw);
  if (name.length < NAME_MIN) return 'Names need at least 2 letters.';
  if (name.length > NAME_MAX) return 'Names can be 14 characters at most.';
  if (!NAME_RE.test(name)) return 'Use letters, spaces, hyphens and apostrophes only.';
  if (RESERVED_HUNTER_NAMES.includes(name.toLowerCase())) return 'That name is reserved.';
  return '';
}

export function requireName(raw) {
  const name = cleanName(raw).slice(0, NAME_MAX);
  const problem = nameProblem(name);
  if (problem) throw nameInvalid(problem);
  return name;
}
