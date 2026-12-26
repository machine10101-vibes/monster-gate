/**
 * The hunter's tools: the smithed pickaxes and hatchets, one design to a metal in keeping with its sword and hammer,
 * the plain pick and axe every hunter starts with, and the torch, smith's hammer, carving knife, shears and tinderbox.
 * In forgeKit.js units, the grip at the origin. A pick's spike and a hatchet's edge are sculpted along +x and laid along
 * +y when done, which is how the hand turns them (gripRoll in weaponModels.js).
 */
import { shade, hash3 } from '../engine/voxel.js';
import { forge, lit, met, tone, blend, prof, line, saw, wraps, ring, gem, horn, shard, flame, poly, disc, bar, less } from './forgeKit.js';
import { PAL, LEATHER, G, runes } from './forgedMetals.js';

const mod = (a, n) => ((a % n) + n) % n;
/** A closed outline with its corners cut round; a corner [x, z, 1] stays sharp. */
const soft = (pts, n = 3) => {
  for (; n > 0; n--) {
    const out = [];
    pts.forEach((p, i) => {
      if (p[2]) { out.push(p); return; }
      const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length], k = 0.25;
      out.push([p[0] + (a[0] - p[0]) * k, p[1] + (a[1] - p[1]) * k], [p[0] + (b[0] - p[0]) * k, p[1] + (b[1] - p[1]) * k]);
    });
    pts = out;
  }
  return poly(pts);
};

/** Split ash or oak: long grain round the haft, a knot here and there. */
const grain = (c, seed = 1) => (dx, dy, z) => {
  const a = Math.atan2(dy, dx), g = Math.sin(a * 3 + Math.sin(z * 0.16 + seed) * 1.3 + Math.sin(z * 0.045) * 2);
  const knot = Math.hypot((mod(z + seed * 7, 31) - 15) * 0.55, (a - 1.2) * 2.2);
  return tone(c, knot < 0.7 ? 0.6 : knot < 1.2 ? 0.78 : 0.95 + g * 0.11 + (g > 0.86 ? -0.16 : 0));
};
/** A swung haft: oval, thicker toward the head, with a foot that keeps it in the hand. */
function haft(f, c, z0, z1, { r = 1.9, foot = 0.8, seed = 1, plain = false } = {}) {
  const at = (z) => foot * Math.max(0, 1 - (z - z0) / 9) ** 2, R = (z) => r * (1 + Math.max(0, 1 - (z - z0) / 5) ** 2 * 0.28 + Math.max(0, (z - z1 + 26) / 26) * 0.12);
  const paint = plain ? () => c : typeof c === 'function' ? c : grain(c, seed);
  f.fill(-5, -4, z0, 5, 4, z1 - 1e-6, (x, y, z) => {
    const q = R(z), dx = (x - at(z)) / (q * 1.12), dy = y / (q * 0.92), d = Math.hypot(dx, dy), end = Math.min(z - z0, z1 - z);
    return d <= 1 - Math.max(0, 0.7 - end) * 0.3 ? paint(dx, dy, z) : null;
  });
}
/** The end grain of the haft and the wedge that holds the head on. */
const wedge = (f, c, z, r = 2.1) => f.fill(-3, -3, z - 1, 3, 3, z, (x, y) => {
  const d = Math.hypot(x / 1.12, y / 0.92);
  return d > r ? null : Math.abs(y) < 0.4 && Math.abs(x) < 1.8 ? met(0xc8ced6) : d % 0.8 < 0.3 ? shade(c, 0.8) : blend(c, 0xffe8c0, 0.35);
});
/** Straps of metal running down the haft from the head, riveted through. */
const langets = (f, P, z0, z1, r = 2, w = 1.15) => {
  for (const s of [-1, 1]) {
    f.block(0, s * r, (z0 + z1) / 2, w, 0.62, (z1 - z0) / 2, (x, y, z, e) => met(e < 0.4 ? P.trimHi : P.trim), 0.5);
    for (const z of [z0 + 1.6, (z0 + z1) / 2]) f.orb(0, s * (r + 0.6), z, 0.62, 0.42, 0.62, met(P.edge));
  }
};

const WOOD = { copper: 0x9a6a3a, iron: 0x7e522e, steel: 0x54351f, mithril: 0xb8926a, adamite: 0x4c3a26, titanium: 0x343a44, platinum: 0xd6bc92, rune: 0x3e2c40, dragonite: 0x2c1a16 };
const GRIP = {
  copper: () => wraps.wind(LEATHER.mid, LEATHER.lo, 2.4), iron: (P) => wraps.cross(LEATHER.hi, LEATHER.lo, met(P.acc), 5), steel: (P) => wraps.cross(P.acc, shade(P.acc, 0.45), met(P.edge), 4.6),
  mithril: (P) => wraps.wind(0x2c5c9c, 0x142c50, 2.2), adamite: (P) => wraps.scale(P.trim, P.trimLo, P.trimHi, 2.4), titanium: () => wraps.rag(0x4a525e, 0x1c2026, 6),
  platinum: (P) => wraps.wire(P.trim, P.edge, 4.4, 4), rune: (P) => wraps.cross(P.trim, P.trimLo, lit(P.acc), 5), dragonite: (P) => wraps.scale(P.lo, P.trimLo, P.trimHi, 2.4),
};

