import { hash3, mix, shade } from '../../../engine/voxel.js';
import { SKIN } from '../../joinery.js';
import { candle } from '../../furnish.js';
import { archPts, archRing } from '../../falenstineKit.js';
import { Wall } from '../../houseKit.js';
import { grownAll } from '../../grownMesh.js';
import { join } from '../../plantKit.js';
import * as T from '../../treeKit.js';
import { bent, blanket, creeper, cushion, fern, GILT, landing, MOSS, pieces, polar, rubble, TAU, toadstool, trio, wrap } from '../pieceKit.js';

/** What the jungle has left standing in the Verdant Ruins. */

const ROCK = [0x8a937c, 0x7c8670, 0x97a088, 0x737d68];
const JOINT = 0x3f4838;
const BARK = 0x7a5a3a;
const TEAL = 0x2f8f8a;
const DARK = 0x20271c;
const O = [0, 0, 0];
const bark = (a, b, s = 1) => shade(BARK, 0.78 + hash3(a, b, s, 62) * 0.34);

/** One very old tree: a bole like a tower, roots that broke the flags, a hollow in it where somebody keeps a light. */
export function oldtree({ r }) {
  const [K, G] = trio(41);
  // The bole: buttressed at the foot, fluted all the way up, snapped off at the top long ago.
  const [nu, nv] = [48, 15];
  const R = (y, a) => r * (0.5 + 0.42 * Math.exp(-y / 0.7) - y * 0.018) * (1 + 0.13 * Math.sin(a * 5 + y * 0.7) + 0.05 * Math.sin(a * 13 - y * 1.1) - (hash3(Math.round((a / TAU) * nu) % nu, 0, 0, 64) > 0.6 ? 0.045 : 0));
  const top = (i) => 4.95 + Math.sin((i / nu) * TAU + 1) * 0.5 + (hash3(i % nu, 0, 0, 4) - 0.5) * 0.7;
  const rows = [0, 0.2, 0.45, 0.72, 0.98, 1.25, 1.52, 1.8, 2.08, 2.5, 2.95, 3.4, 3.85, 4.3, 4.7, 9];
  const P = (i, j) => { const a = (i / nu) * TAU; const y = Math.min(rows[j], j === nv ? top(i) : 99); return [Math.cos(a) * R(y, a), y, Math.sin(a) * R(y, a)]; };
  // The two hollows, one each side, so neither gate has the better view.
  const open = (i, j) => {
    const a = ((i + 0.5) / nu) * TAU;
    const y = (rows[j] + rows[j + 1]) / 2;
    return [Math.PI / 2, -Math.PI / 2].some((m) => { const d = Math.atan2(Math.sin(a - m), Math.cos(a - m)) * R(y, m); return Math.hypot(d / 0.4, (y - 1.4) / 0.64) < 1; });
  };
  wrap(K, nu, nv, P, (i, j) => shade(bark(i, j >> 1), 0.82 + (Math.sin((i / nu) * TAU * 13) + 1) * 0.12), { skip: open });
  // What the break left: a rotten well with a rim of splinters.
  for (let i = 0; i < nu; i++) {
    const [p, q] = [P(i, nv), P(i + 1, nv)];
    const w = (v, k, y) => [v[0] * k, y, v[2] * k];
    K.of(SKIN.END).face([p, q, w(q, 0.76, q[1] - 0.12), w(p, 0.76, p[1] - 0.12)], [0, 1, 0], i % 3 ? 0xc49a64 : 0xa87f4e, { rims: [1, 0, 0, 0] });
    K.of(SKIN.WOOD, [0, 1, 0]).face([w(p, 0.76, p[1] - 0.12), w(q, 0.76, q[1] - 0.12), w(q, 0.7, 4.2), w(p, 0.7, 4.2)], [-p[0], 0.2, -p[2]], 0x4a3420);
  }
  K.of();
  K.disc([0, 4.25, 0], 'y', R(4.25, 0) * 0.8, 0x33271a, { sides: 14, stuff: SKIN.DARK });
  fern(K, [0.1, 4.3, 0.1], 0.9, 7, 3);
  for (const s of [-1, 1]) {
    const at = (a, k, z) => [Math.cos(a) * 0.44 * k, 1.4 + Math.sin(a) * 0.7 * k, s * z];
    const zR = R(1.4, (s * Math.PI) / 2);
    // Its lip has healed over in a thick roll; inside it goes back into the dark, warm with candlelight.
    K.line(Array.from({ length: 19 }, (_, k) => at((k / 18) * TAU, 1, zR + 0.02 - Math.abs(Math.cos((k / 18) * TAU)) * 0.05)), (t) => 0.11 + Math.sin(t * 20) * 0.014, 0x9a7650, { sides: 7, stuff: SKIN.BARK, ends: '' });
    for (let k = 0; k < 14; k++) { const [a, b] = [(k / 14) * TAU, ((k + 1) / 14) * TAU]; K.next(); K.of(SKIN.DARK).face([at(a, 1, zR), at(b, 1, zR), at(b, 0.9, 0.42), at(a, 0.9, 0.42)], [-Math.cos((a + b) / 2), -Math.sin((a + b) / 2), 0], 0x6a4526, { tones: [1, 1, 0.8, 0.8] }); }
    K.of();
    for (let k = 0; k < 8; k++) {
      const h = (t) => 0.72 + t * 1.36;
      const w = (t) => 0.44 * Math.sqrt(Math.max(0, 1 - ((h(t) - 1.4) / 0.7) ** 2));
      const [a, b] = [k / 8, (k + 1) / 8];
      G.face([[-w(a), h(a), s * 0.44], [w(a), h(a), s * 0.44], [w(b), h(b), s * 0.44], [-w(b), h(b), s * 0.44]], [0, 0, s], mix(0xffc860, 0x6a2c0c, Math.min(1, k / 6.5)));
    }
    for (const [x, h] of [[-0.18, 0.26], [0.04, 0.36], [0.2, 0.2]]) candle(K, G, [x, 0.86, s * (zR - 0.2)], { h, r: 0.05, flameH: 0.16 });
  }
  // Roots, over the flags and under them again, each splitting in two.
  for (let q = 0; q < 9; q++) {
    const a = (q / 9) * TAU + 0.3;
    const far = r * (0.95 + hash3(q, 1, 0, 9) * 0.05);
    const b = a + (hash3(q, 2, 0, 9) - 0.5) * 0.7;
    K.line(bent(polar(a, r * 0.46, 1.25), polar(a, r * 0.8, 0.5), polar(b, far, -0.03), 9), (t) => 0.25 * (1 - t * 0.68), (t) => shade(BARK, 0.8 + Math.sin(t * 11 + q) * 0.1), { sides: 7, stuff: SKIN.BARK });
    K.line(bent(polar(a, r * 0.72, 0.42), polar(a - 0.25, r * 0.88, 0.34), polar(a - 0.42, r * 0.98, -0.03), 6), (t) => 0.13 * (1 - t * 0.6), shade(BARK, 0.9), { sides: 6, stuff: SKIN.BARK });
  }
  // Boughs, forking, and the leaves they carry.
  const F = T.layer(0.25, -4.6, 4.6, 3, 9.6, -4.6, 4.6);
  const masses = [];
  const ends = [];
  for (const [a, y, len, up, thick] of [[0.4, 3.7, 1.7, 2.7, 0.3], [2.5, 4.2, 1.6, 2.9, 0.3], [4.5, 3.2, 1.75, 1.9, 0.26], [5.5, 4.4, 1.2, 2.6, 0.2]]) {
    const end = polar(a, r * 0.4 + len, y + up);
    const way = bent(polar(a, r * 0.25, y - 0.1), polar(a, r * 0.55 + len * 0.8, y + 0.5), end, 10);
    K.line(way, (t) => thick * (1 - t * 0.66) * (1 + 0.05 * Math.sin(t * 19)), (t) => shade(BARK, 0.84 + Math.sin(t * 13) * 0.1), { sides: 9, stuff: SKIN.BARK });
    K.turn(way[0], way[2].map((v, k) => v - way[0][k]), [[thick * 1.5, 0], [thick * 1.24, 0.12, BARK], [thick * 0.98, 0.3, BARK]], { sides: 10, stuff: SKIN.BARK });
    for (const [t, da, l, h] of [[0.55, 0.6, 1.1, 1.3], [0.7, -0.7, 0.9, 0.9]]) {
      const p = way[Math.round(t * 10)];
      const e = [p[0] + Math.cos(a + da) * l, p[1] + h, p[2] + Math.sin(a + da) * l];
      K.line(bent(p, [p[0] + Math.cos(a + da) * l * 0.7, p[1] + h * 0.3, p[2] + Math.sin(a + da) * l * 0.7], e, 6), (q) => thick * 0.42 * (1 - q * 0.6), shade(BARK, 0.92), { sides: 6, stuff: SKIN.BARK });
      masses.push({ c: e, rx: da > 0 ? 1.05 : 0.8, ry: da > 0 ? 0.6 : 0.48, s: masses.length });
      ends.push(e);
    }
    masses.push({ c: [end[0] * 0.95, end[1], end[2] * 0.95], rx: 1.45, ry: 0.86, s: masses.length });
  }
  masses.sort((a, b) => a.c[1] - b.c[1]);
  const leaf = (x, y, z, v) => shade(mix(0x2a7238, 0x86c454, Math.max(0, Math.min(1, 0.42 + v * 0.42 + (hash3(x >> 1, y >> 1, z >> 1, 66) - 0.5) * 0.34))), v < -0.3 ? 0.8 : 1);
  for (const M of masses) T.leafMass(F, M.c[0], M.c[1], M.c[2], M.rx, M.ry, M.rx, leaf, 60 + M.s);
  const S = T.leafSprays(F, masses, { seed: 67, per: 3.6, len: 0.46, w: 0.26, droop: 1.2 });
  // Shelves of fungus climbing one side, each lit from under.
  for (let q = 0; q < 10; q++) {
    const y = 0.95 + q * 0.36;
    const a = 3.5 + q * 0.34;
    const w = 0.22 + (q % 3) * 0.06;
    K.in(polar(a, R(y, a) - 0.04, y), -a, () => G.in(polar(a, R(y, a) - 0.04, y), -a, () => {
      K.turn(O, 'y', [[w * 0.3, -w * 0.18], [w, 0, 0xcdb98a], [w * 0.98, w * 0.1, 0xf4e8c4], [w * 0.66, w * 0.3, 0xcaa874], [0, w * 0.4, 0x9a7448]], { sides: 12, stuff: SKIN.LEATHER, from: -0.25, to: 0.25 });
      G.turn(O, 'y', [[w * 0.28, -w * 0.22], [w * 0.9, -0.012, q % 2 ? 0x7affc8 : 0x58e8b0]], { sides: 12, from: -0.25, to: 0.25 });
    }));
  }
  // Moss in the crooks and up the shaded side, creepers let down from the break and the boughs.
  for (let q = 0; q < 12; q++) { const a = q * 0.9 + 0.2; cushion(K.of(SKIN.LEAF), polar(a, r * 0.72, 0.36 + (q % 3) * 0.08), 0.26 + (q % 3) * 0.07, 0.14, q); }
  for (let q = 0; q < 9; q++) { const a = q * 0.7 + 0.25; const i = Math.round((a / TAU) * nu); const p = P(i, nv); creeper(K, [p[0] * 1.02, p[1] - 0.05, p[2] * 1.02], [Math.cos(a), 0, Math.sin(a)], 1.1 + hash3(q, 5, 0, 9) * 1.5, { seed: q, flower: 0xf0a0c8, size: 0.17 }); }
  for (const e of ends) creeper(K, [e[0], e[1] - 0.2, e[2]], [Math.cos(e[0]), 0, Math.sin(e[0])], 1.4, { seed: Math.round(e[0] * 9), size: 0.15 });
  K.of();
  for (let q = 0; q < 6; q++) toadstool(K, polar(q * 1.05 + 0.6, r * 0.93, 0), 0.16 + (q % 3) * 0.05, 0.09 + (q % 2) * 0.03, { seed: q });
  return join([...pieces(K, G), ...grownAll([T.entry(F)]), S.part()]);
}

