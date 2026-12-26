import { VoxelModel, hash3, jitter, shade } from '../engine/voxel.js';
import { greedyBuild } from '../engine/greedyMesh.js';
import { KS, archHalf, cone, cyl, masonry, ringV, windowZ } from './keepKit.js';
import { GLASS, MARBLE, MARBLE_MORTAR, crossRelief, finial, glassAt, goldAt } from './holyCastle.js';
import { BLACK_MORTAR, BLACK_STONE, FANG, LAVA, crack, ironAt, lavaAt, obsAt, skullRelief, spike } from './demonFortress.js';

/**
 * The insides of the two keeps (src/world/throneHall.js): wall bays, columns, doorways and the thrones themselves, in
 * the stone, gold, iron and glass of the castle and the fortress outside (holyCastle.js, demonFortress.js). A wall bay
 * faces +z with its face at z 0 and its stone behind it; everything else stands on its own middle.
 */

/** A wall bay: this many voxels wide (4 m), and its stone this deep. */
export const BAY = 20;
const DEEP = 6;
/** How far forward of the dais's back edge a throne stands (m), clear of the great wall behind it. */
const SEAT = 2.2;

const CLOTH_BLUE = [0x2f5fb8, 0x3a6ec8, 0x2a549f];
const CLOTH_RED = [0x7c1512, 0x941c16, 0x64100f];
const marbleAt = (x, y, z) => MARBLE[Math.floor(hash3(x, y, z, 3) * 5)];
const holyBrick = masonry(MARBLE, MARBLE_MORTAR, 21, 8, 4);
const hellBrick = masonry(BLACK_STONE, BLACK_MORTAR, 22, 7, 4);

/** The parts of a voxel model, near tones merged: a course of ashlar costs a few quads and not one to the voxel. */
function bundle(entries, tol = 9) {
  const parts = [];
  for (const [m, size, ox, oy, oz] of entries) {
    const g = greedyBuild(m, size, ox, oy, oz, tol);
    for (const kind of ['solid', 'glow', 'window']) if (g[kind]) parts.push({ geo: g[kind], kind });
  }
  return parts;
}

/** Drop the faces nobody can see (the back of a wall, the underside of a plinth) from a built part. */
function unseen(parts, test) {
  for (const p of parts) {
    const g = p.geo;
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const keep = [];
    const idx = g.index.array;
    for (let i = 0; i < idx.length; i += 6) {
      const v = idx[i];
      if (!test(pos.getX(v), pos.getY(v), pos.getZ(v), nor.getX(v), nor.getY(v), nor.getZ(v))) for (let k = 0; k < 6; k++) keep.push(idx[i + k]);
    }
    g.setIndex(keep);
  }
  return parts;
}
/** A bay's back, its underside and the two ends its neighbours stand against are never seen. */
const wallParts = (M, w) => unseen(bundle([[M, KS, w / 2, 0, DEEP]]), (x, y, z, nx, ny, nz) => (nz < -0.5 && z < -DEEP * KS + 0.01) || (ny < -0.5 && y < 0.01) || (Math.abs(nx) > 0.5 && z <= 0.01 && Math.abs(Math.abs(x) - (w / 2) * KS) < 0.01 && nx * x > 0));

/** A square of cloth hung down a wall at z, frayed along its foot. */
function hangCloth(M, x0, x1, y0, y1, z, cloth, trim, sign) {
  const mid = (x0 + x1 - 1) / 2;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    // A swallow's tail at the foot.
    if (y < y0 + 4 - Math.round((Math.abs(x - mid) / (x1 - x0)) * 8)) continue;
    const edge = x === x0 || x === x1 - 1 || y === y1 - 1 || y - (y0 + 4 - Math.round((Math.abs(x - mid) / (x1 - x0)) * 8)) < 1;
    M.set(x, y, z, edge ? trim : shade(jitter(cloth[(x >> 1) % cloth.length], 0.03, hash3(x, y, z, 8)), (x + 1) % 4 === 0 ? 0.88 : 1));
  }
  sign?.(Math.round(mid), Math.round((y0 + y1) / 2) + 2, z + 1);
}

/* ---------------------------------------------------- Dawnspire ---------------------------------------------------- */

/** The gold sun of the Holy Juggernaut, drawn flat on a wall or a cloth. */
function sun(M, cx, cy, z, r, glow = false) {
  for (let y = -r * 2; y <= r * 2; y++) for (let x = -r * 2; x <= r * 2; x++) {
    const d = Math.hypot(x, y);
    const a = ((Math.atan2(y, x) / (Math.PI * 2)) * 8 + 8) % 1;
    const ray = Math.min(a, 1 - a) * d * 0.8;
    if (d <= r * 0.55) M.set(cx + x, cy + y, z, 0xfff0b0, glow);
    else if (d <= r || (d <= r * 2 && ray < 0.62 && d > r * 1.15)) M.set(cx + x, cy + y, z, goldAt(x, y, z, 40));
  }
}