/** What the flat of a head looks like in each metal: (x, z) is the place on it and d the depth in from the rim. */
const SKIN = {
  copper: (P) => (x, z, d) => { const h = hash3(Math.floor(x / 1.7), Math.floor(z / 1.7 + (Math.floor(x / 1.7) & 1) * 0.5), 0, 5); return h > 0.86 && Math.abs(x) < 11 ? met(0x5a9c80) : met(tone(d < 1.1 ? P.hi : P.base, 0.86 + h * 0.26)); },
  // Black from the forge near the eye, bright where it has been ground.
  iron: (P) => (x, z, d) => { const far = Math.min(1, Math.max(0, (Math.abs(x) - 5) / 9)); return met(tone(blend(0x3e444c, P.base, far), (d < 0.8 ? 1.16 : 1) * (0.92 + hash3(Math.floor(x / 2), Math.floor(z / 1.2), 0, 8) * 0.14))); },
  steel: (P) => (x, z, d) => (Math.abs(d - 1.7) < 0.24 ? met(P.lo) : met(tone(d < 1.6 ? P.hi : P.base, 0.94 + (hash3(Math.floor(z * 1.8), 0, 0, 3)) * 0.12))),
  mithril: (P) => (x, z, d) => { const v = z - 58 + Math.sin(x * 0.42) * 2.2; return Math.abs(v) < 0.36 && d > 1 ? lit(P.acc) : Math.abs(v) < 0.85 && d > 0.8 ? met(P.lo) : met(d < 0.9 ? P.edge : v > 0 ? P.hi : P.base); },
  adamite: (P) => (x, z, d) => { const u = (x + z * 0.6) / 5, k = Math.floor(u), e = u - k; return e < 0.08 ? met(P.lo) : e < 0.17 ? met(P.edge) : met(tone(d < 1 ? P.hi : P.base, 0.8 + hash3(k, Math.floor((z - x * 0.4) / 6), 0, 4) * 0.42)); },
  titanium: (P) => (x, z, d) => (Math.abs(d - 1.4) < 0.24 ? met(P.trimLo) : d < 1.3 ? met(P.edge) : mod(x + z, 5.4) < 0.4 ? met(P.lo) : met(d > 3 ? P.trimHi : P.base)),
  platinum: (P) => (x, z, d) => {
    if (Math.abs(d - 1.5) < 0.42) return met(P.trimHi);
    const s = Math.abs(Math.hypot(mod(x, 5) - 2.5, mod(z, 5) - 2.5) - 1.5);
    return d > 2.2 && s < 0.34 && mod(x, 5) + mod(z, 5) < 7 ? met(P.trim) : met(d < 1 ? P.edge : d < 2 ? P.base : tone(P.base, 0.95));
  },
  rune: (P) => (x, z, d) => (d < 1.1 ? met(P.hi) : d < 1.5 ? met(P.trimLo) : Math.abs(mod(x * 0.8 - z, 7) - 3.5) < 0.2 ? met(P.hi) : met(tone(P.base, 0.84 + hash3(Math.floor(x / 3), Math.floor(z / 3), 0, 2) * 0.24))),
  dragonite: (P) => (x, z, d) => { const row = Math.floor(z / 1.9), u = mod(x / 2.4 + (row & 1) * 0.5, 1), v = mod(z / 1.9, 1), q = Math.hypot((u - 0.5) * 1.6, v - 0.1); return d < 0.9 ? met(P.hi) : q > 0.84 ? met(P.lo) : q > 0.64 ? met(P.edge) : met(tone(P.base, 1.12 - v * 0.34)); },
};
/** The ground bevel at a point or an edge, `e` in from it. */
const ground = (P, e, id, w = 2.4) => (id === 'dragonite' && e > w * 0.8 ? lit(P.acc) : id === 'rune' && e > w * 0.84 ? lit(P.acc) : e < 0.45 ? met(P.edge) : e < w * 0.86 ? met(blend(P.edge, P.hi, e / w)) : met(P.lo));

/* ------------------------------ pickaxes ------------------------------ */

/** Half the head's height and thickness at t: 0 at the chisel, 0.5 at the eye, 1 at the point. */
const PICKS = {
  copper: { w: prof([0, 0.5], [0.08, 1.5], [0.36, 3], [0.5, 4], [0.64, 3], [1, 0.35]), h: prof([0, 3.4], [0.3, 2.3], [0.5, 2.8], [0.7, 1.9], [1, 0.4]), drop: [4.6, 9.6] },
  iron: { w: line([0, 0.45], [0.12, 2.2], [0.42, 3.1], [0.58, 3.1], [1, 0.3]), h: line([0, 3.2], [0.16, 2.5], [0.42, 2.4], [0.58, 2.4], [1, 0.4]), drop: [5.4, 11] },
  steel: { w: prof([0, 0.4], [0.14, 1.7], [0.4, 2.3], [0.5, 3.6], [0.6, 2.3], [1, 0.2]), h: prof([0, 3], [0.2, 1.8], [0.5, 2.6], [0.7, 1.7], [1, 0.3]), drop: [6.4, 12] },
  mithril: { w: prof([0, 0.4], [0.18, 2.5], [0.36, 1.7], [0.5, 3.4], [0.64, 1.7], [0.78, 2.3], [1, 0.2]), h: prof([0, 3], [0.2, 1.8], [0.5, 2.5], [0.8, 1.5], [1, 0.3]), drop: [3.4, 9] },
  adamite: { w: line([0, 0.7], [0.1, 3.4], [0.3, 3.4], [0.32, 4.4], [0.68, 4.4], [0.7, 3], [0.86, 2.6], [1, 0.3]), h: line([0, 3.8], [0.3, 3], [0.7, 3], [1, 0.4]), drop: [4, 10] },
  titanium: { w: line([0, 0.5], [0.16, 3], [0.4, 3.4], [0.6, 3.4], [0.78, 2.4], [1, 0.2]), h: line([0, 3], [0.14, 1.9], [0.5, 2.1], [0.84, 1.5], [1, 0.3]), drop: [5.4, 11] },
  platinum: { w: prof([0, 0.5], [0.12, 2.6], [0.32, 2.2], [0.5, 3.8], [0.68, 2.4], [1, 0.25]), h: prof([0, 3.6], [0.24, 2.2], [0.5, 2.8], [0.7, 2], [1, 0.4]), drop: [5.4, 10.6] },
  rune: { w: (t) => line([0, 0.5], [0.12, 3], [0.36, 2.6], [0.5, 4], [0.64, 2.8], [1, 0.25])(t) + (t > 0.66 && t < 0.92 ? saw(t * 44, 4) * 0.8 : 0), h: line([0, 3.2], [0.3, 2.2], [0.5, 2.8], [0.8, 1.8], [1, 0.35]), drop: [6, 11.4] },
  dragonite: { w: (t) => prof([0, 0.5], [0.14, 2.8], [0.34, 2.3], [0.5, 4], [0.68, 3], [1, 0.25])(t) + (t < 0.4 && t > 0.1 ? saw(t * 44, 4.4, 0.2) * 0.9 : 0), h: prof([0, 3.2], [0.24, 2.2], [0.5, 3], [0.74, 2.1], [1, 0.4]), drop: [5, 13] },
};

