import { clip } from './drownedKit.js';
import { offset, roundPath } from './dwarfKit.js';
import { shell } from './formKit.js';
import {
  FLAME, GILT, HEART, JET, LEAF, LINEN, OAK, ROSE, SILVER, SKIN, TAU, UP, VELVET, Z,
  blade, bloom, crescent, framed, go, h1, inlay, mix, oblong, pick, pieces, shade, steps, string, stroke, taper, thorns, trio, unit,
} from './castleKit.js';

/** What hangs on the walls of Castle Sangrave: banners, tapestries, the family, looking-glasses and curtains. Backs to -z. */

/* ------------------------------------------------------------ banners ------------------------------------------------------------ */

const HOUND = [[-0.92, 0.6], [-0.6, 0.76], [-0.5, 0.88], [-0.36, 1.12], [-0.3, 0.84], [-0.14, 0.74], [-0.06, 0.46], [0.12, 0.2], [0.24, -0.14], [0.42, -0.2], [0.6, 0.02], [0.66, 0.34], [0.78, 0.36], [0.74, -0.06], [0.5, -0.36], [0.34, -0.46], [0.3, -0.72], [0.36, -0.98], [0.1, -0.98], [0.12, -0.74], [0.0, -0.52], [-0.12, -0.7], [-0.14, -0.98], [-0.38, -0.98], [-0.26, -0.78], [-0.26, -0.44], [-0.24, -0.1], [-0.46, -0.16], [-0.6, -0.34], [-0.7, -0.26], [-0.54, 0.02], [-0.3, 0.1], [-0.34, 0.22], [-0.56, 0.2], [-0.72, 0.1], [-0.76, 0.2], [-0.58, 0.34], [-0.38, 0.4], [-0.52, 0.5], [-0.88, 0.5]];
const CUP = [[-0.6, 0.86], [0.6, 0.86], [0.56, 0.5], [0.42, 0.18], [0.14, 0.0], [0.09, -0.2], [0.17, -0.32], [0.09, -0.44], [0.12, -0.66], [0.42, -0.8], [0.46, -0.92], [-0.46, -0.92], [-0.42, -0.8], [-0.12, -0.66], [-0.09, -0.44], [-0.17, -0.32], [-0.09, -0.2], [-0.14, 0.0], [-0.42, 0.18], [-0.56, 0.5]];

/** A long banner with a forked tail, hung from y 0: 0 the crescent and thorns on crimson, 1 a chalice on black, 2 a rose, 3 the hound. */
export function buildBanner(kind, seed, w = 1.5, tall = 3.8) {
  const [K] = trio(seed + kind * 7);
  const ramp = kind % 2 ? JET : VELVET;
  const h = w / 2;
  K.rod([-h - 0.12, 0, 0.1], [h + 0.12, 0, 0.1], 0.04, OAK[3], { sides: 6, stuff: SKIN.WOOD, ends: '' });
  for (const s of [-1, 1]) K.turn([s * (h + 0.1), 0, 0.1], [s, 0, 0], [[0.05, 0], [0.09, 0.05, SILVER[3]], [0.06, 0.12, SILVER[4]], [0, 0.17, SILVER[4]]], { sides: 6, stuff: SKIN.BRASS });
  // It falls in soft folds, flat where the sign is worked and full at the foot; the tail is cut to two points.
  const [nu, nv] = [10, Math.max(5, Math.round(tall * 1.7))];
  const X = [0, 0.07 / w, 0.17 / w, ...[1, 2, 3, 4, 5].map((k) => 0.17 / w + ((1 - 0.34 / w) * k) / 5).slice(0, 4), 1 - 0.17 / w, 1 - 0.07 / w, 1];
  const n = X.length - 1;
  const foot = (x) => -tall + (1 - Math.abs(x) / h) * 0.52;
  const fall = (x, v) => 0.1 + Math.sin((x / w) * 11 + seed * 1.9) * 0.045 * (0.35 + v * 0.65) * Math.min(1, 0.25 + Math.abs(x / h) ** 2) + Math.sin(v * 5 + seed) * 0.03 * v;
  const at = (i, j, back = 0) => {
    const x = -h + X[i] * w;
    const v = j === nv ? 1 : (j / (nv - 1)) * (1 - 0.1 / tall);
    return [x, v * foot(x), fall(x, v) - back];
  };
  const tone = (i, j) => (i === 0 || i === n - 1 || j === nv - 1 ? SILVER[3] : i === 1 || i === n - 2 ? ramp[2] : ramp[kind % 2 ? 2 : 4]);
  shell(K, n, nv, at, tone, { stuff: SKIN.CLOTH, smooth: 0.7 });
  shell(K, n, nv, (i, j) => at(i, j, 0.012), (i, j) => (i === 0 || i === n - 1 || j === nv - 1 ? SILVER[1] : ramp[1]), { stuff: SKIN.CLOTH, side: -1, smooth: 0.7 });
  // Loops over the rod, tassels at the points.
  for (let k = 0; k < 4; k++) K.box(-h + ((k + 0.5) / 4) * w - 0.05, -0.05, 0.045, -h + ((k + 0.5) / 4) * w + 0.05, 0.05, 0.155, ramp[4], { stuff: SKIN.CLOTH, skip: 'na' });
  for (const s of [-1, 1]) K.turn([s * (h - 0.05), foot(h) + 0.02, fall(s * h, 1)], [0, -1, 0], [[0.02, 0], [0.045, 0.05, SILVER[4]], [0.025, 0.08, SILVER[2]], [0.055, 0.24, SILVER[3]]], { sides: 5, stuff: SKIN.CLOTH });
  const c = [0, -tall * 0.42, fall(0, 0.42) + 0.022];
  const r = w * 0.32;
  const on = (a, b) => [c[0] + a * r, c[1] + b * r, c[2]];
  if (kind === 0) {
    crescent(K, c, [1, 0, 0], UP, r * 0.62, SILVER[5], { deep: 0, n: 9 });
    thorns(K, c, [1, 0, 0], UP, r, SILVER[4], { n: 9, flat: true, long: r * 0.36 });
  } else if (kind === 1) {
    inlay(K, CUP, on, Z, SILVER[4], { stuff: SKIN.BRASS });
    inlay(K, [[-0.5, 0.78], [0.5, 0.78], [0.42, 0.5], [-0.42, 0.5]], (a, b) => go(on(a, b), Z, 0.004), Z, ROSE[2]);
    for (const [a, b] of [[-0.12, 1.24], [0.14, 1.5], [-0.05, 1.8]]) inlay(K, [[a, b + 0.16], [a + 0.09, b - 0.03], [a, b - 0.1], [a - 0.09, b - 0.03]], on, Z, ROSE[3]);
  } else if (kind === 2) {
    bloom(K, go(c, Z, 0.01), Z, r * 0.86, seed);
    stroke(K, [[0, -0.8], [0.06, -1.5], [-0.04, -2.3]], (t) => 0.13 - t * 0.05, (a, b) => go(on(a, b), Z, -0.004), Z, LEAF[4]);
    for (const [a, b, s] of [[0.04, -1.2, 1], [0.03, -1.6, -1], [0, -1.95, 1]]) inlay(K, [[a, b], [a + s * 0.3, b + 0.34], [a + s * 0.66, b + 0.36], [a + s * 0.42, b + 0.06]], on, Z, LEAF[5]);
  } else {
    const on = (a, b) => [c[0] + a * r * 1.2, c[1] + b * r * 1.2, c[2]];
    inlay(K, HOUND, on, Z, SILVER[4]);
    inlay(K, [[-0.43, 0.7], [-0.36, 0.75], [-0.34, 0.68]], (a, b) => go(on(a, b), Z, 0.004), Z, ROSE[3]);
    inlay(K, [[-0.33, 0.44], [-0.1, 0.56], [-0.08, 0.47], [-0.3, 0.34]], (a, b) => go(on(a, b), Z, 0.004), Z, ROSE[2]);
  }
  return pieces(K);
}

