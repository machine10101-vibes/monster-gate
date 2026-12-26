import { IRON_C, IRON_DARK, SKIN, UP, cross, go, hash3, lash, len3, lerp3, mix, pieces, shade, sub, trio, unit } from './dwarfKit.js';
import { crate } from './furnish.js';
import * as Q from './quayKit.js';

/**
 * The galleons of the jungle coast, joined rather than carved: a hull planked strake by strake on curved frames, decks laid
 * board by board, masts in three lengths with their tops, yards, bellied sails, shrouds and ratlines. The bow is +x, the
 * waterline y 0. The decks stand at 2.3 (waist), 3.6 (forecastle), 3.5 (quarterdeck) and 4.9 (poop).
 */

const { WOOD, IRON, BRASS, CLOTH } = SKIN;
const TAU = Math.PI * 2;
const X = [1, 0, 0];
/** What a face's sides are to the painter: a corner worn pale, or a joint. */
const [CORNER, JOINT] = [1, -1];
const SHROUD = 0x4a3c2c;
const LAID = 0x8f7d56;
const SPAR = 0x5a3e28;
const BEAM = 0x6a4526;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

/** Where the hull stands: half its beam along its length, its keel, its decks and the width at any height. `sx` runs -1..1. */
export function hullShape(L, B, o = {}) {
  const hb = (sx) => {
    let f = 1;
    if (sx < -0.55) f = 1 - 0.28 * ((-sx - 0.55) / 0.45) ** 2;
    else if (sx > 0.3) f = Math.max(0, 1 - ((sx - 0.3) / 0.7) ** 2.2) ** 0.62;
    return (B / 2) * f;
  };
  const yk = (sx) => -2.2 + (sx > 0.2 ? 1.7 * ((sx - 0.2) / 0.8) ** 2 : 0) + (sx < -0.5 ? 1.1 * ((-sx - 0.5) / 0.5) ** 2 : 0);
  const deckY = (sx) => (sx > 0.64 ? o.fore ?? 3.6 : sx < -0.72 ? o.poop ?? 4.9 : sx < -0.46 ? o.quarter ?? 3.5 : 2.3);
  const topY = (sx) => deckY(sx) + (sx > 0.64 ? 0.9 : 1.0);
  const wAt = (sx, y) => {
    const b = hb(sx);
    if (y >= 0) return b * (1 - 0.12 * Math.min(1, y / 5));
    const k = yk(sx);
    return b * (0.32 + 0.68 * Math.sqrt(clamp((y - k) / -k, 0, 1)));
  };
  return { hb, yk, deckY, topY, wAt };
}

const STATIONS = [-1, -0.92, -0.82, -0.72, -0.59, -0.46, -0.3, -0.14, 0.02, 0.18, 0.32, 0.44, 0.54, 0.64, 0.72, 0.79, 0.85, 0.9, 0.94, 0.968, 0.988, 1];
/** Stem to stern: from, to, deck, rail, and whether the rail is an open balustrade. */
const SECTIONS = [[-1, -0.72, 4.9, 5.9, true], [-0.72, -0.46, 3.5, 4.5, true], [-0.46, 0.64, 2.3, 3.3, false], [0.64, 1, 3.6, 4.5, false]];

/** The outside of the hull, its bulwarks and rails. */
function hull(K, cfg, H) {
  const h = cfg.L / 2;
  const p = (sx, y, sd, out = 0) => {
    const w = H.wAt(sx, y);
    return [sx * h + (sx > 0.9 ? out * ((sx - 0.9) / 0.1) : 0), y, sd * (w + (w > 0.02 || sx < 1 ? out : 0))];
  };
  const normal = (sx, y, sd) => {
    const e = 0.012;
    const dx = sub(p(clamp(sx + e, -1, 0.9995), y, sd), p(clamp(sx - e, -1, 1), y, sd));
    const dy = sub(p(sx, y + 0.1, sd), p(sx, y - 0.1, sd));
    return unit(cross(dx, dy)).map((v) => v * sd);
  };
  const spans = (a, b) => STATIONS.filter((s) => s >= a - 1e-6 && s <= b + 1e-6).slice(0, -1).map((s) => [s, STATIONS[STATIONS.indexOf(s) + 1]]);
  /** One strake along the hull between two heights, `out` proud of it; `ya` and `yb` may be ways of the hull's length. */
  const strake = (a, b, ya, yb, color, { out = 0, stuff = WOOD, lip = false } = {}) => {
    const [fa, fb] = [ya, yb].map((y) => (typeof y === 'function' ? y : () => y));
    for (const sd of [-1, 1]) for (const [s0, s1] of spans(a, b)) {
      K.next();
      const P = [p(s0, fa(s0), sd, out), p(s1, fa(s1), sd, out), p(s1, fb(s1), sd, out), p(s0, fb(s0), sd, out)];
      const c = typeof color === 'function' ? color(s0, sd) : color;
      if (len3(sub(P[1], P[2])) < 1e-4) P.splice(2, 1);
      const N = [[s0, fa(s0)], [s1, fa(s1)], [s1, fb(s1)], [s0, fb(s0)]].slice(0, P.length).map(([s, y]) => normal(Math.min(s, 0.995), y, sd));
      K.face(P, N[0], c, { stuff, grain: X, norms: N, rims: [JOINT, 0, JOINT, 0], end: false });
      if (!lip) continue;
      // A proud timber shows its top and its underside.
      for (const [f, n] of [[fb, UP], [fa, [0, -1, 0]]]) K.face([p(s0, f(s0), sd, out), p(s1, f(s1), sd, out), p(s1, f(s1), sd, -0.02), p(s0, f(s0), sd, -0.02)], n, c, { stuff, grain: X, rims: [CORNER, 0, 0, 0], end: false });
    }
  };
  const tone = (row) => (s, sd) => {
    const c = row % 3 === 2 && cfg.name !== 'royal' ? cfg.strake : cfg.hullBlack[(row + Math.floor(hash3(Math.round(s * 7), row, sd + 1, cfg.seed) * 3)) % 3];
    return shade(c, 0.94 + hash3(Math.round(s * 50), row, sd + 2, cfg.seed) * 0.12);
  };
  // Below the water, tarred and weeded; then the topsides up to the wale under the deck.
  const low = (t) => (s) => lerp(H.yk(s), 0, t);
  strake(-1, 1, low(0), low(0.4), cfg.keel);
  strake(-1, 1, low(0.4), low(0.75), shade(cfg.keel, 1.1));
  strake(-1, 1, low(0.75), 0, mix(cfg.keel, 0x24382c, 0.7));
  strake(-1, 1, 0, 0.2, mix(cfg.keel, 0x2f4a36, 0.8));
  for (let r = 0; r < 4; r++) strake(-1, 1, 0.2 + r * 0.43, 0.2 + (r + 1) * 0.43, tone(r));
  strake(-1, 1, 1.86, 2.13, shade(cfg.strake, 0.9), { out: 0.07, lip: true });
  strake(-1, 1, 0.52, 0.68, shade(cfg.strake, 0.8), { out: 0.05, lip: true });
  for (const [a, b, dk, top, open] of SECTIONS) {
    const n = Math.round((dk - 2.45) / 0.42);
    for (let r = 0; r < n; r++) strake(a, b, 2.13 + ((dk - 2.45) * r) / n, 2.13 + ((dk - 2.45) * (r + 1)) / n, tone(r + 4));
    strake(a, b, dk - 0.32, dk - 0.17, cfg.trim, { out: 0.05, lip: true });
    if (open) {
      strake(a, b, dk - 0.17, dk + 0.18, tone(1));
      strake(a, b, dk + 0.18, dk + 0.42, cfg.stripe);
    } else {
      strake(a, b, dk - 0.17, top - 0.68, tone(3));
      strake(a, b, top - 0.68, top - 0.14, cfg.stripe);
    }
    // The bulwark's inner side, its rail and what stands under it.
    const wall = open ? dk + 0.42 : top - 0.1;
    const cap = (y, wide, thick) => {
      for (const sd of [-1, 1]) for (const [s0, s1] of spans(a, b)) {
        const q = (s, o, yy) => { const w = Math.max(0, H.wAt(s, y) + o); return [s * h + (s > 0.985 ? o + 0.1 : 0), yy, sd * w]; };
        K.next();
        K.face([q(s0, 0.1, y), q(s1, 0.1, y), q(s1, 0.1 - wide, y), q(s0, 0.1 - wide, y)], UP, cfg.trim, { stuff: WOOD, grain: X, rims: [CORNER, 0, CORNER, 0] });
        K.face([q(s0, 0.1, y - thick), q(s1, 0.1, y - thick), q(s1, 0.1, y), q(s0, 0.1, y)], normal(Math.min(s0, 0.99), y, sd), shade(cfg.trim, 0.96), { stuff: WOOD, grain: X, rims: [CORNER, 0, CORNER, 0], end: false });
        if (s1 < 0.98) K.face([q(s0, 0.1 - wide, y - thick), q(s1, 0.1 - wide, y - thick), q(s1, 0.1 - wide, y), q(s0, 0.1 - wide, y)], [0, 0, -sd], shade(cfg.trim, 0.86), { stuff: WOOD, grain: X, end: false });
        K.face([q(s0, 0.1, y - thick), q(s1, 0.1, y - thick), q(s1, 0.1 - wide, y - thick), q(s0, 0.1 - wide, y - thick)], [0, -1, 0], shade(cfg.trim, 0.7), { stuff: WOOD, grain: X });
      }
    };
    for (const sd of [-1, 1]) for (const [s0, s1] of spans(a, b)) {
      const q = (s, y) => [s * h - (s > 0.98 ? 0.25 : 0), y, sd * Math.max(0, H.wAt(s, y) - 0.24)];
      K.next();
      K.face([q(s0, dk), q(s1, dk), q(s1, wall), q(s0, wall)], [0, 0, -sd], shade(cfg.hullBlack[1], cfg.name === 'black' ? 1.9 : 1.2), { stuff: WOOD, grain: X, end: false });
    }
    cap(top, 0.42, 0.13);
    if (!open) continue;
    cap(dk + 0.45, 0.4, 0.06);
    const step = 0.42;
    for (const sd of [-1, 1]) for (let x = a * h + 0.25; x < b * h - 0.1; x += step) {
      const z = sd * (H.wAt(x / h, dk + 0.7) - 0.11);
      K.turn([x, dk + 0.44, z], 'y', [[0.055, 0], [0.035, 0.1, cfg.trim], [0.065, 0.2, cfg.trim], [0.03, 0.36, cfg.trim], [0.055, 0.44, cfg.trim]], { sides: 5, stuff: WOOD });
    }
  }
  // The keel's flat, unseen but closed.
  for (const [s0, s1] of spans(-1, 1)) K.face([p(s0, H.yk(s0), 1), p(s1, H.yk(s1), 1), p(s1, H.yk(s1), -1), p(s0, H.yk(s0), -1)], [0, -1, 0], cfg.keel, { stuff: WOOD, grain: X });
}

