import { readCloudConfig } from '../wallet/cloud.js';
import { COPY, PLAY_HREF, SIGNIN_HREF } from './copy.js';
import { pendingReferralCode } from '../referral/capture.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value) {
  const email = String(value || '').trim();
  return email.length <= 254 && EMAIL_RE.test(email);
}

/**
 * Create a real game account from the landing page, with the same `signup`
 * function the game's account form uses. Result: { ok } or { ok: false, error }
 * where error is invalid-email | short-password | exists | unavailable.
 */
export async function createAccount(email, password, { fetchFn = globalThis.fetch, config = readCloudConfig, referral = pendingReferralCode } = {}) {
  const normalized = String(email || '').trim().toLowerCase();
  const pass = String(password || '');
  if (!isValidEmail(normalized)) return { ok: false, error: 'invalid-email' };
  if (pass.length < 8 || pass.length > 72) return { ok: false, error: 'short-password' };
  const cfg = await config();
  if (!cfg?.url || !cfg?.key || typeof fetchFn !== 'function') return { ok: false, error: 'unavailable' };
  let res;
  try {
    res = await fetchFn(`${cfg.url}/functions/v1/signup`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: cfg.key, authorization: `Bearer ${cfg.key}` },
      // A ?ref= link's code is attached to the new account on the server (see the signup function).
      body: JSON.stringify({ email: normalized, password: pass, ref: referral() || undefined }),
    });
  } catch {
    return { ok: false, error: 'unavailable' };
  }
  if (res.ok) return { ok: true, email: normalized };
  if (res.status === 409) return { ok: false, error: 'exists' };
  if (res.status === 400) return { ok: false, error: 'invalid-email' };
  return { ok: false, error: 'unavailable' };
}

export function mountSignup(root = typeof document !== 'undefined' ? document : null, { submit = createAccount } = {}) {
  const form = root?.getElementById?.('join-form');
  if (!form) return null;
  const email = root.getElementById('join-email');
  const password = root.getElementById('join-password');
  const msg = root.getElementById('join-msg');
  const done = root.getElementById('join-done');
  const signin = root.getElementById('join-signin');
  const button = form.querySelector('button[type="submit"]');
  const say = (text, state) => {
    if (!msg) return;
    msg.textContent = text;
    msg.dataset.state = state;
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button) button.disabled = true;
    say(COPY.join.working, 'busy');
    let result;
    try {
      result = await submit(email?.value, password?.value);
    } catch {
      result = { ok: false, error: 'unavailable' };
    }
    if (button) button.disabled = false;
    if (result?.ok) {
      say('', 'ok');
      form.reset();
      form.hidden = true;
      if (signin) signin.hidden = true;
      if (done) done.hidden = false;
      return;
    }
    say(COPY.join.errors[result?.error] || COPY.join.errors.unavailable, 'error');
  });

  if (done) {
    const link = done.querySelector('a');
    if (link) link.href = PLAY_HREF;
    const ok = root.getElementById('join-ok');
    if (ok) ok.textContent = COPY.join.confirm;
  }
  if (signin) signin.href = SIGNIN_HREF;
  return form;
}