/* ------------------------------------------------------------ tapestries ------------------------------------------------------------ */

const STAG = [[-0.47, 0.34], [-0.38, 0.44], [-0.28, 0.5], [-0.31, 0.4], [-0.21, 0.22], [-0.1, 0.14], [0.1, 0.12], [0.26, 0.15], [0.35, 0.24], [0.33, 0.08], [0.3, -0.04], [0.42, -0.14], [0.54, -0.32], [0.47, -0.33], [0.33, -0.17], [0.2, -0.09], [0.06, -0.07], [-0.12, -0.08], [-0.2, -0.24], [-0.36, -0.29], [-0.38, -0.23], [-0.24, -0.17], [-0.22, -0.02], [-0.3, -0.06], [-0.44, -0.04], [-0.45, 0.01], [-0.3, 0.02], [-0.27, 0.1], [-0.33, 0.28]];
const MOUNT = [[-0.62, 0.3], [-0.54, 0.4], [-0.5, 0.48], [-0.46, 0.42], [-0.36, 0.3], [-0.22, 0.16], [0.02, 0.11], [0.24, 0.15], [0.32, 0.12], [0.48, 0.12], [0.6, -0.08], [0.47, -0.02], [0.36, 0.02], [0.34, -0.06], [0.46, -0.18], [0.58, -0.36], [0.5, -0.38], [0.36, -0.2], [0.22, -0.11], [0.02, -0.13], [-0.2, -0.1], [-0.28, -0.26], [-0.42, -0.34], [-0.45, -0.28], [-0.34, -0.2], [-0.31, -0.06], [-0.44, -0.12], [-0.58, -0.12], [-0.58, -0.06], [-0.42, -0.04], [-0.36, 0.08], [-0.46, 0.24], [-0.58, 0.24]];
const CLOAK = [[-0.12, 0.5], [0.02, 0.54], [0.2, 0.44], [0.46, 0.42], [0.38, 0.32], [0.5, 0.2], [0.24, 0.22], [0.1, 0.08], [-0.1, 0.12], [-0.15, 0.3]];
const DOG = [[-0.32, 0.08], [-0.22, 0.15], [-0.14, 0.12], [-0.06, 0.06], [0.12, 0.06], [0.2, 0.08], [0.34, 0.18], [0.25, 0.03], [0.36, -0.1], [0.3, -0.12], [0.18, -0.02], [0.02, -0.03], [-0.08, -0.03], [-0.2, -0.13], [-0.27, -0.11], [-0.16, 0.0], [-0.2, 0.05]];

