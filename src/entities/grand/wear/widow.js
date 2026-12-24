import { hash3 } from '../../../engine/voxel.js';
import { forge, lit, met, tone, lerp, prof } from '../../forgeKit.js';
import { piece, trunk, dome, fingers, stand } from '../../regalia.js';
import { drape, wrapT } from '../castleKit.js';

/**
 * What comes of Veshkara, the Chandelier Widow of Castle Sangrave (src/data/sangraveGear.js): the Candlesilk Robes, her
 * Candelabrum and her Veil. Black silk with a gloss on it, white web hung over that from one thread to the next, wax
 * where it has run, silver for whatever has to hold, and the red mark that says whose it was.
 */
const TAU = Math.PI * 2;
const { abs, atan2, cos, floor, hypot, max, min, sin, sqrt } = Math;

/** Black silk and black lacquer. */
const K = { deep: 0x0f0d13, lo: 0x1a1720, base: 0x282330, mid: 0x3b3447, hi: 0x625771, gleam: 0xb6abc4 };
const W = { lo: 0x8e95ae, thread: 0xa9afc6, hi: 0xeef1fa };
const S = { lo: 0x555b72, silver: 0x9ca3ba, hi: 0xdbe0ec, white: 0xffffff };
const X = { deep: 0xa98f5e, lo: 0xccb27c, wax: 0xecdcb4, hi: 0xfff7e2 };
const red = (h) => lit(h > 0.8 ? 0xffc8b4 : h > 0.45 ? 0xff4a46 : h > 0.2 ? 0xd21e34 : 0x8c0f22);
const fire = (h) => lit(h > 0.7 ? 0xfffbe6 : h > 0.42 ? 0xffe28c : h > 0.18 ? 0xffb545 : 0xff8420);

/** Silk in long folds across `u`, a gloss down the crest of each. */
const silk = (u, t = 0, k = 1, folds = 0.6) => {
  const f = sin(u * folds + t * 1.2);
  return tone(f > 0.8 ? K.hi : f > 0.2 ? K.mid : K.base, k);
};
/** Web let down in swags: `turn` counts the threads that hang, `long` is how far apart they are, `gap` from one swag to the next. */
const swag = (turn, z, long, gap, sag = 0.42, w = 0.58) => {
  const f = wrapT(turn, 1), side = min(f, 1 - f) * long;
  if (side < w) return W.hi;
  return wrapT(z + sag * gap * 4 * f * (1 - f), gap) < w * 2 ? W.thread : null;
};
/** Web drawn in to a middle: (x, y) from it, `n` threads out and a ring every `gap`. */
const web = (x, y, n, gap, w = 0.52) => {
  const r = hypot(x, y), turn = (atan2(x, y) / TAU) * n, i = Math.round(turn), side = abs(turn - i) * (TAU / n) * r;
  if (side < w && (r > gap * 1.7 || !(i & 1))) return W.hi;
  return wrapT(r + cos(turn * TAU) * gap * -0.14, gap) < w * 2 ? W.thread : null;
};
/** A leg of hers along `pts`: lacquer with a gleam along the top of it, silver at the joints, a needle for a foot. */
function leg(f, pts, r, { bands = [0.36, 0.66], tip = 0.86, thin = 0.42 } = {}) {
  f.tube(pts, (t) => (t > tip ? lerp(r * 0.66, thin, (t - tip) / (1 - tip)) : r * (1 - t * 0.3)) * (bands.some((b) => abs(t - b) < 0.02) ? 1.36 : 1), (t, q, x, y, z, side) => {
    if (t > tip || bands.some((b) => abs(t - b) < 0.02)) return met(side > 0 ? S.white : S.silver);
    return side > 0.45 ? K.gleam : side < -0.3 ? K.deep : K.mid;
  });
}
/** A candle standing at (x, y, z): the run wax round its foot, a drip or two, the wick and what is on it. */
function candle(f, x, y, z, h, r, { on = true, dish = true, tall = 1 } = {}) {
  if (dish) f.lathe(z - 1.6, z + 0.2, prof([z - 1.6, r * 0.8], [z - 0.4, r * 1.9], [z + 0.2, r * 2]), (q) => met(q > z - 0.6 ? S.white : S.silver), { cx: x, cy: y });
  f.lathe(z, z + h, prof([z, r * 1.4], [z + 1, r], [z + h - 0.8, r], [z + h, r * 0.7]), (q, a) => {
    const drip = z + h - (0.24 + hash3(floor((a / TAU + 0.5) * 6), h * 10, 0, 31) * 0.5) * h;
    return q > z + h - 0.6 ? X.hi : q > drip ? X.wax : X.lo;
  }, { cx: x, cy: y });
  f.tube([[x, y, z + h - 0.4], [x, y, z + h + 1.2]], 0.45, 0x1a1410, { curve: false });
  if (!on) return;
  const H = r * 3.6 * tall, b = z + h + 0.5;
  f.lathe(b, b + H, prof([b, r * 0.35], [b + H * 0.3, r * 1.02], [b + H * 0.62, r * 0.6], [b + H, 0.1]), (q, a, d) => fire(1.1 - d * 0.7 - (q - b) / H * 0.45), { cx: x, cy: y });
}
/** Wax run along an edge: is there any `e` below the line at `u`, and which part of a drip is it? */
const drips = (u, e, every, long, seed = 1) => {
  const n = floor(u / every), s = abs(wrapT(u, every) / every - 0.5) * 2, l = long * (0.35 + hash3(n, seed, 0, 33) * 0.65);
  if (e < 1.4) return e < 0.6 ? X.hi : X.wax;
  if (s > 0.62 || e > l) return null;
  return e > l - 1.3 ? X.hi : s > 0.36 ? X.lo : X.wax;
};

