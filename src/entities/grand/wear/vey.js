import { forge, lit, met, prof, ring, steel, tone, wraps } from '../../forgeKit.js';
import { GRAIN, piece, trunk, dome, fingers, stand } from '../../regalia.js';
import { C, bloom, noise, rivet, step, wrapT } from '../castleKit.js';
import { finger } from '../trinkets.js';

/**
 * What Lucent Vey, the Count of Masks, dances in and leaves (src/data/sangraveGear.js): a black tail coat lined in
 * scarlet, a tricorn with three plumes, half a face of white porcelain; the Compliment and its Reply, the Long Compliment,
 * and a signet that is not always amused.
 */
const TAU = Math.PI * 2;
const COAT = { lo: 0x1a161f, mid: 0x322c3a, hi: 0x4a4254 };
const SCARLET = { lo: 0x7c0e1e, mid: 0xb81a2e, hi: 0xe04054 };
const WHITE = { lo: 0xb8b4c0, dim: 0xd8d4dc, mid: 0xf2eff2, hi: 0xffffff };
const LEAD = C.silverMid, BRIGHT = 0xd6dbea, DIM = C.silverDim;

/** Black leather, creased a little where it has been danced in. */
const hide = (u, v, seed = 0, k = 1) => tone(noise(u, v, seed, 6, 81) > 0.74 ? COAT.hi : COAT.mid, step(k));
/** Scarlet silk in folds: `a` the way across it. */
const silk = (a, t = 0.4, k = 1, n = 1) => { const s = Math.sin(a * n + Math.sin(t * 4) * 0.6); return tone(s > 0.6 ? SCARLET.hi : s < -0.6 ? SCARLET.lo : SCARLET.mid, step((1.06 - t * 0.16) * k)); };
/** Lace: `u` across it, `h` up from its hem. Points along the hem, a row of eyes over them, plain above. */
const lace = (u, h, fold = 0) => {
  const n = Math.abs(wrapT(u, 4.6) / 4.6 - 0.5) * 2;
  if (h < n * 1.5) return null;
  if (h > 2 && h < 2.9) return WHITE.lo;
  return h < 2 ? WHITE.hi : fold < -0.6 ? WHITE.dim : WHITE.mid;
};
const silver = (t, q, x, y, z, side) => met(side > 0 ? BRIGHT : LEAD);
const button = (f, x, y, z, r = 1.3) => f.orb(x, y, z, r, r, r, (dx, dy, dz) => met(dz + dx * 0.4 > 0.1 ? 0xffffff : LEAD));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** A ribbon of silver along `pts`, `w` wide, its width lying along `up` (or up(t)), a bright selvedge on both sides. */
export function ribbon(f, pts, w, up = [0, 1, 0], { r = 0.75, cols = [LEAD, BRIGHT, DIM], taper = 0 } = {}) {
  const n = Math.max(2, Math.round(w / (r * 1.15))), at = typeof up === 'function' ? up : () => up;
  for (let j = 0; j < n; j++) {
    const o = (j / (n - 1) - 0.5) * (w - r);
    f.tube(pts.map((p, i) => { const t = i / (pts.length - 1), k = o * (1 - taper * t), u = at(t); return [p[0] + u[0] * k, p[1] + u[1] * k, p[2] + u[2] * k]; }), r, met(j === 0 || j === n - 1 ? cols[1] : j === n >> 1 ? cols[2] : cols[0]));
  }
}

/**
 * A porcelain face at `c`, `s` from the middle of it to the crown, looking along `n` with `v` up. `smile` 1 has it
 * pleased and -1 not; `half` stops it over the mouth; `tint` paints its cheeks, `lip` its mouth, `rim` its edge.
 */
export function vizard(f, c, s, { n = [0, -1, 0], v = [0, 0, 1], smile = 1, half = false, lip = SCARLET.mid, tint = 0xf0b4b8, rim = met(BRIGHT), eye = 0x120e16, tear = false, deep = 0.42, thick = 0.16, nose = 0.2, skin = WHITE.mid, solid = false } = {}) {
  const u = cross(v, n), R = s * 1.06;
  f.fill(c[0] - R, c[1] - R, c[2] - R, c[0] + R, c[1] + R, c[2] + R, (x, y, z) => {
    const d = [x - c[0], y - c[1], z - c[2]], dot = (a) => (d[0] * a[0] + d[1] * a[1] + d[2] * a[2]) / s;
    const U = dot(u), V = dot(v), N = dot(n), au = Math.abs(U);
    if (Math.abs(V) >= 1) return null;
    const W = V > 0 ? 0.78 * (1 - V ** 2.6) ** 0.5 : 0.78 * (1 - (-V) ** 2.1) ** 0.72;
    if (au > W) return null;
    const foot = half ? -0.16 + Math.max(0, 0.16 - au) * 1.4 * -1 + Math.max(0, au - 0.3) * 0.36 : -1;
    if (V < foot) return null;
    const ridge = Math.max(0, 1 - au / (0.1 + Math.max(0, 0.3 - V) * 0.14)), long = V < 0.34 && V > -0.24 ? Math.min(1, (0.34 - V) / 0.44) : 0;
    const h = deep * Math.sqrt(Math.max(0, 1 - (U / 0.86) ** 2 - V * V * 0.72)) + ridge * long * nose;
    if (N > h || (!solid && N < h - thick) || N < 0) return null;
    const e = Math.min(W - au, (1 - Math.abs(V)) * 0.9, V - foot);
    if (N < h - thick * 0.62) return e < 0.09 ? rim : WHITE.dim;
    if (e < 0.075) return rim;
    // The eyes are two bows, bent up or down with the mouth.
    const p = (au - 0.35) / 0.21, bow = V - 0.16 - (smile > 0 ? 0.1 * (1 - p * p) : -0.05 * (1 - p * p));
    if (Math.abs(p) < 1 && Math.abs(bow) < 0.1 * Math.sqrt(1 - p * p) + 0.02) return eye;
    if (Math.abs(p) < 1.25 && Math.abs(V - 0.46 - 0.1 * (1 - p * p) * smile + (smile < 0 ? (au - 0.35) * 0.4 : 0)) < 0.035) return eye;
    if (!half) {
      const m = U / 0.4, mouth = smile > 0 ? -0.6 + m * m * 0.2 : -0.46 - m * m * 0.16;
      if (Math.abs(m) < 1 && Math.abs(V - mouth) < (smile > 0 ? 0.085 : 0.055) * (1 - m * m * 0.7)) return Math.abs(V - mouth) < 0.02 && smile > 0 ? eye : lip;
    }
    if (tear && U < 0 && Math.hypot((au - 0.36) * 1.5, V + 0.1 + (V > -0.1 ? V * 0.6 : 0)) < 0.1) return met(0xc8e0ff);
    if (tint && Math.hypot(au - 0.5, V + 0.18) < 0.12) return tint;
    return V < -0.7 || au > W * 0.9 ? WHITE.dim : V > 0.62 && U < 0 ? WHITE.hi : skin;
  });
}

