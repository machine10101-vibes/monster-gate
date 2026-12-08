/**
 * Tiny first-paint helpers for the title portal. Kept out of the interactive
 * chunk so boot.js can decide poster-vs-canvas without loading the drawer.
 */

export const PORTAL_IDLE_TIMEOUT_MS = 2200;
export const PORTAL_MIN_FPS = 24;
export const PORTAL_FPS_PROBE_FRAMES = 12;
/** Interactive portal chunk budget, gzipped. */
export const PORTAL_CHUNK_BUDGET_GZIP = 50 * 1024;
export const PHONE_FOLDS = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
];

export function prefersReducedMotion(matchMediaFn = globalThis.matchMedia) {
  try {
    return !!matchMediaFn?.('(prefers-reduced-motion: reduce)')?.matches;
  } catch {
    return false;
  }
}

export function isCoarsePointer(matchMediaFn = globalThis.matchMedia) {
  try {
    return !!matchMediaFn?.('(pointer: coarse), (max-width: 700px)')?.matches;
  } catch {
    return false;
  }
}

/** Low-memory / low-core / data-saver devices stay on the still poster. */
export function isLowEndDevice(nav = typeof navigator !== 'undefined' ? navigator : null) {
  if (!nav) return false;
  const cores = Number(nav.hardwareConcurrency);
  if (Number.isFinite(cores) && cores > 0 && cores <= 2) return true;
  const mem = Number(nav.deviceMemory);
  if (Number.isFinite(mem) && mem > 0 && mem <= 2) return true;
  try {
    if (nav.connection?.saveData) return true;
  } catch {
    /* ignore */
  }
  return false;
}

export function canvas2dOk(canvas) {
  try {
    return !!canvas?.getContext?.('2d');
  } catch {
    return false;
  }
}

export function shouldUsePoster(opts = {}) {
  if (opts.reducedMotion ?? prefersReducedMotion(opts.matchMedia)) return true;
  if (opts.lowEnd ?? isLowEndDevice(opts.navigator)) return true;
  if (opts.canvasOk === false) return true;
  return false;
}

export function portalFps(times) {
  if (!times || times.length < 2) return Infinity;
  const span = times[times.length - 1] - times[0];
  if (!(span > 0)) return Infinity;
  return ((times.length - 1) / span) * 1000;
}

export function shouldDropForFps(fps) {
  return Number.isFinite(fps) && fps < PORTAL_MIN_FPS;
}

/**
 * Run `load` after the page is interactive: idle callback, else window load.
 * Tests inject requestIdleCallback / window / document.
 */
export function schedulePortalRuntime(load, opts = {}) {
  if (typeof load !== 'function') return 0;
  if (opts.immediate) {
    void load();
    return 0;
  }
  const timeout = opts.timeout ?? PORTAL_IDLE_TIMEOUT_MS;
  const idle = opts.requestIdleCallback || globalThis.requestIdleCallback;
  if (typeof idle === 'function') {
    return idle(() => { void load(); }, { timeout });
  }
  const win = opts.window || (typeof window !== 'undefined' ? window : globalThis);
  const doc = opts.document || (typeof document !== 'undefined' ? document : null);
  const later = () => {
    const delay = opts.setTimeout || globalThis.setTimeout;
    if (typeof delay === 'function') delay(() => { void load(); }, 0);
    else void load();
  };
  if (!doc || doc.readyState === 'complete') {
    later();
    return 0;
  }
  win.addEventListener?.('load', later, { once: true });
  return 0;
}
