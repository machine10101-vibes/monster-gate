import { met, tone, lerp, prof, ring } from './forgeKit.js';
import { claw, wrapT } from './forgedBeasts.js';
import { TOMB as T, cobra, feather, inlay, noise, scarab, shineOf, sign, sunDisc } from './forgedTomb.js';
import { GRAIN, piece, trunk, dome, sideways, fingers, stand } from './regalia.js';
import { underlay } from './armorPit.js';

/**
 * The three armours made from the guard of the Tomb of Riddles (src/data/catalog.js):
 *
 *   sphinxset      Sunlord Plate: gold scale under a striped headcloth, a golden face, falcons on the shoulders
 *   sphinxleather  Jackalhide Leathers: a jackal's head for a hood, black hide and written linen, gold where it bites
 *   sphinxcloth    Riddlekeeper Robes: a tall white crown between two plumes, pleated linen and a wide blue collar
 *
 * Made as the Hellmaw's are (armorPit.js): `tombArmor` paints the body beneath, `TOMB_REGALIA` hangs the armour on it.
 */

const WHITE = 0xf2ead2, SHADE = 0xe0d4b0, FOLD = 0xc2b286;
const gold = (x, y, z, k = 1) => met(tone(noise(x, y, z, 3.6, 51) > 0.72 ? T.goldMid : T.gold, k));
/** Beads and petals round the throat, by distance from it: `r` 0 at the inner edge, `a` the way round in units. */
const collar = (r, a, w = 2.1) => {
  const k = Math.floor(r / w), v = r / w - k;
  if (v < 0.24) return met(T.goldHi);
  const c = [T.lapis, T.turq, T.carn, T.lapisHi, T.turqLo][wrapT(k, 5)];
  return wrapT(a + (k & 1) * 1.1, 2.2) < 0.5 ? met(T.goldLo) : c;
};
/** Rows of feathers laid like scales, tips down: { tip, edge, spine } of the one at (u, z). */
const plume = (u, z, w, h) => {
  for (let k = Math.floor(z / h) + 1; k >= Math.floor(z / h) - 1; k--) {
    const q = wrapT(u + (k & 1) * w * 0.5, w) - w / 2, foot = k * h + (Math.abs(q) / (w / 2)) ** 2.4 * h * 0.62;
    if (z >= foot) return { tip: z - foot, spine: Math.abs(q), row: k };
  }
  return { tip: 9, spine: 9, row: 0 };
};
/** Gold scale, each edged and spined, one row in three of lapis. */
const scale = (u, z, w = 6, h = 5) => {
  const s = plume(u, z, w, h), blue = wrapT(s.row, 3) === 0;
  return s.tip < 1 ? met(T.goldHi) : blue ? T.lapis : met(s.tip > 4 ? T.goldLo : T.gold);
};
/** Fine linen in pleats, `w` to a fold. */
const pleat = (u, w = 3.2) => { const q = wrapT(u, w) / w; return q < 0.24 ? FOLD : q < 0.5 ? SHADE : WHITE; };
/** Pleats round a skirt or a body, by angle, so that a fold runs true from the waist to the hem. */
const pleats = (ang, n = 30) => pleat(((ang / (Math.PI * 2)) + 1) * n * 3.2);
/** Linen bound round and round a limb, `h` to a turn. */
const bound = (z, ang, h = 3) => { const w = z / h + ang / (Math.PI * 2) + 40, k = Math.floor(w), f = w - k; return f < 0.2 ? T.linenLo : [T.linen, 0xdccd9e, 0xc2ae7e][wrapT(k, 3)]; };
/** Black hide, dull, with a stitched panel here and there. */
const pelt = (u, z) => { const n = noise(u, z, 0, 3.2, 71); return n > 0.82 ? 0x3a3644 : n < 0.18 ? 0x1c1a22 : 0x2a2732; };
const band = (z, h) => (Math.abs(z) > h - 0.55 ? met(T.goldHi) : null);
/** A looped cross in the x-z plane, `s` from its middle to its foot. */
const ankh = (x, z, s) => { const u = x / s, v = z / s; return Math.abs(Math.hypot(u * 1.15, v - 0.56) - 0.3) < 0.12 || (Math.abs(u) < 0.12 && v < 0.26 && v > -1) || (Math.abs(v - 0.12) < 0.12 && Math.abs(u) < 0.56); };
/** An eye as the tomb paints it, on the wearer's `k` side: the lid, the brow, the falcon's mark under it. */
const eye = (ax, z, cx, cz, w = 3.1) => {
  const u = (ax - cx) / w, v = (z - cz) / (w * 0.5) - u * 0.12;
  const e = Math.hypot(u, v);
  if (e < 0.44) return 'iris';
  if (e < 0.98) return 'white';
  if (e < 1.42 || (u > 0.8 && u < 2.1 && Math.abs(v + 0.1) < 0.34) || (Math.abs(v - 2.7 + u * u * 0.5) < 0.42 && Math.abs(u) < 1.5)) return 'line';
  return null;
};
/** A claw of gold. */
const talon = (f, pts, r) => claw(f, pts, r, T.goldLo, T.gold, T.goldHi);

/* ------------------------------ the pieces ------------------------------ */

