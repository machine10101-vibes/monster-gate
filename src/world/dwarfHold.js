import { BRONZE, DARK, FIRE, GOLD, GRANITE, IRON_C, IRON_DARK, RUNE, SKIN, TAU, TIMBER, UP, anvil, archRing, ashlar, block, dwarfHead, flame, glyph, go, hash3, keyBand, loft, ngon, offset, pieces, pointed, pointedPath, rect, roundPath, rubble, shade, trio, wallRound } from './dwarfKit.js';
import { Wall, fourWalls, laid } from './houseKit.js';

/**
 * The hold of Durnhal, cut from the mountain: the great gate, the stone kings that guard it, the squat granite houses, the
 * forge, the rune stones, the braziers and the pillars of its terraces. Everything faces +z.
 */

const MORTAR = 0x4f4c49;
const HALF = 0.5;
/** How high the lit slits of the gate's towers stand. */
const SLITS = [3, 6.9, 11.4, 15, 18.7];

/* ------------------------------------------------------------ the gate ------------------------------------------------------------ */

/** The Gate, `w` wide and `h` high to its brow, its front at z = 0 and its back (z = -6.5) let into the cliff. */
export function gateOfDurnhal(w = 30, h = 22) {
  const [K, G, W] = trio(71);
  K.footHigh = 1.6;
  const x = w / 2;
  const [hw, spring, rise] = [4.5, h * 0.32, 6];
  const path = pointedPath(hw, spring, rise, { jamb: 7, n: 7 });
  // The face goes back in three steps as it rises, each of great blocks; only what shows is laid.
  const tiers = [[x - 4, 0, h * 0.62, -1], [x - 1.5, h * 0.62, h * 0.82, -2], [x, h * 0.82, h, -3]];
  const big = { row: 0.95, long: 1.7, out: 0.06, mortar: MORTAR };
  const tower = x - 5.5;
  tiers.forEach(([half, y0, y1, z], i) => {
    const e = Math.min(half, tower + 0.1);
    const f = new Wall([-e, 0, z], [1, 0, 0], e * 2);
    if (i === 0) wallRound(K, path, -e, e, y0, y1, z - 0.004, MORTAR);
    ashlar(K, f, y0, y1, GRANITE, { ...big, mortar: i ? MORTAR : null, seed: 11 + i, arch: i ? null : (y) => (y > spring + rise + 0.6 ? -1 : pointed(hw, y - spring, rise) + 0.6) });
    // The ledge each step leaves, with a moulding under it.
    const back = i === 2 ? -6.5 : tiers[i + 1][3];
    block(K, -e, y1 - 0.34, back, e, y1 + 0.06, z + 0.22, shade(GRANITE[2], 1.04), { b: 0.09, ends: 'ab' });
  });
  // A band of key-work under the first ledge.
  keyBand(K, [-tower + 0.1, h * 0.62 - 1.36, -0.98], [1, 0, 0], [0, 0, 1], tower * 2 - 0.2, 0.86, GOLD, { step: 1.5, out: 0.1, back: 0x3a3430 });

  // Three orders of cut stones round the way in, each a step deeper, runes burning on the middle one.
  archRing(K, offset(path, 0), 1.15, -2.2, -0.72, [DARK[2], DARK[0], 0x6f6b67], { proud: 0.06, gap: 0.02 });
  const inner = pointedPath(hw - 0.55, spring, rise - 0.6, { jamb: 7, n: 7 });
  const mid = archRing(K, inner, 0.62, -3.6, -2.0, GRANITE, { gap: 0.02 });
  archRing(K, pointedPath(hw - 1.0, spring, rise - 1.1, { jamb: 7, n: 7 }), 0.5, -5.1, -3.3, [DARK[0], DARK[1]], { gap: 0.02 });
  mid.forEach(({ at, up }, k) => glyph(G, (a, b, d) => go(go(at, up, b - 0.21), [up[1], -up[0], 0], a).map((v, i) => (i === 2 ? v + d : v)), 0.42, k, RUNE, { w: 0.17 }));
  // The keystone, and the hammer and anvil of the Hold on it.
  const top = spring + rise;
  loft(K, [[[-0.62, top - 0.9, -1], [0.62, top - 0.9, -1], [0.95, top + 1.5, -1], [-0.95, top + 1.5, -1]], [[-0.62, top - 0.9, -0.4], [0.62, top - 0.9, -0.4], [0.95, top + 1.5, -0.4], [-0.95, top + 1.5, -0.4]], [[-0.5, top - 0.74, -0.3], [0.5, top - 0.74, -0.3], [0.8, top + 1.36, -0.3], [-0.8, top + 1.36, -0.3]]], GOLD, { stuff: SKIN.BRASS });
  const mark = 0x6a4a1c;
  for (const [x0, y0, x1, y1] of [[-0.45, 0, 0.45, 0.16], [-0.2, 0.14, 0.2, 0.36], [-0.5, 0.34, 0.55, 0.54], [-0.09, 0.66, 0.09, 1.2], [-0.4, 1.12, 0.4, 1.46]]) block(K, x0, top - 0.32 + y0, -0.32, x1, top - 0.32 + y1, -0.22, mark, { b: 0.01, stuff: SKIN.BRASS, ends: 'ab' });

  // The doors: two leaves of bronze, framed and riveted, a great wheel of gold where they meet.
  const z = -5.0;
  const leaf = hw - 1.0;
  const lim = (y) => pointed(leaf, y - spring, rise - 1.1);
  const rows = [0, 0.55, 2.7, 4.85, spring, 8.8, 10.2, 11.2, spring + rise - 1.1];
  K.next();
  K.of(SKIN.DARK);
  for (const s of [-1, 1]) for (let k = 0; k < rows.length - 1; k++) {
    K.next();
    K.of(SKIN.BRASS, UP);
    const [y0, y1] = [rows[k], rows[k + 1]];
    K.face([[s * 0.05, y0, z], [s * lim(y0), y0, z], [s * lim(y1), y1, z], [s * 0.05, y1, z]], [0, 0, 1], shade(BRONZE, 0.8 + (k % 2) * 0.05));
    // A sunk panel in its frame, with a rune of gold or a stud in it.
    const [a, b] = [Math.min(lim(y0), lim(y1)) - 0.24, 0.3];
    if (y1 < spring + rise - 1.3) K.bar([s * 0.05, y1, z + 0.09], [s * lim(y1), y1, z + 0.09], 0.24, 0.18, BRONZE, { up: [0, 0, 1], stuff: SKIN.BRASS });
    if (k > 0 && k < 4) for (const [p, q] of [[b, (a + b) / 2 - 0.08], [(a + b) / 2 + 0.08, a]]) {
      const [c, d] = [y0 + 0.24, y1 - 0.24];
      loft(K, [0, 1].map((i) => [[s * (p + i * 0.09), c + i * 0.09, z + i * 0.1], [s * (q - i * 0.09), c + i * 0.09, z + i * 0.1], [s * (q - i * 0.09), d - i * 0.09, z + i * 0.1], [s * (p + i * 0.09), d - i * 0.09, z + i * 0.1]]), shade(BRONZE, 1.12), { stuff: SKIN.BRASS });
      glyph(K, (u, v, n) => [s * (p + q) / 2 + u, c + 0.3 + v, z + 0.1 + n], d - c - 0.6, k * 2 + (p > 1 ? 3 : 0) + (s > 0 ? 1 : 0), GOLD, { w: 0.15, d: 0.03, stuff: SKIN.BRASS });
    }
  }
  K.of();
  for (const s of [-1, 1]) {
    K.bar([s * 0.16, 0, z + 0.1], [s * 0.16, top - 1.4, z + 0.1], 0.24, 0.2, shade(BRONZE, 1.1), { up: [0, 0, 1], stuff: SKIN.BRASS });
    for (let k = 0; k < 9; k++) loft(K, [ngon(4, 0.09, 0), ngon(4, 0.03, 0)].map((R, i) => R.map(([p, , q]) => [s * 0.16 + p, 0.7 + k * 1.15 + q, z + 0.2 + i * 0.07])), GOLD, { stuff: SKIN.BRASS });
    // A ring to pull, in a beast's jaw of a boss.
    K.turn([s * 1.05, 3.9, z + 0.1], 'z', [[0.4, 0], [0.4, 0.1, GOLD], [0.26, 0.24, GOLD], [0, 0.28, shade(GOLD, 0.8)]], { sides: 8, stuff: SKIN.BRASS, smooth: false });
    K.turn([s * 1.05, 3.42, z + 0.24], 'z', [[0.4, 0], [0.52, 0, GOLD], [0.52, 0.12, GOLD], [0.4, 0.12, GOLD], [0.4, 0, GOLD]], { sides: 12, stuff: SKIN.BRASS, smooth: false });
  }
  K.turn([0, spring - 0.35, z + 0.14], 'z', [[1.12, 0], [1.12, 0.16, GOLD], [0.92, 0.22, GOLD], [0.88, 0.12, shade(GOLD, 0.7)], [0.42, 0.14, shade(BRONZE, 0.9)], [0.38, 0.3, GOLD], [0, 0.4, GOLD]], { sides: 16, stuff: SKIN.BRASS, smooth: false });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + 0.2;
    glyph(G, (u, v, d) => [Math.cos(a) * 0.66 + u, spring - 0.35 + Math.sin(a) * 0.66 + v - 0.13, z + 0.29 + d], 0.26, k, RUNE, { w: 0.2 });
  }

  // The towers either side: battered feet, a belt of runes, slits lit from within, a corbelled head.
  for (const s of [-1, 1]) {
    const [a, b, zf, zb] = [tower, x, -0.5, -6.5];
    const H = h + 1.5;
    const field = (y0, y1, inset, seed) => {
      const [x0, x1] = [a + inset, b - inset];
      const o = { ...big, long: 1.5, seed };
      const F = s > 0 ? [x0, x1] : [-x1, -x0];
      const f = new Wall([F[0], 0, zf - inset], [1, 0, 0], F[1] - F[0]);
      const c = s * (a + 2.75) - F[0];
      for (const y of SLITS) f.hole(c - 0.6, y - 0.2, c + 0.6, y + 2.3);
      ashlar(K, f, y0, y1, DARK, { ...o, mortar: 0x3b3836 });
      // The side toward the gate and the one away from it.
      K.stones(s > 0 ? [F[0], y0, zb] : [F[1], y0, zf - inset], [0, 0, (s > 0 ? 1 : -1) * (zf - inset - zb)], [0, y1 - y0, 0], DARK, { ...o, mortar: 0x3b3836 });
      K.stones(s > 0 ? [F[1], y0, zf - inset] : [F[0], y0, zb], [0, 0, (s > 0 ? -1 : 1) * (zf - inset - zb)], [0, y1 - y0, 0], DARK, { ...o, mortar: 0x3b3836 });
    };
    const belt = (y0, y1, out, tone) => block(K, s > 0 ? a - out : -b - out * 0, y0, zb, s > 0 ? b : -a + out, y1, zf + out, tone, { b: 0.1, ends: 'ab' });
    belt(0, 1.1, 0.18, DARK[2]);
    field(1.1, 9.4, 0.06, 21 + s);
    belt(9.4, 9.8, 0.1, DARK[2]);
    keyBand(K, [s > 0 ? a + 0.1 : -b + 0.1, 9.86, zf - 0.02], [1, 0, 0], [0, 0, 1], 5.3, 0.78, GOLD, { step: 1.3, out: 0.09, back: 0x3a3430 });
    belt(10.7, 11.0, 0.1, DARK[2]);
    field(11.0, H - 1.5, 0.12, 31 + s);
    // Corbels, the wall-walk and its merlons.
    for (let k = 0; k < 6; k++) block(K, s * (a + 0.46 + k * 0.92) - 0.2, H - 2.0, zf - 0.2, s * (a + 0.46 + k * 0.92) + 0.2, H - 1.42, zf + 0.22, DARK[2], { b: 0.05, ends: 'ab' });
    belt(H - 1.5, H - 0.1, 0.24, DARK[0]);
    for (let k = 0; k < 4; k++) block(K, s * (a + 0.6 + k * 1.43) - 0.42, H - 0.1, zf - 0.6, s * (a + 0.6 + k * 1.43) + 0.42, H + 0.75, zf + 0.2, DARK[2], { b: 0.12 });
    for (let k = 0; k < 3; k++) for (const e of [a - 0.05, b - 0.45]) block(K, s > 0 ? e : -e - 0.5, H - 0.1, -5.9 + k * 1.75, s > 0 ? e + 0.5 : -e, H + 0.75, -5.05 + k * 1.75, DARK[2], { b: 0.12 });
    for (const y of SLITS) {
      const c = s * (a + 2.75);
      W.next();
      W.of(SKIN.BARE).face([[c - 0.27, y, zf - 0.2], [c + 0.27, y, zf - 0.2], [c + 0.27, y + 1.5, zf - 0.2], [c, y + 1.9, zf - 0.2], [c - 0.27, y + 1.5, zf - 0.2]], [0, 0, 1], 0xffb050);
      for (const e of [-1, 1]) {
        loft(K, [0, 1].map((i) => [[c + e * 0.27, y, zf - 0.24 + i * 0.34], [c + e * 0.66, y, zf - 0.24 + i * 0.34], [c + e * 0.66, y + 1.5, zf - 0.24 + i * 0.34], [c + e * 0.27, y + 1.5, zf - 0.24 + i * 0.34]]), DARK[2]);
        loft(K, [0, 1].map((i) => [[c + e * 0.27, y + 1.5, zf - 0.24 + i * 0.36], [c + e * 0.7, y + 1.5, zf - 0.24 + i * 0.36], [c + e * 0.7, y + 2.35, zf - 0.24 + i * 0.36], [c, y + 2.35, zf - 0.24 + i * 0.36], [c, y + 1.9, zf - 0.24 + i * 0.36]]), shade(DARK[2], 1.1));
      }
      block(K, c - 0.75, y - 0.3, zf - 0.2, c + 0.75, y, zf + 0.2, shade(DARK[2], 1.08), { b: 0.05, ends: 'ab' });
      K.bar([c, y, zf - 0.08], [c, y + 1.8, zf - 0.08], 0.07, 0.07, IRON_DARK, { up: [0, 0, 1], stuff: SKIN.IRON, skip: 'nf' });
    }
  }
  // Three old kings look out over the door.
  for (const [cx, k] of [[-6.6, 0], [0, 1], [6.6, 2]]) {
    const y = h * 0.62 + 1.75;
    loft(K, [rect(3.0, 1.3, h * 0.62, 0.2, cx, -1.75), rect(3.0, 1.3, h * 0.62 + 0.4, 0.2, cx, -1.75), rect(2.7, 1.1, h * 0.62 + 0.55, 0.2, cx, -1.75)], GRANITE[2]);
    K.in([cx, y + 0.15, -1.75], { size: 2.3 }, () => dwarfHead(K, { stone: GRANITE[k], hair: GOLD, hairStuff: SKIN.BRASS, helm: DARK[1], beard: 0.72, relief: true, plaits: 3 }));
  }
  // Three broad steps up to the threshold, and the floor of the porch.
  for (let k = 0; k < 3; k++) {
    const [e, n] = [hw + 2 - k * 0.5, 5];
    for (let j = 0; j < n; j++) block(K, -e + (e * 2 * j) / n + 0.012, k * 0.25, -1.4 + k * -0.6, -e + (e * 2 * (j + 1)) / n - 0.012, (k + 1) * 0.25, -k * 0.55, shade(GRANITE[(j + k) % 4], 1.06), { b: 0.03 });
  }
  K.next();
  K.of(SKIN.STONE).face([[-hw - 0.5, 0.02, -5.1], [hw + 0.5, 0.02, -5.1], [hw + 0.5, 0.02, -1.4], [-hw - 0.5, 0.02, -1.4]], UP, DARK[0]);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) block(K, -4.5 + i * 1.5 + 0.02, 0.02, -5 + j * 1.2 + 0.02, -3 + i * 1.5 - 0.02, 0.74, -3.8 + j * 1.2 - 0.02, DARK[(i + j) % 4], { b: 0.03 });
  K.of();
  return pieces(K, G, W);
}

