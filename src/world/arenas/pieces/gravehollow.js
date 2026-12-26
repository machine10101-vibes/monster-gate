import { hash3, mix, shade } from '../../../engine/voxel.js';
import { SKIN } from '../../joinery.js';
import { figure, flame, lantern, sword } from '../../furnish.js';
import { archPts, archRing, ashlar, block, course, flat } from '../../falenstineKit.js';
import { fourWalls } from '../../houseKit.js';
import { skull as cutSkull } from '../../boneKit.js';
import { DARK_IRON, GILT, OAK, TAU, bent, cushion, pieces, polar, rubble, trio, wrap } from '../pieceKit.js';

/** What stands among the graves of Gravehollow. */

const SLATE = [0x5c5a68, 0x524f5e, 0x676474, 0x494654];
const TRIM = 0x7d7a8c;
const JOINT = 0x211f2a;
const WISP = [0x46e6a8, 0x6affc4, 0x9affdc, 0xd8fff0];
const LICHEN = [0x7c8f6a, 0x5f7560, 0x8a9a72];
const BARK = 0x5a4f56;
const O = [0, 0, 0];
const S = SKIN.STONE;

const skull = (K, G, at, s, yaw, o = {}) => cutSkull(K.of(SKIN.BONE), at, s * 0.5, yaw, { ...o, glow: o.glow ? { S: G, color: o.glow } : null });

/** A candle with the green flame of the place, wax run down it and pooled at its foot. */
function candle(K, G, x, y, z, h) {
  K.turn([x, y, z], 'y', [[0.1, 0], [0.085, 0.025, 0xcfc2a4], [0.052, 0.04, 0xe0d4b6], [0.046, h, 0xf0e6cc], [0.02, h - 0.015, 0xfff4da]], { sides: 8, stuff: SKIN.BONE });
  K.line([[x + 0.045, y + h - 0.01, z], [x + 0.056, y + h * 0.6, z + 0.01], [x + 0.058, y + h * 0.35, z + 0.01]], (t) => 0.012 + t * 0.008, 0xf4ead2, { sides: 5, stuff: SKIN.BONE });
  flame(G, [x, y + h, z], 0.15, 0.045, WISP, { tongues: 1 });
}

/** A lantern of black iron with the green light the place is known for, hung by its ring at (x, y + h, z). */
const glim = (K, G, x, y, z, s = 1) => K.in([x, y, z], 0.3, () => G.in([x, y, z], 0.3, () => {
  lantern(K, G, { w: 0.36 * s, h: 0.62 * s, metal: DARK_IRON, glass: 0x7affcc, cap: 0x3a3d47 });
  flame(G, [0, 0.1 * s, 0], 0.3 * s, 0.09 * s, [0xb8ffe6, 0xe8fff6], { tongues: 1 });
}));

/** Lichen on a ledge. */
const lichen = (K, x, y, z, r, seed) => { K.of(SKIN.LEAF); cushion(K, [x, y, z], r, 0.035, seed, LICHEN); K.of(); };

