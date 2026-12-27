import { hash3, mix, shade } from '../../engine/voxel.js';
import { Joiner, SKIN, pieces } from '../joinery.js';
import { flame } from '../furnish.js';
import { grownAll } from '../grownMesh.js';
import { join } from '../plantKit.js';
import * as T from '../treeKit.js';
import { TAU, bent, fern, polar, trio, wrap } from './pieceKit.js';

/** What lies about on the floor of a coliseum and grows out of its stands. */

const O = [0, 0, 0];

/** Two or three stones no bigger than a fist, broken off something, `tones` their colours. */
export function pebble(tones, seed, stuff = SKIN.STONE) {
  const K = new Joiner(seed + 80);
  for (let k = 0; k < 3; k++) {
    const r = [0.15, 0.09, 0.06][k] * (0.85 + hash3(k, 1, seed, 871) * 0.4);
    const p = k ? polar(k * 2.3 + seed, 0.18 + k * 0.03, r * 0.4) : [0, r * 0.42, 0];
    K.chunk(p, [r, r * 0.72, r * 0.86], tones[(k + seed) % tones.length], { n: k ? 5 : 7, seed: seed * 5 + k, stuff });
  }
  return pieces(K);
}

/** A rose somebody threw down for a champion, its stem across the sand. */
export function rose() {
  const K = new Joiner(85);
  K.in([0, 0.05, 0], { pitch: 1.1 }, () => {
    for (const [n, r, y, c, w] of [[5, 0.12, 0, 0xb8263c, 0.1], [5, 0.085, 0.02, 0xd8324a, 0.085], [3, 0.045, 0.04, 0xff5a70, 0.06]]) for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + r * 9;
      const [s, t] = [[-Math.sin(a), 0, Math.cos(a)], [Math.cos(a), 0, Math.sin(a)]];
      const P = (u, q, h) => [t[0] * q + s[0] * u, y + h, t[2] * q + s[2] * u];
      K.of(SKIN.CLOTH).cloth(2, 1, (i, j) => P((i - 1) * w * (j ? 1 : 0.4), j ? r : r * 0.3, j ? 0.09 - (i === 1 ? 0 : 0.02) : 0), c, { out: [t[0], 0.4, t[2]], thin: 0.006, back: 0.8 });
    }
    K.of(SKIN.LEAF).turn([0, -0.03, 0], 'y', [[0.02, 0], [0.05, 0.03, 0x3f8a3a], [0.03, 0.06, 0x3f8a3a]], { sides: 5 });
  });
  K.of(SKIN.LEAF).line([[0, 0.05, -0.02], [0.03, 0.025, -0.18], [-0.02, 0.02, -0.36], [0.04, 0.02, -0.5]], 0.011, 0x3a7a34, { sides: 4 });
  for (const [z, a] of [[-0.2, 0.4], [-0.33, 2.7]]) K.leaf({ at: [0, 0.025, z], yaw: a, up: 0.5, down: -0.1, len: 0.13, w: [0.03, 0.07, 0.04, 0.01], color: 0x4a9a40 });
  K.of();
  return pieces(K);
}

/** Cinders that have rolled away from the fire, still alight on one side. */
export function ember() {
  const [K, G] = trio(87);
  for (const [x, z, r, c] of [[0, 0, 0.07, 0xffb236], [-0.11, 0.05, 0.05, 0xff6a1a], [0.06, 0.12, 0.042, 0xff4a14]]) {
    K.chunk([x, r * 0.3, z], [r * 1.15, r * 0.7, r], 0x2a2024, { n: 5, seed: Math.round(r * 99), stuff: SKIN.DARK });
    G.chunk([x + 0.012, r * 0.62, z], [r * 0.8, r * 0.5, r * 0.72], c, { n: 5, seed: Math.round(r * 99) + 1, stuff: SKIN.BARE });
  }
  return pieces(K, G);
}