function holyBay(variant, h, w = BAY) {
  const M = new VoxelModel(w, h + 8, DEEP + 5);
  const F = DEEP;
  const mid = w / 2;
  M.box(0, 0, 0, w, h, F, holyBrick);
  // Plinth, two gold courses and the cornice, the same height on every bay so they run round the hall.
  M.box(0, 0, F, w, 4, F + 2, (x, y, z) => (y === 3 ? goldAt(x, y, z, 41) : holyBrick(x, y, z)));
  M.box(0, h - 9, F, w, h - 8, F + 1, (x, y, z) => goldAt(x, y, z, 42));
  M.box(0, h - 4, F, w, h, F + 3, (x, y, z) => (y === h - 4 || y === h - 1 ? goldAt(x, y, z, 43) : marbleAt(x, y, z)));
  for (let x = 1; x < w; x += 4) M.box(x, h - 6, F, x + 2, h - 4, F + 2, marbleAt);
  for (let x = 0; x < w; x++) if (x % 5 < 3) M.box(x, h, 1, x + 1, h + 4, F + 2, (xx, y, z) => (y === h + 3 ? goldAt(xx, y, z, 44) : holyBrick(xx, y, z)));
  // Half a fluted pilaster at each side: two bays make a whole one.
  if (w >= BAY) for (const [x0, x1] of [[0, 2], [w - 2, w]]) {
    M.box(x0, 4, F, x1, h - 4, F + 2, (x, y, z) => (y < 7 || y > h - 9 ? goldAt(x, y, z, 45) : shade(marbleAt(x, y, z), x === 0 || x === w - 1 ? 0.86 : 1)));
  }
  if (variant === 'window') {
    // A tall pointed window: blue glass, leaded in gold, a sun in its head.
    const ww = 9;
    const x0 = Math.round(mid - ww / 2);
    const y0 = 9;
    const hh = h - 21;
    windowZ(M, x0, y0, F - 1, ww, hh, 3, (xx, yy) => {
      const band = Math.floor(yy / 5) + Math.floor(xx / 3);
      const base = glassAt(yy, hh);
      return Math.hypot(xx - 4, yy - (hh - 8)) < 2.4 ? 0xffe9a0 : hash3(xx, yy, 1, 5) > 0.86 ? GLASS[3] : band % 2 ? base : shade(base, 0.86);
    });
    for (let y = y0; y < y0 + hh; y++) if (M.has(x0 + 4, y, F - 4)) M.set(x0 + 4, y, F - 3, goldAt(x0, y, 3, 46));
    for (let y = y0 + 6; y < y0 + hh - 8; y += 8) for (let x = x0; x < x0 + ww; x++) M.set(x, y, F - 3, goldAt(x, y, 3, 47));
    for (let y = y0 - 1; y < y0 + hh + 1; y++) for (let x = x0 - 2; x < x0 + ww + 2; x++) {
      const open = (X, Y) => X >= x0 && X < x0 + ww && Y >= y0 && Y < y0 + hh && !M.has(X, Y, F - 1);
      if (open(x, y)) continue;
      if (open(x - 1, y) || open(x + 1, y) || open(x, y - 1) || open(x, y + 1)) M.set(x, y, F, goldAt(x, y, 1, 48));
    }
    M.box(x0 - 2, y0 - 2, F, x0 + ww + 2, y0 - 1, F + 2, (x, y, z) => goldAt(x, y, z, 49));
  } else if (variant === 'cloth') {
    const top = h - 11;
    M.box(3, top, F, w - 3, top + 1, F + 3, (x, y, z) => goldAt(x, y, z, 50));
    for (const x of [3, w - 4]) M.set(x, top + 1, F + 2, 0xfff0b0, true);
    hangCloth(M, 4, w - 4, 8, top, F + 1, CLOTH_BLUE, 0xe6b94a, (cx, cy, z) => sun(M, cx, cy, z, 3));
  } else if (variant === 'niche') {
    // A knight of the order in marble, standing guard in the wall.
    const top = h - 15;
    for (let y = 6; y < top; y++) {
      const half = y < top - 7 ? 5 : archHalf(5, y - top + 7, 7);
      if (half < 0) continue;
      M.carve(Math.ceil(mid - half), y, 1, Math.floor(mid + half), y + 1, F);
      // Blue mosaic behind the knight, so the marble stands out from the wall.
      M.box(Math.ceil(mid - half), y, 0, Math.floor(mid + half), y + 1, 1, (x, yy, z) => ((x + yy) % 5 === 0 && (x - yy + 60) % 5 === 0 ? goldAt(x, yy, z, 57) : jitter(CLOTH_BLUE[(x + yy) % 3], 0.05, hash3(x, yy, z, 9))));
      M.set(Math.ceil(mid - half) - 1, y, F, goldAt(1, y, 1, 51));
      M.set(Math.floor(mid + half), y, F, goldAt(2, y, 1, 51));
    }
    M.box(mid - 5, 0, 1, mid + 5, 7, F + 1, (x, y, z) => (y === 6 ? goldAt(x, y, z, 52) : holyBrick(x, y, z)));
    const st = (x, y, z) => shade(marbleAt(x, y, z), 0.96);
    M.box(mid - 3, 7, 2, mid - 1, 15, 5, st);
    M.box(mid + 1, 7, 2, mid + 3, 15, 5, st);
    M.box(mid - 3, 14, 2, mid + 3, 22, 5, st);
    M.box(mid - 5, 19, 2, mid + 5, 22, 5, (x, y, z) => (y === 21 ? goldAt(x, y, z, 53) : st(x, y, z)));
    M.box(mid - 2, 22, 2, mid + 2, 27, 5, st);
    M.box(mid - 2, 24, 5, mid + 2, 25, 6, 0x2a2f3c);
    M.box(mid - 1, 27, 3, mid + 1, 29, 4, (x, y, z) => goldAt(x, y, z, 54));
    M.box(mid - 1, 7, 6, mid + 1, 19, 7, (x, y, z) => (y > 16 ? goldAt(x, y, z, 55) : 0xcfd6e4));
    M.box(mid - 3, 17, 6, mid + 3, 18, 7, (x, y, z) => goldAt(x, y, z, 55));
  } else if (variant === 'cross') {
    M.box(4, 10, F, w - 4, 11, F + 1, (x, y, z) => goldAt(x, y, z, 56));
    M.box(4, h - 13, F, w - 4, h - 12, F + 1, (x, y, z) => goldAt(x, y, z, 56));
    for (const x of [4, w - 5]) M.box(x, 10, F, x + 1, h - 12, F + 1, (xx, y, z) => goldAt(xx, y, z, 56));
    crossRelief(M, Math.round(mid), Math.round((h - 2) / 2), F, h - 30, 0xffe9a0, true);
  }
  return wallParts(M, w);
}

