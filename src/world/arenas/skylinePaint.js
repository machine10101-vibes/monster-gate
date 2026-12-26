import { fbm, hash2, valueNoise } from '../../engine/dice.js';
import { blend, clamp, dim, rgb, TAU } from './pigment.js';

/**
 * What stands on the horizon beyond each coliseum, painted once round: the city and its keep, the mountain that feeds
 * the forges, peaks of ice, a stepped temple over the trees, the spires of a dead town. Drawn on the inside of the sky
 * (src/world/arenas/arena.js), so it is always far off, whichever way the camera goes.
 */

/** Measures once round and up: a painter thinks in these, and may be asked in between. One is as tall as it is wide. */
export const SKYLINE = { w: 2048, h: 176 };
const { w: W, h: H } = SKYLINE;

/** Leaves, scree and mortar, seen from miles off. */
const mottle = (i, j, seed) => valueNoise(i * 0.55, j * 0.55, seed);

/** Every painter answers for one column at a time, and that for each height up it. */

/** How far round from `i` to `at`, the short way. */
const from = (i, at) => ((i - at + W * 1.5) % W) - W / 2;
/** Rolling ground that meets itself again on the far side. */
const ridge = (i, scale, seed) => fbm(Math.cos((i / W) * TAU) * scale + seed, Math.sin((i / W) * TAU) * scale + seed, seed, 4);
/** Peaks set round the ring: the highest of them at `i`, and how far down its side this is. */
function peaks(n, seed, low, high, steep) {
  const all = Array.from({ length: n }, (_, k) => ({ at: ((k + hash2(k, 1, seed) * 0.8) / n) * W, top: low + hash2(k, 2, seed) * (high - low), k: steep * (0.75 + hash2(k, 3, seed) * 0.5) }));
  const at = (i) => all.map((p) => { const d = from(i, p.at); return [p.top - Math.abs(d) * p.k, d, p.top]; });
  const highest = (i) => at(i).reduce((a, b) => (b[0] > a[0] ? b : a));
  /** Every one that stands at `i`, the lower ones nearer and so in front. */
  highest.all = (i) => at(i).filter(([y]) => y > 0).sort((a, b) => a[2] - b[2]);
  return highest;
}
const inside = (d, half) => Math.abs(d + 0.5) < half;

