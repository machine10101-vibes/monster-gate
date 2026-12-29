import { carveForm, clamp01, ell, hoop, horn, joinForms, less, loft, pair, path, slab, toneAt, vnoise, web } from '../giantForm.js';
import { cloth, lit, metal, rucked, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { gauntlet, keeled, lapped, plate, solid, steel } from '../plateForm.js';
import { LINEN, jet, wave } from './housePaint.js';

/**
 * Ser Aldric Vane, the Bleeding Knight, carved in pieces over the kit's man: a knight off a tomb, long in the leg and narrow in the waist, in fluted silver plate that
 * was the best there was three hundred years ago. A helm drawn out to a point, with two lines down it from the eyes that are never dry; a plume and a torn cloak of
 * crimson with a white rose on it; thorns round his throat, his shoulders and the guard of his sword; and a red rose over his heart, that a line runs down from as far as
 * his belt. What was a shirt under all that is red as well, wherever the plates leave off. His knee plates are worn hollow. There is a face in the helm.
 *
 * His sword has been broken, across the middle, more than once. What holds it together is what runs down it.
 * One unit is ALDRIC_U metres; +z is the way he faces, his weapon's hand is on +x.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const ALDRIC_U = 0.0405;
export const ALDRIC_BONES = { hip: 29.6, waist: 1.6, neck: [0, 15.2, 0.5], shoulder: [8.3, 12.1, -0.2], arm: 9.4, grip: 10, wrist: 10, leg: [3.8, 0, 0], thigh: 13.6, shin: 13.2, sole: 2.8 };
/** Where the rest of what moves hangs: from his chest, his hips, his head, his left hand. */
export const ALDRIC_AT = { pauldron: [8.5, 12.7, -0.2], tasset: [4.1, -2.4, 0.4], cape: [0, 12.8, -3.2], rose: [-3.5, 7.9, 5.9], visor: [0, 6.4, -0.2], plume: [0, 11.2, -2.6], cord: [0, 2.6, 0] };
const K = 2.15;
const FINE = 2.5;
const H = { hard: true };

/* ------------------------------------------------------------ what it is made of ------------------------------------------------------------ */

/** Silver that has been cleaned every day, but not of everything. */
const PLATE = [0x10121b, 0x232736, 0x434a60, 0x6a7390, 0x9aa4bd, 0xdce2ee];
/** The red of the house as it is after so long: the game's light makes a deep one of a black one, and a pink one of a red one. */
const OX = [0x180206, 0x30050d, 0x4a0913, 0x660d1b, 0x851426, 0xad2636];
/** What he has been losing. It is wet. */
const WET = [0x140003, 0x2a0106, 0x44020a, 0x62040e, 0x860817, 0xb8222c];
const BRIAR = [0x0a0c08, 0x181d10, 0x2a3319, 0x434f27, 0x6a7540];
const PALE = [0x2c2832, 0x514954, 0x7c727c, 0xa79ba0, 0xcfc4c4, 0xeae0dc];
const HAIR = [0x3a3840, 0x66646e, 0x96949e, 0xc4c2ca, 0xecebf0];
const LEAF = [0x141c10, 0x26341a, 0x3f5228, 0x5f7a3a];
const lights = (list) => list.map((c) => c | GLOW);
const EYES = lights([0xfff0dc, 0xff9a70, 0xe81c28, 0x800610]);
/** It has a light in it, where it runs: along his sword, and from his eyes. */
const RUNS = lights([0x5a0410, 0x9a0c1c, 0xe02430, 0xff8a78]);

const tin = (q, more = 0) => steel(PLATE, q, more);
/** Where it is turned over, and rubbed. */
const bright = (q, more = 0) => metal(PLATE, q, 0.2 + more);
const ox = (q, more = 0) => cloth(OX, q, more, { base: 0.5, top: 0.26, front: 0.06, fold: 0.4, mottle: 0.07 });
const wet = (q, more = 0) => { const l = q.nx * 0.28 + q.ny * 0.72 + q.nz * 0.5; return toneAt(WET, lit(q, more + max(0, l - 0.6) * 0.9, { base: 0.44, top: 0.24, front: 0.08, fold: 0.3, mottle: 0.1 })); };
const bark = (q, more = 0) => toneAt(BRIAR, lit(q, more, { base: 0.46, top: 0.32, front: 0.08, fold: 0.3, mottle: 0.16, size: 1 }));
/** The flutes of it, `u` across them: a dark line, and a ridge that has the light. */
const fluted = (q, u, step, more = 0) => { const w = wave(u, step); return w < 0.24 ? PLATE[1] : tin(q, more + (w > 0.7 ? 0.14 : 0)); };
/** Down from the top of a plate it runs, and dries: `u` across, in streaks; `down` how far below where it comes from; `long` as far as it gets. */
const bled = (u, down, long, seed) => {
  const i = floor(u);
  // From here and there, not from everywhere.
  const far = long * 1.5 * clamp01((vnoise(i * 3.7, seed * 1.9, 0, 77) - 0.5) / 0.34);
  return down < far && abs(u - i - 0.5) < 0.36 - 0.16 * clamp01(down / max(far, 0.01)) + 0.12 * clamp01(1 - (far - down) / 0.9);
};
/** A plate with its rim turned over, and a dark line inside that. */
const rimmed = (q, face, w = 0.55) => { const e = q.shape.edge ? q.shape.edge(q.x, q.y, q.z) : 9; return q.shape.deep?.(q.x, q.y, q.z) > 1 ? PLATE[0] : e < w ? bright(q) : e < w + 0.4 ? PLATE[0] : face; };

/* ------------------------------ roses, and what they grow on ------------------------------ */

/** A rose `r` across the middle of it at `c`, that looks along `axis`; `way` which way along that. */
const bloom = (tag, c, r, axis = 'z', way = 1) => {
  const at = (x, y, z) => { const [a, b, w] = [x - c[0], y - c[1], z - c[2]]; return axis === 'x' ? [-w * way, b, a * way] : [a, b, w * way]; };
  return {
    tag, hard: true, bloom: (x, y, z) => { const [u, v] = at(x, y, z); return [u / r, v / r]; },
    d: (x, y, z) => { const [u, v, w] = at(x, y, z); const rho = hypot(u, v); const a = atan2(u, v); const out = r * (0.92 + 0.12 * abs(cos(a * 2.5))); return max((hypot(rho / out, w / (0.6 * r)) - 1) * 0.6 * r, -w - 0.3 * r, 0.16 * r - hypot(rho - 0.52 * r, (w - 0.62 * r) * 0.9), 0.1 * r - hypot(rho - 0.2 * r, (w - 0.66 * r) * 0.9)); },
  };
};
const blooms = (...a) => { const s = bloom(...a); return { ...pair(s), bloom: (x, y, z) => s.bloom(abs(x), y, z) }; };
/** Its petals: five, and four within those, and what is not open yet. */
const petals = (q, ramp, more = 0) => {
  const [u, v] = q.shape.bloom(q.x, q.y, q.z);
  return petalled(q, u, v, ramp, more);
};
function petalled(q, u, v, ramp, more = 0) {
  const rho = hypot(u, v);
  const ring = rho > 0.56 ? 0 : rho > 0.24 ? 1 : 2;
  const a = atan2(u, v) + ring * 0.7;
  const lobe = abs(cos(a * (ring === 0 ? 2.5 : ring === 1 ? 2 : 1.5)));
  const within = ring === 0 ? (rho - 0.56) / 0.44 : ring === 1 ? (rho - 0.24) / 0.32 : rho / 0.24;
  // Dark where one goes in under the next.
  const under = min(1, lobe / 0.3) * min(1, within / 0.3);
  return toneAt(ramp, lit(q, more + 0.2 * within - 0.06 * ring - 0.42 * (1 - under), { base: 0.46, top: 0.2, front: 0.1, fold: 0.2, mottle: 0.04 }));
}
/** A stem through `pts`, `r` thick, with a thorn to every `step` of it. */
const briar = (tag, pts, r, step, { long = 2.4, out = null, seed = 0 } = {}) => {
  const stem = path(tag, pts, r, r * 0.86, H);
  const list = [stem];
  let left = step * 0.5;
  let n = seed;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const way = b.map((v, j) => v - a[j]);
    const len = hypot(...way);
    for (; left < len; left += step, n++) {
      const p = a.map((v, j) => v + (way[j] * left) / len);
      const from = out ? p.map((v, j) => v - out[j]) : [cos(n * 2.3), sin(n * 2.3), 0.3];
      const f = hypot(...from) || 1;
      const lie = n % 2 ? 0.6 : -0.3;
      list.push(horn(`${tag}thorn`, p, from.map((v, j) => v / f + (way[j] / len) * lie), long * (n % 3 ? 1 : 0.7), r * 0.95));
    }
    left -= len;
  }
  return list;
};
const ring = (n, f) => Array.from({ length: n + 1 }, (_, i) => f((i / n) * 2 * PI));

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const TRUNK = loft('cloth', 'y', [[-2.8, 0, 0, 5.1, 3.9, 3.8], [0, 0, 0.1, 4.6, 3.8, 3.5], [3, 0, 0.3, 5.5, 4.8, 3.9], [6.5, 0, 0.4, 7, 5.8, 4.5], [9.5, 0, 0.1, 7.6, 5.6, 4.7], [11.8, 0, -0.2, 7, 4.3, 4.4], [13.4, 0, -0.3, 4.9, 3.2, 3.6], [14.8, 0, -0.2, 2.7, 2.4, 2.6]]);
const BREAST = keeled(TRUNK, 0.8, 2);
/** The flutes of it stand up from his belt like the ribs of a fan. */
const fan = (x, y) => atan2(abs(x), y + 7.5);
const THROAT = loft('collar', 'y', [[11, 0, 0, 6.4, 5, 5], [13.4, 0, 0.3, 4.8, 4.7, 4.4], [17, 0, 0.5, 4.6, 5, 4.6]]);
const COLLAR = lapped(THROAT, 1.8, 0.3, { from: 12 });
const brim = (x, z) => 15.2 + 0.9 * (1 - cos(atan2(x, z)));
/** The line from his heart to his belt. */
const line = (y) => -3.4 + 1.5 * clamp01((7 - y) / 8) + 0.35 * sin(y * 1.1);
const chest = () => ({
  K: 2.05, box: [-9.4, 9.4, -3.8, 17.8, -8.2, 10], blend: 0.8, core: OX[0],
  shapes: [
    TRUNK,
    // A plate over his belly that goes up to a point over the one that is over his breast.
    solid('breast', BREAST, 0.9, (x, y, z) => max(y - 12.8 + max(0, 3.2 - abs(x)) * 0.4, 2 - abs(x) * 0.1 - y, abs(x) - 7.4 + 0.1 * abs(y - 8))),
    solid('plack', BREAST, 1.5, (x, y, z) => max(y - (z > 0 ? 7.8 : 5.4) + 1.25 * abs(x) ** 0.8, -1.8 - y)),
    { tag: 'collar', hard: true, lame: COLLAR.lame, d: (x, y, z) => max(abs(COLLAR.d(x, y, z)) - 0.42, y - brim(x, z), 11.6 - y) },
    ...briar('vine', ring(14, (a) => [6.5 * sin(a), 12.7 + 0.5 * sin(a * 4) - 0.7 * cos(a), 0.2 + 5.9 * cos(a)]), 0.52, 3, { long: 2.2, out: [0, 11.4, 0] }),
    // What his cloak is held with.
    blooms('clasp', [5.7, 11.7, 4.3], 1.7),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'clasp') return petals(q, LINEN);
    if (tag === 'vine') return bark(q);
    if (tag === 'vinethorn') return q.shape.along(x, y, z) > 0.7 ? WET[4] : bark(q, 0.16);
    if (tag === 'collar') { const e = brim(x, z) - y; if (e < 0.6) return bright(q); if (THROAT.d(x, y, z) < -0.2) return PLATE[0]; if (z > 0 && bled(x * 0.8 + 20, brim(x, z) - y, 3.6, 3)) return wet(q); return q.shape.lame(x, y, z) < 0.2 ? PLATE[0] : tin(q, 0.02); }
    if (tag === 'cloth') return ox(q, 0.1 * sin(y * 3));
    if (z > 0 && abs(x - line(y)) < 0.62 - 0.03 * (7 - y) && y < 8) return wet(q, 0.06);
    if (y < 11.6 && bled(atan2(x, z) * 5 + 30, 12.4 - y, 3.4, tag === 'plack' ? 9 : 4) && abs(x) > 4.6) return wet(q);
    return rimmed(q, fluted(q, fan(x, y), 0.2, tag === 'plack' ? 0.04 : 0));
  },
});

