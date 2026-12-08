import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { test } from 'node:test';
import { bootLandingPortal, landingTitleReady } from '../src/landing/boot.js';
import {
  PHONE_FOLDS,
  PORTAL_CHUNK_BUDGET_GZIP,
  PORTAL_MIN_FPS,
  isLowEndDevice,
  portalFps,
  shouldDropForFps,
  shouldUsePoster,
} from '../src/landing/portalPrefs.js';
import {
  LANDING_PORTAL_ARIA,
  PORTAL_DPR_DESKTOP,
  PORTAL_DPR_MOBILE,
  PORTAL_PARTICLES_DESKTOP,
  PORTAL_PARTICLES_MOBILE,
  createPortalState,
  drawPortalFrame,
  focusLandingCta,
  landingCta,
  mountLandingPortal,
  portalDpr,
  portalParticleCount,
  prefersReducedMotion,
  sizeCanvas,
  stepPortalState,
} from '../src/landing/portal.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

function fakeCtx() {
  const noop = () => {};
  return {
    clearRect: noop,
    beginPath: noop,
    arc: noop,
    fill: noop,
    stroke: noop,
    moveTo: noop,
    lineTo: noop,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    createRadialGradient: () => ({ addColorStop: noop }),
  };
}

function el(id, extras = {}) {
  const classSet = new Set(String(extras.className || '').split(/\s+/).filter(Boolean));
  const attrs = { ...(extras.attrs || {}) };
  const node = {
    id,
    tagName: (extras.tag || 'div').toUpperCase(),
    hidden: !!extras.hidden,
    className: extras.className || '',
    classList: {
      contains: (c) => classSet.has(c),
      add: (...cs) => { for (const c of cs) classSet.add(c); node.className = [...classSet].join(' '); },
      remove: (...cs) => { for (const c of cs) classSet.delete(c); node.className = [...classSet].join(' '); },
      toggle: (c, on) => { if (on) classSet.add(c); else classSet.delete(c); node.className = [...classSet].join(' '); },
    },
    children: extras.children || [],
    listeners: {},
    focused: false,
    scrolled: false,
    style: {},
    getContext: extras.getContext,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 320, height: 320 }),
    addEventListener(type, fn) { node.listeners[type] = fn; },
    removeEventListener(type) { delete node.listeners[type]; },
    setAttribute(name, value) { attrs[name] = String(value); },
    getAttribute(name) { return Object.prototype.hasOwnProperty.call(attrs, name) ? attrs[name] : null; },
    focus() { node.focused = true; },
    scrollIntoView() { node.scrolled = true; },
    closest() { return extras.closest || null; },
    querySelector(sel) {
      if (sel.startsWith('#')) return node.children.find((c) => c.id === sel.slice(1)) || null;
      if (sel.startsWith('.')) return node.children.find((c) => c.classList.contains(sel.slice(1))) || null;
      return node.children.find((c) => c.id === sel.replace('#', '')) || null;
    },
  };
  if (extras.width != null) node.width = extras.width;
  if (extras.height != null) node.height = extras.height;
  return node;
}

function fakeRoot({ reduced = false, canvasCtx = fakeCtx() } = {}) {
  const play = el('btn-play', { tag: 'button' });
  const create = el('btn-account-create', { tag: 'button' });
  const start = el('btn-start', { tag: 'button', className: 'hidden' });
  const canvas = el('landing-portal-canvas', {
    tag: 'canvas',
    width: 320,
    height: 320,
    getContext: (type) => (type === '2d' ? canvasCtx : null),
  });
  const fallback = el('', { tag: 'svg', className: 'landing-portal-fallback', hidden: true });
  fallback.classList.add('landing-portal-fallback');
  const poster = el('', { tag: 'picture', className: 'landing-portal-poster' });
  poster.classList.add('landing-portal-poster');
  const hit = el('landing-portal-hit', { tag: 'button', children: [poster, canvas, fallback] });
  const portal = el('landing-portal', { children: [hit] });
  portal.querySelector = (sel) => {
    if (sel === '#landing-portal-hit') return hit;
    if (sel === '#landing-portal-canvas') return canvas;
    if (sel === '.landing-portal-fallback') return fallback;
    if (sel === '.landing-portal-poster') return poster;
    return hit.querySelector(sel);
  };
  const title = el('title', { children: [portal, play, create, start] });
  const map = {
    'landing-portal': portal,
    'landing-portal-hit': hit,
    'landing-portal-canvas': canvas,
    'btn-play': play,
    'btn-account-create': create,
    'btn-start': start,
    title,
  };
  const root = {
    getElementById: (id) => map[id] || null,
    querySelector: (sel) => {
      if (sel === '#landing-portal') return portal;
      if (sel === '#btn-play') return play;
      if (sel === '#btn-start') return start;
      if (sel === '#btn-account-create') return create;
      if (sel === '#btn-account-signin') return null;
      if (sel === '#btn-wallet') return null;
      if (sel === '#account-choices .start') return create;
      if (sel.includes('mg-gatepass')) return null;
      return null;
    },
  };
  return { root, portal, hit, canvas, fallback, poster, play, create, start, reduced, title };
}