/** A tapestry, three metres and a half across: 0 riders and hounds under a moon after a white stag, 1 the castle on its hill before it sank. Hung from y 0. */
export function buildTapestry(kind = 0) {
  const [K] = trio(kind + 3);
  const [w, tall] = [1.8, 2.7];
  K.rod([-w - 0.1, 0.02, 0.08], [w + 0.1, 0.02, 0.08], 0.045, GILT[3], { sides: 6, stuff: SKIN.BRASS, ends: '' });
  for (const s of [-1, 1]) K.turn([s * (w + 0.08), 0.02, 0.08], [s, 0, 0], [[0.05, 0], [0.085, 0.04, GILT[4]], [0, 0.13, GILT[4]]], { sides: 6, stuff: SKIN.BRASS });
  const wave = (x) => 0.09 + Math.sin(x * 5) * 0.022;
  const put = (lift) => (x, v) => [x, v - tall, wave(x) + lift];
  // The cloth: gilt edge, border, and the night sky, lighter low down.
  const e = [0.07, 0.25, 0.29];
  const cols = [0, ...e, ...steps(8, (t) => 0.29 + (w * 2 - 0.58) * t).slice(1, 8), ...e.slice().reverse().map((q) => w * 2 - q), w * 2];
  const rows = [0, ...e, 0.8, 1.35, 1.9, ...e.slice().reverse().map((q) => tall - q), tall];
  const [nx, ny] = [cols.length - 1, rows.length - 1];
  const rim = (i, j) => Math.min(i, nx - 1 - i, j, ny - 1 - j);
  const sky = [0x2c3a58, 0x263250, 0x1e2842, 0x161c30];
  shell(K, nx, ny, (i, j) => { const x = cols[i] - w; return put(0)(x, rows[j]); }, (i, j) => [GILT[3], VELVET[1], GILT[4], sky[Math.max(0, Math.min(3, j - 3))]][Math.min(3, rim(i, j))], { stuff: SKIN.CLOTH, side: -1, smooth: 0.6 });
  // Roses in the border, a leaf either side of each.
  for (let k = 0; k < 24; k++) {
    const t = (k + 0.5) / 24;
    const l = t * (w * 4 + tall * 2 - 1.28);
    const [a, b] = [w * 2 - 0.32, tall - 0.32];
    const [x, v] = l < a ? [-w + 0.16 + l, 0.16] : l < a + b ? [w - 0.16, 0.16 + l - a] : l < a * 2 + b ? [w - 0.16 - (l - a - b), tall - 0.16] : [-w + 0.16, tall - 0.16 - (l - a * 2 - b)];
    const p = put(0.012);
    const flat = l < a || (l >= a + b && l < a * 2 + b);
    inlay(K, [0, 1, 2, 3, 4].map((q) => [x + Math.cos(q * 1.2566) * 0.055, v + Math.sin(q * 1.2566) * 0.055]), p, Z, k % 2 ? ROSE[2] : ROSE[3]);
    for (const s of [-1, 1]) inlay(K, flat ? [[x + s * 0.06, v], [x + s * 0.11, v + 0.03], [x + s * 0.17, v], [x + s * 0.11, v - 0.03]] : [[x, v + s * 0.06], [x + 0.03, v + s * 0.11], [x, v + s * 0.17], [x - 0.03, v + s * 0.11]], p, Z, LEAF[4]);
  }
  const p = put(0.012);
  const [c, d] = [0.95, 2.02];
  inlay(K, steps(11, (t) => [c + Math.cos(t * TAU * 0.92) * 0.25, d + Math.sin(t * TAU * 0.92) * 0.25]), p, Z, LINEN[3]);
  // The hills: far ones, then the near one with flowers in its grass.
  const [l, r] = [-w + 0.29, w - 0.29];
  const hill = (x, k) => (k ? 0.66 + Math.sin(x * 1.3) * 0.14 : 0.98 + Math.sin(x * 2.1 + 1) * 0.12);
  const land = (k, tone, base) => inlay(K, [[l, 0.3], [r, 0.3], ...steps(9, (t) => { const x = r + (l - r) * t; return [x, hill(x, k)]; })], put(base), Z, tone);
  const near = (x, v) => [...p(x, v).slice(0, 2), wave(x) + (kind ? 0.06 : 0.036)];
  if (kind === 0) {
    land(0, 0x24344a, 0.018);
    land(1, LEAF[3], 0.026);
    // Trunks and their heads of leaf, then the ones that run between them.
    for (const [x, h, s] of [[-1.36, 1.5, 1], [-0.32, 1.62, -1], [0.3, 1.36, 1], [1.38, 1.5, -1]]) {
      const y = hill(x, 1) - 0.06;
      inlay(K, [[x - 0.07, y], [x + 0.07, y], [x + 0.045, y + h * 0.5], [x + 0.03, y + h], [x - 0.03, y + h], [x - 0.035, y + h * 0.5]], put(0.03), Z, OAK[3]);
      stroke(K, [[x, y + h * 0.5], [x + s * 0.16, y + h * 0.72], [x + s * 0.3, y + h * 0.8]], (t) => 0.05 - t * 0.03, put(0.03), Z, OAK[3]);
      for (let q = 0; q < 9; q++) {
        const a = q * 2.4 + x;
        const [lx, ly] = [x + Math.cos(a) * 0.09 * Math.sqrt(q) + s * 0.05, Math.min(2.32, y + h * 0.96 + Math.sin(a) * 0.07 * Math.sqrt(q))];
        inlay(K, [0, 1, 2, 3, 4].map((m) => [lx + Math.cos(m * 1.2566 + q) * 0.085, ly + Math.sin(m * 1.2566 + q) * 0.075]), put(0.032 + q * 0.0006), Z, LEAF[3 + (q % 3)]);
      }
    }
    const beast = (P, x, v, tone, lift = 0.04, s = 1) => inlay(K, P.map(([a, b]) => [a * s, b * s]), (a, b) => { const [X, Y] = p(x + a, v + b); return [X, Y, wave(x + a) + lift]; }, Z, tone);
    beast(STAG, -0.88, 1.04, LINEN[4]);
    for (const s of [0, 1]) for (const [q, m] of [[[[0, 0], [0.05, 0.16], [0.14, 0.26], [0.12, 0.38]], 0.028], [[[0.05, 0.14], [-0.04, 0.24]], 0.02], [[[0.12, 0.25], [0.04, 0.34]], 0.02]]) stroke(K, q.map(([a, b]) => [-1.2 + s * 0.05 + a * (s ? 1.25 : 0.8), 1.5 + b]), m, near, Z, LINEN[3]);
    beast(MOUNT, 0.82, 1.06, JET[1], 0.036);
    beast(CLOAK, 0.8, 1.08, VELVET[4], 0.044);
    inlay(K, steps(5, (t) => [0.7 + Math.cos(t * 5.2) * 0.075, 1.68 + Math.sin(t * 5.2) * 0.085]), near, Z, LINEN[2]);
    inlay(K, [[0.6, 1.72], [0.8, 1.74], [0.82, 1.7], [0.75, 1.84], [0.68, 1.82]], (a, b) => go(near(a, b), Z, 0.006), Z, JET[0]);
    stroke(K, [[1.06, 1.62], [0.2, 1.3]], 0.022, near, Z, SILVER[4]);
    beast(DOG, -0.12, 0.72, 0xa8683a);
    beast(DOG, 0.36, 0.62, 0xc89058, 0.046, 0.92);
  } else {
    land(0, 0x2a3c4c, 0.018);
    land(1, LEAF[3], 0.054);
    const tower = (x, half, y0, y1, tip, tone) => {
      inlay(K, [[x - half, y0], [x + half, y0], [x + half, y1], [x - half, y1]], put(0.04), Z, tone);
      inlay(K, [[x - half * 1.35, y1], [x + half * 1.35, y1], [x, tip]], put(0.042), Z, 0x54405c);
      stroke(K, [[x, tip - 0.02], [x, tip + 0.09]], 0.014, put(0.042), Z, GILT[4]);
      for (let q = 0; q < 3; q++) { const y = y1 - 0.1 - q * 0.22; if (y > y0 + 0.2) inlay(K, [[x - 0.025, y - 0.05], [x + 0.025, y - 0.05], [x + 0.025, y + 0.02], [x, y + 0.055], [x - 0.025, y + 0.02]], put(0.046), Z, h1(q, Math.round(x * 20)) > 0.3 ? 0xffc860 : JET[1]); }
    };
    const x = -0.35;
    inlay(K, [[x - 0.7, 0.6], [x + 0.7, 0.6], [x + 0.7, 1.36], ...steps(9, (t) => [x + 0.7 - t * 1.4, 1.36 + (Math.round(t * 9) % 2 ? 0.07 : 0)]), [x - 0.7, 1.36]], put(0.03), Z, JET[3]);
    for (const [a, half, y1, tip] of [[x - 0.72, 0.13, 1.56, 1.92], [x + 0.72, 0.13, 1.6, 1.98], [x - 0.4, 0.1, 1.74, 2.12], [x + 0.38, 0.11, 1.86, 2.2]]) tower(a, half, 0.7, y1, tip, JET[3]);
    tower(x, 0.19, 0.7, 2.0, 2.36, JET[4]);
    inlay(K, [[x - 0.09, 0.78], [x + 0.09, 0.78], [x + 0.09, 0.98], [x, 1.1], [x - 0.09, 0.98]], put(0.05), Z, 0xffc860);
    // The road down from its gate, trees on either hand, bats over it.
    inlay(K, [[x - 0.06, 0.62], [x + 0.06, 0.62], [x + 0.34, 0.52], [x + 0.3, 0.44], [x + 0.62, 0.3], [x + 0.2, 0.3], [x + 0.1, 0.42], [x + 0.12, 0.5]], put(0.058), Z, GILT[2]);
    for (let k = 0; k < 10; k++) {
      const X = [-1.42, -1.24, -1.08, 0.5, 0.68, 0.86, 1.04, 1.2, 1.36, 1.46][k];
      const y = hill(X, 1) - 0.12;
      const h = 0.36 + h1(k, 5) * 0.26;
      for (let q = 0; q < 3; q++) inlay(K, [[X - 0.1 + q * 0.025, y + h * (0.1 + q * 0.26)], [X + 0.1 - q * 0.025, y + h * (0.1 + q * 0.26)], [X, y + h * (0.52 + q * 0.26)]], put(0.058 + q * 0.002), Z, LEAF[2 + q]);
    }
    for (const [X, y, s] of [[0.56, 2.1, 1], [0.34, 2.28, 0.7], [1.3, 1.62, 0.8]]) inlay(K, [[-0.16, 0.05], [-0.07, 0.02], [-0.02, 0.05], [0.02, 0.05], [0.07, 0.02], [0.16, 0.05], [0.09, -0.04], [0, -0.06], [-0.09, -0.04]].map(([a, b]) => [X + a * s, y + b * s]), put(0.03), Z, JET[0]);
  }
  // Flowers in the grass.
  for (let k = 0; k < 22; k++) {
    const x = l + 0.1 + (r - l - 0.2) * ((k + h1(k, 3) * 0.8) / 22);
    const v = 0.36 + h1(k, 4) * (hill(x, 1) - 0.46);
    inlay(K, [[x - 0.03, v], [x, v - 0.03], [x + 0.03, v], [x, v + 0.03]], near, Z, pick([LINEN[4], ROSE[3], GILT[4], 0x8aa0d8], k, 6));
  }
  // The fringe.
  for (let k = 0; k < 30; k++) K.bar([-w + ((k + 0.5) / 30) * w * 2, -tall + 0.01, wave(-w + ((k + 0.5) / 30) * w * 2)], [-w + ((k + 0.5) / 30) * w * 2 + (h1(k, 8) - 0.5) * 0.03, -tall - 0.15, wave(-w + ((k + 0.5) / 30) * w * 2)], 0.05, 0.02, GILT[k % 3 ? 3 : 4], { to: [1.3, 1], up: Z, stuff: SKIN.CLOTH, skip: 'nfbd' });
  return pieces(K);
}

