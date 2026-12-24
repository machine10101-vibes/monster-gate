import { hash3 } from '../engine/voxel.js';
import { GLOW } from './piratePaint.js';
import { both, carveForm, clamp01, ell, hoop, horn, lerp, links, path, ramp01, shine, slab, toneAt, vnoise, web } from './giantForm.js';
import { carveAt, hang, rebody } from './giantBody.js';

/**
 * A wardrobe for the bosses and guards who stand on two legs in Castle Hollowmere and the Loomdeep
 * (src/entities/courtModel.js, broodModel.js): faces, boots, plate, cloth, capes, and the hafts and blades they carry.
 * Every piece takes its colours as ramps, dark to light, so that no two courts wear the same steel. Lengths are in the
 * skeleton's units; +z is the way they face.
 */

export const lamp = (c) => c | GLOW;
/** Ramps shared by both courts. */
export const HAIR = [0x100c10, 0x1e181e, 0x302830, 0x483e46, 0x665a60];
export const BONE = [0x54452f, 0x7d6b4c, 0xa8956f, 0xcdbd97, 0xe8dcbc, 0xf8f0d8];
export const WOOD = [0x1e120c, 0x342014, 0x4e321e, 0x6b472b, 0x8a6240, 0xa88058];
export const IRON = [0x100f14, 0x1e1d25, 0x31303b, 0x4a4957, 0x6b6a7b, 0x9a99ab, 0xc6c6d4];
export const HIDE = [0x1a100c, 0x2e1c14, 0x46301f, 0x61452c, 0x7e5d3e, 0x9a7852];

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const LIGHT = { base: 0.5, top: 0.24, front: 0.1, fold: 0.42, mottle: 0.2, size: 4, seed: 501 };
/** Skin, or anything else that is only lit. */
export const lit = (ramp, q, more = 0) => toneAt(ramp, shine(q, LIGHT) + more);
/** Steel: broad flat tones, a hard light from above, and rust or bloom in patches if `spots` is a colour. */
export function steel(ramp, q, more = 0, spots = 0, much = 0.7) {
  const n = vnoise(q.x * 0.34, q.y * 0.34, q.z * 0.34, 502);
  if (spots && n > much) return n > much + 0.08 ? spots : toneAt(ramp, 0.24);
  return toneAt(ramp, 0.4 + q.ny * 0.3 + q.nz * 0.12 + more - q.crease * 0.2 + (n - 0.5) * 0.2);
}
/** Cloth lying on a body, pulled into folds that run down it. */
export const cloth = (ramp, q, more = 0, n = 9) => toneAt(ramp, 0.44 + Math.sin(Math.atan2(q.x, q.z) * n + Math.sin(q.y * 0.5) * 0.9) * 0.14 + q.ny * 0.2 + q.nz * 0.08 + more - q.crease * 0.24);
/** A light that is hottest in the middle: `h` 0 to 1 through `ramp`, which is drawn in its own colour. */
export const lampAt = (ramp, h) => lamp(ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(h * ramp.length)))]);
/** Fire of any colour, along a `tongue`: `ramp` from the tips to the foot. */
export function fire(ramp, q, shift = 0) {
  if (q.d > 0) return 0;
  const t = q.shape.along(q.x, q.y, q.z) + (vnoise(q.x * 0.55, q.y * 0.22, q.z * 0.55, 503) - 0.5) * 0.5 + shift;
  return lampAt(ramp, 0.98 - t);
}