test('DPR and particle caps drop on mobile', () => {
  assert.equal(portalDpr({ coarse: false, devicePixelRatio: 3 }), PORTAL_DPR_DESKTOP);
  assert.equal(portalDpr({ coarse: true, devicePixelRatio: 3 }), PORTAL_DPR_MOBILE);
  assert.equal(portalParticleCount({ coarse: false }), PORTAL_PARTICLES_DESKTOP);
  assert.equal(portalParticleCount({ coarse: true }), PORTAL_PARTICLES_MOBILE);
  assert.ok(PORTAL_PARTICLES_MOBILE < PORTAL_PARTICLES_DESKTOP);
});

test('reduced-motion media query is respected', () => {
  assert.equal(prefersReducedMotion(() => ({ matches: true })), true);
  assert.equal(prefersReducedMotion(() => ({ matches: false })), false);
});

test('the portal mounts on a canvas and reduced motion uses the static fallback', () => {
  const live = fakeRoot();
  const mounted = mountLandingPortal(live.root, {
    reducedMotion: false,
    lowEnd: false,
    coarse: true,
    raf: () => 0,
    caf: () => {},
    matchMedia: () => ({ matches: false }),
  });
  assert.ok(mounted);
  assert.equal(mounted.usingCanvas, true);
  assert.equal(mounted.reducedMotion, false);
  assert.equal(live.canvas.hidden, false);
  assert.equal(live.fallback.hidden, true);
  assert.equal(live.hit.getAttribute('aria-label'), LANDING_PORTAL_ARIA);
  mounted.destroy();

  const still = fakeRoot();
  const staticPortal = mountLandingPortal(still.root, {
    reducedMotion: true,
    raf: () => { throw new Error('raf should not run'); },
    matchMedia: () => ({ matches: true }),
  });
  assert.equal(staticPortal.reducedMotion, true);
  assert.equal(staticPortal.usingCanvas, false);
  assert.equal(still.canvas.hidden, true);
  assert.equal(still.poster.hidden, false);
  assert.equal(still.portal.classList.contains('is-static'), true);
});

test('activating the portal focuses the existing CTA and never calls save, inventory, or auth', () => {
  const calls = [];
  const host = fakeRoot();
  const mounted = mountLandingPortal(host.root, {
    reducedMotion: true,
    raf: () => 0,
    forbiddenCalls: {},
    scrollIntoView: (el) => { el.scrolled = true; calls.push('scroll'); },
    focus: (el) => { el.focused = true; calls.push('focus'); },
  });
  mounted.activate();
  assert.deepEqual(calls, ['scroll', 'focus']);
  assert.equal(host.play.focused, true);
  assert.equal(host.play.scrolled, true);
  host.play.classList.add('hidden');
  host.start.classList.remove('hidden');
  const startCta = landingCta(host.root);
  assert.equal(startCta.id, 'btn-start');
  focusLandingCta(startCta, { reduced: true });
  assert.equal(host.start.focused, true);
});

test('a burst and pointer step never throw on the 2d drawer', () => {
  const state = createPortalState({ coarse: true });
  stepPortalState(state, 0.016, { nx: 0.2, ny: -0.1, over: true, ripple: true });
  state.burst = 1;
  drawPortalFrame(fakeCtx(), 200, 200, state);
  assert.ok(state.ripples.length >= 1);
  assert.equal(state.particles.length, PORTAL_PARTICLES_MOBILE);
});

