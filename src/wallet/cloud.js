/**
 * The guild record on Supabase. The browser only talks to the hunter function.
 * Email accounts are Supabase Auth users. The publishable key only identifies the project.
 * Wallet-keyed hunter_sessions tokens cannot load or save a hunt.
 */

const TOKEN_KEY = 'monster-gate-cloud-token';

export const CONFIG_ATTEMPTS = 3;
export const CONFIG_BACKOFF_MS = [200, 500];

let configPromise = null;
let timer = 0;
let pending = null;
let inFlight = null;
let failStreak = 0;
export const CLOUD_RETRY_MS = 2000;
export const CLOUD_RETRY_CAP_MS = 30000;
export const ACCOUNT_PROGRESS_REGRESSED = 'account_progress_regressed';
export const SAVE_REFUSED_MSG = 'The account save was refused. Your hunt is still on this device.';
export const SAVE_REGRESSED_MSG = 'This hunt was not saved to the account because it would lose progress already stored. Your hunt is still on this device.';

let refusedPrint = '';
let refusedOwner = '';

function refusedStoreKey(session) {
  return `mg-cloud-refused:${session?.userId || session?.address || ''}`;
}

function nums(obj) {
  const out = {};
  if (!obj || typeof obj !== 'object') return out;
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
  }
  return out;
}

function sortedMap(obj) {
  const out = {};
  if (!obj || typeof obj !== 'object') return out;
  for (const k of Object.keys(obj).sort()) {
    const v = obj[k];
    if (v === null || v === undefined || v === 0 || v === false) continue;
    out[k] = v && typeof v === 'object' ? JSON.stringify(v) : v;
  }
  return out;
}

/**
 * The hunt fields a retry must wait for after a refused save: progression plus what the hunter owns
 * (gold, inventory, storage and gear). Position and other pose ticks are ignored, so standing around
 * never resends a refused hunt.
 */
export function huntGuardPrint(data) {
  const list = Array.isArray(data?.roster?.chars) ? data.roster.chars : [];
  const rows = list.map((c) => {
    const h = c?.hunt && typeof c.hunt === 'object' ? c.hunt : {};
    const learned = Object.entries(h.skills?.learned || {}).filter(([, v]) => v === true).map(([k]) => k).sort();
    const crafted = Object.entries(h.crafted || {}).filter(([, v]) => v === true).map(([k]) => k).sort();
    const portals = [...(Array.isArray(h.portals) ? h.portals : [])].map(String).sort();
    return {
      id: c.id,
      xp: nums(h.xp),
      kills: nums(h.kills),
      rank: Number(h.hunter?.rank) || 0,
      classId: h.skills?.classId || '',
      learned,
      crafted,
      portals,
      gold: String(h.gold ?? 0),
      goods: sortedMap(h.goods),
      stock: sortedMap(h.stock),
      materials: sortedMap(h.materials),
      storage: h.storage && typeof h.storage === 'object' ? JSON.stringify(h.storage) : '',
      armor: sortedMap(h.armor),
      weapon: h.weapon || '',
      upgrades: sortedMap(h.upgrades),
      enchants: sortedMap(h.enchants),
    };
  }).sort((a, b) => String(a.id).localeCompare(String(b.id)));
  return JSON.stringify(rows);
}

/** The guard's exact refusal text (supabase/functions/hunter). */
export const ACCOUNT_REGRESSED_ERROR = 'This hunt would lose progress already stored on the account.';

/**
 * True only when the guild says the hunt would lose stored progress. A plain 409 (another save landed
 * first) is not a refusal, whatever the timestamps say: it is merged and sent again.
 */
export function isAccountProgressRegressed(result) {
  if (!result) return false;
  return result.protected === true
    || result.code === ACCOUNT_PROGRESS_REGRESSED
    || result.error === ACCOUNT_REGRESSED_ERROR;
}

export function markSaveRefused(session, data) {
  refusedOwner = session?.userId || session?.address || '';
  refusedPrint = huntGuardPrint(data);
  try {
    localStorage.setItem(refusedStoreKey(session), JSON.stringify({
      at: Date.now(),
      print: refusedPrint,
      data,
      code: ACCOUNT_PROGRESS_REGRESSED,
    }));
  } catch { /* local hunt remains the copy */ }
}