/** A length of wall with its top gone: carved serpents along it, a window, and the jungle well into all of it. */
export function ruinwall({ hw, hd }, seed = 1) {
  const [K] = trio(seed + 43);
  const top = (x) => 2.75 + Math.sin(x * 1.5 + seed) * 0.7 + (hash3(Math.floor(x / 0.45 + 40), 0, seed, 2) - 0.3) * 1.1;
  const d = hd - 0.1;
  const at = hw * (seed % 2 ? -0.4 : 0.4);
  const lit = top(at) > 2.7;
  // A plinth of long stones, then courses right through the wall: a block shows its face on both sides.
  const row = (y0, y1, deep, long, shift, limit) => {
    const n = Math.max(2, Math.round((hw * 2) / long));
    for (let k = 0; k < n + 1; k++) {
      const j = (q) => Math.max(-hw, Math.min(hw, -hw + ((q - shift + (q > 0 && q < n ? (hash3(q, Math.round(y0 * 9), seed, 45) - 0.5) * 0.3 : 0)) / n) * hw * 2));
      const [x0, x1] = [j(k), j(k + 1)];
      if (x1 - x0 < 0.1) continue;
      const m = (x0 + x1) / 2;
      const h = limit ? limit(m) : 99;
      if (h < y0 + 0.16) continue;
      const y = Math.min(y1, h);
      // The window goes clean through.
      const cuts = lit && y0 < 2.86 && y1 > 2.0 ? [[x0, Math.min(x1, at - 0.32)], [Math.max(x0, at + 0.32), x1]].filter(([a, b]) => b - a > 0.06) : [[x0, x1]];
      for (const [a, b] of cuts) {
        const q = (i) => hash3(k * 3 + (a > m ? 1 : 0), Math.round(y0 * 10), seed, 46 + i) - 0.5;
        K.next();
        const [g, e, f] = [0.011, 0.018, deep + q(1) * 0.05];
        const back = deep + q(2) * 0.05;
        const broke = y < y1 || h < y1 + 0.3 ? 0.07 : 0;
        const c = shade(ROCK[Math.floor((q(0) + 0.5) * 4)], 0.94 + q(3) * 0.12);
        K.of(SKIN.STONE, 'x').hexa([[a + g, y0 + g, -back], [b - g, y0 + g, -back], [b - g, y0 + g, f], [a + g, y0 + g, f], [a + g + e * broke * 9, y - g - broke * hash3(k, 1, seed, 48), -back + broke], [b - g, y - g, -back + broke * 0.4], [b - g - broke * 0.6, y - g - broke * hash3(k, 2, seed, 48), f - broke], [a + g, y - g, f - broke * 0.3]], c, { skip: 'n' });
        K.of(SKIN.DARK).hexa([[a, y0, -deep + 0.05], [b, y0, -deep + 0.05], [b, y0, deep - 0.05], [a, y0, deep - 0.05], [a, y - 0.05, -deep + 0.05], [b, y - 0.05, -deep + 0.05], [b, y - 0.05, deep - 0.05], [a, y - 0.05, deep - 0.05]], JOINT, { skip: 'n' });
      }
    }
    K.of();
  };
  row(0, 0.3, hd, 0.95, 0);
  row(0.3, 0.64, d, 0.62, 0.5);
  row(0.64, 0.98, d, 0.62, 0);
  row(0.98, 1.3, d, 0.62, 0.5);
  row(1.38, 1.86, d - 0.06, 1.25, 0.3);
  for (let q = 0; q < 9; q++) row(1.94 + q * 0.33, 2.27 + q * 0.33, d, 0.62, (q % 2) * 0.5, top);
  for (const s of [-1, 1]) {
    // The serpent between its two bands: scaled, gold-eyed, going the length of the wall.
    for (const y of [1.3, 1.86]) K.box(-hw, y, s > 0 ? 0 : -hd + 0.02, hw, y + 0.08, s > 0 ? hd - 0.02 : 0, shade(ROCK[2], 1.1), { stuff: SKIN.STONE });
    const n = Math.round(hw * 15);
    const way = Array.from({ length: n + 1 }, (_, k) => { const x = -hw + 0.12 + (k / n) * (hw * 2 - 0.24); return [x, 1.62 + Math.sin(x * 4.2 + seed) * 0.13, s * (d - 0.035)]; });
    K.line(way, (t) => 0.082 * Math.min(1, 0.3 + t * 9, 0.62 + (1 - t) * 20), (t) => shade(0x4f8f74, Math.floor(t * n) % 2 ? 1.1 : 0.84), { sides: 8, stuff: SKIN.LEATHER });
    const head = way[n];
    K.orb([head[0] - 0.06, head[1] + 0.01, head[2] + s * 0.02], [0.15, 0.1, 0.09], 0x5fa484, { rows: 4, sides: 8, stuff: SKIN.LEATHER });
    K.orb([head[0] - 0.04, head[1] + 0.06, head[2] + s * 0.085], 0.026, GILT, { rows: 3, sides: 6, stuff: SKIN.BRASS });
    for (let x = -hw + 0.4; x < hw - 0.3; x += 0.75) K.turn([x, 1.62 - Math.sin(x * 4.2 + seed) * 0.13, s * (d - 0.06)], [0, 0, s], [[0.07, 0], [0.06, 0.03, shade(ROCK[2], 1.05)], [0.03, 0.03, shade(ROCK[2], 1.05)], [0, 0.015, GILT, SKIN.BRASS]], { sides: 8, stuff: SKIN.STONE });
    if (lit) archRing(K, new Wall([s * -hw, 0, s * (d - 0.02)], [s, 0, 0], hw * 2), archPts(hw + s * at, 2.0, 0.62, 0.92, 'point', 6), { t: 0.13, out: 0.05, back: -d, color: shade(ROCK[2], 1.08), foot: true, long: 0.4 });
    // Creepers from the top, thicker where the wall stands high; ferns and moss in the broken courses.
    for (let q = 0; q < 9; q++) {
      const x = -hw + 0.3 + ((q + hash3(q, s, seed, 49) * 0.7) / 9) * (hw * 2 - 0.5);
      if (lit && Math.abs(x - at) < 0.5) continue;
      creeper(K, [x, Math.min(4.3, top(x)) - 0.06, s * (d + 0.02)], [0, 0, s], 0.9 + hash3(q, s, seed, 50) * 1.6, { seed: q + seed * 7 + s, flower: 0xf0a0c8, size: 0.15 });
    }
    rubble(K, [hw, hd], 4, ROCK, { size: 0.17, seed: seed + s });
  }
  for (let q = 0; q < Math.round(hw * 4); q++) {
    const x = -hw + 0.28 + (q / Math.round(hw * 4 - 1)) * (hw * 2 - 0.56);
    if (hash3(q, 1, seed, 51) < 0.25) continue;
    const y = 1.94 + Math.floor((Math.min(4.6, top(x)) - 1.94 + 0.15) / 0.33) * 0.33;
    if (lit && Math.abs(x - at) < 0.42 && y < 3) continue;
    cushion(K.of(SKIN.LEAF), [x, Math.min(y, top(x)) - 0.03, 0], [0.38, d * 1.05], 0.13 + hash3(q, 2, seed, 51) * 0.06, q + seed);
    if (q % 4 === 1) fern(K, [x, Math.min(y, top(x)), 0], 0.5, 6, q);
  }
  for (const s of [-1, 1]) for (let q = 0; q < 4; q++) cushion(K.of(SKIN.LEAF), [-hw + 0.5 + q * ((hw * 2 - 1) / 3), 0.28, s * (hd - 0.09)], [0.34, 0.1], 0.09, q * 3 + s);
  K.of();
  return pieces(K);
}