/** A band round a limb or a waist between `y0` and `y1`, standing `th` proud, with a rim and studs. 0 where it is not. */
export function band(q, y0, y1, ramp, { th = 1.1, stud = 0, studs = 4.4, more = 0 } = {}) {
  if (q.y < y0 || q.y > y1 || q.d > th) return 0;
  const e = Math.min(q.y - y0, y1 - q.y);
  if (e < 0.42) return toneAt(ramp, 0.86);
  const a = (((Math.atan2(q.x, q.z) * studs) % 1.6) + 1.6) % 1.6;
  if (stud && Math.abs(q.y - (y0 + y1) / 2) < 0.62 && a < 0.7) return stud;
  return e < 0.8 ? toneAt(ramp, 0.12) : steel(ramp, q, more);
}
/** Plates lapped down a limb from `y1` to `y0`, `n` of them, each with a bright lower lip. -1 leaves the voxel empty. */
export function lames(q, y0, y1, n, ramp, { th = 1.4, lip = 0, more = 0, spots = 0 } = {}) {
  if (q.y < y0 || q.y > y1) return 0;
  const h = (((q.y - y0) / ((y1 - y0) / n)) % 1 + 1) % 1;
  if (q.d > th * (1 - h * 0.62)) return -1;
  return h < 0.15 ? lip || toneAt(ramp, 0.88) : h < 0.27 ? ramp[0] : steel(ramp, q, more, spots);
}
/** A quilted or stitched seam: true on the thread, for `u` along it and `v` across. */
export const stitch = (u, v, len = 1.6, w = 0.36) => Math.abs(v) < w && (((u / len) % 1) + 1) % 1 < 0.56;

/* ------------------------------------------------------------ faces, boots, hands ------------------------------------------------------------ */

/** A man's head, or a woman's (`w` narrower, `jaw` lighter), over the neck: the shapes, for `face` to paint. */
export function faceShapes({ w = 1, jaw = 1, nose = 1, ears = 1, cheeks = 1, brow = 1 } = {}) {
  return [
    ell('skull', [0, 9.2, -0.8], [5.4 * w, 6.2, 6.3]),
    ell('face', [0, 6, 1.6], [4.5 * w, 5.2, 4.6]),
    ell('jaw', [0, 1.9, 2.4], [3.7 * w * jaw, 2.7, 3.7]),
    path('nose', [[0, 8.4, 5.7], [0, 5.5, 7.4 * (0.94 + nose * 0.06)]], 0.75, 1.05 * nose),
    path('brow', [[-4.2 * w, 9.6, 3.6], [-2, 9.7, 5.6], [0, 9, 6.1], [2, 9.7, 5.6], [4.2 * w, 9.6, 3.6]], 0.8 * brow, 0.8 * brow),
    ...both((k) => [ell('cheek', [k * 3 * w, 5.5, 4], [1.6, 1.2 * cheeks, 1.7]), ...(ears ? [path('ear', [[k * 5.1 * w, 6.6, 0.2], [k * 6 * w, 9 + ears * 1.6, -1.6 - ears]], 1.2, 0.4, { flat: 0.6 })] : [])]),
  ];
}
/**
 * The colour of a face: `eye` [its light, the light at its heart], `rim` the skin round it, `mouth` the lips, or
 * `teeth` for a mouth with none. `hollow` darkens the cheeks.
 */
export function face(q, ramp, { eye, rim = ramp[0], mouth = ramp[0], teeth = 0, hollow = 0, wide = 1, tilt = 0.24, more = 0, brows = 0 } = {}) {
  const { x, y, z, d } = q;
  if (d > 0) return 0;
  const ax = Math.abs(x);
  if (z > 3) {
    const u = (ax - 2.35) / wide;
    const v = y - 7.7 - (ax - 2.35) * tilt;
    const e = Math.hypot(u * 0.7, v);
    if (e < 0.5) return eye[1];
    if (e < 0.88) return eye[0];
    if (e < 1.5) return rim;
    if (brows && Math.abs(y - 9.9 - (ax - 2.6) * tilt * 1.6) < 0.5 && ax > 0.9 && ax < 4.4) return brows;
    if (Math.abs(y - 2.7) < (teeth ? 1.25 : 0.5) && ax < 2.6) return teeth ? (Math.abs(y - 2.7) < 0.3 || Math.floor((x + 30.4) / 0.85) % 2 ? ramp[0] : teeth) : mouth;
    if (q.tag === 'nose' && Math.abs(ax - 0.55) < 0.3 && y < 5.2) return ramp[0];
  }
  if (hollow && ax > 2.4 && y > 2 && y < 5.2 && z > 1) return lit(ramp, q, -hollow);
  return lit(ramp, q, more + (q.tag === 'brow' || q.tag === 'cheek' ? 0.07 : 0));
}

