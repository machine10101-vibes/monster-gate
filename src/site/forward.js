/**
 * Root deep links that belong to the game (auth hashes, debug, world pick)
 * must move to /play/ with query + hash intact. Referral ?ref= stays on /
 * so the landing page can stamp the existing mg-referral-code key.
 */

export const GAME_QUERY_KEYS = [
  'code',
  'signin',
  'world',
  'debug',
  'photo',
  'mockwake',
  'mocksocial',
  'mmo',
  'reset',
  'token',
  'error',
  'error_code',
  'error_description',
  'mgb',
];

export const GAME_HASH_RE = /access_token|refresh_token|provider_token|type=recovery|type=signup|type=magiclink|type=invite|type=email|mgimport=/;

export function isSiteRootPath(pathname) {
  const path = String(pathname || '/');
  return path === '/' || path === '' || path === '/index.html';
}

export function shouldForwardRootToPlay(loc = typeof location !== 'undefined' ? location : null) {
  if (!loc || !isSiteRootPath(loc.pathname)) return false;
  const hash = String(loc.hash || '');
  if (GAME_HASH_RE.test(hash)) return true;
  const search = String(loc.search || '');
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  for (const key of params.keys()) {
    if (GAME_QUERY_KEYS.includes(key)) return true;
  }
  return false;
}

export function playHrefFromRoot(loc = typeof location !== 'undefined' ? location : null) {
  const search = loc?.search || '';
  const hash = loc?.hash || '';
  return `/play/${search}${hash}`;
}

export function forwardRootToPlay(loc = typeof location !== 'undefined' ? location : null) {
  if (!shouldForwardRootToPlay(loc)) return false;
  const href = playHrefFromRoot(loc);
  if (typeof loc.replace === 'function') loc.replace(href);
  else if (typeof loc.assign === 'function') loc.assign(href);
  return true;
}
