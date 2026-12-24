import { forge, lit, met, tone, ease, lerp, prof, smooth, wraps, ring, chain } from '../../forgeKit.js';
import { GRAIN, piece, trunk, dome, fingers, stand } from '../../regalia.js';
import { C, beads, black, noise, step, weep, wrapT } from '../castleKit.js';
import { necklace } from '../trinkets.js';

/**
 * What Abbess Marrowen of Castle Sangrave wears and leaves (src/data/sangraveGear.js): the vestments of the Long Night,
 * the censer on its staff, the nail she gives communion with and the string she counts on. Black over crimson over
 * linen, and the linen is red as far as it has been dipped. Nines everywhere: nails, drops, knots and beads.
 */
const TAU = Math.PI * 2;

/** Crimson cloth in soft folds: `u` across it, `t` 0 at the top to 1 at the hem. */
const crimson = (u, t = 0.3, folds = 0.8, k = 1) => {
  const f = Math.sin(u * folds + Math.sin(t * 5) * 0.8);
  return tone(f > 0.5 ? 0x9e1a2d : f < -0.72 ? 0x6c1020 : C.velvet, step((1.08 - t * 0.24) * k));
};
/** Starched linen, in broad folds. */
const linen = (u, t = 0, folds = 0.7) => {
  const f = Math.sin(u * folds + Math.sin(t * 4) * 0.6);
  return tone(f > 0.62 ? C.linenHi : f < -0.7 ? C.linenLo : C.linen, step(1 - t * 0.12));
};
const HABIT = (u, t = 0.3, k = 1) => black(u, t, 1.04 * k, 0.8);
/** Linen that has been dipped: `d` units above the tide line. */
const dipped = (d, u) => (d < -2.6 ? (Math.sin(u * 0.8) < -0.6 ? 0x5a0c18 : 0x861424) : d < 0 ? 0xa82436 : d < 1.1 ? 0xc86a70 : d < 2 ? 0xe0b0aa : linen(u, 0.2));
/** A white drop, worked in thread: inside one `r` wide about its round end. */
const drop = (x, z, r = 1.9, h = 4.8) => (z < 0 ? Math.hypot(x, z) < r : z < h && Math.abs(x) < r * (1 - z / h) ** 0.8);
/** A line of silver thorn worked along a hem: `a` along it in thorns, `e` up from the hem. */
const thornwork = (a, e) => {
  if (e < 2.4 || e > 7.4) return null;
  if (e < 3.4) return met(C.silverMid);
  const v = Math.abs(wrapT(a, 1) - 0.5 - (e - 3.4) * 0.03) * 8.4;
  return v < 1.9 * (1 - (e - 3.4) / 4.4) + 0.1 ? met(e < 5 ? C.silver : C.silverHi) : null;
};
/** Silver thread. */
const THREAD = met(C.silverMid);
const redBead = (dx, dy, dz) => (dx < -0.2 && dz > 0.3 ? 0xff8a7a : dz > -0.3 ? 0xc01428 : C.bloodDeep);

/**
 * A nail, square, its point at `at`, standing `long` along `dir` and `w` half as thick as it is under the head. `turn`
 * is the way its faces look, about the upright.
 */
export function nail(f, at, dir, long, w, turn = 0, { head = 2.1, twist = 0 } = {}) {
  const l = Math.hypot(...dir), d = dir.map((v) => v / l);
  let a = Math.abs(d[2]) > 0.5 ? [Math.cos(turn), Math.sin(turn), 0] : [0, 0, 1];
  const k = a[0] * d[0] + a[1] * d[1] + a[2] * d[2];
  a = a.map((v, i) => v - d[i] * k);
  const al = Math.hypot(...a);
  a = a.map((v) => v / al);
  const b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]];
  const end = at.map((v, i) => v + d[i] * (long + w * 1.2)), m = w * head + 1;
  f.fill(...at.map((v, i) => Math.min(v, end[i]) - m), ...at.map((v, i) => Math.max(v, end[i]) + m), (x, y, z) => {
    const q = [x - at[0], y - at[1], z - at[2]];
    const t = q[0] * d[0] + q[1] * d[1] + q[2] * d[2];
    if (t < -0.3 || t > long + w * 1.1) return null;
    let u = q[0] * a[0] + q[1] * a[1] + q[2] * a[2], v = q[0] * b[0] + q[1] * b[1] + q[2] * b[2];
    if (twist) { const s = twist(t / long), c = Math.cos(s), n = Math.sin(s); [u, v] = [u * c + v * n, v * c - u * n]; }
    u = Math.abs(u); v = Math.abs(v);
    if (t > long) {
      const h = w * head - Math.max(0, t - long - w * 0.45) * 1.7;
      return Math.max(u, v) > h ? null : met(t > long + w * 0.45 ? C.silverHi : C.silverMid);
    }
    const h = lerp(0.4, w, (Math.max(0, t) / long) ** 0.75);
    if (Math.max(u, v) > h) return null;
    return met(Math.min(u, v) > h - 0.7 && h > 0.9 ? C.silverHi : t < long * 0.24 ? C.silverMid : C.silver);
  });
}

