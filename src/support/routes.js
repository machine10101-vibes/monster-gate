/**
 * GitHub Pages serves support-admin/index.html at /support-admin/.
 * A request without the trailing slash can land on the SPA; send it to the desk.
 */

export function isSupportAdminPath(pathname = '') {
  return /\/support-admin\/?$/.test(String(pathname || ''));
}

export function dedicatedSupportAdminHref(loc = typeof location !== 'undefined' ? location : null) {
  const path = String(loc?.pathname || '/support-admin');
  const withSlash = path.endsWith('/') ? path : `${path}/`;
  return `${withSlash}${loc?.search || ''}${loc?.hash || ''}`;
}

export function shouldRedirectBareSupportAdminPath(
  loc = typeof location !== 'undefined' ? location : null,
  doc = typeof document !== 'undefined' ? document : null,
) {
  if (!loc || !isSupportAdminPath(loc.pathname)) return false;
  if (doc?.getElementById?.('support-admin-root')) return false;
  return !String(loc.pathname).endsWith('/');
}