/** The rose over his heart, from its own middle. White it was. */
const rose = (ramp) => () => ({
  K: 2.9, box: [-3.4, 3.4, -3.4, 3.4, -1.4, 2.6], blend: 0.1, core: WET[0],
  shapes: [bloom('rose', [0, 0, 0.3], 2.7), ...[0.5, 1.75, 3, 4.3, 5.5].map((a) => web('leaf', [2.1 * sin(a), 2.1 * cos(a), -0.2], [3.3 * sin(a), 3.3 * cos(a), 0], [2.1 * sin(a + 0.5), 2.1 * cos(a + 0.5), -0.2], [3.2 * sin(a + 0.12), 3.2 * cos(a + 0.12), 0], 0.3, { dip: 0 }))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'leaf' ? toneAt(LEAF, lit(q, 0.1)) : ramp ? petals(q, ramp) : roseRed(q)),
});
/** It is lit from within, a little. */
const roseRed = (q) => { const [u, v] = q.shape.bloom(q.x, q.y, q.z); const rho = hypot(u, v); const c = petalled(q, u, v, WET, 0.14); return c === WET[0] || c === WET[1] ? c : rho < 0.3 ? RUNS[2] : rho < 0.56 && q.nz > 0.5 ? RUNS[1] : c; };

const FAULD = loft('fauld', 'y', [[-7.4, 0, -0.2, 7.4, 5.6, 5.4], [-3, 0, 0, 6.7, 5.1, 4.9], [2.4, 0, 0, 5.3, 4.3, 4]]);
const LAMES = lapped(FAULD, 2.1, 0.5, { from: -0.4 });
const arch = (x) => -6.8 + 2.6 * clamp01(1 - abs(x) / 3.6);
const hips = () => ({
  K: 2.05, box: [-9, 9, -7.6, 2.8, -7.8, 8.4], blend: 0.6, core: OX[0],
  shapes: [
    loft('cloth', 'y', [[-6.8, 0, 0, 6.2, 3.7, 3.9], [-3, 0, 0, 6.1, 4, 4.2], [2, 0, 0, 5, 3.8, 3.6]]),
    { tag: 'fauld', hard: true, lame: LAMES.lame, d: (x, y, z) => max(LAMES.d(x, y, z) - 0.1, arch(x) - y, y - 2) },
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(FAULD.d(x, y, z) - 1.5) - 0.45, abs(y - 0.7) - 1) }, ...[-2.4, -1.6, -0.8, 0.8, 1.6, 2.4, PI].map((a) => ell('stud', [7.3 * sin(a), 0.7, 6.1 * cos(a)], [0.55, 0.55, 0.55], H)),
    bloom('buckle', [0, 0.7, 6.4], 1.6),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'buckle') return petals(q, PLATE, 0.14);
    if (tag === 'stud') return bright(q);
    if (tag === 'belt') return abs(y - 0.7) > 0.68 ? PLATE[2] : jet(q, 0.06);
    if (tag === 'cloth') return ox(q);
    if (y < arch(x) + 0.6) return bright(q);
    if (abs(x - line(-1.5)) < 0.5 && z > 0 && y > -5) return wet(q, 0.04);
    if (bled(atan2(x, z) * 4.6 + 30, -0.4 - y, 5, 11)) return wet(q);
    const v = q.shape.lame(x, y, z);
    return v < 0.2 ? PLATE[0] : tin(q, v > 0.7 ? 0.12 : 0);
  },
});

