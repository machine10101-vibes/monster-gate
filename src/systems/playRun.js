/**
 * What the game page was doing, kept in sessionStorage while it runs and cleared when the visitor leaves the page.
 * iPad Safari and Brave restart a tab whose memory peaks, with no error to catch (the owner's iPad restarted on
 * entering World 1). Found still set when the page starts, the mark says the last page ended without being left:
 * the game reports it to World 1's log and offers lower graphics. It never lowers them by itself.
 */

export const PLAY_RUN_KEY = 'mg-play-run';
/** How often the mark is refreshed during a hunt, with the renderer's counts. */
export const PLAY_RUN_REFRESH_MS = 10000;

export function readPlayRun(storage) {
  try {
    const raw = storage?.getItem?.(PLAY_RUN_KEY);
    if (!raw) return null;
    const run = JSON.parse(raw);
    return run && typeof run === 'object' && typeof run.stage === 'string' ? run : null;
  } catch {
    return null;
  }
}

export function markPlayRun(storage, stage, info = {}, now = Date.now()) {
  try { storage?.setItem?.(PLAY_RUN_KEY, JSON.stringify({ stage, t: now, ...info })); } catch { /* private mode */ }
}

export function clearPlayRun(storage) {
  try { storage?.removeItem?.(PLAY_RUN_KEY); } catch { /* private mode */ }
}

/** The report line for a restart: the last mark, and how long before this load it was written. */
export function playRestartNote(run, now = Date.now()) {
  if (!run) return null;
  return { ...run, secs: Math.max(0, Math.round((now - (Number(run.t) || now)) / 1000)) };
}

/** Offer Low graphics after a restart while entering or in the world, unless the game already runs on Low. */
export function offerLowerGraphics(run, qualityId) {
  return !!run && (run.stage === 'entering' || run.stage === 'world') && qualityId !== 'low';
}
