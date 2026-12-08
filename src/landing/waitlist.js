const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeWaitlistEmail(value) {
  return String(value || '').trim().toLowerCase();
}

export function isValidWaitlistEmail(value) {
  const email = normalizeWaitlistEmail(value);
  return email.length <= 254 && EMAIL.test(email);
}

/**
 * Client-only waitlist submit.
 * TODO(MG Developer #2): persist waitlist emails. Do not call a real backend
 * from the client until the table and edge function exist.
 */
export async function submitWaitlistEmail(email, { storage } = {}) {
  const value = normalizeWaitlistEmail(email);
  if (!isValidWaitlistEmail(value)) return { ok: false, error: 'invalid' };
  try {
    (storage || (typeof localStorage !== 'undefined' ? localStorage : null))
      ?.setItem?.('mg-waitlist-email', value);
  } catch {
    /* private mode still counts as queued */
  }
  return { ok: true, queued: true, email: value };
}
