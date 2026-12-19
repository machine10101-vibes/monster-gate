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
  // This script reaches the page twice: as the page's module script, and as one plain file (/landing-classic.js)
  // that the page's guard loads when the module will not start. Whichever comes first runs; the other does nothing.
  const host = deps.window || (typeof window !== 'undefined' ? window : null);
  if (host) {
    if (host.__mgLandingStarted) return { forwarded: false, tour: false, already: true };
    host.__mgLandingStarted = true;
  }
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

  // None of these may stop the tour from mounting.
  const safely = (fn) => { try { return fn(); } catch { return null; } };
  if (!deps.skipVisit) void trackVisit(deps.visit);
  safely(() => mountCountdown(root, { nowFn: deps.nowFn }));
  safely(() => mountSignup(root, { submit: deps.createAccount }));

  // The 3D tour is the hero, on every device: there is no poster page to fall back to. If the tour fails or
  // stalls, the Gate loader reloads it, then offers "Try again" and "Enter the Gate".
  const win = deps.window || (typeof window !== 'undefined' ? window : null);
  if (deps.tour === false || !win) return { forwarded: false, tour: false };
  const tour = mountTour(root, {
    win,
    // The last landing on this tab ended while its tour ran (the iPad's restart): say so in World 1's log.
    onRestart: (run) => win.__mgLandingGuard?.note?.('tour-restart', { stage: run.stage, lite: !!run.lite, secs: run.secs }),
  });
  // Tell the page's guard (index.html) that this script arrived and runs: the loader is ours from here.
  win.__mgLandingBooted = true;
  // The guard's own mark on the address (it reloaded a stale copy of this page) has done its work.
  safely(() => {
    const u = new URL(win.location.href);
    if (!u.searchParams.has('fresh')) return;
    u.searchParams.delete('fresh');
    win.history.replaceState(win.history.state, '', `${u.pathname}${u.search}${u.hash}`);
  });
  return { forwarded: false, tour: !!tour, stop: tour?.stop };
}

if (typeof document !== 'undefined' && !globalThis.__MG_SITE_TEST__) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { void bootLanding(); });
  } else {
    void bootLanding();
  }
}
