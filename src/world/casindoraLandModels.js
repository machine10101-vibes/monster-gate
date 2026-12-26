import { VoxelModel, hash2, hash3, jitter, shade, valueNoise } from '../engine/voxel.js';
import { bundle } from './models.js';
import { Cutter, outline, partsOf } from './cutKit.js';
import { buildCrag, buildDuneGrass } from './landModels.js';

/**
 * What stands on Casindora's open ground and nowhere else: hoodoos in the badlands, crags in each country's own rock,
 * the dwarves' road stones and the fen's sedge. The rest of its wild dressing it shares with Noreldin (landModels.js).
 */

const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));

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
  const M = new VoxelModel(15, 20, 13);
  const rock = (x, y, z) => J([0x8f8c88, 0x86837f, 0x9a9792][(x + y * 2 + z + seed) % 3], x, y, z, seed, 0.06);
  M.box(1, 0, 1, 14, 3, 12, (x, y, z) => J(0x6c6964, x, y, z, seed, 0.07));
  M.box(3, 3, 3, 12, 15, 10, rock);
  M.box(4, 15, 4, 11, 17, 9, rock);
  // Corners struck off.
  for (const [x, z] of [[3, 3], [11, 3], [3, 9], [11, 9]]) for (let y = 3; y < 15; y++) if (hash3(x, y, z, seed + 3) > 0.35) M.clear(x, y, z);
  M.box(3, 12, 3, 12, 13, 10, (x, y, z) => J(0xb88438, x, y, z, seed, 0.06));
  // The runes: strokes of light on the face to the road.
  const RUNES = [['100', '110', '101', '100'], ['010', '111', '010', '101'], ['101', '011', '110', '101'], ['111', '100', '110', '100']];
  RUNES[seed % RUNES.length].forEach((row, r) => [...row].forEach((c, k) => {
    if (c === '1') M.set(6 + k, 10 - r, 9, 0x7fe8ff, true);
  }));
  // Lichen on its shoulders.
  for (let x = 2; x < 13; x++) for (let z = 2; z < 11; z++) for (let y = 17; y > 1; y--) {
    if (!M.has(x, y, z)) continue;
    if (valueNoise(x * 0.3, z * 0.3, seed + 31) > 0.58) M.set(x, y, z, J(0x8a9a5c, x, y, z, seed, 0.08));
    break;
  }
  return bundle([[M, 0.0625, 7.5, 0.6, 6.5]]);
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
