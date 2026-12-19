/**
 * The landing hero's 3D tour: the game's own world, shown in a frame of /play/?embed=tour.
 * The landing page itself still never loads the game bundle or opens a socket; the frame is a separate
 * document. The tour is the only hero: there is no fallback poster page. If the frame fails or stalls it is
 * reloaded, and after that the Gate loader offers "Try again" and "Enter the Gate" (/play/).
 */

export const TOUR_SRC = '/play/?embed=tour';
/** Before the frame's first word the game code is still downloading: a slow phone network gets this long. */
export const TOUR_FIRST_WORD_MS = 120000;
/** After that, no word from the frame (progress or ready) for this long counts as a stall. */
export const TOUR_STALL_MS = 90000;
/** Between the game's own milestones the bar creeps on by itself, never past the next milestone's reach. */
export const TOUR_CREEP_AHEAD = 0.14;
export const TOUR_CREEP_MS = 200;
/** Reloads of the frame before the loader offers its buttons. */
export const TOUR_RETRIES = 2;
/**
 * Set while the tour loads or runs, cleared when the visitor leaves the page (pagehide). Found still set when the
 * landing starts, it means the last landing ended without being left: iPad Safari and Brave restart a tab whose
 * memory peaks, with no error to catch, and the tour (the game's world, in a frame) is the landing's heaviest part.
 */
export const TOUR_RUN_KEY = 'mg-tour-run';
/** The light tour: Low quality, no multisampling (see Showcase.liteTour). */
export const TOUR_LITE = 'lite=1';
/**
 * Kept on the device (localStorage) once the full tour has restarted a page there, so later visits start light
 * and do not crash once first. Forgotten after TOUR_HEAVY_DAYS, so a browser update gets the full tour again.
 */
export const TOUR_HEAVY_KEY = 'mg-tour-heavy';
export const TOUR_HEAVY_DAYS = 30;

/** Whether this device has restarted a page under the full tour, recently enough to still count. */
export function tourTooHeavy(memory, now = Date.now()) {
  try {
    const raw = memory?.getItem?.(TOUR_HEAVY_KEY);
    if (!raw) return false;
    const t = Number(JSON.parse(raw)?.t) || 0;
    return t > 0 && now - t < TOUR_HEAVY_DAYS * 86400000;
  } catch {
    return false;
  }
}

/** What the last landing's tour was doing when that page ended without being left, or null. */
export function readTourRun(storage) {
  try {
    const raw = storage?.getItem?.(TOUR_RUN_KEY);
    if (!raw) return null;
    const run = JSON.parse(raw);
    return run && typeof run === 'object' ? run : null;
  } catch {
    return null;
  }
}

function sessionOf(win) {
  try { return win.sessionStorage || null; } catch { return null; }
}

function localOf(win) {
  try { return win.localStorage || null; } catch { return null; }
}

/**
 * Frame the tour in the hero. Returns { frame, stop, retry } or null when there is nothing to mount on.
 * The frame stays invisible until it says it is ready; meanwhile the hero shows the giant Gate with an
 * "Opening the Gate" loader, fed by the game's own load progress.
 */
/** How a page key pressed inside the tour scrolls the landing page: pixels, 'start', 'end' or 0. */
export function tourKeyScroll(key, viewport = 800) {
  const page = Math.round(viewport * 0.85);
  switch (key) {
    case 'ArrowDown': return 80;
    case 'ArrowUp': return -80;
    case 'PageDown': return page;
    case 'PageUp': return -page;
    case 'Home': return 'start';
    case 'End': return 'end';
    default: return 0;
  }
}