/* ------------------------------ the finery ------------------------------ */

/** How deep the front (or the back) of the coat stands at (x, z). */
const A = prof([0, 16.6], [9, 15.8], [25, 17.6], [34, 17], [39, 13.4]), F = prof([0, 14.6], [9, 14.2], [25, 16], [34, 15.2], [39, 11.6]);
const breast = (x, z) => -F(z) * Math.max(0, 1 - (Math.abs(x) / A(z)) ** 2.6) ** (1 / 2.6);
/** How far the lapels stand apart at height z. */
const gap = (z) => (z < 19 ? 0 : (z - 19) * 0.44);

/** Three-cornered: how far out from the crown (x, y) is, as the brim reckons it. */
const SIDES = [Math.PI / 3, Math.PI, -Math.PI / 3].map((a) => [Math.sin(a), -Math.cos(a)]);
const cocked = (x, y) => Math.cbrt(SIDES.reduce((q, [a, b]) => q + Math.max(0, x * a + y * b) ** 3, 0));

const finery = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-27, 27], [-34, 36], [-6, 46]);
    // The crown of the hat, and hair tied back under it with a scarlet bow.
    dome(f, 14, 18, 30, 13.9, 14.6, 14.6, (p) => (p.z < 19.4 ? met(p.z < 15.2 || p.z > 18.2 ? BRIGHT : DIM) : hide(p.u, p.z, 1, 1 + p.h * 0.1)), { core: COAT.lo });
    trunk(f, -1, 14.4, 13.6, 13.6, 14.8, (p) => {
      const hem = p.y > 3 ? 0 : (3 - p.y) * 1.2;
      if (p.y < -6 || p.z < hem) return null;
      return p.d > 1.7 ? COAT.lo : Math.sin(p.ang * 22) > 0.4 ? 0x3a3240 : 0x211c26;
    }, { pow: 2.2 });
    f.tube([[0, 14, 3], [0, 19, 0], [0.6, 19.4, -5.4]], [3.4, 1.4], (t, q, x) => (Math.sin(x * 3) > 0.3 ? 0x3a3240 : 0x211c26));
    for (const k of [-1, 1]) { f.orb(k * 4, 17, 3.4, 3.8, 1.8, 2.5, (dx) => silk(dx * 4)); f.tube([[k, 17.4, 2], [k * 3.4, 18.8, -5.6]], [1, 1.7], (t) => silk(t * 5), { flat: 0.6 }); }
    f.orb(0, 18, 3.2, 1.6, 1.4, 1.6, SCARLET.hi);
    // The brim: turned up on three sides, silver lace along the lip of it.
    f.fill(-27, -27, 14.6, 27, 27, 31, (x, y, z) => {
      const d = cocked(x, y), r = Math.hypot(x, y);
      if (z < 16.2) return d < 16.2 && r > 12.6 ? COAT.lo : null;
      const out = 15.2 + (z - 16) * 0.2, o = d - out, side = d / Math.max(1, r), tall = 19 + 10.4 * Math.max(0, (side - 0.62) / 0.38) ** 0.6;
      if (o < 0 || o > 1.5 || z > tall) return null;
      const e = tall - z;
      if (e < 1.2) return met(BRIGHT);
      if (e < 2.7) return e < 1.9 ? COAT.lo : met(DIM);
      return o < 0.6 ? COAT.lo : hide(Math.atan2(x, -y) * 17, z, 2);
    });
    // A silver rose on the left of it.
    bloom(f, -15.4, -9.4, 23.6, 4.6, { to: [-0.86, -0.5, 0], cols: [DIM, LEAD, 0xffffff], metal: true });
    // The mask: porcelain from the brow to the cheekbone, and the nose it is known by.
    trunk(f, 2, 16.6, 14.7, 16, 10, (p) => {
      const ax = Math.abs(p.x), foot = 4.4 + Math.max(0, ax - 4) * 0.42;
      if (p.y > -3.4 || p.z < foot) return null;
      const e = Math.min(p.z - foot, (-3.4 - p.y) * 0.7), u = (ax - 5.9) / 3.7, w = p.z - 11 - u * 0.7;
      if (Math.abs(u) < 1 && Math.abs(w) < 2.1 * Math.sqrt(1 - u * u)) return null;
      if (e < 0.9) return met(BRIGHT);
      if (Math.abs(u) < 1.3 && Math.abs(w) < 2.9 * Math.sqrt(Math.max(0, 1 - (u / 1.3) ** 2))) return met(LEAD);
      // A tear of silver, under the left one.
      if (p.x < 0) { const v = p.z - 6.2, t = Math.hypot((ax - 6.4) * 1.3, v > 0 ? v * 0.62 : v); if (t < 1.15) return met(0xc8e0ff); }
      return p.z > 14.4 || ax > 11 ? WHITE.dim : ax < 3 ? WHITE.hi : WHITE.mid;
    }, { pow: 2.2, inner: 1.7 });
    f.tube([[0, -13.4, 12.6], [0, -18, 11.6], [0, -24, 8.6], [0, -28.6, 3.6], [0, -29.8, -1.4]], prof([0, 2.2], [0.25, 3.2], [0.6, 2.5], [1, 0.7]), (t, q, x, y, z) => (Math.abs(x) < 0.5 && t > 0.1 && z > 5 + (y + 24) * 0.4 ? WHITE.hi : Math.abs(x) > 2 ? WHITE.dim : WHITE.mid));
    for (const k of [-1, 1]) f.tube([[k * 1.6, -15.8, 13.6], [k * 6, -15.4, 15.2], [k * 11.4, -11.6, 14.6]], [0.5, 0.8], met(LEAD));
    return stand(f);
  }], ['head', () => {
    // Three plumes, laid back over the crown from there.
    const f = piece(1.1, [-22, 22], [-16, 38], [12, 48]);
    for (const [i, P, k] of [[0, [[-14, -8, 26], [-13.6, -1, 35], [-9, 10, 38], [-6.4, 21, 34], [-7, 28, 25], [-9, 30, 18]], 1], [1, [[-13, -8.6, 27], [-9, -3, 38], [-2, 7, 42], [2, 19, 38], [3, 28.4, 29], [2, 31, 20]], 1.06], [2, [[-12, -9.6, 26], [-3, -6, 35], [7, 3, 37], [11, 14, 33], [12, 23, 25], [10.6, 26, 17]], 0.94]]) {
      const barb = (t, q) => (wrapT(t * 9 - q * 0.5 + i * 0.3, 1) < Math.max(0, q - 0.5) * 0.8 ? null : SCARLET);
      f.tube(P, (t) => k * (0.8 + 4.9 * Math.sin(Math.min(1, t * 0.8 + 0.1) * Math.PI) ** 0.7), (t, q, x, y, z, side) => { const c = barb(t, q); return c && (q < 0.2 ? 0xffb8b4 : wrapT(t * 9 - q * 0.5 + i * 0.3, 1) < 0.2 && q > 0.45 ? c.lo : tone(side > 0 ? c.hi : c.mid, step(t > 0.8 ? 1.12 : 1))); }, { flat: 0.42 });
    }
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 21, [-22, 20], [-9, 43]);
    trunk(f, -4, 39, (z) => (z < 0 ? 16.6 - z * 0.2 : A(z)), (z) => (z < 0 ? 14.6 - z * 0.1 : F(z)), prof([-4, 15.6], [0, 14.9], [9, 14], [26, 15], [39, 11.6]), (p) => {
      const ax = Math.abs(p.x);
      if (p.front) {
        const g = gap(p.z);
        if (ax < g) return COAT.lo;
        // The lapels, faced in scarlet, notched; then the edge where it buttons.
        const l = ax - g, w = p.z > 31.6 && p.z < 33 ? 3 : 2 + (p.z - 19) * 0.32;
        if (p.z > 19 && l < w) return l < 0.8 || w - l < 0.9 ? met(LEAD) : tone(SCARLET.mid, step(1.1 - l * 0.03));
        if (p.z < 19 && ax < 0.7) return COAT.lo;
        if (Math.abs(ax - 11.4 - (p.z - 18) * 0.05) < 0.4) return COAT.lo;
      } else if (Math.abs(ax - 5 - Math.max(0, p.z - 8) * 0.24) < 0.55) return met(DIM);
      return hide(p.u, p.z, 3);
    }, { core: COAT.lo });
    // The collar stands open, scarlet inside.
    trunk(f, 35, 48, (z) => 13.6 + (z - 35) * 0.24, (z) => 12.4 + (z - 35) * 0.2, (z) => 12.4 + (z - 35) * 0.26, (p) => {
      const a = Math.abs(p.ang), lip = 41 + Math.min(1, Math.max(0, a - 0.7)) * 7;
      if (a < 0.62 || p.z > lip) return null;
      return lip - p.z < 1.2 || a < 0.7 ? met(BRIGHT) : p.d > 1 ? SCARLET.mid : lip - p.z < 2.2 ? COAT.lo : hide(p.u, p.z, 4);
    }, { inner: 2, pow: 2.2 });
    // The frogging: a cord across to a loop at each end, a button in the middle, wider the higher it is.
    for (const [z, w] of [[1.6, 7.4], [6.2, 8.2], [10.8, 9.2], [15.4, 10.2]]) for (const k of [-1, 1]) {
      const at = (x, dz) => [k * x, breast(x, z + dz) - 0.7, z + dz];
      f.tube([at(0.6, 0.6), at(w * 0.5, 0.6), at(w - 1, 0.4)], 0.95, met(BRIGHT));
      f.tube([at(0.6, -0.8), at(w * 0.5, -0.8), at(w - 1, -0.6)], 0.7, met(LEAD));
      const loop = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * TAU; loop.push(at(w + 1.1 + Math.cos(a) * 1.8, Math.sin(a) * 1.7)); }
      f.tube(loop, 0.75, met(BRIGHT), { curve: false });
    }
    for (const z of [1.6, 6.2, 10.8, 15.4]) button(f, 0, breast(0, z) - 1.4, z, 1.8);
    // The rose, on his left. It was cut some time ago.
    f.tube([[-10.6, breast(10.6, 24) - 0.6, 25], [-10, breast(10, 20) - 1, 19]], 0.7, C.thornHi);
    f.orb(-12.8, breast(12.8, 24) - 0.8, 23.4, 2.6, 0.9, 1.3, C.thornHi);
    bloom(f, -10.4, breast(10.4, 27) - 1.6, 27.4, 3.9, { cols: [SCARLET.lo, 0xd4203a, 0xff7a80] });
    return stand(f);
  }], ['chest', () => {
    // Lace at the throat, falling in four.
    const f = piece(1.5, [-10, 10], [-23, -8], [15, 44]);
    f.lathe(35.6, 41.6, prof([35.6, 11.4], [38, 12.2], [41.6, 12.8]), (z, a, q, x, y) => (q < 0.86 || y > -7 || Math.abs(x) > 8 ? null : Math.sin(x * 1.9) > 0.3 ? WHITE.hi : WHITE.dim));
    [[20, 28, 5.4], [24.4, 32, 6.2], [28.8, 36, 7], [33, 39.6, 6.6]].forEach(([z0, z1, w], i) => f.fill(-w, -23, z0 - 1, w, -8, z1, (x, y, z) => {
      const t = (z1 - z) / (z1 - z0), W = w * (0.42 + 0.58 * Math.min(1, t * 1.3)), s = Math.sin((x / W) * 5), at = breast(x * 0.6, Math.min(38, z)) - 0.8 - (3 - Math.abs(1.6 - i) * 0.5) * t * 0.8 - s * 0.8 * t;
      if (Math.abs(x) > W || Math.abs(y - at) > 0.85) return null;
      return lace(x + 20, z - z0 + Math.abs(x) * -0.12 + 0.4, s);
    }));
    f.orb(0, breast(0, 37) - 3.2, 38.6, 2, 1.4, 2, (dx, dy, dz) => (Math.hypot(dx, dz) < 0.66 ? lit(dz > 0.1 ? 0xff7a80 : 0xd4203a) : met(BRIGHT)));
    return stand(f);
  }], ['back', () => {
    // The half belt that gives it a waist.
    const f = piece(1.3, 14, [11, 19], [2, 12]);
    f.fill(-10, 11, 4.4, 10, 18, 9.6, (x, y, z) => { const s = 14.4 - Math.abs(x / 16) ** 2.6 * 6, h = Math.abs(z - 7); return y > s + 1.5 || y < s - 1 || h > 2.4 ? null : h > 1.6 || Math.abs(x) > 9 ? met(LEAD) : COAT.hi; });
    for (const k of [-1, 1]) button(f, k * 7, 15.8, 7, 1.7);
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-15, 23], [-20, 22], [-22, 18]);
    // The sleeve: puffed, and slashed to show what is under it.
    f.lathe(-20, 10, prof([-20, 9], [-17, 11.6], [-8, 13.6], [2, 13], [10, 8]), (z, a, q, x, y) => {
      if (x < -9.6) return null;
      const n = wrapT((a / TAU) * 9, 1), w = 0.2 * Math.sin(Math.min(1, Math.max(0, (z + 18) / 24)) * Math.PI) ** 0.6, o = Math.abs(n - 0.5);
      if (z < -18.4) return met(BRIGHT);
      if (o < w) return q > 0.93 ? null : silk(z * 0.3 + o * 20, 0.2, 1.1);
      if (o < w + 0.055 && w > 0.04) return met(LEAD);
      return q < 0.86 ? COAT.lo : hide(a * 12, z, 5);
    }, { cx: 1, cy: 1 });
    // The epaulette: a board in silver scales, a rolled edge, and bullion hanging from it all round.
    f.orb(3, 1, 9.6, 11.4, 9.8, 3.2, (dx, dy, dz) => {
      if (dz < -0.4) return null;
      const r = Math.hypot(dx, dy);
      return r > 0.86 ? met(BRIGHT) : r > 0.76 ? met(C.silverLo) : met(wrapT(r * 6, 1) < 0.3 ? DIM : LEAD);
    }, 2.4);
    bloom(f, 3, 1, 12.6, 3.2, { to: [0, 0, 1], cols: [DIM, LEAD, 0xffffff], metal: true });
    for (let i = 0; i < 19; i++) {
      const a = -2 + (i / 18) * 4, c = Math.cos(a), s = Math.sin(a), long = 8 + (i % 2) * 1.2 + Math.max(0, c) * 1.6;
      f.tube([[3 + c * 10.8, 1 + s * 9.4, 8.6], [3 + c * 13, 1 + s * 11.6, 5.6], [3 + c * 13.6, 1 + s * 12.2, 8.6 - long]], 1.05, (t, q, x, y, z) => met(t > 0.9 ? 0xffffff : t < 0.12 ? DIM : i % 2 ? LEAD : BRIGHT));
    }
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, [-17, 19], [-17, 19], [-27, 4]);
    f.lathe(-18, 3.6, prof([-18, 9.6], [-8, 10.8], [3.6, 10.6]), (z, a, q) => (q < 0.8 ? COAT.lo : Math.abs(a - 1.2) < 0.06 ? COAT.lo : hide(a * 11, z, 6)), { cx: 1, cy: 1 });
    // Turned back nearly to the elbow, scarlet inside, four buttons it has never needed.
    f.lathe(-18.6, -5, prof([-18.6, 11], [-5, 14.4]), (z, a, q) => {
      const lip = -5.2 - Math.max(0, 0.5 - Math.abs(a)) * 5;
      if (z > lip || q < 0.84) return null;
      if (lip - z < 1.2 || z < -17.6) return met(BRIGHT);
      return q < 0.92 ? SCARLET.mid : lip - z < 2.2 ? COAT.lo : lip - z < 2.9 ? met(LEAD) : hide(a * 13, z, 7, 1.08);
    }, { cx: 1, cy: 1 });
    for (const a of [-0.9, -0.36, 0.36, 0.9]) { const r = 12.5; button(f, 1 + Math.cos(a) * r, 1 + Math.sin(a) * r, -12.6, 1.5); }
    // Lace out of the end of it, twice.
    for (const [z0, z1, r0, r1] of [[-24.6, -17.8, 12.2, 9.4], [-21.6, -17.4, 13, 10]]) f.lathe(z0, z1, (z) => r1 + (r0 - r1) * ((z1 - z) / (z1 - z0)) ** 0.8, (z, a, q) => { const s = Math.sin(a * 8); return q < 0.84 + s * 0.045 || q > 0.95 + s * 0.045 ? null : lace(a * 14.64 + 60, z - z0, s); }, { cx: 1, cy: 1 });
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 14, [-10, 13], [-17, 3]);
    fingers(f, (t, i, e) => (wrapT(t * 5, 1) < 0.12 && t < 0.8 ? WHITE.lo : e > 0.8 ? WHITE.dim : WHITE.mid));
    f.lathe(-7.4, 0.6, prof([-7.4, 7.6], [-4, 8.6], [0.6, 8.4]), (z, a, q, x, y) => (x < 1.4 ? null : z < -1 && [-3, 1, 5].some((v) => Math.abs(y - v) < 0.45) ? WHITE.lo : WHITE.hi), { cy: 1 });
    f.orb(9.4, 1, -0.6, 1.2, 1.4, 1.4, met(BRIGHT));
    return stand(f);
  }]],
  legs: [['chest', () => {
    const f = piece(GRAIN.body, 32, [-26, 34], [-50, 8]);
    // The coat, cut away in front, and the two tails of it behind. What is not black is the lining.
    const hem = (a) => { const t = Math.min(1, Math.max(0, (a - 0.72) / 1.5)); return -5 - 40 * t ** 1.25 + Math.max(0, a - 2.5) * 9; };
    const out = (z) => Math.max(0, -z);
    trunk(f, -47, 1, (z) => 17.6 + out(z) * 0.1, (z) => 15.6 + out(z) * 0.06, (z) => 15.8 + out(z) * 0.24, (p) => {
      const a = Math.abs(p.ang), h = p.z - hem(a), split = (Math.PI - a) * 20 - 0.5 - out(p.z) * 0.05;
      if (a < 0.72 || h < 0 || (p.z < -4 && split < 0)) return null;
      const e = Math.min(h * 0.75, (a - 0.72) * 17, p.z < -4 ? split : 9), fold = Math.sin(a * 11);
      if (p.d > 1.15) return p.d > 2.1 ? null : silk(p.ang * 9, 0.5, 0.94);
      if (e < 1.1) return met(BRIGHT);
      // The corners are hooked back.
      if (h < 9 && a < 2.3 && p.z < -12) return h > 8 ? met(LEAD) : silk(p.ang * 10, 0.3);
      if (e < 2.4 && e > 1.7) return met(DIM);
      return tone(fold > 0.7 ? COAT.hi : fold < -0.7 ? COAT.lo : COAT.mid, step(1.04));
    }, { pow: 2.3 });
    // Pocket flaps, and the buttons under them.
    for (const k of [-1, 1]) {
      f.fill(k > 0 ? 14 : -22, -8, -13, k > 0 ? 22 : -14, 9, -5, (x, y, z) => { const s = 18.8 + (-z) * 0.1 - Math.abs(y / 17) ** 2.3 * 9, o = Math.abs(x) - s, foot = -11.6 + Math.abs(Math.abs(y) - 3.4) * 0.5; if (Math.abs(y) > 7 || o < -1 || o > 0.9 || z < foot) return null; return z - foot < 1 || Math.abs(y) > 6 ? met(BRIGHT) : COAT.hi; });
      for (const y of [-4.6, 0, 4.6]) button(f, k * 20.4, y, -7.6, 1.2);
      button(f, k * 3.6, 16.6, 0, 1.8);
    }
    // The sash, wound twice and tied at his left hip.
    trunk(f, -5.4, 5.4, 18.4, 16.6, 16.4, (p) => { const s = p.z + p.ang * 1.6; return Math.abs(p.z) > 5.2 - Math.max(0, Math.abs(p.ang) - 2) * 1.5 ? null : wrapT(s, 3.6) < 0.7 ? SCARLET.lo : wrapT(s, 3.6) < 1.9 ? SCARLET.hi : SCARLET.mid; }, { inner: 2.4 });
    const [kx, ky] = [-13.4, -14.4];
    for (const [x1, y1, z1, w] of [[-16.4, -18.4, -27, 3.7], [-10.6, -19.4, -21.4, 3.4]]) {
      f.tube([[kx, ky - 1, -1], [(kx + x1) / 2 - 0.6, y1 + 1.4, -9], [x1, y1, z1]], (t) => 1.6 + (w - 1.6) * t, (t, q, x) => silk(x * 1.3, t), { flat: 0.42 });
      f.fill(x1 - w - 0.4, y1 - 2.2, z1 - 5.4, x1 + w + 0.4, y1 + 2.2, z1 + 1.2, (x, y, z) => (Math.abs(x - x1) > w || Math.abs(y - y1) > 1.3 ? null : z > z1 ? met(BRIGHT) : z > z1 - 0.7 ? met(DIM) : wrapT(x + 40, 1.6) < 0.9 ? met(LEAD) : null));
    }
    f.orb(kx, ky - 1.4, 0, 4, 3, 4.2, (dx, dy, dz) => silk(dz * 5 + dx * 3, 0.1, 1.1));
    vizard(f, [0, -16.6, 0.2], 6.4, { half: false, deep: 0.34, tint: 0 });
    return stand(f);
  }], ['thigh', () => {
    const f = piece(1, [-15, 17], [-16, 16], [-30, 4]);
    f.lathe(-29, 2, prof([-29, 10.6], [-12, 11], [2, 10.4]), (z, a, q) => (q < 0.8 ? null : Math.abs(a) < 0.13 ? met(BRIGHT) : Math.abs(a) < 0.2 ? COAT.lo : hide(a * 11, z, 8)), { cx: 1, cy: 0.6 });
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-13, 16], [-17, 14], [-9, 9]);
    f.lathe(-8, 6, prof([-8, 9.8], [0, 10.6], [6, 10.4]), (z, a) => (Math.abs(a) < 0.13 ? met(BRIGHT) : hide(a * 11, z, 9)), { cx: 1, cy: 0.4 });
    f.lathe(-4.4, -0.8, 11.3, (z, a, q) => (q < 0.85 ? null : z < -3.8 || z > -1.4 ? met(DIM) : COAT.lo), { cx: 1, cy: 0.4 });
    // The buckle, a little to the outside.
    f.fill(1, -14.6, -7, 9, -8, 2, (x, y, z) => { const u = Math.abs(x - 4.6), v = Math.abs(z + 2.6), s = -10.4 - (4 - Math.min(4, Math.abs(x - 1))) * 0.24; if (u > 3.7 || v > 3.9 || Math.abs(y - s) > 1.3) return null; const e = Math.min(3.7 - u, 3.9 - v); return e < 1.3 ? met(e < 0.6 ? 0xffffff : LEAD) : Math.abs(v) < 0.6 ? met(BRIGHT) : null; });
    return stand(f);
  }]],
  boots: [['knee', () => {
    const f = piece(GRAIN.limb, [-14, 17], [-16, 16], [-25, -5]);
    // To the knee, cut lower behind; the top turned over, scarlet.
    f.lathe(-24, -7, prof([-24, 9.2], [-19, 9], [-12, 10.8], [-7, 10.8]), (z, a) => (Math.abs(Math.abs(a) - 1.57) < 0.05 && a > 0 ? COAT.lo : noise(a * 10, z, 3, 5, 82) > 0.8 ? COAT.hi : COAT.mid), { cx: 1, cy: 0.4 });
    f.lathe(-14.4, -6.4, prof([-14.4, 13.2], [-7.6, 12.2], [-6.4, 11.4]), (z, a, q) => { const e = z + 14.2 - Math.abs(Math.sin(a * 0.5 + Math.PI / 4)) ** 6 * 3; return e < 0 || q < 0.82 ? null : e < 1.1 ? met(BRIGHT) : silk(a * 5, 0.2); }, { cx: 1, cy: 0.4 });
    return stand(f);
  }], ['foot', () => {
    const f = piece(GRAIN.limb, [-13, 15], [-25, 14], [-10, 10]);
    // Narrow in the toe and high in the heel. The soles are worn through, which has made no difference.
    f.fill(-9, -24, -8.6, 11, 11, 4, (x, y, z) => {
      const u = x - 1, w = y > -7 ? 8.2 : 8.2 * Math.max(0, 1 - ((-7 - y) / 16) ** 1.9) ** 0.62, h = y < -4 ? 1.8 + (y + 4) * 0.3 : 2.8, sole = y > 2 ? -3.8 : y > -4 ? -3.8 - (2 - y) * 0.5 : -6.8;
      if (Math.abs(u) > w || z > h || (y > 5 && ((y - 5) / 5.4) ** 2 + (u / 8.4) ** 2 > 1)) return null;
      if (y > 2.4 && z < -3.6) return Math.abs(u) > 7 - (z + 8) * -0.1 || z < -7.8 ? (z < -7.8 ? COAT.lo : SCARLET.hi) : SCARLET.mid;
      if (z < sole) return null;
      if (z < sole + 1.2) return Math.hypot(u / 4, (y + 12) / 4) < 1 ? null : 0x8a6a50;
      return y < -17 && z > h - 1.4 ? 0x5c5568 : z < sole + 2 ? COAT.lo : noise(x, y, z, 5, 83) > 0.8 ? COAT.hi : COAT.mid;
    });
    trunk(f, 0, 6, 9.6, 10.6, 10.4, (p) => hide(p.u, p.z, 10), { core: COAT.lo });
    // The bow on the instep.
    for (const k of [-1, 1]) {
      f.orb(1 + k * 4.6, -13.4, 2.6, 4.4, 1.7, 3, (dx, dy, dz) => met(Math.hypot(dx * k - 0.2, dz) < 0.42 ? DIM : dz > 0 ? BRIGHT : LEAD));
      f.tube([[1 + k, -13.6, 1.8], [1 + k * 3.8, -15.6, -1.6]], [1, 1.5], met(LEAD), { flat: 0.6 });
    }
    f.orb(1, -14.4, 2.6, 1.7, 1.5, 1.7, met(0xffffff));
    return stand(f);
  }]],
};