/** The leg below the knee in a boot: no toes, a heel, a sole. */
export const bootForm = (B, k) => {
  const l = B.leg;
  return [
    path('leg', [[0, 0, 0], [0, -18.6, 0]], l * 0.72, l * 0.6), ell('knee', [0, 0.2, l * 0.42], [l * 0.56, 2.8, l * 0.4]), ell('calf', [k * l * 0.05, -6.4, -l * 0.24], [l * 0.74, 6.4, l * 0.72]),
    ell('boot', [0, -18.8, l * 0.5], [l * 0.72, 3.3, l * 1.2]), slab('sole', [0, -21.2, l * 0.42], [l * 0.74, 0.8, l * 1.32], 0.5), slab('sole', [0, -20.6, -l * 0.42], [l * 0.6, 1.4, l * 0.42], 0.5),
  ];
};
/** A long hand hanging open, a claw on every finger. */
export const clawHand = (a, k, len = 1) => {
  const u = a / 4.9;
  return [
    ell('hand', [0, -12.4, 0.2], [3 * u, 2.6 * u, 3.3 * u]),
    ...[-1.5, -0.5, 0.5, 1.5].flatMap((i) => {
      const z = i * 1.95 * u;
      const tip = [-k * 1.4 * u, -14.4 - 7 * u * len + Math.abs(i) * 0.7 * u, z * 1.5 + 1.2 * u];
      return [path('finger', [[k * 0.5 * u, -13, z], [k * 2.2 * u, -14.2 - 3 * u * len, z * 1.3], tip], 1.16 * u, 0.86 * u), horn('claw', tip, [-k * 0.6, -1, 0.3], 4.2 * u * len, 0.95 * u)];
    }),
    path('thumb', [[-k * 1.6 * u, -12.6, 2 * u], [-k * 3.6 * u, -14.8, 3.6 * u]], 1.2 * u, 0.9 * u), horn('claw', [-k * 3.6 * u, -14.8, 3.6 * u], [-k * 0.2, -1, 0.5], 3.4 * u, 0.85 * u),
  ];
};

/**
 * Puts a body on the rig. `skin` is its ramp; `worn(part, k, q, B)` what covers it (0 bare, -1 nothing there), over the
 * shapes `extra(part, k, B)`; claws, horns and tails are keratin (`nail`) wherever they grow.
 */
export function man(parts, piece, B, { skin, nail = HAIR, head, worn = () => 0, extra = () => [], shin = bootForm, fingers = 0, ...body }) {
  rebody(parts, piece, B, {
    shell: 1.6, core: skin[0], shin, extra: (part, k) => extra(part, k, B), head: () => head(B.K + 0.25),
    paint: (part, k, q) => {
      const c = worn(part, k, q, B);
      if (c) return c < 0 ? 0 : c;
      if (q.d > 0) return 0;
      if (q.tag === 'claw' || q.tag === 'spur') return toneAt(nail, 0.24 + q.shape.along(q.x, q.y, q.z) * 0.6 + q.ny * 0.14);
      if (q.tag === 'sole') return HAIR[1];
      if (q.tag === 'boot' || (part === 'shin' && shin === bootForm)) return lit(HIDE, q, -0.24);
      if ((q.tag === 'finger' || q.tag === 'thumb') && fingers) return lit(skin, q, -fingers * q.shape.along(q.x, q.y, q.z));
      return lit(skin, q);
    },
    ...body,
  });
  parts.eyes = parts.head;
  parts.flames = [];
  return B;
}

