/**
 * The monsters' craftable blades, spears, scythes, wands, bows and crossbows, sculpted at the fine grain of forgeKit.js.
 *
 * A beast (below) says what its weapons are made of: the skin of a blade, what grows along its spine, the guard, the
 * pommel, the collar, the binding of a grip and of a haft. The forms at the foot of the file are the weapon types; each
 * beast gives its own line and width to every one of them, so no two share a silhouette.
 */
import { shade, hash3 } from '../engine/voxel.js';
import { BUDGE } from '../data/budge.js';
import { DARK } from '../data/darksycle.js';
import { YETI } from '../data/yeti.js';
import { VOLC } from '../data/volcanum.js';
import { VARK } from '../data/varkarn.js';
import { MORROW } from '../data/morrowgaunt.js';
import { BELL } from '../data/bellwarden.js';
import { VEL } from '../data/velthra.js';
import { SKY } from '../data/skyrend.js';
import { QUAG } from '../data/quagmaw.js';
import { GRIM } from '../data/grimthresh.js';
import { TIDE } from './weaponsGrand.js';
import { forge, lit, met, lerp, ease, tone, blend, prof, line, saw, track, wraps, ring, gem, shard, plume, horn, pelt, flame, chain, bell, eye, poly } from './forgeKit.js';

/* ------------------------------ materials ------------------------------ */

/** Narrows a channel on a slim blade or limb, so its glow does not take the whole of it. */
const slim = (p) => Math.max(1, 3.9 / Math.max(0.8, p.w));
const wrapT = (v, n) => ((v % n) + n) % n;
/** Bone, tusk or horn: dark at the root, pale at the point, with long grain and optional growth rings. */
const ivory = (lo, mid, hi, { rings = 0, cut = 1, grain = 0.12, seed = 3 } = {}) => (p) => {
  let c = p.t < 0.3 ? blend(lo, mid, p.t / 0.3) : blend(mid, hi, (p.t - 0.3) * 1.1);
  c = tone(c, 1 - grain / 2 + hash3(Math.floor(p.s * 1.3 + 60), Math.floor(p.a / 11), 0, seed) * grain);
  if (rings) { const k = wrapT(p.a + p.s * p.s * 0.12, rings); if (k < 0.5) return tone(c, 0.76); if (k < 0.95) return tone(c, 1.1); }
  if (p.side === cut) return p.d < 0.5 ? blend(hi, 0xffffff, 0.5) : p.d < 1.7 ? blend(hi, c, p.d / 1.7) : p.d < 2.1 ? tone(c, 0.86) : c;
  return p.d < 0.7 ? tone(c, 0.82) : c;
};
/** Scales lapping toward the root on a blade or slab, by length `a` and offset `s`. */
const scales = (a, s, lo, mid, hi, k = 2.4) => {
  const row = Math.floor(a / k), v = a / k - row, u = wrapT(s / k + (row & 1) * 0.5, 1) - 0.5;
  const d = Math.hypot(u * 1.6, v);
  return d > 0.92 ? lo : d > 0.74 ? hi : tone(mid, 1.14 - v * 0.32);
};
/** Crystal cut in slanting facets. */
const facets = (a, s, cols, k = 6) => {
  const u = Math.floor((a + s * 1.6) / k), v = Math.floor((a - s * 1.6) / k);
  const e = Math.min(wrapT(a + s * 1.6, k), wrapT(a - s * 1.6, k));
  return e < 0.35 ? cols[3] : cols[Math.floor(hash3(u, v, 0, 7) * 3)];
};
/** Skin stretched between fingers, from a root point: poly is the outline, bones run to its corners. */
function wing(f, root, tips, web, cols, { h = 0.45, r = 1, y = 0 } = {}) {
  const pts = [root];
  tips.forEach((t, i) => { pts.push(t); if (i < tips.length - 1) { const n = tips[i + 1]; pts.push([lerp((t[0] + n[0]) / 2, root[0], web), lerp((t[1] + n[1]) / 2, root[1], web)]); } });
  const shape = poly(pts), xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]);
  f.slab(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), shape, h, (d, yy, x, z) => (d < 0.5 ? cols.hi : wrapT(Math.hypot(x - root[0], z - root[1]), 2.8) < 0.4 ? shade(cols.skin, 0.8) : blend(cols.skin, cols.hi, Math.min(0.5, d * 0.08))), { cy: y });
  for (const t of tips) f.tube([[root[0], y, root[1]], [(root[0] + t[0]) / 2, y, (root[1] + t[1]) / 2], [t[0], y, t[1]]], [r, r * 0.35], cols.bone);
}
/** Rose, from the outside in. */
function rose(f, x, y, z, r, cols) {
  f.orb(x, y, z, r, r, r, (dx, dy, dz) => {
    const a = Math.atan2(dz, dx) / (Math.PI * 2), d = Math.hypot(dx, dz);
    const k = wrapT(d * 3 - a * 1.0 + (dy > 0 ? 0 : 0.5), 1);
    return d < 0.2 ? cols[0] : k < 0.24 ? cols[0] : k > 0.82 ? cols[2] : tone(cols[1], 0.9 + d * 0.25);
  });
}
/** A little lantern on a ring: brass frame, lit inside. */
function lantern(f, x, y, z, r, frame, glow) {
  f.lathe(z - r * 1.5, z + r * 1.5, r, (q, ang, k) => (Math.abs(q - z) > r * 1.1 ? met(frame) : wrapT(ang / (Math.PI / 2) + 0.5, 1) < 0.22 ? met(tone(frame, 0.8)) : k > 0.5 ? lit(Math.abs(q - z) < r * 0.5 ? glow[1] : glow[0]) : lit(glow[1])), { cx: x, cy: y });
  f.lathe(z + r * 1.5, z + r * 2.3, line([z + r * 1.5, r * 1.1], [z + r * 2.3, r * 0.3]), met(frame), { cx: x, cy: y });
}
const tuft = (f, z, r, len, cols, n = 11, sag = 1) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.3; const l = len * (0.8 + hash3(i, 3, 1, 4) * 0.4); f.tube([[Math.cos(a) * r, Math.sin(a) * r, z], [Math.cos(a) * (r + 1.5), Math.sin(a) * (r + 1.5), z - l * 0.45 * sag], [Math.cos(a) * (r + 1), Math.sin(a) * (r + 1), z - l * sag]], [1.05, 0.35], cols[i % cols.length]); } };
/** Teeth on one or both edges of a blade: sizes in units, `every` apart, leaning toward the point. */
const teeth = (size, every, from = 0.1, to = 0.9, lean = 0.8) => (t, a) => saw(a, every, lean) * size * ease(from, from + 0.06, t) * (1 - ease(to - 0.08, to, t));
/** Thorns, tines or spikes off the spine: at t, leaning back or forward. */
function spikes(f, at, ts, side, reach, r, paint, lean = 0.5) {
  ts.forEach((t, i) => {
    const q = at(t), l = Array.isArray(reach) ? reach[i] : reach, nx = q.dz * side, nz = -q.dx * side, w = 2;
    f.tube([[q.x + nx * w, 0, q.z + nz * w], [q.x + nx * (w + l * 0.55) + q.dx * l * lean * 0.3, 0, q.z + nz * (w + l * 0.55) + q.dz * l * lean * 0.3], [q.x + nx * (w + l) + q.dx * l * lean, 0, q.z + nz * (w + l) + q.dz * l * lean]], [r, r * 0.25], paint);
  });
}
const ball = (c, hi) => (x, y, z) => (z > 0.45 ? hi : tone(c, 1 + (x + y) * -0.08));
const wood = (c, tw = 0.11) => (z, ang) => tone(c, 0.92 + Math.sin(ang * 3 + Math.sin(z * tw) * 1.6) * 0.13);

/* -------------------------------- beasts -------------------------------- */

const B = {};

B.budge = {
  glow: [BUDGE.vein, 0xd8ffb0, 0x3cc83a], fire: [BUDGE.ember, 0xffe08a, 0xd8500e], ring: 0xc9ab4c,
  h: 1.8, bevel: 3,
  skin: ({ cut = 1, vein = true, gum = 0.12 } = {}) => {
    const bone = ivory(BUDGE.hornDark, BUDGE.horn, BUDGE.tooth, { cut });
    return (p) => {
      if (p.t < gum + Math.sin(p.s * 1.3) * 0.02) return scales(p.a, p.s, BUDGE.scaleLo, BUDGE.scale, BUDGE.scaleHi);
      if (p.t < gum + 0.03) return BUDGE.scaleLo;
      const v = Math.abs(p.s - Math.sin(p.a * 0.3) * p.w * 0.2) * slim(p), on = vein && p.t > gum + 0.05 && p.t < 0.86;
      if (on && v < 0.42) return lit(p.t < 0.5 ? 0x9cff6a : 0x5ee84a);
      if (on && v < 2.6 && Math.abs(wrapT(p.a, 8.5) - v * 1.2) < 0.36) return lit(0x3cc83a);
      if (on && v < 0.9) return tone(BUDGE.hornDark, 0.72);
      return bone(p);
    };
  },
  teeth: (o) => (o.cut > 0 ? [() => 0, teeth(1.5, 5.2, 0.16, 0.86)] : [teeth(1.5, 5.2, 0.16, 0.86), () => 0]),
  wrap: wraps.scale(BUDGE.scale, BUDGE.scaleLo, BUDGE.scaleHi, 2.5), haft: wood(0x7a4e2c),
  // A dragon's head: the blade comes out between its horns.
  guard(f, z, s = 1) {
    for (const k of [-1, 1]) {
      f.tube([[k * 1.5 * s, 0, z - 1], [k * 7 * s, 0, z - 1.6 * s], [k * 11 * s, 0, z + 3 * s], [k * 10.4 * s, 0, z + 9 * s]], [2 * s, 0.4], horn(BUDGE.hornDark, BUDGE.horn, BUDGE.tooth, 9));
      f.tube([[k * 2 * s, 0, z - 2 * s], [k * 6 * s, 0, z - 4.4 * s], [k * 7.6 * s, 0, z - 8 * s]], [1.2 * s, 0.35], horn(BUDGE.hornDark, BUDGE.horn, BUDGE.tooth));
    }
    f.orb(0, 0, z, 4.6 * s, 3.2 * s, 4 * s, (dx, dy, dz, x, y, zz) => scales(zz + 90, x, BUDGE.scaleLo, BUDGE.scale, BUDGE.scaleHi, 2 * s));
    for (const k of [-1, 1]) eye(f, k * 2.1 * s, z + 0.6 * s, 1.15 * s, BUDGE.eye, { h: 2.6 * s });
  },
  pommel(f, z, s = 1) { f.orb(0, 0, z, 2.6 * s, 2.6 * s, 2.2 * s, ball(BUDGE.belly, BUDGE.horn)); f.tube([[0, 0, z - 1], [0.4 * s, 0, z - 4 * s], [3.4 * s, 0, z - 6.6 * s]], [2 * s, 0.35], horn(BUDGE.hornDark, BUDGE.horn, BUDGE.tooth, 5)); },
  collar(f, z0, z1) { f.lathe(z0, z1, prof([z0, 2.4], [z0 + 3, 3.6], [z1, 2.2]), wraps.scale(BUDGE.scale, BUDGE.scaleLo, BUDGE.scaleHi, 2.4)); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; const c = Math.cos(a), q = Math.sin(a); f.tube([[c * 2.6, q * 2.6, z0 + 3], [c * 7, q * 7, z0 + 2], [c * 8.4, q * 8.4, z0 + 8]], [1.6, 0.35], horn(BUDGE.hornDark, BUDGE.horn, BUDGE.tooth, 6)); } },
};

B.dark = {
  glow: [0xb040ff, 0xf0c8ff, 0x7a1ad8], ring: DARK.trim, string: 0xb25cff, h: 1.6, bevel: 3.2,
  skin: ({ cut = 1 } = {}) => {
    const bone = ivory(DARK.bladeDark, DARK.blade, DARK.edge, { cut, grain: 0.08 });
    return (p) => {
      const q = (p.side === cut ? -1 : 1) * 0 + p.u * cut; // -1 at the spine, 1 at the edge
      const line = -0.18 + Math.sin(p.a * 0.35) * 0.05;
      if (q < line - 0.12 && p.t < 0.8) return scales(p.a, p.s, DARK.scaleLo, DARK.scale, DARK.scaleHi, 2.1);
      if (Math.abs(q - line) < 0.11 && p.t < 0.84) return wrapT(p.a, 6) < 4.4 ? lit(p.t < 0.45 ? 0xd880ff : 0xa83cff) : DARK.scaleLo;
      return bone(p);
    };
  },
  teeth: () => [() => 0, () => 0],
  wrap: wraps.scale(DARK.scale, DARK.scaleLo, DARK.membraneHi, 2.3), haft: (z, ang) => scales(z, (ang / Math.PI) * 6, DARK.scaleLo, DARK.scale, DARK.scaleHi, 3),
  guard(f, z, s = 1) {
    for (const k of [-1, 1]) wing(f, [k * 1.4 * s, z], [[k * 9.4 * s, z + 8.4 * s], [k * 13.4 * s, z + 3.4 * s], [k * 11.6 * s, z - 3.4 * s], [k * 6 * s, z - 6 * s]], 0.42, { skin: DARK.membrane, hi: DARK.membraneHi, bone: horn(DARK.scaleHi, DARK.blade, DARK.edge) }, { h: 0.6, r: 1.25 * s });
    f.orb(0, 0, z, 3.2 * s, 3 * s, 3.4 * s, (dx, dy, dz, x, y, zz) => scales(zz + 90, x, DARK.scaleLo, DARK.scale, DARK.scaleHi, 1.8));
    gem(f, 0, z, 1.6 * s, [0xb040ff, 0xf0c8ff, 0x6a14c0], { rim: DARK.trim, rz: 2.3 * s, sides: 4, h: 2.7 * s });
  },
  pommel(f, z, s = 1) { gem(f, 0, z - 0.6, 1.8 * s, [0xb040ff, 0xf0c8ff, 0x6a14c0], { h: 0.8, sides: 6 }); f.tube([[-1.6 * s, 0, z + 1], [-3 * s, 0, z - 2.4 * s], [-0.4, 0, z - 5 * s], [3.8 * s, 0, z - 4 * s]], [1.4 * s, 0.35], horn(DARK.scaleHi, DARK.blade, DARK.edge)); f.tube([[1.4 * s, 0, z + 1], [2.6 * s, 0, z - 1.4 * s]], [1.2 * s, 0.4], horn(DARK.scaleHi, DARK.blade, DARK.edge)); },
  collar(f, z0, z1) { f.lathe(z0, z1, prof([z0, 2.3], [z0 + 3, 3.4], [z1, 2.2]), wraps.scale(DARK.scale, DARK.scaleLo, DARK.membraneHi, 2.2)); ring(f, z0 + 0.8, 2.2, DARK.trim); },
};

B.yeti = {
  glow: [0x18b8ff, 0xc8f6ff, 0x0a6cc8], ring: YETI.trim, h: 2, bevel: 3, grind: 1,
  skin: ({ cut = 1 } = {}) => (p) => {
    const q = p.u * cut;
    if (Math.abs(p.s) < 0.55 && p.t > 0.06 && p.t < 0.85) return lit(p.t < 0.5 ? 0x7ae8ff : 0x28b8ff);
    // Rime along the spine, clear ice on the edge.
    if (q < -0.42 - Math.sin(p.a * 0.9) * 0.12 - hash3(Math.floor(p.a), 1, 0, 6) * 0.12) return hash3(Math.floor(p.a * 1.2), Math.floor(p.s * 1.4), 0, 8) > 0.66 ? YETI.furHi : YETI.furWhite;
    if (p.d < 0.5) return met(YETI.iceHi);
    if (p.d < 1.4) return met(0xa8dcf6);
    return met(facets(p.a, p.s, [YETI.ice, 0x5aa8dc, 0x2f78b4, 0x9ad4f2], 5.5));
  },
  teeth: (o) => (o.cut > 0 ? [() => 0, teeth(1.2, 7.4, 0.2, 0.85, 0.7)] : [teeth(1.2, 7.4, 0.2, 0.85, 0.7), () => 0]),
  wrap: wraps.cross(YETI.leatherHi, YETI.leatherLo, YETI.furHi, 5), haft: wood(YETI.leather),
  guard(f, z, s = 1) {
    for (const k of [-1, 1]) for (const [dx, dz, r] of [[9.6, 8, 1.7], [11.6, 1, 1.5], [7.4, -5.6, 1.2]]) f.tube([[k * 2 * s, 0, z], [k * dx * 0.72 * s, 0, z + dz * 0.12 * s], [k * dx * s, 0, z + dz * s]], [r * s, 0.35], horn(YETI.clawDark, YETI.claw, YETI.clawTip));
    f.orb(0, 0, z - 0.4, 4.6 * s, 3.6 * s, 3 * s, pelt(YETI.fur, YETI.furHi, YETI.furWhite), 1.8);
    tuft(f, z - 1, 3.2 * s, 5 * s, [YETI.furHi, YETI.furWhite, YETI.fur], 10);
    gem(f, 0, z, 1.7 * s, [0x18b8ff, 0xc8f6ff, 0x0a5cb0], { rim: YETI.trim, sides: 6, h: 3.4 * s });
  },
  pommel(f, z, s = 1) { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; f.tube([[Math.cos(a) * 1.5 * s, Math.sin(a) * 1.5 * s, z + 1], [Math.cos(a) * 3.3 * s, Math.sin(a) * 3.3 * s, z - 2 * s], [Math.cos(a) * 1.4 * s, Math.sin(a) * 1.4 * s, z - 6 * s]], [1 * s, 0.35], horn(YETI.clawDark, YETI.claw, YETI.clawTip)); } shard(f, [0, 0, z + 1], [0, 0, z - 5.6 * s], 1.9 * s, [0x18b8ff, 0xc8f6ff, 0x0a6cc8]); },
  collar(f, z0, z1) { f.lathe(z0, z1, prof([z0, 2.3], [z0 + 3, 3.2], [z1, 2.4]), met(YETI.clawDark)); ring(f, z0 + 0.8, 2.3, YETI.trim); f.orb(0, 0, z0 + 3.6, 4.6, 4.6, 3, pelt(YETI.fur, YETI.furHi, YETI.furWhite)); tuft(f, z0 + 3, 3.4, 9, [YETI.furHi, YETI.furWhite, YETI.fur], 13); },
};

