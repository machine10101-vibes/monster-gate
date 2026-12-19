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

function cyl(m, cx, cz, y0, y1, r, color) {
  const R = Math.ceil(r) + 1;
  for (let y = y0; y < y1; y++) {
    for (let z = Math.floor(cz - R); z <= Math.ceil(cz + R); z++) {
      for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) {
        const dx = x + 0.5 - cx;
        const dz = z + 0.5 - cz;
        if (dx * dx + dz * dz > r * r) continue;
        const c = typeof color === 'function' ? color(x, y, z) : color;
        if (c == null) continue;
        m.set(x, y, z, c);
      }
    }
  }
}

/** A saguaro: ribbed trunk, upturned arms, pale spines down the ribs and a ring of blossom on each crown. */
function cactus(seed, arms) {
  const M = new VoxelModel(28, 36, 28);
  const c = 14;
  const skin = (cx, cz) => (x, y, z) => {
    const ang = Math.atan2(z + 0.5 - cz, x + 0.5 - cx);
    const rib = Math.sin(ang * 7) > 0.2;
    let col = shade(pick(GREEN, x, (y >> 1) + seed, z), rib ? 1.08 : 0.8);
    if (rib && y % 3 === seed % 3 && hash3(x, y, z, seed + 8) > 0.45) col = 0xe6e2b8;
    return shade(col, 0.86 + Math.min(1, y / 26) * 0.2);
  };
  const crown = (cx, cz, y, r) => {
    cyl(M, cx, cz, y, y + 1, r, skin(cx, cz));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + seed;
      if (hash3(i, y, seed, 12) > 0.35) M.set(cx + Math.cos(a) * (r - 0.4), y + 1, cz + Math.sin(a) * (r - 0.4), i % 2 ? 0xff8fb0 : 0xfff2d6);
    }
  };
  cyl(M, c, c, 0, 1, 5, skin(c, c));
  cyl(M, c, c, 1, 22, 4.4, skin(c, c));
  cyl(M, c, c, 22, 26, 3.6, skin(c, c));
  crown(c, c, 26, 2.6);
  if (arms) {
    for (const s of [-1, 1]) {
      const y0 = 8 + ((seed + (s > 0 ? 2 : 0)) % 5);
      const ax = c + s * 8;
      M.box(Math.min(c + s * 3, ax), y0, c - 2, Math.max(c + s * 3, ax) + 1, y0 + 4, c + 2, skin(c, c));
      const top = y0 + 9 + ((seed + (s > 0 ? 1 : 0)) % 4);
      cyl(M, ax, c, y0, top, 2.3, skin(ax, c));
      crown(ax, c, top, 1.7);
    }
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
    cactus: [cactus(1, true), cactus(2, true), cactus(3, false)],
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