/* ------------------------------------------------------------ the kings ------------------------------------------------------------ */

/** A stone king, 11 m high on his plinth: hands folded on the haft of an axe set down before him, his beard to his belt. */
export function dwarfKing(seed = 1) {
  const [K] = trio(seed * 13 + 5);
  K.footHigh = 1.2;
  K.vary = 0.05;
  const stone = GRANITE[2];
  const mail = shade(stone, 0.86);
  // The plinth: rough blocks, a dressed table, a band of gold with his name in runes.
  K.masonry(-2.8, 0, -2.08, 2.8, 1.0, 2.08, GRANITE, { row: 0.5, long: 1.1, out: 0.05, mortar: MORTAR });
  block(K, -2.88, 1.0, -2.16, 2.88, 1.3, 2.16, GRANITE[2], { b: 0.08 });
  loft(K, [rect(5.3, 3.86, 1.3), rect(5.3, 3.86, 1.62)], GOLD, { stuff: SKIN.BRASS, ends: '' });
  block(K, -2.7, 1.62, -1.98, 2.7, 1.8, 1.98, GRANITE[0], { b: 0.06 });
  for (let k = 0; k < 11; k++) glyph(K, (a, b, d) => [-2.2 + k * 0.44 + a, 1.34 + b, 1.93 + d], 0.24, k * 3 + seed, 0x5a3c14, { w: 0.22, d: 0.004, stuff: SKIN.DARK });
  // Boots, greaves and thick legs.
  for (const s of [-1, 1]) {
    const c = s * 1.12;
    loft(K, [rect(1.2, 2.0, 1.8, 0.24, c, 0.24), rect(1.24, 2.06, 2.06, 0.26, c, 0.24), rect(1.14, 1.7, 2.5, 0.24, c, 0.06), rect(1.0, 1.1, 2.86, 0.22, c, -0.14), rect(1.08, 1.12, 3.3, 0.22, c, -0.14)], shade(stone, 0.9));
    loft(K, [rect(1.2, 1.24, 3.2, 0.24, c, -0.14), rect(1.24, 1.28, 3.26, 0.24, c, -0.14), rect(1.24, 1.28, 3.5, 0.24, c, -0.14), rect(1.16, 1.2, 3.56, 0.24, c, -0.14)], GOLD, { stuff: SKIN.BRASS });
    loft(K, [rect(1.06, 1.1, 3.5, 0.22, c, -0.12), rect(1.2, 1.3, 4.4, 0.26, s * 1.0, -0.06)], mail);
    // A steel toe.
    loft(K, [[[c - 0.6, 1.84, 0.7], [c + 0.6, 1.84, 0.7], [c + 0.46, 2.3, 0.62], [c - 0.46, 2.3, 0.62]], [[c - 0.46, 1.84, 1.34], [c + 0.46, 1.84, 1.34], [c + 0.34, 2.14, 1.2], [c - 0.34, 2.14, 1.2]]], shade(stone, 1.08));
  }
  // The skirt of his mail in overlapping rows, a tabard down the front.
  for (let k = 0; k < 4; k++) {
    const y = 3.62 + k * 0.4;
    const t = 1 - k * 0.035;
    loft(K, [rect(4.5 * t, 2.7 * t, y, 0.7, 0, -0.04), rect(4.32 * t, 2.56 * t, y + 0.5, 0.66, 0, -0.04)], (q, j) => shade(mail, 0.94 + ((j + k) % 2) * 0.1), { ends: '' });
    K.face(rect(4.5 * t, 2.7 * t, y, 0.7, 0, -0.04), [0, -1, 0], shade(mail, 0.6), { stuff: SKIN.STONE });
  }
  K.cloth(4, 6, (i, j) => [(i / 4 - 0.5) * (1.7 - j * 0.06), 5.0 - j * 0.36, 1.33 + j * 0.035 + (i % 2) * 0.05], (i) => shade(stone, i === 0 || i === 3 ? 1.12 : 1.02), { stuff: SKIN.STONE, out: [0, 0, 1], thin: 0.06, seams: true });
  // The belt and its buckle.
  loft(K, [rect(4.1, 2.44, 5.0, 0.66, 0, -0.04), rect(4.2, 2.54, 5.06, 0.68, 0, -0.04), rect(4.2, 2.54, 5.46, 0.68, 0, -0.04), rect(4.08, 2.42, 5.52, 0.66, 0, -0.04)], GOLD, { stuff: SKIN.BRASS, ends: '' });
  // The breastplate, broad as a door.
  loft(K, [rect(3.9, 2.3, 5.44, 0.66, 0, -0.04), rect(4.3, 2.6, 6.2, 0.72, 0, -0.02), rect(4.5, 2.62, 6.95, 0.76, 0, -0.04), rect(3.7, 2.1, 7.45, 0.6, 0, -0.1), rect(1.9, 1.5, 7.72, 0.4, 0, -0.1)], (k, j) => shade(stone, 0.96 + (j % 2) * 0.06));
  for (const s of [-1, 1]) loft(K, [0, 1].map((i) => [[s * 0.2, 6.0, 1.26 + i * 0.12], [s * 1.5, 6.35, 1.24 + i * 0.1], [s * 1.45, 7.0, 1.24 + i * 0.09], [s * 0.2, 6.75, 1.26 + i * 0.12]]), shade(stone, 1.06));
  // Pauldrons in three plates, arms, bracers, and the hands on the haft.
  for (const s of [-1, 1]) {
    const c = [s * 2.32, 6.82, -0.06];
    for (let k = 2; k >= 0; k--) loft(K, [[1.0, -0.5, 1.0], [1.08, -0.2, 1.05], [0.9, 0.24, 0.9], [0.42, 0.52, 0.5]].map(([a, y, b]) => rect(a * 1.5, b * 1.9, c[1] + y * 0.9 - k * 0.42, 0.42, c[0] + s * k * 0.05, c[2])), (q, j) => shade(stone, (k ? 0.9 : 1.04) + (j % 2) * 0.05), { ends: k ? '' : 'b' });
    loft(K, [ngon(8, 0.2, 0), ngon(8, 0.08, 0)].map((R, i) => R.map(([p, , q]) => [c[0] + s * (0.74 + i * 0.12), c[1] + 0.12 + p, c[2] + q])), GOLD, { stuff: SKIN.BRASS });
    const el = [s * 2.5, 5.1, 0.3];
    const hand = [s * 0.3, 4.72 + (s > 0 ? 0.42 : 0), 1.66];
    K.rod([s * 2.4, 6.5, 0], el, [0.6, 0.52], shade(mail, 1.04), { sides: 8, stuff: SKIN.STONE, ends: '' });
    K.orb(el, 0.56, shade(stone, 0.94), { rows: 4, sides: 8, stuff: SKIN.STONE });
    const d = [hand[0] - el[0], hand[1] - el[1], hand[2] - el[2]];
    const L = Math.hypot(...d);
    K.turn(el, d, [[0.5, 0.1], [0.58, 0.16, GOLD, SKIN.BRASS], [0.58, 0.36, GOLD, SKIN.BRASS], [0.52, 0.42, GOLD, SKIN.BRASS], [0.42, L * 0.72, shade(stone, 0.98)], [0.5, L * 0.74, GOLD, SKIN.BRASS], [0.5, L * 0.84, GOLD, SKIN.BRASS], [0.36, L * 0.86, GOLD, SKIN.BRASS]], { sides: 8, stuff: SKIN.STONE });
    // A fist round the haft: the back of the hand, four fingers, a thumb.
    K.in(hand, { yaw: s * -0.35 }, () => {
      loft(K, [rect(0.62, 0.56, -0.24, 0.1), rect(0.7, 0.62, 0, 0.12), rect(0.6, 0.52, 0.24, 0.1)], shade(stone, 1.04), { ends: 'ab' });
      for (let k = 0; k < 4; k++) block(K, -0.36, -0.26 + k * 0.135, 0.2, 0.2, -0.14 + k * 0.135, 0.44, shade(stone, 1.0 + (k % 2) * 0.05), { b: 0.03, ends: 'ab' });
    });
  }
  // His axe, set head down between his boots: a bound haft, two blades, a spike.
  K.rod([0, 2.0, 1.62], [0, 5.52, 1.62], 0.15, 0x6a5240, { sides: 8, stuff: SKIN.WOOD });
  for (const y of [3.6, 4.1]) K.turn([0, y, 1.62], 'y', [[0.15, -0.1], [0.2, -0.08, GOLD], [0.2, 0.08, GOLD], [0.15, 0.1, GOLD]], { sides: 8, stuff: SKIN.BRASS });
  loft(K, [ngon(8, 0.16, 5.5, { z: 1.62 }), ngon(8, 0.28, 5.62, { z: 1.62 }), ngon(8, 0.22, 5.78, { z: 1.62 }), ngon(8, 0.08, 5.86, { z: 1.62 })], GOLD, { stuff: SKIN.BRASS });
  block(K, -0.34, 2.1, 1.4, 0.34, 3.3, 1.84, shade(IRON_C, 1.3), { b: 0.06, stuff: SKIN.IRON, ends: 'ab' });
  for (const s of [-1, 1]) {
    const E = [[0.3, 3.1], [0.72, 3.36], [1.28, 3.62], [1.5, 2.72], [1.28, 1.9], [0.72, 2.12], [0.3, 2.3]];
    const at = (t) => E.map(([p, q]) => [s * p, q, 1.62 + t * (0.15 - p * 0.085)]);
    K.next();
    K.of(SKIN.IRON);
    K.face(at(1), [s * 0.1, 0, 1], 0xb8c0c8, { rims: [0, 1, 1, 1, 1, 1, 0] });
    K.face(at(-1), [s * 0.1, 0, -1], 0xb8c0c8, { rims: [0, 1, 1, 1, 1, 1, 0] });
    for (let k = 0; k < E.length - 1; k++) K.face([at(1)[k], at(1)[k + 1], at(-1)[k + 1], at(-1)[k]], [s * (k === 2 || k === 3 ? 1 : 0), k < 2 ? 1 : k > 3 ? -1 : 0, 0], 0xdfe6ec);
    glyph(K, (a, b, d) => [s * 0.82 + a, 2.44 + b, 1.62 + 0.09 + d], 0.62, seed + (s > 0 ? 3 : 0), GOLD, { w: 0.14, d: 0.012, stuff: SKIN.BRASS });
  }
  K.of();
  // The cloak down his back, over the pauldrons and spreading on the plinth.
  K.cloth(8, 7, (i, j) => {
    const t = j / 7;
    const a = (i / 8 - 0.5) * (2.5 + t * 0.3);
    const r = 1.95 + t * 0.55 + (i % 2) * 0.16 * (0.3 + t);
    return [Math.sin(a) * r * 1.12, 7.45 - t * 5.62, -0.35 - Math.cos(a) * r * (0.5 + t * 0.12)];
  }, (i, j) => (j === 6 ? shade(stone, 1.08) : shade(stone, i % 2 ? 0.86 : 0.94)), { stuff: SKIN.STONE, out: [0, 0, -1], thin: 0.05 });
  K.in([0, 7.42, 0.24], { size: 2.5 }, () => dwarfHead(K, { stone, hair: 0xb4aea2, helm: DARK[2], beard: 0.98, crest: true }));
  return pieces(K);
}

