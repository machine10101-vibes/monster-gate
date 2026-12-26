import { clamp } from './dice.js';
import { SHEET_PX, SHEET_SPAN, cells, dice, noise } from './slate.js';
import { paint } from './groundPaint.js';
import { paintSkin } from './skinPaint.js';

/**
 * Everything the game paints for itself at start-up: the ground sheets, the grain of built things, the clouds and the water's
 * fine detail.
 * Each is worked out from fixed seeds, so every player's comes out the same. Free of three, so that it can run in a
 * worker beside the loading (paintShop.js).
 */

const N = SHEET_PX;
const wrap = (v, n) => ((v % n) + n) % n;

/**
 * The sky's heaped clouds, as one plan of N by N cells that repeats: red is how high the cloud stands in a cell, green
 * how high its underside is there, blue how many cells off the nearest cloud lies (so that a ray can stride over the
 * open sky), all in cells. Alpha is a separate sheet of high, thin streaks.
 */
function clouds() {
  const hi = new Float32Array(N * N);
  const lo = new Float32Array(N * N).fill(99);
  const rnd = dice(0x5c1d);
  /** One round puff, flat where it meets the cloud's floor. */
  const puff = (x, z, y, r, squash) => {
    const R = Math.ceil(r);
    for (let j = -R; j <= R; j++) {
      for (let i = -R; i <= R; i++) {
        const cx = Math.floor(x) + i;
        const cz = Math.floor(z) + j;
        const d = ((cx + 0.5 - x) ** 2 + (cz + 0.5 - z) ** 2) / (r * r);
        if (d >= 1) continue;
        const h = Math.sqrt(1 - d) * r * squash;
        const k = wrap(cz, N) * N + wrap(cx, N);
        hi[k] = Math.max(hi[k], Math.round(y + h));
        lo[k] = Math.min(lo[k], Math.max(0, Math.round(y - h * 0.55)));
      }
    }
  };
  // Banks of cloud spread over the plan by a jittered lattice, so there is always some of everything overhead.
  const L = 6;
  for (let q = 0; q < L * L; q++) {
    const size = rnd();
    if (size < 0.16) continue;
    const bx = ((q % L) + 0.2 + rnd() * 0.6) * (N / L);
    const bz = (Math.floor(q / L) + 0.2 + rnd() * 0.6) * (N / L);
    const long = 7 + size * size * 24;
    const turn = rnd() * 0.9 - 0.45;
    const count = Math.round(5 + size * 17);
    for (let i = 0; i < count; i++) {
      const u = (rnd() + rnd() - 1) * long;
      const v = (rnd() + rnd() - 1) * long * 0.42;
      // Tall in the middle of the bank and ragged at its ends.
      const mid = 1 - Math.min(1, Math.hypot(u / long, v / (long * 0.42)));
      const r = 2.2 + mid * (2.5 + size * 5.5) * (0.6 + rnd() * 0.7);
      puff(bx + u * Math.cos(turn) - v * Math.sin(turn), bz + u * Math.sin(turn) + v * Math.cos(turn), r * 0.42 + mid * rnd() * 3 * size, r, 0.8);
    }
  }
  // How far off the nearest cloud is, counted square by square, over the wrapped edges.
  const far = new Uint8Array(N * N).fill(255);
  for (let i = 0; i < N * N; i++) if (hi[i] > 0) far[i] = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let z = 0; z < N; z++) {
      for (let x = 0; x < N; x++) {
        const k = z * N + x;
        const up = wrap(z - 1, N) * N;
        far[k] = Math.min(far[k], 1 + Math.min(far[z * N + wrap(x - 1, N)], far[up + x], far[up + wrap(x - 1, N)], far[up + wrap(x + 1, N)], 254));
      }
    }
    for (let z = N - 1; z >= 0; z--) {
      for (let x = N - 1; x >= 0; x--) {
        const k = z * N + x;
        const dn = wrap(z + 1, N) * N;
        far[k] = Math.min(far[k], 1 + Math.min(far[z * N + wrap(x + 1, N)], far[dn + x], far[dn + wrap(x + 1, N)], far[dn + wrap(x - 1, N)], 254));
      }
    }
  }
  const bend = noise(3, 61);
  const broad = noise(3, 67);
  const long = [noise(4, 71, 20), noise(9, 73, 44), noise(16, 79, 90)];
  const out = new Uint8Array(N * N * 4);
  for (let z = 0; z < N; z++) {
    for (let x = 0; x < N; x++) {
      const k = z * N + x;
      const u = (x / N) * SHEET_SPAN;
      const v = (z / N) * SHEET_SPAN + bend(u, (z / N) * SHEET_SPAN) * 1.3;
      const s = long[0].fine(u, v) * 0.5 + long[1].fine(u, v) * 0.32 + long[2].fine(u, v) * 0.18;
      out[k * 4] = hi[k];
      out[k * 4 + 1] = hi[k] > 0 ? Math.min(lo[k], hi[k] - 1) : 0;
      out[k * 4 + 2] = far[k];
      out[k * 4 + 3] = Math.round(clamp((s - 0.46) * 3, 0, 1) * clamp((broad(u, v) - 0.42) * 3.2, 0, 1) * 255);
    }
  }
  return out;
}