const robes = {
  helm: [['head', () => {
    const f = piece(1.25, 27, [-27, 27], [-15, 52]);
    // A close cap, down to a point between the brows.
    const open = (ax, z) => hypot(ax / 9.9, (z - 8) / (z < 8 ? 14 : 9.4)) + max(0, 2.6 - ax) * (z > 8 ? 0.055 : 0);
    dome(f, -7, 14, 29.6, 13.6, 15.8, 14.8, (p) => {
      const o = open(abs(p.x), p.z);
      if (p.front && o < 1) return null;
      if (p.front && o < 1.13) return met(S.hi);
      return silk(p.u, 0, 1, 0.42);
    }, { core: K.lo, crown: 2.1 });
    f.fill(-10, -19, -8, 10, -2, 19, (x, y, z) => (open(abs(x), z) < 0.99 ? 0 : null));
    // Eight eyes, in two rows, each under its lid.
    for (const k of [-1, 1]) for (const [x, z, r] of [[3, 20.4, 2.3], [8.4, 21.2, 1.9], [2.7, 26, 1.5], [6.8, 26, 1.3]]) {
      const y = -15.8 * sqrt(max(0.1, 1 - (x / 14.4) ** 2)) + (z - 19) * 0.5;
      f.orb(k * x, y + 0.8, z, r + 0.95, 1.6, r + 0.95, (dx, dy, dz) => (dz > 0.1 ? K.gleam : K.deep));
      f.orb(k * x, y - 0.4, z - 0.2, r, 1.7, r, (dx, dy, dz) => (hypot(dx + 0.34, dz - 0.38) < 0.24 ? lit(0xffffff) : red(0.72 - hypot(dx, dz) * 0.56)));
    }
    // The veil: web from the crown to the shoulders, in points.
    f.fill(-21, -9, -13, 21, 24, 28, (x, y, z) => {
      const a = atan2(x, y), up = max(0, z - 13) / 17.6, R = z > 13 ? 16 : 16 + (13 - z) * 0.17, r = hypot(x, y * 0.98), shell = (hypot(r / R, up) - 1) * R;
      if (abs(a) > 1.86 || abs(shell) > 0.95) return null;
      const turn = a * 1.9, f1 = wrapT(turn, 1), foot = -8.4 - (abs(f1 - 0.5) * 2) ** 2 * 4 + max(0, abs(a) - 1) * 6;
      if (z < foot) return null;
      if (z < foot + 1.1 || abs(a) > 1.8) return W.hi;
      if (shell < -0.2) return 0x3a354a;
      return swag(turn, z, max(1.6, r / 1.9), 7.6) ?? 0x4a455c;
    });
    f.lathe(26.6, 31, prof([26.6, 9.4], [28.6, 7.4], [30, 4.4], [31, 2.6]), (z, a) => (wrapT(a * 1.273, 1) < 0.2 ? met(S.lo) : met(z > 29.6 || z < 27.4 ? S.white : S.silver)), { cy: 0.8 });
    f.orb(0, 0.8, 31.6, 2.6, 2.6, 2.8, (dx, dy, dz) => red(0.9 - hypot(dx, dz - 0.2) * 0.5));
    // Four arms up off the crown, thin as hers, and a candle on each.
    for (const k of [-1, 1]) for (const [y, z, out, up] of [[-3, 28, 15.4, 36], [7, 27, 18.6, 31]]) {
      f.tube([[k * 5, y * 0.8 + 0.8, z], [k * (out - 2), y, z - 3.6], [k * (out + 3.4), y * 1.15, z + 2.4], [k * out, y * 1.2, up + 2]], [1.45, 0.95], (t, q, X1, Y1, Z1, side) => met(wrapT(t * 5, 1) < 0.14 ? S.lo : side > 0 ? S.white : S.silver));
      f.tube([[k * (out + 2.4), y * 1.15, z + 0.4], [k * (out + 5.4), y * 1.15, z - 1.4], [k * (out + 5), y * 1.15, z - 4]], [0.9, 0.35], met(S.hi));
      candle(f, k * out, y * 1.2, up + 3, 5.4, 1.7);
    }
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(1.05, 24, [-24, 24], [-16, 42]);
    // The bodice: silk, the web drawn in over it to the mark.
    trunk(f, 0, 38, prof([0, 16.4], [8, 15.2], [24, 16.8], [33, 16.4], [38, 12.6]), prof([0, 14.8], [8, 13.9], [18, 15], [25, 16.4], [33, 14.6], [38, 11.4]), prof([0, 14.8], [8, 13.6], [26, 14.6], [38, 11.2]), (p) => {
      const ax = abs(p.x), z = p.z;
      if (p.front) {
        const v = abs(z - 22), h = 0.9 + v * 0.62;
        if (v < 7.6 && ax < h) return p.d > 0.9 ? K.deep : red(v > 6.6 || ax > h - 1.1 ? 0.1 : ax < h * 0.4 ? 0.5 : 0.3);
        if (v < 8.6 && ax < h + 1.1) return K.deep;
        const w = web(p.u, z - 22, 12, 7, 0.5);
        return p.d < 1.1 && w ? w : silk(p.u, z / 38, 1, 0.5);
      }
      // Laced up the back with a silver cord.
      if (ax < 3) { const s = wrapT(z, 5) / 5; return abs(ax - abs(s - 0.5) * 5) < 0.7 ? met(S.hi) : K.deep; }
      return silk(p.u, z / 38, 1, 0.5);
    }, { core: K.lo });
    // A high collar, open at the throat, wax run along the rim of it.
    trunk(f, 33, 42, (z) => 11.4 + (z - 33) * 0.34, (z) => 11 + (z - 33) * 0.3, (z) => 11 + (z - 33) * 0.44, (p) => {
      const top = 40.6 - (p.front ? max(0, 9 - abs(p.x)) * 0.9 : 0);
      if (p.z > top || (p.front && abs(p.x) < 4 + (p.z - 33) * 0.3)) return null;
      return p.z > top - 1.2 ? met(S.hi) : p.d > 1.4 ? 0x5c1220 : silk(p.u, 0, 1.1, 0.8);
    }, { inner: 2.6, pow: 2.2 });
    // Wax, down off the hem of the bodice over the short skirt under it.
    trunk(f, -13, 2, (z) => 17 - z * 0.24, (z) => 15.4 - z * 0.2, (z) => 15.4 - z * 0.22, (p) => {
      const q = wrapT((p.ang / TAU) * 10, 1), foot = -12.4 + abs(q - 0.5) * 5;
      if (p.z < foot) return null;
      return p.z < foot + 1.1 ? W.thread : p.z < foot + 2 ? K.deep : silk(p.ang * 15, 0, 1, 0.66);
    }, { inner: 1.8, pow: 2.3 });
    trunk(f, -10, 3, (z) => 18.2 - z * 0.24, (z) => 16.6 - z * 0.2, (z) => 16.6 - z * 0.22, (p) => drips(p.ang * 16, 3 - p.z, 5.4, 12.4, 2), { inner: 1.1, pow: 2.3 });
    return stand(f);
  }], ['chest', () => {
    const f = piece(1.1, 33, [-26, 24], [2, 58]);
    // Four pairs of her legs, from the middle of the back, over the shoulders and in on the breast.
    for (const k of [-1, 1]) for (const [i, pts] of [
      [[3, 16, 32], [9.4, 14, 50], [13.4, 2, 53], [12, -13, 41], [7.4, -18.4, 31.6]],
      [[4, 17, 28], [17.4, 17, 49], [23.4, 3, 51], [20.4, -14.6, 38], [10, -19.4, 25.6]],
      [[4, 17, 23], [22, 19, 39], [29.4, 6, 40], [26, -14, 28], [11, -20, 17.4]],
      [[3, 16, 18], [20, 20, 26], [28.4, 11, 26], [27.4, -10, 16], [13, -20, 9]],
    ].entries()) leg(f, pts.map(([x, y, z]) => [k * x, y, z]), [2.3, 2.5, 2.5, 2.2][i], { bands: [0.3, 0.6] });
    f.orb(0, 17, 25, 7.4, 5.2, 11, (dx, dy, dz) => (abs(dz) < 0.62 && abs(dx) < 0.1 + abs(dz) * 0.62 && dy > 0 ? red(0.5) : hypot(dx, dz) > 0.86 ? met(S.hi) : dz > 0.4 && dx < 0 ? K.gleam : K.base));
    return stand(f);
  }], ['back', () => {
    const f = piece(1, 24, [8, 30], [-30, 38]);
    // The web she hung from, let down the back in points, with what dripped on it.
    f.fill(-22, 11, -29, 22, 29, 36, (x, y, z) => {
      const t = max(0, 36 - z) / 64, w = lerp(9, 21, t ** 0.7), u = x / w;
      if (abs(u) > 1) return null;
      const s = 17.4 + t * 6.4 - u * u * 4.6;
      if (abs(y - s) > 1) return null;
      const n = u * 3.5 + 0.5, q = abs(wrapT(n, 1) - 0.5) * 2, foot = -20 - (1 - abs(u)) * 7 + (1 - q * q) * 5;
      if (z < foot) return null;
      if (z < foot + 1.2 || abs(u) > 0.95) return W.hi;
      const c = web(x, 34 - z, 20, 9, 0.56);
      if (c && z < 26 && hash3(floor(x / 5), floor(z / 7.4), 0, 35) < 0.22 && hypot(wrapT(x, 5) - 2.5, wrapT(z, 7.4) - 3.7) < 1.7) return X.hi;
      return c ?? (y > s ? 0x3d384e : K.mid);
    });
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(1, [-15, 21], [-19, 21], [-21, 15]);
    // A full sleeve of silk, gathered under a cap of web.
    f.lathe(-19, 12, prof([-19, 9.8], [-17, 11.4], [-9, 13], [2, 12.6], [8, 9.6], [12, 3]), (z, a, q, x) => (x < -9 || (q < 0.8 && z < -3) ? null : q < 0.9 ? K.base : z < -17.6 ? met(S.hi) : silk(a * 12, 0, 1, 0.75)), { cx: 1, cy: 1 });
    f.lathe(-15, 13.4, prof([-15, 15], [-6, 14.6], [3, 13.6], [9, 10.2], [13.4, 2.6]), (z, a, q, x) => {
      const turn = (a / TAU) * 8, g = wrapT(turn, 1), foot = -8 - (abs(g - 0.5) * 2) ** 2 * 5.4;
      if (z < foot || x < -9 || (q < 0.87 && z < 7)) return null;
      return z < foot + 1.2 ? W.hi : swag(turn, z, max(2, 11.4 - max(0, z) * 0.6), 7.4) ?? 0x3d384e;
    }, { cx: 1, cy: 1 });
    // A drop at the end of every thread of it.
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, x = 1 + cos(a) * 14.6, y = 1 + sin(a) * 14.6; if (x > -8) f.orb(x, y, -13.8, 1.35, 1.35, 1.9, (dx, dy, dz) => (dz > 0 ? X.wax : X.hi)); }
    return stand(f);
  }], ['forearm', () => {
    const f = piece(0.92, [-20, 24], [-18, 27], [-36, 8]);
    f.lathe(-15, 0, prof([-15, 8.8], [-8, 8.4], [0, 9.2]), (z, a, q) => (q < 0.76 ? null : q < 0.88 ? K.base : z < -13.6 ? met(S.hi) : silk(a * 9, 0, 1.05, 0.7)), { cy: 1 });
    // The long sleeve, falling behind.
    f.fill(-19, -17, -35, 23, 26, 5, (x, y, z) => {
      const dx = x - 0.6, dy = y - 1, a = atan2(dy, dx), r = hypot(dx, dy), lean = max(0, cos(a - 1.2));
      const R = 9.6 + (4 - z) * (0.1 + 0.4 * lean ** 1.4), turn = (a / TAU) * 8, g = abs(wrapT(turn, 1) - 0.5) * 2;
      const foot = -9 - 17 * lean ** 2 - g * g * 4, d = z - foot;
      if (d < 0 || r > R || r < R - 2.4) return null;
      if (r < R - 1.2) return K.lo;
      if (z > 3) return met(S.hi);
      if (d < 1.2) return W.hi;
      if (d < 3.4 && g > 0.72) return X.hi;
      return swag(turn, z, (R * TAU) / 8, 7.4) ?? silk(a * 12, 0, 1, 0.8);
    });
    return stand(f);
  }], ['hand', () => {
    const f = piece(1.1, 14, [-10, 13], [-21, 3]);
    fingers(f, (t, i, e) => (abs(t - 0.36) < 0.05 ? met(S.hi) : e > 0.8 ? K.lo : t < 0.36 ? K.mid : K.base), 2.1);
    f.lathe(-7.4, 0.6, prof([-7.4, 7.2], [-4, 8.1], [0.6, 8.2]), (z, a, q, x) => (x < 1.4 ? null : z > -0.6 ? met(S.hi) : silk(a * 8, 0, 1.1, 1)), { cy: 1 });
    // The nails, past the end of the finger.
    for (let i = 0; i < 4; i++) { const y = -5.2 + i * 4.3; f.tube([[-7.6, y, -10], [-10.6, y, -7], [-11, y, -2.4], [-9, y, 1]], [1.5, 0.3], (t) => met(t > 0.4 ? S.white : S.silver)); f.orb(9.6, y, -5.4, 1.4, 1.5, 1.4, met(S.white)); }
    f.orb(8.8, 1, -2, 1.7, 2.1, 1.8, (dx, dy, dz) => red(0.9 - hypot(dy, dz) * 0.6));
    return stand(f);
  }]],
  legs: [['chest', () => {
    const f = piece(0.9, 33, [-29, 31], [-40, 5]);
    // Three skirts, one under the other, open before.
    for (const [z0, z1, out, k, tone0] of [[-37, -23, 1.6, 7, 0.86], [-28, -13, 3.2, 9, 1], [-18, 1, 4.8, 8, 1.12]]) trunk(f, z0, z1, (z) => 14.4 + out - z * 0.32, (z) => 13 + out - z * 0.27, (z) => 12 + out - z * 0.2, (p) => {
      const q = wrapT((p.ang / TAU) * k + 0.5, 1), foot = z0 + abs(sin(q * Math.PI)) * 2.6, e = p.z - foot, slit = p.front ? abs(p.x) - 2.6 + p.z * 0.34 : 9;
      if (e < 0 || slit < 0) return null;
      return min(e, slit) < 1.1 ? met(S.silver) : e < 2 || p.d > 0.9 ? K.deep : silk(p.ang * 15, 0, tone0, 0.6);
    }, { inner: 1.6, pow: 2.3 });
    // The fall of web over them.
    trunk(f, -33, 0, (z) => 20.4 - z * 0.33, (z) => 19 - z * 0.28, (z) => 17.6 - z * 0.21, (p) => {
      const turn = (p.ang / TAU) * 9 + 0.5, q = abs(wrapT(turn, 1) - 0.5) * 2, side = floor(turn) & 1, slit = p.front ? abs(p.x) - 5.4 + p.z * 0.34 : 9;
      const foot = (side ? -32 : -27) + (1 - q * q) * 6;
      if (p.z < foot || slit < 0) return null;
      if (slit < 1.1 || p.z < foot + 1.1) return W.hi;
      return swag(turn, p.z, (p.a * TAU) / 9, 8.4, 0.42, 0.62);
    }, { inner: 1.2, pow: 2.3 });
    return stand(f);
  }], ['chest', () => {
    const f = piece(1.15, 31, [-29, 28], [-24, 9]);
    // The girdle: legs, folded, in a ring, foot to foot at the front.
    const at = (a, r, z) => [sin(a) * 17.6 * r, -cos(a) * 16.2 * r, z];
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) {
      const a = 0.16 + i * 0.76;
      leg(f, [at(k * a, 1.02, -1.4), at(k * (a + 0.3), 1.12, 5.4), at(k * (a + 0.66), 1.1, 3), at(k * (a + 0.92), 1.03, -3)], 1.9, { bands: [0.4], tip: 0.8 });
    }
    trunk(f, -1, 3.4, 17, 15.6, 15.4, (p) => (p.z > 2.4 || p.z < 0 ? met(S.hi) : K.lo), { inner: 2, pow: 2.4 });
    f.orb(0, -17.6, 1, 4.2, 2.4, 4.8, (dx, dy, dz) => (hypot(dx, dz) > 0.8 ? met(S.white) : abs(dx) < 0.12 + abs(dz) * 0.72 ? red(0.55) : K.deep));
    // Candles, hung among the threads.
    for (const [a, z, h] of [[0.62, -12, 5.4], [1.2, -17, 4.8], [-0.62, -16, 5], [-1.2, -11, 5.4], [1.8, -11, 5], [-1.8, -16, 5]]) {
      const r = 1.36 - z * 0.017, [x, y] = at(a, r, 0);
      for (const s of [-1, 1]) f.tube([at(a, 1.08, 0), [x + cos(a) * s * 2.6, y + sin(a) * s * 2.4, z + 6], [x + cos(a) * s * 2.6, y + sin(a) * s * 2.4, z]], 0.5, W.hi, { curve: false });
      candle(f, x, y, z, h, 1.55);
    }
    return stand(f);
  }], ['thigh', () => {
    const f = piece(0.8, [-14, 17], [-16, 16], [-31, 4]);
    f.lathe(-29, 2, prof([-29, 10.7], [-12, 10.2], [2, 9.8]), (z, a, q) => (q < 0.84 || z > -8 && q < 0.9 ? null : q < 0.91 ? K.base : z < -27.8 ? met(S.silver) : silk(a * 11, 0, 0.94, 0.55)), { cx: 1, cy: 0.6 });
    return stand(f);
  }], ['knee', () => {
    const f = piece(0.9, [-16, 19], [-18, 18], [-25, 6]);
    f.lathe(-21.4, 3, prof([-21.4, 13], [-8, 11.8], [3, 11]), (z, a, q) => (q < 0.84 ? null : q < 0.91 ? K.base : z < -20.4 ? met(S.hi) : silk(a * 12, 0, 1, 0.6)), { cx: 1, cy: 0.6 });
    f.lathe(-20, 4, prof([-20, 14.4], [4, 12]), (z, a, q) => {
      const turn = (a / TAU) * 6, g = abs(wrapT(turn, 1) - 0.5) * 2, foot = -10 - g * g * 7;
      if (q < 0.9 || z < foot) return null;
      return z < foot + 1 ? W.hi : swag(turn, z, 13, 7.6);
    }, { cx: 1, cy: 0.6 });
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(1.4, [-14, 17], [-24, 17], [-10, 7]);
    // A narrow shoe with a red lining to the throat of it.
    f.fill(-8, -20, -8.2, 10, 10, 3.6, (x, y, z) => {
      const u = x - 1, h = y < -5 ? 0.6 + (y + 5) * 0.44 : 3.2, w = 8 - max(0, -y - 6) * 0.28;
      const q = (abs(u) / w) ** 3 + (y < -8 ? ((y + 8) / 11.6) ** 2 : y > 5 ? ((y - 5) / 4.6) ** 2 : 0);
      if (q > 1 || z > h) return null;
      if (z < -7) return met(S.lo);
      if (z < -6) return met(S.hi);
      if (y < -15.6) return met(z > h - 1.4 ? S.white : S.silver);
      if (y > -7.6 && y < -4 && z > h - 1.4) return red(0.4);
      return u < -1 && u > -4 && z > h - 1.2 ? K.gleam : z > h - 1.4 ? K.hi : silk(x * 1.6, 0, 1, 0.6);
    });
    f.orb(1, -8.6, 0.4, 2.2, 1.8, 2, (dx, dy, dz) => (hypot(dx, dz) > 0.72 ? met(S.white) : red(0.7)));
    // Eight hooks round the sole, to hold on with.
    for (const k of [-1, 1]) for (const [y, w, back] of [[-13.6, 4.6, -1], [-6, 7, -0.4], [1, 7.4, 0.2], [6.6, 6, 0.9]]) f.tube([[1 + k * w, y, -5.4], [1 + k * (w + 4), y + back * 1.6, -4], [1 + k * (w + 5.2), y + back * 3, -7], [1 + k * (w + 3.4), y + back * 3.6, -8.8]], [1.35, 0.35], (t) => met(t > 0.5 ? S.white : S.silver));
    return stand(f);
  }]],
};

