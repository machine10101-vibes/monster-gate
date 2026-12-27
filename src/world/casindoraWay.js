import { GRANITE, IRON_C, IRON_DARK, ROPE_C, SKIN, TIMBER, UP, archRing, ashlar, block, bucket, glyph, go, hash3, lash, lerp3, loft, mix, pieces, pole, rect, roundPath, rubble, sag, shade, strap, trio, wallRound } from './dwarfKit.js';
import { Wall } from './houseKit.js';

/** What stands along Casindora's roads: the stone bridges, the waymarks and cairns, the miners' tents. */

const MORTAR = 0x4f4c49;
const PALE = [0xa8a29a, 0x9c968e, 0xb2aca4, 0x948f88];

const bridgeCache = new Map();
/**
 * A stone bridge `span` units long (along +x), deck `width` units either side of the middle, its walking surface at local
 * y 0: arches of cut stones on piers with cutwaters, a string course, a flagged deck between parapets under their copings.
 */
export function buildStoneBridge(span, width) {
  const key = Math.round(span) + ':' + Math.round(width * 2);
  if (bridgeCache.has(key)) return bridgeCache.get(key);
  const [K] = trio(Math.round(span) + 7);
  K.foot = 1;
  const arches = Math.max(1, Math.round(span / 9));
  const each = span / arches;
  const [deep, spring, crown] = [-4, -3.1, -0.95];
  const hw = each * 0.41;
  const face = width - 0.3;
  const flat = (crown - spring) / hw;
  const n = Math.max(9, Math.round(hw * 3.2)) | 1;
  const path = roundPath(hw, spring, { jamb: 2, n, y0: deep, flat });
  const open = (y) => (y > crown + 0.42 ? -1 : (y > spring ? hw * Math.sqrt(Math.max(0, 1 - ((y - spring) / (crown - spring)) ** 2)) : hw) + 0.3);
  for (const turn of [0, Math.PI]) K.in([0, 0, 0], turn, () => {
    for (let a = 0; a < arches; a++) {
      const x0 = -span / 2 + a * each;
      const cx = x0 + each / 2;
      wallRound(K, path, x0, x0 + each, deep, -0.2, face - 0.004, MORTAR, { cx });
      ashlar(K, new Wall([x0, 0, face], [1, 0, 0], each), deep, -0.2, GRANITE, { row: 0.42, long: 0.86, out: 0.045, seed: a * 9 + (turn ? 5 : 2), arch: open });
      archRing(K, path, 0.44, face - 0.12, face + 0.07, [PALE[0], PALE[1], PALE[3]], { cx, proud: 0.03 });
      // The keystone, standing down and out of the ring.
      loft(K, [0, 1].map((i) => [[cx - 0.2 + i * 0.02, crown - 0.1, face - 0.05 + i * 0.2], [cx + 0.2 - i * 0.02, crown - 0.1, face - 0.05 + i * 0.2], [cx + 0.28 - i * 0.02, crown + 0.56, face - 0.05 + i * 0.2], [cx - 0.28 + i * 0.02, crown + 0.56, face - 0.05 + i * 0.2]]), PALE[2]);
    }
    // Cutwaters before the piers, half ones against the banks, each under a sloped cap.
    for (let a = 0; a <= arches; a++) {
      const x = -span / 2 + a * each;
      const r = each * 0.09 + 0.14;
      const [lo, hi] = [a ? x - r : x, a < arches ? x + r : x];
      const nose = (y, d) => [[lo, y, face], [hi, y, face], [Math.min(span / 2, Math.max(-span / 2, x + (hi - lo) * 0.12)), y, face + d], [Math.min(span / 2, Math.max(-span / 2, x - (hi - lo) * 0.12)), y, face + d]];
      for (let k = 0; k < 4; k++) loft(K, [nose(deep + k * 0.5 + 0.008, 0.28), nose(deep + k * 0.5 + 0.492, 0.28)], GRANITE[(a + k) % 4], { ends: '' });
      loft(K, [nose(deep + 2, 0.3), nose(deep + 2.12, 0.3), [[lo, deep + 2.8, face], [hi, deep + 2.8, face], [x, deep + 2.8, face + 0.03], [x, deep + 2.8, face + 0.03]]], PALE[a % 4], { ends: '' });
    }
    // The string course the parapet stands out on, the parapet, its copings, a pier over each pier below.
    const m = Math.round(span / 1.5);
    const at = (k) => -span / 2 + (span * k) / m;
    for (let k = 0; k < m; k++) {
      const [a, b] = [at(k) + 0.008, at(k + 1) - 0.008];
      block(K, a, -0.24, face - 0.1, b, -0.02, width - 0.02, PALE[(k * 3) % 4], { b: 0.04 });
      block(K, a, 0.82, width - 0.44, b, 1.02, width, PALE[(k * 3 + 1) % 4], { b: 0.05 });
    }
    K.masonry(-span / 2, -0.03, width - 0.37, span / 2, 0.82, width - 0.07, GRANITE, { row: 0.42, long: 0.8, out: 0.03, mortar: MORTAR, sides: 'zZ' });
    for (let a = 0; a <= arches * 2; a++) {
      const x = Math.min(span / 2 - 0.3, Math.max(-span / 2 + 0.3, -span / 2 + (a * each) / 2));
      block(K, x - 0.28, -0.03, width - 0.46, x + 0.28, 1.06, width, GRANITE[(a + 1) % 4], { b: 0.02 });
      loft(K, [rect(0.6, 0.48, 1.04, 0, x, width - 0.24), rect(0.6, 0.48, 1.12, 0, x, width - 0.24), rect(0.3, 0.2, 1.25, 0, x, width - 0.24)], PALE[a % 4]);
    }
  });
  // Under the arches: the vault, stone by stone along the span.
  for (let a = 0; a < arches; a++) {
    const cx = -span / 2 + (a + 0.5) * each;
    K.next();
    K.of(SKIN.STONE, [0, 0, 1]);
    for (let k = 0; k < path.length - 1; k++) {
      const [p, q] = [path[k], path[k + 1]];
      K.face([[cx + p[0], p[1], -face], [cx + q[0], q[1], -face], [cx + q[0], q[1], face], [cx + p[0], p[1], face]], [-(p[0] + q[0]) / 2, -Math.max(0.1, (p[1] + q[1]) / 2 - spring) * 1.4, 0], shade(GRANITE[k % 4], 0.8), { rims: [0, 1, 0, 1] });
    }
    K.of();
  }
  // The deck, great flags bedded a little unevenly in tone, dead level to walk on; the ends closed.
  K.stones([-span / 2, -0.03, -width + 0.36], [0, 0, width * 2 - 0.72], [span, 0, 0], PALE, { row: 0.95, long: 1.3, out: 0.03, mortar: 0x5c5853, seed: 5 });
  K.next();
  for (const s of [-1, 1]) K.face([[s * span / 2, deep, -face], [s * span / 2, deep, face], [s * span / 2, -0.03, face], [s * span / 2, -0.03, -face]], [s, 0, 0], GRANITE[1], { stuff: SKIN.STONE });
  const parts = pieces(K);
  bridgeCache.set(key, parts);
  return parts;
}