/** What is left of his surcoat, before him and behind: it was as long as this all the way. */
const SWAY = loft('cloth', 'y', [[-26, 0, -0.2, 10, 8, 8.4], [-12, 0, -0.1, 9, 7.2, 7.2], [-5, 0, 0, 8.2, 6.7, 6.4], [2, 0, 0, 6.8, 5.6, 5.2]]);
const side = (y) => 4.2 + 0.1 * max(0, -y);
const FOLDS = (x, y) => 0.4 * sin(x * 1.5 + 0.5 + y * 0.05) * clamp01(-y / 8);
/** Torn: a deep one here, a thread there. */
const tatter = (x, seed) => 3.4 * abs(wave(x * 0.31 + seed, 1) - 0.5) + 2.4 * vnoise(x * 0.9, seed, 0, 5) + 3.6 * clamp01(1 - abs(x - 1.9 + seed) / 0.7);
const flap = (s, long, seed) => () => {
  const hem = (x) => -long + tatter(x, seed);
  return {
    K, box: [-7.2, 7.2, -long - 0.6, 1.4, s > 0 ? 1.4 : -10.4, s > 0 ? 9.8 : -1.4], blend: 0.2, core: OX[0],
    shapes: [{ tag: 'cloth', hard: true, d: (x, y, z) => max(abs(SWAY.d(x, y, z) - FOLDS(x, y)) - 0.42, abs(x) - side(y) + 1.2 * vnoise(y * 0.5, seed, 1, 6), hem(x) - y, y - 0.8, 1.4 - z * s, 1 - hypot((x + 2 - seed) / 1.1, (y + 15 + seed) / 1.9)) }],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (SWAY.d(x, y, z) - FOLDS(x, y) < -0.16 && q.nz * s < 0) return OX[1];
      const e = y - hem(x);
      // It is wettest where it ends.
      if (e < 2.6 * vnoise(x * 1.4, seed, 3, 9) + 0.5) return wet(q);
      if (s > 0 && hypot(x, y + 10) < 2.7) return petalled(q, x / 2.7, (y + 10) / 2.7, LINEN, 0.1);
      if (s > 0 && abs(abs(x) - side(y) + 1.9) < 0.28) return PLATE[2];
      return ox(q, 0.2 * sin(x * 1.5 + 0.5) - 0.04);
    },
  };
};