/** A sleeve, hollow, from radius `r0` at height `y0` to `r1` at `y1` down an arm: `lean` carries its mouth back. */
export function sleeve(y0, r0, y1, r1, { wall = 0.9, lean = 0 } = {}) {
  const [dr, dy] = [r1 - r0, y1 - y0];
  const l2 = dr * dr + dy * dy;
  return {
    tag: 'sleeve', hard: true,
    d(x, y, z) {
      const u = clamp01((y - y0) / dy);
      const r = Math.hypot(x, z + lean * u * u);
      const t = clamp01(((r - r0) * dr + (y - y0) * dy) / l2);
      return Math.hypot(r - r0 - dr * t, y - y0 - dy * t) - wall;
    },
  };
}

/* ------------------------------------------------------------ what hangs on them ------------------------------------------------------------ */

/** A shoulder in `n` lapped plates on side `k`, `r` big: `horns` spikes stand out of the top one. `more(q)` paints over it. */
export function spaulder(K, k, r, ramp, { n = 3, trim = toneAt(ramp, 0.9), horns = 0, hornRamp = ramp, spots = 0, shapes = [], more = () => 0 } = {}) {
  const m = r * 2.3 + 1;
  return carveForm({
    K, box: [-m, m, -r * (0.9 + n * 0.5), r * (horns ? 2.6 : 1.5), -r * 1.5, r * 1.5], shell: 0.5, blend: 0.6, core: ramp[0],
    shapes: [
      ...Array.from({ length: n }, (_, i) => ell(`lame${i}`, [k * r * (0.06 + i * 0.27), -i * r * 0.5, 0], [r * (1.12 - i * 0.1), r * (0.86 - i * 0.12), r * (1.12 - i * 0.07)], { hard: true })),
      ...Array.from({ length: horns }, (_, i) => { const s = horns === 1 ? 0 : (i / (horns - 1) - 0.5) * 2; return path('horn', [[k * r * 0.4, r * 0.4, s * r * 0.6], [k * r * 1.05, r * (1.2 - Math.abs(s) * 0.2), s * r * 0.84], [k * r * 1.2, r * (2.2 - Math.abs(s) * 0.5), s * r]], r * 0.26, 0.2, { hard: true }); }),
      ...shapes,
    ],
    paint: (q) => {
      const own = more(q);
      if (own) return own < 0 ? 0 : own;
      if (q.tag === 'horn') return q.d > 0 ? 0 : toneAt(hornRamp, 0.3 + q.shape.along(q.x, q.y, q.z) * 0.66);
      const i = Number(q.tag.slice(4));
      const foot = -i * r * 0.5 - r * 0.42;
      if (q.y < foot || -k * q.x > r * 0.86) return 0;
      const h = q.y - foot;
      return q.d > (h < r * 0.24 ? 0.5 : 0) ? 0 : h < r * 0.1 ? trim : h < r * 0.18 ? ramp[0] : steel(ramp, q, 0, spots);
    },
  });
}

/**
 * A cape from the shoulders: `w0` to `w1` half its breadth, `len` long. `outer(p)` and `inner(p)` paint its two sides
 * from { u -1 to 1 across it, t 0 to 1 down it, hem units above its edge, fold }.
 */
export function cape(K, D, { w0, w1, len, hem = () => 0, folds = 5, deep = 1.1, thick = 1.1, outer, inner = outer, curve = 4 }) {
  const w = Math.max(w0, w1) + 1;
  const p = { u: 0, t: 0, hem: 0, fold: 0, x: 0, h: 0 };
  return carveAt(K, [-w, w, -len - 1, 2, -(D + 9 + deep), 1], (x, y, z) => {
    const h = -y;
    if (h < -1.4 || h > len) return 0;
    const t = clamp01(h / len);
    const u = x / lerp(w0, w1, t ** 0.8);
    if (Math.abs(u) > 1) return 0;
    const fold = Math.sin(u * folds * Math.PI + Math.sin(t * 4) * 0.5) * deep * (0.2 + 0.8 * t);
    const at = -(D * 0.9 + 1 + t * 4.4) + (u * u) * curve + fold;
    const off = at - z;
    if (off < 0 || off > thick) return 0;
    p.hem = len - hem(u) - h;
    if (p.hem < 0) return 0;
    p.u = u;
    p.t = t;
    p.x = x;
    p.h = h;
    p.fold = fold / deep;
    return (off > thick * 0.42 ? outer : inner)(p);
  });
}