function pickHead(f, P, id, o) {
  const [chis, spike] = o.drop, bow = (x) => 62 - (x / 22) ** 2 * (x < 0 ? chis : spike);
  const path = Array.from({ length: 23 }, (_, i) => { const x = -22 + i * 2; return [x, bow(x)]; });
  const skin = SKIN[id](P);
  f.blade({ path, l: o.w, r: o.w, h: o.h, bevel: 1.5, grind: 0.55, curve: false }, (p) => {
    if (p.t < 0.1) return ground(P, p.a, id, 4.6);
    if (p.t > 0.84) return p.t > 0.975 ? met(P.edge) : p.t < 0.855 && (id === 'rune' || id === 'dragonite') ? lit(P.acc) : met(p.d < 0.5 ? P.edge : p.y * p.s > 0 ? blend(P.edge, P.hi, 0.35) : P.hi);
    if (o.cut?.(p)) return null;
    return skin(p.x, p.z, p.d);
  });
}
/** What each metal puts round the eye, on the cheeks and at the collar. */
const EYES = {
  copper(f, P) {
    f.block(0, 0, 62, 4, 3.6, 5.4, (x, y, z, e) => met(e < 0.6 ? P.hi : hash3(Math.floor(x / 1.4), Math.floor(z / 1.4), y > 0 ? 1 : 0, 6) > 0.8 ? 0x5a9c80 : P.base), 1.6);
    // Rawhide lashed under the head, crossing over it.
    f.lathe(50.4, 56, 2.9, wraps.cross(0xd8b98a, 0x7a5a38, 0xf0dcb4, 3.2));
    for (const s of [-1, 1]) f.tube([[-3.4, s * 2.4, 56], [0, s * 4.1, 62], [3.6, s * 2.6, 67]], 0.62, (t) => ((t * 7) % 1 < 0.25 ? 0x9a7a50 : 0xd8b98a));
  },
  iron(f, P) {
    f.block(0, 0, 62, 3.9, 3.5, 6, (x, y, z, e) => met(e < 0.6 ? P.base : tone(0x474d56, 0.9 + hash3(Math.floor(x), Math.floor(z), y > 0 ? 1 : 0, 3) * 0.2)), 1.2);
    for (const s of [-1, 1]) f.orb(0, s * 3.5, 62, 1.1, 0.6, 1.1, met(P.edge));
    ring(f, 55, 2.3, P.trimHi, { w: 0.9 });
  },
  steel(f, P) {
    f.lathe(55.6, 68, prof([55.6, 2.7], [58, 3.7], [62, 3.9], [66, 3.7], [68, 2.9]), (z) => met(Math.abs(z - 62) < 2.6 ? P.base : Math.abs(Math.abs(z - 62) - 3) < 0.4 ? P.edge : P.trim), { sides: 8 });
    langets(f, P, 43, 57);
    for (const s of [-1, 1]) f.orb(0, s * 3.6, 62, 1.3, 0.9, 1.3, (dx, dy, dz) => (Math.abs(dx - dz) < 0.3 ? met(P.trimLo) : met(P.edge)));
  },
  mithril(f, P) {
    f.lathe(55, 68.4, prof([55, 2.6], [59, 3.4], [62, 3.9], [65, 3.4], [68.4, 2.4]), (z, a) => met(((a / Math.PI) * 4 + z * 0.12 + 16) % 1 < 0.22 ? P.lo : P.hi));
    langets(f, P, 41, 57, 2, 0.95);
    gem(f, 0, 62, 2, [P.acc, P.accHi, shade(P.acc, 0.6)], { rim: P.edge, sides: 4, rz: 2.6 });
  },
  adamite(f, P) {
    f.block(0, 0, 62, 5, 4, 7, (x, y, z, e) => met(e < 0.7 ? P.edge : Math.abs(z - 62) < 0.6 ? P.lo : tone(P.trim, 0.85 + hash3(Math.floor(x / 2), Math.floor(z / 3), y > 0 ? 1 : 0, 9) * 0.4)), 2.6);
    langets(f, P, 40, 56, 2.1, 1.5);
    for (const x of [-3, 3]) for (const s of [-1, 1]) f.orb(x, s * 4, 62, 0.9, 0.7, 0.9, met(P.edge));
    for (const [x, z] of [[7.4, 60], [10.6, 59]]) shard(f, [x, 0, z - 3], [x + 1.6, 0, z - 8.6], 1.2, [P.acc, P.accHi, P.lo], { glow: true });
  },
  titanium(f, P) {
    f.block(0, 0, 62, 4.4, 3.4, 6.6, (x, y, z, e) => met(e < 0.6 ? P.edge : Math.abs(Math.abs(z - 62) - 3.6) < 0.35 ? P.trimLo : Math.abs(x) < 2 && Math.abs(z - 62) < 2.8 ? P.trim : P.base), 1.8);
    langets(f, P, 38, 56, 2, 1.3);
    for (const s of [-1, 1]) f.block(0, s * 3.4, 62, 1.5, 0.5, 2, lit(P.acc), 0.4);
  },
  platinum(f, P) {
    f.lathe(55, 68.6, prof([55, 2.8], [57, 4], [62, 3.8], [67, 4], [68.6, 2.8]), (z, a) => (Math.abs(Math.abs(z - 62) - 5) < 0.8 ? met(P.trimHi) : ((a / Math.PI) * 6 + 12) % 1 < 0.3 ? met(P.trim) : met(P.base)));
    langets(f, { trim: P.trim, trimHi: P.trimHi, edge: P.edge }, 42, 56, 2.05, 1.1);
    gem(f, 0, 62, 1.9, [P.acc, P.accHi, shade(P.acc, 0.6)], { rim: P.trimHi });
    f.lathe(68, 70.4, prof([68, 2.4], [69, 2], [70.4, 0.4]), met(P.trimHi), { sides: 8 });
  },
  rune(f, P) {
    f.block(0, 0, 62, 4.6, 3.7, 7, (x, y, z, e) => (Math.abs(y) > 3.1 && e > 0.8 && Math.abs(Math.abs(x) + Math.abs(z - 62) * 0.7 - 3) < 0.36 ? lit(P.acc) : met(e < 0.6 ? P.edge : tone(P.trim, 0.9 + hash3(Math.floor(x / 2), Math.floor(z / 2), 0, 3) * 0.2))), 2);
    langets(f, P, 40, 56, 2.1, 1.3);
    runes(f, [[0, 60.6, 1]], lit(P.accHi), { size: 0.86, w: 0.32 });
  },
  dragonite(f, P) {
    f.block(0, 0, 62, 4.6, 4, 7, (x, y, z, e) => met(e < 0.7 ? P.edge : (z * 0.55 + Math.abs(x) * 0.3) % 1 < 0.3 ? P.trimLo : P.trim), 2.4);
    langets(f, P, 40, 56, 2.1, 1.3);
    // Two horns swept back over the chisel, and an ember for an eye.
    for (const s of [-1, 1]) f.tube([[-1, s * 3, 67], [-6, s * 4.4, 70.6], [-12.6, s * 4, 70.2]], [1.5, 0.2], horn(P.trimLo, P.trimHi, P.edge, 7));
    gem(f, 1.4, 63, 1.4, [P.acc, P.accHi, shade(P.acc, 0.6)], { rim: P.edge, rz: 0.9 });
  },
};

