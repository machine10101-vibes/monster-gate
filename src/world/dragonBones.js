import { TAU, UP, along, clamp, go, hash3, lerp3, limb, mix, shade, shell, sub, vein, wander } from './formKit.js';
import { SKIN } from './joinery.js';

/**
 * Bones as big as a hall: the carcass and the horned skull of a dragon. Drawn with a Joiner (joinery.js), `G` the Joiner
 * of what glows. `P` is the bone's shades: { lo, mid, hi, pit }.
 */

/** A bone's tone at (a, b) of it, `t` from its hollows (0) to where it is worn (1). */
export const boneShade = (P, a, b, seed, t) => {
  const v = clamp(t + (hash3(a, b, seed, 660) - 0.5) * 0.3, 0, 1);
  return v < 0.5 ? mix(P.lo, P.mid, v * 2) : mix(P.mid, P.hi, v * 2 - 1);
};

/** A tooth, thorn or claw from `p` along `d`, `r` thick at its root, bowed toward `bow`. */
export function fang(K, p, d, r, P, { bow = [0, 0, 0], rings = 3, sides = 5, seed = 1, root = 0.25 } = {}) {
  limb(K, along((t) => go(go(p, d, t), bow, t * t), rings), (t) => r * (1 - t) ** 0.75 * (0.94 + hash3(Math.round(t * 9), seed, 1, 661) * 0.12) + r * 0.03, null, { sides, stuff: SKIN.BONE, paint: (t, q, k, j) => boneShade(P, k, j, seed, root + t * 0.9) });
}

/** A horn along points: ringed, `tones` [root, tip], `r` thick at its root. */
export function horn(K, at, r, tones, { rings = 20, sides = 9, seed = 1 } = {}) {
  limb(K, along(at, rings), (t) => (r * (1 - t) ** 0.62 + r * 0.03) * (Math.round(t * rings) % 2 ? 0.9 : 1.04), null, {
    sides, stuff: SKIN.BONE, smooth: 0.5,
    paint: (t, q, k, j) => shade(mix(tones[0], tones[1], clamp(t * 1.5 - 0.35, 0, 1)), (k % 2 ? 0.7 : 1.14) * (0.92 + hash3(j, k, seed, 662) * 0.16)),
  });
}

/**
 * What is left of a great beast, along x and lying on its back: `half` its half length, ribs `tall` high and `wide` out to
 * either side, eight pairs of them, one or two snapped. Its spine lies half sunk in the ground.
 */
export function carcass(K, seed, P, { half = 5.1, tall = 3.85, wide = 2.9, pairs = 8 } = {}) {
  K.of(SKIN.BONE);
  const n = 15;
  const spine = (x) => 0.22 + Math.sin(((x + half) / half / 2) * 2.6) * 0.42;
  for (let k = 0; k < n; k++) {
    const x = -half + ((k + 0.5) / n) * half * 2;
    const y = spine(x);
    const s = 0.42 * (1 - Math.abs(x / half) ** 3 * 0.4);
    const w = (half / n) * 0.86;
    // A knuckle: drawn in at its waist, a wing to either side for the rib, a thorn off its back.
    limb(K, along((t) => [x + (t * 2 - 1) * w, y, 0], 3), (t) => s * [1, 0.72, 0.74, 1.06][Math.round(t * 3)], null, { sides: 7, paint: (t, q, i, j) => boneShade(P, i + k * 4, j, seed, i === 1 || i === 2 ? 0.3 : 0.75 + Math.cos(q) * 0.2), capA: shade(P.lo, 0.8), capB: shade(P.lo, 0.8) });
    for (const e of [-1, 1]) fang(K, [x, y + s * 0.3, e * s * 0.5], [0.12, s * 0.5, e * s * 1.5], s * 0.44, P, { rings: 2, sides: 4, seed: seed + k, root: 0.5 });
    if (hash3(k, 7, seed, 663) > 0.35) fang(K, [x, y + s * 0.6, 0], [0.24, s * 1.05, 0], s * 0.36, P, { rings: 2, sides: 4, seed: seed + k * 3, root: 0.5 });
  }
  for (let r = 0; r < pairs; r++) {
    const x0 = -half * 0.76 + (r / (pairs - 1)) * half * 1.42;
    const size = Math.sin(((r + 1.2) / (pairs + 1.2)) * Math.PI);
    for (const s of [-1, 1]) {
      const snapped = hash3(r, s + 2, 4, seed) > 0.8 ? 0.42 + hash3(r, s, 5, seed) * 0.2 : 1;
      const y0 = spine(x0) + 0.1;
      const turn = (hash3(r, s, 6, seed) - 0.5) * 0.5;
      const at = (t) => {
        const a = t * 2.35;
        return [x0 + t * 0.7 + turn * t * t, y0 + (1 - Math.cos(a)) * 0.5 * (tall - y0) * 1.16 * (0.5 + size * 0.5), s * (0.2 + Math.sin(a) * (wide - 0.2) * (0.55 + size * 0.45))];
      };
      const m = Math.round(10 * snapped);
      // Broad and flat, a knuckle where it hung from the spine.
      const thick = (t) => (0.035 + 0.165 * (1 - t) ** 0.55) * (t < 0.05 ? 1.5 : 1) * (0.75 + size * 0.3);
      limb(K, along(at, m, 0, snapped), (t, q) => thick(t * snapped) * (1 + 0.62 * Math.cos(q) ** 2), null, {
        sides: 6, up: [1, 0, 0], smooth: 0.6,
        paint: (t, q, k, j) => boneShade(P, k, j + r * 7, seed + s, 0.3 + t * snapped * 0.5 + (Math.abs(Math.cos(q)) > 0.8 ? 0.25 : 0)),
        capB: snapped < 1 ? P.pit : P.hi,
      });
      if (snapped < 1) for (let k = 0; k < 2; k++) fang(K, at(snapped), go([0, 0, 0], sub(at(snapped), at(snapped - 0.06)), 0.8 + k * 0.5), thick(snapped) * 0.7, P, { bow: [k ? 0.1 : -0.12, 0, 0], rings: 1, sides: 4, seed: seed + k, root: 0.6 });
    }
  }
}

