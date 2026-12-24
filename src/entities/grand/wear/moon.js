import { hash3 } from '../../../engine/voxel.js';
import { forge, lit, met, tone, lerp, prof, disc, less, smooth, wraps, ring } from '../../forgeKit.js';
import { GRAIN, piece, trunk, dome, fingers, stand } from '../../regalia.js';
import { C, step, wrapT } from '../castleKit.js';
import { necklace } from '../trinkets.js';

/**
 * What comes of Lupharr, the wolf kept in the kennels of Castle Sangrave (src/data/sangraveGear.js): the Moonbound Pelts,
 * the claw he had to spare and the collar that did not hold him. Grey fur in heavy locks, dark at the root and silver at
 * the tip, black hunting leather, broken silver chain, and a stone with the moon in it.
 */
const TAU = Math.PI * 2;
/** Fur from the root of a lock to its tip. */
const FUR = [0x2b2e3a, 0x4f5567, 0x7d8398, 0xa3a9bc, 0xeef1fb];
/** Black leather, and the claws. */
const HIDE = { lo: 0x121117, base: 0x23212b, mid: 0x373441, hi: 0x565263 };
const CLAW = { lo: 0x0d0c11, mid: 0x26242d, hi: 0x4d4a58, edge: 0xe4e9f4 };
const LINK = { lo: 0x4e556e, mid: C.silverMid, hi: 0xf0f3fd };
/** The moon in a stone, by how near the middle of it. */
const moonlight = (h) => lit(h > 0.8 ? 0xffffff : h > 0.55 ? 0xdde7ff : h > 0.28 ? 0xaec2ff : 0x8199ea);

/** Short fur on a surface: broad strokes lying down it, `u` across and `z` up. */
const fur = (u, z, k = 1) => {
  const c = Math.floor(u / 3.4), v = wrapT(z + hash3(c, 0, 0, 31) * 9, 9) / 9;
  const q = Math.abs(wrapT(u, 3.4) / 3.4 - 0.5) * 2;
  return tone(v + q * 0.16 < 0.2 ? FUR[3] : v > 0.9 ? FUR[1] : FUR[2], k);
};
/** Fur from the root of a lock (0) to its tip (1); every other lock is the paler. */
const strand = (t, k = 1, pale = 0) => tone(FUR[t > 0.8 ? 4 : t > 0.34 ? 2 + pale : t > 0.2 ? 1 : 0], k);
/** One lock on its own, from its root through its bend to its point. */
const lock = (f, pts, r = 3, k = 1, pale = 0) => f.tube(pts, (t) => 0.4 + r * (1 - t ** 1.6), (t) => strand(0.3 + t * 0.7, k, pale));
/**
 * A fall of long fur round a limb or a body, from `z1` down to about `z0`: it rounds out from `r0` to `r1` over the first
 * `turn` of the way, and hangs straight below that in `n` pointed locks, no two the same. `rx`, `ry` stretch it, `gap(a)`
 * leaves some of it out and `dark(a)` says how dark it is there; the angle is 0 at +x.
 */
function fall(f, { x = 0, y = 0, z1, z0, r0, r1, n = 8, rx = 1, ry = 1, inner = 3, turn = 0.32, seed = 1, gap = null, dark = null }) {
  const cut = Array.from({ length: n + 1 }, (_, i) => (i === 0 || i === n ? i : i + (hash3(i, seed, 0, 41) - 0.5) * 0.5) / n);
  const long = cut.map((_, i) => 0.84 + hash3(i, seed, 1, 42) * 0.32), lean = cut.map((_, i) => (hash3(i, seed, 2, 43) - 0.5) * 0.6);
  const h = z1 - z0, R = r1 + 2;
  f.fill(x - R * rx, y - R * ry, z0 - h * 0.18, x + R * rx, y + R * ry, z1, (px, py, pz) => {
    const dx = (px - x) / rx, dy = (py - y) / ry, r = Math.hypot(dx, dy), t = (z1 - pz) / h;
    if (t < 0 || r > R || r < r0 - inner) return null;
    const a = Math.atan2(dy, dx);
    if (gap && gap(a)) return null;
    const p = a / TAU + 0.5;
    let i = 0;
    while (i < n - 1 && p >= cut[i + 1]) i++;
    const s0 = ((p - cut[i]) / (cut[i + 1] - cut[i]) - 0.5) * 2, s = Math.abs(s0 - lean[i] * Math.max(0, t - 0.4) * (1 - Math.abs(s0)));
    const end = long[i] * (1.04 - s * 0.72);
    if (t > end || r > lerp(r0, r1, Math.sin(Math.min(1, t / turn) * Math.PI * 0.5)) + 2 * (1 - s * s) - 0.6) return null;
    const v = t / long[i];
    return strand(s > 0.8 && v > 0.3 ? 0.26 : v, dark ? dark(a) : 1, i & 1);
  });
}
/** Supple black leather: `u` across, `z` up it. */
const leather = (u, z, k = 1) => {
  const f = Math.sin(u * 0.55 + Math.sin(z * 0.16 + 0.8) * 1.1);
  return tone(f > 0.7 ? HIDE.mid : f < -0.7 ? HIDE.lo : HIDE.base, step(k));
};
/** A claw: black, and honed bright along the inside of the hook (`side` as the tube gives it, `way` which one is in). */
const claw = (way = 1) => (t, q, x, y, z, side) => (side * way > 0 && q > 0.5 && t > 0.14 ? met(t > 0.3 ? CLAW.edge : 0x9aa0b2) : t > 0.86 ? CLAW.hi : side * way < 0 && q > 0.62 ? CLAW.mid : CLAW.lo);

