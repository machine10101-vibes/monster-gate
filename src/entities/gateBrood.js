import * as THREE from 'three';
import { hash3, jitter, shade, mix, clamp } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { sculptKit, lit } from './sculptKit.js';

/**
 * The brood that spills out of the Gate onto the meadow: the Gate Slime, the
 * Void Slime, the Thorn Boar and the Gate Wraith. They are the first monsters a
 * hunter meets, sculpted here on a fine grid to stand beside the later ones.
 *
 * Each is painted in the units its animation was written for (the old voxel
 * size), so monsters.js poses them exactly as before: the slimes and the wraith
 * are one `body`, the boar is `body`, `head`, four `legs` and a `tail`.
 *
 * A model is carved once and every spawn is a clone that shares its geometry
 * and owns its material, so a pack of slimes costs one sculpt.
 */
const J = (c, x, y, z, s = 0, a = 0.035) => jitter(c, a, hash3(x, y, z, s));
const unit = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const frac = (v) => v - Math.floor(v);
/** A sawtooth 0 -> 1 -> 0 over each whole number: the teeth of a torn hem or a jagged grin. */
const tri = (v) => Math.abs(frac(v) - 0.5) * 2;

function frontZ(M, x, y) {
  for (let z = M.sz - 1; z >= 0; z--) if (M.has(x, y, z)) return z;
  return -1;
}
function backZ(M, x, y) {
  for (let z = 0; z < M.sz; z++) if (M.has(x, y, z)) return z;
  return -1;
}
function topY(M, x, z) {
  for (let y = M.sy - 1; y >= 0; y--) if (M.has(x, y, z)) return y;
  return -1;
}

/**
 * Paint onto the front (+z) face of a model, or its back with `face` -1: `paint(u, v)` is asked for every
 * column of the ellipse at (cx, cy) units, u and v running -1..1, and what it returns is laid on the
 * surface, `proud` voxels thick.
 */
function decal(kit, M, cx, cy, rx, ry, paint, proud = 0, face = 1) {
  const { K, put } = kit;
  for (let y = Math.floor((cy - ry) * K); y <= Math.ceil((cy + ry) * K); y++)
    for (let x = Math.floor((cx - rx) * K); x <= Math.ceil((cx + rx) * K); x++) {
      const c = paint(((x + 0.5) / K - cx) / rx, ((y + 0.5) / K - cy) / ry, x, y);
      if (c == null) continue;
      const fz = face > 0 ? frontZ(M, x, y) : backZ(M, x, y);
      if (fz < 0) continue;
      for (let d = 0; d <= proud; d++) put(M, x, y, fz + d * face, c);
    }
}

/** A leaf from `base` to `tip` (units): arched by `lift`, widest in the middle, its edges curled up. */
function leaf(kit, M, base, tip, lift, width, colour) {
  const { K, put } = kit;
  const d = [tip[0] - base[0], tip[1] - base[1], tip[2] - base[2]];
  const flat = Math.hypot(d[0], d[2]) || 1;
  const side = [-d[2] / flat, d[0] / flat];
  const n = Math.ceil(Math.hypot(d[0], d[1], d[2]) * K * 2);
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const w = width * Math.sin(Math.PI * Math.min(1, 0.06 + s * 0.94)) ** 0.7;
    const m = Math.max(1, Math.ceil(w * K * 2));
    for (let j = -m; j <= m; j++) {
      const u = j / m;
      const x = Math.floor((base[0] + d[0] * s + side[0] * u * w) * K);
      const y = Math.floor((base[1] + d[1] * s + lift * Math.sin(Math.PI * s) + Math.abs(u) * w * 0.3) * K);
      const z = Math.floor((base[2] + d[2] * s + side[1] * u * w) * K);
      const c = colour(s, u, x, y, z);
      put(M, x, y, z, c);
      put(M, x, y - 1, z, c);
    }
  }
}

/**
 * Cover an ellipsoid (units) in tufts: points spread evenly over the surface, each growing from just
 * under it along `dir`. `keep` drops the ones that would cover a face or a belly.
 */
function tufts(kit, M, c, r, seed, o) {
  const { n, len, rad, dir, keep = null, colour } = o;
  for (let i = 0; i < n; i++) {
    const dy = 1 - (2 * (i + 0.5)) / n;
    const rr = Math.sqrt(1 - dy * dy);
    const a = i * 2.39996 + seed;
    const d = [Math.cos(a) * rr, dy, Math.sin(a) * rr];
    const p = [c[0] + d[0] * r[0] * 0.88, c[1] + d[1] * r[1] * 0.88, c[2] + d[2] * r[2] * 0.88];
    if (keep && !keep(d, p)) continue;
    const h1 = hash3(i, seed, 1, 700);
    const h2 = hash3(i, seed, 2, 701);
    const v = unit(dir(d, p));
    const l = len[0] + (len[1] - len[0]) * h1;
    kit.tube(M, [p, [p[0] + v[0] * l, p[1] + v[1] * l, p[2] + v[2] * l]], rad[0] + (rad[1] - rad[0]) * h2, 0.2, colour(h2), 1.2);
  }
}

/* ------------------------------ slimes ------------------------------ */
const SLIME = {
  green: {
    lo: 0x2c9a4a,
    mid: 0x57d46c,
    hi: 0xa4f58f,
    shine: 0xf2ffe6,
    deep: 0x1f7a3a,
    mouth: 0x14301c,
    tongue: 0xe8788a,
  },
  purple: {
    lo: 0x3c1c78,
    mid: 0x7a44cc,
    hi: 0xc99aff,
    shine: 0xf6e8ff,
    deep: 0x26104e,
    swirl: 0xd070e8,
    mouth: 0x12061e,
    eye: 0xfff0a0,
    eyeHot: 0xffffff,
    star: [0xfff0a0, 0xe0c8ff, 0x9af0ff],
  },
};
const SLIME_U = 0.06;
/** Where the old model's centre stood, so the new one sits on the same spot. */
const SCX = 12;
const SCZ = 12;