/* ------------------------------ what is made of her ------------------------------ */

const weapons = {
  // Widow's Candelabrum: eight arms, eight candles, and seven of them lit.
  veshkarastaff() {
    const f = forge({ K: 1.7, x: 30, y: 30, z: [-44, 140] }), Z = 111;
    f.lathe(-34, 98, prof([-34, 2], [-10, 2.4], [40, 2.1], [98, 3]), (z, a) => (abs(wrapT(z + 6, 27) - 1.2) < 1.2 ? met(wrapT(z + 6, 27) > 1.4 ? S.white : S.silver) : wrapT(a / TAU, 1) < 0.16 ? K.gleam : wrapT(a / TAU, 1) < 0.34 ? K.hi : K.base));
    f.lathe(-8, 10, 2.9, (z, a) => (wrapT((z + a * 0.6) / 2.4, 1) < 0.24 ? K.deep : wrapT((z + a * 0.6) / 2.4, 1) > 0.72 ? W.hi : W.lo));
    for (const z of [-8.6, 10.6]) f.lathe(z - 1.2, z + 1.2, 3.4, (q) => met(q > z ? S.white : S.silver));
    // The foot: a needle, and four legs folded back from it.
    f.lathe(-43, -33, prof([-43, 0.4], [-36, 1.8], [-33, 2.6]), (z) => met(z < -39 ? S.white : S.silver));
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.785, c = cos(a), s = sin(a); leg(f, [[c, s, -34], [c * 6, s * 6, -31], [c * 6.4, s * 6.4, -24], [c * 2, s * 2, -15]], 1.5, { bands: [0.5] }); }
    // Wax down the head of the shaft, and a bulb of lacquer that the arms come out of.
    f.lathe(76, 97, 3.9, (z, a, q) => (q < 0.7 ? null : drips(a * 3.9, 97 - z, 4.1, 20, 5)));
    f.orb(0, 0, 99, 6.2, 6.2, 6.6, (dx, dy, dz) => (abs(dz) < 0.16 ? met(S.hi) : dz > 0.3 && dx < -0.1 ? K.gleam : K.base));
    f.lathe(104, 107, prof([104, 3.6], [107, 1.4]), met(S.hi));
    f.tube([[0, 0, 105], [0, 0, Z + 3]], 0.8, W.hi, { curve: false });
    f.orb(0, 0, Z + 6, 4, 4, 4.6, (dx, dy, dz) => (hypot(dx + 0.34, dz - 0.4) < 0.26 ? lit(0xffffff) : red(1 - hypot(dx, dy, dz) * 0.5)));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.39, c = cos(a), s = sin(a), far = i & 1, r = far ? 23 : 16.6, up = far ? Z - 2 : Z + 8;
      const at = (d, z) => [c * d, s * d, z];
      leg(f, [at(4, 99), at(r * 0.62, 105), at(r * 0.92, 97.6), at(r + 1.6, 100), at(r, up)], 1.9, { bands: [0.3, 0.62], tip: 0.94, thin: 1.2 });
      f.tube([at(r + 0.8, 99.6), at(r + 3.8, 97), at(r + 3.2, 93.6)], [1.1, 0.35], met(S.hi));
      candle(f, c * r, s * r, up + 0.8, far ? 7 : 8, 1.9, { on: i !== 2 });
      // From every one of them to the bead.
      f.tube([at(r - 1, up + 1), at(r * 0.5, lerp(up, Z + 6, 0.5) - 2.4), at(2, Z + 6)], 0.5, W.hi);
      if (far) f.orb(...at(r * 0.5, lerp(up, Z + 6, 0.5) - 2.6), 0.9, 0.9, 1.3, X.hi);
    }
    return f.done({ whole: true });
  },
};