/** A gorget round the neck, `r` across: rim, plates, and a row of studs. */
export const gorget = (K, r, ramp, { h = 3, trim = toneAt(ramp, 0.9), flare = 0 } = {}) => carveForm({
  K, box: [-r * 1.7 - 2, r * 1.7 + 2, -h - 2, h + 3 + flare, -r * 1.7 - 2, r * 1.7 + 2], core: ramp[0],
  shapes: [hoop('low', [0, -h * 0.5, 0], r * 1.24, 1.5, 'y', { h: 1.5 }), hoop('high', [0, h * 0.5 + flare * 0.4, 0], r + flare * 0.4, 1.1, 'y', { h: 1.6 + flare * 0.5 })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'high' && q.y > h * 0.5 + 1.2 + flare * 0.7 ? trim : q.tag === 'low' && Math.abs(q.y + h * 0.5) < 0.5 && Math.floor((Math.atan2(q.x, q.z) + 9) * 5) % 2 ? trim : steel(ramp, q)),
});

/** Something small hung on a cord or a hook: whatever `shapes` and `paint` make it, its pivot at the top. */
export const charm = (K, box, shapes, paint, core = 0x181418) => () => carveForm({ K, box, shapes, paint, core, blend: 0.8 });

/* ------------------------------------------------------------ what they carry ------------------------------------------------------------ */

/** The wrap of a grip: cord wound round it. */
export const wound = (ramp, y, a, pitch = 1.7) => { const f = (((y / pitch + a / (Math.PI * 2)) % 1) + 1) % 1; return f < 0.26 ? ramp[0] : toneAt(ramp, 0.36 + f * 0.5); };
/** A haft from `y0` to `y1` with collars at `rings`: shapes to go with a head. */
export const haft = (y0, y1, r = 1.35, rings = [], bend = 0) => [path('haft', [[0, y0, 0], [0, lerp(y0, y1, 0.4), bend], [0, lerp(y0, y1, 0.75), -bend], [0, y1, 0]], r, r * 0.94), ...rings.map((y) => hoop('collar', [0, y, 0], r * 0.96, r * 0.62, 'y', { h: 1.5 }))];
/** The colour of a haft: wood in rings of grain, wound where the hands go. */
export const haftPaint = (q, wood = WOOD, metal = IRON, wrapRamp = HIDE) => {
  if (q.tag === 'collar') return q.d > 0 ? 0 : steel(metal, q, 0.14);
  if (q.y > -6 && q.y < 9) return q.d > 0.4 ? 0 : wound(wrapRamp, q.y, Math.atan2(q.x, q.z));
  return q.d > 0 ? 0 : toneAt(wood, 0.36 + q.ny * 0.1 + q.nz * 0.12 + (vnoise(q.x * 1.4, q.y * 0.18, q.z * 1.4, 504) - 0.5) * 0.7);
};
/**
 * A sword of any make, its flat across x and its edges on z: `wide(t)` gives [back, front] of the blade at `t` from
 * hilt to point, `flat(t, z, x)` its colour, or 0 for steel. `guard` are shapes about (0, g, 0), painted by `hilt`.
 */