/** Death himself in black stone, scythe over his shoulder, a green lantern held out for the next one. */
export function reaper({ r }) {
  const [K, G] = trio(61);
  K.turn(O, 'y', [[r, 0], [r, 0.2, SLATE[1]], [r - 0.04, 0.24, TRIM], [r - 0.1, 0.25, SLATE[2]], [r - 0.1, 0.34, SLATE[1]], [r - 0.13, 0.36, TRIM], [r - 0.46, 0.36, SLATE[0]]], { sides: 32, stuff: S, smooth: false });
  // A ring of letters cut in the step, still burning.
  for (let k = 0; k < 26; k++) {
    if (hash3(k, 0, 0, 6) < 0.12) continue;
    const a = (k / 26) * TAU;
    G.in(polar(a, r - 0.23, 0.368), { yaw: Math.PI / 2 - a, pitch: -Math.PI / 2 }, () => {
      const c = WISP[k % 3];
      const b = (x0, y0, x1, y1) => G.face([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], [0, 0, 1], c);
      const q = Math.floor(hash3(k, 1, 0, 6) * 4);
      b(-0.085, -0.07, -0.06, 0.07);
      if (q !== 2) b(-0.06, 0.045, 0.06, 0.07);
      if (q !== 0) b(-0.06, -0.012, 0.04, 0.012);
      if (q > 1) b(0.06, -0.07, 0.085, 0.07);
      if (q !== 1) b(-0.06, -0.07, 0.085, -0.045);
    });
  }
  const d = r - 0.4;
  K.drum(O, d, 0.36, 0.98, SLATE, { row: 0.31, long: 0.42, out: 0.02, mortar: JOINT, seed: 7 });
  for (let q = 0; q < 10; q++) {
    const a = (q / 10) * TAU;
    const f = flat(O, d - 0.03, a, 0.62);
    archRing(K, f, archPts(0.31, 0.42, 0.34, 0.48, 'round', 6), { t: 0.07, out: 0.09, color: TRIM, foot: true });
    K.of(SKIN.DARK).face(archPts(0.31, 0.42, 0.34, 0.48, 'round', 6).map(([l, y]) => f.at(l, y, 0.052)), f.n, 0x14121b);
    skull(K, G, polar(a, d + 0.02, 0.66), 0.28, Math.PI / 2 - a, { seed: q });
  }
  K.of();
  K.turn(O, 'y', [[d, 0.96], [d + 0.1, 1.0, TRIM], [d + 0.12, 1.08, TRIM], [d + 0.02, 1.18, SLATE[2]], [0, 1.18, SLATE[0]]], { sides: 30, stuff: S, smooth: false });

  // The robe: heavy folds spilling over the step, in at the waist, out again to the shoulders.
  const ROBE = 0x353046;
  const [nu, nv] = [44, 16];
  const robe = (i, j) => {
    const a = (i / nu) * TAU;
    const t = j / nv;
    const y = 1.16 + t * 3.55;
    const body = t < 0.62 ? 1.12 - t * 0.98 : 0.512 + Math.sin(((t - 0.62) / 0.38) * Math.PI * 0.55) * 0.2;
    const f = Math.sin(a * 11 + t * 2.5 + Math.sin(a * 3) * 1.2);
    const q = body * (1 + 0.12 * f * (1 - t * 0.75)) + (j ? 0 : 0.1);
    // Shoulders are wider than they are deep.
    const w = t > 0.62 ? 1 + (t - 0.62) * 0.9 : 1;
    return [Math.cos(a) * q * w, y + (j ? 0 : hash3(i, 0, 0, 8) * 0.09), Math.sin(a) * q * (t > 0.62 ? 1 - (t - 0.62) * 0.55 : 1)];
  };
  wrap(K, nu, nv, robe, (i, j) => shade(ROBE, 0.8 + (Math.sin((i / nu) * TAU * 11 + (j / nv) * 2.5 + Math.sin((i / nu) * TAU * 3) * 1.2) + 1) * 0.2 + (j < 1 ? 0.12 : 0)), { stuff: SKIN.CLOTH });
  // Shoulders under a cape cut in points, a belt of small bones.
  wrap(K, 28, 5, (i, j) => { const a = (i / 28) * TAU; const t = j / 5; const q = 0.98 - t * t * 0.62; return [Math.cos(a) * q * 1.02, 4.32 + t * 0.78 - (j ? 0 : (i % 4 < 2 ? 0.2 : 0)), Math.sin(a) * q * 0.68]; }, (i, j) => shade(0x282436, 0.92 + (i % 4 < 2 ? 0.12 : 0) + j * 0.04), { stuff: SKIN.CLOTH });
  K.turn(O, 'y', [[0.6, 2.98], [0.66, 3.0, 0x5a4a34], [0.66, 3.1, 0x5a4a34], [0.6, 3.12, 0x5a4a34]], { sides: 22, stuff: SKIN.LEATHER });
  for (let k = 0; k < 14; k++) { const a = ((k + 0.5) / 14) * TAU; const q = 0.7; if (k === 3) skull(K, G, polar(Math.PI / 2, 0.76, 3.02), 0.3, 0, { seed: 4 }); else { K.of(SKIN.BONE); K.rod(polar(a, q, 3.04), polar(a, q + 0.05, 2.72 - (k % 3) * 0.06), [0.032, 0.022], 0xded3bb, { sides: 5, stuff: SKIN.BONE }); K.orb(polar(a, q + 0.05, 2.7 - (k % 3) * 0.06), 0.045, 0xe8dec8, { rows: 3, sides: 5, stuff: SKIN.BONE }); } }
  // The cowl: deep, its peak fallen back, a skull well inside it.
  const cowl = (i, j, k = 1) => {
    const a = (i / 18) * TAU;
    const t = j / 7;
    // Rings from the opening, back over the head to the peak.
    const [w, h, y, z] = [[0.5, 0.66, 5.5, 0.46], [0.6, 0.76, 5.5, 0.3], [0.63, 0.78, 5.5, 0.02], [0.58, 0.72, 5.54, -0.26], [0.44, 0.52, 5.7, -0.52], [0.28, 0.3, 5.86, -0.76], [0.14, 0.14, 5.92, -0.98], [0.03, 0.03, 5.86, -1.14]][j];
    return [Math.cos(a) * w * k, y + Math.sin(a) * h * k + (t < 0.2 && Math.sin(a) > 0.9 ? 0.06 : 0), z];
  };
  wrap(K, 18, 7, cowl, (i, j) => shade(ROBE, 0.9 + (i % 3) * 0.07 + j * 0.02), { stuff: SKIN.CLOTH });
  for (let i = 0; i < 18; i++) {
    const [p, q, e, f] = [cowl(i, 0), cowl(i + 1, 0), cowl(i + 1, 0, 0.84), cowl(i, 0, 0.84)];
    K.of(SKIN.CLOTH).face([p, q, e, f], [0, 0, 1], shade(ROBE, 1.3), { rims: [1, 0, 1, 0] });
    const n = [-Math.cos(((i + 0.5) / 18) * TAU), -Math.sin(((i + 0.5) / 18) * TAU), 0.2];
    K.of(SKIN.DARK).face([f, e, [e[0] * 0.9, e[1], -0.1], [f[0] * 0.9, f[1], -0.1]], n, 0x1a1724, { tones: [1, 1, 0.5, 0.5] });
  }
  K.of(SKIN.DARK).face(Array.from({ length: 18 }, (_, i) => { const p = cowl(i, 0, 0.84); return [p[0] * 0.92, p[1], -0.08]; }), [0, 0, 1], 0x0e0c14);
  skull(K, G, [0, 5.56, 0.12], 0.72, 0, { seed: 3, glow: 0x8affd0 });
  // Arms: wide sleeves, and bone where the hands should be.
  const sleeve = (a, b, c) => {
    const way = bent(a, b, c, 7);
    K.line(way, (t) => 0.27 + t * 0.17, (t) => shade(ROBE, 0.92 + Math.sin(t * 16) * 0.12), { sides: 11, stuff: SKIN.CLOTH, ends: '' });
    const [e, f] = [way[7], way[6]];
    const dir = [e[0] - f[0], e[1] - f[1], e[2] - f[2]];
    K.turn(e, dir, [[0.45, -0.03], [0.46, 0.02, shade(ROBE, 1.3)], [0.38, 0.02, shade(ROBE, 1.2)], [0.26, -0.3, 0x14121b, SKIN.DARK], [0, -0.32, 0x14121b, SKIN.DARK]], { sides: 11, stuff: SKIN.CLOTH });
  };
  sleeve([-0.66, 4.62, 0], [-1.15, 4.1, 0.2], [-1.12, 3.74, 0.6]);
  sleeve([0.66, 4.62, 0], [1.2, 4.2, 0.2], [1.24, 3.99, 0.7]);
  const bone = (p, q, w) => K.rod(p, q, w, 0xe2d8c0, { sides: 5, stuff: SKIN.BONE });
  const hand = (at, tips) => { K.orb(at, [0.13, 0.12, 0.14], 0xded3bb, { rows: 4, sides: 7, stuff: SKIN.BONE }); for (const [m, e] of tips) { bone(at, m, 0.036); K.orb(m, 0.044, 0xece4d0, { rows: 3, sides: 5, stuff: SKIN.BONE }); bone(m, e, 0.03); } };
  bone([-1.12, 3.8, 0.45], [-1.13, 3.75, 0.86], 0.075);
  hand([-1.14, 3.74, 0.88], [-0.14, -0.04, 0.06, 0.16].map((y) => [[-1.32, 3.74 + y, 0.98], [-1.2, 3.72 + y, 1.09]]));
  bone([1.24, 4.0, 0.6], [1.25, 3.98, 1.0], 0.075);
  hand([1.26, 3.96, 1.05], [-0.1, -0.03, 0.04, 0.11].map((x) => [[1.26 + x, 3.98, 1.22], [1.26 + x, 3.84, 1.26]]));
  // The scythe: a snath with a bend in it, two grips, and the blade, longer than a man, its edge worn bright.
  const snath = bent([-1.05, 1.0, 1.0], [-1.44, 4.2, 1.02], [-0.92, 7.05, 0.5], 16);
  K.line(snath, 0.065, (t) => shade(OAK, 0.72 + Math.sin(t * 30) * 0.06), { sides: 8, stuff: SKIN.WOOD });
  for (const k of [5, 9]) { const p = snath[k]; K.turn(p, 'y', [[0.066, -0.06], [0.095, -0.05, GILT], [0.095, 0.05, GILT], [0.066, 0.06, GILT]], { sides: 8, stuff: SKIN.BRASS }); K.rod(p, [p[0] - 0.02, p[1] + 0.02, p[2] + 0.3], 0.04, shade(OAK, 0.9), { sides: 6, stuff: SKIN.WOOD }); }
  K.turn(snath[15], 'y', [[0.07, -0.1], [0.12, -0.08, DARK_IRON], [0.12, 0.24, DARK_IRON], [0.04, 0.38, DARK_IRON]], { sides: 8, stuff: SKIN.IRON });
  const n = 16;
  const back = (t) => [-1.02 + t * 2.78, 7.1 + Math.sin(t * 2.0) * 0.44 - t * t * 1.28];
  const deep = (t) => 0.46 * (1 - t) ** 0.7 + 0.01;
  K.next();
  for (let q = 0; q < n; q++) {
    const [t, e] = [q / n, (q + 1) / n];
    const [a, b] = [back(t), back(e)];
    const z = 0.48;
    const V = (p, y, w) => [p[0] - y * 0.14, p[1] - y, z + w];
    for (const s of [-1, 1]) {
      K.of(SKIN.IRON, 'x').face([V(a, 0, s * 0.03), V(b, 0, s * 0.03), V(b, deep(e) * 0.62, s * 0.022), V(a, deep(t) * 0.62, s * 0.022)], [0, 0, s], shade(DARK_IRON, 1.25), { rims: [1, 0, 0, 0] });
      K.face([V(a, deep(t) * 0.62, s * 0.022), V(b, deep(e) * 0.62, s * 0.022), V(b, deep(e), 0), V(a, deep(t), 0)], [0, -0.3, s], 0xe4ecf4, { rims: [0, 0, 1, 0] });
    }
    K.bar([a[0], a[1], z], [b[0], b[1], z], 0.09, 0.05, DARK_IRON, { stuff: SKIN.IRON, up: [0, 0, 1], skip: 'nf' });
  }
  K.of();
  // The lantern on its chain, and what the damp has done to the step.
  K.chain(Array.from({ length: 6 }, (_, k) => [1.27, 3.86 - k * 0.13, 1.16]), 0.07, 0x6a6d78);
  glim(K, G, 1.27, 2.42, 1.16, 1.15);
  for (let k = 0; k < 7; k++) lichen(K, ...polar(k * 0.9 + 0.3, r - 0.06, 0.225), 0.16 + (k % 3) * 0.05, k);
  for (let k = 0; k < 5; k++) lichen(K, ...polar(k * 1.3 + 1, d - 0.1, 1.165), 0.2, k + 9);
  return pieces(K, G);
}

