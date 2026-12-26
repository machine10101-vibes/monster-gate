import { hash3, mix, shade } from '../engine/voxel.js';
import { arc, go, lerp3 } from './cutKit.js';

/** Bones: long ones, ribs, a spine and skulls, for every graveyard, nest and lair. All are drawn into a Cutter. */

const FRESH = { lo: 0xb8a888, mid: 0xded3bb, hi: 0xf5eedd, pit: 0x4a4032 };
export const BONES = {
  fresh: FRESH,
  old: { lo: 0x9a8c70, mid: 0xc6b898, hi: 0xe2d8c0, pit: 0x3c3428 },
  burnt: { lo: 0x4a423c, mid: 0x8c8070, hi: 0xc4b8a0, pit: 0x1c1612 },
};

/** A bone's tone by how far it faces up. */
export const boneTone = (b, seed = 1) => (t, up, k = 0, j = 0) => {
  const c = up > 0.35 ? mix(b.mid, b.hi, (up - 0.35) * 1.4) : mix(b.lo, b.mid, Math.max(0, (up + 1) / 1.35));
  return hash3(k, j, seed, 601) > 0.84 ? mix(c, b.lo, 0.35) : c;
};

/** A long bone from a to b: a shaft drawn in at its middle, a pair of knuckles at each end. */
export function longBone(S, a, b, r, { bone = FRESH, seed = 1, sides = 5 } = {}) {
  S.tube(arc(a, lerp3(a, b, 0.5), b, 4), (t) => r * (0.62 + Math.abs(t - 0.5) * 0.9), boneTone(bone, seed), { sides, seed });
  const d = [b[0] - a[0], 0, b[2] - a[2]];
  const l = Math.hypot(d[0], d[2]) || 1;
  const s = [-d[2] / l, 0, d[0] / l];
  for (const e of [a, b]) for (const q of [-1, 1]) S.lump(go(e, s, q * r * 0.6), r * 1.02, (up) => boneTone(bone, seed)(0, up), { n: 6, seed: seed + q });
}

/**
 * A rib cage lying on its back along x: a spine of knuckled bones, `n` pairs of ribs that curve up out of it and in over the
 * middle, one or two of them snapped. `half` is its half length, `tall` and `wide` its height and half width.
 */
export function ribCage(S, seed, { bone = FRESH, half = 2.6, tall = 2.4, wide = 1.15, n = 7, r = 0.13, y = 0.3, lying = null } = {}) {
  const tone = boneTone(bone, seed);
  const bones = Math.round(half * 4.4);
  for (let k = 0; k < bones; k++) {
    const x = -half + ((k + 0.5) / bones) * half * 2;
    const end = 1 - Math.abs(x / half) ** 3 * 0.45;
    const sag = Math.sin(((k + 0.5) / bones) * Math.PI) * 0.06;
    S.lump([x, y + sag, 0], [(half / bones) * 0.98, 0.2 * end, 0.2 * end], (up) => tone(0, up, k, 1), { n: 7, seed: seed * 9 + k, turn: k });
    if (k % 2 === 0) for (const s of [-1, 1]) S.prism([x, y + sag - 0.02, s * 0.12 * end], [0.25, 0.1, s], 0.24 * end, 0.055, bone.mid, { sides: 4, shoulder: 0.5, neck: 0.8, tip: bone.hi, foot: 0.85 });
  }
  for (let i = 0; i < n; i++) {
    const u = i - (n - 1) / 2;
    const k = 1 - (Math.abs(u) / (n / 2)) ** 1.6 * 0.42;
    const x = (u / ((n - 1) / 2)) * half * 0.72;
    for (const s of [-1, 1]) {
      const cut = hash3(i, s, seed, 602) > 0.86 ? 0.62 : 1;
      const pts = [];
      for (let q = 0; q <= 7; q++) {
        const t = (q / 7) * cut;
        pts.push([x + Math.sin(t * 1.4) * 0.2 + (hash3(i, s, seed, 603) - 0.5) * 0.12 * t, y + Math.sin(t * Math.PI * 0.6) * tall * k * 0.88, s * (0.08 + Math.sin(t * Math.PI * 0.68) * wide * (0.62 + k * 0.38))]);
      }
      const thick = (t) => r * (1 - t * 0.6) * (0.75 + k * 0.25);
      S.tube(pts, thick, tone, { sides: 5, seed: seed + i * 7 + s, squash: 0.72, capB: cut < 1 ? bone.pit : bone.hi });
      if (lying) S.lying(pts.slice(3), (t) => thick(0.4 + t * 0.6), lying, { thick: 0.045, seed: seed + i + s, gap: 0.35 });
    }
  }
  if (lying) S.lying(Array.from({ length: 12 }, (_, k) => [-half + (k / 11) * half * 2, y, 0]), 0.19, lying, { thick: 0.07, seed, gap: 0.2 });
}

