/**
 * Keeps an open admin dashboard on the published build.
 *
 * Every 3D picture on the dashboard (Content, Balance) is drawn by the game's own model code, so a dashboard
 * opened before an armor or weapon redesign was published keeps drawing the old models until it is reloaded.
 * This asks Pages which build is published (as the game page does, src/main.js syncPublishedBuild) on load,
 * every few minutes and whenever the tab comes back into view.
 *
 * Reloading the dashboard signs the admin out (it never signs anyone in by itself), so:
 *  - on the sign-in screen the newer build loads at once, unless someone is typing;
 *  - when signed in, a banner offers the reload instead.
 */
import { BUILD_ID } from '../ui/buildId.js';

export const BUILD_CHECK_MS = 3 * 60 * 1000;

/**
 * What to do about the published build.
 * @returns {'none'|'reload'|'offer'|'wait'}
 */
export function buildAction({ remote, local = BUILD_ID, signedIn = false, typing = false, askedFor = '' }) {
  remote = String(remote || '').trim();
  if (!remote || remote === local || local === 'dev') return 'none';
  if (signedIn) return 'offer';
  // Pages' cache can still answer with the old page right after a publish: asking again for the same
  // build would loop, so wait for the next check instead.
  if (askedFor === remote) return 'wait';
  return typing ? 'wait' : 'reload';
}

/** The dashboard URL that asks for a given build. */
export function buildUrl(href, remote) {
  const u = new URL(href);
  u.searchParams.set('mgb', remote);
  return u.toString();
}

function banner(remote) {
  let el = document.getElementById('build-new');
  if (!el) {
    el = document.createElement('div');
    el.id = 'build-new';
    el.className = 'build-new';
    el.setAttribute('role', 'status');
    el.innerHTML = '<span>A newer game build is published. Reload to see the current armor, weapons and models. You will sign in again.</span><button type="button">Reload</button>';
    document.body.appendChild(el);
  }
  el.querySelector('button').onclick = () => location.replace(buildUrl(location.href, remote));
  el.hidden = false;
}

/** Start watching. `isSignedIn` says whether the dashboard is open past the sign-in screen. */
export function watchBuild(isSignedIn) {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;
  let busy = false;
  let last = 0;
  const check = (minGap) => {
    if (busy || document.visibilityState === 'hidden' || Date.now() - last < minGap) return;
    busy = true;
    last = Date.now();
    const href = new URL('version.json', new URL(import.meta.env?.BASE_URL || '/', location.origin));
    href.searchParams.set('t', String(Date.now()));
    fetch(href.toString(), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((v) => {
        const remote = String(v?.build || '').trim();
        const a = document.activeElement;
        const action = buildAction({
          remote,
          signedIn: !!isSignedIn(),
          typing: !!(a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable) && a.value),
          askedFor: new URL(location.href).searchParams.get('mgb') || '',
        });
        if (action === 'reload') location.replace(buildUrl(location.href, remote));
        else if (action === 'offer') banner(remote);
      })
      .catch(() => {})
      .finally(() => { busy = false; });
  };
  check(0);
  setInterval(() => check(0), BUILD_CHECK_MS);
  document.addEventListener('visibilitychange', () => check(30_000));
  window.addEventListener('focus', () => check(30_000));
  return () => check(0);
}