/**
 * A silver chain along `pts`, link by link: one lying flat, then one on edge. `r` is half a link's width; `out` the way
 * it stands off what it lies on, a direction or one worked out from the point.
 */
export function links(f, pts, r, { out = [0, -1, 0], cols = LINK, wire = 0.36, every = 2.3 } = {}) {
  const P = smooth(pts, 18), w = r * wire;
  let acc = r * every, n = 0;
  for (let i = 1; i < P.length; i++) {
    const [a, b] = [P[i - 1], P[i]], d = b.map((v, k) => v - a[k]), l = Math.hypot(...d) || 1;
    acc += l;
    if (acc < r * every) continue;
    acc = 0;
    const flat = !(n++ & 1), t = d.map((v) => v / l), o0 = typeof out === 'function' ? out(b) : out;
    let s = [t[1] * o0[2] - t[2] * o0[1], t[2] * o0[0] - t[0] * o0[2], t[0] * o0[1] - t[1] * o0[0]];
    const sl = Math.hypot(...s) || 1;
    s = s.map((v) => v / sl);
    const o = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]];
    const m = r * 1.9;
    f.fill(b[0] - m, b[1] - m, b[2] - m, b[0] + m, b[1] + m, b[2] + m, (x, y, z) => {
      const p = [x - b[0], y - b[1], z - b[2]];
      const u = p[0] * t[0] + p[1] * t[1] + p[2] * t[2], v = p[0] * s[0] + p[1] * s[1] + p[2] * s[2], h = p[0] * o[0] + p[1] * o[1] + p[2] * o[2];
      const e = Math.hypot(Math.max(0, Math.abs(u) - r * 0.72), flat ? v : h) - r * 0.66;
      if (Math.hypot(e, flat ? h : v) > w) return null;
      return met(h < -w * 0.3 || e < -w * 0.62 ? cols.lo : h > w * 0.24 ? cols.hi : cols.mid);
    });
  }
}

/** A round stone in a silver setting, facing out of -y. */
const moonstone = (f, x, y, z, r) => {
  f.orb(x, y + 0.6, z, r + 1.5, 1.9, r + 1.5, (dx, dy, dz) => met(Math.hypot(dx, dz) > 0.86 ? LINK.mid : LINK.hi), 2.4);
  f.orb(x, y, z, r, r * 0.72, r, (dx, dy, dz) => moonlight(1.06 - Math.hypot(dx + 0.24, dz - 0.26) * 0.86));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.785; f.orb(x + Math.cos(a) * r * 1.02, y - r * 0.3, z + Math.sin(a) * r * 1.02, 0.95, 1.2, 0.95, met(LINK.hi)); }
};

