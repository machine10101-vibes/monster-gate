import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { bundle, cyl } from './models.js';

/**
 * What the dark elves built: the ward pylons that hold the sea off the Drowned Stair, and the columns, cold braziers,
 * black well, veil arches, banners and throne of the Sunless Court. Voxel models, built once and placed by
 * src/world/sunlessCourt.js.
 */
const VS = 0.125;
const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
/** Night-glass: the dark elves' black stone, with a violet cast. */
const GLASS = [0x15121f, 0x1b1728, 0x221d32, 0x2a243c];
const glass = (x, y, z, s) => GLASS[Math.floor(hash3(x >> 1, y >> 2, z >> 1, s) * GLASS.length)];
const SILVER = [0x8c92a8, 0xa4aac0, 0xbcc2d6, 0xd6daea];
const silver = (x, y, z, s) => SILVER[Math.floor(hash3(x >> 1, y >> 1, z >> 1, s) * SILVER.length)];
const VIOLET = 0xb06aff;
const VIOLET_HI = 0xe2c4ff;
const VIOLET_DEEP = 0x6a2ad8;
const CLOTH = [0x2a0e4a, 0x34125a, 0x3e176a];

/**
 * A ward pylon: a four-sided needle of night-glass `h` strides tall, banded in silver, with runes that glow up one
 * face and a shard of violet crystal floating over its point.
 */
export function buildWardPylon(h = 9, seed = 0) {
  const n = Math.round(h / VS);
  const M = new VoxelModel(16, n + 14, 16);
  for (let y = 0; y < n; y++) {
    const t = y / n;
    // A plinth, then a long taper to a point.
    const r = y < 5 ? 7 : y < 8 ? 6 : Math.max(0.6, 5 * (1 - t) ** 0.8 + 0.6);
    const band = y > 8 && (y % 22 === 12 || y % 22 === 13);
    for (let z = 0; z < 16; z++)
      for (let x = 0; x < 16; x++) {
        const dx = Math.abs(x + 0.5 - 8);
        const dz = Math.abs(z + 0.5 - 8);
        if (Math.max(dx, dz) > r) continue;
        const face = Math.max(dx, dz) > r - 1;
        if (band && face) M.set(x, y, z, silver(x, y, z, seed + 1));
        else if (face && dx < 0.9 && y > 10 && y < n - 6 && hash3(0, y >> 1, z > 8 ? 1 : 0, seed + 2) > 0.45) M.set(x, y, z, y % 4 < 2 ? VIOLET : VIOLET_DEEP, true);
        else M.set(x, y, z, J(glass(x, y, z, seed), x, y, z, seed + 3));
      }
  }
  // The shard over the point.
  for (let y = 0; y < 9; y++) {
    const r = y < 4 ? y * 0.6 + 0.4 : (8 - y) * 0.6 + 0.4;
    for (let z = 5; z < 11; z++) for (let x = 5; x < 11; x++) if (Math.abs(x + 0.5 - 8) + Math.abs(z + 0.5 - 8) <= r) M.set(x, n + 3 + y, z, y > 2 && y < 6 ? VIOLET_HI : VIOLET, true);
  }
  return bundle([[M, VS, 8, 0, 8]]);
}

/** A column of the court: a fluted round shaft of night-glass, `h` strides tall, on a silver-shod foot under a flared head. */
export function buildCourtColumn(h = 11, r = 1.3, seed = 0) {
  const S = 0.2;
  const n = Math.round(h / S);
  const R = Math.round(r / S);
  const w = R * 2 + 8;
  const c = w / 2;
  const M = new VoxelModel(w, n, w);
  for (let y = 0; y < n; y++) {
    const foot = y < 4 ? R + 3 : y < 7 ? R + 2 : 0;
    const head = y > n - 5 ? R + 3 : y > n - 9 ? R + 1.5 : 0;
    const rr = foot || head || R;
    cyl(M, c, c, y, y + 1, rr, (x, yy, z) => {
      const a = Math.atan2(z + 0.5 - c, x + 0.5 - c);
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
      if (foot && y === 3) return silver(x, yy, z, seed + 4);
      if (head && (y === n - 5 || y === n - 9)) return silver(x, yy, z, seed + 5);
      // Flutes: every other strip of the shaft is cut a voxel deep.
      if (!foot && !head && d > R - 1 && Math.floor(((a + Math.PI) / (Math.PI * 2)) * 12) % 2 === 0) return null;
      return J(glass(x, yy, z, seed), x, yy, z, seed + 6);
    });
  }
  // A ring of violet light a third of the way up, and another under the head.
  for (const y of [Math.round(n * 0.34), n - 12]) {
    cyl(M, c, c, y, y + 1, R + 0.6, (x, yy, z) => (Math.hypot(x + 0.5 - c, z + 0.5 - c) > R - 0.6 ? VIOLET : null), true);
  }
  return bundle([[M, S, c, 0, c]]);
}