const vestments = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, 25, [-25, 26], [-14, 50]);
    // The veil: black, edged in crimson, back off the brow and down to the shoulders.
    const veil = (x, z) => Math.hypot(x / 11.8, (z - 1) / (z < 1 ? 44 : 18.4));
    dome(f, -13, 14, 31, 15.6, 15.4, 17.4, (p) => {
      const o = p.front ? veil(p.x, p.z) : 9, e = p.z + 13 - Math.abs(Math.sin(p.ang * 7)) * 1.2;
      if (e < 0) return null;
      return o < 1.06 ? THREAD : o < 1.16 ? C.velvet : e < 1 ? THREAD : e < 2 ? C.velvet : HABIT(p.ang * 15, 0.15 + Math.max(0, 14 - p.z) * 0.02);
    }, { core: C.clothLo, crown: 1.9, flare: (z) => (z < 8 ? (8 - z) * 0.022 : 0) });
    f.fill(-13, -25, -13, 13, -2, 20, (x, y, z) => (veil(x, z) < 1 ? 0 : null));
    // The wimple in it: linen close about the face, gathered under the chin, down over the throat.
    const face = (x, z) => Math.hypot(x / 8.7, (z - 9.4) / (z < 9.4 ? 11.4 : 8.6));
    dome(f, -11, 13, 28.6, 13.4, 14.8, 14.4, (p) => {
      if (!p.front || veil(p.x, p.z) > 1.02) return null;
      const o = face(p.x, p.z);
      if (o < 1) return null;
      if (o < 1.13) return C.linenHi;
      if (o < 1.22) return C.linenLo;
      if (p.z < 3) { const g = wrapT(p.z - (p.x / 9) ** 2 * 4.4, 3.5); return g < 0.8 ? C.linenLo : g > 2.5 ? C.linenHi : C.linen; }
      return C.linen;
    }, { core: C.linenLo, crown: 1.9, flare: (z) => (z < 3 ? (3 - z) * 0.02 : 0) });
    f.fill(-10, -19, -10, 10, -2, 19, (x, y, z) => (face(x, z) < 0.98 ? 0 : null));
    // The circlet, and nine nails in it on their points, a bead of red under each.
    trunk(f, 18, 21.6, (z) => 17.2 - (z - 18) * 0.2, (z) => 17 - (z - 18) * 0.2, (z) => 18.8 - (z - 18) * 0.2, (p) => (Math.abs(p.z - 19.8) > 1.1 ? met(C.silverHi) : wrapT(p.ang * 1.432 + 0.5, 1) < 0.1 ? met(C.silverLo) : met(C.silver)), { pow: 2.1, inner: 2.6 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU, [s, c] = [Math.sin(a), Math.cos(a)], r = c > 0 ? 17 : 18.6;
      const foot = [s * 17, -c * r, 21.6];
      nail(f, foot, [0, 0, 1], i === 0 ? 23 : i === 1 || i === 8 ? 19 : 16.4, i === 0 ? 1.9 : 1.6);
      f.orb(...foot, 2, 2, 1.9, redBead);
    }
    // The one in front has run a little.
    weep(f, [[0, -17.4, 19.6], [0.2, -16.6, 17.6], [0, -15.6, 16]], 0.75, 1.1);
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 30, [-30, 30], [-40, 44]);
    const front = prof([0, 14.8], [8, 14], [22, 15.8], [30, 15.6], [38, 11.4]);
    // The habit: black, drawn in at the waist by a crimson band.
    trunk(f, 0, 38, prof([0, 16.8], [8, 15.8], [24, 17.3], [34, 17], [38, 13.4]), front, prof([0, 14.8], [9, 14], [26, 15], [38, 11.4]), (p) => {
      if (p.z < 5.8) return p.z < 0.9 || p.z > 5 ? THREAD : crimson(p.z * 1.6 + p.u * 0.16, 0.2, 1.4);
      return HABIT(p.u, 0.1 + (38 - p.z) * 0.008);
    }, { core: C.clothLo });
    // Its skirts as far as the hip, turned back in front to show what is under them.
    trunk(f, -18, 1, (z) => 17.3 - z * 0.31, (z) => 15.2 - z * 0.27, (z) => 15.2 - z * 0.31, (p) => {
      const lip = p.front ? Math.abs(p.u) - 6.6 + p.z * 0.24 : 9, e = p.z + 17.4 - Math.abs(Math.sin(p.ang * 8)) * 0.9;
      if (lip < 0 || e < 0) return null;
      if (p.d > 0.9 && lip > 1) return C.clothLo;
      return lip < 1 || e < 1 ? THREAD : lip < 2.2 || e < 2.4 ? C.velvetMid : HABIT(p.ang * 16, 0.2 - p.z * 0.02);
    }, { inner: 1.7, pow: 2.3 });
    // The scapular: red, front and back, from the collar to below the knee, and nine white drops down it.
    const hang = (z) => (z > 0 ? front(z) + 0.9 : 15.7 - z * 0.27);
    const DROPS = [[0, 9.6], [0, -4.4], [-3.1, -10.2], [3.1, -10.2], [0, -16.6], [-3.1, -22.6], [3.1, -22.6], [0, -29], [0, 17.4]];
    for (const s of [-1, 1]) f.fill(-8, s < 0 ? -28 : 12, -37, 8, s < 0 ? -11 : 29, 23.4, (x, y, z) => {
      const ax = Math.abs(x), w = 6.6 + Math.max(0, -z) * 0.03, at = s < 0 ? hang(z) : z > 0 ? prof([0, 15.7], [9, 15.2], [26, 15.9], [38, 12.4])(z) : 15.7 - z * 0.31;
      if (ax > w || Math.abs(Math.abs(y) - at) > 0.95) return null;
      const e = z + 36;
      // A fringe of silver at the foot of it.
      if (e < 2.6) return wrapT(x, 1.7) < 0.9 ? met(C.silver) : null;
      if (ax > w - 0.95 || e < 3.5) return THREAD;
      if (s < 0) for (const [dx, dz] of DROPS) if (drop(x - dx, z - dz)) return C.linenHi;
      // And down her back a nail as long as she is.
      if (s > 0 && z < 20 && z > -24) { const n = z > 17.6 ? 3 : lerp(0.35, 1.5, (z + 24) / 42); if (ax < n) return met(ax < 0.5 ? C.silverHi : C.silverMid); }
      return tone(ax > 4 ? C.velvet : ax < 1.4 ? C.velvetMid : 0x9c1a2c, z > 3 ? 1 : 0.94);
    });
    // The collar: bone-coloured, stiff with starch, in pleats, edged in silver.
    trunk(f, 18, 40.6, prof([20, 21.6], [30, 19.4], [36, 17.8], [40.6, 11]), prof([20, 19.2], [30, 17.6], [36, 15], [40.6, 10.8]), prof([20, 18.6], [30, 16.8], [36, 14.6], [40.6, 10.8]), (p) => {
      const e = p.z - 21.4 + (p.front ? Math.max(0, 3 - Math.abs(p.u) * 0.28) : 0);
      if (e < 0) return null;
      if (p.d > 0.95) return C.boneLo;
      if (e < 1) return THREAD;
      if (e < 1.9) return C.boneLo;
      const v = wrapT(p.ang * 4.457, 1);
      return v < 0.17 ? C.boneLo : v > 0.62 ? C.boneHi : C.bone;
    }, { inner: 1.8, pow: 2.5 });
    // Bone beads looped to the waist, every ninth one red.
    const bone = { every: 4.4, nth: 9, big: redBead, cord: C.clothLo };
    beads(f, [[-13.8, -16.2, 22], [-12.8, -18, 13], [-8.6, -18.4, 5], [0, -18.6, 1.4], [8.6, -18.4, 5], [12.8, -18, 13], [13.8, -16.2, 22]], 1.95, C.bone, bone);
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-15, 21], [-18, 20], [-20, 16]);
    // The cap of the sleeve, falling open over the arm.
    f.lathe(-17, 13, prof([-17, 15.6], [2, 14.2], [8, 12.4], [11.4, 9], [13, 3]), (z, a, q, x) => {
      const e = z + 14 - Math.abs(Math.sin(a * 5)) * 1.4;
      if (e < 0 || x < -9 || (q < 0.86 && z < -5)) return null;
      return e < 1 ? THREAD : e < 2.4 || q < 0.92 && z < -5 ? C.velvetMid : HABIT(a * 13, 0.55 - (z + 9) * 0.02);
    }, { cx: 1, cy: 1 });
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, 21, [-19, 24], [-31, 3]);
    // Linen beneath, red as far up as she has put her arm in.
    f.lathe(-14.8, -0.6, prof([-14.8, 8.9], [-11, 8.4], [-0.6, 9]), (z, a) => dipped(z + 3 - Math.sin(a * 3) * 0.7 - Math.sin(a * 7 + 1) * 0.4, a * 9), { cy: 1 });
    // The bell of the sleeve over it: black, crimson inside, longest where it hangs.
    f.lathe(-30, 1, prof([-30, 18], [-18, 14], [-8, 11.4], [1, 9.8]), (z, a, q) => {
      const foot = -16.4 - Math.max(0, Math.sin(a)) ** 1.5 * 11.4, e = z - foot;
      if (e < 0 || (q < 0.86 && z < -7)) return null;
      if (q < 0.93 && z < -7) return C.velvet;
      return e < 1 ? THREAD : e < 2.4 ? C.velvetMid : HABIT(a * 13, Math.min(1, 0.2 - z * 0.03));
    }, { cy: 1.4 });
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 15, [-10, 13], [-17, 3]);
    // Gloves of linen that were white once. A ring, and a silver chain from it to the wrist.
    fingers(f, (t, i, e) => {
      if (i === 2 && Math.abs(t - 0.36) < 0.06) return met(C.silverHi);
      return t > 0.72 ? 0x4e0a16 : e > 0.8 ? 0x5e0e1a : t > 0.3 && t < 0.4 ? 0x96202e : 0x7e1524;
    }, 2.15);
    f.lathe(-1.8, 1, 8.9, (z) => met(Math.abs(z + 0.4) > 0.8 ? C.silverHi : C.silver), { cy: 1 });
    chain(f, [[11.4, 3.4, -8.4], [12.2, 2.6, -5], [10.6, 1.4, -0.6]], C.silverHi, 1.1);
    f.orb(11.6, 3.4, -8.6, 1.3, 1.6, 1.6, redBead);
    return stand(f);
  }]],
  legs: [['chest', () => {
    const f = piece(1, 31, [-30, 31], [-46, 8]);
    // The skirts: heavy, black, split over the red ones, thorn worked round the hem in silver.
    trunk(f, -42, 2, (z) => 16.8 - z * 0.29, (z) => 14.6 - z * 0.24, (z) => 14.9 - z * 0.3, (p) => {
      const lip = p.front ? Math.abs(p.u) - 5 + p.z * 0.17 : 9, e = p.z + 41.4;
      if (lip < 0 || e < 0) return null;
      if (p.d > 0.9 && lip > 1) return C.clothLo;
      if (lip < 1 || e < 1) return THREAD;
      if (lip < 2) return C.velvetMid;
      return thornwork(p.ang * 2.228, e) ?? HABIT(p.ang * 15, Math.min(1, -p.z / 42));
    }, { inner: 1.7, pow: 2.3 });
    // The girdle: a cord, and nine knots in the end of it.
    trunk(f, 0.4, 4, 18, 16, 16, (p) => (Math.abs(p.z - 2.2) > 1.2 || wrapT(p.ang * 5.093, 1) < 0.24 ? C.boneLo : C.bone), { inner: 1.5, pow: 2.4 });
    const cord = (at) => { const z = lerp(1, -35, at); return [-9.4 - Math.sin(at * 3) * 0.8, -(14.4 - z * 0.24) * 0.95 - 1.5, z]; };
    f.tube(Array.from({ length: 13 }, (_, i) => cord(i / 12)), 1.15, C.boneLo);
    f.orb(-9.2, -17.4, 2, 2.6, 2, 2.2, (dx, dy, dz) => (Math.abs(dx + dz) < 0.22 ? C.boneLo : C.boneHi));
    for (let i = 1; i <= 9; i++) f.orb(...cord(i / 10.4), 2.1, 2, 1.75, (dx, dy, dz) => (dz > 0.24 ? C.boneHi : dz < -0.5 ? C.boneLo : C.bone));
    const tail = cord(0.98);
    f.lathe(tail[2] - 6, tail[2] + 1, (z) => lerp(2.4, 1.1, (z - tail[2] + 6) / 7), (z) => (z > tail[2] ? C.boneLo : C.bone), { cx: tail[0], cy: tail[1] });
    // The book, chained: what is written in it is nobody's business but the house's.
    const [bx, by, bz] = [11, -19.4, -14];
    f.block(bx, by, bz, 4.1, 2.1, 5.4, (x, y, z) => {
      const dx = Math.abs(x - bx), dz = Math.abs(z - bz), dy = Math.abs(y - by);
      if (dy < 1.2 && (x > bx + 3 || dz > 4.6)) return x > bx + 3.5 || dz > 5.1 ? C.linenLo : C.linen;
      if (dx + dz > 7.6) return met(C.silverHi);
      if (y < by - 1.4 && drop(x - bx, z - bz + 1, 1.3, 3.2)) return C.blood;
      if (x < bx - 3.2) return dz < 3.6 && wrapT(z, 2.4) < 0.7 ? THREAD : C.oxLo;
      return dx > 3.4 || dz > 4.7 ? C.ox : C.clothLo;
    }, 0.6);
    f.block(bx + 3.6, by, bz, 0.9, 2.6, 1.1, met(C.silverHi), 0.2);
    chain(f, [[8.6, -17, 1.4], [9.4, -18.6, -4], [bx - 0.6, by, bz + 5.2]], C.silverHi, 1.1);
    return stand(f);
  }], ['thigh', () => {
    const f = piece(GRAIN.body, [-14, 17], [-15, 16], [-31, 3]);
    f.lathe(-30, 1, prof([-30, 11.4], [0, 10.6]), (z, a) => (Math.sin(a) < -0.3 ? crimson(a * 12, 0.2 - z * 0.012, 0.92) : HABIT(a * 12, 0.3)), { cx: 1, cy: 0.6 });
    return stand(f);
  }], ['knee', () => {
    const f = piece(1, [-17, 19], [-18, 18], [-24, 9]);
    f.lathe(-22, 7, prof([-22, 14.6], [0, 12], [7, 11.4]), (z, a, q) => {
      if (q < 0.86 && z < -2) return null;
      const e = z + 21.4;
      return e < 0 ? null : q < 0.92 && z < -2 ? 0x5e0e1e : e < 1 || e > 2.6 && e < 3.4 ? THREAD : crimson(a * 13, 0.45 - z * 0.018, 0.92);
    }, { cx: 1, cy: 0.4 });
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-12, 14], [-23, 14], [-9, 6]);
    // Plain, black, worn; the toe tipped in silver. The soles are red.
    f.fill(-9, -21, -8.2, 11, 10, 3, (x, y, z) => {
      const u = x - 1, w = y > -8 ? 8.4 : 8.4 * Math.sqrt(Math.max(0, 1 - ((-8 - y) / 12.4) ** 2)), h = y < -5 ? 1 + (y + 5) * 0.34 : 2;
      if (Math.abs(u) > w || z > h || (y > 5 && ((y - 5) / 5) ** 2 + (u / 8.6) ** 2 > 1)) return null;
      if (z < -6.3) return y > -1.6 && y < 3 ? null : z < -7.4 ? C.velvet : C.blood;
      if (y < -16.4) return met(y > -17.4 ? C.silverHi : C.silver);
      if (z < -5.4) return C.clothHi;
      if (z > h - 0.9 && y > -7 && Math.abs(u) > 4.4) return C.clothHi;
      return tone(C.cloth, step(0.98 + noise(x, y, z, 4, 6) * 0.14));
    });
    return stand(f);
  }]],
};