/** A waymark: a squared post in a ring of stones, three pointed boards with their names cut in runes, a cap against the rain. */
export function buildWaymark() {
  const [K] = trio(14);
  K.bar([0, 0, 0], [0.03, 4.86, 0.02], 0.44, 0.44, TIMBER, { up: [0, 0, 1], to: [0.84, 0.84], stuff: SKIN.WOOD });
  for (const y of [0.9, 2.7]) strap(K, [0.01, y, 0.01], 0.43 - y * 0.012, 0.43 - y * 0.012, 0.13, IRON_C);
  loft(K, [rect(0.42, 0.42, 4.8), rect(0.74, 0.74, 4.84), rect(0.74, 0.74, 4.92), rect(0.1, 0.1, 5.25)], (k) => (k === 2 ? 0x5a3a22 : 0x4a2f1c), { stuff: SKIN.WOOD, ends: 'ab', grain: [1, 0, 0] });
  const board = (yaw, y, len, tone, k, tilt) => K.in([0, y, 0], { yaw, roll: tilt }, () => {
    const E = [[-0.42, -0.23], [len - 0.42, -0.25], [len, 0.0], [len - 0.42, 0.25], [-0.42, 0.23], [-0.34, 0.02]];
    loft(K, [0.2, 0.29].map((z) => E.map(([a, b]) => [a, b, z])), tone, { stuff: SKIN.WOOD, grain: [1, 0, 0], ends: 'ab' });
    // A cut line along each edge, and the name.
    for (const s of [-1, 1]) K.face([[-0.28, s * 0.18 - 0.012, 0.292], [len - 0.46, s * 0.2 - 0.012, 0.292], [len - 0.46, s * 0.2 + 0.012, 0.292], [-0.28, s * 0.18 + 0.012, 0.292]], [0, 0, 1], shade(tone, 0.5), { stuff: SKIN.DARK });
    const n = Math.floor((len - 0.75) / 0.2);
    for (let i = 0; i < n; i++) glyph(K, (a, b, d) => [0.02 + i * 0.2 + a, -0.12 + b, 0.29 + d], 0.24, k + i * 3, 0x3a2414, { w: 0.15, d: 0.004, stuff: SKIN.DARK });
    for (const [a, b] of [[-0.1, 0.1], [0.1, -0.1]]) K.turn([a, b, 0.285], 'z', [[0.03, 0], [0.024, 0.02, IRON_DARK], [0, 0.026, IRON_DARK]], { sides: 6, stuff: SKIN.IRON });
  });
  board(0, 4.3, 1.72, 0xb0884e, 1, 0.02);
  board(Math.PI, 3.74, 1.6, 0xa07a44, 4, -0.03);
  board(-Math.PI / 2, 3.16, 1.72, 0xb98f56, 2, 0.025);
  rubble(K, [0, 0, 0], 0.42, 7, 0.26, GRANITE, 3);
  for (let k = 0; k < 2; k++) K.chunk([Math.cos(k * 2.6 + 0.6) * 0.26, 0.2, Math.sin(k * 2.6 + 0.6) * 0.26], [0.17, 0.13, 0.15], GRANITE[k % 4], { n: 7, seed: k + 20, stuff: SKIN.STONE });
  return pieces(K);
}