export function pickaxe(id) {
  const P = PAL[id], f = forge({ K: 2.7, x: 24, y: 6, z: [-11, 72] });
  haft(f, WOOD[id], -8, 69, { r: 1.95, foot: 0.7, seed: id.length });
  G.grip(f, P, -5.6, 18, 2.25, GRIP[id](P), { swell: 0.12 });
  if (id !== 'copper' && id !== 'iron') ring(f, 36, 2.1, P.trimHi, { w: 0.9 });
  const o = { ...PICKS[id] };
  if (id === 'titanium') o.cut = (p) => (p.t > 0.17 && p.t < 0.37 ? Math.hypot((p.t - 0.27) * 60, p.s * 1.5) < 2.6 : p.t > 0.62 && p.t < 0.78 && Math.hypot((p.t - 0.7) * 60, p.s * 2) < 2.1);
  pickHead(f, P, id, o);
  EYES[id](f, P);
  if (id !== 'platinum') wedge(f, WOOD[id], 69.6, 2.1);
  f.lathe(-9.6, -5.4, prof([-9.6, 1.6], [-8.6, 2.7], [-6.6, 2.7], [-5.4, 2.2]), (z) => met(z < -8.9 ? P.edge : Math.abs(z + 7.4) < 0.4 ? P.trimLo : P.trimHi));
  return f.done({ across: true, whole: true });
}
/** The pick a hunter starts with: a bent iron bar wedged on a split branch. */
export function plainPick() {
  const P = PAL.iron, f = forge({ K: 2.7, x: 22, y: 5, z: [-9, 70] });
  haft(f, 0x8a6038, -6, 67, { r: 1.9, foot: 0.9, seed: 3 });
  f.lathe(-4, 15, 2.2, wraps.rag(0x9a6c40, 0x4a3018, 3));
  const rust = (x, z) => hash3(Math.floor(x / 1.8), Math.floor(z / 1.5), 0, 14) > 0.72;
  f.blade({ path: Array.from({ length: 21 }, (_, i) => [-20 + i * 2, 62 - ((i - 10) / 10) ** 2 * 9]), l: prof([0, 0.3], [0.3, 1.7], [0.5, 2.6], [0.7, 1.7], [1, 0.3]), r: prof([0, 0.3], [0.3, 1.7], [0.5, 2.6], [0.7, 1.7], [1, 0.3]), h: prof([0, 0.4], [0.5, 2], [1, 0.4]), bevel: 1.2, grind: 0.55, curve: false },
    (p) => (Math.abs(p.t - 0.5) > 0.42 ? met(p.d < 0.5 ? P.edge : P.hi) : rust(p.x, p.z) ? 0x7a4a32 : met(tone(P.trim, 0.94 + hash3(Math.floor(p.x / 2), Math.floor(p.z), 0, 6) * 0.2))));
  f.block(0, 0, 62, 3.3, 3, 4.2, (x, y, z, e) => (rust(x, z) ? 0x6e4430 : met(e < 0.5 ? P.base : P.trim)), 1.2);
  f.lathe(53, 57.6, 2.7, wraps.wind(0xc8a878, 0x6a4c2c, 1.5));
  wedge(f, 0x8a6038, 67.4, 2);
  return f.done({ across: true, whole: true });
}

/* ------------------------------- hatchets ------------------------------ */