/** A deck laid along the ship between two frames: boards butted at random, a margin plank round the edge. */
function deck(K, cfg, H, a, b, dk) {
  const h = cfg.L / 2;
  const inner = (sx) => Math.max(0, H.wAt(sx, dk) - 0.24);
  const N = 48;
  const at = (k) => a + ((b - a) * k) / N;
  // How far a line at `z` runs before the hull closes on it.
  const reach = (z) => {
    let lo = null;
    let hi = null;
    for (let k = 0; k <= N; k++) if (inner(at(k)) - 0.12 >= z) { lo ??= k; hi = k; }
    if (lo == null) { let m = 0; for (let k = 0; k <= N; k++) if (inner(at(k)) > inner(at(m))) m = k; lo = hi = m; }
    return [at(lo) * h, at(hi) * h];
  };
  const wide = 0.46;
  const most = Math.max(...Array.from({ length: N + 1 }, (_, k) => inner(at(k)))) - 0.1;
  const n = Math.ceil((most - wide / 2) / wide);
  for (let i = -n; i <= n; i++) {
    const [z0, z1] = [(i - 0.5) * wide, (i + 0.5) * wide];
    const [r0, r1] = [reach(Math.abs(z0)), reach(Math.abs(z1))];
    const cuts = [];
    for (let x = a * h - 3 + hash3(i, dk * 10, 1, cfg.seed) * 5; x < b * h; x += 5.2) if (x > Math.max(r0[0], r1[0]) + 0.6 && x < Math.min(r0[1], r1[1]) - 0.6) cuts.push(x);
    for (let k = 0; k < cuts.length + 1; k++) {
      const [x0a, x0b] = k ? [cuts[k - 1], cuts[k - 1]] : [r0[0], r1[0]];
      const [x1a, x1b] = k < cuts.length ? [cuts[k], cuts[k]] : [r0[1], r1[1]];
      const c = cfg.deck[Math.floor(hash3(i, k, dk * 10, cfg.seed) * 3) % 3];
      K.next();
      K.face([[x0a, dk, z0], [x1a, dk, z0], [x1b, dk, z1], [x0b, dk, z1]].filter((q, j, A) => len3(sub(q, A[(j + 1) % 4])) > 0.01), UP, shade(c, 0.9 + hash3(i, k, 3, cfg.seed) * 0.16), { stuff: WOOD, grain: X, rims: [JOINT, JOINT, JOINT, JOINT], end: false });
    }
  }
  for (const sd of [-1, 1]) for (let k = 0; k < STATIONS.length - 1; k++) {
    const [s0, s1] = [STATIONS[k], STATIONS[k + 1]];
    if (s0 < a - 1e-6 || s1 > b + 1e-6) continue;
    const q = (s, o) => [s * h - (s > 0.985 ? 0.3 : 0), dk + 0.035, sd * Math.max(0, inner(s) - o)];
    K.next();
    K.face([q(s0, 0), q(s1, 0), q(s1, 0.42), q(s0, 0.42)], UP, shade(cfg.deck[0], 0.68), { stuff: WOOD, grain: X, rims: [0, JOINT, CORNER, JOINT], end: false });
  }
}