/** A house for the dead: pitched slate, columns at the corners, a barred door and a light on inside. */
export function crypt({ hw, hd }) {
  const [K, G] = trio(63);
  const stones = { row: 0.3, long: 0.62, tones: SLATE, mortar: JOINT, out: 0.018, gap: 0.028 };
  K.masonry(-hw, 0, -hd, hw, 0.22, hd, SLATE, { row: 0.22, long: 0.7, out: 0.012, mortar: JOINT, stuff: S, seed: 2, top: SLATE[0] });
  K.box(-hw + 0.1, 0.2, -hd + 0.1, hw - 0.1, 0.4, hd - 0.1, SLATE[2], { stuff: S });
  const [w, d] = [hw - 0.26, hd - 0.26];
  const walls = fourWalls(w * 2, d * 2, 0);
  const slope = 1.5;
  for (const [name, wall] of Object.entries(walls)) {
    const end = name === 'front' || name === 'back';
    const m = wall.len / 2;
    if (end) {
      wall.hole(m - 0.5, 0.4, m + 0.5, 2.0);
      ashlar(K, wall, 0.4, 2.6, { ...stones, seed: 3 });
      // The spandrels of the arch, cut to it.
      const A = archPts(m, 0.4, 1.0, 1.86, 'round', 10);
      for (const s of [-1, 1]) {
        const half = A.slice(1, -1).filter(([l]) => (l - m) * s > -0.01);
        const top = half.filter(([, y]) => y > 1.7);
        for (let k = 1; k < top.length; k++) { K.of(S).face([wall.at(...top[k - 1], 0.016), wall.at(...top[k], 0.016), wall.at(m + s * 0.56, 2.3, 0.016)], wall.n, SLATE[1]); }
      }
      K.of();
      archRing(K, wall, A, { t: 0.17, out: 0.13, back: -0.24, color: TRIM, foot: true, long: 0.4 });
      // The light behind, and the bars before it.
      for (let q = 0; q < 6; q++) {
        const [y0, y1] = [0.4 + q * 0.31, 0.4 + (q + 1) * 0.31];
        const half = (y) => (y < 1.76 ? 0.5 : Math.sqrt(Math.max(0, 0.25 - (y - 1.76) ** 2)));
        G.face([wall.at(m - half(y0), y0, -0.23), wall.at(m + half(y0), y0, -0.23), wall.at(m + half(y1), y1, -0.23), wall.at(m - half(y1), y1, -0.23)], wall.n, mix(0xb8ffe6, 0x1f7a5c, q / 5.5));
      }
      for (let q = -3; q <= 3; q++) { const x = q * 0.145; const y = 1.76 + Math.sqrt(Math.max(0, 0.25 - x * x)); K.rod(wall.at(m + x, 0.4, -0.06), wall.at(m + x, y, -0.06), 0.024, DARK_IRON, { sides: 6, stuff: SKIN.IRON, ends: '' }); if (q % 2 === 0) K.turn(wall.at(m + x, 1.32, -0.06), 'y', [[0.024, -0.07], [0.055, 0, GILT], [0.024, 0.07, GILT]], { sides: 6, stuff: SKIN.BRASS }); }
      for (const y of [0.62, 1.1, 1.62]) block(K, wall, m - 0.5, m + 0.5, y, y + 0.055, -0.09, -0.03, DARK_IRON, { stuff: SKIN.IRON, skip: '' });
      // The gable, rising to the ridge.
      const up = (y) => (y - 2.78) / slope;
      ashlar(K, wall, 2.78, 2.78 + slope * 0.96, { ...stones, seed: 5, shape: (y, side) => (side ? wall.len - up(y) * m : up(y) * m) });
      for (const s of [-1, 1]) {
        const P = (t, dd, h) => wall.at(m + s * (1 - t) * (m + 0.2), 2.72 + t * slope * 1.02 + h, dd);
        for (let q = 0; q < 5; q++) { const [a, b] = [q / 5 + 0.004, (q + 1) / 5 - 0.004]; K.next(); K.of(S); K.hexa([P(a, -0.12, 0), P(b, -0.12, 0), P(b, 0.2, 0), P(a, 0.2, 0), P(a, -0.12, 0.17), P(b, -0.12, 0.17), P(b, 0.2, 0.17), P(a, 0.2, 0.17)], shade(TRIM, 0.94 + (q % 2) * 0.08), { skip: '' }); }
        K.of();
      }
      // A winged skull over the door, urns on the corners, a cross at the peak, candles on the step.
      const c = wall.at(m, 3.24, 0.14);
      const yaw = Math.atan2(wall.n[0], wall.n[2]);
      skull(K, G, c, 0.46, yaw, { seed: 5 });
      K.in(c, yaw, () => { for (const s of [-1, 1]) for (let q = 0; q < 5; q++) { const a = 0.55 - q * 0.26; const l = 0.68 - q * 0.075; K.bar([s * 0.17, 0.02 - q * 0.05, -0.06], [s * (0.17 + Math.cos(a) * l), 0.02 - q * 0.05 + Math.sin(a) * l, -0.05 - q * 0.006], 0.1, 0.045, [0xded3bb, 0xcbbfa4][q % 2], { up: [0, 0, 1], stuff: SKIN.BONE, to: [0.45, 1] }); } });
      K.of();
      K.in(wall.at(m, 2.78 + slope + 0.05, 0.04), yaw, () => {
        K.box(-0.15, 0, -0.13, 0.15, 0.14, 0.13, TRIM, { stuff: S });
        K.box(-0.065, 0.14, -0.06, 0.065, 0.92, 0.06, TRIM, { stuff: S });
        K.box(-0.27, 0.52, -0.055, 0.27, 0.65, 0.055, TRIM, { stuff: S });
        K.turn([0, 0.585, -0.05], 'z', [[0.13, 0], [0.19, 0, SLATE[2]], [0.19, 0.1, SLATE[2]], [0.13, 0.1, SLATE[2]], [0.13, 0, SLATE[2]]], { sides: 14, stuff: S, smooth: false });
      });
      for (const s of [-1, 1]) {
        const u = wall.at(m + s * (m + 0.02), 0, 0.02);
        K.turn([u[0], 2.8, u[2]], 'y', [[0.18, 0], [0.18, 0.08, TRIM], [0.08, 0.13, SLATE[2]], [0.07, 0.2, SLATE[2]], [0.2, 0.36, SLATE[2]], [0.21, 0.44, TRIM], [0.15, 0.5, TRIM], [0.1, 0.56, SLATE[2]], [0, 0.66, TRIM]], { sides: 12, stuff: S });
        const p = wall.at(m + s * 0.84, 0, 0.19);
        candle(K, G, p[0], 0.4, p[2], 0.2 + (s > 0 ? 0.12 : 0));
      }
    } else {
      // Three blind arches along the side, somebody standing in each.
      const at = [-0.98, 0, 0.98].map((v) => m + v * (hd / 2.1));
      for (const l of at) wall.hole(l - 0.32, 0.62, l + 0.32, 1.96);
      ashlar(K, wall, 0.4, 2.6, { ...stones, seed: 4 });
      for (const l of at) {
        const A = archPts(l, 0.62, 0.6, 1.4, 'round', 8);
        K.of(SKIN.DARK).face(A.map(([x, y]) => wall.at(x, y, -0.2)), wall.n, 0x1c1a25);
        for (let k = 1; k < A.length; k++) K.of(S).face([wall.at(...A[k - 1], 0.02), wall.at(...A[k], 0.02), wall.at(...A[k], -0.2), wall.at(...A[k - 1], -0.2)], [0, -1, 0].map((v, i) => v * (k > 1 && k < A.length - 1 ? 1 : 0) + wall.u[i] * (k <= 1 ? 1 : k >= A.length - 1 ? -1 : 0)), 0x3a3744);
        for (const s of [-1, 1]) { const top = A.slice(1, -1).filter(([x]) => (x - l) * s > -0.01); for (let k = 1; k < top.length; k++) K.of(S).face([wall.at(...top[k - 1], 0.016), wall.at(...top[k], 0.016), wall.at(l + s * 0.34, 2.02, 0.016)], wall.n, SLATE[1]); }
        K.of();
        archRing(K, wall, A, { t: 0.11, out: 0.08, color: TRIM, foot: true });
        block(K, wall, l - 0.38, l + 0.38, 0.5, 0.62, -0.2, 0.12, TRIM, { skip: 'a' });
        K.in(wall.at(l, 0.62, -0.04), Math.atan2(wall.n[0], wall.n[2]), () => figure(K, { h: 1.18, skin: 0x8e8b9c, cloth: 0x7c7989, robe: true, hands: [[-0.06, 1.12, 0.24], [0.06, 1.12, 0.24]], hair: 0x757282, wide: 1.05 }));
      }
    }
    course(K, wall, 2.44, { h: 0.12, out: 0.06, color: SLATE[2], ends: 0.02 });
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const at = [x * (w + 0.0), 0.4, z * (d + 0.0)];
    K.box(at[0] - 0.22, 0.4, at[2] - 0.22, at[0] + 0.22, 0.58, at[2] + 0.22, TRIM, { stuff: S });
    K.turn(at, 'y', [[0.2, 0.18], [0.2, 0.22, TRIM], [0.165, 0.27, SLATE[2]], [0.145, 1.92, (j) => (j % 2 ? SLATE[2] : SLATE[0])], [0.2, 1.99, TRIM]], { sides: 14, stuff: S, smooth: false });
    K.box(at[0] - 0.23, 2.39, at[2] - 0.23, at[0] + 0.23, 2.6, at[2] + 0.23, TRIM, { stuff: S });
  }
  K.box(-hw + 0.02, 2.58, -hd + 0.02, hw - 0.02, 2.78, hd - 0.02, TRIM, { stuff: S });
  // The roof: slates in rows, each a little proud of the one under, a few slipped or gone; a ridge of half-round tiles.
  for (const s of [-1, 1]) {
    const E = (z, t) => [s * (hw - t * hw), 2.78 + t * slope, z];
    const z = d + 0.1;
    const [a, b] = s > 0 ? [z, -z] : [-z, z];
    // Boards under the slates, or the sky would show between them.
    K.of(SKIN.DARK).face([[-0.02, a], [-0.02, b], [1, b], [1, a]].map(([t, w]) => E(w, t)), [s * slope, hw, 0], 0x1c1a26);
    K.of();
    K.tiles(E(a, 0), E(b, 0), E(b, 1), E(a, 1), (u, v) => shade(SLATE[Math.floor(hash3(u, v, s, 31) * 4)], 0.92 + hash3(v, u, s, 32) * 0.24), { row: 0.24, wide: 0.27, thick: 0.03, stuff: S, seed: 3 + s, ragged: 0.03, gap: 0.01 });
    lichen(K, s * hw * 0.55, 2.78 + slope * 0.45 + 0.05, d * 0.3 * s, 0.2, 4 + s);
  }
  for (let q = 0; q < 9; q++) { const z = -d - 0.1 + ((q + 0.5) / 9) * (d + 0.1) * 2; K.turn([0, 2.78 + slope, z - ((d + 0.1) / 9) * 0.98], 'z', [[0.13, 0], [0.15, 0.02, TRIM], [0.14, ((d + 0.1) / 9) * 1.96, SLATE[2]], [0.1, ((d + 0.1) / 9) * 1.96, SLATE[2]]], { sides: 8, stuff: S }); }
  for (const [x, z, q] of [[-hw + 0.2, hd - 0.3, 0.2], [hw - 0.24, -hd + 0.5, 0.18], [hw - 0.3, hd - 0.2, 0.14], [-hw + 0.3, -hd + 0.2, 0.17]]) lichen(K, x, 0.21, z, q, Math.round(q * 90));
  rubble(K, [hw, hd], 5, SLATE, { size: 0.09, seed: 64 });
  return pieces(K, G);
}