const pelt = {
  helm: [['head', () => {
    const f = piece(1.1, 25, [-24, 34], [-17, 40]);
    // The hood is his scalp, open under the jaw.
    const open = (ax, z) => Math.hypot(ax / 9.8, (z - 7) / (z < 7 ? 13.4 : 12));
    dome(f, -7, 15, 32, 14.4, 15.8, 16.4, (p) => {
      const o = open(Math.abs(p.x), p.z);
      if (p.front && o < 1) return null;
      return p.front && o < 1.14 ? FUR[0] : fur(p.u, p.z, Math.abs(p.x) < 5 ? 0.78 : 1);
    }, { core: FUR[0], crown: 2.3 });
    f.fill(-10, -19, -8, 10, -2, 19.4, (x, y, z) => (open(Math.abs(x), z) < 0.99 ? 0 : null));
    // His pelt from the crown down, in two falls, the longer on the shoulders.
    const face = (w) => (a) => Math.abs(wrapT(a + Math.PI / 2 + Math.PI, TAU) - Math.PI) < w, spine = (a) => (Math.abs(a - Math.PI / 2) < 0.3 ? 0.74 : 1);
    fall(f, { z1: 28, z0: 6, r0: 9.4, r1: 15.6, turn: 0.5, ry: 1.12, n: 10, seed: 3, gap: face(1.15), dark: spine });
    fall(f, { z1: 11, z0: -11, r0: 13, r1: 17.4, ry: 1.12, n: 12, seed: 5, gap: face(0.8), dark: spine });
    for (const k of [-1, 1]) for (const [y, z, l] of [[-12.4, 15, 12], [-12.8, 7, 13.4], [-11.6, -1, 12]]) lock(f, [[k * 11, y, z], [k * 15.2, y - 1.6, z - l * 0.42], [k * 16.4, y + 1.6, z - l]], 3.2);
    // The mane, standing up along the middle of it.
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) { const a = 0.02 + i * 0.34 + (k > 0 ? 0.1 : 0), y = Math.sin(a) * 14.6, z = 14 + Math.cos(a) * 16.6; lock(f, [[k * 1.4, y, z], [k * 3, y + 4.6 + i * 0.4, z + 4.4 - i * 0.6], [k * 3.6, y + 12, z + 3.6 - i * 2]], 3, 0.78, k > 0 ? 1 : 0); }
    return stand(f);
  }], ['head', () => {
    const f = piece(1.5, 17, [-36, 8], [2, 50]);
    // The upper jaw for a brow: a long muzzle, the lip drawn up off the teeth.
    const wide = prof([0, 11.4], [0.34, 8], [0.8, 5.6], [1, 4.6]), hi = prof([0, 31], [0.3, 27], [0.86, 24.4], [1, 23]), lo = prof([0, 16.8], [0.5, 17.4], [1, 18]);
    f.fill(-12, -33, 15, 12, -10, 32, (x, y, z) => {
      const t = (-11 - y) / 21;
      if (t < 0 || t > 1) return null;
      const w = wide(t), a = hi(t), b = lo(t), c = (a + b) / 2;
      if ((Math.abs(x) / w) ** 2.8 + (Math.abs(z - c) / ((a - b) / 2)) ** 2.8 > 1) return null;
      if (z < b + 0.9) return 0x5a2c34;
      if (z < b + 2.2) return 0x1c1a21;
      const ax = Math.abs(x);
      if (z > c + 1 && ax < 2.3) return FUR[1];
      return ax > w * 0.7 && z < c + 1 ? FUR[4] : wrapT(-y * 0.12 + ax * 0.1, 1) < 0.2 ? FUR[2] : FUR[3];
    });
    f.orb(0, -32, 22.4, 3.7, 2.8, 2.7, (dx, dy, dz) => (Math.abs(Math.abs(dx) - 0.46) < 0.2 && dz < 0.1 && dy < -0.2 ? 0x000001 : dz > 0.45 ? 0x4a4757 : 0x16141b), 2.4);
    for (const k of [-1, 1]) {
      // Teeth: a row of small ones, one long one before, and one behind that comes down past the eye.
      for (let i = 0; i < 5; i++) { const t = 0.3 + i * 0.13, y = -11 - t * 21, x = k * wide(t) * 0.84; f.tube([[x, y, lo(t) + 0.8], [x, y - 0.3, lo(t) - 2.7]], [1.15, 0.35], C.boneHi, { curve: false }); }
      f.tube([[k * 4.1, -29.6, 18.6], [k * 4.6, -30.8, 14.4], [k * 4.2, -30.2, 10.6]], [1.55, 0.35], (t) => (t > 0.3 ? 0xfffaf0 : C.boneHi));
      f.tube([[k * 9.6, -15.6, 18.4], [k * 10.9, -18, 11.6], [k * 9.8, -17.8, 4.4]], [2, 0.35], (t) => (t > 0.3 ? 0xfffaf0 : C.boneHi));
      // The eye, shut to a slit, with the moon still in it, and the brow drawn down over it.
      f.fill(k > 0 ? 2.6 : -12.6, -21, 21.4, k > 0 ? 12.6 : -2.6, -12.4, 30, (x, y, z) => {
        const u = Math.abs(x) - 7.6, v = z - 25.6 - u * 0.42, d = Math.hypot(u / 4.5, v / 2.4), s = y + 17.4 - Math.abs(u) * 0.5;
        if (d > 1 || s < 0 || s > 2.6) return null;
        return Math.hypot(u / 3.5, v / 1.15) < 1 ? moonlight(0.95 - Math.abs(u) * 0.14) : 0x100f14;
      });
      f.tube([[k * 2.6, -20.4, 26.4], [k * 7, -18.4, 29.4], [k * 11.4, -13.6, 30.2]], [1.9, 0.9], (t) => (t < 0.24 ? FUR[2] : t < 0.8 ? FUR[3] : FUR[1]));
      // Ears up, dark in the cup.
      f.tube([[k * 8.6, 2, 27], [k * 11.4, 1.6, 36], [k * 13.4, 3, 47.6]], (t) => lerp(6, 0.5, t ** 1.15), (t, q, x) => (t > 0.82 ? FUR[1] : (x - k * 11) * k > 1.4 ? FUR[3] : FUR[2]), { flat: 0.42 });
      f.tube([[k * 9, -0.9, 28.4], [k * 11.4, -1, 35.6], [k * 13, 0.6, 43.6]], (t) => lerp(4, 0.4, t ** 1.1), (t) => (t < 0.4 ? 0x2a2229 : 0x4d3d47), { flat: 0.34 });
      lock(f, [[k * 6.4, -1.8, 29], [k * 9.2, -3.4, 33.6], [k * 11, -3, 40]], 2.4);
    }
    // A silver crescent, set between the ears.
    const moon = less(disc(0, 38.6, 7.6), disc(0, 42.2, 6.5));
    f.slab(-9, 29, 9, 48, moon, (d) => 0.7 + Math.min(0.9, d * 0.5), (d) => met(d < 0.9 ? LINK.hi : LINK.mid), { cy: -5.6 });
    f.block(0, -5.6, 31.4, 2.4, 2, 2, (x, y, z, e) => met(e < 0.7 ? LINK.hi : LINK.mid), 0.7);
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(1.1, 29, [-28, 28], [-15, 45]);
    // A jerkin of black leather, laced up the front with silver cord.
    trunk(f, 0, 38, prof([0, 16.4], [9, 15.8], [25, 17], [33, 17], [38, 13]), prof([0, 14.6], [9, 14.2], [23, 15.6], [32, 14.6], [38, 11.6]), prof([0, 14.6], [9, 13.8], [26, 14.8], [38, 11.2]), (p) => {
      const ax = Math.abs(p.u), z = p.z;
      if (z < 8.4) return z < 1.6 || z > 7.2 ? HIDE.hi : wrapT(p.u + 2, 4) < 1.2 && Math.abs(z - 4.4) < 0.8 ? met(LINK.hi) : HIDE.lo;
      if (p.front) {
        if (ax < 2.4) { const s = wrapT(z, 4.4) / 4.4, c = Math.abs(ax - Math.abs(s - 0.5) * 4.6); return c < 0.6 ? met(LINK.hi) : 0x0d0c11; }
        if (ax < 3.6) return wrapT(z, 4.4) < 1.5 ? met(LINK.mid) : HIDE.hi;
      }
      const seam = Math.abs(ax - 10.6 + (z - 20) * 0.1);
      if (seam < 0.5) return HIDE.lo;
      if (seam < 1.3) return wrapT(z, 2.6) < 1.3 ? 0x8d8a9a : HIDE.base;
      return leather(p.u, z, ax < 10.6 ? 1.12 : 0.95);
    }, { core: HIDE.lo });
    // The buckle, a crescent of its own.
    f.block(0, -15.2, 4.4, 5, 1.6, 4.4, (x, y, z, e) => met(e < 1.1 ? LINK.hi : LINK.mid), 1.2);
    f.fill(-4, -18, 1, 4, -15.6, 8, (x, y, z) => { const d = Math.hypot(x, z - 4.4), e = Math.hypot(x - 1.3, z - 5.2); return d < 2.8 && e > 2.2 && y > -17.4 ? met(LINK.hi) : d < 2.9 && y > -16.8 ? met(LINK.lo) : null; });
    // Skirts of the jerkin, slit, with fur under the belt.
    trunk(f, -11, 1, (z) => 16.8 - z * 0.26, (z) => 15 - z * 0.22, (z) => 14.8 - z * 0.24, (p) => {
      const q = wrapT(p.ang / TAU * 8 + 0.5, 1), e = p.z + 10 + Math.abs(q - 0.5) * 3;
      if (e < 0 || q < 0.03 || q > 0.97) return null;
      return e < 1.2 ? HIDE.hi : e < 2 ? HIDE.lo : leather(p.u, p.z, 1.04);
    }, { inner: 1.8 });
    // The mantle: his shoulders over the wearer's, in two falls.
    const spine = (a) => (Math.abs(a - Math.PI / 2) < 0.34 ? 0.74 : 1), front = (w) => (a) => Math.abs(a + Math.PI / 2) < w;
    trunk(f, 29, 42, prof([29, 18], [36, 15], [42, 11]), prof([29, 15.4], [36, 13.4], [42, 10.6]), prof([29, 16.4], [36, 14], [42, 10.6]), (p) => (p.front && Math.abs(p.x) < 9 - (p.z - 29) * 0.4 ? null : fur(p.u, p.z)), { inner: 5.4, pow: 2.3 });
    fall(f, { z1: 34, z0: 14, r0: 16, r1: 20.4, turn: 0.4, ry: 0.86, n: 13, seed: 8, gap: front(0.74), dark: spine });
    fall(f, { z1: 43, z0: 26, r0: 9, r1: 18.4, turn: 0.6, ry: 0.88, n: 11, seed: 9, gap: front(0.52), dark: spine });
    return stand(f);
  }], ['chest', () => {
    const f = piece(1.8, 21, [-26, -7], [-12, 41]);
    // The chain he broke, crossed over the breast, with one end of it hanging, and the stone where it should have locked.
    for (const k of [-1, 1]) {
      links(f, [[k * 15.6, -11, 38], [k * 12, -17.6, 34], [k * 6, -19, 28.6], [k * 1.6, -19.6, 24]], 2.5);
      links(f, [[k * 3, -18.6, 20], [k * 9, -17.2, 14.4], [k * 15.4, -12.4, 9.8]], 2.5);
    }
    links(f, [[0.4, -20, 17], [1.2, -19.6, 11.4], [0.6, -19, 3], [0.8, -18.8, -4]], 2.5);
    f.tube([[-1, -18.8, -4.6], [-2.2, -19, -7.8], [0.6, -19, -10], [3.6, -18.8, -8.2]], 0.9, met(LINK.hi));
    moonstone(f, 0, -20.4, 22, 4.6);
    return stand(f);
  }], ['back', () => {
    const f = piece(1.1, 25, [8, 30], [-13, 42]);
    // What is left of his back, down the wearer's: darkest along the spine, ragged where it was cut.
    const hang = (z1, z0, w0, w1, y, n, seed) => {
      const h = z1 - z0;
      f.fill(-w1 - 1, 8, z0 - h * 0.2, w1 + 1, 30, z1, (x, py, z) => {
        const t = (z1 - z) / h, w = lerp(w0, w1, Math.min(1, t)), p = ((x / w + 1) / 2) * n, i = Math.floor(p);
        if (t < 0 || i < 0 || i >= n) return null;
        const q = Math.abs(p - i - 0.5) * 2, end = (0.84 + hash3(i, seed, 0, 44) * 0.34) * (1.04 - q * 0.66), m = ((i + 0.5) / n) * 2 - 1;
        const s = y - m * m * 5 + Math.min(1, t / 0.32) * 1.6 + 1.8 * (1 - q * q);
        if (t > end || py > s || py < s - 4) return null;
        const v = t / (0.84 + hash3(i, seed, 0, 44) * 0.34);
        return py < y - m * m * 5 - 1.4 ? 0x8a7468 : strand(q > 0.8 && v > 0.3 ? 0.26 : v, Math.abs(m) < 0.2 ? 0.76 : 1, i & 1);
      });
    };
    hang(16, -9, 11, 10, 15.2, 4, 1); hang(39, 10, 12, 17.4, 16.6, 5, 4);
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(1, [-14, 24], [-22, 24], [-23, 17]);
    // A sleeve of leather, and two falls of fur over it.
    f.lathe(-18, 6, prof([-18, 9.8], [-6, 10.8], [6, 11]), (z, a, q, x) => (x < -9.4 || (q < 0.8 && z < -2) ? null : z < -16.6 ? HIDE.hi : leather(a * 10, z)), { cx: 1, cy: 1 });
    const inside = (a) => Math.cos(a) < -0.7;
    f.lathe(4, 14, prof([4, 11.4], [9, 9.8], [12, 6.4], [14, 2]), (z, a, q, x) => (x < -9.4 ? null : FUR[2]), { cx: 1, cy: 1 });
    fall(f, { x: 1, y: 1, z1: 4, z0: -14.4, r0: 11.6, r1: 14.4, n: 10, seed: 11, gap: inside });
    fall(f, { x: 1, y: 1, z1: 15.4, z0: -4.4, r0: 2, r1: 14.6, turn: 0.62, n: 9, seed: 12, gap: inside });
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, [-15, 20], [-15, 17], [-26, 8]);
    f.lathe(-14.6, 1, prof([-14.6, 8.8], [-8, 9], [1, 9.8]), (z, a, q) => {
      if (q < 0.74) return null;
      const u = wrapT(a * 9, 7);
      return z > -9 && z < -2.6 && u < 0.9 ? HIDE.hi : leather(a * 9, z, 1.06);
    }, { cy: 1 });
    // Fur at the elbow.
    fall(f, { y: 1, z1: 5, z0: -8.4, r0: 9.4, r1: 12.2, n: 10, seed: 14 });
    // The shackle, still locked, and what is left of the chain on it.
    f.lathe(-15.4, -9.4, 10.4, (z, a, q) => (q < 0.8 ? null : z < -14.4 || z > -10.4 ? met(LINK.hi) : wrapT(a * 1.273 + 0.5, 1) < 0.13 ? met(LINK.lo) : met(LINK.mid)), { cy: 1 });
    for (const a of [0.785, 2.356, -0.785, -2.356]) f.orb(Math.cos(a) * 10.2, 1 + Math.sin(a) * 10.2, -12.4, 1.5, 1.5, 1.5, (dx, dy, dz) => met(dz > 0 ? 0xffffff : LINK.mid));
    f.block(10.8, 1, -12.4, 1.9, 3.4, 2.9, (x, y, z, e) => (x > 12 && Math.hypot(y - 1, z + 12) < 1.1 ? 0x0d0c11 : met(e < 0.8 ? LINK.hi : LINK.mid)), 0.8);
    links(f, [[12.4, 1, -14.8], [14.6, 1, -18.4], [14, 1, -25]], 1.9, { out: [1, 0, 0] });
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, [-12, 20], [-10, 13], [-27, 3]);
    fingers(f, (t, i, e) => (Math.abs(t - 0.32) < 0.05 ? HIDE.hi : e > 0.78 ? HIDE.lo : t > 0.8 ? HIDE.mid : HIDE.base), 2.15);
    f.lathe(-7.4, 0.8, prof([-7.4, 7.2], [-4, 8.2], [0.8, 8.4]), (z, a, q, x) => (x < 1.2 ? null : z > -0.8 ? HIDE.hi : leather(a * 8, z, 1.1)), { cy: 1 });
    // Four claws, bound across the knuckles with silver wire.
    f.block(9.8, 1.25, -5.4, 1.5, 9.6, 2.7, (x, y, z, e) => (Math.abs(z + 5.4) < 0.7 ? HIDE.hi : e < 0.7 ? HIDE.mid : HIDE.lo), 0.9);
    for (let i = 0; i < 4; i++) {
      const y = -5.2 + i * 4.3, l = i === 1 || i === 2 ? 1 : 0.88;
      f.tube([[9.6, y, -4], [13.6, y, -8.4], [15.4, y, -15 * l], [11.6, y, -24 * l]], (t) => lerp(2.05, 0.35, t ** 1.3), claw(1));
      f.lathe(-6.8, -4.2, 2.6, (z) => met(wrapT(z, 1.3) < 0.5 ? LINK.lo : LINK.hi), { cx: 11, cy: y });
    }
    return stand(f);
  }]],
  legs: [['chest', () => {
    const f = piece(1.1, 17, [10, 33], [-46, 6]);
    // The tail.
    const P = [[0, 14.4, 2], [1, 20, -4], [3.4, 23.4, -15], [4.4, 23.6, -28], [1.4, 25, -40]];
    f.tube(P, prof([0, 2.8], [0.3, 4], [0.66, 4.8], [0.9, 3.4], [1, 1.2]), (t) => (t > 0.8 ? FUR[4] : t > 0.5 ? FUR[3] : FUR[2]));
    const S = smooth(P, 8);
    for (let i = 0; i < 12; i++) {
      const t = 0.06 + (i / 12) * 0.78, a = i * 2.4, q = S[Math.round(t * (S.length - 1))], c = Math.cos(a), s = Math.sin(a);
      lock(f, [[q[0] + c * 2, q[1] + s * 2, q[2] + 2], [q[0] + c * 6, q[1] + s * 5.4, q[2] - 3], [q[0] + c * 5.4, q[1] + s * 5, q[2] - 11]], 2.8, s > 0.6 ? 0.8 : 1);
    }
    return stand(f);
  }], ['thigh', () => {
    const f = piece(1.1, [-17, 21], [-19, 20], [-32, 7]);
    f.lathe(-31, 3, prof([-31, 10.6], [-14, 11], [3, 11]), (z, a, q) => {
      if (q < 0.8) return null;
      // Straps round it, one to a buckle.
      const s = Math.abs(wrapT(z + 31, 7.2) - 3.6);
      return z < -14 && s < 1.7 ? (s > 1 ? HIDE.lo : HIDE.hi) : leather(a * 11, z, 1.05);
    }, { cx: 1, cy: 0.6 });
    for (const z of [-20.2, -27.4]) {
      f.block(12, 0.6, z, 1.4, 3.3, 3, (x, y, q, e) => (Math.abs(y - 0.6) < 1.7 && Math.abs(q - z) < 1.4 ? (Math.abs(y - 0.6) < 0.5 ? met(LINK.hi) : HIDE.lo) : met(e < 0.7 ? 0xffffff : LINK.mid)), 0.6);
    }
    // Fur over the thigh, longest outside.
    fall(f, { x: 1, y: 0.6, z1: 4, z0: -14.4, r0: 11, r1: 13.4, n: 10, seed: 16, gap: (a) => Math.cos(a) < -0.8 });
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-14, 16], [-18, 15], [-24, 8]);
    f.lathe(-22.4, 3, prof([-22.4, 10], [-10, 10.8], [3, 10.6]), (z, a, q) => {
      if (q < 0.78) return null;
      const c = wrapT(z, 5) / 5, u = Math.abs(a + Math.PI / 2) * 10;
      return u < 3 && z < -6 ? (Math.abs(u - Math.abs(c - 0.5) * 5.4) < 0.6 ? met(LINK.hi) : HIDE.lo) : leather(a * 10, z, 1.02);
    }, { cx: 1, cy: 0.6 });
    // A pad on the knee, and a moon on the pad.
    f.orb(1, -7.4, -0.6, 8.4, 6.4, 7.4, (dx, dy, dz) => (dy > 0.3 ? null : Math.hypot(dx, dz) > 0.84 ? HIDE.hi : HIDE.base), 2.4);
    f.fill(-6, -17, -7, 8, -9, 6, (x, y, z) => { const d = Math.hypot(x - 1, z + 0.6), e = Math.hypot(x - 1, z - 1.7); const s = y + 14.4 - d * d * 0.05; return d < 4.8 && e > 4 && s > 0 && s < 2.4 ? met(d > 3.9 ? LINK.hi : LINK.mid) : null; });
    return stand(f);
  }]],
  boots: [['knee', () => {
    const f = piece(1.1, [-18, 20], [-19, 20], [-29, -1]);
    // Fur to the calf, tied round with the chain.
    fall(f, { x: 1, y: 0.6, z1: -10, z0: -25, r0: 11.4, r1: 13.4, n: 10, seed: 17, dark: () => 0.74 });
    fall(f, { x: 1, y: 0.6, z1: -3.6, z0: -16.6, r0: 10.8, r1: 13.2, n: 10, seed: 18, dark: () => 0.74 });
    const wound = []; for (let i = 0; i <= 26; i++) { const a = (i / 26) * TAU * 1.5 - 1.2; wound.push([1 + Math.cos(a) * 14.2, 0.6 + Math.sin(a) * 14.2, -11.6 - (i / 26) * 6]); }
    links(f, wound, 2.1, { out: ([x, y]) => { const l = Math.hypot(x - 1, y - 0.6) || 1; return [(x - 1) / l, (y - 0.6) / l, 0]; } });
    return stand(f);
  }], ['foot', () => {
    const f = piece(GRAIN.limb, [-13, 16], [-25, 14], [-10, 5]);
    // A paw: four toes, and a black claw to each.
    f.fill(-10, -18, -8.4, 12, 12, 4, (x, y, z) => {
      const u = x - 1, h = y < -3 ? 2.6 + (y + 3) * 0.34 : 3.4, w = 9.2 + (y < -4 ? 0.7 : 0);
      const q = (Math.abs(u) / w) ** 3 + (y < -8 ? ((y + 8) / 9) ** 2 : y > 5 ? ((y - 5) / 6) ** 2 : 0);
      if (q > 1 || z > h) return null;
      if (z < -7) return HIDE.lo;
      return z < -5.8 ? HIDE.hi : y < -9 ? FUR[3] : fur(x, z - y);
    });
    for (let i = 0; i < 4; i++) {
      const x = -5.6 + i * 4.4, y = i === 1 || i === 2 ? -16.4 : -14.4;
      f.orb(x, y, -4.4, 2.7, 4.2, 3.4, (dx, dy, dz) => (dz < -0.7 ? HIDE.lo : Math.abs(dx) > 0.78 ? FUR[1] : dz > 0.3 ? FUR[4] : FUR[3]));
      f.tube([[x, y - 3, -3.8], [x, y - 6.6, -3.6], [x, y - 7.6, -7.4]], [1.5, 0.35], (t) => (t > 0.7 ? CLAW.hi : CLAW.lo));
    }
    return stand(f);
  }]],
};

