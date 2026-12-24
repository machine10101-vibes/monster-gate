/**
 * The gear of the Tomb of Riddles, sculpted at the fine grain of forgeKit.js: gold leaf, lapis, turquoise, carnelian,
 * cedar and written linen, and the sun wherever something burns.
 *
 * Forged from what the tomb's guard were buried in (src/data/catalog.js): the Khopesh of the Watch (sphinxsword), the
 * Scarab Mace in one hand and in two (sphinxhammer, sphinxhammer_twohand), the Sun-Disc Staff (sphinxstaff), the
 * Falconwing Longbow (sphinxbow), the Tooth of the Watch (sphinxdagger) and the Winged Sun Aegis (sphinxset).
 *
 * What Ankharet, the Great Sphinx, drops whole (src/data/pitSphinxGear.js): the Sunset Khopesh, the Obelisk of
 * Judgment, the Wings of Ankharet, the Answered Riddle and the Claw of the Question.
 */
import { hash3 } from '../engine/voxel.js';
import { forge, lit, met, tone, blend, lerp, ease, prof, line, track, wraps, ring, gem, horn, poly, disc } from './forgeKit.js';
import { bow, claw, wrapT, wood } from './forgedBeasts.js';
import { hammer } from './forgedHammers.js';

export const TOMB = {
  goldLo: 0x9a681a, gold: 0xdca22e, goldMid: 0xeebc48, goldHi: 0xffe08a, glint: 0xfff6cc,
  lapisLo: 0x142c74, lapis: 0x2348b0, lapisHi: 0x4a78dc, turqLo: 0x1c867c, turq: 0x2cc0b0, turqHi: 0x8cf0e2,
  carnLo: 0x8a2814, carn: 0xc84e2c, carnHi: 0xf08a58,
  linenLo: 0x9a865e, linen: 0xcdbb8c, linenHi: 0xf0e6c4, ink: 0x3a2c20,
  cedarLo: 0x4a2616, cedar: 0x7a4426, cedarHi: 0xa4663a,
  boneLo: 0x8a744c, bone: 0xdcc89a, boneHi: 0xfaf0d2, sand: 0xc49e68, sandHi: 0xe6cc98, sandLo: 0x8e6c42,
  black: 0x1c1a22, blackHi: 0x3e3a48,
  sun: 0xffc22e, sunHi: 0xfff0a8, sunDeep: 0xe07a12, white: 0xfffdee,
};
const T = TOMB;
export const noise = (x, y, z, s, seed) => hash3(Math.floor(x / s), Math.floor(y / s), Math.floor(z / s), seed);
export const gilt = (x, y, z, k = 1) => met(tone(noise(x, y, z, 2.4, 51) > 0.7 ? T.goldMid : T.gold, (0.94 + noise(x, y, z, 0.9, 52) * 0.12) * k));
/** Sunlight by heat, 0 at the skin to 1 at the core. */
export const shineOf = (h) => lit(h > 0.72 ? T.white : h > 0.44 ? T.sunHi : h > 0.16 ? T.sun : T.sunDeep);
const FANG = horn(T.boneLo, T.bone, T.boneHi, 0);