/** A huddle of candles run together at the foot, burning with the dead's own fire. */
export function candles() {
  const [K, G] = trio(89);
  K.mound(0, 0, [0.26, 0.2], 0.05, [0xd8ccae, 0xe6dabc], { seed: 2, rings: 2, sides: 9 });
  for (const [x, z, h, r] of [[-0.13, 0.02, 0.26, 0.05], [0.03, -0.05, 0.42, 0.055], [0.16, 0.05, 0.16, 0.05], [0.02, 0.12, 0.13, 0.045]]) {
    K.turn([x, 0, z], 'y', [[r * 1.6, 0], [r * 1.15, 0.03, 0xe0d4b6], [r, h, 0xefe5ca], [r * 0.4, h - 0.015, 0xfff4da]], { sides: 7, stuff: SKIN.BONE });
    K.line([[x + r, h - 0.02, z], [x + r * 1.15, h * 0.55, z + 0.01]], (t) => 0.01 + t * 0.01, 0xf6ecd4, { sides: 4, stuff: SKIN.BONE });
    flame(G, [x, h, z], 0.12, 0.036, [0x46e6a8, 0x9affdc, 0xe8fff6], { tongues: 1 });
  }
  return pieces(K, G);
}

/** What lies in an open grave: a coffin with its lid pushed off from inside. Two and a half metres by four. */
export function coffin() {
  const [K, G] = trio(91);
  const wood = [0x5a4030, 0x4a3324, 0x664632];
  // The floor of the pit: turned earth, clods and stones.
  K.box(-1.28, -0.1, -2, 1.28, 0.1, 2, 0x3f2f24, { stuff: SKIN.EARTH ?? SKIN.STONE, skip: 'b' });
  for (let k = 0; k < 22; k++) { const [x, z] = [(hash3(k, 1, 0, 91) - 0.5) * 2.3, (hash3(k, 2, 0, 91) - 0.5) * 3.7]; const r = 0.09 + hash3(k, 3, 0, 91) * 0.12; K.chunk([x, 0.1, z], [r, r * 0.6, r], k % 5 ? 0x4a382a : 0x6a6674, { n: 6, seed: k }); }
  // The box itself: six-sided, broad at the shoulder, of boards bound in iron.
  const cx = -0.16;
  const L = [[-0.42, -1.72], [0.42, -1.72], [0.78, -0.72], [0.5, 1.66], [-0.5, 1.66], [-0.78, -0.72]];
  const at = (k, q, y) => { const [x, z] = L[((k % 6) + 6) % 6]; return [cx + x * q, y, z * (1 - (1 - q) * 0.5)]; };
  for (let k = 0; k < 6; k++) {
    const n = [L[k][1] - L[(k + 1) % 6][1], 0, L[(k + 1) % 6][0] - L[k][0]].map((v) => -v);
    for (let q = 0; q < 3; q++) {
      const [y0, y1] = [0.12 + q * 0.23, 0.345 + q * 0.23];
      K.next();
      K.of(SKIN.WOOD, [L[(k + 1) % 6][0] - L[k][0], 0, L[(k + 1) % 6][1] - L[k][1]]);
      K.face([at(k, 1, y0), at(k + 1, 1, y0), at(k + 1, 1.03, y1), at(k, 1.03, y1)], n, wood[(k + q) % 3], { rims: [1, 1, 1, 1] });
      K.face([at(k, 0.9, y0), at(k + 1, 0.9, y0), at(k + 1, 0.93, y1), at(k, 0.93, y1)], n.map((v) => -v), shade(wood[(k + q) % 3], 0.6));
    }
    K.of(SKIN.WOOD);
    K.face([at(k, 1.03, 0.805), at(k + 1, 1.03, 0.805), at(k + 1, 0.93, 0.805), at(k, 0.93, 0.805)], [0, 1, 0], shade(wood[k % 3], 1.25), { rims: [1, 1, 1, 1] });
    K.rod(at(k, 1.03, 0.1), at(k, 1.05, 0.82), 0.045, 0x4a4d57, { sides: 6, stuff: SKIN.IRON });
  }
  // The light that is all there is in it.
  G.face([0, 1, 2, 3, 4, 5].map((k) => at(k, 0.9, 0.3)), [0, 1, 0], 0x3fd89c);
  G.face([0, 1, 2, 3, 4, 5].map((k) => at(k, 0.62, 0.34)), [0, 1, 0], 0x8affd4);
  for (let k = 0; k < 6; k++) G.face([at(k, 0.89, 0.3), at(k + 1, 0.89, 0.3), at(k + 1, 0.9, 0.56), at(k, 0.9, 0.56)], [-at(k, 1, 0)[0] - at(k + 1, 1, 0)[0] + cx * 2, 0, -at(k, 1, 0)[2] - at(k + 1, 1, 0)[2]], 0x1f8a64);
  // The lid, thrown over to one side, split where something struck it from beneath.
  K.in([0.62, 0.84, 0.18], { yaw: -0.24, roll: -0.36 }, () => {
    const P = (k, q, y) => { const p = at(k, q, y); return [p[0] - cx, y, p[2]]; };
    for (const [y, s] of [[0.07, 1], [-0.02, -1]]) for (let b = 0; b < 4; b++) {
      const [x0, x1] = [-0.8 + b * 0.4 + 0.006, -0.8 + (b + 1) * 0.4 - 0.006];
      const end = (x) => { const a = Math.abs(x); return [a <= 0.42 ? -1.74 : -1.74 + ((a - 0.42) / 0.37) * 1.02, a <= 0.5 ? 1.68 : 1.68 - ((a - 0.5) / 0.29) * 2.4]; };
      const [a, c] = [end(Math.max(-0.79, x0)), end(Math.min(0.79, x1))];
      const m = (x0 + x1) / 2;
      const e = end(m);
      const cut = b === 2 ? 0.5 : 0;
      K.next();
      K.of(SKIN.WOOD, 'z').face([[Math.max(-0.79, x0), y, a[0]], [m, y, e[0] + cut * 0.4], [Math.min(0.79, x1), y, c[0] + cut], [Math.min(0.79, x1), y, c[1]], [m, y, e[1]], [Math.max(-0.79, x0), y, a[1]]], [0, s, 0], shade(wood[b % 3], s > 0 ? 1.15 : 0.7), { rims: [1, 1, 1, 1, 1, 1] });
    }
    for (let k = 0; k < 6; k++) K.of(SKIN.WOOD).face([P(k, 1.02, -0.02), P(k + 1, 1.02, -0.02), P(k + 1, 1.02, 0.07), P(k, 1.02, 0.07)], [P(k, 1, 0)[0] + P(k + 1, 1, 0)[0], 0, P(k, 1, 0)[2] + P(k + 1, 1, 0)[2]], wood[1], { rims: [1, 0, 1, 0] });
    K.of();
    K.box(-0.055, 0.07, -1.1, 0.055, 0.115, 0.5, 0xb0a890, { stuff: SKIN.BRASS });
    K.box(-0.3, 0.07, -0.72, 0.3, 0.115, -0.6, 0xb0a890, { stuff: SKIN.BRASS });
    for (const z of [-1.35, 1.2]) K.box(-0.52, 0.07, z - 0.05, 0.52, 0.09, z + 0.05, 0x4a4d57, { stuff: SKIN.IRON });
  });
  // One hand has already found the rim.
  const bone = 0xe2d8c0;
  const h = [cx - 0.74, 0.86, 0.1];
  K.rod([cx - 0.5, 0.5, 0.16], h, 0.04, bone, { sides: 5, stuff: SKIN.BONE });
  K.orb(h, [0.08, 0.05, 0.09], bone, { rows: 3, sides: 6, stuff: SKIN.BONE });
  for (let k = 0; k < 4; k++) K.line([[h[0] - 0.04, 0.87, h[2] - 0.07 + k * 0.05], [h[0] - 0.13, 0.86, h[2] - 0.08 + k * 0.055], [h[0] - 0.16, 0.76, h[2] - 0.08 + k * 0.055]], 0.017, bone, { sides: 4, stuff: SKIN.BONE });
  return pieces(K, G);
}

