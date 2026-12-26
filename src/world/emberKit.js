import { MAGMA } from '../data/magmaLord.js';
import { SKIN, TAU, UP, along, clamp, cross, dot, go, hash3, lerp3, limb, mix, noise3, ribbon, shade, shell, sub, unit } from './formKit.js';
import { hewn } from './foldKit.js';

/**
 * What the deep of the volcano is made of: basalt that cooled in columns, crust heaved into plates, blades of black glass
 * and brimstone, drifts of ash, and the fire in the cracks of all of it. The pieces of emberProps.js are put together from
 * these. `K` draws what is solid and `G` what glows (Joiners, joinery.js); metres, y up; `seed` settles every choice.
 */

export const CRUST = { lo: 0x2a2326, mid: 0x4c4245, hi: 0x776a6a };
export const ASH = { lo: 0x5a5458, hi: 0xb0a9aa };
export const IRON = { lo: 0x2a282e, mid: 0x47454d, hi: 0x7a7884, rust: 0x6a3c24 };
export const CHAR = { lo: 0x2c2624, mid: 0x63574b, hi: 0xa08f7a, pit: 0x14100e };
export const GLASS = { lo: 0x120e1a, mid: 0x2b2142, hi: 0x5e4c86, tip: 0xc0ace4 };
export const SULPHUR = { lo: 0x94560c, mid: 0xc8a018, hi: 0xf2d838, tip: 0xfff6a0 };
export const CRUMBS = [0x3a3336, 0x4e4548, 0x2e282b, 0x5f5557];
export const [WHITE, HI, FIRE, DEEP] = [MAGMA.white, MAGMA.fireHi, MAGMA.fire, MAGMA.fireDeep];

export const lerp = (a, b, t) => a + (b - a) * t;
/** Fire at `k` from its cool edge (0) to its heart (1). */
export const heatOf = (k) => (k > 0.85 ? WHITE : k > 0.6 ? HI : k > 0.3 ? FIRE : DEEP);
/** The same, its shades running into one another. */
export const heat = (k) => (k > 0.66 ? mix(HI, WHITE, clamp((k - 0.66) * 3, 0, 1)) : k > 0.33 ? mix(FIRE, HI, (k - 0.33) * 3) : mix(DEEP, FIRE, clamp(k * 3, 0, 1)));
/** Cooled rock, `t` from the black of its joints (0) to the grey of its worn skin (1). */
export const crust = (i, j, seed, t = 0.5) => {
  const v = clamp(t * 0.8 + hash3(i, j, seed, 800) * 0.25, 0, 1);
  return v < 0.5 ? mix(CRUST.lo, CRUST.mid, v * 2) : mix(CRUST.mid, CRUST.hi, v * 2 - 1);
};
export const iron = (a, b, seed) => (hash3(a, b, seed, 801) > 0.86 ? mix(IRON.mid, IRON.rust, 0.7) : mix(IRON.lo, IRON.hi, 0.25 + hash3(a, b, seed, 802) * 0.45));

/** A crack with fire in it, along points that lie on what faces `ns`: a black lip, the glow, and a hotter thread down its middle. */
export function crack(K, G, pts, ns, w, k, { lift = 0.014, core = 0 } = {}) {
  ribbon(K, pts, ns, (t, i) => w(t, i) * 1.4 + 0.012, 0x17100f, { stuff: SKIN.DARK, lift: lift * 0.6 });
  ribbon(G, pts, ns, w, (t) => heat(k(t)), { lift });
  if (core) ribbon(G, pts, ns, (t, i) => w(t, i) * core, (t) => heat(k(t) + 0.4), { lift: lift * 1.6 });
}

/**
 * One six-sided column of cooled rock at (x, z), `r` across its half, from y0 to `top`. It has jointed into drums as it
 * shrank, each slipped a little on the last; near the foot `fire` still stands in the joints and in a split or two.
 */
