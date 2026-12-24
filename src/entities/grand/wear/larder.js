import { hash3 } from '../../../engine/voxel.js';
import { forge, lit, met, tone, lerp, prof, wraps } from '../../forgeKit.js';
import { noise, wrapT } from '../castleKit.js';
import { finger } from '../trinkets.js';

/**
 * What is made of Gristle, the Larder Thing of Castle Sangrave, and what it leaves (src/data/sangraveGear.js): the
 * Cleaver, the Tenderizer in one hand and in two, the Meat Hook, Ribs and Twine, the Boning Knife, the top half of the
 * larder door and the cook's own ring. Black iron worn bright where it works, old bone, butcher's twine, oak, and hide
 * sewn to other hide by somebody who took trouble over the stitches.
 */
const TAU = Math.PI * 2;
const { abs, cos, floor, hypot, max, min, sin, sqrt } = Math;

const I = { deep: 0x16141a, lo: 0x25222b, iron: 0x3a3641, mid: 0x55505e, hi: 0x8d899a, edge: 0xcfd2de, white: 0xf6f8ff };
const N = { deep: 0x7d6a48, lo: 0xa8946a, bone: 0xd2c198, hi: 0xeee3c4, white: 0xfffaea };
const T = { lo: 0x5c4a2c, twine: 0x94794c, hi: 0xc6ab78 };
const P = { deep: 0x3c3d45, lo: 0x595c67, pewter: 0x7d818e, hi: 0xa9adba, white: 0xe2e6ee };
const HIDE = [0x7d4f35, 0xc49a80, 0x57392f, 0xb9ab8c];
const OAK = { deep: 0x23170f, lo: 0x3d2919, oak: 0x5b3f27, hi: 0x7b5a39, split: 0xc2a070 };
/** The light in the jars, 0 at the glass to 1 in the middle. */
const brine = (h) => lit(h > 0.8 ? 0xfff0c0 : h > 0.5 ? 0xffc060 : h > 0.24 ? 0xf08c30 : 0xb4541c);

/** Forged black, in broad flats from the hammer. */
const iron = (x, y, z, k = 1) => { const n = sin((x + y) * 0.62 + sin(z * 0.045) * 2.2); return met(tone(n > 0.8 ? I.mid : n < -0.8 ? I.lo : I.iron, k)); };
const twine = wraps.wind(T.hi, T.twine, 1.9, 0.26);
const bone = (t, side = 0) => (side > 0.45 ? N.hi : side < -0.55 ? N.lo : wrapT(t * 3.1 + side * 0.1, 1) < 0.1 ? N.lo : N.bone);
/** Hide round a limb: `u` across and `z` along, four kinds of it, herringbone where one meets the next. */
const hide = (u, z) => {
  const at = z * 0.105 + sin(u * 0.34) * 0.22, i = floor(at), d = min(at - i, i + 1 - at) / 0.105;
  if (d < 0.42) return 0x24150f;
  if (d < 2.1 && wrapT(u + d * 0.7, 2.6) < 0.95) return N.white;
  return tone(HIDE[wrapT(i, 4)], d > 4 ? 1.08 : 0.94);
};
const hoop = (f, z, r, w = 1.3, c = I, o = {}) => f.lathe(z - w, z + w, (q) => r + 0.8 * sqrt(max(0, 1 - ((q - z) / w) ** 2)), (q) => met(q > z + w * 0.3 ? c.white : q > z - w * 0.4 ? c.hi : c.lo), o);
/** A butcher's hook along `pts`: black, bright toward the point. */
const hook = (f, pts, r, o = {}) => f.tube(pts, (t) => (t > 0.72 ? lerp(r, 0.35, (t - 0.72) / 0.28) : r), (t, q, x, y, z, side) => met(t > 0.86 ? I.white : t > 0.7 ? I.edge : side > 0.4 ? I.hi : side < -0.5 ? I.lo : I.iron), o);
/** A rivet head on a face at y, `s` which way it looks. */
const rivet = (f, x, y, z, r, c = I) => f.orb(x, y, z, r, r, r, (dx, dy, dz) => met(dz > 0.2 ? c.white : dz > -0.4 ? c.hi : c.lo));

