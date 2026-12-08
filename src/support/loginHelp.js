/**
 * Login-screen "Can't sign in?" help. Hidden until Brandon approves copy
 * and a support email is chosen (SUPPORT_LOGIN_HELP_ENABLED).
 */

import {
  SUPPORT_DRAFT_COPY,
  loginSupportHelpEnabled,
} from '../content/support.js';

export function cantSignInLinkSpec(opts = {}) {
  if (!loginSupportHelpEnabled(opts)) return null;
  const email = String(opts.email || SUPPORT_DRAFT_COPY.supportEmail).trim();
  return {
    id: 'account-cant-signin',
    text: SUPPORT_DRAFT_COPY.cantSignIn,
    href: `mailto:${email}`,
  };
}

export function mountCantSignInLink(root = typeof document !== 'undefined' ? document : null, opts = {}) {
  const spec = cantSignInLinkSpec(opts);
  if (!spec || !root?.querySelector) return null;
  const existing = root.querySelector('#account-cant-signin');
  if (existing) return existing;
  const host = root.querySelector('#account-choices') || root.querySelector('#account-panel') || null;
  if (!host || typeof document === 'undefined') return null;
  const link = document.createElement('a');
  link.id = spec.id;
  link.className = 'wallet-link';
  link.href = spec.href;
  link.textContent = spec.text;
  host.appendChild(link);
  return link;
}