/* ------------------------------ what she carries ------------------------------ */

/** Where the censer hangs from, in the staff's own units, and how large it is. */
export const HOOK = [21, 0, 107];
export const BALL = 8.6;

/** The staff itself: black wood, a crook of silver at the head of it made like a back, with its ribs. */
export function crosier(f) {
  f.lathe(-32, 84, (z) => 1.95 + (z < -28 ? (z + 28) * 0.3 : 0), (z, a) => (z < -26 ? met(z < -30 ? C.silverMid : C.silverHi) : (Math.sin(a * 2 + z * 0.05) > 0.8 ? C.clothHi : C.cloth)));
  f.lathe(-7, 30, 2.5, wraps.wind(C.ox, C.oxLo, 3.4, 0.24));
  for (const z of [-8, 31, 56]) { ring(f, z, 2.5, C.silverHi, { w: 1 }); ring(f, z + (z < 0 ? -2 : 2), 2.2, C.silver, { w: 0.8 }); }
  // Nine red beads where the silver begins.
  f.lathe(74, 87, prof([74, 2.6], [78, 3.4], [87, 2.6]), (z, a) => met(Math.abs(z - 80) < 0.5 || z < 75 || z > 86 ? C.silverHi : wrapT(a * 1.43, 1) < 0.24 ? C.silverLo : C.silver));
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; f.orb(Math.cos(a) * 3.3, Math.sin(a) * 3.3, 77, 1, 1, 1.1, redBead); }
  const way = smooth([[0, 0, 84], [-3, 0, 96], [-2.4, 0, 109], [4, 0, 120.4], [14, 0, 124.6], [23, 0, 120], [25, 0, 112.4], [HOOK[0], 0, HOOK[2] + 1]], 9), n = way.length - 1;
  f.tube(way, (t) => lerp(2.2, 1.2, t), met(C.silver), { curve: false });
  const mid = [11, 107];
  let gone = 0, k = 0;
  for (let i = 1; i < n; i++) {
    gone += Math.hypot(way[i][0] - way[i - 1][0], way[i][2] - way[i - 1][2]);
    if (gone < 5.4) continue;
    gone = 0;
    const t = i / n, [x, , z] = way[i], size = lerp(1.1, 0.66, t);
    // Out from the middle of the crook: the way the spines stand, and away from the way the ribs close.
    const o = Math.hypot(x - mid[0], z - mid[1]) || 1, [ox, oz] = [(x - mid[0]) / o, (z - mid[1]) / o];
    f.orb(x, 0, z, 2.9 * size, 2.7 * size, 2.9 * size, met(C.silverMid));
    f.tube([[x, 0, z], [x + ox * 4 * size, 0, z + oz * 4 * size], [x + ox * 6.6 * size + 0.6, 0, z + oz * 6.6 * size - 1.6]], [1.3 * size, 0.3], met(C.silverHi));
    if (k++ < 1 || t > 0.86) continue;
    const reach = lerp(1.15, 0.7, Math.abs(t - 0.4) * 1.6);
    for (const s of [-1, 1]) f.tube([[x, 0, z], [x - ox * 1.6, s * 5.4 * reach, z - oz * 1.6], [x - ox * 6 * reach, s * 7 * reach, z - oz * 6 * reach], [x - ox * 10 * reach, s * 4.4 * reach, z - oz * 10 * reach]], [1.25, 0.6], (q) => met(q > 0.8 ? C.silverHi : C.silverMid));
  }
  // The eye of the hook.
  f.tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU; return [HOOK[0] + Math.sin(a) * 1.9, 0, HOOK[2] - 1.4 + Math.cos(a) * 1.9]; }), 0.8, met(C.silverHi), { curve: false });
}