/** A cairn the way trail-markers are left in the high country: flat stones laid one on another, chocked with small ones. */
export function buildCairn(seed = 1) {
  const [K] = trio(seed * 11 + 2);
  K.foot = 0.7;
  const q = (k, i) => hash3(k, i, seed, 792);
  const tones = [0x8a8680, 0x7c7872, 0x969189, 0x827a70, 0x8f8a86];
  let y = -0.08;
  const R = [1.08, 0.94, 0.86, 0.68, 0.58, 0.42, 0.27];
  const H = [0.66, 0.54, 0.6, 0.48, 0.52, 0.42, 0.4];
  R.forEach((r, k) => {
    const [x, z] = [(q(k, 1) - 0.5) * 0.22, (q(k, 2) - 0.5) * 0.22];
    const base = shade(tones[Math.floor(q(k, 3) * 5)], 0.94 + q(k, 4) * 0.14);
    K.chunk([x, y + H[k] / 2, z], [r, H[k] * 0.56, r * (0.82 + q(k, 5) * 0.16)], (up) => (up > 0.7 ? mix(base, 0x7e8a5c, 0.3) : base), { n: 9, seed: seed * 20 + k, stuff: SKIN.STONE, under: 0.8, turn: q(k, 6) * 6 });
    // Chocks where one stone rocks upon the next.
    if (k && k < 6) for (let i = 0; i < 1 + (k % 2); i++) {
      const a = q(k, 7) * 6.28 + i * 2.6;
      K.chunk([x + Math.cos(a) * r * 0.86, y + 0.02, z + Math.sin(a) * r * 0.78], [0.17, 0.09, 0.13], tones[(k + i) % 5], { n: 4, seed: seed * 7 + k * 3 + i, stuff: SKIN.STONE, turn: a });
    }
    y += H[k] * 0.93;
  });
  rubble(K, [0, 0, 0], 1.0, 4, 0.22, tones, seed + 4);
  return pieces(K);
}

