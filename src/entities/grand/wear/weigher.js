import { forge, met, tone, lerp, prof, steel, wraps, ring } from '../../forgeKit.js';
import { GRAIN, piece, trunk, fingers, stand } from '../../regalia.js';
import { O, feather, noise, plate, rivet, starlight, step, wood, wrapT } from '../orreryKit.js';
import { necklace } from '../trinkets.js';

/**
 * What Justicar Oramund, the Weigher of the Starfall Orrery, wears and leaves (src/data/orreryGear.js): the Weigher's
 * Plate and the Weighing Pan, his gavel the Verdict, the great sword Plumb Line, and the Feather and Weight he wore round
 * his neck. Everything square, everything level, everything marked off: heavy brass over blue enamel, and where the
 * brass is cut the blue shows through.
 */
const TAU = Math.PI * 2;

/* ------------------------------ how it is made ------------------------------ */

/** Plate brass, wide and clean: `d` in from its edge (a bright lip, then a groove), `v` 0 at its foot to 1 at its top. */
export const slabs = (d, v = 0.5, k = 1) => (d < 0.95 ? met(tone(O.brassHi, k)) : d < 1.8 ? met(O.brassLo) : met(tone(v > 0.7 ? O.brassMid : O.brass, (v < 0.24 ? 0.88 : 1) * k)));
/** The blue under it. */
export const glaze = (u, v, k = 1) => tone(noise(u, v, 0, 7, 41) > 0.62 ? O.nightHi : O.nightMid, k);
/** How far (u, v) is inside a square. */
const inside = (u, v, u0, v0, u1, v1) => Math.min(u - u0, u1 - u, v - v0, v1 - v);
/** Spun metal, for what is turned on a lathe: the light lies across it in four wedges. */
const spun = (ang, k = 1, c = O.brass) => { const q = Math.cos(ang * 2 - 0.7); return met(tone(c, step(q > 0.55 ? 1.2 : q < -0.5 ? 0.9 : 1.04, 0.02) * k)); };

/** The marks he writes in, three cells by five from the top row down. They read the same from either side. */
const RUNES = [[7, 2, 2, 2, 7], [5, 5, 5, 5, 2], [5, 5, 2, 5, 5], [7, 2, 2, 2, 2], [2, 5, 7, 5, 5], [7, 5, 5, 5, 7], [5, 5, 2, 2, 2], [5, 5, 7, 5, 5], [7, 5, 7, 5, 7], [5, 7, 7, 5, 5], [2, 7, 2, 2, 2], [2, 5, 5, 5, 2]];
const FIGURES = [[7, 5, 5, 5, 7], [2, 6, 2, 2, 7], [7, 1, 7, 4, 7], [7, 1, 7, 1, 7], [5, 5, 7, 1, 1], [7, 4, 7, 1, 7], [7, 4, 7, 5, 7], [7, 1, 1, 2, 2], [7, 5, 7, 5, 7], [7, 5, 7, 1, 7]];
/** Whether (u, v), in cells from its lower left, is on a stroke of that mark. */
const on = (mark, u, v) => u >= 0 && u < 3 && v >= 0 && v < 5 && ((mark[4 - Math.floor(v)] >> (2 - Math.floor(u))) & 1) === 1;
const rune = (i) => RUNES[((i % RUNES.length) + RUNES.length) % RUNES.length];
/** One of his letters, `i`, over three cells by five. */
export const glyph = (i, u, v) => on(rune(i), u, v);
/** The lines of a rule: `u` in from its edge, `v` along it, a long one to every fifth. */
const ruled = (u, v, every, short, long) => { const n = Math.floor(v / every); return u >= 0 && wrapT(v, every) < every * 0.34 && u < (wrapT(n, 5) < 1 ? long : short); };

/** A squared section `a` by `b` about (cx, cy), from z0 to z1. paint(x, y, z, d, side): d in from the skin, side the way that face looks. */
const boxed = (f, z0, z1, a, b, cx, cy, paint, pow = 5) => {
  const A = typeof a === 'function' ? a : () => a, B = typeof b === 'function' ? b : () => b;
  const m = 18;
  f.fill(cx - m, cy - m, z0, cx + m, cy + m, z1, (x, y, z) => {
    if (z < z0 || z > z1) return null;
    const u = (x - cx) / A(z), v = (y - cy) / B(z);
    const q = (Math.abs(u) ** pow + Math.abs(v) ** pow) ** (1 / pow);
    if (q > 1) return null;
    return paint(x, y, z, (1 - q) * Math.min(A(z), B(z)), Math.abs(u) > Math.abs(v) ? (u > 0 ? 'out' : 'in') : v < 0 ? 'fore' : 'back', q);
  });
};

/** A weight off his bench: a drum, a neck and a knob to lift it by, standing on (x, y, z), `r` across. */
export function weight(f, x, y, z, r, { h = r * 1.7, col = [O.steelLo, O.steelMid, O.steelHi], mark = null } = {}) {
  f.lathe(z, z + h, prof([z, r * 0.94], [z + 0.7, r], [z + h - 0.8, r], [z + h, r * 0.86]), (q, a, k, px, py) => {
    if (q > z + h - 0.9 || q < z + 0.8) return met(col[2]);
    if (mark !== null && py < y && on(rune(mark), (px - x) / (r * 0.24) + 1.5, (q - z - h * 0.24) / (h * 0.13))) return met(col[0]);
    return spun(a, 1, col[1]);
  }, { cx: x, cy: y });
  f.lathe(z + h - 0.2, z + h + r * 0.42, r * 0.34, met(col[0]), { cx: x, cy: y });
  f.orb(x, y, z + h + r * 0.72, r * 0.52, r * 0.52, r * 0.42, (dx, dy, dz) => met(dz > 0.1 ? col[2] : col[1]));
}

