/**
 * Standalone landing boot. Never loads src/main.js, never opens a WebSocket.
 */

import '@fontsource/press-start-2p/400.css';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/600.css';
import './site.css';
import './gameui.css';
import { captureReferralFromUrl } from '../referral/capture.js';
import { mountCountdown } from './countdown.js';
import { forwardRootToPlay } from './forward.js';
import { mountSignup } from './signup.js';
import { trackVisit } from './visit.js';
import { mountTour } from './tour.js';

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

  // The 3D tour is the hero, on every device: there is no poster page to fall back to. If the tour fails or
  // stalls, the Gate loader reloads it, then offers "Try again" and "Enter the Gate".
  const win = deps.window || (typeof window !== 'undefined' ? window : null);
  if (deps.tour === false || !win) return { forwarded: false, tour: false };
  const tour = mountTour(root, { win });
  return { forwarded: false, tour: !!tour, stop: tour?.stop };
}

if (typeof document !== 'undefined' && !globalThis.__MG_SITE_TEST__) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { void bootLanding(); });
  } else {
    void bootLanding();
  }
}