/** Is (u, v), in strokes, on the number stamped on it? Seven of them and one to spare. */
const stamp = (u, v) => (abs(u) < 0.45 || abs(abs(u) - 1.9) < 0.45 || abs(u + 3.8) < 0.45) && abs(v) < 2.6 ? 1 : abs(v - u * 0.86 - 0.6) < 0.5 && u > -4.8 && u < 2.8 ? 1 : 0;

/** The Tenderizer's head at height Z, `s` its size, `n` teeth to a row. */
function mallet(f, Z, s, n) {
  const H = 9.4, L = 11;
  f.fill(-16 * s, -H * s, Z - H * s, 16 * s, H * s, Z + H * s, (X, Y, zz) => {
    const x = X / s, y = Y / s, z = (zz - Z) / s, m = max(abs(y), abs(z)), c = abs(y) + abs(z);
    if (c > H * 1.8) return null;
    if (x > L) {
      // Rows of blunt teeth, and what light there is on the flat of each.
      const w = (H * 2) / n, u = abs(wrapT(y + H, w) / w - 0.5) * 2, v = abs(wrapT(z + H, w) / w - 0.5) * 2, t = (x - L) / 4.4, e = max(u, v);
      if (t > 1 || e > 0.96 - t * 0.5 || m > H - 0.5) return null;
      return met(t > 0.82 ? I.white : t > 0.6 ? I.edge : v > u && wrapT(z + H, w) / w < 0.5 ? I.lo : t < 0.14 ? I.deep : I.mid);
    }
    if (x < -L) return m > H - 1 - (-L - x) * 0.6 || x < -L - 2.6 ? null : met(x < -L - 1.6 ? (hypot(y, z) < 6.4 ? I.white : I.edge) : I.hi);
    const neck = abs(x) < 5.4 ? 1.1 : 0;
    if (m > H - neck) return null;
    const out = H - neck - m;
    if (out > 1.4) return I.deep;
    // Bands at either end of it, a rivet at each corner of them.
    if (abs(x) > 7.4) { const u = abs(y) > abs(z) ? z : y; if (hypot(abs(x) - 9.2, abs(u) - 6) < 1.1) return met(I.white); return abs(x) < 8.2 || abs(x) > 10.4 || m < 0 ? met(I.hi) : iron(X, Y, zz, 1.2); }
    if (abs(y) > abs(z) && stamp(z * 0.9 - 0.8, x * 0.9)) return met(I.deep);
    return iron(X, Y, zz);
  });
  // Hide over the crown of it, crossed, to keep it from flying off. It has flown off.
  for (const k of [-1, 1]) for (const y of [-1, 1]) f.tube([[-6.4 * s * k, 0, Z + 9.6 * s], [-2 * k * s, y * 9.2 * s, Z + 8 * s], [3 * k * s, y * 9.4 * s, Z - 1 * s], [1.4 * k * s, y * 6 * s, Z - 10.4 * s], [0, y * 2.4 * s, Z - 12.4 * s]], 1.5 * s, (t, q, x, Y, z, side) => (abs(side) > 0.66 ? HIDE[2] : wrapT(t * 22, 1) < 0.3 ? N.white : HIDE[0]), { flat: 0.9 });
}
/** The knuckle at the end of a long bone: two rounds with a dip between them. */
const knuckle = (f, z, r, up = 1) => { for (const k of [-1, 1]) f.orb(k * r * 0.62, 0, z, r * 0.84, r * 0.8, r, (dx, dy, dz) => (dz * up > 0.3 ? N.white : dz * up < -0.5 ? N.lo : dx * k > 0.2 ? N.hi : N.bone)); };

