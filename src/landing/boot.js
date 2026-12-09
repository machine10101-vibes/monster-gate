/**
 * Title portal boot: poster first, then a separate interactive chunk.
 * Never opens a World 1 socket. Play (existing CTA) still owns that.
 */

import {
  canvas2dOk,
  isLowEndDevice,
  prefersReducedMotion,
  schedulePortalRuntime,
  shouldUsePoster,
} from './portalPrefs.js';

function portalHost(root) {
  return root?.getElementById?.('landing-portal') || root?.querySelector?.('#landing-portal') || null;
}

/** Live `#title` starts `.hidden` until the hunt boot finishes. Preview does not. */
export function landingTitleReady(title) {
  if (!title) return true;
  if (title.classList?.contains?.('hidden')) return false;
  if (title.hidden) return false;
  return true;
}

/** Run `fn` once the title screen is shown so the canvas is not sized at 0×0. */
export function whenLandingTitleReady(title, fn, opts = {}) {
  if (typeof fn !== 'function') return;
  if (landingTitleReady(title)) {
    fn();
    return;
  }
  const Mut = opts.MutationObserver || globalThis.MutationObserver;
  if (typeof Mut !== 'function') {
    fn();
    return;
  }
  const mo = new Mut(() => {
    if (!landingTitleReady(title)) return;
    mo.disconnect();
    fn();
  });
  try {
    mo.observe(title, { attributes: true, attributeFilter: ['class', 'hidden'] });
  } catch {
    fn();
  }
}

function paintPoster(host) {
  if (!host) return;
  host.classList.add('is-poster', 'is-static');
  host.classList.remove('is-live');
  const canvas = host.querySelector?.('#landing-portal-canvas');
  const poster = host.querySelector?.('.landing-portal-poster');
  const fallback = host.querySelector?.('.landing-portal-fallback');
  if (canvas) canvas.hidden = true;
  if (poster) poster.hidden = false;
  if (fallback) fallback.hidden = !!poster;
}

/**
 * First paint is the still poster. Interactive drawer loads after idle/load
 * only when the device can afford it.
 */
export function bootLandingPortal(root = typeof document !== 'undefined' ? document : null, deps = {}) {
  const host = portalHost(root);
  if (!host) return null;

  paintPoster(host);

  const matchMedia = deps.matchMedia || globalThis.matchMedia;
  const canvas = host.querySelector?.('#landing-portal-canvas');
  const reduced = deps.reducedMotion ?? prefersReducedMotion(matchMedia);
  const lowEnd = deps.lowEnd ?? isLowEndDevice(deps.navigator);
  const canvasOk = deps.canvasOk ?? canvas2dOk(canvas);
  const posterOnly = shouldUsePoster({ reducedMotion: reduced, lowEnd, canvasOk, matchMedia, navigator: deps.navigator });

  if (posterOnly) {
    return { host, usingPoster: true, usingCanvas: false, pending: Promise.resolve(null) };
  }

  const loadRuntime = deps.loadRuntime || (() => import('./portal.js'));
  const title = root?.getElementById?.('title') || host.closest?.('#title');
  const pending = new Promise((resolve) => {
    const startRuntime = () => {
      schedulePortalRuntime(async () => {
        try {
          const mod = await loadRuntime();
          const mount = mod?.mountLandingPortal;
          if (typeof mount !== 'function') {
            paintPoster(host);
            resolve(null);
            return;
          }
          let mounted = null;
          mounted = mount(root, {
            ...deps,
            matchMedia,
            onSlow: () => {
              paintPoster(host);
              mounted?.destroy?.();
            },
          });
          if (!mounted?.usingCanvas) paintPoster(host);
          resolve(mounted || null);
        } catch {
          paintPoster(host);
          resolve(null);
        }
      }, { ...deps, immediate: true });
    };
    whenLandingTitleReady(title, startRuntime, deps);
  });

  return { host, usingPoster: true, usingCanvas: false, pending };
}
