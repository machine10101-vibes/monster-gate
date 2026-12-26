import { VoxelModel, RNG, hash3, shade, mix } from '../engine/voxel.js';
import { HOLY, DEMON } from '../data/knights.js';
import { J, pick, spike } from './knightKit.js';

/** Weapon-scale voxel models for the knights' dropped gear: Holy hammer, Demon sword, Demon shield. */
const SIZE = 0.015;

function ctx() {
  const cells = new Map();
  const key = (x, y, z) => x + 512 + 1024 * (y + 512 + 1024 * (z + 512));
  const api = {
    set(x, y, z, col, glow = false) {
      if (col === null || col === undefined) return;
      x = Math.floor(x);
      y = Math.floor(y);
      z = Math.floor(z);
      cells.set(key(x, y, z), [x, y, z, col, glow]);
    },
    has: (x, y, z) => cells.has(key(Math.floor(x), Math.floor(y), Math.floor(z))),
    clear: (x, y, z) => cells.delete(key(Math.floor(x), Math.floor(y), Math.floor(z))),
    each(fn) {
      for (const v of [...cells.values()]) fn(v[0], v[1], v[2], v[3], v[4]);
    },
    done(pad = 1) {
      let mnx = 1e9, mny = 1e9, mnz = 1e9, mxx = -1e9, mxy = -1e9, mxz = -1e9;
      for (const [x, y, z] of cells.values()) {
        mnx = Math.min(mnx, x); mxx = Math.max(mxx, x);
        mny = Math.min(mny, y); mxy = Math.max(mxy, y);
        mnz = Math.min(mnz, z); mxz = Math.max(mxz, z);
      }
      const M = new VoxelModel(mxx - mnx + 1 + pad * 2, mxy - mny + 1 + pad * 2, mxz - mnz + 1 + pad * 2);
      for (const [x, y, z, col, glow] of cells.values()) M.set(x - mnx + pad, y - mny + pad, z - mnz + pad, col, glow);
      return { M, ox: -mnx + pad, oy: -mny + pad, oz: -mnz + pad, size: SIZE };
    },
  };
  return api;
}

export function rod(c, z0, z1, r, fn, glow = false) {
  const n = Math.ceil(r);
  for (let z = z0; z <= z1; z++)
    for (let y = -n; y < n; y++)
      for (let x = -n; x < n; x++) {
        if (Math.hypot(x + 0.5, y + 0.5) > r) continue;
        c.set(x, y, z, typeof fn === 'function' ? fn(x, y, z) : fn, glow);
      }
}

export function ball(c, cx, cy, cz, r, fn, glow = false) {
  const n = Math.ceil(r) + 1;
  for (let z = Math.floor(cz - n); z <= Math.ceil(cz + n); z++)
    for (let y = Math.floor(cy - n); y <= Math.ceil(cy + n); y++)
      for (let x = Math.floor(cx - n); x <= Math.ceil(cx + n); x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy, z + 0.5 - cz);
        if (d <= r) c.set(x, y, z, typeof fn === 'function' ? fn(x, y, z, d / r) : fn, glow);
      }
}

/** Stamps a rectilinear glyph (list of [a,b] corners) as a 2-voxel stroke via put(a,b). */
function strokePath(pts, put, w = 2) {
  for (let i = 1; i < pts.length; i++) {
    const [a0, b0] = pts[i - 1];
    const [a1, b1] = pts[i];
    const n = Math.max(Math.abs(a1 - a0), Math.abs(b1 - b0));
    for (let k = 0; k <= n; k++) {
      const a = Math.round(a0 + ((a1 - a0) * k) / n);
      const b = Math.round(b0 + ((b1 - b0) * k) / n);
      for (let da = 0; da < w; da++) for (let db = 0; db < w; db++) put(a + da, b + db);
    }
  }
}

/* ---------------------------------------------------------------- */
/* Holy Knight war hammer: stone head, gold frame, blue runes        */
/* ---------------------------------------------------------------- */
/* Demon Knight greatsword: serrated black blade, red cracks         */
/* ---------------------------------------------------------------- */
/* Demon Knight shield: tall jagged kite with a glowing demon face   */
/* ---------------------------------------------------------------- */

