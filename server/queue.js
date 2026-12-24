/**
 * World 1 join queue. Isolated from world.js so other in-flight server
 * branches can rebase without fighting a large hello() diff.
 *
 * Cap is WORLD_MAX_PLAYERS (default 40 on a Render Starter instance).
 * Staff skip the queue and do not occupy a cap slot (`public.support_staff`).
 */

export const DEFAULT_WORLD_MAX_PLAYERS = 40;
export const DEFAULT_QUEUE_GRACE_MS = 120_000;
export const DEFAULT_IDLE_KICK_MS = 15 * 60_000;
export const DEFAULT_IDLE_KICK_LEGACY_MS = 0;
export const DEFAULT_MAX_CONN_PER_IP = 4;
export const IDLE_WARNING_LEAD_MS = 60_000;
export const QUEUE_STATUS_THROTTLE_MS = 5_000;
export const ETA_OPEN_SAMPLES = 9;
export const STAFF_CACHE_MS = 60_000;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const IDLE_IGNORE = new Set(['ping', 'pong', 'hello', 'queue_leave', 'queue_status', 'pvp_status']);

export function parseEnvInt(raw, fallback) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.floor(n);
}

export function parseWorldMaxPlayers(env = process.env, override) {
  if (override != null && Number.isFinite(Number(override))) return Math.max(0, Math.floor(Number(override)));
  return parseEnvInt(env?.WORLD_MAX_PLAYERS, DEFAULT_WORLD_MAX_PLAYERS);
}

export function parseQueueGraceMs(env = process.env, override) {
  if (override != null && Number.isFinite(Number(override))) return Math.max(0, Math.floor(Number(override)));
  return parseEnvInt(env?.QUEUE_GRACE_MS, DEFAULT_QUEUE_GRACE_MS);
}

export function parseIdleKickMs(env = process.env, override) {
  if (override != null && Number.isFinite(Number(override))) return Math.max(0, Math.floor(Number(override)));
  return parseEnvInt(env?.IDLE_KICK_MS, DEFAULT_IDLE_KICK_MS);
}

export function parseIdleKickLegacyMs(env = process.env, override) {
  if (override != null && Number.isFinite(Number(override))) return Math.max(0, Math.floor(Number(override)));
  return parseEnvInt(env?.IDLE_KICK_LEGACY_MS, DEFAULT_IDLE_KICK_LEGACY_MS);
}

export function parseMaxConnPerIp(env = process.env, override) {
  if (override != null && Number.isFinite(Number(override))) return Math.max(0, Math.floor(Number(override)));
  return parseEnvInt(env?.MAX_CONN_PER_IP, DEFAULT_MAX_CONN_PER_IP);
}

export function normalizeIp(raw) {
  let ip = String(raw || '').trim().toLowerCase();
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (ip === '::1') ip = '127.0.0.1';
  return ip;
}

export function clientIp(req) {
  const xf = req?.headers?.['x-forwarded-for'];
  if (typeof xf === 'string' && xf.trim()) return normalizeIp(xf.split(',')[0]);
  return normalizeIp(req?.socket?.remoteAddress || req?.connection?.remoteAddress || '');
}

/** Live sockets (in-world, queued, and pre-hello) counted toward MAX_CONN_PER_IP. */
export function createConnTracker({ maxPerIp = DEFAULT_MAX_CONN_PER_IP } = {}) {
  const byIp = new Map();
  function count(ip) {
    return byIp.get(normalizeIp(ip))?.size || 0;
  }
  function add(session) {
    const ip = normalizeIp(session?.ip);
    if (!ip) return;
    let set = byIp.get(ip);
    if (!set) {
      set = new Set();
      byIp.set(ip, set);
    }
    set.add(session);
  }
  function remove(session) {
    const ip = normalizeIp(session?.ip);
    const set = byIp.get(ip);
    if (!set) return;
    set.delete(session);
    if (!set.size) byIp.delete(ip);
  }
  function allowed(ip) {
    if (maxPerIp <= 0) return true;
    return count(ip) < maxPerIp;
  }
  return { maxPerIp, count, add, remove, allowed };
}

function staffUserId(userId) {
  const id = String(userId || '').trim().toLowerCase();
  return UUID_RE.test(id) ? id : '';
}

/**
 * Staff/support accounts skip the join queue and do not count against WORLD_MAX_PLAYERS.
 * Live worlds look up `public.support_staff` through the persistence adapter
 * (Supabase service-role client). Results are cached ~60s. Lookup errors fail
 * closed (not staff). `peek` is the sync gate occupied()/hasRoom() use after a
 * hello has already resolved `isStaff`.
 */