B.volc = {
  glow: [0xff4a08, 0xffd050, 0xd82a00], ring: VOLC.trim, h: 1.9, bevel: 2.8, grind: 1,
  skin: ({ cut = 1 } = {}) => (p) => {
    const q = p.u * cut;
    const v = Math.abs(p.s - Math.sin(p.a * 0.34) * p.w * 0.26) * slim(p);
    const on = p.t > 0.04 && p.t < 0.9;
    if (on && v < 0.45) return lit(p.t < 0.5 ? 0xffd050 : 0xffa020);
    if (on && v < 1) return lit(0xff4a08);
    // Cracks run from the channel out to the edge, cooling as they go.
    const k = wrapT(p.a - Math.abs(p.s) * 0.9 + Math.sin(p.s * 2) * 0.5, 9);
    if (on && k < 0.5 && v < p.w * 0.75) return v < 2.4 ? lit(0xf03c04) : 0x8a1c04;
    if (p.side === cut && p.d < 0.5) return lit(0xff7a18);
    if (p.side === cut && p.d < 1.3) return 0xb8380a;
    if (q < -0.75) return tone(VOLC.scaleHi, 1.2);
    return met(facets(p.a, p.s, [VOLC.scale, VOLC.scaleHi, 0x26262e, 0x54545e], 6.4));
  },
  teeth: (o) => (o.cut > 0 ? [teeth(1.1, 11, 0.2, 0.8, 0.3), () => 0] : [() => 0, teeth(1.1, 11, 0.2, 0.8, 0.3)]),
  wrap: wraps.scale(VOLC.scale, VOLC.scaleLo, VOLC.scaleHi, 2.4), haft: (z, ang) => { const k = wrapT(z * 0.16 + Math.sin(ang * 2 + z * 0.3) * 0.5, 1); return k < 0.07 ? lit(0xf04808) : k < 0.14 ? 0x5a1406 : tone(VOLC.scale, 0.9 + hash3(Math.floor(z / 2), Math.floor(ang * 2), 0, 3) * 0.6); },
  guard(f, z, s = 1) {
    const hot = (t, q) => (t > 0.86 ? 0x4a4048 : t > 0.5 ? tone(VOLC.scaleHi, 0.9) : wrapT(t * 11, 1) < 0.24 ? lit(0xf04808) : VOLC.scale);
    for (const k of [-1, 1]) {
      f.tube([[k * 1.4 * s, 0, z], [k * 8 * s, 0, z - 1.8 * s], [k * 12.4 * s, 0, z + 3 * s], [k * 11.6 * s, 0, z + 9.6 * s]], [2.2 * s, 0.4], hot);
      wing(f, [k * 2 * s, z - 1], [[k * 11 * s, z - 0.6 * s], [k * 9.4 * s, z - 5.4 * s], [k * 4 * s, z - 6.6 * s]], 0.4, { skin: VOLC.membrane, hi: VOLC.membraneHi, bone: VOLC.scaleHi }, { h: 0.5, r: 0.8 * s });
    }
    f.orb(0, 0, z, 3.6 * s, 3.2 * s, 3.4 * s, (dx, dy, dz, x, y, zz) => scales(zz + 90, x, VOLC.scaleLo, VOLC.scale, VOLC.scaleHi, 2));
    gem(f, 0, z, 1.9 * s, [0xff4a08, 0xffd050, 0xb82000], { rim: VOLC.trim, h: 2.9 * s });
  },
  pommel(f, z, s = 1) { f.orb(0, 0, z - 1.6 * s, 2.8 * s, 2.8 * s, 3 * s, (dx, dy, dz, x, y, q) => (wrapT(Math.atan2(dy, dx) * 1.6 + dz * 2.4, 1) < 0.24 ? lit(0xff6a10) : VOLC.scale)); f.tube([[0, 0, z - 3 * s], [0, 0, z - 7 * s]], [1.4 * s, 0.35], VOLC.membraneHi); },
  collar(f, z0, z1) { f.lathe(z0, z1, prof([z0, 2.4], [z0 + 4, 3.8], [z1, 2.4]), (z, ang) => (wrapT(ang * 1.3 + z * 0.4, 1.4) < 0.2 ? lit(0xff5a0a) : tone(VOLC.scaleHi, 0.9))); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), q = Math.sin(a); f.tube([[c * 2.6, q * 2.6, z0 + 2], [c * 6, q * 6, z0 + 4], [c * 6.6, q * 6.6, z0 + 11]], [1.5, 0.35], (t) => (t < 0.3 ? lit(0xe84408) : t < 0.5 ? 0x5a2016 : VOLC.scaleHi)); } },
};

B.vark = {
  glow: [0xffa020, 0xffe08a, 0xd86808], ring: VARK.gold, h: 2, bevel: 3,
  skin: ({ cut = 1, band = 13 } = {}) => {
    const bone = ivory(VARK.tuskLo, VARK.tusk, VARK.tuskHi, { rings: 6.5, cut, grain: 0.1 });
    return (p) => {
      const q = p.u * cut, plate = -0.12 - p.t * 0.5;
      if (q < plate && p.t < 0.86) {
        const k = wrapT(p.a, band);
        return k < 1.5 ? met(k < 0.5 || k > 1.1 ? VARK.goldLo : VARK.goldHi) : k < 1.9 ? VARK.plateLo : tone(blend(VARK.plate, VARK.plateHi, (k - 1.9) / 12), p.d < 0.7 ? 0.75 : 1.05);
      }
      if (q < plate + 0.09 && p.t < 0.87) return met(VARK.gold);
      return bone(p);
    };
  },
  teeth: () => [() => 0, () => 0],
  wrap: wraps.wind(VARK.furHi, VARK.furLo, 2.4), haft: (z, ang) => { const k = wrapT(z, 15); return k < 1 ? met(VARK.gold) : tone(blend(VARK.plate, VARK.plateHi, k / 24), 0.92 + Math.sin(ang * 2) * 0.1); },
  guard(f, z, s = 1) {
    for (const k of [-1, 1]) f.tube([[k * 1.6 * s, 0, z], [k * 7.6 * s, 0, z - 0.6 * s], [k * 12 * s, 0, z + 3 * s], [k * 12.4 * s, 0, z + 9 * s]], [2.3 * s, 0.4], (t, q, x, y, zz, side) => (t < 0.3 ? tone(VARK.plateMid, 1.05) : t < 0.38 ? met(VARK.goldHi) : horn(VARK.tuskLo, VARK.tusk, VARK.tuskHi, 12)(t, q, x, y, zz, side)));
    f.slab(-7 * s, z - 5 * s, 7 * s, z + 5 * s, poly([[-5.4 * s, z - 2 * s], [0, z - 4.6 * s], [5.4 * s, z - 2 * s], [4.4 * s, z + 3 * s], [0, z + 4.6 * s], [-4.4 * s, z + 3 * s]]), (d) => 2.2 * s + Math.min(1.2, d * 0.7) * s, (d) => (d < 0.8 ? met(VARK.gold) : d < 1.2 ? VARK.plateLo : VARK.plateMid));
    gem(f, 0, z, 1.8 * s, [0xd80c28, 0xff6a80, 0x7a0414], { rim: VARK.goldHi });
    tuft(f, z - 3 * s, 2.6 * s, 4.6 * s, [VARK.fur, VARK.furHi, VARK.furLo], 10);
  },
  pommel(f, z, s = 1) { f.lathe(z - 5.4 * s, z + 0.6, prof([z - 5.4 * s, 0.8 * s], [z - 4 * s, 2.6 * s], [z - 1.6 * s, 3 * s], [z + 0.6, 1.9 * s]), (q, ang) => (wrapT(ang * 1.27, 1) < 0.16 ? VARK.plateLo : met(q < z - 3 * s ? VARK.goldHi : VARK.gold))); gem(f, 0, z - 2 * s, 1.1 * s, [0xd80c28, 0xff6a80, 0x7a0414], { h: 2.9 * s }); },
  collar(f, z0, z1) { f.lathe(z0, z1, prof([z0, 2.3], [z0 + 4, 3.9], [z1, 2.4]), (z, ang) => { const k = wrapT(z - z0, 4); return k < 0.9 ? met(VARK.goldHi) : tone(VARK.plateMid, 0.9 + k * 0.08); }); tuft(f, z0 + 1, 2.6, 9, [VARK.fur, VARK.furHi, VARK.furLo], 13); },
};

B.morrow = {
  glow: [0x20f070, 0xb8ffc8, 0x0aa848], ring: MORROW.bronze, h: 1.7, bevel: 2.8,
  skin: ({ cut = 1 } = {}) => {
    const bone = ivory(MORROW.boneLo, MORROW.bone, MORROW.boneHi, { cut, grain: 0.26, seed: 11 });
    return (p) => {
      const on = p.t > 0.05 && p.t < 0.8, w = 0.95 * (1 - Math.max(0, p.t - 0.5) * 1.4);
      const v = Math.abs(p.s + Math.sin(p.a * 0.18) * 0.5) * slim(p);
      if (on && v < w) return lit(v < w * 0.4 && hash3(Math.floor(p.a / 2.4), 1, 0, 4) > 0.3 ? 0xa8ffc0 : 0x20e068);
      if (on && v < w + 0.6) return tone(MORROW.hideLo, 1.6);
      if (p.t < 0.05) return met(MORROW.bronze);
      // Weathering: hairline cracks and moss in them.
      const k = hash3(Math.floor(p.a / 3), Math.floor(p.s * 1.1), 2, 9);
      return k > 0.965 ? MORROW.mossHi : bone(p);
    };
  },
  teeth: () => [() => 0, () => 0],
  wrap: wraps.wind(MORROW.hideHi, MORROW.hideLo, 2.2), haft: wood(MORROW.hideMid, 0.2),
  tines(f, at, ts, side, reach) { spikes(f, at, ts, side, reach, 1.15, horn(MORROW.boneLo, MORROW.bone, MORROW.boneHi), 0.75); },
  guard(f, z, s = 1) {
    for (const k of [-1, 1]) {
      f.tube([[k * 1.4 * s, 0, z], [k * 7 * s, 0, z - 0.4 * s], [k * 11.4 * s, 0, z + 4 * s], [k * 12.4 * s, 0, z + 10 * s]], [1.9 * s, 0.4], horn(MORROW.boneLo, MORROW.bone, MORROW.boneHi));
      f.tube([[k * 8.4 * s, 0, z + 0.6 * s], [k * 12.6 * s, 0, z + 0.6 * s], [k * 14.8 * s, 0, z + 4.4 * s]], [1.1 * s, 0.35], horn(MORROW.boneLo, MORROW.bone, MORROW.boneHi));
    }
    f.lathe(z - 2.4 * s, z + 2.6 * s, 3.3 * s, (q, ang) => (Math.abs(q - z) > 1.7 * s ? met(MORROW.bronzeHi) : wrapT(ang * 1.9, 1) < 0.3 ? MORROW.verdigris : met(MORROW.bronze)));
    if (s > 0.8) { chain(f, [[7.4, 0, z - 1.2], [7.6, 0, z - 4]], MORROW.bronze, 0.7); lantern(f, 7.6, 0, z - 8, 1.7, MORROW.bronze, [0x20e068, 0xb8ffc8]); }
  },
  pommel(f, z, s = 1) {
    // A small skull.
    f.orb(0, 0, z - 2 * s, 2.9 * s, 2.7 * s, 2.7 * s, (dx, dy, dz) => (Math.abs(Math.abs(dx) - 0.42) < 0.24 && Math.abs(dz + 0.05) < 0.28 && Math.abs(dy) > 0.5 ? lit(0x20e068) : tone(MORROW.bone, 1.05 + dz * 0.12)));
    f.block(0, 0, z - 4.9 * s, 1.7 * s, 1.7 * s, 1 * s, (x) => (wrapT(x, 0.9) < 0.3 ? MORROW.boneLo : MORROW.boneHi), 0.4);
  },
  collar(f, z0, z1) { f.lathe(z0, z1, prof([z0, 2.3], [z0 + 3, 3.2], [z1, 2.3]), (z, ang) => (wrapT(z - z0, 3.4) < 0.7 ? met(MORROW.bronzeHi) : wrapT(ang * 1.9 + z, 1) < 0.25 ? MORROW.verdigris : met(MORROW.bronze))); },
};

B.bell = {
  glow: [0x18e0a8, 0xa8ffe4, 0x0a9a74], ring: BELL.verdi, h: 1.8, bevel: 2.6,
  skin: ({ cut = 1 } = {}) => (p) => {
    const q = p.u * cut;
    if (p.side === cut && p.d < 2.2) return p.d < 0.5 ? BELL.boneHi : blend(BELL.boneHi, BELL.bone, p.d / 2.4);
    if (p.side === cut && p.d < 2.7) return BELL.coralLo;
    const c = p.t < 0.55 ? blend(BELL.coral, BELL.coralHi, p.t * 1.4) : blend(BELL.coralHi, BELL.boneHi, (p.t - 0.55) * 2.2);
    // Knobs and pale freckles, as on a crab's shell.
    const u = Math.floor(p.a / 2), v = Math.floor(p.s / 2), h = hash3(u, v, 1, 5);
    const d = Math.hypot(wrapT(p.a, 2) - 1, wrapT(p.s, 2) - 1);
    if (h > 0.72 && d < 0.62) return h > 0.88 ? BELL.barnacleHi : BELL.coralLo;
    return tone(c, q < -0.7 ? 0.8 : 1 + (q + 0.2) * 0.12);
  },
  teeth: (o) => (o.cut > 0 ? [() => 0, teeth(2, 5, 0.14, 0.9, 0.62)] : [teeth(2, 5, 0.14, 0.9, 0.62), () => 0]),
  wrap: wraps.wire(BELL.rope, 0xb8a070, 4, 4), haft: (z, ang) => { const k = wrapT(z, 9); return k < 0.6 ? BELL.coralLo : tone(blend(BELL.coral, BELL.coralHi, k / 12), 0.95 + Math.sin(ang * 5) * 0.06); },
  guard(f, z, s = 1) {
    f.lathe(z - 2 * s, z + 2.6 * s, line([z - 2 * s, 5 * s], [z - 1 * s, 4.8 * s], [z + 2.6 * s, 2.8 * s]), (q, ang) => (q < z - 1.1 * s ? met(BELL.bronzeHi) : wrapT(ang * 2.4 + q * 0.3, 2) < 0.5 ? BELL.verdiHi : BELL.verdi), { flat: 0.72 });
    for (const k of [-1, 1]) {
      f.tube([[k * 3 * s, 0, z], [k * 8.4 * s, 0, z + 0.4 * s], [k * 11 * s, 0, z + 5 * s], [k * 8.6 * s, 0, z + 9.6 * s]], [1.9 * s, 0.4], (t, q, x, y, zz, side) => (t > 0.6 ? BELL.boneHi : tone(t < 0.12 ? met(BELL.bronze) : BELL.coralMid, side * k > 0 ? 0.9 : 1.1)));
      for (const [a, b] of [[8.8, 1], [10.6, 3.6]]) f.orb(k * a * s, 0, z + b * s, 0.8 * s, 2 * s, 0.8 * s, BELL.barnacleHi);
    }
    gem(f, 0, z + 0.6, 1.3 * s, [0x18e0a8, 0xa8ffe4, 0x0a8a68], { rim: BELL.bronzeHi, h: 3.1 * s });
  },
  pommel(f, z, s = 1) { ring(f, z, 1.6 * s, BELL.bronze, { w: 0.8 }); bell(f, 0, 0, z - 3.2 * s, 2.7 * s, BELL.verdi, { clap: lit(0x18e0a8) }); },
  collar(f, z0, z1) { f.lathe(z0, z1, prof([z0, 4.4], [z0 + 1, 4.2], [z0 + 5, 3], [z1, 2.4]), (z, ang) => { const w = wrapT(ang * 1.27 + 0.2, 2); return z < z0 + 1.2 ? met(BELL.bronzeHi) : z > z0 + 2.4 && z < z0 + 6 && w < 0.7 ? lit(0x18e0a8) : BELL.verdi; }); ring(f, z1 - 1, 2.2, BELL.bronze); },
};