/** What grows along the foot of a wall: a fern a metre high in its crown, or one of the broad-leaved kind (`wide`). */
export function undergrowth(seed, wide = false) {
  const K = new Joiner(seed + 90);
  if (!wide) {
    fern(K, [0, 0.02, 0], 1.08, 9, seed);
    fern(K, [0, 0.05, 0], 0.7, 6, seed + 3);
  } else for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + seed + hash3(k, 1, seed, 98) * 0.5;
    const l = 0.85 + hash3(k, 2, seed, 98) * 0.4;
    K.of(SKIN.LEAF).leaf({ at: [0, 0.02, 0], yaw: a, up: 1.3, down: -0.35, len: l, w: [0.03, 0.05, 0.2, 0.34, 0.3, 0.14].map((w) => w * 0.8), color: (t) => mix(seed % 2 ? 0x2b7d3a : 0x1f6c42, 0x74c058, t * 0.6 + hash3(k, 3, seed, 98) * 0.25), rib: 0xa8d880, point: true });
  }
  return pieces(K.of());
}

/** A big old tree seen over the top of the stands: a stout bole and heaped leaves. Fifteen metres to its top. */
export function canopy(seed) {
  const K = new Joiner(seed + 95);
  const bark = 0x6a5038;
  const lean = seed * 0.33;
  const way = bent(O, [lean, 5, -0.5], [-0.5, 10, lean], 9);
  wrap(K, 12, 9, (i, j) => { const a = (i / 12) * TAU; const r = (1.05 - j * 0.055 + Math.max(0, 1 - j) * 0.5) * (1 + 0.12 * Math.sin(a * 4 + j * 0.6)); return [way[j][0] + Math.cos(a) * r, way[j][1], way[j][2] + Math.sin(a) * r]; }, (i, j) => shade(bark, 0.8 + hash3(i, 0, seed, 95) * 0.3));
  const pal = [[0x1f6436, 0x78bc52], [0x1c5e46, 0x66b878], [0x35692e, 0xa0c856]][seed % 3];
  const F = T.layer(0.5, -6, 6, 7, 16.5, -6, 6);
  const masses = [];
  for (let k = 0; k < 7; k++) {
    const a = k * 1.05 + seed;
    const d = k ? 2.7 + hash3(k, 1, seed, 96) * 0.5 : 0;
    const c = [Math.cos(a) * d, k ? 10.6 + (k % 3) * 1.25 : 12.6, Math.sin(a) * d];
    masses.push({ c, rx: 2.5 + hash3(k, 2, seed, 96) * 0.5, ry: 1.6 });
    if (k) K.line(bent(way[7], [c[0] * 0.5, 10, c[2] * 0.5], [c[0] * 0.9, c[1] - 0.4, c[2] * 0.9], 4), (t) => 0.34 * (1 - t * 0.6), bark, { sides: 6, stuff: SKIN.BARK });
  }
  masses.sort((a, b) => a.c[1] - b.c[1]);
  masses.forEach((M, k) => T.leafMass(F, ...M.c, M.rx, M.ry, M.rx, (x, y, z, v) => shade(mix(pal[0], pal[1], Math.max(0, Math.min(1, 0.4 + v * 0.42 + (hash3(x >> 1, y >> 1, z >> 1, seed) - 0.5) * 0.36))), v < -0.3 ? 0.78 : 1), seed * 10 + k));
  const S = T.leafSprays(F, masses, { seed, per: 0.6, len: 0.95, w: 0.55, droop: 1.1 });
  return join([...pieces(K), ...grownAll([T.entry(F)]), S.part()]);
}