/* ------------------------------------------------------------ the family ------------------------------------------------------------ */

const COATS = [VELVET, JET, [0x0c141e, 0x1c2a3c, 0x2a4058, 0x3a5878, 0x4c7090, 0x7a9cb8], [0x180e20, 0x2c1c38, 0x44285a, 0x5c3a78, 0x7c5498, 0xa680c0], [0x0e1a12, 0x1c3022, 0x284632, 0x3a6046, 0x54805e, 0x86a88a]];
/** An oval as an outline: `n` corners, `a` by `b` about (x, y), from t0 to t1 of a turn. */
const oval = (x, y, a, b, n = 12, t0 = 0, t1 = 1) => Array.from({ length: n + (t1 - t0 < 1 ? 1 : 0) }, (_, k) => { const q = (t0 + ((t1 - t0) * k) / n) * TAU; return [x + Math.cos(q) * a, y + Math.sin(q) * b]; });

/** Someone of the house in a gilded frame, painted against the dark. Its middle is at y 0. */
export function buildPortrait(seed) {
  const [K, G] = trio(seed);
  K.vary = 0.02;
  const [w, tall] = [0.72, 0.95];
  const coat = pick(COATS, seed, 5);
  const hair = pick([JET[1], 0xd0c8c0, 0x6a2c18, OAK[2], 0xe8e0d8], seed, 7);
  const lady = h1(seed, 9) > 0.5;
  const s = h1(seed, 11) > 0.5 ? 1 : -1;
  const at = (d) => (x, y) => [x * s, y, d];
  const lay = (P, d, c, stuff = SKIN.BARE) => inlay(K, P, at(d), Z, c, { stuff });
  // The dark behind them, lightest about the head.
  const back = pick([0x5a4438, 0x3c4a48, 0x4a3a4c, 0x58503a], seed, 12);
  shell(K, 6, 6, (i, j) => [(i / 3 - 1) * (w - 0.16), (j / 3 - 1) * (tall - 0.16), 0.03], null, { stuff: SKIN.BARE, side: -1, paint: (i, j) => mix(back, 0x14100f, Math.min(1, Math.hypot((i - 3) / 3.4, (j - 3.9) / 4))) });
  const skin = pick([0xe4d6cc, 0xdcccc6, 0xead8c4], seed, 13);
  const [cx, cy] = [0.02, 0.26];
  // Shoulders, coat and sleeves.
  const broad = lady ? 0.36 : 0.44;
  lay([[-broad, -0.74], [-broad - 0.03, -0.42], [-broad + 0.05, -0.16], [-0.12, 0.02], [0.12, 0.02], [broad - 0.02, -0.16], [broad + 0.05, -0.42], [broad + 0.04, -0.74]], 0.036, coat[2], SKIN.CLOTH);
  lay([[-broad + 0.02, -0.74], [-broad + 0.02, -0.42], [-broad + 0.09, -0.18], [-0.12, 0], [-0.04, -0.2], [-0.05, -0.74]], 0.04, coat[3], SKIN.CLOTH);
  lay([[-0.06, -0.74], [-0.05, -0.24], [0.04, -0.24], [0.07, -0.74]], 0.044, coat[4], SKIN.CLOTH);
  if (lady) {
    lay([[-0.2, -0.04], [-0.08, 0.05], [0.1, 0.05], [0.22, -0.05], [0.12, -0.2], [0, -0.25], [-0.12, -0.19]], 0.048, shade(skin, 0.92));
    stroke(K, oval(0.01, 0.0, 0.17, 0.15, 8, 0.55, 0.95), 0.03, at(0.054), Z, GILT[4], { stuff: SKIN.BRASS });
    lay(oval(0.01, -0.16, 0.04, 0.05, 6), 0.058, ROSE[3]);
  } else {
    // A fall of lace, a chain of office over it.
    for (let k = 0; k < 3; k++) lay([[-0.11 + k * 0.015, 0.05 - k * 0.09], [0.13 - k * 0.015, 0.05 - k * 0.09], [0.1 - k * 0.01, -0.07 - k * 0.09], [0.01, -0.12 - k * 0.09], [-0.08 + k * 0.01, -0.07 - k * 0.09]], 0.052 - k * 0.002, LINEN[4 - k], SKIN.CLOTH);
    for (const q of [-1, 1]) stroke(K, [[q * 0.26, -0.14], [q * 0.2, -0.36], [0.01, -0.5]], 0.028, at(0.055), Z, GILT[3], { stuff: SKIN.BRASS });
    lay(oval(0.01, -0.53, 0.06, 0.06, 7), 0.058, ROSE[2]);
  }
  // Hair behind, neck, face with its one lit side, hair over the brow.
  if (lady) lay([[cx - 0.24, cy - 0.42], [cx - 0.26, cy - 0.06], [cx - 0.2, cy + 0.2], [cx, cy + 0.3], [cx + 0.2, cy + 0.2], [cx + 0.25, cy - 0.06], [cx + 0.2, cy - 0.38], [cx + 0.1, cy - 0.2], [cx - 0.1, cy - 0.2]], 0.05, shade(hair, 0.8), SKIN.ROPE);
  else lay(oval(cx, cy + 0.04, 0.2, 0.23, 10), 0.046, shade(hair, 0.8), SKIN.ROPE);
  lay([[-0.065, 0.02], [0.075, 0.02], [0.09, 0.16], [-0.06, 0.16]], 0.054, shade(skin, 0.74));
  const face = [[0, -0.2], [0.07, -0.17], [0.125, -0.06], [0.14, 0.06], [0.11, 0.17], [0, 0.21], [-0.11, 0.17], [-0.14, 0.06], [-0.125, -0.06], [-0.07, -0.17]].map(([a, b]) => [cx + a, cy + b]);
  lay(face, 0.06, skin);
  lay([[0.03, -0.195], [0.07, -0.17], [0.125, -0.06], [0.14, 0.06], [0.11, 0.17], [0.06, 0.19], [0.075, 0.03], [0.05, -0.08]].map(([a, b]) => [cx + a, cy + b]), 0.064, shade(skin, 0.78));
  lay([[-0.012, 0.05], [0.014, 0.05], [0.035, -0.055], [-0.012, -0.06]].map(([a, b]) => [cx + a, cy + b]), 0.068, shade(skin, 0.86));
  for (const q of [-1, 1]) {
    lay([[-0.036, 0], [0, 0.017], [0.036, 0], [0, -0.012]].map(([a, b]) => [cx + q * 0.062 + a, cy + 0.035 + b]), 0.068, 0xf4ece6);
    const e = seed % 4 === 0 ? 0xc02030 : JET[0];
    lay([[-0.012, -0.012], [0.012, -0.012], [0.012, 0.014], [-0.012, 0.014]].map(([a, b]) => [cx + q * 0.062 + a, cy + 0.036 + b]), 0.071, e);
    stroke(K, [[cx + q * 0.02, cy + 0.072], [cx + q * 0.065, cy + 0.084], [cx + q * 0.108, cy + 0.066]], 0.016, at(0.07), Z, shade(hair, 0.7));
  }
  lay([[-0.045, 0], [-0.015, 0.012], [0, 0.006], [0.015, 0.012], [0.045, 0], [0, -0.018]].map(([a, b]) => [cx + a, cy - 0.105 + b]), 0.07, lady ? ROSE[2] : VELVET[3]);
  if (lady) {
    lay([[-0.15, 0.0], [-0.13, 0.17], [0, 0.25], [0.13, 0.17], [0.15, 0.0], [0.09, 0.13], [0, 0.175], [-0.09, 0.13]].map(([a, b]) => [cx + a, cy + b]), 0.073, hair, SKIN.ROPE);
    for (const q of [-1, 1]) stroke(K, [[cx + q * 0.15, cy + 0.06], [cx + q * 0.2, cy - 0.14], [cx + q * 0.16, cy - 0.34]], (t) => 0.075 - t * 0.03, at(0.073), Z, hair, { stuff: SKIN.ROPE });
  } else {
    lay([[-0.17, -0.05], [-0.18, 0.12], [-0.08, 0.25], [0.08, 0.26], [0.18, 0.12], [0.17, -0.05], [0.13, 0.08], [0.05, 0.15], [0, 0.1], [-0.05, 0.15], [-0.13, 0.08]].map(([a, b]) => [cx + a, cy + b]), 0.073, hair, SKIN.ROPE);
    if (h1(seed, 14) > 0.4) lay([[-0.1, -0.1], [-0.05, -0.085], [0, -0.09], [0.05, -0.085], [0.1, -0.1], [0.06, -0.2], [0, -0.27], [-0.06, -0.2]].map(([a, b]) => [cx + a, cy + b]), 0.066, shade(hair, 0.9), SKIN.ROPE);
  }
  // What is in their hand: a cup or a rose.
  lay([[0.16, -0.74], [0.12, -0.56], [0.2, -0.46], [0.3, -0.5], [0.34, -0.74]], 0.058, coat[3], SKIN.CLOTH);
  lay([[0.1, -0.5], [0.12, -0.42], [0.22, -0.4], [0.24, -0.48], [0.18, -0.54]], 0.062, skin);
  if (h1(seed, 15) > 0.5) lay([[0.1, -0.24], [0.26, -0.24], [0.24, -0.33], [0.19, -0.37], [0.19, -0.5], [0.16, -0.5], [0.16, -0.37], [0.12, -0.33]], 0.066, GILT[4], SKIN.BRASS);
  else {
    stroke(K, [[0.18, -0.52], [0.16, -0.32]], 0.016, at(0.066), Z, LEAF[4]);
    bloom(K, [0.16 * s, -0.27, 0.07], Z, 0.06, seed, { far: true });
  }
  // The frame, carved at its corners and over the top; a name on a plate.
  framed(K, oblong(w, tall), [[0, 0], [0, 0.1, GILT[1]], [0.035, 0.13, GILT[4]], [0.07, 0.1, GILT[3]], [0.13, 0.15, GILT[3]], [0.155, 0.13, GILT[4]], [0.165, 0.04, GILT[1]]]);
  K.of(SKIN.BRASS);
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (let k = 0; k < 4; k++) {
    const q = Math.atan2(b, a) + (k - 1.5) * 0.62 + Math.PI;
    K.next();
    blade(K, [a * (w - 0.05), b * (tall - 0.05), 0.145], [Math.cos(q), Math.sin(q), 0.08], Z, 0.22, 0.11, GILT[4], 0.3);
  }
  for (let k = 0; k < 7; k++) {
    const q = Math.PI * (0.06 + (k / 6) * 0.88);
    K.next();
    blade(K, [0, tall - 0.06, 0.15], [Math.cos(q), Math.sin(q), 0.05], Z, 0.17 + Math.sin(q) * 0.11, 0.1, GILT[k % 2 ? 3 : 4], 0.3);
  }
  K.of();
  K.orb([0, tall - 0.03, 0.15], [0.06, 0.06, 0.04], ROSE[2], { rows: 4, sides: 7, stuff: SKIN.MARBLE });
  K.box(-0.2, -tall + 0.03, 0.12, 0.2, -tall + 0.14, 0.17, GILT[4], { stuff: SKIN.BRASS, skip: 'a' });
  return pieces(K, G);
}