export function createStaffLookup(opts = {}) {
  const now = opts.now || (() => Date.now());
  const ttlMs = opts.ttlMs != null ? Math.max(0, Math.floor(Number(opts.ttlMs))) : STAFF_CACHE_MS;
  const lookup = typeof opts.lookup === 'function' ? opts.lookup : null;
  const cache = new Map();
  const inflight = new Map();

  function peek(userId) {
    const id = staffUserId(userId);
    if (!id) return false;
    const hit = cache.get(id);
    if (!hit) return false;
    if (ttlMs && now() - hit.at >= ttlMs) {
      cache.delete(id);
      return false;
    }
    return hit.staff;
  }

  async function query(id) {
    if (!lookup) {
      cache.set(id, { staff: false, at: now() });
      return false;
    }
    try {
      const staff = !!(await lookup(id));
      cache.set(id, { staff, at: now() });
      return staff;
    } catch {
      cache.set(id, { staff: false, at: now() });
      return false;
    }
  }

  async function isStaff(userId) {
    const id = staffUserId(userId);
    if (!id) return false;
    const hit = cache.get(id);
    if (hit && (!ttlMs || now() - hit.at < ttlMs)) return hit.staff;
    if (inflight.has(id)) return inflight.get(id);
    const pending = query(id).finally(() => inflight.delete(id));
    inflight.set(id, pending);
    return pending;
  }

  return { isStaff, peek, cache, ttlMs };
}

/** Heartbeats do not count; standing still does not count. */
export function isMeaningfulInput(msg, session) {
  const type = msg?.type;
  if (!type || IDLE_IGNORE.has(type)) return false;
  if (type === 'move') {
    const dx = Math.abs(Number(msg.x) - Number(session?.x || 0));
    const dz = Math.abs(Number(msg.z) - Number(session?.z || 0));
    const moving = Number(msg.move) > 0.05;
    const anim = msg.anim;
    const acting = anim && anim !== 0 && anim !== 'idle' && anim !== '0';
    return moving || !!acting || dx > 0.25 || dz > 0.25;
  }
  return true;
}

