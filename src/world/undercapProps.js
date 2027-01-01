import { along, blobby, hash3, limb, mix, pick, polar, shade, shell, SKIN, TAU, UP } from './formKit.js';
import { block, lash, loft, ngon, pieces, pole, rect, rubble, trio } from './dwarfKit.js';
import { anvil, barrel, book, bucket, candle, crate, lantern, sack, table, wheel } from './furnish.js';
import { go, lerp3, sub } from './cutKit.js';
import { LETTERS as FONT } from './glyphs.js';
import { BELL, BUN, DOME, mushroom } from './mushrooms.js';

/**
 * What stands in the Undercap and round its gate: the village of Mossbury as its mushrooms keep it. Cottages grown where the
 * cottages were, stalls with eggs of chalk, the chairs of a wedding with a hat on every one, a smithy gone cold, and the
 * roots of the great bole round everybody who lay down there. Metres, y up, each facing +z about its own foot. Where they
 * stand is in undercap.js.
 */

const BARK = [0x54402e, 0x483626, 0x604a36, 0x3e2f22];
const LOAM = [0x4a3826, 0x3e2f20, 0x56422c, 0x443420];
const MOSS = [0x55692e, 0x465a28, 0x667a38, 0x3a4c22];
const WOOD = [0x6c4e34, 0x5e442d, 0x785a3c];
const PALE = [0xa4957a, 0x94866c, 0xb2a488];
const STEM = [0x9c8c6c, 0xb4a686, 0xc4b89a];
const PLASTER = [0xa89a7c, 0x9a8c70, 0xb4a688];
const THATCH = [0x80683c, 0x705a34, 0x8e7546];
const IRON = 0x46464c;
const STONE = [0x6c6a62, 0x5e5c56, 0x7a786e];
const LAMP = 0xffc06a;
const ROT = [0x2a5ac8, 0x6ab8ff, 0xc4e8ff];
/** Each cap's colours, from its rim to its crown, and its gills. */
const CAPS = {
  red: { P: [0x701612, 0x9c2a1e, 0xb8543a], gill: 0xb4a484, line: DOME },
  brown: { P: [0x4c2e1a, 0x704a2c, 0x946a42], gill: 0xa48e66, line: BUN },
  ochre: { P: [0x6e4a1c, 0x95682a, 0xb48a44], gill: 0xa89468, line: BUN },
  cream: { P: [0x8a7c60, 0xa89a7a, 0xbcb092], gill: 0x94866a, line: BELL },
  glow: { P: [0x1e4ca0, 0x3c8ce0, 0xa4dcff], gill: 0x1c4080, line: BELL },
};
/** The villagers' hats and aprons, worn soft. */
const CLOTH = [0x6c3a34, 0x3e5264, 0x7a6434, 0x4a5a38, 0x5c4460, 0x7c7260];

const r1 = (seed, a, b = 0) => hash3(a, b, seed, 981);
const wood = (k, seed = 1, dim = 1) => shade(WOOD[Math.floor(hash3(k, seed, 7, 982) * 3)], dim * (0.9 + hash3(k, seed, 8, 982) * 0.2));
const bark = (k, j, seed) => shade(pick(BARK, k, j, seed), 0.9 + r1(seed, k, j + 60) * 0.2);

/** Loam banked at a foot `r` out, moss over its crown. */
function bank(K, r, seed, { h = 0.3, at = [0, 0, 0], squash = 1, n = 12, moss = 0.5 } = {}) {
  shell(K, n, 3, (i, j) => {
    const a = ((i % n) / n) * TAU;
    const w = 1 + (r1(seed, i % n, 11) - 0.5) * 0.34;
    return [at[0] + Math.cos(a) * r * [1.35, 1.05, 0.6, 0][j] * w, at[1] + [-0.05, 0.42, 0.85, 1][j] * h, at[2] + Math.sin(a) * r * [1.35, 1.05, 0.6, 0][j] * w * squash];
  }, (i, j) => (r1(seed, i, j + 20) < moss * (0.4 + j * 0.4) ? pick(MOSS, i, j, seed) : pick(LOAM, i, j, seed)), { wrap: true, stuff: SKIN.EARTH, smooth: 0.85 });
}
/** One toadstool of a `kind` at (x, z), with the looks its kind has. */
function cap(K, G, [x, y, z], kind, h, r, seed, more = {}) {
  const { P, gill, line } = CAPS[kind];
  const fn = (J, body) => J.in([x, y, z], 0, body);
  const draw = () => mushroom(K, G, [0, 0], {
    h, r, tall: r * { red: 0.66, brown: 0.6, ochre: 0.5, cream: 1, glow: 1.05 }[kind], stalk: Math.max(0.03, r * 0.2), line, P, gill, seed, sides: r > 1 ? 24 : r > 0.4 ? 15 : 9,
    warts: kind === 'red' ? Math.round(6 + r * 9) : 0, freckles: false, band: kind === 'brown', lean: h * 0.06, wave: 0.026, lit: kind === 'glow', ring: h > 0.7 && kind !== 'glow', ...more,
  });
  fn(K, () => fn(G, draw));
}
/** A root, or a limb of the bole, along `pts`: ridged, thick at its start. */
function root(K, pts, r0, r1_, seed, { sides = 8, moss = 0.35 } = {}) {
  limb(K, pts, (t, q) => (r0 + (r1_ - r0) * t ** 0.8) * (1 + Math.sin(q * 4 + seed + t * 3) * 0.13), (t, q, n, k, j) => (n[1] > 0.45 && r1(seed, k, j) < moss ? pick(MOSS, k, j, seed) : bark(k, j, seed)), { sides, stuff: SKIN.ROUGH, smooth: 0.45, capB: BARK[1] });
}
/** A hat on top of something at p: straw, felt or a bonnet, no two alike. */
function hat(K, p, k, s = 1, yaw = 0) {
  const c = CLOTH[k % CLOTH.length];
  K.in(p, { yaw, roll: (r1(k, 3) - 0.5) * 0.2, size: s }, () => {
    if (k % 3 === 0) {
      K.turn([0, 0, 0], 'y', [[0.15, 0.02], [0.3, -0.02, THATCH[0], SKIN.STRAW], [0.31, 0.01, THATCH[2], SKIN.STRAW], [0.16, 0.05, THATCH[0], SKIN.STRAW], [0.14, 0.17, THATCH[2], SKIN.STRAW], [0, 0.2, THATCH[0], SKIN.STRAW]], { sides: 12 });
      K.turn([0, 0.045, 0], 'y', [[0.165, 0], [0.165, 0.05, c, SKIN.CLOTH], [0.15, 0.05, c, SKIN.CLOTH]], { sides: 12 });
    } else if (k % 3 === 1) {
      K.turn([0, 0, 0], 'y', [[0.17, 0], [0.24, 0.02, c, SKIN.CLOTH], [0.23, 0.04, shade(c, 1.1), SKIN.CLOTH], [0.155, 0.045, c, SKIN.CLOTH], [0.15, 0.2, c, SKIN.CLOTH], [0.1, 0.26, shade(c, 1.1), SKIN.CLOTH], [0, 0.24, shade(c, 0.9), SKIN.CLOTH]], { sides: 12 });
      K.of(SKIN.LEAF).crystal([0.15, 0.06, 0.02], [0.2, 1, -0.3], 0.3, 0.03, PALE[2], { sides: 4, bands: 1, seed: k, flat: 0.3 });
    } else {
      blobby(K, [0, 0.1, 0], [0.17, 0.14, 0.17], (n, i) => shade(c, i % 2 ? 1.05 : 0.92), { sides: 10, rows: 4, from: 0.3, stuff: SKIN.CLOTH });
      K.turn([0, 0.04, 0], 'y', [[0.16, -0.02], [0.215, -0.01, PALE[2], SKIN.CLOTH], [0.16, 0.03, PALE[2], SKIN.CLOTH]], { sides: 14 });
    }
  });
}
/** A board with words burnt into it, its middle at the frame's origin. */
function words(K, lines, px, { w, h, board = 3, ink = 0x2a2018, color = PALE } = {}) {
  for (let k = 0; k < board; k++) K.of(SKIN.WOOD).box(-w / 2 + r1(k, 4, 2) * 0.03, -h / 2 + (k * h) / board + 0.006, -0.03, w / 2 - r1(k, 5, 2) * 0.03, -h / 2 + ((k + 1) * h) / board - 0.006, 0.03, shade(color[k % color.length], 0.86), { grain: 'x', skip: '' });
  const len = (t) => [...t].reduce((n, ch) => n + (FONT[ch] ? FONT[ch][0].length + 1 : 3), 0) * px;
  lines.forEach((t, k) => K.letters(t, FONT, [-len(t) / 2, h / 2 - ((k + 1) * h) / (lines.length + 0.35), 0.03], [1, 0, 0], UP, px, ink, { deep: 0.008, stuff: SKIN.WOOD }));
}

/* ------------------------------------------------------------ what grows ------------------------------------------------------------ */

