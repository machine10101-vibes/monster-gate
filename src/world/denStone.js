import { RNG, VoxelModel, clamp, hash3, mix, shade } from '../engine/voxel.js';
import { vnoise } from '../data/denPlans.js';
import { greedyGeometry } from '../entities/greedyMesh.js';
import { lathe } from '../entities/giantForm.js';
import { J, blob, bundle } from './models.js';

/**
 * Voxel stonework the dens share: bedded rock, crystal prisms, shoulders of rock that stand out of a wall, roots that
 * trail over its edge, and solids drawn along a curve (horns, ribs, arches). Each den hands in its own colours. Every
 * model is shaped by its seed alone, so it is the same on every screen.
 */

/** Rock in beds: a darker seam every few courses, paler where it catches the light. `t` is 0 in shade, 1 in the light. */
export const beddedRock = ({ lo, hi, seam = 0.72, grain = 0.09 }) => (x, y, z, seed, t = 0.5) => {
  const bed = Math.floor((y + vnoise(x * 0.12, z * 0.12, seed) * 4) / 4);
  const band = hash3(bed, 3, 5, seed);
  let c = mix(lo, hi, clamp(band * 0.55 + t * 0.35, 0, 1));
  if ((y + Math.floor(vnoise(x * 0.12, z * 0.12, seed) * 4)) % 4 === 0) c = shade(c, seam);
  return J(c, x, y, z, seed, grain);
};

/** Where a thin glowing vein runs through a stone. */
export const veined = (x, y, z, seed, wide = 0.035) => Math.abs(vnoise((x + z * 0.7) * 0.16, y * 0.13, seed + 40) - 0.5) < wide;

/** A ball of voxels, for bones and roots drawn joint by joint. */
export function ball(M, cx, cy, cz, r, col, glow = false) {
  const R = Math.ceil(r);
  for (let dz = -R; dz <= R; dz++) for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    if (dx * dx + dy * dy + dz * dz > r * r) continue;
    const x = Math.floor(cx + dx);
    const y = Math.floor(cy + dy);
    const z = Math.floor(cz + dz);
    M.set(x, y, z, typeof col === 'function' ? col(x, y, z) : col, glow);
  }
}

/**
 * A cluster of crystal: leaning six-sided prisms, each face its own shade, dark at the root and near white at the
 * point. `P` is { lo, mid, hi, tip }; `rock` colours the stone it grew from.
 */
export function prismCluster(seed, P, rock, { n = 6, tall = 27, size = 30, wide = 1 } = {}) {
  const M = new VoxelModel(size, tall + 6, size);
  const rng = new RNG(seed * 131 + 7);
  const c0 = size / 2;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + rng.range(-0.4, 0.4);
    const main = k === 0;
    const out = (main ? 0.8 : rng.range(2.8, 6)) * wide;
    const h = main ? tall : tall * rng.range(0.34, 0.72);
    const r = (main ? rng.range(2.8, 3.5) : rng.range(1.5, 2.45)) * wide;
    const lean = main ? 0.06 : rng.range(0.22, 0.5);
    const spin = rng.range(0, Math.PI);
    prism(M, c0 + Math.cos(a) * out, 2, c0 + Math.sin(a) * out, { h, r, dx: Math.cos(a) * lean, dz: Math.sin(a) * lean, spin }, P, seed + k);
  }
  // The rock it grew from.
  blob(M, c0, 0, c0, 10 * wide, 3.4, 10 * wide, (x, y, z) => rock(x, y, z, seed, 0.4), seed, 0.35);
  return bundle([[M, 0.109, c0, 1, c0]]);
}