/** The censer: a pierced silver ball about (x, y, z), red light in it, on three chains that meet `up` above. */
export function thurible(f, x, y, z, r, up = r + 13) {
  f.fill(x - r, y - r, z - r, x + r, y + r, z + r, (px, py, pz) => {
    const dx = px - x, dy = py - y, dz = pz - z, d = Math.hypot(dx, dy, dz) / r;
    if (d > 1) return null;
    if (d < 0.78) return lit(d < 0.42 ? 0xffb090 : d < 0.62 ? 0xff4a3c : 0xc01424);
    const v = dz / r / d;
    if (Math.abs(v) < 0.1) return met(Math.abs(v) < 0.045 ? C.silverLo : C.silverHi);
    // Windows, pointed, as in the chapel: six above the seam; below it round holes.
    const a = wrapT(Math.atan2(dy, dx) * 0.955, 1) - 0.5, h = (v - 0.18) / 0.62;
    if (v > 0) {
      if (h > 0 && h < 1 && Math.abs(a) < 0.27 * (h < 0.45 ? 1 : 1 - ((h - 0.45) / 0.55) ** 2)) return Math.abs(a) < 0.035 ? met(C.silverMid) : null;
      return met(h > -0.1 && h < 1.1 && Math.abs(a) < 0.36 ? C.silverHi : v > 0.86 ? C.silverHi : C.silver);
    }
    const b = Math.hypot(a * 2.1, (v + 0.42) * 2.2), c = Math.hypot((Math.abs(a) - 0.5) * 2.1, (v + 0.66) * 2.2);
    if (b < 0.4 || c < 0.24) return null;
    return met(b < 0.55 ? C.silverHi : v < -0.86 ? C.silverMid : C.silver);
  });
  // A spire on the lid, a foot, three lugs, and the chains.
  f.lathe(z + r * 0.9, z + r * 1.62, prof([z + r * 0.9, r * 0.36], [z + r * 1.05, r * 0.24], [z + r * 1.62, 0.5]), met(C.silverHi), { cx: x, cy: y });
  f.lathe(z - r * 1.3, z - r * 0.9, prof([z - r * 1.3, r * 0.5], [z - r * 1.1, r * 0.22], [z - r * 0.9, r * 0.36]), (q) => met(q < z - r * 1.2 ? C.silverHi : C.silverMid), { cx: x, cy: y });
  const eye = [x, y, z + up];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5, at = [x + Math.cos(a) * r * 1.04, y + Math.sin(a) * r * 1.04, z];
    f.orb(...at, 1.3, 1.3, 1.5, met(C.silverHi));
    f.tube([at, [lerp(at[0], x, 0.42) + Math.cos(a) * 0.9, lerp(at[1], y, 0.42) + Math.sin(a) * 0.9, z + up * 0.5], eye], 0.72, (t) => met(wrapT(t * up * 0.42, 1) < 0.34 ? C.silverLo : C.silverHi));
  }
  f.orb(...eye, 1.7, 1.7, 1.1, met(C.silverHi));
}

