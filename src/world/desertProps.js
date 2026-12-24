import { VoxelModel, hash3, shade } from '../engine/voxel.js';
import { bundle, buildTent, buildRock } from './models.js';
import { buildSculptedRock } from './rockSculpt.js';
import { buildDeadTree } from './arcticModels.js';
import { tagTrees } from './treeModels.js';

const SAND = [0xd8b56a, 0xc9a45c, 0xe6c67a, 0xb48c48];
const GREEN = [0x3f7a3a, 0x4e8c42, 0x2f6630, 0x6aa356];
const WOOD = [0x8a5a32, 0x6e4424, 0xa06a3c, 0x5c381c];

// hash3 gives 0..1. The old pick took `hash % length`, a fraction, so every lookup missed and the cactus
// trunks, the scrub and the buttes were never drawn: only a few stray accent voxels hung in the air.
const pick = (arr, x, y, z) => arr[Math.floor(hash3(x, y, z, 3) * arr.length) % arr.length];

/**
 * A saguaro: a ribbed trunk that swells a little above its foot and closes in a dome, arms that leave it at their
 * own heights and bearings and turn up through a rounded elbow, pale spines down the ribs and blossom on each crown.
 * `arms`: how many (0 is a young column). `stout` is a low barrel cactus with a clump of young beside it.
 */
function cactus(seed, arms, stout = false) {
  const M = new VoxelModel(34, 40, 34);
  const c = 17;
  const ribs = stout ? 9 : 7;
  // A column drawn slice by slice, so its radius can change with height: the ribs stand a little proud of the
  // furrows between them, which is what reads as a cactus and not a green post.
  const column = (cx, cz, y0, y1, rAt, lean = [0, 0]) => {
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / Math.max(1, y1 - y0);
      const r = rAt(t);
      const ox = cx + lean[0] * (y - y0);
      const oz = cz + lean[1] * (y - y0);
      const R = Math.ceil(r) + 1;
      for (let z = Math.floor(oz - R); z <= Math.ceil(oz + R); z++) {
        for (let x = Math.floor(ox - R); x <= Math.ceil(ox + R); x++) {
          const dx = x + 0.5 - ox;
          const dz = z + 0.5 - oz;
          const d = Math.hypot(dx, dz);
          const wave = Math.sin(Math.atan2(dz, dx) * ribs + seed);
          if (d > r + wave * 0.42) continue;
          const rib = wave > 0.15;
          let col = shade(pick(GREEN, x, (y >> 1) + seed, z), rib ? 1.1 : 0.76);
          // Spines: pale flecks down the crest of each rib.
          if (wave > 0.72 && d > r - 0.9 && (y + seed) % 3 === 0 && hash3(x, y, z, seed + 8) > 0.3) col = 0xe9e4bc;
          // Shade toward the foot and under the dome, sun on the upper flanks.
          M.set(x, y, z, shade(col, 0.82 + Math.min(1, y / 30) * 0.24));
        }
      }
    }
    return [cx + lean[0] * (y1 - y0), cz + lean[1] * (y1 - y0)];
  };
  // A dome that closes a column, and the blossom round its crown.
  const dome = (cx, cz, y, r, bloom = true) => {
    const top = Math.max(2, Math.round(r * 0.9));
    column(cx, cz, y, y + top, (t) => r * Math.sqrt(Math.max(0.08, 1 - t * t)));
    if (!bloom) return;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + seed;
      if (hash3(i, y, seed, 12) < 0.3) continue;
      const fx = cx + Math.cos(a) * r * 0.55;
      const fz = cz + Math.sin(a) * r * 0.55;
      const fy = y + Math.round(top * 0.75);
      M.set(fx, fy, fz, i % 2 ? 0xff8fb0 : 0xfff2d6);
      if (i % 3 === 0) M.set(fx, fy + 1, fz, 0xffd24a);
    }
  };
  if (stout) {
    // A barrel cactus as broad as it is tall, and two of its young at its foot.
    column(c, c, 0, 9, (t) => 4.6 + Math.sin(t * Math.PI * 0.9) * 1.5);
    dome(c, c, 9, 5.2);
    for (const [ox, oz, r, hgt] of [[-8, 3, 2.6, 4], [6, -7, 2.1, 3]]) {
      column(c + ox, c + oz, 0, hgt, (t) => r + Math.sin(t * Math.PI * 0.9) * 0.7);
      dome(c + ox, c + oz, hgt, r + 0.4, hgt > 3);
    }
    return bundle([[M, 0.16, c, 0, c]]);
  }
  const tall = 23 + (seed % 3) * 2;
  // The trunk: a flare where it roots, a slight belly a third of the way up, narrowing to the dome.
  column(c, c, 0, tall, (t) => (t < 0.06 ? 5.1 : 4.1 + Math.sin(Math.min(1, t * 1.6) * Math.PI) * 0.55 - t * 0.5));
  dome(c, c, tall, 3.7);
  for (let i = 0; i < arms; i++) {
    const a = seed * 2.1 + (i / Math.max(1, arms)) * Math.PI * 2 + (i % 2) * 0.5;
    const y0 = 7 + ((seed * 3 + i * 5) % 7);
    const out = 6.5 + ((seed + i) % 3) * 0.8;
    const rise = 7 + ((seed * 2 + i * 3) % 6);
    const r = 2.1 + ((seed + i) % 2) * 0.3;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    // Out from the trunk, climbing a little, then round the elbow and up.
    for (let k = 3; k <= out; k += 0.5) {
      const y = y0 + (k / out) ** 2 * 3;
      column(c + dx * k, c + dz * k, Math.round(y), Math.round(y) + Math.ceil(r * 2) - 1, () => r);
    }
    const ex = c + dx * out;
    const ez = c + dz * out;
    const ey = y0 + 3;
    column(ex, ez, ey, ey + rise, (t) => r + 0.15 - t * 0.35);
    dome(ex, ez, ey + rise, r, i % 2 === 0);
  }
  return bundle([[M, 0.16, c, 0, c]]);
}