/** One six-sided prism standing at (bx, y0, bz), `h` tall and `r` across its half, leaning (dx, dz) a course. */
export function prism(M, bx, y0, bz, { h, r, dx: lx = 0, dz: lz = 0, spin = 0, cut = 0.68 }, P, seed) {
  for (let y = 0; y < h; y++) {
    const t = y / h;
    const cx = bx + lx * y;
    const cz = bz + lz * y;
    // Straight sides, then a cut point over the last third.
    const rr = t < cut ? r * (1 - t * 0.12) : r * 0.92 * (1 - (t - cut) / (1 - cut));
    for (let z = Math.floor(cz - r - 1); z <= cz + r + 1; z++) {
      for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        const dx = x + 0.5 - cx;
        const dz = z + 0.5 - cz;
        const ang = Math.atan2(dz, dx) + spin;
        const face = Math.floor(((ang + Math.PI * 4) / (Math.PI / 3)) % 6);
        const mid = (face + 0.5) * (Math.PI / 3);
        const d = Math.hypot(dx, dz) * Math.cos(((ang + Math.PI * 4) % (Math.PI * 2)) - mid);
        if (d > Math.max(0.55, rr)) continue;
        const lit = [1, 0.62, 0.4, 0.5, 0.78, 0.9][face];
        let col = t < 0.45 ? mix(P.lo, P.mid, t / 0.45) : t < 0.85 ? mix(P.mid, P.hi, (t - 0.45) / 0.4) : mix(P.hi, P.tip, (t - 0.85) / 0.15);
        col = shade(col, lit * (0.86 + hash3(x >> 1, y >> 2, z >> 1, seed) * 0.2));
        M.set(x, y + y0, z, col, P.dull !== true);
      }
    }
  }
}

/**
 * A shoulder of bedded rock that stands out of a cave wall, some of it split by a glowing vein. Its back is to -z.
 * `P` is { rock, glow, glowHi, cover, veins }: `cover` what lies on its ledges, `veins` false for plain stone.
 */
export function outcrop(seed, P) {
  const Wd = 26;
  const H = 34;
  const T = 13;
  const M = new VoxelModel(Wd, H, T);
  const tall = 18 + hash3(seed, 1, 2, 3) * 15;
  const vein = P.veins !== false && seed % 3 !== 1;
  for (let y = 0; y < tall; y++) {
    const t = y / tall;
    const bed = Math.floor((y + (seed % 4)) / (3 + (seed % 3)));
    const wide = (12 - hash3(bed, 2, 2, seed) * 2.2) * (1 - t ** 2.2 * 0.7) * (0.92 + vnoise(y * 0.2, 4, seed) * 0.16);
    const deep = (11 - hash3(bed, 3, 2, seed) * 4) * (1 - t * 0.6);
    const lean = (hash3(bed, 4, 2, seed) - 0.5) * 3;
    for (let z = 0; z < T; z++) for (let x = 0; x < Wd; x++) {
      const dx = (x + 0.5 - Wd / 2 - lean) / wide;
      const dz = (z + 0.5) / deep;
      const d = Math.abs(dx) ** 2.6 + dz ** 2.2;
      if (d > 1 + (hash3(x >> 1, y, z >> 1, seed) - 0.5) * 0.22) continue;
      if (d < 0.42 && y < tall - 5) continue;
      const lit = vein && d > 0.7 && t < 0.8 && veined(x, y, z, seed);
      if (lit) {
        M.set(x, y, z, hash3(x, y, z, seed) > 0.7 ? P.glowHi : P.glow, true);
        continue;
      }
      const top = y > tall - 2 || (y % 4 === 3 && d > 0.8);
      const moss = P.cover !== undefined && top && hash3(x >> 1, z >> 1, y, seed + 5) > 0.55;
      M.set(x, y, z, moss ? J(P.cover, x, y, z, seed, 0.12) : P.rock(x, y, z, seed, 0.3 + t * 0.4));
    }
  }
  return bundle([[M, 0.17, Wd / 2, 0.5, 3]]);
}

/**
 * Roots come down through a cave's roof and trail over the wall's edge, a few buds alight on them. Hangs from y 0,
 * back to -z. `P` is { from, to, bud, budHi, tip }.
 */
export function rootFall(seed, P) {
  const Wd = 22;
  const H = 46;
  const M = new VoxelModel(Wd, H, 7);
  const rng = new RNG(seed * 29 + 3);
  for (let k = 0; k < 8; k++) {
    let x = rng.range(2, Wd - 2);
    let z = 1;
    const len = rng.range(14, H - 4);
    const thick = rng.chance(0.3);
    for (let y = 0; y < len; y++) {
      if (rng.chance(0.3)) x += rng.chance(0.5) ? 1 : -1;
      if (rng.chance(0.08)) z = clamp(z + (rng.chance(0.5) ? 1 : -1), 0, 4);
      const t = y / len;
      const c = J(mix(P.from, P.to, t), Math.floor(x), y, k, seed, 0.1);
      M.set(x, H - 1 - y, z, c);
      if (thick && t < 0.7) {
        M.set(x + 1, H - 1 - y, z, shade(c, 0.85));
        M.set(x, H - 1 - y, z + 1, shade(c, 1.1));
      }
      if (y > 6 && rng.chance(0.045)) {
        M.set(x, H - 1 - y, z + 1, P.bud, P.dull !== true);
        M.set(x, H - 2 - y, z + 1, P.budHi, P.dull !== true);
      }
    }
    M.set(x, Math.max(0, H - 1 - Math.floor(len)), z, P.tip, P.dull !== true);
  }
  return bundle([[M, 0.085, Wd / 2, H - 1, 1]]);
}