/* ------------------------------------------------------------ houses ------------------------------------------------------------ */

const SLATE = [0x4a5260, 0x434b58, 0x525a68, 0x3f4650];
const TURF = [0x5e8a3e, 0x6b9846, 0x527a36];

/** A squat house of granite: battered corners, a round-headed door, deep lit windows, slates below and turf on the ridge. */
export function dwarfHouse(v = 0) {
  const [K, G, W] = trio(v * 19 + 7);
  const w = 5.5 + (v % 3);
  const d = 4.5 + ((v >> 1) % 2);
  const h = 3.5;
  const [x, z] = [w / 2, d / 2];
  const tones = v % 2 ? GRANITE : DARK;
  const walls = fourWalls(w, d);
  const dw = 0.86;
  const path = roundPath(dw, 1.62, { jamb: 3, n: 8 });
  const lights = [-x + 1.25, x - 1.25];
  const f = walls.front;
  for (const l of lights) f.hole(l + x - 0.6, 1.34, l + x + 0.6, 2.6);
  const base = 0.42;
  const o = { row: 0.44, long: 0.85, out: 0.045, mortar: MORTAR, seed: v + 3 };
  ashlar(K, f, base, h, tones, { ...o, arch: (y) => (y > 2.75 ? -1 : (y > 1.62 ? Math.sqrt(Math.max(0, dw * dw - (y - 1.62) ** 2)) : dw) + 0.17) });
  for (const s of ['back', 'left', 'right']) laid(K, walls[s], base, h, tones, { ...o, seed: v + s.length });
  // The footing and long-and-short quoins of paler stone.
  for (const s of [-1, 1]) block(K, s > 0 ? 1.15 : -x - 0.12, 0, -z - 0.12, s > 0 ? x + 0.12 : -1.15, base, z + 0.12, shade(tones[2], 1.05), { b: 0.07 });
  block(K, -1.15, 0, -z - 0.12, 1.15, base, z - 0.02, shade(tones[2], 1.05), { b: 0.07 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0; k < 7; k++) {
    const [a, b] = k % 2 ? [0.62, 0.4] : [0.4, 0.62];
    const y = base + k * 0.44;
    const [p, q] = [sx * (x + 0.07), sz * (z + 0.07)];
    block(K, Math.min(p, p - sx * a), y + 0.008, Math.min(q, q - sz * b), Math.max(p, p - sx * a), y + 0.432, Math.max(q, q - sz * b), shade(0xb2aea6, 0.94 + ((k * 7 + v) % 3) * 0.05), { b: 0.03 });
  }
  // The door: a round head of cut stones, planks on iron, a ring, two steps.
  archRing(K, path, 0.34, z - 0.14, z + 0.14, [0xb2aea6, 0xa39f97, 0xbab6ae], { gap: 0.012, proud: 0.03 });
  K.next();
  K.of(SKIN.DARK).face([[-1.2, 0.36, z - 0.1], [1.2, 0.36, z - 0.1], [1.2, 2.86, z - 0.1], [-1.2, 2.86, z - 0.1]], [0, 0, 1], 0x1c1410);
  const n = 5;
  for (let k = 0; k < n; k++) {
    const [a, b] = [-dw + (dw * 2 * k) / n + 0.007, -dw + (dw * 2 * (k + 1)) / n - 0.007];
    const hgt = (q) => 1.62 + Math.sqrt(Math.max(0, dw * dw - q * q));
    K.next();
    K.of(SKIN.WOOD, UP).face([[a, 0.36, z - 0.06], [b, 0.36, z - 0.06], [b, hgt(b), z - 0.06], [(a + b) / 2, hgt((a + b) / 2), z - 0.06], [a, hgt(a), z - 0.06]], [0, 0, 1], shade(0x5a3a22, 0.96 + (k % 2) * 0.12), { rims: [1, 1, 0, 0, 1] });
  }
  for (const y of [0.86, 1.72]) {
    K.bar([-dw + 0.02, y, z - 0.045], [dw - 0.2, y, z - 0.045], 0.03, 0.13, IRON_C, { up: UP, stuff: SKIN.IRON, to: [1, 0.5] });
    for (let k = 0; k < 4; k++) K.box(-dw + 0.14 + k * 0.38 - 0.025, y - 0.025, z - 0.035, -dw + 0.14 + k * 0.38 + 0.025, y + 0.025, z - 0.012, shade(IRON_C, 1.5), { stuff: SKIN.IRON });
  }
  K.turn([0.5, 1.28, z + 0.0], 'z', [[0.09, -0.02], [0.14, -0.02, GOLD], [0.14, 0.03, GOLD], [0.09, 0.03, GOLD], [0.09, -0.02, GOLD]], { sides: 10, stuff: SKIN.BRASS, smooth: false });
  K.of();
  block(K, -1.1, 0, z - 0.02, 1.1, 0.2, z + 0.5, GRANITE[2], { b: 0.04 });
  block(K, -0.95, 0.18, z - 0.02, 0.95, 0.37, z + 0.24, GRANITE[0], { b: 0.04 });
  // Windows deep in the wall, a heavy sill and a cut lintel to each, lattice of iron.
  for (const l of lights) {
    W.next();
    W.of(SKIN.BARE).face([[l - 0.5, 1.45, z], [l + 0.5, 1.45, z], [l + 0.5, 2.5, z], [l - 0.5, 2.5, z]], [0, 0, 1], 0xffc070);
    for (const s of [-1, 1]) block(K, l + (s > 0 ? 0.42 : -0.66), 1.48, z - 0.05, l + (s > 0 ? 0.66 : -0.42), 2.36, z + 0.13, 0xb2aea6, { b: 0.03, ends: 'ab' });
    block(K, l - 0.76, 1.28, z - 0.05, l + 0.76, 1.5, z + 0.2, 0xbab6ae, { b: 0.05, ends: 'ab' });
    loft(K, [0, 1].map((i) => [[l - 0.74, 2.34, z - 0.05 + i * 0.2], [l + 0.74, 2.34, z - 0.05 + i * 0.2], [l + 0.62, 2.66, z - 0.05 + i * 0.2], [l, 2.84, z - 0.05 + i * 0.2], [l - 0.62, 2.66, z - 0.05 + i * 0.2]]), 0xaaa69e);
    for (const s of [-1, 1]) for (const e of [-0.28, 0.28]) K.bar([l + e - s * 0.32, 1.5, z + 0.03], [l + e + s * 0.32, 2.4, z + 0.03], 0.03, 0.02, IRON_DARK, { up: [0, 0, 1], stuff: SKIN.IRON, skip: 'nf' });
  }
  // The roof: a hip of slates on a stone cornice, its flat top laid with turf.
  const [ex, ez] = [x + 0.25, z + 0.25];
  block(K, -x - 0.14, h - 0.14, -z - 0.14, x + 0.14, h + 0.06, z + 0.14, shade(tones[2], 1.1), { b: 0.03, ends: 'ab' });
  const [tx, tz, ty] = [ex - 1.3, ez - 1.3, h + 1.36];
  const E = [[-ex, -ez], [ex, -ez], [ex, ez], [-ex, ez]];
  const T = [[-tx, -tz], [tx, -tz], [tx, tz], [-tx, tz]];
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4;
    K.tiles([E[k][0], h + 0.02, E[k][1]], [E[j][0], h + 0.02, E[j][1]], [T[j][0], ty, T[j][1]], [T[k][0], ty, T[k][1]], SLATE, { row: 0.4, wide: 0.5, thick: 0.05, stuff: SKIN.STONE, seed: v * 5 + k, ragged: 0.06 });
    // A hip of saddle stones up each corner.
    for (let q = 0; q < 5; q++) {
      const at = (t) => [E[k][0] + (T[k][0] - E[k][0]) * t, h + 0.05 + (ty - h) * t, E[k][1] + (T[k][1] - E[k][1]) * t];
      K.bar(at(q / 5 + 0.005), at((q + 1) / 5 + 0.03), 0.24, 0.1 - q * 0.003, shade(SLATE[q % 4], 0.84), { up: UP, stuff: SKIN.STONE });
    }
  }
  const seedT = v * 3 + 2;
  const gx = 7;
  const gz = 5;
  K.cloth(gx, gz, (i, j) => {
    const [u, q] = [(i / gx) * 2 - 1, (j / gz) * 2 - 1];
    const e = Math.max(Math.abs(u), Math.abs(q));
    const wob = (hash3(i, j, seedT, 770) - 0.5) * 0.16;
    return [u * (tx + 0.24 + (e > 0.99 ? wob : 0)), ty + (e > 0.99 ? -0.17 + wob * 0.5 : 0.16 + (1 - q * q) * 0.24 + wob * 0.5), q * (tz + 0.24 + (e > 0.99 ? wob : 0))];
  }, (i, j) => TURF[Math.floor(hash3(i, j, seedT, 771) * 3)], { stuff: SKIN.LEAF, out: UP, thin: 0 });
  K.of(SKIN.LEAF);
  for (let k = 0; k < 26; k++) {
    const q = (i) => hash3(k, i, seedT, 772);
    const [px, pz] = [(q(1) * 2 - 1) * tx, (q(2) * 2 - 1) * tz];
    const y = ty + 0.14 + (1 - (pz / (tz + 0.24)) ** 2) * 0.22;
    const a = q(3) * TAU;
    const tall = 0.16 + q(4) * 0.18;
    K.next();
    for (let i = 0; i < 3; i++) {
      const b = a + i * 2.1;
      K.face([[px + Math.cos(b + 1.57) * 0.05, y, pz + Math.sin(b + 1.57) * 0.05], [px - Math.cos(b + 1.57) * 0.05, y, pz - Math.sin(b + 1.57) * 0.05], [px + Math.cos(b) * 0.1, y + tall, pz + Math.sin(b) * 0.1]], [Math.cos(b), 0.7, Math.sin(b)], shade(TURF[i], 1.12));
    }
    if (k % 6 === 0) K.orb([px, y + tall * 0.8, pz], 0.045, [0xfff2d8, 0xf0c838, 0xd86a9a][k % 3], { rows: 3, sides: 5, stuff: SKIN.LEAF });
  }
  K.of();
  // The chimney, its fire showing in its mouth.
  const [cx, cz] = [x - 1.0, -z + 1.25];
  K.masonry(cx - 0.45, h + 0.1, cz - 0.45, cx + 0.45, 5.95, cz + 0.45, DARK, { row: 0.34, long: 0.5, out: 0.03, mortar: 0x3b3836 });
  for (const s of [-1, 1]) {
    block(K, cx - 0.56, 5.95, cz + (s > 0 ? 0.25 : -0.56), cx + 0.56, 6.25, cz + (s > 0 ? 0.56 : -0.25), DARK[2], { b: 0.05, ends: 'ab' });
    block(K, cx + (s > 0 ? 0.25 : -0.56), 5.95, cz - 0.25, cx + (s > 0 ? 0.56 : -0.25), 6.25, cz + 0.25, DARK[2], { b: 0.05, ends: 'ab' });
    for (const t of [-1, 1]) block(K, cx + s * 0.4 - 0.13, 6.2, cz + t * 0.4 - 0.13, cx + s * 0.4 + 0.13, 6.5, cz + t * 0.4 + 0.13, DARK[0], { b: 0.05 });
  }
  G.next();
  G.of(SKIN.BARE).face([[cx - 0.25, 6.1, cz - 0.25], [cx + 0.25, 6.1, cz - 0.25], [cx + 0.25, 6.1, cz + 0.25], [cx - 0.25, 6.1, cz + 0.25]], UP, 0xffa040);
  flame(G, [cx, 6.08, cz], 0.36, 0.13, FIRE, { seed: v + 1, tongues: 2 });
  rubble(K, [0, 0, 0], [x + 0.3, z + 0.3], 9, 0.17, GRANITE, v + 40, { from: 0.35, to: 1.15 });
  return pieces(K, G, W);
}