function sculptSlime(mat, kind) {
  const kit = sculptKit(2.5, SLIME_U);
  const { K, put, newModel, tube, curve, meshFrom } = kit;
  const dark = kind === 'purple';
  const P = SLIME[kind];
  const M = newModel(24, 23, 24);
  const RX = 8.3;
  const RY = 6.6;
  const CY = 6;

  // One long glint where the light catches the wet skin, a dot beside it, and bubbles under the surface.
  const glint = unit([-0.36, 0.8, 0.48]);
  const glint2 = unit([-0.62, 0.62, 0.48]);
  const bubbles = [
    [[0.74, 0.3, 0.58], 0.975],
    [[0.9, -0.05, 0.2], 0.985],
    [[-0.8, 0.1, -0.5], 0.97],
    [[0.3, 0.5, -0.8], 0.972],
    [[-0.2, 0.2, -0.95], 0.985],
    [[0.85, 0.35, -0.35], 0.988],
    [[-0.95, 0.25, 0.1], 0.986],
  ].map(([d, c]) => [unit(d), c]);

  for (let z = 0; z < M.sz; z++)
    for (let y = 0; y < M.sy; y++)
      for (let x = 0; x < M.sx; x++) {
        const ux = (x + 0.5) / K - SCX;
        const uy = (y + 0.5) / K;
        const uz = (z + 0.5) / K - SCZ;
        const a = Math.atan2(uz, ux);
        const dx = ux / RX;
        const dy = (uy - CY) / RY;
        const dz = uz / RX;
        const dome = dx * dx + dy * dy + dz * dz;
        // The foot pools out in soft lobes where the body rests on the ground.
        const fr = 9.3 * (1 + 0.06 * Math.sin(5 * a + 0.6) + 0.035 * Math.sin(8 * a + 2.1));
        const foot = (ux * ux + uz * uz) / (fr * fr) + ((uy - 0.5) / 2.7) ** 2;
        if (dome ** -3 + foot ** -3 < 1) continue;

        const n = unit([dx, dy, dz]);
        const t = clamp(uy / 12.6, 0, 1);
        let c = t < 0.3 ? mix(P.lo, P.mid, t / 0.3) : mix(P.mid, P.hi, ((t - 0.3) / 0.7) ** 1.25);
        if (uy < 0.9) c = mix(c, P.deep, 0.6);
        if (dark) {
          // The void turns slowly inside it.
          const sw = Math.sin(a * 3 + uy * 0.62 + 0.8);
          if (sw > 0.7) c = mix(c, P.swirl, 0.2 + 0.4 * ((sw - 0.7) / 0.3));
          else if (sw < -0.8) c = mix(c, P.deep, 0.35);
        } else if (hash3(x >> 2, y >> 2, z >> 2, 61) > 0.82) c = mix(c, P.hi, 0.22);
        for (const [bd, bc] of bubbles) {
          const g = dot(n, bd);
          if (g <= bc) continue;
          const k = (g - bc) / (1 - bc);
          c = k < 0.3 ? mix(c, P.deep, 0.35) : mix(c, P.hi, 0.55);
          if (k > 0.55 && n[1] - bd[1] > 0.02 && n[0] - bd[0] < 0) c = P.shine;
        }
        const g = dot(n, glint);
        const stretch = Math.abs(n[0] - glint[0] + (n[1] - glint[1]) * 0.9);
        if (g > 0.9 && stretch < 0.09) c = g > 0.93 ? P.shine : mix(c, P.shine, 0.55);
        if (dot(n, glint2) > 0.992) c = P.shine;
        if (dark && hash3(x, y, z, 91) < 0.011 && uy > 1.2) put(M, x, y, z, lit(P.star[Math.floor(hash3(x, y, z, 92) * 3)]));
        else put(M, x, y, z, J(c, x, y, z, 3, 0.028));
      }

  if (dark) {
    // Slit eyes that burn, and a grin full of teeth.
    for (const s of [-1, 1])
      decal(kit, M, SCX + s * 3.2, 7.5, 2.3, 1.9, (u, v) => {
        const w = v - s * u * 0.5;
        const lens = 0.62 * (1 - u * u);
        if (Math.abs(w) > lens + 0.2 || Math.abs(u) > 1) return null;
        if (Math.abs(w) > lens) return P.mouth;
        if (Math.abs(u + s * 0.12) < 0.13) return 0x2a0c40;
        return lit(Math.abs(w) < lens * 0.45 ? P.eyeHot : P.eye);
      }, 1);
    decal(kit, M, SCX, 4.2, 3.6, 1.5, (u, v) => {
      if (Math.abs(u) >= 1) return null;
      const half = 0.72 * Math.sqrt(1 - u * u) + 0.08;
      const q = (v - (0.55 * u * u - 0.2)) / half;
      if (Math.abs(q) > 1) return null;
      if (q > 0.12 + tri(u * 3.5) * 0.95) return 0xf4eee2;
      if (q < -0.2 - tri(u * 3.5 + 0.5) * 0.95) return 0xe2d8c8;
      return P.mouth;
    });
  } else {
    // Round bright eyes and an open, hungry mouth with one little fang.
    for (const s of [-1, 1])
      decal(kit, M, SCX + s * 3.15, 7.3, 1.8, 2.25, (u, v) => {
        const r = u * u + v * v;
        if (r > 1) return null;
        if (r > 0.7) return 0x143a20;
        if ((u + 0.28) ** 2 + (v - 0.36) ** 2 < 0.07) return 0xffffff;
        if (((u + s * 0.16) / 0.62) ** 2 + ((v + 0.06) / 0.7) ** 2 < 1) return 0x12241a;
        return 0xf6fff0;
      }, 1);
    decal(kit, M, SCX, 4.3, 2.4, 1.45, (u, v) => {
      if (v > 0.45 + 0.4 * u * u || u * u + ((v - 0.45) / 1.45) ** 2 > 1) return null;
      if (v > 0.45 + 0.4 * u * u - 0.75 * Math.max(0, 1 - Math.abs(u - 0.42) / 0.2)) return 0xfafaf0;
      if ((u / 0.62) ** 2 + ((v + 0.78) / 0.42) ** 2 < 1) return P.tongue;
      return P.mouth;
    });
  }

  if (dark) {
    // Gate crystals grown through its back: dark at the root, burning at the tip.
    const shard = (x, y, z, dx, dy, dz, len, r, seed) => {
      const d = unit([dx, dy, dz]);
      const tip = [x + d[0] * len, y + d[1] * len, z + d[2] * len];
      tube(M, [[x, y, z], [x + d[0] * len * 0.72, y + d[1] * len * 0.72, z + d[2] * len * 0.72], tip], r, 0.15, (t, vx, vy, vz) => {
        const facet = hash3(vx >> 1, seed, vz >> 1, 71) < 0.5 ? 1 : 0.86;
        if (t > 0.62 || hash3(vx, vy >> 2, vz, 72 + seed) < 0.1) return lit(mix(0xb07af0, 0xffffff, clamp((t - 0.5) / 0.5, 0, 1)));
        return J(shade(mix(0x4a2496, 0x9a5ae8, t / 0.62), facet), vx, vy, vz, 73, 0.03);
      }, 2.6);
    };
    shard(SCX - 0.4, 11.2, SCZ - 1.2, -0.12, 1, -0.18, 6.6, 1.45, 1);
    shard(SCX + 2.6, 10.6, SCZ - 0.4, 0.5, 1, -0.05, 4.6, 1.15, 2);
    shard(SCX - 3.2, 10.2, SCZ - 0.6, -0.62, 1, 0.08, 4.2, 1.1, 3);
    shard(SCX + 0.8, 10.4, SCZ - 4.2, 0.12, 0.9, -0.7, 4.4, 1.05, 4);
    shard(SCX - 2.2, 9.6, SCZ - 4.8, -0.45, 0.8, -0.75, 3.4, 0.9, 5);
    shard(SCX + 4.6, 8.8, SCZ - 2.8, 0.85, 0.75, -0.4, 3, 0.85, 6);
    shard(SCX + 1.6, 11.4, SCZ + 1.6, 0.25, 1, 0.3, 2.6, 0.8, 7);
  } else {
    // A sprout from the meadow it has rolled through: a stalk, two leaves and a bud.
    const stalk = (t, x, y, z) => J(mix(0x2f8a3c, 0x57b84a, t), x, y, z, 81, 0.04);
    const top = [SCX + 0.5, 15.6, SCZ - 0.2];
    tube(M, curve([SCX + 0.1, 11.6, SCZ], [SCX - 0.5, 13.8, SCZ - 0.4], top, 8), 0.75, 0.5, stalk);
    const blade = (s, u, x, y, z) => J(Math.abs(u) < 0.16 ? 0xb4f08a : Math.abs(u) > 0.78 ? 0x3f9f47 : mix(0x57c450, 0x7fdc60, s), x, y, z, 82, 0.04);
    leaf(kit, M, top, [top[0] + 5.4, top[1] + 0.6, top[2] + 1], 1.1, 2.1, blade);
    leaf(kit, M, top, [top[0] - 4.6, top[1] + 1.5, top[2] - 1.2], 0.9, 1.8, blade);
    tube(M, [top, [top[0] + 0.2, top[1] + 1.3, top[2] + 0.5]], 0.45, 0.4, stalk);
    kit.blob(M, top[0] + 0.25, top[1] + 2, top[2] + 0.6, 0.8, 1.05, 0.8, (x, y, z, dx, dy) => J(dy > 0.1 ? 0xffe070 : 0x9ad85a, x, y, z, 83, 0.04), 84, 0);
  }

  const root = new THREE.Group();
  const body = meshFrom(M, SCX, 0, SCZ, mat);
  root.add(body);
  return { root, parts: { body } };
}