B.velth = {
  glow: [0xffa010, 0xffe08a, 0xd86a08], ring: VEL.barkHi, h: 1.7, bevel: 2.8,
  skin: ({ cut = 1 } = {}) => (p) => {
    const q = p.u * cut;
    if (p.side === cut && p.d < 0.5) return met(0xff8a98);
    if (p.side === cut && p.d < 2.6) return met(blend(VEL.roseHi, VEL.rose, p.d / 2.6));
    if (p.side === cut && p.d < 3) return VEL.roseLo;
    const v = Math.abs(p.s - (Math.sin(p.a * 0.24) * 0.9 - cut * 0.6) / slim(p)) * slim(p);
    if (p.t < 0.8 && v < 0.34) return lit(0xffa010);
    if (p.t < 0.8 && v < 0.75) return VEL.thornLo;
    const c = p.t < 0.24 ? blend(VEL.roseLo, VEL.thornHi, p.t * 4) : VEL.thornHi;
    return tone(c, (q < -0.7 ? 0.72 : 0.95) + hash3(Math.floor(p.s * 1.3 + 40), Math.floor(p.a / 8), 0, 3) * 0.35);
  },
  teeth: () => [() => 0, () => 0],
  wrap: wraps.cross(VEL.mossHi, VEL.barkLo, VEL.leafHi, 4.4), haft: (z, ang) => { const k = wrapT(z * 0.075 + ang / (Math.PI * 2), 1); return k < 0.12 ? VEL.leaf : tone(VEL.barkMid, 0.86 + Math.sin(ang * 4 + Math.sin(z * 0.2) * 2) * 0.16); },
  thorns(f, at, ts, side, reach = 4) { spikes(f, at, ts, side, reach, 1.1, horn(VEL.thornHi, VEL.rose, 0xffa0a8), 0.4); },
  guard(f, z, s = 1) {
    const cane = (t, q, x, y, zz, side) => tone(t > 0.85 ? VEL.rose : VEL.barkMid, side > 0 ? 1.15 : 0.85);
    for (const k of [-1, 1]) {
      f.tube([[0, 0, z], [k * 6 * s, 0, z - 2.4 * s], [k * 11.6 * s, 0, z + 1 * s], [k * 11 * s, 0, z + 7 * s], [k * 7.6 * s, 0, z + 6.4 * s], [k * 8.4 * s, 0, z + 3.8 * s]], [1.8 * s, 0.6], cane);
      for (const [a, b, c, d] of [[5, -2.2, 5.4, -5.4], [10.4, -0.4, 13.4, -2.6], [11.6, 4, 14.8, 5]]) f.tube([[k * a * s, 0, z + b * s], [k * c * s, 0, z + d * s]], [0.9 * s, 0.35], VEL.rose);
      plume(f, k * 6 * s, z - 1.6 * s, k * 2.3, 5.4 * s, 1.5 * s, { lo: VEL.leafLo, mid: VEL.leaf, hi: VEL.leafHi, vein: VEL.mossHi }, { y: 1.4 });
    }
    rose(f, 0, 0, z + 0.4, 3.9 * s, [VEL.petalLo, VEL.petal, VEL.petalHi]);
  },
  pommel(f, z, s = 1) { for (let i = 0; i < 5; i++) { const a = i * 1.257; f.tube([[Math.cos(a), Math.sin(a), z + 1], [Math.cos(a) * 2.8 * s, Math.sin(a) * 2.8 * s, z - 1.6 * s]], [0.9, 0.4], VEL.leaf); } f.lathe(z - 6 * s, z, prof([z - 6 * s, 0.5], [z - 3 * s, 2.5 * s], [z, 1.6 * s]), (q, ang) => (wrapT(ang * 0.8 + (q - z) * 0.35, 1) < 0.2 ? VEL.petalLo : q < z - 4 * s ? VEL.petalHi : VEL.petal)); },
  collar(f, z0, z1) { f.lathe(z0, z1, prof([z0, 2.4], [z0 + 4, 3.4], [z1, 2.4]), wood(VEL.bark, 0.6)); for (let i = 0; i < 5; i++) { const a = i * 1.257, c = Math.cos(a), q = Math.sin(a); f.tube([[c * 2.6, q * 2.6, z0 + 3], [c * 5, q * 5, z0 + 1], [c * 6.6, q * 6.6, z0 - 4]], [1.4, 0.4], i & 1 ? VEL.leaf : VEL.leafHi); } rose(f, 0, 3, z0 + 4, 2.4, [VEL.petalLo, VEL.petal, VEL.petalHi]); rose(f, 0, -3, z0 + 4, 2.4, [VEL.petalLo, VEL.petal, VEL.petalHi]); },
};

B.skyr = {
  glow: [0x3a8cff, 0xd0ecff, 0x1a50d8], ring: SKY.copper, h: 1.8, bevel: 3,
  skin: ({ cut = 1 } = {}) => {
    const talon = ivory(SKY.slateMid, SKY.gold, SKY.goldHi, { cut, grain: 0.1 });
    return (p) => {
      // A bolt frozen in the flat: it kinks every few inches.
      const seg = 6.4, k = Math.floor(p.a / seg), a0 = (hash3(k, 0, 0, 8) - 0.5) * p.w * 0.9, a1 = (hash3(k + 1, 0, 0, 8) - 0.5) * p.w * 0.9;
      const v = Math.abs(p.s - lerp(a0, a1, wrapT(p.a, seg) / seg)) * slim(p);
      if (p.t > 0.16 && p.t < 0.82 && v < 0.42) return lit(0xb8e0ff);
      if (p.t > 0.16 && p.t < 0.82 && v < 0.85) return lit(0x3a8cff);
      if (p.t < 0.15) return p.t < 0.13 ? scales(p.a, p.s, SKY.slateLo, SKY.slateMid, SKY.slateHi, 2) : met(SKY.copperHi);
      return met(talon(p));
    };
  },
  teeth: () => [() => 0, () => 0],
  feathers: { lo: SKY.slateLo, mid: SKY.slateMid, hi: SKY.whiteHi, vein: SKY.white },
  wrap: wraps.cross(SKY.furHi, SKY.slateLo, SKY.copperHi, 4.8), haft: (z, ang) => { const k = wrapT(z, 22); return k < 2 ? met(k < 0.5 ? SKY.copperLo : SKY.copperHi) : tone(SKY.slate, 0.92 + Math.sin(ang * 3 + z * 0.1) * 0.12); },
  guard(f, z, s = 1) {
    for (const k of [-1, 1]) for (let i = 3; i >= 0; i--) plume(f, k * 1.5 * s, z - 0.6 + i * 0.4, k * (2.2 - i * 0.32), (14.4 - i * 1.7) * s, 1.9 * s, this.feathers, { h: 1.6 - i * 0.24, bend: k * 1.6 * s, tip: i & 1 ? SKY.white : null });
    f.lathe(z - 2.6 * s, z + 2.8 * s, 3.2 * s, (q) => met(Math.abs(q - z) > 1.8 * s ? SKY.copperHi : SKY.copper));
    gem(f, 0, z, 1.7 * s, [0xffb010, 0xfff0a8, 0xc87008], { rim: SKY.goldHi, h: 3 * s });
  },
  pommel(f, z, s = 1) { f.lathe(z - 5 * s, z + 0.4, prof([z - 5 * s, 0.6], [z - 3 * s, 2.7 * s], [z + 0.4, 1.8 * s]), (q, ang) => met(wrapT(ang * 1.27, 1) < 0.2 ? SKY.copperLo : SKY.copperHi)); tuft(f, z - 1, 1.6 * s, 5 * s, [SKY.fur, SKY.furHi, SKY.whiteLo], 7); },
  collar(f, z0, z1) { f.lathe(z0, z1, prof([z0, 2.4], [z0 + 3, 3.4], [z1, 2.4]), (z) => met(wrapT(z - z0, 3) < 0.8 ? SKY.copperHi : SKY.copper)); for (const y of [2.2, -2.2]) for (let i = -2; i <= 2; i++) plume(f, i * 1.1, z0 + 2, Math.PI - i * 0.42, 13 - Math.abs(i) * 1.6, 1.8, this.feathers, { y: y * (1 - Math.abs(i) * 0.12), h: 0.4, tip: i & 1 ? SKY.white : null }); },
};

B.quag = {
  glow: [0x18e8b0, 0xc0fff0, 0x0a9a78], ring: QUAG.brass, h: 2, bevel: 2.4,
  skin: ({ cut = 0 } = {}) => (p) => {
    if (p.d < 0.9 && p.t > 0.05) return p.d < 0.45 ? QUAG.toothHi : QUAG.tooth;
    if (p.d < 1.4) return QUAG.mouth;
    if (Math.abs(p.s) < 0.5 && p.t > 0.1 && p.t < 0.8 && wrapT(p.a, 7) < 4.4) return lit(0x18e8b0);
    // Osteoderms: two rows of ridged plates down the middle, hide outside them.
    if (Math.abs(p.s) < p.w * 0.42) { const k = wrapT(p.a, 3.6); return k < 0.5 ? QUAG.peatLo : tone(QUAG.hideHi, 1.25 - k * 0.12); }
    void cut;
    return scales(p.a, p.s, QUAG.hideLo, QUAG.hideMid, QUAG.hideHi, 1.9);
  },
  teeth: () => [teeth(2, 4.6, 0.06, 0.93, 0.6), teeth(2, 4.6, 0.06, 0.93, 0.6)],
  wrap: wraps.wire(QUAG.reedLo, QUAG.reedHi, 3.4, 5), haft: (z, ang) => { const k = wrapT(z * 0.09 - ang / (Math.PI * 2), 1); return k < 0.16 ? tone(QUAG.reed, k < 0.05 ? 0.75 : 1.1) : tone(QUAG.peatMid, 0.8 + hash3(Math.floor(z / 3), Math.floor(ang * 2), 0, 5) * 0.55); },
  guard(f, z, s = 1) {
    // A gator's jaw, gaping: the blade is its tongue.
    for (const k of [-1, 1]) {
      const jaw = [[k * 1.6 * s, 0, z - 1], [k * 6.8 * s, 0, z - 0.4 * s], [k * 9.4 * s, 0, z + 5 * s], [k * 9 * s, 0, z + 12 * s]];
      f.tube(jaw, (t) => (2.7 - t * 1.3) * s, (t, q, x, y, zz) => scales(t * 26, Math.atan2(y, x * k) * 3, QUAG.hideLo, QUAG.hideMid, QUAG.hideHi, 1.9));
      for (let i = 0; i < 5; i++) { const t = 0.36 + i * 0.13, z1 = z + lerp(0.6, 12, (t - 0.3) / 0.62) * s, x1 = lerp(7.6, 8.6, t) * s; f.tube([[k * x1, 0, z1], [k * (x1 - 3 * s), 0, z1 + 0.8 * s]], [0.95 * s, 0.35], QUAG.toothHi); }
      eye(f, k * 5.6 * s, z + 0.4 * s, 1.3 * s, QUAG.gatorEye, { h: 2.1 * s });
    }
    f.orb(0, 0, z - 0.6, 4 * s, 3 * s, 3 * s, (dx, dy, dz, x, y, q) => scales(q + 90, x, QUAG.hideLo, QUAG.hide, QUAG.hideHi, 1.9));
  },
  pommel(f, z, s = 1) { lantern(f, 0, 0, z - 3.8 * s, 1.9 * s, QUAG.brass, [0x18e8b0, 0xc0fff0]); },
  collar(f, z0, z1) { f.lathe(z0, z1, prof([z0, 2.4], [z0 + 4, 3.8], [z1, 2.6]), (z, ang) => scales(z, ang * 2.4, QUAG.hideLo, QUAG.hideMid, QUAG.hideHi, 2)); ring(f, z0 + 0.8, 2.4, QUAG.ironHi); for (const k of [-1, 1]) f.tube([[k * 2.6, 0, z0 + 2], [k * 5.4, 0, z0 - 4], [k * 4.6, 0, z0 - 10]], [1, 0.5], (t) => (t > 0.45 && t < 0.86 ? QUAG.cattailHi : QUAG.reed)); },
};

B.grim = {
  glow: [0xff6a0a, 0xffd86a, 0xd83a04], ring: GRIM.wickerHi, h: 1.5, bevel: 2.6,
  skin: ({ cut = 1 } = {}) => (p) => {
    if (p.side === cut && p.d < 0.5) return met(GRIM.edge);
    if (p.side === cut && p.d < 2.1) return met(blend(GRIM.edge, GRIM.ironHi, p.d / 2.1));
    if (p.side === cut && p.d < 2.5) return met(GRIM.ironLo);
    const h = hash3(Math.floor(p.a / 2.6), Math.floor(p.s / 1.5), 0, 7) * 0.6 + hash3(Math.floor(p.a), Math.floor(p.s), 0, 8) * 0.4;
    if (h > 0.6) return h > 0.76 ? GRIM.rustHi : GRIM.rust;
    if (p.side !== cut && p.d < 0.9) return h > 0.4 ? GRIM.rustLo : met(GRIM.ironLo);
    return met(tone(GRIM.ironMid, 0.86 + h * 0.5));
  },
  // Nicks along the back where the fire bit it.
  teeth: (o) => { const nick = (t, a) => (hash3(Math.floor(a / 3), 2, 0, 5) > 0.74 && t > 0.15 && t < 0.9 ? -0.9 : 0); return o.cut > 0 ? [nick, () => 0] : [() => 0, nick]; },
  wrap: wraps.wire(GRIM.twine, GRIM.twineHi, 3, 4), haft: wood(GRIM.wood),
  coal(f, x, z, r) {
    f.orb(x, 0, z, r, r, r, (dx, dy, dz, a, b, c) => lit(Math.hypot(dx, dz) < 0.5 ? 0xffd86a : 0xff6a0a));
    f.orb(x, 0, z, r + 0.9, r + 0.9, r + 0.9, (dx, dy, dz) => { const a = Math.atan2(dy, dx) * 1.9, b = dz * 3; if (Math.hypot(dx, dy, dz) < 0.8) return null; return wrapT(a + b, 1) < 0.32 || wrapT(a - b, 1) < 0.32 ? (wrapT(a + b, 1) < 0.32 ? GRIM.wickerHi : GRIM.wicker) : null; });
  },
  guard(f, z, s = 1) {
    for (const k of [-1, 1]) {
      f.blade({ path: [[k * 2 * s, z], [k * 8 * s, z - 1 * s], [k * 12.4 * s, z + 3 * s], [k * 10 * s, z + 8 * s]], l: prof([0, 1.5 * s], [0.6, 1.3 * s], [1, 0]), r: prof([0, 1.5 * s], [0.6, 1.3 * s], [1, 0]), h: 1.2, bevel: 1.3 }, (p) => (p.d < 0.5 ? met(GRIM.edge) : hash3(Math.floor(p.a / 1.5), 1, 0, 3) > 0.5 ? GRIM.rust : met(GRIM.ironMid)));
      for (let i = 0; i < 2; i++) plume(f, k * (2 + i * 1.6) * s, z - 1.6 * s, k * (2.62 - i * 0.3), (9.4 - i * 1.6) * s, 1.4 * s, { lo: 0x15151e, mid: 0x262638, hi: 0x4c5478, vein: 0x6a7090 }, { y: 0.8, h: 0.4 });
    }
    this.coal(f, 0, z, 2.7 * s);
  },
  pommel(f, z, s = 1) { f.lathe(z - 4 * s, z + 0.6, prof([z - 4 * s, 1.4 * s], [z - 2 * s, 2.7 * s], [z + 0.6, 1.9 * s]), wood(GRIM.wood, 1)); tuft(f, z - 1.6 * s, 1.8 * s, 5 * s, [GRIM.straw, GRIM.strawHi, GRIM.strawLo], 9); },
  collar(f, z0, z1) { f.lathe(z0, z1, 2.7, wraps.wire(GRIM.twine, GRIM.twineHi, 3, 4)); ring(f, z1 - 1, 2.4, GRIM.ironMid); ring(f, z0 + 1, 2.4, GRIM.ironMid); tuft(f, z0 + 3, 2.4, 9, [GRIM.straw, GRIM.strawHi, GRIM.strawLo], 15); },
};

B.grand = {
  glow: [0x18b8f0, 0xb0f4ff, 0x0a78c0], ring: TIDE.silver, h: 1.7, bevel: 3,
  skin: ({ cut = 1 } = {}) => (p) => {
    // Nacre over tide steel, a channel of running water down the middle.
    const v = Math.abs(p.s - (Math.sin(p.a * 0.42) * 0.7 - cut * 0.5) / slim(p)) * slim(p), on = p.t > 0.05 && p.t < 0.86;
    if (on && v < 0.95) return lit(wrapT(p.a * 0.32 + v * 0.7, 1) < 0.3 ? 0xa8f2ff : wrapT(p.a * 0.32, 1) < 0.6 ? 0x18b8f0 : 0x0a88d0);
    if (on && v < 1.45) return met(TIDE.scaleLo);
    if (p.d < 0.5) return met(TIDE.silverHi);
    const sh = Math.sin(p.a * 0.5 + p.s * 1.3);
    if (p.side === cut) return met(p.d < 2 ? blend(TIDE.silverHi, TIDE.nacre, p.d / 2) : sh > 0.5 ? TIDE.nacreHi : TIDE.nacre);
    return met(scales(p.a, p.s, TIDE.scaleLo, TIDE.scaleHi, TIDE.steel, 2.2));
  },
  teeth: (o) => (o.cut > 0 ? [(t, a) => Math.sin(a * 0.42) * 0.5, () => 0] : [() => 0, (t, a) => Math.sin(a * 0.42) * 0.5]),
  wrap: wraps.scale(TIDE.scale, TIDE.scaleLo, TIDE.scaleHi, 2.4), haft: (z, ang) => { const k = hash3(Math.floor(z / 2), Math.floor(ang * 2), 0, 6); return k > 0.9 ? TIDE.coralHi : tone(TIDE.coral, 0.86 + Math.sin(ang * 3 + z * 0.24) * 0.12); },
  fin(f, root, tips) { wing(f, root, tips, 0.3, { skin: TIDE.mem, hi: TIDE.memHi, bone: horn(TIDE.silver, TIDE.nacre, TIDE.silverHi) }, { h: 0.5, r: 0.9 }); },
  guard(f, z, s = 1) {
    for (const k of [-1, 1]) {
      this.fin(f, [k * 2 * s, z], [[k * 8 * s, z + 9 * s], [k * 12.6 * s, z + 5 * s], [k * 13 * s, z - 0.6 * s], [k * 8.6 * s, z - 4.6 * s]]);
      f.tube([[k * 1.6 * s, 0, z], [k * 5.4 * s, 0, z + 1.4 * s], [k * 7.4 * s, 0, z + 5 * s]], [1.6 * s, 0.6], TIDE.coral);
      f.tube([[k * 5 * s, 0, z + 1.2 * s], [k * 8.6 * s, 0, z + 1 * s]], [1 * s, 0.5], TIDE.coralHi);
    }
    f.orb(0, 0, z, 3.6 * s, 3 * s, 3.2 * s, (dx, dy, dz, x, y, q) => met(scales(q + 90, x, TIDE.scaleLo, TIDE.scale, TIDE.scaleHi, 1.8)));
    f.orb(0, 0, z, 1.9 * s, 3.9 * s, 1.9 * s, (dx, dy, dz) => lit(dx < 0 && dz > 0.2 ? 0xe8feff : Math.hypot(dx, dz) > 0.75 ? 0x18a8e0 : 0x8ae4f8));
  },
  pommel(f, z, s = 1) { for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; f.tube([[Math.cos(a) * 1.4, Math.sin(a) * 1.4, z + 0.6], [Math.cos(a) * 3 * s, Math.sin(a) * 3 * s, z - 2 * s], [Math.cos(a) * 1.6 * s, Math.sin(a) * 1.6 * s, z - 6 * s]], [1.1 * s, 0.5], (t) => (t > 0.7 ? TIDE.coralHi : TIDE.coral)); } f.orb(0, 0, z - 2.6 * s, 2 * s, 2 * s, 2 * s, (dx, dy, dz) => lit(dz > 0.3 ? 0xe8feff : 0x5ad0f0)); },
  collar(f, z0, z1) { f.lathe(z0, z1, prof([z0, 2.3], [z0 + 3, 3.5], [z1, 2.4]), (z, ang) => met(scales(z, ang * 2.4, TIDE.scaleLo, TIDE.scale, TIDE.scaleHi, 2))); ring(f, z0 + 0.8, 2.3, TIDE.silver); for (const k of [-1, 1]) this.fin(f, [k * 2, z0 + 3], [[k * 11, z0 + 3], [k * 11.4, z0 - 4], [k * 7.4, z0 - 10], [k * 2, z0 - 12]]); },
};

