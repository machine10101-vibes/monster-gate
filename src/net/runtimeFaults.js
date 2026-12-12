/**
 * In-world error reports: uncaught errors and unhandled promise rejections after the page loads are
 * sent to the World 1 server log (POST /client-error), in the same small shape as load faults.
 * No analytics and no third-party service: message, a stack slice, the browser and the build only.
 * Each distinct message is sent once, and at most MAX_REPORTS per page, so a looping error cannot flood.
 */

export const MAX_REPORTS = 5;

/** Errors that come from the browser or extensions and say nothing about the game. */
const NOISE = [/ResizeObserver loop/i, /^Script error\.?$/i, /extension:\/\//i, /Non-Error promise rejection captured/i];

export function isNoise(message, source = '') {
  const m = String(message || '').trim();
  if (!m) return true;
  if (NOISE.some((re) => re.test(m))) return true;
  return /^(chrome|moz|safari(-web)?)-extension:/i.test(String(source || ''));
}

/** The JSON body for one report, with the same caps as load faults (300 / 2500 characters). */
export function faultBody(err, { kind = 'runtime', ua = '', build = '', where = '' } = {}) {
  const message = String(err?.message || err || 'unknown error').slice(0, 300);
  const stack = String(err?.stack || where || '').slice(0, 2500);
  return JSON.stringify({ kind, message, stack, ua: String(ua).slice(0, 300), build: String(build).slice(0, 200) });
}

/**
 * Listen for uncaught errors on `win` and send each through `send(body)`. `endpoint()` returns the
 * /client-error URL or '' (no World 1 configured: nothing is sent). Returns an uninstall function.
 */
export function installRuntimeFaults({
  win = typeof window !== 'undefined' ? window : null,
  endpoint = () => '',
  send = null,
  build = () => '',
} = {}) {
  if (!win?.addEventListener) return () => {};
  const sent = new Set();
  const post =
    send ||
    ((url, body) => {
      try {
        win.fetch?.(url, { method: 'POST', body, mode: 'cors', keepalive: true })?.catch?.(() => {});
      } catch {
        /* reporting must never break the page */
      }
    });
  const report = (err, kind, source) => {
    try {
      const message = String(err?.message || err || '');
      if (isNoise(message, source)) return;
      if (sent.size >= MAX_REPORTS || sent.has(message)) return;
      const url = endpoint();
      if (!url) return;
      sent.add(message);
      const where = source ? `at ${source}` : '';
      post(url, faultBody(err, { kind, ua: win.navigator?.userAgent || '', build: build(), where }));
    } catch {
      /* reporting must never break the page */
    }
  };
  const onError = (e) => {
    const where = e?.filename ? `${e.filename}:${e.lineno || 0}:${e.colno || 0}` : '';
    report(e?.error || e?.message, 'runtime', where);
  };
  const onRejection = (e) => report(e?.reason, 'rejection', '');
  win.addEventListener('error', onError);
  win.addEventListener('unhandledrejection', onRejection);
  return () => {
    win.removeEventListener?.('error', onError);
    win.removeEventListener?.('unhandledrejection', onRejection);
  };
}