/** Red smoke out of (x, y, z): it pours, sways as it goes down, thins, and rolls up at its ends. */
export function smoke(f, x, y, z, k = 1) {
  const at = (px, py, pz) => [x + px * k, y + py * k, z + pz * k];
  /** A scroll: from (px, pz) away to the side `s`, down and round and in on itself. */
  const scroll = (px, pz, s, w, turns = 1.15) => Array.from({ length: 15 }, (_, i) => { const q = (i / 14) * TAU * turns, g = w * (1 - (i / 14) * 0.66); return at(px + s * (w - Math.cos(q) * g), 0, pz - Math.sin(q) * g); });
  const haze = (t0, t1) => (t, q) => { const u = lerp(t0, t1, t); return u < 0.14 ? lit(0xc8323e) : tone(u < 0.36 ? 0xa03440 : u < 0.6 ? 0x7e2a36 : u < 0.82 ? 0x5e222c : 0x431c24, q < 0.55 ? 1.14 : 1); };
  const way = [[0, 0, 1], [1.6, 0.4, -4], [-1.8, -0.4, -10], [1.6, 0.2, -16.4], [-0.8, 0, -22], [0.6, 0, -26]];
  f.tube(way.map((p) => at(...p)), (t) => k * prof([0, 2.6], [0.16, 3.3], [0.44, 2.5], [0.74, 1.5], [1, 0.8])(t), haze(0, 0.86));
  f.tube(scroll(0.6, -26, 1, 2.6), (t) => k * lerp(0.95, 0.5, t), haze(0.8, 1), { curve: false });
  f.tube(scroll(2.4, -5, 1, 3), (t) => k * lerp(1.7, 0.55, t), haze(0.24, 0.72), { curve: false });
  f.tube(scroll(-2.8, -11, -1, 2.7), (t) => k * lerp(1.5, 0.5, t), haze(0.4, 0.86), { curve: false });
}