const PAINT = {
  grand() {
    const far = peaks(26, 401, 56, 88, 0.62);
    const towers = Array.from({ length: 64 }, (_, k) => ({ at: ((k + hash2(k, 1, 402) * 0.7) / 64) * W, half: 4 + Math.floor(hash2(k, 2, 402) * 5), top: 62 + hash2(k, 3, 402) * 26, roof: hash2(k, 4, 402) }));
    const keep = [[1280, 34, 84], [1252, 9, 104], [1308, 9, 104], [1280, 12, 122], [300, 22, 78], [282, 7, 98], [318, 7, 94]];
    const wall = (i, j, lit) => dim(rgb(0xd9c9a0), (lit ? 1.02 : 0.84) * (0.95 + mottle(i, j, 403) * 0.1));
    return (i) => {
      const [castle, city] = [keep.filter((t) => inside(from(i, t[0]), t[1] + 1)), towers.filter((t) => inside(from(i, t.at), t.half + 1))];
      const ground = 52 + ridge(i, 5, 404) * 16;
      const [y, q, high] = far(i);
      const v = y + (ridge(i, 26, 406) - 0.5) * 9;
      const field = 42 + ridge(i, 9, 407) * 14;
      return (j) => {
        if (j < field) return dim(rgb((i + Math.floor(ridge(j * 9, 6, 408) * 60)) % 90 < 34 ? 0x9cb060 : 0x7a9c5c), 0.88 + mottle(i, j, 405) * 0.2);
        for (const [at, half, top] of castle) {
          const d = from(i, at);
          const cone = half < 20 ? top + (half - Math.abs(d + 0.5)) * 1.9 : -1;
          if (half > 20 && j > top - 3 && i % 4 < 2) continue;
          if (inside(d, half) && j < top) return j % 13 > 5 && j % 13 < 10 && ((d + 40) % 7) < 2 && j > 56 ? rgb(0x6a6f86) : wall(i, j, d < half * 0.3);
          if (cone > 0 && j >= top && inside(d, half + 1) && j < cone) return dim(rgb(0xb0503c), d < 0 ? 1.08 : 0.82);
        }
        for (const { at, half, top, roof } of city) {
          const d = from(i, at);
          if (inside(d, half) && j < top) return j % 9 > 4 && j % 9 < 8 && (d + 40) % 5 < 2 ? rgb(0x7f8498) : dim(wall(i, j, d < 0), 0.97);
          if (roof > 0.35 && j >= top - 0.5 && inside(d, half + 1) && j < top + (half + 1 - Math.abs(d + 0.5)) * 0.9) return dim(rgb(roof > 0.7 ? 0x4f78a8 : 0xb8604a), d < 0 ? 1.05 : 0.86);
        }
        if (j < ground) return dim(rgb(0x7fa06a), 0.86 + mottle(i, j, 405) * 0.24);
        return j < v ? blend(rgb(q < 0 ? 0x9db4cc : 0x86a0be), rgb(0xf4f8fc), v - j < 5 + high * 0.08 + hash2(i, 1, 7) * 6 ? 0.8 : 0) : null;
      };
    };
  },
  crucible() {
    const near = peaks(48, 411, 50, 80, 1.05);
    const runs = [-9, -2, 6, 13];
    return (i) => {
      const d = from(i, 1400);
      const e = from(i, 440);
      const rough = (ridge(i, 60, 412) - 0.5) * 9;
      const [y, q] = near(i);
      const low = y + (ridge(i, 68, 416) - 0.5) * 12;
      return (j) => {
        for (const [q, top, mouth, slope] of [[d, 142, 15, 1.02], [e, 106, 10, 0.95]]) {
          const side = top - Math.max(0, Math.abs(q) - mouth) / slope + rough;
          if (j < side) {
            // Fire in the crater, and running down out of it.
            if (j > top - 6 - (hash2(i >> 1, 1, 413) * 5)) return [255, 176 - (top - j) * 7, 60];
            for (const [k, r] of runs.entries()) {
              const x = r * (1 + (top - j) / 46) + Math.sin(j * 0.16 + k * 2) * 2.4;
              const w = 1.1 + hash2(j >> 2, k, 414) * 1.4;
              if (Math.abs(q - x) < w && top - j < 40 + hash2(k, 2, 414) * 50) return blend([255, 168, 50], [190, 40, 8], (top - j) / 80);
            }
            // Black against the red of the sky, but for the rim.
            return blend(dim(rgb(0x190c0c), 0.8 + mottle(i, j, 415) * 0.5), [170, 52, 16], clamp((j - side + 5) / 12) + (q < 0 ? 0.07 : 0));
          }
        }
        return j < low ? blend(dim(rgb(0x1c0f10), 0.8 + mottle(i, j, 417) * 0.5), [110, 26, 10], clamp(1 - j / 70) * 0.7 + (q < 0 ? 0.1 : 0)) : null;
      };
    };
  },
  frostfang() {
    const ranges = [[peaks(38, 422, 58, 92, 1.2), 0x33557e, 0xd2e6f8, 9], [peaks(24, 421, 88, 138, 1.05), 0x35567f, 0x93b8dc, 12]];
    return (i) => {
      const here = ranges.flatMap(([set, stone, snow, rough]) => {
        const crag = (ridge(i, 60, 423 + rough) - 0.5) * rough;
        const drift = fbm(i * 0.17, rough, 425, 2) * 26;
        return set.all(i).map(([y, d, top]) => ({ v: y + crag, d, top, stone, snow, cap: top * 0.16 + drift }));
      });
      const field = 26 + ridge(i, 12, 428) * 30;
      return (j) => {
        if (j < field) return dim(rgb(0xa9c6e2), 0.84 + clamp((j - field + 9) / 9) * 0.2 + mottle(i, j, 429) * 0.06);
        for (const { v, d, top, stone, snow, cap } of here) {
          if (j >= v) continue;
          // One side of every ridge in the light, snow lying down from the top of it and in the gullies.
          const face = d + (fbm(j * 0.08, top, 424, 2) - 0.5) * 22 < 0;
          const white = v - j < cap || (v - j < cap * 2.4 && fbm(i * 0.2 + j * 0.12, j * 0.07, 427, 2) > 0.56);
          return dim(white ? blend(rgb(stone), rgb(snow), face ? 1 : 0.55) : rgb(stone), (face ? 1.05 : 0.8) * (0.95 + mottle(i, j, 426) * 0.1));
        }
        return null;
      };
    };
  },
  verdant() {
    const karst = peaks(30, 431, 62, 112, 2.6);
    return (i) => {
      const d = from(i, 660);
      const crown = 50 + ridge(i, 26, 433) * 22 + Math.abs(Math.sin(((i * 40) / W) * TAU)) * 5;
      const [y, q, high] = karst(i);
      const v = Math.min(y + 34, high) + (ridge(i, 80, 435) - 0.5) * 11;
      return (j) => {
        if (j < 44) return dim(rgb(0x47804c), 0.72 + ((ridge(i, 40 + (j >> 3) * 7, 436) * 26 + j) % 9) * 0.045 + mottle(i, j, 434) * 0.12);
        // The great temple, step on step, a fire on the top of it.
        const step = Math.floor((j - 40) / 11);
        const half = 78 - step * 9.4;
        if (step >= 0 && j < 134 && Math.abs(d + 0.5) < half && half > 6) {
          if (Math.abs(d + 0.5) < 9) return dim(rgb(0xb8bc98), j % 3 ? 1 : 0.76);
          const moss = fbm(i * 0.12, j * 0.12, 432, 2);
          return moss > 0.6 ? rgb(0x6f9a4c) : dim(rgb(0x9aa082), ((j - 40) % 11 > 8 ? 1.12 : 0.88) * (d < 0 ? 1.05 : 0.86));
        }
        if (Math.abs(d + 0.5) < 13 && j >= 134 && j < 150) return Math.abs(d + 0.5) < 3 && j < 145 ? [255, 190, 90] : dim(rgb(0xaeb290), j > 146 ? 1.12 : 0.92);
        if (j < crown) return dim(rgb(0x4f8a52), 0.78 + clamp((j - crown + 16) / 22) * 0.4 + mottle(i, j, 434) * 0.12);
        return j < v ? blend(rgb(j > v - 6 ? 0x7fb288 : 0x8fb4a6), rgb(0xcfe6d2), clamp(0.62 - j / 220) + (q > 0 ? 0 : 0.12)) : null;
      };
    };
  },
  gravehollow() {
    const town = Array.from({ length: 70 }, (_, k) => ({ at: ((k + hash2(k, 1, 441) * 0.8) / 70) * W, half: 4 + Math.floor(hash2(k, 2, 441) * 7), top: 50 + hash2(k, 3, 441) * 20, point: 1 + hash2(k, 4, 441) * 2.4 }));
    const church = [[840, 8, 104, 4.4], [882, 8, 104, 4.4], [861, 17, 88, 1.5], [861, 5, 116, 5], [1760, 7, 92, 4], [1782, 13, 74, 1.4]];
    return (i) => {
      const [holy, homes] = [church.filter((t) => inside(from(i, t[0]), t[1] + 1)), town.filter((t) => inside(from(i, t.at), t.half))];
      const ground = 44 + ridge(i, 10, 443) * 22;
      return (j) => {
        if (j < ground - 10) return dim(rgb(0x121828), 0.9 + mottle(i, j, 444) * 0.4);
        for (const [at, half, top, point] of holy) {
          const d = from(i, at);
          const x = Math.abs(d + 0.5);
          if (x < half && j < top) {
            if (half > 10 && Math.hypot(d + 0.5, j - top + 12) < 7) return (Math.round(Math.atan2(j - top + 12, d) * 2.6) & 1) || Math.hypot(d + 0.5, j - top + 12) < 2 ? [70, 214, 158] : [20, 34, 44];
            return x < 2 && j > top - 34 && j < top - 8 && half < 10 ? [62, 190, 142] : dim(rgb(0x1a2338), d < -half * 0.4 ? 1.5 : 1);
          }
          if (x < half + 1 && j >= top && j < top + (half + 1 - x) * point) return dim(rgb(0x131a2c), d < 0 ? 1.5 : 1);
          if (half < 10 && x < 1 && j < top + (half + 1) * point + 7) return rgb(0x10172a);
        }
        for (const { at, half, top, point } of homes) {
          const d = from(i, at);
          const x = Math.abs(d + 0.5);
          if (x < half && j < top + (half - x) * point) return j < top - 4 && j % 11 > 6 && x > 1 && x < 3 && hash2(i >> 3, j / 11 | 0, 442) > 0.55 ? [48, 150, 116] : dim(rgb(0x161e32), d < 0 ? 1.35 : 1);
        }
        return j < ground ? dim(rgb(0x121828), 1 + mottle(i, j, 444) * 0.3) : null;
      };
    };
  },
};

export const skylineAt = (id) => PAINT[id]();

/** The horizon as a picture: x once round from +x toward +z, y up from the level of the eye. Haze thickens to its foot. */
export function skylineCoat({ id, low, per = 1 }) {
  const at = skylineAt(id);
  const haze = rgb(low);
  const [w, h] = [W * per, H * per];
  const data = new Uint8ClampedArray(w * h * 4);
  for (let k = 0; k < w * h; k++) { data[k * 4] = haze[0]; data[k * 4 + 1] = haze[1]; data[k * 4 + 2] = haze[2]; }
  for (let i = 0; i < w; i++) {
    const column = at((i + 0.25) / per);
    for (let j = 0; j < h; j++) {
      const y = j / per;
      const c = column(y);
      if (!c) break;
      const o = ((h - 1 - j) * w + i) * 4;
      const [r, g, b] = blend(c, haze, Math.max(0.6 - y / 200, 0.92 - y / 70));
      data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = 255;
    }
  }
  return data;
}