/**
 * A solid drawn along a curve. `at(t)` gives the middle of it in voxels for t 0..1, `radius(t)` how thick it is, and
 * `paint(p)` its colour: a number, [number, glow] or null, for p = { x, y, z, t, d, r, dx, dy, dz } where d is how far
 * the voxel lies from the curve and dx, dy, dz which way. Each voxel belongs to the nearest point of the curve, so
 * rings and bands stay sharp round a bend.
 */
export function curveSolid(M, at, radius, paint, N = 150) {
  const line = Array.from({ length: N + 1 }, (_, k) => at(k / N));
  const near = new Float32Array(M.sx * M.sy * M.sz).fill(1e9);
  const owner = new Uint16Array(near.length);
  for (let k = 0; k <= N; k++) {
    const [x, y, z] = line[k];
    const R = radius(k / N) * 1.25 + 1;
    const x1 = Math.min(M.sx - 1, Math.ceil(x + R));
    const y1 = Math.min(M.sy - 1, Math.ceil(y + R));
    const z1 = Math.min(M.sz - 1, Math.ceil(z + R));
    for (let pz = Math.max(0, Math.floor(z - R)); pz <= z1; pz++) for (let py = Math.max(0, Math.floor(y - R)); py <= y1; py++) for (let px = Math.max(0, Math.floor(x - R)); px <= x1; px++) {
      const d2 = (px + 0.5 - x) ** 2 + (py + 0.5 - y) ** 2 + (pz + 0.5 - z) ** 2;
      const i = px + M.sx * (py + M.sy * pz);
      if (d2 >= near[i]) continue;
      near[i] = d2;
      owner[i] = k;
    }
  }
  for (let i = 0; i < near.length; i++) {
    if (near[i] > 1e8) continue;
    const t = owner[i] / N;
    const r = radius(t);
    const d = Math.sqrt(near[i]);
    if (d > r * 1.25) continue;
    const x = i % M.sx;
    const y = Math.floor(i / M.sx) % M.sy;
    const z = Math.floor(i / (M.sx * M.sy));
    const [lx, ly, lz] = line[owner[i]];
    const c = paint({ x, y, z, t, d, r, dx: x + 0.5 - lx, dy: y + 0.5 - ly, dz: z + 0.5 - lz });
    if (c === null || c === undefined) continue;
    if (Array.isArray(c)) M.set(x, y, z, c[0], c[1]);
    else M.set(x, y, z, c);
  }
}

/**
 * The ribs and spine of a great beast, half sunk in a cave floor, lying along x with its neck toward +x. `P` is
 * { lo, hi, worn, drift, sprout }: its bone, the grit drifted over it and what has grown up through it ([from, to] or none).
 */