/** Over his thigh, outside and before: three plates, to a point. (Carved for his right.) */
const WRAP = lapped(loft('tasset', 'y', [[-12, 0, 0.1, 4.5, 4.6, 4.2], [-5, 0, 0, 4.4, 4.5, 4.1], [0.4, 0, 0, 3.8, 3.9, 3.6]]), 3.4, 0.4, { from: -0.8 });
const wrapAt = (x, z) => atan2(x, z) - 0.72;
const tasset = () => ({
  K, box: [-3, 5.8, -12.6, 1, -3.6, 6], blend: 0.2, core: PLATE[0],
  shapes: [{ tag: 'tasset', hard: true, lame: WRAP.lame, d: (x, y, z) => { const a = wrapAt(x, z); return max(abs(WRAP.d(x, y, z)) - 0.42, (abs(a) - 0.94) * 3.4, -12 + 6.4 * abs(a) ** 1.4 - y, y - 0.4); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const a = wrapAt(x, z);
    if (WRAP.d(x, y, z) < -0.2) return PLATE[0];
    const v = q.shape.lame(x, y, z);
    if ((0.94 - abs(a)) * 4 < 0.6 || y + 12 - 6.4 * abs(a) ** 1.4 < 0.7) return bright(q);
    if (bled(a * 3.4 + 20, -0.4 - y, 7, 14)) return wet(q);
    return v < 0.14 ? PLATE[0] : fluted(q, a, 0.4, v > 0.8 ? 0.1 : 0);
  },
});

/** His cloak, from between his shoulders to his heels: a white rose on it, and three hundred years of the hem gone. */
export const CAPE = { long: 40.6, rose: [0, -15.5, 6.4] };
const half = (y) => 8 + 0.2 * max(0, -y);
const falls = (x, y) => { const d = max(0, -y); const w = x / half(y); return -1.7 - 0.125 * d + w * w * (5 - 0.03 * d) + (0.24 + 0.026 * d) * sin(x * 0.92 + 0.6 + d * 0.025); };
const torn = (x) => -CAPE.long + 1.4 * tatter(x * 0.62 + 1.2, 0.7) + 5 * clamp01(1 - abs(x + 8.6) / 1) + 3.4 * clamp01(1 - abs(x - 10.4) / 1.4);
const HOLES = [[6.4, -30, 1.5, 2.6], [-5.6, -33.5, 1.2, 1.9], [-10.4, -23, 0.9, 1.7], [10.6, -19, 0.8, 1.3]];
const cape = () => ({
  K: 1.8, box: [-17.4, 17.4, -CAPE.long - 0.6, 2, -9.4, 6.4], blend: 0.3, core: OX[0],
  shapes: [{ tag: 'cape', hard: true, d: (x, y, z) => { let d = max(abs(z - falls(x, y)) - 0.52, (abs(x) - half(y) + 1.1 * vnoise(y * 0.36, x > 0 ? 2 : 5, 0, 8)) * 0.8, y - 1.2 + (x / 7.4) ** 2 * 1.4, torn(x) - y); for (const [a, b, r, l] of HOLES) d = max(d, (1 - hypot((x - a) / r, (y - b) / l)) * r); return d; } }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y } = q;
    const out = q.nz < 0.1;
    const e = y - torn(x);
    if (e < 2.4 * vnoise(x * 0.9, 1, 3, 9) + 0.8) return wet(q, -0.04);
    if (!out) return toneAt(OX, lit(q, -0.16, { base: 0.36, mottle: 0.08 }));
    const [a, b, r] = CAPE.rose;
    const [u, v] = [(x - a) / r, (y - b) / r];
    const rho = hypot(u, v);
    if (rho < 0.92 + 0.12 * abs(cos(atan2(u, v) * 2.5))) return petalled(q, u, v, LINEN, 0.08);
    if (rho < 1.34 && abs(cos((atan2(u, v) + PI / 5) * 2.5)) > 0.9) return LEAF[2];
    return ox(q, 0.2 * sin(x * 0.92 + 0.6 - y * 0.025) * clamp01(0.4 - y / 20) - 0.02);
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const BOWL = worked(ell('helm', [0, 6.9, -0.6], [4.15, 5, 5]), (x) => 0.75 * max(0, 1 - abs(x) / 1.1));
const NAPE = lapped(loft('nape', 'y', [[-3.4, 0, -1.8, 5.8, 4.4, 7], [1, 0, -1, 4.8, 4.2, 5.4], [5, 0, -0.6, 4.2, 4, 4.8]]), 2, 0.42, { from: -3.2 });
const BEVOR = keeled(loft('bevor', 'y', [[-3, 0, 0.6, 3.7, 3.8, 3], [-0.4, 0, 0.6, 4.3, 4.8, 3.6], [3, 0, 0.6, 4.2, 4.8, 3.8]]), 0.8, 2);
const brow = (x) => 7.2 - 0.12 * abs(x);
export const EYE = [1.7, 5, 2.55];
const head = () => ({
  K: 2.4, box: [-6.6, 6.6, -4.6, 14.4, -10, 7.6], blend: 0.4, core: PLATE[0],
  shapes: [
    solid('helm', BOWL, 0, (x, y, z) => (z > 0 ? brow(x) : 2.6) - y),
    { tag: 'nape', hard: true, lame: NAPE.lame, d: (x, y, z) => max(abs(NAPE.d(x, y, z)) - 0.4, (1.2 - abs(atan2(x, z + 0.8))) * 4, y - 4.6, -3.2 + 0.5 * abs(x) * (z < 0 ? 0.3 : 0) - y) },
    // What stands up along the top of it; and what his plume is in.
    { tag: 'comb', hard: true, d: (x, y, z) => { const r = hypot(y - 6.2, z + 0.6); return max(abs(x) - 0.46, r - 6.6 - 0.5 * clamp01((1 - z) / 4), 5 - r, 8 - y, z - 3.4); } }, hoop('cup', ALDRIC_AT.plume, 1.3, 0.55, 'y', H), ...[-1, 0, 1].map((i) => horn('cup', [i * 1.2, 11.4, -2.6 - 0.5 * abs(i)], [i * 0.4, 1, -0.2], 1.6, 0.5)),
    blooms('pin', [4.7, 6.4, -0.2], 1.7, 'x', 1),
    { tag: 'bevor', hard: true, d: (x, y, z) => max(abs(BEVOR.d(x, y, z)) - 0.4, -0.4 - z, y - 2.3 - 0.12 * abs(x), -2.6 - y) },
    // He was forty. He has not been allowed to be anything else.
    ell('face', [0, 5.2, -0.4], [2.9, 3.7, 3.4]), ell('face', [0, 3.2, 0.4], [2.25, 2.6, 2.6]), path('face', [[-2, 6.2, 2], [0, 6.3, 2.9], [2, 6.2, 2]], 0.5, 0.5), pair(ell('face', [1.75, 3.9, 2], [0.75, 0.6, 0.8])),
    path('nose', [[0, 5.8, 2.9], [0, 4.6, 3.8], [0, 3.9, 4]], 0.4, 0.5), ell('nose', [0, 3.7, 3.6], [0.66, 0.36, 0.5], H),
    pair(ell('eye', EYE, [0.95, 0.8, 0.7], H)), path('face', [[0, -4.4, -0.6], [0, 2, -0.6]], 2, 1.9),
    pair(path('hair', [[0.2, 3.2, 3.4], [1.3, 2.9, 3], [1.9, 1.9, 2.6]], 0.5, 0.24, H)), path('hair', [[0, 2.2, 2.7], [0, 0.6, 3.1], [0, -0.8, 3]], 1.05, 0.3, H), pair(path('hair', [[1.1, 6.5, 2.7], [2.3, 6.2, 2.2]], 0.34, 0.24, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    switch (tag) {
      case 'eye': { const r = hypot(abs(x) - EYE[0], (y - EYE[1]) * 1.05); return r < 0.24 ? 0x30020a : EYES[r < 0.55 ? 0 : r < 0.72 ? 1 : 2]; }
      case 'hair': return toneAt(HAIR, lit(q, wave(x * 1.6 + y * 0.3, 1) < 0.3 ? -0.14 : 0.04, { base: 0.5, top: 0.24, front: 0.1 }));
      case 'pin': return petals(q, PLATE, 0.16);
      case 'cup': return bright(q);
      case 'comb': return hypot(y - 6.2, z + 0.6) > 6.4 ? bright(q, 0.06) : tin(q, 0.08);
      case 'nape': return NAPE.d(x, y, z) < -0.16 ? PLATE[0] : y < -2 ? bright(q) : q.shape.lame(x, y, z) < 0.24 ? PLATE[0] : fluted(q, atan2(x, -z), 0.26, 0.04);
      case 'bevor': { if (BEVOR.d(x, y, z) < -0.16) return PLATE[0]; const e = 2.3 + 0.12 * abs(x) - y; return e < 0.55 ? bright(q) : weeps(x, y - 6.4) ? wet(q) : tin(q); }
      case 'helm': return q.shape.edge(x, y, z) < 0.6 ? bright(q) : fluted(q, atan2(x, y - 3), 0.4, 0.03);
      default: {
        if (z > 1 && y < 2.9 && y > 2.2 && abs(x) < 1.3) return 0x3a1218;
        const e = hypot((abs(x) - EYE[0]) / 1.3, (y - EYE[1] + 0.6) / 1);
        if (tag === 'face' && z > 0.6 && e < 1) return e < 0.72 ? 0x4a2432 : 0x74505a;
        if (tag === 'face' && z > 1 && weeps(x, y - 6.4)) return 0x7a1a24;
        return toneAt(PALE, lit(q, tag === 'nose' ? 0.1 : 0.02, { base: 0.6, top: 0.24, front: 0.14, fold: 0.4, mottle: 0.05 }));
      }
    }
  },
});
/** His eyelids: he has not shut them yet. */
const lids = () => ({
  K: 2.6, box: [-3, 3, -1.2, 1.2, -1, 1.2], blend: 0.1, core: PALE[1], shapes: [pair(ell('lid', [EYE[0], 0, 0], [1.1, 0.95, 0.86], H))],
  paint: (q) => (q.d > 0 ? 0 : q.y < -0.35 && q.y > -0.7 ? 0x3a2430 : toneAt(PALE, lit(q, -0.02, { base: 0.56, top: 0.22 }))),
});

/** The visor, from the pins it turns on: it is drawn out before him to a point, like a ship. */
const FACE = loft('visor', 'y', [[-5.6, 0, 0.8, 2.6, 3.6, 3], [-3.4, 0, 0.5, 4, 5.2, 3.6], [-1.2, 0, 0.1, 4.6, 5.2, 4.2], [2, 0, -0.3, 4.6, 5, 4.4]]);
const PROW = loft('prow', 'z', [[2, 0, -2.4, 4, 2.6, 2.6], [5.4, 0, -2.6, 2.7, 1.9, 2.1], [8.6, 0, -3, 1.2, 1, 1.2], [10.4, 0, -3.3, 0.3, 0.3, 0.3]]);
const SNOUT = { d: (x, y, z) => { const [a, b] = [FACE.d(x, y, z), z > 1 ? PROW.d(x, y, z) : 9]; const h = max(0, 1.6 - abs(a - b)) / 1.6; return min(a, b) - h * h * 0.4 - 0.5 * max(0, 1 - abs(x) / 1.1) * (z > 0 ? 1 : 0); } };
/** Where he looks out: lower at the ends of it. Below zero in it. */
const slit = (x, y) => max(abs(y + 1 + 0.2 * abs(x)) - 0.62, abs(abs(x) - 2.4) - 1.7);
/** And what comes from there. */
const tear = (x, y) => abs(abs(x) - 3.05 + 0.13 * (-1.3 - y) - 0.16 * sin(y * 1.7));
const weeps = (x, y) => y < -1.2 && tear(x, y) < 0.5;
const breaths = (x, y) => max(hypot(((abs(x) - 0.4) % 1.2) - 0.6, (y + 4 - 0.3 * abs(x)) * 0.7) - 0.36, abs(x) - 2.8, 0.4 - abs(x), x);
const visor = () => ({
  K: 2.7, box: [-5.8, 5.8, -6.4, 2.8, -1.8, 11.4], blend: 0.2, core: PLATE[0],
  shapes: [
    { tag: 'visor', hard: true, d: (x, y, z) => max(abs(SNOUT.d(x, y, z) - 0.3) - 0.42, -0.9 - z - 0.2 * y, y - 1.8 + 0.03 * z * z, -5.5 + abs(x) * 0.6 - y, -slit(x, y) * (z > 0 ? 1 : -9), -breaths(x, y) * (z > 0 ? 1 : -9)) },
    pair(path('brow', [[0.3, 0.5, 6.4], [1.9, 0.2, 5.8], [3.8, -0.35, 4], [4.8, -0.6, 1.8]], 0.42, 0.36, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'brow') return bright(q, 0.04);
    if (SNOUT.d(x, y, z) < 0.12) return PLATE[0];
    if (z > 1 && weeps(x, y)) return q.nz > 0.1 || abs(q.nx) > 0.3 ? RUNS[tear(x, y) < 0.24 ? 2 : 1] : wet(q);
    if (y + 5.5 - abs(x) * 0.6 < 0.6 || z < -0.4 - 0.2 * y) return bright(q);
    if (breaths(x, y) < 0.16 && z > 0) return PLATE[0];
    if (z > 7.4) return bright(q, 0.04);
    return z > 3.4 && y < -1.6 ? fluted(q, atan2(x, y + 9), 0.2, 0.05) : tin(q, slit(x, y) < 0.5 && z > 0 ? 0.16 : 0.05);
  },
});
/** Up, over, and down as far as his shoulders. */
const plume = () => ({
  K: 2, box: [-6, 6, -20, 9.6, -13.4, 2.6], blend: 0.5, core: OX[0],
  shapes: [[0, 1, 1], [-1.6, 0.9, 0.84], [1.6, 0.92, 0.8], [-0.7, 0.72, 0.6], [0.8, 0.68, 0.56], [-2.6, 0.7, 0.5], [2.6, 0.72, 0.54]].map(([x, up, down], i) => path('plume', [[x * 0.1, -0.4, 0], [x * 0.4, 5 * up, -0.2], [x * 0.9, 7.6 * up, -3], [x * 1.3, 5 * up, -6.6 * up], [x * 1.6, -2.6 * down, -9 * up], [x * 1.6, -11 * down, -10 * up], [x * 1.3, -17.6 * down, -9 * up]], i ? 1.05 : 1.4, i ? 0.72 : 0.6, H)),
  paint(q) {
    if (q.d > 0) return 0;
    const t = q.shape.along(q.x, q.y, q.z);
    if (t > 0.86 && vnoise(q.x * 1.3, q.y * 0.8, q.z, 4) > 0.4) return wet(q);
    return ox(q, 0.12 - (wave(t * 17 + abs(q.x) * 0.3, 1) < 0.24 ? 0.24 : 0) + 0.08 * t);
  },
});

/* ------------------------------------------------------------ his arms and legs ------------------------------------------------------------ */

/** A shell, fluted from the top of it out, that stands up beside his neck, with a briar about the edge. (Carved for his right.) */
const CAP = ell('cap', [0.9, -1, 0], [5.1, 5.6, 5.9]);
const round = (x, z) => atan2(z, x - 0.4);
const low = (x, z) => -5.6 + 2.6 * clamp01((2 - x) / 5) - 0.5 * cos(round(x, z) * 2);
const pauldron = () => ({
  K: 2.1, box: [-6, 9.6, -8.4, 9, -8.2, 8.2], blend: 0.2, core: PLATE[0],
  shapes: [
    { tag: 'cap', hard: true, d: (x, y, z) => max(abs(CAP.d(x, y, z) - 0.3 - 0.16 * wave(round(x, z), PI / 6)) - 0.46, low(x, z) - y, -4.4 - x) },
    { tag: 'under', hard: true, d: (x, y, z) => max(abs(CAP.d(x, y, z) + 0.3) - 0.36, low(x, z) - 1.9 - y, y + 2, -2.6 - x) },
    { tag: 'haute', hard: true, d: (x, y, z) => max(abs(x + 3.1 + 0.05 * z * z - 0.12 * max(0, y - 3)) - 0.42, hypot(z / 4.4, (y - 3) / 4.6) * 4.4 - 4.4, 2.6 - y) },
    ...briar('vine', Array.from({ length: 11 }, (_, i) => { const a = -1.9 + (i / 10) * 3.8; const [x, z] = [0.9 + 5.7 * cos(a), 6.5 * sin(a)]; return [x, low(x, z) + 0.5 + 0.4 * sin(i * 2.1), z]; }), 0.5, 3.1, { long: 2.4, out: [0.9, 0.4, 0] }),
    ell('boss', [1.2, 4.9, 0], [1.5, 0.7, 1.5], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'vine') return bark(q);
    if (tag === 'vinethorn') return q.shape.along(x, y, z) > 0.7 ? WET[4] : bark(q, 0.16);
    if (tag === 'boss') return bright(q);
    if (tag === 'haute') return 1 - hypot(z / 4.4, (y - 3) / 4.6) < 0.14 ? bright(q) : tin(q, 0.04);
    if (tag === 'under') return y < low(x, z) - 1.3 ? bright(q) : tin(q, -0.1);
    if (CAP.d(x, y, z) < 0) return PLATE[0];
    if (bled(round(x, z) * 4 + 30, 2.6 - y, 7.4, 21) && y < 2.6) return wet(q);
    return x < -3.6 ? bright(q) : fluted(q, round(x, z), PI / 6, 0.03);
  },
});
const SLEEVE = loft('sleeve', 'y', [[-9.8, 0, 0, 2.3, 2.4, 2.4], [-5, 0, 0, 2.6, 2.7, 2.6], [0, 0, 0, 2.9, 3, 3], [2.4, 0, 0, 2.1, 2.2, 2.2]]);
const arm = (s) => () => ({
  K, box: [-4.2, 4.2, -10, 2.8, -4.2, 4.2], blend: 0.4, core: OX[0],
  shapes: [rucked(SLEEVE, -8.6, 2, 0.24), solid('plate', SLEEVE, 0.62, (x, y, z) => max(y + 0.4, -7.6 - y - 0.4 * max(0, z), -1.5 - x * s))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sleeve' ? ox(q, -0.06) : bled(atan2(q.x, q.z) * 3 + 20, -0.6 - q.y, 4.4, 30 + s) ? wet(q) : rimmed(q, fluted(q, atan2(q.x, q.z), PI / 5))),
});
const VAM = loft('plate', 'y', [[-9.4, 0, 0, 2.2, 2.3, 2.3], [-7.6, 0, 0, 2.2, 2.3, 2.3], [-4, 0, 0, 2.8, 2.9, 2.9], [-1, 0, 0, 2.6, 2.7, 2.7]]);
const fore = (s) => () => ({
  K, box: [-5.4, 5.4, -10, 4.4, -7.4, 4.4], blend: 0.3, core: OX[0],
  shapes: [
    solid('plate', VAM, 0, (x, y) => max(-9.2 - y, y + 2.2)), ell('sleeve', [0, 0, 0], [2.7, 2.9, 2.9], H),
    // Over his elbow: a shell to the outside, and the point of it behind.
    { tag: 'fan', hard: true, d: (x, y, z) => max(hypot(y / 3.7, (z + 0.6) / (z < -0.6 ? 5 : 3.8)) - 1 + 0.08 * wave(atan2(y, z + 0.6), PI / 5), abs(x * s - 3 - 0.1 * hypot(y, z)) - 0.42) * 1.6 },
    { tag: 'cup', hard: true, d: (x, y, z) => max(ell('', [0, 0, -0.4], [3.2, 3.1, 3.3]).d(x, y, z), z + 0.6) }, horn('spur', [0, 0.2, -3.2], [0, 0.1, -1], 3.4, 0.9),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'spur') return bright(q);
    if (tag === 'cup') return tin(q, 0.08);
    if (tag === 'fan') { const r = hypot(y / 3.7, (z + 0.6) / (z < -0.6 ? 5 : 3.8)); return r > 0.8 ? bright(q) : wave(atan2(y, z + 0.6), PI / 5) < 0.3 ? PLATE[1] : tin(q, 0.1); }
    if (tag === 'sleeve') return wet(q, -0.06);
    if (bled(atan2(x, z) * 2.8 + 20, -2 - y, 6.4, 34 + s)) return wet(q);
    return rimmed(q, fluted(q, atan2(x, z), PI / 5), 0.6);
  },
});
const hand = (s) => () => ({
  K: FINE, box: [-3.2, 3.2, -3.2, 5, -3.6, 3.6], blend: 0.3, core: PLATE[0],
  shapes: [...gauntlet(s, 1.28), ...[-1.35, -0.45, 0.45, 1.3].map((z) => ell('knuckle', [s * 1.6, -0.86, z], [0.5, 0.6, 0.44], H))],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'knuckle') return bright(q, 0.06);
    if (q.tag === 'cuff') return q.y > 3.1 ? bright(q) : fluted(q, atan2(q.x, q.z), PI / 4, 0.04);
    return q.tag === 'finger' ? (wave(q.y + abs(q.x) * 0.6, 0.95) < 0.22 ? WET[2] : tin(q, 0.1)) : tin(q, 0.04);
  },
});
/** The cord he prays by: a bead to each hunter, from his left wrist. It goes round again. */
export const CORD = { long: 9.4, beads: 15 };
const cord = () => {
  const at = (i) => { const a = (i / CORD.beads) * 2 * PI; return [0.4 * sin(a * 2), -3.9 + 3.6 * cos(a), 1.9 * sin(a) * (1 - 0.24 * cos(a))]; };
  return {
    K: 2.4, box: [-2.9, 2.9, -CORD.long - 3, 1.6, -3, 3], blend: 0.1, core: JETS[0],
    shapes: [
      hoop('cord', [0, 0.4, 0], 2.35, 0.34, 'y', H), path('cord', ring(16, (a) => at((a / 2 / PI) * CORD.beads)), 0.2, 0.2, H), ...Array.from({ length: CORD.beads }, (_, i) => ell(i % 5 ? 'bead' : 'great', at(i + 0.5), i % 5 ? [0.52, 0.52, 0.52] : [0.72, 0.72, 0.72], H)),
      bloom('rose', [0.2, -8.5, 0], 1.1, 'x', 1), path('tassel', [[0, -9.4, 0], [0, -12, 0]], 0.4, 0.62, H),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'great' ? bright(q) : q.tag === 'rose' ? petals(q, LINEN) : q.tag === 'tassel' ? (wave(atan2(q.x, q.z), PI / 3) < 0.3 ? OX[1] : ox(q, 0.1)) : q.tag === 'bead' ? toneAt(BEAD, lit(q, 0.1, { base: 0.4, top: 0.5 })) : OX[2]),
  };
};
const JETS = [0x07060b];
const BEAD = [0x120608, 0x2c0e12, 0x52181e, 0x86303a, 0xd89a90];

const thigh = (s) => () => {
  const LEG = loft('hose', 'y', [[-14, 0, 0, 2.5, 2.7, 2.6], [-9, 0, 0.1, 3, 3.2, 3], [-4, s * 0.1, 0.1, 3.6, 3.7, 3.5], [1.6, 0, 0, 3.2, 3.2, 3.6]]);
  return {
    K, box: [-5, 5, -14.6, 2.2, -4.8, 5.2], blend: 0.4, core: OX[0],
    shapes: [LEG, solid('plate', LEG, 0.66, (x, y, z) => max(y + 1.4 - 0.4 * x * s, -12.4 - y + 0.12 * x * x, -1.4 - z))],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'hose' ? ox(q, -0.08) : bled(atan2(q.x, q.z) * 3.4 + 20, -4 - q.y, 7, 40 + s) ? wet(q) : rimmed(q, fluted(q, atan2(q.x, q.z), PI / 6))),
  };
};
/** He has been on them so long that there is a dish in each. */
const DISH = ell('', [0, 0.1, 5.4], [2.3, 2.5, 2.2]);
const shin = (s) => () => {
  const LEG = keeled(loft('plate', 'y', [[-13.4, 0, 0, 2, 2.1, 2.3], [-10, 0, 0, 2.2, 2.2, 2.5], [-5, 0, -0.2, 2.9, 2.8, 3.5], [-0.6, 0, 0, 2.7, 2.9, 2.8]]), 0.6, 1.2);
  const CUP = less(ell('cup', [0, 0.2, 0.7], [3.6, 4.2, 4.1], H), DISH);
  return {
    K, box: [-5.4, 5.4, -14, 5.2, -5, 6.4], blend: 0.3, core: OX[0],
    shapes: [
      solid('plate', LEG, 0, (x, y) => max(y + 2.4, -13 - y)), ell('hose', [0, 0, 0], [2.8, 3.2, 2.9], H),
      { ...CUP, tag: 'cup', d: (x, y, z) => max(CUP.d(x, y, z), 0.5 - z) },
      { tag: 'fan', hard: true, d: (x, y, z) => max(hypot((y - 0.2) / 3.4, (z + 0.1) / (z < 0 ? 4.4 : 3.4)) - 1 + 0.08 * wave(atan2(y, z), PI / 5), abs(x * s - 3.5) - 0.42) * 1.6 },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'fan') return hypot((y - 0.2) / 3.4, (z + 0.1) / (z < 0 ? 4.4 : 3.4)) > 0.78 ? bright(q) : tin(q, 0.1);
      if (tag === 'hose') return wet(q, -0.06);
      if (tag === 'cup') { const e = DISH.d(x, y, z); return e < 0.3 ? PLATE[z > 3.3 ? 4 : 3] : e < 0.8 ? bright(q, 0.1) : z < 1.1 ? bright(q) : tin(q, 0.04); }
      // Red as far up as it goes when one stands in it.
      if (y < -10.8 + 1.6 * vnoise(atan2(x, z) * 3, s, 0, 8)) return wet(q);
      if (bled(atan2(x, z) * 3 + 20, -3 - y, 10, 44 + s)) return wet(q);
      return rimmed(q, abs(x) < 0.4 && z > 0 ? bright(q) : fluted(q, atan2(x, z), PI / 5), 0.6);
    },
  };
};
const foot = (s) => () => {
  const SHOE = loft('shoe', 'z', [[-2.4, 0, -0.9, 1.5, 1.4, 1.5], [-0.6, 0, -0.6, 2.2, 2, 1.9], [2.6, s * 0.1, -1, 2.4, 1.6, 1.6], [6, s * 0.2, -1.5, 1.9, 1, 1.1], [11.6, s * 0.1, -1.9, 0.4, 0.45, 0.6]]);
  const LAP = lapped(SHOE, 1.5, 0.3, { axis: 'z', from: 11 });
  const star = (y, z) => { const a = atan2(y - 0.3, z + 5.2); return hypot(y - 0.3, z + 5.2) - 0.7 - 1 * wave(a, PI / 3) ** 2; };
  return {
    K, box: [-3.2, 3.2, -2.9, 2.8, -7.2, 12.4], blend: 0.4, core: PLATE[0],
    shapes: [
      { ...LAP, tag: 'shoe', d: (x, y, z) => max(z > 1.4 ? LAP.d(x, y, z) : SHOE.d(x, y, z), -2.8 - y) }, path('ankle', [[0, 2.4, 0], [0, 0.2, 0]], 1.8, 2),
      pair(path('spur', [[2.2, 0.6, 0.6], [1.7, 0.4, -2], [0.2, 0.3, -3.6]], 0.42, 0.36, H)), path('spur', [[0, 0.3, -3.4], [0, 0.3, -5.2]], 0.42, 0.3, H), { tag: 'spur', hard: true, d: (x, y, z) => max(star(y, z), abs(x) - 0.3) },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'spur') return bright(q, 0.06);
      if (q.y < -2.35) return PLATE[0];
      if (q.tag === 'ankle' || q.y > -0.4 + 1.2 * vnoise(q.x, q.z * 0.8, s, 6) - 0.1 * q.z) return wet(q);
      if (q.z > 9.4) return bright(q, 0.06);
      return q.z > 1.4 && q.shape.lame(q.x, q.y, q.z) < 0.24 ? WET[2] : tin(q, 0.06);
    },
  };
};

/* ------------------------------------------------------------ the Weeping Oath ------------------------------------------------------------ */

/**
 * His sword, from the middle of where his right hand has it up; its edges are ahead and behind. `left`: where his other hand is; `pommel`, `guard`, `point`: how far along; `breaks`: where it does; `half`: how
 * broad it is there, to a side.
 */
export const SWORD = { left: -6.2, pommel: -11, guard: 3.6, point: 48, breaks: 23, half: 2.1 };
const broad = (y) => 2.75 - 0.9 * clamp01((y - 5) / 34) + 0.5 * clamp01((8.4 - y) / 3.6);
const tapers = (y) => min(broad(y), (SWORD.point - y) * 0.42);
/** Where it goes across it: three hundred years, and always the same place. */
const seam = (z) => SWORD.breaks + 1.5 * sin(z * 1.5 + 0.5) + 0.8 * wave(z, 1.1) - 0.4;
const steelOf = (s) => ({ tag: 'blade', hard: true, d: (x, y, z) => { const e = tapers(y) - abs(z); const c = abs(z); return max(-e, abs(x) - min(0.78, 0.22 + max(0, e) * 0.34) + (c < 0.62 && y < 40 ? 0.26 * (1 - c / 0.62) : 0), 3.4 - y, s * (y - seam(z)) + 0.12); } });
const bladed = (q) => {
  const { y, z } = q;
  const e = tapers(y) - abs(z);
  // It never dries in there.
  if (abs(z) < 0.46 && y < 40) return RUNS[abs(z) < 0.23 ? 2 : 1];
  if (abs(y - seam(z)) < 0.42) return RUNS[3];
  if (abs(y - seam(z)) < 0.86) return RUNS[1];
  if (e < 0.45) return PLATE[5];
  return e < 0.9 ? PLATE[3] : tin(q, 0.24);
};
const sword = () => ({
  K: 2.4, box: [-3.4, 3.4, -13, 26, -10.4, 10.4], blend: 0.15, core: PLATE[0],
  shapes: [
    { tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z * 0.9) - 0.95 - 0.1 * wave(y + atan2(x, z) / (2 * PI) * 1.4, 1.4) - 0.14 * cos((y + 3) * 0.42), abs(y + 3) - 6.2) }, ...[-9, -3.1, 2.7].map((y) => hoop('ring', [0, y, 0], 0.95, 0.36, 'y', H)),
    blooms('pommel', [0.4, SWORD.pommel, 0], 1.9, 'x', 1),
    // A cross of iron, with a briar grown round it; and where that ends it flowers.
    path('guard', [[0, 4.2, -8], [0, 3.4, -4], [0, 3.4, 4], [0, 4.2, 8]], 0.72, 0.72, H), slab('guard', [0, 4, 0], [1, 1.2, 2.2], 0.4),
    ...[-1, 1].flatMap((s) => briar('vine', Array.from({ length: 9 }, (_, i) => { const t = i / 8; const a = t * 8.6 + (s > 0 ? 0 : 2); return [1 * cos(a), 3.5 + 0.8 * t + 0.95 * sin(a), s * (1.2 + 7.2 * t)]; }), 0.36, 2.2, { long: 2, out: [0, 3.6, s * 3], seed: s > 0 ? 0 : 4 })),
    ...[-1, 1].map((s) => ell('bud', [0, 4.6, s * 8.6], [1.2, 1.35, 1.35], H)), blooms('rose', [0.9, 4, 0], 1.9, 'x', 1),
    steelOf(1),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    switch (tag) {
      case 'grip': return wave(y + (atan2(x, z) / (2 * PI)) * 1.4, 1.4) < 0.3 ? OX[0] : jet(q, 0.08);
      case 'ring': return bright(q);
      case 'pommel': return petals(q, PLATE, 0.16);
      case 'vine': return bark(q, 0.04);
      case 'vinethorn': return q.shape.along(x, y, z) > 0.7 ? WET[4] : bark(q, 0.16);
      case 'bud': case 'rose': return tag === 'rose' ? roseRed(q) : wave(atan2(x, y - 4.6), PI / 2.5) < 0.24 ? WET[1] : wet(q, 0.14);
      case 'blade': return bladed(q);
      default: return bright(q, 0.02);
    }
  },
});
/** The rest of it, from where it breaks. */
const point = () => ({
  K: 2.4, box: [-1.4, 1.4, -4, SWORD.point - SWORD.breaks + 0.6, -3.2, 3.2], blend: 0.1, core: PLATE[0], pivot: [0, 0, 0],
  shapes: [{ ...steelOf(-1), d: ((f) => (x, y, z) => f(x, y + SWORD.breaks, z))(steelOf(-1).d) }],
  paint: (q) => (q.d > 0 ? 0 : bladed({ ...q, y: q.y + SWORD.breaks, nx: q.nx, ny: q.ny, nz: q.nz })),
});

