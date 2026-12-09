/**
 * The landing hero's 3D tour: the game's own world, shown in a frame of /play/?embed=tour.
 * The landing page itself still never loads the game bundle or opens a socket; the frame is a separate
 * document that starts after the page has loaded and is dropped if it cannot run, leaving the poster and
 * the giant gate as they were.
 */

export const TOUR_SRC = '/play/?embed=tour';
export const TOUR_TIMEOUT_MS = 100000;

/** Whether this visitor should be handed the heavy frame at all. */
export function canShowTour({ reducedMotion = false, lowEnd = false, navigator: nav = globalThis.navigator } = {}) {
  if (reducedMotion || lowEnd) return false;
  const c = nav?.connection;
  if (c?.saveData) return false;
  if (/(^|-)2g$/.test(String(c?.effectiveType || ''))) return false;
  return true;
}

/**
 * Frame the tour in the hero. Returns { frame, stop } or null when there is nothing to mount on.
 * The frame stays invisible until it says it is ready; meanwhile the hero is dark with an "Opening the Gate"
 * loader, fed by the game's own load progress. The old poster and its copy are not shown first.
 */
export function mountTour(root, { win = globalThis.window, onLive, onGone, timeoutMs = TOUR_TIMEOUT_MS } = {}) {
  const hero = root?.getElementById?.('hero');
  const stage = root?.getElementById?.('hero-stage');
  if (!hero || !stage || !win) return null;

  const frame = root.createElement('iframe');
  frame.id = 'hero-tour';
  frame.className = 'hero-tour';
  frame.title = 'Monster Gate: an interactive 3D tour of the game';
  frame.setAttribute('allow', 'fullscreen');
  frame.setAttribute('loading', 'eager');
  let done = false;
  let timer = null;
  let io = null;

  const loader = root.createElement('div');
  loader.className = 'hero-tour-load';
  loader.setAttribute('role', 'status');
  loader.innerHTML = '<b>Opening the Gate</b><i><u></u></i><small>Loading the 3D tour</small>';
  const fill = loader.querySelector('u');
  const setFill = (p) => { if (fill) fill.style.width = `${Math.round(Math.max(0.04, Math.min(1, p)) * 100)}%`; };
  setFill(0.04);
  hero.classList.add('tour-loading');
  root.documentElement?.classList?.add('tour-pending');

  const gone = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    io?.disconnect?.();
    win.removeEventListener('message', onMessage);
    frame.remove();
    loader.remove();
    hero.classList.remove('has-tour', 'tour-loading');
    clearPending(root);
    onGone?.();
  };
  const onMessage = (e) => {
    if (e.origin !== win.location.origin || e.source !== frame.contentWindow) return;
    if (e.data?.type === 'mg-tour-ready') {
      clearTimeout(timer);
      frame.classList.add('is-ready');
      hero.classList.add('has-tour');
      hero.classList.remove('tour-loading');
      setTimeout(() => loader.remove(), 900);
      onLive?.();
    } else if (e.data?.type === 'mg-tour-progress') setFill(Number(e.data.p) || 0);
    else if (e.data?.type === 'mg-tour-failed') gone();
  };
  win.addEventListener('message', onMessage);
  timer = setTimeout(gone, timeoutMs);

  // Off screen, the world stops drawing.
  if ('IntersectionObserver' in win) {
    io = new win.IntersectionObserver((entries) => {
      const visible = entries.some((en) => en.isIntersecting);
      try {
        frame.contentWindow?.postMessage({ type: 'mg-tour-visible', visible }, win.location.origin);
      } catch { /* not loaded yet */ }
    }, { threshold: 0.05 });
    io.observe(hero);
  }

  frame.src = TOUR_SRC;
  stage.appendChild(frame);
  stage.appendChild(loader);
  return { frame, stop: gone };
}

/** Let the poster and the hero's copy show again: the tour is not coming (see the inline script in index.html). */
export function clearPending(root) {
  root?.documentElement?.classList?.remove('tour-pending');
}
