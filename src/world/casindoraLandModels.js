import { hash2, hash3, shade } from '../engine/voxel.js';
import { Cutter, outline, partsOf } from './cutKit.js';
import { GRANITE, RUNE, SKIN, block, glyph, loft, pieces, rect, rubble, trio } from './dwarfKit.js';
import { buildCrag, buildDuneGrass } from './landModels.js';

/**
 * What stands on Casindora's open ground and nowhere else: hoodoos in the badlands, crags in each country's own rock,
 * the dwarves' road stones and the fen's sedge. The rest of its wild dressing it shares with Noreldin (landModels.js).
 */


const RED = [0xb5623a, 0x9c4c2c, 0xcf8250, 0xa8563a, 0xc07048];

/**
 * A hoodoo: a pillar of soft red beds worn thin under the hard slab that still sits on its head. The beds wear at
 * their own rates, so its sides step in and out, and the foot spreads in what has fallen from it.
 */
export function buildHoodoo(seed, tall = 46, wide = 8) {
  const S = new Cutter();
  const V = 0.125;
  const H = tall * V;
  const W = wide * V;
  const sides = 11;
  const lean = (y) => [Math.sin(seed * 1.7) * y * 0.05, Math.cos(seed * 2.3) * y * 0.05];
  // Its beds, each with a thickness, a hardness and a colour of its own.
  const beds = [];
  for (let y = -0.2, k = 0; y < H - 0.05; k++) {
    const h = 0.26 + hash2(k, seed, 12) * 0.4;
    beds.push({ y, top: Math.min(H, y + h), soft: hash2(k, seed, 13), tone: RED[Math.floor(hash2(k, seed, 14) * 5)] });
    y += h;
  }
  // Not round: buttressed, with runnels worn down it.
  const runnel = Array.from({ length: sides }, (_, j) => 0.88 + hash2(j, seed, 15) * 0.26);
  const point = (y, j, r) => {
    const q = j % sides;
    const a = ((q + (hash2(q, seed, 16) - 0.5) * 0.5) / sides) * 6.283;
    const [ox, oz] = lean(Math.max(0, y));
    return [ox + Math.cos(a) * r * runnel[q], y, oz + Math.sin(a) * r * runnel[q]];
  };
  const radius = (b, k) => W * (0.56 + b.soft * 0.32 + (1 - b.y / H) * 0.24) + Math.max(0, 1 - (b.y + 0.2) / 1.1) ** 2 * 0.62 + (hash2(k, seed, 17) - 0.5) * 0.04;
  let below = null;
  beds.forEach((b, k) => {
    const r = radius(b, k);
    const r1 = r * (0.93 + hash2(k, seed, 18) * 0.05);
    for (let j = 0; j < sides; j++) {
      const mid = ((j + 0.5) / sides) * 6.283;
      const out = [Math.cos(mid), 0.1, Math.sin(mid)];
      const c = shade(b.tone, 0.93 + hash2(j, k + seed * 7, 19) * 0.14);
      const m = b.y + (b.top - b.y) * 0.24;
      // A shadowed joint at the foot of each bed, then its face.
      S.flat([point(b.y, j, r * 0.97), point(b.y, j + 1, r * 0.97), point(m, j + 1, r), point(m, j, r)], out, shade(c, 0.76));
      S.flat([point(m, j, r), point(m, j + 1, r), point(b.top, j + 1, r1), point(b.top, j, r1)], out, c);
      if (below != null && Math.abs(below - r * 0.97) > 0.01) {
        const over = below < r * 0.97;
        S.flat([point(b.y, j, below), point(b.y, j + 1, below), point(b.y, j + 1, r * 0.97), point(b.y, j, r * 0.97)], [0, over ? -1 : 1, 0], shade(over ? c : b.tone, over ? 0.6 : 1.1));
      }
    }
    below = r1;
  });
  // The hard cap: two courses of dark stone, split across.
  const [ox, oz] = lean(H);
  const R = W * (0.98 + hash2(seed, 5, 17) * 0.28);
  S.slab(outline(ox, oz, R * 0.92, 10, seed + 3, 0.18), H - 0.02, H + 0.36, 0x7c4630, (k) => [0x6a3a28, 0x74422e, 0x5e3424][k % 3], { bevel: 0.05, under: 0x43241a });
  S.slab(outline(ox + 0.05, oz - 0.03, R * 1.06, 9, seed + 7, 0.24), H + 0.34, H + 0.72, 0x8c5238, (k) => [0x7c4630, 0x70402c, 0x86502f][k % 3], { bevel: 0.08, under: 0x4a281c });
  S.lump([ox - R * 0.2, H + 0.78, oz + R * 0.16], [R * 0.5, 0.14, R * 0.42], 0x94593c, { n: 8, seed });
  for (let k = 0; k < 5; k++) {
    const a = k * 1.256 + seed;
    S.lump([ox + Math.cos(a) * R * 0.72, H + 0.72, oz + Math.sin(a) * R * 0.66], [0.13, 0.06, 0.11], 0x7c4630, { n: 6, seed: k });
  }
  // What has come down: blocks and rubble banked at the foot.
  for (let k = 0; k < 12; k++) {
    const a = k * 2.399 + seed;
    const r = W * 0.8 + 0.52 + hash2(k, seed, 20) * 0.32;
    const s = 0.12 + hash2(k, seed, 21) * 0.17;
    S.lump([Math.cos(a) * r, s * 0.3 - 0.14, Math.sin(a) * r], [s, s * 0.85, s * 0.9], k % 4 === 0 ? 0x7c4630 : RED[k % 5], { n: 8, seed: seed + k });
  }
  S.mound(0, 0, W * 0.8 + 0.92, 0.2, [0xb5623a, 0xc07048, 0xa8563a], { seed, rings: 2, sides: 12, y: -0.16 });
  return partsOf(S);
}