/** Dry brush: a low tangle of bleached twigs with a few grey-green leaves that have not given up. */
function scrub(seed) {
  const M = new VoxelModel(18, 12, 18);
  const c = 9;
  const pal = seed % 2 ? SAND : WOOD;
  const twig = (x, y, z) => shade(pick(pal, x, y, z + seed), 0.82 + hash3(x, y, z, seed) * 0.3);
  const leaf = (x, y, z) => (hash3(x, y, z, seed + 5) > 0.5 ? 0x8a9a5a : 0x6f8448);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + seed;
    const reach = 2.4 + (i % 3) * 0.9;
    const x = c + Math.cos(a) * reach;
    const z = c + Math.sin(a) * reach;
    const h = 4 + (i % 3);
    M.line(c, 0, c, x, h, z, twig, 1);
    const ex = x + Math.cos(a + 0.5) * 2.4;
    const ez = z + Math.sin(a + 0.5) * 2.4;
    M.line(x, h, z, ex, h - 1 + (i % 2) * 2, ez, twig, 1);
    if (i % 2 === 0) {
      M.set(ex, h + (i % 2) * 2, ez, leaf(i, h, seed));
      M.set(x, h + 1, z, leaf(i, h + 1, seed));
    }
  }
  M.box(c - 1, 0, c - 1, c + 2, 2, c + 2, twig);
  return bundle([[M, 0.14, c, 0, c]]);
}

/** A sandstone butte: banded strata, ledges where the soft layers have worn back, scree at its foot. */
/** A butte: a tower of banded sandstone beds over its own scree, sculpted like the rocks around it. */
function butte(seed) {
  return buildSculptedRock({ seed, shape: 'butte', w: 4.2, d: 4.2, h: 4.2, vox: 0.16, look: 'butte' });
}

export function buildDesertModels() {
  return {
    cactus: [cactus(1, 2), cactus(2, 3), cactus(3, 0), cactus(4, 1), cactus(5, 0, true)],
    scrub: [scrub(1), scrub(2), scrub(4)],
    buttes: [butte(1), butte(3)],
    // Sandstone for the open desert, in place of the mossy grey fieldstone of the meadows.
    rocks: [1, 2, 3, 4].map((s) => buildRock(s, false, 'sand')),
    boulders: [1, 2].map((s) => buildRock(s + 10, true, 'sand')),
    // Sun-bleached snags. The desert used to borrow the arctic's, snow caps and all.
    // They keep the woodcutting type the borrowed ones had, so the same trees can still be felled.
    deadTrees: tagTrees([buildDeadTree(5, false, 0xa89478), buildDeadTree(8, false, 0x94806a), buildDeadTree(11, false, 0xb09c80)], 'frostwillow'),
    tent: buildTent(84, 0xc4a06a, 0x6e4424),
  };
}