/* ------------------------------------------------------------ the forge ------------------------------------------------------------ */

/** The Great Forge: a hooded hearth under its stack, a pair of bellows on a beam, the anvil, the trough and the smith's litter. */
export function greatForge() {
  const [K, G] = trio(91);
  // The floor: a kerb and great flags.
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) block(K, -4.5 + i * 1.5 + 0.012, 0, -3 + j * 1.5 + 0.012, -3 + i * 1.5 - 0.012, 0.75 - (hash3(i, j, 1, 773) > 0.7 ? 0.025 : 0), -1.5 + j * 1.5 - 0.012, DARK[Math.floor(hash3(i, j, 2, 773) * 4)], { b: 0.05 });
  // The hearth: laid stone round an arched mouth.
  const [x0, x1, z0, z1, y0, y1] = [-4, 1, -2.5, 1, 0.75, 3.5];
  const c = -1.5;
  const path = roundPath(1.5, 2.2, { jamb: 2, n: 9, y0: 1.55, flat: 0.72 });
  const o = { row: 0.46, long: 0.85, out: 0.05, mortar: MORTAR, seed: 5 };
  const f = new Wall([x0, 0, z1], [1, 0, 0], x1 - x0);
  ashlar(K, f, y0, y1, GRANITE, { ...o, mortar: null, mid: c - x0, arch: (y) => (y < 1.55 || y > 3.4 ? -1 : (y > 2.2 ? 1.5 * Math.sqrt(Math.max(0, 1 - ((y - 2.2) / 1.08) ** 2)) : 1.5) + 0.18) });
  wallRound(K, path, x0, x1, y0, y1, z1 - 0.004, MORTAR, { cx: c });
  K.of(SKIN.STONE).face([[x0, y0, z1 - 0.004], [x1, y0, z1 - 0.004], [x1, 1.55, z1 - 0.004], [x0, 1.55, z1 - 0.004]], [0, 0, 1], MORTAR);
  K.masonry(x0, y0, z0, x1, y1, z1, GRANITE, { ...o, sides: 'xXz' });
  archRing(K, path, 0.36, 0.2, z1 + 0.12, [DARK[2], 0x77736e, DARK[0]], { cx: c, proud: 0.04 });
  block(K, c - 1.95, 1.3, 0.3, c + 1.95, 1.56, z1 + 0.34, GRANITE[2], { b: 0.05, ends: 'ab' });
  // The fire in it: a black throat, a bed of coals, tongues.
  K.next();
  K.of(SKIN.DARK).face([[c - 1.6, 1.4, -0.6], [c + 1.6, 1.4, -0.6], [c + 1.6, 3.4, -0.6], [c - 1.6, 3.4, -0.6]], [0, 0, 1], 0x2a1610);
  for (const s of [-1, 1]) K.face([[c + s * 1.6, 1.4, -0.6], [c + s * 1.6, 1.4, 0.3], [c + s * 1.6, 3.4, 0.3], [c + s * 1.6, 3.4, -0.6]], [-s, 0, 0], 0x3a1c12);
  K.of();
  G.next();
  G.of(SKIN.BARE).face([[c - 1.4, 1.58, -0.55], [c + 1.4, 1.58, -0.55], [c + 1.4, 1.58, 0.9], [c - 1.4, 1.58, 0.9]], UP, 0xe8561c);
  for (let k = 0; k < 22; k++) {
    const q = (i) => hash3(k, i, 4, 774);
    (k % 2 ? K : G).chunk([c + (q(1) * 2 - 1) * 1.3, 1.62, -0.45 + q(2) * 1.25], [0.17, 0.12, 0.15], k % 2 ? [0x2a2322, 0x3a2620][k % 4 >> 1] : [0xff8a28, 0xffb040, 0xf0641c][k % 3], { n: 6, seed: k, stuff: SKIN.DARK });
  }
  for (const [a, b, t] of [[-0.75, 0.05, 0.95], [0.1, -0.05, 1.3], [0.85, 0.1, 0.85]]) flame(G, [c + a, 1.6, b], t, t * 0.26, FIRE, { seed: t * 7, tongues: 3 });
  // The hood: dressed slabs drawing in to the stack, bound in bronze, runes on its brow.
  const hood = [rect(5.3, 3.8, 3.5, 0.3, c, -0.75), rect(5.3, 3.8, 3.86, 0.3, c, -0.75), rect(3.3, 2.7, 5.2, 0.3, c, -0.75)];
  loft(K, hood, (k, j) => shade(GRANITE[1], (k ? 0.96 : 1.12) + (j % 2) * 0.05));
  loft(K, [rect(3.36, 2.76, 5.1, 0.3, c, -0.75), rect(3.5, 2.9, 5.16, 0.32, c, -0.75), rect(3.5, 2.9, 5.42, 0.32, c, -0.75), rect(3.2, 2.6, 5.5, 0.3, c, -0.75)], BRONZE, { stuff: SKIN.BRASS });
  for (let k = 0; k < 5; k++) {
    const t = 0.36;
    glyph(G, (a, b, d) => [c - 1.56 + k * 0.78 + a, 4.16 + b * 0.78, 1.15 - (0.3 + b) * 0.41 + 0.02 + d], 0.62, k + 2, k % 2 ? 0xffb050 : 0xff8a30, { w: 0.13 });
    void t;
  }
  // The stack, stepping in once, its own fire at the top.
  K.masonry(-3, 5.4, -2, 0, 9.6, 0.5, GRANITE, { row: 0.5, long: 0.9, out: 0.045, mortar: MORTAR, seed: 8 });
  block(K, -3.1, 9.6, -2.1, 0.1, 9.9, 0.6, GRANITE[2], { b: 0.1, ends: 'ab' });
  K.masonry(-2.86, 9.9, -1.86, -0.14, 12.7, 0.36, GRANITE, { row: 0.5, long: 0.85, out: 0.045, mortar: MORTAR, seed: 9 });
  keyBand(K, [-2.86, 10.9, 0.4], [1, 0, 0], [0, 0, 1], 2.72, 0.56, BRONZE, { step: 0.9, out: 0.07 });
  for (const [a, b, p, q] of [[-3.1, -2.1, 0.1, -1.5], [-3.1, 0, 0.1, 0.6], [-3.1, -1.5, -2.5, 0], [-0.5, -1.5, 0.1, 0]]) block(K, a, 12.7, b, p, 13.1, q, GRANITE[2], { b: 0.08, ends: 'ab' });
  for (const a of [-2.85, -0.15]) for (const b of [-1.85, 0.35]) block(K, a - 0.25, 13.05, b - 0.25, a + 0.25, 13.5, b + 0.25, GRANITE[0], { b: 0.08 });
  G.next();
  G.face([[-2.5, 12.95, -1.5], [-0.5, 12.95, -1.5], [-0.5, 12.95, 0], [-2.5, 12.95, 0]], UP, 0xff8a30);
  flame(G, [-1.5, 12.9, -0.75], 0.62, 0.4, FIRE, { seed: 3, tongues: 4 });
  // Bellows on their frame: boards, pleated leather, a nozzle to the hearth, a pull-beam and its chain.
  K.in([2.35, 0.75, -1.05], 0, () => {
    for (const s of [-1, 1]) {
      K.bar([0.2, 0, s * 0.95], [0.2, 2.9, s * 0.95], 0.18, 0.18, TIMBER, { up: [0, 0, 1], stuff: SKIN.WOOD });
      K.bar([-0.75, 0.7, s * 0.95], [1.1, 0.7, s * 0.95], 0.14, 0.16, shade(TIMBER, 1.1), { up: UP, stuff: SKIN.WOOD });
    }
    K.bar([0.2, 2.84, -1.15], [0.2, 2.84, 1.15], 0.16, 0.2, TIMBER, { up: UP, stuff: SKIN.WOOD });
    K.in([0.1, 1.45, 0], { roll: 0.12 }, () => {
      const R = (r, y) => [[-1.0, y * 0.35, -0.12], [-0.5, y * 0.6, -r * 0.72], [0.3, y, -r], [0.95, y, -r * 0.72], [1.05, y, 0], [0.95, y, r * 0.72], [0.3, y, r], [-0.5, y * 0.6, r * 0.72], [-1.0, y * 0.35, 0.12]];
      const n = 7;
      loft(K, Array.from({ length: n + 1 }, (_, k) => R(k % 2 ? 0.86 : 0.7, -0.42 + (k / n) * 0.84)), (k) => (k % 2 ? 0x6a4028 : 0x7a4c30), { stuff: SKIN.LEATHER, ends: '' });
      for (const [y, t] of [[-0.5, 0.1], [0.42, 0.1]]) loft(K, [R(0.9, y).map(([p, q, r]) => [p, q, r]), R(0.9, y + t * (y < 0 ? 1 : 1)).map(([p, q, r]) => [p, q + (Math.abs(p) > 0.8 ? t * 0.4 : 0), r])], 0x8a5a36, { stuff: SKIN.WOOD, grain: [1, 0, 0], ends: 'ab' });
      K.turn([-0.96, 0, 0], [-1, -0.1, 0], [[0.14, 0], [0.1, 0.24, IRON_C], [0.07, 0.62, IRON_C], [0.09, 0.64, IRON_C], [0.09, 0.72, IRON_C], [0.04, 0.72, 0x1c1a1a]], { sides: 8, stuff: SKIN.IRON });
    });
    K.bar([1.3, 2.62, 0], [-0.6, 3.1, 0], 0.13, 0.15, shade(TIMBER, 1.2), { up: UP, stuff: SKIN.WOOD });
    K.chain([[1.0, 2.66, 0], [1.0, 2.0, 0]], 0.2, IRON_C);
  });
  // The anvil on its block, a hammer left on it; tongs and hammers on a rack.
  K.in([3.25, 0.75, 1.95], 0, () => {
    K.turn([0, 0, 0], 'y', [[0.56, 0], [0.5, 0.2, 0x6b4a2e, SKIN.ROUGH], [0.5, 0.72, 0x73502f, SKIN.ROUGH]], { sides: 10, grain: 'along' });
    K.disc([0, 0.72, 0], 'y', 0.5, 0xb08a58, { sides: 10, stuff: SKIN.END });
    K.turn([0, 0.5, 0], 'y', [[0.5, 0], [0.53, 0.01, IRON_C], [0.53, 0.1, IRON_C], [0.5, 0.11, IRON_C]], { sides: 10, stuff: SKIN.IRON });
    K.in([-0.08, 0.72, 0], 0, () => anvil(K, { h: 0.66, w: 1.0 }));
  });
  // Quench trough, hooped, brim-full.
  for (const s of [-1, 1]) {
    K.boards([-4, 0.79, 2.12 + s * 0.6 + (s > 0 ? 0 : 0)], [3, 0, 0], [0, 0.96, 0], 3, 0.1, (k) => shade(TIMBER, 1.1 + (k % 2) * 0.12), { both: true });
    K.boards([-2.5 + s * 1.45, 0.79, 2.72], [0, 0, -1.2], [0, 0.96, 0], 3, 0.1, (k) => shade(TIMBER, 1.05 + (k % 2) * 0.1), { both: true });
  }
  for (const a of [-3.7, -2.5, -1.3]) {
    K.box(a - 0.06, 0.75, 1.5, a + 0.06, 1.8, 1.54, IRON_C, { stuff: SKIN.IRON });
    K.box(a - 0.06, 0.75, 2.71, a + 0.06, 1.8, 2.76, IRON_C, { stuff: SKIN.IRON });
  }
  K.next();
  K.of(SKIN.BARE).face([[-3.92, 1.62, 1.52], [-1.08, 1.62, 1.52], [-1.08, 1.62, 2.7], [-3.92, 1.62, 2.7]], UP, 0x2e6a8a);
  K.of();
  for (const [a, y] of [[-0.35, 0], [-0.02, 0.2]]) K.bar([a - 0.02, 0.8, 1.95 - y], [a, 2.5, 1.16], 0.05, 0.05, IRON_DARK, { up: UP, stuff: SKIN.IRON });
  // Coal banked by the hearth, ingots stacked and one still hot.
  for (let k = 0; k < 14; k++) {
    const q = (i) => hash3(k, i, 9, 775);
    K.chunk([1.6 + q(1) * 0.9, 0.82 + q(2) * 0.24, 0.35 + q(3) * 0.8], [0.18, 0.14, 0.16], [0x2c2a2e, 0x38353a, 0x232124][k % 3], { n: 7, seed: k, stuff: SKIN.DARK });
  }
  for (let k = 0; k < 6; k++) {
    const [r, i] = k < 3 ? [0, k] : k < 5 ? [1, k - 2.5] : [2, 1];
    loft(K, [rect(0.72, 0.24, 0.75 + r * 0.16, 0, 0.75, 2.2 + i * 0.27), rect(0.6, 0.16, 0.9 + r * 0.16, 0, 0.75, 2.2 + i * 0.27)], [0xb0b6be, BRONZE, 0xb0b6be, GOLD, 0x9aa2ac, GOLD][k], { stuff: k % 2 ? SKIN.BRASS : SKIN.IRON });
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------ the terraces ------------------------------------------------------------ */

/** A rune stone, 7 m high: a hewn slab with a cut border, its spell burning down its face, a capstone and moss at its foot. */
export function runeStone(seed = 1) {
  const [K, G] = trio(seed * 23 + 9);
  K.footHigh = 1;
  const q = (k) => (hash3(k, seed, 5, 776) - 0.5) * 0.12;
  const R = [[2, 1.0, 0], [1.94, 0.96, 1.6], [1.88, 0.92, 3.6], [1.8, 0.88, 5.4], [1.6, 0.84, 6.3]];
  loft(K, R.map(([w, d, y], k) => rect(w, d, y, 0.2, q(k), 0).map(([x, yy, z], j) => [x + q(k * 9 + j) * 0.5, yy, z])), (k, j) => shade(DARK[(k + seed) % 3], 1.02 + (j % 2) * 0.1));
  // A border raised round the field, crossed at its head.
  const f = 0.47;
  for (const s of [-1, 1]) K.bar([s * 0.62, 0.9, f], [s * 0.56, 5.7, f - 0.03], 0.13, 0.08, shade(DARK[2], 1.12), { up: [0, 0, 1], stuff: SKIN.STONE });
  for (const [y, w] of [[0.9, 0.7], [5.74, 0.62]]) K.bar([-w, y, f], [w, y, f - 0.01], 0.13, 0.09, shade(DARK[2], 1.12), { up: [0, 0, 1], stuff: SKIN.STONE });
  for (let k = 0; k < 5; k++) {
    const y = 1.18 + k * 0.88;
    glyph(G, (a, b, d) => [a, y + b, f + 0.006 - k * 0.006 + d], 0.68, k * 2 + seed * 3, RUNE, { w: 0.15 });
    if (k) K.bar([-0.5, y - 0.1, f - 0.02], [0.5, y - 0.1, f - 0.02], 0.05, 0.06, shade(DARK[2], 1.06), { up: [0, 0, 1], stuff: SKIN.STONE, skip: 'nf' });
  }
  // The capstone, bound in gold.
  loft(K, [rect(1.66, 0.9, 6.2, 0.2), rect(1.7, 0.94, 6.24, 0.2), rect(1.7, 0.94, 6.42, 0.2), rect(1.6, 0.84, 6.46, 0.2)], GOLD, { stuff: SKIN.BRASS, ends: '' });
  loft(K, [rect(1.5, 0.8, 6.44, 0.18), rect(1.3, 0.72, 6.78, 0.18, q(3)), rect(0.62, 0.42, 7, 0.1, q(3))], shade(DARK[2], 1.04));
  G.turn([0, 6.0, f - 0.06], 'z', [[0.13, 0], [0.1, 0.05, RUNE], [0, 0.08, 0xd8fbff]], { sides: 6, smooth: false });
  rubble(K, [0, 0, 0], [0.92, 0.46], 8, 0.24, DARK, seed + 3);
  for (let k = 0; k < 7; k++) {
    const a = hash3(k, seed, 1, 777) * TAU;
    K.chunk([Math.cos(a) * 0.86, 0.12 + hash3(k, seed, 2, 777) * 0.3, Math.sin(a) * 0.44], [0.17, 0.08, 0.1], [0x6a8a42, 0x587838][k % 2], { n: 6, seed: k, stuff: SKIN.LEAF });
  }
  return pieces(K, G);
}

/** A standing brazier: a stone foot, a wrought stem with four stays, an eight-sided bowl and its fire (y 3.5 to 4.75). */
export function dwarfBrazier() {
  const [K, G] = trio(33);
  block(K, -0.98, 0, -0.98, 0.98, 0.3, 0.98, DARK[2], { b: 0.08, all: true });
  loft(K, [ngon(8, 0.62, 0.3), ngon(8, 0.52, 0.44), ngon(8, 0.2, 0.6), ngon(8, 0.17, 2.3), ngon(8, 0.3, 2.7)], IRON_C, { stuff: SKIN.IRON, ends: '' });
  for (const y of [1.0, 2.1]) loft(K, [ngon(8, 0.18, y - 0.09), ngon(8, 0.27, y - 0.05), ngon(8, 0.27, y + 0.05), ngon(8, 0.18, y + 0.09)], GOLD, { stuff: SKIN.BRASS, ends: '' });
  const S = HALF;
  loft(K, [ngon(8, 0.3, 2.66, { spin: S }), ngon(8, 0.76, 2.92, { spin: S }), ngon(8, 1.0, 3.42, { spin: S }), ngon(8, 1.06, 3.42, { spin: S }), ngon(8, 1.06, 3.54, { spin: S }), ngon(8, 0.92, 3.54, { spin: S }), ngon(8, 0.74, 3.32, { spin: S })], (k) => (k === 3 ? shade(GOLD, 0.92) : k > 3 ? 0x2a2624 : shade(IRON_C, 0.94 + (k % 2) * 0.1)), { stuff: SKIN.IRON, ends: '' });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.785;
    const p = (l, y) => [Math.cos(a) * l, y, Math.sin(a) * l];
    K.line([p(0.17, 1.7), p(0.5, 1.95), p(0.74, 2.4), p(0.86, 3.0)], 0.05, shade(IRON_C, 1.1), { sides: 4, stuff: SKIN.IRON });
    K.bar(p(1.02, 3.46), p(1.12, 3.86), 0.12, 0.08, GOLD, { up: [Math.cos(a), 0, Math.sin(a)], to: [0.3, 0.6], stuff: SKIN.BRASS });
  }
  K.disc([0, 3.33, 0], 'y', 0.78, 0x241c1a, { sides: 8, spin: 0.0625, stuff: SKIN.DARK });
  for (let k = 0; k < 8; k++) {
    const a = k * 2.4;
    const l = 0.72 * Math.sqrt((k + 0.3) / 8);
    (k % 2 ? G : K).chunk([Math.cos(a) * l, 3.46 + (0.7 - l) * 0.12, Math.sin(a) * l], [0.21, 0.15, 0.19], k % 2 ? 0xff7a22 : [0x2a2322, 0x3a2a24][k & 1], { n: 6, seed: k, stuff: SKIN.DARK });
  }
  flame(G, [0, 3.46, 0], 1.28, 0.4, FIRE, { seed: 2, tongues: 4 });
  return pieces(K, G);
}