/** A miner's tent: weathered canvas over a ridge pole, its door flaps tied back, guys to their pegs, a bedroll inside. */
export function buildMinerTent(color = 0xc8b48a) {
  const [K] = trio((color & 0xff) + 3);
  K.footHigh = 0.6;
  const [zf, zb, top, half] = [1.82, -1.82, 3.18, 2.12];
  const dark = shade(color, 0.42);
  const tone = (i, j) => shade(color, 0.95 + hash3(i, j, color & 255, 793) * 0.08 - (j === 4 ? 0.1 : 0));
  // The poles: two shears and the ridge.
  for (const z of [zf + 0.04, zb - 0.04]) pole(K, [0, 0, z], [0, 3.66, z], 0.1, TIMBER, { r1: 0.075 });
  pole(K, [0, top + 0.02, zb - 0.32], [0, top + 0.02, zf + 0.32], 0.075, shade(TIMBER, 1.16), { r1: 0.07 });
  for (const z of [zf + 0.04, zb - 0.04]) lash(K, [0, top + 0.02, z], UP, 0.1, 3, { thick: 0.035 });
  // The two slopes, sagging between ridge and hem; the hem scalloped up between its pegs.
  const slope = (s) => (i, j) => {
    const [u, t] = [i / 8, j / 5];
    const z = zb + (zf - zb) * u;
    const dip = Math.sin(u * Math.PI) * 0.1 * (1 - t);
    const belly = Math.sin(t * Math.PI) * 0.13 * (1 + 0.3 * Math.cos(u * Math.PI * 4));
    const hem = j === 5 ? 0.05 + (i % 2) * 0.12 : 0;
    return [s * (half * t - belly * 0.7), top + 0.09 - dip - (top + 0.09) * t - belly * 0.55 + hem, z * (1 + t * 0.03)];
  };
  for (const s of [-1, 1]) {
    K.cloth(8, 5, slope(s), tone, { out: [s, 0.7, 0], back: 0.5, seams: true, thin: 0.014 });
    // A patch, stitched on; loops and guys out to pegs.
    const P = (i, j) => slope(s)(i, j);
    if (s > 0) K.cloth(1, 1, (i, j) => go(lerp3(P(5, 2), P(6, 3), i * 0.8 + 0.1).map((v, q) => (q === 2 ? P(5, 2)[2] + (0.1 + i * 0.3) : P(5, 2)[q] + (P(5, 3)[q] - P(5, 2)[q]) * (0.15 + j * 0.7))), [0.83, 0.55, 0], 0.03), shade(color, 0.78), { out: [s, 0.7, 0], back: 0.5 });
    for (const i of [1, 4, 7]) {
      const p = P(i, 3);
      const peg = [s * 2.44, 0.06, p[2] * 1.06];
      K.line(sag(go(p, [s, 0.6, 0], 0.02), peg, 0.02, 2), 0.022, ROPE_C, { sides: 4, ends: false });
      K.bar([peg[0] - s * 0.05, -0.04, peg[2]], [peg[0] + s * 0.04, 0.26, peg[2]], 0.07, 0.07, 0x9a7040, { up: UP, stuff: SKIN.WOOD });
    }
    // The door flap of this side, gathered and tied back to its shear.
    K.cloth(4, 6, (i, j) => {
      const [u, t] = [i / 4, j / 6];
      const e = slope(s)(8, 0);
      const outer = [s * half * t * 0.97, (top + 0.06) * (1 - t) + 0.05, zf - 0.02];
      const pinch = 0.34 + 0.4 * Math.abs(t - 0.62) * (t > 0.62 ? 1.3 : 1);
      const inner = [outer[0] * (1 - Math.min(1, pinch + 0.18)) + s * 0.05 * (1 - t), outer[1], zf + 0.05];
      const p = lerp3(inner, outer, u);
      void e;
      return [p[0], p[1], p[2] + (i % 2) * 0.12 * t + (1 - u) * 0.06];
    }, (i, j) => shade(color, (i % 2 ? 0.96 : 0.86) - (j === 5 ? 0.06 : 0)), { out: [0, 0, 1], back: 0.5, thin: 0.012 });
    K.line([[s * 0.62, 1.24, zf + 0.14], [s * 0.96, 1.2, zf + 0.24], [s * 1.34, 1.22, zf + 0.04]], 0.035, ROPE_C, { sides: 5 });
    K.line(sag([0, 3.5, zf + 0.04], [s * 1.5, 0.06, 2.2], 0.03, 3), 0.024, ROPE_C, { sides: 4, ends: false });
    K.bar([s * 1.47, -0.04, 2.18], [s * 1.54, 0.26, 2.22], 0.07, 0.07, 0x9a7040, { up: UP, stuff: SKIN.WOOD });
  }
  // The closed back, a groundsheet, and the dark of the inside.
  K.cloth(4, 3, (i, j) => {
    const t = j / 3;
    return [(i / 4 - 0.5) * 2 * (half - 0.04) * t, (top + 0.04) * (1 - t) + 0.03, zb + 0.02 - Math.sin(t * 2.6) * 0.04 * (i % 2)];
  }, (i) => shade(color, i % 2 ? 0.9 : 0.96), { out: [0, 0, -1], back: 0.4, thin: 0.012, seams: true });
  K.face([[-half + 0.1, 0.02, zb], [half - 0.1, 0.02, zb], [half - 0.1, 0.02, zf], [-half + 0.1, 0.02, zf]], UP, mix(dark, 0x4a3a28, 0.5), { stuff: SKIN.CLOTH });
  // A bedroll, a pack of tools by the door.
  K.in([-0.95, 0.02, -0.3], 0.05, () => {
    loft(K, [rect(0.9, 2.3, 0, 0.08), rect(0.9, 2.3, 0.14, 0.08), rect(0.76, 2.14, 0.2, 0.08)], 0x6a4a3a, { stuff: SKIN.CLOTH });
    loft(K, [rect(0.94, 1.4, 0.05, 0.08, 0, 0.42), rect(0.94, 1.4, 0.2, 0.08, 0, 0.42), rect(0.8, 1.3, 0.25, 0.08, 0, 0.42)], 0x3f5a72, { stuff: SKIN.CLOTH });
    K.turn([-0.36, 0.3, -0.86], 'x', [[0, 0], [0.12, 0.03, 0xe0d4ba], [0.14, 0.36, 0xe0d4ba], [0.12, 0.7, 0xe0d4ba], [0, 0.73, 0xe0d4ba]], { sides: 8, stuff: SKIN.CLOTH });
  });
  K.in([1.0, 0.02, 0.9], 0.4, () => bucket(K, { r: 0.2, h: 0.32 }));
  return pieces(K);
}