export function createJoinQueue(opts = {}) {
  const env = opts.env || process.env;
  const now = opts.now || (() => Date.now());
  const staffFn = typeof opts.isStaff === 'function' ? opts.isStaff : () => false;
  const maxPlayers = parseWorldMaxPlayers(env, opts.maxPlayers);
  const graceMs = parseQueueGraceMs(env, opts.graceMs);
  const idleKickMs = parseIdleKickMs(env, opts.idleKickMs);
  const idleKickLegacyMs = parseIdleKickLegacyMs(env, opts.idleKickLegacyMs);
  const idleWarningMs = opts.idleWarningMs != null
    ? Math.max(0, Math.floor(Number(opts.idleWarningMs)))
    : (idleKickMs > IDLE_WARNING_LEAD_MS ? idleKickMs - IDLE_WARNING_LEAD_MS : 0);
  const statusThrottleMs = opts.statusThrottleMs != null
    ? Math.max(0, Math.floor(Number(opts.statusThrottleMs)))
    : QUEUE_STATUS_THROTTLE_MS;
  const onStatus = opts.onStatus;

  const waiting = [];
  const byUser = new Map();
  const pending = new Set();
  const slotOpens = [];
  let statusSeq = 0;

  function staff(userId) {
    return staffFn(userId);
  }

  function occupied(players) {
    let n = pending.size;
    if (players) {
      for (const p of players.values()) {
        if (!p || p.gone || p.queued || p.staff) continue;
        if (staff(p.userId)) continue;
        n += 1;
      }
    }
    return n;
  }

  function hasRoom(players) {
    if (maxPlayers <= 0) return true;
    return occupied(players) < maxPlayers;
  }

  function entry(userId) {
    return byUser.get(String(userId || '').toLowerCase()) || null;
  }

  function positionOf(userId) {
    const id = String(userId || '').toLowerCase();
    const i = waiting.findIndex((row) => row.userId === id);
    return i < 0 ? 0 : i + 1;
  }

  function recordSlotOpen(at = now()) {
    slotOpens.push(at);
    while (slotOpens.length > ETA_OPEN_SAMPLES) slotOpens.shift();
  }

  function etaMinutes(position) {
    if (slotOpens.length < 2 || !position) return null;
    let sum = 0;
    for (let i = 1; i < slotOpens.length; i++) sum += slotOpens[i] - slotOpens[i - 1];
    const avg = sum / (slotOpens.length - 1);
    if (!Number.isFinite(avg) || avg <= 0) return null;
    return Math.max(0, Math.round((position * avg) / 60_000));
  }

  function statusPayload(row) {
    const position = positionOf(row.userId);
    if (!position) return null;
    return { position, etaMinutes: etaMinutes(position) };
  }

  function clearStatusTimer(row) {
    if (row.statusTimer) {
      clearTimeout(row.statusTimer);
      row.statusTimer = null;
    }
  }

  function pushStatus(row, force = false) {
    const payload = statusPayload(row);
    if (!payload || !row.session || row.disconnectedAt) return;
    const t = now();
    const elapsed = t - (row.lastStatusAt ?? 0);
    if (!force && row.lastStatusAt != null && elapsed < statusThrottleMs) {
      if (!row.statusTimer) {
        const wait = Math.max(1, statusThrottleMs - elapsed);
        const seq = ++statusSeq;
        row.statusTimer = setTimeout(() => {
          row.statusTimer = null;
          if (row.statusSeq !== seq) return;
          pushStatus(row, true);
        }, wait);
        row.statusTimer.unref?.();
        row.statusSeq = seq;
      }
      return;
    }
    clearStatusTimer(row);
    row.lastStatusAt = t;
    onStatus?.(row.session, payload);
  }

  function flushStatuses(force = false) {
    for (const row of waiting) pushStatus(row, force);
  }

  function enqueue(session, hello, ident) {
    const userId = String(ident.userId).toLowerCase();
    const existing = byUser.get(userId);
    if (existing) return attach(existing, session, hello, ident);
    const row = {
      userId,
      session,
      hello,
      ident,
      enqueuedAt: now(),
      disconnectedAt: 0,
      lastStatusAt: null,
      statusTimer: null,
    };
    session.queued = true;
    session.userId = userId;
    if (hello?.caps) session.caps = hello.caps;
    waiting.push(row);
    byUser.set(userId, row);
    return row;
  }

  function attach(row, session, hello, ident) {
    const previous = row.session;
    row.session = session;
    row.hello = hello;
    row.ident = ident;
    row.disconnectedAt = 0;
    session.queued = true;
    session.userId = row.userId;
    if (hello?.caps) session.caps = hello.caps;
    return previous && previous !== session ? previous : null;
  }

  function remove(row) {
    if (!row) return null;
    const i = waiting.indexOf(row);
    if (i >= 0) waiting.splice(i, 1);
    if (byUser.get(row.userId) === row) byUser.delete(row.userId);
    clearStatusTimer(row);
    pending.delete(row.userId);
    if (row.session) row.session.queued = false;
    return row;
  }

  function leave(userId) {
    return remove(entry(userId));
  }

  function markDisconnected(session, at = now()) {
    const row = session?.userId ? byUser.get(String(session.userId).toLowerCase()) : null;
    if (!row || row.session !== session) return null;
    row.disconnectedAt = at;
    clearStatusTimer(row);
    return row;
  }

  function expire(at = now()) {
    const dropped = [];
    for (const row of [...waiting]) {
      if (row.disconnectedAt && at - row.disconnectedAt >= graceMs) dropped.push(remove(row));
    }
    return dropped;
  }

  function peekConnected() {
    for (const row of waiting) {
      if (!row.disconnectedAt && row.session && !row.session.gone) return row;
    }
    return null;
  }

  /** Admit only the head, and only if they are connected. A grace hold keeps the place. */
  function takeHeadIfReady() {
    const row = waiting[0];
    if (!row) return null;
    if (row.disconnectedAt || !row.session || row.session.gone) return null;
    return remove(row);
  }

  function takeNextConnected() {
    return takeHeadIfReady();
  }

  function reserve(userId) {
    const id = String(userId || '').toLowerCase();
    if (!id || staff(id)) return false;
    pending.add(id);
    return true;
  }

  function release(userId) {
    pending.delete(String(userId || '').toLowerCase());
  }

  function kickMsFor(session) {
    return session?.caps?.idle ? idleKickMs : idleKickLegacyMs;
  }

  function idleAction(session, at = now()) {
    if (!session || session.gone || session.queued || !session.authed) return null;
    const kickMs = kickMsFor(session);
    if (!kickMs) return null;
    const last = session.lastInput ?? session.helloAt ?? at;
    const idle = at - last;
    if (idle >= kickMs) return 'kick';
    if (session.caps?.idle && idleWarningMs > 0 && idle >= idleWarningMs && !session.idleWarned) return 'warn';
    return null;
  }

  function stop() {
    for (const row of waiting) clearStatusTimer(row);
  }

  function entries() {
    return waiting.slice();
  }

  return {
    maxPlayers,
    graceMs,
    idleKickMs,
    idleKickLegacyMs,
    idleWarningMs,
    kickMsFor,
    statusThrottleMs,
    get size() { return waiting.length; },
    isStaff: staff,
    occupied,
    hasRoom,
    entry,
    positionOf,
    enqueue,
    attach,
    remove,
    leave,
    markDisconnected,
    expire,
    peekConnected,
    takeHeadIfReady,
    takeNextConnected,
    reserve,
    release,
    recordSlotOpen,
    etaMinutes,
    statusPayload,
    pushStatus,
    flushStatuses,
    idleAction,
    stop,
    entries,
  };
}