const plate = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, 25, [-26, 22], [-20, 42]);
    // The headcloth, striped in gold and lapis and spread at the ears.
    dome(f, 0, 17, 28.6, 13.8, 14.4, 15, (p) => {
      const z = p.z, ax = Math.abs(p.x), s = z + ax * 0.34 + Math.max(0, p.y) * 0.16;
      if (p.front && ax < 10.6 && z < 17) return null;
      return wrapT(s, 4.4) < 2.1 ? T.lapis : met(wrapT(s, 4.4) < 2.5 ? T.goldLo : T.gold);
    }, { core: T.goldLo, flare: (z) => (z < 17 ? Math.sin(((17 - z) / 17) * 2.2) * 0.34 : 0) });
    // The golden face, set in the opening.
    f.fill(-10.8, -26, -4, 10.8, -4, 16.6, () => 0);
    trunk(f, -0.6, 17, 11.2, (z) => 15.4 - Math.max(0, 6 - z) * 0.14, 6, (p) => {
      const ax = Math.abs(p.u), z = p.z;
      if (!p.front) return met(T.goldLo);
      const e = eye(ax, z, 5, 10.6);
      if (e === 'iris') return shineOf(0.8);
      if (e === 'white') return shineOf(0.4);
      if (e === 'line') return T.lapisLo;
      if (z > 15.4) return met(T.goldHi);
      if (Math.abs(z - 4.2 - ax * 0.05) < 0.8 && ax < 3.4) return Math.abs(z - 4.2) < 0.35 ? T.carnLo : T.carn;
      return met(ax > 9 ? T.gold : T.goldMid);
    }, { core: T.goldLo });
    // Its lappets, down over the collar.
    for (const k of [-1, 1]) f.tube([[k * 13, -9, 7], [k * 13.4, -14, 1], [k * 11.6, -18.6, -7], [k * 10.8, -19, -16]], (t) => lerp(5, 4, t), (t, q, x, y, z) => (z < -15 ? met(T.goldHi) : wrapT(z, 3.2) < 1.5 ? T.lapis : met(T.gold)), { flat: 0.55 });
    f.tube([[0, -15, 11.4], [0, -17.4, 6.8]], [1, 1.7], met(T.goldHi));
    f.tube([[0, -15, 0], [0, -17.4, -5], [0, -18.4, -11], [0, -20.4, -13.4]], [2.1, 1.5], (t) => (wrapT(t * 7, 1) < 0.34 ? met(T.goldHi) : T.lapis));
    // The band, and over it the cobra and the vulture, side by side.
    trunk(f, 16.2, 19.4, 14.4, 15.4, 15.2, (p) => band(p.z - 17.8, 1.6) || inlay(p.u + 60, 2.6), { pow: 2.1, core: T.goldLo });
    f.tube([[2, -15, 18], [2.4, -19.6, 19.4], [2.2, -18, 24], [2.2, -19.4, 28], [2.2, -23.4, 29.4]], (t) => (t < 0.4 ? 1.5 : 1.5 + Math.sin(Math.min(1, (t - 0.4) / 0.42) * Math.PI) * 1.9), (t, q, x) => (t > 0.5 && t < 0.86 && Math.abs(x - 2.2) < 1.5 ? (wrapT(t * 22, 1) < 0.4 ? T.turq : T.lapis) : met(T.goldHi)), { flat: 0.8 });
    f.tube([[-2.2, -15, 18], [-2.4, -19, 20.6], [-2.2, -19, 25.4], [-2.2, -22.6, 27]], [2.2, 1.2], (t) => met(wrapT(t * 5, 1) < 0.3 ? T.goldLo : T.goldMid));
    f.tube([[-2.2, -22, 27], [-2.2, -24.6, 26], [-2.2, -25, 23.6]], [1, 0.3], T.lapisLo);
    // The tail of the cloth, bound behind.
    f.tube([[0, 15, 14], [0, 18, 6], [0, 18, -6], [0, 17, -14]], [4.4, 2.8], (t, q, x, y, z) => (Math.abs(z - 3) < 1.4 ? met(T.goldHi) : wrapT(z, 3.2) < 1.5 ? T.lapis : met(T.gold)));
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 27, [-26, 20], [-28, 44]);
    trunk(f, 0, 38, prof([0, 16.9], [11, 16.7], [24, 17.8], [34, 17.5], [38, 13.6]), prof([0, 14.9], [9, 14.9], [12, 13.4], [24, 16], [31, 15.6], [38, 11.6]), prof([0, 14.9], [12, 14], [26, 15], [38, 11.6]), (p) => {
      const ax = Math.abs(p.u), z = p.z;
      if (z < 8.4) return band(z - 4.2, 4.2) || (wrapT(p.u + 2, 4) < 0.6 ? met(T.goldLo) : wrapT(Math.floor((p.u + 2) / 4), 2) ? T.lapis : T.carn);
      if (!p.front && ankh(p.u, z - 20, 11) && p.d < 1.4) return shineOf(0.3);
      return scale(p.u, z);
    }, { core: T.goldLo });
    // The broad collar, lying out over the shoulders.
    trunk(f, 25, 40.4, (z) => lerp(18.8, 11, ((z - 25) / 15.4) ** 1.7), (z) => lerp(17.6, 10.6, ((z - 25) / 15.4) ** 1.7), (z) => lerp(17, 10.6, ((z - 25) / 15.4) ** 1.7), (p) => {
      const drop = 26.4 + (p.front ? Math.abs(p.x) * 0.24 : 3), r = p.z - drop;
      if (r < 0) return null;
      if (r < 2) return Math.abs(wrapT(p.u, 2.8) - 1.4) < 0.5 + r * 0.44 ? (r < 0.8 ? T.carn : T.lapisHi) : null;
      return collar(40 - p.z, p.u + 60);
    }, { inner: 2.6, pow: 2.3 });
    // The winged sun across the breast.
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) feather(f, k * 3, 21.4 - i * 1.5, k * (1.28 + i * 0.24), 15 - i * 2.4, 2, { y: -16.4 - (i & 1) * 0.5, h: 0.8, bend: -k * 1.8, bars: 2 });
    sunDisc(f, 0, 21, 5, { h: 1.8, y: -17, rays: 8 });
    for (const k of [-1, 1]) cobra(f, k * 4.6, -17, 15.4, 5, 0.62, k);
    // The kilt: white pleats edged with gold, and the apron of beads in front.
    trunk(f, -23, 1.4, (z) => 17.4 - z * 0.16, (z) => 15.4 - z * 0.16, (z) => 15.4 - z * 0.14, (p) => {
      const foot = -19.4 + Math.abs(p.u) * (p.front ? 0.12 : -0.02);
      if (p.z < foot) return null;
      return p.z < foot + 1 ? met(T.goldHi) : p.z < foot + 2.4 ? T.lapis : p.z < foot + 3 ? met(T.goldHi) : pleats(p.ang);
    }, { inner: 1.7 });
    f.fill(-8, -26, -27, 8, -14, 2, (x, y, z) => {
      const ax = Math.abs(x), w = 3.6 - z * 0.15, s = -16.6 + z * 0.16;
      if (ax > w || y < s - 0.7 || y > s + 0.8 || z < -25 + ax * 0.1) return null;
      if (ax > w - 0.8 || z < -24) return met(T.goldHi);
      if (z < -21.6) return wrapT(x, 2) < 0.6 ? met(T.goldLo) : T.carn;
      return collar(-z, x + 30, 2.6);
    });
    for (const k of [-1, 1]) cobra(f, k * 6.6, -21.4, -24, 9, 0.7, -k);
    scarab(f, 0, 4.6, 0.86, { y: -16, thick: 2.4 });
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-15, 27], [-17, 19], [-18, 34]);
    // Three rows of a falcon's wing down the arm.
    [[2, -13.6, 13], [6, -7, 13.8], [10, 0, 14.2]].forEach(([top, foot, r], i) => f.lathe(foot, top, (z) => r - Math.max(0, z - top + 5) * 0.22, (z, ang, q, x) => {
      if (x < -8 || q < 0.82) return null;
      const u = ang * 12 + i * 2, a = Math.abs(wrapT(u, 4.6) - 2.3), e = z - foot - (a / 2.3) ** 2 * 3.4;
      return e < 0 ? null : e < 0.9 ? met(T.goldHi) : a < 0.4 ? met(T.goldHi) : e < 3 ? T.turq : i === 1 ? T.lapisHi : T.lapis;
    }, { cx: 1, cy: 1 }));
    f.lathe(8, 14, prof([8, 13], [14, 8]), (z, ang) => collar(14 - z, ang * 11 + 40, 2), { cx: 1, cy: 1 });
    // The falcon over it, looking outward.
    const g = sideways(f);
    g.orb(1, 9, 17, 7, 8, 7, (dx, dy, dz) => {
      const ax = Math.abs(dx);
      if (dy < 0.24) { const e = Math.hypot((ax - 0.52) * 1.5, (dz - 0.12) * 1.5); if (e < 0.24) return T.black; if (e < 0.4) return T.carn; if (e < 0.5) return met(T.goldLo); }
      if (dy > 0) { const e = Math.hypot(ax - 0.62, (dz - 0.16) * 1.1); if (e < 0.2) return T.black; if (e < 0.32) return shineOf(0.4); if (e < 0.42) return T.lapisLo; if (ax > 0.4 && ax < 0.62 && dz < -0.06 && dz > -0.7) return T.lapisLo; }
      return dz > 0.5 ? T.lapis : met(dz < -0.5 ? T.gold : T.goldMid);
    });
    g.tube([[1, 14.4, 18.6], [1, 20.4, 18], [1, 23, 13.6], [1, 21.4, 10]], [3.7, 0.6], (t) => (t > 0.5 ? T.black : t > 0.42 ? met(T.goldLo) : met(T.goldHi)));
    g.orb(1, 7, 27.4, 5.2, 1.9, 5.2, (dx, dy, dz) => { const r = Math.hypot(dx, dz); return r < 0.7 ? shineOf(1 - r) : met(r < 0.8 ? T.goldLo : T.goldHi); });
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, [-11, 16], [-12, 16], [-16, 6]);
    f.lathe(-14, 0, prof([-14, 9.2], [-12, 8.8], [-3, 9.6], [0, 10]), (z, ang) => (z < -12.6 || z > -1.4 ? met(T.goldHi) : Math.abs(z + 11) < 1.1 || Math.abs(z + 3) < 1.1 ? T.lapis : wrapT(ang * 2.55, 1) < 0.16 ? met(T.goldLo) : gold(ang * 8, 0, z)), { cy: 1 });
    // A wing folded back along the outside.
    for (let i = 0; i < 3; i++) { const x = 9.4 + i * 0.9; f.tube([[x, 4 - i * 2.6, -11], [x + 1.4, 6 - i * 2.6, -4], [x + 1.8, 9 - i * 2.4, 4]], [1.9, 0.6], (t) => (t > 0.86 ? T.turq : wrapT(t * 6, 1) < 0.4 ? T.lapis : met(T.goldMid)), { flat: 1.3 }); }
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 15, 13, [-17, 5]);
    // Gold fingers, banded in lapis at every joint.
    fingers(f, (t, i, e) => { const j = wrapT(t * 5, 1); return j < 0.2 ? (j > 0.05 && j < 0.15 ? T.lapis : met(T.goldHi)) : e > 0.8 ? met(T.goldLo) : met(T.gold); });
    f.lathe(-7.4, 0.6, prof([-7.4, 7.6], [-4, 8.6], [0.6, 8]), (z, ang, q, x) => (x < 1 ? null : z > -0.6 ? met(T.goldHi) : wrapT(z, 2.6) < 0.5 ? met(T.goldLo) : gold(ang * 8, 3, z)), { cy: 1 });
    scarab(sideways(f), 1, -4, 0.62, { y: 11.2, thick: 2.2 });
    return stand(f);
  }]],
  legs: [['thigh', () => {
    const f = piece(GRAIN.body, [-12, 14], [-13, 8], [-28, 0]);
    f.lathe(-26, -10, 10.4, (z, ang, q, x, y) => (y > 3 || x < -6 ? null : scale(ang * 9 + 40, z, 4.4, 4)), { cx: 1, cy: 0.6 });
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-13, 15], [-18, 12], [-24, 12]);
    f.lathe(-23, -3, prof([-23, 9.8], [-13, 10.6], [-3, 9.8]), (z, ang, q, x, y) => {
      const u = Math.abs(x - 1);
      if (z < -21.4 || z > -4.6) return met(T.goldHi);
      if (y < 0 && u < 1.5) return u < 0.5 ? met(T.goldHi) : T.lapis;
      return wrapT(ang * 1.91 + 0.1, 1) < 0.14 ? met(T.goldLo) : met(wrapT(ang * 1.91 + 0.1, 1) < 0.3 ? T.goldHi : T.gold);
    }, { cx: 1, cy: 0.4 });
    // The sun on the knee, a wing to either side of it.
    f.orb(1, -8.6, 0.6, 7.6, 4.6, 7.6, (dx, dy, dz) => { const r = Math.hypot(dx, dz), a = Math.atan2(dz, dx); return r < 0.46 && dy < 0 ? shineOf(1.02 - r * 1.6) : r < 0.56 ? met(T.goldLo) : wrapT(a * 2.55, 1) < 0.36 ? met(T.goldLo) : met(T.goldHi); }, 2.2);
    for (const k of [-1, 1]) for (let i = 0; i < 2; i++) feather(f, 1 + k * 5, 1.4 + i * 2, k * (1 - i * 0.44), 9, 1.7, { y: -7 + i, h: 0.8, bars: 2 });
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-13, 15], [-25, 13], [-9, 5]);
    // A lion's paw in gold, lapis between the toes.
    f.fill(-9, -15, -8.2, 11, 10.6, 3, (x, y, z) => { const u = x - 1, h = y < -5 ? 1.4 + (y + 5) * 0.36 : 2.4; const q = (Math.abs(u) / 9) ** 4 + (y > 6 ? ((y - 6) / 4.4) ** 2 : 0); if (q > 1 || z > h) return null; return z > h - 1 ? met(T.goldHi) : z < -7 ? T.lapisLo : Math.abs(z + 3.4) < 0.9 ? T.lapis : gold(x, y, z); });
    for (const [dx, y, r] of [[-6, -12.6, 3], [-2, -14.8, 3.4], [2, -14.8, 3.4], [6, -12.6, 3]]) {
      f.orb(1 + dx, y, -4.6, r, 4.6, 3.6, (px, py, pz) => (Math.abs(px) > 0.86 ? T.lapis : met(pz > 0.3 ? T.goldHi : T.goldMid)));
      claw(f, [[1 + dx, y - 3, -4.4], [1 + dx, y - 6, -4], [1 + dx, y - 7.4, -7.6]], 1.4, T.boneLo, T.bone, T.boneHi);
    }
    ring(f, 2.6, 8.8, T.goldHi, { w: 1.2, cx: 1 });
    return stand(f);
  }]],
};