/* -------------------------------- forms -------------------------------- */

const side = (w, add) => (t, a) => Math.max(0, w(t) + add(t, a));
/** A blade of the beast's own skin along `path`; l and r are its half widths left and right. */
function edgeOf(f, b, o) {
  const [tl, tr] = (o.teeth ?? b.teeth)(o);
  f.blade({ path: o.path, l: side(o.l, tl), r: side(o.r ?? o.l, tr), h: o.h ?? b.h, bevel: o.bevel ?? b.bevel, grind: b.grind ?? 0.85, cy: o.cy ?? 0 }, o.skin ?? b.skin(o));
  return track(o.path);
}
function grip(f, b, z0, z1, r) {
  f.lathe(z0, z1, (z) => r + Math.sin(((z - z0) / (z1 - z0)) * Math.PI) * 0.25, b.wrap);
  ring(f, z0 + 0.4, r, b.ring, { w: 0.9 });
  ring(f, z1 - 0.4, r, b.ring, { w: 0.9 });
}
/** `o.hilt` is where the grip ends: further down for a second hand. */
const sword = (b, o) => () => {
  const end = o.hilt ?? -6, f = forge({ x: o.x ?? 20, y: 8, z: [end - 13, 103] });
  const at = edgeOf(f, b, { cut: 1, ...o });
  grip(f, b, end, 9.4, 1.95);
  // A longer hilt has its tang carried up through the guard.
  if (o.hilt) f.lathe(9, 13.4, 1.7, met(b.ring));
  b.pommel(f, end - 0.4, 1);
  b.guard(f, 12.2, 1);
  o.extra?.(f, at, b);
  return f.done(o.size ? { size: o.size } : undefined);
};
const dual = (b, o) => () => {
  const f = forge({ x: o.x, y: 7, z: [-16, 74] });
  const at = edgeOf(f, b, { cut: 1, gum: 0.16, h: b.h * 0.85, ...o });
  grip(f, b, -4.4, 7.4, 1.75);
  b.pommel(f, -4.8, 0.74);
  b.guard(f, 9.6, 0.62);
  o.extra?.(f, at, b);
  return f.done();
};
const spear = (b, o) => () => {
  const f = forge({ x: o.x ?? 16, y: 9, z: [-41, 164] });
  f.lathe(-31, 104, 1.85, b.haft);
  f.lathe(-6, 30, 2.25, b.wrap);
  for (const z of [-6.4, 30.4, 58, 61.4, 80]) ring(f, z, 1.95, b.ring, { w: 0.9 });
  b.pommel(f, -31, 0.8);
  o.head(f, b, (e) => edgeOf(f, b, { cut: 1, ...e }));
  b.collar(f, 96, 108);
  o.extra?.(f, null, b);
  return f.done();
};
const SWEEP = [[3, 90], [-13, 97.4], [-31, 94.6], [-43, 85]];
const scythe = (b, o) => () => {
  const f = forge({ x: [-58, 18], y: 9, z: [-24, 109] });
  f.lathe(-14, 97, 1.95, b.haft);
  for (const [a, c] of [[-10, 22], [40, 54]]) { f.lathe(a, c, 2.3, b.wrap); ring(f, a - 0.4, 2.1, b.ring, { w: 0.9 }); ring(f, c + 0.4, 2.1, b.ring, { w: 0.9 }); }
  // The upper grip: a short peg.
  f.tube([[1, 0, 34], [6, 0, 34.4], [9, 0, 35.6]], [1.5, 1.2], tone(b.haft(34, 0), 1.05));
  f.orb(9.4, 0, 35.8, 1.7, 1.7, 1.7, met(b.ring));
  b.pommel(f, -14, 0.9);
  const at = edgeOf(f, b, { cut: -1, path: [...SWEEP, o.tip], gum: 0.08, ...o, l: (t) => o.l(t) * 1.3 });
  b.collar(f, 82, 95);
  o.extra?.(f, at, b);
  return f.done();
};
const wand = (b, o) => () => {
  const f = forge({ x: 16, y: 10, z: [-16, 78] });
  f.lathe(-6, 20, prof([-6, 1.7], [8, 2.1], [20, 1.8]), b.wrap);
  ring(f, -6.2, 1.7, b.ring, { w: 0.9 }); ring(f, 20.4, 1.8, b.ring, { w: 1 });
  b.pommel(f, -6.6, 0.66);
  o(f, b);
  return f.done();
};
/**
 * Bows are laid out flat: x runs toward the target, z along the bow. `limb` is a path for the upper limb from the
 * riser to the nock; the lower mirrors it.
 */
const bow = (b, o) => () => {
  const f = forge({ x: [-26, 20], y: 9, z: [-60, 60] });
  const nock = o.limb[o.limb.length - 1];
  const L = (t) => o.l(t) * 1.2, R = (t) => (o.r ?? o.l)(t) * 1.2;
  for (const k of [-1, 1]) {
    const path = o.limb.map(([x, z]) => [x, z * k]);
    const at = edgeOf(f, b, { cut: 1, teeth: () => [() => 0, () => 0], vein: true, gum: 0.1, ...o, path, l: k > 0 ? L : R, r: k > 0 ? R : L, cut: k * (o.edge ?? 1), h: o.h ?? ((t) => lerp(2.3, 0.9, t)) });
    o.extra?.(f, at, b, k);
    f.lathe(k > 0 ? nock[1] - 3.4 : -nock[1] + 1.8, k > 0 ? nock[1] - 1.8 : -nock[1] + 3.4, 1.7, met(b.ring), { cx: nock[0] + 0.4 });
  }
  const g = o.grip ?? 6.4;
  f.lathe(-g, g, prof([-g, 2.2], [0, 2.7], [g, 2.2]), b.wrap, { cx: o.limb[0][0], flat: 1 });
  for (const k of [-1, 1]) ring(f, k * (g + 0.4), 2.2, b.ring, { cx: o.limb[0][0], w: 1 });
  o.riser?.(f, b);
  const s = [0, (nock[1] - 2.6) * 0.015, (nock[0] - 1.4) * 0.015];
  return f.done({ turn: true, whole: !!o.whole, bowString: { top: s, bottom: [s[0], -s[1], s[2]], color: o.string ?? b.string ?? 0xe8e0c8, glow: !!o.glowString } });
};
const crossbow = (b, o) => () => {
  const span = o.span ?? 27, f = forge({ x: span + 6, y: [-13, 11], z: [-20, o.reach ?? 80] });
  // Stock: a bar with a grooved track along the top, thickening to the butt.
  f.fill(-3.4, -5, -13, 3.4, 3, 66, (x, y, z) => {
    const w = z < 6 ? 2.6 : 2.4, lo = z < 0 ? -4.4 + ease(0, -12, z) * -0.4 : z < 16 ? lerp(-3.6, -2.4, z / 16) : -2.2;
    if (Math.abs(x) > w || y < lo || y > 2.4 || Math.abs(x) - w + (lo - y) + 0.7 > 0) return null;
    if (y > 1.6) return Math.abs(x) < 0.8 && z > 20 ? shade(b.haft(z, 0) & 0xffffff, 0.45) : Math.abs(x) > 1.7 ? met(b.ring) : b.haft(z, 1);
    return z < 15 && z > 1 ? b.wrap(z, Math.atan2(y, x)) : b.haft(z, Math.atan2(y, x));
  });
  for (const z of [16, 33, 50]) f.block(0, 0, z, 3, 2.9, 0.9, (x, y, q, e) => met(tone(b.ring, e < 0.4 ? 1.15 : 0.95)), 0.6);
  b.pommel(f, -12.4, 0.9);
  // Trigger, its bow and a hand grip.
  f.tube([[0, -3, 3], [0, -7, 1.6], [0, -11, -0.6]], [2.2, 2], (t, q, x, y, z) => b.wrap(y * 1.4, Math.atan2(z - 1, x)), { flat: 1 });
  f.orb(0, -11.4, -0.8, 2.3, 1, 2.3, met(b.ring));
  f.tube([[0, -2.6, 16], [0, -7, 14.6], [0, -7.4, 9], [0, -6, 4]], 0.6, met(b.ring));
  f.tube([[0, -2.4, 11.6], [0, -4.6, 10.8], [0, -5.8, 11.6]], 0.6, met(tone(b.ring, 1.2)));
  const tip = [span, o.sweep ?? 54];
  for (const k of [-1, 1]) {
    const path = [[k * 1.6, 61], [k * span * 0.45, o.mid ?? 60.4], [k * span * 0.86, tip[1] - 1.4], [k * tip[0], tip[1]]];
    const at = edgeOf(f, b, { teeth: () => [() => 0, () => 0], gum: 0.08, h: (t) => lerp(2.3, 1, t), bevel: 1.8, ...o, path, l: k < 0 ? o.r ?? o.l : o.l, r: k < 0 ? o.l : o.r ?? o.l, cut: -k * (o.edge ?? 1) });
    f.tube([[k * (tip[0] - 1.6), 0.4, tip[1] - 1], [0, 2.6, 22]], 0.42, o.glowString ? lit(b.string) : (o.string ?? b.string ?? 0xe8e0c8), { curve: false });
    ring(f, tip[1] - 1, 1, b.ring, { cx: k * (tip[0] - 1.4), w: 0.7 });
    o.extra?.(f, at, b, k);
  }
  f.block(0, 0, 61, 4.6, 3.6, 3.4, (x, y, z, e) => met(tone(b.ring, e < 0.5 ? 1.2 : e < 1 ? 0.7 : 0.95)), 1);
  f.block(0, 3, 22, 1.5, 1.4, 1.4, met(tone(b.ring, 1.15)), 0.4);
  // The bolt on its track.
  f.tube([[0, 3.2, 23], [0, 3.2, 68]], 0.62, 0x8a5c34);
  f.tube([[0, 3.2, 67], [0, 3.2, 73]], [1.5, 0.3], met(0xc8d0d8));
  for (const k of [-1, 1]) f.block(k * 0.9, 3.4, 27, 0.9, 0.4, 2.4, b.glow[2], 0.2);
  // Stirrup.
  if (!o.prow) f.tube([[-3.4, 0, 63], [-4, 0, 70], [0, 0, 73.4], [4, 0, 70], [3.4, 0, 63]], 0.9, met(b.ring)); else o.prow(f, b);
  return f.done();
};
const taper = (w, k = 0.8, base = w) => (t) => (t < 0.1 ? lerp(base, w, t / 0.1) : w * Math.max(0, 1 - ((t - 0.1) / 0.9) ** (1 / k)) ** k);
const swell = (a, m, at = 0.35) => prof([0, a], [at, m], [0.82, m * 0.55], [1, 0]);
/** A mote or two of the beast's glow adrift round a head. */
const motes = (f, c, list) => { for (const [x, y, z, r] of list) f.orb(x, y, z, r, r, r, lit(c)); };
const claw = (f, pts, r, lo, mid, hi, rings = 0) => f.tube(pts, [r, 0.35], horn(lo, mid, hi, rings));