export function demonShieldVoxels() {
  const D = DEMON;
  const c = ctx();
  const dark = (x, y, z, k = 0) => J(pick(D.plate, x, y, z, 91 + k), x, y, z, 92 + k, 0.07);
  const ZT = -27;
  const ZB = 33;
  const ZC = -3;
  const hwAt = (z) => {
    if (z < ZT || z > ZB) return 0;
    const u = (z - ZC) / (z < ZC ? ZC - ZT : ZB - ZC);
    const p = z < ZC ? 2.6 : 1.55;
    return 19 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), p)), 1 / p);
  };
  const inside = (x, z) => Math.abs(x + 0.5) <= hwAt(z);
  const edgeDist = (x, z) => {
    for (let d = 1; d <= 5; d++) if (!inside(x + d, z) || !inside(x - d, z) || !inside(x, z + d) || !inside(x, z - d)) return d;
    return 9;
  };
  for (let z = ZT; z <= ZB; z++)
    for (let x = -20; x <= 19; x++) {
      if (!inside(x, z)) continue;
      const ed = edgeDist(x, z);
      const rim = ed <= 2;
      const rim2 = ed <= 4 && !rim;
      const top = rim ? 4 : rim2 ? 3 : 2;
      for (let y = 0; y < top; y++) c.set(x, y, z, y === top - 1 ? (rim ? J(D.spikeTip, x, y, z, 93, 0.08) : dark(x, y, z, 1)) : shade(dark(x, y, z, 2), 0.7));
      if (!rim && !rim2) {
        const row = Math.floor((z + 40) / 4);
        const off = (row & 1) * 3;
        const plateEdge = (x + off + 40) % 6 === 0 || (z + 40) % 4 === 0;
        if (plateEdge) c.set(x, 2, z, shade(dark(x, 2, z, 3), 0.62));
        else if (hash3(x, z, 1, 94) < 0.12) c.set(x, 2, z, J(D.plateHi, x, 2, z, 95, 0.1));
      }
      if (Math.abs(x + 0.5) < 1.6 && !rim) c.set(x, 3, z, J(D.spike[0], x, 3, z, 96, 0.08));
    }
  const rng = new RNG(477);
  const bound = [];
  for (let z = ZT; z <= ZB; z++) for (let x = -20; x <= 19; x++) if (inside(x, z) && edgeDist(x, z) === 1) bound.push([x, z]);
  for (const [x, z] of bound) {
    const topness = Math.max(0, 1 - (z - ZT) / 26);
    if (rng.next() > 0.13 + topness * 0.12) continue;
    const nx = x + 0.5;
    const nz = z + 0.5 - ZC;
    const nl = Math.hypot(nx, nz) || 1;
    const len = 3 + Math.floor(rng.next() * 5) + Math.round(topness * 6);
    spike(c, x, 1.5, z, nx / nl, 0, nz / nl, len, 2.1, (xx, yy, zz, t) => (t > 0.7 ? D.edge : J(pick(D.spike, xx, yy, zz, 97), xx, yy, zz, 98, 0.08)), 0.5);
  }
  for (const s of [-1, 1]) spike(c, s * 11, 1.5, ZT + 2, s * 0.5, 0, -1, 15, 2.8, (x, y, z, t) => (t > 0.7 ? D.edge : dark(x, y, z, 4)), 0.5);
  spike(c, 0, 1.5, ZT + 1, 0, 0, -1, 17, 3, (x, y, z, t) => (t > 0.7 ? D.edge : dark(x, y, z, 4)), 0.5);

  const Y = 4;
  const glow = (x, z, hot) => {
    for (let y = 2; y <= 4; y++) if (c.has(x, y + 1, z) && !c.has(x, y + 2, z)) { c.set(x, y + 1, z, hot ? D.glowHi : D.glow, true); return; }
    c.set(x, Y, z, hot ? D.glowHi : D.glow, true);
  };
  for (const s of [-1, 1]) {
    strokePath([[s * 3, -3], [s * 8, -9], [s * 13, -11]], (a, b) => glow(a, b - 1, false), 3);
    strokePath([[s * 4, -3], [s * 8, -7], [s * 12, -9]], (a, b) => glow(a, b - 1, true), 1);
    strokePath([[s * 3, -8], [s * 8, -15], [s * 12, -18]], (a, b) => c.set(a, 4, b, shade(D.plateHi, 1.2)), 2);
  }
  for (let i = 0; i < 9; i++) {
    const x = -10 + i * 2.5;
    const up = i % 2 === 0;
    for (let k = 0; k < (up ? 5 : 4); k++) c.set(Math.round(x), 4, 12 + (up ? k : 5 - k + 2), shade(D.steelHi, 1 - k * 0.05));
  }
  strokePath([[-12, 11], [-6, 12], [0, 11], [6, 12], [12, 11]], (a, b) => glow(a, b, false), 2);
  strokePath([[-11, 20], [-5, 19], [0, 21], [5, 19], [11, 20]], (a, b) => glow(a, b, false), 2);
  strokePath([[0, 0], [0, 6]], (a, b) => glow(a, b, true), 2);
  for (let k = 0; k < 6; k++) {
    let x = Math.round(rng.range(-9, 8));
    let z = Math.round(rng.range(-20, 24));
    const len = Math.round(rng.range(8, 18));
    for (let i = 0; i < len; i++) {
      z += rng.chance(0.6) ? 1 : 0;
      x += rng.chance(0.55) ? (rng.chance(0.5) ? 1 : -1) : 0;
      if (inside(x, z) && edgeDist(x, z) > 3) glow(x, z, i % 4 === 0);
    }
  }
  void mix;
  const r = c.done();
  r.oy += 2;
  return r;
}