const leather = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, 20, [-32, 20], [-8, 54]);
    dome(f, -5, 14, 28.4, 13.8, 14.6, 14.8, (p) => {
      const ax = Math.abs(p.u), z = p.z, o = Math.hypot(ax / 9.8, (z - 9.4) / 8);
      if (p.front && o < 1) return null;
      if (p.front && o < 1.13) return met(T.goldHi);
      if (z < -2.6) return band(z + 3.8, 1.2) || T.turq;
      // Gold laid in lines back over the skull.
      if (z > 8 && Math.abs(wrapT(p.x + 3, 6) - 3) < 0.44 && !p.front) return met(T.gold);
      return pelt(p.u, z);
    }, { core: T.black, flare: (z) => (z < 6 ? (6 - z) * 0.022 : 0) });
    f.fill(-9.4, -16, 1, 9.4, -2, 17.4, (x, y, z) => (Math.hypot(x / 9.4, (z - 9.4) / 7.7) < 1 ? 0 : null));
    // The jackal's muzzle for a peak, its eyes over the hunter's own.
    f.tube([[0, -8, 22.6], [0, -17, 21.4], [0, -24, 18.6], [0, -29.4, 17]], prof([0, 8], [0.4, 5], [0.86, 2.9], [1, 2.2]), (t, q, x, y, z) => {
      const low = 21.6 - t * 5.4;
      if (t > 0.93) return 0x101016;
      if (Math.abs(z - low + 1.2 + t * 0.6) < 0.5 && t > 0.42) return met(T.goldHi);
      return Math.abs(x) < 0.7 && z > low ? met(T.gold) : tone(0x2a2732, z > low ? 1.12 : 0.9);
    }, { flat: 1 });
    for (const k of [-1, 1]) {
      f.orb(k * 5.4, -14.4, 23.6, 2.6, 2.4, 1.6, (dx, dy, dz) => (Math.hypot(dx, dz) < 0.62 ? shineOf(0.6) : met(T.goldHi)));
      f.tube([[k * 7.4, -13.4, 23.4], [k * 11, -8, 24]], [0.8, 0.5], met(T.goldHi));
      claw(f, [[k * 2.2, -24, 17], [k * 2, -25, 14.4]], 0.8, T.boneLo, T.bone, T.boneHi);
      // Ears: tall, pricked, gold within.
      f.fill(k > 0 ? 3 : -15, -7, 22, k > 0 ? 15 : -3, 7, 52, (x, y, z) => {
        const v = (z - 22) / 28, cx = k * (8.4 + v * 1.6), w = 4.8 * Math.max(0, Math.min(1, v * 5 + 0.7)) * Math.max(0, 1 - v ** 1.9), u = Math.abs(x - cx), d = 3.4 * (1 - v * 0.7), yy = y - v * 1.4;
        if (v > 1 || u > w || Math.abs(yy) > d * (1 - (u / (w + 0.01)) ** 2 * 0.5)) return null;
        if (yy < 0 && u < w - 1.3 && v > 0.1 && v < 0.84) return yy < -d + 2.2 ? null : u < 0.6 ? met(T.goldHi) : wrapT(z, 3) < 0.8 ? T.turqLo : T.turq;
        return u > w - 1 && yy < 0.6 ? met(T.goldHi) : pelt(x, z);
      });
      f.tube([[k * 14.4, -4, 7], [k * 16.4, -5, 3], [k * 15.4, -5, -0.6], [k * 14.4, -3.6, 2], [k * 14.4, -4, 7]], 0.8, met(T.goldHi));
    }
    // Written linen over the mouth and round the throat.
    trunk(f, -5, 4, 11.8, 14.8, 4, (p) => (p.front && p.y < -2 && p.z < 3.4 - Math.abs(p.u) * 0.12 ? bound(p.z, p.u / 9) : null), { core: T.linenLo });
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 27, [-24, 19], [-28, 42]);
    trunk(f, 0, 38, prof([0, 16.9], [11, 16.5], [24, 17.4], [34, 17.2], [38, 13.6]), prof([0, 14.9], [9, 14.9], [12, 13.4], [24, 15], [31, 14.6], [38, 11.4]), prof([0, 14.9], [12, 14], [26, 14.6], [38, 11.4]), (p) => {
      const ax = Math.abs(p.u), z = p.z;
      if (z < 7.8) return band(z - 3.9, 3.9) || (Math.abs(wrapT(p.u, 5) - 2.5) < 0.9 && Math.abs(z - 3.9) < 1 ? met(T.goldHi) : T.black);
      if (p.front && z < 15.5) return bound(z, p.u / 9, 2.6);
      if (z > 15.5 && z < 16.6 && p.front) return met(T.gold);
      if (ax > 14 && ax < 18.6) return wrapT(z + Math.abs(ax - 16.3), 3.4) < 0.8 ? T.linen : 0x1c1a22;
      const s = Math.abs(Math.abs(p.u) - (z - 13) * 0.6);
      if (s < 2.1) return s > 1.6 ? met(T.goldLo) : s < 0.7 && wrapT(z, 3.4) < 1.2 ? met(T.goldHi) : 0x3e2a20;
      if (!p.front && ankh(p.u, z - 24, 8)) return met(T.goldHi);
      return pelt(p.u, z);
    }, { core: T.black });
    // A collar of gold and turquoise.
    trunk(f, 28.6, 40, (z) => lerp(17.6, 11, ((z - 28.6) / 11.4) ** 1.6), (z) => lerp(16, 10.6, ((z - 28.6) / 11.4) ** 1.6), (z) => lerp(16, 10.6, ((z - 28.6) / 11.4) ** 1.6), (p) => {
      const r = 40 - p.z;
      return p.z < 29.4 + Math.abs(p.x) * 0.16 ? null : wrapT(r, 2.8) < 0.8 ? met(T.goldHi) : wrapT(Math.floor(r / 2.8), 2) ? T.turq : wrapT(p.u, 2) < 0.6 ? met(T.goldLo) : T.black;
    }, { inner: 2.6, pow: 2.3 });
    // The buckle: a painted eye. Under it strips of written linen for a kilt, two of black hide among them.
    f.block(0, -15.6, 4.2, 6, 1.6, 4.4, (x, y, z, e) => { const g = eye(Math.abs(x), z, 0, 3.8, 2.9); return e < 0.7 ? met(T.goldHi) : g === 'iris' ? shineOf(0.7) : g === 'white' ? T.white : g === 'line' ? T.lapisLo : T.turqLo; }, 1.4);
    trunk(f, -22, 1, (z) => 17 - z * 0.12, (z) => 15.2 - z * 0.12, (z) => 15.2 - z * 0.12, (p) => {
      const w = 5, k = Math.floor((p.u + w / 2) / w), q = Math.abs(wrapT(p.u + w / 2, w) - w / 2), foot = -14 - (wrapT(k, 3) === 0 ? 6 : wrapT(k, 3) === 1 ? 1 : 3.4) - q * 0.4;
      if (q > w / 2 - 0.4 || p.z < foot) return null;
      if (wrapT(k, 3) === 1) return q > w / 2 - 1.1 || p.z < foot + 1 ? met(T.gold) : pelt(p.u, p.z);
      if (p.z < foot + 1) return T.linenLo;
      return wrapT(k, 3) === 0 && q < 1.5 && sign(wrapT((p.u + w / 2) - 1, w) / 3, wrapT(p.z, 4) / 4, k * 9 + Math.floor(p.z / 4)) ? T.ink : bound(p.z, k * 2, 4);
    }, { inner: 1.4 });
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-15, 22], [-17, 19], [-17, 22]);
    // Hide in three lames, gold along the lip of each, and a jackal's ear of a spike.
    [[1, -12, 12.8], [6, -6, 13.8], [13.4, 0, 14.4]].forEach(([top, foot, r], i) => f.lathe(foot, top, i === 2 ? prof([0, r], [6, r - 0.6], [13.4, 5]) : (z) => r - Math.max(0, z - top + 4) * 0.3, (z, ang, q, x) => {
      const e = z - foot - Math.abs(Math.sin(ang * 2)) * 1.6;
      return x < -9 || e < 0 || (i < 2 && q < 0.8) ? null : e < 1.1 ? met(T.goldHi) : e < 1.7 ? met(T.goldLo) : i === 2 && Math.abs(z - 6.4) < 1.3 ? (wrapT(ang * 12, 3) < 0.9 ? met(T.goldHi) : T.turq) : pelt(ang * 12, z);
    }, { cx: 1, cy: 1 }));
    talon(f, [[8, 1, 10], [13, 1, 13], [13.4, 1, 20]], 2.4);
    for (const y of [-7, 9]) talon(f, [[7, y, 9.6], [11, y * 1.1, 11.4], [11.6, y * 1.14, 16.4]], 1.9);
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, 13, [-10, 13], [-16, 3]);
    f.lathe(-14, 0, prof([-14, 8.8], [-11, 8.8], [-3, 9.5], [0, 9.8]), (z, ang) => (Math.abs(z + 12.6) < 1.1 || Math.abs(z + 1.2) < 1.1 ? met(T.goldHi) : bound(z, ang)), { cy: 1 });
    f.block(9, 1, -7, 1.8, 4, 4.6, (x, y, z, e) => (e < 0.9 ? met(T.goldHi) : ankh(y - 1, z + 7.4, 3.6) ? met(T.goldHi) : T.black), 1.2);
    // A loose end.
    f.tube([[2, 8, -10], [3, 11, -13], [2, 11.6, -15.6]], [1.4, 1], T.linen, { flat: 0.4 });
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 14, [-18, 13], [-17, 3]);
    // Linen bound round the fingers, a gold ring on each.
    fingers(f, (t, i) => (Math.abs(t - 0.34) < 0.05 ? met(T.goldHi) : wrapT(t * 7 + i * 0.5, 1) < 0.2 ? T.linenLo : T.linen));
    f.lathe(-2.6, 0.4, 8.6, (z, ang) => (z > -0.6 ? met(T.goldHi) : T.linen), { cy: 1 });
    for (const x of [-5.4, 0.2, 5.6]) talon(f, [[x, -4.6, -2.6], [x * 1.05, -10.6, -2.8], [x * 1.1, -15, -7.4]], 1.7);
    return stand(f);
  }]],
  legs: [['thigh', () => {
    const f = piece(GRAIN.body, [-12, 15], [-12, 12], [-26, -6]);
    for (const z of [-12, -19]) f.lathe(z - 1.7, z + 1.7, 10.3, (q, ang) => (Math.abs(q - z) > 1.2 ? met(T.goldLo) : wrapT(ang * 1.6, 1) < 0.14 ? met(T.goldHi) : 0x3e2a20), { cx: 1, cy: 0.6 });
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-12, 15], [-18, 12], [-24, 12]);
    f.lathe(-22, -2, prof([-22, 9.4], [-12, 10], [-2, 9.7]), (z, ang) => (Math.abs(z + 20.6) < 1 || Math.abs(z + 12) < 0.8 ? met(T.goldHi) : bound(z, ang)), { cx: 1, cy: 0.4 });
    // A gold cap, pricked like the ears, with a turquoise eye in it.
    f.fill(-8, -17, -8, 10, -2, 11, (x, y, z) => { const u = Math.abs(x - 1), v = (z + 7) / 17, w = 7 * Math.max(0, Math.min(1, v * 3 + 0.35)) * Math.max(0, 1 - v ** 2.6), s = -13.4 + (u / 7.6) ** 2 * 6 + Math.max(0, z - 2) * 0.1; if (u > w || y < s || y > s + 4) return null; const e = eye(u, z, 0, -1, 2.5); return y > s + 1 ? met(T.goldLo) : u > w - 1 ? met(T.goldHi) : e === 'iris' ? shineOf(0.5) : e === 'white' ? T.turqHi : e === 'line' ? T.black : met(T.gold); });
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-12, 14], [-25, 13], [-9, 7]);
    f.lathe(-1, 5, prof([-1, 10.4], [5, 9.8]), (z, ang) => (z > 4 ? met(T.goldHi) : bound(z, ang)), { cx: 1 });
    f.fill(-9, -17, -8.2, 11, 10, 0.4, (x, y, z) => { const u = x - 1, h = y < -5 ? 0.4 + (y + 5) * 0.36 : 0.4; const q = (Math.abs(u) / 8.7) ** 3.4 + (y < -11 ? ((y + 11) / 5.8) ** 2 : y > 5 ? ((y - 5) / 4.6) ** 2 : 0); if (q > 1 || z > h) return null; return z < -7.2 ? T.cedarLo : Math.abs(z + 6.4) < 0.4 ? met(T.gold) : Math.abs(y + 7) < 1.3 ? (Math.abs(Math.abs(y + 7) - 1) < 0.4 ? met(T.goldLo) : T.turq) : pelt(x, y); });
    for (const dx of [-5, 0, 5]) talon(f, [[1 + dx, -13.4 - (dx ? 0 : 2), -4.4], [1 + dx * 1.1, -19 - (dx ? 0 : 1.6), -3.6], [1 + dx * 1.1, -21.6 - (dx ? 0 : 1.6), -7.4]], 1.7);
    return stand(f);
  }]],
};