/** A column of the castle: a gold-banded plinth, a fluted marble shaft and a capital of gold leaves. `h` in metres. */
export function buildHolyColumn(h = 9, r = 1.2, seed = 1) {
  const R = r / KS;
  const C = Math.ceil(R) + 4;
  const H = Math.round(h / KS);
  const M = new VoxelModel(C * 2, H + 2, C * 2);
  const half = Math.ceil(R + 1);
  M.box(C - half, 0, C - half, C + half, 3, C + half, holyBrick);
  M.box(C - half, 3, C - half, C + half, 4, C + half, (x, y, z) => goldAt(x, y, z, seed));
  cyl(M, C, C, 4, 7, R + 0.6, (x, y, z) => (y === 5 ? goldAt(x, y, z, 2) : marbleAt(x, y, z)));
  cyl(M, C, C, 7, H - 8, R - 0.6, (x, y, z, d) => {
    const a = ((Math.atan2(z + 0.5 - C, x + 0.5 - C) / (Math.PI * 2)) * 12 + 12) % 1;
    return shade(marbleAt(x, y >> 1, z), d > R - 1.8 && (a < 0.25 || a > 0.75) ? 0.8 : 1);
  });
  // A blue cloth wound about the shaft at the height of a hunter's eye, held by gold rings.
  const band = Math.round(H * 0.42);
  ringV(M, C, C, band, band + 7, R - 1.2, R + 0.1, (x, y, z) => (y === band || y === band + 6 ? goldAt(x, y, z, 6) : jitter(CLOTH_BLUE[y % 3], 0.03, hash3(x, y, z, 6))));
  for (let k = 0; k < 7; k++) ringV(M, C, C, H - 8 + k, H - 7 + k, 0, R - 0.6 + k * 0.42, (x, y, z) => {
    const a = ((Math.atan2(z + 0.5 - C, x + 0.5 - C) / (Math.PI * 2)) * 10 + 10) % 1;
    return k < 1 || (k < 6 && Math.abs(a - 0.5) < 0.34 - k * 0.045) ? goldAt(x, y, z, 7) : marbleAt(x, y, z);
  });
  M.box(C - half - 1, H - 1, C - half - 1, C + half + 1, H, C + half + 1, (x, y, z) => goldAt(x, y, z, 8));
  M.box(C - half, H, C - half, C + half, H + 2, C + half, holyBrick);
  return bundle([[M, KS, C, 0, C]]);
}

/** The doorway a ward hangs in: `span` m clear between its piers, a pointed arch over them. */
function doorway({ span, h, brick, trim, crown }) {
  const half = span / 2 / KS;
  const pier = 9;
  const W = Math.round((half + pier) * 2);
  const C = W / 2;
  const spring = Math.round((h - 3.6) / KS);
  const rise = Math.round(3.2 / KS);
  const top = spring + rise + 8;
  const D = 12;
  const M = new VoxelModel(W, top + 22, D + 4);
  M.box(0, 0, 2, W, top, D + 2, (x, y, z) => {
    const a = Math.abs(x + 0.5 - C);
    const clear = y < spring ? half : archHalf(half, y - spring, rise);
    if (a < clear) return null;
    const edge = a - Math.max(0, clear);
    if (edge < 2.4) return z < 3 || z > D ? trim(x, y, z) : brick(x, y, z);
    return brick(x, y, z);
  });
  // The arch stands proud of the wall round it on both faces, so it reads as a doorway from either hall.
  for (const z0 of [0, D + 2]) M.box(0, 0, z0, W, top - 2, z0 + 2, (x, y, z) => {
    const a = Math.abs(x + 0.5 - C);
    const clear = y < spring ? half : archHalf(half, y - spring, rise);
    if (a < clear || a - Math.max(0, clear) > 4.4) return null;
    return a - Math.max(0, clear) < 1.2 ? trim(x, y, z) : (y >> 2) % 2 ? shade(brick(x, y, z), 0.92) : brick(x, y, z);
  });
  crown(M, C, top, D / 2 + 2, half, spring, rise);
  return { parts: bundle([[M, KS, C, 0, D / 2 + 2]]), clear: h };
}

const holyDoor = (span, h) => doorway({
  span, h, brick: holyBrick, trim: (x, y, z) => goldAt(x, y, z, 60),
  crown(M, C, top, cz) {
    M.box(0, top, 1, C * 2, top + 2, cz * 2 - 1, (x, y, z) => goldAt(x, y, z, 61));
    for (let x = 0; x < C * 2; x += 5) M.box(x, top + 2, 2, x + 3, top + 5, cz * 2 - 2, holyBrick);
    for (const z of [0, cz * 2 - 2]) sun(M, Math.round(C), top - 3, z, 4, true);
    for (const x of [6, C * 2 - 7]) finial(M, x, top + 4, Math.round(cz), 0.9);
  },
});

