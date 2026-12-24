import { forge, lit, met, tone, prof, poly, smooth, groove, wraps, ring } from '../../forgeKit.js';
import { GRAIN, piece, trunk, fingers, stand } from '../../regalia.js';
import { C, rivet, step, wet, wrapT } from '../castleKit.js';
import { finger } from '../trinkets.js';

/**
 * What Mordrake, headsman of Castle Sangrave, wears and leaves (src/data/sangraveGear.js): the Headsman's Plate, the
 * sword called the Last Word, the maul that was the block, and the ring he was paid with. Black iron beaten into broad
 * plain shapes with a ground edge to every one, black leather gone brown where it is worn, and old brass keys.
 */

/** The leather of the apron, and the brass of the keys. */
const H = { lo: 0x1f1618, base: 0x36272a, mid: 0x4c3835, hi: 0x765746 };
const KEY = { lo: 0x70502a, mid: 0xb48c48, hi: 0xf0cc80 };
/** The shirt under it all. */
const SHIRT = { lo: 0x5d5250, base: 0x857872, hi: 0xa89a90 };
/** A colour in the middle of a stroke is seen; a speck is not. */
const plate = (k = 1) => met(tone(C.ironMid, step(k, 0.07)));
const dark = met(C.ironLo), lip = met(C.ironHi), ground = met(C.edge);

/** Stiff leather: `u` across it, `t` 0 at the top to 1 at the hem; long soft folds, paler where it bends. */
const hide = (u, t = 0.4, k = 1, folds = 0.62) => {
  const f = Math.sin(u * folds + Math.sin(t * 4 + 0.7) * 0.7);
  return tone(f > 0.62 ? H.mid : f < -0.66 ? H.lo : H.base, step((1.1 - t * 0.16) * k));
};
const shirt = (u, t = 0.3) => { const f = Math.sin(u * 1.1 + Math.sin(t * 6) * 0.6); return f > 0.5 ? SHIRT.hi : f < -0.55 ? SHIRT.lo : SHIRT.base; };

/** Somebody's count, scratched in fives: four strokes and one across them. */
const tally = (x, z, every = 14.2, high = 8.4, gap = 2.5) => {
  const row = Math.floor(z / high), v = wrapT(z, high), u = wrapT(x + (row & 1) * 5, every);
  if (v > high - 2.2 || u > gap * 4) return false;
  return Math.abs(v - 0.8 - u * 0.44) < 0.5 || wrapT(u, gap) < 0.84;
};

/**
 * A heavy chain along `pts`: a link lying flat to what it hangs on, then one on edge, by turns. `out` is the way it
 * stands off (a direction, or one worked out from the point).
 */
export function links(f, pts, r, { out = [0, -1, 0], mid = C.ironMid, hi = C.ironHi, lo = C.ironLo, every = 2.05 } = {}) {
  const Q = smooth(pts, 16);
  let acc = r * every, n = 0;
  for (let i = 1; i < Q.length; i++) {
    const [a, b] = [Q[i - 1], Q[i]], d = b.map((v, k) => v - a[k]), l = Math.hypot(...d) || 1;
    acc += l;
    if (acc < r * every) continue;
    acc = 0;
    const flat = n++ & 1, t = d.map((v) => v / l), o = typeof out === 'function' ? out(b) : out;
    const s = [t[1] * o[2] - t[2] * o[1], t[2] * o[0] - t[0] * o[2], t[0] * o[1] - t[1] * o[0]];
    const m = r * 1.9;
    f.fill(b[0] - m, b[1] - m, b[2] - m, b[0] + m, b[1] + m, b[2] + m, (x, y, z) => {
      const q = [x - b[0], y - b[1], z - b[2]];
      const u = q[0] * t[0] + q[1] * t[1] + q[2] * t[2], v = q[0] * s[0] + q[1] * s[1] + q[2] * s[2], w = q[0] * o[0] + q[1] * o[1] + q[2] * o[2];
      if (!flat) return Math.abs(u) < r * 1.25 && Math.abs(v) < r * 0.4 && Math.abs(w) < r * 0.62 ? met(w > 0 ? hi : mid) : null;
      const e = Math.hypot(Math.max(0, Math.abs(u) - r * 0.62), v);
      return e > r * 0.36 && e < r * 1.06 && Math.abs(w) < r * 0.42 ? met(e > r * 0.86 ? mid : hi) : e <= r * 0.36 && Math.abs(w) < r * 0.2 ? met(lo) : null;
    });
  }
}

