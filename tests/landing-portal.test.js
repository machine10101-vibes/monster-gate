import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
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
      add: (c) => { classSet.add(c); node.className = [...classSet].join(' '); },
      remove: (c) => { classSet.delete(c); node.className = [...classSet].join(' '); },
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
  const hit = el('landing-portal-hit', { tag: 'button', children: [canvas, fallback] });
  const portal = el('landing-portal', { children: [hit] });
  portal.querySelector = (sel) => {
    if (sel === '#landing-portal-hit') return hit;
    if (sel === '#landing-portal-canvas') return canvas;
    if (sel === '.landing-portal-fallback') return fallback;
    return hit.querySelector(sel);
  };
  const title = el('title', { children: [portal, create, start] });
  const map = {
    'landing-portal': portal,
    'landing-portal-hit': hit,
    'landing-portal-canvas': canvas,
    'btn-account-create': create,
    'btn-start': start,
    title,
  };
  const root = {
    getElementById: (id) => map[id] || null,
    querySelector: (sel) => {
      if (sel === '#landing-portal') return portal;
      if (sel === '#btn-start') return start;
      if (sel === '#btn-account-create') return create;
      if (sel === '#btn-account-signin') return null;
      if (sel === '#btn-wallet') return null;
      if (sel === '#account-choices .start') return create;
      if (sel.includes('mg-gatepass')) return null;
      return null;
    },
  };
  return { root, portal, hit, canvas, fallback, create, start, reduced };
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
  assert.equal(still.fallback.hidden, false);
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
  assert.equal(host.create.focused, true);
  assert.equal(host.create.scrolled, true);
  host.start.classList.remove('hidden');
  const play = landingCta(host.root);
  assert.equal(play.id, 'btn-start');
  focusLandingCta(play, { reduced: true });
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
  const css = src('../src/landing/portal.css');
  const main = src('../src/main.js');
  assert.match(html, /id="landing-portal"/);
  assert.match(html, /aria-label="Monster Gate portal"/);
  assert.match(html, /id="landing-portal-canvas"/);
  assert.match(html, /class="landing-portal-fallback"/);
  assert.match(main, /mountLandingPortal\(\)/);
  assert.match(css, /aspect-ratio: 1 \/ 1/);
  assert.doesNotMatch(js, /from ['"].*three['"]/);
  assert.doesNotMatch(js, /localStorage|indexedDB|sessionStorage/);
  assert.doesNotMatch(js, /saveAccount\(|schedulePush\(|flushCloud\(|writePendingSave\(/);
  assert.doesNotMatch(js, /createAccount\(|signInAccount\(|ensureMembership\(|membershipRequest\(/);
  assert.doesNotMatch(js, /supabase/i);
  assert.doesNotMatch(js + css, />Play<|>Gate Pass</);
});