/** A scale-pan `r` across, its floor at z, on three chains that meet at `up` over it. */
export function pan(f, x, y, z, r, up, { deep = r * 0.34, thin = 0.42, load = null, wall = 1 } = {}) {
  f.fill(x - r - 1, y - r - 1, z - 1, x + r + 1, y + r + 1, z + deep + 1.4, (px, py, pz) => {
    const d = Math.hypot(px - x, py - y) / r;
    if (d > 1) return null;
    const floor = z + deep * d ** 2.4, w = pz - floor;
    if (w < 0 || w > wall + (d > 0.88 ? 0.7 : 0)) return null;
    if (d > 0.88) return met(O.brassHi);
    return w > wall * 0.45 ? glaze(px * 1.4, py * 1.4, d > 0.7 ? 0.84 : 1) : met(d > 0.5 ? O.brass : O.brassMid);
  });
  if (up) for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + Math.PI / 6;
    f.tube([[x + Math.cos(a) * r * 0.94, y + Math.sin(a) * r * 0.94, z + deep + 0.6], up], thin, (t) => met(wrapT(t * 9, 1) < 0.34 ? O.brassDim : O.brassHi), { curve: false });
  }
  load?.(f, z + wall);
}

/* ------------------------------ the plate ------------------------------ */

/** The feather and the heart, cut through the breast to the blue. (u, v) from the middle of each. */
const quill = (u, v) => {
  // It leans in to the middle, its stem below; `s` runs up it from 0 to 1.
  const s = (v + 10.4) / 20.6, o = u - 1.6 + (s - 0.5) * 4.2 + Math.sin(s * 3) * 1.3;
  if (s < 0 || s > 1) return 0;
  if (Math.abs(o) < 0.5 && s < 0.9) return 2;
  const w = s < 0.2 ? 0 : 4 * Math.sin(Math.min(1, (s - 0.2) / 0.8) * Math.PI * 0.86 + 0.24);
  if (Math.abs(o) > w) return Math.abs(o) < w + 0.9 && s > 0.2 ? 3 : 0;
  return wrapT(v - Math.abs(o) * 0.9, 3.4) < 0.9 ? 2 : 1;
};
const heart = (u, v) => {
  const x = Math.abs(u) / 6.2, y = (v + 0.6) / 6.6;
  const d = x * x + (y - 0.62 * Math.sqrt(x)) ** 2;
  return d < 0.62 ? 1 : d < 1 ? 3 : 0;
};
const cut = (k, u, v) => (k === 1 ? glaze(u * 0.6, v * 0.6, 1.12) : k === 2 ? met(O.silverHi) : met(O.brassWhite));