/** Bands of inlay in a run, `w` to a stone: lapis, carnelian, turquoise, each in a thread of gold. */
const INLAY = [T.lapis, T.carn, T.lapisHi, T.turq];
export const inlay = (a, w = 3) => { const k = wrapT(a, w); return k < 0.55 ? met(T.goldHi) : INLAY[wrapT(Math.floor(a / w), 4)]; };
/** One written sign in a unit cell (u and v 0 to 1), picked by k. */
const SIGNS = [
  (u, v) => Math.abs(Math.hypot(u - 0.5, v - 0.72) - 0.2) < 0.1 || (Math.abs(u - 0.5) < 0.09 && v < 0.56) || (Math.abs(v - 0.46) < 0.08 && Math.abs(u - 0.5) < 0.36),
  (u, v) => Math.abs(v - 0.5 - Math.sin(u * 12) * 0.12) < 0.1 || Math.abs(v - 0.16) < 0.07,
  (u, v) => Math.hypot(u - 0.5, v - 0.5) < 0.12 || Math.abs(Math.hypot((u - 0.5) * 0.9, (v - 0.5) * 1.5) - 0.34) < 0.08,
  (u, v) => (Math.abs(u - 0.3) < 0.09 && v < 0.92) || (Math.abs(v - 0.82) < 0.09 && u > 0.3 && u < 0.8) || (Math.abs(v - 0.44) < 0.08 && u > 0.3 && u < 0.64),
  (u, v) => (Math.abs(v - 0.14) < 0.08 && u > 0.1 && u < 0.9) || Math.abs(u - 0.5) < Math.max(0, 0.36 - Math.abs(v - 0.5) * 0.8) && v > 0.3 && v < 0.94,
];
export const sign = (u, v, k) => SIGNS[Math.floor(hash3(k, 3, 7, 61) * SIGNS.length)](u, v);
/** Linen wound round and round, written on. `s` a coordinate along it, `ang` round it. */
export const linen = (z, ang) => {
  const w = z * 0.42 + ang / (Math.PI * 2), k = Math.floor(w), f = w - k;
  if (f < 0.13) return T.linenLo;
  const u = wrapT(ang * 1.9 + k * 0.7, 1), written = hash3(k, Math.floor(ang * 1.9), 2, 62) > 0.45;
  if (written && f > 0.34 && f < 0.82 && u > 0.3 && u < 0.62) return T.ink;
  return tone(T.linen, 0.9 + hash3(k, 1, 3, 63) * 0.24);
};
const cedar = wood(T.cedarHi, 0.12);
/** The lines of a feather's vane: gold, barred in lapis, tipped in turquoise. */
const VANE = (p, bars = 3) => {
  const b = p.a - Math.abs(p.s) * 1.1, n = wrapT(b, bars * 2.2) / (bars * 2.2);
  if (Math.abs(p.s) < 0.34 && p.t < 0.94) return met(T.goldHi);
  if (p.d < 0.4) return met(T.goldHi);
  if (p.t > 0.84) return T.turq;
  if (p.t > 0.78) return T.carn;
  return n < 0.36 ? (n < 0.06 || n > 0.31 ? T.lapisLo : T.lapis) : met(tone(T.gold, wrapT(b * 1.2, 1) < 0.28 ? 0.82 : 1.06));
};
/** A feather from (x, z) along `dir` (radians from +z toward +x). */
export function feather(f, x, z, dir, len, w, { y = 0, h = 0.5, bend = 0, bars = 3 } = {}) {
  const ex = Math.sin(dir), ez = Math.cos(dir);
  const half = prof([0, w * 0.35], [0.24, w], [0.76, w * 0.92], [0.93, w * 0.62], [1, 0]);
  f.blade({ path: [[x, z], [x + ex * len * 0.5 + ez * bend, z + ez * len * 0.5 - ex * bend], [x + ex * len, z + ez * len]], l: half, r: half, h, bevel: 0.5, cy: y }, (p) => VANE(p, bars));
}
/** The sun on both faces: a disc of beaten gold, rayed and rimmed, `hot` alight in the middle. */
export function sunDisc(f, x, z, r, { h = 1.6, hot = 0.62, rays = 12, y = 0 } = {}) {
  f.slab(x - r, z - r, x + r, z + r, disc(x, z, r), (d) => h * Math.min(1, 0.5 + d * 0.5), (d, yy, px, pz) => {
    const q = 1 - d / r, a = Math.atan2(pz - z, px - x);
    if (q < hot) return shineOf(1.02 - (q / hot) * 0.66);
    if (d < 0.9) return met(T.goldHi);
    if (d < 1.4) return met(T.goldLo);
    return wrapT((a / (Math.PI * 2)) * rays, 1) < 0.34 ? shineOf(0.3) : met(q < hot + 0.08 ? T.goldLo : T.goldMid);
  }, { cy: y });
}
/** A scarab lying on z, seen from above on both faces: head up. `s` is its size. */
export function scarab(f, x, z, s, { y = 0, thick = 4, legs = true } = {}) {
  f.orb(x, y, z - 0.6 * s, 4.4 * s, thick, 5.4 * s, (dx, dy, dz) => {
    if (dz > 0.34) return dz < 0.44 ? met(T.goldHi) : tone(T.lapis, 1.02 + dz * 0.1);
    if (Math.abs(dx) < 0.09) return met(T.gold);
    const rib = wrapT(Math.abs(dx) * 4.6, 1);
    return rib < 0.22 ? T.lapisLo : tone(dx < 0 ? T.lapisHi : T.lapis, 1.04 + dz * 0.12);
  });
  f.orb(x, y, z + 5 * s, 2.8 * s, thick * 0.72, 1.9 * s, (dx, dy, dz) => (Math.abs(Math.abs(dx) - 0.62) < 0.2 && dz > 0 ? T.carn : dz > 0.6 ? met(T.goldHi) : T.lapisHi));
  if (legs) for (const k of [-1, 1]) for (const [a, l, u] of [[4.4, 5, 5.4], [0, 5.6, 0.6], [-4, 5, -5]])
    f.tube([[x + k * 3.4 * s, y, z + a * 0.6 * s], [x + k * (3.4 + l * 0.6) * s, y, z + (a * 0.6 + u * 0.4) * s], [x + k * (2.6 + l * 0.7) * s, y, z + (a * 0.6 + u) * s]], [0.9 * s, 0.5 * s], met(T.gold));
}
/** A cobra rearing: from (x, y, z) up `h`, its hood spread to both faces. */
export function cobra(f, x, y, z, h, s, k) {
  f.tube([[x, y, z], [x + k * 3.4 * s, y, z + h * 0.3], [x + k * 1.6 * s, y, z + h * 0.62], [x + k * 2.4 * s, y, z + h * 0.94], [x + k * 5.4 * s, y, z + h]], (t) => (t < 0.5 ? 1.5 : 1.5 + Math.sin(Math.min(1, (t - 0.5) / 0.4) * Math.PI) * 2.4) * s, (t) => (t > 0.5 && t < 0.88 ? inlay(t * 46, 2.3) : wrapT(t * 24, 1) < 0.3 ? met(T.goldLo) : met(T.goldMid)), { flat: 0.62 });
  f.orb(x + k * 5 * s, y, z + h, 2.5 * s, 1.7 * s, 1.7 * s, (dx, dy, dz) => (Math.abs(dy) > 0.42 && Math.hypot(dx * k - 0.1, dz - 0.2) < 0.32 ? lit(0xff5a30) : met(dz > 0.4 ? T.goldHi : T.gold)));
}
/** A lion's head in gold biting whatever rises out of it along +z: a face on each flat, a mane of lapis round it. */
function lion(f, x, z, s) {
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2, r = 5.4 * s, l = i & 1 ? 1.42 : 1.6;
    f.tube([[x + Math.cos(a) * r * 0.6, 0, z + Math.sin(a) * r * 0.6], [x + Math.cos(a) * r * l, 0, z + Math.sin(a) * r * l * 0.92]], [2 * s, 0.7 * s], (t) => (t > 0.82 ? met(T.goldHi) : i & 1 ? T.lapis : met(T.goldLo)), { curve: false, flat: 1.5 });
  }
  for (const y of [-1, 1]) {
    // Skull, muzzle, nose, cheeks.
    f.orb(x, y * 1.6 * s, z - 0.4 * s, 5.4 * s, 3.4 * s, 5.4 * s, (dx, dy, dz) => {
      const ax = Math.abs(dx);
      if (Math.hypot((ax - 0.44) * 1.1, (dz + 0.2 + (ax - 0.44) * -0.3) * 1.7) < 0.2) return T.black;
      if (Math.hypot((ax - 0.44) * 1.1, (dz + 0.2) * 1.7) < 0.34 || (ax > 0.4 && ax < 0.52 && dz > -0.1 && dz < 0.3)) return T.lapisLo;
      return met(dz < -0.62 ? T.goldHi : tone(T.gold, 1.08));
    });
    for (const k of [-1, 1]) {
      f.orb(x + k * 1.7 * s, y * 4.6 * s, z + 2.4 * s, 2 * s, 1.7 * s, 1.8 * s, (dx, dy, dz) => (wrapT(dx * 2.4 + 0.2, 1) < 0.24 && Math.abs(dz) < 0.3 ? met(T.goldLo) : met(T.goldHi)));
      f.orb(x + k * 5 * s, y * 1.4 * s, z - 4.6 * s, 1.9 * s, 1.5 * s, 1.9 * s, (dx, dy, dz) => (Math.hypot(dx, dz) < 0.5 ? T.carn : met(T.goldHi)));
      f.orb(x + k * 2.3 * s, y * 4.5 * s, z - 1.6 * s, 1 * s, 0.9 * s, 0.7 * s, lit(T.sun));
      f.tube([[x + k * 2 * s, y * 4.2 * s, z + 3.4 * s], [x + k * 1.8 * s, y * 4 * s, z + 7.4 * s]], [0.9 * s, 0.3], (t) => blend(T.bone, T.boneHi, t), { curve: false });
    }
    f.block(x, y * 4.6 * s, z - 0.4 * s, 1 * s, 1 * s, 2.6 * s, met(T.goldHi), 0.6);
    f.block(x, y * 5.8 * s, z + 1.7 * s, 1.3 * s, 0.6 * s, 0.8 * s, T.carnLo, 0.3);
  }
}