/* ------------------------------------------------------------ looking-glasses ------------------------------------------------------------ */

/**
 * What is in the glass, which is not this room: a paler hall going away, light slanting across it, a candle a long way
 * down and, when `man`, somebody. `shape` is the pane's outline, `y0` to `y1` its height, `put(x, y, d)` places it.
 */
function beyond(J, G, shape, y0, y1, put, out, seed, man) {
  const H = y1 - y0;
  const fill = (P, d, color, on = J) => { const Q = clip(shape, P); if (Q) { on.next(); on.of(SKIN.ICE).face(Q.map(([x, y]) => put(x, y, d)), out, color); on.of(); } };
  const tone = [0x2c3a5c, 0x384c70, 0x44598a, 0x4c6690, 0x5a769e, 0x6a86b4, 0x7a96c4];
  for (let k = 0; k < 7; k++) fill([[-9, y0 + (H * k) / 7], [9, y0 + (H * k) / 7], [9, y0 + (H * (k + 1)) / 7], [-9, y0 + (H * (k + 1)) / 7]], 0, tone[k]);
  // Its floor, in squares that run to one point, and the piers of it.
  const far = y0 + H * 0.3;
  for (let k = -3; k < 4; k++) for (let q = 0; q < 2; q++) if ((k + q) & 1) {
    const [a, b] = q ? [0.5, 1] : [0, 0.5];
    const at = (x, t) => [x * 0.5 * (1 - t * 0.72), y0 + (far - y0) * t];
    fill([at(k, a), at(k + 1, a), at(k + 1, b), at(k, b)], 0.004, q ? 0x5c749c : 0x6a82a8);
  }
  for (const s of [-1, 1]) for (const [x, w] of [[0.86, 0.2], [0.42, 0.1]]) fill([[s * x - w / 2, far - (x - 0.42) * 0.7], [s * x + w / 2, far - (x - 0.42) * 0.7], [s * x + w / 2, y0 + H * 0.82], [s * x - w / 2, y0 + H * 0.82]].map((p) => p), 0.004, 0x31415f);
  const o = seed * 0.31;
  for (let k = -1; k < 3; k++) {
    const x = k * 1.7 - (o % 1.7);
    const bar = (a, w, c) => fill([[x + a + 1.6, y0 - 0.6], [x + a + w + 1.6, y0 - 0.6], [x + a + w - 1.9, y1 + 0.6], [x + a - 1.9, y1 + 0.6]], 0.008, c, G);
    bar(0, 0.17, 0xb4cdec);
    bar(0.24, 0.07, 0x86a4d2);
  }
  if (man) {
    const [mx, my] = [0.2, far - 0.1];
    const q = Math.min(1, H / 4) * 1.25;
    inlay(J, [[-0.2, 0], [0.2, 0], [0.17, 0.7], [0.24, 1.0], [0.16, 1.22], [0.05, 1.27], [0.09, 1.4], [0.06, 1.52], [-0.06, 1.52], [-0.09, 1.4], [-0.05, 1.27], [-0.16, 1.22], [-0.24, 1.0], [-0.17, 0.7]].map(([a, b]) => [mx + a * q, my + b * q]), (x, y) => put(x, y, 0.012), out, 0x1a2036, { stuff: SKIN.DARK });
  }
  const [fx, fy] = [-0.34, y0 + H * 0.56];
  for (const [r, c, d] of [[0.13, 0x8a94b0, 0.01], [0.05, FLAME, 0.013], [0.022, HEART, 0.015]]) inlay(G, [[0, 1.7], [0.7, 0.3], [0.6, -0.6], [0, -1], [-0.6, -0.6], [-0.7, 0.3]].map(([a, b]) => [fx + a * r, fy + b * r]), (x, y) => put(x, y, d), out, c, { stuff: SKIN.BARE });
}