export function saveStillRefused(session, data) {
  const owner = session?.userId || session?.address || '';
  if (!owner) return false;
  if (!refusedPrint || owner !== refusedOwner) {
    try {
      const raw = JSON.parse(localStorage.getItem(refusedStoreKey(session)) || 'null');
      if (raw?.print) {
        refusedPrint = raw.print;
        refusedOwner = owner;
      }
    } catch { /* no prior refusal */ }
  }
  return !!refusedPrint && owner === refusedOwner && huntGuardPrint(data) === refusedPrint;
}

/** Forget the refused hunt print and the copy kept on this device (the account took a newer hunt). */
export function resetRefusedSave(session) {
  const owner = session?.userId || session?.address || refusedOwner;
  forgetRefusedPrint();
  if (!owner) return;
  try { localStorage.removeItem(`mg-cloud-refused:${owner}`); } catch { /* ignore */ }
}

/** Forget only the in-memory print. The refused copy stays on this device for the next sign-in. */
export function forgetRefusedPrint() {
  refusedPrint = '';
  refusedOwner = '';
}

/** The hunt the account refused, kept on this device, or null. */
export function readRefusedCopy(session) {
  const owner = session?.userId || session?.address || '';
  if (!owner) return null;
  try {
    const raw = JSON.parse(localStorage.getItem(refusedStoreKey(session)) || 'null');
    if (!raw || typeof raw !== 'object' || !raw.data || typeof raw.data !== 'object') return null;
    return { at: Number(raw.at) || 0, data: raw.data, code: raw.code || '', print: raw.print || '' };
  } catch {
    return null;
  }
}

/** Logout may finish when the guild stored the hunt, or refused it (keep local). */
export function logoutCloudFinished(result) {
  if (!result || result.superseded) return false;
  if (result.refused || isAccountProgressRegressed(result)) return true;
  if (result.conflict) return false;
  if (result.taken) return false;
  return !!(result.revision && !result.error);
}

export function cloudRetryDelay(streak, base = CLOUD_RETRY_MS, cap = CLOUD_RETRY_CAP_MS) {
  const n = Math.max(1, Math.floor(Number(streak) || 1));
  return Math.min(cap, base * (2 ** (n - 1)));
}
const outboxKey = session => `mg-cloud-outbox:${session.userId || session.address}`;
function persist(job) {
  try { localStorage.setItem(outboxKey(job.session), JSON.stringify(job.data)); } catch { /* roster storage remains the fallback */ }
}
function acknowledge(job) {
  try { const key = outboxKey(job.session); if (localStorage.getItem(key) === JSON.stringify(job.data)) localStorage.removeItem(key); } catch { /* retry on next login */ }
}
if (typeof window !== 'undefined') window.addEventListener('online', () => { flushCloud(); });

function envOf(env) {
  return env ?? (typeof import.meta !== 'undefined' ? import.meta.env : undefined);
}

function envValue(name, env) {
  const src = envOf(env);
  return src && typeof src[name] === 'string' ? src[name].trim() : '';
}

export function acceptCloudUrl(url) {
  return /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(url);
}

function rejectServiceRole(key) {
  return /service_role/i.test(String(key || ''));
}

export function parseCloudJson(json) {
  const url = String(json?.url || '').trim().replace(/\/$/, '');
  const key = String(json?.key || json?.anonKey || '').trim();
  if (!url || !key || !acceptCloudUrl(url) || rejectServiceRole(key)) return { url: '', key: '' };
  return { url, key };
}

export function viteCloudConfig(env) {
  let url = '';
  let key = '';
  if (env) {
    url = envValue('VITE_SUPABASE_URL', env).replace(/\/$/, '');
    key = envValue('VITE_SUPABASE_ANON_KEY', env);
  } else {
    url = (typeof import.meta !== 'undefined' && import.meta.env && typeof import.meta.env.VITE_SUPABASE_URL === 'string'
      ? import.meta.env.VITE_SUPABASE_URL
      : '').trim().replace(/\/$/, '');
    key = (typeof import.meta !== 'undefined' && import.meta.env && typeof import.meta.env.VITE_SUPABASE_ANON_KEY === 'string'
      ? import.meta.env.VITE_SUPABASE_ANON_KEY
      : '').trim();
  }
  if (!url || !key || !acceptCloudUrl(url) || rejectServiceRole(key)) return { url: '', key: '' };
  return { url, key };
}

function emptyConfig() {
  return { url: '', key: '' };
}

