/**
 * Standalone GitHub Pages route at /reset-password.
 * Handles the recovery session from the email link, then a new-password form.
 */

import '@fontsource/press-start-2p/400.css';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/600.css';
import '../ui/theme.css';
import '../ui/skin.css';
import '../ui/glass.css';
import './resetPassword.css';
import { gameHref } from '../admin/gate.js';
import { trackVisit } from '../site/visit.js';
import {
  PASSWORD_RESET_SENT,
  PASSWORD_UPDATED,
  RESET_LINK_INVALID,
  establishRecoverySession,
  getSupabaseAuth,
  markPasswordResetNotice,
  passwordResetCooldownRemaining,
  requestPasswordReset,
  signInAfterResetHref,
  updateRecoveredPassword,
} from './passwordReset.js';

if (typeof document !== 'undefined') document.documentElement.classList.add('reset-page');

function $(id, root = document) {
  return root.getElementById(id);
}

function show(el, on) {
  if (!el) return;
  el.classList.toggle('hidden', !on);
  if ('hidden' in el) el.hidden = !on;
}

export async function bootResetPasswordPage({
  root = document,
  loc = typeof location !== 'undefined' ? location : { hash: '', search: '', pathname: '/reset-password' },
  supabase,
  loadConfig,
  fetchFn,
  storage,
  replace,
  replaceHistory,
} = {}) {
  const form = $('reset-form', root);
  const request = $('reset-request', root);
  const status = $('reset-status', root);
  const lede = $('reset-lede', root);
  const submit = $('reset-submit', root);
  const requestSubmit = $('reset-request-submit', root);
  const back = $('reset-back', root);
  if (back) back.setAttribute('href', gameHref());

  function setStatus(message, ok = false) {
    if (!status) return;
    status.textContent = message || '';
    status.classList.toggle('ok', !!ok && !!message);
  }

  function paintRequestCooldown(at = Date.now()) {
    if (!requestSubmit) return;
    const remaining = passwordResetCooldownRemaining(at, storage);
    if (remaining <= 0) {
      requestSubmit.disabled = false;
      requestSubmit.textContent = 'Send reset link';
      return 0;
    }
    requestSubmit.disabled = true;
    requestSubmit.textContent = `Send reset link (${Math.ceil(remaining / 1000)}s)`;
    return remaining;
  }

  let cooldownTimer = 0;
  function tickCooldown() {
    const remaining = paintRequestCooldown();
    if (remaining <= 0 && cooldownTimer) {
      clearInterval(cooldownTimer);
      cooldownTimer = 0;
    }
  }

  function startCooldownTick() {
    tickCooldown();
    if (cooldownTimer) return;
    cooldownTimer = setInterval(tickCooldown, 250);
  }

  function showRequest(message) {
    show(form, false);
    show(request, true);
    if (lede) lede.textContent = 'Request a password reset link.';
    if (message) setStatus(message, message === PASSWORD_RESET_SENT);
    $('reset-email', root)?.focus();
    startCooldownTick();
  }

  request?.addEventListener('submit', (event) => onRequest(event));

  let client = supabase;
  try {
    if (!client) client = await getSupabaseAuth({ loadConfig, fetchFn });
  } catch (err) {
    showRequest(err.message || RESET_LINK_INVALID);
    return { mode: 'request' };
  }

  let recoveryEvent = '';
  client.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') recoveryEvent = event;
  });

  const established = await establishRecoverySession(client, loc, {
    replaceHistory,
  });

  if (!established.ok) {
    const message = established.expired
      ? RESET_LINK_INVALID
      : (established.message || '');
    showRequest(message);
    return { mode: established.expired ? 'expired' : 'request', recoveryEvent };
  }

  show(form, true);
  show(request, false);
  if (lede) lede.textContent = 'Choose a new password for your account.';
  setStatus('');
  $('reset-password', root)?.focus();

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit) submit.disabled = true;
    setStatus('');
    try {
      await updateRecoveredPassword(
        $('reset-password', root)?.value || '',
        $('reset-confirm', root)?.value || '',
        { supabase: client },
      );
      markPasswordResetNotice(PASSWORD_UPDATED);
      setStatus(PASSWORD_UPDATED, true);
      const href = signInAfterResetHref();
      if (typeof replace === 'function') replace(href);
      else if (typeof location !== 'undefined') location.replace(href);
    } catch (err) {
      setStatus(err.message || RESET_LINK_INVALID);
      if (err.code === 'rejected') showRequest(err.message || RESET_LINK_INVALID);
    } finally {
      if (submit) submit.disabled = false;
    }
  });

  async function onRequest(event) {
    event.preventDefault();
    if (requestSubmit?.disabled) return;
    setStatus('');
    if (requestSubmit) requestSubmit.disabled = true;
    try {
      const result = await requestPasswordReset($('reset-email', root)?.value || '', {
        loadConfig,
        fetchFn,
        storage,
        now: Date.now(),
      });
      setStatus(result.message, true);
      startCooldownTick();
    } catch (err) {
      setStatus(err.message || PASSWORD_RESET_SENT);
      if (requestSubmit) requestSubmit.disabled = false;
    }
  }

  return { mode: 'form', recoveryEvent: recoveryEvent || 'PASSWORD_RECOVERY' };
}

if (typeof document !== 'undefined' && !document.documentElement.dataset.mgResetTest) {
  void trackVisit();
  bootResetPasswordPage().catch(() => {
    const status = document.getElementById('reset-status');
    if (status) status.textContent = RESET_LINK_INVALID;
    document.getElementById('reset-form')?.classList.add('hidden');
    document.getElementById('reset-request')?.classList.remove('hidden');
  });
}
