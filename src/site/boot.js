/**
 * Standalone landing boot. Never loads src/main.js, never opens a WebSocket.
 */

import '@fontsource/press-start-2p/400.css';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/600.css';
import './site.css';
import { isLowEndDevice, prefersReducedMotion, shouldUsePoster } from '../landing/portalPrefs.js';
import { captureReferralFromUrl } from '../referral/capture.js';
import { mountCountdown } from './countdown.js';
import { forwardRootToPlay } from './forward.js';
import { mountWaitlist } from './waitlist.js';
import { canShowTour, mountTour } from './tour.js';

function paintPoster(stage) {
  if (!stage) return;
  stage.classList.add('is-poster');
  stage.classList.remove('is-live');
  const canvas = stage.querySelector('#hero-canvas');
  if (canvas) canvas.hidden = true;
}

/**
 * Once the page has settled, frame the 3D tour over the hero. When it reports ready the giant gate behind it
 * is stopped (one world drawing at a time); if it never does, the gate stays.
 */
function startTour(root, deps, hero) {
  const win = deps.window || (typeof window !== 'undefined' ? window : null);
  if (deps.tour === false || !win) return;
  const reduced = deps.reducedMotion ?? prefersReducedMotion(deps.matchMedia || globalThis.matchMedia);
  const lowEnd = deps.lowEnd ?? isLowEndDevice(deps.navigator);
  if (!canShowTour({ reducedMotion: reduced, lowEnd, navigator: deps.navigator })) return;
  const go = () => {
    mountTour(root, { win, onLive: () => hero?.stop?.() });
  };
  const later = () => (win.requestIdleCallback ? win.requestIdleCallback(go, { timeout: 4000 }) : setTimeout(go, 1500));
  if (root.readyState === 'complete') later();
  else win.addEventListener('load', later, { once: true });
}

export async function bootLanding(root = typeof document !== 'undefined' ? document : null, deps = {}) {
  if (forwardRootToPlay(deps.location || (typeof location !== 'undefined' ? location : null))) {
    return { forwarded: true };
  }

  try {
    captureReferralFromUrl(deps.location || (typeof location !== 'undefined' ? location : null));
  } catch {
    /* private mode */
  }

  mountCountdown(root, { nowFn: deps.nowFn });
  mountWaitlist(root, { submit: deps.submitWaitlist });

  const stage = root?.getElementById?.('hero-stage');
  const canvas = root?.getElementById?.('hero-canvas');
  if (!stage) return { forwarded: false, usingPoster: true };

  const matchMedia = deps.matchMedia || globalThis.matchMedia;
  const reduced = deps.reducedMotion ?? prefersReducedMotion(matchMedia);
  const lowEnd = deps.lowEnd ?? isLowEndDevice(deps.navigator);
  if (shouldUsePoster({ reducedMotion: reduced, lowEnd, canvasOk: !!canvas, matchMedia, navigator: deps.navigator })) {
    paintPoster(stage);
    return { forwarded: false, usingPoster: true };
  }

  try {
    const { mountHero3d } = await import('./hero3d.js');
    const coarse = !!(deps.matchMedia || globalThis.matchMedia)?.('(pointer: coarse), (max-width: 700px)')?.matches;
    if (canvas) canvas.hidden = false;
    const hero = mountHero3d(canvas, {
      coarse,
      target: deps.window || (typeof window !== 'undefined' ? window : null),
      widthFn: () => stage.clientWidth,
      heightFn: () => stage.clientHeight,
    });
    if (!hero?.ok) {
      paintPoster(stage);
      return { forwarded: false, usingPoster: true };
    }
    stage.classList.add('is-live');
    stage.classList.remove('is-poster');
    startTour(root, deps, hero);
    return { forwarded: false, usingPoster: false, stop: hero.stop };
  } catch {
    paintPoster(stage);
    return { forwarded: false, usingPoster: true };
  }
}

if (typeof document !== 'undefined' && !globalThis.__MG_SITE_TEST__) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { void bootLanding(); });
  } else {
    void bootLanding();
  }
}