export function sword(K, { L, g = 9.4, thick = 1.1, wide, flat = () => 0, ramp = IRON, edge = ramp[ramp.length - 1], guard = [], hilt, pad = 14, zpad = 12, grip = HIDE, pommel = 2 }) {
  return carveForm({
    K, box: [-pad, pad, -16, L + 3, -zpad, zpad], shell: 0.4, blend: 0.7, core: ramp[0], skin: Math.max(1.5 / K, thick),
    shapes: [path('grip', [[0, -11, 0], [0, g - 1, 0]], 1.35, 1.45), ell('pommel', [0, -12.2, 0], [pommel, pommel * 1.1, pommel], { hard: true }), slab('blade', [0, (L + g) / 2, 0], [thick, (L - g) / 2 + 1, zpad - 1], 0.1), ...guard],
    paint: (q) => {
      const { x, y, z, d, tag } = q;
      if (tag === 'grip') return d > 0.35 ? 0 : wound(grip, y, Math.atan2(x, z));
      if (tag !== 'blade') return hilt(q);
      if (d > 0) return 0;
      const t = clamp01((y - g) / (L - g));
      const [b, f] = wide(t);
      const e = Math.min(f - z, z - b);
      const ax = Math.abs(x);
      if (e < 0 || ax > 0.34 + e * 0.5) return 0;
      const own = flat(t, z, x, e);
      if (own) return own < 0 ? 0 : own;
      if (e < 0.95) return edge;
      return toneAt(ramp, 0.36 + (z > (b + f) / 2 ? 0.2 : 0) + (vnoise(y * 0.3, z * 0.5, 0, 505) - 0.5) * 0.4);
    },
  });
}

/** Something thrown: hidden until its owner lifts it (src/entities/areaBossAI.js moves it). */
export function throws(parts, piece, key, make) {
  parts.boulder = hang(parts.hip.parent, piece, key, make);
  parts.boulder.visible = false;
}
/** Held in the left hand, where a gunner's pistol would be. */
export function holds(parts, piece, key, make, x = 0, y = -4, z = 0.5) {
  parts.gun = hang(parts.handL, piece, key, make, x, y, z);
  parts.orb = parts.gun;
  parts.gun.userData.muzzle = [0, 0, 0];
}
export const shoulders = (parts, piece, B, make, { y = 24, out = 0.4, sides = [-1, 1] } = {}) => {
  for (const k of sides) {
    const g = hang(parts.body, piece, `spaulder${k}`, () => make(k), k * (B.shoulderX - out), y, 0);
    if (k > 0) parts.pauldron = g;
    else parts.pauldronL = g;
  }
};

/**
 * One wing in two pieces, as the Pit Tyrant's (src/entities/hellModel.js): the arm hangs from the shoulder blade, the
 * hand from the wrist, and four fingers hold the sail. `sail(q, w)` paints the web from where on it a point lies.
 */
export const WRIST = [18, 19, -2];
const TIPS = [[19, 21, -1], [25, 6, -2.4], [22, -11, -3], [13.6, -26, -2.4]];
export function hangWings(parts, piece, B, { webOf, bone, claw, K = 1.4, at = [6, 21] }) {
  const m = (k) => (p) => [p[0] * k, p[1], p[2]];
  for (const k of [-1, 1]) {
    const f = m(k);
    const side = (x0, x1, ...rest) => (k < 0 ? [-x1, -x0, ...rest] : [x0, x1, ...rest]);
    const paint = (q) => (q.d > 0 ? 0 : q.tag === 'web' ? webSkin(q, webOf) : q.tag === 'claw' ? claw(q) : bone(q));
    const arm = hang(parts.body, piece, `wing${k}`, () => carveForm({
      K, box: side(-3, 26, -28, 27, -8, 5), blend: 1.2, core: 0x181418, paint, shapes: [
        path('bone', [f([0, 0, 0]), f([6, 8, -2.4]), f([12, 11, -3]), f(WRIST)], 3.1, 1.9), ell('bone', f([4, 5, -1.4]), [3.6, 4.6, 3]),
        weave(f([1, 1, -1]), f([4, -24, -1]), f(WRIST), f([WRIST[0] + 0.6, WRIST[1] - 23, -2.6]), 0.24), weave(f([1, 1, -1]), f([10, 10, -2.6]), f([3, -2, -1]), f(WRIST), 0),
        horn('claw', f([WRIST[0], WRIST[1], -2]), [-k * 0.2, 1, 0.4], 8, 1.5),
      ],
    }), k * at[0], at[1], -(B.D * 0.82));
    const tips = [...TIPS, [0.6, -23, -0.6]];
    const hand = hang(arm, piece, `wingHand${k}`, () => carveForm({
      K, box: side(-3, 29, -29, 25, -7, 4), blend: 1, core: 0x181418, paint, shapes: [
        ell('bone', [0, 0, 0], [2.2, 2.2, 1.9]), ...TIPS.map((t, i) => path('bone', [[0, 0, 0], f([t[0] * 0.5 + (i < 2 ? 1 : 2), t[1] * 0.5 + 2.4 - i * 0.4, t[2] * 0.6]), f(t)], 1.6 - i * 0.12, 0.6)),
        ...TIPS.slice(0, 3).map((t) => horn('claw', f(t), [k * t[0], t[1], 0], 3.6, 0.8)), ...[0, 1, 2, 3].map((i) => weave([0, 0, 0], f(tips[i]), [0, 0, 0], f(tips[i + 1]), 0.3)),
      ],
    }), k * WRIST[0], WRIST[1], WRIST[2]);
    (parts.wings ??= []).push({ side: k, arm, hand });
  }
}
const weave = (a0, a1, b0, b1, dip) => web('web', a0, a1, b0, b1, 0.55, { dip });
const webSkin = (q, webOf) => webOf(q, q.shape.at(q.x, q.y, q.z));