/** A dwarven road stone: a squat block of granite on a plinth, bound in bronze, its mile cut in runes that still burn. */
export function buildRoadStone(seed) {
  const [K, G] = trio(seed * 7 + 5);
  K.footHigh = 0.2;
  const q = (k) => hash3(k, seed, 3, 820);
  // Two plinth stones, the lower sunk a little into the verge.
  block(K, -0.41, -0.04, -0.34, 0.41, 0.09, 0.34, 0x6c6964, { b: 0.025, all: true });
  loft(K, [rect(0.68, 0.56, 0.085, 0.05), rect(0.68, 0.56, 0.12, 0.05), rect(0.58, 0.46, 0.16, 0.06)], 0x7a7671);
  // The block: hewn corners, sides drawn in as they rise, the head weathered to a low hip.
  loft(K, [rect(0.56, 0.44, 0.15, 0.07), rect(0.53, 0.42, 0.72, 0.075), rect(0.51, 0.4, 0.82, 0.075), rect(0.42, 0.3, 0.93, 0.07, (q(1) - 0.5) * 0.02), rect(0.16, 0.1, 1.0 + q(2) * 0.02, 0.02, (q(3) - 0.5) * 0.06)], (k, j) => shade(GRANITE[(seed + (k > 1 ? 1 : 0)) % 4], 0.96 + ((j + seed) % 3) * 0.045));
  // Its bronze, let into the stone and pinned at the corners.
  loft(K, [rect(0.525, 0.415, 0.69, 0.075), rect(0.56, 0.45, 0.695, 0.08), rect(0.555, 0.445, 0.765, 0.08), rect(0.515, 0.405, 0.77, 0.075)], 0xb88438, { stuff: SKIN.BRASS, ends: '' });
  for (const s of [-1, 1]) K.turn([s * 0.17, 0.73, 0.222], 'z', [[0.022, 0], [0.016, 0.012, 0xd9a94a], [0, 0.015, 0xd9a94a]], { sides: 6, stuff: SKIN.BRASS });
  // The field cut for the mile, a frame round it, and the rune in it still burning to the road.
  for (const [a, b, w] of [[[-0.15, 0.3], [-0.145, 0.66], 0.02], [[0.15, 0.3], [0.145, 0.66], 0.02], [[-0.16, 0.3], [0.16, 0.3], 0.022], [[-0.155, 0.655], [0.155, 0.655], 0.022]]) K.bar([a[0], a[1], 0.219], [b[0], b[1], 0.212], w, 0.016, shade(GRANITE[2], 1.1), { up: [0, 0, 1], stuff: SKIN.STONE, skip: 'nf' });
  glyph(G, (a, b, d) => [a, 0.355 + b, 0.2205 - b * 0.012 + d], 0.25, seed * 2, RUNE, { w: 0.17, d: 0.002 });
  // Lichen on its shoulders, grit at its foot.
  for (let k = 0; k < 3; k++) K.chunk([(q(k + 5) - 0.5) * 0.4, 0.86 + q(k + 9) * 0.05, (k % 2 ? 1 : -1) * 0.13], [0.07, 0.022, 0.05], [0x8a9a5c, 0x9aa468, 0x7a8a50][k], { n: 6, seed: seed + k, stuff: SKIN.LEAF });
  rubble(K, [0, -0.03, 0], [0.38, 0.32], 5, 0.07, [0x6c6964, 0x7a7671], seed + 2);
  return pieces(K, G);
}

let cache = null;
/** Every one of them, made once on first use. */
export function casindoraLandModels() {
  return (cache ||= {
    hoodoos: [buildHoodoo(1, 44, 8), buildHoodoo(2, 34, 7), buildHoodoo(3, 52, 9), buildHoodoo(4, 24, 6)],
    roadStones: [1, 2, 3, 4].map((s) => buildRoadStone(s)),
    sedge: [1, 2, 3].map((s) => buildDuneGrass(s + 11, [0x6f7f3e, 0x8a9048, 0xa39a58])),
    crags: {
      red: [buildCrag(31, 'butte', 5.6, 4.4, 3.2, 'ledges'), buildCrag(32, 'butte', 4.6, 3.8, 3.4, 'outcrop'), buildCrag(33, 'butte', 5.4, 4.0, 2.2, 'ledges')],
      sand: [buildCrag(34, 'sand', 5.4, 4.2, 2.6, 'ledges'), buildCrag(35, 'sand', 4.4, 3.6, 2.8, 'outcrop')],
      snow: [buildCrag(36, 'snow', 5.6, 4.4, 3.4, 'outcrop'), buildCrag(37, 'snow', 5.0, 4.2, 2.6, 'ledges'), buildCrag(38, 'snow', 3.8, 3.4, 3.8, 'spires')],
      ash: [buildCrag(39, 'basalt', 4.6, 3.8, 4.2, 'spires'), buildCrag(40, 'basalt', 5.2, 4.2, 3.0, 'outcrop'), buildCrag(41, 'basalt', 4.4, 3.8, 3.2, 'columns')],
    },
  });
}
/** How much ground each crag of a set stands on, by its place in the set. */
export const CRAG_R = { red: [2.4, 2.0, 2.3], sand: [2.3, 1.9], snow: [2.4, 2.1, 1.6], ash: [1.9, 2.2, 1.9], grey: [2.6, 2.1, 2.4, 1.8] };