/** The Dawn Throne on its steps: a high seat of white marble and gold under a great wheel of light. */
function holyThrone(w, d) {
  // The steps, in the castle's own voxels.
  const X = Math.round(w / KS);
  const Z = Math.round(d / KS);
  const B = new VoxelModel(X, 14, Z);
  for (let k = 0; k < 4; k++) {
    const in_ = k * 5;
    B.box(in_, k * 3, 0, X - in_, k * 3 + 3, Z - in_, (x, y, z) => {
      const lip = y === k * 3 + 2 && (x === in_ || x === X - in_ - 1 || z === Z - in_ - 1);
      const run = Math.abs(x + 0.5 - X / 2);
      if (y === k * 3 + 2 || z === Z - in_ - 1) {
        if (run < 9) return run > 7.6 ? goldAt(x, y, z, 62) : jitter(CLOTH_BLUE[(x + z) % 3], 0.03, hash3(x, y, z, 4));
      }
      return lip ? goldAt(x, y, z, 63) : ((x >> 3) + (z >> 3)) % 2 ? marbleAt(x, y, z) : shade(marbleAt(x, y, z), 0.9);
    });
  }
  // The seat, drawn finer.
  const S = 0.125;
  const M = new VoxelModel(72, 104, 40);
  const C = 36;
  M.box(C - 17, 0, 4, C + 17, 6, 38, (x, y, z) => (y === 5 ? goldAt(x, y, z, 64) : holyBrick(x, y, z)));
  M.box(C - 13, 6, 8, C + 13, 20, 32, (x, y, z) => (z === 31 && (x + 1) % 6 < 1 ? goldAt(x, y, z, 65) : marbleAt(x, y, z)));
  M.box(C - 11, 20, 12, C + 11, 23, 32, (x, y, z) => (x < C - 9 || x > C + 8 || z > 30 ? goldAt(x, y, z, 66) : jitter(CLOTH_BLUE[y % 3], 0.03, hash3(x, y, z, 5))));
  for (const s of [-1, 1]) {
    // Arms ending in lions' heads.
    const ax = s < 0 ? C - 17 : C + 12;
    M.box(ax, 6, 10, ax + 5, 32, 32, (x, y, z) => (y > 29 ? goldAt(x, y, z, 67) : marbleAt(x, y, z)));
    M.box(ax, 26, 32, ax + 5, 33, 37, (x, y, z) => goldAt(x, y, z, 68));
    M.set(ax + 1, 31, 37, 0xbfe4ff, true);
    M.set(ax + 3, 31, 37, 0xbfe4ff, true);
    // The posts of the back, each with a flame-shaped finial.
    const px = s < 0 ? C - 18 : C + 13;
    M.box(px, 6, 3, px + 5, 72, 9, (x, y, z) => (y % 14 < 2 ? goldAt(x, y, z, 69) : marbleAt(x, y, z)));
    cone(M, px + 2.5, 6, 72, 12, 3, 0.6, (x, y, z) => goldAt(x, y, z, 70));
    M.set(px + 2, 84, 6, 0xfff0b0, true);
    // Wings spread from the back.
    for (let k = 0; k < 9; k++) {
      const len = 15 - k * 0.9;
      for (let i = 0; i < len; i++) {
        const x = Math.round(px + 2 + s * (3 + i * 0.95));
        const y = Math.round(34 + k * 4.4 + i * 0.75);
        M.box(x, y, 4, x + 1, y + (i > len - 3 ? 2 : 4), 6, (xx, yy, zz) => (i > len - 3 || yy === y ? goldAt(xx, yy, zz, 71) : 0xf4f2ed));
      }
    }
  }
  // The back: blue cloth in a gold frame, coming to a point.
  for (let y = 23; y < 84; y++) {
    const half = y < 66 ? 13 : archHalf(13, y - 66, 18);
    if (half < 0) continue;
    M.box(Math.ceil(C - half), y, 4, Math.floor(C + half), y + 1, 8, (x, yy, z) => (Math.abs(x + 0.5 - C) > half - 2 || y > 80 ? goldAt(x, yy, z, 72) : z < 7 ? marbleAt(x, yy, z) : (x + y) % 8 === 0 || (x - y + 80) % 8 === 0 ? goldAt(x, yy, z, 73) : jitter(CLOTH_BLUE[(x + y) % 3], 0.03, hash3(x, yy, z, 6))));
  }
  sun(M, C, 56, 8, 5, true);
  return [...bundle([[B, KS, X / 2, 0, 0]]), ...bundle([[M, S, C, -12 * KS / S, 4 - SEAT / S]])];
}

/** The rose window over the throne: a wheel of blue glass and gold tracery in a marble wall, `w` x `h` m. */
function roseWall(w, h) {
  const X = Math.round(w / KS / 2) * 2;
  const Y = Math.round(h / KS);
  const M = new VoxelModel(X, Y + 8, DEEP + 5);
  const F = DEEP;
  const c = X / 2;
  const cy = Y - 24;
  const R = Math.min(18, X / 2 - 4);
  M.box(0, 0, 0, X, Y, F, holyBrick);
  M.box(0, 0, F, X, 4, F + 2, (x, y, z) => (y === 3 ? goldAt(x, y, z, 41) : holyBrick(x, y, z)));
  M.box(0, Y - 4, F, X, Y, F + 3, (x, y, z) => (y === Y - 4 || y === Y - 1 ? goldAt(x, y, z, 43) : marbleAt(x, y, z)));
  for (let x = 0; x < X; x++) if (x % 5 < 3) M.box(x, Y, 1, x + 1, Y + 4, F + 2, (xx, y, z) => (y === Y + 3 ? goldAt(xx, y, z, 44) : holyBrick(xx, y, z)));
  for (let y = -R - 2; y <= R + 2; y++) for (let x = -R - 2; x <= R + 2; x++) {
    const d = Math.hypot(x, y);
    if (d > R + 2) continue;
    if (d > R) {
      M.box(c + x, cy + y, F, c + x + 1, cy + y + 1, F + 2, (xx, yy, z) => goldAt(xx, yy, z, 76));
      continue;
    }
    for (let z = F - 3; z < F; z++) M.clear(c + x, cy + y, z);
    const turn = Math.atan2(y, x) / (Math.PI * 2);
    const n = d < R * 0.52 ? 8 : 16;
    const a = (turn * n + n) % 1;
    const spoke = Math.min(a, 1 - a) * ((d * Math.PI * 2) / n) < 0.7 || Math.abs(d - R * 0.52) < 0.8;
    // Round lights in the outer ring, one to each petal.
    const petal = d > R * 0.52 && Math.hypot(d - R * 0.8, (a - 0.5) * ((d * Math.PI * 2) / n)) < 1.5;
    if (d < 3.4) M.set(c + x, cy + y, F - 4, 0xfff0b0, 2);
    else if (spoke) M.set(c + x, cy + y, F - 3, goldAt(x, y, 3, 77));
    else M.set(c + x, cy + y, F - 4, petal ? 0xffe9a0 : (Math.floor((turn + 1) * n) + (d < R * 0.52 ? 0 : 1)) % 2 ? GLASS[1] : GLASS[d > R * 0.7 ? 0 : 2], 2);
  }
  return wallParts(M, X);
}