const FORMS = {
  budgeblade: sword(B.budge, { path: [[0, 13], [1.4, 42], [-0.6, 72], [-8, 95]], l: taper(5.6, 0.75), r: taper(5.6, 0.7) }),
  darksword: sword(B.dark, { path: [[0, 13], [-3, 40], [-0.4, 70], [12.6, 97]], l: swell(3.4, 4.2, 0.55), r: swell(3.4, 4.6, 0.6) }),
  yetisword: sword(B.yeti, { path: [[0, 13], [-1.6, 42], [1, 72], [10, 96]], l: taper(5.8, 0.65), r: taper(6.2, 0.6), extra: (f, at, b) => { for (const t of [0.2, 0.36, 0.52, 0.66]) { const q = at(t); shard(f, [q.x - 3, 0, q.z], [q.x - 8 + t * 2, 0, q.z + 6], 1.3, [0x9ad4f2, YETI.iceHi, YETI.ice], { glow: false }); } } }),
  volcsword: sword(B.volc, { path: [[0, 13], [-2, 42], [0, 72], [9.3, 97]], l: prof([0, 4.6], [0.2, 5.2], [0.7, 5.8], [1, 0]), r: prof([0, 4.6], [0.6, 4.6], [1, 0]) }),
  varksword: sword(B.vark, { path: [[0, 13], [-5, 42], [-3, 73], [10, 98]], l: taper(5.4, 0.8), r: taper(5.8, 0.8) }),
  morrowsword: sword(B.morrow, { path: [[0, 13], [1.8, 40], [-0.4, 70], [6.7, 98]], l: taper(4.4, 0.6), r: taper(5, 0.6), extra: (f, at, b) => { b.tines(f, at, [0.16, 0.36, 0.58], -1, [9, 8, 6]); b.tines(f, at, [0.72], 1, [4]); } }),
  bellsword: sword(B.bell, { cut: -1, path: [[0, 13], [4, 42], [2.4, 73], [-9.3, 98]], l: taper(5, 0.75), r: prof([0, 4], [0.3, 6], [0.6, 5], [1, 0]) }),
  velthsword: sword(B.velth, { path: [[0, 13], [-4, 38], [-3, 72], [9.3, 97]], l: taper(3.8, 0.7), r: taper(5, 0.65), extra: (f, at, b) => b.thorns(f, at, [0.14, 0.28, 0.42, 0.56, 0.7, 0.82], -1, [6, 5.4, 5, 4.4, 3.6, 2.8]) }),
  skyrsword: sword(B.skyr, { path: [[0, 13], [-3.6, 44], [-3.4, 76], [10.7, 97]], l: prof([0, 3.8], [0.45, 5.4], [0.8, 4.4], [1, 0]), r: prof([0, 3.8], [0.45, 5], [0.8, 3.8], [1, 0]) }),
  quagsword: sword(B.quag, { path: [[0, 13], [0, 98]], l: line([0, 5], [0.3, 4.8], [0.66, 3.6], [0.84, 4.6], [0.95, 3.4], [1, 0]), extra: (f) => { for (const k of [-1, 1]) f.orb(k * 1.7, 0, 91, 0.9, 2.6, 1.2, QUAG.peatLo); } }),
  grimsword: sword(B.grim, { path: [[0, 13], [0, 32], [-7, 52], [-6, 78], [13.3, 96.7]], l: prof([0, 2.6], [0.2, 2.6], [0.4, 4.4], [0.75, 4.6], [1, 0]), r: prof([0, 2.6], [0.2, 2.6], [0.4, 4], [0.75, 4], [1, 0]) }),
  grandsword: sword(B.grand, { path: [[0, 13], [-2.6, 42], [-1, 74], [9.3, 97]], l: prof([0, 3.8], [0.6, 5], [1, 0]), r: prof([0, 3.8], [0.6, 5.4], [1, 0]), extra: (f, at, b) => { const q = at(0.3), r = at(0.62); b.fin(f, [q.x - 3, q.z], [[q.x - 4, q.z + 13], [q.x - 10, q.z + 11], [q.x - 10, q.z + 4]]); void r; } }),

  budgedual: dual(B.budge, { x: [-12, 20], path: [[0, 10], [-1.4, 30], [2, 48], [14, 65]], l: taper(4.4, 0.75), r: taper(4.4, 0.75) }),
  darkdual: dual(B.dark, { x: [-12, 46], path: [[0, 10], [1, 26], [11, 40], [26, 45.6], [41, 38]], l: prof([0, 2.6], [0.45, 5.2], [1, 0]), r: prof([0, 2.6], [0.45, 4], [1, 0]) }),
  yetidual: dual(B.yeti, { x: [-14, 36], path: [[0, 10], [2, 28], [12, 45], [31, 53]], l: taper(4.4, 0.65), r: taper(4.6, 0.65), extra: (f, at) => { for (const t of [0.26, 0.44, 0.62]) { const q = at(t); shard(f, [q.x - q.dz * 2.4, 0, q.z + q.dx * 2.4], [q.x - q.dz * 7.4 + q.dx * 3, 0, q.z + q.dx * 7.4 + q.dz * 3], 1.1, [0x9ad4f2, YETI.iceHi, YETI.ice], { glow: false }); } } }),
  volcdual: dual(B.volc, { x: [-14, 40], path: [[0, 10], [0, 28], [12, 46], [34.7, 52]], l: prof([0, 3.4], [0.3, 5.2], [1, 0]), r: prof([0, 3.4], [0.3, 3.4], [1, 0]) }),
  varkdual: dual(B.vark, { x: [-14, 38], path: [[0, 10], [3, 30], [15, 46], [33, 53]], l: taper(4.4, 0.85), r: taper(4.8, 0.85) }),
  morrowdual: dual(B.morrow, { x: [-14, 38], path: [[0, 10], [1, 28], [13, 47], [33, 53]], l: taper(3.8, 0.7), r: taper(4.2, 0.7), extra: (f, at, b) => { b.tines(f, at, [0.3, 0.55], -1, [7, 5.4]); } }),
  belldual: dual(B.bell, { cut: -1, x: [-36, 14], path: [[0, 10], [0.6, 28], [-9, 46], [-30, 53]], l: taper(4.2, 0.75), r: prof([0, 3.2], [0.3, 5], [1, 0]) }),
  velthdual: dual(B.velth, { x: [-14, 38], path: [[0, 10], [-3, 28], [9, 48], [33, 53]], l: taper(3.2, 0.65), r: taper(4.2, 0.65), extra: (f, at, b) => b.thorns(f, at, [0.2, 0.36, 0.52, 0.68], -1, [4.6, 4.2, 3.6, 3]) }),
  skyrdual: dual(B.skyr, { x: [-14, 38], path: [[0, 10], [0.4, 22], [10, 35], [22, 39.6], [33, 35]], l: prof([0, 2.8], [0.3, 5], [1, 0]), r: prof([0, 2.8], [0.3, 4], [1, 0]) }),
  quagdual: dual(B.quag, { x: [-14, 37], path: [[0, 10], [4, 26], [16, 42], [32, 51]], l: prof([0, 3.4], [0.5, 3.2], [0.8, 2.8], [1, 0]), teeth: (o) => [() => 0, teeth(2.2, 4.2, 0.14, 0.94, 0.6)] }),
  grimdual: dual(B.grim, { x: [-14, 44], path: [[0, 9], [0, 20], [8, 31], [22, 34], [35, 27], [40, 15]], l: prof([0, 1.8], [0.4, 3.6], [0.8, 2.4], [1, 0]), r: prof([0, 1.8], [0.4, 2.8], [1, 0]) }),
  granddual: dual(B.grand, { x: [-16, 39], path: [[0, 10], [3, 28], [14, 43], [34.7, 52]], l: prof([0, 3], [0.4, 4.4], [1, 0]), r: prof([0, 3], [0.4, 3.8], [1, 0]), extra: (f, at, b) => { const q = at(0.34); b.fin(f, [q.x - 2, q.z], [[q.x - 1, q.z + 12], [q.x - 6, q.z + 9], [q.x - 8, q.z + 3]]); } }),

  budgespear: spear(B.budge, { head: (f, b, e) => { e({ path: [[0, 104], [1, 126], [-4, 153]], l: prof([0, 2.6], [0.3, 6], [1, 0]), r: prof([0, 2.6], [0.3, 6], [1, 0]), teeth: () => [teeth(1.3, 5, 0.34, 0.86), teeth(1.3, 5, 0.34, 0.86)], gum: 0.16 }); } }),
  darkspear: spear(B.dark, { x: 24, head: (f, b, e) => {
    for (const k of [-1, 1]) e({ cut: -k, path: [[k * 1, 104], [k * 10, 109], [k * 12.6, 122], [k * 6, 137]], l: k > 0 ? prof([0, 1.8], [0.4, 3.4], [1, 0]) : prof([0, 1.6], [0.4, 2], [1, 0]), r: k > 0 ? prof([0, 1.6], [0.4, 2], [1, 0]) : prof([0, 1.8], [0.4, 3.4], [1, 0]) });
    e({ path: [[0, 104], [0, 153]], l: prof([0, 2], [0.36, 4.4], [1, 0]), skin: (p) => (Math.abs(p.s) < 0.5 && p.t < 0.84 ? lit(0xb040ff) : Math.abs(p.s) < 1 && p.t < 0.84 ? DARK.scale : ivory(DARK.bladeDark, DARK.blade, DARK.edge, { cut: p.side })(p)) });
    // A strip of wing for a pennant.
    f.slab(-22, 60, -1, 96, (x, z) => { const t = -x / 21, m = 89 - t * 12 + Math.sin(t * 6) * 2.4; return Math.max(Math.abs(z - m) - (6.4 - t * 4.4 + Math.sin(t * 19) * 0.7), x + 1.4, -21 - x); }, 0.35, (d, y, x) => (d < 0.6 ? DARK.membraneHi : wrapT(x, 5) < 0.5 ? DARK.scaleLo : DARK.membrane));
  } }),
  yetispear: spear(B.yeti, { head: (f, b, e) => { e({ path: [[0, 104], [0, 150]], l: line([0, 2.4], [0.24, 5.4], [0.7, 3.4], [1, 0]), teeth: () => [() => 0, () => 0], skin: b.skin({ cut: 1 }) }); for (const k of [-1, 1]) { shard(f, [k * 2, 0, 106], [k * 9.6, 0, 122], 2.1, [0x5aa8dc, YETI.iceHi, YETI.ice], { glow: false }); shard(f, [k * 1.6, k * 1.4, 107], [k * 4.4, k * 5, 118], 1.6, [0x18b8ff, 0xc8f6ff, 0x0a6cc8]); claw(f, [[k * 2, 0, 103], [k * 8, 0, 102], [k * 11, 0, 107]], 1.5, YETI.clawDark, YETI.claw, YETI.clawTip); } } }),
  volcspear: spear(B.volc, { head: (f, b, e) => { e({ path: [[0, 104], [0, 152]], l: (t) => prof([0, 2.4], [0.2, 4.6], [1, 0])(t) + Math.sin(t * 22) * 0.9 * (1 - t) }); for (const k of [-1, 1]) f.tube([[k * 2, 0, 106], [k * 8.6, 0, 108], [k * 10, 0, 119]], [1.9, 0.35], (t) => (t < 0.24 ? lit(0xf04a08) : t < 0.42 ? 0x6a2414 : VOLC.scaleHi)); } }),
  varkspear: spear(B.vark, { head: (f, b, e) => { e({ path: [[0, 104], [-1, 128], [0, 157]], l: taper(3.8, 0.8), r: taper(3.8, 0.8), skin: ivory(VARK.tuskLo, VARK.tusk, VARK.tuskHi, { rings: 6 }) }); for (const k of [-1, 1]) claw(f, [[k * 2, 0, 104], [k * 10, 0, 107], [k * 12, 0, 118], [k * 7.4, 0, 131]], 2.4, VARK.tuskLo, VARK.tusk, VARK.tuskHi, 12); for (const y of [-1, 1]) f.orb(0, y * 3.4, 103, 1.6, 1.4, 1.8, (dx, dy, dz) => lit(dz > 0.2 ? 0xff6a80 : 0xc80c24)); } }),
  morrowspear: spear(B.morrow, { x: 20, head: (f, b, e) => { e({ path: [[0, 104], [0.8, 128], [0, 153]], l: taper(3.4, 0.7), r: taper(3.4, 0.7) }); for (const k of [-1, 1]) { claw(f, [[k * 1.6, 0, 104], [k * 9, 0, 108], [k * 11.4, 0, 120], [k * 8, 0, 137]], 2, MORROW.boneLo, MORROW.bone, MORROW.boneHi); claw(f, [[k * 10.6, 0, 113], [k * 15, 0, 116], [k * 16, 0, 123]], 1.2, MORROW.boneLo, MORROW.bone, MORROW.boneHi); claw(f, [[k * 11, 0, 121], [k * 14, 0, 126], [k * 13.6, 0, 132]], 1, MORROW.boneLo, MORROW.bone, MORROW.boneHi); } chain(f, [[2.4, 0, 97], [8, 0, 96], [8.6, 0, 91]], MORROW.bronze, 0.8); lantern(f, 8.6, 0, 85.6, 2.4, MORROW.bronze, [0x20e068, 0xb8ffc8]); for (let i = 0; i < 5; i++) ring(f, 38 + i * 3, 1.6, MORROW.ironHi, { w: 0.7 }); } }),
  bellspear: spear(B.bell, { head: (f, b, e) => { e({ cut: -1, path: [[0, 106], [2, 130], [-3, 155]], l: taper(4, 0.75), r: prof([0, 2.6], [0.3, 4.6], [1, 0]) }); claw(f, [[2, 0, 106], [9, 0, 109], [9.4, 0, 120], [5, 0, 127]], 2.2, BELL.coral, BELL.coralHi, BELL.boneHi); }, extra: (f) => { f.tube([[-2, 0, 99], [-7, 0, 99], [-7.6, 0, 96]], 0.8, met(BELL.bronze)); bell(f, -7.6, 0, 91.6, 2.8, BELL.verdi, { clap: lit(0x18e0a8) }); } }),
  velthspear: spear(B.velth, { head: (f, b, e) => { e({ path: [[0, 104], [0, 160]], l: taper(3.8, 0.75), r: taper(3.8, 0.75), skin: (p) => (Math.abs(p.s) < 0.4 && p.t < 0.8 ? lit(0xffa010) : p.d < 1.5 ? met(blend(VEL.roseHi, VEL.rose, p.d / 1.5)) : tone(VEL.thornHi, 0.9 + hash3(Math.floor(p.s * 1.3 + 40), Math.floor(p.a / 8), 0, 3) * 0.35)) }); for (const k of [-1, 1]) { claw(f, [[k * 1.6, 0, 108], [k * 8, 0, 114], [k * 13, 0, 108], [k * 12.6, 0, 101]], 1.9, VEL.thornHi, VEL.rose, 0xffa0a8); for (const z of [116, 126, 135]) claw(f, [[k * 1.8, 0, z], [k * 5.6, 0, z + 3]], 1, VEL.thornHi, VEL.rose, 0xffa0a8); } }, extra: (f) => { plume(f, 2, 92, 2.6, 15, 3, { lo: VEL.wingLo, mid: VEL.wing, hi: VEL.wingHi, vein: VEL.vein }, { bend: 1.4 }); } }),
  skyrspear: spear(B.skyr, { head: (f, b, e) => { e({ cut: -1, path: [[0, 104], [3.4, 122], [3, 142], [-6.7, 157]], l: prof([0, 2.6], [0.3, 4.4], [0.8, 3], [1, 0]), r: prof([0, 2.6], [0.4, 5], [0.8, 3.6], [1, 0]) }); claw(f, [[-1.6, 0, 105], [-7, 0, 109], [-7.6, 0, 117]], 1.8, SKY.goldLo, SKY.gold, SKY.goldHi); eye(f, 1, 111, 1.4, 0xffb010, { h: 2, rim: SKY.goldLo }); } }),
  quagspear: spear(B.quag, { head: (f, b, e) => {
    for (const k of [-1, 1]) { e({ path: [[k * 2.4, 104], [k * 5.4, 116], [k * 4.4, 138], [k * 1, 160]], l: () => 0, teeth: () => [k > 0 ? (t, a) => 1.4 * (1 - t) + 0.4 + teeth(1.6, 4, 0.1, 0.95, 0.5)(t, a) : (t) => 2.2 * (1 - t * 0.8), k > 0 ? (t) => 2.2 * (1 - t * 0.8) : (t, a) => 1.4 * (1 - t) + 0.4 + teeth(1.6, 4, 0.1, 0.95, 0.5)(t, a)], h: 1.7, bevel: 1.4, skin: (p) => (p.side === -k && p.d < 1.9 ? QUAG.toothHi : scales(p.a, p.s, QUAG.hideLo, QUAG.hideMid, QUAG.hideHi, 1.9)) }); eye(f, k * 5, 110, 1.3, QUAG.eelEye, { h: 1.6 }); }
    f.blade({ path: [[0, 108], [0, 146]], l: prof([0, 1.8], [0.4, 1.5], [1, 0]), r: prof([0, 1.8], [0.4, 1.5], [1, 0]), h: 0.7, bevel: 1 }, (p) => lit(wrapT(p.a * 0.2 + p.s * 0.2, 1) < 0.5 ? 0x18e8b0 : 0x8affe0));
  }, extra: (f) => { f.tube([[2, 0, 97], [7.4, 0, 97], [8.2, 0, 94]], 0.7, met(QUAG.ironHi)); lantern(f, 8.2, 0, 88.4, 2.3, QUAG.brass, [0x18e8b0, 0xc0fff0]); } }),
  grimspear: spear(B.grim, { head: (f, b, e) => { for (const k of [0, -1, 1]) e({ cut: k || 1, path: k ? [[0, 104], [k * 7.4, 106], [k * 8.6, 114], [k * 7.6, 141]] : [[0, 104], [0, 154]], l: prof([0, 1.9], [0.5, 1.7], [1, 0]), bevel: 1.2, h: 1.5, teeth: () => [() => 0, () => 0] }); f.tube([[-7.8, 0, 112], [7.8, 0, 112]], 0.9, met(GRIM.ironMid)); }, extra: (f) => { plume(f, 2.4, 95, 2.8, 14, 1.8, { lo: 0x15151e, mid: 0x262638, hi: 0x4c5478, vein: 0x6a7090 }); plume(f, 3, 96, 2.45, 12, 1.6, { lo: 0x15151e, mid: 0x262638, hi: 0x4c5478, vein: 0x6a7090 }, { y: 1 }); } }),
  grandspear: spear(B.grand, { head: (f, b, e) => { for (const k of [0, -1, 1]) e({ cut: k || 1, path: k ? [[0, 104], [k * 9, 106], [k * 11, 115], [k * 9.4, 138]] : [[0, 104], [0, 153]], l: k ? prof([0, 2], [0.4, 1.9], [0.8, 2.2], [1, 0]) : prof([0, 2.2], [0.6, 2.4], [0.78, 3.6], [1, 0]), bevel: 1.4 }); for (const k of [-1, 1]) f.tube([[k * 9.6, 0, 130], [k * 6, 0, 126]], [1.2, 0.35], met(TIDE.nacre)); f.orb(0, 0, 109, 2.2, 3, 2.2, (dx, dy, dz) => lit(dz > 0.3 ? 0xe8feff : 0x5ad0f0)); } }),

  darkscythe: scythe(B.dark, { tip: [-53, 71], l: prof([0, 6], [0.25, 10.4], [0.7, 5], [1, 0]), r: prof([0, 2], [0.5, 2], [1, 0]), extra: (f) => { wing(f, [2, 92], [[12, 104], [17, 95], [15, 85], [6, 80]], 0.4, { skin: DARK.membrane, hi: DARK.membraneHi, bone: horn(DARK.scaleHi, DARK.blade, DARK.edge) }, { h: 0.6, r: 1.2 }); gem(f, 0, 90, 2.4, [0xb040ff, 0xf0c8ff, 0x6a14c0], { rim: DARK.trim, sides: 4, rz: 3.4, h: 3.2 }); } }),
  yetiscythe: scythe(B.yeti, { tip: [-48, 71], l: prof([0, 5], [0.3, 9], [0.7, 5], [1, 0]), r: prof([0, 2.4], [0.5, 2], [1, 0]), extra: (f, at) => { for (const [t, l] of [[0.18, 9], [0.34, 8], [0.5, 7], [0.66, 5.6]]) { const q = at(t); shard(f, [q.x, 0, q.z + 1], [q.x + 2 - q.dx * 1, 0, q.z + l], 1.7, [0x5aa8dc, YETI.iceHi, YETI.ice], { glow: false }); } shard(f, [0, 0, 94], [2, 0, 107], 2.2, [0x18b8ff, 0xc8f6ff, 0x0a6cc8]); for (const z of [30, 62]) f.orb(0, 0, z, 3.4, 3.4, 2, pelt(YETI.fur, YETI.furHi, YETI.furWhite)); } }),
  volcscythe: scythe(B.volc, { tip: [-46, 70], l: prof([0, 5], [0.2, 9.4], [0.6, 6], [1, 0]), r: prof([0, 2.6], [0.4, 2.2], [1, 0]), extra: (f, at) => { spikes(f, at, [0.2, 0.36, 0.52], 1, [7, 6, 4.6], 1.5, (t) => (t < 0.3 ? 0x8a2408 : VOLC.scaleHi), -0.5); f.orb(0, 0, 91, 3.8, 3.8, 3.8, (dx, dy, dz) => lit(wrapT(Math.atan2(dz, dx) * 1.3 + dy * 2, 1) < 0.3 ? 0xffd050 : 0xff4a08)); f.tube([[2, 0, 92], [9, 0, 95], [12, 0, 103]], [2, 0.35], horn(VOLC.scale, VOLC.scaleHi, 0x6a6470)); } }),
  varkscythe: scythe(B.vark, { tip: [-46, 70], band: 11, l: prof([0, 4.4], [0.24, 7.4], [0.7, 4.4], [1, 0]), r: prof([0, 3], [0.4, 2.6], [1, 0]), extra: (f, at) => { spikes(f, at, [0.16, 0.3, 0.44, 0.58, 0.7], 1, [6.4, 6, 5.2, 4.4, 3.4], 1.5, horn(VARK.tuskLo, VARK.tusk, VARK.tuskHi, 4), 0.2); gem(f, 0, 90, 2.2, [0xd80c28, 0xff6a80, 0x7a0414], { rim: VARK.goldHi, h: 3.7 }); claw(f, [[2, 0, 92], [8, 0, 96], [9, 0, 104]], 2, VARK.tuskLo, VARK.tusk, VARK.tuskHi, 6); } }),
  morrowscythe: scythe(B.morrow, { tip: [-46, 70], l: prof([0, 4], [0.24, 7], [0.7, 4.4], [1, 0]), r: prof([0, 2.4], [0.4, 2], [1, 0]), extra: (f, at, b) => { b.tines(f, at, [0.14, 0.3, 0.46, 0.62], 1, [10, 9, 7.4, 5.4]); chain(f, [[3, 0, 88], [8, 0, 88], [8.6, 0, 83]], MORROW.bronze, 0.8); lantern(f, 8.6, 0, 77.4, 2.5, MORROW.bronze, [0x20e068, 0xb8ffc8]); for (let i = 0; i < 6; i++) ring(f, 60 + i * 3, 1.7, MORROW.ironHi, { w: 0.7 }); } }),
  bellscythe: scythe(B.bell, { tip: [-46, 70], l: prof([0, 4.6], [0.24, 7.4], [0.7, 4.8], [1, 0]), r: prof([0, 3], [0.3, 3.4], [1, 0]), extra: (f, at) => { for (const t of [0.14, 0.3, 0.46, 0.6]) { const q = at(t); f.orb(q.x, 0, q.z + 2.6, 1.5, 2.4, 1.5, (dx, dy, dz) => (dz > 0.3 ? BELL.barnacleHi : BELL.barnacle)); } f.lathe(95, 104, line([95, 4.6], [104, 0.4]), (z, ang) => (wrapT(z + ang, 2) < 0.6 ? BELL.verdiLo : BELL.verdi), { sides: 4 }); for (let i = 0; i < 4; i++) f.tube([[2.4, 0, 86 - i], [5 + i, i - 1.5, 80], [4 + i * 1.6, i - 1.5, 68 + i * 3]], [1.2, 0.5], i & 1 ? BELL.kelp : BELL.kelpHi); } }),
  velthscythe: scythe(B.velth, { tip: [-46, 70], l: prof([0, 4.4], [0.24, 7.6], [0.7, 4.4], [1, 0]), r: prof([0, 2], [0.4, 1.8], [1, 0]), extra: (f, at, b) => { b.thorns(f, at, [0.12, 0.24, 0.36, 0.48, 0.6, 0.72], 1, [5.6, 5.4, 5, 4.4, 3.6, 3]); for (const [z, a] of [[26, 0], [37, 2.4], [60, 1], [71, 3.6]]) rose(f, Math.cos(a) * 2.6, Math.sin(a) * 2.6, z, 2.1, [VEL.petalLo, VEL.petal, VEL.petalHi]); f.tube([[1, 0, 94], [5, 0, 101], [2, 0, 106], [-1, 0, 103]], [1.4, 0.5], VEL.barkHi); } }),
  skyrscythe: scythe(B.skyr, { tip: [-46.7, 70], l: prof([0, 4], [0.24, 7], [0.7, 4.4], [1, 0]), r: prof([0, 2], [0.4, 2], [1, 0]), skin: (p) => { if (p.side < 0 && p.d < 2.2) return met(p.d < 0.5 ? SKY.goldHi : SKY.gold); if (p.side < 0 && p.d < 2.6) return SKY.slateLo; if (Math.abs(p.s - 1) < 0.45) return p.t < 0.8 ? lit(0x5aa8ff) : SKY.white; const k = wrapT(p.a - Math.abs(p.s - 1) * 1.1, 3.4); return k < 0.5 ? SKY.slateLo : Math.floor((p.a - Math.abs(p.s - 1) * 1.1) / 3.4) % 5 === 0 ? SKY.white : tone(SKY.slateMid, 1.2 - k * 0.09); }, extra: (f, at, b) => { for (const [t, l] of [[0.12, 13], [0.26, 11.6], [0.4, 9.6], [0.54, 7.6]]) { const q = at(t); plume(f, q.x, q.z + 1, Math.atan2(-0.55, 0.85), l, 1.9, b.feathers, { h: 0.7 }); } f.tube([[0, 0, 94], [1.4, 0, 100], [0, 0, 107]], [1.3, 0.35], met(SKY.copperHi)); } }),
  quagscythe: scythe(B.quag, { tip: [-46, 70], l: prof([0, 4], [0.24, 6.4], [0.7, 4], [1, 0]), r: prof([0, 2.6], [0.4, 2.6], [1, 0]), teeth: () => [teeth(2.2, 4.4, 0.08, 0.94, 0.6), () => 0], extra: (f, at) => { for (const t of [0.12, 0.26, 0.4, 0.54, 0.68]) { const q = at(t); plume(f, q.x, q.z + 1.4, -0.25 - t * 0.5, 8.4 - t * 6, 2.2, { lo: QUAG.hide, mid: QUAG.hideHi, hi: QUAG.slick }, { h: 0.8, vein: false }); } for (const [x, z] of [[4, 78], [6, 81]]) f.tube([[2, 0, 86], [x + 1, 0, z], [x, 0, z - 14]], [0.9, 0.7], (t) => (t > 0.5 && t < 0.84 ? QUAG.cattailHi : QUAG.reed)); eye(f, -5, 92.4, 1.7, QUAG.gatorEye, { h: 2.4, rim: QUAG.hideHi }); } }),
  grimscythe: scythe(B.grim, { tip: [-46, 72], l: prof([0, 4], [0.2, 7.4], [0.7, 4.6], [1, 0]), r: prof([0, 2], [0.4, 1.6], [1, 0]), extra: (f, at, b) => { b.coal(f, 2, 92, 3.2); f.tube([[-3, 0, 84], [-10, 0, 88], [-15, 0, 94]], [1, 0.8], met(GRIM.ironMid)); } }),
  grandscythe: scythe(B.grand, { tip: [-46, 70], l: prof([0, 4], [0.3, 7.4], [0.7, 5], [1, 0]), r: prof([0, 2.4], [0.4, 2.6], [1, 0]), extra: (f, at, b) => { for (const [t, l] of [[0.16, 8], [0.32, 7], [0.48, 6]]) { const q = at(t); claw(f, [[q.x, 0, q.z + 1], [q.x + 1, 0, q.z + l * 0.6], [q.x + 3.4, 0, q.z + l]], 1.6, TIDE.nacreLo, TIDE.nacre, TIDE.silverHi); } f.orb(0, 0, 91, 3, 3.8, 3, (dx, dy, dz) => lit(dz > 0.3 ? 0xe8feff : 0x5ad0f0)); claw(f, [[0, 0, 94], [1, 0, 100], [4, 0, 106]], 2, TIDE.coral, TIDE.coralHi, TIDE.nacre); } }),

  budgewand: wand(B.budge, (f, b) => { edgeOf(f, b, { path: [[0, 19], [-3, 34], [-1, 48], [3, 58]], l: taper(3, 0.8), r: taper(3, 0.8), teeth: () => [() => 0, () => 0], gum: 0.2 }); for (const k of [-1, 1]) claw(f, [[k * 1.4, 0, 21], [k * 7, 0, 23], [k * 7, 0, 30]], 1.4, BUDGE.hornDark, BUDGE.horn, BUDGE.tooth, 5); flame(f, 3.4, 0, 56, 14, 3.6, [0xff7a10, 0xffb83a, 0xfff0b0], { lean: 1 }); }),
  darkwand: wand(B.dark, (f) => { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), q = Math.sin(a); claw(f, [[c * 1.4, q * 1.4, 20], [c * 6.6, q * 6.6, 28], [c * 6, q * 6, 40]], 1.7, DARK.scaleHi, DARK.blade, DARK.edge); } shard(f, [0, 0, 22], [0, 0, 62], 4.2, [0xb040ff, 0xf0c8ff, 0x7a1ad8]); shard(f, [2, 1, 24], [6, 2, 46], 1.6, [0xb040ff, 0xf0c8ff, 0x7a1ad8]); motes(f, 0xc060ff, [[-6, 2, 50, 0.9], [5, -3, 55, 0.8], [-3, 3, 61, 0.7]]); }),
  yetiwand: wand(B.yeti, (f) => { f.orb(0, 0, 21, 4, 4, 2.6, pelt(YETI.fur, YETI.furHi, YETI.furWhite)); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5, c = Math.cos(a), q = Math.sin(a); claw(f, [[c * 1.6, q * 1.6, 22], [c * 6, q * 6, 27], [c * 5, q * 5, 37]], 1.6, YETI.clawDark, YETI.claw, YETI.clawTip); } shard(f, [0, 0, 23], [0, 0, 60], 3.8, [0x18b8ff, 0xc8f6ff, 0x0a6cc8]); shard(f, [-2, 1, 25], [-7, 2, 45], 1.8, [0x5ad0ff, 0xe0fbff, 0x1a80d0]); shard(f, [2, -1, 25], [6, -3, 48], 1.7, [0x5ad0ff, 0xe0fbff, 0x1a80d0]); }),
  volcwand: wand(B.volc, (f, b) => { edgeOf(f, b, { path: [[0, 19], [2.6, 34], [1, 46], [-3, 56]], l: taper(2.8, 0.8), r: taper(2.8, 0.8), teeth: () => [() => 0, () => 0] }); f.tube([[0, 0, 21], [5, 0, 24], [6, 0, 31]], [1.5, 0.35], VOLC.scaleHi); f.orb(-3, 0, 60, 3.6, 3.6, 4.2, (dx, dy, dz) => lit(Math.hypot(dx, dz) < 0.45 ? 0xffe08a : dz > 0.4 ? 0xffa020 : 0xff4a08)); motes(f, 0xff7a10, [[-7, 1, 64, 0.9], [1, -1, 67, 0.8]]); }),
  varkwand: wand(B.vark, (f) => { claw(f, [[0, 0, 20], [-3, 0, 36], [1, 0, 52]], 2.7, VARK.tuskLo, VARK.tusk, VARK.tuskHi, 14); for (const z of [22, 25]) f.lathe(z, z + 1.4, 3, met(VARK.goldHi)); tuft(f, 21, 2, 6, [VARK.fur, VARK.furHi, VARK.furLo], 9); f.lathe(47, 51, 2.1, met(VARK.gold), { cx: 0 }); shard(f, [0.8, 0, 49], [3, 0, 68], 2.8, [0xffa020, 0xffe08a, 0xd86808]); shard(f, [0, 0, 50], [-2.6, 0, 60], 1.5, [0xffa020, 0xffe08a, 0xd86808]); gem(f, 0, 24, 1.2, [0xd80c28, 0xff6a80, 0x7a0414], { h: 3 }); }),
  morrowwand: wand(B.morrow, (f) => { for (const [a, c, r] of [[21, 33, 2.1], [33, 43, 1.9], [43, 51, 1.7]]) f.lathe(a, c, (z) => r + 0.9 * Math.abs((z - (a + c) / 2) / ((c - a) / 2)) ** 3, (z, ang) => (hash3(Math.floor(z / 2), Math.floor(ang * 2), 1, 7) > 0.92 ? MORROW.mossHi : tone(MORROW.bone, 0.9 + Math.sin(ang * 4) * 0.08))); f.lathe(49, 54, line([49, 2.2], [54, 3.6]), (z) => met(z > 52.8 ? MORROW.bronzeHi : MORROW.bronze)); flame(f, 0, 0, 53, 17, 3.4, [0x14c858, 0x50f890, 0xe0ffe8]); for (const k of [-1, 1]) claw(f, [[k * 1.6, 0, 45], [k * 6, 0, 48], [k * 6.4, 0, 56]], 1.2, MORROW.boneLo, MORROW.bone, MORROW.boneHi); f.tube([[2.4, 2, 53], [3.2, 2.4, 48], [3, 2.4, 44]], [0.9, 0.5], 0xe8e2cc); }),
  bellwand: wand(B.bell, (f, b) => { edgeOf(f, b, { cut: -1, path: [[0, 19], [3, 34], [2, 48], [-3, 58]], l: taper(2.8, 0.7), r: taper(3.2, 0.7), teeth: () => [teeth(1, 3.6, 0.2, 0.9, 0.6), () => 0] }); f.lathe(20, 25, line([20, 3.6], [25, 2.6]), (z) => (z < 21 ? met(BELL.bronzeHi) : BELL.verdi)); f.orb(-3.4, 0, 61, 3.2, 3.2, 3.2, (dx, dy, dz) => lit(dx < 0 && dz > 0.2 ? 0xd8fff4 : Math.hypot(dx, dz) > 0.75 ? 0x0ab488 : 0x4af0c4)); claw(f, [[-1, 0, 54], [2.4, 0, 58], [1.4, 0, 64]], 1.3, BELL.coral, BELL.coralHi, BELL.boneHi); motes(f, 0x4af0c4, [[1, 2, 67, 0.8], [-8, -1, 65, 0.9]]); }),
  velthwand: wand(B.velth, (f) => { for (const o of [0, Math.PI]) f.tube(Array.from({ length: 9 }, (_, i) => [Math.cos(i * 0.95 + o) * (1.9 - i * 0.1), Math.sin(i * 0.95 + o) * (1.9 - i * 0.1), 19 + i * 4.4]), [1.6, 0.9], (t, q, x, y, z, s) => tone(o ? VEL.barkMid : VEL.thornHi, s > 0 ? 1.15 : 0.85)); for (const [z, k] of [[26, 1], [33, -1], [40, 1], [47, -1]]) claw(f, [[k * 1.4, 0, z], [k * 5, 0, z + 2.4]], 0.9, VEL.thornHi, VEL.rose, 0xffa0a8); rose(f, 0, 0, 22, 3.2, [VEL.petalLo, VEL.petal, VEL.petalHi]); for (let i = 0; i < 5; i++) { const a = i * 1.257, c = Math.cos(a), q = Math.sin(a); f.tube([[c, q, 53], [c * 4.6, q * 4.6, 58], [c * 3, q * 3, 66]], [1.4, 0.4], i & 1 ? VEL.petal : VEL.petalHi); } f.orb(0, 0, 60, 2.7, 2.7, 3.6, (dx, dy, dz) => lit(dz > 0.35 ? 0xffe8a0 : 0xffa010)); }),
  skyrwand: wand(B.skyr, (f, b) => { f.tube([[0, 0, 20], [0.6, 0, 40], [0, 0, 64]], [1.5, 0.5], met(SKY.copperHi)); f.lathe(20, 27, line([20, 3], [27, 2]), (z) => met(wrapT(z, 2.4) < 0.6 ? SKY.copperLo : SKY.copperHi)); plume(f, 0.4, 24, 0.02, 41, 5, b.feathers, { h: 0.9, notch: 3 }); f.tube([[0, 0, 26], [0.6, 0, 62]], 1, SKY.whiteHi); f.tube([[0, 0, 62], [3, 0, 65], [-1.4, 0, 67.6], [1.6, 0, 73]], [1.1, 0.4], lit(0x9ad4ff), { curve: false }); motes(f, 0x5aa8ff, [[4, 1, 70, 0.8], [-4, -1, 64, 0.8]]); }),
  quagwand: wand(B.quag, (f) => { f.tube([[0, 0, 19], [-3, 0, 32], [1, 0, 46], [7, 0, 55], [8.4, 0, 60]], [2.4, 1], (t, q, x, y, z) => (wrapT(t * 14, 1) < 0.2 ? QUAG.hideLo : tone(QUAG.hideHi, x > 0 ? 1.1 : 0.9))); for (const [x, z, l] of [[-2.6, 28, 5], [-1.6, 38, 4]]) plume(f, x, z, -1.1, l, 1.4, { lo: QUAG.moss, mid: QUAG.mossHi, hi: QUAG.slick }, {}); f.orb(8.8, 0, 63, 4, 4, 4.4, (dx, dy, dz) => { const k = Math.hypot(dx, dz); return lit(k < 0.4 ? 0xe0fff8 : k < 0.75 ? 0x4af0c4 : 0x12c090); }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; f.tube([[8.6 + Math.cos(a) * 1, Math.sin(a), 58], [8.6 + Math.cos(a) * 4, Math.sin(a) * 4, 60], [8.6 + Math.cos(a) * 4, Math.sin(a) * 4, 64]], [0.9, 0.4], QUAG.hideHi); } motes(f, 0x4af0c4, [[14, 0, 68, 0.8], [3, 1, 67, 0.7]]); }),
  grimwand: wand(B.grim, (f) => { f.tube([[0, 0, 19], [1.2, 0, 34], [-0.4, 0, 50]], [2, 1.4], (t, q, x, y, z) => tone(GRIM.woodHi ?? 0x7a5636, 0.9 + Math.sin(z * 0.5 + x * 2) * 0.12)); f.tube([[1, 0, 36], [4.6, 0, 40], [5, 0, 44]], [1.1, 0.4], 0x6a4a2e); f.lathe(44, 48, 2.2, wraps.wire(GRIM.twine, GRIM.twineHi, 3, 4)); f.orb(0, 0, 57, 6.4, 6, 5.4, (dx, dy, dz) => { const a = Math.atan2(dy, dx), fr = Math.abs(dy) > 0.55; const ex = Math.abs(Math.abs(dx) - 0.36), mouth = Math.abs(dz + 0.34 + Math.abs(dx) * -0.22) < 0.13 && Math.abs(dx) < 0.6 && wrapT(dx * 4, 1) > 0.22; if (fr && ((ex < 0.2 - (dz - 0.08) * 0.5 && dz > 0.06 && dz < 0.42) || mouth)) return lit(0xffd84a); if (fr && dz < 0.5 && dz > -0.6 && Math.abs(dx) < 0.72 && (ex < 0.27 && dz > 0 || Math.abs(dz + 0.34 - Math.abs(dx) * 0.22) < 0.2 && Math.abs(dx) < 0.66)) return GRIM.gourdLo; return tone(GRIM.gourdMid, wrapT(a * 1.6, 1) < 0.2 ? 0.7 : 1.05 + dz * 0.12); }); f.tube([[0, 0, 61.6], [0.6, 0, 64.6], [2.6, 0, 66.4]], [1.3, 0.7], GRIM.stalk); tuft(f, 45, 2, 7, [GRIM.straw, GRIM.strawHi, GRIM.strawLo], 11); }),
  grandwand: wand(B.grand, (f, b) => { f.tube([[0, 0, 19], [-1.8, 0, 32], [1, 0, 46], [0, 0, 55]], [2.4, 1.4], (t, q, x, y, z) => tone(TIDE.coral, hash3(Math.floor(z / 2), Math.floor(x), 0, 4) > 0.86 ? 1.3 : 0.94 + x * 0.05)); for (const [x, z, k] of [[-1.4, 30, -1], [0.4, 41, 1]]) f.tube([[x, 0, z], [x + k * 5, 0, z + 3], [x + k * 6, 0, z + 7]], [1.3, 0.5], TIDE.coralHi); for (const k of [-1, 1]) b.fin(f, [k * 1, 22], [[k * 6, 32], [k * 9, 27], [k * 8, 21]]); f.orb(0, 0, 62, 5, 5, 5, (dx, dy, dz) => lit(dx < -0.1 && dz > 0.3 ? 0xf0feff : wrapT(Math.atan2(dz, dx) * 0.48 + Math.hypot(dx, dz) * 1.4, 1) < 0.34 ? 0x8ae4f8 : 0x18b0e8)); f.lathe(66, 73, line([66, 2.6], [73, 0.3]), lit(0x8ae4f8)); for (let i = 0; i < 3; i++) { const a = i * 2.094; f.tube([[Math.cos(a), Math.sin(a), 54], [Math.cos(a) * 5.6, Math.sin(a) * 5.6, 58], [Math.cos(a) * 4.8, Math.sin(a) * 4.8, 65]], [1.2, 0.4], TIDE.nacre); } }),

  budgebow: bow(B.budge, { limb: [[1, 4], [-0.6, 20], [-9, 40], [-12, 54]], l: taper(2.8, 0.9), r: taper(3, 0.9), extra: (f, at, b, k) => { wing(f, [1, 9 * k], [[9, 11 * k], [9.6, 22 * k], [3, 36 * k], [-3, 38 * k]], 0.18, { skin: BUDGE.membrane, hi: BUDGE.membraneHi, bone: horn(BUDGE.scaleLo, BUDGE.scale, BUDGE.scaleHi) }, { h: 0.4, r: 0.9 }); claw(f, [[-11, 0, 51 * k], [-8, 0, 56 * k], [-10.4, 0, 58 * k]], 1.3, BUDGE.hornDark, BUDGE.horn, BUDGE.tooth); }, riser: (f) => { f.orb(3, 0, 0, 2.6, 2.8, 4.4, (dx, dy, dz, x, y, z) => scales(z + 90, y, BUDGE.scaleLo, BUDGE.scale, BUDGE.scaleHi, 2)); eye(f, 4, 0, 1.3, BUDGE.eye, { h: 2.2 }); } }),
  darkbow: bow(B.dark, { glowString: true, limb: [[1, 4], [2, 18], [-7, 38], [-14.6, 54]], l: prof([0, 2], [0.5, 3.6], [1, 0]), r: prof([0, 2], [0.5, 2.8], [1, 0]), extra: (f, at, b, k) => wing(f, [2, 10 * k], [[11.4, 14 * k], [11, 26 * k], [3, 38 * k]], 0.3, { skin: DARK.membrane, hi: DARK.membraneHi, bone: horn(DARK.scaleHi, DARK.blade, DARK.edge) }, { h: 0.45, r: 1 }), riser: (f) => { shard(f, [2, 0, 0], [10, 0, 0], 2, [0xb040ff, 0xf0c8ff, 0x6a14c0]); } }),
  yetilongbow: bow(B.yeti, { limb: [[1, 4], [1.4, 20], [-8, 40], [-13, 54]], l: taper(3, 0.8), r: taper(3.2, 0.8), extra: (f, at, b, k) => { for (const [t, l] of [[0.2, 8], [0.38, 7.4], [0.56, 6.4], [0.74, 5]]) { const q = at(t); shard(f, [q.x + 1, 0, q.z], [q.x + l, 0, q.z + k * 3.4], 1.3, [0x5aa8dc, YETI.iceHi, YETI.ice], { glow: false }); } f.orb(1, 0, 8.6 * k, 3.4, 3.4, 1.9, pelt(YETI.fur, YETI.furHi, YETI.furWhite)); }, riser: (f) => gem(f, 1, 0, 1.6, [0x18b8ff, 0xc8f6ff, 0x0a5cb0], { rim: YETI.trim, sides: 6 }) }),
  volcbow: bow(B.volc, { limb: [[1, 4], [2.4, 19], [-7, 39], [-14, 54]], l: prof([0, 2.2], [0.5, 2.8], [1, 0]), r: prof([0, 2.2], [0.5, 2.8], [1, 0]), extra: (f, at, b, k) => { wing(f, [2.4, 9 * k], [[12, 11 * k], [12.4, 21 * k], [6, 32 * k]], 0.34, { skin: VOLC.membrane, hi: VOLC.membraneHi, bone: VOLC.scaleHi }, { h: 0.45, r: 1.1 }); spikes(f, at, [0.7], k, [5], 1.2, VOLC.scaleHi); }, riser: (f) => f.orb(3.6, 0, 0, 2.8, 2.8, 3.4, (dx, dy, dz) => lit(Math.hypot(dx, dz) < 0.5 ? 0xffd050 : 0xff4a08)) }),
  varkbow: bow(B.vark, { band: 9, edge: -1, limb: [[1, 4], [1, 20], [-7, 40], [-12, 54]], l: taper(3.2, 0.9), r: taper(3.2, 0.9), extra: (f, at, b, k) => { claw(f, [[2, 0, 9 * k], [8, 0, 10 * k], [9.6, 0, 17 * k]], 1.7, VARK.tuskLo, VARK.tusk, VARK.tuskHi, 6); gem(f, 1.4, 9.4 * k, 1.5, [0xd80c28, 0xff6a80, 0x7a0414], { rim: VARK.goldHi }); }, riser: (f) => tuft(f, -5, 2.2, 6, [VARK.fur, VARK.furHi, VARK.furLo], 9) }),
  morrowbow: bow(B.morrow, { limb: [[1, 4], [2, 20], [-7, 40], [-13, 54]], l: taper(2.5, 0.75), r: taper(2.8, 0.75), extra: (f, at, b, k) => b.tines(f, at, [0.22, 0.44, 0.66], k, [8.4, 7, 5]), riser: (f) => { chain(f, [[2, 0, -8], [6, 0, -9], [6.4, 0, -13]], MORROW.bronze, 0.75); lantern(f, 6.4, 0, -18, 2, MORROW.bronze, [0x20e068, 0xb8ffc8]); } }),
  bellbow: bow(B.bell, { edge: 1, limb: [[1, 4], [1, 20], [-8, 40], [-13, 54]], l: taper(3, 0.85), r: taper(3, 0.85), teeth: () => [() => 0, () => 0], extra: (f, at, b, k) => { for (const t of [0.3, 0.5, 0.68]) { const q = at(t); f.orb(q.x + 2.6, 0, q.z, 1.3, 2.2, 1.3, (dx) => (dx > 0.2 ? BELL.barnacleHi : BELL.barnacle)); } f.lathe(k > 0 ? 8 : -12, k > 0 ? 12 : -8, 3.1, (z, ang) => (wrapT(z, 4) < 0.7 || wrapT(z, 4) > 3.3 ? met(BELL.bronzeHi) : BELL.verdi), { cx: 1 }); }, riser: (f) => { f.tube([[2.4, 0, -10], [6, 0, -10], [6.6, 0, -12]], 0.7, met(BELL.bronze)); bell(f, 6.6, 0, -15.6, 2.2, BELL.verdi, { clap: lit(0x18e0a8) }); } }),
  velthbow: bow(B.velth, { edge: 1, string: 0x9cc870, limb: [[1, 4], [2.6, 18], [-6, 40], [-13, 54]], l: taper(2.8, 0.8), r: taper(2.8, 0.8), extra: (f, at, b, k) => { plume(f, 2.4, 11 * k, k > 0 ? 0.2 : Math.PI - 0.2, 24, 4.4, { lo: VEL.wingLo, mid: VEL.wing, hi: VEL.wingHi, vein: VEL.vein }, { h: 0.5, bend: -k * 3 }); b.thorns(f, at, [0.62, 0.76], k, [4, 3]); rose(f, 2, 0, 9 * k, 2.3, [VEL.petalLo, VEL.petal, VEL.petalHi]); } }),
  skyrbow: bow(B.skyr, { edge: 1, string: 0xd0ecff, limb: [[1, 4], [3, 17], [-5, 38], [-14, 54]], l: prof([0, 2.4], [0.4, 3], [1, 0]), r: prof([0, 2.4], [0.4, 3], [1, 0]), extra: (f, at, b, k) => { for (const [t, l] of [[0.16, 15], [0.3, 13], [0.44, 11]]) { const q = at(t); plume(f, q.x + 1.4, q.z, k > 0 ? 0.62 - t * 0.5 : Math.PI - 0.62 + t * 0.5, l, 1.8, b.feathers, { h: 0.55, tip: SKY.white }); } }, riser: (f) => gem(f, 1, 0, 1.6, [0xffb010, 0xfff0a8, 0xc87008], { rim: SKY.goldHi }) }),
  quagbow: bow(B.quag, { limb: [[1, 4], [2, 19], [-7, 40], [-13, 54]], l: taper(3, 0.85), r: taper(3, 0.85), teeth: () => [() => 0, () => 0], skin: (p) => (p.d < 0.6 ? tone(QUAG.hideLo, 1.2) : Math.abs(p.s) < 0.45 && wrapT(p.a, 6) < 3.4 ? lit(0x18e8b0) : scales(p.a, p.s, QUAG.hideLo, QUAG.hideMid, QUAG.hideHi, 1.9)), extra: (f, at, b, k) => { for (const t of [0.2, 0.34, 0.48, 0.62, 0.76]) { const q = at(t); plume(f, q.x + 1.6, q.z, k > 0 ? 0.9 : Math.PI - 0.9, 6.6 - t * 3, 1.8, { lo: QUAG.hide, mid: QUAG.hideHi, hi: QUAG.slick }, { h: 0.6, vein: false }); } eye(f, -11, 50 * k, 1, QUAG.eelEye, { h: 1.2 }); }, riser: (f) => { for (const z of [-3, 0, 3]) f.tube([[2.4, 0, z], [5, 0, z + 0.6]], [1, 0.35], QUAG.toothHi); } }),
  grimbow: bow(B.grim, { edge: 1, limb: [[1, 4], [1.6, 20], [-8, 38], [-17, 50], [-15, 55]], l: taper(2.6, 0.9), r: taper(2.6, 0.9), skin: (p) => (wrapT(p.a, 14) < 2.6 ? wraps.wire(GRIM.twine, GRIM.twineHi, 3, 4)(p.a, p.s) : tone(GRIM.woodHi ?? 0x7a5636, 0.9 + Math.sin(p.s * 2.4 + Math.sin(p.a * 0.2) * 2) * 0.13)), extra: (f, at, b, k) => spikes(f, at, [0.2, 0.32, 0.44, 0.56, 0.68, 0.8], k, [6.4, 6.2, 5.8, 5.2, 4.4, 3.6], 0.9, (t) => met(t > 0.6 ? GRIM.edge : hash3(Math.floor(t * 9), 1, 0, 2) > 0.5 ? GRIM.rust : GRIM.ironMid), 0.35), riser: (f, b) => { b.coal(f, 4, 0, 1.9); tuft(f, -6, 2.2, 7, [GRIM.straw, GRIM.strawHi, GRIM.strawLo], 11); } }),
  grandbow: bow(B.grand, { edge: 1, string: 0x86e2f4, limb: [[1, 4], [3, 18], [-4, 38], [-14, 54]], l: prof([0, 2.2], [0.4, 2.8], [1, 0]), r: prof([0, 2.2], [0.4, 2.8], [1, 0]), teeth: () => [() => 0, () => 0], extra: (f, at, b, k) => { b.fin(f, [3, 12 * k], [[12, 14 * k], [12, 23 * k], [5, 32 * k]]); f.tube([[-13, 0, 51 * k], [-9.4, 0, 55 * k]], [1.2, 0.5], TIDE.coralHi); }, riser: (f) => f.orb(3, 0, 0, 2.4, 3, 2.4, (dx, dy, dz) => lit(dx < 0 && dz > 0.2 ? 0xe8feff : 0x5ad0f0)) }),

  budgeshortbow: bow(B.budge, { limb: [[1, 4], [5, 15], [-5, 30], [-10, 41]], l: taper(3, 0.95), r: taper(3.4, 0.95), skin: (p) => (p.t > 0.74 ? ivory(BUDGE.hornDark, BUDGE.horn, BUDGE.tooth, {})(p) : p.t > 0.71 ? 0xc9ab4c : p.d < 0.7 ? BUDGE.belly : scales(p.a, p.s, BUDGE.scaleLo, BUDGE.scale, BUDGE.scaleHi, 2.1)), extra: (f, at, b, k) => spikes(f, at, [0.26, 0.42, 0.58], k, [4.4, 4, 3.2], 1.3, horn(BUDGE.hornDark, BUDGE.horn, BUDGE.tooth)), riser: (f) => { claw(f, [[2, 0, 0], [8, 0, 0.6], [13, 0, 3]], 2.4, BUDGE.hornDark, BUDGE.horn, BUDGE.tooth, 8); } }),
  darkshortbow: bow(B.dark, { glowString: true, grip: 5.4, limb: [[1, 4], [7, 14], [-1, 28], [-11, 36]], l: prof([0, 2.2], [0.45, 4.4], [1, 0]), r: prof([0, 2.2], [0.45, 4], [1, 0]), riser: (f) => gem(f, 1.4, 0, 1.7, [0xb040ff, 0xf0c8ff, 0x6a14c0], { rim: DARK.trim, sides: 4 }) }),
  yetishortbow: bow(B.yeti, { limb: [[1, 4], [5, 15], [-4, 30], [-10, 41]], l: taper(2.8, 0.9), r: taper(2.8, 0.9), skin: (p) => (p.t > 0.66 ? B.yeti.skin({})(p) : wrapT(p.a, 8) < 3 ? wraps.wire(YETI.furHi, YETI.furWhite, 3, 4)(p.a, p.s) : tone(YETI.leatherHi, 0.9 + Math.sin(p.s * 2 + p.a * 0.1) * 0.12)), extra: (f, at, b, k) => { for (const t of [0.4, 0.6, 0.78]) { const q = at(t); shard(f, [q.x + 1, 0, q.z], [q.x + 6 - t * 2, 0, q.z + k * 3], 1.1, [0x18b8ff, 0xc8f6ff, 0x0a6cc8]); } }, riser: (f) => { for (const k of [-1, 1]) claw(f, [[2, 0, 2.4 * k], [7, 0, 3.4 * k], [9, 0, 0.8 * k]], 1.3, YETI.clawDark, YETI.claw, YETI.clawTip); shard(f, [3, 0, 0], [10, 0, 0], 1.5, [0x18b8ff, 0xc8f6ff, 0x0a6cc8]); } }),
  volcshortbow: bow(B.volc, { limb: [[1, 4], [6, 15], [-4, 30], [-10, 41]], l: taper(2.8, 0.95), r: taper(2.8, 0.95), extra: (f, at, b, k) => { spikes(f, at, [0.3, 0.5, 0.7], k, [5, 4.4, 3.4], 1.3, (t) => (t < 0.3 ? lit(0xe84408) : VOLC.scaleHi)); }, riser: (f) => f.orb(3.6, 0, 0, 2.4, 2.6, 3, (dx, dy, dz) => lit(Math.hypot(dx, dz) < 0.5 ? 0xffd050 : 0xff4a08)) }),
  varkshortbow: bow(B.vark, { edge: 1, limb: [[1, 4], [6, 14], [-5, 29], [-10, 41]], l: taper(3.2, 0.95), r: taper(3.2, 0.95), skin: ivory(VARK.tuskLo, VARK.tusk, VARK.tuskHi, { rings: 6 }), extra: (f, at, b, k) => { f.orb(4, 0, 10 * k, 4.4, 3.4, 4.4, (dx, dy, dz, x, y, z) => (Math.abs(dz) < 0.14 ? met(VARK.goldHi) : tone(VARK.plateMid, 1.1 + dx * 0.1))); gem(f, 4.4, 10 * k, 1.6, [0xd80c28, 0xff6a80, 0x7a0414], { rim: VARK.goldHi, h: 3 }); } }),
  morrowshortbow: bow(B.morrow, { limb: [[1, 4], [6, 15], [-3, 30], [-10, 41]], l: taper(2.7, 0.85), r: taper(2.9, 0.85), extra: (f, at, b, k) => { b.tines(f, at, [0.34, 0.6], k, [8, 6]); b.tines(f, at, [0.5], -k, [4]); f.lathe(k > 0 ? 7 : -11, k > 0 ? 11 : -7, 3.1, (z, ang) => (wrapT(ang * 1.9, 1) < 0.25 ? MORROW.verdigris : met(MORROW.bronze)), { cx: 2.6 }); }, riser: (f) => gem(f, 1.6, 0, 1.4, [0x20e068, 0xb8ffc8, 0x0a8a44], { rim: MORROW.bronzeHi }) }),
  bellshortbow: bow(B.bell, { edge: 1, limb: [[1, 4], [5.4, 15], [-5, 30], [-10, 41]], l: taper(3.2, 0.95), r: taper(3.2, 0.95), teeth: () => [() => 0, () => 0], extra: (f, at, b, k) => { f.lathe(k > 0 ? 7.4 : -13, k > 0 ? 13 : -7.4, 3.6, (z, ang) => (wrapT(Math.abs(z), 5.6) < 0.8 ? met(BELL.bronzeHi) : tone(BELL.verdi, 0.9 + hash3(Math.floor(z), Math.floor(ang * 2), 0, 3) * 0.3)), { cx: 4 }); for (const t of [0.55, 0.72]) { const q = at(t); f.orb(q.x + 2.4, 0, q.z, 1.2, 2, 1.2, BELL.barnacleHi); } claw(f, [[-8, 0, 36 * k], [-3.4, 0, 39 * k], [-3, 0, 44 * k]], 1.5, BELL.coral, BELL.coralHi, BELL.boneHi); } }),
  velthshortbow: bow(B.velth, { edge: 1, string: 0x9cc870, limb: [[1, 4], [6.4, 14], [-4, 30], [-10, 41]], l: taper(2.9, 0.9), r: taper(2.9, 0.9), extra: (f, at, b, k) => { b.thorns(f, at, [0.34, 0.5, 0.66, 0.8], k, [4.6, 4.2, 3.6, 3]); rose(f, 4.4, 0, 9.6 * k, 3, [VEL.petalLo, VEL.petal, VEL.petalHi]); plume(f, 5, 9 * k, k > 0 ? 1.9 : Math.PI - 1.9, 7, 2, { lo: VEL.leafLo, mid: VEL.leaf, hi: VEL.leafHi, vein: VEL.mossHi }, {}); } }),
  skyrshortbow: bow(B.skyr, { edge: 1, string: 0xd0ecff, limb: [[1, 4], [6, 14], [-2, 29], [-10, 41]], l: prof([0, 2.4], [0.5, 4], [1, 0]), r: prof([0, 2.4], [0.5, 3.4], [1, 0]), skin: (p) => { if (Math.abs(p.s) < 0.4) return p.t > 0.14 && p.t < 0.8 ? lit(0x5aa8ff) : SKY.whiteHi; const k = wrapT(p.a - Math.abs(p.s) * 1.1, 3); return p.d < 0.5 ? SKY.whiteHi : k < 0.5 ? SKY.slateHi : p.t > 0.7 ? SKY.white : tone(SKY.slateMid, 1.25 - k * 0.1); }, extra: (f, at, b, k) => { for (const t of [0.3, 0.5]) { const q = at(t); plume(f, q.x + 2, q.z, k > 0 ? 0.7 : Math.PI - 0.7, 11 - t * 6, 1.6, b.feathers, { h: 0.5 }); } claw(f, [[-9, 0, 37 * k], [-5, 0, 41 * k], [-6, 0, 45 * k]], 1.4, SKY.goldLo, SKY.gold, SKY.goldHi); }, riser: (f) => gem(f, 1.6, 0, 1.6, [0xffb010, 0xfff0a8, 0xc87008], { rim: SKY.copperHi }) }),
  quagshortbow: bow(B.quag, { limb: [[1, 4], [6, 15], [-4, 30], [-10, 41]], l: taper(3.2, 0.95), r: taper(3.2, 0.95), teeth: () => [() => 0, () => 0], skin: (p) => (p.d < 0.6 ? QUAG.bellyHi : scales(p.a, p.s, QUAG.hideLo, QUAG.hideMid, QUAG.hideHi, 2)), extra: (f, at, b, k) => { for (let i = 0; i < 5; i++) { const q = at(0.3 + i * 0.1); f.tube([[q.x - 1.6, 0, q.z], [q.x - 4.6, 0, q.z + k * 0.6]], [0.9, 0.3], QUAG.toothHi); } eye(f, -7, 36 * k, 1.2, QUAG.gatorEye, { h: 1.6 }); }, riser: (f) => { f.tube([[2, 0, -7], [6, 0, -8], [6, 0, -11]], 0.6, met(QUAG.ironHi)); lantern(f, 6, 0, -16, 1.8, QUAG.brass, [0x18e8b0, 0xc0fff0]); } }),
  grimshortbow: bow(B.grim, { edge: 1, limb: [[1, 4], [6, 16], [-4, 31], [-12, 38], [-10, 42]], l: taper(2.9, 0.9), r: taper(2.9, 0.9), skin: (p) => (wrapT(p.a, 11) < 3.4 ? wraps.wire(GRIM.twine, GRIM.twineHi, 3, 4)(p.a, p.s) : tone(GRIM.wickerHi, 0.86 + (wrapT(p.a * 0.7 + p.s * 1.4, 1) < 0.4 ? 0 : 0.2))), extra: (f, at, b, k) => { f.blade({ path: [[-9, 36 * k], [-13, 42 * k], [-8, 46 * k], [-3, 43 * k]], l: prof([0, 1.3], [1, 0]), r: prof([0, 1.3], [1, 0]), h: 0.9, bevel: 1 }, (p) => met(p.d < 0.4 ? GRIM.edge : GRIM.ironMid)); tuft(f, k > 0 ? 9 : -7, 2.4, 5, [GRIM.straw, GRIM.strawHi, GRIM.strawLo], 7); }, riser: (f, b) => b.coal(f, 4.4, 0, 1.8) }),
  grandshortbow: bow(B.grand, { edge: 1, string: 0x86e2f4, limb: [[1, 4], [6, 14], [-2, 30], [-10, 41]], l: taper(3, 0.9), r: taper(3, 0.9), teeth: () => [() => 0, () => 0], extra: (f, at, b, k) => { b.fin(f, [5, 11 * k], [[12.4, 9 * k], [13, 17 * k], [6, 24 * k]]); claw(f, [[-8.6, 0, 37 * k], [-4, 0, 40 * k], [-4, 0, 45 * k]], 1.4, TIDE.coral, TIDE.coralHi, TIDE.nacre); }, riser: (f) => f.orb(3.4, 0, 0, 2.6, 3, 2.6, (dx, dy, dz) => lit(dx < 0 && dz > 0.2 ? 0xe8feff : 0x5ad0f0)) }),

  budgecrossbow: crossbow(B.budge, { l: taper(3, 0.9), r: taper(3, 0.9), extra: (f, at, b, k) => { claw(f, [[k * 24, 0, 53], [k * 28, 0, 56], [k * 28, 0, 62]], 1.5, BUDGE.hornDark, BUDGE.horn, BUDGE.tooth); wing(f, [k * 2.6, 34], [[k * 9, 44], [k * 10, 32], [k * 6, 22]], 0.4, { skin: BUDGE.membrane, hi: BUDGE.membraneHi, bone: BUDGE.scaleHi }, { h: 0.5, r: 0.9 }); }, prow: (f) => { f.orb(0, 0, 65, 4.6, 3.8, 6, (dx, dy, dz, x, y, z) => (dz > 0.62 ? BUDGE.horn : scales(z, x, BUDGE.scaleLo, BUDGE.scale, BUDGE.scaleHi, 2))); for (const k of [-1, 1]) { f.orb(k * 2.9, 2.6, 65, 1.2, 1.2, 1.2, lit(BUDGE.eye)); claw(f, [[k * 2.6, 1.6, 61], [k * 6, 3, 58], [k * 7.4, 4, 52]], 1.5, BUDGE.hornDark, BUDGE.horn, BUDGE.tooth, 5); } } }),
  darkcrossbow: crossbow(B.dark, { glowString: true, span: 30, mid: 63, sweep: 57, l: prof([0, 2], [0.5, 3], [1, 0]), r: prof([0, 2], [0.5, 3], [1, 0]), extra: (f, at, b, k) => claw(f, [[k * 27, 0, 56], [k * 32, 0, 60], [k * 31, 0, 67]], 1.7, DARK.scaleHi, DARK.blade, DARK.edge), prow: (f) => { for (const k of [-1, 1]) claw(f, [[k * 3, 0, 63], [k * 5.6, 0, 69], [k * 2, 0, 76]], 1.5, DARK.scaleHi, DARK.blade, DARK.edge); gem(f, 0, 61, 1.8, [0xb040ff, 0xf0c8ff, 0x6a14c0], { rim: DARK.trim, sides: 4, h: 3.4 }); } }),
  yeticrossbow: crossbow(B.yeti, { span: 26, l: taper(3, 0.9), r: taper(3, 0.9), extra: (f, at, b, k) => { for (const [t, l] of [[0.24, 9], [0.42, 8.4], [0.6, 7], [0.78, 5.6]]) { const q = at(t); shard(f, [q.x, 0, q.z + 1], [q.x + k * 2, 0, q.z + l], 1.5, [0x5aa8dc, YETI.iceHi, YETI.ice], { glow: false }); } }, prow: (f) => { f.orb(0, 0, 64.4, 5, 4.4, 2.6, pelt(YETI.fur, YETI.furHi, YETI.furWhite)); for (const k of [-1, 1]) claw(f, [[k * 3, 0, 64], [k * 6, 0, 69], [k * 3.4, 0, 75]], 1.6, YETI.clawDark, YETI.claw, YETI.clawTip); } }),
  volccrossbow: crossbow(B.volc, { span: 28, sweep: 56, mid: 62, l: taper(2.8, 0.9), r: taper(3, 0.9), extra: (f, at, b, k) => { wing(f, [k * 3, 36], [[k * 11, 45], [k * 11, 33], [k * 6, 24]], 0.4, { skin: VOLC.membrane, hi: VOLC.membraneHi, bone: VOLC.scaleHi }, { h: 0.5, r: 1 }); f.tube([[k * 24, 0, 55], [k * 28, 0, 59], [k * 27, 0, 65]], [1.5, 0.35], VOLC.scaleHi); }, prow: (f) => { f.orb(0, 0, 65, 4.4, 3.6, 4.4, (dx, dy, dz) => (wrapT(Math.atan2(dy, dx) * 1.4 + dz * 2, 1) < 0.24 ? lit(0xff5a0a) : VOLC.scale)); for (const k of [-1, 1]) f.tube([[k * 2.6, 0, 67], [k * 6, 0, 71], [k * 3.4, 0, 77]], [1.6, 0.35], (t) => (t < 0.3 ? lit(0xe84408) : VOLC.scaleHi)); } }),
  varkcrossbow: crossbow(B.vark, { span: 25, band: 9, l: taper(3.2, 0.9), r: taper(3.2, 0.9), prow: (f) => { f.orb(0, 0, 64, 5, 4, 4.6, (dx, dy, dz) => (Math.abs(dx) < 0.12 ? met(VARK.goldHi) : tone(VARK.plateMid, 1.05 + dy * 0.2))); for (const k of [-1, 1]) { claw(f, [[k * 3, 0, 66], [k * 8.4, 0, 70], [k * 5.4, 0, 79]], 1.9, VARK.tuskLo, VARK.tusk, VARK.tuskHi, 7); f.orb(k * 2.6, 3, 65, 1.1, 1.1, 1.1, lit(0xe01030)); } tuft(f, 15, 2.4, 5, [VARK.fur, VARK.furHi, VARK.furLo], 11); } }),
  morrowcrossbow: crossbow(B.morrow, { span: 26, l: taper(2.8, 0.85), r: taper(2.8, 0.85), extra: (f, at, b, k) => { b.tines(f, at, [0.34, 0.58], -k, [7, 5.4]); }, prow: (f) => { f.orb(0, 0.6, 66, 3.8, 3.4, 6, (dx, dy, dz) => (Math.abs(Math.abs(dx) - 0.55) < 0.26 && Math.abs(dz + 0.2) < 0.2 ? lit(0x20e068) : tone(MORROW.bone, 1.05 + dy * 0.1))); for (const k of [-1, 1]) { claw(f, [[k * 2, 2, 62], [k * 6, 4, 60], [k * 8, 5, 66]], 1.2, MORROW.boneLo, MORROW.bone, MORROW.boneHi); } chain(f, [[0, -4, 40], [0, -7, 40]], MORROW.bronze, 0.7); lantern(f, 0, -10, 36, 1.7, MORROW.bronze, [0x20e068, 0xb8ffc8]); } }),
  bellcrossbow: crossbow(B.bell, { span: 27, l: taper(3.2, 0.9), r: taper(3.2, 0.9), teeth: () => [() => 0, () => 0], extra: (f, at, b, k) => { for (const t of [0.3, 0.48, 0.66]) { const q = at(t); f.orb(q.x, 0, q.z + 2.6, 1.3, 2.2, 1.3, BELL.barnacleHi); } claw(f, [[k * 3, 0, 65], [k * 8, 0, 68], [k * 5.4, 0, 77]], 2, BELL.coral, BELL.coralHi, BELL.boneHi); }, prow: (f) => { f.lathe(60, 68, line([60, 5], [68, 3]), (z) => (z < 61.4 ? met(BELL.bronzeHi) : BELL.verdi)); f.orb(0, 4.6, 45, 1.3, 1.3, 1.3, lit(0x4af0c4)); } }),
  velthcrossbow: crossbow(B.velth, { span: 27, string: 0x9cc870, sweep: 56, l: taper(2.8, 0.85), r: taper(2.8, 0.85), extra: (f, at, b, k) => { b.thorns(f, at, [0.3, 0.46, 0.62, 0.76], -k, [4.6, 4.2, 3.6, 3]); claw(f, [[k * 3, 0, 64], [k * 7, 0, 69], [k * 5, 0, 78]], 1.7, VEL.thornHi, VEL.rose, 0xffa0a8); plume(f, k * 3, 30, k * 0.7, 9, 2.2, { lo: VEL.leafLo, mid: VEL.leaf, hi: VEL.leafHi, vein: VEL.mossHi }, {}); }, prow: (f) => rose(f, 0, 0, 65, 4.6, [VEL.petalLo, VEL.petal, VEL.petalHi]) }),
  skyrcrossbow: crossbow(B.skyr, { span: 27, string: 0xd0ecff, l: taper(3, 0.9), r: taper(3, 0.9), extra: (f, at, b, k) => { for (const [t, l] of [[0.24, 13], [0.4, 12], [0.56, 10], [0.72, 8]]) { const q = at(t); plume(f, q.x, q.z - 1.4, Math.PI - k * 0.24, l, 1.7, b.feathers, { h: 0.6, tip: SKY.white }); } }, prow: (f) => { f.orb(0, 0, 65, 4.4, 3.8, 5, (dx, dy, dz) => tone(SKY.white, 0.95 + dz * 0.06)); f.tube([[0, 1, 68], [0, 0.6, 74], [0, -3, 76]], [2.4, 0.4], met(SKY.gold)); for (const k of [-1, 1]) f.orb(k * 3.2, 2, 66, 1, 1.1, 1, lit(0xffc020)); } }),
  quagcrossbow: crossbow(B.quag, { span: 26, l: taper(3, 0.9), r: taper(3, 0.9), teeth: () => [() => 0, () => 0], skin: (p) => (p.d < 0.6 ? QUAG.bellyHi : scales(p.a, p.s, QUAG.hideLo, QUAG.hideMid, QUAG.hideHi, 2)), extra: (f, at, b, k) => { for (const t of [0.3, 0.42, 0.54, 0.66, 0.78]) { const q = at(t); f.tube([[q.x, 0, q.z + 1.6], [q.x, 0, q.z + 5]], [1, 0.3], QUAG.toothHi); } }, prow: (f) => { for (const y of [-1, 1]) f.orb(0, y * 2, 68, 4.4, 2, 8, (dx, dy, dz, x, yy, z) => scales(z, x, QUAG.hideLo, QUAG.hideMid, QUAG.hideHi, 2)); for (const k of [-1, 1]) { for (let i = 0; i < 5; i++) f.tube([[k * (4 - i * 0.4), 1.4, 65 + i * 2.2], [k * (4 - i * 0.4), -1.2, 65 + i * 2.2]], [0.7, 0.3], QUAG.toothHi); f.orb(k * 2.6, 4, 63, 1.4, 1.4, 1.4, lit(QUAG.gatorEye)); } } }),
  grimcrossbow: crossbow(B.grim, { span: 26, l: taper(2.6, 0.9), r: taper(2.8, 0.9), extra: (f, at, b, k) => { f.blade({ path: [[k * 3, 64], [k * 5.4, 70], [k * 4.6, 79]], l: prof([0, 1.1], [1, 0]), r: prof([0, 1.1], [1, 0]), h: 1, bevel: 0.9 }, (p) => met(p.d < 0.4 ? GRIM.edge : GRIM.ironMid)); }, prow: (f, b) => { b.coal(f, 0, 65, 3); tuft(f, -12, 2, 6, [GRIM.straw, GRIM.strawHi, GRIM.strawLo], 9); } }),
  grandcrossbow: crossbow(B.grand, { span: 27, string: 0x86e2f4, l: taper(3, 0.9), r: taper(3, 0.9), teeth: () => [() => 0, () => 0], extra: (f, at, b, k) => { b.fin(f, [k * 8, 58], [[k * 12, 49], [k * 19, 48], [k * 21, 55]]); claw(f, [[k * 3, 0, 65], [k * 7, 0, 69], [k * 5, 0, 77]], 1.7, TIDE.coral, TIDE.coralHi, TIDE.nacre); }, prow: (f) => f.orb(0, 0, 66, 3.4, 3.8, 3.8, (dx, dy, dz) => lit(dx < 0 && dz > 0.2 ? 0xe8feff : Math.hypot(dx, dz) > 0.8 ? 0x18a8e0 : 0x8ae4f8)) }),
};
export { B as BEASTS, FORMS, bow, crossbow, sword, dual, spear, scythe, wand, edgeOf, claw, spikes, tuft, rose, lantern, wing, motes, ivory, scales, facets, taper, swell, teeth, wrapT, wood };
export const FORGED_BEASTS = FORMS;