const weapons = {
  // The Cleaver: a slab off something larger.
  lardersword() {
    const f = forge({ K: 2.4, x: [-16, 22], y: 7, z: [-22, 102] });
    // The back at -x, notched; the belly at +x, ground to an edge.
    f.fill(-9, -3, 11, 19, 3, 99, (x, y, z) => {
      const t = (z - 14) / 82, belly = 11.4 + 4.6 * sin(min(1, max(0, t)) * 2.2) - max(0, t - 0.9) * 26, back = -7 + t * 0.6 + (z < 19 ? (19 - z) * 0.9 : 0);
      const n = wrapT(z - 30, 6.4), cut = z > 30 && z < 82 ? max(0, 1.9 - abs(n - 1.9)) : 0;
      const e = min(belly - x, z < 14 + max(0, x) * 0.3 ? -1 : 9), b = x - back - cut, top = 96.4 - max(0, x - 4) * 0.24 - z, d = min(e, b, top, z - 14 - max(0, x - 3) * 0.5);
      if (d < 0) return null;
      const hole = hypot(x + 0.4, z - 87.6);
      if (hole < 3) return null;
      const h = min(2.2 - t * 0.5, 0.35 + e * 0.27);
      if (abs(y) > h) return null;
      if (e < 0.7) return 0xffffff;
      if (e < 6.4 + noise(0, 0, z, 7, 65) * 1.6) return met(e < 2.4 ? I.white : e < 5 ? I.edge : I.hi);
      if (hole < 4.2 || min(b, top) < 0.8) return met(I.hi);
      if (stamp((x - 0.4) * 0.8, (z - 74) * 0.72)) return met(I.deep);
      return iron(x, y, z, z < 24 ? 0.85 : 1);
    });
    // A little of the last thing it was used on: string.
    f.tube([[-0.4, -2.4, 87.6], [-6, -2.8, 91], [-9.6, 0, 88], [-6, 2.8, 86], [-0.4, 2.4, 87.6]], 0.8, twine, { curve: false });
    f.tube([[-8.6, -0.8, 88.6], [-11, -1.4, 83], [-9.6, -0.8, 77]], [0.8, 0.5], (t) => (t > 0.8 ? T.hi : T.twine));
    // Bolster, two bolts, and the twine it is held by.
    f.block(0, 0, 11, 7, 3.4, 6.4, (x, y, z, e) => (e < 0.8 ? met(I.hi) : iron(x, y, z, 1.1)), 1.4);
    for (const s of [-1, 1]) for (const z of [8.2, 13.6]) rivet(f, 0, s * 3.2, z, 1.7);
    f.lathe(-11, 5, prof([-11, 2], [-5, 2.5], [5, 2.1]), twine); hoop(f, 4.6, 2.5, 1); hoop(f, -11.4, 2.2, 1.1);
    f.orb(0, 0, -14.4, 3.2, 2.6, 2.8, (dx, dy, dz, x, y, z) => iron(x, y, z, dz > 0.1 ? 1.2 : 0.9));
    hook(f, [[0, 0, -15.4], [0.6, 0, -19.6], [5.4, 0, -20.4], [7, 0, -16]], 1.4);
    return f.done({ whole: true });
  },
  larderhammer() {
    const f = forge({ K: 2.2, x: 19, y: 13, z: [-20, 72] });
    f.lathe(-14, 48, prof([-14, 3], [-10, 2.2], [20, 2.3], [48, 3]), (z, a) => bone(z / 60, cos(a + 2)));
    f.lathe(-10, 9, 2.7, (z, a) => hide(a * 2.7, z)); for (const z of [-10.4, 9.4]) f.lathe(z - 1.4, z + 1.4, 3, wraps.wind(T.hi, T.lo, 1, 0.3));
    knuckle(f, -15.6, 3.2, -1);
    f.lathe(36, 46, prof([36, 3.2], [40, 4.6], [46, 4.2]), (z) => (wrapT(z, 1.8) < 0.5 ? T.lo : T.hi));
    mallet(f, 55, 1, 4);
    f.orb(0, 0, 64.4, 4.4, 4, 2.8, (dx, dy, dz) => (dz > 0.3 ? N.white : N.bone));
    return f.done({ whole: true });
  },
  // In two hands: a whole thigh bone, a bigger piece of iron, and the hook it hangs up by.
  larderhammer_twohand() {
    const K = 2, Z = 90, f = forge({ K, x: 30, y: 22, z: [-30, 118] });
    f.lathe(-18, Z + 16, prof([-18, 4], [-11, 2.8], [30, 2.7], [60, 3], [Z - 14, 4.4], [Z + 16, 4]), (z, a) => bone(z / 80, cos(a + 2)));
    for (const [a, b] of [[-10, 13], [33, 52]]) { f.lathe(a, b, 3.4, (z, q) => hide(q * 3.4, z)); for (const z of [a, b]) f.lathe(z - 1.5, z + 1.5, 3.8, wraps.wind(T.hi, T.lo, 1, 0.3)); }
    knuckle(f, -20, 4.6, -1); knuckle(f, Z + 17, 5, 1);
    f.lathe(Z - 26, Z - 13, prof([Z - 26, 4.4], [Z - 20, 6.4], [Z - 13, 6]), (z) => (wrapT(z, 2.2) < 0.6 ? T.lo : T.hi));
    mallet(f, Z, 1.42, 5);
    // The hook, on two links, off the foot of the haft.
    for (const [z, w] of [[-24.4, 0], [-20.6, 1]]) f.fill(-3, -3, z - 3, 3, 3, z + 3, (x, y, q) => (hypot(hypot(w ? y : x, q - z) - 1.9, w ? x : y) < 0.85 ? met(q > z ? I.hi : I.mid) : null));
    for (const s of [-1, 1]) { rivet(f, 0, s * 13.6, Z + 7.4, 1.8); hook(f, [[s * 2, 7 * s, Z - 13], [s * 5, 12 * s, Z - 17], [s * 5, 16.4 * s, Z - 13], [s * 5, 15.4 * s, Z - 6]], 1.7); }
    // Held a little nearer its foot, where the other hand reaches it all the way round a swing.
    const r = f.done({ whole: true, size: (0.015 / K) * 0.9 });
    return { ...r, oz: r.oz - 16 };
  },
  // The Meat Hook: the pole for getting things down, and one of the things.
  larderstaff() {
    const f = forge({ K: 2, x: [-14, 36], y: 14, z: [-42, 146] });
    f.lathe(-32, 104, (z) => 2.2 + noise(0, 0, z, 9, 67) * 0.5, (z, a) => { const g = sin(a * 3 + sin(z * 0.12) * 1.2); return g > 0.7 ? OAK.hi : g < -0.75 ? OAK.lo : OAK.oak; });
    f.lathe(-8, 11, 3, twine); for (const z of [-8.6, 11.6]) hoop(f, z, 3, 1.2);
    // Iron at the foot: a socket and a spike.
    f.lathe(-41, -24, prof([-41, 0.5], [-34, 2.6], [-32, 3.6], [-24, 3.4]), (z, a) => (z < -36 ? met(I.edge) : z > -25.4 ? met(I.hi) : iron(a * 4, 0, z)));
    // Iron at the head, and the hook of it.
    f.lathe(84, 108, prof([84, 3.3], [100, 3.8], [108, 3]), (z, a) => (z < 85.6 || z > 106.6 ? met(I.hi) : iron(a * 4, 0, z, 1.05)));
    for (const s of [-1, 1]) for (const z of [89, 101]) rivet(f, 0, s * 3.4, z, 1.5);
    hook(f, [[0, 0, 105], [-3.4, 0, 120], [2, 0, 135], [14.6, 0, 139], [23.4, 0, 130], [21, 0, 119.4], [13.4, 0, 118], [9.4, 0, 123.4]], 3);
    hook(f, [[-1, 0, 107], [-8.4, 0, 110], [-10.4, 0, 118], [-6.4, 0, 122]], 1.9);
    f.lathe(110, 114, 3.6, wraps.wind(T.hi, T.lo, 1.2, 0.3), { cx: -1.6 });
    // The jar, on two turns of twine, and what is in it going like a clock.
    const X = 18.4;
    for (const s of [-1, 1]) f.tube([[X, 0, 121], [X + s * 3, 0, 116], [X + s * 6.4, 0, 111], [X + s * 6.4, 0, 107]], 1, (t) => (wrapT(t * 12, 1) < 0.3 ? T.lo : T.hi));
    f.lathe(106, 111, 6.8, (z, a) => (z > 109.8 ? P.white : wrapT((a / TAU) * 16, 1) < 0.24 ? P.lo : P.pewter), { cx: X });
    f.lathe(82, 106, prof([82, 7.6], [84, 9.4], [101, 9.4], [105, 6.6], [106, 6.4]), (z, a) => {
      if (z < 83.6) return 0x5c7a70;
      const turn = (a / TAU) * 4 + 0.5, u = (wrapT(turn, 1) - 0.5) * 14.7, v = (z - 93) / 6.2, w = u / 5.4;
      const heart = (w * w + v * v - 0.62) ** 3 - w * w * v * v * v * 1.5;
      if (abs(wrapT(turn, 1) - 0.06) < 0.05 && z > 86 && z < 103) return lit(0xf4fff8);
      if (z > 101) return lit(0xffd890);
      if (heart < 0) return hypot(w + 0.36, v - 0.4) < 0.2 ? lit(0xffb0a0) : abs(u - 0.8 - sin(z * 0.6) * 0.9) < 0.45 ? lit(0xff6048) : w > 0.15 ? 0xb01c24 : 0xd6302e;
      return brine(1 - hypot(w, v) * 0.55);
    }, { cx: X });
    f.lathe(80.6, 82.6, 8, (z) => met(z > 81.6 ? P.hi : P.lo), { cx: X });
    return f.done({ whole: true });
  },
  // Ribs and Twine: two to a side, and somebody has kept the longest.
  larderbow() {
    const f = forge({ K: 2.1, x: [-24, 26], y: 7, z: [-76, 76] });
    for (const k of [-1, 1]) {
      const long = [[1.6, 0, 4 * k], [12, 0, 16 * k], [15.6, 0, 34 * k], [8.4, 0, 52 * k], [-9.4, 0, 66 * k]];
      f.tube(long, prof([0, 3.1], [0.12, 3.9], [0.5, 3.4], [1, 1.5]), (t, q, x, y, z, side) => (t > 0.95 ? N.lo : bone(t * 1.4, side * k)), { flat: 0.92 });
      f.tube([[5, 0, 6 * k], [18, 0, 18 * k], [22, 0, 33 * k], [18.6, 0, 47 * k]], prof([0, 2.6], [0.6, 2.1], [1, 0.8]), (t, q, x, y, z, side) => (t > 0.9 ? N.white : bone(t * 1.2 + 0.4, side * k)), { flat: 0.9 });
      // Lashings, where the one is bound to the other and to the iron.
      for (const [a, b, r] of [[[10, 14], [17.4, 19], 2.4], [[15.4, 30], [21.8, 30], 2.4]]) {
        for (let i = -1; i <= 1; i++) { const o = i * 1.7; f.tube([[a[0] - 3.4, 0, (a[1] + o) * k], [(a[0] + b[0]) / 2, 4.3, ((a[1] + b[1]) / 2 + o) * k], [b[0] + r, 0, (b[1] + o) * k], [(a[0] + b[0]) / 2, -4.3, ((a[1] + b[1]) / 2 - o) * k], [a[0] - 3.4, 0, (a[1] + o) * k]], 0.85, i ? T.twine : T.hi); }
      }
      f.lathe(min(7 * k, 12 * k), max(7 * k, 12 * k), 4.6, wraps.wind(T.hi, T.twine, 1.8, 0.28), { cx: 4.6 });
      // A hook for a nock, driven into the end of the rib.
      hoop(f, 62.6 * k, 2.6, 1.2, I, { cx: -5.4 });
      hook(f, [[-8.6, 0, 65 * k], [-13, 0, 69.4 * k], [-18, 0, 67 * k], [-17, 0, 61.6 * k]], 1.6);
    }
    f.block(2, 0, 0, 2.9, 2.9, 8.6, (x, y, z, e) => (e < 0.6 ? met(I.hi) : iron(x, y, z, 1.1)), 1);
    f.lathe(-5.4, 5.4, 3.2, (z, a) => hide(a * 3.2, z + 3), { cx: 1.8 });
    const n = [0, 67 * 0.015, -14.6 * 0.015];
    return f.done({ turn: true, whole: true, bowString: { top: n, bottom: [0, -n[1], n[2]], color: 0xc6ab78, glow: false } });
  },
  // The Boning Knife: thin with work, and the handle has started to look like someone.
  larderdagger() {
    const f = forge({ K: 3, x: [-12, 12], y: 6, z: [-24, 48] });
    f.blade({ path: [[0, 6], [0.4, 22], [0, 34], [-3.4, 46.4]], l: prof([0, 3.2], [0.3, 2], [0.8, 1.6], [1, 0]), r: prof([0, 5.4], [0.12, 5.6], [0.3, 3.2], [0.6, 2.8], [0.84, 3], [1, 0]), h: prof([0, 1.8], [0.6, 1.4], [1, 0.4]), bevel: (t, side) => (side > 0 ? 3 : 0.8) }, (p) => {
      const lip = p.side > 0 ? p.d : 9;
      if (lip < 0.5) return 0xffffff;
      if (lip < 2.2 + noise(0, 0, p.z, 5, 68) * 0.8) return met(lip < 1.3 ? I.white : I.edge);
      if (p.side < 0 && p.d < 0.6) return met(I.hi);
      return iron(p.x, p.y, p.z, p.t < 0.1 ? 0.8 : 1);
    });
    f.block(0.6, 0, 4.6, 5.2, 2.8, 2, (x, y, z, e) => (e < 0.6 ? met(I.hi) : iron(x, y, z, 1.15)), 0.8);
    hook(f, [[4, 0, 4.4], [8.4, 0, 4], [9.6, 0, 8], [7.4, 0, 10.4]], 1.3); hook(f, [[-3, 0, 4.4], [-7, 0, 4], [-8, 0, 7.4]], 1.2);
    f.lathe(-11, 3.4, prof([-11, 2.6], [-7, 2.2], [-2, 2.5], [3.4, 2.2]), (z, a) => (abs(z + 5) < 2.2 ? twine(z, a) : bone(z / 26, cos(a + 2))));
    // The face, on both sides of the butt, one of them further along than the other.
    f.orb(0, 0, -14, 4, 3.4, 5, (dx, dy, dz, x, y, z) => {
      const s = dy < 0 ? 1 : -1, u = x * s, v = z + 14;
      if (abs(dy) > 0.3) {
        for (const k of [-1, 1]) { const e = hypot(u - k * 1.5, v - 0.9); if (e < (k > 0 ? 0.85 : 0.6)) return 0x1c130c; if (e < 1.35 && v > 0.9) return N.lo; }
        if (abs(u) < 0.36 && v < 0.6 && v > -1) return N.lo;
        if (abs(v + 2.2 + (u - 0.4) * (u - 0.4) * 0.16) < 0.34 && abs(u) < 1.7) return 0x3a2818;
      }
      return dz > 0.5 ? N.bone : dx < -0.3 ? N.hi : dz < -0.7 ? N.lo : N.bone;
    }, 2.3);
    return f.done({ whole: true });
  },
};