/** An old key, hanging by its bow from (x, z) at depth y, `s` long; its wards stand to `side`. */
function key(f, x, y, z, s, { side = 1, thick = 1 } = {}) {
  const r = s * 0.19, w = Math.max(0.85, s * 0.068), c = z - r - w;
  const K = (v) => met(v > 0.3 ? KEY.hi : v > -0.5 ? KEY.mid : KEY.lo);
  f.fill(x - r - w, y - thick, c - r - w, x + r + w, y + thick, z, (px, py, pz) => { const d = Math.hypot(px - x, pz - c); return Math.abs(d - r) < w ? K((pz - c) / r) : null; });
  f.fill(x - w, y - thick, z - s, x + w, y + thick, c - r, (px, py, pz) => K((px - x) / w));
  for (const [at, long] of [[0.7, 0.26], [0.95, 0.32]]) f.fill(Math.min(x, x + side * s * long), y - thick * 0.8, z - s * at - 0.8, Math.max(x, x + side * s * long), y + thick * 0.8, z - s * at + 0.8, () => met(KEY.mid));
}

/** Broad iron round a limb: bright at the lip, dark where the next laps over it. */
const lame = (z, z0, z1, k = 1) => (z < z0 + 1.1 ? ground : z < z0 + 2 ? lip : z > z1 - 1.6 ? dark : plate(k));

