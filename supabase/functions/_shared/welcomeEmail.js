/**
 * Welcome email for a new account, with its free 10-day Gate Pass (see
 * grant_welcome_pass in the welcome_passes migration). Sent from the owner's Gmail when the GMAIL_USER and
 * GMAIL_APP_PASSWORD function secrets are set, else through Resend when RESEND_API_KEY is set.
 * Without either nothing is sent. A failed send
 * never fails the signup: each address is mailed once, when its account is made.
 */

export const WELCOME_FROM_DEFAULT = 'Monster Gate <welcome@monstergate.online>';
export const WELCOME_SUBJECT = 'Welcome to Monster Gate: your 10-day Gate Pass';
export const SITE_URL = 'https://monstergate.online';

function day(iso) {
  const t = Date.parse(iso || '');
  if (!Number.isFinite(t)) return '';
  return new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/Los_Angeles' });
}

/** One line about the account's free 10-day Gate Pass, or '' when there is none. */
export function passLine(pass) {
  if (!pass || !pass.ok) return '';
  if (pass.active) {
    const until = day(pass.expires_at);
    return `Your free 10-day Gate Pass is active now${until ? `, until ${until}` : ''}. Nothing to redeem: just sign in.`;
  }
  return 'Your free 10-day Gate Pass is already on your account. It switches on by itself when the Gate opens on January 1, 2027 at 12:00 AM Pacific, and runs for 10 days. Nothing to redeem: just sign in.';
}

export function welcomeText(pass) {
  const line = passLine(pass);
  return [
    'Your hunter account is ready.',
    '',
    'The Gate opens for the open beta on January 1, 2027, and you are all set for launch day.',
    ...(line ? ['', line] : []),
    '',
    `Sign in at ${SITE_URL} with this email. Your progress is saved to your account.`,
    '',
    'See you past the Gate.',
    '— Monster Gate',
    '',
    "You got this email because an account was created with this address at monstergate.online. If that wasn't you, you can ignore it.",
  ].join('\n');
}

export function welcomeHtml(pass) {
  const line = passLine(pass);
  const passRow = line
    ? `<tr><td style="padding:12px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#2a0d10;border:1px solid #e8b64c"><tr><td style="padding:14px 16px;font-size:13px;font-weight:bold;letter-spacing:1px;color:#e8b64c">FREE 10-DAY GATE PASS</td></tr><tr><td style="padding:0 16px 14px;font-size:15px;line-height:1.5;color:#f3e6d8">${line}</td></tr></table></td></tr>`
    : '';
  return `<!doctype html><html><body style="margin:0;background:#0b0507;color:#f3e6d8;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0b0507"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#16090d;border:1px solid #5a2a22">
<tr><td style="padding:28px 28px 8px;font-size:22px;font-weight:bold;color:#e8b64c">Welcome to Monster Gate</td></tr>
<tr><td style="padding:8px 28px;font-size:16px;line-height:1.5">Your hunter account is ready.</td></tr>
<tr><td style="padding:8px 28px;font-size:16px;line-height:1.5">The Gate opens for the open beta on <b>January 1, 2027</b>, and you're all set for launch day. Sign in with this email and your progress is saved to your account.</td></tr>
${passRow}
<tr><td style="padding:16px 28px"><a href="${SITE_URL}" style="display:inline-block;padding:12px 20px;background:#e8b64c;color:#14060a;text-decoration:none;font-weight:bold">Visit Monster Gate</a></td></tr>
<tr><td style="padding:8px 28px 24px;font-size:16px">See you past the Gate.</td></tr>
<tr><td style="padding:12px 28px 24px;font-size:12px;color:#a08a80;border-top:1px solid #3a1c18">You got this email because an account was created with this address at monstergate.online. If that wasn't you, you can ignore it.</td></tr>
</table></td></tr></table></body></html>`;
}

/** The sender name and address for mail sent through the owner's Gmail: "Monster Gate <their address>". */
export function gmailFrom(user) {
  return `Monster Gate <${String(user || '').trim()}>`;
}

/**
 * Returns 'sent' | 'skipped' | 'failed'. Never throws.
 * With `mailer` (a function that sends one message, e.g. through Gmail SMTP) the email goes through it;
 * otherwise through Resend when `apiKey` is set; otherwise nothing is sent.
 */
export async function sendWelcomeEmail(email, { apiKey, from = WELCOME_FROM_DEFAULT, pass = null, fetchFn = fetch, timeoutMs = 5000, mailer = null } = {}) {
  if (!email) return 'skipped';
  if (mailer) {
    try {
      await mailer({ from, to: email, subject: WELCOME_SUBJECT, text: welcomeText(pass), html: welcomeHtml(pass) });
      return 'sent';
    } catch {
      return 'failed';
    }
  }
  if (!apiKey) return 'skipped';
  try {
    const res = await fetchFn('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ from, to: [email], subject: WELCOME_SUBJECT, text: welcomeText(pass), html: welcomeHtml(pass) }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return res.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

/** Attach the free 10-day Gate Pass to a new account. Returns the pass, or null if it could not be granted. */
export async function grantWelcomePass(userId, { url, serviceKey, fetchFn = fetch, timeoutMs = 5000 } = {}) {
  if (!userId || !url || !serviceKey) return null;
  try {
    const res = await fetchFn(`${url}/rest/v1/rpc/grant_welcome_pass`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: serviceKey, authorization: `Bearer ${serviceKey}` },
      body: JSON.stringify({ p_user_id: userId }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const pass = await res.json();
    return pass && pass.ok ? pass : null;
  } catch {
    return null;
  }
}