/* ------------------------------ the Larder Door ------------------------------ */

function gristleshield() {
  const f = forge({ K: 2, x: 27, y: [-1, 21], z: [-44, 42] });
  const plank = (x) => floor((x + 24) / 8), foot = (x) => { const i = plank(x), u = wrapT(x + 24, 8) / 8; return 25 + hash3(i, 1, 0, 71) * 9 - abs(u - 0.3 - hash3(i, 2, 0, 71) * 0.4) * 11 - (wrapT(x, 2.7) < 0.9 ? 2.4 : 0); };
  const bars = (x, z) => abs(wrapT(x + 2.2, 4.4) - 2.2) < 0.8 || abs(z + 11) < 0.8;
  f.fill(-21, 0, -36, 21, 10, 36, (x, y, z) => {
    const ax = abs(x), arch = z < -24 ? hypot(ax * 0.62, (z + 24)) - 12.4 : -9, d = min(20 - ax, -arch), e = min(d, foot(x) - z);
    if (e < 0) return null;
    const win = max(ax - 8.6, abs(z + 11) - 8.2), seam = abs(wrapT(x + 24, 8) - 4) > 3.6, band = abs(z + 25) < 2.1 || abs(z - 13) < 2.1;
    const base = 6 + (band ? 1.2 : 0) + (win < 2.4 && win > 0 ? 1.6 : 0) - (seam && !band && win > 2.4 ? 0.9 : 0);
    if (win < 0) {
      // The grating, and what is on the other side of it.
      if (bars(x, z)) return y > 7 ? null : y > 5 ? (y > 6.2 ? met(I.hi) : iron(x, y, z)) : null;
      if (y > 3) return null;
      if (y < 1.2) return OAK.lo;
      for (const k of [-1, 1]) { const u = (x - k * 3.9 - 0.4) / 2.4, v = (z + 13.8 + k * 0.5) / 1.9, r = hypot(u, v); if (r < 0.34) return 0x120805; if (r < 0.8) return brine(1.05 - r * 0.6); if (r < 1.1) return 0x5a2a12; }
      const smile = abs(z + 7 - (x / 8) ** 2 * -2.6); if (smile < 1 && abs(x) < 6.4) return wrapT(x, 1.9) < 0.6 ? 0x1a0c08 : N.hi;
      return y > 2 && hypot(x / 9, (z + 11) / 9) < 0.86 ? 0x2c1a12 : 0x140c0a;
    }
    if (y > base) return null;
    if (y < base - 1.4) return e < 1.4 && z > 14 ? OAK.split : OAK.lo;
    if (win < 2.4) return hypot(wrapT(x + 4, 8) - 4, 0) < 0.9 && abs(abs(z + 11) - 9.4) < 0.9 ? met(I.white) : win < 0.7 || win > 1.8 ? met(I.hi) : iron(x, y, z);
    if (band) { const s = min(abs(abs(z + 25) - 2.1), abs(abs(z - 13) - 2.1)); return s < 0.6 ? met(I.hi) : iron(x, y, z); }
    if (d < 1.1) return OAK.hi;
    if (seam) return OAK.deep;
    if (foot(x) - z < 2.4) return OAK.split;
    const g = sin(x * 1.9 + plank(x) * 5 + sin(z * 0.16 + plank(x)) * 1.6);
    return tone(g > 0.72 ? OAK.hi : g < -0.72 ? OAK.lo : OAK.oak, 0.92 + hash3(plank(x), 3, 0, 71) * 0.2);
  });
  for (const z of [-25, 13]) for (const x of [-16, -6.4, 6.4, 16]) f.orb(x, 7.4, z, 1.9, 1.6, 1.9, (dx, dy, dz) => met(dz < 0 ? I.white : I.hi));
  // A rail along the top of it, and the hooks. There is one missing.
  f.tube([[-20.6, 8.8, -30], [20.6, 8.8, -30]], 1.7, (t, q, x, y, z) => met(z < -30.4 ? I.white : I.hi), { curve: false });
  for (const x of [-17, 17]) f.block(x, 7, -30, 1.8, 3.4, 2.4, (X, y, z, e) => met(e < 0.6 ? I.hi : I.iron), 0.6);
  for (const [i, x] of [-13, -6.6, 6.4, 13].entries()) { const l = i & 1 ? 1.2 : 0; f.fill(x - 3, 5.4, -33, x + 3, 12, -27, (X, y, z) => (hypot(hypot(y - 8.8, z + 30) - 2.5, X - x) < 0.9 ? met(I.mid) : null)); hook(f, [[x, 11, -29], [x, 12, -25 + l], [x + 2.6, 13, -20 + l], [x + 5, 14.4, -22 + l], [x + 4.6, 15, -25 + l]], 1.35); }
  // The cleaver, where it was left.
  const ang = 0.62, c = cos(ang), s = sin(ang);
  f.fill(-10, 3, 0, 26, 19, 40, (x, y, z) => {
    // u along the blade, w out from the door.
    const dx = x - 7, dz = z - 21, u = dx * c - dz * s, n = dx * s + dz * c, w = y - 4;
    if (abs(n) > 1.15 || u < -9 || u > 7.6 || w > 11.6 || w < 0) return null;
    if (hypot(u + 6, w - 8.8) < 1.3) return null;
    return w > 10.7 || u > 6.8 || u < -8.2 ? met(I.hi) : w < 4.4 ? met(I.white) : w < 6 ? met(I.edge) : iron(x, y, z, 1.1);
  });
  const h = (u, w) => { const dx = u * c, dz = -u * s; return [7 + dx, 4 + w, 21 + dz]; };
  f.tube([h(6.4, 8.6), h(11, 8.8), h(19, 9.4)], [1.9, 2.3], (t) => (t < 0.24 ? met(I.hi) : wrapT(t * 11, 1) < 0.3 ? T.lo : T.hi), { curve: false });
  f.orb(...h(19.6, 9.5), 2.4, 2.4, 2.4, met(I.mid));
  // And a split running down from it.
  f.fill(-8, 4.6, 24, 6, 7, 36, (x, y, z) => (abs(x - 2 + (z - 24) * 0.5 + sin(z) * 0.6) < 0.6 && f.has(x, y, z) ? 0 : null));
  return f.done({ whole: true });
}

