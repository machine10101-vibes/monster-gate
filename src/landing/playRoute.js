/**
 * Landing Play and old /play links. Opens the existing sign-in screen.
 * Does not change auth, Gate Pass, or World 1.
 */

export const LANDING_SIGNIN_HREF = '/?signin=1';

export function isPlayPath(pathname = '') {
  return /(?:^|\/)play\/?$/.test(String(pathname || ''));
}

export function playFallbackTarget(pathname = '') {
  return isPlayPath(pathname) ? LANDING_SIGNIN_HREF : '/';
}

/** True when this boot should open the existing sign-in panel. */
export function shouldOpenSignInOnBoot(loc = typeof location !== 'undefined' ? location : null) {
  if (!loc) return false;
  const q = new URLSearchParams(String(loc.search || '').replace(/^\?/, ''));
  if (q.get('signin') === '1' || q.get('sign-in') === '1') return true;
  const hash = String(loc.hash || '');
  if (hash === '#signin' || hash === '#sign-in') return true;
  return isPlayPath(loc.pathname);
}

/** Drop /play, ?signin=1, and #signin after the panel is open. */
export function consumeLandingSignIn(
  loc = typeof location !== 'undefined' ? location : null,
  hist = typeof history !== 'undefined' ? history : null,
) {
  if (!loc || typeof hist?.replaceState !== 'function') return '';
  try {
    const next = new URL(loc.href || `${loc.pathname || '/'}${loc.search || ''}${loc.hash || ''}`, 'https://monstergate.online/');
    next.searchParams.delete('signin');
    next.searchParams.delete('sign-in');
    if (next.hash === '#signin' || next.hash === '#sign-in') next.hash = '';
    if (isPlayPath(next.pathname)) next.pathname = '/';
    const search = next.searchParams.toString();
    const url = `${next.pathname}${search ? `?${search}` : ''}${next.hash}`;
    hist.replaceState(null, '', url);
    return url;
  } catch {
    return '';
  }
}