/**
 * The water's fine detail, one sheet that repeats: red and green are how the wavelets lean along x and z, blue is
 * foam (a lace of bubbles: the lower the mark it is cut at, the more of it closes up), alpha the net of light that
 * the wavelets throw on a shallow bed.
 */
function water() {
  const h = new Float32Array(N * N);
  const rnd = dice(0x3a7e);
  // Crests running mostly one way, each a whole number of waves across the sheet so that it repeats.
  for (let w = 0; w < 26; w++) {
    const k = 3 + Math.floor(rnd() * rnd() * 26);
    const a = 0.45 + (rnd() + rnd() - 1) * 1.25;
    const kx = Math.round(Math.cos(a) * k);
    const kz = Math.round(Math.sin(a) * k);
    if (!kx && !kz) continue;
    const ph = rnd() * 6.283;
    const amp = 1 / Math.hypot(kx, kz) ** 1.05;
    const ux = (kx * 6.28318) / N;
    const uz = (kz * 6.28318) / N;
    for (let z = 0, i = 0; z < N; z++) {
      for (let x = 0; x < N; x++, i++) {
        const s = Math.sin(x * ux + z * uz + ph);
        // Peaked crests over wide troughs.
        h[i] += amp * (s > 0 ? s * s * 1.5 : s * 0.5);
      }
    }
  }
  const big = cells(9, 311, { jit: 0.92 });
  const mid = cells(19, 313, { jit: 0.9 });
  const small = cells(44, 317, { jit: 0.85 });
  const net = cells(8, 331, { jit: 0.95 });
  const net2 = cells(14, 337, { jit: 0.95 });
  const wx = noise(6, 341);
  const wz = noise(6, 343);
  const thick = noise(5, 347);
  const out = new Uint8Array(N * N * 4);
  const M = SHEET_SPAN / N;
  for (let z = 0; z < N; z++) {
    for (let x = 0; x < N; x++) {
      const i = z * N + x;
      const dx = h[z * N + wrap(x + 1, N)] - h[z * N + wrap(x - 1, N)];
      const dz = h[wrap(z + 1, N) * N + x] - h[wrap(z - 1, N) * N + x];
      const u = (x + 0.5) * M;
      const v = (z + 0.5) * M;
      const bu = u + (wx(u, v) - 0.5) * 0.7;
      const bv = v + (wz(u, v) - 0.5) * 0.7;
      const t = thick(u, v);
      const lace = Math.max(
        1 - big(bu, bv).d / (0.16 + t * 0.2),
        (1 - mid(bu, bv).d / 0.17) * (0.62 + t * 0.2),
        (1 - small(u, v).d / 0.1) * 0.55,
        0.08
      );
      const line = Math.max(1 - net(bu, bv).d / 0.3, 0);
      const fine = Math.max(1 - net2(bv, bu).d / 0.2, 0);
      out[i * 4] = clamp(Math.round(128 + dx * 380), 0, 255);
      out[i * 4 + 1] = clamp(Math.round(128 + dz * 380), 0, 255);
      out[i * 4 + 2] = Math.round(clamp(lace, 0, 1) * 255);
      out[i * 4 + 3] = Math.round(clamp(line ** 3 + fine ** 3 * 0.45, 0, 1) * 255);
    }
  }
  return out;
}

const BAKES = { clouds, water, sheet: ({ name, ...how }) => paint(name).bytes(how), skin: ({ id }) => paintSkin(id) };

/** Do one job: `{ kind, ... }`. Returns its bytes, N by N by four. */
export const bake = ({ kind, ...how }) => BAKES[kind](how);