const plates = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-20, 20], [-20, 21], [-10, 32]);
    // A great helm with four sides to it and no way to see out.
    const a = prof([-1.4, 14.6], [3, 13.2], [22, 12.8], [25, 12.2], [28, 9]), b = prof([-1.4, 15], [3, 13.9], [22, 13.4], [25, 12.6], [28, 9.4]);
    trunk(f, -1.4, 28, a, b, b, (p) => {
      const { x, z } = p, ax = Math.abs(x), face = Math.abs(p.y) > p.b * 0.84;
      if (z < 0.6) return met(O.brassHi);
      if (z < 1.5) return met(O.brassLo);
      if (z > 24.6) return z < 25.6 ? met(O.brassHi) : slabs(28 - z + 1.8, 0.8);
      // A keel down the middle of the face and of the back, corner straps, and square plates between.
      if (ax < 1.4 && face) return met(O.brassHi);
      if (Math.abs(p.u) > 13 && Math.abs(p.u) < 15) return met(O.brassMid);
      if (p.front && face && z < 7 && z > 2.4 && ax < 10.6) {
        // Breaths, cut like the lines of a rule: long, short, short, short, long.
        const n = Math.floor((ax - 1.9) / 2.2);
        if (wrapT(ax - 1.9, 2.2) < 1.05 && z < (n % 2 ? 5.4 : 6.8)) return p.d < 1.4 ? 0 : O.nightLo;
      }
      const u = face ? ax - 1.4 : 12 - Math.abs(p.y), w = face ? 11.6 : 11.4;
      return z < 8.4 ? slabs(inside(u, z, 0, 1.4, w, 8.4), 0.5) : slabs(inside(u, z, 0, 14.6, w, 24.6), (z - 14.6) / 10);
    }, { pow: 4.6, core: O.brassLo });
    // The blindfold: a band of blued steel, folded, knotted behind.
    trunk(f, 7.8, 15, (z) => 14.2 - Math.abs(z - 11.4) * 0.1, (z) => 15.2 - Math.abs(z - 11.4) * 0.1, (z) => 14.8 - Math.abs(z - 11.4) * 0.1, (p) => {
      if (p.z < 8.6 || p.z > 14.3) return met(O.bluedHi);
      const fold = p.z - 11.4 + Math.sin(p.u * 0.16) * 0.9;
      return met(Math.abs(fold - 1.2) < 0.4 || Math.abs(fold + 1.4) < 0.4 ? O.steelLo : fold > 1.2 ? 0x44659f : fold < -1.4 ? 0x2a427c : O.blued);
    }, { pow: 4.6, inner: 2.4 });
    f.block(0, 15.4, 11.4, 2.8, 2, 3.4, (x, y, z, e) => met(e < 0.8 ? O.bluedHi : O.blued), 1.2);
    for (const k of [-1, 1]) f.fill(k > 0 ? 0 : -8, 14, -8, k > 0 ? 8 : 0, 19, 10, (x, y, z) => {
      const t = (10 - z) / 17, u = Math.abs(x) - 2 - t * 2.4, foot = -6 + Math.abs(u) * 0.9 + (k > 0 ? 0 : 2);
      if (Math.abs(u) > 1.9 || z < foot || Math.abs(y - 15.8 - Math.sin(t * 3) * 1.4) > 0.7) return null;
      return met(Math.abs(u) > 1.2 || z < foot + 0.9 ? O.bluedHi : O.blued);
    });
    for (const x of [-8.6, 8.6]) for (const z of [17, 22.2]) rivet(f, x, -13.7, z, 1);
    return stand(f);
  }], ['head', () => {
    const f = piece(GRAIN.head, [-28, 28], [-8, 8], [11, 42]);
    // The balance on the crown of it: a knife edge of steel, the beam across that, and a dial to say it is level.
    f.block(0, 0, 27.6, 6, 4.4, 1.2, (x, y, z, e) => met(e < 0.8 ? O.brassHi : O.brassMid), 0.8);
    f.fill(-5, -2.6, 28, 5, 2.6, 33.4, (x, y, z) => (Math.abs(x) > 4.4 - (z - 28) * 0.72 ? null : met(Math.abs(x) > 3.6 - (z - 28) * 0.72 ? O.steelHi : O.steelMid)));
    f.fill(-24, -1.7, 31, 24, 1.7, 37, (x, y, z) => {
      const t = Math.abs(x) / 23, m = 34 - t * t * 0.9, h = lerp(1.9, 0.9, t);
      if (t > 1 || Math.abs(z - m) > h || Math.abs(y) > 1.6 - t * 0.5) return null;
      return met(z > m + h - 0.75 ? O.brassWhite : wrapT(Math.abs(x) + 0.4, 4.7) < 0.7 ? O.brassLo : z < m - h + 0.7 ? O.brassDim : O.brassHi);
    });
    plate(f, 0, 0, 34.2, 4, 2.2, [0, -1, 0], (u, v, q, r) => (Math.abs(q) < 0.5 ? met(O.brass) : r > 3.2 ? met(O.brassHi) : Math.abs(u) < 0.45 && v > -0.4 ? met(O.steelLo) : O.cream));
    f.tube([[0, 0, 37.6], [0, 0, 41]], [0.9, 0.3], met(O.brassWhite), { curve: false });
    for (const k of [-1, 1]) {
      f.orb(k * 23, 0, 33, 1.7, 1.7, 1.7, (dx, dy, dz) => met(dz > 0 ? O.brassWhite : O.brassMid));
      pan(f, k * 21, 0, 13.6, 5.4, [k * 22.4, 0, 32], { deep: 1.7, wall: 1.1, load: (g, z) => (k > 0 ? weight(g, 21, 0, z, 1.9) : g.tube([[-22.6, 0, z], [-21, 0, z + 2.6], [-19.4, 0, z + 5]], prof([0, 0.5], [0.5, 1.2], [1, 0.3]), met(O.brassWhite), { flat: 0.5 })) });
    }
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 25, [-26, 20], [-12, 46]);
    // The blue: a coat of enamel with corners to it. The brass is laid on that in squares.
    const A = prof([0, 17.4], [9, 17], [26, 18.2], [35, 17.6], [38.6, 14]), F = prof([0, 15], [9, 14.8], [25, 17], [34, 15.6], [38.6, 11.6]), B = prof([0, 14], [9, 13.6], [26, 14.6], [38.6, 11]);
    trunk(f, 0, 38.6, A, F, B, (p) => (p.z < 8.6 ? (p.z < 1 || p.z > 7.6 ? met(O.brassHi) : tone(O.hideLo, 1.1)) : glaze(p.u, p.z)), { pow: 4.4, core: O.nightLo });
    trunk(f, 9.4, 37.6, (z) => A(z) + 1.4, (z) => F(z) + 1.4, (z) => B(z) + 1.4, (p) => {
      const { x, z } = p, ax = Math.abs(x);
      if (Math.abs(p.y) < p.b * 0.72) return null;
      const d = inside(ax, z, 2.6, 9.4, 15.8, 36.4 - Math.max(0, 9 - ax) * 0.2);
      if (d < 0) return null;
      if (!p.front) return ruled(ax - 3.6, z - 10, 2.5, 2, 4) ? O.nightLo : slabs(d, (z - 9) / 27);
      // A feather on the one side and a heart on the other, and no telling which is the heavier.
      const k = x > 0 ? quill(x - 9, z - 23) : heart(x + 9, z - 23.4);
      if (k === 1) return p.d < 1 ? 0 : cut(1, x, z);
      return k ? cut(k, x, z) : slabs(d, (z - 9) / 27);
    }, { pow: 4.4, inner: 2.6 });
    // Down the blue between them hangs a plumb line, and it hangs true.
    f.tube([[0, -17.8, 34.6], [0, -18.6, 26], [0, -17.6, 19]], 0.55, met(O.silverHi));
    f.lathe(11, 19.4, prof([11, 0.4], [16, 2.5], [17.6, 2.4], [18.4, 1.2], [19.4, 0.8]), (z, a) => (z > 17.4 ? met(O.brassHi) : z > 16.4 ? met(O.steelLo) : spun(a, 1.1, O.steelHi)), { cy: -17.6 });
    // The gorget: the lip of a bowl.
    f.fill(-19, -19, 34, 19, 19, 44, (x, y, z) => {
      if (z < 34 || z > 43.6) return null;
      const r = Math.hypot(x, y * 1.06), R = 12.4 + ((z - 34) / 9.6) ** 1.8 * 5.4;
      if (r > R + 1 || r < R - 1) return null;
      return z > 42.3 ? met(O.brassHi) : r < R - 0.2 ? glaze(x, y) : Math.abs(z - 39.6) < 0.6 ? met(O.brassLo) : spun(Math.atan2(y, x), 1.02);
    });
    // A skirt of blue, and the weights along the belt from the heaviest to the least.
    trunk(f, -9.6, 0.6, (z) => 17.2 - z * 0.2, (z) => 14.8 - z * 0.2, (z) => 14 - z * 0.18, (p) => (p.z < -8.4 ? met(O.brassHi) : p.z < -7.4 ? met(O.brassLo) : wrapT(p.ang * 5.4 + 0.5, 1) < 0.13 ? O.nightLo : glaze(p.ang * 16, p.z)), { pow: 4.2, inner: 2 });
    let x = -15;
    for (const r of [3.7, 3.1, 2.5, 1.9, 1.4]) {
      x += r;
      const y = -17 + Math.max(0, Math.abs(x) - 10) * 0.5, foot = -1.2 - r * 1.9;
      f.tube([[x, y, 3], [x, y - 0.4, 0]], 0.7, met(O.brassWhite), { curve: false });
      f.lathe(foot, -1, r, (z, a) => (z > -1.9 ? met(O.steelHi) : z < foot + 0.9 ? met(O.steelLo) : spun(a, 1, O.steelMid)), { cx: x, cy: y });
      f.orb(x, y, -0.5, Math.max(0.9, r * 0.5), Math.max(0.9, r * 0.5), 1.1, met(O.steelHi));
      x += r + 1.5;
    }
    // The buckle is a square, and square on.
    f.block(0, -16.4, 4.4, 5.2, 1.6, 4.4, (px, y, z, e) => (e < 0.9 ? met(O.brassWhite) : inside(px, z, -4, 1.4, 4, 7.6) > 0 ? (Math.abs(px) < 0.45 || (Math.abs(z - 6) < 0.45 && Math.abs(px) < 3.2) || (Math.abs(Math.abs(px) - 2.7) < 1.2 && Math.abs(z - 3.4) < 0.45) ? met(O.brassWhite) : glaze(px, z)) : met(O.brassMid)), 0.8);
    for (const k of [-1, 1]) for (const z of [12, 34]) rivet(f, k * 14, -F(z) + 0.2, z, 1.1);
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-14, 30], [-22, 22], [-26, 24]);
    f.lathe(-25, 2, prof([-25, 9.6], [-16, 10.6], [-4, 11.6], [2, 10.6]), (z, a) => (Math.abs(z + 23) < 0.9 ? met(O.brassMid) : glaze(a * 10, z)), { cx: 1.4, cy: 0.4 });
    // Two square lames down the arm.
    for (const [z0, z1, a, b] of [[-17.6, -8.6, 11, 11.2], [-10.2, 0.4, 11.8, 12]]) boxed(f, z0, z1, (z) => a + (z1 - z) * 0.1, (z) => b + (z1 - z) * 0.1, 2.6, 0, (x, y, z, d) => (x < -8 || d > 2.4 ? null : slabs(Math.min(z - z0, 7), (z - z0) / (z1 - z0))), 4.4);
    // The pan is the shoulder of it: brass without and blue within, dipped to the front to be seen into.
    const R = 16, c = Math.cos(0.3), s = Math.sin(0.3), cx = 9.8, cz = -0.6;
    f.fill(-8, -19, -7, 27, 19, 14, (x, y, z) => {
      const dx = x - cx, v = y * c + (z - cz) * s, w = -y * s + (z - cz) * c, r = Math.hypot(dx, v);
      if (r > R) return null;
      const h = w - 7.4 * (r / R) ** 2.4;
      if (h < 0 || h > 2.4) return null;
      const a = Math.atan2(v, dx);
      if (r > R - 1.9) return met(O.brassHi);
      if (h < 1.3) return r > R - 3.1 ? met(O.brassLo) : spun(a, 1);
      if (r > R - 2.8) return met(O.brassLo);
      if (Math.abs(r - 9.2) < 0.75) return met(O.brassHi);
      return r > 9.8 && Math.abs(wrapT((a / TAU) * 12 + 0.5, 1) - 0.5) * (TAU / 12) * r < 0.6 ? met(O.brassMid) : glaze(dx, v, r > 9.6 ? 0.9 : 1.08);
    });
    // What is in it: three weights one on another, the same on the other side. He sees to that.
    for (const [z0, z1, r] of [[0.4, 5, 6.2], [5, 8.4, 4.7], [8.4, 11.2, 3.2]]) f.lathe(z0, z1, r, (z, a) => (z > z1 - 0.95 ? met(O.steelHi) : z < z0 + 0.85 ? met(O.steelLo) : spun(a, 1, O.steelMid)), { cx, cy: -0.4 });
    f.orb(cx, -0.4, 12.6, 1.8, 1.8, 1.8, met(O.steelHi));
    // The rings its chains went to.
    for (const a of [0.05, 2.2, 4.2]) {
      const px = cx + Math.cos(a) * (R - 0.8), py = Math.sin(a) * (R - 0.8) * c, pz = cz + 8.6 + Math.sin(a) * R * s;
      const loop = []; for (let i = 0; i <= 12; i++) { const q = (i / 12) * TAU; loop.push([px + Math.cos(q) * 2.2 * -Math.sin(a), py + Math.cos(q) * 2.2 * Math.cos(a), pz + 2.4 + Math.sin(q) * 2.4]); }
      f.tube(loop, 0.72, met(O.brassWhite), { curve: false });
    }
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, [-15, 18], [-15, 17], [-17, 10]);
    // A vambrace with four sides, a rule down the outer one.
    boxed(f, -15, 0.6, prof([-15, 11.4], [-13.4, 10.4], [0, 9.8]), prof([-15, 11.6], [-13.4, 10.7], [0, 10.2]), 0.6, 1, (x, y, z, d, side) => {
      if (d > 1.7) return null;
      if (z < -13.8) return met(O.brassHi);
      if (z < -13) return met(O.brassLo);
      const u = side === 'out' || side === 'in' ? y - 1 : x - 0.6;
      const e = inside(u, z, -7.4, -12.8, 7.4, 0.4);
      if (e < 0) return glaze(u, z);
      if (side === 'out' && e > 1.6 && ruled(u + 5.4, z + 12, 2.4, 2.4, 5)) return O.nightLo;
      return slabs(e, (z + 13) / 13);
    }, 5);
    // The elbow: a bolt right through, its head outside.
    f.orb(0.6, 2, 1, 10.2, 10, 6, (dx, dy, dz) => (Math.abs(dz) > 0.84 ? met(O.brassHi) : met(O.brass)), 3.4);
    plate(f, 11.4, 2, 1, 6.6, 2.6, [1, 0, 0], (u, v, q, r, a) => { const w = Math.PI / 3, k = r * Math.cos(wrapT(a, w) - w / 2) / Math.cos(w / 2); return k > 6 ? null : q < 0.2 ? met(O.steelLo) : k > 5 ? met(O.steelHi) : Math.abs(v) < 0.8 && k < 4 ? met(O.steelLo) : met(O.steelMid); });
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 16, [-11, 13], [-17, 3]);
    fingers(f, (t, i) => { const j = wrapT(t * 3 + 0.1, 1); return j < 0.12 ? met(O.brassLo) : j > 0.8 ? met(O.brassHi) : met(i & 1 ? O.brassMid : O.brass); }, 2.35);
    // The back of the hand, square, and a weight set on every knuckle.
    f.fill(2, -8.6, -7.4, 12, 11, 0.8, (x, y, z) => (Math.abs(y - 1.2) > 9 || x > 10.8 || x < 4 ? null : x > 9.8 ? slabs(inside(y, z, -7.8, -7.4, 10.2, 0.8)) : met(O.brass)));
    for (let i = 0; i < 4; i++) {
      const y = -5.2 + i * 4.3;
      plate(f, 12.4, y, -6.2, 1.95, 1.5, [1, 0, 0], (u, v, q, r) => met(q > 0.3 && r > 1.2 ? O.steelHi : q > 0.3 ? O.steelLo : O.steelMid));
    }
    return stand(f);
  }]],
  legs: [['thigh', () => {
    const f = piece(GRAIN.body, [-14, 18], [-21, 14], [-30, 5]);
    f.lathe(-29, 2, prof([-29, 9.8], [-10, 10.8], [2, 10.4]), (z, a) => (Math.abs(z + 26.6) < 0.8 ? met(O.brassMid) : glaze(a * 10, z)), { cx: 1.2, cy: 0.2 });
    // The tasset: weights with a slot in each, stacked the way he stacks them, the heaviest at the bottom.
    for (const [i, [z0, z1, r]] of [[-4.8, 0.4, 7.4], [-11, -5.4, 8.6], [-18, -11.6, 9.8]].entries()) {
      f.lathe(z0, z1, prof([z0, r - 0.4], [z0 + 0.8, r], [z1 - 0.8, r], [z1, r - 0.4]), (z, a, q, x, y) => {
        if (z > z1 - 0.95) return met(O.brassWhite);
        if (z < z0 + 0.85) return met(O.brassLo);
        const u = (a + Math.PI / 2) * r;
        if (Math.abs(u) < 0.95) return q > 0.86 ? 0 : O.nightLo;
        for (const k of [-1, 1]) if (on(rune(i), (k * u - 2.4) / 0.84, (z - z0 - 1) / 0.84)) return met(O.brassLo);
        return spun(a, 1, O.brassMid);
      }, { cx: 2, cy: -6.6 });
    }
    f.tube([[2, -6.6, -19.4], [2, -6.6, 3]], 1.7, met(O.steelMid), { curve: false });
    f.orb(2, -6.6, 2.6, 2.4, 2.4, 1.7, met(O.steelHi));
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-12, 17], [-19, 14], [-24, 10]);
    // Straight as a post, and marked off up the front.
    boxed(f, -23.4, -2, prof([-23.4, 10.4], [-21, 9.7], [-2, 9.7]), prof([-23.4, 10.8], [-21, 10], [-2, 10]), 1, 0, (x, y, z, d, side) => {
      if (d > 2.4) return null;
      if (z < -22.2) return met(O.brassHi);
      if (z < -21.4) return met(O.brassLo);
      const u = side === 'fore' || side === 'back' ? x - 1 : y;
      const e = inside(u, z, -7.2, -21.2, 7.2, -2);
      if (e < 0) return glaze(u, z);
      if (side === 'fore' && e > 1.6) {
        if (ruled(u + 5.2, z + 20.4, 2.4, 2.4, 4.4)) return O.nightLo;
        const row = Math.floor((z + 20.4) / 6);
        if (row < 2 && on(rune(row * 4 + 8), (u - 0.8) / 0.8, (z + 19.6 - row * 6) / 0.8)) return O.nightLo;
      }
      return slabs(e, (z + 21) / 19);
    }, 5);
    // The knee: the head of a bolt.
    f.orb(1, 0, 0.4, 10, 10.2, 6, (dx, dy, dz) => (Math.abs(dz) > 0.82 ? met(O.brassHi) : met(O.brass)), 3.4);
    plate(f, 1, -11, 1.2, 8.4, 3, [0, -1, 0], (u, v, q, r, a) => {
      const w = Math.PI / 3, k = (r * Math.cos(wrapT(a + w / 2, w) - w / 2)) / Math.cos(w / 2);
      if (k > 7.8 - Math.max(0, q) * 1.2) return null;
      if (q < 0.1) return met(O.steelLo);
      return k > 5.8 ? met(O.steelHi) : k > 5 ? met(O.steelLo) : Math.abs(u) < 0.8 && Math.abs(v) < 3.6 ? met(O.steelLo) : met(O.steelMid);
    });
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-12, 14], [-22, 14], [-9, 6]);
    // Square at the toe, square at the heel, brass on blue steel.
    f.fill(-10, -19, -8.4, 12, 11, 3.6, (x, y, z) => {
      const u = x - 1, h = y < -5 ? 0.8 - Math.max(0, -13 - y) * 0.5 : 2.8, w = 9.6;
      if (Math.abs(u) > w || y < -18.4 || y > 10.4 || z > h || (Math.abs(u) > w - 1.6 && (y < -17 || y > 9))) return null;
      if (z < -5.6) return met(z < -7.6 ? O.steelLo : z > -6.5 ? O.bluedHi : O.blued);
      const edge = Math.min(h - z, w - Math.abs(u));
      if (w - Math.abs(u) < 1.4 && ruled(-3.6 - z, y + 18, 2.4, 1, 2.2)) return O.nightLo;
      return y < -4 && edge < 1.8 ? (wrapT(y + 18.4, 4.6) < 0.9 ? met(O.brassLo) : wrapT(y + 18.4, 4.6) > 3.7 ? met(O.brassWhite) : met(O.brassMid)) : edge < 0.9 ? met(O.brassHi) : met(O.brass);
    });
    boxed(f, 1, 5.4, 10.8, 11, 1, 0, (x, y, z, d) => (d > 2.4 ? null : met(z > 4.4 ? O.brassHi : z < 1.9 ? O.brassLo : O.blued)), 5);
    for (const x of [-5.4, 7.4]) rivet(f, x, -18.2, -3, 1.2, O.steelHi, O.steelMid);
    return stand(f);
  }]],
};

