/**
 * Tab-close pending account save.
 *
 * The latest hunt is always written to localStorage first (with the cloud
 * revision/savedAt it was based on, plus its own timestamp and build id).
 * A keepalive upload may follow. This copy is not trusted: on the next load
 * it is discarded if the cloud record moved (revision or savedAt differs from
 * the tagged base — another device, or a World 1 logout save) or if it aged
 * past 24 hours. Upload uses the same pushEmailHunt path as a normal save.
 * hunter account-save has no expected-revision / If-Match today, so we do not
 * invent one; a server-side "reject if newer exists" check belongs to Dev #2.
 *
 * #487 (Dev #2) no longer rate-limits account saves themselves. History copies
 * are throttled separately. This module does not special-case `save_rate_limited`.
 */

export const PENDING_TTL_MS = 24 * 60 * 60 * 1000;
export const PENDING_KEY_PREFIX = 'mg-cloud-pending:';

function storage() {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function pendingKey(session) {
  return `${PENDING_KEY_PREFIX}${session?.userId || session?.address || ''}`;
}

export function cloudBaseOf(source) {
  return {
    revision: Number(source?.revision) || 0,
    savedAt: Number(source?.savedAt) || 0,
  };
}

export function writePendingSave(session, data, {
  base = {},
  buildId = 'dev',
  at,
  now,
} = {}) {
  if (!session || !data) return null;
  const store = storage();
  if (!store) return null;
  const rec = {
    data: JSON.parse(JSON.stringify(data)),
    at: Number(at) || Number(now) || Date.now(),
    buildId: String(buildId || 'dev'),
    baseRevision: Number(base.revision) || 0,
    baseSavedAt: Number(base.savedAt) || 0,
  };
  try {
    store.setItem(pendingKey(session), JSON.stringify(rec));
  } catch {
    return null;
  }
  return rec;
}

export function readPendingSave(session) {
  const store = storage();
  if (!store || !session) return null;
  try {
    const raw = JSON.parse(store.getItem(pendingKey(session)) || 'null');
    if (!raw || typeof raw !== 'object' || !raw.data || typeof raw.data !== 'object') return null;
    return {
      data: raw.data,
      at: Number(raw.at) || 0,
      buildId: String(raw.buildId || ''),
      baseRevision: Number(raw.baseRevision) || 0,
      baseSavedAt: Number(raw.baseSavedAt) || 0,
    };
  } catch {
    return null;
  }
}

export function clearPendingSave(session) {
  const store = storage();
  if (!store || !session) return;
  try { store.removeItem(pendingKey(session)); } catch { /* ignore */ }
}

/**
 * Whether a pending tab-close copy may be uploaded.
 * `remote` is the account-load payload (revision + savedAt). Missing remote is
 * treated as 0/0 so a first hunt based on empty still uploads once.
 */
export function decidePendingSave(pending, remote, now = Date.now()) {
  if (!pending?.data) return { action: 'none' };
  const age = Number(now) - Number(pending.at);
  if (!Number.isFinite(pending.at) || pending.at <= 0 || age > PENDING_TTL_MS) {
    return { action: 'discard', reason: 'expired' };
  }
  const remoteRev = Number(remote?.revision) || 0;
  const remoteAt = Number(remote?.savedAt) || 0;
  const baseRev = Number(pending.baseRevision) || 0;
  const baseAt = Number(pending.baseSavedAt) || 0;
  if (remoteRev !== baseRev || remoteAt !== baseAt) {
    return { action: 'discard', reason: 'cloud_changed' };
  }
  return { action: 'upload', reason: 'same_base' };
}

export function takePendingOnLoad(session, remote, now = Date.now()) {
  const pending = readPendingSave(session);
  const decision = decidePendingSave(pending, remote, now);
  if (decision.action === 'discard') clearPendingSave(session);
  return { ...decision, pending: decision.action === 'upload' ? pending : null };
}

/** Drop the pending copy only when this accepted save is that copy. */
export function clearPendingIfAccepted(session, data) {
  const rec = readPendingSave(session);
  if (!rec) return false;
  if (Number(rec.data?.savedAt) !== Number(data?.savedAt)) return false;
  clearPendingSave(session);
  return true;
}