/** A skull about `r` across, its face to `yaw`: a domed brow, dark sockets, cheekbones, a row of teeth and (with `jaw`) the jaw. */
export function skull(S, at, r, yaw, { bone = FRESH, seed = 1, jaw = true, horns = null, glow = null, pitch = 0 } = {}) {
  const tone = boneTone(bone, seed);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  // Its own axes: f to the front, x to its left, y up.
  const P = (x, y, f) => {
    const y1 = y * cp - f * sp;
    const f1 = f * cp + y * sp;
    return [at[0] + (x * c + f1 * s) * r, at[1] + y1 * r, at[2] + (-x * s + f1 * c) * r];
  };
  const out = (x, y, f) => {
    const a = P(x, y, f);
    return [a[0] - at[0], a[1] - at[1], a[2] - at[2]];
  };
  const face = (pts, o, col, t = null) => S.flat(pts.map((p) => P(...p)), out(...o), col, t);
  // The dome: belts of flat faces, narrower at the front.
  const ring = (y, w, f0, f1) => [[-w * 0.62, y, f1], [w * 0.62, y, f1], [w, y, f1 * 0.45], [w * 0.92, y, f0 * 0.55], [w * 0.45, y, f0], [-w * 0.45, y, f0], [-w * 0.92, y, f0 * 0.55], [-w, y, f1 * 0.45]];
  const rows = [ring(-0.42, 0.52, -0.62, 0.66), ring(-0.08, 0.78, -0.96, 0.8), ring(0.38, 0.8, -0.98, 0.8), ring(0.72, 0.6, -0.72, 0.52), ring(0.9, 0.28, -0.34, 0.2)];
  for (let k = 0; k < 4; k++) for (let j = 0; j < 8; j++) {
    const i = (j + 1) % 8;
    const q = [rows[k][j], rows[k][i], rows[k + 1][i], rows[k + 1][j]];
    const m = q.reduce((a, p) => a.map((v, n) => v + p[n] / 4), [0, 0, 0]);
    face(q, m, tone(0, k * 0.45 - 0.9 + (j < 2 ? 0.3 : 0), k, j), k === 0 ? [0.78, 0.78, 0.95, 0.95] : null);
  }
  face(rows[4], [0, 1, 0], bone.hi);
  // Cheeks and the muzzle.
  face([[-0.44, -0.42, 0.66], [0.44, -0.42, 0.66], [0.4, -0.06, 0.88], [-0.4, -0.06, 0.88]], [0, 0, 1], bone.mid);
  face([[-0.36, -0.62, 0.8], [0.36, -0.62, 0.8], [0.4, -0.24, 0.9], [-0.4, -0.24, 0.9]], [0, 0, 1], bone.mid);
  for (const q of [-1, 1]) {
    face([[q * 0.36, -0.62, 0.8], [q * 0.4, -0.24, 0.9], [q * 0.6, -0.2, 0.4], [q * 0.5, -0.5, 0.3]], [q, -0.2, 0.3], bone.lo);
    // Sockets, set deep: a dark face with a darker heart, a brow over it.
    face([[q * 0.12, -0.02, 0.905], [q * 0.5, 0.02, 0.86], [q * 0.52, 0.32, 0.86], [q * 0.14, 0.3, 0.905]], [0, 0, 1], bone.pit);
    (glow ? glow.S : S).flat([[q * 0.22, 0.08, 0.93], [q * 0.4, 0.1, 0.92], [q * 0.4, 0.22, 0.92], [q * 0.23, 0.22, 0.93]].map((p) => P(...p)), out(0, 0, 1), glow ? glow.color : shade(bone.pit, 0.5));
    face([[q * 0.08, 0.32, 0.96], [q * 0.58, 0.36, 0.86], [q * 0.56, 0.48, 0.82], [q * 0.06, 0.46, 0.9]], [0, 0.4, 1], bone.hi);
    if (horns) S.tube(arc(P(q * 0.6, 0.5, 0), P(q * 1.5, 0.7, -0.2), P(q * 1.5, 1.6, 0.4), 5), (t) => r * 0.2 * (1 - t * 0.85), (t) => mix(horns, 0xe8dcc0, t * 0.7), { sides: 5, seed });
  }
  face([[-0.09, -0.2, 0.925], [0.09, -0.2, 0.925], [0.01, 0.06, 0.93]], [0, 0, 1], bone.pit);
  for (let k = 0; k < 5; k++) {
    if (hash3(k, seed, 7, 604) > 0.88) continue;
    const x = (k - 2) * 0.145;
    face([[x - 0.06, -0.62, 0.83], [x + 0.06, -0.62, 0.83], [x + 0.055, -0.4, 0.89], [x - 0.055, -0.4, 0.89]], [0, 0, 1], shade(bone.hi, 0.92 + (k % 2) * 0.1));
  }
  if (jaw) {
    face([[-0.34, -0.98, 0.72], [0.34, -0.98, 0.72], [0.38, -0.7, 0.8], [-0.38, -0.7, 0.8]], [0, 0, 1], bone.mid);
    face([[-0.38, -0.7, 0.8], [0.38, -0.7, 0.8], [0.5, -0.66, 0.1], [-0.5, -0.66, 0.1]], [0, 1, 0], bone.pit);
    for (const q of [-1, 1]) face([[q * 0.34, -0.98, 0.72], [q * 0.38, -0.7, 0.8], [q * 0.58, -0.5, -0.1], [q * 0.52, -0.86, 0]], [q, -0.2, 0], bone.lo);
  }
}