/* ---------------------------- thorn boar ---------------------------- */
const BOAR_U = 0.065;
const B = {
  dark: 0x54331e,
  fur: 0x6e4228,
  hi: 0x84532f,
  tip: 0xa06c40,
  belly: 0xa87a56,
  bristle: 0x2a1810,
  bristleHi: 0x6a4a34,
  sock: 0x33200f,
  snout: 0xc9967a,
  snoutHi: 0xe0b094,
  nostril: 0x2a1a14,
  tusk: 0xfff3d0,
  tuskLo: 0xd9c79a,
  eye: 0xff3a2a,
  eyeHot: 0xffd0a0,
  hoof: 0x241610,
  hoofHi: 0x4a3626,
  bark: 0x34241a,
  thorn: 0x7a5a36,
  thornTip: 0xeedfb6,
  vine: 0x2f6a2c,
  vineHi: 0x4a8a38,
  leaf: 0x5aa83e,
  ear: 0xb9806a,
  mouth: 0x1d0c0c,
};

function sculptBoar(mat) {
  const kit = sculptKit(2, BOAR_U);
  const { K, newModel, blob, tube, curve, meshFrom } = kit;
  const S = BOAR_U;

  const furC = (x, y, z, tone = 1) => {
    const n = hash3(x >> 2, y >> 2, z >> 2, 3);
    return J(shade(n > 0.74 ? B.hi : n > 0.3 ? B.fur : B.dark, tone), x, y, z, 4, 0.05);
  };
  /** One lock of the coat: dark at the root, sun-bleached at the tip. */
  const tuftC = (v) => (t, x, y, z) => {
    const k = t * 0.55 + v * 0.6;
    return J(k < 0.3 ? B.dark : k < 0.74 ? B.fur : k < 1.06 ? B.hi : B.tip, x, y, z, 5, 0.04);
  };
  const bristleC = (t, x, y, z) => J(t > 0.82 ? B.bristleHi : B.bristle, x, y, z, 6, 0.06);
  const thornC = (t, x, y, z) => J(t < 0.2 ? B.bark : t < 0.62 ? mix(B.bark, B.thorn, (t - 0.2) / 0.42) : mix(B.thorn, B.thornTip, clamp((t - 0.62) / 0.3, 0, 1)), x, y, z, 7, 0.035);
  const tuskC = (t, x, y, z) => J(t < 0.25 ? B.tuskLo : B.tusk, x, y, z, 8, 0.02);
  /** A thorn grown out of the hide: thick at the root, hooked back toward the tail. */
  const thorn = (M, p, d, len, r) => {
    const v = unit(d);
    tube(M, curve(p, [p[0] + v[0] * len * 0.62, p[1] + v[1] * len * 0.62, p[2] + v[2] * len * 0.62], [p[0] + v[0] * len, p[1] + v[1] * len * 0.82, p[2] + v[2] * len - len * 0.42], 8), r, 0.12, thornC, 1.5);
  };

  /* Body: the barrel, a heavy shoulder hump, the haunch and the neck. Its origin is the body's pivot. */
  const BX = 12;
  const BZ = 20;
  const body = newModel(24, 27, 40);
  const hide = (cy) => (x, y, z, dx, dy) => {
    const uy = (y + 0.5) / K;
    if (uy < 5.6) return J(mix(B.belly, B.fur, clamp((uy - 3.4) / 2.2, 0, 1)), x, y, z, 9, 0.05);
    return furC(x, y, z, 1 + dy * 0.08 + (cy > 9 ? -0.06 : 0));
  };
  const BARREL = [[BX, 8, BZ + 1], [6.6, 6.7, 9.6]];
  const HAUNCH = [[BX, 8.2, BZ - 8], [6.3, 6.3, 5.7]];
  const HUMP = [[BX, 10.8, BZ + 6.2], [5.9, 5.8, 6.2]];
  const NECK = [[BX, 8.8, BZ + 10.6], [5.3, 5.8, 4.4]];
  [BARREL, HAUNCH, HUMP, NECK].forEach(([c, r], i) => blob(body, ...c, ...r, hide(c[1]), 11 + i, 0.08));

  // A shaggy coat swept back along the flanks; the belly stays bare.
  const swept = (d) => [d[0] * 0.3, d[1] * 0.12 - 0.42, -1];
  const coat = ([c, r], seed, n) => tufts(kit, body, c, r, seed, { n, len: [2.6, 4.4], rad: [0.95, 1.3], dir: swept, keep: (d) => d[1] > -0.45 && Math.abs(d[2]) < 0.93, colour: tuftC });
  coat(BARREL, 1, 70);
  coat(HAUNCH, 2, 44);
  coat(HUMP, 3, 46);
  coat(NECK, 4, 26);

  // A briar grown round its shoulders and loins.
  const briar = (z0, ry, seed) => {
    const pts = [];
    for (let i = 0; i <= 26; i++) {
      const a = -0.5 + (i / 26) * (Math.PI + 1);
      const z = z0 - (i / 26) * 9 + Math.sin(a * 3 + seed) * 0.7;
      pts.push([BX + Math.cos(a) * 6.3, ry + Math.sin(a) * 6.6, z]);
    }
    tube(body, pts, 0.5, 0.5, (t, x, y, z) => J(hash3(x >> 1, y >> 1, z >> 1, 15) < 0.3 ? B.vineHi : B.vine, x, y, z, 16, 0.05));
    pts.forEach((p, i) => {
      if (i % 6 === 3) leaf(kit, body, p, [p[0] + (p[0] - BX) * 0.18, p[1] + 0.9, p[2] - 2.4], 0.5, 1, (s, u, x, y, z) => J(Math.abs(u) < 0.2 ? B.vineHi : B.leaf, x, y, z, 17, 0.05));
      if (i % 3 === 0 && i > 2 && i < 24) thorn(body, p, [(p[0] - BX) * 0.25, p[1] - ry + 1.5, -0.6], 1.7, 0.6);
    });
  };
  briar(BZ + 12.4, 8.6, 1);

  // The mane: stiff dark bristles from the neck to the rump, tallest on the hump.
  const spine = [];
  for (let z = 0; z < body.sz; z++) spine.push(topY(body, Math.round(BX * K), z) / K);
  for (let i = 0; i < 64; i++) {
    const z = BZ + 13.8 - i * 0.43;
    const k = clamp(1 - Math.abs(z - BZ - 6.5) / 14, 0, 1);
    const x = BX + (hash3(i, 1, 2, 21) - 0.5) * 2;
    const y = spine[Math.round(z * K)];
    if (!(y > 0)) continue;
    kit.spike(body, x, y - 0.6, z, (hash3(i, 2, 2, 22) - 0.5) * 0.3, 1, -0.75 - hash3(i, 3, 2, 23) * 0.3, 1.6 + k * 2 + hash3(i, 4, 2, 24) * 0.7, 0.6, bristleC);
  }

  // The thorns it is named for: two rows down the back, and a pair on each shoulder.
  for (const s of [-1, 1]) {
    [[8, 6.2, 1.3], [4, 7.6, 1.5], [-0.4, 6.6, 1.4], [-4.8, 5.4, 1.25], [-9, 4.2, 1.1]].forEach(([z, len, r], i) => {
      const x = BX + s * (3.1 + (i % 2) * 0.6);
      thorn(body, [x, spine[Math.round((BZ + z) * K)] - 1.4, BZ + z], [s * 0.75, 1, 0], len, r);
    });
    thorn(body, [BX + s * 5, 11.6, BZ + 7.6], [s * 1, 0.5, 0.15], 5.6, 1.25);
    thorn(body, [BX + s * 5.8, 9.4, BZ - 7.6], [s * 1, 0.45, -0.1], 4, 1.05);
  }

  /* Head: skull, long snout and jaw, tusks, burning eyes under a heavy brow, ragged ears. */
  const HX = 9;
  const HY = 9;
  const HZ = 5;
  const head = newModel(18, 20, 25);
  const h = (x, y, z) => [HX + x, HY + y, HZ + z];
  blob(head, ...h(0, 0.6, 3.6), 4.7, 4.9, 5.2, (x, y, z, dx, dy) => furC(x, y, z, 1 + dy * 0.08), 31, 0.08);
  blob(head, ...h(0, 3.2, 5.6), 3.9, 2.3, 3.2, (x, y, z) => furC(x, y, z, 0.9), 32, 0.06);
  const snoutC = (t, x, y, z) => (t > 0.62 ? J(mix(B.fur, B.snout, clamp((t - 0.62) / 0.2, 0, 1)), x, y, z, 33, 0.04) : furC(x, y, z, 1.02));
  tube(head, [h(0, -0.5, 6.4), h(0, -1.7, 11), h(0, -2.3, 14.4)], 3.2, 2.35, snoutC);
  tube(head, [h(0, -3.5, 4.6), h(0, -4.1, 9), h(0, -4.2, 12.8)], 2, 1.45, (t, x, y, z) => furC(x, y, z, 0.78));
  // The mouth line, and the wet disc of the snout with its nostrils.
  tube(head, [h(-2.4, -3, 7.5), h(-2.2, -3.3, 13.2)], 0.4, 0.4, B.mouth);
  tube(head, [h(2.4, -3, 7.5), h(2.2, -3.3, 13.2)], 0.4, 0.4, B.mouth);
  blob(head, ...h(0, -2.3, 14.9), 2.45, 2.2, 1, (x, y, z, dx, dy) => J(dy > 0.3 ? B.snoutHi : B.snout, x, y, z, 34, 0.035), 35, 0);
  for (const s of [-1, 1]) decal(kit, head, HX + s * 0.95, HY - 2.3, 0.55, 0.75, (u, v) => (u * u + v * v <= 1 ? B.nostril : null));

  for (const s of [-1, 1]) {
    // Tusks: the great lower pair sweeping out and up, and the short whetters above them.
    tube(head, curve(h(s * 2, -3.7, 10.4), h(s * 5.6, -3.9, 12.8), h(s * 4.5, 2.3, 13.4), 10), 1.05, 0.2, tuskC, 1.3);
    tube(head, curve(h(s * 2.5, -1.8, 11.6), h(s * 4.4, -1.8, 12.4), h(s * 4.2, 0.2, 12.9), 6), 0.7, 0.2, tuskC, 1.2);
    // Eyes sunk under an angry brow.
    blob(head, ...h(s * 3.05, 1.7, 7.2), 1.2, 1.05, 1.3, B.mouth, 36, 0);
    blob(head, ...h(s * 3.25, 1.7, 7.75), 0.85, 0.75, 0.8, lit(B.eye), 37, 0);
    blob(head, ...h(s * 3.35, 1.85, 8.25), 0.4, 0.4, 0.4, lit(B.eyeHot), 38, 0);
    tube(head, [h(s * 1.2, 2.7, 8.2), h(s * 2.9, 3.3, 7.9), h(s * 4.4, 3.5, 6.4)], 0.75, 0.65, (t, x, y, z) => J(B.dark, x, y, z, 39, 0.06));
    // Ears, pink inside.
    tube(head, curve(h(s * 3.3, 3.4, 1.8), h(s * 5.4, 5.4, 1.4), h(s * 6.6, 8.2, 0.4), 7), 1.6, 0.3, (t, x, y, z) => ((z + 0.5) / K - HZ > 1.5 - t * 1 && t > 0.12 && t < 0.8 ? J(B.ear, x, y, z, 40, 0.04) : furC(x, y, z, 0.86)), 1.4);
  }
  // Jowls and the scruff of the neck, swept back; the mane runs on over the skull.
  tufts(kit, head, h(0, 0.6, 3.6), [4.7, 4.9, 5.2], 5, {
    n: 90,
    len: [1.4, 2.6],
    rad: [0.7, 0.95],
    dir: (d) => [d[0] * 0.7, d[1] * 0.35 - 0.3, -1],
    keep: (d) => d[2] < 0.15 && d[1] < 0.7,
    colour: tuftC,
  });
  const crown = [];
  for (let z = 0; z < head.sz; z++) crown.push(topY(head, Math.round(HX * K), z) / K);
  for (let i = 0; i < 14; i++) {
    const z = 6.6 - i * 0.5;
    const y = crown[Math.round((HZ + z) * K)];
    kit.spike(head, HX + (hash3(i, 5, 2, 25) - 0.5) * 1.4, y - 0.5, HZ + z, 0, 1, -0.8, 1.2 + i * 0.1, 0.6, bristleC);
  }

  /* Legs: thick at the shoulder and the thigh, down to a cloven hoof. The origin is the hip. */
  const LX = 4;
  const LY = 10;
  const LZ = 5;
  const paintLeg = (hind) => {
    const L = newModel(8, 16, 10);
    const l = (x, y, z) => [LX + x, LY + y, LZ + z];
    // The coat darkens to a sock above the hoof.
    const pelt = (x, y, z) => J(mix(B.sock, hash3(x >> 2, y >> 2, z >> 2, 3) > 0.6 ? B.hi : B.fur, clamp(((y + 0.5) / K - 2) / 4.2, 0, 1)), x, y, z, 41, 0.045);
    if (hind) {
      blob(L, ...l(0, 0.6, -0.2), 2.9, 5, 3.9, pelt, 42, 0.08);
      tube(L, [l(0, -3, 0.3), l(0, -5.8, -1.2), l(0, -8.5, 0)], 2.1, 1.35, (t, x, y, z) => pelt(x, y, z));
    } else {
      blob(L, ...l(0, 0.6, 0), 2.7, 4.6, 3.2, pelt, 43, 0.08);
      tube(L, [l(0, -2.5, 0.1), l(0, -5.6, 0.5), l(0, -8.4, 0.1)], 2.05, 1.35, (t, x, y, z) => pelt(x, y, z));
    }
    // The hoof, split down the front.
    blob(L, ...l(0, -9.1, 0.4), 1.85, 1.4, 2.2, (x, y, z, dx, dy) => J(dy > 0.4 ? B.hoofHi : B.hoof, x, y, z, 44, 0.05), 45, 0);
    for (let y = 0; y < 1.3 * K; y++) for (let z = Math.round((LZ + 1) * K); z < L.sz; z++) L.clear(LX * K, y, z);
    return L;
  };

  /* Tail: a thin whip with a dark tassel. It hangs from its root and swings side to side. */
  const tailM = newModel(6, 9, 7);
  tube(tailM, [[3, 8, 5], [3, 7.4, 3.2], [3, 5, 2.4], [3, 3, 2.8]], 0.7, 0.5, (t, x, y, z) => furC(x, y, z, 0.9));
  blob(tailM, 3, 1.9, 2.9, 0.95, 1.6, 0.95, (x, y, z) => J(B.bristle, x, y, z, 46, 0.07), 47, 0.1);

  const root = new THREE.Group();
  const bodyG = meshFrom(body, BX, 0, BZ, mat);
  bodyG.position.y = 9 * S;
  root.add(bodyG);
  const headG = meshFrom(head, HX, HY, HZ, mat);
  headG.position.set(0, 18 * S, 12 * S);
  root.add(headG);
  const parts = { body: bodyG, head: headG };
  // One sculpt for the front pair and one for the hind pair.
  const front = meshFrom(paintLeg(false), LX, LY, LZ, mat);
  const back = meshFrom(paintLeg(true), LX, LY, LZ, mat);
  [[-4.5, 8], [4.5, 8], [-4.5, -8], [4.5, -8]].forEach(([x, z], i) => {
    const g = new THREE.Group();
    g.position.set(x * S, 10 * S, z * S);
    g.add((z > 0 ? front : back).clone());
    root.add(g);
    parts[`leg${i}`] = g;
  });
  const tail = new THREE.Group();
  tail.position.set(0, 15 * S, -14 * S);
  tail.add(meshFrom(tailM, 3, 8, 4.5, mat));
  root.add(tail);
  parts.tail = tail;
  return { root, parts };
}