/** A pillar of the terraces: a stepped foot, an eight-sided shaft in drums, a belt of gold, a head stepped out to its slab. */
export function dwarfPillar(h = 9) {
  const [K] = trio(45);
  K.footHigh = 1;
  block(K, -1.5, 0, -1.5, 1.5, 0.45, 1.5, GRANITE[1], { b: 0.08 });
  loft(K, [rect(2.6, 2.6, 0.45, 0.3), rect(2.6, 2.6, 0.75, 0.3), rect(2.3, 2.3, 0.95, 0.5)], GRANITE[2]);
  const top = h - 1.0;
  const n = Math.max(3, Math.round((top - 0.95) / 1.35));
  const r = (y) => 1.14 - 0.12 * ((y - 0.95) / (top - 0.95));
  const S = HALF;
  const band = 0.95 + (top - 0.95) * 0.62;
  for (let k = 0; k < n; k++) {
    const [y0, y1] = [0.95 + ((top - 0.95) * k) / n, 0.95 + ((top - 0.95) * (k + 1)) / n];
    const g = 0.03;
    // Each drum with a panel sunk in its sides.
    loft(K, [ngon(8, r(y0) - g, y0, { spin: S }), ngon(8, r(y0), y0 + g, { spin: S }), ngon(8, r(y1), y1 - g, { spin: S }), ngon(8, r(y1) - g, y1, { spin: S })], (q, j) => shade(GRANITE[(k * 3 + 1) % 4], 0.97 + (j % 2) * 0.07), { ends: '' });
  }
  loft(K, [ngon(8, r(band) - 0.02, band - 0.28, { spin: S }), ngon(8, r(band) + 0.09, band - 0.22, { spin: S }), ngon(8, r(band) + 0.09, band + 0.22, { spin: S }), ngon(8, r(band) - 0.02, band + 0.28, { spin: S })], GOLD, { stuff: SKIN.BRASS, ends: '' });
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0) / 8) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const m = (r(band) + 0.09) * Math.cos(Math.PI / 8);
    glyph(K, (u, v, d) => [c * (m + d) - s * u, band - 0.15 + v, s * (m + d) + c * u], 0.3, k, 0x5a3c14, { w: 0.2, d: 0.006, stuff: SKIN.DARK });
  }
  loft(K, [ngon(8, 1.0, top, { spin: S }), ngon(8, 1.12, top + 0.1, { spin: S }), ngon(8, 1.12, top + 0.28, { spin: S }), ngon(8, 1.36, top + 0.62, { spin: S }), ngon(8, 1.42, h, { spin: S })], (k, j) => shade(GRANITE[2], 0.96 + (j % 2) * 0.06));
  block(K, -1.36, h - 0.1, -1.36, 1.36, h + 0.26, 1.36, GRANITE[0], { b: 0.05, ends: 'ab' });
  block(K, -1.5, h + 0.26, -1.5, 1.5, h + 0.75, 1.5, GRANITE[2], { b: 0.1, ends: 'ab' });
  for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) keyBand(K, [nx * 1.5 - nz * -1.3 * 1 * (nz ? 1 : 0) * -1 * (nz > 0 ? 1 : 1), h + 0.32, nz * 1.5 + (nx ? nx * 1.3 : 0)], nz ? [nz, 0, 0] : [0, 0, -nx], [nx, 0, nz], 2.6, 0.3, BRONZE, { step: 0.52, out: 0.03 });
  return pieces(K);
}

