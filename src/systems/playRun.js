/**
 * What the game page was doing, kept in sessionStorage while it runs and cleared when the visitor leaves the page.
 * iPad Safari and Brave restart a tab whose memory peaks, with no error to catch (the owner's iPad restarted on
 * entering World 1). Found still set when the page starts, the mark says the last page ended without being left:
 * the game reports it to World 1's log and offers lower graphics. It never lowers them by itself.
 *
 * A mark also survives page ends that are not crashes. Chrome's Memory Saver unloads a background tab without a
 * pagehide and reloads it later (document.wasDiscarded), and a browser closed in the background brings the tab back
 * with its sessionStorage. So the mark notes whether the page was hidden, and only a page that ended while it was
 * being looked at counts as a crash (restartCause).
 *
 * On a computer the mark proves nothing. A browser closed (or a PC shut down) with the game on screen is not told to
 * leave the page: Chrome brings the tab back with the mark still in it, though nothing went wrong. A computer also
 * never reloads a tab that ran out of memory by itself, as an iPad does; the browser shows its own error page. So a
 * computer reports the restart and is never offered lower graphics.
 *
 * A duplicated tab copies the running tab's sessionStorage, mark included, while that tab is still running. Each mark
 * names its page (pid), and a new page that finds a mark asks the page it names whether it is still alive
 * (askPageAlive); a page that answers was not restarted.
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

/** Note on the mark whether the page is hidden (a tab in the background, a minimised window). */
export function notePlayRunHidden(storage, hidden, now = Date.now()) {
  const run = readPlayRun(storage);
  if (!run) return;
  try { storage.setItem(PLAY_RUN_KEY, JSON.stringify({ ...run, hidden: !!hidden, ht: now })); } catch { /* private mode */ }
}

/** The name of the channel running game pages answer on. */
export const PAGE_ALIVE_CHANNEL = 'mg-page-alive';
/** How long a new page waits for the page named in a mark to answer: long enough for a tab busy loading a zone. Only paid when a mark is found. */
export const PAGE_ALIVE_WAIT_MS = 1500;
/** How long a duplicated tab still listens for a late answer, and withdraws the pop-up if one comes. */
export const PAGE_ALIVE_LATE_MS = 30000;

const openChannel = () => (typeof BroadcastChannel === 'function' ? new BroadcastChannel(PAGE_ALIVE_CHANNEL) : null);

/** A running page answers "are you alive?" for its own id. Returns a function that stops answering. */
export function answerPageAlive(pid, open = openChannel) {
  let ch = null;
  try { ch = pid ? open() : null; } catch { ch = null; }
  if (!ch) return () => {};
  ch.onmessage = (e) => {
    if (e?.data?.ask === pid) {
      try { ch.postMessage({ alive: pid }); } catch { /* closing */ }
    }
  };
  return () => { try { ch.close(); } catch { /* closed */ } };
}

/**
 * Is the page with this id still running in another tab (a duplicated tab's original)? False when it cannot ask, or
 * when no answer comes in `wait` ms. A busy original (a slow PC, a heavy frame) can answer later: with `onLate`, this
 * keeps listening for `late` ms more and calls it if the answer comes then.
 */
export function askPageAlive(pid, { open = openChannel, wait = PAGE_ALIVE_WAIT_MS, late = 0, onLate = null } = {}) {
  let ch = null;
  try { ch = pid ? open() : null; } catch { ch = null; }
  if (!ch) return Promise.resolve(false);
  return new Promise((resolve) => {
    let settled = false;
    let lateTimer = null;
    const close = () => { try { ch.close(); } catch { /* closed */ } };
    const timer = setTimeout(() => {
      settled = true;
      resolve(false);
      if (late > 0 && typeof onLate === 'function') lateTimer = setTimeout(close, late);
      else close();
    }, wait);
    ch.onmessage = (e) => {
      if (e?.data?.alive !== pid) return;
      if (!settled) { settled = true; clearTimeout(timer); close(); resolve(true); return; }
      clearTimeout(lateTimer);
      close();
      onLate();
    };
    try { ch.postMessage({ ask: pid }); } catch { clearTimeout(timer); close(); settled = true; resolve(false); }
  });
}

/**
 * Why the last page ended without being left: 'duplicate' (it has not ended: this tab is a copy of a running one),
 * 'discarded' (the browser unloaded the tab itself), 'background' (it ended while hidden: a tab unloaded or a browser
 * closed in the background, not a crash in play), 'closed' (it ended on screen on a computer: almost always the
 * browser or the PC was shut), 'crash', or null.
 */
export function restartCause(run, { discarded = false, alive = false, computer = false } = {}) {
  if (!run) return null;
  if (alive) return 'duplicate';
  if (discarded) return 'discarded';
  if (run.hidden) return 'background';
  if (computer) return 'closed';
  return 'crash';
}

export function clearPlayRun(storage) {
  try { storage?.removeItem?.(PLAY_RUN_KEY); } catch { /* private mode */ }
}

/** The report line for a restart: the last mark, and how long before this load it was written. */
export function playRestartNote(run, now = Date.now()) {
  if (!run) return null;
  return { ...run, secs: Math.max(0, Math.round((now - (Number(run.t) || now)) / 1000)) };
}

/**
 * Offer Low graphics after a crash at any stage (loading, title, World 1, entering, in the world), unless the game
 * already runs on Low. A computer, or a page the browser unloaded or closed in the background, is not offered it. On
 * the owner's iPad most restarts came while loading or before entering, not only on entry.
 */
export function offerLowerGraphics(run, qualityId, context = {}) {
  return restartCause(run, context) === 'crash' && qualityId !== 'low';
}

/**
 * The offer waits on the device (localStorage) until the player answers it. A page restarting again before the
 * question is shown would otherwise erase it: each load writes its own mark over the last one.
 */
export const LOW_OFFER_KEY = 'mg-low-offer';

export function rememberLowOffer(memory, run, now = Date.now()) {
  try { memory?.setItem?.(LOW_OFFER_KEY, JSON.stringify({ stage: String(run?.stage || ''), t: now })); } catch { /* private mode */ }
}

export function pendingLowOffer(memory) {
  try {
    const raw = memory?.getItem?.(LOW_OFFER_KEY);
    if (!raw) return null;
    const offer = JSON.parse(raw);
    return offer && typeof offer === 'object' ? offer : null;
  } catch {
    return null;
  }
}

export function clearLowOffer(memory) {
  try { memory?.removeItem?.(LOW_OFFER_KEY); } catch { /* private mode */ }
}