async function fetchConfigOnce({ fetchFn, baseURI } = {}) {
  const fetchImpl = fetchFn || (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : null);
  if (!fetchImpl) return emptyConfig();
  const href = typeof baseURI === 'string' && baseURI
    ? new URL('supabase.json', baseURI).href
    : (typeof document !== 'undefined' ? new URL('supabase.json', document.baseURI).href : 'supabase.json');
  try {
    const res = await fetchImpl(href, { cache: 'no-store' });
    if (!res?.ok) return emptyConfig();
    const json = typeof res.json === 'function' ? await res.json() : {};
    return parseCloudJson(json);
  } catch {
    return emptyConfig();
  }
}

function waitMs(ms, sleep) {
  if (typeof sleep === 'function') return sleep(ms);
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Fetch supabase.json with retries. Empty results are never treated as success. */
export async function readCloudConfig(opts = {}) {
  const baked = viteCloudConfig(opts.env);
  if (baked.url && baked.key) return baked;
  const attempts = Math.max(1, Number(opts.attempts) || CONFIG_ATTEMPTS);
  let last = emptyConfig();
  for (let i = 0; i < attempts; i++) {
    last = await fetchConfigOnce(opts);
    if (last.url && last.key) return last;
    if (i < attempts - 1) await waitMs(CONFIG_BACKOFF_MS[Math.min(i, CONFIG_BACKOFF_MS.length - 1)], opts.sleep);
  }
  return last;
}

export function resetCloudConfig() {
  configPromise = null;
}

export function loadCloudConfig(opts = {}) {
  if (!opts.fresh && configPromise) return configPromise;
  const pending = readCloudConfig(opts).then((cfg) => {
    if (!cfg.url || !cfg.key) {
      if (configPromise === pending) configPromise = null;
      return cfg;
    }
    return cfg;
  }, (err) => {
    if (configPromise === pending) configPromise = null;
    throw err;
  });
  configPromise = pending;
  return pending;
}

export async function cloudEnabled() {
  const cfg = await loadCloudConfig();
  return !!(cfg.url && cfg.key);
}

/** Hunts sync only for email (including Klever-linked email) sessions. */
export function cloudHuntAllowed(session) {
  return session?.kind === 'email';
}

export function clearCloudToken() {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* already gone */
  }
}