const eyeBlock = (f, P, h, { hx = 3.2, hy = 3, z = 58, hz = 7, round = 1.6 } = {}) => f.block(-0.4, 0, z, hx, hy, hz, h ?? ((x, y, q, e) => met(e < 0.6 ? P.trimHi : P.trim)), round);
/** Each head: its outline (the edge out at +x), its poll behind the eye, and what is set on it. */
const HATCHETS = {
  // A cast fan, its edge drawn out to two horns.
  copper: { shape: [[0, 53], [7, 53.6], [14, 49.6], [18, 43.4], [20.2, 40.6, 1], [22.4, 48], [23.2, 54.6], [22.6, 62], [20.8, 69, 1], [18, 65.4], [14, 60.8], [7, 60.4], [0, 61]], on(f, P) {
    eyeBlock(f, P, (x, y, z, e) => met(e < 0.6 ? P.hi : hash3(Math.floor(x), Math.floor(z / 1.4), y > 0 ? 1 : 0, 6) > 0.8 ? 0x5a9c80 : P.base));
    f.lathe(45, 51.4, 2.8, wraps.cross(0xd8b98a, 0x7a5a38, 0xf0dcb4, 3.2));
    for (const s of [-1, 1]) f.tube([[-3, s * 2.2, 51], [0, s * 3.5, 57], [-3, s * 2.4, 65]], 0.6, (t) => ((t * 7) % 1 < 0.25 ? 0x9a7a50 : 0xd8b98a));
  } },
  // A camp hatchet with a beard and a flat poll to drive pegs.
  iron: { shape: [[0, 53], [6, 53], [11, 50], [15, 44], [18, 39, 1], [21.4, 45], [22.6, 53], [22, 61], [20.4, 66, 1], [12, 63.6], [0, 63.4]], on(f, P) {
    eyeBlock(f, P, (x, y, z, e) => met(e < 0.6 ? P.base : tone(0x474d56, 0.9 + hash3(Math.floor(x), Math.floor(z), y > 0 ? 1 : 0, 3) * 0.2)));
    f.block(-5, 0, 58.4, 2.4, 2.7, 4.4, (x, y, z, e) => met(x < -6.6 ? P.edge : e < 0.6 ? P.base : 0x4c525c), 0.8);
    ring(f, 50, 2.3, P.trimHi, { w: 0.9 });
  } },
  // A long-bearded axe, thin and swept, balanced by a spike.
  steel: { shape: [[0, 54], [6, 54.4], [10.6, 51.4], [13.4, 45], [15.6, 37.4, 1], [20.4, 43], [22.6, 51.6], [23, 60], [21.6, 68.6, 1], [15, 64.4], [6, 62.6], [0, 63]], on(f, P) {
    eyeBlock(f, P, null, { hx: 3, round: 1.8 });
    f.tube([[-3, 0, 59], [-7, 0, 59.6], [-10.6, 0, 57.6]], [2.4, 0.2], (t) => met(t > 0.7 ? P.edge : (t * 9) % 1 < 0.2 ? P.trimLo : P.hi));
    langets(f, P, 38, 52);
    for (const s of [-1, 1]) f.orb(-0.4, s * 3, 58, 1.2, 0.8, 1.2, (dx, dy, dz) => (Math.abs(dx - dz) < 0.3 ? met(P.trimLo) : met(P.edge)));
  } },
  // A leaf cut open at its heart.
  mithril: { shape: [[0, 54], [6, 55], [11, 52], [14, 46], [16.6, 38, 1], [21.6, 45], [23.6, 54], [22.4, 63], [18.6, 71, 1], [14, 65], [7, 61.6], [0, 62]], holes: [disc(12.6, 57.4, 2.1)], on(f, P) {
    eyeBlock(f, P, (x, y, z, e) => met(e < 0.6 ? P.edge : Math.abs(z - 58) % 3 < 0.5 ? P.lo : P.hi), { hx: 2.9, round: 2 });
    f.tube([[-3, 0, 60], [-7, 0, 63], [-7.6, 0, 68]], [1.6, 0.25], horn(P.trim, P.base, P.edge));
    langets(f, P, 37, 52, 2, 0.95);
    gem(f, -0.4, 58, 1.6, [P.acc, P.accHi, shade(P.acc, 0.6)], { rim: P.edge, sides: 4, rz: 2.3 });
  } },
  // A block of it, stepped like broken stone.
  adamite: { shape: [[0, 52, 1], [7, 52, 1], [7, 49, 1], [12, 49, 1], [12, 44.6, 1], [16, 44.6, 1], [17.4, 38, 1], [22, 44, 1], [23.4, 55, 1], [22, 66, 1], [16, 69, 1], [14, 65.6, 1], [0, 65.6, 1]], thick: 1.35, on(f, P) {
    eyeBlock(f, P, (x, y, z, e) => met(e < 0.7 ? P.edge : tone(P.trim, 0.85 + hash3(Math.floor(x / 2), Math.floor(z / 3), y > 0 ? 1 : 0, 9) * 0.4)), { hx: 3.8, hy: 3.6, round: 2.4 });
    f.block(-6, 0, 58.4, 3, 3.1, 5, (x, y, z, e) => met(e < 0.7 || x < -8.4 ? P.edge : P.base), 1.8);
    langets(f, P, 36, 51, 2.1, 1.5);
    gem(f, 11, 57.4, 1.9, [P.acc, P.accHi, P.lo], { rim: P.trimHi, sides: 4, rz: 2.6 });
  } },
  // Milled down to what it needs.
  titanium: { shape: [[0, 53], [8, 53, 1], [13, 48, 1], [16, 40, 1], [21, 45], [22.8, 54], [22, 63], [20, 68, 1], [10, 64, 1], [0, 64]], holes: [bar(8.4, 57, 8.4, 60, 1.3), bar(12.6, 54.6, 12.6, 61, 1.3), disc(16.4, 50, 1.2)], on(f, P) {
    eyeBlock(f, P, (x, y, z, e) => met(e < 0.6 ? P.edge : Math.abs(Math.abs(z - 58) - 4) < 0.35 ? P.trimLo : P.base), { hx: 3.2, round: 1.8 });
    f.slab(-12, 52, -2, 66, poly([[-2, 53.4], [-8, 55], [-11.4, 58.4], [-8, 61.6], [-2, 63]]), (d) => Math.min(1.8, 0.4 + d * 0.6), (d) => met(d < 0.6 ? P.edge : d < 1 ? P.trimLo : P.trimHi));
    langets(f, P, 34, 52, 2, 1.3);
    for (const s of [-1, 1]) f.block(-0.4, s * 3, 58, 1.1, 0.5, 2.4, lit(P.acc), 0.4);
  } },
  // A court hatchet: gold laid into every line of it.
  platinum: { shape: [[0, 54], [5, 54.6], [9, 53], [12, 48.6], [13, 43.4], [16.6, 38.6, 1], [21.4, 45], [23, 54], [22, 63.4], [18, 70, 1], [15.4, 66], [11, 64.6], [7, 62], [0, 62.4]], on(f, P) {
    eyeBlock(f, P, (x, y, z, e) => met(e < 0.6 || Math.abs(Math.abs(z - 58) - 4.6) < 0.7 ? P.trimHi : P.base), { hx: 3.1, round: 2 });
    f.orb(-5.4, 0, 58, 3, 2.7, 3, (dx, dy, dz) => met(Math.abs(dx + dz) < 0.2 || Math.abs(dx - dz) < 0.2 ? P.trim : P.trimHi));
    langets(f, { trim: P.trim, trimHi: P.trimHi, edge: P.edge }, 38, 52, 2.05, 1.1);
    gem(f, -0.4, 58, 1.6, [P.acc, P.accHi, shade(P.acc, 0.6)], { rim: P.trimHi });
    gem(f, 14.6, 57, 1.2, [P.acc, P.accHi, shade(P.acc, 0.6)], { rim: P.trimHi });
  } },
  // Cut in angles, the seams of it lit.
  rune: { shape: [[0, 53, 1], [8, 54, 1], [11, 50, 1], [10, 46, 1], [15, 43, 1], [16, 36.6, 1], [22, 45, 1], [23.8, 55, 1], [20, 70, 1], [15, 66, 1], [12, 68, 1], [8, 63, 1], [0, 63.4, 1]], on(f, P) {
    eyeBlock(f, P, (x, y, z, e) => (Math.abs(y) > 2.6 && e > 0.8 && Math.abs(Math.abs(z - 58) - 3.6) < 0.36 ? lit(P.acc) : met(e < 0.6 ? P.edge : P.trim)), { hx: 3.4, hy: 3.2, round: 2 });
    shard(f, [-3, 0, 58], [-11, 0, 60.6], 2.2, [P.hi, P.edge, P.trim], { glow: false });
    langets(f, P, 36, 52, 2.1, 1.3);
    runes(f, [[8, 57, 0], [13, 56, 5]], lit(P.accHi), { size: 1.05, w: 0.36 });
  } },
  // A dragon's wing in the act of closing, embers in the membrane.
  dragonite: { shape: [[0, 53], [6, 54], [9.4, 50, 1], [11.6, 47.4], [12.6, 43, 1], [15.6, 41.4], [16.6, 35.4, 1], [21.6, 44], [23.6, 54], [22.6, 64], [20, 73, 1], [16, 66.6], [8, 63], [0, 63.4]], on(f, P) {
    eyeBlock(f, P, (x, y, z, e) => met(e < 0.7 ? P.edge : (z * 0.55 + Math.abs(x) * 0.3) % 1 < 0.3 ? P.trimLo : P.trim), { hx: 3.6, hy: 3.4, round: 2.2 });
    for (const [x, z] of [[9.4, 50], [12.6, 43], [16.6, 36]]) f.tube([[0, 0, 60], [x * 0.6, 0, (60 + z) / 2 + 2.6], [x, 0, z]], [1.5, 0.5], (t) => met((t * 9) % 1 < 0.2 ? P.trimLo : P.trimHi));
    f.face(4, 40, 20, 66, (x, z, y, c) => (Math.abs(Math.hypot(x - 1, z - 62) % 5.2 - 2.6) < 0.32 && x < 17.4 && y !== 0 && (c & 0xffffff) !== P.edge ? lit(P.acc) : null));
    f.tube([[-3, 0, 61], [-8, 0, 62], [-10.6, 0, 57]], [2.4, 0.2], horn(P.trimLo, P.trimHi, P.edge, 7));
    f.tube([[-1, 0, 65], [-3.4, 0, 70], [-7.6, 0, 72.4]], [1.4, 0.2], horn(P.trimLo, P.trimHi, P.edge, 7));
    langets(f, P, 36, 52, 2.1, 1.3);
    gem(f, 0, 59, 1.4, [P.acc, P.accHi, shade(P.acc, 0.6)], { rim: P.edge });
  } },
};