export function ribCage(seed, P) {
  const L = 74;
  const H = 34;
  const T = 50;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  const bone = (x, y, z, t = 0.6) => {
    const worn = hash3(x >> 1, y >> 1, z >> 1, seed);
    if (worn > 0.95) return P.worn;
    return J(mix(P.lo, P.hi, clamp(t * 0.75 + worn * 0.3, 0, 1)), x, y, z, seed, 0.06);
  };
  // The spine, knuckled, rising from the hips to the shoulders.
  for (let x = 2; x < L - 2; x++) {
    const y = 3 + Math.sin((x / L) * 2.6) * 3;
    const knuckle = x % 6 < 3;
    const r = knuckle ? 2.9 : 1.8;
    ball(M, x, y, zc, r, bone);
    if (x % 6 === 1) for (let k = 0; k < 5; k++) M.set(x + (k >> 1), y + 2 + k, zc, bone(x, y + k, zc, 0.8));
  }
  // The ribs: long curves out and up, then in again; the short ones at either end, a few snapped off.
  for (let r = 0; r < 8; r++) {
    const x0 = 8 + r * 7.6;
    const size = Math.sin(((r + 1.2) / 9.2) * Math.PI);
    for (const s of [-1, 1]) {
      const snapped = hash3(r, s + 2, 4, seed) > 0.8 ? 0.45 + hash3(r, s, 5, seed) * 0.2 : 1;
      for (let k = 0; k <= 90 * snapped; k++) {
        const t = k / 90;
        const a = t * 2.35;
        const z = zc + s * Math.sin(a) * 20 * (0.55 + size * 0.45);
        const y = 4 + (1 - Math.cos(a)) * 0.5 * 27 * (0.5 + size * 0.55);
        const x = x0 + t * 5;
        const th = 1.55 * (1 - t * 0.6);
        ball(M, x, y, z, th, (a1, b1, c1) => bone(a1, b1, c1, 0.35 + t * 0.6));
      }
    }
  }
  // Drifted grit over the lowest bones, and a little crystal grown up through them.
  for (let k = 0; k < 9; k++) blob(M, 8 + k * 7, 0, zc + (hash3(k, 1, 2, seed) - 0.5) * 20, 6, 2.4, 5, (x, y, z) => P.drift(x, y, z, seed + k, 0.3), seed + k, 0.8);
  for (let k = 0; k < (P.sprout ? 5 : 0); k++) {
    const x = 14 + k * 11;
    const z = zc + (hash3(k, 3, 2, seed) - 0.5) * 18;
    const h = 4 + hash3(k, 4, 2, seed) * 7;
    for (let y = 0; y < h; y++) for (let d = 0; d < (y < h * 0.6 ? 2 : 1); d++) M.set(x + d, y + 1, z, mix(P.sprout[0], P.sprout[1], y / h), true);
  }
  return bundle([[M, 0.14, L / 2, 1.5, zc]]);
}

/** A bowl for carveForm: `prof` lists [height over `c`, radius] from its foot to its rim, `wall` how thick it is, open at the top. */
export function cup(tag, [x, y, z], prof, wall) {
  const bell = lathe(tag, [x, -y, z], prof, 'y', { wall });
  return { tag, hard: true, d: (a, b, c) => bell.d(a, -b, c) };
}

/** A form carved with src/entities/giantForm.js as a prop's parts, `size` metres to its unit. Paint it in flat tones: it is meshed greedily. */
export function cast(form, size) {
  const g = greedyGeometry(form.M, size / form.res, form.ox, form.oy, form.oz, 1, true);
  return ['solid', 'glow'].filter((kind) => g[kind]).map((kind) => ({ geo: g[kind], kind }));
}

/** A voxel model painted in flat tones as a prop's parts, meshed greedily; (ox, oy, oz) in voxels is where it stands. */
export const castVoxels = (M, size, ox, oy, oz) => cast({ M, res: 1, ox, oy, oz }, size);

/**
 * The same for a model whose every voxel is tinted a hair apart: neighbours of nearly one tone (within `near` in every
 * channel) are given one, `clump` voxels at a time, so its faces can be joined. It looks the same and draws far fewer triangles.
 */
export function castCalm(M, size, ox, oy, oz, { near = 30, clump = 3 } = {}) {
  const { sx, sy, sz, data } = M;
  const rgb = (v) => [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  const alike = (a, b, by) => Math.abs(a[0] - b[0]) < by && Math.abs(a[1] - b[1]) < by && Math.abs(a[2] - b[2]) < by;
  const tones = [];
  const held = new Map();
  for (let z = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) {
    const i = x + sx * (y + sy * z);
    const v = data[i];
    if (!v) continue;
    const k = Math.floor(x / clump) + 64 * (Math.floor(y / clump) + 64 * Math.floor(z / clump));
    if (!held.has(k)) held.set(k, []);
    const here = held.get(k);
    const c = rgb(v);
    let tone = here.find((t) => alike(t, c, near));
    if (!tone) {
      tone = tones.find((t) => alike(t, c, near * 0.4));
      if (!tone) tones.push(tone = c);
      here.push(tone);
    }
    data[i] = (v & ~0xffffff) | (tone[0] << 16) | (tone[1] << 8) | tone[2];
  }
  return castVoxels(M, size, ox, oy, oz);
}
