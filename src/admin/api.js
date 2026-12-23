/**
 * Opens the guild ledger. The publishable key only names the project.
 * The signed-in access token rides in the body, and the function checks the admins table.
 */

import { buildLedger, setLedgerSkills } from '../../supabase/functions/_shared/ledger.js';
import { saveAccount, SESSION_TAKEN } from '../wallet/account.js';
import { loadCloudConfig } from '../wallet/cloud.js';

const renewing = new WeakMap();
function freshToken(session, cfg) {
  if (!renewing.has(session)) {
    renewing.set(session, renew(session, cfg).finally(() => renewing.delete(session)));
  }
  return renewing.get(session);
}

async function renew(session, cfg) {
  const expires = Date.parse(session.expiresAt || '');
  if (session.accessToken && expires > Date.now() + 60_000) return session.accessToken;
  if (!session.refreshToken) return session.accessToken || '';
  const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    signal: AbortSignal.timeout(20000),
    headers: {
      'content-type': 'application/json',
      apikey: cfg.key,
      authorization: `Bearer ${cfg.key}`,
    },
    body: JSON.stringify({ refresh_token: session.refreshToken }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.access_token) return session.accessToken || '';
  session.accessToken = json.access_token;
  if (json.refresh_token) session.refreshToken = json.refresh_token;
  session.expiresAt = json.expires_at
    ? new Date(Number(json.expires_at) * 1000).toISOString()
    : new Date(Date.now() + (Number(json.expires_in) || 3600) * 1000).toISOString();
  saveAccount(session);
  return session.accessToken;
}