/* ---------------------------------------------------- Hellspire ---------------------------------------------------- */

function chain(M, x, y0, y1, z) {
  for (let y = y0; y < y1; y++) {
    const link = y % 4;
    if (link < 3) M.set(x, y, z, ironAt(x, y, z, 40));
    if (link === 1) {
      M.set(x - 1, y, z, ironAt(x, y, z, 41));
      M.set(x + 1, y, z, ironAt(x, y, z, 41));
      M.clear(x, y, z);
    }
  }
}

function hellBay(variant, h, w = BAY) {
  const M = new VoxelModel(w, h + 16, DEEP + 6);
  const F = DEEP;
  const mid = w / 2;
  M.box(0, 0, 0, w, h, F, hellBrick);
  const rivet = (x, y) => (x % 5 === 2 ? M.set(x, y, F + 1, 0x6a6a76) : 0);
  M.box(0, 0, F, w, 5, F + 2, (x, y, z) => (y === 4 ? ironAt(x, y, z, 42) : hellBrick(x, y, z)));
  M.box(0, h - 10, F, w, h - 8, F + 1, (x, y, z) => ironAt(x, y, z, 43));
  for (let x = 0; x < w; x++) rivet(x, h - 9);
  // The cornice is a jaw: fangs hang from it, iron spikes stand on it.
  M.box(0, h - 4, F, w, h, F + 3, (x, y, z) => (y === h - 4 ? ironAt(x, y, z, 44) : obsAt(x, y, z, 1)));
  for (let x = 1; x < w; x += 4) {
    M.box(x, h - 6, F + 1, x + 2, h - 4, F + 3, (xx, y, z) => FANG[Math.floor(hash3(xx, y, z, 9) * 3)]);
    M.set(x, h - 7, F + 1, FANG[1]);
  }
  M.box(0, h, 1, w, h + 2, F + 2, hellBrick);
  for (let x = 2; x < w; x += 6) spike(M, x + 0.5, h + 2, F - 1, 8 + ((x * 5) % 4), 1.5, (xx, y, z) => ironAt(xx, y, z, 45));
  if (w >= BAY) for (const [x0, x1, s] of [[0, 2, 1], [w - 2, w, -1]]) {
    M.box(x0, 5, F, x1, h - 4, F + 3, (x, y, z) => (y % 12 < 2 ? ironAt(x, y, z, 46) : obsAt(x, y >> 1, z, 2)));
    M.set(s > 0 ? 0 : w - 1, h - 14, F + 3, FANG[0]);
  }
  for (let k = 0; k < 3; k++) crack(M, 4 + Math.floor(hash3(k, w, h, variant.length) * (w - 8)), 4 + Math.floor(hash3(k, h, w, 17) * 14), F - 1, 7 + k * 4, k + variant.length);
  if (variant === 'window') {
    // Three lava-lit slits, the middle one tallest, barred with iron.
    for (const [dx, hh] of [[-5, h - 27], [0, h - 21], [5, h - 27]]) windowZ(M, Math.round(mid + dx - 1.5), 9, F - 1, 3, hh, 3, (xx, yy) => LAVA[Math.min(3, Math.floor(((hh - yy) / hh) * 2.2 + hash3(xx, yy, dx + 9, 3) * 1.6))]);
    for (let y = 14; y < h - 14; y += 7) M.box(4, y, F - 1, w - 4, y + 1, F, (x, yy, z) => ironAt(x, yy, z, 47));
  } else if (variant === 'cloth') {
    const top = h - 12;
    M.box(3, top, F, w - 3, top + 1, F + 3, (x, y, z) => ironAt(x, y, z, 48));
    for (const x of [3, w - 4]) M.box(x, top + 1, F + 2, x + 1, top + 3, F + 3, FANG[0]);
    hangCloth(M, 4, w - 4, 8, top, F + 1, CLOTH_RED, 0x2f2f36, (cx, cy, z) => {
      // The King's black sun with its ring of violet.
      for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
        const d = Math.hypot(x, y);
        if (d < 3.2) M.set(cx + x, cy + y, z, 0x0c0912);
        else if (d < 4.4) M.set(cx + x, cy + y, z, 0x9a5cff, true);
        else if (d < 6.4 && Math.min(...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => Math.abs(Math.atan2(Math.sin(Math.atan2(y, x) - (k * Math.PI) / 4), Math.cos(Math.atan2(y, x) - (k * Math.PI) / 4))))) < 0.16) M.set(cx + x, cy + y, z, 0x0c0912);
      }
    });
  } else if (variant === 'niche') {
    skullRelief(M, Math.round(mid), Math.round(h * 0.5), F, 0.95);
    for (const s of [-1, 1]) for (let k = 0; k < 9; k++) M.box(Math.round(mid + s * (5 + Math.sin(k * 0.34) * 3)), Math.round(h * 0.5) + 4 + k, F, Math.round(mid + s * (5 + Math.sin(k * 0.34) * 3)) + 1, Math.round(h * 0.5) + 6 + k, F + 2, (x, y, z) => ironAt(x, y, z, 49));
    M.box(6, 9, F, w - 6, 11, F + 2, (x, y, z) => ironAt(x, y, z, 50));
  } else if (variant === 'cross') {
    // Black blades and axes racked on iron pegs, chains either side.
    for (const x of [5, w - 6]) chain(M, x, 14, h - 10, F + 1);
    for (const [x0, long] of [[8, 0], [11, 1]]) {
      const tip = long ? 10 : 13;
      M.box(x0, tip, F, x0 + 2, h - 17, F + 1, (x, y, z) => (x === x0 ? 0x5a5a68 : 0x3a3a46));
      M.box(x0 - 1, h - 17, F, x0 + 3, h - 16, F + 2, (x, y, z) => ironAt(x, y, z, 51));
      M.box(x0, h - 16, F, x0 + 1, h - 12, F + 1, 0x5a1a14);
      M.set(x0, h - 12, F, 0xff5a14, true);
    }
    M.box(4, h - 20, F, w - 4, h - 19, F + 1, (x, y, z) => ironAt(x, y, z, 52));
  }
  return wallParts(M, w);
}

