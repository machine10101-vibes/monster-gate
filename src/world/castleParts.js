import { hash3, mix, shade } from '../engine/voxel.js';
import { Joiner, SKIN } from './joinery.js';
import { go, sub, unit } from './cutKit.js';
import { Wall } from './houseKit.js';
import { IRON_C, IRON_DARK } from './furnish.js';
import { archPts, ashlar, block, stoneWindow } from './falenstineKit.js';
import { ashlar as laidRound, archRing, offset, pointed, pointedPath, wallRound } from './dwarfKit.js';

/**
 * What the two great keeps share, Dawnspire (dawnspire.js) and Hellspire (hellspire.js): battered footings, a gate passage
 * under a pointed vault with its portcullis, lancets with graded glass, stepped buttresses, horns and lava cracks.
 */

export const TAU = Math.PI * 2;
const UP = [0, 1, 0];

/** The Joiners of a piece: what is solid, what glows, what is lit from within. */
export const trio = (seed) => {
  const [K, G, W] = [new Joiner(seed * 7 + 1), new Joiner(seed * 7 + 2), new Joiner(seed * 7 + 3)];
  for (const J of [G, W]) {
    J.foot = 1;
    J.vary = 0;
  }
  return [K, G, W];
};

/** Big stones leaning out from a wall's foot, up to height h and `out` before it, weathered at the top. */
export function footing(K, wall, h, out, tones, trim, { seed = 1, wide = out, mortar } = {}) {
  const low = new Wall(wall.at(-wide, 0, out), wall.u, wall.len + wide * 2);
  ashlar(K, low, 0, h - 0.24, { row: 0.6, long: 1.6, tones: tones.map((c) => shade(c, 0.92)), seed, out: 0.02, mortar });
  K.next();
  K.of(SKIN.STONE, wall.u).face([low.at(0, h - 0.24, 0.03), low.at(low.len, h - 0.24, 0.03), wall.at(wall.len, h, 0), wall.at(0, h, 0)], [wall.n[0], 1, wall.n[2]], trim, { rims: [1, 1, 0, 1] });
  K.of();
}

/** A lancet whose glass goes from the first of `tones` at its foot to the last at its point, set in dressed stone. */
export function lancet(K, W, wall, l, y, w, h, tones, o = {}) {
  const spring = y + h - w * 0.866;
  const n = tones.length;
  const P = (a, b) => wall.at(l + a, b, 0.086);
  W.next();
  W.of(SKIN.BARE);
  for (let k = 0; k < n - 1; k++) {
    const [a, b] = [y + ((spring - y) * k) / (n - 1), y + ((spring - y) * (k + 1)) / (n - 1)];
    W.face([P(-w / 2, a), P(w / 2, a), P(w / 2, b), P(-w / 2, b)], wall.n, tones[k]);
  }
  W.face(archPts(l, spring, w, w * 0.866, 'point', 6).slice(1, -1).map((p) => wall.at(p[0], p[1], 0.086)), wall.n, tones[n - 1]);
  stoneWindow(K, new Joiner(1), wall, l, y, w, h, { head: 'point', ...o });
}

/** A buttress in stages on a wall: `stages` are [top, how far it stands out, half its width], each weathered. */
export function buttress(K, wall, l, stages, tones, { trim = null, stuff = SKIN.STONE, slope = 0.5, band = SKIN.BRASS } = {}) {
  let y = 0;
  stages.forEach(([top, out, hw], q) => {
    const n = Math.max(1, Math.round((top - y - slope) / 0.9));
    for (let k = 0; k < n; k++) {
      const [a, b] = [y + ((top - slope - y) * k) / n, y + ((top - slope - y) * (k + 1)) / n];
      block(K, wall, l - hw, l + hw, a + (k ? 0.012 : 0), b, 0, out + (k % 2 ? 0.02 : 0), tones[(q * 2 + k) % tones.length], { skip: 'an', stuff });
    }
    const next = stages[q + 1]?.[1] ?? 0;
    K.next();
    K.of(stuff, wall.u);
    const P = (x, yy, d) => wall.at(l + x, yy, d);
    const e = 0.06;
    K.hexa([P(-hw - e, top - slope, 0), P(hw + e, top - slope, 0), P(hw + e, top - slope, out + e), P(-hw - e, top - slope, out + e), P(-hw, top, 0), P(hw, top, 0), P(hw, top, next + 0.02), P(-hw, top, next + 0.02)], shade(tones[0], 1.06), { skip: 'a' });
    if (trim != null) block(K, wall, l - hw - 0.05, l + hw + 0.05, top - slope - 0.16, top - slope - 0.02, 0, out + 0.07, trim, { stuff: band });
    y = top;
  });
  K.of();
}

/* ------------------------------------ the way through ------------------------------------ */

/**
 * One face of a gate, in the plane z = 0 of the frame and looking along +z: laid stone from the ground to `top` between
 * x = -w..w with a pointed way through it, in orders: [how wide, how far out, colour, stuff].
 */