/** A wall across the ship at x, facing `f` along it, from y0 to y1. */
function bulkhead(K, cfg, H, x, f, y0, y1, color) {
  const w = H.wAt(x / (cfg.L / 2), y1) - 0.22;
  const n = Math.round((w * 2) / 0.42);
  for (let k = 0; k < n; k++) {
    const [z0, z1] = [-w + (k * w * 2) / n, -w + ((k + 1) * w * 2) / n];
    K.next();
    K.face([[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [f, 0, 0], shade(color, 0.92 + hash3(k, y0 * 10, 2, cfg.seed) * 0.16), { stuff: WOOD, grain: UP, rims: [0, JOINT, 0, JOINT], end: false });
  }
  K.box(x - 0.06, y1 - 0.14, -w, x + f * 0.1, y1 + 0.02, w, cfg.trim, { stuff: WOOD });
  return w;
}
/** A balustrade across the ship at x, on the deck at y, from z0 to z1. */
function rail(K, cfg, x, y, z0, z1) {
  K.box(x - 0.09, y + 0.86, z0, x + 0.09, y + 0.98, z1, cfg.trim, { stuff: WOOD, skip: '' });
  K.box(x - 0.07, y, z0, x + 0.07, y + 0.08, z1, shade(cfg.trim, 0.8), { stuff: WOOD });
  const n = Math.max(1, Math.round((z1 - z0) / 0.4));
  for (let k = 0; k < n; k++) K.turn([x, y + 0.06, z0 + ((k + 0.5) * (z1 - z0)) / n], 'y', [[0.06, 0], [0.035, 0.18, cfg.trim], [0.07, 0.36, cfg.trim], [0.032, 0.6, cfg.trim], [0.06, 0.8, cfg.trim]], { sides: 5, stuff: WOOD });
  for (const z of [z0, z1]) {
    K.box(x - 0.11, y, z - 0.11, x + 0.11, y + 1.06, z + 0.11, SPAR, { stuff: WOOD });
    K.orb([x, y + 1.16, z], 0.12, cfg.trim, { rows: 4, sides: 7, stuff: BRASS });
  }
}
/** A stair up from [x0, y0] to [x1, y1], `wide` across, about z. */
function stair(K, x0, y0, x1, y1, z, wide) {
  const n = Math.max(3, Math.round((y1 - y0) / 0.22));
  for (const s of [-1, 1]) K.bar([x0, y0 + 0.05, z + s * (wide / 2)], [x1, y1 + 0.05, z + s * (wide / 2)], 0.08, 0.26, SPAR, { up: UP, stuff: WOOD });
  for (let k = 1; k < n; k++) {
    const [x, y] = [lerp(x0, x1, k / n), lerp(y0, y1, k / n)];
    K.box(x - 0.16, y - 0.03, z - wide / 2, x + 0.16, y + 0.03, z + wide / 2, shade(0xa07848, 0.94 + (k % 3) * 0.06), { stuff: WOOD, grain: [0, 0, 1], skip: '' });
  }
}

/** A framed light in a wall: `f` the way it looks, `s` its half width along the wall, y0 to y1. */
function light(K, W, c, f, s, h, trim, glass) {
  const side = Math.abs(f[0]) > 0.5 ? [0, 0, 1] : X;
  const at = (u, v, o) => go(go([c[0], c[1] + v, c[2]], side, u), f, o);
  W.face([at(-s, 0, 0.03), at(s, 0, 0.03), at(s, h, 0.03), at(-s, h, 0.03)], f, glass);
  const o = { up: f, stuff: WOOD };
  K.bar(at(-s - 0.12, 0, 0.05), at(s + 0.12, 0, 0.05), 0.13, 0.16, trim, o);
  K.bar(at(-s - 0.12, h, 0.05), at(s + 0.12, h, 0.05), 0.13, 0.16, trim, o);
  for (const k of [-1, 1]) K.bar(at(k * (s + 0.05), 0, 0.05), at(k * (s + 0.05), h, 0.05), 0.1, 0.12, trim, { ...o, skip: 'nf' });
  K.bar(at(0, 0, 0.05), at(0, h, 0.05), 0.045, 0.05, trim, { ...o, skip: 'nf' });
  for (const v of [0.36, 0.7]) K.bar(at(-s, h * v, 0.05), at(s, h * v, 0.05), 0.04, 0.05, trim, { ...o, skip: 'nf' });
}

/** The flat of the stern, its two rows of lights, its mouldings and the carved board over all. */
function stern(K, W, cfg, H) {
  const x = -cfg.L / 2;
  const w = (y) => H.wAt(-1, y);
  const rows = [H.yk(-1), -0.55, 0, 0.42, 0.84, 1.26, 1.68, 2.13, 2.6, 3.05, 3.5, 3.95, 4.4, 4.85, 5.3];
  for (let k = 0; k < rows.length - 1; k++) {
    const [a, b] = [rows[k], rows[k + 1]];
    const c = b <= 0 ? cfg.keel : k % 3 === 0 && cfg.name !== 'royal' ? cfg.strake : cfg.hullBlack[k % 3];
    K.next();
    K.face([[x, a, -w(a)], [x, a, w(a)], [x, b, w(b)], [x, b, -w(b)]], [-1, 0, 0], shade(c, 0.94 + (k % 4) * 0.04), { stuff: WOOD, grain: [0, 0, 1], rims: [JOINT, CORNER, JOINT, CORNER], end: false });
  }
  const glass = [0xffd070, 0xffb840, 0xffe0a0, 0x7ad0e8, 0xffc050];
  [[3.55, 4.55, 4, 1.15], [2.4, 3.2, 3, 1.4]].forEach(([y0, y1, n, gap], r) => {
    for (let i = 0; i < n; i++) light(K, W, [x, y0, (i - (n - 1) / 2) * gap * (cfg.B > 10 ? 1.35 : 1)], [-1, 0, 0], 0.35, y1 - y0, cfg.trim, glass[(i + r) % 5]);
  });
  // Mouldings across, and pilasters up to the taffrail.
  for (const [y, d, h] of [[2.2, 0.16, 0.14], [3.34, 0.22, 0.16], [4.76, 0.24, 0.16], [5.3, 0.14, 0.1]]) K.box(x - d, y, -w(y) - 0.08, x + 0.02, y + h, w(y) + 0.08, cfg.trim, { stuff: WOOD });
  for (const s of [-1, 1]) K.bar([x - 0.06, 2.3, s * (w(2.3) - 0.1)], [x - 0.06, 5.3, s * (w(5.3) - 0.1)], 0.22, 0.2, cfg.trim, { up: X, stuff: WOOD });
  // The taffrail: an arched board with a gilt sun on it.
  const ww = w(5.4);
  const arch = (t, y) => [y, 5.4 + Math.sin(((t + 1) / 2) * Math.PI) * 0.62 + 0.42, t * ww];
  for (let k = 0; k < 10; k++) {
    const [t0, t1] = [-1 + k / 5, -1 + (k + 1) / 5];
    for (const [q, f] of [[x - 0.1, -1], [x + 0.12, 1]]) K.face([[q, 5.38, t0 * ww], [q, 5.38, t1 * ww], arch(t1, q), arch(t0, q)], [f, 0, 0], shade(cfg.stripe, 0.92), { stuff: WOOD, grain: [0, 0, 1], end: false });
    K.bar(go(arch(t0, x), UP, 0.04), go(arch(t1, x), UP, 0.04), 0.34, 0.13, cfg.trim, { up: UP, stuff: WOOD, skip: 'nf' });
  }
  K.turn([x - 0.1, 5.86, 0], X, [[0, -0.1], [0.24, -0.08, 0xe6b73c], [0.3, 0, 0xc9962c]], { sides: 12, stuff: BRASS });
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    const r = (l, q) => [x - 0.12, 5.86 + Math.sin(a + q) * l, Math.cos(a + q) * l];
    if (Math.abs(Math.sin(a)) < 0.95) K.face([r(0.32, -0.16), r(0.32, 0.16), r(0.58, 0)], [-1, 0, 0], 0xe6b73c, { stuff: BRASS });
  }
  // The rudder.
  K.box(x - 0.55, -1.5, -0.1, x, 1.7, 0.1, shade(cfg.keel, 1.5), { stuff: WOOD, grain: UP });
  for (const y of [-0.5, 0.5, 1.4]) K.box(x - 0.6, y, -0.13, x, y + 0.12, 0.13, IRON_C, { stuff: IRON });
}

/** The stem and the knee of the head, the figure under the bowsprit and the rails that run back from it. */
function beak(K, cfg, H) {
  const h = cfg.L / 2;
  const F = [[h + 0.02, -0.55], [h + 0.16, 0.2], [h + 0.42, 1.1], [h + 0.8, 1.95], [h + 1.12, 2.6]];
  for (let k = 0; k < F.length - 1; k++) {
    const [[x0, y0], [x1, y1]] = [F[k], F[k + 1]];
    const c = k ? shade(cfg.strake, 0.9) : cfg.keel;
    const back = (y) => h - 0.35 + Math.max(0, y - 1.2) * 0.42;
    for (const s of [-1, 1]) K.face([[back(y0), y0, s * 0.13], [x0, y0, s * 0.1], [x1, y1, s * 0.1], [back(y1), y1, s * 0.13]], [0, 0, s], c, { stuff: WOOD, grain: [0.5, 1, 0], rims: [0, CORNER, 0, 0] });
    K.face([[x0, y0, -0.1], [x0, y0, 0.1], [x1, y1, 0.1], [x1, y1, -0.1]], [1, -0.3, 0], shade(c, 1.1), { stuff: WOOD });
  }
  for (const sd of [-1, 1]) for (const [y, dy] of [[3.42, -0.85], [2.62, -0.35]]) {
    const s0 = 0.93;
    const from = [s0 * h, y, sd * (H.wAt(s0, y) + 0.04)];
    const to = [h + 1.0, y + dy, sd * 0.12];
    K.line([0, 0.25, 0.5, 0.75, 1].map((t) => { const q = lerp3(from, to, t); return [q[0], q[1] - Math.sin(t * Math.PI) * 0.3, q[2] + sd * Math.sin(t * Math.PI) * 0.12]; }), 0.075, cfg.trim, { sides: 5, stuff: WOOD });
  }
  // The figure: a woman in gilt, her hair and her arms swept back along the stem.
  const [gold, deep, skin, hair] = [0xdcb040, 0xc29a2c, 0xe8c890, 0xa01c28];
  K.in([h + 0.98, 2.78, 0], { roll: -0.42 }, () => {
    K.line([[-0.3, -1.15, 0], [-0.16, -0.8, 0], [-0.02, -0.4, 0], [0.04, -0.05, 0], [0.02, 0.2, 0]], (t) => [0.1, 0.2, 0.26, 0.2, 0.17][Math.round(t * 4)], (t, j) => (j % 2 ? gold : deep), { sides: 8, stuff: BRASS });
    K.orb([0.08, 0.32, 0], [0.2, 0.22, 0.25], gold, { rows: 5, sides: 8, stuff: BRASS });
    K.rod([0.04, 0.46, 0], [0.06, 0.66, 0], 0.075, skin, { sides: 6, stuff: SKIN.BARE, ends: '' });
    K.orb([0.09, 0.76, 0], [0.15, 0.18, 0.14], skin, { rows: 6, sides: 8, stuff: SKIN.BARE });
    K.line([[0.08, 0.9, 0], [-0.1, 0.84, 0], [-0.24, 0.62, 0], [-0.3, 0.3, 0], [-0.42, 0.02, 0]], (t) => [0.12, 0.17, 0.16, 0.13, 0.04][Math.round(t * 4)], hair, { sides: 7, stuff: CLOTH });
    for (const s of [-1, 1]) {
      K.line([[0.06, 0.4, s * 0.22], [-0.08, 0.16, s * 0.34], [-0.36, -0.02, s * 0.3]], (t) => 0.075 - t * 0.03, skin, { sides: 5, stuff: SKIN.BARE });
      K.line([[-0.1, -0.7, s * 0.12], [-0.42, -0.62, s * 0.2], [-0.52, -0.9, s * 0.2], [-0.36, -1.02, s * 0.18]], (t) => 0.075 - t * 0.035, gold, { sides: 5, stuff: BRASS });
    }
  });
}

/** A gun run out of its port, the lid triced up over it; or, on a merchant, a shuttered light. */
function port(K, cfg, x, w, sd, gun) {
  K.in([x, 1.2, sd * w], sd > 0 ? 0 : Math.PI, () => {
    const t = cfg.trim;
    if (!gun) {
      K.boards([-0.33, -0.2, 0.07], [0, 0.52, 0], [0.66, 0, 0], 3, 0.05, (k) => shade(0x6a3e1c, 0.92 + k * 0.08), {});
      for (const y of [-0.24, 0.34]) K.box(-0.44, y, -0.05, 0.44, y + 0.09, 0.12, t, { stuff: WOOD });
      for (const y of [-0.08, 0.2]) K.box(-0.33, y, 0, 0.1, y + 0.05, 0.09, IRON_C, { stuff: IRON });
      return;
    }
    K.face([[-0.36, -0.32, 0.03], [0.36, -0.32, 0.03], [0.36, 0.32, 0.03], [-0.36, 0.32, 0.03]], [0, 0, 1], 0x4a0f10, { stuff: SKIN.DARK });
    for (const s of [-1, 1]) {
      K.box(-0.46, s * 0.37 - 0.05, -0.05, 0.46, s * 0.37 + 0.05, 0.12, t, { stuff: WOOD });
      K.box(s * 0.41 - 0.05, -0.32, -0.05, s * 0.41 + 0.05, 0.32, 0.1, t, { stuff: WOOD, skip: 'ud' });
    }
    K.turn([0, -0.04, 0], 'z', [[0.17, 0], [0.16, 0.3, IRON_DARK], [0.18, 0.32, IRON_C], [0.18, 0.38, IRON_C], [0.13, 0.42, IRON_DARK], [0.12, 0.66, IRON_DARK], [0.17, 0.74, IRON_C], [0.15, 0.8, IRON_C], [0.085, 0.8, IRON_C], [0.07, 0.7, 0x08090b], [0, 0.7, 0x08090b]], { sides: 9, stuff: IRON });
    K.in([0, 0.42, 0.08], { pitch: -1.15 }, () => {
      K.box(-0.4, 0, -0.04, 0.4, 0.62, 0.04, shade(cfg.strake, 0.85), { stuff: WOOD, skip: '' });
      K.box(-0.36, 0.05, -0.055, 0.36, 0.57, -0.035, 0x7a1414, { stuff: WOOD, skip: '' });
    });
    K.line([[0, 0.62, 0.6], [0, 1.0, 0.04]], 0.016, LAID, { sides: 3, ends: false });
  });
}

/** One mast in three lengths, with its fighting top, its crosstrees and its pennant. */
function mast(K, cfg, mk, foot) {
  const { X: x, lower, mid, top } = mk;
  const r = mk.name === 'main' ? 0.38 : 0.33;
  const o = { sides: 10, stuff: WOOD, grain: 'along' };
  K.turn([x, foot, 0], 'y', [[r * 1.7, 0], [r * 1.7, 0.16, 0x4a3420], [r * 1.05, 0.4, 0x5a4028]], { sides: 10, stuff: WOOD });
  K.turn([x, foot, 0], 'y', [[r, 0], [r, (lower - foot) * 0.4, BEAM], [r * 0.86, lower + 0.8 - foot, shade(BEAM, 1.12)], [0, lower + 0.86 - foot, 0xa5855a, SKIN.END]], o);
  K.turn([x + r * 0.9, lower - 0.5, 0], 'y', [[r * 0.4, 0], [r * 0.68, 0.06, shade(BEAM, 1.1)], [r * 0.52, mid + 0.6 - lower + 0.5, shade(BEAM, 1.16)], [0, mid + 0.64 - lower + 0.5, 0xa5855a, SKIN.END]], { ...o, sides: 8 });
  K.turn([x + r * 0.35, mid - 0.4, 0], 'y', [[r * 0.2, 0], [r * 0.44, 0.05, shade(BEAM, 1.14)], [r * 0.24, top - mid + 0.4, shade(BEAM, 1.2)]], { ...o, sides: 7 });
  for (let y = foot + 1.1; y < lower - 0.8; y += 1.5) lash(K, [x, y, 0], UP, r * 0.94, 2, { thick: 0.05, sides: 8 });
  for (const [y, q, dx] of [[lower - 0.1, r * 1.0, 0], [lower + 0.6, r * 1.1, r * 0.3], [mid - 0.05, r * 0.72, r * 0.7], [mid + 0.45, r * 0.7, r * 0.7]]) K.turn([x + dx, y, 0], 'y', [[q * 0.8, 0], [q + 0.03, 0, IRON_C], [q + 0.03, 0.12, IRON_C], [q * 0.8, 0.12, IRON_C]], { sides: 8, stuff: IRON });
  // The top: planks on trestles, a low rail round them.
  K.boards([x - 0.9, lower + 0.24, 1.05], [0, 0, -2.1], [1.95, 0, 0], 5, 0.09, (k) => shade(0x7a5632, 0.88 + (k % 3) * 0.1), { ragged: 0.03 });
  for (const s of [-1, 1]) K.bar([x - 0.85, lower + 0.06, s * 0.5], [x + 1.0, lower + 0.06, s * 0.5], 0.14, 0.18, SPAR, { up: UP, stuff: WOOD });
  for (const [a, b] of [[[x - 0.85, -1], [x - 0.85, 1]], [[x - 0.85, 1], [x + 0.98, 1]], [[x - 0.85, -1], [x + 0.98, -1]]]) {
    K.bar([a[0], lower + 0.76, a[1]], [b[0], lower + 0.76, b[1]], 0.09, 0.07, SPAR, { up: UP, stuff: WOOD });
    for (const t of [0.02, 0.5, 0.98]) K.rod([lerp(a[0], b[0], t), lower + 0.24, lerp(a[1], b[1], t)], [lerp(a[0], b[0], t), lower + 0.76, lerp(a[1], b[1], t)], 0.035, SPAR, { sides: 4, stuff: WOOD, ends: '' });
  }
  for (const s of [-1, 1]) K.bar([x + 0.1, mid + 0.02, s * 0.62], [x + 0.1 + s * 0.02, mid + 0.02, 0], 0.08, 0.08, SPAR, { up: UP, stuff: WOOD });
  K.bar([x - 0.45, mid + 0.02, 0], [x + 0.75, mid + 0.02, 0], 0.09, 0.09, SPAR, { up: UP, stuff: WOOD });
  K.rod([x + r * 0.35, top - 0.05, 0], [x + r * 0.35, top + 0.4, 0], 0.035, 0x5a3b22, { sides: 5, stuff: WOOD });
  K.orb([x + r * 0.35, top + 0.42, 0], 0.09, 0xd9a94a, { rows: 4, sides: 7, stuff: BRASS });
  Q.flag(K, x, top + 0.28, 0, 1.75, 0.42, cfg.stripe, { fork: true, droop: 0.1 });
}

/** Where a set sail stands: `u` across it (-1..1), `v` down it (0..1). */
const canvas = (sl, mk, tear) => (u, v) => {
  const swell = 0.18 + 0.82 * Math.sin(Math.min(1, v * 1.2 + 0.04) * (Math.PI / 2));
  const edge = 1 - 0.05 * Math.sin(v * Math.PI);
  return [mk.X + 0.52 + sl.belly * (1 - u * u) * swell, sl.yard - 0.12 - v * (sl.yard - 0.12 - sl.foot) + (v > 0.99 ? 0.34 * (1 - u * u) + tear : 0), u * edge * lerp(sl.wTop, sl.wBot, v)];
};

/** A square sail drawing before the wind: seamed cloths, a reef band, roped edges, patches or rents as the ship has. */
function squareSail(K, cfg, sl, mk, si) {
  const nu = Math.max(8, Math.round(sl.wTop * 2.6));
  const nv = Math.max(6, Math.round((sl.yard - sl.foot) * 1.7));
  const old = cfg.name === 'black';
  const at = (i, j) => canvas(sl, mk, old && j === nv ? (i % 2 ? 0.1 : 0.5) + hash3(i, si, 1, cfg.seed) * 0.4 : 0)((i / nu) * 2 - 1, j / nv);
  K.cloth(nu, nv, at, (i, j) => {
    if (old && j > 1 && hash3(i, j, si, cfg.seed + 4) > 0.95) return 0x3c3c46;
    const c = sl.patch && hash3(i >> 1, j >> 1, si, cfg.seed + 9) > 0.82 ? sl.accent : sl.col[Math.floor(hash3(i, 0, si, cfg.seed) * sl.col.length)];
    return shade(c, (j === 1 ? 0.86 : 1) * (0.95 + (i % 2) * 0.09));
  }, { out: X, seams: true, thin: 0.03, back: 0.8 });
  const p = canvas(sl, mk, 0);
  for (let i = 0; i < nu; i++) {
    const q = p(((i + 0.5) / nu) * 2 - 1, 1.5 / nv);
    K.line([go(q, X, 0.02), [q[0] + 0.05, q[1] - 0.34, q[2] + 0.03]], 0.02, LAID, { sides: 3, ends: false });
  }
  for (const s of [-1, 1]) {
    K.line(Array.from({ length: 6 }, (_, k) => p(s, (k / 5) * 0.985)), 0.04, LAID, { sides: 4, ends: false });
    // Sheets and clew lines.
    const e = p(s, 0.985);
    K.line([e, [mk.X + 0.25, sl.yard - 0.2, s * 0.5]], 0.022, LAID, { sides: 3, ends: false });
    K.orb(e, 0.08, 0x5a3b22, { rows: 3, sides: 5, stuff: WOOD });
  }
  if (!old) K.line(Array.from({ length: 9 }, (_, k) => p((k / 8) * 2 - 1, 1)), 0.04, LAID, { sides: 4, ends: false });
  if (sl.skull) skull(K, p, sl);
}
/** The skull and crossed bones, painted on both sides of the sail. */
function skull(K, p, sl) {
  const R = 1.95;
  const H = sl.yard - sl.foot;
  const mid = (sl.yard + sl.foot) / 2 + 0.05;
  for (const s of [1, -1]) {
    const on = (u, v, o) => {
      const t = clamp((sl.yard - 0.12 - (mid + v * R)) / (H - 0.12), 0.02, 0.985);
      const w = lerp(sl.wTop, sl.wBot, t) * (1 - 0.05 * Math.sin(t * Math.PI));
      const q = p((u * R) / w, t);
      return [q[0] + s * (0.045 + o) - (s < 0 ? 0.03 : 0), q[1], q[2]];
    };
    const paint = (pts, o, c) => K.face(pts.map(([u, v]) => on(u, v, o)), [s, 0, 0], c, { stuff: CLOTH });
    const bone = 0xf0eee0;
    const oval = (cu, cv, ru, rv, o, c, n = 14) => {
      const at = (k, r) => [cu + Math.cos((k / n) * TAU) * ru * r, cv + Math.sin((k / n) * TAU) * rv * r];
      for (let k = 0; k < n; k++) {
        if (ru > 0.3) paint([at(k, 0.5), at(k, 1), at(k + 1, 1), at(k + 1, 0.5)], o, c);
        paint([[cu, cv], at(k, ru > 0.3 ? 0.5 : 1), at(k + 1, ru > 0.3 ? 0.5 : 1)], o, c);
      }
    };
    for (const d of [-1, 1]) {
      for (let k = 0; k < 6; k++) {
        const [a, b] = [-0.84 + k * 0.28, -0.84 + (k + 1) * 0.28];
        const e = 0.075;
        paint([[a * d - e * d, a + e], [a * d + e * d, a - e], [b * d + e * d, b - e], [b * d - e * d, b + e]], d * 0.004, bone);
      }
      for (const q of [-1, 1]) for (const [du, dv] of [[0.07, -0.05], [-0.05, 0.07]]) oval((0.86 * q + du * q) * d, 0.86 * q + dv * q, 0.12, 0.12, 0.006, bone, 7);
    }
    oval(0, 0.16, 0.5, 0.48, 0.02, bone);
    paint([[-0.3, -0.44], [0.3, -0.44], [0.34, -0.1], [-0.34, -0.1]], 0.024, bone);
    for (const d of [-1, 1]) oval(d * 0.2, 0.1, 0.14, 0.15, 0.036, 0x0c0c10, 9);
    paint([[-0.07, -0.16], [0.07, -0.16], [0, 0]], 0.036, 0x0c0c10);
    for (const u of [-0.17, -0.057, 0.057, 0.17]) paint([[u - 0.014, -0.42], [u + 0.014, -0.42], [u + 0.014, -0.25], [u - 0.014, -0.25]], 0.036, 0x0c0c10);
  }
}

/** A yard slung across its mast, with its lifts and foot ropes, and the sail on it, set or furled. */
function yard(K, cfg, sl, si) {
  const mk = cfg.masts[sl.m];
  const half = sl.wTop + 0.55;
  const r = 0.1 + sl.wTop * 0.018;
  const x = mk.X + 0.42;
  K.turn([x, sl.yard, 0], 'z', [[0, -half], [r * 0.5, -half, 0xd8a830, BRASS], [r * 0.52, -half + 0.12, 0xd8a830, BRASS], [r * 0.54, -half + 0.121, SPAR, WOOD], [r, -half * 0.35, SPAR, WOOD], [r, half * 0.35, shade(SPAR, 1.08), WOOD], [r * 0.54, half - 0.121, SPAR, WOOD], [r * 0.52, half - 0.12, 0xd8a830, BRASS], [r * 0.5, half, 0xd8a830, BRASS], [0, half, 0xd8a830, BRASS]], { sides: 8, grain: 'along' });
  for (const z of [-0.32, 0.32]) K.turn([x, sl.yard, z], 'z', [[r * 0.8, -0.06], [r + 0.03, -0.06, IRON_C], [r + 0.03, 0.06, IRON_C], [r * 0.8, 0.06, IRON_C]], { sides: 8, stuff: IRON });
  for (const sd of [-1, 1]) {
    K.line([[mk.X + 0.15, Math.min(mk.top, sl.yard + 2.2), 0], [x, sl.yard + r * 0.6, sd * (half - 0.35)]], 0.026, SHROUD, { sides: 3, ends: false });
    K.line([0, 0.25, 0.5, 0.75, 1].map((t) => [x - 0.1, sl.yard - 0.1 - Math.sin(t * Math.PI) * 0.42, sd * lerp(0.4, half - 0.3, t)]), 0.02, SHROUD, { sides: 3, ends: false });
  }
  if (sl.furl) K.in([x + 0.12, sl.yard - 0.24, 0], Math.PI / 2, () => Q.furled(K, -sl.wTop, sl.wTop, 0, 0, 0.27, { sail: sl.col[0], sailLo: shade(sl.col[0], 0.8) }));
  else squareSail(K, cfg, sl, mk, si);
}

/** Shrouds from the hull to a top, set up on deadeyes, with ratlines to climb. */
function shrouds(K, cfg, H, mk) {
  const h = cfg.L / 2;
  const n = mk.name === 'miz' ? 3 : 4;
  const dk = H.deckY(mk.X / h);
  for (const sd of [-1, 1]) {
    const foot = (k) => { const x = mk.X - 0.4 + (k - (n - 1) / 2) * 0.8; return [x, dk + 0.55, sd * (H.wAt(x / h, dk + 0.5) + 0.3)]; };
    const head = (k) => [mk.X + 0.05 + (k - (n - 1) / 2) * 0.12, mk.lower - 0.05, sd * 0.4];
    const [a, b] = [foot(0), foot(n - 1)];
    // The channel that holds them off the hull.
    K.hexa([[a[0] - 0.35, dk + 0.32, a[2] - sd * 0.4], [b[0] + 0.35, dk + 0.32, b[2] - sd * 0.4], [b[0] + 0.35, dk + 0.32, b[2] + sd * 0.08], [a[0] - 0.35, dk + 0.32, a[2] + sd * 0.08]].concat([[a[0] - 0.35, dk + 0.42, a[2] - sd * 0.4], [b[0] + 0.35, dk + 0.42, b[2] - sd * 0.4], [b[0] + 0.35, dk + 0.42, b[2] + sd * 0.08], [a[0] - 0.35, dk + 0.42, a[2] + sd * 0.08]]), SPAR);
    for (let k = 0; k < n; k++) {
      const [f, t] = [foot(k), head(k)];
      K.line([f, t], 0.036, SHROUD, { sides: 4, ends: false });
      for (const q of [0.012, 0.075]) K.orb(lerp3(f, t, q), [0.1, 0.11, 0.05], 0x2e2620, { rows: 3, sides: 6, stuff: WOOD });
      K.bar([f[0], dk + 0.4, f[2]], [f[0], dk - 0.5, sd * (H.wAt(f[0] / h, dk - 0.5) + 0.04)], 0.06, 0.03, IRON_C, { stuff: IRON, skip: 'nf' });
    }
    for (let y = dk + 1.35; y < mk.lower - 0.5; y += 0.5) {
      const t = (y - a[1]) / (mk.lower - 0.05 - a[1]);
      K.line([lerp3(a, head(0), t), lerp3(b, head(n - 1), t)], 0.02, LAID, { sides: 3, ends: false });
    }
    // The topmast's own, from the edge of the top.
    for (const q of [-0.55, 0, 0.55]) K.line([[mk.X + q, mk.lower + 0.24, sd * 1.0], [mk.X + 0.2 + q * 0.2, mk.mid, sd * 0.12]], 0.026, SHROUD, { sides: 3, ends: false });
    for (const q of [0.25, 0.45, 0.65]) K.line([-0.55, 0.55].map((e) => lerp3([mk.X + e, mk.lower + 0.24, sd * 1.0], [mk.X + 0.2 + e * 0.2, mk.mid, sd * 0.12], q)), 0.018, LAID, { sides: 3, ends: false });
  }
}

/** What stands on her decks, and all that is not hull or rig. */
function fittings(K, G, cfg, H) {
  const h = cfg.L / 2;
  const w = (x, y) => H.wAt(x / h, y);
  // Anchors catted at the bow.
  for (const sd of [-1, 1]) {
    const x = h - 2.8;
    const z = w(x, 3.2);
    K.bar([x, 3.72, sd * (z - 0.7)], [x, 3.78, sd * (z + 0.6)], 0.26, 0.26, 0x4a3420, { up: UP, stuff: WOOD });
    K.box(x - 0.15, 3.63, sd * (z + 0.52), x + 0.15, 3.93, sd * (z + 0.6), cfg.trim, { stuff: BRASS, skip: '' });
    K.line([[x, 3.65, sd * (z + 0.45)], [x, 3.1, sd * (z + 0.34)]], 0.045, LAID, { sides: 4 });
    K.in([x, 3.0, sd * (z + 0.32)], { yaw: sd > 0 ? 0 : Math.PI, size: 1.75 }, () => Q.anchor(K, 0, 0, 0));
  }
  const wheel = -0.46 * h - 1.6;
  for (const z of [-0.26, 0.26]) K.box(wheel - 0.5, 3.5, z - 0.07, wheel - 0.2, 4.72, z + 0.07, BEAM, { stuff: WOOD });
  K.rod([wheel - 0.6, 4.6, 0], [wheel, 4.6, 0], 0.09, SPAR, { sides: 7, stuff: WOOD });
  Q.helm(K, wheel, 4.6, 0, 0.98);
  // Lanterns on the taffrail.
  const aft = -h;
  const topP = H.topY(-1);
  K.rod([aft + 0.45, topP - 0.4, 0], [aft + 0.45, topP + 1.6, 0], [0.09, 0.06], SPAR, { sides: 6, stuff: WOOD });
  Q.lamp(K, G, aft + 0.45, topP + 1.6, 0, 0.58);
  for (const sd of [-1, 1]) Q.lamp(K, G, aft + 0.9, topP + 0.02, sd * (w(aft + 1, 5.5) - 0.2), 0.58);
  // Hatch, capstan, the boat's gang boards.
  const hx = cfg.name === 'black' ? -2.6 : -1.6;
  for (const s of [-1, 1]) {
    K.box(hx - 0.95, 2.3, s * 0.92, hx + 0.95, 2.56, s * 1.08, BEAM, { stuff: WOOD });
    K.box(hx + s * 0.8, 2.3, -0.92, hx + s * 0.95, 2.56, 0.92, BEAM, { stuff: WOOD });
  }
  K.face([[hx - 0.8, 2.36, -0.92], [hx + 0.8, 2.36, -0.92], [hx + 0.8, 2.36, 0.92], [hx - 0.8, 2.36, 0.92]], UP, 0x17110c, { stuff: SKIN.DARK });
  for (let k = 0; k < 5; k++) K.box(hx - 0.8 + (k + 0.5) * 0.32 - 0.05, 2.46, -0.92, hx - 0.8 + (k + 0.5) * 0.32 + 0.05, 2.54, 0.92, 0x7a5632, { stuff: WOOD });
  for (let k = 0; k < 5; k++) K.box(hx - 0.8, 2.45, -0.92 + (k + 0.5) * 0.368 - 0.05, hx + 0.8, 2.52, -0.92 + (k + 0.5) * 0.368 + 0.05, 0x6a4a2c, { stuff: WOOD });
  K.turn([4.2, 2.3, 0], 'y', [[0.52, 0], [0.52, 0.12, SPAR], [0.34, 0.2, BEAM], [0.3, 0.62, 0x7a5632], [0.44, 0.76, BEAM], [0.46, 0.98, SPAR], [0.4, 1.04, IRON_C, IRON], [0, 1.08, IRON_C, IRON]], { sides: 10, stuff: WOOD, staves: true });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.4;
    K.bar([4.2 + Math.cos(a) * 0.3, 3.16, Math.sin(a) * 0.3], [4.2 + Math.cos(a) * 1.05, 3.16, Math.sin(a) * 1.05], 0.08, 0.08, 0x7a5632, { up: UP, stuff: WOOD });
  }
  K.boards([1.0, 2.44, 2.0], [4.1, 0, 0], [0, 0, -0.9], 4, 0.08, (k) => shade(0x9a7a4c, 0.9 + (k % 3) * 0.09), { ragged: 0.12 });
  for (const x of [1.6, 4.4]) K.box(x, 2.3, 1.05, x + 0.14, 2.37, 2.05, SPAR, { stuff: WOOD });
  for (const [x, z] of [[h * 0.5, -1.6], [-h * 0.38, 1.4]]) Q.coil(K, x, 2.3, z, 0.42);
  if (cfg.name !== 'brown') return;
  // The merchant's hold will not take it all: kegs and crates about the mainmast; and her bell.
  for (let k = 0; k < 9; k++) Q.keg(K, -4.0 + (k % 3) * 0.86, 2.3, (k < 3 ? -1.75 : k < 6 ? 1.75 : 0) + (k % 2) * 0.3 + (k > 5 ? 2.6 : 0), 0.37, 0.92, k + 2);
  for (let k = 0; k < 3; k++) K.in([2.9 + k * 0.78, 2.3, -1.9 + k * 0.1], k * 0.2, () => crate(K, { w: 0.66, h: 0.66 + (k === 1 ? 0.3 : 0), d: 0.66, wood: [0xa87848, 0x9a6b3d, 0xb08a58][k] }));
  const bx = h - 3.6;
  for (const s of [-1, 1]) K.box(bx - 0.1, 3.6, s * 0.52, bx + 0.1, 5.1, s * 0.4, SPAR, { stuff: WOOD });
  K.box(bx - 0.16, 5.06, -0.66, bx + 0.16, 5.2, 0.66, BEAM, { stuff: WOOD, skip: '' });
  K.turn([bx, 4.3, 0], 'y', [[0.05, 0.72], [0.17, 0.66, 0xdcb040], [0.2, 0.36, 0xdcb040], [0.32, 0.1, 0xc9962c], [0.34, 0.04, 0xe6b73c], [0.28, 0.04, 0x6a4a14]].reverse(), { sides: 11, stuff: BRASS });
  K.orb([bx, 4.32, 0], 0.07, IRON_DARK, { rows: 4, sides: 6, stuff: IRON });
}