const suit = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-21, 21], [-25, 27], [-13, 46]);
    // The cowl, in iron: straight to the brow, then drawn back to a dull point behind; its folds are beaten in.
    const R = prof([-9, 1.3], [-4, 1.1], [1, 1], [16, 1], [24, 0.87], [31, 0.62], [37, 0.36], [41, 0.2], [43, 0.1]);
    const aft = prof([14, 0], [23, 1.4], [31, 7.6], [37, 14], [43, 20.5]);
    f.fill(-19, -20, -9, 19, 26, 43, (x, y, z) => {
      const k = R(z), Y = y - aft(z), w = 13.8 * k, b = (Y < 0 ? 14.4 : 14.8) * k;
      const q = ((Math.abs(x) / w) ** 2.2 + (Math.abs(Y) / b) ** 2.2) ** (1 / 2.2);
      if (q > 1) return null;
      const d = (1 - q) * w;
      if (d > 2.4 && z > -7) return C.ironLo;
      const a = Math.atan2(x, -Y);
      const hem = -8.6 + Math.abs(Math.sin(a * 3)) * 2.6;
      if (z < hem) return null;
      if (z < hem + 1.2) return ground;
      if (z < hem + 2.1) return dark;
      const fold = wrapT(a * 1.4324 + 0.5, 1);
      return fold < 0.07 ? dark : fold > 0.92 && z < 34 ? lip : plate(fold > 0.6 ? 1.02 : fold > 0.3 ? 0.92 : 0.8);
    });
    // The face of it: one plate, keeled, that comes down to a point on the breast, and one slit from side to side.
    const face = poly([[-11.4, 20.4], [0, 23], [11.4, 20.4], [13.4, 11], [11.8, 1], [6.4, -4.4], [0, -8.4], [-6.4, -4.4], [-11.8, 1], [-13.4, 11]]);
    const keel = prof([-9, 5.4], [-4, 3.4], [6, 2.2], [11, 2.8], [20, 1.2], [23, 0.4]);
    const slit = (ax) => 11.2 + ax * 0.13;
    f.fill(-13.6, -24, -13, 13.6, 0, 23.4, (x, y, z) => {
      const e = -face(x, z);
      if (e <= 0) return null;
      const ax = Math.abs(x), lean = Math.max(0, z - 14) ** 1.5 * 0.13;
      const front = 15.2 * Math.sqrt(Math.max(0, 1 - (ax / 15) ** 2.4)) + Math.max(0, 1 - ax / 12) * keel(z) - lean + Math.max(0, -z) * 0.24;
      const s = Math.abs(z - slit(ax)), brow = s < 2.6 && ax < 11.4;
      const d = y + front + (brow ? 1 : 0);
      if (d < 0) return null;
      if (d > 3.4) return undefined;
      if (s < 1.15 && ax < 9.8) return d < 2 ? 0 : lit(ax < 3.4 ? 0xff9a86 : ax < 7 ? 0xff3a34 : C.blood);
      if (brow) return s < 1.9 && ax < 10.6 ? ground : s > 2.1 ? dark : lip;
      if (e < 1.1) return ground;
      if (e < 2) return dark;
      if (ax < 1.5) return ax > 0.9 ? dark : lip;
      return plate(z > 14 ? 1.1 : 1.02 - ax * 0.012);
    });
    // Rivets down the seam, and along the edge of the plate.
    for (const [z, y] of [[18.4, -15], [6.2, -18.6], [1.8, -18.8], [-2.6, -19.8]]) rivet(f, 0, y, z, 1.25, C.edge, C.ironHi);
    for (const k of [-1, 1]) for (const [x, y, z] of [[10.4, -10.4, 4.4], [9, -10.2, 17]]) rivet(f, k * x, y, z, 1, C.edge, C.ironHi);
    // The ring at the point, that it was hung up by.
    f.fill(-1.2, 17, 33, 1.2, 27, 43, (x, y, z) => (Math.abs(Math.hypot(y - 22, z - 38.4) - 3) < 1 ? met(y > 22 ? C.ironHi : C.ironMid) : null));
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 27, [-29, 23], [-15, 45]);
    const A = prof([0, 18], [10, 17.6], [24, 19], [33, 18.4], [38, 14]), F = prof([0, 16], [10, 17], [22, 17.6], [32, 16.4], [38, 12]), B = prof([0, 15.6], [9, 14.6], [27, 16.4], [38, 12]);
    // The apron, and a belt over it as broad as a hand.
    trunk(f, 0, 38, A, F, B, (p) => {
      const z = p.z;
      if (z < 9) return z < 1.2 || z > 7.8 ? lip : z < 2 || z > 7 ? dark : wrapT(p.u + 2.8, 5.6) < 1.7 && Math.abs(z - 4.5) < 1 ? ground : tone(H.mid, 0.94);
      if (!p.front) {
        // Two straps cross behind, where he cannot reach the buckles.
        const s = Math.min(Math.abs(p.x - (z - 23) * 0.78), Math.abs(p.x + (z - 23) * 0.78));
        if (s < 2.4) return s > 1.6 ? H.lo : tone(H.hi, 0.9);
      }
      return hide(p.u, (38 - z) / 42, 1.02);
    }, { core: H.lo });
    // What hangs of it below the belt, front and back.
    trunk(f, -11, 1.4, (z) => 18 - z * 0.2, (z) => 16 - z * 0.2, (z) => 15.6 - z * 0.24, (p) => (p.z < -9.8 ? ground : p.z < -8.8 ? dark : hide(p.u, 0.6 - p.z * 0.02)), { inner: 1.9 });
    // The collar: leather, buckled up to the jaw.
    f.lathe(33, 42, prof([33, 14], [37, 11.8], [42, 11]), (z, a, q) => (q < 0.72 ? null : z > 40.8 ? lip : Math.abs(z - 37) < 1.5 ? tone(H.hi, 0.9) : H.base));
    // The slab: one plate over the breast, thick as a door.
    const out = poly([[-12.4, 36.6], [12.4, 36.6], [16.4, 31], [15.4, 17], [0, 11.2], [-15.4, 17], [-16.4, 31]]);
    trunk(f, 10, 37, (z) => A(z) + 1.8, (z) => F(z) + 3.4, 1, (p) => {
      if (!p.front) return null;
      const d = -out(p.x, p.z);
      if (d <= 0) return null;
      if (p.d > 1.4) return C.ironLo;
      return d < 1.3 ? ground : d < 2.3 ? dark : tally(p.x + 16.2, p.z - 13.6) ? met(0xb4b0c0) : plate(0.92 + (p.z - 11) * 0.007);
    }, { inner: 4.6 });
    for (const k of [-1, 1]) for (const [x, y, z] of [[12.2, -17.4, 32.4], [12.4, -18, 19.4]]) rivet(f, k * x, y, z, 1.5, C.edge, C.ironHi);
    // The chains cross on it, through one ring, with a key at every end.
    for (const k of [-1, 1]) {
      links(f, [[k * 11, 3, 40.6], [k * 11.6, -8.6, 40], [k * 9.8, -17.4, 35.6], [k * 4, -21.6, 28.4]], 1.9);
      links(f, [[k * 4, -22, 21], [k * 8.6, -21, 15.6], [k * 13, -18.6, 9.6]], 1.9);
      key(f, k * 13.4, -19.4, 8.8, 17, { side: k });
    }
    f.fill(-6.4, -24.4, 18.4, 6.4, -20, 31.2, (x, y, z) => { const d = Math.hypot(x, z - 24.8); return Math.abs(d - 4.7) < 1.35 && Math.abs(y + 22.2) < 1.5 ? met(z > 26 ? C.edge : d > 5 ? C.ironMid : C.ironHi) : null; });
    // It is all shut with a padlock, and he has lost the key of that one.
    f.fill(-5, -21, 5, 5, -15, 12.6, (x, y, z) => { const d = Math.hypot(x, z - 7.4); return z > 7 && Math.abs(d - 3.4) < 1.05 && Math.abs(y + 18.2) < 1.2 ? lip : null; });
    f.block(0, -18, 2.8, 5.4, 2.8, 5, (x, y, z, e) => {
      const hole = Math.hypot(x, z - 4) < 1.4 || (Math.abs(x) < 0.7 && z < 4 && z > 0.2);
      return y < -19.4 && hole ? (y < -20 ? 0 : wet(0.7)) : e < 0.9 ? ground : e < 1.8 ? dark : met(KEY.mid);
    }, 1);
    return stand(f);
  }], ['back', () => {
    const f = piece(GRAIN.body, 20, [6, 25], [4, 44]);
    // The other two ends of the chains, over his shoulders and down, and the keys on those.
    for (const k of [-1, 1]) {
      links(f, [[k * 11, 8, 40], [k * 10.6, 15.6, 36.4], [k * 9, 18.6, 30], [k * 8.6, 19, 25.6]], 1.9, { out: [0, 1, 0] });
      key(f, k * 8.6, 19.6, 24.4, 17, { side: -k });
    }
    f.fill(-5, 15.6, 18, 5, 19, 28, (x, y, z) => { const d = Math.hypot(x, z - 23); return Math.abs(d - 3.4) < 1.2 && y < 18.4 ? lip : null; });
    return stand(f);
  }]],
  // The great pauldron is strapped to the breast on the side the axe swings from; under it both arms have the same.
  arms: [['chest', () => {
    const f = piece(GRAIN.body, [6, 54], [-25, 26], [12, 74]);
    const cx = 21.6, cy = 0.8;
    for (const [z0, z1, r0, r1, k] of [[15, 27, 17.6, 16.6, 0.86], [23.4, 35, 19.2, 18, 0.94], [32, 43, 20.8, 19.8, 1.02]]) {
      f.lathe(z0, z1, prof([z0, r0], [z1, r1]), (z, a, q, x) => {
        // Each is cut away under the arm, and dips to a point outside it.
        const foot = z0 + (1 - Math.max(0, Math.cos(a))) * 4;
        if (x < cx - 6 || z < foot || q < 0.84) return null;
        return lame(z, foot, z1, k);
      }, { cx, cy });
      for (const a of [-1.15, -0.6, 0, 0.6, 1.15]) rivet(f, cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, z0 + (1 - Math.cos(a)) * 4 + 4.4, 1.35, C.edge, C.ironHi);
    }
    // The cap, cut off square by the neck, with a rolled edge there.
    f.orb(cx, cy, 40, 20.6, 21.4, 16.4, (dx, dy, dz, x, y, z) => {
      if (z < 40 || x < 14.6) return null;
      if (Math.hypot(dx, dy, dz) < 0.8) return x < 17 ? C.ironLo : null;
      if (x < 16.4) return ground;
      if (x < 17.4) return dark;
      const a = Math.atan2(dy, dx), v = wrapT(a * 1.592 + 0.5, 1);
      return z < 41.4 ? ground : v < 0.06 ? dark : v > 0.93 ? lip : plate(0.96 + dz * 0.2);
    }, 2.3);
    // An axe's edge stands along the top of it, ground, and not sharp: it is only there to be seen.
    f.fill(12, -4, 44, 54, 6, 74, (x, y, z) => {
      const a = Math.atan2(x - 24, z - 37), r = Math.hypot(x - 24, z - 37), q = (a - 0.36) / 0.62;
      const top = 30.4 + 3 * q * q, t = (r - 14) / (top - 14);
      if (r > top || t < 0 || Math.abs(q) > 0.62 + 0.38 * t ** 1.5) return null;
      const h = 0.5 + 2.5 * Math.min(1, (top - r) / 7.4);
      if (Math.abs(y - cy) > h) return null;
      const d = top - r;
      return d < 2.4 ? ground : d < 3.4 ? dark : Math.abs(q) > 0.55 + 0.38 * t ** 1.5 ? lip : plate(1.06);
    });
    // Two bolts hold it, through a strap.
    for (const s of [-1, 1]) {
      f.fill(22, cy - 5, 48, 34, cy + 5, 59, (x, y, z) => { const r = Math.hypot(x - 24, z - 37), a = Math.atan2(x - 24, z - 37); return Math.abs(a - 0.36) < 0.13 && r > 14 && r < 21.4 && (y - cy) * s > 0 && Math.abs(y - cy) < 4.2 ? (r > 20.4 ? ground : lip) : null; });
      rivet(f, 30.6, cy + s * 4.4, 54.4, 1.5, C.edge, C.ironHi);
    }
    return stand(f);
  }], ['shoulder', () => {
    const f = piece(GRAIN.body, [-15, 20], [-17, 19], [-23, 20]);
    // The shirt, rolled above the elbow; then leather in three laps, studded, and a strap to hold it.
    f.lathe(-22, -7, prof([-22, 10.6], [-20.4, 12.2], [-18, 11.4], [-12, 12.2], [-7, 12]), (z, a, q, x) => (x < -9.4 || q < 0.7 ? null : z < -19 ? shirt(a * 11, 0.9) : shirt(a * 11, z * 0.03)), { cx: 1, cy: 1 });
    for (const [z0, z1, r0, r1] of [[-14, -3, 14.4, 13.4], [-7, 4, 15.2, 14.2], [0, 9, 15.6, 14.8]]) {
      f.lathe(z0, z1, prof([z0, r0], [z1, r1]), (z, a, q, x) => {
        if (x < -8 || q < 0.82) return null;
        return z < z0 + 1.2 ? tone(H.hi, 1.05) : z < z0 + 2 ? H.lo : tone(H.mid, 0.92 + (z0 + 14) * 0.008);
      }, { cx: 1, cy: 1 });
      for (let i = 0; i < 5; i++) { const a = -1.6 + i * 0.8; rivet(f, 1 + Math.cos(a) * r0, 1 + Math.sin(a) * r0, z0 + 4, 1.3, C.edge, C.ironHi); }
    }
    f.orb(1.2, 1, 7.6, 15.4, 14.6, 8.8, (dx, dy, dz, x, y, z) => (z < 7.6 || x < -10 ? null : Math.abs(y - 1) < 2.6 ? (Math.abs(y - 1) > 1.8 ? H.lo : tone(H.hi, 0.96)) : tone(H.mid, 0.98 + dz * 0.12)), 2.4);
    f.block(16.4, 1, 3.4, 1.6, 3.4, 3.4, (x, y, z, e) => (e < 1 ? lip : tone(H.hi, 0.8)), 0.8);
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, 15, [-13, 16], [-17, 7]);
    // A cuff as thick as a boot, three iron bands round it, a row of studs between.
    f.lathe(-15.4, 4, prof([-15.4, 12], [-13, 10.8], [-6, 10.2], [1, 10.8], [4, 9.6]), (z, a, q) => (q < 0.72 ? null : z > 2.8 ? tone(H.hi, 0.95) : z < -14.2 ? H.lo : hide(a * 11, 0.3, 1, 1.1)), { cy: 1 });
    for (const [z, r] of [[-12.6, 11.2], [-5.6, 10.8], [0.6, 11.4]]) f.lathe(z - 1.5, z + 1.5, r, (q, a, k) => (k < 0.8 ? null : Math.abs(q - z) > 0.9 ? lip : plate(0.9)), { cy: 1 });
    for (const z of [-9.1, -2.5]) for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + (z > -5 ? 0.35 : 0); rivet(f, Math.cos(a) * 10.4, 1 + Math.sin(a) * 10.4, z, 1.35, C.edge, C.ironHi); }
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 14, [-10, 13], [-17, 3]);
    // Thick gloves gone stiff: a seam along each finger, one bar of iron across the knuckles.
    fingers(f, (t, i, e) => (e > 0.8 ? H.lo : t > 0.86 ? H.lo : wrapT(t * 4 + (i & 1) * 0.3, 1) < 0.14 ? H.lo : tone(H.mid, 0.92 + (i & 1) * 0.14)), 2.4);
    f.lathe(-9.6, 0.8, prof([-9.6, 7.4], [-7, 9.2], [-3, 9.8], [0.8, 9.6]), (z, a, q) => (q < 0.6 ? null : z > -0.6 ? tone(H.hi, 0.95) : hide(a * 9, 0.4)), { cy: 1 });
    f.block(10.2, 1.2, -5.6, 1.8, 8.4, 2.4, (x, y, z, e) => (e < 0.8 ? ground : Math.abs(wrapT(y - 1.2, 4.3) - 2.15) < 0.4 ? dark : plate(1)), 1);
    return stand(f);
  }]],
  legs: [['thigh', () => {
    const f = piece(GRAIN.body, [-13, 19], [-22, 13], [-34, 4]);
    f.lathe(-27, -6, prof([-27, 10], [-6, 11.2]), (z, a, q, x) => (q < 0.8 ? null : z < -25.6 ? lip : hide(a * 10, 0.5, 0.9, 0.9)), { cx: 1, cy: 0.8 });
    // His half of the apron, split up the middle, edged in iron all the way round.
    f.fill(-10.4, -21, -33, 14, 0, 2.4, (x, y, z) => {
      const u = x - 2, t = -z / 34, c = -13.4 - t * 2.4 + (Math.max(0, u) / 12) ** 2 * 7 - Math.sin(u * 0.62 + Math.sin(t * 4 + 0.7) * 0.7) * 0.7;
      const e = Math.min(12 - Math.abs(u), z + 32);
      if (e < 0 || Math.abs(y - c) > 1.1) return null;
      return e < 1.3 ? ground : e < 2.2 ? dark : hide(u, t, 1.04);
    });
    for (const z of [-6, -14, -22]) rivet(f, -7.6, -15.4 + z * 0.06, z, 1.2, C.edge, C.ironHi);
    // The ring of keys at his hip.
    links(f, [[11.4, -10.6, 1], [12.8, -12.6, -3], [13, -12.8, -7]], 1.5);
    f.fill(9.4, -14.4, -14, 17, -11.4, -6, (x, y, z) => (Math.abs(Math.hypot(x - 13, z + 9.8) - 2.7) < 0.9 && Math.abs(y + 13) < 0.9 ? met(C.ironHi) : null));
    key(f, 11, -13.6, -11.4, 13.4, { side: -1, thick: 0.85 });
    key(f, 15, -12.4, -11.4, 15.6, { side: 1, thick: 0.85 });
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-12, 16], [-18, 12], [-24, 9]);
    // Plain heavy greaves.
    f.lathe(-23, -2, prof([-23, 10], [-12, 11.2], [-2, 10.2]), (z, a, q, x) => (q < 0.8 ? null : z < -21.7 ? ground : z < -20.8 ? dark : z > -3.4 ? lip : Math.abs(a + Math.PI / 2) < 0.1 ? lip : plate(0.9)), { cx: 1, cy: 0.6 });
    f.orb(1, -3, 1, 10.4, 9.4, 7.6, (dx, dy, dz) => (dz < -0.72 ? ground : Math.abs(dx) < 0.09 && dy < 0 ? lip : plate(1.02)), 2.4);
    for (const s of [-1, 1]) rivet(f, 1 + s * 9.4, 1, 0.6, 2.2, C.edge, C.ironHi);
    // The rest of the apron hangs from the knee, under the lap of the upper half, as far as the shin.
    f.fill(-10, -17, -17, 13, 0, 5, (x, y, z) => {
      const u = x - 1.6, t = (5 - z) / 22, c = -13.4 + (Math.max(0, u) / 12) ** 2 * 6 - Math.sin(u * 0.62 + 1.2) * 0.6 + Math.max(0, z) * 0.3;
      const e = Math.min(11 - Math.abs(u), z + 16.4 - Math.abs(u) * 0.14);
      if (e < 0 || Math.abs(y - c) > 1) return null;
      return e < 1.3 ? ground : e < 2.2 ? dark : hide(u, 0.6 + t * 0.4, 1);
    });
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-13, 15], [-25, 14], [-10, 8]);
    // Broad in the sole and square in the toe, capped and heeled in iron.
    f.fill(-10, -23, -9.2, 12, 12, 3.4, (x, y, z) => {
      const u = Math.abs(x - 1), w = 9.6 - Math.max(0, -14 - y) * 0.24, toe = y < -10.6, heel = y > 5;
      const h = y < -5 ? 1.6 + (y + 5) * 0.3 + (toe ? 1.2 : 0) : 3;
      if (u > w || z > h || (u / 10.2) ** 4 + (Math.max(0, y + 1) / 12) ** 4 > 1 || (y < -18 && ((-18 - y) / 4.6) ** 2 + (Math.max(0, u - 4) / 6) ** 2 > 1)) return null;
      if (z < -7.4) return heel || toe ? dark : H.lo;
      if (toe) return y > -11.8 ? ground : y > -12.7 ? dark : z < -6 ? lip : plate(1.08);
      if (heel) return y < 6.2 ? ground : plate(0.92);
      return z < -6.2 ? tone(H.hi, 0.9) : hide(y * 0.8 + x * 0.2, 0.4, 1.02, 0.9);
    });
    f.lathe(0, 7.4, prof([0, 11.2], [4, 11.8], [7.4, 11.4]), (z, a, q) => (q < 0.76 ? null : z > 6 ? tone(H.hi, 1) : Math.abs(z - 3) < 1.3 ? (Math.abs(z - 3) > 0.8 ? H.lo : tone(H.hi, 0.84)) : hide(a * 11, 0.4)), { cx: 1, cy: 0.4 });
    f.block(9.6, -6.6, 3, 2, 2.4, 2.4, (x, y, z, e) => (e < 0.9 ? lip : H.lo), 0.6);
    for (const x of [-4.4, 1, 6.4]) rivet(f, x, -16.6, 0.6, 1.4, C.edge, C.ironHi);
    return stand(f);
  }]],
};

