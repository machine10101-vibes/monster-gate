/**
 * Standalone landing boot. Never loads src/main.js, never opens a WebSocket.
 */

import '@fontsource/press-start-2p/400.css';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/600.css';
import './site.css';
import './gameui.css';
import { isLowEndDevice, prefersReducedMotion, shouldUsePoster } from '../landing/portalPrefs.js';
import { captureReferralFromUrl } from '../referral/capture.js';
import { mountCountdown } from './countdown.js';
import { forwardRootToPlay } from './forward.js';
import { mountSignup } from './signup.js';
import { trackVisit } from './visit.js';
import { canShowTour, clearPending, mountTour } from './tour.js';

function paintPoster(stage) {
  if (!stage) return;
  stage.classList.add('is-poster');
  stage.classList.remove('is-live');
  const canvas = stage.querySelector('#hero-canvas');
  if (canvas) canvas.hidden = true;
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

  // Back from the game (or any page) can restore this whole page from the browser's back/forward cache, tour
  // frame included. The frame would then reload the game's own loading screen inside the hero, so start the
  // landing over instead: the visitor sees the landing's own "Opening the Gate" loader, as on a first visit.
  const pageWin = deps.window || (typeof window !== 'undefined' ? window : null);
  pageWin?.addEventListener?.('pageshow', (event) => {
    if (event?.persisted) (deps.reload || (() => pageWin.location.reload()))();
  });

  if (!deps.skipVisit) void trackVisit(deps.visit);
  mountCountdown(root, { nowFn: deps.nowFn });
  mountSignup(root, { submit: deps.createAccount });

  const stage = root?.getElementById?.('hero-stage');
  const canvas = root?.getElementById?.('hero-canvas');
  if (!stage) {
    clearPending(root);
    return { forwarded: false, usingPoster: true };
  }

  const matchMedia = deps.matchMedia || globalThis.matchMedia;
  const reduced = deps.reducedMotion ?? prefersReducedMotion(matchMedia);
  const lowEnd = deps.lowEnd ?? isLowEndDevice(deps.navigator);
  if (shouldUsePoster({ reducedMotion: reduced, lowEnd, canvasOk: !!canvas, matchMedia, navigator: deps.navigator })) {
    clearPending(root);
    paintPoster(stage);
    return { forwarded: false, usingPoster: true };
  }

  // The 3D tour is the hero: start it at once, with a loader on a dark hero, and bring up the giant gate only
  // if the tour cannot run. (One world draws at a time.)
  const win = deps.window || (typeof window !== 'undefined' ? window : null);
  if (deps.tour !== false && win && canShowTour({ reducedMotion: reduced, lowEnd, navigator: deps.navigator })) {
    const tour = mountTour(root, { win, onGone: () => { void startGate(); } });
    if (tour) {
      paintPoster(stage);
      return { forwarded: false, usingPoster: true, tour: true };
    }
  }
  return startGate();

  async function startGate() {
    // No tour after all: the poster and the hero's copy may show.
    clearPending(root);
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
      return { forwarded: false, usingPoster: false, stop: hero.stop };
    } catch {
      paintPoster(stage);
      return { forwarded: false, usingPoster: true };
    }
  }
}

if (typeof document !== 'undefined' && !globalThis.__MG_SITE_TEST__) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { void bootLanding(); });
  } else {
    void bootLanding();
  }
}