export function gateFace(K, w, top, [hw, spring, rise], tones, mortar, orders, { seed = 1, row = 0.7, long = 1.35 } = {}) {
  const path = pointedPath(hw, spring, rise, { jamb: 7, n: 8 });
  const wide = orders.reduce((s, o) => s + o[0], 0);
  wallRound(K, path, -w, w, 0, top, 0, mortar);
  const wall = new Wall([-w, 0, 0], [1, 0, 0], w * 2);
  const reach = wide * 0.55;
  laidRound(K, wall, 0, top, tones, { row, long, out: 0.03, seed, arch: (y) => (y > spring + rise + reach * 0.8 ? -1 : pointed(hw + reach, y - spring, rise + reach)) });
  let r = 0;
  for (const [t, out, color, stuff = SKIN.STONE] of orders) {
    archRing(K, r ? offset(path, r) : path, t, -0.35, out, color, { stuff, proud: stuff === SKIN.STONE ? 0.02 : 0 });
    r += t;
  }
  return wide;
}

/** The passage behind it from z0 to z1: laid jambs and a ribbed vault, seen from inside. */
export function vault(K, [hw, spring, rise], z0, z1, tones, { bays = 5, rib = null } = {}) {
  const path = pointedPath(hw, spring, rise, { jamb: 7, n: 8 });
  const at = (p, z) => [p[0], p[1], z];
  for (let k = 0; k < path.length - 1; k++) {
    const [a, b] = [path[k], path[k + 1]];
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const inward = [-m[0], a[1] < spring - 0.01 && b[1] <= spring + 0.01 ? 0 : spring * 0.6 - m[1], 0];
    K.of(SKIN.STONE, [0, 0, 1]);
    for (let q = 0; q < bays; q++) {
      const s = (i) => z0 + ((z1 - z0) * (i <= 0 ? 0 : i >= bays ? bays : i + (k % 2 ? 0.25 : -0.25))) / bays;
      K.next();
      K.face([at(a, s(q)), at(a, s(q + 1)), at(b, s(q + 1)), at(b, s(q))], inward, shade(tones[Math.floor(hash3(k, q, 5, 801) * tones.length)], 0.8), { rims: [-1, -1, -1, -1] });
    }
  }
  if (rib != null) for (let q = 1; q < bays; q++) archRing(K, offset(path, -0.16), 0.18, z0 + ((z1 - z0) * q) / bays - 0.16, z0 + ((z1 - z0) * q) / bays + 0.16, rib);
  K.of();
}

/** A portcullis drawn up in that way at z: its lower points hang at height y. */
export function portcullis(K, [hw, spring, rise], z, y, { metal = IRON_DARK, tip = 0x8d939e, step = 0.62 } = {}) {
  const n = Math.round((hw * 2) / step);
  const top = (x) => {
    for (let q = 0; q <= 24; q++) if (pointed(hw, (q / 24) * rise, rise) < Math.abs(x)) return spring + (q / 24) * rise;
    return spring + rise;
  };
  for (let k = 1; k < n; k++) {
    const x = -hw + (hw * 2 * k) / n;
    const t = top(x);
    if (t < y + 0.7) continue;
    K.bar([x, t, z], [x, y + 0.5, z], 0.14, 0.14, metal, { stuff: SKIN.IRON, skip: 'nf' });
    K.bar([x, y + 0.5, z], [x, y, z], 0.16, 0.16, tip, { stuff: SKIN.IRON, to: [0.08, 0.08], skip: 'nf' });
  }
  for (let q = 0; y + 0.75 + q * 0.75 < spring + rise - 0.5; q++) {
    const yy = y + 0.75 + q * 0.75;
    const w = pointed(hw, yy - spring, rise);
    K.bar([-w, yy, z], [w, yy, z], 0.12, 0.2, shade(metal, 1.12), { stuff: SKIN.IRON, skip: 'nf' });
  }
}

/* ------------------------------------ horns, spikes, cracks ------------------------------------ */

/** A ridged horn along `pts` (a, bend, b), `r` thick at its root; its last part glows when there is a `hot` colour. */
export function horn(K, G, pts, r, [root, tip], { hot = null, n = 16, sides = 8, rings = 9, stuff = SKIN.BONE } = {}) {
  const [a, b, c] = pts;
  const at = (t) => [0, 1, 2].map((i) => (1 - t) * (1 - t) * a[i] + 2 * t * (1 - t) * b[i] + t * t * c[i]);
  const end = hot == null ? 1 : 0.88;
  const thick = (t) => r * (1 - t) ** 0.75 * (1 + Math.max(0, Math.sin(t * rings * TAU)) * 0.09) + r * 0.02;
  K.line(Array.from({ length: n + 1 }, (_, k) => at((k / n) * end)), (t) => thick(t * end), (t) => mix(root, tip, t ** 1.4), { sides, stuff });
  if (hot != null) G.line(Array.from({ length: 4 }, (_, k) => at(end + (k / 3) * (1 - end))), (t) => thick(end + t * (1 - end)) * 1.06, (t) => (t > 0.5 ? mix(hot, 0xffe08a, 0.6) : hot), { sides: 6, stuff: SKIN.BARE });
}