/** A boulder under a root, moss on its back and toadstools round its foot. */
export function boulder({ r }) {
  const [K] = trio(47);
  // One great cut stone with two more fallen against it: flat faces and hard edges.
  K.chunk([0, 0.5, 0], [r * 1.02, 0.86, r * 1.0], ROCK[0], { n: 13, seed: 5, stuff: SKIN.STONE });
  K.chunk([r * 0.46, 0.34, r * 0.4], [r * 0.54, 0.6, r * 0.54], ROCK[2], { n: 10, seed: 8, stuff: SKIN.STONE });
  K.chunk([-r * 0.5, 0.26, -r * 0.4], [r * 0.5, 0.46, r * 0.52], ROCK[1], { n: 9, seed: 3, stuff: SKIN.STONE });
  const land = landing(K);
  for (const [x, z, w] of [[-0.05, -0.05, 0.6], [0.5, 0.46, 0.36], [-0.5, 0.42, 0.34], [0.3, -0.62, 0.34], [-0.62, -0.4, 0.3]]) blanket(K, land, x * r, z * r, w * r, { seed: Math.round(x * 9) + 9 });
  // The roots of whatever stood on it, gripping it still.
  const root = (pts, w) => {
    const way = [];
    // Over the edge it goes straight down the side and into the ground.
    pts.forEach(([x, z], k) => {
      const y = land(x * r, z * r);
      if (y != null) way.push([x * r, y + w * 0.55, z * r]);
      else if (k && way.length && way[way.length - 1][1] > 0) { const p = way[way.length - 1]; const d = Math.hypot(p[0], p[2]) || 1; for (const [q, h] of [[0.09, Math.max(0.12, p[1] * 0.45)], [0.16, -0.08]]) way.push([p[0] + (p[0] / d) * q, h, p[2] + (p[2] / d) * q]); }
      else if (!way.length && pts[k + 1] && land(pts[k + 1][0] * r, pts[k + 1][1] * r) != null) { const [u, v] = pts[k + 1]; const h = land(u * r, v * r); const d = Math.hypot(u, v); for (const [q, y1] of [[0.16, -0.08], [0.09, Math.max(0.12, h * 0.45)]]) way.push([u * r + (u / d) * q, y1, v * r + (v / d) * q]); }
    });
    K.line(way, (t) => w * (1 - Math.abs(t - 0.4) * 0.7), (t) => shade(BARK, 0.86 + Math.sin(t * 17) * 0.08), { sides: 7, stuff: SKIN.BARK });
  };
  const run = (a, b, bow, n = 22) => Array.from({ length: n + 1 }, (_, k) => { const t = k / n; const s = Math.sin(t * Math.PI) * bow + Math.sin(t * 9) * 0.035; return [a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) * s, a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) * s]; });
  root(run([-1.02, 0.3], [1.0, -0.3], 0.1, 30), 0.12);
  root(run([-0.1, 0.18], [0.3, 1.02], -0.16), 0.085);
  root(run([0.2, 0.02], [-0.32, -1.02], 0.14), 0.08);
  root(run([-0.4, 0.2], [-0.62, 0.84], 0.2), 0.06);
  for (let q = 0; q < 5; q++) { const a = q * 1.26 + 0.5; for (const [d, k] of [[0.9, 1], [0.84, 0.62]]) toadstool(K, polar(a + (1 - k) * 0.4, r * d, 0), 0.24 * k, 0.13 * k, { seed: q }); }
  for (let q = 0; q < 3; q++) fern(K, polar(q * 2.1 + 1.1, r * 0.82, 0.02), 0.42, 6, q);
  creeper(K, [r * 0.62, 1.05, -r * 0.42], [0.8, 0, -0.6], 0.8, { seed: 3, size: 0.12, flower: 0xf0a0c8 });
  K.of();
  return pieces(K);
}