function fail(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

/**
 * Hunters' levels in the ledger follow the guild master's skill tables (the Skills tab), read from the public balance
 * row as the game reads it. The catalog and level calculations share this version.
 */
const lastBalance = new WeakMap();
async function loadLedgerBalance(cfg, session) {
  try {
    const res = await fetch(`${cfg.url}/rest/v1/stat_overrides?id=eq.1&select=data,version`, { cache: 'no-store', signal: AbortSignal.timeout(10000), headers: { apikey: cfg.key, authorization: `Bearer ${cfg.key}` } });
    const rows = res.ok ? await res.json().catch(() => null) : null;
    const row = Array.isArray(rows) && rows.length === 1 ? rows[0] : null;
    if (row?.data && typeof row.data === 'object' && !Array.isArray(row.data)
        && Number.isSafeInteger(row.version) && row.version >= 0) {
      if (row.version < lastBalance.get(session)?.version) return null;
      lastBalance.set(session, row);
      return row;
    }
  } catch {
    /* the levels keep the last tables seen */
  }
  return null;
}

function packLedger(json) {
  if (!Array.isArray(json.accounts) || !Array.isArray(json.wallets) || !Array.isArray(json.staff)
      || !['master', 'moderator'].includes(json.role)) return null;
  const ledger = buildLedger({
    accounts: json.accounts,
    wallets: json.wallets,
    staff: json.staff,
  });
  ledger.role = json.role === 'moderator' ? 'moderator' : 'master';
  return ledger;
}

async function postAdmin(session, body) {
  const cfg = await loadCloudConfig();
  if (!cfg.url || !cfg.key) throw fail('unavailable', 'Supabase is not connected to this site yet.');
  if (!session?.accessToken && !session?.refreshToken) {
    throw fail('denied', 'Sign in again to open the ledger.');
  }
  const accessToken = await freshToken(session, cfg);
  if (!accessToken) throw fail('denied', 'Sign in again to open the ledger.');
  let res;
  try {
    res = await fetch(`${cfg.url}/functions/v1/admin`, {
      method: 'POST',
      signal: body.op === 'overview' ? AbortSignal.timeout(20000) : undefined,
      headers: {
        'content-type': 'application/json',
        apikey: cfg.key,
        authorization: `Bearer ${cfg.key}`,
      },
      body: JSON.stringify({ ...body, accessToken, sessionId: session.sessionId || '' }),
    });
  } catch {
    throw fail('unavailable', 'The ledger could not be reached.');
  }
  const json = await res.json().catch(() => ({}));
  if (typeof json.sessionId === 'string' && json.sessionId) {
    session.sessionId = json.sessionId;
    saveAccount(session);
  }
  if (res.status === 401) throw fail('denied', json.error || 'Sign in again.');
  if (res.status === 409 && json.taken) throw fail('taken', json.error || SESSION_TAKEN);
  if (res.status === 403) throw fail('denied', json.error || 'This gate is for the guild master.');
  if (!res.ok) throw fail('fail', json.error || 'The ledger could not be opened.');
  const balance = await loadLedgerBalance(cfg, session);
  setLedgerSkills(lastBalance.get(session)?.data.skills);
  const ledger = packLedger(json);
  if (!ledger) throw fail('fail', json.error || 'The ledger could not be opened.');
  ledger.skillsCurrent = !!balance;
  ledger.balance = balance;
  if (Number.isFinite(json.at)) ledger.at = json.at;
  return ledger;
}

export async function loadLedger(session) {
  return postAdmin(session, { op: 'overview' });
}

export async function changeStaff(session, op, userId) {
  return postAdmin(session, { op, userId });
}


async function postAdminData(session, body, fn = 'admin') {
  const cfg = await loadCloudConfig();
  if (!cfg.url || !cfg.key) throw fail('unavailable', 'Supabase is not connected to this site yet.');
  if (!session?.accessToken && !session?.refreshToken) throw fail('denied', 'Sign in again to open the ledger.');
  const accessToken = await freshToken(session, cfg);
  if (!accessToken) throw fail('denied', 'Sign in again to open the ledger.');
  let res;
  try {
    res = await fetch(`${cfg.url}/functions/v1/${fn}`, {
      method: 'POST',
      signal: ['subscriptions', 'passcodes_list', 'analytics', 'stats_get', 'hunter_get'].includes(body.op) ? AbortSignal.timeout(20000) : undefined,
      headers: {
        'content-type': 'application/json',
        apikey: cfg.key,
        authorization: `Bearer ${cfg.key}`,
      },
      body: JSON.stringify({ ...body, accessToken, sessionId: session.sessionId || '' }),
    });
  } catch {
    throw fail('unavailable', 'The guild ledger could not be reached.');
  }
  const json = await res.json().catch(() => ({}));
  if (typeof json.sessionId === 'string' && json.sessionId) {
    session.sessionId = json.sessionId;
    saveAccount(session);
  }
  if (res.status === 401) throw fail('denied', json.error || 'Sign in again.');
  if (res.status === 409 && json.taken) throw fail('taken', json.error || SESSION_TAKEN);
  if (res.status === 403) throw fail('denied', json.error || 'Only the guild master can issue free passes.');
  if (!res.ok) throw fail('fail', json.error || 'The request could not be completed.');
  return json;
}

export async function loadPassCodes(session) {
  const result = await postAdminData(session, { op: 'passcodes_list' });
  if (!Array.isArray(result.codes)) throw fail('fail', 'Invalid pass history.');
  return result.codes;
}

export async function issuePassCode(session) {
  return postAdminData(session, { op: 'passcode_issue' });
}

export async function loadSubscriptions(session) {
  const result = await postAdminData(session, { op: 'subscriptions' });
  const sub = result.subscriptions;
  if (!sub || !Array.isArray(sub.subscribers) || !Array.isArray(sub.purchases) ||
      ![sub.active, sub.inactive, sub.activePaid, sub.activeFree, sub.usdTotal, sub.usdMonth].every(Number.isFinite)
      || sub.activePaid + sub.activeFree !== sub.active) throw fail('fail', 'Incomplete subscription totals.');
  return { ...result.subscriptions, referralPayouts: Array.isArray(result.referralPayouts) ? result.referralPayouts : null };
}

/**
 * Record that the 5% referral rewards in `rewardIds` were sent to `address`, with the payout transaction id.
 * The server refuses when the referrer's payout wallet is no longer `address`.
 */
export async function markReferralPaid(session, rewardIds, payoutTx, address) {
  return postAdminData(session, { op: 'referral_paid', rewardIds, payoutTx, address });
}

/** The guild master's balance overrides: { overrides, version, updatedAt, updatedBy, log }. */
export async function loadStats(session) {
  return postAdminData(session, { op: 'stats_get' });
}

/** Save the whole document; `version` is the one the edit started from. */
export async function saveStats(session, overrides, version) {
  return postAdminData(session, { op: 'stats_save', overrides, version });
}

/** One hunter's whole save and World 1 records: { hunter: { userId, email, revision, progress }, world }. */
export async function loadHunter(session, userId) {
  return postAdminData(session, { op: 'hunter_get', userId });
}

/** Change one character. `revision` is the one the editor loaded; the player is signed out by the edit. */
export async function editHunter(session, userId, charId, edit, revision) {
  return postAdminData(session, { op: 'hunter_edit', userId, charId, edit, revision });
}

/** Send items to characters' bags: targets [{ userId, charIds }], items [{ kind, id, n }]. Signs those players out. */
export async function sendAirdrop(session, targets, items) {
  return postAdminData(session, { op: 'airdrop', targets, items });
}

/** Web traffic for the Traffic tab: totals, per-day new/returning, top lists, recent visits. */
export async function loadAnalytics(session, days = 30) {
  const result = await postAdminData(session, { op: 'analytics', days }, 'traffic');
  const t = result.analytics?.totals;
  if (!t || !Array.isArray(result.analytics.daily) ||
      !['visitors', 'newVisitors', 'returningVisitors', 'visits', 'revisits', 'pageViews', 'bouncedVisits', 'activeNow', 'allTimeVisitors']
        .every(k => Number.isFinite(t[k]) && t[k] >= 0)) throw fail('fail', 'Incomplete traffic data.');
  return result.analytics;
}

// Editors own their drafts. Notify the shell of the revision loaded or just saved.
export function reportEditorVersion(root, version) {
  root.dataset.editorVersion = String(version);
  root.dispatchEvent(new Event('editor-version', { bubbles: true }));
}
