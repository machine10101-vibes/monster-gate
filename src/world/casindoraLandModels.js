import { VoxelModel, hash2, hash3, jitter, shade, valueNoise } from '../engine/voxel.js';
import { bundle } from './models.js';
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
  const R = wide + 5;
  const S = R * 2 + 2;
  const cap = 7;
  const M = new VoxelModel(S, tall + cap + 1, S);
  const lean = (y) => [Math.sin(seed * 1.7) * y * 0.05, Math.cos(seed * 2.3) * y * 0.05];
  for (let y = 0; y < tall + cap; y++) {
    const [ox, oz] = lean(Math.min(y, tall));
    const bed = Math.floor((y + valueNoise(y * 0.2, seed, 11) * 3) / 4);
    const soft = hash2(bed, seed, 13);
    const foot = Math.max(0, 1 - y / 9) ** 2 * 5;
    const r = y < tall ? wide * (0.56 + soft * 0.3 + (1 - y / tall) * 0.24) + foot : wide * (0.98 + hash2(seed, 5, 17) * 0.28) - Math.max(0, y - tall - 4) * 1.5;
    const tone = y < tall ? RED[(((bed + seed) % RED.length) + RED.length) % RED.length] : 0x7c4630;
    for (let x = 0; x < S; x++)
      for (let z = 0; z < S; z++) {
        const dx = x + 0.5 - S / 2 - ox;
        const dz = z + 0.5 - S / 2 - oz;
        const a = Math.atan2(dz, dx);
        // Not round: buttressed, with runnels worn down it.
        const rr = r * (1 + Math.sin(a * 3 + seed) * 0.09 + (valueNoise(a * 2.2 + 9, (y >> 1) * 0.24, seed + 21) - 0.5) * 0.3);
        if (Math.hypot(dx, dz) > rr) continue;
        const low = y % 4 === 0 && y < tall;
        M.set(x, y, z, J(shade(tone, low ? 0.84 : 1), x >> 2, y >> 1, z >> 2, seed, 0.07));
      }
  }
  return bundle([[M, 0.125, S / 2, 1.5, S / 2]]);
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