/** The Cook's Ring: plain, thick, and it has been through the wash. */
const gristlering = () => finger((a, r, z) => {
  const e = 5.4 - abs(z), t = 17.2 - (abs(z) / 5.4) ** 4 * 2;
  if (r > t) return null;
  if (r < 13.2) return met(P.lo);
  // Two scratches and a dent: it was not kept for best.
  if (r > t - 1 && (abs(z - 1 - sin(a * 2) * 1.6) < 0.4 && a > 2 && a < 3.4)) return met(P.lo);
  return met(e < 1 ? P.hi : abs(z) > 3.6 ? P.pewter : wrapT(a * 1.2, 1) < 0.14 ? P.hi : abs(z) < 2.4 ? P.pewter : P.lo);
}, (f) => {
  f.block(0, 17.6, 0, 8, 2.4, 5, (x, y, z, e) => met(e < 0.8 ? P.white : P.pewter), 2);
  // The knife and the spoon, crossed.
  f.tube([[-7, 17.6, 1.4], [3, 29, 1.4]], [2, 1.5], (t) => (t < 0.72 ? (wrapT(t * 7, 1) < 0.24 ? N.lo : N.hi) : met(P.white)), { curve: false });
  f.fill(1, 26, 0, 17, 44, 3, (x, y, z) => { const u = (x - 3) * 0.66 + (y - 29) * 0.75, v = (x - 3) * 0.75 - (y - 29) * 0.66, w = 2.6 * min(1, (15.4 - u) / 5); return u < 0 || u > 15.4 || v < -1.4 || v > w || abs(z - 1.4) > 0.95 ? null : met(v > w - 1 ? P.white : v < -0.6 ? I.mid : P.hi); });
  f.tube([[7, 17.6, -1.4], [-7.4, 34, -1.4]], [1.8, 1.4], (t, q, x, y, z, side) => met(side > 0 ? P.white : P.hi), { curve: false });
  f.orb(-10, 37.4, -1.4, 4.4, 5.4, 2, (dx, dy, dz) => met(hypot(dx, dy) > 0.74 ? P.white : abs(dz) > 0.2 ? (dx + dy > 0.1 ? P.pewter : P.lo) : P.hi));
  f.orb(0.2, 26, 0, 2.9, 2.7, 3.1, (dx, dy) => (wrapT((dx - dy) * 2.6, 1) < 0.26 ? T.lo : T.hi));
}, { half: 5.4, r1: 17.2, high: 48, wide: 30 });

const swing = (b, t) => ({ b: [0, 0, b], t: [0, 0, t], col: 0xc8502c, hot: 0xffe6c0 });
export const larder = {
  weapons,
  shields: { gristleshield },
  rings: { gristlering },
  trails: { lardersword: swing(0.4, 1.43), larderhammer: swing(0.64, 0.98), larderhammer_twohand: swing(1.1, 1.55), larderdagger: swing(0.12, 0.68) },
};