/* ---------------------------- gate wraith --------------------------- */
const WRAITH_U = 0.06;
const W = {
  deep: 0x1c1232,
  lo: 0x2a1c48,
  hi: 0x5a3c92,
  fray: 0x7660b0,
  hood: 0x3a2a62,
  hoodHi: 0x4e3a84,
  mantle: 0x43306e,
  trim: 0x9a7ae8,
  void: 0x0a0614,
  eye: 0x6af4ff,
  eyeHot: 0xffffff,
  eyeDim: 0x2a9ab8,
  bone: 0xd8d0c0,
  boneLo: 0x9a917f,
  iron: 0x4a4a5a,
  ironHi: 0x8a8a9c,
  gold: 0xa8884a,
  goldHi: 0xe0c070,
  gem: 0x7a4ae0,
  gemHot: 0xe0c8ff,
  rune: 0xa070ff,
};

function sculptWraith(mat) {
  const kit = sculptKit(2.5, WRAITH_U);
  const { K, put, newModel, blob, tube, curve, meshFrom } = kit;
  const CX = 17;
  const CZ = 13;
  const M = newModel(34, 38, 30);
  const SECTORS = 9;

  // The shroud: broad at the shoulders, narrowing to a tail that trails behind. Below the waist it is a
  // hollow shell torn into ribbons of different lengths.
  for (let y = 0; y < 22.4 * K; y++) {
    const uy = (y + 0.5) / K;
    const t = clamp((uy - 4) / 18, 0, 1);
    const low = Math.max(0, 4 - uy);
    const rx = 4 + 3.3 * t ** 0.9 - low * 0.6;
    const rz = 3.1 + 2.2 * t - low * 0.45;
    const cz = -3.4 * (1 - t) ** 2 - low * 1.1;
    for (let z = 0; z < M.sz; z++)
      for (let x = 0; x < M.sx; x++) {
        const dx = ((x + 0.5) / K - CX) / rx;
        const dz = ((z + 0.5) / K - CZ - cz) / rz;
        const a = Math.atan2(dz, dx);
        const fold = Math.sin(a * 7 + 0.9 + uy * 0.08);
        const rr = Math.hypot(dx, dz) / (1 + 0.07 * fold * (1 - t * 0.5));
        if (rr > 1) continue;
        const sector = ((a + Math.PI) / (2 * Math.PI)) * SECTORS;
        const si = Math.floor(sector) % SECTORS;
        const hem = 7 + hash3(si, 1, 1, 51) * 1.6 + (1 - tri(sector + 0.5)) ** 1.3 * 3.6;
        if (uy < hem) continue;
        if (uy < 13 && rr < 0.7 + (uy / 13) * 0.16) continue;
        let c = mix(W.lo, W.hi, clamp(t * 0.78 + hash3(x >> 1, 0, z >> 1, 52) * 0.14, 0, 1));
        c = shade(c, 0.9 + 0.16 * fold);
        if (uy < 13 && rr < 0.82) c = W.deep;
        else if (uy - hem < 0.5) c = mix(c, W.fray, 0.6);
        put(M, x, y, z, J(c, x, y, z, 53, 0.05));
      }
  }
  blob(M, CX, 21.4, CZ - 0.3, 7.5, 3.1, 5, (x, y, z, dx, dy) => J(shade(W.hi, 0.9 + dy * 0.1), x, y, z, 54, 0.05), 55, 0.06);
  // Each point of the hem runs on into a ribbon that drifts back, as if the thing were always moving forward.
  for (let i = 0; i < SECTORS; i++) {
    const a = ((i + 0.5) / SECTORS) * 2 * Math.PI - Math.PI;
    const h1 = hash3(i, 2, 1, 51);
    const h2 = hash3(i, 3, 1, 51);
    const top = [CX + Math.cos(a) * 4.1, 8.6, CZ - 2.2 + Math.sin(a) * 3.2];
    const end = [CX + Math.cos(a) * (2 + h2 * 2.2), 0.4 + h1 * 4.6, CZ - 5.4 - h2 * 3 + Math.sin(a) * 2];
    const mid = [(top[0] + end[0]) / 2 + Math.cos(a) * 1.2, (top[1] + end[1]) / 2 - 0.6, (top[2] + end[2]) / 2 + 1.1];
    tube(M, curve(top, mid, end, 10), 1.5, 0.2, (t, x, y, z) => J(t > 0.88 ? W.fray : mix(mix(W.lo, W.hi, 0.22), W.deep, clamp(t * 0.7 + (hash3(x >> 1, 0, z >> 1, 52) - 0.5) * 0.3, 0, 1)), x, y, z, 53, 0.05), 0.8);
  }

  // Runes burned down the front of the shroud.
  [[15.4, 0], [12.9, 1], [10.5, 2]].forEach(([y, g]) =>
    decal(kit, M, CX, y, 0.9, 1, (u, v) => {
      const m = Math.abs(u) + Math.abs(v);
      if (m > 1) return null;
      const mark = g === 0 ? m > 0.55 : g === 1 ? Math.abs(u) < 0.3 || Math.abs(v) < 0.3 : Math.abs(Math.abs(u) - Math.abs(v)) < 0.3;
      return mark ? lit(W.rune) : null;
    })
  );

  // A ragged mantle over the shoulders, its hem edged in pale thread.
  for (let y = Math.floor(16.5 * K); y < 24.6 * K; y++)
    for (let z = 0; z < M.sz; z++)
      for (let x = 0; x < M.sx; x++) {
        const dx = ((x + 0.5) / K - CX) / 8.5;
        const dy = ((y + 0.5) / K - 21.3) / 4.4;
        const dz = ((z + 0.5) / K - CZ + 0.3) / 5.9;
        const d = dx * dx + dy * dy + dz * dz;
        if (d > 1 || d < 0.6) continue;
        const a = Math.atan2(dz, dx);
        const hem = 17.6 + tri((a / (2 * Math.PI)) * 13 + 0.2) * 1.9 + hash3(Math.floor((a / (2 * Math.PI)) * 13 + 0.2), 2, 2, 56) * 0.9;
        const uy = (y + 0.5) / K;
        if (uy < hem) continue;
        const c = uy - hem < 0.55 ? W.trim : shade(W.mantle, 0.92 + 0.14 * Math.sin(a * 9));
        put(M, x, y, z, J(c, x, y, z, 57, 0.05));
      }

  // The hood: deep, with a peak that droops behind, and nothing inside it but the dark and two eyes.
  const hoodC = (x, y, z, dx, dy) => J(shade(mix(W.hood, W.hoodHi, 0.5 + 0.5 * Math.sin(Math.atan2(z - CZ * K, x - CX * K) * 8)), 0.94 + dy * 0.14), x, y, z, 59, 0.04);
  blob(M, CX, 27, CZ, 5.7, 6, 5.7, hoodC, 60, 0.06);
  tube(M, curve([CX, 31, CZ - 1.6], [CX, 34.6, CZ - 3.6], [CX, 33, CZ - 7.4], 9), 2.6, 0.45, (t, x, y, z) => hoodC(x, y, z, 0, 0.3 - t * 0.6), 1.1);
  const FX = CX;
  const FY = 26.3;
  const FZ = CZ + 3.9;
  for (let z = Math.floor((FZ - 4.4) * K); z < M.sz; z++)
    for (let y = Math.floor((FY - 5.6) * K); y <= (FY + 5.6) * K; y++)
      for (let x = Math.floor((FX - 5.2) * K); x <= (FX + 5.2) * K; x++) {
        if (!M.has(x, y, z)) continue;
        const dx = (x + 0.5) / K - FX;
        const dy = (y + 0.5) / K - FY;
        const dz = (z + 0.5) / K - FZ;
        const d = (dx / 3.9) ** 2 + (dy / 4.5) ** 2 + (dz / 3.7) ** 2;
        if (d < 1) M.clear(x, y, z);
        else if (d < 1.42) put(M, x, y, z, d > 1.27 && dz > -1.2 ? J(W.trim, x, y, z, 61, 0.05) : W.void);
      }
  for (const s of [-1, 1]) {
    decal(kit, M, CX + s * 1.75, 26.9, 1.25, 1.15, (u, v) => {
      const w = v - s * u * 0.55;
      const lens = 0.6 * (1 - u * u);
      if (Math.abs(u) > 1 || Math.abs(w) > lens) return null;
      return lit(Math.abs(w) < lens * 0.5 ? W.eyeHot : W.eye);
    }, 1);
    // A cold flame drifting up from each eye.
    for (let i = 0; i < 3; i++) decal(kit, M, CX + s * (2.75 + i * 0.22), 27.8 + i * 0.5, 0.22, 0.22, () => lit(W.eyeDim));
  }

  // The Gate's mark across its back.
  decal(kit, M, CX, 12.8, 2.6, 3.6, (u, v) => {
    const r = Math.hypot(u, v * 1.05);
    const arch = v > -0.2 ? Math.abs(Math.hypot(u, v + 0.2) - 0.78) < 0.13 : Math.abs(Math.abs(u) - 0.78) < 0.13 && v > -0.95;
    return arch || (Math.abs(u) < 0.11 && v > -0.6 && v < 0.3) || (r < 0.2 && v > 0) ? lit(W.rune) : null;
  }, 0, -1);

  // The clasp: a Gate shard set in gold at the throat, chained to both shoulders.
  const gz = frontZ(M, Math.round(CX * K), Math.round(19.9 * K)) / K + 0.6;
  for (const s of [-1, 1]) tube(M, curve([CX + s * 1, 19.9, gz], [CX + s * 3.6, 18.9, gz + 0.5], [CX + s * 6.2, 21.3, gz - 2], 10), 0.42, 0.42, (t, x, y, z) => J(Math.floor(t * 16) % 2 ? W.gold : W.goldHi, x, y, z, 62, 0.04));
  blob(M, CX, 19.9, gz, 1.75, 2.05, 0.8, (x, y, z) => J(hash3(x, y, z, 63) < 0.3 ? W.goldHi : W.gold, x, y, z, 64, 0.04), 65, 0);
  decal(kit, M, CX, 19.9, 1.15, 1.5, (u, v) => {
    const m = Math.abs(u) + Math.abs(v);
    return m > 1 ? null : lit(m < 0.42 ? W.gemHot : W.gem);
  }, 1);

  for (const s of [-1, 1]) {
    // Sleeves hanging open, torn at the cuff.
    const cuff = [CX + s * 6.6, 16.2, CZ + 6.2];
    const sleeve = (t, x, y, z) => J(shade(mix(W.lo, W.hi, 0.75 - t * 0.35), 0.92 + 0.14 * Math.sin((x + z) * 1.3)), x, y, z, 66, 0.05);
    tube(M, curve([CX + s * 6.3, 21, CZ + 0.2], [CX + s * 8, 17.6, CZ + 1.6], cuff, 9), 2.1, 2.5, sleeve);
    blob(M, cuff[0] - s * 0.1, cuff[1] + 0.1, cuff[2] + 1.1, 1.75, 1.75, 1.6, W.void, 67, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      kit.spike(M, cuff[0] + Math.cos(a) * 2.1, cuff[1] + Math.sin(a) * 2.1 - 0.4, cuff[2] + 0.6, Math.cos(a) * 0.2, -1, 0.25, 1.6 + hash3(i, s + 2, 1, 68) * 2.2, 0.75, (t, x, y, z) => J(t > 0.75 ? W.fray : W.lo, x, y, z, 69, 0.05));
    }
    // What is left of the arm: bone, a broken shackle with its chain, and a clawed hand.
    const boneC = (t, x, y, z) => J(hash3(x, y, z, 70) < 0.3 ? W.boneLo : W.bone, x, y, z, 71, 0.03);
    const wrist = [CX + s * 5.7, 16.6, CZ + 9.4];
    tube(M, [[cuff[0], cuff[1], cuff[2] + 0.6], wrist], 0.62, 0.55, boneC);
    blob(M, CX + s * 6.05, 16.45, CZ + 8.2, 1.15, 1.15, 0.6, (x, y, z, dx, dy) => J(dy > 0.3 ? W.ironHi : W.iron, x, y, z, 72, 0.05), 73, 0);
    for (let i = 0; i < 4; i++) blob(M, CX + s * 6.05 + (i % 2 ? 0.25 : -0.1), 14.9 - i * 0.95, CZ + 8.2, i % 2 ? 0.4 : 0.62, 0.62, i % 2 ? 0.62 : 0.4, i % 2 ? W.ironHi : W.iron, 74, 0);
    blob(M, wrist[0], wrist[1] + 0.1, wrist[2] + 0.7, 1.05, 0.7, 0.95, (x, y, z) => boneC(0, x, y, z), 75, 0);
    for (let i = 0; i < 4; i++) {
      const f = (i - 1.5) * 0.62;
      const p = [wrist[0] + f, wrist[1] + 0.2, wrist[2] + 1.2];
      tube(M, curve(p, [p[0] + f * 0.7, p[1] + 1.1, p[2] + 2], [p[0] + f * 1.1, p[1] - 2, p[2] + 3], 8), 0.4, 0.3, boneC);
    }
    tube(M, curve([wrist[0] - s * 0.9, wrist[1], wrist[2] + 0.6], [wrist[0] - s * 1.9, wrist[1] + 0.3, wrist[2] + 1.2], [wrist[0] - s * 1.7, wrist[1] - 1.1, wrist[2] + 2], 6), 0.4, 0.3, boneC);
  }

  // Motes of Gate-light shaken loose from the tail.
  for (let i = 0; i < 9; i++) {
    const a = hash3(i, 3, 1, 76) * Math.PI * 2;
    const r = 1 + hash3(i, 4, 1, 77) * 2.6;
    const y = 0.6 + hash3(i, 5, 1, 78) * 5;
    put(M, Math.round((CX + Math.cos(a) * r) * K), Math.round(y * K), Math.round((CZ - 4.5 + Math.sin(a) * r * 0.7 - (5 - y) * 0.5) * K), lit(i % 3 ? W.rune : W.eye));
  }

  const root = new THREE.Group();
  const body = meshFrom(M, CX, 0, CZ, mat);
  root.add(body);
  return { root, parts: { body } };
}

