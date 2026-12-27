import { VoxelModel, RNG, mix, shade } from '../engine/voxel.js';
import { grownAll } from './grownMesh.js';
import { buildTent, buildRock } from './models.js';
import { Sprout, join } from './plantKit.js';
import { buildSculptedRock } from './rockSculpt.js';
import { buildDeadTree } from './arcticModels.js';
import { tagTrees } from './treeModels.js';

const GREEN = { crest: 0x6fae58, face: 0x4c8c44, furrow: 0x2c5f34 };

/**
 * A saguaro: a ribbed trunk that swells a little above its foot and closes in a dome, arms that leave it at their
 * own heights and bearings and turn up through a rounded elbow, clusters of spines down the ribs and a ring of white
 * blossom on each crown. `arms`: how many (0 is a young column). `stout` is a low barrel cactus with a clump of young.
 */
function cactus(seed, arms, stout = false) {
  const vox = 0.125;
  const M = new VoxelModel(46, 52, 46);
  const S = new Sprout();
  const c = 23;
  const W = (x, y, z) => [(x - c) * vox, y * vox, (z - c) * vox];
  // A column drawn slice by slice, so its radius can change with height. Each rib keeps one tone from foot to crown,
  // pale along its crest and dark in the furrow beside it: that is what reads as a cactus and not a green post.
  const column = (cx, cz, y0, y1, rAt, ribs, k = 0) => {
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / Math.max(1, y1 - y0);
      const r = rAt(t);
      const R = Math.ceil(r) + 1;
      for (let z = Math.floor(cz - R); z <= Math.ceil(cz + R); z++) {
        for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) {
          const dx = x + 0.5 - cx;
          const dz = z + 0.5 - cz;
          const d = Math.hypot(dx, dz);
          const wave = Math.cos(Math.atan2(dz, dx) * ribs + seed + k);
          if (d > r + wave * 0.42) continue;
          let col = wave > 0.35 ? GREEN.crest : wave > -0.4 ? GREEN.face : GREEN.furrow;
          // Weathered brown at the foot, fresh growth toward the crown.
          if (y < 3) col = mix(col, 0x8a7a50, 0.42);
          col = shade(col, 0.9 + Math.min(4, y >> 3) * 0.045);
          M.set(x, y, z, col);
        }
      }
    }
  };
  // Spines in small stars down the crests.
  const spines = (cx, cz, y0, y1, rAt, ribs, k = 0, every = 3) => {
    for (let q = 0; q < ribs; q++) {
      const a = (q * Math.PI * 2 - seed - k) / ribs;
      for (let y = y0 + 1 + (q % 2) * 1.5; y < y1; y += every) {
        const r = rAt((y - y0) / Math.max(1, y1 - y0)) + 0.35;
        const p = W(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r);
        for (let j = 0; j < 2; j++) {
          const b = a + (j ? 0.75 : -0.75);
          S.leaf({ at: p, yaw: b, up: j ? 0.5 : -0.2, down: 0, len: 0.17, w: [0.024], color: 0xf4ecc8, dark: 0.9 });
        }
      }
    }
  };
  // A dome that closes a column, and the blossom round its crown.
  const dome = (cx, cz, y, r, ribs, k, blooms = 5) => {
    const top = Math.max(2, Math.round(r * 0.95));
    column(cx, cz, y, y + top, (t) => r * Math.sqrt(Math.max(0.06, 1 - t * t)), ribs, k);
    for (let i = 0; i < blooms; i++) {
      const a = (i / blooms) * Math.PI * 2 + seed;
      const rr = i % 2 ? r * 0.78 : r * 0.42;
      const p = W(cx + Math.cos(a) * rr, y + top * (i % 2 ? 0.62 : 0.92), cz + Math.sin(a) * rr);
      const pink = (seed + i) % 3 === 0;
      if (i % 4 === 3) S.prism(p, [Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4], 0.2, 0.05, 0xc83a5a, { sides: 5, shoulder: 0.5, neck: 1.2, tip: 0xe8788a });
      else S.bloom(p[0], p[1] + 0.05, p[2], { petals: 6, len: 0.13, w: [0.06, 0.085, 0.04], color: (t) => mix(pink ? 0xff9ab8 : 0xfff4d8, pink ? 0xff5f92 : 0xffffff, t), heart: 0xffc83a, up: 0.7, down: 0.3, yaw: a, hw: 0.07, hh: 0.05 });
    }
  };
  if (stout) {
    // A barrel cactus as broad as it is tall, and two of its young at its foot.
    const rAt = (t) => 5.9 + Math.sin(t * Math.PI * 0.9) * 1.9;
    column(c, c, 0, 12, rAt, 12);
    spines(c, c, 0, 12, rAt, 12, 0, 2.6);
    dome(c, c, 12, 6.7, 12, 0, 8);
    for (const [ox, oz, r, hgt] of [[-10, 4, 3.3, 5], [8, -9, 2.7, 4]]) {
      const ra = (t) => r + Math.sin(t * Math.PI * 0.9) * 0.9;
      column(c + ox, c + oz, 0, hgt, ra, 8, 1);
      spines(c + ox, c + oz, 0, hgt + 1, ra, 8, 1, 2.4);
      dome(c + ox, c + oz, hgt, r + 0.5, 8, 1, 2);
    }
    return join([...grownAll([[M, vox, c, 0, c]], { ease: 1 }), S.part()]);
  }
  const tall = 30 + (seed % 3) * 3;
  // The trunk: a flare where it roots, a slight belly a third of the way up, narrowing to the dome.
  const trunk = (t) => (t < 0.05 ? 5.9 : 5.1 + Math.sin(Math.min(1, t * 1.6) * Math.PI) * 0.7 - t * 0.6);
  column(c, c, 0, tall, trunk, 10);
  spines(c, c, 1, tall, trunk, 10, 0, 3.4);
  dome(c, c, tall, 4.7, 10, 0, 7);
  for (let i = 0; i < arms; i++) {
    const a = seed * 2.1 + (i / Math.max(1, arms)) * Math.PI * 2 + (i % 2) * 0.5;
    const y0 = 9 + ((seed * 4 + i * 6) % 9);
    const out = 8.6 + ((seed + i) % 3) * 1;
    const rise = 9 + ((seed * 2 + i * 4) % 8);
    const r = 2.7 + ((seed + i) % 2) * 0.4;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    // Out from the trunk, climbing a little, then round the elbow and up.
    for (let k = 4; k <= out; k += 0.5) {
      const y = y0 + (k / out) ** 2 * 4;
      const cy = y + r;
      for (let py = Math.floor(cy - r); py <= Math.ceil(cy + r); py++) for (let u = -Math.ceil(r); u <= Math.ceil(r); u++) {
        const h = py + 0.5 - cy;
        const d = Math.hypot(h, u);
        const wave = Math.cos(Math.atan2(u, h) * 8);
        if (d > r + wave * 0.3) continue;
        M.set(Math.floor(c + dx * k - dz * u), py, Math.floor(c + dz * k + dx * u), shade(wave > 0.35 ? GREEN.crest : wave > -0.4 ? GREEN.face : GREEN.furrow, 0.94));
      }
    }
    const ex = c + dx * out;
    const ez = c + dz * out;
    const ey = Math.round(y0 + 4);
    const ra = (t) => r + 0.2 - t * 0.4;
    column(ex, ez, ey, ey + rise, ra, 8, i);
    spines(ex, ez, ey, ey + rise, ra, 8, i, 3.2);
    dome(ex, ez, ey + rise, r, 8, i, i % 2 === 0 ? 4 : 2);
  }
  return join([...grownAll([[M, vox, c, 0, c]], { ease: 1 }), S.part()]);
}