/* ------------------------------------------------------------ what he leaves on the floor ------------------------------------------------------------ */

/** What comes up where it has gone into the floor: briars, as high as a man, and one flower. */
const briars = () => ({
  K: 1.7, box: [-17, 17, -0.6, 34, -17, 17], blend: 0.3, core: WET[0],
  shapes: [
    ...[0, 1.26, 2.5, 3.8, 5].flatMap((a, i) => {
      const [tall, far] = [[30, 7], [21, 11], [25, 9], [17, 13], [22, 10]][i];
      return briar('stem', Array.from({ length: 8 }, (_, j) => { const t = j / 7; const r = 2.4 + far * sin(t * 1.9) * 0.9; const b = a + t * 1.7; return [r * sin(b), -0.4 + tall * sin(t * 1.5), r * cos(b)]; }), 1.25 - i * 0.08, 4.2, { long: 4.4, out: [0, 8, 0], seed: i * 3 });
    }),
    bloom('rose', [7.4, 30.4, -4.6], 4),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'rose') return roseRed(q);
    if (q.tag === 'stemthorn') return q.shape.along(q.x, q.y, q.z) > 0.66 ? RUNS[2] : wet(q, 0.1);
    return wave(q.y * 0.5 + q.x * 0.3, 1) < 0.12 ? RUNS[1] : wet(q, -0.12);
  },
});
/** What leaves his sword, on edge: it flies along +z. */
const crescent = () => ({
  K: 1.6, box: [-15, 15, -1.3, 1.3, -13, 6], blend: 0.1, core: WET[0],
  shapes: [{ tag: 'arc', hard: true, d: (x, y, z) => { const r = hypot(x, z + 10); const a = atan2(x, z + 10); const w = 4.6 * max(0, cos(a * 0.92)) ** 0.8; const drip = 2.6 * vnoise(a * 9, 0, 0, 3) * (1 - abs(a) / 1.7); return max(r - 14.6, 14.6 - w - drip - r, abs(y) - 0.24 - 0.7 * clamp01((14.6 - r) / 3) * clamp01(w / 3), abs(a) - 1.5); } }],
  paint(q) { if (q.d > 0) return 0; const r = hypot(q.x, q.z + 10); return r > 14 ? RUNS[3] : r > 12.8 ? RUNS[2] : r > 11.4 ? RUNS[1] : wet(q, 0.1); },
});
/** A pool of it, `r` 10 across the half of it; and a step of his. */
const pool = () => ({
  K: 1.5, box: [-12, 12, -0.4, 0.8, -12, 12], blend: 0.1, core: WET[0],
  shapes: [{ tag: 'pool', hard: true, d: (x, y, z) => { const a = atan2(x, z); const r = 8.6 + 1.6 * sin(a * 3 + 0.4) + 1.1 * sin(a * 5 + 2) + 0.7 * sin(a * 8); return max((hypot(x, z) - r) * 0.8, abs(y) - 0.34 * clamp01((r - hypot(x, z)) * 0.6 + 0.4)); } }, ell('pool', [9.4, 0, 6.4], [0.9, 0.3, 0.9], H), ell('pool', [-8.4, 0, 8], [1.3, 0.3, 1.1], H), ell('pool', [2, 0, -11], [0.8, 0.3, 0.9], H)],
  paint: (q) => (q.d > 0 ? 0 : hypot(q.x + 2, q.z - 2.6) < 3.4 && hypot(q.x + 1.2, q.z - 1.8) > 2.8 ? WET[4] : hypot(q.x, q.z) > 6.4 ? WET[2] : WET[3]),
});
const print = () => ({
  K: 1.5, box: [-2.8, 2.8, -0.3, 0.5, -3.4, 12], blend: 0.1, core: WET[0],
  shapes: [{ tag: 'sole', hard: true, d: (x, y, z) => max(z > 0 ? abs(x) - 2.1 * max(0, 1 - z / 11.6) ** 0.6 : hypot(x, z) - 2, abs(y) - 0.26, z - 11, wave(z + 0.4, 2.4) < 0.16 ? 0.2 : -9) }],
  paint: (q) => (q.d > 0 ? 0 : vnoise(q.x, 0, q.z, 2) > 0.6 ? WET[3] : WET[2]),
});

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

const ONCE = { chest, hips, skirts: flap(1, 25.4, 0.3), tail: flap(-1, 19, 1.4), cape, rose: rose(null), roseWhite: rose(LINEN), head, lids, visor, plume, cord, sword, point, briars, crescent, pool, print };
const TWINS = { pauldron, tasset };
const SIDES = { arm, fore, hand, thigh, shin, foot };
let form = null;
export function aldricForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(TWINS)) list.push([`${k}R`, () => carveForm(f()), { twin: `${k}L` }]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], ALDRIC_U, list));
}