/** A great toadstool, taller than a hunter, its young about its foot. */
export function buildToadstool(seed, h = 3.2, kind = 'red') {
  const [K, G] = trio(seed + 100);
  cap(K, G, [0, 0, 0], kind, h, h * 0.52, seed, { stalk: h * 0.1 });
  for (let k = 0; k < 4; k++) {
    const p = polar(seed + k * 1.9, h * (0.26 + r1(seed, k, 1) * 0.14));
    cap(K, G, p, kind, h * (0.14 + r1(seed, k, 2) * 0.16), h * (0.07 + r1(seed, k, 3) * 0.05), seed * 5 + k);
  }
  bank(K, h * 0.26, seed, { h: 0.24 });
  return pieces(K, G);
}
/** Foxfire: a knot of bell-caps lit from inside, blue, the tallest to the knee. */
export function buildRotlights(seed, tall = 1) {
  const [K, G] = trio(seed + 140);
  for (let k = 0; k < 8; k++) {
    const p = polar(k * 2.4 + seed, Math.sqrt(k / 8) * 0.62 * tall);
    const h = tall * (k ? 0.24 + r1(seed, k, 1) * 0.5 : 0.95);
    cap(K, G, p, 'glow', h, h * 0.2 + 0.05, seed * 7 + k);
  }
  bank(K, 0.62 * tall, seed, { h: 0.16, moss: 0.8 });
  return pieces(K, G);
}
/** Brackets of fungus out of a wall, one over another, the lowest lit along its edge. Back to -z. */
export function buildShelves(seed) {
  const [K, G] = trio(seed + 160);
  for (let k = 0; k < 5; k++) {
    const r = 0.95 - k * 0.1 + r1(seed, k, 1) * 0.3;
    const at = [(r1(seed, k, 2) - 0.5) * 1.3, 0.5 + k * 0.62, -0.1];
    const tone = [0x9a5c24, 0x7c4a26, 0xa87434][k % 3];
    shell(K, 10, 4, (i, j) => {
      const a = (i / 10) * Math.PI;
      const o = [0, 0.5, 0.86, 1][Math.min(3, j)] * r * (1 + Math.sin(a * 5 + k) * 0.04);
      return [at[0] + Math.cos(a) * o * 1.15, at[1] + [0.2, 0.19, 0.11, 0, -0.06][j] * (1 + r * 0.3), at[2] + Math.sin(a) * o * (j === 4 ? 0.92 : 1)];
    }, null, { side: -1, stuff: SKIN.CLAY, smooth: 0.7, paint: (i, j) => (j >= 3 ? PALE[2] : shade(mix(tone, 0x4c2e1a, j === 1 ? 0.35 : 0), 0.95 + r1(seed, i, j) * 0.1)) });
    shell(K, 10, 1, (i, j) => { const a = (i / 10) * Math.PI; const o = (j ? 0 : 0.92) * r; return [at[0] + Math.cos(a) * o * 1.15, at[1] - 0.06 - j * 0.16, at[2] + Math.sin(a) * o]; }, () => STEM[0], { side: -1, stuff: SKIN.CLAY, smooth: 0.5 });
    if (k < 2) for (let q = 0; q < 5; q++) { const a = 0.5 + q * 0.5; G.orb([at[0] + Math.cos(a) * r * 1.0, at[1] - 0.12, at[2] + Math.sin(a) * r * 0.8], 0.045, ROT[1], { rows: 3, sides: 6 }); }
  }
  return pieces(K, G);
}
/** A root of the bole that comes out of the wall, over and down into the floor. Back to -z. */
export function buildRoot(seed, H = 4) {
  const [K, G] = trio(seed + 180);
  const s = seed % 2 ? 1 : -1;
  // Out of the earth a good way behind the face of the wall, over, and down into the floor.
  const main = (t) => [s * (-0.5 + t * 0.9 + Math.sin(t * 5) * 0.22), H * (1 - t ** 2.3) - 0.2 + Math.sin(t * 9) * 0.07, -2.8 + Math.sin(t * 1.5) * 3.7];
  root(K, along(main, 16), 0.72, 0.26, seed, { sides: 9 });
  root(K, along((t) => [s * (-0.9 - t * 0.9), H * 0.66 * (1 - t ** 1.9) - 0.2, -2.6 + Math.sin(t * 1.5) * 2.9], 12), 0.42, 0.14, seed + 3);
  root(K, along((t) => [s * (0.5 + t * 1.2), H * 0.5 * (1 - t ** 1.8) - 0.2, -2.6 + Math.sin(t * 1.5) * 2.6], 12), 0.36, 0.12, seed + 5);
  for (let k = 0; k < 5; k++) {
    const [x, y, z] = main(0.3 + k * 0.09);
    limb(K, along((t) => [x + Math.sin(t * 6 + k) * 0.12, y - 0.2 - t * Math.min(y - 0.3, 0.9 + r1(seed, k, 4) * 1.2), z + Math.sin(t * 4 + k) * 0.1], 7), (t) => 0.05 * (1 - t * 0.8), BARK[2], { sides: 5, stuff: SKIN.ROUGH });
  }
  for (let k = 0; k < 4; k++) cap(K, G, [s * (0.9 + k * 0.28), 0, 0.5 + r1(seed, k, 5)], k % 2 ? 'glow' : 'brown', 0.3 + r1(seed, k, 6) * 0.24, 0.13 + r1(seed, k, 7) * 0.07, seed * 3 + k);
  bank(K, 1, seed, { h: 0.4, at: [s * 1.4, 0, 0.4] });
  return pieces(K, G);
}
/** Fine roots for the lip of a wall, feeling down for the floor: they hang from y 0, back to -z. */
export function buildRootFringe(seed) {
  const [K, G] = trio(seed + 200);
  K.foot = 1;
  for (let k = 0; k < 9; k++) {
    const x = (k - 4) * 0.25 + (r1(seed, k, 1) - 0.5) * 0.2;
    const len = 0.9 + r1(seed, k, 2) * 2.2;
    limb(K, along((t) => [x + Math.sin(t * 5 + k) * 0.18 * t, 0.06 - t * len, 0.05 + Math.sin(t * 3 + k * 2) * 0.12 - (t < 0.05 ? 0.8 : 0)], 8), (t) => (0.05 + r1(seed, k, 3) * 0.045) * (1 - t * 0.85) + 0.006, (t, q, n, i, j) => shade(BARK[(i + j + k) % 4], 1.1 - t * 0.2), { sides: 5, stuff: SKIN.ROUGH });
    if (k % 3 === 1) G.orb([x + Math.sin(5 + k) * 0.18, 0.04 - len, 0.05 + Math.sin(3 + k * 2) * 0.12], 0.05, ROT[1], { rows: 4, sides: 6 });
  }
  return pieces(K, G);
}
/** Leaves, acorns and a button mushroom or two: what lies about a floor that somebody sweeps. */
export function buildUndercapLitter(seed) {
  const [K, G] = trio(seed + 220);
  for (let k = 0; k < 8; k++) {
    const a = k * 2.4;
    const o = 0.15 + r1(seed, k, 1) * 0.7;
    const at = [Math.cos(a) * o, 0.02, Math.sin(a) * o];
    if (k % 4 === 0) cap(K, G, at, pick(['brown', 'ochre', 'red'], k, 2, seed), 0.1 + r1(seed, k, 2) * 0.1, 0.06 + r1(seed, k, 3) * 0.05, seed * 3 + k);
    else if (k % 4 === 1) K.in(at, a, () => { K.of(SKIN.WOOD).orb([0, 0.05, 0], [0.05, 0.05, 0.07], 0x7a5a34, { rows: 4, sides: 7 }); K.turn([0, 0.05, -0.05], 'z', [[0, -0.05], [0.055, -0.02, BARK[0], SKIN.ROUGH], [0.05, 0.02, BARK[0], SKIN.ROUGH]], { sides: 7 }); });
    else K.in(at, { yaw: a * 2, pitch: (r1(seed, k, 4) - 0.5) * 0.4 }, () => K.of(SKIN.LEAF).face([[0, 0.01, -0.13], [0.07, 0.03, -0.03], [0.05, 0.02, 0.08], [0, 0.01, 0.14], [-0.05, 0.02, 0.08], [-0.07, 0.03, -0.03]], UP, [0x7c5226, 0x86682e, 0x6c3e22, 0x6a6a30][(k + seed) % 4]));
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------ the village ------------------------------------------------------------ */

/** A cottage that grew where a cottage was: a stem as thick as a room, a cap thatched like the roof it replaced, a lit window either side of the door. */
export function buildToadHouse(seed, kind = ['red', 'brown', 'ochre'][seed % 3]) {
  const [K, G] = trio(seed + 300);
  const H = 3;
  const R = 1.75;
  const wall = (q, t) => R * (1.12 - t * 0.26 + Math.max(0, 0.22 - t) * 1.1 + Math.sin(q * 3 + seed) * 0.035);
  shell(K, 20, 7, (i, j) => { const q = ((i % 20) / 20) * TAU; const t = j / 7; return [Math.cos(q) * wall(q, t), t * H - 0.1, Math.sin(q) * wall(q, t)]; }, null, { wrap: true, stuff: SKIN.PLASTER, smooth: 0.85, paint: (i, j) => mix(shade(pick(PLASTER, i, j, seed), 0.95), pick(LOAM, i, j, seed), Math.max(0, 0.5 - j * 0.28)) });
  // The cap: laid in courses like thatch, in its own colour, and coming down low over the eaves.
  const { P } = CAPS[kind];
  const line = [[0.9, -0.3], [1, -0.34], [1.03, -0.2], [0.99, -0.02], [0.9, 0.24], [0.76, 0.5], [0.57, 0.74], [0.36, 0.92], [0.16, 1.02], [0, 1.06]];
  const top = (i, j) => { const q = ((i % 26) / 26) * TAU; const [o, u] = line[j]; const w = 2.75 * o * (1 + Math.sin(q * 5 + seed) * 0.03 * o) + (j > 2 && j < 9 && j % 2 ? 0.06 : 0); return [Math.cos(q) * w, H + 0.2 + u * 1.75 + Math.sin(q * 2 + seed) * 0.1 * o, Math.sin(q) * w]; };
  shell(K, 26, 9, top, null, { wrap: true, stuff: SKIN.STRAW, smooth: 0.6, paint: (i, j) => shade(mix(mix(P[0], P[1], Math.min(1, j / 5)), P[2], Math.max(0, j - 5) / 5 + (r1(seed, i % 26, j) > 0.7 ? 0.25 : 0)), j % 2 ? 1.05 : 0.9) });
  K.turn([0, H + 0.1, 0], 'y', [[R * 0.85, 0.1], [2.5, -0.44, (j) => (j % 2 ? CAPS[kind].gill : shade(CAPS[kind].gill, 0.66)), SKIN.CLOTH]].reverse(), { sides: 44, smooth: false, inside: true });
  if (kind === 'red') for (let k = 0; k < 12; k++) { const f = Math.sqrt((k + 0.6) / 12) * 0.84; const a = k * 2.4 + 0.3; const u = 1.06 - f * f * 1.05; K.of(SKIN.CLAY).chunk([Math.cos(a) * f * 2.75, H + 0.24 + u * 1.75, Math.sin(a) * f * 2.75], [0.24, 0.09, 0.2], STEM[2], { n: 6, seed: k + seed }); }
  // The door, round at its head, its frame of cut boards; a step, a knocker, a boot-scraper.
  const face = (a) => ({ at: [Math.sin(a) * (wall(Math.PI / 2 - a, 0.3) - 0.04), 0, Math.cos(a) * (wall(Math.PI / 2 - a, 0.3) - 0.04)], yaw: a });
  const arch = (w, y0, spring) => [[-w, y0, 0], [w, y0, 0], ...along((t) => [Math.cos(t * Math.PI) * w, spring + Math.sin(t * Math.PI) * w, 0], 7)];
  const door = face(0);
  K.in(door.at, { yaw: door.yaw, pitch: -0.06 }, () => {
    K.of(SKIN.WOOD).face(arch(0.5, 0, 1.15).map((p) => go(p, [0, 0, 0.1], 1)), [0, 0, 1], wood(1, seed, 1.05));
    for (let k = -2; k <= 2; k++) K.bar([k * 0.2, 0.03, 0.105], [k * 0.2, 1.5 - k * k * 0.06, 0.105], 0.012, 0.02, BARK[3], { stuff: SKIN.WOOD });
    const ring = along((t) => [Math.cos(t * Math.PI) * 0.56, 1.15 + Math.sin(t * Math.PI) * 0.56, 0.12], 8);
    for (let k = 0; k < 8; k++) K.bar(ring[k], ring[k + 1], 0.13, 0.2, wood(k + 3, seed), { stuff: SKIN.WOOD });
    for (const s of [-1, 1]) K.bar([s * 0.56, 0, 0.12], [s * 0.56, 1.17, 0.12], 0.13, 0.2, wood(s + 9, seed), { stuff: SKIN.WOOD });
    for (const y of [0.4, 1.1]) K.bar([-0.44, y, 0.13], [0.2, y, 0.13], 0.07, 0.02, IRON, { stuff: SKIN.IRON });
    K.of(SKIN.BRASS).orb([0.32, 0.8, 0.15], 0.05, 0x96723a, { rows: 4, sides: 8 });
    block(K, -0.72, -0.06, 0.16, 0.72, 0.1, 0.66, STONE[seed % 3], { b: 0.04 });
  });
  for (const a of [-0.86, 0.86]) {
    const f = face(a);
    K.in(go(f.at, UP, 1.24), { yaw: f.yaw, pitch: -0.08 }, () => {
      for (let k = 0; k < 10; k++) { const [p, q] = [k, k + 1].map((v) => [Math.cos((v / 10) * TAU) * 0.36, Math.sin((v / 10) * TAU) * 0.36, 0.1]); K.bar(p, q, 0.1, 0.16, wood(k + 20, seed), { stuff: SKIN.WOOD }); }
      for (const d of [[0.34, 0], [0, 0.34]]) K.bar([-d[0], -d[1], 0.12], [d[0], d[1], 0.12], 0.05, 0.05, wood(33, seed), { stuff: SKIN.WOOD });
      K.box(-0.4, -0.56, 0.06, 0.4, -0.38, 0.3, wood(34, seed), { stuff: SKIN.WOOD, skip: '' });
    });
    G.in(go(f.at, UP, 1.24), { yaw: f.yaw, pitch: -0.08 }, () => G.disc([0, 0, 0.09], [0, 0, 1], 0.33, LAMP, { sides: 12 }));
    K.in(go(f.at, UP, 1.24), { yaw: f.yaw, pitch: -0.08 }, () => { for (let k = 0; k < 4; k++) { const p = [-0.28 + k * 0.19, -0.38, 0.2]; K.of(SKIN.LEAF).lump(p, [0.1, 0.09, 0.08], MOSS[k % 4], { n: 6, seed: k }); K.of(SKIN.CLOTH).orb(go(p, UP, 0.1), 0.045, CLOTH[(k + seed) % 6], { rows: 3, sides: 6 }); } });
  }
  // A chimney through the cap, a broom by the door, toadstools round the foot where a garden would be.
  K.in([-1.1, H + 1.1, -0.5], { roll: 0.1 }, () => { for (let k = 0; k < 6; k++) loft(K, [ngon(7, 0.3 - k * 0.012, k * 0.2), ngon(7, 0.29 - k * 0.012, k * 0.2 + 0.185)], STONE[(k + seed) % 3], { stuff: SKIN.STONE }); K.turn([0, 1.2, 0], 'y', [[0.3, 0], [0.34, 0.06, STONE[0]], [0.34, 0.14, STONE[2]], [0.2, 0.14, 0x1e1a18]], { sides: 7, smooth: false }); });
  pole(K, [0.95, 0.02, 2.02], [1.08, 1.5, 1.72], 0.025, wood(40, seed, 1.2), { sides: 6 });
  K.in([0.95, 0.02, 2.02], { roll: -0.06 }, () => K.turn([0, 0, 0], 'y', [[0.15, 0], [0.12, 0.22, THATCH[0], SKIN.STRAW], [0.05, 0.42, THATCH[1], SKIN.STRAW]], { sides: 9 }));
  for (let k = 0; k < 7; k++) cap(K, G, polar(1.9 + k * 0.72, 2.3 + r1(seed, k, 9) * 0.3), k % 3 ? kind : 'brown', 0.24 + r1(seed, k, 10) * 0.3, 0.13 + r1(seed, k, 11) * 0.1, seed * 9 + k);
  bank(K, 2, seed, { h: 0.22, moss: 0.7 });
  return pieces(K, G);
}

/** A lamp on a crook, as tall as the ones that carry them: warm, the village's own. */
export function buildCrookLamp(seed, h = 2.9) {
  const [K, G] = trio(seed + 340);
  const pts = along((t) => (t < 0.72 ? [Math.sin(t * 7 + seed) * 0.05, t / 0.72 * (h - 0.35), 0] : [0.05 + (1 - Math.cos((t - 0.72) / 0.28 * 2.9)) * 0.3, h - 0.35 + Math.sin((t - 0.72) / 0.28 * 2.9) * 0.4, 0]), 20);
  limb(K, pts, (t) => 0.085 - t * 0.045, (t, q, n, k, j) => bark(k, j, seed), { sides: 7, stuff: SKIN.ROUGH, capB: PALE[0] });
  const end = pts.at(-1);
  K.in(go(end, [0.02, -0.62, 0], 1), 0, () => G.in(go(end, [0.02, -0.62, 0], 1), 0, () => lantern(K, G, { w: 0.34, h: 0.5, glass: LAMP, sides: 6, cap: 0x6a4a2c })));
  cap(K, G, [-0.2, 0, 0.16], 'brown', 0.34, 0.16, seed);
  cap(K, G, [0.16, 0, 0.22], 'brown', 0.2, 0.1, seed + 1);
  rubble(K, [0, 0, 0], 0.3, 6, 0.16, STONE, seed);
  bank(K, 0.34, seed, { h: 0.16 });
  return pieces(K, G);
}

/** A stall: a counter under a striped awning, and what is on it: 0 eggs (chalk, dusted), 1 turnip-caps, 2 cheeses, 3 pots. */
export function buildStall(seed) {
  const [K, G] = trio(seed + 360);
  const W = 3.1;
  const ware = seed % 4;
  const [a, b] = [CLOTH[seed % 6], 0x8e846a];
  for (const s of [-1, 1]) for (const [z, y] of [[0.75, 2.25], [-0.75, 2.85]]) pole(K, [s * W * 0.48, 0, z], [s * W * 0.48, y, z], 0.065, wood(s + z * 3 + 5, seed, 1.1), { sides: 7 });
  K.in([0, 0, 0.1], 0, () => table(K, { w: W * 0.92, d: 1.05, h: 0.92, wood: WOOD[2], leg: 0.12 }));
  K.cloth(10, 5, (i, j) => [(i / 10 - 0.5) * W * 1.14, 2.98 - j * 0.15 - Math.sin((j / 5) * Math.PI) * 0.08 - (j === 5 ? 0.1 : 0) + Math.abs(Math.sin(i * 0.95)) * 0.02, -0.95 + j * 0.44], (i) => (i % 2 ? a : b), { out: UP });
  // The scalloped edge of it.
  for (let k = 0; k < 10; k++) { const x = (k / 10 - 0.5) * W * 1.14; const w = W * 0.114; K.of(SKIN.CLOTH).face([[x, 2.14, 1.25], [x + w, 2.14, 1.25], [x + w * 0.9, 1.96, 1.27], [x + w * 0.5, 1.86, 1.28], [x + w * 0.1, 1.96, 1.27]], [0, 0, 1], k % 2 ? a : b); K.of(SKIN.CLOTH).face([[x, 2.14, 1.245], [x + w, 2.14, 1.245], [x + w * 0.9, 1.96, 1.265], [x + w * 0.5, 1.86, 1.275], [x + w * 0.1, 1.96, 1.265]], [0, 0, -1], shade(k % 2 ? a : b, 0.7)); }
  K.cloth(8, 3, (i, j) => [(i / 8 - 0.5) * W * 0.93, 0.95 - j * 0.24, 0.66 + j * 0.02 + Math.sin(i * 1.7) * 0.025 * j], (i, j) => (j === 2 ? shade(a, 0.8) : b), { out: [0, 0, 1] });
  for (let k = 0; k < 3; k++) K.in([-1 + k * 1, 0.95, 0.16], (r1(seed, k, 1) - 0.5) * 0.3, () => {
    K.turn([0, 0, 0], 'y', [[0.3, 0], [0.4, 0.17, THATCH[1], SKIN.STRAW], [0.42, 0.2, THATCH[2], SKIN.STRAW], [0.36, 0.17, THATCH[0], SKIN.STRAW], [0, 0.12, THATCH[1], SKIN.STRAW]], { sides: 12 });
    for (let n = 0; n < 9; n++) {
      const p = [Math.cos(n * 2.4) * Math.sqrt(n / 9) * 0.3, 0.2 + (n < 3 ? 0.07 : 0), Math.sin(n * 2.4) * Math.sqrt(n / 9) * 0.3];
      if (ware === 0) blobby(K, p, [0.07, 0.095, 0.07], () => shade(0xb8b0a0, 0.94 + r1(seed, n, k) * 0.1), { sides: 8, rows: 5, stuff: SKIN.PLASTER });
      else if (ware === 1) cap(K, G, go(p, UP, -0.1), ['ochre', 'brown', 'cream'][k], 0.1, 0.1, n + seed);
      else if (ware === 2) { if (n < 4) K.turn(p, 'y', [[0.13, -0.06], [0.14, 0, 0xa8863c, SKIN.CLAY], [0.13, 0.06, 0xb89448, SKIN.CLAY], [0, 0.06, 0xb89448, SKIN.CLAY]], { sides: 12 }); } else if (n < 4) K.turn(go(p, UP, -0.06), 'y', [[0.06, 0], [0.11, 0.08, 0x7e5038, SKIN.CLAY], [0.08, 0.2, 0x8a5a40, SKIN.CLAY], [0.1, 0.23, 0x8a5a40, SKIN.CLAY], [0.07, 0.22, 0x2a1c16, SKIN.CLAY]], { sides: 10 });
    }
  });
  // What it costs, chalked up; scales, a lamp under the awning.
  K.in([W * 0.3, 1.5, 1.14], { pitch: 0.06 }, () => words(K, [['EGGS', 'CAPS', 'CHEESE', 'POTS'][ware], 'FRESH'], 0.035, { w: 1, h: 0.56, board: 2 }));
  for (const s of [-1, 1]) K.line([[W * 0.3 + s * 0.4, 1.77, 1.14], [W * 0.3 + s * 0.4, 2.1, 1.16]], 0.012, 0x8a7a58);
  K.in([-W * 0.3, 1.62, 0.9], 0, () => G.in([-W * 0.3, 1.62, 0.9], 0, () => lantern(K, G, { w: 0.24, h: 0.36, glass: LAMP })));
  K.line([[-W * 0.3, 2, 0.9], [-W * 0.3, 2.3, 0.9]], 0.01, IRON);
  K.in([W * 0.56, 0, -0.2], 0.3, () => crate(K, { w: 0.6, h: 0.5, wood: WOOD[2] }));
  K.in([-W * 0.58, 0, 0.1], 0, () => sack(K, { r: 0.3, h: 0.6, cloth: 0x8a7a5a, open: [0xa49a88, 0x7c6038, 0xa08a50, 0x6a5440][ware], seed }));
  return pieces(K, G);
}

/** The village well: a ring of stone under a little cap of its own, a bucket on the rope. */
export function buildVillageWell() {
  const [K, G] = trio(400);
  K.drum([0, 0, 0], 1.05, 0, 0.85, (a, b) => STONE[Math.floor(hash3(a ?? 0, b ?? 0, 4, 983) * 3)], { inner: 0.76, row: 0.24, long: 0.42, seed: 4 });
  G.disc([0, 0.5, 0], UP, 0.78, 0x24569a, { sides: 16 });
  for (const s of [-1, 1]) pole(K, [s * 0.95, 0.5, 0], [s * 0.9, 2.6, 0], 0.09, wood(s + 4, 3, 1.1));
  pole(K, [-1.1, 2.0, 0], [1.2, 2.0, 0], 0.07, wood(8, 3, 1.1), { r1: 0.07 });
  lash(K, [0, 2, 0], [1, 0, 0], 0.07, 7, { color: 0x8a7a58, thick: 0.03 });
  K.line([[0.05, 1.95, 0.1], [0.05, 1.5, 0.1]], 0.02, 0x8a7a58);
  K.in([0.05, 1.12, 0.1], 0, () => bucket(K, { r: 0.18, h: 0.3, wood: WOOD[0] }));
  cap(K, G, [0, 1.9, 0], 'red', 0.66, 1.7, 9, { stalk: 0.1, ring: false });
  for (let k = 0; k < 6; k++) cap(K, G, polar(k * 1.05 + 0.4, 1.3 + r1(4, k) * 0.2), k % 2 ? 'brown' : 'red', 0.16 + r1(5, k) * 0.2, 0.09 + r1(6, k) * 0.06, k);
  bank(K, 1.1, 4, { h: 0.14, moss: 0.9 });
  return pieces(K, G);
}
/** A wheelbarrow of turnip-caps, a basket, a churn: what was being brought to market. */
export function buildMarketGoods(seed) {
  const [K, G] = trio(seed + 420);
  if (seed % 2) {
    K.in([0, 0.34, 0.9], { yaw: Math.PI / 2 }, () => wheel(K, { r: 0.34, wide: 0.09, spokes: 6, wood: WOOD[1], tyre: IRON }));
    for (const s of [-1, 1]) { K.bar([s * 0.08, 0.34, 0.95], [s * 0.42, 0.6, -1.15], 0.08, 0.08, wood(s + 3, seed, 1.1)); K.bar([s * 0.34, 0.5, -0.5], [s * 0.38, 0, -0.56], 0.07, 0.07, wood(s + 6, seed)); }
    loft(K, [rect(0.5, 0.9, 0.48, 0, 0, 0), rect(0.9, 1.3, 0.92, 0, 0, 0)], (b2, j) => wood(j + 10, seed, 1.05), { stuff: SKIN.WOOD, end: LOAM[1] });
    for (let k = 0; k < 11; k++) cap(K, G, [Math.cos(k * 2.4) * Math.sqrt(k / 11) * 0.34, 0.86, Math.sin(k * 2.4) * Math.sqrt(k / 11) * 0.5], ['ochre', 'brown', 'cream'][k % 3], 0.1 + (k < 4 ? 0.1 : 0), 0.13, seed * 3 + k);
  } else {
    K.in([-0.5, 0, 0], 0, () => barrel(K, { r: 0.36, h: 0.8, wood: WOOD[2], hoop: IRON }));
    K.in([0.35, 0, -0.2], 0.4, () => crate(K, { w: 0.74, h: 0.6, wood: WOOD[2] }));
    K.in([0.35, 0.6, -0.2], 0.1, () => crate(K, { w: 0.54, h: 0.4, wood: WOOD[0] }));
    K.in([0.1, 0, 0.66], 0, () => sack(K, { r: 0.3, h: 0.55, cloth: 0x82745a, open: 0xa49a88, seed }));
  }
  for (let k = 0; k < 3; k++) cap(K, G, polar(2 + k * 1.6, 0.95), 'brown', 0.2, 0.1, k + seed);
  return pieces(K, G);
}

/* ------------------------------------------------------------ the wallow ------------------------------------------------------------ */

/** The smithy at the back of the mud: a cold hearth under its hood, the bellows' place beside it worn to the shape of a toad. Back to -z. */
export function buildSmithy() {
  const [K, G] = trio(460);
  const stone = (a, b) => STONE[Math.floor(hash3(a ?? 0, b ?? 0, 6, 983) * 3)];
  // The hearth, its coals dead; the hood and chimney over it.
  K.masonry(-1.5, 0, -1.2, 0.9, 0.95, 0.3, stone, { row: 0.24, long: 0.46, seed: 6 });
  loft(K, [rect(2.5, 1.6, 0.95, 0, -0.3, -0.45), rect(2.56, 1.66, 1.07, 0, -0.3, -0.45)], STONE[2], { stuff: SKIN.STONE });
  for (let k = 0; k < 22; k++) K.of(SKIN.DARK).chunk([-0.3 + Math.cos(k * 2.4) * Math.sqrt(k / 22) * 0.8, 1.1, -0.45 + Math.sin(k * 2.4) * Math.sqrt(k / 22) * 0.5], [0.12, 0.09, 0.11], [0x26221f, 0x34302c, 0x4c4742][k % 3], { n: 6, seed: k });
  for (const s of [-1, 1]) K.masonry(-0.3 + s * 1.1 - 0.16, 1.07, -1.2, -0.3 + s * 1.1 + 0.16, 2.3, -0.7, stone, { row: 0.24, long: 0.34, seed: 7 + s });
  loft(K, [rect(2.7, 1.7, 2.3, 0, -0.3, -0.5), rect(2.7, 1.7, 2.46, 0, -0.3, -0.5), rect(1.1, 0.9, 3.5, 0, -0.3, -0.8), rect(1, 0.86, 5, 0, -0.3, -0.8)], (b, j) => STONE[(b + j) % 3], { stuff: SKIN.STONE, end: 0x1c1816 });
  // The roof over the place, a slope of old thatch on posts, moss half across it.
  for (const [x, z] of [[-3.1, 1.9], [3.1, 1.9]]) pole(K, [x, 0, z], [x, 2.7, z], 0.13, wood(x + 4, 6, 1.05));
  K.bar([-3.4, 2.75, 1.9], [3.4, 2.75, 1.9], 0.2, 0.18, wood(9, 6));
  shell(K, 14, 6, (i, j) => [(i / 14 - 0.5) * 7.4, 4.3 - j * 0.31 + Math.sin(i * 1.3) * 0.05 + (j % 2 ? 0.05 : 0), -1.3 + j * 0.62], (i, j) => (i > 3 && i < 7 && j < 3 ? null : r1(6, i, j) > 0.6 ? pick(MOSS, i, j, 6) : pick(THATCH, i, j, 6)), { side: -1, stuff: SKIN.STRAW, smooth: 0.4 });
  shell(K, 14, 6, (i, j) => [(i / 14 - 0.5) * 7.4, 4.16 - j * 0.31, -1.3 + j * 0.62], (i, j) => (i > 3 && i < 7 && j < 3 ? null : shade(THATCH[1], 0.5)), { side: 1, stuff: SKIN.STRAW, smooth: 0.4 });
  for (let k = 0; k < 5; k++) K.bar([-3 + k * 1.5, 4.1, -1.3], [-3 + k * 1.5, 2.72, 2.2], 0.12, 0.12, wood(k + 12, 6));
  // His place: a hollow with a worn rim beside the hearth, a pipe from it into the coals, and a bucket for slugs.
  shell(K, 18, 4, (i, j) => { const a = ((i % 18) / 18) * TAU; const w = [1.35, 1.12, 0.92, 0.5, 0][j]; return [1.95 + Math.cos(a) * w * 1.1, [-0.02, 0.34, 0.3, 0.1, 0.05][j], 0.1 + Math.sin(a) * w]; }, (i, j) => shade(pick(LOAM, i, j, 7), j > 1 ? 0.8 : 1.1), { wrap: true, stuff: SKIN.EARTH, smooth: 0.9 });
  limb(K, along((t) => [1.3 - t * 1.2, 0.5 + Math.sin(t * 2.4) * 0.3, 0.1 - t * 0.4], 6), (t) => 0.16 - t * 0.05, 0x5c4630, { sides: 8, stuff: SKIN.LEATHER });
  K.in([2.5, 0, 1.35], 0, () => bucket(K, { r: 0.24, h: 0.34, wood: WOOD[1] }));
  K.in([-1.7, 0, 1.2], 0.3, () => { K.of(SKIN.WOOD).turn([0, 0, 0], 'y', [[0.42, 0], [0.36, 0.5, BARK[0], SKIN.ROUGH], [0, 0.5, PALE[0], SKIN.END]], { sides: 10 }); K.in([0, 0.5, 0], 0, () => anvil(K, { w: 0.95, h: 0.46, metal: 0x4a4a50, face: 0x6c6c72 })); });
  for (let k = 0; k < 5; k++) pole(K, [-2.5 + k * 0.16, 0, 0.4], [-2.56 + k * 0.17, 1.3 + r1(8, k) * 0.3, -0.1], 0.025, wood(k, 9, 1.2), { sides: 5 });
  for (let k = 0; k < 7; k++) { const a = Math.PI * (0.15 + k * 0.12); K.bar([-0.3 + Math.cos(a) * 0.17 + (k > 3 ? 0.5 : 0), 2.52 + Math.sin(a) * 0.2, 0.37], [-0.3 + Math.cos(a + 0.36) * 0.17 + (k > 3 ? 0.5 : 0), 2.52 + Math.sin(a + 0.36) * 0.2, 0.37], 0.05, 0.03, 0x5c5c62, { stuff: SKIN.IRON }); }
  for (let k = 0; k < 8; k++) cap(K, G, [[-2.9, 0.8], [-3, 1.5], [2.9, -0.8], [3.1, 0.2], [-2.2, 1.9], [0.5, 1.2], [1, 1.5], [3, 1.3]][k].reduce((p, v, i) => (i ? [p[0], 0, v] : [v, 0, 0]), null), k % 3 ? 'brown' : 'glow', 0.24 + r1(7, k) * 0.2, 0.12 + r1(7, k, 2) * 0.08, k + 30);
  return pieces(K, G);
}
/** Reeds and fern at a mud's edge, puffballs among them. */
export function buildWallowWeed(seed) {
  const [K, G] = trio(seed + 480);
  for (let k = 0; k < 15; k++) {
    const p = polar(k * 2.4 + seed, Math.sqrt(k / 15) * 0.7);
    const h = 1 + r1(seed, k, 1) * 1.3;
    const a = k * 1.7;
    limb(K, along((t) => [p[0] + Math.cos(a) * t * t * 0.4, t * h - 0.05, p[2] + Math.sin(a) * t * t * 0.4], 5), (t) => 0.028 * (1 - t * 0.8), pick([0x5c6a34, 0x6c7640, 0x4c5a2c], k, 1, seed), { sides: 4, stuff: SKIN.LEAF });
    if (k % 4 === 0) K.of(SKIN.ROUGH).turn([p[0] + Math.cos(a) * 0.3, h * 0.84, p[2] + Math.sin(a) * 0.3], 'y', [[0.02, 0], [0.055, 0.04, 0x5a3a22], [0.055, 0.26, 0x5a3a22], [0.01, 0.32, 0x5a3a22]], { sides: 7 });
  }
  for (let k = 0; k < 4; k++) { const s = 0.16 + r1(seed, k, 2) * 0.2; const p = polar(seed + k * 1.5, 0.75 + r1(seed, k, 3) * 0.3, s * 0.7); blobby(K, p, [s, s * 0.9, s], (n, i, j) => shade(j > 4 ? 0x7c6a48 : 0xaa9e7e, 0.92 + r1(seed, i, j) * 0.14), { sides: 11, rows: 6, stuff: SKIN.CLAY }); }
  bank(K, 0.75, seed, { h: 0.18, moss: 0.3 });
  return pieces(K, G);
}

/* ------------------------------------------------------------ the wedding ------------------------------------------------------------ */

const chair = (K, k, seed) => {
  const c = wood(k, seed, 1.05);
  for (const x of [-0.2, 0.2]) for (const z of [-0.19, 0.19]) K.bar([x, 0, z], [x * (z < 0 ? 1.06 : 1), z < 0 ? 1.08 : 0.46, z < 0 ? z - 0.05 : z], 0.05, 0.05, c);
  K.boards([-0.24, 0.49, 0.23], [0.48, 0, 0], [0, 0, -0.46], 3, 0.04, (q) => wood(q + k, seed, 1.15));
  for (const y of [0.68, 0.84, 1]) K.bar([-0.21, y, -0.225], [0.21, y, -0.225], 0.07, 0.025, wood(y * 10 + k, seed, 1.1));
  K.bar([-0.2, 0.2, 0.19], [0.2, 0.2, 0.19], 0.035, 0.035, c);
};
/** Three chairs in a row, a hat on every one. */
export function buildGuests(seed) {
  const [K, G] = trio(seed + 500);
  for (let k = 0; k < 3; k++) K.in([(k - 1) * 0.78, 0, (r1(seed, k, 1) - 0.5) * 0.1], (r1(seed, k, 2) - 0.5) * 0.16, () => { chair(K, k, seed); hat(K, [0, 0.5, 0], seed * 3 + k, 1.1, r1(seed, k, 3) * 6); });
  for (let k = 0; k < 3; k++) cap(K, G, [(k - 1) * 0.8 + 0.3, 0, -0.5], k % 2 ? 'cream' : 'red', 0.16, 0.08, seed + k);
  return pieces(K, G);
}
/** The arch they were to stand under: two slender toadstools leant together, ivy and white buds up them, a bell of blue light. */
export function buildWeddingArch() {
  const [K, G] = trio(520);
  for (const s of [-1, 1]) {
    const line = along((t) => [s * (1.75 - t ** 2.4 * 1.72), t * 3.9 + Math.sin(t * 3.1) * 0.25, 0], 16);
    limb(K, line, (t) => 0.19 - t * 0.08, (t, q, n, k, j) => shade(pick(STEM, k, j, 5), 0.95), { sides: 9, stuff: SKIN.CLAY });
    for (let k = 0; k < 34; k++) {
      const t = k / 34;
      const p = lerp3(line[Math.floor(t * 16)], line[Math.min(16, Math.floor(t * 16) + 1)], (t * 16) % 1);
      const a = k * 1.9;
      const at = go(p, [Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], 1);
      if (k % 3) K.of(SKIN.LEAF).lump(at, [0.11, 0.08, 0.1], MOSS[k % 4], { n: 6, seed: k }); else K.of(SKIN.CLOTH).orb(go(at, [Math.cos(a) * 0.05, 0.02, Math.sin(a) * 0.05], 1), 0.075, 0xbcb4a2, { rows: 4, sides: 7 });
    }
    cap(K, G, [s * 1.75, 0, 0.3], 'red', 0.5, 0.26, 5 + s);
    cap(K, G, [s * 2.05, 0, -0.1], 'red', 0.3, 0.17, 7 + s);
    bank(K, 0.5, 5 + s, { h: 0.2, at: [s * 1.78, 0, 0] });
  }
  cap(K, G, [0, 3.95, 0], 'cream', 0.16, 0.62, 12, { ring: false });
  G.turn([0, 3.3, 0], 'y', [[0.02, 0.5], [0.12, 0.42, ROT[1]], [0.17, 0.2, ROT[1]], [0.26, 0.04, ROT[2]], [0.22, 0.03, ROT[0]], [0, 0.2, ROT[0]]], { sides: 12 });
  return pieces(K, G);
}
/** The cake: four tiers of puffball under sugar that is chalk, two small caps on the top of it, and a place cut for the knives. */
export function buildCakeTable() {
  const [K, G] = trio(530);
  K.in([0, 0, 0], 0, () => table(K, { w: 2.2, d: 1.3, h: 0.8, wood: WOOD[2] }));
  shell(K, 24, 3, (i, j) => { const a = ((i % 24) / 24) * TAU; const c = Math.abs(Math.cos(a)) ** 0.5 * Math.sign(Math.cos(a)); const s = Math.abs(Math.sin(a)) ** 0.5 * Math.sign(Math.sin(a)); const w = [1, 1, 1.04, 0][3 - j === 3 ? 2 : j === 1 ? 1 : j === 2 ? 1 : 3]; const fold = j === 0 ? 1 + Math.sin(i * 1.57) * 0.05 : 1; return [c * 1.16 * (j === 3 ? 0 : w) * fold, [0.34, 0.6, 0.835, 0.84][j], s * 0.72 * (j === 3 ? 0 : w) * fold]; }, (i, j) => shade(0xaaa08a, 0.92 + (i % 2) * 0.1 - (j === 0 ? 0.06 : 0)), { wrap: true, stuff: SKIN.CLOTH, smooth: 0.7 });
  [[0.52, 0.3], [0.4, 0.27], [0.28, 0.24], [0.17, 0.2]].reduce((y, [r, h], k) => {
    K.turn([0, y, 0], 'y', [[r * 0.96, 0], [r, h * 0.3, 0xb8ae98, SKIN.PLASTER], [r, h * 0.8, 0xc4baa6, SKIN.PLASTER], [r * 0.9, h, 0xc4baa6, SKIN.PLASTER], [0, h, 0xb8ae98, SKIN.PLASTER]], { sides: 18 });
    for (let q = 0; q < 12; q++) K.of(SKIN.CLAY).orb(polar((q / 12) * TAU, r * 1.0, y + 0.03), 0.045, k % 2 ? 0x8a3a2e : 0xc4baa6, { rows: 3, sides: 6 });
    return y + h;
  }, 0.84);
  cap(K, G, [-0.05, 1.85, 0], 'red', 0.16, 0.08, 1);
  cap(K, G, [0.07, 1.85, 0.02], 'brown', 0.13, 0.07, 2);
  for (const s of [-1, 1]) { K.in([s * 0.8, 0.85, 0.25], 0, () => candle(K, G, [0, 0, 0], { h: 0.4, r: 0.05, flameH: 0.16 })); K.in([s * 0.82, 0.86, -0.2], s, () => K.turn([0, 0, 0], 'y', [[0.07, 0], [0.02, 0.03, 0x7c7c80, SKIN.IRON], [0.02, 0.12, 0x7c7c80, SKIN.IRON], [0.07, 0.24, 0x8a8a8e, SKIN.IRON], [0.06, 0.24, 0x3a3a3e, SKIN.IRON]], { sides: 9 })); }
  return pieces(K, G);
}

/* ------------------------------------------------------------ the moot ------------------------------------------------------------ */

/** A bench of split log for the Moot, an acorn cup left on it. */
export function buildMootBench(seed) {
  const [K, G] = trio(seed + 560);
  limb(K, [[-1.5, 0.42, 0], [0, 0.44, 0.03], [1.5, 0.42, 0]], (t, q) => (Math.cos(q) > 0.3 ? 0.14 : 0.3), (t, q, n, k, j) => (n[1] > 0.6 ? PALE[(j + k) % 3] : bark(k, j, seed)), { sides: 9, stuff: SKIN.ROUGH, smooth: 0.2, capA: PALE[1], capB: PALE[1] });
  for (const s of [-1, 1]) K.turn([s * 1, -0.04, 0], 'y', [[0.26, 0], [0.2, 0.28, BARK[1], SKIN.ROUGH]], { sides: 8 });
  hat(K, [-0.9 + (seed % 3) * 0.7, 0.56, 0], seed + 4, 1);
  cap(K, G, [1.3, 0, 0.3], 'brown', 0.3, 0.15, seed);
  cap(K, G, [-1.4, 0, -0.3], 'glow', 0.34, 0.12, seed + 1);
  return pieces(K, G);
}

/**
 * The Reeve's place: the heart of the great bole, hollow, its roots come down either hand, his stool in the door of it under a
 * brow of bracket fungus; the bell over that, and the roll of Mossbury open on its desk. Faces +z, about 10 wide and 9 high.
 */
export function buildReeveSeat() {
  const [K, G] = trio(600);
  // The bole: a horn of bark open to the front.
  const open = 0.62;
  const nu = 30;
  const nv = 9;
  const wall = (i, j, inn) => {
    const q = Math.PI / 2 + open + (i / nu) * (TAU - open * 2);
    const t = j / nv;
    const flare = 3 + (1 - t) ** 3 * 1.5 - t * 0.5;
    const rib = Math.abs(Math.sin(i * 1.1 + Math.sin(t * 4) * 0.6)) * 0.34 * (1.3 - t);
    const r = inn ? flare - 0.75 : flare + rib;
    const lip = t > 0.95 ? (r1(61, i) - 0.3) * 1.1 : 0;
    return [Math.cos(q) * r * 1.12, t * 7.6 - 0.2 + lip * (inn ? 0.9 : 1), Math.sin(q) * r * 0.72 - 0.7];
  };
  shell(K, nu, nv, (i, j) => wall(i, j, false), null, { stuff: SKIN.ROUGH, smooth: 0.55, paint: (i, j) => (r1(62, i, j) < 0.34 - j * 0.03 ? pick(MOSS, i, j, 62) : bark(i, j, 62)) });
  shell(K, nu, nv, (i, j) => wall(i, j, true), null, { side: -1, stuff: SKIN.ROUGH, smooth: 0.5, paint: (i, j) => shade(pick(BARK, i, j, 63), 0.62 + (j < 3 ? 0.14 : 0)) });
  shell(K, nu, 1, (i, j) => wall(i, nv, !!j), (i) => shade(PALE[i % 3], 0.8), { side: -1, stuff: SKIN.END, smooth: 0.2 });
  for (const i of [0, nu]) shell(K, 1, nv, (u, j) => wall(i, j, i ? !u : !!u), (u, j) => shade(PALE[j % 3], 0.72), { side: i ? 1 : -1, stuff: SKIN.END, smooth: 0.2 });
  // Its roots, down and out over the floor.
  for (const [x, z, len, r, k] of [[-3, 0.8, 3, 0.72, 1], [3, 0.8, 3, 0.72, 2], [-4, -0.6, 2.4, 0.6, 3], [4, -0.6, 2.4, 0.6, 4]]) root(K, along((t) => [x + Math.sign(x) * t * len * 0.66, 2.3 * (1 - t) ** 1.9 - 0.25, z + t * len * 0.3 + Math.sin(t * 5 + k) * 0.2], 12), r, 0.16, 60 + k, { sides: 9, moss: 0.5 });
  // A stool cut out of it, as wide as a cart, cushioned in moss.
  K.turn([0, 0, 0.1], 'y', [[1.7, -0.1], [1.45, 0.5, (j) => BARK[j % 4], SKIN.ROUGH], [1.4, 1.02, (j) => BARK[(j + 1) % 4], SKIN.ROUGH], [0, 1.02, PALE[1], SKIN.END]], { sides: 15, squash: 0.8 });
  shell(K, 16, 3, (i, j) => { const a = ((i % 16) / 16) * TAU; const o = [1.38, 1.3, 0.8, 0][j]; return [Math.cos(a) * o, 1.02 + [0, 0.14, 0.24, 0.2][j] + r1(64, i, j) * 0.04, 0.1 + Math.sin(a) * o * 0.8]; }, (i, j) => pick(MOSS, i, j, 64), { wrap: true, stuff: SKIN.LEAF, smooth: 0.9 });
  // Bracket fungus for a canopy, lanterns hung under it.
  for (let k = 0; k < 5; k++) {
    const a = -1 + k * 0.5;
    const r = 1.25 - Math.abs(k - 2) * 0.18;
    K.in([Math.sin(a) * 2.7, 5 + Math.cos(a * 1.4) * 1.5, 0.5 + Math.cos(a) * 0.5], a * 0.5, () => {
      shell(K, 12, 4, (i, j) => { const q = (i / 12) * Math.PI; const o = [0, 0.5, 0.88, 1, 0.94][j] * r; return [Math.cos(q) * o * 1.15, [0.34, 0.32, 0.18, 0, -0.07][j], Math.sin(q) * o]; }, null, { side: -1, stuff: SKIN.CLAY, smooth: 0.7, paint: (i, j) => (j > 2 ? PALE[2] : [0x94581e, 0x6c4022, 0xa06c2c][(j + k) % 3]) });
      shell(K, 12, 1, (i, j) => { const q = (i / 12) * Math.PI; const o = j ? 0 : 0.94 * r; return [Math.cos(q) * o * 1.15, -0.07 - j * 0.12, Math.sin(q) * o]; }, () => STEM[0], { side: -1, stuff: SKIN.CLAY });
    });
  }
  for (const s of [-1, 1]) { const at = [s * 1.9, 4, 1.45]; K.in(at, 0, () => G.in(at, 0, () => lantern(K, G, { w: 0.42, h: 0.62, glass: LAMP, sides: 6, cap: 0x6a4a2c }))); K.line([go(at, UP, 0.68), go(at, UP, 1.7)], 0.02, 0x8a7a58); }
  // The bell of Mossbury, gone green, hung from a root across the top.
  root(K, along((t) => [-3 + t * 6, 7.1 + Math.sin(t * Math.PI) * 0.7, 0.5], 10), 0.34, 0.3, 66);
  K.of(SKIN.BRASS).turn([0, 6.2, 0.62], 'y', [[0.14, 1.06], [0.3, 1, 0x4e6a58], [0.38, 0.8, 0x5a7662], [0.46, 0.4, 0x7a6a3a], [0.64, 0.1, 0x8a743c], [0.74, 0, 0x9a8044], [0.62, 0, 0x4a3c22], [0.36, 0.5, 0x2c2418]].reverse(), { sides: 18 });
  K.of(SKIN.IRON).orb([0, 6.16, 0.62], 0.14, IRON, { rows: 5, sides: 9 });
  lash(K, [0, 7.5, 0.55], [1, 0, 0], 0.36, 4, { color: 0x8a7a58, thick: 0.05, sides: 9 });
  K.line([[0, 6.1, 0.62], [0.3, 4.4, 0.95], [0.75, 2.7, 1.1]], 0.035, 0x8a7a58);
  // The roll, on a desk of its own, with the pen in it.
  K.in([2.5, 0, 2.1], -0.5, () => {
    K.turn([0, 0, 0], 'y', [[0.36, 0], [0.28, 0.1, WOOD[0], SKIN.WOOD], [0.1, 0.2, WOOD[1], SKIN.WOOD], [0.1, 1.05, WOOD[2], SKIN.WOOD], [0.2, 1.16, WOOD[0], SKIN.WOOD]], { sides: 10 });
    K.in([0, 1.24, 0], { pitch: 0.42 }, () => {
      K.of(SKIN.WOOD).box(-0.62, -0.05, -0.42, 0.62, 0, 0.42, WOOD[2], { skip: '' });
      for (const s of [-1, 1]) shell(K, 5, 1, (i, j) => [s * (i / 5) * 0.54, 0.03 + Math.sin((i / 5) * 2.6) * 0.07, (j - 0.5) * 0.7], () => 0xb4a888, { side: -s, stuff: SKIN.PLASTER });
      for (const s of [-1, 1]) for (let k = 0; k < 8; k++) K.of(SKIN.DARK).face([[s * 0.1, 0.1, -0.27 + k * 0.07], [s * 0.44, 0.1, -0.27 + k * 0.07], [s * 0.44, 0.1, -0.25 + k * 0.07], [s * 0.1, 0.1, -0.25 + k * 0.07]], UP, 0x3a3024);
    });
    candle(K, G, [0.5, 1.4, -0.36], { h: 0.2, r: 0.045, flameH: 0.14 });
  });
  K.in([-2.5, 0, 2], 0.5, () => { crate(K, { w: 0.9, h: 0.6, wood: WOOD[2] }); for (let k = 0; k < 4; k++) K.in([(k % 2) * 0.1, 0.6 + k * 0.1, 0], k * 0.4, () => book(K, { w: 0.5, h: 0.64, t: 0.1, cover: CLOTH[k] })); });
  for (let k = 0; k < 12; k++) { const s = k % 2 ? 1 : -1; cap(K, G, [s * (3.3 + r1(67, k) * 1.5), 0, 1.3 + r1(68, k) * 1.4], ['brown', 'glow', 'red', 'ochre'][k % 4], 0.24 + r1(69, k) * 0.46, 0.13 + r1(70, k) * 0.15, k + 70); }
  return pieces(K, G);
}

/** Two of the village asleep, hand in hand, the roots grown over them like a blanket drawn up, and a small mushroom in a hat by each head. Their feet to +z. */
export function buildSleepers(seed) {
  const [K, G] = trio(seed + 640);
  const skin = [0x9a7c62, 0x84664e, 0xa8886c];
  for (const s of [-1, 1]) {
    const k = seed * 2 + (s > 0 ? 1 : 0);
    const small = r1(seed, k, 1) > 0.78 ? 0.72 : 1;
    K.in([s * 0.5, 0.08, 0], s * -0.06, () => {
      // A bolster of moss, the head on it, turned a little to the other.
      blobby(K, [0, 0.1, -0.98], [0.4, 0.14, 0.26], (n, i, j) => pick(MOSS, i, j, k), { sides: 10, rows: 5, stuff: SKIN.LEAF });
      K.in([0, 0.34, -0.94], { yaw: s * -0.3, pitch: -1.2, size: small }, () => {
        blobby(K, [0, 0, 0], [0.15, 0.19, 0.17], () => skin[k % 3], { sides: 11, rows: 7, stuff: SKIN.CLAY });
        blobby(K, [0, 0.05, -0.05], [0.175, 0.19, 0.17], (n, i, j) => (n[2] > 0.34 && n[1] < 0.72 ? null : shade([0x4c3422, 0x7a6a54, 0x66401f, 0x8a8478][k % 4], 0.9 + (i % 2) * 0.14)), { sides: 11, rows: 7, stuff: SKIN.ROUGH });
        for (const e of [-1, 1]) K.of(SKIN.DARK).box(e * 0.06 - 0.028, 0.0, 0.158, e * 0.06 + 0.028, 0.012, 0.17, 0x3c2a20);
        K.of(SKIN.CLAY).orb([0, -0.04, 0.175], 0.026, skin[k % 3], { rows: 3, sides: 6 });
      });
      // The body under its blanket of root and moss.
      const L = 1.75 * small;
      shell(K, 10, 9, (i, j) => { const u = i / 10; const t = j / 9; const a = u * Math.PI; const w = (0.42 - t * 0.1) * (1 + Math.sin(t * 3.1) * 0.1); return [Math.cos(a) * w, Math.sin(a) * (0.32 - t * 0.05 + (t > 0.9 ? 0.06 : 0)) + Math.sin(i * 2.1 + j) * 0.012, -0.74 + t * L]; }, (i, j) => (j === 0 ? CLOTH[k % 6] : r1(seed, i + k * 9, j) > 0.5 ? pick(MOSS, i, j, k) : shade(CLOTH[k % 6], 0.86)), { side: -1, stuff: SKIN.CLOTH, smooth: 0.8 });
      for (let q = 0; q < 6; q++) limb(K, along((t) => { const a = t * Math.PI; const z = -0.5 + q * 0.27 * small + Math.sin(t * 3 + q) * 0.12; return [Math.cos(a) * 0.5, Math.sin(a) * 0.35 - 0.04, z]; }, 9), (t) => 0.055 - Math.abs(t - 0.5) * 0.03, (t, w, n, i, j) => bark(i, j, q + k), { sides: 6, stuff: SKIN.ROUGH });
    });
    // The arm toward the other, and the hand.
    limb(K, [[s * 0.42, 0.34, -0.5], [s * 0.3, 0.28, -0.16], [s * 0.05, 0.2, 0.06]], (t) => 0.08 - t * 0.02, CLOTH[k % 6], { sides: 7, stuff: SKIN.CLOTH });
    K.of(SKIN.CLAY).orb([s * 0.02, 0.2, 0.08], [0.06, 0.05, 0.075], skin[k % 3], { rows: 4, sides: 8 });
    const at = [s * 0.86, 0.02, -1.15];
    cap(K, G, at, ['brown', 'red', 'ochre', 'cream'][k % 4], 0.38, 0.19, k);
    hat(K, go(at, UP, 0.46), k, 0.66);
  }
  for (let k = 0; k < 4; k++) cap(K, G, [(k - 1.5) * 0.5, 0, 1.15 + r1(seed, k, 5) * 0.2], 'glow', 0.16 + r1(seed, k, 6) * 0.16, 0.07, seed * 5 + k);
  return pieces(K, G);
}

/* ------------------------------------------------------------ the hedge ------------------------------------------------------------ */

/** A length of the hedge that shuts a way, about `w` wide: toadstools shoulder to shoulder, three deep, higher than a hunter. Its foot is at y 0. */
export function buildHedge(seed, w = 2) {
  const [K, G] = trio(seed + 700);
  for (let k = 0; k < 9; k++) {
    const row = k < 2 ? 0 : k < 5 ? 1 : 2;
    const x = [(k - 0.5) * 1, (k - 3) * 0.72, (k - 6.5) * 0.58][row] * (w / 2.1);
    const h = [2.7, 1.75, 0.85][row] * (0.86 + r1(seed, k, 1) * 0.26);
    cap(K, G, [x, 0, [0.35, -0.05, -0.5][row] + (r1(seed, k, 2) - 0.5) * 0.2], ['red', 'brown', 'ochre'][(k + seed) % 3], h, [0.78, 0.56, 0.36][row] * (0.9 + r1(seed, k, 3) * 0.24), seed * 11 + k);
  }
  cap(K, G, [0.1, 0, -0.72], 'glow', 0.5, 0.15, seed);
  cap(K, G, [-0.42, 0, -0.66], 'glow', 0.34, 0.11, seed + 1);
  bank(K, 1, seed, { h: 0.2, squash: 0.6 });
  return pieces(K, G);
}
/** The gate over it: two roots grown up either side of the way and across, a lamp hung at each shoulder, a board with the hall's rule. */
export function buildHedgeGate(half = 5.2) {
  const [K, G] = trio(760);
  for (const s of [-1, 1]) {
    root(K, along((t) => [s * (half + 0.3 - Math.max(0, t - 0.45) ** 1.6 * 9.4 + Math.sin(t * 7) * 0.12), -0.2 + Math.sin(Math.min(1, t * 1.02) * 1.57) * 7.1, Math.sin(t * 5 + s) * 0.25], 20), 0.85, 0.3, 76 + s, { sides: 10, moss: 0.5 });
    root(K, along((t) => [s * (half + 0.9 - t * 1.4), -0.2 + t * 4.3, 0.5 - t * 0.5], 10), 0.5, 0.16, 79 + s);
    for (const [x, z, r] of [[1.4, 0.7, 0.4], [1.2, -0.8, 0.44]]) root(K, along((t) => [s * (half + 0.3 + t * x), 1.1 * (1 - t) ** 2 - 0.2, t * z * 1.6], 8), r, 0.1, 82 + s + z);
    const at = [s * (half - 1.1), 3.5, -0.1];
    K.in(at, 0, () => G.in(at, 0, () => lantern(K, G, { w: 0.44, h: 0.64, glass: LAMP, sides: 6, cap: 0x6a4a2c })));
    K.line([go(at, UP, 0.7), go(at, UP, 2.3)], 0.022, 0x8a7a58);
    for (let k = 0; k < 6; k++) cap(K, G, [s * (half - 0.3 + r1(77, k, s) * 1.6), 0, -1 - r1(78, k, s) * 0.5], ['red', 'brown', 'glow'][k % 3], 0.3 + r1(79, k, s) * 0.5, 0.16 + r1(80, k, s) * 0.16, k + 77 + s);
    bank(K, 1.3, 77 + s, { h: 0.4, at: [s * (half + 0.3), 0, 0] });
  }
  for (let k = 0; k < 9; k++) { const x = (k - 4) * 0.8; limb(K, along((t) => [x + Math.sin(t * 5 + k) * 0.12, 6.5 - Math.abs(x) * 0.08 - t * (0.7 + r1(81, k) * 1), 0.05], 6), (t) => 0.045 * (1 - t * 0.8), BARK[2], { sides: 5, stuff: SKIN.ROUGH }); }
  return pieces(K, G);
}

/* ------------------------------------------------------------ on the land ------------------------------------------------------------ */

/**
 * The Hollow Stump: what is left of the biggest tree in the forest, `r` metres from its middle to its bark, open to the front where a door was
 * cut once, its wall splintered higher at the back. The rune gate stands in it. Faces +z.
 */
export function buildHollowStump(seed = 1, r = 7) {
  const [K, G] = trio(seed + 800);
  const open = 0.6;
  const nu = 46;
  const nv = 8;
  const top = (i) => { const t = Math.abs(i / nu - 0.5) * 2; return 7.5 - t ** 1.3 * 3.9 + Math.sin(i * 0.9 + 1) * 0.32 + Math.sin(i * 2.3) * 0.26 + Math.sin(i * 0.37 + 2) * 0.5 + (i % 4 === 1 ? 0.5 * r1(seed, i, 1) : 0); };
  const wall = (i, j, inn) => {
    const q = Math.PI / 2 + open + (i / nu) * (TAU - open * 2);
    const t = j / nv;
    const y = t * top(i);
    const rib = Math.abs(Math.sin(i * 0.82 + Math.sin(t * 3) * 0.4)) * 0.7 + Math.abs(Math.sin(i * 2.1)) * 0.2;
    const R = inn ? r - 0.9 + (r1(seed, i, j + 30) - 0.5) * 0.16 : r + (1 - t) ** 3.2 * 1.9 * (0.5 + rib) + rib * (1 - t * 0.5);
    return [Math.cos(q) * R, y - 0.5 * (1 - t), Math.sin(q) * R];
  };
  shell(K, nu, nv, (i, j) => wall(i, j, false), null, { stuff: SKIN.ROUGH, smooth: 0.5, paint: (i, j) => (r1(seed, i, j + 4) < 0.42 - j * 0.045 ? pick(MOSS, i, j, seed) : shade(bark(i, j, seed), 0.72 + Math.abs(Math.sin(i * 0.82)) * 0.42)) });
  shell(K, nu, nv, (i, j) => wall(i, j, true), null, { side: -1, stuff: SKIN.ROUGH, smooth: 0.4, paint: (i, j) => shade(pick([0x6a5036, 0x5a4430, 0x7a5e40], i, j, seed), 0.8 + (i % 2) * 0.1) });
  shell(K, nu, 1, (i, j) => wall(i, nv, !!j), (i) => shade(PALE[i % 3], 0.86), { side: -1, stuff: SKIN.END, smooth: 0.1 });
  for (const i of [0, nu]) shell(K, 1, nv, (u, j) => wall(i, j, i ? !u : !!u), (u, j) => shade(PALE[j % 3], 0.8), { side: i ? 1 : -1, stuff: SKIN.END, smooth: 0.2 });
  // Roots, out over the grass.
  for (let k = 0; k < 9; k++) {
    const q = Math.PI / 2 + open + 0.2 + (k / 8) * (TAU - open * 2 - 0.4);
    const len = 3.2 + r1(seed, k, 5) * 2.4;
    root(K, along((t) => [Math.cos(q + Math.sin(t * 3 + k) * 0.06) * (r + 0.3 + t * len), 1.7 * (1 - t) ** 2 - 0.35 * t - 0.1, Math.sin(q + Math.sin(t * 3 + k) * 0.06) * (r + 0.3 + t * len)], 10), 0.8, 0.18, seed + 90 + k, { sides: 8, moss: 0.6 });
  }
  // Bracket fungus up its sides, toadstools where the rain collects, a lamp either side of the door.
  for (let k = 0; k < 14; k++) {
    const q = Math.PI / 2 + open + 0.3 + r1(seed, k, 6) * (TAU - open * 2 - 0.6);
    const y = 1.4 + r1(seed, k, 7) * 3.4;
    const R = r + 0.5;
    K.in([Math.cos(q) * R, y, Math.sin(q) * R], Math.PI / 2 - q, () => shell(K, 9, 3, (i, j) => { const a = (i / 9) * Math.PI; const o = [0, 0.6, 1, 0.9][j] * (0.6 + r1(seed, k, 8) * 0.6); return [Math.cos(a) * o * 1.2, [0.16, 0.14, 0, -0.1][j], Math.sin(a) * o]; }, (i, j) => (j === 2 ? PALE[2] : [0x9a5c24, 0x7c4a26][(k + j) % 2]), { side: -1, stuff: SKIN.CLAY, smooth: 0.6 }));
  }
  for (const s of [-1, 1]) {
    const q = Math.PI / 2 - s * (open + 0.02);
    const at = [Math.cos(q) * (r + 0.5), 3, Math.sin(q) * (r + 0.5) + 0.3];
    K.in(at, 0, () => G.in(at, 0, () => lantern(K, G, { w: 0.44, h: 0.66, glass: LAMP, sides: 6, cap: 0x6a4a2c })));
    K.line([go(at, UP, 0.72), go(at, [s * 0.3, 1.3, -0.5], 1)], 0.025, 0x8a7a58);
    for (let k = 0; k < 6; k++) cap(K, G, [Math.cos(q) * (r + 0.6) + s * (0.3 + r1(seed, k, 9) * 1.6), 0, Math.sin(q) * (r + 0.8) + r1(seed, k, 10) * 1.1], ['red', 'brown', 'red', 'ochre'][k % 4], 0.34 + r1(seed, k, 11) * 0.7, 0.2 + r1(seed, k, 12) * 0.26, seed * 5 + k + s);
  }
  return pieces(K, G);
}
/** The days of the week on a board beside the gate, every one struck out and MARKET written by it. */
export function buildDaysBoard() {
  const [K, G] = trio(860);
  for (const s of [-1, 1]) { pole(K, [s * 1.05, -0.3, 0], [s * 1.02, 2.75, 0], 0.09, wood(s + 3, 5, 1.1)); lash(K, [s * 1.03, 2.3, 0], UP, 0.09, 3, { color: 0x8a7a58, thick: 0.03 }); }
  K.in([0, 1.62, 0.12], { pitch: -0.05 }, () => {
    const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    for (let k = 0; k < 7; k++) K.of(SKIN.WOOD).box(-1.2 + r1(6, k) * 0.05, 0.92 - (k + 1) * 0.27 + 0.008, -0.03, 1.2 - r1(7, k) * 0.05, 0.92 - k * 0.27 - 0.008, 0.03, shade(PALE[k % 3], 0.84), { grain: 'x', skip: '' });
    days.forEach((t, k) => {
      const y = 0.92 - (k + 1) * 0.27 + 0.05;
      K.letters(t, FONT, [-1.1, y, 0.03], [1, 0, 0], UP, 0.024, 0x2a2018, { deep: 0.006 });
      K.bar([-1.14, y + 0.05, 0.045], [-0.56, y + 0.12, 0.045], 0.022, 0.012, 0x7c2c20, { stuff: SKIN.BARE });
      K.letters('MARKET', FONT, [-0.3, y, 0.03], [1, 0, 0], UP, 0.024, 0x7c2c20, { deep: 0.006 });
    });
  });
  cap(K, G, [0, 2.45, 0], 'brown', 0.2, 1.35, 8, { stalk: 0.08, ring: false });
  for (let k = 0; k < 5; k++) cap(K, G, [(k - 2) * 0.5, 0, 0.3 + r1(8, k) * 0.3], k % 2 ? 'red' : 'brown', 0.16 + r1(9, k) * 0.2, 0.1, k);
  return pieces(K, G);
}
