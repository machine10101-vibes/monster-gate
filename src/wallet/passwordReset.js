/**
 * Password reset for email accounts (Supabase Auth).
 * The production redirect URL is a single constant matching the Auth allowlist:
 * GitHub Pages 301s /reset-password to /reset-password/ (the static page).
 * Hash tokens stay in the browser; query tokens are also accepted in case a
 * mailer or the 301 drops the fragment.
 */

import { gameHref } from '../admin/gate.js';
import { checkEmail, checkPassword, CLOUD_UNAVAILABLE } from './account.js';

export const PASSWORD_RESET_REDIRECT_URL = 'https://monstergate.online/reset-password';
export const PASSWORD_RESET_SENT = 'If an account exists for that email, a reset link is on its way.';
export const PASSWORD_UPDATED = 'Your password was updated. Sign in with your new password.';
export const RESET_LINK_INVALID = 'This reset link has expired or is not valid. Request a new one below.';
/** Query/hash keys GoTrue may leave on the reset URL. Strip after they are consumed. */
export const AUTH_CALLBACK_KEYS = [
  'access_token',
  'refresh_token',
  'expires_in',
  'expires_at',
  'token_type',
  'type',
  'token_hash',
  'token',
  'code',
  'error',
  'error_code',
  'error_description',
  'error_link',
];
/** Client-side pause after a send. The real per-address limit is Supabase Auth's email rate limit. */
export const PASSWORD_RESET_COOLDOWN_MS = 60_000;
export const PASSWORD_RESET_EMAIL_CAP = 3;
export const PASSWORD_RESET_EMAIL_WINDOW_MS = 60 * 60 * 1000;

const COOLDOWN_KEY = 'monster-gate-password-reset-cooldown';
const EMAIL_CAP_KEY = 'monster-gate-password-reset-emails';
const NOTICE_KEY = 'monster-gate-password-reset-notice';

function fail(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

function defaultStorage() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    /* private mode */
  }
  return null;
}

function sessionStore() {
  try {
    if (typeof sessionStorage !== 'undefined') return sessionStorage;
  } catch {
    /* private mode */
  }
  return null;
}

function readJson(storage, key, fallback) {
  if (!storage) return fallback;
  try {
    const raw = JSON.parse(storage.getItem(key) || 'null');
    return raw == null ? fallback : raw;
  } catch {
    return fallback;
  }
}

function writeJson(storage, key, value) {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota / private mode */
  }
}

export function passwordResetCooldownRemaining(now = Date.now(), storage = defaultStorage()) {
  const until = Number(readJson(storage, COOLDOWN_KEY, null)?.until) || 0;
  return Math.max(0, until - now);
}

function beginCooldown(storage, now) {
  writeJson(storage, COOLDOWN_KEY, { until: now + PASSWORD_RESET_COOLDOWN_MS });
}

function pruneAttempts(times, now) {
  return (Array.isArray(times) ? times : []).filter((t) => now - Number(t) < PASSWORD_RESET_EMAIL_WINDOW_MS);
}

export function passwordResetEmailCapReached(email, now = Date.now(), storage = defaultStorage()) {
  let normalized = '';
  try {
    normalized = checkEmail(email);
  } catch {
    return false;
  }
  const book = readJson(storage, EMAIL_CAP_KEY, {}) || {};
  const times = pruneAttempts(book[normalized], now);
  return times.length >= PASSWORD_RESET_EMAIL_CAP;
}

function recordEmailAttempt(storage, email, now) {
  const book = readJson(storage, EMAIL_CAP_KEY, {}) || {};
  const times = pruneAttempts(book[email], now);
  times.push(now);
  book[email] = times;
  writeJson(storage, EMAIL_CAP_KEY, book);
}

async function cloudConfig(loadConfig) {
  if (typeof loadConfig === 'function') return loadConfig();
  const { loadCloudConfig } = await import('./cloud.js');
  return loadCloudConfig();
}

/**
 * A small Auth client with the supabase.auth methods this flow needs.
 * The rest of the game talks to Auth over fetch; this keeps the same path
 * without pulling supabase-js into the hunt bundle.
 */