/** A looking-glass in a gilded frame as tall as a door and half as tall again; what is in it is not this room. */
export function buildGlass(seed = 1, w = 1.05, tall = 4) {
  const [K, G] = trio(seed + 5);
  const line = roundPath(w, tall - w, { jamb: 1, n: 14, y0: 0.42 });
  const inside = offset(line, -0.03);
  beyond(G, G, inside, 0.42, tall, (x, y, d) => [x, y, 0.03 + d], Z, seed, seed % 2 === 1);
  framed(K, (e) => offset(line, 0.26 - e), [[0, -0.08], [0, 0.12, GILT[1]], [0.05, 0.2, GILT[4]], [0.1, 0.13, GILT[2]], [0.2, 0.22, GILT[3]], [0.27, 0.17, GILT[4]], [0.29, 0.03, GILT[1]]], { closed: false });
  // Leaves of gilt along the hollow of it.
  const path = offset(line, 0.11);
  const len = [0];
  for (let k = 1; k < path.length; k++) len.push(len[k - 1] + Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]));
  const on = (l) => { let k = 1; while (k < path.length - 1 && len[k] < l) k++; const t = (l - len[k - 1]) / (len[k] - len[k - 1]); return [path[k - 1][0] + (path[k][0] - path[k - 1][0]) * t, path[k - 1][1] + (path[k][1] - path[k - 1][1]) * t]; };
  const L = len[len.length - 1];
  const N = Math.round(L / 0.26);
  K.of(SKIN.BRASS);
  for (let k = 0; k < N; k++) {
    const l = (k + 0.5) * (L / N);
    const [a, b] = [on(l - 0.02), on(l + 0.02)];
    const s = l < L / 2 ? 1 : -1;
    const f = unit([(b[0] - a[0]) * s, (b[1] - a[1]) * s, 0]);
    for (const q of [-1, 1]) {
      K.next();
      blade(K, [a[0], a[1], 0.18], unit([f[0] - f[1] * q * 0.75, f[1] + f[0] * q * 0.75, 0.12]), Z, 0.25, 0.12, GILT[q > 0 ? 4 : 3], 0.3);
    }
  }
  K.of();
  // Its foot, and the shell and rose at its head.
  string(K, w * 2 + 0.56, 0.42, 0, 0.24, 0, GILT[2], { z: 0.12, slope: 0.2, under: false, stuff: SKIN.BRASS });
  string(K, w * 2 + 0.44, 0.34, 0.24, 0.16, 0.05, GILT[4], { z: 0.1, slope: 0.6, under: false, stuff: SKIN.BRASS });
  for (let k = 0; k < 9; k++) {
    const a = Math.PI * (0.02 + (k / 8) * 0.96);
    K.next();
    K.of(SKIN.BRASS);
    blade(K, [0, tall + 0.1, 0.2], [Math.cos(a), Math.sin(a), 0.12], Z, 0.32 + Math.sin(a) * 0.1, 0.17, GILT[k % 2 ? 3 : 4], 0.35);
  }
  K.of();
  bloom(K, [0, tall + 0.13, 0.26], Z, 0.17, seed);
  return pieces(K, G);
}