const weapons = {
  // The Red Censer.
  marrowstaff() {
    const f = forge({ K: 1.7, x: [-14, 36], y: 16, z: [-33, 134] });
    crosier(f);
    const [x, , top] = HOOK, z = top - 3 - BALL - 12;
    thurible(f, x, 0, z, BALL, BALL + 11);
    // What comes out of it falls, and curls as it goes.
    smoke(f, x, 0, z - BALL * 1.1);
    return f.done({ whole: true });
  },

  // Communion Nail: a square spike, turned once about, and a flat head to it.
  marrowdagger() {
    const f = forge({ K: 3, x: 9, y: 9, z: [-20, 57] });
    f.fill(-6, -6, 6, 6, 6, 55, (x, y, z) => {
      const t = (z - 6) / 49;
      if (t > 1) return null;
      const a = ease(0.12, 0.62, t) * Math.PI, w = 3.2 * (1 - t) ** 0.9 + 0.3;
      const u = Math.abs(x * Math.cos(a) + y * Math.sin(a)), v = Math.abs(y * Math.cos(a) - x * Math.sin(a));
      if (Math.max(u, v) > w) return null;
      const e = Math.min(u, v);
      return met(e > w * 0.76 ? 0xf4f6ff : e < w * 0.24 && w > 1.1 ? C.silverLo : u > v ? C.silverMid : C.silver);
    });
    // The collar, square too, and a bead of red at each corner of it.
    f.block(0, 0, 7, 4.8, 4.8, 1.4, (x, y, z, e) => met(e < 0.7 ? C.silverHi : C.silverDim), 0.3);
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.orb(a * 4.4, b * 4.4, 7, 1.2, 1.2, 1.2, redBead);
    // Nine beads wound round the grip.
    f.lathe(-13.6, 6, 2.3, wraps.wind(C.cloth, C.clothLo, 2.4, 0.24));
    const at = (t) => { const a = t * TAU * 2.5; return [Math.cos(a) * 2.8, Math.sin(a) * 2.8, lerp(-11.4, 4, t)]; };
    f.tube(Array.from({ length: 31 }, (_, i) => at(i / 30)), 0.55, met(C.silverHi), { curve: false });
    for (let i = 0; i < 9; i++) f.orb(...at(i / 8), 1.55, 1.55, 1.55, redBead);
    // The head: flat, and struck.
    f.fill(-6, -6, -18, 6, 6, -13, (x, y, z) => {
      const h = z < -16.4 ? 5.4 - (-16.4 - z) * 1.3 : 5.4 - Math.max(0, z + 15) * 1.5;
      const m = Math.max(Math.abs(x), Math.abs(y));
      return m > h ? null : met(m > h - 0.7 ? C.silverHi : z < -16.6 && noise(x, y, 0, 2, 7) > 0.6 ? C.silverDim : C.silverMid);
    });
    return f.done({ whole: true });
  },
};