/** A tree that has seen too much: split bole, clutching roots, boughs like fingers, and lanterns hung to find it by. */
export function deadtree({ r }, seed = 1) {
  const [K, G] = trio(seed + 65);
  const tone = (t, k = 1) => shade(BARK, k * (0.86 + Math.sin(t * 23) * 0.12));
  const way = bent(O, [0.42, 1.8, -0.2], [-0.16, 3.7, 0.12], 14);
  const [nu, nv] = [22, 14];
  const rad = (a, t) => (r * 0.62 * (1 - t * 0.68) + Math.max(0, 0.16 - t) * r * 1.5) * (1 + 0.12 * Math.sin(a * 4 + t * 6) + 0.07 * Math.sin(a * 9 - t * 10));
  const mouth = (i, j) => { const a = ((i + 0.5) / nu) * TAU; const e = Math.atan2(Math.sin(a - 1.35), Math.cos(a - 1.35)); return (j === 5 || j === 6) && Math.abs(e) < 0.3; };
  wrap(K, nu, nv, (i, j) => { const a = (i / nu) * TAU; const q = rad(a, j / nv); const p = way[j]; return [p[0] + Math.cos(a) * q, p[1], p[2] + Math.sin(a) * q]; }, (i, j) => shade(BARK, 0.74 + hash3(i, j >> 2, seed, 81) * 0.42), { skip: mouth });
  // A hollow like a mouth, dark all the way back, its lip rolled over.
  const m = way[6];
  const f = [Math.cos(1.35), 0, Math.sin(1.35)];
  const side = [-f[2], 0, f[0]];
  const V = (x, y, z) => [m[0] + side[0] * x + f[0] * z, m[1] + y, m[2] + side[2] * x + f[2] * z];
  K.of(SKIN.DARK).face([V(-0.2, -0.5, 0.1), V(0.2, -0.5, 0.1), V(0.2, 0.44, 0.1), V(-0.2, 0.44, 0.1)], f, 0x120f16);
  K.line(Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * TAU; const y = Math.sin(a) * 0.42 - 0.03; return V(Math.cos(a) * 0.15, y, rad(1.35, (m[1] + y) / 3.7) - 0.03); }), (t) => 0.06 + Math.sin(t * 15) * 0.012, shade(BARK, 1.24), { sides: 6, stuff: SKIN.BARK, ends: '' });
  // Roots like old hands, flat to the ground well out from the bole.
  for (let q = 0; q < 8; q++) {
    const a = (q / 8) * TAU + 0.2;
    const far = r * (1.45 + hash3(q, 1, seed, 9) * 0.5);
    K.line(bent(polar(a, r * 0.34, 0.95), polar(a + 0.1, r * 0.92, 0.02), polar(a + 0.4, far, -0.05), 10), (t) => 0.19 * (1 - t) ** 0.8 + 0.022, shade(BARK, 0.84 + (q % 3) * 0.1), { sides: 7, stuff: SKIN.BARK });
    K.line(bent(polar(a + 0.12, r * 0.94, 0.13), polar(a - 0.1, r * 1.12, 0.12), polar(a - 0.22, far * 0.9, -0.04), 6), (t) => 0.085 * (1 - t) + 0.016, shade(BARK, 0.8 + (q % 3) * 0.1), { sides: 5, stuff: SKIN.BARK });
  }
  const perch = [];
  const bough = (from, a, len, up, thick, depth, key) => {
    const bend = (hash3(key, 1, seed, 4) - 0.5) * 1.1;
    const end = [from[0] + Math.cos(a + bend) * len, from[1] + up, from[2] + Math.sin(a + bend) * len];
    const mid = [from[0] + Math.cos(a) * len * 0.72, from[1] + up * 0.16, from[2] + Math.sin(a) * len * 0.72];
    // Each kinks at its joints, like a finger.
    const pts = bent(from, mid, end, depth ? 7 : 4).map((p, k, all) => (k && k < all.length - 1 ? p.map((v, i) => v + (hash3(key, k * 3 + i, seed, 8) - 0.5) * thick * 0.9) : p));
    K.line(pts, (t) => thick * (1 - t * 0.7) * (1 + 0.1 * Math.sin(t * 20)), (t) => tone(t + key, depth ? 1 : 1.12), { sides: depth > 1 ? 7 : depth ? 5 : 4, stuff: SKIN.BARK });
    if (depth > 0 && up > 0.5) perch.push(pts[pts.length - 2]);
    if (!depth) return;
    for (let q = 0; q < 2 + (depth > 1 ? 1 : 0); q++) {
      const t = 0.5 + q * 0.24;
      const p = [0, 1, 2].map((c) => (1 - t) ** 2 * from[c] + 2 * t * (1 - t) * mid[c] + t * t * end[c]);
      bough(p, a + bend + (q % 2 ? 1 : -1) * (0.7 + hash3(key, q, seed, 5) * 0.4), len * 0.5, up * (0.42 + hash3(key, q, seed, 6) * 0.3), thick * 0.5, depth - 1, key * 5 + q + 1);
    }
  };
  for (let q = 0; q < 6; q++) {
    const y = 1.9 + q * 0.32;
    bough([0.16 - q * 0.05, y, -0.06 + q * 0.03], q * 2.3 + seed, 1.75 - q * 0.12, 1.5 + hash3(q, 2, seed, 7) * 0.8, 0.19 - q * 0.012, q < 5 ? 2 : 1, q + 1);
  }
  // Lanterns let down on ropes from an arm of the tree each.
  for (const [x, z, y] of [[1.08, 0.28, 1.75], [-0.9, 0.8, 2.15]]) {
    const top = [x, 3.32, z];
    K.line(bent([0.0, 2.7, 0], [x * 0.5, 3.0, z * 0.5], [x * 1.1, 3.4, z * 1.1], 6), (t) => 0.1 * (1 - t * 0.62), (t) => tone(t), { sides: 6, stuff: SKIN.BARK });
    K.rod([x, y + 0.64, z], top, 0.018, 0x8a765a, { sides: 5, stuff: SKIN.ROPE });
    K.turn([x * 1.03, 3.3, z * 1.03], [x, 0.4, z], [[0.05, -0.05], [0.075, -0.03, 0x8a765a], [0.075, 0.04, 0x7a684e], [0.05, 0.06, 0x8a765a]], { sides: 6, stuff: SKIN.ROPE });
    glim(K, G, x, y, z, 0.95);
  }
  // Crows.
  for (const [k, p] of [perch[1], perch[Math.floor(perch.length * 0.6)]].entries()) if (p) K.in([p[0], p[1] + 0.05, p[2]], k * 2.4 + seed, () => {
    const c = 0x201c28;
    K.in([0, 0.13, 0], { pitch: -0.5 }, () => { K.orb(O, [0.095, 0.1, 0.2], c, { rows: 5, sides: 8, stuff: SKIN.LEATHER }); K.bar([0, 0.02, -0.14], [0, 0.0, -0.4], 0.12, 0.03, 0x17141d, { stuff: SKIN.LEATHER, to: [1.3, 0.7] }); for (const s of [-1, 1]) K.bar([s * 0.085, 0.04, 0.08], [s * 0.06, 0.02, -0.3], 0.03, 0.13, 0x2a2536, { stuff: SKIN.LEATHER, to: [0.6, 0.35] }); });
    K.orb([0, 0.3, 0.13], [0.075, 0.08, 0.085], c, { rows: 5, sides: 8, stuff: SKIN.LEATHER });
    K.turn([0, 0.29, 0.19], [0, -0.12, 1], [[0.032, 0], [0.02, 0.07, 0x5a5048], [0, 0.14, 0x3c342e]], { sides: 5, stuff: SKIN.BONE });
    for (const s of [-1, 1]) { G.orb([s * 0.06, 0.32, 0.18], 0.014, 0x9affdc, { rows: 3, sides: 5 }); K.rod([s * 0.04, 0.06, 0], [s * 0.04, -0.06, 0.03], 0.01, 0x4a423c, { sides: 4, stuff: SKIN.BONE }); }
  });
  K.of();
  for (let k = 0; k < 4; k++) lichen(K, ...polar(k * 1.6 + seed, r * 0.74, 0.3), 0.1, k + seed);
  return pieces(K, G);
}