/** A tail in four lengths, each hung from the end of the last. `paint(q, i)` colours it, `extra(i, v)` grows on it. */
const TAIL = [[0, -9, -9], [0, -9.6, -9], [0, -6, -11], [0, -1, -13]];
export function hangTail(parts, piece, B, { paint, thick = 1, extra = () => [], shell = 0 }) {
  let from = parts.body;
  let p = [0, 3, -(B.D * 0.7)];
  parts.tail = TAIL.map((v, i) => {
    const [r0, r1] = [[5, 4], [4, 3.1], [3.1, 2.2], [2.2, 1]][i].map((r) => r * thick);
    const g = hang(from, piece, `tail${i}`, () => carveForm({ K: B.K - 0.1, box: [-9, 9, v[1] - 8, 10, v[2] - 9, 7], blend: 1, shell, core: 0x181418, shapes: [path('tail', [[0, 0, 0], v], r0, r1), ...extra(i, v, r0)], paint: (q) => paint(q, i) }), ...p);
    from = g;
    p = v;
    return g;
  });
}

/** A skull about `c`, `r` across: shapes to add to anything, and what colour they are. */
export const skull = (c, r) => {
  const at = (x, y, z) => [c[0] + x * r, c[1] + y * r, c[2] + z * r];
  return [ell('cranium', at(0, 0.24, -0.06), [r * 0.92, r * 0.84, r * 0.94]), ell('muzzle', at(0, -0.46, 0.34), [r * 0.56, r * 0.46, r * 0.6]), ell('muzzle', at(0, -0.98, 0.26), [r * 0.56, r * 0.26, r * 0.56]), ...both((k) => ell('cranium', at(k * 0.6, -0.16, 0.42), [r * 0.3, r * 0.26, r * 0.34]))];
};
export function skullPaint(q, c, r, { ramp = BONE, eye = 0, heart = eye } = {}) {
  if (q.d > 0) return 0;
  const x = (q.x - c[0]) / r;
  const y = (q.y - c[1]) / r;
  const ax = Math.abs(x);
  if ((q.z - c[2]) / r > 0.1) {
    const e = Math.hypot((ax - 0.4) * 0.92, y - 0.1 + ax * 0.2);
    if (e < 0.28) return eye ? (e < 0.15 ? heart : eye) : HAIR[0];
    if (ax < 0.17 && ax > 0.03 && y > -0.42 && y < -0.14) return HAIR[0];
    if (y < -0.62 && y > -0.86) return Math.floor((x + 9) / 0.19) % 2 ? toneAt(ramp, 0.9) : HAIR[0];
  }
  return toneAt(ramp, 0.56 + q.ny * 0.26 + q.nz * 0.08 - q.crease * 0.4 + (vnoise(q.x * 0.6, q.y * 0.6, q.z * 0.6, 506) - 0.5) * 0.3);
}
export { both, carveForm, clamp01, ell, hang, hash3, hoop, horn, lerp, links, path, ramp01, slab, toneAt, vnoise };