/** An iron spike on a collar, from `at` along `dir`. */
export function spike(K, at, h, r, { dir = UP, iron = IRON_C, sides = 6, collar = true } = {}) {
  K.turn(at, dir, [...(collar ? [[r * 1.25, 0], [r * 1.35, h * 0.05, shade(iron, 1.15)], [r * 1.05, h * 0.09, shade(iron, 0.9)]] : [[r, 0]]), [r * 0.62, h * 0.42, iron], [0, h, shade(iron, 1.3)]], { sides, stuff: SKIN.IRON });
}

/** A crack in a wall with fire in it: a jagged way up from (l, y), `len` tall, forking; its lips are charred. */
export function lavaCrack(K, G, wall, l, y, len, seed, { w = 0.15, tones = [0xff4a14, 0xff8a24, 0xffc850], d = 0.05 } = {}) {
  const way = (l0, y0, n, step, dir, s0) => {
    const pts = [[l0, y0]];
    for (let k = 1; k <= n; k++) pts.push([pts[k - 1][0] + (hash3(k, seed, s0, 811) - 0.5) * step * 1.7 + dir * step * 0.5, y0 + k * step * (0.8 + hash3(k, seed, s0, 812) * 0.3)]);
    return pts;
  };
  const draw = (J, pts, wide, depth, color) => {
    const n = pts.length - 1;
    const half = (k) => wide * (k === 0 || k === n ? 0.06 : 0.35 + Math.sin((k / n) * Math.PI) * 0.75);
    for (let k = 0; k < n; k++) {
      const [a, b] = [pts[k], pts[k + 1]];
      J.next();
      J.face([wall.at(a[0] - half(k), a[1], depth), wall.at(a[0] + half(k), a[1], depth), wall.at(b[0] + half(k + 1), b[1], depth), wall.at(b[0] - half(k + 1), b[1], depth)], wall.n, typeof color === 'function' ? color(k) : color);
    }
  };
  const n = Math.max(4, Math.round(len / 0.55));
  const main = way(l, y, n, len / n, 0, 1);
  const f = Math.floor(n * 0.45);
  const fork = way(main[f][0], main[f][1], Math.max(3, Math.round(n * 0.4)), len / n * 0.8, hash3(seed, 1, 2, 813) > 0.5 ? 1 : -1, 3);
  K.of(SKIN.DARK);
  draw(K, main, w * 2.1, d + 0.006, 0x120f10);
  draw(K, fork, w * 1.5, d + 0.004, 0x120f10);
  K.of();
  G.of(SKIN.BARE);
  draw(G, main, w, d + 0.014, (k) => tones[Math.floor(hash3(k, seed, 7, 814) * tones.length)]);
  draw(G, fork, w * 0.7, d + 0.012, (k) => tones[Math.floor(hash3(k, seed, 8, 814) * tones.length)]);
  G.of();
}

/** Two lines of gilt or iron up the edges of a gable, meeting at its point. */
export function coping(K, wall, y, half, peak, w, out, color, stuff) {
  const m = wall.len / 2;
  for (const s of [-1, 1]) K.bar(wall.at(m + s * half, y, out / 2), wall.at(m, peak, out / 2), out + 0.16, w, color, { up: unit(sub(wall.at(m + s * half, y + half, 0), wall.at(m, y, 0))), stuff });
}

/** A pinnacle: a square shaft, gablets, a crocketed spirelet from height y; returns the height of its point. */
export function pinnacle(K, [x, y, z], h, r, tones, { trim, stuff = SKIN.STONE, band = SKIN.BRASS } = {}) {
  const q = r * Math.SQRT2;
  K.turn([x, y, z], 'y', [[q, 0], [q, h * 0.4, tones[1]], [q * 1.22, h * 0.43, trim, band], [q * 1.22, h * 0.48, trim, band], [q * 0.86, h * 0.49, tones[0]], [q * 0.12, h * 0.97, tones[2]]], { sides: 4, spin: 0.125, stuff, smooth: false });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4 + 0.125) * TAU;
    for (let j = 0; j < 3; j++) {
      const t = 0.2 + j * 0.25;
      const e = q * (0.86 - 0.74 * t) * 0.98;
      const p = [x + Math.cos(a) * e, y + h * (0.49 + 0.48 * t), z + Math.sin(a) * e];
      K.bar(p, go(go(p, [Math.cos(a), 0, Math.sin(a)], r * 0.26), UP, r * 0.2), r * 0.24, r * 0.2, trim, { up: UP, to: [0.5, 0.7], stuff: band });
    }
  }
  return y + h;
}