export async function guildPost(body, keepalive = false) {
  const cfg = await loadCloudConfig();
  if (!cfg.url || !cfg.key) return null;
  const res = await fetch(`${cfg.url}/functions/v1/hunter`, {
    method: 'POST',
    keepalive,
    headers: {
      'content-type': 'application/json',
      apikey: cfg.key,
      authorization: `Bearer ${cfg.key}`,
    },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

/** Push this hunt. Email sessions only. A 409 means another device saved a newer one. */
export async function pushHunt(session, data, keepalive = false) {
  if (!cloudHuntAllowed(session)) return { error: true };
  const { pushEmailHunt } = await import('./account.js');
  return pushEmailHunt(session, data, keepalive);
}

/**
 * Keep every character. A hunt stays with whichever copy was saved later.
 * `push` reads `progress.data` when it runs.
 * `abandoned` means the player signed out before the write, so the local copy stands.
 */
export async function reconcileHunt(progress, remote, push) {
  if (typeof progress.mergeFrom === 'function') {
    const outcome = remote?.progress
      ? progress.mergeFrom(remote.progress)
      : {
        replaced: false,
        push: typeof progress.hasLocalProgress === 'function' ? progress.hasLocalProgress() : false,
        replacedIds: [],
      };
    if (remote?.revision) progress.revision = remote.revision || 0;
    if (!outcome.push) return { state: 'on', replaced: !!outcome.replaced };
    let pushed = await push();
    if (pushed?.abandoned) return { state: 'on', replaced: !!outcome.replaced, abandoned: true };
    if (pushed?.error) throw new Error('The guild record could not be saved.');
    if (pushed?.progress && typeof progress.mergeFrom === 'function') {
      const again = progress.mergeFrom(pushed.progress);
      progress.revision = pushed.revision || progress.revision || 0;
      if (again.push && !pushed.conflict) {
        pushed = await push();
        if (pushed?.abandoned) return { state: 'on', replaced: !!(outcome.replaced || again.replaced), abandoned: true };
        if (pushed?.error) throw new Error('The guild record could not be saved.');
        if (pushed?.progress) progress.mergeFrom(pushed.progress);
      }
      progress.revision = pushed?.revision || progress.revision || 0;
      return { state: 'on', replaced: !!(outcome.replaced || again.replaced) };
    }
    if (pushed?.conflict && pushed.progress) {
      const again = progress.mergeFrom(pushed.progress);
      progress.revision = pushed.revision || progress.revision || 0;
      return { state: 'on', replaced: !!(outcome.replaced || again.replaced) };
    }
    progress.revision = pushed?.revision || progress.revision || 0;
    return { state: 'on', replaced: !!outcome.replaced };
  }

  const localAt = Number(progress.data.savedAt) || 0;
  const remoteAt = Number(remote?.savedAt) || 0;
  if (remote?.progress && remoteAt > localAt) {
    progress.loadRaw(remote.progress);
    progress.revision = remote.revision || 0;
    progress.save(false);
    return { state: 'on', replaced: true };
  }
  const pushed = await push();
  if (pushed?.abandoned) return { state: 'on', replaced: false, abandoned: true };
  if (pushed?.error) throw new Error('The guild record could not be saved.');
  if (pushed?.conflict && pushed.progress) {
    progress.loadRaw(pushed.progress);
    progress.revision = pushed.revision || 0;
    progress.save(false);
    return { state: 'on', replaced: true };
  }
  progress.revision = pushed?.revision || progress.revision || 0;
  progress.save(false);
  return { state: 'on', replaced: false };
}

/**
 * Open the guild record and fold it into the roster on this device.
 * `gate.open` stops a write after the player has signed out.
 * A download that finishes is still applied.
 */
export async function syncHunt(session, progress, gate = { open: true }) {
  if (!cloudHuntAllowed(session)) {
    clearCloudToken();
    return { state: 'off', replaced: false };
  }
  const { syncEmailHunt } = await import('./account.js');
  return syncEmailHunt(session, progress, gate);
}

/** Durable, single-flight account save queue. */
export function schedulePush(session, data, onDone) {
  if (!cloudHuntAllowed(session)) return;
  if (saveStillRefused(session, data)) {
    onDone?.({
      error: true,
      conflict: true,
      protected: true,
      refused: true,
      code: ACCOUNT_PROGRESS_REGRESSED,
    });
    return;
  }
  const previous = pending;
  pending = { session, data: JSON.parse(JSON.stringify(data)), onDone };
  persist(pending);
  // A replaced job must never leave a logout confirmation waiting indefinitely.
  // The new snapshot remains in the durable outbox and will be sent next.
  if (previous) previous.onDone?.({ error: true, superseded: true });
  if (!timer && !inFlight) timer = setTimeout(flushCloud, 150);
}

export function flushCloud({ keepalive = false } = {}) {
  if (inFlight) return inFlight;
  clearTimeout(timer); timer = 0;
  const job = pending;
  if (!job) return Promise.resolve();
  pending = null;
  inFlight = Promise.resolve().then(() => pushHunt(job.session, job.data, keepalive === true)).then(result => {
    if (!result || result.error || result.conflict || !result.revision) {
      const regressed = isAccountProgressRegressed(result);
      if (result?.conflict || result?.taken) failStreak = 0;
      else failStreak += 1;
      if (regressed) {
        markSaveRefused(job.session, job.data);
        acknowledge(job);
      } else if (result?.conflict) {
        // Another save landed first. The caller merges the stored hunt and sends again.
        acknowledge(job);
      } else if (!result?.taken && !pending) pending = job;
      job.onDone?.({
        ...result,
        error: true,
        protected: regressed,
        code: regressed ? ACCOUNT_PROGRESS_REGRESSED : result?.code,
      });
    } else {
      failStreak = 0;
      acknowledge(job);
      resetRefusedSave(job.session);
      import('./pendingSave.js').then(({ clearPendingIfAccepted }) => {
        clearPendingIfAccepted(job.session, job.data);
      }).catch(() => {});
      job.onDone?.(result);
    }
  }).catch(err => {
    const expired = !!err?.expired;
    failStreak += 1;
    // An expired sign-in stays in the durable outbox and is sent after the next sign-in.
    if (expired) failStreak = 0;
    else if (err?.code !== 'taken' && !pending) pending = job;
    job.onDone?.({ error: true, taken: err?.code === 'taken', expired, message: err?.message });
  }).finally(() => {
    inFlight = null;
    if (pending) {
      const wait = pending === job ? cloudRetryDelay(failStreak) : 0;
      timer = setTimeout(flushCloud, wait);
    }
  });
  return inFlight;
}