/** What the tomb binds its weapons with, in the shape the shared forms ask for. */
const TOMBKIT = {
  ring: T.goldHi, h: 1.6, bevel: 2.6,
  wrap: linen,
  haft: (z, ang) => { const k = wrapT(z, 13); return k < 1.6 ? met(k < 0.5 || k > 1.1 ? T.goldLo : T.goldHi) : cedar(z, ang); },
  teeth: () => [() => 0, () => 0],
  skin: () => (p) => gilt(p.a, p.s, 0),
  // A lotus bud: gold petals round lapis.
  pommel(f, z, s = 1) {
    f.lathe(z - 7 * s, z + 0.4, prof([z - 7 * s, 0.4 * s], [z - 4.4 * s, 2.9 * s], [z - 1.6 * s, 2.5 * s], [z + 0.4, 1.8 * s]), (q, ang) => {
      const u = Math.abs(wrapT(ang * 0.955, 1) - 0.5) * 2, v = (z - q) / (7 * s);
      return v > 0.2 && u < 1.12 - v ? (u > 0.86 - v ? met(T.goldHi) : T.lapis) : v < 0.2 ? met(T.goldHi) : met(T.gold);
    });
  },
  // Two folded wings of gold either side of a small sun.
  guard(f, z, s = 1) {
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) feather(f, k * 2 * s, z + (1.6 - i * 1.1) * s, k * (1.18 + i * 0.16), (14.6 - i * 2.2) * s, 2 * s, { y: (i & 1 ? 0.7 : -0.7) * s, h: 0.8, bend: -k * 1.6 * s, bars: 2 });
    f.orb(0, 0, z, 4.2 * s, 3.4 * s, 3.8 * s, (dx, dy, dz) => (Math.hypot(dx, dz) < 0.5 ? shineOf(0.75 - Math.hypot(dx, dz) * 0.7) : Math.hypot(dx, dz) < 0.64 ? met(T.goldLo) : met(T.goldMid)));
  },
  collar(f, z0, z1) { f.lathe(z0, z1, prof([z0, 2.4], [(z0 + z1) / 2, 3.6], [z1, 3]), (z) => inlay(z, 2.1)); },
};
/** Falcon's plumage along the back of a limb of a bow: k is the limb. */
const wingOn = (f, at, k, ts, lens, w, lean) => ts.forEach((t, i) => { const q = at(t); feather(f, q.x + 1.2, q.z, k > 0 ? lean - t * 0.5 : Math.PI - lean + t * 0.5, lens[i], w, { y: i & 1 ? 0.8 : -0.8, h: 0.6, bend: -k * 1.4 }); });