/** The sections of a dragon's skull from the back of its crown to its nose: [z, half width, height, height of its keel]. */
const SKULL = [
  [-2.38, 0.62, 0.52, 0], [-2.05, 0.84, 0.76, 0.02], [-1.2, 0.97, 0.94, 0.05], [0, 1.0, 1.0, 0.09], [1.2, 1.0, 0.99, 0.12], [2.1, 0.99, 0.95, 0.15], [2.9, 0.95, 0.85, 0.16],
  [3.5, 0.82, 0.73, 0.17], [4.1, 0.65, 0.62, 0.17], [5, 0.565, 0.545, 0.17], [6, 0.51, 0.475, 0.16], [7, 0.455, 0.41, 0.15], [8, 0.41, 0.355, 0.13],
  [8.7, 0.4, 0.375, 0.11], [9.4, 0.435, 0.44, 0.1], [10.1, 0.455, 0.45, 0.08], [10.7, 0.42, 0.36, 0.06], [11.02, 0.3, 0.22, 0.02],
];

/**
 * A dragon's skull with its jaws open over a way, facing +z, the hinge of the jaw at the origin: the way runs under its palate
 * and out between the teeth of its lower jaw. `half` is how far the way reaches to either side. `heat(k)` gives the fire that
 * still sits in it, from its cool edge (0) to its heart (1).
 */