test('markup and client sources stay off save, auth, inventory, and three.js', () => {
  const html = src('../index.html');
  const js = src('../src/landing/portal.js');
  const boot = src('../src/landing/boot.js');
  const prefs = src('../src/landing/portalPrefs.js');
  const css = src('../src/landing/portal.css');
  const main = src('../src/main.js');
  assert.match(html, /id="landing-portal"/);
  assert.match(html, /aria-label="Monster Gate portal"/);
  assert.match(html, /id="landing-portal-canvas"/);
  assert.match(html, /class="landing-portal-poster"/);
  assert.match(html, /type="image\/avif"/);
  assert.match(html, /type="image\/webp"/);
  assert.match(html, /class="landing-portal-fallback"/);
  assert.match(main, /bootLandingPortal\(\)/);
  assert.doesNotMatch(main, /from ['"]\.\/landing\/portal\.js['"]/);
  assert.match(boot, /import\(['"]\.\/portal\.js['"]\)/);
  assert.doesNotMatch(boot, /from ['"]\.\/portal\.js['"]/);
  assert.match(css, /aspect-ratio: 1 \/ 1/);
  assert.doesNotMatch(js, /from ['"].*three['"]/);
  assert.doesNotMatch(js + boot + prefs, /localStorage|indexedDB|sessionStorage/);
  assert.doesNotMatch(js + boot, /saveAccount\(|schedulePush\(|flushCloud\(|writePendingSave\(/);
  assert.doesNotMatch(js + boot, /createAccount\(|signInAccount\(|ensureMembership\(|membershipRequest\(/);
  assert.doesNotMatch(js + boot, /supabase/i);
  assert.doesNotMatch(js + css, />Play<|>Gate Pass</);
});

test('Play opens the existing sign-in screen and never links to /play', () => {
  const html = src('../index.html');
  const main = src('../src/main.js');
  assert.match(html, /class="landing-headline">Monsters are coming through the Gate\.</);
  assert.match(html, /class="landing-cap">up to 40 hunters at once</);
  assert.doesNotMatch(html, /40 spots/);
  assert.match(html, /id="btn-play"[^>]*type="button"/);
  assert.doesNotMatch(html, /href=["']\/play["']/);
  assert.match(main, /getElementById\('btn-play'\)\?\.addEventListener\('click', \(\) => this\.openAccount\('signin'\)\)/);
  assert.match(html, /id="landing-legal"[^>]*\bhidden\b/);
  assert.match(html, /href="\/privacy"[^>]*\bhidden\b/);
  assert.match(html, /href="\/terms"[^>]*\bhidden\b/);
  const host = fakeRoot();
  assert.equal(landingCta(host.root).id, 'btn-play');
});

test('poster wins for reduced motion, missing canvas, and low-end devices', () => {
  assert.equal(shouldUsePoster({ reducedMotion: true, canvasOk: true, lowEnd: false }), true);
  assert.equal(shouldUsePoster({ reducedMotion: false, canvasOk: false, lowEnd: false }), true);
  assert.equal(shouldUsePoster({ reducedMotion: false, canvasOk: true, lowEnd: true }), true);
  assert.equal(shouldUsePoster({ reducedMotion: false, canvasOk: true, lowEnd: false }), false);
  assert.equal(isLowEndDevice({ hardwareConcurrency: 2, deviceMemory: 4 }), true);
  assert.equal(isLowEndDevice({ hardwareConcurrency: 8, deviceMemory: 1 }), true);
  assert.equal(isLowEndDevice({ hardwareConcurrency: 8, deviceMemory: 8, connection: { saveData: true } }), true);
  assert.equal(isLowEndDevice({ hardwareConcurrency: 8, deviceMemory: 8 }), false);
});

test('slow first frames drop below the FPS floor', () => {
  assert.ok(shouldDropForFps(portalFps([0, 80, 160, 240, 320, 400, 480, 560, 640, 720, 800, 880])));
  assert.equal(shouldDropForFps(60), false);
  assert.equal(PORTAL_MIN_FPS, 24);
  const live = fakeRoot();
  let now = 0;
  const mounted = mountLandingPortal(live.root, {
    reducedMotion: false,
    coarse: true,
    matchMedia: () => ({ matches: false }),
    raf: (fn) => { now += 80; fn(now); return 1; },
    caf: () => {},
  });
  assert.equal(mounted.usingCanvas, false);
  assert.equal(mounted.usingPoster, true);
  assert.equal(live.canvas.hidden, true);
  assert.equal(live.poster.hidden, false);
});

test('a hidden title is not ready; a 0×0 canvas is not sized', () => {
  const title = el('title', { className: 'hidden' });
  assert.equal(landingTitleReady(title), false);
  title.classList.remove('hidden');
  assert.equal(landingTitleReady(title), true);
  assert.deepEqual(sizeCanvas({ getBoundingClientRect: () => ({ width: 0, height: 0 }) }, 1), {
    w: 0,
    h: 0,
    ready: false,
  });
  const canvas = { width: 16, height: 16, getBoundingClientRect: () => ({ width: 320, height: 320 }) };
  assert.equal(sizeCanvas(canvas, 1).ready, true);
  assert.equal(canvas.width, 320);
});

test('live title stays poster until #title is shown, then loads the drawer', async () => {
  const host = fakeRoot();
  host.title.classList.add('hidden');
  let observerCb = null;
  class FakeMO {
    constructor(cb) { observerCb = cb; }
    observe() {}
    disconnect() { observerCb = null; }
  }
  let loaded = false;
  const boot = bootLandingPortal(host.root, {
    reducedMotion: false,
    MutationObserver: FakeMO,
    matchMedia: () => ({ matches: false }),
    raf: () => 0,
    caf: () => {},
    loadRuntime: async () => {
      loaded = true;
      return { mountLandingPortal };
    },
  });
  await Promise.resolve();
  assert.equal(loaded, false);
  assert.equal(host.canvas.hidden, true);
  host.title.classList.remove('hidden');
  observerCb();
  const mounted = await boot.pending;
  assert.equal(loaded, true);
  assert.equal(mounted.usingCanvas, true);
  assert.equal(host.canvas.hidden, false);
});

test('boot paints the poster first and lazy-loads the drawer after idle', async () => {
  const still = fakeRoot();
  let loaded = false;
  const posterBoot = bootLandingPortal(still.root, {
    reducedMotion: true,
    immediate: true,
    loadRuntime: async () => { loaded = true; return { mountLandingPortal: () => ({ usingCanvas: true }) }; },
  });
  assert.equal(posterBoot.usingPoster, true);
  assert.equal(still.canvas.hidden, true);
  assert.equal(still.poster.hidden, false);
  await posterBoot.pending;
  assert.equal(loaded, false);

  const live = fakeRoot();
  const boot = bootLandingPortal(live.root, {
    reducedMotion: false,
    immediate: true,
    raf: () => 0,
    caf: () => {},
    matchMedia: () => ({ matches: false }),
    loadRuntime: async () => ({ mountLandingPortal }),
  });
  assert.equal(live.canvas.hidden, true);
  const mounted = await boot.pending;
  assert.equal(mounted.usingCanvas, true);
  assert.equal(live.canvas.hidden, false);
});

test('landing load and portal click never construct a WebSocket', async () => {
  const made = [];
  const Prev = globalThis.WebSocket;
  globalThis.WebSocket = class FakeSocket {
    constructor(url) { made.push(String(url || '')); }
    close() {}
  };
  try {
    const host = fakeRoot();
    const boot = bootLandingPortal(host.root, {
      reducedMotion: false,
      immediate: true,
      raf: () => 0,
      caf: () => {},
      matchMedia: () => ({ matches: false }),
      loadRuntime: async () => ({ mountLandingPortal }),
    });
    const mounted = await boot.pending;
    mounted.activate();
    host.hit.listeners.click?.();
    assert.equal(made.length, 0);
  } finally {
    if (Prev) globalThis.WebSocket = Prev;
    else delete globalThis.WebSocket;
  }

  const landing = [
    src('../src/landing/boot.js'),
    src('../src/landing/portal.js'),
    src('../src/landing/portalPrefs.js'),
    src('../src/landing/portal.css'),
    src('../landing-portal-preview/preview.js'),
    src('../landing-portal-preview/index.html'),
    src('../landing-portal-preview/standalone.html'),
  ].join('\n');
  assert.doesNotMatch(landing, /new WebSocket|new this\.Socket/);
  assert.doesNotMatch(landing, /from ['"].*mmo(\.js)?['"]/);
  assert.doesNotMatch(landing, /wss:\/\//);
});

test('phone fold: portal overlays the title and never sits in the column above Play', () => {
  const css = src('../src/landing/portal.css');
  const membership = src('../src/wallet/membership.css');
  assert.deepEqual(PHONE_FOLDS.map((v) => `${v.width}x${v.height}`), ['360x640', '390x844']);
  assert.match(css, /360x640/);
  assert.match(css, /390x844/);
  assert.match(css, /#landing-portal\s*\{[^}]*position:\s*absolute/s);
  assert.doesNotMatch(css, /#title\s*\{[^}]*flex-direction:\s*column/s);
  assert.match(css, /@media \(max-width: 430px\), \(max-height: 860px\)/);
  assert.match(membership, /\.mg-gatepass-overlay\s*\{[^}]*position:\s*fixed/s);
});

test('interactive portal source stays a small separate chunk', () => {
  const gz = gzipSync(src('../src/landing/portal.js'));
  assert.ok(gz.length < PORTAL_CHUNK_BUDGET_GZIP, `gzip ${gz.length} >= ${PORTAL_CHUNK_BUDGET_GZIP}`);
  assert.match(src('../vite.config.js'), /landing-portal-preview\/index\.html/);
});