/* ------------------------------ building ---------------------------- */
const SCULPTS = {
  slime: (mat) => sculptSlime(mat, 'green'),
  voidslime: (mat) => sculptSlime(mat, 'purple'),
  boar: sculptBoar,
  wraith: sculptWraith,
};
const TEMPLATES = {};

function template(key) {
  if (TEMPLATES[key]) return TEMPLATES[key];
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, parts } = SCULPTS[key](mat);
  for (const [name, part] of Object.entries(parts)) part.name = name;
  root.traverse((o) => {
    if (o.isMesh) o.userData.sharedGeo = true;
  });
  TEMPLATES[key] = { root, mat };
  return TEMPLATES[key];
}

function build(key) {
  const src = template(key);
  // Each monster owns its material, so one flashing when struck does not light the rest of the pack.
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const root = src.root.clone(true);
  const parts = {};
  root.traverse((o) => {
    if (o.isMesh && o.material === src.mat) o.material = mat;
    if (o.name) parts[o.name] = o;
  });
  return { root, mat, parts };
}

/** The Gate Slime (`'green'`) or the Void Slime (`'purple'`): `{ root, body, mat, parts: { body } }`. */
export function buildSlime(kind = 'green') {
  const m = build(kind === 'purple' ? 'voidslime' : 'slime');
  return { ...m, body: m.parts.body };
}

/** The Thorn Boar: `{ root, mat, parts: { body, head, legs, tail } }`, `legs` front-left, front-right, back-left, back-right. */
export function buildBoar() {
  const { root, mat, parts } = build('boar');
  return { root, mat, parts: { body: parts.body, head: parts.head, legs: [parts.leg0, parts.leg1, parts.leg2, parts.leg3], tail: parts.tail } };
}

/** The Gate Wraith: `{ root, body, mat, parts: { body } }`. */
export function buildWraith() {
  const m = build('wraith');
  return { ...m, body: m.parts.body };
}
