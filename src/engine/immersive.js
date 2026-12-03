/** Fullscreen + browser-chrome helpers for phones and iPad. */

export function isLandscape() {
  return window.innerWidth > window.innerHeight;
}

export function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

/**
 * iPhone, iPad, and iPadOS browsers that pretend to be a desktop Mac.
 * Brave on iPad does both: its desktop site is a Macintosh Safari string, and
 * Shields reports maxTouchPoints as 0, so a touch-count check never sees it.
 * The tab is killed and reloaded when the GPU budget is blown.
 */
export function detectIOS(nav, win = {}) {
  const ua = nav?.userAgent || '';
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  // iOS Chrome, Firefox, Edge and Opera are still WebKit and name themselves this way.
  if (/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)) return true;
  const points = nav?.maxTouchPoints || 0;
  const mac = nav?.platform === 'MacIntel' || /Macintosh/i.test(ua);
  if (points > 1 && mac) return true;
  // Present on iOS WebKit. Desktop Safari leaves it undefined.
  if (typeof nav?.standalone === 'boolean') return true;
  if (/Brave/i.test(ua) && /AppleWebKit\/605/i.test(ua)) return true;
  // iPadOS desktop site for every browser: a Mac user-agent, WebKit 605, and a real touch screen.
  // Shields may report zero touch points, so the event is the signal. Desktop Chrome is WebKit 537.
  const touch = points > 0 || 'ontouchend' in win || 'ontouchstart' in win;
  if (mac && touch && /AppleWebKit\/605/i.test(ua) && !/Chrome\/\d/.test(ua)) return true;
  return false;
}

export function isIOS() {
  return detectIOS(navigator, window);
}

/** iPad, including iPadOS Safari which presents itself as a desktop Mac. */
export function isTablet() {
  return detectTablet(navigator, window);
}

/**
 * iPad (or Android tablet) from a navigator. Brave on iPad shows a Mac user-agent and Shields hides
 * the touch-point count, so it is recognised the way detectIOS recognises it: an iOS device that is
 * not an iPhone is an iPad.
 */
export function detectTablet(nav, win = {}) {
  const ua = nav?.userAgent || '';
  if (/iPhone|iPod/i.test(ua) && !/iPad/i.test(ua)) return false;
  if (/iPad/i.test(ua)) return true;
  if (detectIOS(nav, win)) return true;
  const navigator = nav || {};
  const window = win || {};
  const points = navigator.maxTouchPoints || 0;
  if (points > 1 && (navigator.platform === 'MacIntel' || /Macintosh/i.test(ua))) return true;
  const touch = points > 1 || 'ontouchstart' in window;
  if (!touch) return false;
  const shortSide = Math.min(window.screen?.width || 0, window.screen?.height || 0);
  return shortSide >= 744;
}

function lockLandscape() {
  const pending = screen.orientation?.lock?.('landscape');
  pending?.catch?.(() => {});
}

function callFullscreen(el, opts) {
  const req = el.requestFullscreen || el.webkitRequestFullscreen || el.webkitRequestFullScreen;
  if (!req) return Promise.reject(new Error('unsupported'));
  try {
    const result = opts === undefined ? req.call(el) : req.call(el, opts);
    if (result && typeof result.then === 'function') return result;
    return isFullscreen() ? Promise.resolve() : Promise.reject(new Error('no fullscreen'));
  } catch (err) {
    return Promise.reject(err);
  }
}

/**
 * Hide the browser header. iPad Safari accepts this from a tap, and rejects
 * `navigationUI` on some versions, so a rejection is tried again without it.
 * Returns a promise that resolves true when the page is fullscreen.
 */
export function requestGameFullscreen(lock = false) {
  if (isFullscreen()) {
    if (lock) lockLandscape();
    return Promise.resolve(true);
  }
  const root = document.documentElement;
  const app = document.getElementById('app');
  const ask = (el) => callFullscreen(el, { navigationUI: 'hide' }).catch(() => callFullscreen(el));
  let pending = ask(root);
  if (app && app !== root) pending = pending.catch(() => ask(app));
  return pending.then(() => {
    if (lock) lockLandscape();
    return true;
  }).catch(() => false);
}

export function exitGameFullscreen() {
  if (!isFullscreen()) return;
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  try {
    const pending = exit?.call(document);
    pending?.catch?.(() => {});
  } catch {
    /* already leaving fullscreen */
  }
  try {
    screen.orientation?.unlock?.();
  } catch {
    /* unlock throws when nothing is locked */
  }
}

/** True when this browser can put the page in fullscreen at all (many iPad browsers cannot). */
export function fullscreenSupported(doc = document) {
  if (doc.fullscreenEnabled === false && doc.webkitFullscreenEnabled !== true) return false;
  const el = doc.documentElement;
  return !!(el?.requestFullscreen || el?.webkitRequestFullscreen || el?.webkitRequestFullScreen);
}

/**
 * iOS and iPadOS ignore `user-scalable=no`, so a pinch (or a double tap) zooms the page and the game
 * is drawn into a corner of a magnified screen. Block WebKit's pinch gestures and ctrl-wheel zoom;
 * text fields keep working. onZoom runs when the visual viewport's scale changes anyway.
 */
export function guardTouchZoom(doc = document, onZoom = () => {}) {
  const stop = (e) => {
    if (e.cancelable) e.preventDefault();
  };
  // Safari's proprietary pinch events: cancelling the start stops the zoom.
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) doc.addEventListener(type, stop, { passive: false });
  // Two-finger touch moves are pinches unless a scrolling list is under the fingers.
  doc.addEventListener('touchmove', (e) => {
    if (e.touches?.length > 1 && e.cancelable && !e.target?.closest?.('input, textarea')) e.preventDefault();
  }, { passive: false });
  doc.addEventListener('wheel', (e) => {
    if (e.ctrlKey && e.cancelable) e.preventDefault();
  }, { passive: false });
  const vv = doc.defaultView?.visualViewport;
  if (vv) {
    let scale = vv.scale || 1;
    vv.addEventListener('resize', () => {
      if (Math.abs((vv.scale || 1) - scale) > 0.001) {
        scale = vv.scale || 1;
        onZoom(scale);
      }
    });
  }
}