const cloth = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, 21, [-23, 24], [-16, 68]);
    // The veil, open round the face and falling behind.
    dome(f, -13, 13, 25, 13.8, 14.4, 15.2, (p) => {
      const z = p.z;
      if (p.front && (Math.abs(p.x) < 9.4 || z < 0)) return null;
      if (p.y < -7 && z < 14) return null;
      if (z < -11.6) return met(T.goldHi);
      if (z < -9.8) return T.lapis;
      return pleats(p.ang, 26);
    }, { inner: 1.8, flare: (z) => (z < 12 ? (12 - z) * 0.012 : 0) });
    // The tall white crown, swelling to a knob at the top.
    f.lathe(15, 56, prof([15, 14.2], [20, 13.8], [30, 11.4], [40, 7], [46, 4.6], [49, 5.4], [53, 5.2], [56, 1]), (z, ang) => (z > 45.6 && z < 46.8 ? met(T.goldHi) : wrapT(ang * 1.91, 1) < 0.06 ? SHADE : WHITE), { flat: 1.06, cy: 0.6 });
    trunk(f, 13.4, 19.4, 14.8, 16, 15.8, (p) => band(p.z - 16.4, 3) || (Math.abs(p.z - 16.4) > 1.9 ? T.lapis : Math.abs(p.z - 16.4) > 1.4 ? met(T.goldLo) : inlay(p.u + 60, 3)), { pow: 2.1, core: T.goldLo });
    // Two plumes stand before it with the sun between their feet; a cobra rears from the band.
    for (const k of [-1, 1]) feather(f, k * 4.4, 23, k * 0.1, 42, 4.6, { y: -14.4, h: 0.9, bend: k * 1.6, bars: 3 });
    sunDisc(f, 0, 28.6, 6.4, { h: 2, y: -16.2, rays: 10 });
    for (const k of [-1, 1]) f.tube([[k * 2.6, -16, 20], [k * 8.4, -16, 24], [k * 9, -16, 32], [k * 7.4, -16, 36]], [1.7, 0.5], (t) => met(wrapT(t * 8, 1) < 0.24 ? T.goldLo : T.goldHi));
    f.tube([[0, -15, 15.6], [0, -19.4, 16.6], [0, -17.8, 20], [0, -19.2, 23], [0, -22, 23.8]], (t) => (t < 0.4 ? 1.2 : 1.2 + Math.sin(Math.min(1, (t - 0.4) / 0.42) * Math.PI) * 1.5), (t, q, x) => (t > 0.5 && t < 0.86 && Math.abs(x) < 1.1 ? T.turq : met(T.goldHi)));
    for (const k of [-1, 1]) f.tube([[k * 13.6, -5, 9], [k * 14.4, -6, 2], [k * 14, -6, -6]], [1, 1.3], (t) => (wrapT(t * 5, 1) < 0.4 ? met(T.goldHi) : t > 0.8 ? T.carn : T.lapis));
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 31, [-27, 26], [-40, 42]);
    trunk(f, 0, 38, prof([0, 16.8], [11, 16.4], [24, 17.2], [34, 17], [38, 13.4]), prof([0, 14.8], [9, 14.4], [12, 13.2], [24, 14.4], [38, 11.2]), prof([0, 14.8], [12, 14], [38, 11.2]), (p) => {
      const z = p.z;
      if (z < 8) return band(z - 4, 4) || inlay(p.u + 60, 3.4);
      return pleats(p.ang);
    }, { core: SHADE });
    // The wide collar: lapis and gold to the points of the shoulders, dropping in a bib on the breast.
    trunk(f, 21, 40.6, (z) => lerp(21.4, 11, ((z - 21) / 19.6) ** 1.9), (z) => lerp(18.6, 10.6, ((z - 21) / 19.6) ** 1.9), (z) => lerp(18.6, 10.6, ((z - 21) / 19.6) ** 1.9), (p) => {
      const foot = 22 + Math.min(6, Math.abs(p.x) * 0.36) + (p.front ? 0 : 2), r = p.z - foot;
      if (r < 0) return null;
      if (r < 2.2) return Math.abs(wrapT(p.u, 3) - 1.5) < 0.5 + r * 0.44 ? (r < 0.9 ? met(T.goldHi) : T.turq) : null;
      return collar(40 - p.z, p.u + 60, 2.6);
    }, { inner: 2.6, pow: 2.3 });
    // The robe, pleated to the hem, bordered in blue.
    trunk(f, -39, 1, (z) => 17 - z * 0.22, (z) => 15 - z * 0.2, (z) => 15 - z * 0.22, (p) => {
      if (Math.abs(p.u) < 4.6 && p.front) return null;
      const z = p.z;
      return z < -38 ? met(T.goldHi) : z < -34.6 ? (wrapT(p.ang * 7 + 40, 1) < 0.2 ? met(T.goldHi) : T.lapis) : z < -33.8 ? met(T.goldHi) : pleats(p.ang);
    }, { inner: 1.7, pow: 2.3 });
    // The riddle itself, written down the front between two threads of gold; a sash either side with tassels.
    f.fill(-6, -26, -37, 6, -12, 2, (x, y, z) => {
      const ax = Math.abs(x), s = -15.6 + z * 0.2;
      if (ax > 5 || y < s - 0.8 || y > s + 0.9) return null;
      if (ax > 4.2 || z < -36) return met(T.goldHi);
      return ax < 3.2 && sign((x + 3.2) / 6.4, wrapT(z, 6.2) / 6.2, Math.floor(z / 6.2)) ? T.lapis : WHITE;
    });
    for (const k of [-1, 1]) {
      f.tube([[k * 6, -16, 3], [k * 8.4, -18.4, -6], [k * 8, -21, -17], [k * 9, -22, -23]], [2.2, 1.9], (t) => (wrapT(t * 9, 1) < 0.14 ? T.lapisLo : T.lapis), { flat: 0.45 });
      f.tube([[k * 9, -22, -22.6], [k * 9.4, -22.8, -30]], [1.4, 2.4], (t) => (t < 0.24 ? met(T.goldLo) : wrapT(t * 1.4 + k, 0.3) < 0.1 ? met(T.goldLo) : met(T.goldHi)));
    }
    scarab(f, 0, 5, 0.95, { y: -16, thick: 2.6 });
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-15, 20], [-17, 19], [-14, 18]);
    f.lathe(-10, 13, prof([-10, 14.6], [2, 14.2], [8, 12.4], [11.4, 9], [13, 3]), (z, ang, q, x) => (x < -9 ? null : z < -9 ? met(T.goldHi) : z < -6.4 ? T.lapis : z < -5.6 ? met(T.goldHi) : pleats(ang, 26)), { cx: 1, cy: 1 });
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, 18, [-16, 21], [-24, 3]);
    // Wide sleeves, longer behind; a band of gold at the elbow.
    f.lathe(-23, 1, prof([-23, 15.4], [-12, 11.8], [1, 8.8]), (z, ang, q) => {
      const foot = -17 - Math.max(0, Math.sin(ang)) * 5, e = z - foot;
      if (e < 0 || (q < 0.85 && z < -9)) return null;
      return z > -1.6 ? met(T.goldHi) : e < 0.9 ? met(T.goldHi) : e < 3 ? T.lapis : e < 3.8 ? met(T.goldHi) : pleats(ang, 20);
    }, { cy: 1.4 });
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 14, [-16, 13], [-17, 3]);
    // A robe's hand is wrapped, and wears its stones: carnelian and turquoise by turns.
    fingers(f, (t, i, e) => (Math.abs(t - 0.34) < 0.07 ? (e < 0.5 ? (i & 1 ? T.turq : T.carn) : met(T.goldHi)) : wrapT(t * 7 + i * 0.5, 1) < 0.2 ? T.linenLo : T.linen), 2.15);
    f.lathe(-2.4, 0.6, 8.4, (z, ang) => (Math.abs(z + 0.9) > 0.8 ? met(T.goldHi) : inlay(ang * 8 + 40, 2.4)), { cy: 1 });
    talon(f, [[4.6, -5, -4.4], [5, -10, -4.6], [5, -13.4, -8]], 1.5);
    return stand(f);
  }]],
  legs: [['knee', () => {
    const f = piece(GRAIN.body, [-14, 16], [-15, 15], [-25, 6]);
    f.lathe(-22, 4, (z) => 10.4 + (4 - z) * 0.08, (z, ang) => (z < -21 ? met(T.goldHi) : z < -19 ? T.turq : z < -18.2 ? met(T.goldHi) : pleats(ang, 22)), { cx: 1, cy: 0.4 });
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-12, 14], [-22, 13], [-9, 5]);
    f.fill(-9, -19, -8.2, 11, 10, 0.4, (x, y, z) => { const u = x - 1, h = y < -4 ? 0.4 + (y + 4) * 0.4 : 0.4; const q = (Math.abs(u) / 8.6) ** 3 + (y < -10 ? ((y + 10) / 8) ** 2 : y > 5 ? ((y - 5) / 4.4) ** 2 : 0); if (q > 1 || z > h) return null; return z < -6.6 ? met(z < -7.4 ? T.goldLo : T.goldHi) : Math.abs(u) < 1 || Math.abs(y + 1) < 1.2 ? met(T.goldHi) : tone(WHITE, 0.96); });
    f.orb(1, -9.6, -1.6, 4.2, 3.4, 3, (dx, dy, dz) => { const r = Math.hypot(dx, dy); return r < 0.56 ? shineOf(1 - r * 1.3) : r < 0.68 ? met(T.goldLo) : met(T.goldHi); });
    f.tube([[1, -16, -5], [1, -20.4, -4], [1, -20.6, 0]], [2, 0.6], met(T.goldHi));
    return stand(f);
  }]],
};