export function createSupabaseAuth(cfg, fetchFn = fetch) {
  let session = null;
  const listeners = new Set();

  function emit(event, next) {
    for (const cb of listeners) {
      try { cb(event, next); } catch { /* a listener must not break auth */ }
    }
  }

  function headers(token) {
    return {
      'content-type': 'application/json',
      apikey: cfg.key,
      authorization: `Bearer ${token || cfg.key}`,
    };
  }

  async function readError(res) {
    const json = await res.json().catch(() => ({}));
    const message = json.error_description || json.msg || json.error || json.message || `HTTP ${res.status}`;
    return { status: res.status, message: String(message), json };
  }

  const auth = {
    async resetPasswordForEmail(email, options = {}) {
      const redirectTo = options.redirectTo || PASSWORD_RESET_REDIRECT_URL;
      const url = new URL(`${cfg.url}/auth/v1/recover`);
      url.searchParams.set('redirect_to', redirectTo);
      try {
        const res = await fetchFn(url.toString(), {
          method: 'POST',
          headers: headers(),
          body: JSON.stringify({ email }),
        });
        if (!res.ok) return { data: null, error: await readError(res) };
        return { data: {}, error: null };
      } catch (err) {
        return { data: null, error: { message: err.message || 'network', network: true } };
      }
    },

    async setSession({ access_token, refresh_token } = {}) {
      if (!access_token) return { data: { session: null }, error: { message: 'Missing access token' } };
      try {
        const res = await fetchFn(`${cfg.url}/auth/v1/user`, {
          headers: headers(access_token),
        });
        if (!res.ok) {
          session = null;
          return { data: { session: null }, error: await readError(res) };
        }
        const user = await res.json();
        session = { access_token, refresh_token: refresh_token || '', user };
        emit('PASSWORD_RECOVERY', session);
        return { data: { session, user }, error: null };
      } catch (err) {
        session = null;
        return { data: { session: null }, error: { message: err.message || 'network', network: true } };
      }
    },

    async verifyOtp({ type, token_hash, token } = {}) {
      try {
        const body = { type };
        if (token_hash) body.token_hash = token_hash;
        if (token) body.token = token;
        const res = await fetchFn(`${cfg.url}/auth/v1/verify`, {
          method: 'POST',
          headers: headers(),
          body: JSON.stringify(body),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) return { data: { session: null }, error: { status: res.status, message: json.msg || json.error || 'Invalid link', json } };
        const access = json.access_token || json.session?.access_token;
        const refresh = json.refresh_token || json.session?.refresh_token || '';
        const user = json.user || json.session?.user || {};
        if (!access) return { data: { session: null }, error: { message: 'Invalid link' } };
        session = { access_token: access, refresh_token: refresh, user };
        emit('PASSWORD_RECOVERY', session);
        return { data: { session, user }, error: null };
      } catch (err) {
        return { data: { session: null }, error: { message: err.message || 'network', network: true } };
      }
    },

    async updateUser({ password } = {}) {
      if (!session?.access_token) return { data: null, error: { message: 'No recovery session' } };
      try {
        const res = await fetchFn(`${cfg.url}/auth/v1/user`, {
          method: 'PUT',
          headers: headers(session.access_token),
          body: JSON.stringify({ password }),
        });
        if (!res.ok) return { data: null, error: await readError(res) };
        const user = await res.json().catch(() => session.user);
        if (user) session = { ...session, user };
        return { data: { user }, error: null };
      } catch (err) {
        return { data: null, error: { message: err.message || 'network', network: true } };
      }
    },

    async signOut({ scope } = {}) {
      if (!session?.access_token) return { error: null };
      const query = scope && scope !== 'local' ? `?scope=${encodeURIComponent(scope)}` : '';
      try {
        await fetchFn(`${cfg.url}/auth/v1/logout${query}`, {
          method: 'POST',
          headers: headers(session.access_token),
        });
      } catch {
        /* best-effort: the new password is already saved */
      }
      if (scope !== 'others') session = null;
      return { error: null };
    },

    onAuthStateChange(cb) {
      listeners.add(cb);
      return { data: { subscription: { unsubscribe() { listeners.delete(cb); } } } };
    },

    async getSession() {
      return { data: { session }, error: null };
    },
  };

  return { auth, get session() { return session; } };
}

export async function getSupabaseAuth(opts = {}) {
  const cfg = await cloudConfig(opts.loadConfig);
  if (!cfg?.url || !cfg?.key) throw fail('unavailable', CLOUD_UNAVAILABLE);
  return createSupabaseAuth(cfg, opts.fetchFn || fetch);
}

/**
 * Parse the recovery callback GoTrue leaves on the reset page.
 * Implicit flow uses the hash; some mailers put the same keys on the query
 * (GitHub Pages 301 / clients that drop fragments). PKCE uses ?code=;
 * templates may use token_hash or token.
 */
export function parseAuthCallback(loc = typeof location !== 'undefined' ? location : { hash: '', search: '' }) {
  const hash = new URLSearchParams(String(loc.hash || '').replace(/^#/, ''));
  const query = new URLSearchParams(String(loc.search || '').replace(/^\?/, ''));
  const pick = (key) => hash.get(key) || query.get(key) || '';
  const error = pick('error');
  if (error) {
    const description = pick('error_description').replace(/\+/g, ' ');
    let decoded = description;
    try { decoded = decodeURIComponent(description); } catch { /* keep raw */ }
    return {
      kind: 'error',
      error,
      errorCode: pick('error_code'),
      errorDescription: decoded,
    };
  }
  const accessToken = pick('access_token');
  const refreshToken = pick('refresh_token');
  const type = pick('type');
  if (accessToken && (!type || type === 'recovery' || type === 'magiclink' || type === 'signup')) {
    return { kind: 'recovery', accessToken, refreshToken, type: type || 'recovery' };
  }
  const tokenHash = pick('token_hash');
  const token = pick('token');
  if (tokenHash && (type === 'recovery' || type === 'email' || !type)) {
    return { kind: 'otp', tokenHash, token: '', type: type || 'recovery' };
  }
  if (token && (type === 'recovery' || type === 'email')) {
    return { kind: 'otp', tokenHash: '', token, type };
  }
  const code = pick('code');
  if (code) return { kind: 'pkce', code };
  // A recovery link whose hash was stripped still carries type=recovery.
  if (type === 'recovery') {
    return {
      kind: 'error',
      error: 'access_denied',
      errorCode: 'otp_expired',
      errorDescription: 'Email link is invalid or has expired',
    };
  }
  return { kind: 'none' };
}

/** Path + leftover query after GoTrue keys are consumed. Keeps ?ref= and similar. */
export function stripAuthCallback(loc = { pathname: '/reset-password/', search: '', hash: '' }) {
  const path = String(loc.pathname || '/reset-password/');
  const query = new URLSearchParams(String(loc.search || '').replace(/^\?/, ''));
  for (const key of AUTH_CALLBACK_KEYS) query.delete(key);
  const search = query.toString();
  return `${path}${search ? `?${search}` : ''}`;
}

export async function establishRecoverySession(supabase, loc, { replaceHistory } = {}) {
  const parsed = parseAuthCallback(loc);
  const strip = () => {
    const clean = stripAuthCallback(loc);
    if (typeof replaceHistory === 'function') {
      replaceHistory(clean);
      return;
    }
    if (typeof history !== 'undefined' && loc && typeof loc.pathname === 'string') {
      try { history.replaceState(null, '', clean); } catch { /* ignore */ }
    }
  };

  if (parsed.kind === 'error') {
    strip();
    return { ok: false, expired: true, message: RESET_LINK_INVALID };
  }
  if (parsed.kind === 'recovery') {
    const { data, error } = await supabase.auth.setSession({
      access_token: parsed.accessToken,
      refresh_token: parsed.refreshToken,
    });
    if (error?.network) return { ok: false, expired: false, message: CLOUD_UNAVAILABLE };
    strip();
    if (error || !data?.session) return { ok: false, expired: true, message: RESET_LINK_INVALID };
    return { ok: true, session: data.session };
  }
  if (parsed.kind === 'otp') {
    const { data, error } = await supabase.auth.verifyOtp({
      type: parsed.type,
      token_hash: parsed.tokenHash,
      token: parsed.token,
    });
    if (error?.network) return { ok: false, expired: false, message: CLOUD_UNAVAILABLE };
    strip();
    if (error || !data?.session) return { ok: false, expired: true, message: RESET_LINK_INVALID };
    return { ok: true, session: data.session };
  }
  if (parsed.kind === 'pkce') {
    return { ok: false, expired: true, message: RESET_LINK_INVALID };
  }
  return { ok: false, expired: false, empty: true };
}

export async function requestPasswordReset(email, opts = {}) {
  const now = opts.now ?? Date.now();
  const storage = opts.storage === undefined ? defaultStorage() : opts.storage;
  const normalized = checkEmail(email);

  const remaining = passwordResetCooldownRemaining(now, storage);
  if (remaining > 0) {
    return { message: PASSWORD_RESET_SENT, cooldownMs: remaining, skipped: true };
  }
  if (passwordResetEmailCapReached(normalized, now, storage)) {
    beginCooldown(storage, now);
    return { message: PASSWORD_RESET_SENT, cooldownMs: PASSWORD_RESET_COOLDOWN_MS, skipped: true };
  }

  const cfg = await cloudConfig(opts.loadConfig);
  if (!cfg?.url || !cfg?.key) throw fail('unavailable', CLOUD_UNAVAILABLE);

  const supabase = createSupabaseAuth(cfg, opts.fetchFn || fetch);
  const { error } = await supabase.auth.resetPasswordForEmail(normalized, {
    redirectTo: PASSWORD_RESET_REDIRECT_URL,
  });
  if (error?.network) throw fail('unavailable', CLOUD_UNAVAILABLE);
  // Only pause after the account service answered. A downed link must be retryable.
  beginCooldown(storage, now);
  recordEmailAttempt(storage, normalized, now);
  // Success, unknown email, and rate limits all share one message.
  return { message: PASSWORD_RESET_SENT, cooldownMs: PASSWORD_RESET_COOLDOWN_MS, skipped: false };
}

export async function updateRecoveredPassword(password, confirm, opts = {}) {
  const secret = checkPassword(password);
  if (secret !== String(confirm ?? '')) throw fail('mismatch', 'Those passwords do not match.');
  const supabase = opts.supabase || await getSupabaseAuth(opts);
  const { data: current } = await supabase.auth.getSession();
  if (!current?.session?.access_token) throw fail('rejected', RESET_LINK_INVALID);
  const { error } = await supabase.auth.updateUser({ password: secret });
  if (error) {
    const msg = String(error.message || '').toLowerCase();
    if (msg.includes('weak') || msg.includes('password')) {
      throw fail('invalid', 'Use a password of at least 8 characters.');
    }
    if (error.status === 401 || error.status === 403 || msg.includes('expired') || msg.includes('invalid')) {
      throw fail('rejected', RESET_LINK_INVALID);
    }
    throw fail('unavailable', error.network ? CLOUD_UNAVAILABLE : 'The password could not be updated. Try again.');
  }
  await supabase.auth.signOut({ scope: 'others' });
  await supabase.auth.signOut({ scope: 'local' });
  return { message: PASSWORD_UPDATED };
}

export function markPasswordResetNotice(message = PASSWORD_UPDATED) {
  const store = sessionStore();
  if (!store) return;
  try { store.setItem(NOTICE_KEY, String(message || PASSWORD_UPDATED)); } catch { /* private mode */ }
}

export function consumePasswordResetNotice() {
  const store = sessionStore();
  if (!store) return '';
  try {
    const msg = store.getItem(NOTICE_KEY) || '';
    store.removeItem(NOTICE_KEY);
    return msg;
  } catch {
    return '';
  }
}

export function signInAfterResetHref() {
  return `${gameHref()}?reset=ok`;
}

/** True for /reset-password and /reset-password/. */
export function isResetPasswordPath(pathname = '') {
  return /\/reset-password\/?$/.test(String(pathname || ''));
}

/**
 * GitHub Pages serves reset-password/index.html at /reset-password/.
 * A request without the trailing slash can land on the SPA; keep the hash tokens.
 */
export function dedicatedResetPasswordHref(loc = typeof location !== 'undefined' ? location : null) {
  const path = String(loc?.pathname || '/reset-password');
  const withSlash = path.endsWith('/') ? path : `${path}/`;
  return `${withSlash}${loc?.search || ''}${loc?.hash || ''}`;
}

export function shouldRedirectBareResetPasswordPath(loc = typeof location !== 'undefined' ? location : null, doc = typeof document !== 'undefined' ? document : null) {
  if (!loc || !isResetPasswordPath(loc.pathname)) return false;
  if (doc?.getElementById?.('reset-gate')) return false;
  return !String(loc.pathname).endsWith('/');
}
