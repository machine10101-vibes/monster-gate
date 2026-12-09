/**
 * The landing hero's 3D tour: the game's own world, shown in a frame of /play/?embed=tour.
 * The landing page itself still never loads the game bundle or opens a socket; the frame is a separate
 * document. The tour is the only hero: there is no fallback poster page. If the frame fails or stalls it is
 * reloaded, and after that the Gate loader offers "Try again" and "Enter the Gate" (/play/).
 */

export const TOUR_SRC = '/play/?embed=tour';
/** No word from the frame (progress or ready) for this long counts as a stall. */
export const TOUR_STALL_MS = 60000;
/** Reloads of the frame before the loader offers its buttons. */
export const TOUR_RETRIES = 2;

/**
 * Frame the tour in the hero. Returns { frame, stop, retry } or null when there is nothing to mount on.
 * The frame stays invisible until it says it is ready; meanwhile the hero shows the giant Gate with an
 * "Opening the Gate" loader, fed by the game's own load progress.
 */
export function mountTour(root, {
  win = globalThis.window,
  onLive,
  onStuck,
  stallMs = TOUR_STALL_MS,
  retries = TOUR_RETRIES,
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

  const loader = root.createElement('div');
  loader.className = 'hero-tour-load';
  loader.setAttribute('role', 'status');
  loader.innerHTML = '<b>Opening the Gate</b><i><u></u></i><small>Loading the 3D tour</small>'
    + '<span class="hero-tour-actions" hidden>'
    + '<button type="button" class="btn play hero-tour-retry">Try again</button>'
    + '<a class="btn ghost hero-tour-enter" href="/play/">Enter the Gate</a>'
    + '</span>';
  const fill = loader.querySelector('u');
  const title = loader.querySelector('b');
  const note = loader.querySelector('small');
  const actions = loader.querySelector('.hero-tour-actions');
  const setFill = (p) => { if (fill) fill.style.width = `${Math.round(Math.max(0.04, Math.min(1, p)) * 100)}%`; };
  setFill(0.04);
  hero.classList.add('tour-loading');
  root.documentElement?.classList?.add('tour-pending');

  const arm = () => {
    clearTimeout(timer);
    timer = setTimeout(() => fail(), stallMs);
  };

  const dropFrame = () => {
    if (!frame) return;
    frame.remove();
    frame = null;
  };

  const showStuck = () => {
    clearTimeout(timer);
    dropFrame();
    hero.classList.add('tour-stuck');
    if (title) title.textContent = 'The Gate is not opening';
    if (note) note.textContent = 'The 3D tour could not load here.';
    if (actions) actions.hidden = false;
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
    setFill(0.04);
    frame = root.createElement('iframe');
    frame.id = 'hero-tour';
    frame.className = 'hero-tour';
    frame.title = 'Monster Gate: an interactive 3D tour of the game';
    frame.setAttribute('allow', 'fullscreen');
    frame.setAttribute('loading', 'eager');
    frame.src = attempt ? `${TOUR_SRC}&try=${attempt}` : TOUR_SRC;
    stage.insertBefore(frame, loader.parentNode === stage ? loader : null);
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
      live = true;
      frame.classList.add('is-ready');
      hero.classList.add('has-tour');
      hero.classList.remove('tour-loading');
      onLive?.();
    } else if (type === 'mg-tour-progress') {
      setFill(Number(e.data.p) || 0);
      if (!live) arm();
    } else if (type === 'mg-tour-failed') {
      fail();
    }
  };
  win.addEventListener('message', onMessage);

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

  stage.appendChild(loader);
  start();

  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    io?.disconnect?.();
    win.removeEventListener('message', onMessage);
  };
  return {
    get frame() { return frame; },
    stop,
    retry: () => { attempt = 0; start(); },
  };
}
