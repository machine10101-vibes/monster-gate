/**
 * Title-screen Monster Gate portal. Canvas 2D with a still poster fallback.
 * Visual only: no account, hunt, storage writes, or World 1 sockets.
 */

import {
  isCoarsePointer,
  isLowEndDevice,
  portalFps,
  prefersReducedMotion,
  shouldDropForFps,
  shouldUsePoster,
  PORTAL_FPS_PROBE_FRAMES,
  PORTAL_MIN_FPS,
} from './portalPrefs.js';

export {
  isCoarsePointer,
  isLowEndDevice,
  portalFps,
  prefersReducedMotion,
  shouldDropForFps,
  shouldUsePoster,
  PORTAL_FPS_PROBE_FRAMES,
  PORTAL_MIN_FPS,
};

export const LANDING_PORTAL_ARIA = 'Monster Gate portal';
export const PORTAL_DPR_DESKTOP = 1.75;
export const PORTAL_DPR_MOBILE = 1.25;
export const PORTAL_PARTICLES_DESKTOP = 64;
export const PORTAL_PARTICLES_MOBILE = 22;

export function portalDpr(opts = {}) {
  const coarse = opts.coarse ?? isCoarsePointer(opts.matchMedia);
  const raw = Number(opts.devicePixelRatio);
  const dpr = Number.isFinite(raw) && raw > 0 ? raw : (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1;
  return Math.min(dpr, coarse ? PORTAL_DPR_MOBILE : PORTAL_DPR_DESKTOP);
}

export function portalParticleCount(opts = {}) {
  const coarse = opts.coarse ?? isCoarsePointer(opts.matchMedia);
  return coarse ? PORTAL_PARTICLES_MOBILE : PORTAL_PARTICLES_DESKTOP;
}

function visibleButton(el) {
  if (!el) return null;
  if (el.hidden) return null;
  if (el.classList?.contains?.('hidden')) return null;
  if (el.getAttribute?.('hidden') != null && el.getAttribute('hidden') !== 'false') return null;
  return el;
}

/** Existing Play / Gate Pass / sign-in CTAs. Play is a button, never a /play link. */
export function landingCta(root = typeof document !== 'undefined' ? document : null) {
  if (!root?.querySelector) return null;
  const play = visibleButton(root.querySelector('#btn-play'));
  if (play) return play;
  const start = visibleButton(root.querySelector('#btn-start'));
  if (start) return start;
  const pass = visibleButton(root.querySelector('.mg-gatepass .start, .mg-gatepass button.start, #mg-gatepass-pay'));
  if (pass) return pass;
  const create = visibleButton(root.querySelector('#btn-account-create'));
  if (create) return create;
  const signin = visibleButton(root.querySelector('#btn-account-signin'));
  if (signin) return signin;
  const wallet = visibleButton(root.querySelector('#btn-wallet'));
  if (wallet) return wallet;
  return visibleButton(root.querySelector('#account-choices .start'));
}

export function focusLandingCta(cta, { reduced = false, scrollIntoView, focus } = {}) {
  if (!cta) return false;
  const scroll = scrollIntoView || ((el, opts) => el.scrollIntoView?.(opts));
  const doFocus = focus || ((el) => el.focus?.());
  scroll(cta, { block: 'center', inline: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  doFocus(cta);
  return true;
}

function seedParticles(count) {
  const out = [];
  for (let i = 0; i < count; i += 1) {
    out.push({
      a: (i / count) * Math.PI * 2,
      r: 0.62 + (i % 7) * 0.04,
      s: 0.4 + (i % 5) * 0.18,
      z: (i % 3) * 0.3,
      hue: i % 2,
    });
  }
  return out;
}

export function createPortalState(opts = {}) {
  const count = portalParticleCount(opts);
  return {
    t: 0,
    hover: 0,
    burst: 0,
    px: 0,
    py: 0,
    ripples: [],
    particles: seedParticles(count),
  };
}

export function stepPortalState(state, dt, pointer) {
  state.t += dt;
  state.hover += ((pointer?.over ? 1 : 0) - state.hover) * Math.min(1, dt * 8);
  state.burst = Math.max(0, state.burst - dt * 1.6);
  const tx = pointer?.nx || 0;
  const ty = pointer?.ny || 0;
  state.px += (tx - state.px) * Math.min(1, dt * 6);
  state.py += (ty - state.py) * Math.min(1, dt * 6);
  if (pointer?.ripple) {
    state.ripples.push({ x: pointer.nx, y: pointer.ny, life: 1 });
    pointer.ripple = false;
  }
  for (let i = state.ripples.length - 1; i >= 0; i -= 1) {
    state.ripples[i].life -= dt * 1.4;
    if (state.ripples[i].life <= 0) state.ripples.splice(i, 1);
  }
  return state;
}

export function drawPortalFrame(ctx, w, h, state) {
  if (!ctx || !w || !h) return;
  const cx = w * 0.5 + state.px * w * 0.04;
  const cy = h * 0.5 + state.py * h * 0.04;
  const R = Math.min(w, h) * 0.46;
  const pulse = 0.55 + state.hover * 0.35 + state.burst * 0.5 + Math.sin(state.t * 2.2) * 0.06;
  ctx.clearRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R);
  glow.addColorStop(0, `rgba(255, 42, 26, ${0.12 + pulse * 0.12})`);
  glow.addColorStop(0.55, `rgba(210, 167, 86, ${0.08 + state.hover * 0.08})`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.t * 0.35);
  ctx.strokeStyle = `rgba(255, 80, 50, ${0.35 + pulse * 0.35})`;
  ctx.lineWidth = Math.max(2, R * 0.035);
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.72, 0, Math.PI * 1.4);
  ctx.stroke();
  ctx.rotate(-state.t * 0.9);
  ctx.strokeStyle = `rgba(237, 200, 116, ${0.4 + state.hover * 0.3})`;
  ctx.lineWidth = Math.max(1.5, R * 0.02);
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.64, 0.4, Math.PI * 1.7);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = 'rgba(40, 32, 38, 0.95)';
  ctx.lineWidth = Math.max(8, R * 0.1);
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(210, 167, 86, ${0.55 + state.hover * 0.35})`;
  ctx.lineWidth = Math.max(2, R * 0.025);
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.84, 0, Math.PI * 2);
  ctx.stroke();

  const ticks = 28;
  for (let i = 0; i < ticks; i += 1) {
    const a = (i / ticks) * Math.PI * 2 + state.t * 0.08;
    const inner = R * 0.74;
    const outer = R * (0.82 + (i % 4 === 0 ? 0.04 : 0));
    ctx.strokeStyle = i % 4 === 0 ? 'rgba(237, 200, 116, 0.9)' : 'rgba(255, 90, 70, 0.55)';
    ctx.lineWidth = i % 4 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.stroke();
  }

  for (const p of state.particles) {
    const spin = state.t * p.s + p.a;
    const rad = R * (p.r + Math.sin(state.t * 1.4 + p.z) * 0.03 + state.burst * 0.08);
    const x = cx + Math.cos(spin) * rad + state.px * 6;
    const y = cy + Math.sin(spin) * rad * 0.92 + state.py * 6;
    ctx.fillStyle = p.hue ? `rgba(237, 200, 116, ${0.45 + state.hover * 0.3})` : `rgba(255, 70, 50, ${0.4 + pulse * 0.25})`;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, R * 0.012), 0, Math.PI * 2);
    ctx.fill();
  }

  for (const ripple of state.ripples) {
    const x = cx + ripple.x * R * 0.5;
    const y = cy + ripple.y * R * 0.5;
    ctx.strokeStyle = `rgba(255, 210, 140, ${ripple.life * 0.55})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, (1 - ripple.life) * R * 0.35 + 8, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (state.burst > 0) {
    ctx.strokeStyle = `rgba(255, 240, 200, ${state.burst * 0.8})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, R * (0.55 + (1 - state.burst) * 0.4), 0, Math.PI * 2);
    ctx.stroke();
  }
}

function pointerFromEvent(el, event) {
  const box = el.getBoundingClientRect?.() || { left: 0, top: 0, width: 1, height: 1 };
  const src = event.touches?.[0] || event.changedTouches?.[0] || event;
  const x = (src.clientX - box.left) / Math.max(1, box.width);
  const y = (src.clientY - box.top) / Math.max(1, box.height);
  return { nx: x * 2 - 1, ny: y * 2 - 1 };
}

export function sizeCanvas(canvas, dpr) {
  const box = canvas.getBoundingClientRect?.();
  const cssW = Number(box?.width) || Number(canvas?.clientWidth) || 0;
  const cssH = Number(box?.height) || Number(canvas?.clientHeight) || 0;
  // `#title.hidden` is display:none; a 0×0 (or 1×1) bitmap stretched over the
  // poster covers the CSS ring. Wait for a real layout box.
  if (cssW < 8 || cssH < 8) return { w: 0, h: 0, ready: false };
  const w = Math.max(1, Math.round(cssW * dpr));
  const h = Math.max(1, Math.round(cssH * dpr));
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  return { w, h, ready: true };
}

/**
 * Mount the portal into #landing-portal. Tests inject matchMedia, raf, and CTA focus.
 */
function paintPoster(host, canvas, poster, fallback) {
  host.classList.add('is-poster', 'is-static');
  host.classList.remove('is-live');
  if (canvas) canvas.hidden = true;
  if (poster) poster.hidden = false;
  if (fallback) fallback.hidden = !!poster;
}

function paintLive(host, canvas, poster, fallback) {
  host.classList.add('is-live', 'is-poster');
  host.classList.remove('is-static');
  if (canvas) canvas.hidden = false;
  if (poster) poster.hidden = false;
  if (fallback) fallback.hidden = true;
}

export function mountLandingPortal(root = typeof document !== 'undefined' ? document : null, deps = {}) {
  const host = root?.getElementById?.('landing-portal') || root?.querySelector?.('#landing-portal');
  if (!host) return null;

  const hit = host.querySelector('#landing-portal-hit') || host;
  const canvas = host.querySelector('#landing-portal-canvas');
  const poster = host.querySelector('.landing-portal-poster');
  const fallback = host.querySelector('.landing-portal-fallback');
  const matchMedia = deps.matchMedia || globalThis.matchMedia;
  const reduced = deps.reducedMotion ?? prefersReducedMotion(matchMedia);
  const coarse = deps.coarse ?? isCoarsePointer(matchMedia);
  const lowEnd = deps.lowEnd ?? isLowEndDevice(deps.navigator);
  const state = createPortalState({ coarse, matchMedia });
  const pointer = { nx: 0, ny: 0, over: false, ripple: false };
  const spies = deps.forbiddenCalls;
  const title = root.getElementById?.('title') || host.closest?.('#title');
  const probeTimes = [];
  let dropped = false;

  hit.setAttribute?.('aria-label', LANDING_PORTAL_ARIA);
  hit.setAttribute?.('type', hit.tagName === 'BUTTON' ? 'button' : hit.getAttribute?.('type') || 'button');

  let ctx = null;
  try {
    ctx = !reduced && !lowEnd && canvas?.getContext?.('2d');
  } catch {
    ctx = null;
  }
  if (shouldUsePoster({ reducedMotion: reduced, lowEnd, canvasOk: !!ctx, matchMedia, navigator: deps.navigator })) {
    ctx = null;
  }
  if (ctx) paintLive(host, canvas, poster, fallback);
  else paintPoster(host, canvas, poster, fallback);

  let intersecting = true;
  let raf = 0;
  let last = 0;
  const rafFn = deps.raf || globalThis.requestAnimationFrame;
  const cafFn = deps.caf || globalThis.cancelAnimationFrame;

  const titleHidden = () => !!title?.classList?.contains?.('hidden');
  const pageHidden = () => (deps.hidden ?? (typeof document !== 'undefined' && document.hidden));

  function shouldRun() {
    return !!ctx && !reduced && intersecting && !titleHidden() && !pageHidden();
  }

  function dropToPoster() {
    dropped = true;
    stop();
    ctx = null;
    paintPoster(host, canvas, poster, fallback);
    deps.onSlow?.();
  }

  function frame(now) {
    raf = 0;
    if (!shouldRun() || dropped) return;
    const t = now || 0;
    if (last) probeTimes.push(t);
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
    last = t;
    if (probeTimes.length >= PORTAL_FPS_PROBE_FRAMES && shouldDropForFps(portalFps(probeTimes))) {
      dropToPoster();
      return;
    }
    stepPortalState(state, dt, pointer);
    const dpr = portalDpr({ coarse, matchMedia, devicePixelRatio: deps.devicePixelRatio });
    const sized = sizeCanvas(canvas, dpr);
    if (!sized.ready) {
      if (shouldRun() && !dropped) raf = rafFn(frame);
      return;
    }
    drawPortalFrame(ctx, sized.w, sized.h, state);
    if (shouldRun() && !dropped) raf = rafFn(frame);
  }

  function kick() {
    if (!shouldRun() || raf) return;
    last = 0;
    raf = rafFn(frame);
  }

  function stop() {
    if (raf && cafFn) cafFn(raf);
    raf = 0;
  }

  function activate(event) {
    event?.preventDefault?.();
    if (spies) spies.activate = (spies.activate || 0) + 1;
    state.burst = 1;
    pointer.ripple = true;
    if (ctx) {
      stepPortalState(state, 0, pointer);
      const dpr = portalDpr({ coarse, matchMedia, devicePixelRatio: deps.devicePixelRatio });
      const sized = sizeCanvas(canvas, dpr);
      if (sized.ready) drawPortalFrame(ctx, sized.w, sized.h, state);
    }
    const cta = (deps.cta && deps.cta()) || landingCta(root);
    focusLandingCta(cta, {
      reduced,
      scrollIntoView: deps.scrollIntoView,
      focus: deps.focus,
    });
    kick();
  }

  const onMove = (event) => {
    const p = pointerFromEvent(hit, event);
    pointer.nx = p.nx;
    pointer.ny = p.ny;
    pointer.over = true;
    if (event.type === 'pointermove' && event.pressure !== 0) pointer.ripple = true;
    kick();
  };
  const onEnter = () => { pointer.over = true; kick(); };
  const onLeave = () => { pointer.over = false; };
  const onKey = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault?.();
      activate(event);
    }
  };

  hit.addEventListener?.('pointermove', onMove);
  hit.addEventListener?.('pointerenter', onEnter);
  hit.addEventListener?.('pointerleave', onLeave);
  hit.addEventListener?.('pointerdown', (event) => { pointer.ripple = true; onMove(event); });
  hit.addEventListener?.('click', activate);
  hit.addEventListener?.('keydown', onKey);
  const vis = () => { if (shouldRun()) kick(); else stop(); };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', vis);

  let io = null;
  const Observer = deps.IntersectionObserver || globalThis.IntersectionObserver;
  if (typeof Observer === 'function') {
    io = new Observer((entries) => {
      intersecting = entries.some((e) => e.isIntersecting);
      vis();
    });
    io.observe(host);
  }
  let mo = null;
  const Mut = deps.MutationObserver || globalThis.MutationObserver;
  if (title && typeof Mut === 'function') {
    mo = new Mut(vis);
    mo.observe(title, { attributes: true, attributeFilter: ['class'] });
  }

  if (ctx && !reduced) {
    const dpr = portalDpr({ coarse, matchMedia, devicePixelRatio: deps.devicePixelRatio });
    const sized = sizeCanvas(canvas, dpr);
    if (sized.ready) drawPortalFrame(ctx, sized.w, sized.h, state);
    kick();
  }

  return {
    host,
    reducedMotion: reduced || !ctx,
    usingCanvas: !!ctx && !dropped,
    usingPoster: !ctx || dropped,
    state,
    activate,
    dropToPoster,
    destroy() {
      stop();
      io?.disconnect?.();
      mo?.disconnect?.();
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', vis);
      hit.removeEventListener?.('click', activate);
      hit.removeEventListener?.('keydown', onKey);
    },
  };
}