/** A trunk down across the flags, hollow at one end, ferns and mushrooms living on it. */
export function log({ hw, hd }) {
  const [K, G] = trio(49);
  const R = hd - 0.05;
  const [nu, nv] = [26, 14];
  const rad = (a, x) => R - 0.02 + Math.sin(a * 9 + x * 0.8) * 0.03 + Math.sin(x * 2.3) * 0.012;
  const end = (i) => -hw + 0.08 + hash3(i % nu, 0, 0, 7) * 0.34;
  const X = (i, j) => (j === 0 ? end(i) : j === nv ? hw - 0.03 - hash3(i % nu, 1, 0, 7) * 0.1 : -hw + 0.42 + ((j - 1) / (nv - 2)) * (hw * 2 - 0.58));
  const P = (i, j, k = 1) => { const a = (i / nu) * TAU; const x = X(i, j); const q = rad(a, x) * k; return [x, R + Math.sin(a) * q, Math.cos(a) * q]; };
  const bald = (i, j) => Math.sin(j * 0.62 + 1) + Math.sin((i / nu) * TAU * 2 + 0.6) > 1.3;
  wrap(K, nu, nv, (i, j) => P(i, j, bald(i, j) ? 0.94 : 1), (i, j) => (bald(i, j) ? shade(0xcaa470, 0.9 + hash3(i, j, 0, 8) * 0.16) : bark(i, j >> 1, 2)));
  // Splintered at the far end, rotted out from the near one.
  for (let i = 0; i < nu; i++) {
    const c = (j, k, dx = 0) => { const p = P(i + j[0], j[1], k); return [p[0] + dx, p[1], p[2]]; };
    K.next();
    K.of(SKIN.END).face([c([0, 0], 1), c([1, 0], 1), [-hw + 0.46, R, 0]], [-1, 0, 0], i % 2 ? 0xc9a06a : 0xb08850, { tones: [1.1, 1.1, 0.7] });
    K.face([c([0, nv], 1), c([1, nv], 1), c([1, nv], 0.72, -0.05), c([0, nv], 0.72, -0.05)], [1, 0, 0], i % 2 ? 0xc09258 : 0xa87c46, { rims: [1, 0, 1, 0] });
    K.of(SKIN.DARK).face([c([0, nv], 0.72, -0.05), c([1, nv], 0.72, -0.05), c([1, nv], 0.6, -1), c([0, nv], 0.6, -1)], [0.2, -Math.sin((i / nu) * TAU), -Math.cos((i / nu) * TAU)], 0x5a4028, { tones: [1, 1, 0.4, 0.4] });
  }
  K.of();
  K.disc([hw - 1.05, R, 0], 'x', R * 0.62, 0x17120c, { sides: 14, stuff: SKIN.DARK });
  // A pair of eyes a long way in.
  for (const z of [-0.07, 0.07]) G.orb([hw - 0.86, R - 0.06, z], [0.012, 0.03, 0.026], 0xffd24a, { rows: 3, sides: 6 });
  K.line(bent([-hw * 0.42, R * 1.6, 0], [-hw * 0.4, R * 2.3, 0], [-hw * 0.26, R * 2 + 0.55, 0.14], 5), (t) => 0.14 - t * 0.05, BARK, { sides: 8, stuff: SKIN.BARK, ends: '' });
  K.turn([-hw * 0.26, R * 2 + 0.54, 0.14], [0.3, 1, 0.2], [[0.09, -0.02], [0.07, 0.03, 0xd8b078], [0.03, 0.1, 0xc9a06a], [0, 0.03, 0xb08850]], { sides: 8, stuff: SKIN.END, smooth: false });
  K.of(SKIN.LEAF);
  for (let q = 0; q < 9; q++) {
    const x = -hw + 0.5 + q * ((hw * 2 - 0.9) / 8);
    const z = (hash3(q, 1, 0, 52) - 0.5) * 0.34;
    if (Math.abs(x + hw * 0.4) > 0.16) K.mound(x, z, [0.34, 0.27], 0.1 + hash3(q, 2, 0, 52) * 0.05, MOSS, { seed: q, y: R + Math.sqrt(R * R - z * z) - 0.07, rings: 2, sides: 9, hem: 0.12 });
  }
  K.of();
  for (const [x, z, h] of [[-hw + 0.7, 0.3, 0.24], [-hw + 0.95, 0.36, 0.15], [hw - 1.3, -0.32, 0.22], [hw - 1.08, -0.36, 0.13], [hw * 0.2, -0.3, 0.17], [hw * 0.08, 0.34, 0.2]]) toadstool(K, [x, R + Math.sqrt(Math.max(0, R * R - z * z)) - 0.08, z], h, h * 0.62, { seed: Math.round(x * 9) });
  fern(K, [hw * 0.55, R * 1.94, 0], 0.62, 8, 2);
  fern(K, [-hw * 0.72, R * 1.94, -0.05], 0.42, 6, 4);
  for (const [x, s] of [[-hw * 0.1, 1], [hw * 0.36, -1], [hw * 0.8, 1]]) creeper(K, [x, R * 1.5, s * R * 0.92], [0, 0, s], 0.55, { seed: Math.round(x * 5) + 3, size: 0.11, flower: 0xf0a0c8 });
  for (let q = 0; q < 6; q++) { const s = q % 2 ? 1 : -1; const x = -hw * 0.6 + q * 0.22; K.in([x, R * (0.7 + q * 0.06), s * R * 0.97], s > 0 ? -Math.PI / 2 : Math.PI / 2, () => K.turn(O, 'y', [[0.04, -0.03], [0.13, 0, 0xcdb98a], [0.12, 0.02, 0xf4e8c4], [0, 0.05, 0x9a7448]], { sides: 10, stuff: SKIN.LEATHER, from: -0.25, to: 0.25 })); }
  return pieces(K, G);
}