/** A cold brazier: a silver bowl on a night-glass stem, with a pale violet flame that gives no heat. */
export function buildColdBrazier(seed = 0) {
  const M = new VoxelModel(20, 34, 20);
  cyl(M, 10, 10, 0, 2, 6, (x, y, z) => glass(x, y, z, seed));
  cyl(M, 10, 10, 2, 14, 2, (x, y, z) => (y === 7 || y === 8 ? silver(x, y, z, seed) : glass(x, y, z, seed)));
  for (let y = 14; y < 19; y++) cyl(M, 10, 10, y, y + 1, 3 + (y - 14) * 1.3, (x, yy, z) => silver(x, yy, z, seed + 1));
  cyl(M, 10, 10, 18, 19, 7, VIOLET_DEEP, true);
  // The flame: a leaning tongue, white at the heart.
  for (let y = 0; y < 14; y++) {
    const r = y < 4 ? 4.6 - y * 0.2 : Math.max(0.6, 3.8 - (y - 4) * 0.42);
    const lean = Math.sin(y * 0.6 + seed) * 0.9;
    cyl(M, 10 + lean, 10, 19 + y, 20 + y, r, (x, yy, z) => (Math.hypot(x + 0.5 - 10 - lean, z + 0.5 - 10) < r * 0.45 ? 0xf4e8ff : y > 8 ? VIOLET_DEEP : VIOLET), true);
  }
  return bundle([[M, VS, 10, 0, 10]]);
}

/** The black well of the cloister: a low round kerb of night-glass and silver about water that holds no reflection, with a slow violet glow deep in it. */
export function buildBlackWell(r = 3.6, seed = 0) {
  const S = 0.2;
  const R = Math.round(r / S);
  const w = R * 2 + 4;
  const c = w / 2;
  const M = new VoxelModel(w, 9, w);
  for (let y = 0; y < 6; y++) {
    cyl(M, c, c, y, y + 1, R, (x, yy, z) => {
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
      if (d < R - 3) return y === 3 ? (hash3(x >> 1, 0, z >> 1, seed + 7) > 0.82 ? VIOLET_DEEP : 0x06040c) : y < 3 ? 0x06040c : null;
      if (y === 5) return silver(x, yy, z, seed + 8);
      return J(glass(x, yy, z, seed), x, yy, z, seed + 9);
    });
  }
  // The violet in the water glows; the kerb carries eight runes.
  cyl(M, c, c, 3, 4, R - 3, (x, yy, z) => (hash3(x >> 1, 0, z >> 1, seed + 7) > 0.82 ? VIOLET_DEEP : null), true);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const x = Math.round(c + Math.cos(a) * (R - 1.5));
    const z = Math.round(c + Math.sin(a) * (R - 1.5));
    M.set(x, 6, z, VIOLET, true);
    M.set(x, 7, z, VIOLET_HI, true);
  }
  return bundle([[M, S, c, 0, c]]);
}

/**
 * The frame a veil hangs in: two leaning ribs of night-glass that meet in a point over the way, `span` strides
 * apart at the floor, with a silver crescent at the point.
 */
export function buildVeilArch(span, seed = 0) {
  const S = 0.2;
  const n = Math.round(span / S);
  const H = 38;
  const M = new VoxelModel(n + 16, H + 10, 8);
  const x0 = 8;
  const x1 = x0 + n;
  const mid = (x0 + x1) / 2;
  for (let y = 0; y < H + 4; y++) {
    // Straight to the spring of the arch, then each rib curves in to meet the other.
    const t = Math.max(0, (y - 22) / (H + 3 - 22));
    const inx = Math.round((n / 2 - 1) * (1 - Math.sqrt(Math.max(0, 1 - t * t))));
    for (const [bx, dir] of [[x0 - 4, 1], [x1, -1]]) {
      for (let dx = 0; dx < 4; dx++) for (let dz = 2; dz < 6; dz++) {
        const x = bx + dx + inx * dir;
        M.set(x, y, dz, y % 11 === 5 ? silver(x, y, dz, seed) : J(glass(x, y, dz, seed), x, y, dz, seed + 1));
      }
      if (y > 3 && y < 22 && y % 3 === 0) M.set(bx + (dir > 0 ? 3 : 0), y, 1, VIOLET, true);
    }
  }
  // The crescent over the point, horns up.
  for (let a = 0; a <= 20; a++) {
    const th = Math.PI * (1.08 + (a / 20) * 0.84);
    const x = Math.round(mid + Math.cos(th) * 4.5);
    const y = Math.round(H + 8 + Math.sin(th) * 4.5);
    for (let dz = 3; dz < 5; dz++) {
      M.set(x, y, dz, SILVER[3]);
      M.set(x, y + 1, dz, SILVER[2]);
    }
  }
  return bundle([[M, S, mid, 0, 4]]);
}