export function column(K, G, x, z, r, y0, top, seed, { fire = 1, turn = 0, drum = 1.1 } = {}) {
  const h = (a, b) => hash3(a, b, seed, 803);
  const n = 6;
  const wide = Array.from({ length: n }, (_, k) => r * (0.94 + h(k, 1) * 0.12));
  const tilt = [(h(1, 2) - 0.5) * 0.34, (h(2, 2) - 0.5) * 0.34];
  const cuts = [y0];
  while (top - cuts.at(-1) > drum * 1.3) cuts.push(cuts.at(-1) + drum * (0.55 + h(cuts.length, 3) * 0.75));
  cuts.push(top);
  for (let b = 0; b < cuts.length - 1; b++) {
    const [lo, hi] = [cuts[b], cuts[b + 1]];
    const t = (lo - y0) / Math.max(0.1, top - y0);
    const last = b === cuts.length - 2;
    const [ox, oz] = b ? [(h(b, 4) - 0.5) * r * 0.16, (h(b, 5) - 0.5) * r * 0.16] : [0, 0];
    const at = (k, y, inn) => {
      const a = turn + ((k % n) / n) * TAU;
      const w = wide[k % n] - inn;
      const [dx, dz] = [Math.cos(a) * w, Math.sin(a) * w];
      return [x + ox + dx, y + (last && y > lo + (hi - lo) * 0.5 ? dx * tilt[0] + dz * tilt[1] : 0), z + oz + dz];
    };
    const lit = b > 0 && h(b, 6) < fire * (0.95 - t * 0.8);
    const e = Math.min(0.07, r * 0.13);
    const tone = 0.16 + h(b, 7) * 0.4 + t * 0.12;
    K.of(SKIN.STONE);
    for (let k = 0; k < n; k++) {
      const a = turn + ((k + 0.5) / n) * TAU;
      const out = [Math.cos(a), 0, Math.sin(a)];
      const c = crust(k, b, seed, tone + (Math.cos(a - 0.9) > 0.2 ? 0.16 : 0));
      const deep = [(b ? 0.8 : 0.62), (b ? 0.8 : 0.62), 1, 1];
      const [p, q] = [lo + (b ? e * 1.5 : 0), hi - e];
      K.next().face([at(k, p, 0), at(k + 1, p, 0), at(k + 1, q, 0), at(k, q, 0)], out, c, { rims: [b ? 1 : 0, 0, 1, 0], tones: deep });
      if (b) K.face([at(k, lo + e * 0.5, e), at(k + 1, lo + e * 0.5, e), at(k + 1, p, 0), at(k, p, 0)], [out[0], -0.7, out[2]], shade(c, 0.74));
      K.face([at(k, q, 0), at(k + 1, q, 0), at(k + 1, hi, e), at(k, hi, e)], [out[0], 0.8, out[2]], shade(mix(c, CRUST.hi, 0.35), 1.08));
      // The joint itself, black or alight.
      if (b) {
        const S = lit ? G : K;
        S.next().face([at(k, lo - e * 0.8, e * 1.05), at(k + 1, lo - e * 0.8, e * 1.05), at(k + 1, lo + e * 0.8, e * 1.05), at(k, lo + e * 0.8, e * 1.05)], out, lit ? heatOf(0.78 - t * 0.55 + (h(k, b + 8) - 0.5) * 0.36) : 0x171214);
      }
    }
    if (last) {
      const c = go([0, 0, 0], Array.from({ length: n }, (_, k) => at(k, hi, e)).reduce((s, p) => go(s, p, 1 / n), [0, 0, 0]), 1);
      c[1] += (h(3, 9) - 0.6) * 0.09;
      for (let k = 0; k < n; k++) K.next().face([at(k, hi, e), at(k + 1, hi, e), c], UP, shade(mix(CRUST.hi, 0xa89c9a, h(k, 10)), 0.94 + h(k, 11) * 0.12));
    }
    // A split up one of its sides.
    if (fire > 0.4 && b < 3 && h(b, 12) > 0.5 && hi - lo > 0.5) {
      const k = Math.floor(h(b, 13) * n);
      const a = turn + ((k + 0.5) / n) * TAU;
      const pts = along((s) => lerp3(at(k, lerp(lo + 0.08, hi - 0.12, s), 0), at(k + 1, lerp(lo + 0.08, hi - 0.12, s), 0), 0.5 + (hash3(Math.round(s * 5), b, seed, 804) - 0.5) * 0.5), 5);
      crack(K, G, pts, pts.map(() => [Math.cos(a), 0, Math.sin(a)]), (s) => 0.034 * Math.sin(Math.PI * clamp(s, 0.05, 0.95)) + 0.005, (s) => 0.62 - s * 0.45);
    }
  }
}

/**
 * A blade of glass from `p` along `dir`, `r` thick at its root: flat facets that meet in an edge, a point struck off to one
 * side, chips out of it. `P` are its shades from root to tip; `fire` (0 to 1) is how much light it has caught.
 */