/** Three metres of looking-glass on both sides of a gilded frame a metre thick. Runs along z. */
export function buildMirrorRun(seed = 1, tall = 4.2) {
  const [K, G] = trio(seed);
  const B = SKIN.BRASS;
  K.box(-0.5, 0, -1.5, 0.5, 0.26, 1.5, JET[2], { stuff: SKIN.MARBLE, skip: 'n' });
  K.box(-0.46, 0.26, -1.5, 0.46, 0.36, 1.5, GILT[3], { stuff: B, skip: 'n' });
  for (const s of [-1, 1]) {
    // Each side is a frame of its own, its picture sunk in it.
    const at = (z, y, d) => [s * d, y, -s * z];
    const M = { next: () => K.next(), of: (...a) => { K.of(...a); return M; }, face: (P, n, c, o) => K.face(P.map(([a, b, d]) => at(a, b, d)), [s * n[2], n[1], -s * n[0]], c, o) };
    beyond(K, G, oblong(1.34, (tall - 0.72) / 2, 0.52 + (tall - 0.72) / 2)(0), 0.52, tall - 0.2, (x, y, d) => at(x, y, 0.27 + d), [s, 0, 0], seed + (s > 0 ? 0 : 2), (seed + (s > 0 ? 1 : 0)) % 2 === 0);
    framed(M, oblong(1.5, (tall - 0.36) / 2, 0.36 + (tall - 0.36) / 2), [[0, 0.36], [0.05, 0.42, GILT[4]], [0.09, 0.36, GILT[2]], [0.14, 0.38, GILT[4]], [0.17, 0.27, GILT[2]]]);
    for (let k = 0; k < 18; k++) {
      const up = k < 12;
      const q = k % 2 ? 1 : -1;
      const p = up ? [q * 1.41, 0.7 + Math.floor(k / 2) * ((tall - 1) / 6)] : [q * (0.3 + Math.floor((k - 12) / 2) * 0.4), tall - 0.09];
      K.next();
      K.of(B);
      blade(K, at(p[0], p[1], 0.38), up ? [0.12 * s, 1, 0] : [0.12 * s, 0, s * q], [s, 0, 0], 0.34, 0.13, GILT[4], 0.3);
      K.of();
    }
    bloom(K, at(0, tall + 0.06, 0.45), [s, 0.2, 0], 0.17, seed + s);
  }
  // The end of it, panelled, with the house's crescent.
  for (const s of [-1, 1]) {
    K.next();
    K.of(B).face([[-0.36, 0.36, s * 1.5], [0.36, 0.36, s * 1.5], [0.36, tall, s * 1.5], [-0.36, tall, s * 1.5]], [0, 0, s], GILT[2], { rims: [1, 1, 1, 1] });
    for (const [y, hh] of [[1.15, 0.6], [tall - 1.2, 1.0]]) {
      const M = { next: () => K.next(), of: (...a) => { K.of(...a); return M; }, face: (P, n, c, o) => K.face(P.map(([a, b, d]) => [a * s, b, s * d]), [n[0] * s, n[1], s * n[2]], c, o) };
      framed(M, oblong(0.27, hh, y), [[0, 1.5], [0.03, 1.53, GILT[4]], [0.06, 1.505, GILT[3]]]);
      K.face([[-0.2, y - hh + 0.07, s * 1.503], [0.2, y - hh + 0.07, s * 1.503], [0.2, y + hh - 0.07, s * 1.503], [-0.2, y + hh - 0.07, s * 1.503]], [0, 0, s], JET[2], { stuff: SKIN.MARBLE });
    }
    crescent(K, [0, tall - 1.2, s * 1.505], [s, 0, 0], UP, 0.15, GILT[4], { deep: 0.02 });
  }
  K.box(-0.44, tall, -1.5, 0.44, tall + 0.1, 1.5, GILT[4], { stuff: B });
  K.box(-0.38, tall + 0.1, -1.5, 0.38, tall + 0.18, 1.5, GILT[3], { stuff: B, skip: 'n' });
  for (const z of [-1, 0, 1]) K.turn([0, tall + 0.17, z], 'y', [[0.13, 0], [0.07, 0.05, GILT[3]], [0.05, 0.1, GILT[4]], [0.15, 0.2, GILT[3]], [0.15, 0.28, GILT[4]], [0.05, 0.4, GILT[4]], [0, 0.46, GILT[4]]], { sides: 7, stuff: B });
  return pieces(K, G);
}

/* ------------------------------------------------------------ curtains ------------------------------------------------------------ */