/** A hatchet's cheek: thick at the eye, ground away to the edge. */
function cheek(f, P, id, o) {
  const body = soft(o.shape), sdf = o.holes ? less(body, ...o.holes) : body, skin = SKIN[id](P), fat = o.thick ?? 1;
  f.slab(-1, 34, 25, 74, sdf, (d, x) => Math.min(fat * (2.7 - Math.min(1, Math.max(0, x - 2) / 17) * 1.9), 0.3 + d * 0.62), (d, y, x, z) => {
    const e = -body(x, z);
    return x > 15.4 && e < 2.6 ? ground(P, e, id, 2.6) : skin(x, z, d);
  });
}
export function hatchet(id) {
  const P = PAL[id], o = HATCHETS[id], f = forge({ K: 2.9, x: [-13, 26], y: 5.6, z: [-9, 75] });
  haft(f, WOOD[id], -6, 66, { r: 1.85, foot: 1.3, seed: id.length + 3 });
  G.grip(f, P, -3.4, 16, 2.15, GRIP[id](P), { swell: 0.12 });
  if (id !== 'copper' && id !== 'iron') ring(f, 32, 2, P.trimHi, { w: 0.9 });
  cheek(f, P, id, o);
  o.on(f, P);
  wedge(f, WOOD[id], 66.4, 2);
  // A cap on the foot, pinned through.
  f.fill(-3, -3, -7.4, 5, 3, -3, (x, y, z) => { const at = 1.3 * Math.max(0, 1 - (z + 6) / 9) ** 2, d = Math.hypot((x - at) / 2.9, y / 2.4); return d < 1 - Math.max(0, -6.4 - z) * 0.4 ? met(z > -3.8 ? P.trimLo : z < -6.6 ? P.edge : P.trimHi) : null; });
  return f.done({ across: true, whole: true });
}
/** The axe a hunter starts with: a double bit of black iron, its edges filed bright. */
export function plainAxe() {
  const P = PAL.iron, f = forge({ K: 2.7, x: 17, y: 5, z: [-9, 79] });
  haft(f, 0x7e522e, -6, 72, { r: 1.95, foot: 0, seed: 5 });
  f.lathe(-4, 17, 2.25, wraps.rag(0x8a5a34, 0x40281a, 4));
  const wing = [[0, 57, 1], [5, 57.4], [10, 53.6], [13, 49.6, 1], [15.6, 56], [16, 63], [15.4, 70], [12.6, 76.4, 1], [9, 71.4], [5, 69], [0, 69.4, 1]];
  const both = soft(wing), sdf = (x, z) => both(Math.abs(x), z);
  f.slab(-17, 48, 17, 78, sdf, (d, x) => Math.min(2.4 - Math.min(1, Math.max(0, Math.abs(x) - 2) / 11) * 1.6, 0.3 + d * 0.6), (d, y, x, z) => {
    if (Math.abs(x) > 9.6 && d < 2.2) return met(d < 0.45 ? P.edge : blend(P.edge, P.hi, d / 2.4));
    const h = hash3(Math.floor(x / 1.9), Math.floor(z / 1.7), 0, 14);
    return h > 0.9 ? 0x74503a : met(tone(blend(0x3c4048, P.trim, Math.min(1, Math.abs(x) / 12)), 0.9 + h * 0.24));
  });
  f.block(0, 0, 63, 3.2, 3, 7.4, (x, y, z, e) => met(e < 0.6 ? P.base : 0x464c56), 1.8);
  for (const s of [-1, 1]) f.orb(0, s * 3, 63, 1.1, 0.7, 1.1, met(P.edge));
  f.lathe(50.6, 55.4, 2.6, wraps.wind(0xc8a878, 0x6a4c2c, 1.5));
  wedge(f, 0x7e522e, 72.4, 2.1);
  return f.done({ across: true, whole: true });
}