/* ------------------------------ what he leaves ------------------------------ */

// Moon's Claw: a black hook honed along the inside, in a cuff of broken chain, on a grip of his own fur.
const lupharrdagger = () => {
  const f = forge({ K: 3, x: [-17, 25], y: 9, z: [-27, 62] });
  const path = [[-1, 0, 8], [-7.4, 0, 22], [-7.6, 0, 38], [1.4, 0, 51], [15, 0, 56]];
  const R = (t) => lerp(5.8, 0.3, t ** 1.5);
  f.tube(path, R, (t, q, x, y, z, side) => {
    const r = R(t), off = Math.sign(side) * Math.sqrt(Math.max(0, (q * r) ** 2 - (y / 0.62) ** 2)) / (r || 1);
    // Honed: a broad bright bevel along the inside, and the light of the moon at the very edge of it.
    if (off > 0.9 && t > 0.16 && t < 0.97) return moonlight(0.7);
    if (off > 0.42 && t > 0.08) return met(off > 0.6 ? CLAW.edge : 0xa9b0c4);
    if (off > 0.32 && t > 0.08) return CLAW.lo;
    const g = Math.sin(off * 9 + t * 3);
    return off < -0.74 ? CLAW.hi : g > 0.6 ? CLAW.mid : t > 0.9 ? CLAW.mid : 0x17151c;
  }, { flat: 0.62 });
  // Where it came out of him: a cuff of fur, and the chain wound twice round that.
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, c = Math.cos(a), s = Math.sin(a), l = 6 + hash3(i, 2, 0, 40) * 3; lock(f, [[c * 2.4, s * 2.2, 7], [c * 5.8 - 1, s * 4.8, 10.6], [c * 6.8 - 2, s * 4.6, 10.4 + l]], 1.6); }
  f.lathe(4.6, 11, prof([4.6, 3], [7, 5], [11, 4.4]), (z, a) => FUR[wrapT(a * 1.27, 1) < 0.3 ? 1 : 2]);
  const coil = []; for (let i = 0; i <= 30; i++) { const a = (i / 30) * TAU * 2.2; coil.push([Math.cos(a) * 5.7 - 0.3, Math.sin(a) * 5, 5.8 + (i / 30) * 4.2]); }
  links(f, coil, 1.35, { out: ([x, y]) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l, 0]; } });
  links(f, [[5.4, 0, 7], [9.6, 0, 4], [11, 0, -3]], 1.35, { out: [0, 1, 0] });
  links(f, [[-5.8, 0, 6], [-8.6, 0, 3], [-9, 0, -1]], 1.35, { out: [0, 1, 0] });
  // The grip: fur, bound with a thong.
  f.lathe(-9, 6, (z) => 2.2 + Math.sin(((z + 9) / 15) * Math.PI) * 0.35, (z, a) => { const k = wrapT(z - a * 0.62, 3.9); return k < 0.8 ? HIDE.lo : k < 1.4 ? HIDE.hi : FUR[k < 2 ? 4 : k < 3 ? 3 : 2]; });
  ring(f, -9.4, 2.3, LINK.mid, { w: 1.2 });
  // A silver crescent for a pommel.
  f.slab(-8, -24, 8, -9, less(disc(0, -15.4, 6), disc(0, -18.2, 5.1)), (d) => 0.7 + Math.min(0.9, d * 0.6), (d) => met(d < 0.7 ? LINK.hi : LINK.mid));
  return f.done({ whole: true });
};