/** Curtains of oxblood velvet drawn to either side and tied, `w` across; hung from y 0 to the floor `tall` below. */
export function buildDrapes(w = 3, tall = 5) {
  const [K] = trio(Math.round(w * 10));
  const h = w / 2;
  const tie = 0.62;
  const C = SKIN.CLOTH;
  const V = [0, 0.25, 0.48, tie - 0.012, tie + 0.012, 0.7, 1];
  const folds = w > 2.5 ? 5 : 4;
  const nu = folds * 4;
  const wide = (v) => (v < tie ? h * (1 - (v / tie) ** 1.6 * 0.7) : h * (0.3 + ((v - tie) / (1 - tie)) ** 0.7 * 0.22));
  for (const s of [-1, 1]) {
    const deep = (i) => Math.cos((i / nu) * folds * TAU);
    shell(K, nu, V.length - 1, (i, j) => {
      const v = V[j];
      const t = i / nu;
      const near = Math.max(0, 1 - Math.abs(v - tie) / 0.2);
      // From its own side in to the edge that was drawn back.
      return [s * (h - wide(v) * t), -v * tall, 0.17 + deep(i) * 0.1 * (1 - near * 0.5) + near * Math.sin(t * Math.PI) * 0.1];
    }, null, { stuff: C, side: -s, smooth: 0.7, paint: (i, j) => (i > nu - 2 ? GILT[3] : mix(VELVET[1], VELVET[4], 0.5 + deep(i) * 0.42 - (V[j] > 0.9 ? 0.1 : 0))) });
    // The rope that ties it, and its tassel.
    const [x0, x1, y] = [h + 0.02, h - wide(tie) - 0.03, -tie * tall];
    K.line(steps(7, (t) => [s * (x0 + (x1 - x0) * t), y + 0.1 - t * 0.14, 0.13 + Math.sin(t * Math.PI) * 0.22]), 0.035, (t, j) => GILT[j & 1 ? 3 : 4], { sides: 4, stuff: SKIN.ROPE });
    K.turn([s * (x1 + 0.12), y - 0.02, 0.36], [0, -1, 0], [[0.02, 0], [0.025, 0.2, GILT[3]], [0.07, 0.26, GILT[4]], [0.04, 0.32, GILT[2]], [0.085, 0.58, GILT[3]]], { sides: 6, stuff: C });
  }
  // The pelmet: a gilt cornice, three swags under it and a tail at each of their ends, all fringed.
  string(K, w + 0.24, 0.52, 0.04, 0.12, 0.02, GILT[2], { z: 0.2, slope: 0, stuff: SKIN.BRASS });
  string(K, w + 0.24, 0.52, 0.16, 0.14, 0.08, GILT[4], { z: 0.2, slope: 0.4, stuff: SKIN.BRASS });
  const n = w > 2.5 ? 3 : 2;
  const half = h + 0.12;
  const step = (half * 2) / n;
  for (let k = 0; k < n; k++) shell(K, 8, 4, (i, j) => {
    const t = i / 8;
    const q = Math.sin(t * Math.PI);
    return [-half + (k + t) * step, 0.06 - (j / 4) * (0.16 + q * 0.52), 0.4 + (j % 2 ? 0.05 : 0) * q + (j / 4) * 0.05];
  }, (i, j) => (j === 3 ? GILT[4] : VELVET[j % 2 ? 2 : 3]), { stuff: C, smooth: 0.5 });
  for (let k = 0; k <= n; k++) {
    const x = -half + k * step;
    K.cloth(4, 2, (i, j) => [x + (i - 2) * (0.07 + j * 0.018), 0.06 - j * (0.3 + (i % 2) * 0.03) - (j === 2 ? (2 - Math.abs(i - 2)) * 0.1 : 0), 0.46 + (i % 2) * 0.05], (i, j) => (i % 2 ? VELVET[3] : VELVET[j ? 3 : 4]), { thin: 0, out: Z, stuff: C });
  }
  return pieces(K);
}

/* ------------------------------------------------------------ a card on a stand ------------------------------------------------------------ */

/** A little stand of silver with a card on it, a name on the card in silver ink; a candle beside it. Faces +z. */
export function buildCardStand() {
  const [K, G] = trio(17);
  const S = SKIN.BRASS;
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094 + 0.52;
    const on = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    K.line([on(0.04, 0.3), on(0.14, 0.26), on(0.2, 0.12), on(0.28, 0.04), on(0.34, 0.05)], (t) => 0.036 - t * 0.012, SILVER[3], { sides: 5, stuff: S });
  }
  K.turn([0, 0.2, 0], 'y', [[0.02, 0], [0.07, 0.05, SILVER[3]], [0.035, 0.14, SILVER[4]], [0.03, 0.4, SILVER[3]], [0.075, 0.46, SILVER[4]], [0.03, 0.53, SILVER[4]], [0.03, 0.9, SILVER[3]], [0.09, 0.96, SILVER[4]]], { sides: 7, stuff: S });
  // The rest, leaning back, with a lip to hold the card.
  const lean = -Math.atan(1 / 0.9);
  K.in([0, 1.24, 0], { yaw: 0, pitch: lean }, () => {
    framed(K, oblong(0.42, 0.34), [[0, -0.05], [0, 0.0, SILVER[2]], [0.03, 0.03, SILVER[4]], [0.08, 0, SILVER[3]]], { stuff: S });
    K.box(-0.37, -0.29, -0.05, 0.37, 0.29, -0.012, SILVER[1], { stuff: S, skip: 'nfbd' });
    K.box(-0.44, -0.38, -0.03, 0.44, -0.33, 0.09, SILVER[3], { stuff: S });
    K.cloth(4, 1, (i, j) => [(i / 2 - 1) * 0.33, -0.3 + j * 0.56, 0.02 + (i === 0 || i === 4 ? 0.02 : 0)], LINEN[5], { thin: 0, out: Z, stuff: SKIN.BARE });
    framed(K, oblong(0.27, 0.22, -0.02), [[0, 0.026], [0.012, 0.026, SILVER[2]]], { stuff: SKIN.BARE });
    // A name, in a hand with loops to it.
    stroke(K, steps(34, (t) => [-0.2 + t * 0.4 + Math.sin(t * 38) * 0.018, 0.03 + Math.cos(t * 38) * 0.045 * (t < 0.12 ? 1.7 : 1)]), 0.012, (x, y) => [x, y, 0.027], Z, SILVER[0], { stuff: SKIN.BARE });
    stroke(K, [[-0.16, -0.06], [0, -0.075], [0.17, -0.055]], 0.008, (x, y) => [x, y, 0.027], Z, SILVER[1], { stuff: SKIN.BARE });
    bloom(K, [0, -0.15, 0.028], Z, 0.045, 2, { far: true });
  });
  K.line([[0.06, 0.98, 0], [0.26, 0.96, 0], [0.42, 1.0, 0], [0.43, 1.1, 0]], 0.018, SILVER[3], { sides: 4, stuff: S, ends: false });
  K.turn([0.43, 1.08, 0], 'y', [[0.02, 0], [0.08, 0.04, SILVER[4]], [0, 0.05, SILVER[2]]], { sides: 7, stuff: S });
  taper(K, G, [0.43, 1.125, 0], 0.24, 0.036, { sides: 6 });
  return pieces(K, G);
}