/* ------------------------------ what he strikes and measures with ------------------------------ */

const weapons = {
  // The Verdict: a drum of brass banded in blue, a pan in either face, and the beam of a balance through the middle of it.
  oramundhammer() {
    const f = forge({ K: 2.5, x: 19, y: 19, z: [-17, 62] });
    f.lathe(-13, 40, prof([-13, 2.1], [0, 2.2], [26, 1.9], [40, 2.4]), (z, a, q, x, y) => (z < 8.6 ? wraps.wind(O.night, O.nightLo, 2.6, 0.22)(z, a) : wood(x, y, z)));
    for (const z of [-12.6, 9.2, 17, 25, 33]) ring(f, z, 2.2, O.silverHi, { w: 1.1 });
    f.orb(0, 0, -14.4, 3, 3, 2.6, (dx, dy, dz) => met(dz > 0.4 ? O.silverMid : O.brassHi));
    // The drum lies across the haft: its faces are the ends of it.
    const C = 47, R = 11.4, H = 16.4;
    f.lathe(33.6, 37.6, prof([33.6, 2.6], [36.4, 5.6], [37.6, 5.8]), (z, a) => (z > 36.6 ? met(O.brassWhite) : spun(a, 1, O.silver)));
    f.fill(-H, -R - 1.2, C - R - 1.2, H, R + 1.2, C + R + 1.2, (x, y, z) => {
      const ax = Math.abs(x), r = Math.hypot(y, z - C), a = Math.atan2(z - C, y);
      const band = ax > 5.4 && ax < 10.4, lip = ax > 14;
      const rr = lip ? R + 1.1 : band ? R - 0.5 : R + 0.2;
      if (r > rr) return null;
      // Each face is dished like a pan, and worn bright in the middle.
      const dish = H - 0.2 - 3.2 * Math.max(0, 1 - (r / (R - 0.6)) ** 2);
      if (ax > dish) return null;
      if (ax > dish - 1.6 && r < R - 0.6) return r < 3 ? met(O.brassWhite) : Math.abs(r - 6.4) < 0.5 ? met(O.brassHi) : r < 6.4 ? glaze(y, z, 1.1) : Math.abs(wrapT((a / TAU) * 16, 1) - 0.5) < 0.09 ? met(O.brassHi) : glaze(y, z, 0.92);
      if (ax > dish - 0.9) return met(O.brassWhite);
      if (r < rr - 2) return met(O.brassLo);
      if (lip) return Math.abs(ax - 15.2) < 0.4 ? met(O.brassDim) : met(O.brassHi);
      if (band) {
        // His own marks, round and round.
        const u = (a / TAU) * 24, cell = Math.floor(u);
        if (ax < 5.9 || ax > 9.9) return met(O.brassWhite);
        return on(rune(cell * 5 + (x > 0 ? 1 : 3)), (u - cell) * 4.2 - 0.5, (ax - 6.3) / 0.64) ? starlight(0.5) : glaze(u * 3, x, 0.96);
      }
      return Math.abs(ax - 4.8) < 0.4 || Math.abs(ax - 11.2) < 0.4 ? met(O.brassLo) : spun(a, 1.04);
    });
    // The beam, level whichever way it is held.
    f.fill(-1.8, -18.4, C - 2, 1.8, 18.4, C + 2, (x, y, z) => { const t = Math.abs(y) / 18, h = lerp(1.7, 1, t); return t > 1 || Math.abs(x) > h || Math.abs(z - C) > h ? null : met(z - C > h - 0.7 ? O.silverHi : wrapT(Math.abs(y), 1.9) < 0.6 ? O.silverLo : O.silver); });
    for (const k of [-1, 1]) {
      plate(f, 0, k * 11.8, C, 4.4, 1.4, [0, k, 0], (u, v, q, r) => met(r > 3.4 ? O.silverHi : O.silverLo));
      f.orb(0, k * 17.4, C, 1.8, 1.6, 1.8, (dx, dy, dz) => met(dz > 0 ? O.brassWhite : O.brassMid));
    }
    // The pointer on top.
    f.lathe(C + R - 0.8, C + R + 3, prof([C + R - 0.8, 3.4], [C + R + 1, 2.6], [C + R + 3, 0.5]), (z) => met(z > C + R + 1 ? O.silverHi : O.silver));
    return f.done({ whole: true });
  },

  // Plumb Line: ruled the whole way up, square at the end, and a pan at each end of the guard.
  oramundgreatsword() {
    const f = forge({ K: 2.2, x: 31, y: 9, z: [-36, 127] });
    const top = 124;
    f.blade({ path: [[0, 12], [0, top]], curve: false, l: 7, r: 7, h: 2.1, bevel: 2.4, grind: 0.9 }, steel({ lo: O.steelLo, base: O.steelMid, hi: O.steelHi, edge: 0xffffff }, {
      bevel: 1.5, ridge: false,
      coat: (p) => {
        const s = Math.abs(p.s), z = p.z - 14;
        // Its end is as sharp as its sides, and cut across.
        if (top - p.z < 1.5) return top - p.z < 0.5 ? met(0xffffff) : met(O.steelHi);
        if (s > 3.7) return null;
        if (s > 3) return met(O.brassWhite);
        if (top - p.z < 2.2) return met(O.brassWhite);
        // The figures run up the middle, the lines in from the one side; each face is written to be read.
        const u = p.y > 0 ? -p.s : p.s, foot = Math.floor(z / 10), v = wrapT(z, 10);
        if (z > 0 && ruled(u + 3, z, 2, 1.5, 6)) return O.nightLo;
        const n = foot + 1;
        for (const [i, c] of (n > 9 ? [1, n - 10] : [n]).entries()) if (on(FIGURES[c], (u - (n > 9 ? -1 : 0.2) - i * 2.1) / 0.58, (v - 3.4) / 0.72)) return O.nightLo;
        return met(tone(p.t > 0.5 ? O.brassMid : O.brass, u < 0 ? 0.96 : 1.04));
      },
    }));
    // Where it is weighed from: a square of brass, blue at the heart of it.
    f.block(0, 0, 11, 8.6, 3.6, 4, (x, y, z, e) => (e < 0.8 ? met(O.brassWhite) : inside(Math.abs(x), z, 0, 8.6, 5.4, 13.4) > 0 && Math.abs(y) > 2.8 ? (Math.abs(x) < 0.5 ? met(O.brassWhite) : glaze(x, z, 1.1)) : met(O.brassMid)), 0.8);
    // The guard is the beam of a scale.
    f.fill(-25, -2.6, 4, 25, 2.6, 13, (x, y, z) => {
      const t = Math.abs(x) / 24.4, m = 8.4 + t ** 3 * 1.8, h = lerp(2.3, 1.1, t);
      if (t > 1 || Math.abs(z - m) > h || Math.abs(y) > lerp(2.5, 1.3, t)) return null;
      return met(z > m + h - 0.8 ? O.brassWhite : z < m - h + 0.7 ? O.brassLo : wrapT(Math.abs(x), 3.2) < 0.7 ? O.brassLo : O.brassHi);
    });
    for (const k of [-1, 1]) {
      f.orb(k * 24.4, 0, 10.2, 2.1, 2.1, 2.1, (dx, dy, dz) => met(dz > 0 ? O.brassWhite : O.brassMid));
      const x = k * 22.6, z = -8.6;
      pan(f, x, 0, z, 6.2, [k * 23.4, 0, 9], { deep: 2, thin: 0.5, wall: 1.1, load: (g, q) => weight(g, x, 0, q, k > 0 ? 2.2 : 2.2) });
    }
    f.lathe(-26, 5, (z) => 2.1 + Math.sin(((z + 26) / 31) * Math.PI) * 0.3, wraps.wind(O.nightMid, O.nightLo, 2.8, 0.2));
    for (const z of [-26, -10.4, 5]) ring(f, z, 2.2, O.brassHi, { w: 1.1 });
    // The pommel is the bob it is named for.
    f.lathe(-35, -26, prof([-35, 0.5], [-29.6, 3.8], [-27.6, 3.6], [-26, 2.4]), (z, a) => (z > -28 ? met(O.brassHi) : z > -28.9 ? met(O.steelLo) : spun(a, 1.06, O.steelHi)));
    return f.done({ whole: true });
  },
};