/* ================================================================ */
/* The knights' own arms, carved at twice the detail of the dropped   */
/* gear above. Same frames and grip points: coordinates are doubled   */
/* and the voxel is half the size, so they sit in the hand unchanged. */
/* ================================================================ */

/** A crystal spike of a few shrinking blocks (voxel coordinates). fn(x, y, z, t). */
export function blockSpike(c, x, y, z, dx, dy, dz, len, r0, fn, r1 = 0.6) {
  const l = Math.hypot(dx, dy, dz) || 1;
  const d = [dx / l, dy / l, dz / l];
  const n = Math.max(3, Math.min(6, Math.round(len / 4)));
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n;
    const r = Math.max(0.5, Math.round((r0 + (r1 - r0) * (k / (n - 1))) * 2) / 2);
    const o = [x + d[0] * len * t, y + d[1] * len * t, z + d[2] * len * t];
    const h = d.map((v) => r + (Math.abs(v) * len) / (2 * n));
    for (let iz = Math.round(o[2] - h[2]); iz < Math.round(o[2] + h[2]); iz++)
      for (let iy = Math.round(o[1] - h[1]); iy < Math.round(o[1] + h[1]); iy++)
        for (let ix = Math.round(o[0] - h[0]); ix < Math.round(o[0] + h[0]); ix++) c.set(ix, iy, iz, fn(ix, iy, iz, t));
  }
}

/** A dense painter over a fixed box of voxel coordinates, for models too big for the sparse one. */
export function dense(x0, x1, y0, y1, z0, z1) {
  const M = new VoxelModel(x1 - x0 + 1, y1 - y0 + 1, z1 - z0 + 1);
  const f = Math.floor;
  return {
    M,
    set(x, y, z, col, glow = false) {
      if (col === null || col === undefined) return;
      M.set(f(x) - x0, f(y) - y0, f(z) - z0, col, glow);
    },
    has: (x, y, z) => M.has(f(x) - x0, f(y) - y0, f(z) - z0),
    clear: (x, y, z) => M.clear(f(x) - x0, f(y) - y0, f(z) - z0),
    done: () => ({ M, ox: -x0, oy: -y0, oz: -z0, size: SIZE / 2 }),
  };
}