/** A grave: its owner in stone along the lid, and the headstone that says who. Three kinds of stone, told apart by `seed`. */
export function tomb({ hw, hd }, seed = 1) {
  const [K, G] = trio(seed + 67);
  K.box(-hw, 0, -hd, hw, 0.16, hd, SLATE[1], { stuff: S });
  K.box(-hw + 0.05, 0.16, -hd + 0.05, hw - 0.05, 0.22, hd - 0.05, SLATE[2], { stuff: S });
  const [x1, z0, z1] = [hw - 0.12, -hd + 0.36, hd - 0.12];
  K.box(-x1, 0.22, z0, x1, 0.72, z1, SLATE[0], { stuff: S });
  // Panels along the sides, each with a cross cut in it, between small columns.
  const n = 4;
  for (const s of [-1, 1]) for (let k = 0; k < n; k++) {
    const z = z0 + ((k + 0.5) / n) * (z1 - z0);
    const w = (z1 - z0) / n;
    K.box(s * (x1 - 0.01), 0.3, z - w * 0.36, s * (x1 + 0.012), 0.63, z + w * 0.36, 0x3b3846, { stuff: S });
    K.box(s * x1, 0.34, z - 0.022, s * (x1 + 0.035), 0.6, z + 0.022, TRIM, { stuff: S });
    K.box(s * x1, 0.49, z - 0.09, s * (x1 + 0.035), 0.53, z + 0.09, TRIM, { stuff: S });
    for (const e of k ? [1] : [-1, 1]) K.turn([s * (x1 + 0.03), 0.22, z + (e * w) / 2], 'y', [[0.05, 0], [0.05, 0.05, TRIM], [0.034, 0.07, SLATE[2]], [0.034, 0.41, SLATE[2]], [0.05, 0.44, TRIM], [0.05, 0.5, TRIM]], { sides: 8, stuff: S });
  }
  K.in([0, 0.46, z1], 0, () => skull(K, G, [0, 0.02, 0.03], 0.22, 0, { seed }));
  K.of();
  K.hexa([[-hw + 0.02, 0.72, z0 - 0.06], [hw - 0.02, 0.72, z0 - 0.06], [hw - 0.02, 0.72, hd - 0.02], [-hw + 0.02, 0.72, hd - 0.02], [-hw + 0.06, 0.84, z0 - 0.02], [hw - 0.06, 0.84, z0 - 0.02], [hw - 0.06, 0.84, hd - 0.06], [-hw + 0.06, 0.84, hd - 0.06]], TRIM, { skip: '', stuff: S });
  // The effigy: a hunter lying with a sword on their breast, a hound at their feet.
  const pale = 0x9a97a8;
  K.in([0, 0.97, hd - 0.52], { pitch: -Math.PI / 2 }, () => {
    figure(K, { h: 1.44, skin: pale, cloth: 0x8b8899, stuff: S, hands: [[-0.05, 1.12, 0.22], [0.05, 1.06, 0.22]], hair: 0x807d8e, belt: 0x6c697a, helm: seed % 2 ? 0x8f8c9e : null });
  });
  K.box(-0.26, 0.84, z0 + 0.08, 0.26, 0.92, z0 + 0.42, 0xa8a5b6, { stuff: S });
  K.in([0, 1.16, z0 + 0.42], { pitch: Math.PI / 2 }, () => sword(K, { len: 0.96, wide: 0.075, blade: 0xb4b8c6, hilt: 0xa8a5b4, grip: 0x7c798a }));
  K.in([0, 0.84, hd - 0.3], Math.PI / 2, () => {
    K.orb([0, 0.1, 0], [0.1, 0.1, 0.24], pale, { rows: 5, sides: 9, stuff: S });
    K.orb([0.04, 0.15, 0.24], [0.07, 0.07, 0.1], pale, { rows: 5, sides: 8, stuff: S });
    K.box(-0.0, 0.1, 0.3, 0.08, 0.16, 0.4, shade(pale, 1.05), { stuff: S });
    for (const s of [-1, 1]) { K.bar([0.04 + s * 0.05, 0.2, 0.2], [0.04 + s * 0.085, 0.11, 0.17], 0.03, 0.06, shade(pale, 0.86), { stuff: S }); K.rod([s * 0.07, 0.03, 0.12], [s * 0.05, 0.03, 0.3], 0.03, shade(pale, 0.95), { sides: 5, stuff: S }); }
    K.line([[0, 0.08, -0.22], [0.12, 0.05, -0.26], [0.16, 0.04, -0.12]], 0.02, shade(pale, 0.9), { sides: 5, stuff: S });
  });
  // The headstone, back against the end of it.
  const kind = seed % 3;
  const w = hw - 0.04;
  const back = -hd + 0.03;
  const [f0, f1] = [back, back + 0.24];
  const L = kind === 0
    ? [[-w, 0.2], [-w, 1.56], [-w + 0.09, 1.56], ...Array.from({ length: 9 }, (_, k) => { const a = Math.PI * (1 - k / 8); return [Math.cos(a) * (w - 0.13), 1.6 + Math.sin(a) * 0.58]; }), [w - 0.09, 1.56], [w, 1.56], [w, 0.2]]
    : kind === 1 ? [[-w, 0.2], [-w, 1.62], [-w - 0.03, 1.66], [0, 2.2], [w + 0.03, 1.66], [w, 1.62], [w, 0.2]]
      : [[-w, 0.2], [-w, 2.02], [-w + 0.17, 2.02], [-w + 0.17, 1.84], [-0.24, 1.84], [-0.24, 2.18], [0.24, 2.18], [0.24, 1.84], [w - 0.17, 1.84], [w - 0.17, 2.02], [w, 2.02], [w, 0.2]];
  const slab = (pts, a, b, c, e = 1) => {
    K.next();
    K.of(S, 'y');
    // Drawn in strips between the outline's heights so a notched top stays true.
    const ys = [...new Set(pts.map((p) => Math.round(p[1] * 1000) / 1000))].sort((p, q) => p - q);
    const span = (y) => { const xs = []; pts.forEach((p, k) => { const q = pts[(k + 1) % pts.length]; if ((p[1] <= y && q[1] > y) || (q[1] <= y && p[1] > y)) xs.push(p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0])); }); return xs.sort((p, q) => p - q); };
    for (let k = 1; k < ys.length; k++) {
      if (ys[k] - ys[k - 1] < 0.004) continue;
      const [lo, hi] = [span(ys[k - 1] + 1e-4), span(ys[k] - 1e-4)];
      for (let q = 0; q + 1 < Math.min(lo.length, hi.length); q += 2) for (const [z, s] of e ? [[b, 1], [a, -1]] : [[b, 1]]) K.face([[lo[q], ys[k - 1], z], [lo[q + 1], ys[k - 1], z], [hi[q + 1], ys[k], z], [hi[q], ys[k], z]], [0, 0, s], c);
    }
    pts.forEach((p, k) => { const q = pts[(k + 1) % pts.length]; if (k === pts.length - 1) return; K.face([[...p, a], [...q, a], [...q, b], [...p, b]], [p[1] - q[1] ? -(q[1] - p[1]) : 0, q[0] - p[0], 0], shade(c, 1.1), { rims: [1, 0, 1, 0] }); });
    K.of();
  };
  slab(L, f0, f1, SLATE[2]);
  // Its face sunk inside a raised border, letters in rows, a crack across one corner, and a sign over them.
  K.line(L.slice(0).map(([x, y]) => [x * 0.93, 0.24 + (y - 0.2) * 0.965, f1 + 0.004]), 0.028, TRIM, { sides: 5, stuff: S, ends: '' });
  for (let row = 0; row < 3; row++) for (let q = 0; q < 6; q++) {
    if (hash3(q, row, seed, 68) < 0.2) continue;
    const x = -0.36 + q * 0.13;
    const y = 0.98 + row * 0.14;
    K.box(x, y, f1 - 0.002, x + 0.05 + hash3(q, row, seed, 69) * 0.045, y + 0.06, f1 + 0.003, 0x23212d, { stuff: SKIN.DARK, skip: 'b' });
  }
  const crack = [[w * 0.98, 1.24], [w * 0.7, 1.4], [w * 0.62, 1.52], [w * 0.36, 1.6], [w * 0.2, 1.78]];
  for (let k = 1; k < crack.length; k++) { const [a, b] = [crack[k - 1], crack[k]]; const t = 0.016 * (1 - k / 6); K.of(SKIN.DARK).face([[a[0], a[1] - t, f1 + 0.006], [b[0], b[1] - t * 0.7, f1 + 0.006], [b[0], b[1] + t * 0.7, f1 + 0.006], [a[0], a[1] + t, f1 + 0.006]], [0, 0, 1], 0x14121b); }
  K.of();
  if (kind === 1) skull(K, G, [0, 1.62, f1 + 0.03], 0.3, 0, { seed });
  else { K.box(-0.045, 1.42, f1 - 0.01, 0.045, 1.84, f1 + 0.05, 0xc6b898, { stuff: SKIN.BONE }); K.box(-0.16, 1.63, f1 - 0.01, 0.16, 1.71, f1 + 0.05, 0xc6b898, { stuff: SKIN.BONE }); K.turn([0, 1.67, f1], 'z', [[0.085, 0], [0.12, 0, 0xb4a484], [0.12, 0.035, 0xb4a484], [0.085, 0.035, 0xb4a484]], { sides: 12, stuff: SKIN.BONE, smooth: false }); }
  candle(K, G, -hw + 0.16, 0.84, -hd + 0.46, 0.24);
  candle(K, G, hw - 0.16, 0.84, -hd + 0.44, 0.14);
  candle(K, G, hw - 0.18, 0.84, hd - 0.18, 0.18);
  for (const [x, y, z, q] of [[-hw + 0.12, 0.215, hd - 0.2, 0.13], [hw - 0.1, 0.215, -0.2, 0.12], [-hw + 0.2, 0.83, 0.3, 0.14], [hw - 0.2, 0.83, 0.1, 0.1], [kind ? 0.3 : -0.2, kind === 1 ? 1.97 : kind ? 1.84 : 2.16, back + 0.12, 0.12]]) lichen(K, x, y, z, q, Math.round(q * 99) + seed);
  return pieces(K, G);
}