/** The Weighing Pan: turned brass, two circles of his letters, and an eye in the middle that has been shut a long time. */
function weighershield() {
  const f = forge({ K: 2, x: 28, y: [-1, 13], z: [-32, 30] });
  const R = 24.6;
  const rings = [[16.3, 20.5, 0], [11, 15.2, 5]];
  f.fill(-R, 0, -R, R, 12, R, (x, y, z) => {
    const r = Math.hypot(x, z);
    if (r > R) return null;
    const q = r / R, floor = 3.8 * q ** 2, a = Math.atan2(x, -z);
    // The middle swells to a boss, and the lid of the eye stands off that. Its top is up (-z).
    const v = -z + 0.6, ex = x / 8.2, shut = -2.6 + ex * ex * 2.6, crease = 4.6 - ex * ex * 4.6;
    const boss = r < 9.8 ? 3 * Math.sqrt(1 - (r / 9.8) ** 2) : 0, lid = Math.abs(ex) < 1 && v > shut && v < crease;
    const h = floor + 2.6 + (q > 0.93 ? 1.6 : 0) + boss + (lid ? 1.2 : 0);
    if (y < floor || y > h) return null;
    const deep = h - y;
    if (y < floor + 0.8) return Math.abs(wrapT(r, 6) - 3) < 0.4 ? met(O.brassLo) : spun(a, 0.94);
    if (q > 0.93) return met(q > 0.972 && deep > 1 ? O.brassMid : O.brassHi);
    if (deep > 1.1) return met(O.brassLo);
    if (r < 9.8) {
      if (lid) return met(v > crease - 1 ? O.brassHi : O.brassWhite);
      if (Math.abs(ex) < 1.06 && v <= shut && v > shut - 1.1) return O.nightLo;
      // Lashes, five of them, and a brow.
      for (let i = -2; i <= 2; i++) { const t = (shut - 1 - v) / 2.6; if (t > 0 && t < 1 && Math.abs(x - i * (2.9 + t * 1)) < 0.6 && Math.abs(ex) < 1.1) return O.nightLo; }
      if (Math.abs(v - 7 + ex * ex * 2.4) < 0.6 && Math.abs(x) < 5.4) return O.nightLo;
      return r > 9 ? met(O.brassLo) : met(O.brass);
    }
    for (const [r0, r1, seed] of rings) {
      if (r < r0 - 0.7 || r > r1 + 0.7) continue;
      if (r < r0 || r > r1) return met(O.brassLo);
      const wide = 3.5, many = Math.round(((r0 + r1) / 2) * TAU / wide), u = (a / TAU + 0.5) * many, cell = Math.floor(u);
      return on(rune(cell * 7 + seed), ((u - cell) * wide - 0.7) / 0.7, (r - r0 - 0.35) / 0.7) ? O.nightMid : met(O.brassHi);
    }
    return Math.abs(wrapT((a / TAU) * 72, 1) - 0.5) < 0.17 ? met(O.brassLo) : spun(a, 1.02);
  });
  // Three rings, where the chains went.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU, [s, c] = [Math.sin(a), -Math.cos(a)];
    f.block(s * (R - 0.4), 5.6, c * (R - 0.4), 2.6, 2.6, 2.6, (x, y, z, e) => met(e < 0.8 ? O.steelHi : O.steelMid), 1);
    const loop = []; for (let k = 0; k <= 16; k++) { const q = (k / 16) * TAU; loop.push([s * (R + 2.6) + Math.cos(q) * 3 * c + Math.sin(q) * 3 * s, 5.6, c * (R + 2.6) - Math.cos(q) * 3 * s + Math.sin(q) * 3 * c]); }
    f.tube(loop, 1, (t, q, x, y) => met(y > 5.8 ? O.brassWhite : O.brassMid), { curve: false });
  }
  return f.done({ whole: true });
}