/* ------------------------------ what he leaves ------------------------------ */

const weapons = {
  // The Last Word: a headsman's sword, for those who are owed one. No point: there is nothing it is meant to go into.
  mordrakegreatsword() {
    const f = forge({ K: 2.1, x: 24, y: 8, z: [-36, 122] });
    const F = { from: 0.05, to: 0.84, w: 1.15 };
    const holes = [[0, 111], [-4, 104.4], [4, 104.4]];
    const W = prof([0, 7.6], [0.1, 8], [0.9, 9.2], [1, 9.2]);
    f.blade({ path: [[0, 12], [0, 119]], curve: false, l: W, r: W, h: 2, bevel: 3.8, hollow: groove(F, 0.8) }, (p) => {
      const top = 107 - p.a, corner = Math.max(0, 2.4 - p.d);
      if (top < corner) return null;
      for (const [x, z] of holes) { const d = Math.hypot(p.x - x, p.z - z); if (d < 1.75) return null; if (d < 2.9) return met(d < 2.4 ? C.edge : C.ironLo); }
      const red = F.w > 0 && p.t > F.from && p.t < F.to ? Math.abs(p.s) : 9;
      if (red < 0.9) return wet(0.62);
      if (red < 1.7) return dark;
      if (p.d < 2.2 || top < 1.2) return met(p.d < 0.6 ? 0xffffff : C.edge);
      if (p.d < 3 || top < 2) return dark;
      // The count goes on up the flat of it.
      const u = Math.abs(p.s) - 3, v = wrapT(p.a - 4, 13.4);
      if (p.t < 0.8 && p.a > 4 && u > -0.4 && u < 2.8 && v < 8 && (Math.abs(u - 1.2 - (v - 3.6) * 0.3) < 0.36 && v < 7.2 || wrapT(v, 2) < 0.62)) return met(C.ironHi);
      return plate(p.s < 0 ? 0.74 : 0.84);
    });
    // The guard: a bar, and a square head at each end of it.
    f.block(0, 0, 9.8, 15.4, 2.7, 2.4, (x, y, z, e) => (e < 0.7 ? ground : Math.abs(wrapT(x + 3, 6) - 3) < 0.4 ? dark : plate(1)), 0.8);
    for (const k of [-1, 1]) {
      f.block(k * 16.4, 0, 9.8, 3.4, 3.8, 4, (x, y, z, e) => (e < 0.9 ? ground : e < 1.6 ? dark : plate(1.1)), 1.2);
      rivet(f, 0, k * 3.2, 9.8, 2.2, C.edge, C.ironHi);
    }
    f.block(0, 0, 14.4, 7.2, 2.6, 2.8, (x, y, z, e) => (e < 0.7 ? lip : tone(C.oxLo, 1.4)), 0.8);
    // Leather, wound; the pommel is a weight, cut square, with a ring through it.
    f.lathe(-25, 7.6, (z) => 2.2 + Math.sin(((z + 25) / 32) * Math.PI) * 0.35, wraps.wind(H.mid, H.lo, 2.8, 0.22));
    for (const z of [-24.6, -9, 7]) ring(f, z, 2.3, C.ironHi, { w: 1.1 });
    f.block(0, 0, -28.6, 4.2, 3.6, 3.8, (x, y, z, e) => (e < 0.9 ? ground : e < 1.6 ? dark : plate(1)), 1.6);
    f.fill(-1, -4.6, -36, 1, 4.6, -29, (x, y, z) => (Math.abs(Math.hypot(y, z + 31.4) - 3) < 0.85 ? lip : null));
    return f.done({ whole: true });
  },

  // The Block: the drum of it, with the haft of his first axe put through.
  mordrakemaul() {
    const f = forge({ K: 1.6, x: 27, y: 20, z: [-36, 104] });
    const zc = 74, R = 14.8, end = 19;
    f.lathe(-14, 88, prof([-14, 2.4], [0, 2.5], [40, 2.7], [88, 3]), (z, a) => (z < 8 ? wraps.wind(H.mid, H.lo, 3, 0.22)(z, a) : wrapT(a * 1.6 + Math.sin(z * 0.2) * 0.3, 1) < 0.16 ? 0x2a1c18 : tone(0x4a3228, 1 + (Math.floor(z / 9) & 1) * 0.08)));
    // Black oak: staves of it, the grain long; the top is dished, and one line goes across the middle.
    f.fill(-end - 0.6, -R - 0.5, zc - R - 0.5, end + 0.6, R + 0.5, zc + R + 0.5, (x, y, z) => {
      const dz = z - zc, r = Math.hypot(y, dz), a = Math.atan2(y, dz);
      if (r > R - Math.max(0, Math.abs(x) - end + 1.4) * 0.7 || Math.abs(x) > end) return null;
      if (x > 0) {
        const dish = end - 2.8 * Math.sqrt(Math.max(0, 1 - (r / 13) ** 2));
        const cut = Math.abs(dz + Math.sin(y * 0.5) * 0.35) < 1 && Math.abs(y) < 11.4;
        if (x > dish - (cut ? 1.9 : 0)) return null;
        if (x > dish - 3) return cut ? C.bloodDeep : r > 12.8 ? 0x3a2820 : Math.abs(dz) < 2 && Math.abs(y) < 12 ? 0x7a4438 : tone(0xa8886a, wrapT(r + Math.sin(a * 3) * 0.5, 3) < 0.7 ? 0.84 : 1.02);
      } else if (x < -end + 1.4) return tone(0x5a4234, wrapT(r + Math.sin(a * 3) * 0.5, 3) < 0.7 ? 0.78 : 1);
      const v = wrapT(a * 2.865, 1);
      return v < 0.09 ? 0x140e0e : tone(0x3c2a26, step(0.92 + v * 0.3 + (Math.sin(x * 0.5 + v * 9) > 0.8 ? 0.12 : 0), 0.08));
    });
    // Two broad bands of iron, bolted.
    for (const s of [-1, 1]) {
      const at = s * 12.4;
      f.fill(at - 3.2, -R - 1.4, zc - R - 1.4, at + 3.2, R + 1.4, zc + R + 1.4, (x, y, z) => { const r = Math.hypot(y, z - zc), e = 3.2 - Math.abs(x - at); return r > R + 1.2 || r < R - 0.6 ? null : e < 0.8 ? ground : e < 1.5 ? dark : plate(1); });
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; f.orb(at, Math.sin(a) * (R + 1.2), zc + Math.cos(a) * (R + 1.2), 1.4, 1.4, 1.4, (dx) => met(dx < 0 ? C.edge : C.ironHi)); }
    }
    // The chain goes twice round it between them.
    const coil = [];
    for (let i = 0; i <= 44; i++) { const a = i * 0.29 + 0.4; coil.push([-6 + (i / 44) * 12, Math.sin(a) * (R + 0.9), zc + Math.cos(a) * (R + 0.9)]); }
    links(f, coil, 1.75, { out: ([, y, z]) => { const l = Math.hypot(y, z - zc) || 1; return [0, y / l, (z - zc) / l]; }, every: 2 });
    // The hook the basket hung on, over the end; and the straps that hold the haft.
    f.tube([[-3, 0, zc + 12], [-3, 0, zc + 20], [0.6, 0, zc + 25.4], [6.6, 0, zc + 24.6], [8.6, 0, zc + 19.6], [6.4, 0, zc + 17]], prof([0, 1.9], [0.7, 1.5], [1, 0.5]), (t) => met(t > 0.8 ? C.edge : t > 0.3 ? C.ironHi : C.ironMid));
    f.lathe(zc - R - 6, zc - R + 2, prof([zc - R - 6, 3.6], [zc - R + 2, 6.4]), (z) => (z < zc - R - 5 ? ground : z < zc - R - 4 ? dark : plate(1)));
    for (const s of [-1, 1]) f.fill(-2.2, s > 0 ? 2 : -4.6, 34, 2.2, s > 0 ? 4.6 : -2, zc - R + 2, (x, y, z) => (Math.abs(x) > 1.5 ? lip : wrapT(z, 6) < 1.4 && Math.abs(x) < 0.8 ? ground : plate(0.94)));
    ring(f, 34, 3.4, C.ironHi, { w: 1.5 });
    for (const z of [8.4, -12.4]) ring(f, z, 2.7, C.ironHi, { w: 1.4 });
    f.orb(0, 0, -14.4, 3.6, 3.6, 2.8, (dx, dy, dz) => (dz < -0.4 ? lip : plate(1)));
    return f.done({ whole: true });
  },
};