/** A god nobody remembers, still watching: a great head on a stepped altar, its crown of feathers half there. */
export function idol({ r }) {
  const [K, G] = trio(51);
  const S = SKIN.STONE;
  const c = ROCK[2];
  K.masonry(-r, 0, -r * 0.94, r, 0.24, r * 0.94, ROCK, { row: 0.24, long: 0.5, out: 0.02, mortar: JOINT, stuff: S, seed: 3, top: ROCK[1] });
  K.box(-r + 0.1, 0.24, -r * 0.84, r - 0.1, 0.46, r * 0.84, shade(ROCK[2], 1.05), { stuff: S });
  // The head: a great block with its corners taken off, narrowing to the jaw.
  const ring = (y, w, z, q) => [[-w + q, -z], [w - q, -z], [w, -z + q], [w, z - q], [w - q, z], [-w + q, z], [-w, z - q], [-w, -z + q]].map(([x, e]) => [x, y, e]);
  const tiers = [ring(0.46, 0.68, 0.52, 0.14), ring(0.9, 0.76, 0.58, 0.16), ring(1.7, 0.8, 0.62, 0.17), ring(2.62, 0.77, 0.6, 0.17)];
  for (let t = 0; t < 3; t++) { K.next(); K.of(S, 'x'); for (let k = 0; k < 8; k++) { const j = (k + 1) % 8; const [a, b] = [tiers[t], tiers[t + 1]]; K.face([a[k], a[j], b[j], b[k]], [a[k][0] + a[j][0], 0, a[k][2] + a[j][2]], shade(ROCK[(t + 2) % 4], 0.98), { rims: [1, 1, 1, 1] }); } }
  K.of();
  const z = 0.6;
  // Brow, nose, cheeks, all cut proud of the face.
  for (const s of [-1, 1]) {
    K.bar([s * 0.02, 2.24, z + 0.12], [s * 0.76, 2.4, z - 0.02], 0.24, 0.24, shade(c, 1.1), { up: [0, 1, 0], stuff: S, to: [0.7, 0.8] });
    K.orb([s * 0.54, 1.46, z - 0.06], [0.23, 0.28, 0.2], shade(c, 1.04), { rows: 6, sides: 10, stuff: S });
    // The eye: a deep pit, fire a long way back in it, a heavy lid.
    K.turn([s * 0.42, 1.96, z - 0.02], 'z', [[0.27, 0], [0.24, 0.09, shade(c, 1.12)], [0.19, 0.09, shade(c, 1.12)], [0.17, 0.02, DARK, SKIN.DARK], [0, 0.02, DARK, SKIN.DARK]], { sides: 10, stuff: S, squash: 0.78, smooth: false, spin: 0.05 });
    G.turn([s * 0.42, 1.95, z + 0.004], 'z', [[0.13, 0], [0.1, 0.05, 0xff9a1e], [0.04, 0.07, 0xffc83c], [0, 0.072, 0xfff0b0]], { sides: 10, squash: 0.8 });
    // Ears, pulled long, a gold drop through each.
    K.box(s * 0.76, 1.3, -0.16, s * 0.96, 2.28, 0.22, shade(c, 0.98), { stuff: S });
    K.box(s * 0.95, 1.7, -0.08, s * 0.99, 2.16, 0.14, shade(c, 0.8), { stuff: S });
    K.turn([s * 0.88, 1.02, 0.04], 'y', [[0, 0], [0.09, 0.05, GILT], [0.13, 0.15, GILT], [0.06, 0.28, GILT], [0.03, 0.34, GILT]], { sides: 9, stuff: SKIN.BRASS });
    K.line(bent([s * 0.14, 1.36, z + 0.1], [s * 0.42, 1.36, z + 0.1], [s * 0.56, 0.98, z - 0.02], 6), 0.045, shade(c, 1.1), { sides: 6, stuff: S });
  }
  K.hexa([[-0.26, 1.34, z - 0.04], [0.26, 1.34, z - 0.04], [0.2, 1.38, z + 0.28], [-0.2, 1.38, z + 0.28], [-0.1, 2.24, z - 0.04], [0.1, 2.24, z - 0.04], [0.09, 2.2, z + 0.14], [-0.09, 2.2, z + 0.14]], shade(c, 1.1), { skip: '', stuff: S });
  for (const s of [-1, 1]) K.orb([s * 0.2, 1.44, z + 0.14], [0.1, 0.09, 0.13], shade(c, 1.04), { rows: 4, sides: 8, stuff: S });
  // A mouth with teeth, and the tongue put out.
  K.box(-0.54, 0.74, z - 0.06, 0.54, 1.26, z + 0.08, shade(c, 1.06), { stuff: S });
  K.box(-0.44, 0.86, z + 0.06, 0.44, 1.16, z + 0.09, DARK, { stuff: SKIN.DARK, keep: true });
  for (const [k, x] of [-0.34, -0.2, 0.2, 0.34].entries()) K.bar([x, 1.17, z + 0.1], [x, k % 3 ? 1.02 : 0.92, z + 0.1], 0.11, 0.05, 0xe6dfca, { up: [0, 0, 1], stuff: SKIN.BONE, to: [k % 3 ? 0.8 : 0.3, 1] });
  K.line([[0, 1.0, z + 0.05], [0, 0.97, z + 0.2], [0, 0.78, z + 0.26], [0, 0.56, z + 0.22]], (t) => 0.13 - t * 0.02, 0xb8604e, { sides: 8, stuff: S });
  // The crown: a gold band set with jade, and feathers of stone in a fan, one of them gone.
  for (const [y0, y1, g, col, sk] of [[2.62, 2.7, 0.07, GILT, SKIN.BRASS], [2.7, 2.88, 0.02, shade(GILT, 0.8), SKIN.BRASS], [2.88, 2.96, 0.08, GILT, SKIN.BRASS]]) K.box(-0.79 - g, y0, -0.62 - g, 0.79 + g, y1, 0.64 + g, col, { stuff: sk });
  for (let k = 0; k < 7; k++) K.box(-0.71 + k * 0.215, 2.72, 0.65, -0.58 + k * 0.215, 2.86, 0.69, k % 2 ? 0xc8483a : TEAL, { stuff: SKIN.CLAY });
  for (let q = -3; q <= 3; q++) {
    const lean = q * 0.24;
    const tall = 1.36 - Math.abs(q) * 0.1;
    K.in([q * 0.21, 2.93, 0.12 - Math.abs(q) * 0.03], { roll: -lean }, () => {
      const L = q === 2 ? [[-0.12, 0], [0.12, 0], [0.13, 0.34], [0.03, 0.26], [-0.04, 0.42], [-0.13, 0.3]] : [[-0.09, 0], [0.09, 0], [0.16, tall * 0.55], [0.13, tall * 0.84], [0, tall], [-0.13, tall * 0.84], [-0.16, tall * 0.55]];
      K.next();
      K.of(S, 'y');
      const m = [0, L[L.length >> 1][1] * 0.5];
      for (const s of [-1, 1]) L.forEach((p, k) => { const e = L[(k + 1) % L.length]; const y = (p[1] + e[1]) / 2 / tall; K.face([[...m, s * 0.1], [...p, s * 0.045], [...e, s * 0.045]], [(p[0] + e[0]) * 0.5, 0.1, s], q !== 2 && y > 0.66 ? (y > 0.9 ? GILT : TEAL) : shade(ROCK[(q + 4) % 4], k % 2 ? 1.06 : 0.94), { rims: [0, 1, 0] }); });
      L.forEach((p, k) => { const e = L[(k + 1) % L.length]; if (k) K.face([[...p, -0.045], [...e, -0.045], [...e, 0.045], [...p, 0.045]], [p[0] + e[0], p[1] + e[1] - m[1] * 2, 0], shade(ROCK[1], 0.9)); });
      K.box(-0.018, 0.05, 0.05, 0.018, (q === 2 ? 0.25 : tall * 0.6), 0.115, shade(ROCK[3], 0.72), { stuff: S });
      K.of();
    });
  }
  for (const x of [-0.5, 0.5]) { candle(K, G, [x, 0.46, 0.74], { h: 0.24, r: 0.07, flameH: 0.16 }); candle(K, G, [x * 1.34, 0.46, 0.72], { h: 0.14, r: 0.05, flameH: 0.13 }); }
  K.of(SKIN.LEAF);
  for (const [x, y, w, d, k] of [[-0.6, 2.95, -0.3, 0.24, 1], [0.5, 2.95, -0.36, 0.26, 2], [-0.82, 0.23, 0.72, 0.18, 3], [0.8, 0.23, -0.6, 0.2, 4], [-0.78, 0.45, -0.5, 0.16, 5], [0.9, 2.27, 0.02, 0.12, 6], [-0.9, 2.27, 0.02, 0.12, 7]]) cushion(K, [x, y, w], d, 0.1, k);
  for (const [x, w, ox, oz, l] of [[-0.86, -0.2, -1, 0, 1.4], [0.87, -0.3, 1, 0, 1.1], [0.34, -0.7, 0, -1, 1.7], [-0.36, -0.7, 0, -1, 1.2]]) creeper(K, [x, 2.92, w], [ox, 0, oz], l, { seed: Math.round(l * 10), flower: 0xf0a0c8, size: 0.13 });
  fern(K, [-0.86, 0.24, -0.7], 0.42, 6, 3);
  rubble(K, [r, r * 0.94], 4, ROCK, { size: 0.1, seed: 53 });
  return pieces(K, G);
}