/** Pieces by set and slot: [joint, sculpt] pairs. */
export const TOMB_REGALIA = { sphinxset: plate, sphinxleather: leather, sphinxcloth: cloth };

/* ------------------------------ the body beneath ------------------------------ */

const mod = (n, m) => ((n % m) + m) % m;
const goldUnder = (x, y) => (mod(y, 5) === 0 ? T.goldLo : mod(y, 5) === 4 ? T.goldHi : T.gold);
const peltUnder = () => 0x2a2732;
const wrapUnder = (x, y) => (mod(y, 3) === 0 ? T.linenLo : T.linen);
const linenUnder = (x) => (mod(x, 3) === 0 ? SHADE : WHITE);

export const tombArmor = (K) => ({
  sphinxset: () => underlay(K, { helm: goldUnder, body: goldUnder }),
  sphinxleather: () => underlay(K, { helm: peltUnder, body: peltUnder, legs: wrapUnder, boots: wrapUnder, open: true }),
  sphinxcloth: () => underlay(K, { helm: linenUnder, body: linenUnder, open: true }),
});
const belt = (c) => (x, y, z, b) => (b ? T.goldHi : c);
export const TOMB_COVER = {
  sphinxset: { skin: goldUnder, belt: belt(T.lapis) },
  sphinxleather: { skin: peltUnder, belt: belt(T.black) },
  sphinxcloth: { skin: linenUnder, belt: belt(T.lapis) },
};