/** The Ninth Bead: bone, bone, bone, and the one that is warm; a nail hung under it. */
const marrowneck = (worn) => necklace(worn, (f) => {
  // Four and four, larger toward the middle.
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) {
    const x = k * (5.4 + i * 4.6), r = 2.9 - i * 0.28, y = 13.4 + i * i * 0.42 + i * 0.6;
    f.orb(x, y, 0.4, r, r, r, (dx, dy) => (Math.abs(dx) > 0.82 ? C.boneLo : dy > 0.24 ? C.boneHi : dy < -0.5 ? C.boneLo : C.bone));
    f.orb(x - k * 0.6, y - 0.4, 2.6, 0.7, 0.7, 0.8, C.boneLo);
  }
  f.tube([[-20, 17.4, 0], [-10, 13.6, 0], [0, 12, 0], [10, 13.6, 0], [20, 17.4, 0]], 0.8, C.clothLo);
  // The ninth.
  f.orb(0, 11, 0.6, 4.8, 4.8, 4.8, (dx, dy, dz) => { const q = Math.hypot(dx + 0.36, dy - 0.4, dz - 0.7); return q < 0.34 ? 0xffd8d0 : Math.hypot(dx, dy + 0.3) < 0.44 && dz > 0.3 ? lit(0xff4038) : dy < -0.4 ? lit(0xb01020) : 0x7a0c1a; });
  for (const y of [15.6, 6.6]) f.orb(0, y, 0.6, 2.4, 0.9, 2.4, met(C.silverHi));
  // The nail, through a loop, its point down.
  const head = 3.4;
  f.fill(-5, -27, -4, 5, head + 1.6, 5, (x, y, z) => {
    const v = z - 0.6, m = Math.max(Math.abs(x), Math.abs(v));
    if (y > head - 1.6) return m > 4 - Math.max(0, y - head) * 1.2 ? null : met(m > 3.2 ? C.silverHi : C.silverMid);
    const w = lerp(0.35, 2, Math.max(0, (y + 26) / (head + 24)) ** 0.8);
    if (y < -26 || m > w) return null;
    const e = Math.min(Math.abs(x), Math.abs(v));
    return met(e > w * 0.7 ? C.silverHi : e < w * 0.24 && w > 1 ? C.silverLo : C.silver);
  });
}, { top: 17, r: 0.8, link: () => C.clothLo, beads: 28, bead: (f, p, k) => (worn || Math.abs(k - 14.5) < 11.4 ? f.orb(...p, 1.9, 1.9, 1.9, (dx, dy) => (dy > 0.24 ? C.boneHi : dy < -0.5 ? C.boneLo : C.bone)) : null), low: 30 });

const wool = (x, y) => (y % 7 === 0 ? C.clothLo : C.cloth);
export const marrow = {
  regalia: { marrowset: vestments },
  under: { marrowset: { helm: () => C.linen, body: wool, arm: (x, y) => (y < 7 ? 0x7e1524 : y < 8 ? 0xa84050 : y % 5 === 0 ? C.linenLo : C.linen), legs: (x, y) => (y % 6 === 0 ? 0x5e0e1e : C.velvet), boots: wool, open: true } },
  cover: { marrowset: { skin: wool, belt: (x, y, z, b) => (b ? C.silverMid : C.velvet) } },
  weapons,
  necks: { marrowneck },
  trails: { marrowdagger: { b: [0, 0, 0.16], t: [0, 0, 0.81], col: C.silverHi, hot: 0xffffff } },
};