const maskOf = (pts, w = 2) => {
  const m = new Set();
  strokePath(pts, (a, b) => m.add(a + 512 * b), w);
  return m;
};
const KNIGHT_RUNES = [
  maskOf([[-8, -16], [-8, -6], [-1, -6], [-1, -13], [6, -13], [6, -1], [-6, -1], [-6, 8], [2, 8], [2, 15], [8, 15]]),
  maskOf([[6, -17], [6, -10], [-1, -10], [-1, -4], [6, -4], [6, 4], [-8, 4], [-8, -4]]),
  maskOf([[-8, 15], [-8, 7], [-2, 7], [-2, 12], [5, 12], [5, 2], [-4, 2], [-4, -6], [7, -6], [7, -15], [-3, -15]]),
  maskOf([[-13, -15], [-13, -5], [-5, -5], [-5, -13], [4, -13], [4, 1], [-9, 1], [-9, 11], [1, 11], [1, 6], [11, 6], [11, 14]]),
];
KNIGHT_RUNES[1] = new Set([...KNIGHT_RUNES[1], ...maskOf([[-7, 10], [4, 10], [4, 15]])]);

export function holyKnightHammerVoxels() {
  const H = HOLY;
  const c = dense(-60, 59, -30, 29, -50, 180);
  const gold = (x, y, z, s = 0) => (((x + y + z) & 3) === 0 ? J(H.goldHi, x, y, z, 60 + s, 0.03) : J(H.gold, x, y, z, 61 + s, 0.04));
  const goldLo = (x, y, z, s = 0) => J(H.goldLo, x, y, z, 62 + s, 0.05);
  const stone = (x, y, z, tone = 1) => shade(J(pick(H.stone, x >> 2, y >> 2, z >> 2, 41), x, y, z, 42, 0.07), tone);
  const deep = (x, y, z) => J(hash3(x >> 1, y >> 1, z >> 1, 43) < 0.35 ? H.stone[3] : H.stoneLo, x, y, z, 44, 0.08);

  // Haft: banded bronze, ringed like stacked discs.
  for (let z = -36; z <= 132; z++)
    for (let y = -6; y < 6; y++)
      for (let x = -6; x < 6; x++) {
        if (Math.hypot(x + 0.5, y + 0.5) > 5.4) continue;
        const ring = (z + 400) % 5;
        let col = ring === 0 ? H.haftLo : ring === 2 || ring === 3 ? H.haftHi : H.haft;
        if (ring !== 0 && x + y > 3) col = mix(col, 0xc9a877, 0.45);
        if (x + y < -5) col = shade(col, 0.8);
        c.set(x, y, z, J(col, x, y, z, 31, 0.06));
      }
  for (const [z0, z1, r] of [[-31, -28, 6.6], [72, 75, 6.8], [104, 107, 6.8], [18, 20, 6.4]]) rod(c, z0, z1, r, (x, y, z) => (z === z0 || z === z1 ? goldLo(x, y, z, 1) : gold(x, y, z, 1)));
  ball(c, 0, 0, -40, 8.6, (x, y, z, d) => (d > 0.74 ? goldLo(x, y, z) : gold(x, y, z, 2)));
  rod(c, 49, 64, 7.4, (x, y, z) => (z < 51 || z > 62 ? goldLo(x, y, z, 3) : gold(x, y, z, 4)));
  for (const y of [6, -7]) {
    for (let z = 51; z <= 62; z++) for (const x of [-1, 0]) c.set(x, y, z, z === 58 || z === 59 ? H.glowCore : H.glowHi, true);
    for (const x of [-4, -3, -2, 1, 2, 3]) for (const z of [58, 59]) c.set(x, y, z, H.glow, true);
  }
  rod(c, 112, 122, 9.4, (x, y, z) => (z === 112 || z === 122 ? goldLo(x, y, z, 13) : gold(x, y, z, 14)));

  // Head: two stone lobes either side of a gold-banded heart, striking faces stepped in.
  const ZC = 148;
  const inHead = (x, y, z) => {
    const ax = Math.abs(x + 0.5);
    const ay = Math.abs(y + 0.5);
    const az = Math.abs(z + 0.5 - ZC);
    const band = ax >= 15 && ax < 20;
    const hy = ax < 15 ? 23 : band ? 26 : ax < 51 ? 24 : 22;
    const hz = ax < 15 ? 25 : band ? 28 : ax < 51 ? 26 : 24;
    if (ax > 56 || ay > hy || az > hz) return 0;
    if (ay > hy - 2 && az > hz - 2) return 0;
    if (ax > 54 && (ay > hy - 2 || az > hz - 2)) return 0;
    return band ? 2 : 1;
  };
  for (let z = ZC - 28; z < ZC + 28; z++)
    for (let y = -26; y < 26; y++)
      for (let x = -56; x < 56; x++) {
        const k = inHead(x, y, z);
        if (!k) continue;
        const ax = Math.abs(x + 0.5);
        c.set(x, y, z, k === 2 ? (ax < 16 || ax > 19 ? goldLo(x, y, z, 5) : gold(x, y, z, 5)) : stone(x, y, z, ax < 15 ? 0.9 : 1));
      }
  const paint = [];
  for (let z = ZC - 28; z < ZC + 28; z++)
    for (let y = -26; y < 26; y++)
      for (let x = -56; x < 56; x++) {
        if (!inHead(x, y, z)) continue;
        const ax = Math.abs(x + 0.5);
        const sx = x < 0 ? -1 : 1;
        const dz = z + 0.5 - ZC;
        const dy = y + 0.5;
        // A panel on a lobe, or the heart between the bands: [u, v, halfU, halfV, kind, rune].
        const panel = (out, u, v, hu, hv, rune) => {
          if (Math.abs(u) > hu || Math.abs(v) > hv) return;
          if (Math.abs(u) > hu - 2 || Math.abs(v) > hv - 2) paint.push([x + out[0], y + out[1], z + out[2], gold(x, y, z, 7), false]);
          else if (rune.has(Math.floor(u) + 512 * Math.floor(v))) paint.push([x, y, z, (x + y + z) & 1 ? H.glowHi : H.glowMid, true]);
          else paint.push([x, y, z, deep(x, y, z), false]);
        };
        const cross = (u, v, len, arm, at) => {
          const dv = Math.abs(u) <= 2 && Math.abs(v) <= len ? 0 : Math.max(Math.abs(u) - 2, Math.abs(v) - len);
          const dh = Math.abs(v - at) <= 2 && Math.abs(u) <= arm ? 0 : Math.max(Math.abs(v - at) - 2, Math.abs(u) - arm);
          const d = Math.min(dv, dh);
          if (d <= 0) paint.push([x, y, z, (Math.abs(u) < 1 && Math.abs(v) <= len) || (Math.abs(v - at) < 1 && Math.abs(u) <= arm) ? H.glowCore : H.glowHi, true]);
          else if (d <= 1) paint.push([x, y, z, H.glow, true]);
          else if (d <= 2) paint.push([x, y, z, H.halo, true]);
          else paint.push([x, y, z, deep(x, y, z), false]);
        };
        for (const sy of [1, -1]) {
          if (inHead(x, y + sy, z)) continue;
          if (ax < 15) cross(x + 0.5, dz, 19, 10, 5);
          else if (ax >= 20 && ax < 51) panel([0, sy, 0], (ax - 35.5) * sx, dz, 13.5, 21, KNIGHT_RUNES[(sx > 0 ? 0 : 2) ^ (sy > 0 ? 0 : 2)]);
        }
        if (!inHead(x, y, z + 1)) {
          if (ax < 15) cross(x + 0.5, dy, 16, 9, 0);
          else if (ax >= 20 && ax < 51) panel([0, 0, 1], (ax - 35.5) * sx, dy, 13.5, 19, KNIGHT_RUNES[1]);
        }
        if (!inHead(x, y, z - 1) && ax >= 20 && ax < 51 && Math.hypot(x + 0.5, dy) > 11) panel([0, 0, -1], (ax - 35.5) * sx, dy, 13.5, 19, new Set());
        if (!inHead(x + sx, y, z) && ax > 51) panel([sx, 0, 0], dy * sx, dz, 18, 20, KNIGHT_RUNES[3]);
      }
  for (const [x, y, z, col, glow] of paint) c.set(x, y, z, col, glow);
  return c.done();
}
