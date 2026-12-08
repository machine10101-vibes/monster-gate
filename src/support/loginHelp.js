/**
 * Login-screen "Can't sign in?" help. Hidden until Brandon approves copy
 * (SUPPORT_LOGIN_HELP_ENABLED). The address comes from SUPPORT_EMAIL only.
 */

import {
  SUPPORT_DRAFT_COPY,
  SUPPORT_EMAIL,
  cantSignInHelpMessage,
  loginSupportHelpEnabled,
} from '../content/support.js';

export function cantSignInLinkSpec(opts = {}) {
  if (!loginSupportHelpEnabled(opts)) return null;
  const email = String(opts.email || SUPPORT_EMAIL).trim();
  return {
    id: 'account-cant-signin',
    helpId: 'account-cant-signin-help',
    text: SUPPORT_DRAFT_COPY.cantSignIn,
    email,
    href: `mailto:${email}`,
    body: cantSignInHelpMessage(email),
  };
}

function fillHelpBody(node, spec) {
  node.replaceChildren();
  const parts = spec.body.split(spec.email);
  if (parts[0]) node.appendChild(document.createTextNode(parts[0]));
  const mail = document.createElement('a');
  mail.href = spec.href;
  mail.textContent = spec.email;
  node.appendChild(mail);
  if (parts[1]) node.appendChild(document.createTextNode(parts[1]));
}

export function mountCantSignInLink(root = typeof document !== 'undefined' ? document : null, opts = {}) {
  const spec = cantSignInLinkSpec(opts);
  if (!spec || !root?.querySelector) return null;
  const existing = root.querySelector('#account-cant-signin');
  if (existing) return existing;
  const host = root.querySelector('#account-choices') || root.querySelector('#account-panel') || null;
  if (!host || typeof document === 'undefined') return null;
  const link = document.createElement('button');
  link.id = spec.id;
  link.type = 'button';
  link.className = 'wallet-link';
  link.textContent = spec.text;
  const help = document.createElement('p');
  help.id = spec.helpId;
  help.className = 'wallet-help hidden';
  help.setAttribute('role', 'status');
  fillHelpBody(help, spec);
  link.addEventListener('click', (ev) => {
    ev.preventDefault();
    help.classList.remove('hidden');
  });
  host.appendChild(link);
  host.appendChild(help);
  return { link, help };
}