export function skullGate(K, G, half, P, heat, horns, seed = 1) {
  const y0 = 5;
  const [wide, high] = [half + 0.85, 4.25];
  K.of(SKIN.BONE);
  // Its dome and snout, one skin from lip to lip.
  const turns = [0, 0.11, 0.23, 0.34, 0.42, 0.47, 0.5, 0.53, 0.58, 0.66, 0.77, 0.89, 1].map((v) => v * Math.PI);
  const nu = turns.length - 1;
  const nv = SKULL.length - 1;
  const at = (i, j) => {
    const [z, w, h, keel] = SKULL[Math.max(0, Math.min(nv, j))];
    const q = turns[Math.max(0, Math.min(nu, i))];
    const [c, s] = [Math.cos(q), Math.sin(q)];
    const mid = i === nu / 2;
    const n = 1 + (mid ? 0 : (hash3(Math.min(i, nu - i), j, seed, 664) - 0.5) * 0.045);
    // The cheek is hollow in front of the eye; the crown has a crest down its middle.
    const cheek = 1 - 0.13 * Math.sin(clamp((z - 3.4) / 5, 0, 1) * Math.PI) * Math.max(0, Math.sin(q * 2.0 + (q > Math.PI / 2 ? Math.PI : 0)));
    return [Math.sign(c) * Math.abs(c) ** 0.78 * wide * w * n * cheek, y0 + (Math.abs(s) ** 0.86 * h * n + (mid ? keel : 0)) * high, z + (mid ? 0.1 : 0)];
  };
  const skin = (i, j, p) => {
    const m = Math.min(i, nu - i);
    const up = (p[1] - y0) / high;
    const seam = (j === 6 && m > 1) || (j === 11 && m < 4) || (m === 3 && j > 7 && j < 14);
    return boneShade(P, m, j, seed, seam ? 0.08 : 0.32 + up * 0.36 + (m === nu / 2 ? 0.35 : 0) + (m === 0 ? 0.12 : 0));
  };
  shell(K, nu, nv, at, null, { smooth: 0.5, side: -1, paint: skin });
  const spot = (i, j) => {
    const [a, b] = [Math.max(0, Math.min(nu - 1, Math.floor(i))), Math.max(0, Math.min(nv - 1, Math.floor(j)))];
    const [u, v] = [i - a, j - b];
    return lerp3(lerp3(at(a, b), at(a + 1, b), u), lerp3(at(a, b + 1), at(a + 1, b + 1), u), v);
  };
  // The back of it, and its palate, ridged across.
  const back = Array.from({ length: nu + 1 }, (_, i) => at(i, 0));
  K.next().face(back, [0, 0, -1], shade(P.lo, 0.9));
  shell(K, 6, nv, (i, j) => {
    const p = at(0, j);
    const e = (i / 3 - 1);
    return [p[0] * -e, y0 + (1 - e * e) * 0.5 * (j ? 1 : 0) - (j % 2 ? 0.07 : 0), p[2]];
  }, null, { smooth: 0.4, side: 1, paint: (i, j) => shade(boneShade(P, i, j, seed, j % 2 ? 0.45 : 0.15), 0.8) });
  // Cracks through the crown, dark but for a few with fire still in them.
  for (let k = 0; k < 7; k++) {
    const lit = k % 3 !== 2;
    vein(K, lit ? G : null, spot, wander(seed * 3 + k, [3.2, 8.8, 4.6, 7.6, 2.4, 9.8, 5.2][k], [1.2, 2, 5.2, 8.2, 8.6, 10.6, 13][k], [0.1, -0.16, 0.12, 0.14, -0.1, 0.12, -0.14][k], 0.42, 7, 0.36), (t) => 0.075 * Math.sin(Math.PI * clamp(t, 0.04, 0.97)) + 0.004, (t) => heat(0.35 + Math.sin(t * Math.PI) * 0.4), { side: -1, lip: P.pit, lift: 0.05 });
  }
  for (const s of [-1, 1]) {
    const X = (x, y, z) => [s * x, y, z];
    // Eyes: great slanted sockets either side of the root of the snout, that look down the way at whoever comes up it.
    const eye = (a, d = 0, k = 1) => {
      const [u, v] = [Math.cos(a) * 1.34 * k, Math.sin(a) * 0.74 * k * (Math.cos(a) < 0 ? 0.8 : 1.05)];
      const [x, y] = [3.72 + u, 7.02 + v + u * 0.4];
      return X(x, y, 4.5 - (x - 2.4) * 0.72 - Math.max(0, y - 7) * 0.35 + d);
    };
    const ring = Array.from({ length: 12 }, (_, k) => (k / 12) * TAU);
    const out = [s * 0.55, 0.2, 0.8];
    K.next().face(ring.map((a) => eye(a, 0.02)), out, 0x120a08, { stuff: SKIN.DARK });
    G.next();
    for (let k = 0; k < 12; k++) {
      const [a, b] = [ring[k], ring[(k + 1) % 12]];
      G.face([eye(a, 0.07, 0.66), eye(b, 0.07, 0.66), eye(b, 0.07, 0.34), eye(a, 0.07, 0.34)], out, heat(0.45));
      G.face([eye(a, 0.07, 0.34), eye(b, 0.07, 0.34), eye(0, 0.07, 0)], out, heat(1));
    }
    limb(K, [...ring, 0].map((a) => eye(a, 0.12)), (t) => 0.27 + 0.05 * Math.sin(t * TAU * 3), null, { sides: 6, up: out, paint: (t, q, k, j) => boneShade(P, k % 12, j, seed, 0.45 + Math.cos(q) * 0.3) });
    // The brow, a heavy ridge down toward the nose, thorned.
    const brow = (t) => X(1.35 + t * 4.35, 7.35 + t * 1.65 + Math.sin(t * Math.PI) * 0.35, 4.75 - t * 2.1);
    limb(K, along(brow, 9), (t) => 0.3 + Math.sin(t * Math.PI) * 0.4, null, { sides: 8, paint: (t, q, k, j) => boneShade(P, k, j + 9, seed, 0.5 + Math.cos(q) * 0.4), capA: P.mid, capB: P.mid });
    for (let k = 0; k < 4; k++) fang(K, go(brow(0.2 + k * 0.24), UP, 0.35), [s * 0.5, 0.75 + k * 0.28, 0.1], 0.3, P, { bow: [0, 0, -0.5], seed: k, root: 0.45 });
    // Nostrils: slits under a flared lip, coals far back in them.
    const nose = (a, d = 0, k = 1) => X(1.2 + Math.cos(a) * 0.36 * k + Math.sin(a) * 0.22 * k, 6.62 + Math.sin(a) * 0.36 * k - Math.cos(a) * 0.05, 10.42 - Math.sin(a) * 0.3 * k + d);
    const slit = ring.filter((_, k) => k % 2 === 0);
    K.next().face(slit.map((a) => nose(a)), [s * 0.2, 0.6, 1], 0x120a08, { stuff: SKIN.DARK });
    G.next().face(slit.map((a) => nose(a, 0.05, 0.5)), [s * 0.2, 0.6, 1], heat(0.5));
    limb(K, [...slit, 0].map((a) => nose(a, 0.05, 1.1)), 0.14, null, { sides: 5, up: [0, 0.5, 1], paint: (t, q, k, j) => boneShade(P, k % 6, j, seed, 0.6 + Math.cos(q) * 0.3) });
    // The great horns: up, back and out, then round to the front.
    horn(K, (t) => X(half * 0.66 + 5.7 * Math.sin(t * 1.75) ** 0.9 - 0.2, 7.7 + 6.6 * t ** 1.12, -0.2 - Math.sin(t * 2.6) * 1.5 + t * t * 3.7), 1.12, horns, { rings: 22, seed });
    limb(K, [X(half * 0.66 - 0.2, 7.9, -0.2), X(half * 0.66 + 0.55, 8.75, -0.42)], (t) => 1.42 - t * 0.2, null, { sides: 9, paint: (t, q, k, j) => boneShade(P, k, j, seed + 5, t ? 0.75 : 0.3), capB: P.lo });
    // Lesser horns down the cheek.
    for (let k = 0; k < 3; k++) horn(K, (t) => X(half + 0.3 + t * (2.3 - k * 0.4), 7.2 - k * 1.3 + t * (1 - k * 0.5), 0.5 + k * 0.85 - t * 1.4 - t * t * 0.4), 0.52, [P.hi, horns[1]], { rings: 8, sides: 6, seed: seed + k });
    // The cheek and the hinge, down to the ground: what the skull stands on.
    limb(K, along((t) => X(half + 0.45 + Math.sin(t * Math.PI) * 0.4, 6.3 * (1 - t) - 0.1, 1.05 - t * 1.15), 7), (t, q) => (0.98 - Math.sin(t * Math.PI) * 0.3 + t * 0.2) * (1 + 0.28 * Math.sin(q) ** 2) * (0.95 + hash3(Math.round(q * 3), Math.round(t * 7), seed, 665) * 0.1), null, { sides: 8, up: [1, 0, 0], paint: (t, q, k, j) => boneShade(P, k, j, seed + s, 0.62 - t * 0.35 + Math.cos(q) * s * 0.15) });
    // The lower jaw lies along the side of the way, its teeth standing.
    const jaw = (t) => X(half + 0.58 - t * 0.65 - Math.max(0, t - 0.84) ** 1.2 * 15, 0.55 + Math.sin(t * Math.PI) * 0.24 + (t > 0.95 ? 0.1 : 0), t * 9.1);
    limb(K, along(jaw, 14), (t, q) => (0.84 - t * 0.24) * (Math.cos(q) > 0.6 ? 0.86 : 1) * (0.94 + hash3(Math.round(q * 3), Math.round(t * 14), seed, 666) * 0.12), null, { sides: 8, smooth: 0.55, paint: (t, q, k, j) => boneShade(P, k, j, seed + 3, 0.42 + Math.cos(q) * 0.35), capB: P.mid });
    for (let k = 0; k < 9; k++) {
      if (hash3(k, s + 5, 2, seed) < 0.12) continue;
      const long = k === 7;
      const p = jaw(0.2 + k * 0.088);
      fang(K, [p[0], p[1] + 0.4, p[2]], [-s * 0.18, long ? 2.75 : 1.25 + hash3(k, s + 2, 1, seed) * 0.7, 0.1], long ? 0.46 : 0.33, P, { bow: [-s * (long ? 0.35 : 0.12), 0, -0.12], rings: long ? 5 : 3, sides: 6, seed: k, root: 0.35 });
    }
    // And the upper ones, hung down along the side of the snout, the fangs longest.
    for (let k = 0; k < 10; k++) {
      if (hash3(k, s + 9, 2, seed) < 0.08) continue;
      const z = 2.4 + (0.06 + k * 0.093) * 9;
      let j = 0;
      while (j < nv - 1 && SKULL[j + 1][0] < z) j++;
      const w = SKULL[j][1] + (SKULL[j + 1][1] - SKULL[j][1]) * ((z - SKULL[j][0]) / (SKULL[j + 1][0] - SKULL[j][0]));
      const len = k === 8 ? 2.6 : k === 3 ? 1.95 : 0.95 + hash3(k, s + 8, 1, seed) * 0.7;
      fang(K, X(wide * w - 0.3, y0 + 0.22, z), [0, -len - 0.2, 0.12], k === 8 ? 0.47 : 0.33, P, { bow: [0, 0, -len * 0.14], rings: k === 8 ? 5 : 3, sides: 6, seed: k + 20, root: 0.35 });
    }
  }
}