export const FORGED_TOMB = {
  // The Khopesh of the Watch: a straight neck, then the hook; lapis down the spine, a fang at the guard.
  sphinxsword() {
    const f = forge({ x: 26, y: 8, z: [-19, 104] });
    const path = [[0, 13], [-1, 32], [1, 46], [11, 60], [15.4, 74], [10, 88], [0, 97]];
    f.blade({ path, l: prof([0, 2.8], [0.3, 2.4], [0.44, 2.6], [0.8, 2.6], [1, 1]), r: prof([0, 2.8], [0.3, 2.4], [0.42, 3.2], [0.62, 5], [0.9, 4.2], [1, 0]), h: 1.7, bevel: (t, side) => (side > 0 && t > 0.34 ? 4 : 1) }, (p) => {
      const cut = p.t > 0.36;
      if (cut && p.side > 0 && p.d < 3) return p.d < 0.55 ? lit(T.sunHi) : met(blend(T.glint, T.goldHi, p.d / 3));
      if (cut && p.side > 0 && p.d < 3.5) return met(T.goldLo);
      if (p.d < 0.6) return met(T.goldHi);
      const s = p.s + (cut ? 0.5 : 0);
      if (Math.abs(s) < 1.15 && p.t > 0.05 && p.t < 0.94) return Math.abs(s) > 0.85 ? met(T.goldLo) : p.t < 0.34 ? inlay(p.a, 3.2) : tone(T.lapis, wrapT(p.a, 2.6) < 0.4 ? 0.7 : 1.1);
      return gilt(p.a, p.s, 0);
    });
    // The fang, and the collar the neck stands in.
    f.lathe(9, 17, prof([9, 3], [13, 4.4], [17, 3.2]), (z) => inlay(z + 1, 2), { flat: 0.86 });
    claw(f, [[2, 0, 13], [8, 0, 13.4], [11, 0, 20], [9.6, 0, 26]], 2.4, T.boneLo, T.bone, T.boneHi); ring(f, 12, 2.6, T.goldHi, { cx: 4.4, w: 1 });
    claw(f, [[-2, 0, 12], [-7, 0, 11], [-9.4, 0, 5]], 1.9, T.goldLo, T.gold, T.goldHi);
    f.lathe(-6, 9.4, (z) => 1.95 + Math.sin(((z + 6) / 15.4) * Math.PI) * 0.25, linen);
    ring(f, -5.6, 2, T.goldHi, { w: 0.9 }); ring(f, 9, 2, T.goldHi, { w: 0.9 });
    TOMBKIT.pommel(f, -6.2, 1);
    return f.done();
  },

  // The Scarab Mace: a lapis beetle in a cage of gold, wing cases lifting, the sun between its forelegs.
  sphinxhammer: hammer(TOMBKIT, (f) => {
    const Z = 45;
    // The body in the round, and the hoops of the cage.
    f.orb(0, 0, Z, 9.4, 8.4, 11, (dx, dy, dz) => {
      if (dz > 0.42) return dz < 0.5 ? met(T.goldHi) : tone(T.lapisHi, 0.96 + dz * 0.1);
      if (Math.abs(dx) < 0.07) return met(T.gold);
      return wrapT(Math.abs(dx) * 4.4, 1) < 0.2 ? T.lapisLo : tone(dx < 0 ? T.lapisHi : T.lapis, 1 + dz * 0.12);
    });
    f.orb(0, 0, Z + 11, 6, 5.4, 4, (dx, dy, dz) => (Math.abs(Math.abs(dx) - 0.6) < 0.18 && Math.abs(dy) > 0.4 ? T.carn : dz > 0.5 ? met(T.goldHi) : T.lapis));
    for (const z of [Z - 6, Z + 4.6]) f.lathe(z - 1, z + 1, 10.6 * Math.sqrt(1 - ((z - Z) / 13) ** 2), (q, ang, k) => (k > 0.82 ? met(Math.abs(q - z) > 0.6 ? T.goldLo : T.goldHi) : null), { flat: 0.9 });
    // Wing cases, half open, and the gauze under them.
    for (const k of [-1, 1]) {
      f.blade({ path: [[k * 5, Z + 6], [k * 13, Z + 1], [k * 17, Z - 9], [k * 15, Z - 18]], l: prof([0, 2.4], [0.4, 5.4], [1, 0]), r: prof([0, 2.4], [0.4, 5.4], [1, 0]), h: 1.5, bevel: 3 }, (p) => (p.d < 0.9 ? met(T.goldHi) : p.d < 1.4 ? met(T.goldLo) : wrapT(p.s, 2.2) < 0.4 ? T.lapisLo : tone(p.s * k > 0 ? T.lapisHi : T.lapis, 1.05)));
      for (let i = 0; i < 3; i++) feather(f, k * 6, Z - 2 - i * 2, k * (2.02 + i * 0.26), 16 - i * 2, 2, { y: i & 1 ? 1.4 : -1.4, h: 0.5, bars: 2 });
      f.tube([[k * 6, 0, Z + 8], [k * 11, 0, Z + 13], [k * 9.6, 0, Z + 20], [k * 6.4, 0, Z + 23]], [1.9, 1], (t) => met(wrapT(t * 7, 1) < 0.24 ? T.goldLo : T.goldMid));
    }
    sunDisc(f, 0, Z + 21, 7, { h: 2.6 });
    // Four flanges stand behind it, one to each side.
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)); f.fill(-13, -13, Z - 17, 13, 13, Z - 7, (x, y, z) => { const r = x * c + y * s, w = Math.abs(x * s) + Math.abs(y * c), v = (z - Z + 17) / 10; return w < 0.95 && r > 1 && r < 4 + Math.sin(v * Math.PI) * 6 ? (r > 2.8 + Math.sin(v * Math.PI) * 6 ? met(T.goldHi) : w > 0.6 ? met(T.gold) : T.turq) : null; }); }
    TOMBKIT.collar(f, 24, 31);
  }),

  // The same in two hands: a drum of gold with the beetle on both cheeks, the sun over it and wings lifting off the ends.
  sphinxhammer_twohand() {
    const K = 2, Z = 88, f = forge({ K, x: 40, y: 17, z: [-20, 134] });
    f.lathe(-12, Z - 8, 2.3, TOMBKIT.haft);
    for (const [a, c] of [[-9, 16], [30, 50]]) { f.lathe(a, c, 2.75, linen); ring(f, a, 2.6, T.goldHi); ring(f, c, 2.6, T.goldHi); }
    TOMBKIT.pommel(f, -10.6, 1.3);
    f.fill(-24, -12, Z - 12, 24, 12, Z + 12, (x, y, z) => {
      const a = Math.abs(x), r = Math.hypot(y, z - Z), ang = Math.atan2(y, z - Z);
      const R = a > 21.6 ? 11.4 - (a - 21.6) * 1.2 : a > 17 ? 11.4 : a > 15.4 ? lerp(9.6, 11.4, (a - 15.4) / 1.6) : 9.6 + Math.max(0, 1 - a / 9) * 0.8;
      if (a > 23.4 || r > R) return null;
      if (a > 22.4) return r < 6.6 ? shineOf(1 - r / 6.6) : r < 7.6 ? met(T.goldLo) : wrapT(ang * 2.55, 1) < 0.3 ? T.lapis : met(T.goldMid);
      if (R - r > 1.2) return met(T.gold);
      if (a > 17) return Math.abs(a - 19.4) < 1.3 ? inlay(ang * 11 + 40, 3) : met(T.goldHi);
      if (a > 12.6) return wrapT(ang * 3.18, 1) < 0.5 ? T.turq : T.lapis;
      if (a > 11.8) return met(T.goldHi);
      const u = wrapT(ang * 9.6 + 200, 6) / 6, v = (x + 12) / 6;
      return sign(u, wrapT(v, 1), Math.floor((ang * 9.6 + 200) / 6) * 7 + Math.floor(v)) && Math.abs(y) < 7.4 ? T.lapisLo : gilt(x, y, z);
    });
    for (const y of [-1, 1]) scarab(f, 0, Z - 0.6, 1.5, { y: y * 9.6, thick: 3.6 });
    for (const k of [-1, 1]) for (let i = 0; i < 5; i++) feather(f, k * (13 + i * 0.4), Z + 8 - i * 0.6, k * (0.34 + i * 0.25), 27 - i * 2.6, 2.7, { y: i & 1 ? 1.2 : -1.2, h: 0.8, bend: k * 3 });
    for (const k of [-1, 1]) f.tube([[k * 2, 0, Z + 9], [k * 9, 0, Z + 14], [k * 9.4, 0, Z + 22]], [2.4, 0.5], horn(T.goldLo, T.gold, T.goldHi, 5));
    sunDisc(f, 0, Z + 21, 9, { h: 3 });
    f.lathe(Z - 20, Z - 8, prof([Z - 20, 2.6], [Z - 14, 5], [Z - 8, 6]), (z) => inlay(z, 2.4));
    return f.done({ size: (0.015 / K) * 0.86 });
  },

  // The Sun-Disc Staff: two cobras rearing either side of a disc of beaten gold that is never in shadow.
  sphinxstaff() {
    const f = forge({ K: 2.2, x: 22, y: 12, z: [-31, 136] });
    f.lathe(-20, 90, 1.95, TOMBKIT.haft);
    f.lathe(-7, 31, 2.35, linen);
    for (const z of [-7.4, 11.4, 31.4]) ring(f, z, 2, T.goldHi, { w: 1 });
    f.lathe(-30, -19, line([-30, 0.4], [-22, 2.6], [-19, 2.2]), (z) => (z > -21 ? T.lapis : met(T.goldHi)));
    // Written gold between two hoops of inlay, then a lotus that opens under the snakes.
    f.lathe(56, 70, 2.5, (z, ang) => (sign(wrapT(ang * 1.27, 1), wrapT((z - 56) / 4.6, 1), Math.floor(ang * 1.27) + Math.floor((z - 56) / 4.6) * 5) ? T.lapisLo : met(T.goldMid)));
    for (const z of [55, 71]) ring(f, z, 2.3, T.goldHi, { w: 1 });
    f.lathe(80, 95, prof([80, 2.2], [86, 3.6], [95, 7.4]), (z, ang) => { const u = Math.abs(wrapT(ang * 1.273, 1) - 0.5) * 2, v = (z - 80) / 15; return u < 1.2 - v ? (u > 0.94 - v ? met(T.goldHi) : v > 0.6 ? T.turq : T.lapis) : met(T.gold); });
    for (const k of [-1, 1]) cobra(f, k * 4.4, 0, 90, 34, 1.24, k);
    sunDisc(f, 0, 113, 10.6, { h: 2.6, hot: 0.7, rays: 16 });
    f.tube([[0, 0, 92], [0, 0, 103]], [3.4, 2], met(T.goldMid));
    // The horns that hold it.
    for (const k of [-1, 1]) f.tube([[k * 3, 0, 101], [k * 11.6, 0, 106], [k * 13, 0, 118], [k * 8, 0, 129]], [1.8, 0.35], (t) => met(t > 0.7 ? T.glint : wrapT(t * 11, 1) < 0.2 ? T.goldLo : T.goldHi));
    return f.done({ whole: true });
  },

  // The Falconwing Longbow: cedar and horn, a gold wing laid along the back of each limb.
  sphinxbow: bow(TOMBKIT, {
    glowString: true, string: T.sunHi, limb: [[1, 4], [2.6, 18], [-6, 38], [-14, 54]], l: prof([0, 2.2], [0.5, 2.6], [1, 0]), r: prof([0, 2.2], [0.5, 2.6], [1, 0]),
    skin: (p) => (p.t > 0.7 ? blend(T.boneLo, T.boneHi, (p.t - 0.7) * 3.3) : p.t > 0.66 ? met(T.goldHi) : wrapT(p.a, 15) < 2 ? inlay(p.a, 1) : tone(T.cedarHi, 0.88 + Math.sin(p.s * 2.4 + Math.sin(p.a * 0.2) * 2) * 0.14)),
    extra: (f, at, b, k) => { wingOn(f, at, k, [0.1, 0.2, 0.3, 0.4, 0.5], [25, 24, 21, 17, 13], 2.1, 0.72); f.orb(3.4, 0, 9.4 * k, 2.8, 2.6, 2.6, (dx, dy, dz) => (Math.abs(dz) < 0.2 ? met(T.goldLo) : met(T.goldHi))); claw(f, [[-12.6, 0, 51 * k], [-9, 0, 55.4 * k], [-10.8, 0, 58 * k]], 1.2, T.goldLo, T.gold, T.goldHi); },
    riser: (f) => sunDisc(f, 4.6, 0, 4.4, { h: 2.8 }),
  }),

  // The Tooth of the Watch: a jackal's fang capped in gold, a scarab at the guard.
  sphinxdagger() {
    const f = forge({ K: 3, x: 20, y: 9, z: [-16, 54] });
    f.tube([[0, 0, 12], [-3, 0, 25], [-1, 0, 39], [7, 0, 51]], (t) => lerp(4.8, 0.3, t ** 1.2), (t, q, x, y, z, side) => (side > 0 && q > 0.78 && t > 0.08 ? T.boneHi : side > 0 && q > 0.6 && t > 0.08 ? tone(T.bone, 0.86) : tone(FANG(t, q, x, y, z, side), 0.96 + (Math.sin(Math.atan2(y, x) * 7) > 0.6 ? -0.08 : 0.04) * (1 - t))), { flat: 0.76 });
    f.lathe(8, 19, prof([8, 3], [12, 6.2], [17.4, 5.8], [19, 5.4]), (z, ang) => (z > 17.4 ? met(T.goldHi) : wrapT(ang * 1.273 + 0.5, 1) < 0.1 ? met(T.goldLo) : z > 15.6 ? inlay(ang * 6 + 30, 2.4) : gilt(z, ang * 4, 0)), { flat: 0.8 });
    for (const y of [-1, 1]) scarab(f, 0, 10.6, 0.92, { y: y * 3.6, thick: 2.4 });
    for (const k of [-1, 1]) claw(f, [[k * 4, 0, 10], [k * 8.6, 0, 10], [k * 11, 0, 14.6]], 1.6, T.goldLo, T.gold, T.goldHi);
    f.lathe(-5, 7.6, (z) => 1.85 + Math.sin(((z + 5) / 12.6) * Math.PI) * 0.3, linen);
    ring(f, -4.8, 1.9, T.goldHi, { w: 0.8 }); ring(f, 7.4, 1.9, T.goldHi, { w: 0.8 });
    TOMBKIT.pommel(f, -5, 0.86);
    return f.done();
  },

  /* ------------------------------ what the Great Sphinx drops ------------------------------ */

  // The Sunset Khopesh: a long gold blade that runs straight and then hooks round like a setting sun.
  ankharetgreatsword() {
    const f = forge({ K: 2.2, x: [-22, 34], y: 9, z: [-31, 130] });
    const path = [[0, 16], [-1.6, 44], [0, 62], [12, 78], [20, 95], [14, 112], [-2, 123]];
    f.blade({ path, l: prof([0, 4.6], [0.3, 4], [0.45, 3.8], [0.8, 3.6], [1, 1]), r: prof([0, 4.6], [0.3, 4], [0.42, 5.4], [0.64, 8.4], [0.9, 6], [1, 0]), h: (t) => lerp(2.5, 1.7, t), bevel: (t, side) => (side > 0 && t > 0.33 ? 5 : 1.4) }, (p) => {
      const cut = p.t > 0.34;
      // The light runs along the whole of the outer edge.
      if (cut && p.side > 0 && p.d < 3.6) return p.d < 1.5 ? shineOf(1.05 - p.d * 0.4) : p.d < 2 ? met(T.goldLo) : met(T.glint);
      if (p.d < 0.7) return met(T.goldHi);
      const s = p.s + (cut ? 1 : 0);
      if (Math.abs(s) < 2.1 && p.t > 0.05 && p.t < 0.93) {
        if (Math.abs(s) > 1.6) return met(Math.abs(s) > 1.85 ? T.goldLo : T.goldHi);
        // Lapis and carnelian down the spine; signs cut in the straight of it.
        if (p.t < 0.32) return sign(clampU((s + 1.6) / 3.2), wrapT(p.a / 4, 1), Math.floor(p.a / 4)) ? met(T.goldHi) : T.lapis;
        const k = wrapT(p.a + Math.abs(s) * 0.9, 5);
        return k < 0.6 ? met(T.goldHi) : k < 3 ? tone(T.lapis, 1.06) : k < 3.5 ? met(T.goldHi) : T.carn;
      }
      const ray = wrapT(p.a - p.s * 0.5, 7);
      return cut && p.s > 1 && ray < 0.7 ? met(T.goldLo) : gilt(p.a, p.s, 0);
    });
    // A hook at the back where the curve begins, as on the old ones.
    f.tube([[-3, 0, 60], [-9, 0, 63], [-11, 0, 70]], [2.4, 0.35], horn(T.goldLo, T.gold, T.glint, 0));
    f.lathe(-18, 7, (z) => 2.15 + Math.sin(((z + 18) / 25) * Math.PI) * 0.2, linen);
    for (const z of [-17.6, -6.4, 6.6]) ring(f, z, 2.1, T.goldHi, { w: 1 });
    // The lion that bites the blade, and the wings behind its ears.
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) feather(f, k * 4, 11 + i * 0.9, k * (1.5 - i * 0.2), 17 - i * 1.6, 2.2, { y: i & 1 ? 1 : -1, h: 0.8, bend: -k * 2 });
    f.lathe(6, 11, 3.6, met(T.goldHi));
    lion(f, 0, 14, 1.28);
    TOMBKIT.pommel(f, -18.4, 1.34);
    return f.done();
  },

  // The Obelisk of Judgment: pale stone capped in gold at both ends, a scale cut in one face, a feather in the other.
  ankharetmaul() {
    const K = 2, Z = 98, f = forge({ K, x: 42, y: 16, z: [-24, 124] });
    f.lathe(-12, Z - 8, 2.3, (z, ang) => { const k = wrapT(z, 20); return k < 3 ? (k < 0.7 || k > 2.3 ? met(T.goldHi) : T.lapis) : wrapT(z / 9 + ang / (Math.PI * 2), 1) < 0.16 ? met(T.goldHi) : cedar(z, ang); });
    f.lathe(-8, 18, 2.8, linen); f.lathe(50, 66, 2.8, linen);
    for (const z of [-8.4, 18.4, 49.6, 66.4]) ring(f, z, 2.6, T.goldHi, { w: 1.1 });
    TOMBKIT.pommel(f, -10.4, 1.3);
    // The scale, on one cheek: beam, post, two pans, a heart in one.
    const scale = (x, z) => (Math.abs(x) < 0.7 && z > -6 && z < 6) || (Math.abs(z - 4.4) < 0.6 && Math.abs(x) < 9) || (Math.abs(z + 6) < 0.7 && Math.abs(x) < 3.4) || (Math.abs(Math.abs(x) - 8.4 - (z - 4.4) * 0.3) < 0.44 && z < 4.4 && z > -1.6) || (Math.abs(Math.abs(x) - 8.4 + (z - 4.4) * 0.3) < 0.44 && z < 4.4 && z > -1.6) || (Math.abs(z + 2.2) < 0.7 && Math.abs(Math.abs(x) - 8.4) < 3) || Math.hypot(x + 8.4, z + 0.3) < 1.3;
    const quill = (x, z) => { const t = (x + 9) / 18, w = Math.sin(Math.min(1, t * 1.06 + 0.06) * Math.PI * 0.92) * 3.6; return t > 0 && t < 1.06 && (Math.abs(z - Math.sin(t * 2.4) * 1.6) < 0.5 || (t > 0.2 && t < 1 && Math.abs(z - Math.sin(t * 2.4) * 1.6) < w && wrapT(x + Math.abs(z) * 0.9, 1.7) < 0.9)); };
    // A shaft of stone, square, that swells to one end; pointed in gold at both.
    f.fill(-38, -11, Z - 12, 38, 11, Z + 12, (x, y, z) => {
      const w = lerp(7.6, 9.2, (x + 25) / 50), dy = Math.abs(y), dz = Math.abs(z - Z), a = Math.abs(x);
      const W = a > 25 ? (x > 0 ? 9.2 : 7.6) * (1 - (a - 25) / 12) : w;
      const m = Math.max(dy, dz);
      if (a > 37 || m > W) return null;
      if (a > 25) return a > 26 && W - m < 1.1 ? shineOf(0.34 + (a - 25) / 14 + (dy > dz ? 0.1 : -0.06)) : met(T.goldHi);
      if (a > 22.4) return W - m < 0.9 ? (Math.abs(a - 23.7) < 0.5 ? T.lapis : met(T.goldHi)) : met(T.gold);
      const face = dy >= dz, u = x, v = z - Z;
      if (W - m < 0.8) {
        if (Math.min(W - dy, W - dz) < 0.8 && W - Math.min(dy, dz) < 1) return T.sandHi;
        if (face && a > 5 && a < 21.6) { if (a < 5.8 || a > 21 || Math.abs(v) > 7) return Math.abs(v) < 7.4 ? T.sandLo : T.sandHi; const c = (x - Math.sign(x) * 13.4) * (x < 0 ? 1.55 : 1.24); if (x < 0 ? scale(c, v * 1.1) : quill(c, v * 1.1)) return lit(x < 0 ? T.sun : 0x20b8a4); }
        else if (!face && Math.abs(y) < 5) { const p = wrapT(u + 60, 5) / 5, q = (y + 4.4) / 8.8; if (q > 0 && q < 1 && sign(q, p, Math.floor((u + 60) / 5) + 90)) return T.lapisLo; }
      }
      return tone(noise(x, y, z, 3.6, 71) > 0.62 ? T.sandHi : 0xd6b884, 0.92 + noise(x, y, z, 0.8, 72) * 0.12);
    });
    // The yoke of gold that carries it.
    f.fill(-6, -13, Z - 13, 6, 13, Z + 13, (x, y, z) => { const m = Math.max(Math.abs(y), Math.abs(z - Z)); return m > 8 && m < 10.8 && Math.abs(x) < 4.4 ? (Math.abs(x) > 3.6 || m > 10.2 && Math.abs(x) < 0.6 ? met(T.goldHi) : m > 10 ? (Math.abs(Math.abs(x) - 2.2) < 0.9 ? T.lapis : met(T.gold)) : met(T.gold)) : null; });
    sunDisc(f, 0, Z + 14, 5.4, { h: 2.4 });
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) feather(f, k * 3, Z + 13, k * (1.42 - i * 0.24), 17 - i * 2, 2, { y: i & 1 ? 1 : -1, h: 0.7, bend: -k * 2.4 });
    f.lathe(Z - 20, Z - 9, prof([Z - 20, 2.7], [Z - 14, 4.8], [Z - 9, 5.6]), (z) => inlay(z, 2.2));
    return f.done({ size: (0.015 / K) * 0.86 });
  },

  // The Wings of Ankharet: the limbs are two gold wings, sweeping back from a sun set in the grip.
  ankharetbow: bow(TOMBKIT, {
    whole: true,
    glowString: true, string: T.white, grip: 6, limb: [[1, 4], [6.4, 16], [1, 36], [-14, 54]], l: prof([0, 2.4], [0.4, 2.8], [1, 0]), r: prof([0, 2.4], [0.4, 2.8], [1, 0]), h: (t) => lerp(2.5, 1, t),
    skin: (p) => (Math.abs(p.s) < 0.7 * Math.min(1, p.w / 1.6) ? inlay(p.a, 2.8) : p.d < 0.5 ? met(T.glint) : gilt(p.a, p.s, 0)),
    extra: (f, at, b, k) => {
      // Primaries out past the limb, then two rows of coverts.
      const n = 8;
      for (let i = 0; i < n; i++) { const t = 0.08 + i * 0.105, q = at(t); feather(f, q.x + 0.4, q.z, (k > 0 ? 1 : -1) * 0 + (k > 0 ? 1.02 - i * 0.13 : Math.PI - 1.02 + i * 0.13), 16 + Math.sin((i / (n - 1)) * Math.PI) * 7 - i * 0.8, 2.3, { y: i & 1 ? 0.9 : -0.9, h: 0.6, bend: -k * 2.2 }); }
      for (let i = 0; i < 6; i++) { const q = at(0.07 + i * 0.12); feather(f, q.x, q.z, k > 0 ? 1.06 - i * 0.14 : Math.PI - 1.06 + i * 0.14, 9.6 - i * 0.7, 1.9, { y: i & 1 ? 1.7 : -1.7, h: 0.6, bars: 1.6 }); }
      claw(f, [[-12.6, 0, 51 * k], [-8.6, 0, 55.4 * k], [-10.8, 0, 58.2 * k]], 1.4, T.goldLo, T.gold, T.glint);
    },
    riser: (f) => { sunDisc(f, 4, 0, 6.4, { h: 3.4, hot: 0.66 }); for (const k of [-1, 1]) f.tube([[4, 0, 6 * k], [10, 0, 6.6 * k], [12, 0, 1.6 * k]], [1.3, 0.4], met(T.goldHi)); },
  }),

  // The Answered Riddle: an ankh of gold on a staff of lapis, a small sun in the loop of it between two wings.
  ankharetstaff() {
    const f = forge({ K: 2.2, x: 30, y: 12, z: [-33, 146] });
    // Lapis, with the question cut down it in gold.
    f.lathe(-21, 92, 2.05, (z, ang) => { const k = wrapT(z, 16); if (k < 2.2) return met(k < 0.6 || k > 1.6 ? T.goldLo : T.goldHi); const u = wrapT(ang * 0.955, 1), v = (k - 2.2) / 4.6; return sign(u, wrapT(v, 1), Math.floor(z / 16) * 11 + Math.floor(v) + Math.floor(ang * 0.955) * 5) ? met(T.goldHi) : tone(T.lapis, 0.9 + noise(z, ang * 2, 0, 1.4, 73) * 0.22); });
    f.lathe(-7, 31, 2.4, linen);
    for (const z of [-7.4, 11.4, 31.4]) ring(f, z, 2.1, T.goldHi, { w: 1 });
    f.lathe(-32, -20, line([-32, 0.4], [-24, 3], [-20, 2.4]), (z) => (z > -23 ? inlay(z, 1.4) : met(T.goldHi)));
    f.lathe(82, 94, prof([82, 2.4], [88, 4.6], [94, 3.2]), (z) => inlay(z, 2.2));
    // Wings, spread from the arms of the cross.
    for (const k of [-1, 1]) {
      for (let i = 0; i < 6; i++) feather(f, k * (4 + i * 0.8), 108 - i * 0.6, k * (0.72 + i * 0.22), 26 - i * 2.2, 2.4, { y: i & 1 ? 1 : -1, h: 0.7, bend: -k * 2.6 });
      for (let i = 0; i < 4; i++) feather(f, k * 4, 108 - i * 0.8, k * (0.86 + i * 0.28), 12 - i, 2, { y: i & 1 ? 1.9 : -1.9, h: 0.6, bars: 1.6 });
    }
    // The ankh.
    const shaftW = (z) => lerp(3.4, 2.2, ease(92, 104, z));
    f.slab(-16, 90, 16, 146, (x, z) => {
      const loop = Math.abs(Math.hypot(x / 0.78, (z - 126) / (z < 126 ? 1.28 : 1)) - 12.6) - 2.6;
      const post = Math.max(Math.abs(x) - shaftW(z), 90 - z, z - 112);
      const arm = Math.max(Math.abs(z - 107.6) - lerp(2, 3.4, Math.min(1, Math.abs(x) / 12)), Math.abs(x) - 13);
      return Math.min(loop, post, arm);
    }, (d) => 1.4 + Math.min(1.5, d * 0.9), (d, y, x, z) => (d < 0.6 ? met(T.glint) : d > 1.5 && Math.abs(y) > 1.6 ? (wrapT(Math.atan2(z - 120, x) * 5.1 + (z < 112 ? z * 0.5 : 0), 1) < 0.16 ? met(T.goldHi) : T.lapis) : gilt(x, y, z)));
    for (const y of [-1, 1]) scarab(f, 0, 107.4, 0.9, { y: y * 3, thick: 2.2, legs: false });
    // The sun it holds, and what comes off it.
    f.orb(0, 0, 127, 5.4, 5.2, 5.6, (dx, dy, dz, x, y, z) => shineOf(1.05 - Math.hypot(dx, dz) * 0.8 + (noise(x, y, z, 1.6, 74) - 0.5) * 0.3));
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.39; f.tube([[Math.cos(a) * 5, 0, 127 + Math.sin(a) * 5], [Math.cos(a) * 8, 0, 127 + Math.sin(a) * 9.6]], [0.9, 0.4], lit(T.sun), { curve: false }); }
    return f.done({ whole: true });
  },

  // The Claw of the Question: sheathed in gold down its back, honed inside the hook, set in a lion's paw.
  ankharetdagger() {
    const f = forge({ K: 3, x: 24, y: 10, z: [-18, 57] });
    f.tube([[0, 0, 12], [-6, 0, 24], [-5, 0, 40], [9, 0, 52]], (t) => lerp(5.6, 0.3, t ** 1.3), (t, q, x, y, z, side) => {
      const rr = lerp(5.6, 0.3, t ** 1.3), off = Math.sign(side) * Math.sqrt(Math.max(0, (q * rr) ** 2 - y * y));
      if (off > rr * 0.6 && t > 0.06) return off > rr * 0.8 ? shineOf(0.9 - t * 0.2) : T.boneHi;
      if (off < -rr * 0.1 && t < 0.84) { const e = off / rr + 0.1; return e > -0.14 ? met(T.glint) : wrapT(t * 11, 1) < 0.18 ? T.lapis : met(tone(T.gold, 0.94 + noise(x, y, z, 0.8, 75) * 0.2)); }
      return tone(blend(T.boneLo, T.bone, 0.3 + t), 0.98 + (Math.sin(Math.atan2(y, off) * 8) > 0.6 ? -0.1 : 0.03));
    }, { flat: 0.74 });
    // The paw: four toes of gold, a pad of lapis under each.
    f.orb(0, 0, 9, 6.8, 5.4, 4.6, (dx, dy, dz, x, y, z) => (Math.abs(dy) > 0.5 && Math.hypot(dx, dz * 0.8) < 0.42 ? T.lapisHi : met(tone(T.gold, 0.96 + noise(x * 0.5, y, z * 0.4, 0.8, 76) * 0.18))));
    for (const [x, z] of [[-6, 11.4], [-2.4, 14], [2.6, 14], [6.2, 11.2]]) for (const y of [-2.6, 2.6]) {
      f.orb(x, y, z, 2.3, 2.1, 3, (dx, dy, dz) => (Math.abs(dy) > 0.5 && dz < 0.1 && Math.abs(dx) < 0.6 ? T.lapisHi : met(dz > 0.4 ? T.goldHi : T.goldMid)));
      claw(f, [[x, y, z + 1.6], [x * 1.1, y * 1.3, z + 4.4], [x * 1.2, y * 1.1, z + 6.4]], 0.9, T.boneLo, T.bone, T.boneHi);
    }
    // Plaited linen, and a sun for a pommel.
    f.lathe(-5.6, 6, 1.95, wraps.cross(T.linenHi, T.linenLo, T.linen, 3.4));
    ring(f, -5.2, 2, T.goldHi, { w: 0.9 }); ring(f, 5.4, 2, T.goldHi, { w: 0.9 });
    f.lathe(-7, -5, 1.6, met(T.goldHi)); sunDisc(f, 0, -11, 4.6, { h: 2.2 });
    return f.done();
  },
};
function clampU(u) { return Math.max(0, Math.min(1, u)); }