/* ------------------------------ what they danced with ------------------------------ */

/** Mirror: long clean bands of light, set aslant, and the candles of the room in it here and there. */
const mirror = { lo: 0xa8b4cc, base: 0xdce4f2, hi: 0xffffff, edge: 0xffffff };
const wound = wraps.wind(0x1c1822, 0xc8cede, 1.9, 0.26);

const weapons = {
  // The Compliment: a needle as long as an arm and a half, and a hilt like a ribbon the wind has hold of.
  veydual() {
    const f = forge({ K: 2.75, x: [-19, 19], y: 13, z: [-21, 90] });
    f.blade({ path: [[0, 8], [0, 88]], curve: false, l: prof([0, 2.3], [0.12, 2.1], [0.16, 1.7], [0.8, 1.3], [1, 0]), r: prof([0, 2.3], [0.12, 2.1], [0.16, 1.7], [0.8, 1.3], [1, 0]), h: prof([0, 1.5], [0.8, 1], [1, 0.4]), bevel: 1.6 },
      steel(mirror, { bevel: 0.7, ridge: true, coat: (p) => (p.t < 0.13 ? (Math.abs(p.s) > 1.5 ? met(BRIGHT) : met(DIM)) : p.t < 0.5 && Math.abs(p.s) < 0.34 && wrapT(p.a, 3.4) < 2.4 ? met(0x5c6480) : null) }));
    f.lathe(-13, 8, (z) => 1.9 + Math.sin(((z + 13) / 21) * Math.PI) * 0.45, wound);
    // Round the blade, twice, each turn wider than the last.
    const turn = (R, z, tilt, a0, a1) => { const o = []; for (let i = 0; i <= 18; i++) { const a = a0 + ((a1 - a0) * i) / 18; o.push([Math.cos(a) * R, Math.sin(a) * R * 0.82, z + Math.cos(a) * tilt]); } return o; };
    ribbon(f, turn(8.6, 9, -3, 0, TAU), 2.4, [0, 0, 1]);
    ribbon(f, turn(6, 15, 2.6, 0, TAU), 1.9, [0, 0, 1]);
    for (const k of [-1, 1]) f.tube([[k * 1.6, 0, 9], [k * 4.4, 0, 10.6], [k * 8.4, 0, k > 0 ? 6 : 12]], 1, met(LEAD));
    for (const k of [-1, 1]) f.tube([[0, k * 1.4, 10], [0, k * 5, 9]], 0.9, met(LEAD));
    // Down over the knuckles, and the end of it blown out past the pommel.
    ribbon(f, [[8.6, 0, 6], [11, 0, 0], [9.6, 0, -8], [5, 0, -13.4], [0, 0, -14.6]], 2.8, [0, 1, 0]);
    ribbon(f, [[8.4, 2.6, 7], [10, 6, 1], [7.6, 5, -7], [2, 1.6, -13]], 1.7, [0, 0.8, 0.6]);
    // The guard: one end flies up and curls over and the other streams back.
    const wave = (t) => { const a = t * 2.6; return [0, Math.cos(a), Math.sin(a)]; };
    ribbon(f, [[1, 0, 8], [8, 0, 11.6], [14.6, 0, 17], [16.6, 0, 23], [12.6, 0, 26], [10, 0, 22.4], [12.4, 0, 20.4]], 3, wave, { taper: 0.5 });
    ribbon(f, [[-1, 0, 8], [-7.6, 0, 8.4], [-12.8, 0, 3.6], [-14, 0, -3.4], [-17.4, 0, -6], [-17, 0, -1.6]], 3, wave, { taper: 0.5 });
    ring(f, 6.4, 2.2, met(BRIGHT), { w: 1.2 });
    f.orb(0, 0, -15.8, 3, 3, 3.2, (dx, dy, dz) => met(Math.abs(dz) < 0.16 ? DIM : dz > 0 ? BRIGHT : LEAD));
    f.orb(0, 0, -19, 1.5, 1.5, 1.6, () => lit(0xe02c44));
    return f.done({ whole: true });
  },

  // The Reply: short, broad, and carried behind a sail of silver that has a face engraved on it.
  veyreply() {
    const f = forge({ K: 2.6, x: [-15, 15], y: 17, z: [-19, 52] });
    f.blade({ path: [[0, 9], [0, 50]], curve: false, l: prof([0, 3], [0.2, 2.6], [0.75, 2], [1, 0]), r: prof([0, 3], [0.2, 2.6], [0.75, 2], [1, 0]), h: prof([0, 1.7], [0.8, 1.1], [1, 0.4]), bevel: 1.6 },
      steel(mirror, { bevel: 0.8, ridge: true, coat: (p) => (p.t > 0.12 && p.t < 0.62 && Math.abs(p.s) < 1.1 && wrapT(p.a, 5) < 3 && Math.hypot(p.s, wrapT(p.a, 5) - 1.5) < 1.05 ? 0 : null) }));
    f.lathe(-13, 9, (z) => 2 + Math.sin(((z + 13) / 22) * Math.PI) * 0.4, wound);
    // The sail, bellied out over the hand from the guard down to the pommel; the ribbon goes along its edges.
    const mid = -0.62, half = (z) => (z > 9 || z < -14.4 ? 0 : z > 6 ? 1.28 : 0.12 + 1.16 * Math.max(0, (z + 14.4) / 20.4) ** 0.8), far = (z) => 4.4 + 6 * Math.sin(Math.min(1, Math.max(0, (z + 14.4) / 20.8)) * Math.PI * 0.62);
    f.fill(-14, -15, -15, 14, 15, 9.4, (x, y, z) => {
      const r = Math.hypot(x, y), a = wrapT(Math.atan2(y, x) - mid + Math.PI, TAU) - Math.PI, w = half(z), R = far(z), o = r - R;
      if (z > 7.4 && z < 9 && o < 0 && Math.abs(a) < w) return met(o > -2 || r < 4 ? BRIGHT : wrapT(a * 5, 1) < 0.3 ? DIM : LEAD);
      if (z < -12 && o < 0 && Math.abs(a) < 0.5) return met(LEAD);
      if (Math.abs(a) > w || o < -0.7 || o > (Math.abs(a) > w - 0.13 || z > 7.6 ? 1.2 : 0.7)) return null;
      const u = a * R, au = Math.abs(u), e = (w - Math.abs(a)) * R;
      if (e < 1.3 || z > 7.6) return met(BRIGHT);
      if (o < 0) return met(DIM);
      // Two eyes that are shut with pleasure, and the rest of it.
      const p = (au - 4) / 2.6, bow = z - 1.6 - 1.7 * (1 - p * p), m = u / 5, mouth = z + 7.6 - m * m * 3.2;
      if ((Math.abs(p) < 1 && Math.abs(bow) < 0.65) || (Math.abs(m) < 1 && Math.abs(mouth) < 0.8 * (1 - m * m * 0.6) + 0.12)) return 0x241e2c;
      if (e < 2.3 && e > 1.7) return met(DIM);
      return met(u < -2 && z > -2 ? 0xffffff : 0xd8deec);
    });
    // Its quillons stand across the sail, long enough to catch a blade in.
    const s = Math.sin(mid + Math.PI / 2), c = Math.cos(mid + Math.PI / 2);
    for (const k of [-1, 1]) ribbon(f, [[0, 0, 8.4], [k * c * 9, k * s * 9, 9.4], [k * c * 15, k * s * 15, 14], [k * c * 14, k * s * 14, 19], [k * c * 11, k * s * 11, 17.4]], 2.6, [-s * 0.8, c * 0.8, 0.5], { taper: 0.5 });
    f.orb(0, 0, 8.4, 3.2, 3, 2.4, (dx, dy, dz) => met(dz > 0 ? BRIGHT : LEAD), 2.6);
    f.orb(0, 0, -15.4, 2.9, 2.9, 3, (dx, dy, dz) => met(Math.abs(dz) < 0.16 ? DIM : dz > 0 ? BRIGHT : LEAD));
    f.orb(0, 0, -18, 1, 1, 1, () => lit(0xe02c44));
    return f.done({ whole: true });
  },

  // The Long Compliment: as long as whoever is holding it, the flat of it a glass, and half a face for a guard.
  veygreatsword() {
    const f = forge({ K: 2.3, x: 25, y: 11, z: [-42, 124] });
    const w = prof([0, 5], [0.05, 4.2], [0.12, 3.8], [0.8, 3], [0.92, 2.1], [1, 0]);
    f.blade({ path: [[0, 14], [0, 120]], curve: false, l: w, r: w, h: prof([0, 2.3], [0.75, 1.7], [1, 0.6]), bevel: 1.7 }, steel(mirror, { bevel: 1.1, ridge: false, coat: (p) => {
      const e = w(p.t) - Math.abs(p.s);
      if (e < 1.1) return null;
      if (e < 1.8) return met(0x7884a4);
      // What it sees: a tall window, candles, the red of a curtain, and somebody going past.
      const v = p.a + p.s * 1.5, k = wrapT(v, 34);
      if (k > 27.6 && k < 31) return met(0xffffff);
      if (k > 32 && k < 33) return met(0xffffff);
      if (k > 9 && k < 12.4) return met(0xa86a80);
      if (k > 17 && k < 23 && Math.hypot(p.s, (k - 20) * 0.5) < 1.1) return lit(0xffe0a0);
      return met(k > 6 && k < 24 ? 0xa4b2ce : 0xccd8ec);
    } }));
    // The hilt: black, long enough for two hands, silver wire let into it.
    f.lathe(-31, 8, (z) => 2.2 + Math.sin(((z + 31) / 39) * Math.PI) * 0.5, wraps.wind(0x1c1822, 0xc8cede, 2.6, 0.22));
    for (const z of [-30, -6.6, 6.4]) ring(f, z, 2.4, met(BRIGHT), { w: 1.3 });
    f.block(0, 0, 11, 4.2, 2.8, 5.4, (x, y, z, e) => met(e < 0.8 ? BRIGHT : DIM), 1);
    // The mask, looking out of both sides of it.
    for (const k of [-1, 1]) {
      vizard(f, [0, 0, 15], 11.4, { n: [0, k, 0], half: true, deep: 0.46, thick: 0.3, nose: 0, tint: 0, tear: true, solid: true });
      f.tube([[0, k * 4, 17.6], [0, k * 7, 15], [0, k * 9.4, 10.6], [0, k * 9.6, 6.6]], prof([0, 1.6], [0.4, 2], [1, 0.6]), (t, q, x) => (Math.abs(x) > 1.2 ? WHITE.dim : WHITE.hi));
    }
    // Ribbons: out from behind the mask, up, over and away; and one down each side to the pommel, clear of the hands.
    const wave = (t) => { const a = t * 2.4; return [0, Math.cos(a), Math.sin(a)]; };
    for (const k of [-1, 1]) {
      ribbon(f, [[k * 5, 0, 12], [k * 13, 0, 15], [k * 20, 0, 22], [k * 22, 0, 30], [k * 17.4, 0, 34], [k * 14, 0, 30], [k * 16.8, 0, 27]], 4, wave, { r: 0.95, taper: 0.5 });
      ribbon(f, [[k * 6, 0, 10], [k * 14, 0, 7], [k * 19.6, 0, 0], [k * 23, 0, -1.4], [k * 22, 0, 4]], 3, wave, { r: 0.85, taper: 0.5 });
      ribbon(f, [[k * 7, 0, 9], [k * 10.4, 0, 1], [k * 8, 0, -9], [k * 10, 0, -19], [k * 6.4, 0, -29], [0, 0, -33]], 3.2, (t) => [0, Math.cos(t * TAU * 0.9 * k), Math.sin(t * TAU * 0.9 * k) * 0.8], { r: 0.9 });
    }
    f.orb(0, 0, -34.4, 4, 3.8, 4, (dx, dy, dz) => met(Math.abs(dz) < 0.14 ? DIM : dz > 0 ? BRIGHT : LEAD));
    bloom(f, 0, 0, -37.4, 3.2, { to: [0, 0, -1], cols: [SCARLET.lo, 0xd4203a, 0xff7a80] });
    return f.done({ whole: true });
  },
};