/** Dry brush: a low tangle of bleached, forking twigs with sprays of small grey-green leaf that has not given up, and seed heads gone to straw. */
function scrub(seed) {
  const rng = new RNG(seed * 29 + 7);
  const S = new Sprout();
  const wood = seed % 2 ? 0xb89a68 : 0x8f6038;
  S.add(0, 0, -0.04, 0.11, 0.2, 0.17, shade(wood, 0.8), { yaw: seed, foot: 0.75 });
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + rng.range(-0.25, 0.25);
    const c = shade(wood, 0.86 + (i % 4) * 0.1);
    const l = rng.range(0.42, 0.66);
    const up = rng.range(0.8, 1.9);
    const root = [Math.cos(a) * 0.05, 0.03, Math.sin(a) * 0.05];
    const e = S.prism(root, [Math.cos(a), up, Math.sin(a)], l, 0.032, c, { sides: 4, shoulder: 0.8, neck: 0.75, tip: c, foot: 0.7 });
    for (let k = 0; k < 3; k++) {
      const b = a + (k - 1) * 0.85 + rng.range(-0.2, 0.2);
      const q = [0, 1, 2].map((j) => root[j] + (e[j] - root[j]) * (0.62 + k * 0.15));
      const t = S.prism(q, [Math.cos(b), 0.75 + (k % 2) * 0.5, Math.sin(b)], rng.range(0.22, 0.38), 0.018, shade(c, 1.08), { sides: 3, shoulder: 0.6, tip: shade(c, 1.15), foot: 0.9 });
      if ((i + k) % 3 === 2) {
        S.add(t[0], t[2], t[1] - 0.03, t[1] + 0.06, 0.05, 0.05, 0xe6cf8c, { yaw: b, foot: 0.85 });
        continue;
      }
      const g = (i + k) % 2 ? 0x9aa866 : 0x7c9450;
      for (let m = 0; m < 3; m++) S.leaf({ at: [t[0] - Math.cos(b) * m * 0.05, t[1] - m * 0.055, t[2] - Math.sin(b) * m * 0.05], yaw: b + (m - 1) * 1.5, up: 0.7, down: 0.1, len: 0.12, w: [0.052], color: shade(g, 0.94 + m * 0.07), dark: 0.74 });
    }
  }
  return [S.part()];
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