/* ------------------------------ the kit ------------------------------- */

/** A brand of split pine bound in pitch-soaked cloth in an iron basket, alight. */
export function torch() {
  const f = forge({ K: 2.6, x: 8, y: 8, z: [-2, 72] });
  haft(f, 0x7a4e2c, -1, 44, { r: 2, foot: 0, seed: 2 });
  f.lathe(3, 17, 2.25, wraps.wind(LEATHER.mid, LEATHER.lo, 2.3));
  for (const z of [2.6, 17.4]) ring(f, z, 2.2, 0x5a5e68, { w: 0.8 });
  f.lathe(41, 55, prof([41, 2.3], [44, 3.6], [50, 4.1], [55, 3.2]), (z, a) => { const c = wraps.rag(0x8a6a44, 0x3a2818, 5)(z, a); return z > 51.4 ? blend(c, 0x1c1210, 0.72) : z > 48.6 ? blend(c, 0x1c1210, 0.4) : c; });
  // Four iron straps from the collar, turned out at the tips.
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4, at = (r, z) => [Math.cos(a) * r, Math.sin(a) * r, z]; f.tube([at(2.2, 39), at(4.6, 45), at(4.9, 51), at(6.3, 55.6)], [0.85, 0.5], (t) => met(t > 0.85 ? 0xc0642c : 0x4a4e58)); }
  for (const z of [39.4, 47]) ring(f, z, z > 40 ? 4.3 : 2.3, 0x565a64, { w: 0.8 });
  flame(f, 0, 0, 53.4, 15, 3.7, [0xff6a14, 0xffb52e, 0xfff2b4], { lean: 0.6, seed: 2 });
  for (const [x, y, h, s] of [[-1.8, 1.2, 8.6, 3], [1.9, -1, 10, 5], [0.4, 2, 7.4, 8]]) flame(f, x, y, 53, h, 2, [0xff5a10, 0xff9a20, 0xffd860], { lean: x * 0.5, seed: s });
  return f.done({ whole: true });
}

/** A smith's cross-peen hammer: wrapped ash, a dark steel head, its face worn bright. The face is at -x. */
export function smithHammer() {
  const f = forge({ K: 2.8, x: [-11, 15], y: 6, z: [-8, 40] }), W = 0x8a5e36;
  haft(f, W, -6.4, 37, { r: 1.9, foot: 0, seed: 4 });
  f.lathe(-4.6, 11, 2.2, wraps.wind(0x5a3a22, 0x2c1a0e, 2.2));
  for (const z of [-4.8, 11.2]) ring(f, z, 2.1, 0x8c96a2, { w: 0.7 });
  const steel = (x, y, z) => met(tone(0x4c525c, 0.9 + hash3(Math.floor(x / 1.6), Math.floor(z / 1.4), y > 0 ? 1 : 0, 6) * 0.2));
  f.block(1, 0, 31, 4.2, 4, 5.4, (x, y, z, e) => (e < 0.6 ? met(0x8a929e) : steel(x, y, z)), 2);
  // The face, stepped out to a wider crown and scarred with use.
  f.fill(-9.4, -5, 25, -2.4, 5, 37, (x, y, z) => {
    const r = x < -6 ? 4.7 : 3.7, d = Math.max(Math.hypot(y, z - 31), (Math.abs(y) + Math.abs(z - 31)) * 0.76), far = x + 9.4;
    if (d > r - Math.max(0, 0.7 - far)) return null;
    return far < 1 ? met(hash3(Math.floor(y * 1.4), Math.floor(z * 1.4), 0, 3) > 0.86 ? 0x9aa4b0 : 0xe2e8f0) : d > r - 0.5 && x < -6 ? met(0x9aa4b0) : steel(x, y, z);
  });
  // The peen: a wedge across the head.
  f.slab(3, 24, 14, 38, poly([[4, 26], [9, 27], [13.4, 29.8], [13.8, 31], [13.4, 32.2], [9, 35], [4, 36]]), (d, x) => 4 - Math.max(0, x - 9) * 0.12, (d, y, x, z) => (x > 12 ? met(0xd6dce4) : d < 0.5 ? met(0x8a929e) : steel(x, y, z)));
  wedge(f, W, 37.2, 2);
  return f.done({ whole: true });
}

/** The carving knife: a birch handle worn to the hand, a brass bolster and a short blade honed thin. */
export function carvingKnife() {
  const f = forge({ K: 4.2, x: 5, y: 3.6, z: [-1, 38] });
  f.fill(-3.4, -3, 0, 3.4, 3, 14.4, (x, y, z) => {
    const t = z / 14.4, r = 1.75 + Math.sin(t * Math.PI) * 0.45 + Math.max(0, 0.14 - t) * 5, cx = Math.max(0, 0.2 - t) * 3, d = Math.hypot((x - cx) / (r * 1.1), y / (r * 0.86));
    if (d > 1 - Math.max(0, 0.6 - z) * 0.4) return null;
    if (Math.abs(y) > r * 0.86 * 0.8 && [4, 10].some((q) => Math.hypot(x - cx, z - q) < 0.62)) return met(0xe0b458);
    return grain(0x9a6636, 2)(x, y, z * 2);
  });
  f.lathe(-0.6, 1, 2.1, met(0xc9a24a), { cx: 0.5, flat: 0.8 });
  f.block(0, 0, 15, 2.8, 1.7, 1, (x, y, z, e) => met(e < 0.4 ? 0xffe09a : 0xc9a24a), 0.7);
  f.blade({ path: [[0, 15.6], [0, 30], [-0.7, 37]], l: line([0, 1.5], [0.7, 1.5], [1, 0]), r: prof([0, 1.9], [0.3, 1.7], [0.75, 1.5], [1, 0]), h: (t) => 0.62 - t * 0.3, bevel: 1.6, grind: 0.8 },
    (p) => (p.side > 0 && p.d < 0.42 ? met(0xffffff) : p.side > 0 && p.d < 1.3 ? met(0xe6edf4) : p.side < 0 && p.d < 0.4 ? met(0x8d969e) : p.t < 0.12 && Math.hypot(p.s, p.a - 1.6) < 0.7 ? met(0x7c8690) : met(tone(0xbcc6d0, 0.94 + hash3(Math.floor(p.a * 2), 0, 0, 5) * 0.1))));
  return f.done({ whole: true });
}