export function blade(K, G, p, dir, len, r, P, seed, { sides = 5, flat = 0.62, fire = 0, hot = heat, rows = [0, 0.4, 0.74], stuff = SKIN.ICE } = {}) {
  const h = (a, b) => hash3(a, b, seed, 805);
  const f = unit(dir);
  const u = unit(cross(f, Math.abs(f[1]) > 0.94 ? [Math.cos(seed), 0, Math.sin(seed)] : UP));
  const v = cross(f, u);
  const spin = h(1, 1) * TAU;
  const wide = Array.from({ length: sides }, (_, k) => 0.82 + h(k, 2) * 0.36);
  const at = (k, j) => {
    const q = spin + ((k % sides) / sides) * TAU;
    const w = r * [1, 0.94, 0.76][j] * wide[k % sides] * (0.95 + h(k % sides, j + 3) * 0.1);
    return go(go(go(p, f, len * (rows[j] + (j ? (h(k % sides, 7) - 0.5) * 0.12 : 0))), u, Math.cos(q) * w), v, Math.sin(q) * w * flat);
  };
  const tip = go(go(go(p, f, len), u, (h(2, 8) - 0.5) * r * 0.7), v, (h(3, 8) - 0.5) * r * 0.4);
  const tone = (t, k) => {
    const g = clamp(t * 0.75 + h(k, 9) * 0.45 - 0.12, 0, 1);
    return g < 0.5 ? mix(P.lo, P.mid, g * 2) : mix(P.mid, P.hi, g * 2 - 1);
  };
  K.of(stuff);
  for (let k = 0; k < sides; k++) {
    const q = spin + ((k + 0.5) / sides) * TAU;
    const out = go(go([0, 0, 0], u, Math.cos(q) * flat), v, Math.sin(q));
    for (let j = 0; j < 2; j++) K.next().face([at(k, j), at(k + 1, j), at(k + 1, j + 1), at(k, j + 1)], out, tone((rows[j] + rows[j + 1]) / 2, k), { rims: [0, 1, 0, 1], tones: j ? null : [0.7, 0.7, 1, 1] });
    K.next().face([at(k, 2), at(k + 1, 2), tip], go(out, f, 0.4), mix(tone(0.9, k), P.tip, 0.25 + h(k, 10) * 0.45), { rims: [0, 1, 1] });
    if (h(k, 11) >= fire) continue;
    // Light caught in the facet: a thread that wanders up it.
    const n = unit(cross(sub(at(k + 1, 0), at(k, 0)), sub(at(k, 1), at(k, 0))));
    const N = dot(n, out) < 0 ? go([0, 0, 0], n, -1) : n;
    const s0 = 0.08 + h(k, 12) * 0.3;
    const pts = along((t) => {
      const s = clamp(0.5 + (hash3(Math.round(t * 4), k, seed, 806) - 0.5) * 0.52, 0.2, 0.8);
      const y = s0 + t * (0.94 - s0);
      return lerp3(lerp3(at(k, 0), at(k + 1, 0), s), lerp3(at(k, 1), at(k + 1, 1), s), y);
    }, 4);
    ribbon(G, pts, pts.map(() => N), (t) => r * 0.12 * Math.sin(Math.PI * clamp(t, 0.06, 0.96)) + 0.004, (t) => hot(0.86 - t * 0.6), { lift: 0.012 });
  }
  K.of();
  return tip;
}

/** Broken crust at the root of something, `r` out from it: plates that the thing has pushed up as it grew. */
export function heave(K, r, seed, { n = 9, high = 0.3, tones = null, squash = 1, y = 0, at = [0, 0] } = {}) {
  for (let k = 0; k < n; k++) {
    const h = (i) => hash3(k, i, seed, 807);
    const a = ((k + (h(1) - 0.5) * 0.5) / n) * TAU;
    const o = r * (0.7 + h(2) * 0.24);
    const [s, tall] = [r * (0.3 + h(3) * 0.14), high * (0.5 + h(4) * 0.6)];
    const c = [at[0] + Math.cos(a) * o, y, at[1] + Math.sin(a) * o * squash];
    const planes = Array.from({ length: 6 }, (_, i) => {
      const q = a + ((i + (hash3(k, i, seed, 808) - 0.5) * 0.5) / 6) * TAU;
      const n1 = unit([Math.cos(q), 0.24, Math.sin(q)]);
      return { n: n1, d: dot(n1, c) + s * (0.82 + hash3(k, i, seed, 809) * 0.3) };
    });
    // It dips outward: what is under the root has lifted its inner edge.
    const up = unit([Math.cos(a) * 0.42 + (h(5) - 0.5) * 0.2, 1, Math.sin(a) * 0.42 + (h(6) - 0.5) * 0.2]);
    planes.push({ n: up, d: dot(up, c) + tall }, { n: [0, -1, 0], d: 0.05 - y, kind: 9 });
    hewn(K, planes, seed * 7 + k, { rock: tones ? tones[k % tones.length] : CRUST, wear: 0.02, y0: y - 0.1, tall: high * 1.4 });
  }
}

