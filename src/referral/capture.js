/**
 * Referral links: monstergate.online/?ref=ABCD2345
 *
 * On page load the code is kept on this device (30 days) and removed from the address bar. The first time
 * the player opens the Gate Pass with a signed-in account, the code is sent to the server, which attaches
 * the account to the referrer (once, and only before its first paid Gate Pass).
 */
const KEY = 'mg-referral-code';
const KEEP_MS = 30 * 86_400_000;
const CODE = /^[A-Z0-9]{4,16}$/; // random 8-character codes and custom ones (4–16 letters and digits)

export function normalizeCode(value) {
  const text = String(value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return CODE.test(text) ? text : '';
}

export function captureReferralFromUrl(loc = typeof location !== 'undefined' ? location : null) {
  try {
    if (!loc) return '';
    const params = new URLSearchParams(loc.search || '');
    const code = normalizeCode(params.get('ref'));
    if (!params.has('ref')) return '';
    if (code) localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }));
    params.delete('ref');
    const rest = params.toString();
    if (typeof history !== 'undefined' && history.replaceState) {
      history.replaceState(history.state, '', `${loc.pathname}${rest ? `?${rest}` : ''}${loc.hash || ''}`);
    }
    return code;
  } catch {
    return '';
  }
}

export function pendingReferralCode(now = Date.now()) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!saved || !(now - Number(saved.at) < KEEP_MS)) return '';
    return normalizeCode(saved.code);
  } catch {
    return '';
  }
}

export function clearPendingReferral() {
  try { localStorage.removeItem(KEY); } catch { /* private mode */ }
}

/** The share link for a code, on this site (keeps a GitHub Pages base path). */
export function referralLink(code, loc = typeof location !== 'undefined' ? location : null) {
  const base = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || '/';
  const origin = loc?.origin && /^https?:/.test(loc.origin) ? loc.origin : 'https://monstergate.online';
  return `${origin}${base.endsWith('/') ? base : `${base}/`}?ref=${encodeURIComponent(code)}`;
}