/** A column of the fortress: obsidian bound in iron, lava in its cracks and a crown of spikes. */
export function buildHellColumn(h = 9, r = 1.3, seed = 1, chained = false) {
  const R = r / KS;
  const C = Math.ceil(R) + 6;
  const H = Math.round(h / KS);
  const M = new VoxelModel(C * 2, H + 16, C * 2);
  const half = Math.ceil(R + 1);
  M.box(C - half, 0, C - half, C + half, 4, C + half, (x, y, z) => (y === 3 ? ironAt(x, y, z, 60) : hellBrick(x, y, z)));
  cyl(M, C, C, 4, H - 4, R - 0.4, (x, y, z) => {
    const a = Math.atan2(z + 0.5 - C, x + 0.5 - C) + y * 0.03;
    const f = ((a / (Math.PI * 2)) * 8 + 16) % 1;
    return shade(obsAt(x, y >> 1, z, seed), f < 0.3 ? 0.7 : 1.35);
  });
  for (let y = 9; y < H - 8; y += 12) {
    ringV(M, C, C, y, y + 2, R - 1.4, R + 0.7, (x, yy, z) => ironAt(x, yy, z, 61));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const px = Math.floor(C + Math.cos(a) * (R + 1.2));
      const pz = Math.floor(C + Math.sin(a) * (R + 1.2));
      M.set(px, y, pz, 0x6a6a76);
    }
  }
  // Veins of lava climbing it.
  for (let k = 0; k < 4; k++) {
    let a = (k / 4) * Math.PI * 2 + seed;
    for (let y = 5; y < H * (0.45 + hash3(k, seed, 1, 6) * 0.4); y++) {
      a += (hash3(k, y, seed, 7) - 0.5) * 0.24;
      for (const rr of [R - 0.5, R - 1]) {
        const px = Math.floor(C + Math.cos(a) * rr);
        const pz = Math.floor(C + Math.sin(a) * rr);
        if (M.has(px, y, pz) && y % 12 !== 9 && y % 12 !== 10) M.set(px, y, pz, lavaAt(px, y, pz, k), true);
      }
    }
  }
  for (let k = 0; k < 4; k++) ringV(M, C, C, H - 4 + k, H - 3 + k, 0, R - 0.4 + k * 0.7, (x, y, z) => (k === 3 ? ironAt(x, y, z, 62) : obsAt(x, y, z, 3)));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    spike(M, C + Math.cos(a) * (R + 0.6), H, C + Math.sin(a) * (R + 0.6), k % 2 ? 7 : 12, 1.4, (x, y, z) => ironAt(x, y, z, 63));
  }
  if (chained) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) chain(M, C + dx * (half + 1), Math.round(H * 0.3), H - 1, C + dz * (half + 1));
  return bundle([[M, KS, C, 0, C]]);
}

const hellDoor = (span, h) => doorway({
  span, h, brick: hellBrick, trim: (x, y, z) => ironAt(x, y, z, 64),
  crown(M, C, top, cz, half, spring, rise) {
    // A mouth: fangs round the arch, a skull on its brow, horns over it.
    for (const z of [0, cz * 2 - 1]) {
      for (let x = Math.ceil(C - half) + 1; x < C + half - 1; x += 4) {
        let y = spring + rise;
        while (y > spring - 2 && Math.abs(x + 0.5 - C) >= archHalf(half, y - spring, rise)) y--;
        for (let k = 0; k < 5; k++) M.box(x, y - k, z, x + (k < 3 ? 2 : 1), y - k + 1, z + 1, FANG[(x + k) % 3]);
      }
    }
    M.box(0, top, 2, C * 2, top + 2, cz * 2 - 2, (x, y, z) => ironAt(x, y, z, 65));
    for (let x = 2; x < C * 2; x += 6) spike(M, x + 0.5, top + 2, cz, 9 + (x % 5), 1.6, (xx, y, z) => ironAt(xx, y, z, 66));
    skullRelief(M, Math.round(C), top - 2, cz * 2 - 2, 1.1);
  },
});