/**
 * Slabs of crust heaved up in a ring round a pool, `inner(k)` to `outer(k)` metres out, `high(k)` their inner edge; fire
 * shows in the gaps between them. `from` and `turn` leave part of the ring open; `squash` flattens it along z.
 */
export function rim(K, G, n, inner, outer, high, seed, { at = [0, 0], squash = 1, from = 0, turn = TAU, gap = 0.05, glow = 0.7 } = {}) {
  for (let k = 0; k < n; k++) {
    const h = (i) => hash3(k, i, seed, 810);
    const [a0, a1] = [k, k + 1].map((i) => from + ((i + (i % n || turn < TAU ? (hash3(i % n, 0, seed, 811) - 0.5) * 0.36 : (hash3(0, 0, seed, 811) - 0.5) * 0.36)) / n) * turn);
    const [r0, r1] = [inner(k, h), outer(k, h)];
    const m = (a0 + a1) / 2;
    const tall = high(k, h);
    // Drawn as if the ring were round, then flattened.
    const flat = ({ n: q, d, kind }) => {
      const w = [q[0], q[1], q[2] / squash];
      const l = Math.hypot(...w);
      const N = w.map((v) => v / l);
      return { n: N, d: d / l + N[0] * at[0] + N[2] * at[1], kind };
    };
    const side = (a, s) => ({ n: [-Math.sin(a) * s, 0, Math.cos(a) * s], d: -gap * (0.7 + h(s + 3) * 0.8) });
    const ray = [Math.cos(m), 0, Math.sin(m)];
    const up = unit([ray[0] * (0.12 + tall * 0.42) + (h(6) - 0.5) * 0.12, 1, ray[2] * (0.12 + tall * 0.42) + (h(7) - 0.5) * 0.12]);
    const skew = m + (h(8) - 0.5) * 0.5;
    const far = m + (h(9) - 0.5) * 0.6;
    const planes = [
      side(a0, -1), side(a1, 1),
      { n: unit([-Math.cos(skew), 0.2, -Math.sin(skew)]), d: -r0 * Math.cos(skew - m) * 0.98 },
      { n: unit([Math.cos(far), 0.5, Math.sin(far)]), d: r1 * 0.9 },
      { n: up, d: up[0] * ray[0] * r0 + up[2] * ray[2] * r0 + up[1] * tall },
      { n: [0, -1, 0], d: 0.05, kind: 9 },
    ];
    // Some have cracked along their length and half of them has slid.
    const split = h(10) > 0.5 ? r0 + (r1 - r0) * (0.4 + h(11) * 0.2) : 0;
    const tone = { rock: { lo: CRUST.lo, mid: mix(CRUST.mid, CRUST.lo, h(12) * 0.4), hi: CRUST.hi }, wear: 0.028, y0: -0.1, tall: 0.6 };
    if (split) {
      const cutAt = (s, d) => ({ n: [ray[0] * s, 0, ray[2] * s], d });
      hewn(K, [...planes, cutAt(1, split)].map(flat), seed * 11 + k, tone);
      const low = planes.map((p, i) => (i === 4 ? { ...p, d: p.d - 0.07 - h(13) * 0.06 } : p));
      hewn(K, [...low, cutAt(-1, -split - 0.05)].map(flat), seed * 11 + k + 50, tone);
    } else hewn(K, planes.map(flat), seed * 11 + k, tone);
    // The gap before the next.
    const P = (r, a, y) => [at[0] + Math.cos(a) * r, y, at[1] + Math.sin(a) * r * squash];
    if (turn < TAU && k === n - 1) continue;
    const w = gap * 2.6 / r0;
    G.next().face([P(r0 * 0.96, a1 - w, 0.12), P(r0 * 0.96, a1 + w, 0.12), P(r0 + glow, a1 + w * 0.7, 0.1), P(r0 + glow, a1 - w * 0.7, 0.1)], UP, heatOf(0.35 + h(14) * 0.4));
  }
}