/** A galleon from her plan: her name, size, colours, masts and sails. */
export function buildGalleon(cfg) {
  const [K, G, W] = trio(cfg.seed);
  K.foot = 1;
  const { L, B } = cfg;
  const h = L / 2;
  const H = hullShape(L, B);
  const w = (x, y) => H.wAt(x / h, y);
  hull(K, cfg, H);
  stern(K, W, cfg, H);
  beak(K, cfg, H);
  for (const [a, b, dk] of SECTIONS) deck(K, cfg, H, a, b, dk);
  // Breaks between the decks: walls, stairs, rails across.
  const pale = shade(cfg.hullBlack[0], cfg.name === 'black' ? 2.0 : 1.15);
  const [quarter, poop, fore] = [-0.46 * h, -0.72 * h, 0.64 * h];
  const wq = bulkhead(K, cfg, H, quarter, 1, 2.3, 3.5, pale);
  const wp = bulkhead(K, cfg, H, poop, 1, 3.5, 4.9, pale);
  const wf = bulkhead(K, cfg, H, fore, -1, 2.3, 3.6, pale);
  for (const s of [-1, 1]) {
    stair(K, quarter + 1.15, 2.3, quarter + 0.1, 3.5, s * (wq - 0.62), 0.8);
    stair(K, poop + 1.2, 3.5, poop + 0.1, 4.9, s * (wp - 0.42), 0.62);
    stair(K, fore - 1.15, 2.3, fore - 0.1, 3.6, s * (wf - 0.62), 0.8);
  }
  rail(K, cfg, quarter - 0.05, 3.5, -(wq - 1.12), wq - 1.12);
  rail(K, cfg, poop - 0.05, 4.9, -(wp - 0.84), wp - 0.84);
  rail(K, cfg, fore + 0.05, 3.6, -(wf - 1.12), wf - 1.12);
  for (const [sx, y0, y1] of [[-0.46, 3.0, 4.62], [-0.72, 4.3, 6.02], [0.64, 3.0, 4.62]]) for (const s of [-1, 1]) {
    const [x, z] = [sx * h, s * (w(sx * h, y1) - 0.1)];
    K.box(x - 0.16, y0, z - 0.17, x + 0.16, y1, z + 0.17, cfg.trim, { stuff: WOOD, skip: 'd' });
    K.orb([x, y1 + 0.12, z], 0.17, cfg.trim, { rows: 5, sides: 8, stuff: BRASS });
  }
  // The great cabin's door and lights.
  K.boards([poop + 0.06, 3.5, 0.42], [0, 0.98, 0], [0, 0, -0.84], 4, 0.04, (k) => shade(0x4a2e1a, 0.9 + (k % 2) * 0.16), {});
  for (const z of [-0.5, 0.5]) K.box(poop, 3.5, z - 0.07, poop + 0.14, 4.52, z + 0.07, cfg.trim, { stuff: WOOD });
  K.box(poop, 4.46, -0.62, poop + 0.18, 4.6, 0.62, cfg.trim, { stuff: WOOD });
  K.orb([poop + 0.11, 3.98, 0.28], 0.045, 0xd9a94a, { rows: 3, sides: 6, stuff: BRASS });
  const reach = Math.min(1.75, wp - 1.4);
  for (const z of [-reach, reach]) light(K, W, [poop, 3.92, z], X, 0.27, 0.56, cfg.trim, 0xffc860);
  for (const sd of [-1, 1]) for (const dx of [1.0, 2.5]) {
    const x = -h + dx;
    // The gallery's lights lie with the hull's own turn.
    const yaw = Math.atan2(w(x + 0.3, 4) - w(x - 0.3, 4), 0.6);
    K.in([x, 3.65, sd * (w(x, 4.05) + 0.02)], -yaw * sd, () => W.in([x, 3.65, sd * (w(x, 4.05) + 0.02)], -yaw * sd, () => light(K, W, [0, 0, 0], [0, 0, sd], 0.4, 0.8, cfg.trim, dx > 2 ? 0xffb840 : 0xffe0a0)));
  }
  if (cfg.ports) for (let k = 0; k < 8; k++) for (const sd of [-1, 1]) port(K, cfg, -4.6 + k * 1.95, w(-4.6 + k * 1.95, 1.2), sd, true);
  else for (let k = 0; k < 5; k++) for (const sd of [-1, 1]) port(K, cfg, -2.8 + k * 2.6, w(-2.8 + k * 2.6, 1.2), sd, false);
  for (const mk of cfg.masts) {
    mast(K, cfg, mk, H.deckY(mk.X / h) - 0.02);
    shrouds(K, cfg, H, mk);
  }
  cfg.sails.forEach((sl, si) => yard(K, cfg, sl, si));
  // The bowsprit and the jib on its stay.
  const bs = { x0: h - 3.2, y0: 3.7, x1: h + 5.2, y1: 5.8 };
  const on = (t) => [lerp(bs.x0, bs.x1, t), lerp(bs.y0, bs.y1, t), 0];
  K.rod(on(0), on(0.62), [0.27, 0.2], BEAM, { sides: 9, stuff: WOOD });
  K.rod(on(0.5), on(1), [0.17, 0.1], shade(BEAM, 1.15), { sides: 8, stuff: WOOD });
  const along = unit(sub(on(1), on(0)));
  for (const [t, r] of [[0.42, 0.25], [0.52, 0.24], [0.61, 0.23]]) lash(K, on(t), along, r, 2, { thick: 0.05, sides: 8 });
  const [fm, mm, mz] = ['fore', 'main', 'miz'].map((n) => cfg.masts.find((m) => m.name === n));
  const jib = cfg.name === 'black' ? 0x1e1e26 : 0xe8dcb8;
  Q.sail(K, [[bs.x1 - 0.3, bs.y1 + 0.1], [fm.X + 0.4, fm.mid + 0.3], [fm.X + 4.6, 5.2]], 0.5, { sail: jib, sailLo: shade(jib, 0.8) });
  const line = (a, b, r = 0.036) => K.line([a, b], r, SHROUD, { sides: 4, ends: false });
  line([fm.X + 0.1, fm.top - 0.2, 0], [bs.x1 - 0.2, bs.y1, 0]);
  line([mm.X + 0.1, mm.top - 0.3, 0], [fm.X + 0.1, fm.mid + 0.1, 0]);
  line([mz.X + 0.1, mz.top - 0.3, 0], [mm.X - 0.1, mm.mid + 0.2, 0]);
  line([fm.X, fm.lower, 0], [h - 0.4, 4.4, 0], 0.05);
  line([mm.X, mm.lower, 0], [fm.X - 0.3, 3.0, 0], 0.05);
  line([bs.x1 - 0.4, bs.y1 - 0.15, 0], [h + 0.5, 1.2, 0], 0.05);
  for (const sd of [-1, 1]) {
    line([mm.X, mm.mid, sd * 0.2], [-h + 1.4, 5.9, sd * 2.4]);
    line([mz.X, mz.mid, sd * 0.2], [-h + 0.6, 5.9, sd * 2.0]);
    line([fm.X, fm.mid, sd * 0.2], [fm.X - 1.7, 3.3, sd * (w(fm.X - 1.7, 3.3) - 0.1)]);
  }
  // The crow's nest.
  K.turn([mm.X + 0.13, mm.mid + 1.2, 0], 'y', [[0.2, -0.1], [0.72, 0, IRON_C, IRON], [0.8, 0.1, 0x7a5632], [0.94, 0.62, 0x8a6238], [0.96, 0.64, cfg.stripe], [0.99, 0.8, cfg.stripe], [1.02, 0.82, cfg.trim], [1.02, 0.9, cfg.trim], [0.9, 0.9, cfg.trim], [0.76, 0.14, 0x3a2a1c], [0, 0.12, 0x6a4a2c]], { sides: 12, stuff: WOOD, staves: true });
  fittings(K, G, cfg, H);
  return pieces(K, G, W);
}