/** The Shadow Throne on its steps: a seat of obsidian blades under a black sun. */
function hellThrone(w, d) {
  const X = Math.round(w / KS);
  const Z = Math.round(d / KS);
  const B = new VoxelModel(X, 14, Z);
  for (let k = 0; k < 4; k++) {
    const in_ = k * 5;
    B.box(in_, k * 3, 0, X - in_, k * 3 + 3, Z - in_, (x, y, z) => {
      const lip = y === k * 3 + 2 && (x === in_ || x === X - in_ - 1 || z === Z - in_ - 1);
      const run = Math.abs(x + 0.5 - X / 2);
      if ((y === k * 3 + 2 || z === Z - in_ - 1) && run < 9) return run > 7.6 ? ironAt(x, y, z, 67) : jitter(CLOTH_RED[(x + z) % 3], 0.04, hash3(x, y, z, 4));
      return lip ? ironAt(x, y, z, 68) : ((x >> 3) + (z >> 3)) % 2 ? obsAt(x, y, z, 6) : shade(obsAt(x, y, z, 7), 1.35);
    });
    // Violet fire runs along the foot of each step.
    B.box(in_ + 2, k * 3, Z - in_ - 1, X - in_ - 2, k * 3 + 1, Z - in_, (x) => (hash3(x, k, 1, 8) > 0.4 && Math.abs(x + 0.5 - X / 2) > 9 ? (hash3(x, k, 2, 8) > 0.5 ? 0x7a3aff : 0xa86aff) : null), true);
  }
  const S = 0.125;
  const M = new VoxelModel(84, 116, 40);
  const C = 42;
  const vio = (x, y) => (hash3(x, y, 1, 9) > 0.5 ? 0x8a4aff : 0xb887ff);
  M.box(C - 17, 0, 4, C + 17, 6, 38, (x, y, z) => (y === 5 ? ironAt(x, y, z, 69) : hellBrick(x, y, z)));
  M.box(C - 13, 6, 8, C + 13, 20, 32, (x, y, z) => obsAt(x, y >> 1, z, 8));
  for (let x = C - 11; x < C + 11; x += 4) M.box(x, 8, 32, x + 2, 18, 33, (xx, y) => FANG[(xx + y) % 3]);
  M.box(C - 11, 20, 12, C + 11, 22, 32, (x, y, z) => jitter(CLOTH_RED[y % 3], 0.04, hash3(x, y, z, 5)));
  for (const s of [-1, 1]) {
    const ax = s < 0 ? C - 17 : C + 12;
    M.box(ax, 6, 10, ax + 5, 31, 32, (x, y, z) => (y > 28 ? ironAt(x, y, z, 70) : obsAt(x, y >> 1, z, 9)));
    // Each arm ends in a skull with a violet eye-light.
    M.box(ax, 25, 32, ax + 5, 32, 37, (x, y, z) => FANG[Math.floor(hash3(x, y, z, 7) * 3)]);
    M.box(ax + 1, 28, 36, ax + 2, 30, 37, 0x9a5cff, true);
    M.box(ax + 3, 28, 36, ax + 4, 30, 37, 0x9a5cff, true);
    M.box(ax + 1, 25, 36, ax + 4, 26, 37, 0x1a1612);
    // Horns that rise from the back and turn in over the seat.
    for (let k = 0; k < 52; k++) {
      const t = k / 51;
      const hx = C + s * (15 + Math.sin(t * Math.PI * 0.82) * 17);
      cyl(M, hx, 6, Math.round(34 + t * 62), Math.round(34 + t * 62) + 2, Math.max(0.8, 4.2 - t * 3.4), (x, y, z) => (k % 9 === 0 ? ironAt(x, y, z, 71) : obsAt(x, y, z, 10)));
    }
  }
  // The back: a fan of black blades with violet light between them.
  for (let k = -5; k <= 5; k++) {
    const len = 74 - Math.abs(k) * 6.5;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const x = C + k * (2.5 + t * 3.1);
      const half = t > 0.86 ? 1.9 * (1 - t) * 7 : 1.7 + Math.sin(t * 7) * 0.3;
      M.box(Math.round(x - half), 21 + i, 5, Math.round(x + half) + 1, 22 + i, 8, (xx, y, z) => (Math.abs(xx - x) > half - 0.7 ? 0x55536a : obsAt(xx, y >> 1, z, 11)));
      if (k < 5 && t < 0.62) M.set(Math.round(x + 1.3 + t * 1.55), 21 + i, 6, vio(k, i), true);
    }
  }
  // The black sun over his head.
  for (let y = -13; y <= 13; y++) for (let x = -13; x <= 13; x++) {
    const dd = Math.hypot(x, y);
    const a = ((Math.atan2(y, x) / (Math.PI * 2)) * 16 + 16) % 1;
    if (dd < 6.5) M.box(C + x, 70 + y, 8, C + x + 1, 71 + y, 10, 0x08060e);
    else if (dd < 8.2) M.set(C + x, 70 + y, 9, vio(x, y), true);
    else if (dd < 13 && Math.min(a, 1 - a) * dd < 1.3 * (1 - (dd - 8) / 5)) M.box(C + x, 70 + y, 8, C + x + 1, 71 + y, 9, 0x1c1828);
  }
  return [...bundle([[B, KS, X / 2, 0, 0]]), ...bundle([[M, S, C, -12 * KS / S, 4 - SEAT / S]])];
}