// The Broken Collar: silver as thick as a thumb, the lock torn out, and the moon where the key went.
const lupharrneck = (worn) => necklace(worn, (f) => {
  f.block(0, 0, 0, 12, 10, 4, (x, y, z, e) => {
    // Torn: the lower edge and one side of the lock plate are gone.
    const rip = -6.4 + Math.sin(x * 0.9) * 1.6 + Math.sin(x * 2.1 + 1) * 0.8 + Math.max(0, x - 5) * 0.9;
    if (y < rip) return null;
    return met(y < rip + 1 ? 0xffffff : e < 0.9 ? LINK.hi : e < 1.6 ? LINK.lo : LINK.mid);
  }, 2);
  for (const x of [-9.4, 9.4]) f.orb(x, 7, 4, 1.6, 1.6, 1.4, met(0xffffff));
  f.orb(-0.6, 1.4, 3.6, 6.2, 6.2, 2.4, (dx, dy) => met(Math.hypot(dx, dy) > 0.84 ? LINK.mid : LINK.hi), 2.4);
  f.orb(-0.6, 1.4, 4.6, 4.7, 4.7, 4, (dx, dy) => moonlight(1.05 - Math.hypot(dx + 0.24, dy - 0.28) * 0.84));
  // The ring, and what hangs from it.
  f.fill(-7, -16, -1.4, 7, -4, 1.4, (x, y) => { const d = Math.hypot(x, y + 9.4); return Math.abs(d - 4.4) < 1.2 ? met(d > 4.6 ? LINK.hi : LINK.mid) : null; });
  links(f, [[0, -15, 0], [0.8, -20, 0], [0, -28, 0]], 2.4, { out: [0, 0, 1] });
  f.block(0, 13.4, 0, 3, 5, 2.6, (x, y, z, e) => met(e < 0.7 ? LINK.hi : LINK.mid), 0.8);
}, { r: 2.9, link: (t) => { const k = wrapT(t * 24, 1); return met(k < 0.1 ? LINK.lo : k < 0.22 || k > 0.92 ? LINK.hi : LINK.mid); }, low: 32 });

export const moon = {
  regalia: { moonboundset: pelt },
  under: { moonboundset: { helm: () => HIDE.lo, body: () => HIDE.base, legs: () => HIDE.base, boots: () => FUR[1], open: true } },
  cover: { moonboundset: { skin: () => HIDE.base, belt: (x, y, z, b) => (b ? C.silverHi : HIDE.lo) } },
  weapons: { lupharrdagger },
  necks: { lupharrneck },
  trails: { lupharrdagger: { b: [0, 0, 0.16], t: [0, 0, 0.8], col: 0xb8c8ff, hot: 0xffffff } },
};
