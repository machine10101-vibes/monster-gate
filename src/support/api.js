/**
 * Live Help & Support client. Posts to the production `support` edge function
 * (#488, migration 20261208130000) with the publishable key and the hunter's JWT.
 *
 * Never call create_report_ticket from here — that SQL function is service-role only
 * (World 1 writes reports). Never send a service-role key.
 */

import { BUILD_ID } from '../ui/buildId.js';
import { refreshAccountSession } from '../wallet/account.js';
import { loadCloudConfig } from '../wallet/cloud.js';
import { BODY_MAX, BODY_MIN, pickClientInfo, SUBJECT_MAX, SUBJECT_MIN } from '../../supabase/functions/_shared/support.js';
import { friendlySupportMessage, isPlayerCreateCategory, SUPPORT_COPY } from '../content/support.js';

export const PLAYER_OPS = Object.freeze(['create', 'list', 'get', 'reply', 'close']);
export const STAFF_OPS = Object.freeze([
  'staff_list', 'staff_get', 'staff_reply', 'staff_set_status', 'staff_set_priority',
]);
export const SUPPORT_OPS = Object.freeze([...PLAYER_OPS, ...STAFF_OPS]);
export const SUPPORT_TIMEOUT_MS = 15000;

export function supportFunctionUrl(cfg) {
  const url = String(cfg?.url || '').replace(/\/$/, '');
  return url ? `${url}/functions/v1/support` : '';
}

export function isSupportOp(op) {
  return SUPPORT_OPS.includes(op);
}

export function supportFail(code, message) {
  const err = new Error(message || friendlySupportMessage(code));
  err.code = code;
  return err;
}

function rejectServiceRoleKey(key) {
  return /service_role/i.test(String(key || ''));
}

export function clientInfoFromGame(game) {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const ua = String(nav?.userAgent || '');
  let browser = '';
  if (/Edg\//.test(ua)) browser = 'Edge';
  else if (/Chrome\//.test(ua)) browser = 'Chrome';
  else if (/Safari\//.test(ua) && !/Chrome/.test(ua)) browser = 'Safari';
  else if (/Firefox\//.test(ua)) browser = 'Firefox';
  else if (ua) browser = ua.slice(0, 80);

  let device = '';
  if (/iPad/i.test(ua) || ((nav?.maxTouchPoints || 0) > 1 && /Mac/i.test(ua))) device = 'tablet';
  else if (/Mobi|Android|iPhone|iPod/i.test(ua)) device = 'phone';
  else if (ua) device = 'desktop';

  const info = {
    version: BUILD_ID,
    browser,
    device,
    characterId: game?.character?.id ? String(game.character.id) : '',
    characterName: game?.character?.name ? String(game.character.name) : '',
  };
  const worldStatus = game?.worldView?.status;
  if (worldStatus && worldStatus !== 'idle' && worldStatus !== 'offline') info.world = 'world1';
  return pickClientInfo(info) || {};
}

export function validateTicketDraft(subject, body) {
  const sub = String(subject || '').trim();
  const text = String(body || '').trim();
  if (sub.length < SUBJECT_MIN) return supportFail('invalid', SUPPORT_COPY.invalid);
  if (sub.length > SUBJECT_MAX) return supportFail('invalid', SUPPORT_COPY.subjectTooLong);
  if (text.length < BODY_MIN) return supportFail('invalid', SUPPORT_COPY.invalid);
  if (text.length > BODY_MAX) return supportFail('too_large', SUPPORT_COPY.bodyTooLong);
  return null;
}

export function validateCreatePayload({ category, subject, body } = {}) {
  if (!isPlayerCreateCategory(category)) return supportFail('invalid', SUPPORT_COPY.invalid);
  return validateTicketDraft(subject, body);
}

/**
 * POST JSON to /functions/v1/support. `deps.fetch` and `deps.loadCloudConfig` are for tests.
 * Tests must mock fetch — this never talks to a real database from the test suite.
 */
export async function supportRequest(session, body, deps = {}) {
  const op = body?.op;
  if (op === 'create_report_ticket' || !isSupportOp(op)) {
    throw supportFail('unknown_op', SUPPORT_COPY.unknownOp);
  }
  if (op === 'create') {
    const problem = validateCreatePayload(body);
    if (problem) throw problem;
  }
  if (op === 'reply') {
    const problem = validateTicketDraft('reply', body?.body);
    if (problem) throw problem;
  }
  const load = deps.loadCloudConfig || loadCloudConfig;
  const fetchFn = deps.fetch || globalThis.fetch;
  const refresh = deps.refreshSession || refreshAccountSession;
  const cfg = await load();
  if (!cfg?.url || !cfg?.key || rejectServiceRoleKey(cfg.key)) {
    throw supportFail('unavailable', SUPPORT_COPY.unavailable);
  }
  const current = await refresh(session);
  if (!current?.accessToken) throw supportFail('unauthorized', SUPPORT_COPY.unauthorized);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), deps.timeoutMs || SUPPORT_TIMEOUT_MS);
  const endpoint = supportFunctionUrl(cfg);
  let response;
  try {
    response = await fetchFn(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'content-type': 'application/json',
        apikey: cfg.key,
        authorization: `Bearer ${current.accessToken}`,
      },
      body: JSON.stringify({ ...body, accessToken: current.accessToken }),
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw supportFail('unavailable', SUPPORT_COPY.timeout);
    throw supportFail('unavailable', SUPPORT_COPY.unavailable);
  } finally {
    clearTimeout(timeout);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const code = data.error || (response.status === 403 ? 'forbidden' : response.status === 401 ? 'unauthorized' : 'unavailable');
    throw supportFail(code, friendlySupportMessage(code, data.message));
  }
  return { data, session: current };
}

/** True when the live API said this account is not on support_staff. */
export function isStaffForbidden(error) {
  return error?.code === 'forbidden';
}

/**
 * Server-side staff check: staff_list. 403 means not on support_staff.
 * Never decide this from a client email list.
 */
export async function probeSupportStaff(session, deps = {}) {
  try {
    const result = await supportRequest(session, { op: 'staff_list', limit: 1, offset: 0 }, deps);
    return { staff: true, session: result.session, data: result.data };
  } catch (error) {
    if (isStaffForbidden(error)) return { staff: false, session, error };
    throw error;
  }
}