/** The skin of a pool or of fire that stands in a cup: `r` [x, z] across, at y; plates of it have crusted over. */
export function lava(K, G, c, r, seed, { n = 16, rings = 4, crusted = 0.24, k0 = 1 } = {}) {
  const at = (i, j) => {
    const k = ((i % n) + n) % n;
    const t = 1 - j / rings;
    const a = (k / n) * TAU + (j % 2) * (Math.PI / n);
    const w = j === rings ? 0 : t * (0.97 + hash3(k, j, seed, 812) * 0.06);
    return [c[0] + Math.cos(a) * r[0] * w, c[1], c[2] + Math.sin(a) * r[1] * w];
  };
  const set = (i, j) => hash3((i % n) >> 1, j, seed, 813) < crusted;
  shell(G, n, rings, at, (i, j) => (set(i, j) ? null : 0xffffff), { wrap: true, smooth: 0, stuff: SKIN.BARE, paint: (i, j) => heat(clamp(k0 * (0.25 + (j / rings) * 0.8) + (hash3(i % n, j, seed, 814) - 0.5) * 0.3, 0, 1)) });
  shell(K, n, rings, at, (i, j) => (set(i, j) ? 0xffffff : null), { wrap: true, smooth: 0, stuff: SKIN.STONE, paint: (i, j) => crust(i, j, seed, 0.1) });
}

/** A drift of ash (or of `ash` { lo, hi }), `high(x, z)` deep and [rx, rz] across, coals in it and cracks where it still burns. */
export function drift(K, G, [rx, rz], high, seed, { n = 20, rings = 5, coals = 14, lit = 0.5, seams = 5, at = [0, 0], ash = ASH } = {}) {
  const spot = (a, r) => {
    const [x, z] = [Math.cos(a) * r * rx, Math.sin(a) * r * rz];
    return [at[0] + x, high(x, z), at[1] + z];
  };
  const grid = (i, j) => {
    const k = ((i % n) + n) % n;
    const t = 1 - j / rings;
    const p = spot((k / n) * TAU, j ? t : 0.9 + hash3(k, 1, seed, 815) * 0.14);
    if (!j) p[1] = -0.03;
    return p;
  };
  shell(K, n, rings, grid, null, { wrap: true, smooth: 0.85, stuff: SKIN.EARTH, paint: (i, j, p) => mix(ash.lo, ash.hi, clamp((j / rings) * 0.5 + noise3(p[0] * 2 + 9, 1, p[2] * 2 + 9, seed) * 0.7 - 0.1, 0, 1)) });
  const up = (a, r) => {
    const e = 0.06;
    return unit(cross(sub(spot(a + e, r), spot(a - e, r)), sub(spot(a, r - e), spot(a, r + e))));
  };
  for (let k = 0; k < seams; k++) {
    const h = (i) => hash3(k, i, seed, 816);
    const a0 = ((k + h(1) * 0.7) / seams) * TAU;
    const path = Array.from({ length: 6 }, (_, q) => [a0 + (hash3(k, q, seed, 817) - 0.5) * 0.34, clamp(0.26 + (q / 5) * (0.36 + h(2) * 0.24), 0.05, 0.9)]);
    const N = path.map(([a, r]) => { const m = up(a, r); return m[1] < 0 ? m.map((v) => -v) : m; });
    crack(K, G, path.map(([a, r]) => spot(a, r)), N, (t) => 0.05 * Math.sin(Math.PI * clamp(t, 0.05, 0.96)) + 0.006, (t) => 0.62 - t * 0.5, { lift: 0.03 });
  }
  for (let k = 0; k < coals; k++) {
    const h = (i) => hash3(k, i, seed, 818);
    const p = spot(k * 2.4 + seed, 0.16 + Math.sqrt((k + 0.5) / coals) * 0.74);
    const s = 0.05 + h(1) * 0.06;
    const on = h(2) < lit;
    (on ? G : K).of(on ? SKIN.BARE : SKIN.STONE).chunk([p[0], p[1] + s * 0.25, p[2]], [s * 1.3, s * 0.8, s], on ? heatOf(h(3) * 0.75) : [0x1c1817, 0x332c2b, 0x262021][k % 3], { n: 6, seed: seed + k, turn: k, under: 0.4 });
  }
  return spot;
}

/** A horn or a hook of crust along points, ringed, `r` thick at its root. */
export const tusk = (K, at, r, seed, { rings = 12, sides = 7, tones = [CRUST.lo, 0x8a7c78], stuff = SKIN.STONE } = {}) => limb(K, along(at, rings), (t) => r * (1 - t) ** 0.72 * (Math.round(t * rings) % 2 ? 1.07 : 0.95) + r * 0.05, null, { sides, stuff, smooth: 0.45, paint: (t, q, k, j) => shade(mix(tones[0], tones[1], clamp(t * 1.2 - 0.1 + hash3(j, k, seed, 819) * 0.3, 0, 1)), k % 2 ? 1.08 : 0.72) });
