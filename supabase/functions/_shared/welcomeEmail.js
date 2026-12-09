/**
 * Welcome email for a new account, sent through Resend when RESEND_API_KEY is
 * set as a function secret. Without the key nothing is sent. A failed send
 * never fails the signup: each address is mailed once, when its account is made.
 */

export const WELCOME_FROM_DEFAULT = 'Monster Gate <welcome@monstergate.online>';
export const WELCOME_SUBJECT = 'Welcome to Monster Gate';
export const SITE_URL = 'https://monstergate.online';

export function welcomeText() {
  return [
    'Your hunter account is ready.',
    '',
    'The Gate opens for the open beta on January 1, 2027, and you are all set for launch day.',
    `Sign in at ${SITE_URL} with this email. Your progress is saved to your account.`,
    '',
    'See you past the Gate.',
    '— Monster Gate',
    '',
    "You got this email because an account was created with this address at monstergate.online. If that wasn't you, you can ignore it.",
  ].join('\n');
}

export function welcomeHtml() {
  return `<!doctype html><html><body style="margin:0;background:#0b0507;color:#f3e6d8;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0b0507"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#16090d;border:1px solid #5a2a22">
<tr><td style="padding:28px 28px 8px;font-size:22px;font-weight:bold;color:#e8b64c">Welcome to Monster Gate</td></tr>
<tr><td style="padding:8px 28px;font-size:16px;line-height:1.5">Your hunter account is ready.</td></tr>
<tr><td style="padding:8px 28px;font-size:16px;line-height:1.5">The Gate opens for the open beta on <b>January 1, 2027</b>, and you're all set for launch day. Sign in with this email and your progress is saved to your account.</td></tr>
<tr><td style="padding:16px 28px"><a href="${SITE_URL}" style="display:inline-block;padding:12px 20px;background:#e8b64c;color:#14060a;text-decoration:none;font-weight:bold">Visit Monster Gate</a></td></tr>
<tr><td style="padding:8px 28px 24px;font-size:16px">See you past the Gate.</td></tr>
<tr><td style="padding:12px 28px 24px;font-size:12px;color:#a08a80;border-top:1px solid #3a1c18">You got this email because an account was created with this address at monstergate.online. If that wasn't you, you can ignore it.</td></tr>
</table></td></tr></table></body></html>`;
}

/** Returns 'sent' | 'skipped' | 'failed'. Never throws. */
export async function sendWelcomeEmail(email, { apiKey, from = WELCOME_FROM_DEFAULT, fetchFn = fetch, timeoutMs = 5000 } = {}) {
  if (!apiKey || !email) return 'skipped';
  try {
    const res = await fetchFn('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ from, to: [email], subject: WELCOME_SUBJECT, text: welcomeText(), html: welcomeHtml() }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return res.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}