/** The great wall behind the Shadow Throne: a skull the height of the hall, lava running from its eyes. */
function skullWall(w, h) {
  const X = Math.round(w / KS / 2) * 2;
  const Y = Math.round(h / KS);
  const M = new VoxelModel(X, Y + 16, DEEP + 7);
  const F = DEEP;
  const c = X / 2;
  M.box(0, 0, 0, X, Y, F, hellBrick);
  M.box(0, 0, F, X, 5, F + 2, (x, y, z) => (y === 4 ? ironAt(x, y, z, 42) : hellBrick(x, y, z)));
  M.box(0, Y - 4, F, X, Y, F + 3, (x, y, z) => (y === Y - 4 ? ironAt(x, y, z, 44) : obsAt(x, y, z, 1)));
  M.box(0, Y, 1, X, Y + 2, F + 2, hellBrick);
  for (let x = 2; x < X; x += 6) spike(M, x + 0.5, Y + 2, F - 1, 8 + ((x * 5) % 4), 1.5, (xx, y, z) => ironAt(xx, y, z, 45));
  const cy = Y - 24;
  const bone = (x, y, z) => shade(FANG[Math.floor(hash3(x >> 1, y >> 1, z, 7) * 3)], 0.72);
  for (let y = -17; y <= 15; y++) for (let x = -14; x <= 14; x++) {
    const jaw = y < -6;
    const half = jaw ? 8.5 - (-6 - y) * 0.12 : 13.5 * Math.sqrt(Math.max(0, 1 - ((y - 2) / 14) ** 2));
    if (Math.abs(x) > half) continue;
    const bulge = jaw ? 2 : 2 + Math.round(2 * (1 - (x * x) / 196 - ((y - 2) * (y - 2)) / 196));
    M.box(c + x, cy + y, F, c + x + 1, cy + y + 1, F + bulge, bone);
  }
  for (const s of [-1, 1]) {
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
      if (Math.hypot(x, y * 1.1 + x * s * 0.35) > 4.2) continue;
      for (let z = F; z < F + 6; z++) M.clear(c + s * 6 + x, cy + 1 + y, z);
      M.set(c + s * 6 + x, cy + 1 + y, F, lavaAt(x, y, 1, 12), true);
    }
    // Lava weeps from each eye down the wall.
    for (let y = 6; y < cy - 3; y++) for (let x = 0; x < 2; x++) M.set(Math.round(c + s * 6.5 + x + Math.sin(y * 0.4 + s) * 0.8), y, F + (y > cy - 18 ? 2 : 0), lavaAt(x, y, s + 3, 13), true);
  }
  for (let y = 0; y < 5; y++) for (let x = -1 - (y < 3 ? 1 : 0); x <= 1 + (y < 3 ? 1 : 0); x++) for (let z = F; z < F + 6; z++) M.set(c + x, cy - 6 + y, z, 0x0e0a0a);
  for (let x = -7; x <= 7; x++) M.box(c + x, cy - 12, F, c + x + 1, cy - 11, F + 3, 0x1a1612);
  for (let x = -7; x <= 7; x += 3) for (const y of [-16, -10]) M.box(c + x, cy + y, F + 2, c + x + 2, cy + y + (y < -12 ? 4 : 3), F + 3, FANG[0]);
  return wallParts(M, X);
}

/** The War Forge's work-floor: a furnace mouth, an anvil and a rack of half-made blades. */
export function buildForge(r = 1.6) {
  const R = Math.round(r / KS);
  const C = R + 3;
  const M = new VoxelModel(C * 2, 36, C * 2);
  cyl(M, C, C, 0, 5, R, hellBrick);
  cyl(M, C, C, 5, 6, R + 0.4, (x, y, z) => ironAt(x, y, z, 80));
  // The furnace at the back.
  M.box(C - 6, 6, C - 7, C + 6, 20, C, hellBrick);
  M.box(C - 3, 8, C - 5, C + 3, 14, C, (x, y, z) => (z > C - 4 ? null : lavaAt(x, y, z, 14)), true);
  for (let y = 8; y < 14; y++) for (let x = C - 3; x < C + 3; x++) for (let z = C - 3; z < C; z++) M.clear(x, y, z);
  M.box(C - 7, 20, C - 8, C + 7, 22, C + 1, (x, y, z) => ironAt(x, y, z, 81));
  cone(M, C, C - 3.5, 22, 12, 4.6, 2.2, (x, y, z) => hellBrick(x, y, z));
  M.box(C - 1, 32, C - 5, C + 2, 35, C - 2, (x, y, z) => lavaAt(x, y, z, 15), true);
  // The anvil before it, with a blade still hot on it.
  M.box(C - 2, 6, C + 2, C + 2, 9, C + 5, (x, y, z) => ironAt(x, y, z, 82));
  M.box(C - 4, 9, C + 2, C + 4, 12, C + 5, (x, y, z) => ironAt(x, y, z, 83));
  M.box(C + 4, 10, C + 3, C + 6, 12, C + 4, (x, y, z) => ironAt(x, y, z, 84));
  M.box(C - 6, 12, C + 3, C + 4, 13, C + 4, (x) => LAVA[Math.max(0, Math.min(3, Math.floor((x - C + 6) / 3)))], true);
  return bundle([[M, KS, C, 0, C]]);
}

/** Everything one keep is dressed with. Built the first time a hunter walks in. */
export const THRONE_PIECES = {
  dawnthrone: { bay: holyBay, column: buildHolyColumn, door: holyDoor, throne: holyThrone, great: roseWall },
  hellthrone: { bay: hellBay, column: buildHellColumn, door: hellDoor, throne: hellThrone, great: skullWall },
};
