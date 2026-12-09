import { COPY } from './copy.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value) {
  const email = String(value || '').trim();
  return email.length <= 254 && EMAIL_RE.test(email);
}

/**
 * Client-only waitlist. TODO: POST the address to a waitlist backend when
 * Brandon provides one. No server, Supabase, or World 1 call here.
 */
export async function submitWaitlist(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!isValidEmail(normalized)) return { ok: false, error: 'invalid' };
  // TODO(waitlist-backend): send `normalized` when the list service exists.
  return { ok: true, email: normalized };
}

export function mountWaitlist(root = typeof document !== 'undefined' ? document : null, { submit = submitWaitlist } = {}) {
  const form = root?.getElementById?.('waitlist-form');
  if (!form) return null;
  const input = root.getElementById('waitlist-email');
  const msg = root.getElementById('waitlist-msg');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const result = await submit(input?.value);
    if (!msg) return;
    if (!result?.ok) {
      msg.textContent = COPY.waitlist.error;
      msg.dataset.state = 'error';
      return;
    }
    msg.textContent = COPY.waitlist.confirm;
    msg.dataset.state = 'ok';
    form.reset();
  });

  return form;
}