/** Feather and Weight: a gold feather in the one pan and lead in the other, and it hangs dead level. */
const oramundneck = (worn) => necklace(worn, (f) => {
  // Stood up, y is up and z comes forward: the scales are drawn lying on their back.
  f.tube([[0, 17, 0], [0, 12, 0]], 1, met(O.silverHi), { curve: false });
  f.orb(0, 11.4, 0, 2.4, 2.4, 1.9, (dx, dy) => met(dy > 0.1 ? O.brassWhite : O.brassMid));
  f.fill(-15, 7.4, -1.4, 15, 12, 1.4, (x, y, z) => { const t = Math.abs(x) / 14.4, m = 10.2 - t * t * 0.6, h = lerp(1.35, 0.7, t); return t > 1 || Math.abs(y - m) > h || Math.abs(z) > 1.2 ? null : met(y > m + h - 0.6 ? O.brassWhite : wrapT(Math.abs(x), 2.6) < 0.6 ? O.brassLo : O.brassHi); });
  f.tube([[0, 10, 0], [0, 5, 0.6]], [0.8, 0.3], met(O.steelHi), { curve: false });
  for (const k of [-1, 1]) {
    const x = k * 11.6, Y = -9;
    f.orb(k * 14, 9.6, 0, 1.4, 1.4, 1.4, met(O.brassWhite));
    f.fill(x - 7, Y - 1, -7, x + 7, Y + 4, 7, (px, py, pz) => {
      const d = Math.hypot(px - x, pz) / 6.2;
      if (d > 1) return null;
      const w = py - Y - 2 * d ** 2.2;
      return w < 0 || w > 1.3 + (d > 0.86 ? 0.5 : 0) ? null : d > 0.86 ? met(O.brassWhite) : w > 0.7 ? glaze(px * 2, pz * 2, 1.05) : met(O.brass);
    });
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + Math.PI / 2; f.tube([[x + Math.cos(a) * 5.7, Y + 3, Math.sin(a) * 5.7], [k * 14, 9, 0]], 0.42, (t) => met(wrapT(t * 11, 1) < 0.35 ? O.brassLo : O.brassHi), { curve: false }); }
  }
  feather(f, [[13.6, -8, 0.6], [11.6, -4, 1.6], [9.6, 1, 1.4], [10.4, 5.4, 0.6]], 2.2, { flat: 2, thin: 0.6, metal: true, bars: 7, cols: [O.brassWhite, O.brassMid, O.brassHi], notch: 0 });
  f.fill(-15.4, -8.4, -3.8, -7.8, 1.4, 3.8, (x, y, z) => {
    const r = Math.hypot(x + 11.6, z), R = y < -3 ? 3.5 : y < -2 ? 1.2 : 1.9 * Math.sqrt(Math.max(0, 1 - ((y + 0.2) / 1.9) ** 2));
    if (r > R) return null;
    return met(y > -3.6 && y < -3 ? O.steelHi : y < -7.6 ? O.steelLo : x < -11.6 ? O.steelMid : O.steel);
  });
}, { top: 17, r: 1.5, link: (t, q, x, y, z, side) => (Math.abs(q) > 0.86 ? O.nightHi : side > 0 ? O.nightMid : tone(O.nightMid, 0.84)), wide: 26, low: 14 });

const blue = (x, y) => (y % 7 === 0 ? O.night : O.nightMid);
const brassUnder = (x, y) => (y % 6 === 0 ? O.brassLo : O.brass);
export const weigher = {
  regalia: { weigherset: plates },
  under: { weigherset: { helm: brassUnder, body: blue, legs: blue, boots: () => O.blued } },
  cover: { weigherset: { skin: blue, belt: (x, y, z, b) => (b ? O.brassHi : O.hideLo) } },
  weapons,
  shields: { weigherset: weighershield },
  necks: { oramundneck },
  trails: {
    oramundhammer: { b: [0, 0, 0.5], t: [0, 0, 0.86], col: O.sun, hot: O.brassWhite },
    oramundgreatsword: { b: [0, 0, 0.42], t: [0, 0, 1.84], col: O.sun, hot: O.brassWhite },
  },
};