/** A banner of the Dark Prince on a silver pole: violet cloth, a silver crescent with a black sun in its horns. */
export function buildCourtBanner(seed = 0) {
  const M = new VoxelModel(22, 58, 6);
  for (let y = 0; y < 56; y++) for (let dx = 0; dx < 2; dx++) for (let dz = 2; dz < 4; dz++) M.set(1 + dx, y, dz, SILVER[(y >> 2) % 3]);
  M.box(0, 56, 1, 4, 58, 5, SILVER[3]);
  for (let x = 3; x < 19; x++) for (let dz = 2; dz < 4; dz++) M.set(x, 53, dz, SILVER[2]);
  for (let y = 22; y < 53; y++) {
    for (let x = 4; x < 19; x++) {
      // A swallow-tailed foot.
      if (y < 28 && Math.abs(x - 11.5) < (28 - y) * 0.9) continue;
      const cx = x - 11.5;
      const cy = y - 40;
      const d = Math.hypot(cx, cy);
      const d2 = Math.hypot(cx, cy - 2.2);
      let c = CLOTH[Math.floor(hash3(x >> 1, y >> 2, 0, seed) * 3)];
      if (d < 5.6 && d2 > 4.6 && cy < 2.5) c = SILVER[2];
      else if (d2 < 2.6) c = 0x08060e;
      if (x === 4 || x === 18) c = SILVER[1];
      M.set(x, y, 3, c);
    }
  }
  return bundle([[M, VS, 2, 0, 3]]);
}

/**
 * The Sunless Throne on its dais: three broad steps of night-glass edged in silver, `w` strides wide and `d` deep,
 * and on top a high-backed seat whose back rises into three points, the middle one holding a black sun ringed in
 * violet fire. The seat faces +z (down the hall).
 */
export function buildSunlessThrone(w = 16, d = 10, seed = 0) {
  const S = 0.25;
  const nx = Math.round(w / S);
  const nz = Math.round(d / S);
  const M = new VoxelModel(nx, 46, nz);
  // The steps: each a little smaller than the one under it, with a silver nosing and a violet runner up the middle.
  for (let k = 0; k < 3; k++) {
    const y0 = k * 2;
    const inx = k * 4;
    const inz = k * 4;
    for (let z = 0; z < nz - inz; z++)
      for (let x = inx; x < nx - inx; x++)
        for (let y = y0; y < y0 + 2; y++) {
          const edge = y === y0 + 1 && (z === nz - inz - 1 || x === inx || x === nx - inx - 1);
          const runner = y === y0 + 1 && Math.abs(x + 0.5 - nx / 2) < 5;
          M.set(x, y, z, edge ? silver(x, y, z, seed) : runner ? CLOTH[(x + z) % 3] : J(glass(x, y, z, seed), x, y, z, seed + 1));
        }
  }
  const cx = nx / 2;
  const top = 6;
  // The seat.
  M.box(cx - 6, top, 6, cx + 6, top + 5, 16, (x, y, z) => (y === top + 4 ? CLOTH[1] : glass(x, y, z, seed + 2)));
  for (const sx of [cx - 8, cx + 6]) M.box(sx, top, 6, sx + 2, top + 9, 16, (x, y, z) => (y === top + 8 ? silver(x, y, z, seed) : glass(x, y, z, seed + 3)));
  // The back: three points.
  for (let y = top; y < 44; y++) {
    for (let x = cx - 9; x < cx + 9; x++) {
      const ax = Math.abs(x + 0.5 - cx);
      const peak = ax < 3.5 ? 44 - ax * 2.2 : ax < 9 ? 34 - Math.abs(ax - 6.5) * 3.2 : 0;
      if (y >= peak) continue;
      const edge = y >= peak - 1.2 || ax > 8;
      for (let z = 3; z < 6; z++) M.set(x, y, z, edge ? silver(x, y, z, seed + 4) : z === 5 && ax < 5 && y < top + 20 ? CLOTH[(y >> 1) % 3] : J(glass(x, y, z, seed + 5), x, y, z, seed + 6));
    }
  }
  // The black sun in the middle point, ringed in violet.
  for (let dy = -4; dy <= 4; dy++)
    for (let dx = -4; dx <= 4; dx++) {
      const r = Math.hypot(dx, dy);
      if (r > 4.3) continue;
      if (r > 2.7) M.set(cx + dx, top + 27 + dy, 6, r > 3.6 ? VIOLET_DEEP : VIOLET, true);
      else M.set(cx + dx, top + 27 + dy, 6, 0x05030a);
    }
  // A cold flame in a silver cup at each front corner of the top step.
  for (const sx of [10, nx - 11]) {
    cyl(M, sx + 0.5, nz - 12.5, top, top + 6, 1.2, (x, y, z) => silver(x, y, z, seed + 7));
    cyl(M, sx + 0.5, nz - 12.5, top + 6, top + 7, 2.4, (x, y, z) => silver(x, y, z, seed + 8));
    for (let y = 0; y < 6; y++) cyl(M, sx + 0.5, nz - 12.5, top + 7 + y, top + 8 + y, Math.max(0.6, 1.9 - y * 0.3), y < 2 ? VIOLET_HI : VIOLET, true);
  }
  return bundle([[M, S, nx / 2, 0, 0]]);
}