/** Headsman's Due: a plain black band, and for a stone a little axe, which is bright. */
const mordrakering = () => finger((a, r, z) => {
  const e = 4 - Math.abs(z);
  return e < 0.8 ? lip : e < 1.4 ? dark : r > 15.2 && Math.abs(wrapT(a * 2.2282, 1) - 0.5) < 0.13 && Math.abs(z) < 1.3 ? ground : plate(0.86);
}, (f) => {
  // The bed it lies in, cut like the block.
  f.fill(-10, 11, -5.6, 10, 18.4, 5.6, (x, y, z) => { const r = Math.hypot(x / 9.4, z / 5.4); return r > 1 || y < 13 ? null : y > 17.4 ? (r > 0.84 ? ground : dark) : plate(0.95); });
  // The axe: struck into it, haft up and back, its edge bright.
  f.tube([[-11.6, 34.4, 0], [-1.6, 25.6, 0], [4, 20.4, 0]], 1.7, (t) => (wrapT(t * 9, 1) < 0.22 ? H.lo : t < 0.12 ? lip : H.hi), { curve: false });
  const u = [-0.74, 0.67];
  f.fill(-12, 16, -2.6, 20, 42, 2.6, (x, y, z) => {
    // Along the haft from its foot, and out from it on the cutting side.
    const px = x - 4, py = y - 20.4, a = px * u[0] + py * u[1], b = px * u[1] - py * u[0];
    const w = 4 + 5.2 * Math.max(0, b / 12) ** 1.4, q = (a - 6) / w, edge = 12.4 - 1.8 * q * q;
    if (Math.abs(q) > 1 || b < -2.6 || b > edge) return null;
    const h = 0.6 + 1.9 * Math.min(1, (edge - b) / 7);
    if (Math.abs(z) > h) return null;
    return edge - b < 2.6 ? lit(0xf4f2ff) : edge - b < 3.4 ? met(C.silverLo) : Math.abs(q) > 0.8 ? met(C.silverHi) : met(C.silverMid);
  });
  f.orb(4.6, 17.8, 0, 2.6, 1.4, 3.4, () => wet(0.6));
});

const leather = (x, y) => (y % 7 === 0 ? H.lo : H.base);
const cloth = (x, y) => (y < 9 ? H.base : (x + (y >> 1)) % 4 === 0 ? SHIRT.lo : SHIRT.base);
const ironUnder = (x, y) => (y % 6 === 5 ? C.ironHi : y % 6 === 0 ? C.ironLo : C.ironMid);
export const headsman = {
  regalia: { headsmanset: suit },
  under: { headsmanset: { helm: ironUnder, body: leather, arm: cloth, legs: leather, boots: leather } },
  cover: { headsmanset: { skin: leather, belt: (x, y, z, b) => (b ? C.ironHi : H.mid) } },
  weapons,
  rings: { mordrakering },
  trails: {
    mordrakegreatsword: { b: [0, 0, 0.5], t: [0, 0, 1.78], col: 0x8c8798, hot: 0xffe0dc },
    mordrakemaul: { b: [0, 0, 0.86], t: [0, 0, 1.36], col: 0x8a6a58, hot: 0xf4e0cc },
  },
};