/** Sheep shears: one band of spring steel bent round at the heel, leather where the hand squeezes, two long blades crossing. */
export function sheepShears() {
  const f = forge({ K: 3.2, x: 9, y: 3.4, z: [-11, 42] });
  const arm = (s) => [[0, 0, -9.4], [s * 4.6, 0, -8.4], [s * 6.4, 0, -4], [s * 5.4, 0, 3], [s * 4.6, 0, 9], [s * 3, 0, 15.6]];
  for (const s of [-1, 1]) {
    f.tube(arm(s), (t) => 1.15 + (t > 0.9 ? 0.3 : 0), (t, q) => met(tone(0x8d97a2, t < 0.3 ? 1.12 : 0.95 - q * 0.05)), { flat: 1.3 });
    f.tube([[s * 5.9, 0, -0.6], [s * 5.2, 0, 4.4], [s * 4.7, 0, 9.6]], 1.6, (t, q, x, y, z) => (mod(z + y * 0.4, 1.9) < 0.42 ? 0x5a2c20 : tone(0x9a5238, 1.04 - q * 0.08)), { flat: 1.2 });
    // The blades: broad at the root and ground to a point, one lying over the other.
    f.blade({ path: [[s * 2.7, 14.6], [s * 1.5, 26], [s * 0.7, 41]], l: s > 0 ? prof([0, 3.6], [0.4, 2.6], [1, 0.1]) : prof([0, 1.5], [0.5, 1.2], [1, 0.1]), r: s > 0 ? prof([0, 1.5], [0.5, 1.2], [1, 0.1]) : prof([0, 3.6], [0.4, 2.6], [1, 0.1]), h: 0.62, bevel: 1.6, grind: 0.7, cy: s * 0.66 },
      (p) => { const inner = p.side * s < 0; return met(inner && p.d < 0.45 ? 0xffffff : inner && p.d < 1.5 ? 0xe8eef4 : p.d < 0.4 ? 0x7c8690 : Math.abs(p.s - s * 0.3) < 0.2 && p.t < 0.7 ? 0x8d97a2 : 0xc4cdd6); });
    f.orb(s * 3.1, s * 0.9, 16.2, 0.8, 0.8, 0.8, met(0xe0b458));
  }
  f.tube([[-4.8, 0, -8.3], [0, 0, -9.6], [4.8, 0, -8.3]], 1.2, met(0xa8b2bc), { flat: 1.4 });
  return f.done({ whole: true });
}

/** The tinderbox: a tin with a hinged, embossed lid, the flint in a loop on its front and the striker hung on a chain. */
export function tinderbox() {
  const f = forge({ K: 4.2, x: 6.4, y: 6, z: [-1, 14] });
  f.block(0, -0.6, 6, 4.2, 2.6, 6, (x, y, z, e) => (e < 0.4 ? met(0xb9c0ca) : e < 1.5 && hash3(Math.floor(x * 2.2), Math.floor(z * 2.2), Math.floor(y * 2.2), 5) > 0.86 ? 0x8a6a54 : Math.abs(e - 1.5) < 0.14 ? met(0x6e747e) : met(0x8d939c)), 0.9);
  // The lid, in red enamel, a flame raised in the middle of it.
  f.block(0, 2.2, 6, 4.5, 0.9, 6.3, (x, y, z, e) => (e < 0.5 ? met(0xe0b458) : tone(0xb8322a, 0.92 + hash3(Math.floor(x), Math.floor(z), 0, 7) * 0.12)), 0.8);
  f.fill(-3, 2.6, 2, 3, 3.7, 10.6, (x, y, z) => { const t = (z - 2.4) / 7.4, w = t < 0 || t > 1 ? 0 : 2.1 * (t < 0.3 ? 0.55 + t * 1.5 : (1 - (t - 0.3) / 0.7) ** 0.8), dx = Math.abs(x - Math.sin(t * 6) * 0.35 * t); return dx < w * 0.42 ? met(0xfff0b4) : dx < w ? met(0xe8a83a) : null; });
  for (const x of [-2.6, 2.6]) f.lathe(-0.3, 0.6, 0.8, met(0x5a626c), { cx: x, cy: 1.4 });
  f.block(0, 1.6, 12.5, 1.1, 1.2, 0.5, (x, y, z, e) => met(e < 0.4 ? 0xffe09a : 0xc9a24a), 0.4);
  // Flint in its loop, and the steel, on the side away from the palm.
  f.orb(-4.8, -0.8, 3.4, 1, 1.4, 1.8, (dx, dy, dz) => tone(0x3a3e46, 0.8 + hash3(Math.floor(dy * 3), Math.floor(dz * 3), 0, 3) * 0.6), 1.4);
  f.block(-4.9, -0.8, 3.4, 0.9, 1.7, 0.5, 0x6a4028, 0.4);
  f.tube([[-4.2, 0.4, 6.8], [-5.4, -0.8, 6.9], [-5.4, -0.8, 10.2], [-4.2, 0.4, 10.4]], 0.45, met(0xd0d8e0));
  return f.done({ whole: true });
}

/** A river stone to throw: water-worn, a pale band through it, lichen on one side. */
export function stone() {
  const f = forge({ K: 2.2, x: 8.6, y: 8.6, z: [3, 19.6] });
  f.orb(0, 0, 11, 7.6, 6.8, 7.4, (dx, dy, dz) => {
    const v = dx * 0.5 + dz * 0.8 + Math.sin(dy * 3) * 0.12, h = hash3(Math.floor(dx * 5), Math.floor(dy * 5), Math.floor(dz * 5), 4);
    return Math.abs(v - 0.2) < 0.07 ? 0xd8dce0 : dy > 0.3 && h > 0.72 ? 0x8a9a68 : tone(h > 0.5 ? 0x8d939a : 0x7c828a, 0.94 + h * 0.14);
  }, 2.3);
  return f.done();
}

export const FORGED_TOOLS = {
  ...Object.fromEntries(Object.keys(PICKS).flatMap((id) => [[`${id}hatchet`, () => hatchet(id)]])),
  axe: plainAxe, torch, smithhammer: smithHammer, knife: carvingKnife, shears: sheepShears, tinder: tinderbox, stone,
};