/** The Widow's Veil. */
function widowcape() {
  const f = forge({ K: 1.65, x: 26, y: [-62, 8], z: [-24, 11] });
  const cup = (u) => abs(wrapT(u, 1) - 0.5) * 2;
  drape(f, {
    bot: 21, length: 58, flow: 8, folds: 0.5,
    len: (x, u) => 57 - (1 - cup(u * 4 + 0) ** 2) * 6 - abs(u) * 3,
    paint: (p) => {
      if (p.inner) return K.base;
      if (p.edge < 1.1) return W.hi;
      // Eight candles along the hem, sewn in thread that has kept their light.
      const n = p.u * 4 + 4, c = (wrapT(n, 1) - 0.5) * (p.x / (p.u || 1e-6)) / 4, e = p.foot - p.d;
      if (e < 7.4 && e > 1.6 && abs(c) < 1.5) return e > 6.4 || c < -0.6 ? X.hi : X.wax;
      if (e >= 7.4 && e < 14 && abs(c) < 1.9 * sin(((e - 7) / 7.4) * Math.PI) ** 0.7) return fire(1.05 - abs(c) * 0.3 - abs(e - 9.4) * 0.09);
      if (e > 6 && hypot(c, (e - 10) * 0.7) < 4.2) return 0x6e4a3c;
      // The web, from between the shoulders, a bead of wax wherever two threads meet.
      const y = p.d + 3, r = hypot(p.x, y), th = (atan2(p.x, y) / TAU) * 26, i = Math.round(th), side = abs(th - i) * (TAU / 26) * r;
      const ring = wrapT(r, 8.6);
      if (r > 13 && side < 1.15 && abs(ring - 0.6) < 1.15 && (i + floor(r / 8.6)) % 2 === 0) return X.hi;
      return web(p.x, y, 26, 8.6, 0.6) ?? silk(p.x, 0, 1, 0.5);
    },
  });
  f.tube([[-13, 0.6, 1.4], [-7, 1.6, -3], [0, 2, -4.4], [7, 1.6, -3], [13, 0.6, 1.4]], 1.8, (t) => (wrapT(t * 14, 1) < 0.24 ? K.deep : wrapT(t * 14, 1) > 0.8 ? K.gleam : K.base));
  // A spider in jet to hold it at either shoulder.
  for (const k of [-1, 1]) {
    const x = k * 13.4;
    for (const s of [-1, 1]) for (const [a, l] of [[0.95, 7.4], [0.4, 8], [-0.2, 8], [-0.8, 7.4]]) f.tube([[x, 0.6, 4], [x + s * cos(a) * l * 0.55, 0.6 + sin(a) * l * 0.6, 6.4], [x + s * cos(a) * l, 0.6 + sin(a) * l * 1.1, 2]], [1, 0.4], (t) => (t > 0.76 ? met(S.white) : t > 0.45 && t < 0.56 ? met(S.hi) : K.mid));
    f.orb(x, -1.8, 5, 3.4, 4, 3, (dx, dy, dz) => (dz > 0.3 && abs(dy) < 0.62 && abs(dx) < 0.12 + abs(dy) * 0.7 ? red(0.55) : dy > 0.4 && dx < 0 ? K.gleam : K.base));
    f.orb(x, 3, 4.8, 2.2, 2.2, 2.1, (dx, dy, dz) => (dy > 0.3 && abs(abs(dx) - 0.4) < 0.24 ? red(0.8) : dx < -0.3 ? K.gleam : K.mid));
  }
  // Two threads from the one to the other, and a drop on each.
  for (const [low, z] of [[-3, 8.4], [-6.4, 7.6]]) { f.tube([[-12, 0, 5], [0, low, z], [12, 0, 5]], 0.55, W.hi); f.orb(0, low - 0.6, z, 1, 1.6, 1, X.hi); }
  return f.done();
}

const black = (x, y) => (y % 6 === 0 ? K.lo : K.base);
const sleeve = (x, y) => (y % 5 === 0 ? K.lo : K.base);
export const widow = {
  regalia: { widowset: robes },
  under: { widowset: { helm: () => K.lo, body: black, arm: sleeve, legs: () => K.base, boots: () => K.lo, open: true } },
  cover: { widowset: { skin: () => K.base, belt: (x, y, z, b) => (b ? S.hi : K.deep) } },
  weapons,
  capes: { widowcape },
};
