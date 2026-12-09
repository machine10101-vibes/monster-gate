import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CLOUD_UNAVAILABLE, MAX_PASSWORD, MIN_PASSWORD } from '../src/wallet/account.js';
import {
  PASSWORD_RESET_COOLDOWN_MS,
  PASSWORD_RESET_EMAIL_CAP,
  PASSWORD_RESET_REDIRECT_URL,
  PASSWORD_RESET_SENT,
  PASSWORD_UPDATED,
  RESET_LINK_INVALID,
  createSupabaseAuth,
  dedicatedResetPasswordHref,
  establishRecoverySession,
  parseAuthCallback,
  passwordResetCooldownRemaining,
  passwordResetEmailCapReached,
  requestPasswordReset,
  shouldRedirectBareResetPasswordPath,
  signInAfterResetHref,
  stripAuthCallback,
  updateRecoveredPassword,
} from '../src/wallet/passwordReset.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

function memoryStorage(start = {}) {
  const data = { ...start };
  return {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; },
  };
}

const CFG = { url: 'https://xkytkzspqyqjpjsuscbb.supabase.co', key: 'sb_publishable_test' };

function loadConfig() {
  return Promise.resolve(CFG);
}

test('the production reset URL is a single exact GitHub Pages path', () => {
  assert.equal(PASSWORD_RESET_REDIRECT_URL, 'https://monstergate.online/reset-password');
  assert.equal(signInAfterResetHref(), '/play/?reset=ok');
  const vite = src('../vite.config.js');
  const page = src('../reset-password/index.html');
  const html = src('../play/index.html');
  const main = src('../src/main.js');
  const reset = src('../src/wallet/passwordReset.js');
  assert.match(vite, /reset-password\/index\.html/);
  assert.match(page, /src\/wallet\/resetPasswordPage\.js/);
  assert.doesNotMatch(page, /src\/main\.js/);
  assert.match(html, /id="account-forgot"[^>]*>Forgot password\?/);
  assert.match(html, /id="account-reset-hint"/);
  assert.match(html, /id="account-password-label"/);
  assert.match(main, /openAccount\('reset'\)/);
  assert.match(main, /requestPasswordReset\(email\)/);
  assert.match(main, /consumePasswordResetNotice/);
  assert.match(reset, /resetPasswordForEmail\(normalized, \{\s*redirectTo: PASSWORD_RESET_REDIRECT_URL/);
  assert.match(reset, /updateUser\(\{ password: secret \}\)/);
  assert.match(reset, /signOut\(\{ scope: 'others' \}\)/);
  assert.doesNotMatch(reset + main + page, /wyvhnchwxzviztthoagi/);
});

test('new passwords follow the same 8 to 72 character rule as sign-up', () => {
  assert.equal(MIN_PASSWORD, 8);
  assert.equal(MAX_PASSWORD, 72);
  assert.match(src('../reset-password/index.html'), /Use 8 to 72 characters/);
  assert.match(src('../play/index.html'), /id="account-pass-hint"[^>]*>Use 8 to 72 characters/);
});

test('resetPasswordForEmail posts recover with the exact redirect URL', async () => {
  const calls = [];
  const fetchFn = async (url, opts) => {
    calls.push({ url: String(url), body: opts?.body, method: opts?.method, headers: opts?.headers });
    return { ok: true, status: 200, json: async () => ({}) };
  };
  const result = await requestPasswordReset('Hunter@Example.com', {
    now: 1_000,
    storage: memoryStorage(),
    fetchFn,
    loadConfig,
  });
  assert.equal(result.message, PASSWORD_RESET_SENT);
  assert.equal(result.skipped, false);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, 'POST');
  assert.match(calls[0].url, /\/auth\/v1\/recover\?/);
  assert.match(calls[0].url, /redirect_to=https%3A%2F%2Fmonstergate\.online%2Freset-password$/);
  assert.equal(JSON.parse(calls[0].body).email, 'hunter@example.com');
  assert.equal(calls[0].headers.apikey, CFG.key);
  assert.match(calls[0].headers.authorization, /^Bearer sb_publishable_test$/);
  assert.doesNotMatch(CFG.key, /service_role/i);
});

test('unknown emails and rate limits share the generic sent message', async () => {
  const storage = memoryStorage();
  const unknown = await requestPasswordReset('nobody@example.com', {
    now: 1_000,
    storage,
    loadConfig,
    fetchFn: async () => ({ ok: false, status: 404, json: async () => ({ msg: 'User not found' }) }),
  });
  const limited = await requestPasswordReset('other@example.com', {
    now: 1_000 + PASSWORD_RESET_COOLDOWN_MS,
    storage,
    loadConfig,
    fetchFn: async () => ({ ok: false, status: 429, json: async () => ({ msg: 'rate limit' }) }),
  });
  assert.equal(unknown.message, PASSWORD_RESET_SENT);
  assert.equal(limited.message, PASSWORD_RESET_SENT);
  assert.equal(unknown.message, limited.message);
});

test('the send control cools down for 60 seconds and caps repeats per email', async () => {
  const storage = memoryStorage();
  const calls = [];
  const fetchFn = async (url, opts) => {
    calls.push(opts?.body);
    return { ok: true, status: 200, json: async () => ({}) };
  };
  const first = await requestPasswordReset('a@example.com', { now: 10, storage, fetchFn, loadConfig });
  assert.equal(first.cooldownMs, PASSWORD_RESET_COOLDOWN_MS);
  assert.equal(passwordResetCooldownRemaining(10 + 1_000, storage), PASSWORD_RESET_COOLDOWN_MS - 1_000);
  const during = await requestPasswordReset('a@example.com', { now: 10 + 1_000, storage, fetchFn, loadConfig });
  assert.equal(during.skipped, true);
  assert.equal(during.message, PASSWORD_RESET_SENT);
  assert.equal(calls.length, 1);

  for (let i = 1; i < PASSWORD_RESET_EMAIL_CAP; i++) {
    const at = 10 + i * PASSWORD_RESET_COOLDOWN_MS;
    await requestPasswordReset('a@example.com', { now: at, storage, fetchFn, loadConfig });
  }
  assert.equal(calls.length, PASSWORD_RESET_EMAIL_CAP);
  assert.equal(passwordResetEmailCapReached('a@example.com', 10 + PASSWORD_RESET_EMAIL_CAP * PASSWORD_RESET_COOLDOWN_MS, storage), true);
  const capped = await requestPasswordReset('a@example.com', {
    now: 10 + PASSWORD_RESET_EMAIL_CAP * PASSWORD_RESET_COOLDOWN_MS,
    storage,
    fetchFn,
    loadConfig,
  });
  assert.equal(capped.skipped, true);
  assert.equal(capped.message, PASSWORD_RESET_SENT);
  assert.equal(calls.length, PASSWORD_RESET_EMAIL_CAP);
});

test('an invalid email is the only client-side difference; the network is not called', async () => {
  let called = 0;
  await assert.rejects(
    () => requestPasswordReset('not-an-email', {
      now: 1,
      storage: memoryStorage(),
      loadConfig,
      fetchFn: async () => { called += 1; return { ok: true, json: async () => ({}) }; },
    }),
    /Enter the email address/,
  );
  assert.equal(called, 0);
});

test('a downed account service still says the service could not be reached', async () => {
  const storage = memoryStorage();
  await assert.rejects(
    () => requestPasswordReset('a@example.com', {
      now: 1,
      storage,
      loadConfig,
      fetchFn: async () => { throw new Error('offline'); },
    }),
    { message: CLOUD_UNAVAILABLE },
  );
  assert.equal(passwordResetCooldownRemaining(1, storage), 0);
});

test('parseAuthCallback reads recovery hash tokens and expired-link errors', () => {
  const recovery = parseAuthCallback({
    hash: '#access_token=tok&refresh_token=ref&type=recovery',
    search: '',
  });
  assert.equal(recovery.kind, 'recovery');
  assert.equal(recovery.accessToken, 'tok');
  const fromQuery = parseAuthCallback({
    hash: '',
    search: '?access_token=tok2&refresh_token=ref2&type=recovery',
  });
  assert.equal(fromQuery.kind, 'recovery');
  assert.equal(fromQuery.accessToken, 'tok2');
  const otpToken = parseAuthCallback({
    hash: '',
    search: '?token=otp-token&type=recovery',
  });
  assert.equal(otpToken.kind, 'otp');
  assert.equal(otpToken.token, 'otp-token');
  const expired = parseAuthCallback({
    hash: '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
    search: '',
  });
  assert.equal(expired.kind, 'error');
  assert.match(expired.errorDescription, /invalid or has expired/i);
  const strippedHash = parseAuthCallback({
    hash: '',
    search: '?type=recovery',
  });
  assert.equal(strippedHash.kind, 'error');
  const empty = parseAuthCallback({ hash: '', search: '' });
  assert.equal(empty.kind, 'none');
});

test('a recovery hash establishes a PASSWORD_RECOVERY session', async () => {
  const events = [];
  const fetchFn = async (url, opts) => {
    if (String(url).endsWith('/auth/v1/user') && (!opts?.method || opts.method === 'GET')) {
      return { ok: true, status: 200, json: async () => ({ id: '11111111-1111-4111-8111-111111111111', email: 'a@example.com' }) };
    }
    throw new Error(`unexpected ${url}`);
  };
  const supabase = createSupabaseAuth(CFG, fetchFn);
  supabase.auth.onAuthStateChange((event) => events.push(event));
  const result = await establishRecoverySession(supabase, {
    hash: '#access_token=rec-token&refresh_token=rec-refresh&type=recovery',
    search: '',
    pathname: '/reset-password',
  }, { replaceHistory() {} });
  assert.equal(result.ok, true);
  assert.equal(events.includes('PASSWORD_RECOVERY'), true);
  const expired = await establishRecoverySession(supabase, {
    hash: '#error=access_denied&error_code=otp_expired&error_description=expired',
    search: '',
  }, { replaceHistory() {} });
  assert.equal(expired.ok, false);
  assert.equal(expired.expired, true);
  assert.equal(expired.message, RESET_LINK_INVALID);
});

test('query OTP tokens verify, then the secret is stripped from the address bar', async () => {
  const bodies = [];
  const cleaned = [];
  const fetchFn = async (url, opts) => {
    if (String(url).endsWith('/auth/v1/verify') && opts?.method === 'POST') {
      bodies.push(JSON.parse(opts.body));
      return {
        ok: true,
        json: async () => ({
          access_token: 'verified',
          refresh_token: 'ref',
          user: { id: '11111111-1111-4111-8111-111111111111' },
        }),
      };
    }
    throw new Error(`unexpected ${url}`);
  };
  const supabase = createSupabaseAuth(CFG, fetchFn);
  const result = await establishRecoverySession(supabase, {
    pathname: '/reset-password/',
    hash: '',
    search: '?token_hash=otp-hash&type=recovery&ref=keep',
  }, { replaceHistory(url) { cleaned.push(url); } });
  assert.equal(result.ok, true);
  assert.equal(bodies[0].token_hash, 'otp-hash');
  assert.equal(cleaned[0], '/reset-password/?ref=keep');
  assert.equal(stripAuthCallback({
    pathname: '/reset-password/',
    search: '?token_hash=secret&type=recovery&ref=abc',
    hash: '#access_token=tok',
  }), '/reset-password/?ref=abc');
});

test('a downed account service during recovery keeps the tokens for retry', async () => {
  const cleaned = [];
  const supabase = createSupabaseAuth(CFG, async () => { throw new Error('offline'); });
  const result = await establishRecoverySession(supabase, {
    pathname: '/reset-password/',
    hash: '#access_token=tok&type=recovery',
    search: '',
  }, { replaceHistory(url) { cleaned.push(url); } });
  assert.equal(result.ok, false);
  assert.equal(result.expired, false);
  assert.equal(result.message, CLOUD_UNAVAILABLE);
  assert.equal(cleaned.length, 0);
});

test('updateUser saves the password then signs out other sessions', async () => {
  const calls = [];
  const fetchFn = async (url, opts) => {
    calls.push({ url: String(url), method: opts?.method || 'GET', body: opts?.body });
    if (String(url).endsWith('/auth/v1/user') && (!opts?.method || opts.method === 'GET')) {
      return { ok: true, json: async () => ({ id: '11111111-1111-4111-8111-111111111111' }) };
    }
    if (String(url).endsWith('/auth/v1/user') && opts?.method === 'PUT') {
      return { ok: true, json: async () => ({ id: '11111111-1111-4111-8111-111111111111' }) };
    }
    if (String(url).includes('/auth/v1/logout')) return { ok: true, json: async () => ({}) };
    throw new Error(`unexpected ${url}`);
  };
  const supabase = createSupabaseAuth(CFG, fetchFn);
  await supabase.auth.setSession({ access_token: 'rec-token', refresh_token: 'rec-refresh' });
  const result = await updateRecoveredPassword('new-secret-1', 'new-secret-1', { supabase });
  assert.equal(result.message, PASSWORD_UPDATED);
  assert.equal(calls.some((c) => c.method === 'PUT' && JSON.parse(c.body).password === 'new-secret-1'), true);
  assert.equal(calls.some((c) => String(c.url).includes('/auth/v1/logout?scope=others')), true);
  await assert.rejects(
    () => updateRecoveredPassword('short', 'short', { supabase }),
    /at least 8 characters/,
  );
  await assert.rejects(
    () => updateRecoveredPassword('new-secret-1', 'other-secret', { supabase }),
    /do not match/,
  );
});

test('a bare /reset-password path keeps hash tokens and moves to the static page', () => {
  const loc = {
    pathname: '/reset-password',
    search: '',
    hash: '#access_token=tok&type=recovery',
  };
  assert.equal(shouldRedirectBareResetPasswordPath(loc, { getElementById: () => null }), true);
  assert.equal(dedicatedResetPasswordHref(loc), '/reset-password/#access_token=tok&type=recovery');
  assert.equal(shouldRedirectBareResetPasswordPath({ pathname: '/reset-password/', search: '', hash: '' }, { getElementById: () => null }), false);
  assert.equal(shouldRedirectBareResetPasswordPath(loc, { getElementById: () => ({ id: 'reset-gate' }) }), false);
  assert.match(src('../src/main.js'), /shouldRedirectBareResetPasswordPath\(\)/);
});

test('the reset page is labelled, keyboard-submittable, and has a way back to sign-in', () => {
  const page = src('../reset-password/index.html');
  const css = src('../src/wallet/resetPassword.css');
  assert.match(page, /for="reset-password"/);
  assert.match(page, /for="reset-confirm"/);
  assert.match(page, /for="reset-email"/);
  assert.match(page, /id="reset-back"/);
  assert.match(page, /type="submit"/);
  assert.match(page, /autocomplete="new-password"/);
  assert.match(page, /aria-live="polite"/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /focus-visible/);
  assert.match(src('../play/index.html'), /id="account-forgot"/);
  assert.match(src('../src/main.js'), /getElementById\('account-forgot'\)/);
});