/** The Winged Sun Aegis: cedar faced in gold, a scarab holding up the sun, a wing folded down each flank. Flat, face up on +y, its top toward -z. */
export function wingedSunAegis() {
  const K = 2, f = forge({ K, x: 30, y: [-1, 14], z: [-38, 36] });
  // Tall, round-headed, square at the foot, as the guard carried.
  const shape = (x, z) => { const ax = Math.abs(x), w = 17.4 + (z + 10) * 0.045; return z < -12 ? Math.hypot(ax / w, (z + 12) / 21) * 17.4 - 17.4 : Math.max(ax - w, z - 29); };
  f.fill(-22, 0, -36, 22, 8, 32, (x, y, z) => {
    const d = -shape(x, z), ax = Math.abs(x);
    if (d <= 0) return null;
    const rim = d < 2.6, h = rim ? 4.2 : 3 + 1.2 * (1 - (x / 20) ** 2);
    if (y > h) return null;
    if (h - y > 0.9) return y < 1 ? T.cedarLo : T.cedar;
    if (rim) return d < 0.6 || d > 2.1 ? met(T.goldHi) : inlay((Math.abs(z) > 28 ? x : z) + 90, 3.6);
    if (d < 3.2) return met(T.goldLo);
    // Beaten gold, rayed out from the sun; signs in a column down the foot.
    if (ax < 3.4 && z > 11 && z < 27) { const v = (z - 11) / 5.3; return ax > 2.9 ? met(T.goldLo) : sign(clampU((x + 2.9) / 5.8), 1 - wrapT(v, 1), Math.floor(v) + 3) ? T.lapisLo : met(T.goldMid); }
    const a = Math.atan2(x, -(z + 16));
    return wrapT(a * 4.2, 1) < 0.12 ? met(T.goldLo) : gilt(x, 0, z, 0.96 + noise(x, 0, z, 5, 77) * 0.1);
  });
  // Wings down either flank: three rows, the longest outside.
  const one = (x, z, dir, len, w, y, bend, bars) => {
    const ex = Math.sin(dir), ez = Math.cos(dir), half = prof([0, w * 0.4], [0.24, w], [0.76, w * 0.92], [0.93, w * 0.62], [1, 0]);
    f.blade({ path: [[x, z], [x + ex * len * 0.5 + ez * bend, z + ez * len * 0.5 - ex * bend], [x + ex * len, z + ez * len]], l: half, r: half, h: 0.8, bevel: 0.6, cy: y }, (p) => VANE(p, bars));
  };
  for (const k of [-1, 1]) {
    for (let i = 0; i < 7; i++) one(k * (5.6 + i * 1.5), -7 - i * 1.7, k * (0.05 + i * 0.045), 31 - i * 1.5, 2.1, 5 + (i & 1) * 0.6, k * 2, 3);
    for (let i = 0; i < 6; i++) one(k * (5 + i * 1.6), -8 - i * 1.9, k * (0.12 + i * 0.06), 16.4 - i * 0.6, 1.9, 6.3 + (i & 1) * 0.5, k * 1.2, 2);
    // The shoulder of the wing.
    f.tube([[k * 4, 6, -7], [k * 10, 7, -14], [k * 15.4, 6.4, -20], [k * 17, 5, -14]], [2.3, 1.3], (t) => (wrapT(t * 13, 1) < 0.2 ? met(T.goldLo) : wrapT(t * 13, 1) < 0.62 ? T.turq : met(T.goldHi)));
  }
  // The scarab, and the sun it carries.
  f.orb(0, 4, 0, 6.6, 6, 8.6, (dx, dy, dz) => (dz < -0.36 ? (dz > -0.46 ? met(T.goldHi) : T.lapisHi) : Math.abs(dx) < 0.08 ? met(T.gold) : wrapT(Math.abs(dx) * 4.4, 1) < 0.2 ? T.lapisLo : tone(dx < 0 ? T.lapisHi : T.lapis, 1.06)));
  f.orb(0, 4, -8.6, 4.2, 4.6, 2.8, (dx, dy, dz) => (Math.abs(Math.abs(dx) - 0.6) < 0.2 ? T.carn : T.lapisHi));
  for (const k of [-1, 1]) {
    f.tube([[k * 4, 6, -5], [k * 8.4, 7, -10], [k * 6.4, 7.4, -15]], [1.4, 0.9], met(T.goldHi));
    f.tube([[k * 5, 5.4, 1], [k * 9, 6, 3.6], [k * 8, 6, 9]], [1.3, 0.8], met(T.goldHi));
  }
  f.orb(0, 4.4, -18.6, 8.6, 5, 8.6, (dx, dy, dz, x, y, z) => { const q = Math.hypot(dx, dz); return q < 0.7 ? shineOf(1.05 - q * 1.1) : q < 0.78 ? met(T.goldLo) : wrapT(Math.atan2(dz, dx) * 2.55, 1) < 0.4 ? shineOf(0.3) : met(T.goldHi); }, 2.4);
  // A cobra leans out either side of the sun.
  for (const k of [-1, 1]) { f.tube([[k * 8, 6, -13], [k * 12.4, 7, -18], [k * 10.6, 8, -25], [k * 13, 9, -29]], (t) => 1.4 + Math.sin(Math.min(1, t * 1.2) * Math.PI) * 1.2, (t) => (t > 0.4 && t < 0.86 ? inlay(t * 30, 2.2) : met(T.goldHi)), { flat: 0.7 }); f.orb(k * 13.2, 9.2, -29.4, 1.7, 1.5, 2, (dx, dy, dz) => (dy > 0.3 && Math.abs(dz) < 0.3 ? lit(0xff5a30) : met(T.goldHi))); }
  // The back: cedar planks with a gold rail across, two straps of hide and nothing of the face showing through.
  f.fill(-22, -1, -36, 22, 1, 32, (x, y, z) => (-shape(x, z) <= 0 ? null : y < 0 ? 0 : Math.abs(z) < 2 || Math.abs(z - 20) < 1.4 ? met(Math.abs(z - (z > 10 ? 20 : 0)) > 1 ? T.goldLo : T.gold) : -shape(x, z) < 1.2 ? met(T.goldLo) : wrapT(x, 6) < 0.6 ? T.cedarLo : tone(T.cedar, 0.92 + noise(Math.floor(x / 6), 0, z, 7, 78) * 0.2)));
  for (const k of [-1, 1]) f.tube([[k * 7, 0.6, 6], [k * 7, -0.8, 0], [k * 7, 0.6, -6]], 1.3, 0x5a3626);
  const r = f.done();
  r.oy += 2 * K;
  return r;
}