/** Railings between stone posts, one length bent where somebody got out. */
export function fence({ hw, hd }) {
  const [K, G] = trio(69);
  const kerb = Math.round(hw * 2.6);
  for (let k = 0; k < kerb; k++) { const [a, b] = [-hw + (k / kerb) * hw * 2, -hw + ((k + 1) / kerb) * hw * 2]; const q = (hash3(k, 1, 0, 70) - 0.5) * 0.03; K.hexa([[a + 0.006, 0, -0.23 + q], [b - 0.006, 0, -0.23 + q], [b - 0.006, 0, 0.23 + q], [a + 0.006, 0, 0.23 + q], [a + 0.02, 0.22, -0.2 + q], [b - 0.02, 0.22, -0.2 + q], [b - 0.02, 0.22, 0.2 + q], [a + 0.02, 0.22, 0.2 + q]], SLATE[k % 4], { stuff: S }); }
  for (const y of [0.44, 1.16]) for (const s of [-1, 1]) K.box(s * 0.2, y - 0.03, -0.035, s * (hw - 0.2), y + 0.03, 0.035, DARK_IRON, { stuff: SKIN.IRON });
  let q = 0;
  for (let x = -hw + 0.32; x < hw - 0.24; x += 0.21, q++) {
    if (Math.abs(x) < 0.24) continue;
    const e = q - Math.round(hw * 4.6);
    const bent2 = Math.abs(e) < 3 ? e * 0.09 : 0;
    const tall = 1.46 - Math.abs(bent2) * 0.8;
    const top = [x + bent2, tall, bent2 * 0.8];
    // A bar twisted along its middle, a collar, and a leaf-shaped spike on it.
    K.line([[x, 0.2, 0], [x, 0.5, 0], [x + bent2 * 0.4, 0.95, bent2 * 0.5], top], 0.022, DARK_IRON, { sides: 5, stuff: SKIN.IRON });
    K.turn(top, [bent2 * 0.3, 1, bent2 * 0.3], [[0.022, -0.03], [0.045, 0, DARK_IRON], [0.022, 0.03, DARK_IRON], [0.052, 0.09, 0x8a91a0], [0, 0.25, 0xaab2c0]], { sides: 4, stuff: SKIN.IRON, smooth: false, squash: 0.5 });
    if (q % 2 === 0 && !bent2) for (const s of [-1, 1]) K.line(Array.from({ length: 6 }, (_, k) => { const t = (k / 5) * Math.PI * 1.4; return [x + s * (0.045 - Math.cos(t) * 0.045), 0.78 + Math.sin(t) * 0.055, 0]; }), 0.012, DARK_IRON, { sides: 4, stuff: SKIN.IRON });
  }
  for (const x of [-hw + 0.02, 0, hw - 0.02]) {
    K.masonry(x - 0.2, 0, -0.26, x + 0.2, 1.3, 0.26, SLATE, { row: 0.26, long: 0.36, out: 0.014, mortar: JOINT, stuff: S, seed: 5 + Math.round(x) });
    K.box(x - 0.24, 0, -0.3, x + 0.24, 0.16, 0.3, SLATE[2], { stuff: S });
    K.box(x - 0.25, 1.28, -0.31, x + 0.25, 1.36, 0.31, TRIM, { stuff: S });
    if (x) {
      K.hexa([[x - 0.25, 1.36, -0.31], [x + 0.25, 1.36, -0.31], [x + 0.25, 1.36, 0.31], [x - 0.25, 1.36, 0.31], [x - 0.08, 1.52, -0.1], [x + 0.08, 1.52, -0.1], [x + 0.08, 1.52, 0.1], [x - 0.08, 1.52, 0.1]], SLATE[2], { stuff: S });
      K.turn([x, 1.52, 0], 'y', [[0.07, 0], [0.06, 0.04, TRIM], [0.12, 0.13, SLATE[2]], [0.1, 0.22, SLATE[2]], [0, 0.36, TRIM]], { sides: 10, stuff: S });
    } else {
      K.box(-0.18, 1.36, -0.24, 0.18, 1.44, 0.24, SLATE[2], { stuff: S });
      for (const s of [-1, 1]) skull(K, G, [0, 1.66, s * 0.08], 0.44, s > 0 ? 0 : Math.PI, { seed: 7 + s });
      K.of();
    }
    lichen(K, x + 0.08, x ? 1.4 : 1.355, 0.2, 0.09, 3 + Math.round(x));
  }
  for (let k = 0; k < 5; k++) lichen(K, -hw + 0.6 + k * ((hw * 2 - 1.2) / 4), 0.21, k % 2 ? 0.1 : -0.1, 0.13, k);
  rubble(K, [hw, hd], 3, SLATE, { size: 0.07, seed: 71 });
  return pieces(K, G);
}