const rings = {
  // The Masker's Signet. It smiles outward. The one who takes it off sees the other side.
  veyring: () => finger((a, r, z) => {
    const e = Math.abs(z);
    if (r > 15.2 && e < 2.2 && Math.abs(a) > 0.6) return Math.abs(z - Math.sin(a * 9) * 1.3) < 0.62 ? met(0xffffff) : COAT.mid;
    return met(e > 2.8 ? BRIGHT : LEAD);
  }, (f) => {
    f.orb(0, 15.8, 0, 8.6, 3, 5.4, (dx, dy) => met(dy > 0.4 ? BRIGHT : LEAD), 3);
    for (const k of [-1, 1]) ribbon(f, [[k * 7, 15.4, 0], [k * 14, 20, 0], [k * 15, 28, 0], [k * 10.4, 34, 0], [k * 7.4, 30, 0]], 3.2, (t) => [0, Math.sin(t * 2), Math.cos(t * 2)], { r: 0.9, taper: 0.5 });
    for (const k of [-1, 1]) vizard(f, [0, 31, 0], 13.4, { n: [0, 0, k], v: [0, 1, 0], smile: k, deep: 0.36, solid: true, tear: k < 0, lip: k > 0 ? SCARLET.mid : 0x5a4a58 });
    rivet(f, 0, 45, 0, 1.8, 0xffffff, LEAD);
  }, { r1: (a) => 16 + Math.max(0, 1 - Math.abs(a) / 0.6) * 0.8, half: (a) => 3.4 + Math.max(0, 1 - Math.abs(a) / 0.9) * 1.4, high: 48, wide: 20 }),
};

export const vey = {
  regalia: { veyset: finery },
  under: { veyset: { helm: () => 0x211c26, body: () => COAT.mid, arm: () => COAT.mid, legs: () => COAT.mid, boots: () => COAT.mid, open: true } },
  cover: { veyset: { skin: () => COAT.mid, belt: (x, y, z, b) => (b ? BRIGHT : SCARLET.mid) } },
  weapons,
  offhand: { veydual: 'veyreply' },
  rings,
  trails: {
    veydual: { b: [0, 0, 0.3], t: [0, 0, 1.3], col: 0xd0d8ee, hot: 0xffffff },
    veygreatsword: { b: [0, 0, 0.5], t: [0, 0, 1.8], col: 0xff5a70, hot: 0xffffff },
  },
};