export function mountTour(root, {
  win = globalThis.window,
  onLive,
  onStuck,
  stallMs = TOUR_STALL_MS,
  firstWordMs = TOUR_FIRST_WORD_MS,
  retries = TOUR_RETRIES,
  creepMs = TOUR_CREEP_MS,
  storage = sessionOf(win),
  memory = localOf(win),
  onRestart,
  now = () => Date.now(),
} = {}) {
  const hero = root?.getElementById?.('hero');
  const stage = root?.getElementById?.('hero-stage');
  if (!hero || !stage || !win) return null;

  let frame = null;
  let timer = null;
  let io = null;
  let attempt = 0;
  let live = false;
  let stopped = false;
  // The last landing on this tab ended while its tour loaded or ran: start this one light, and if the light one
  // went the same way, do not start it by itself again (the buttons still offer it).
  const restart = readTourRun(storage);
  // The full tour restarted this page: remember it on the device, so the next visits start light from the first.
  if (restart && !restart.lite) {
    try { memory?.setItem?.(TOUR_HEAVY_KEY, JSON.stringify({ t: now() })); } catch { /* private mode */ }
  }
  let lite = !!restart || tourTooHeavy(memory, now());
  const heavyEvenLight = !!restart?.lite;
  const mark = (stage) => {
    try { storage?.setItem?.(TOUR_RUN_KEY, JSON.stringify({ stage, lite, t: now() })); } catch { /* private mode */ }
  };
  const unmark = () => {
    try { storage?.removeItem?.(TOUR_RUN_KEY); } catch { /* private mode */ }
  };

  // The page carries the loader itself (index.html), so it shows before this script arrives; take that one over.
  // A page without it gets one made here.
  let loader = root.getElementById?.('hero-tour-load') || null;
  if (!loader) {
    loader = root.createElement('div');
    loader.className = 'hero-tour-load';
    loader.setAttribute('role', 'status');
    loader.innerHTML = '<b>Opening the Gate</b><i><u></u></i><small>Loading the 3D tour</small>'
      + '<span class="hero-tour-actions" hidden>'
      + '<button type="button" class="btn play hero-tour-retry">Try again</button>'
      + '<a class="btn ghost hero-tour-enter" href="/play/">Enter the Gate</a>'
      + '</span>';
  }
  const fill = loader.querySelector('u');
  const title = loader.querySelector('b');
  const note = loader.querySelector('small');
  const actions = loader.querySelector('.hero-tour-actions');
  // `reported` is the game's own progress (it only moves forward); `shown` creeps toward a little past it, so the
  // bar never sits still while the game downloads or builds a big piece of the world.
  let reported = 0.04;
  let shown = 0.04;
  let heard = false;
  let creep = null;
  const paint = () => { if (fill) fill.style.width = `${(Math.max(0.04, Math.min(1, shown)) * 100).toFixed(1)}%`; };
  const setFill = (p) => {
    reported = Math.max(reported, Math.min(1, p));
    shown = Math.max(shown, reported);
    paint();
  };
  const resetFill = () => { reported = 0.04; shown = 0.04; paint(); };
  const tick = () => {
    if (live) return;
    const cap = Math.min(0.97, reported + TOUR_CREEP_AHEAD);
    if (shown < cap) { shown += (cap - shown) * 0.025; paint(); }
  };
  paint();
  hero.classList.add('tour-loading');
  root.documentElement?.classList?.add('tour-pending');

  const arm = () => {
    clearTimeout(timer);
    timer = setTimeout(() => fail(), heard ? stallMs : firstWordMs);
  };

  const dropFrame = () => {
    if (!frame) return;
    frame.remove();
    frame = null;
  };

  const showStuck = () => {
    clearTimeout(timer);
    clearInterval(creep);
    dropFrame();
    hero.classList.add('tour-stuck');
    if (title) title.textContent = 'The Gate is not opening';
    if (note) note.textContent = 'The 3D tour could not load here.';
    if (actions) actions.hidden = false;
    unmark();
    onStuck?.();
  };

  const start = () => {
    dropFrame();
    live = false;
    hero.classList.remove('tour-stuck', 'has-tour');
    hero.classList.add('tour-loading');
    if (title) title.textContent = 'Opening the Gate';
    if (note) note.textContent = attempt ? 'Retrying the 3D tour' : 'Loading the 3D tour';
    if (actions) actions.hidden = true;
    heard = false;
    resetFill();
    clearInterval(creep);
    creep = setInterval(tick, creepMs);
    frame = root.createElement('iframe');
    frame.id = 'hero-tour';
    frame.className = 'hero-tour';
    frame.title = 'Monster Gate: an interactive 3D tour of the game';
    frame.setAttribute('allow', 'fullscreen');
    frame.setAttribute('loading', 'eager');
    frame.src = `${TOUR_SRC}${lite ? `&${TOUR_LITE}` : ''}${attempt ? `&try=${attempt}` : ''}`;
    stage.insertBefore(frame, loader.parentNode === stage ? loader : null);
    mark('loading');
    arm();
  };

  function fail() {
    if (stopped || live) return;
    if (attempt < retries) {
      attempt += 1;
      start();
    } else {
      showStuck();
    }
  }

  const onMessage = (e) => {
    if (!frame || e.origin !== win.location.origin || e.source !== frame.contentWindow) return;
    const type = e.data?.type;
    if (type === 'mg-tour-ready') {
      clearTimeout(timer);
      clearInterval(creep);
      live = true;
      setFill(1);
      frame.classList.add('is-ready');
      hero.classList.add('has-tour');
      hero.classList.remove('tour-loading');
      mark('live');
      onLive?.();
    } else if (type === 'mg-tour-progress') {
      heard = true;
      setFill(Number(e.data.p) || 0);
      if (note && typeof e.data.t === 'string' && e.data.t) note.textContent = e.data.t.slice(0, 60);
      if (!live) arm();
    } else if (type === 'mg-tour-failed') {
      fail();
    } else if (type === 'mg-tour-scroll') {
      // The wheel or an upright swipe over the tour: the frame cannot scroll this page, so it asks.
      const dy = Number(e.data.dy);
      if (Number.isFinite(dy) && dy) win.scrollBy?.({ top: Math.max(-4000, Math.min(4000, dy)), left: 0, behavior: 'auto' });
    } else if (type === 'mg-tour-key') {
      const top = tourKeyScroll(e.data.key, win.innerHeight || 800);
      if (top === 'start') win.scrollTo?.({ top: 0, behavior: 'smooth' });
      else if (top === 'end') win.scrollTo?.({ top: root.documentElement?.scrollHeight || 1e6, behavior: 'smooth' });
      else if (top) win.scrollBy?.({ top, left: 0, behavior: 'smooth' });
    }
  };
  win.addEventListener('message', onMessage);
  // Leaving the page (a link, a reload, the back/forward cache) is not a restart.
  win.addEventListener('pagehide', unmark);

  loader.querySelector('.hero-tour-retry')?.addEventListener('click', () => {
    attempt = 0;
    start();
  });

  // Off screen, the world stops drawing.
  if ('IntersectionObserver' in win) {
    io = new win.IntersectionObserver((entries) => {
      const visible = entries.some((en) => en.isIntersecting);
      try {
        frame?.contentWindow?.postMessage({ type: 'mg-tour-visible', visible }, win.location.origin);
      } catch { /* not loaded yet */ }
    }, { threshold: 0.05 });
    io.observe(hero);
  }

  if (loader.parentNode !== stage) stage.appendChild(loader);
  if (restart) {
    try { onRestart?.({ ...restart, secs: Math.round((now() - (Number(restart.t) || now())) / 1000) }); } catch { /* reporting only */ }
  }
  if (heavyEvenLight) {
    attempt = retries;
    showStuck();
    if (note) note.textContent = 'The 3D tour is too heavy for this device.';
  } else {
    start();
  }

  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    clearInterval(creep);
    io?.disconnect?.();
    win.removeEventListener('message', onMessage);
    win.removeEventListener('pagehide', unmark);
  };
  return {
    get frame() { return frame; },
    get lite() { return lite; },
    stop,
    retry: () => { attempt = 0; start(); },
  };
}
