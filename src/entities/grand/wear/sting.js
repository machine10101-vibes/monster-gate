import { forge, lit, met, tone, lerp, prof, ease, saw } from '../../forgeKit.js';
import { wrapT } from '../orreryKit.js';
import { finger } from '../trinkets.js';

/**
 * What is made of Skathrix, the Midnight Sting, and what it leaves (src/data/orreryGear.js): Nightlap, the Knuckle of
 * Night in one hand and in two, the Tail, the Pincer Bow, Underfloor, a shield of seven of its plates and the Midnight
 * Band. Chitin lapped plate over plate, black going to blue at the edge, brass at the joints, violet glass with something
 * alight in it, and the Scorpion's own stars let through wherever there is room for them.
 */
const TAU = Math.PI * 2;
const { abs, cos, floor, hypot, max, min, sin, sqrt } = Math;

const N = { deep: 0x090c1c, lo: 0x10162f, base: 0x192248, mid: 0x28386f, hi: 0x4a69b8, edge: 0xa9c6f8, white: 0xeaf3ff };
const B = { lo: 0x6b4218, brass: 0xc08a34, hi: 0xf2cd78, white: 0xfff0c4 };
/** Violet glass, 0 at its rim to 1 at whatever is alight in it. */
const venom = (h) => lit(h > 0.86 ? 0xffffff : h > 0.62 ? 0xe4c4ff : h > 0.38 ? 0xb87aff : h > 0.18 ? 0x8740e6 : 0x5a22ac);
/** A plate, `v` down it from its root (0) to the lip (1), lapped over the next; k lightens it. */
const plate = (v, k = 1) => met(tone(v < 0.1 ? N.deep : v > 0.9 ? N.edge : v > 0.76 ? N.hi : v > 0.42 ? N.mid : N.base, k));
const bead = (r) => (dx, dy, dz) => (hypot(dx + 0.36, dz - 0.4) < 0.26 ? lit(0xffffff) : venom(1.02 - hypot(dx, dy * 0.6, dz) * r));
const hoop = (f, z, r, w = 1.3, o = {}) => f.lathe(z - w, z + w, (q) => r + 0.8 * sqrt(max(0, 1 - ((q - z) / w) ** 2)), (q) => met(q > z + w * 0.3 ? B.white : q > z - w * 0.4 ? B.hi : B.lo), o);

/** How far (u, v) is from the line between two points. */
const seg = (u, v, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = max(0, min(1, ((u - a[0]) * dx + (v - a[1]) * dy) / (dx * dx + dy * dy)));
  return hypot(u - a[0] - dx * t, v - a[1] - dy * t);
};
/** The stars of one sign at (u, v): `at` lists [u, v, size], each joined to the one before. Null between them. */
function sign(u, v, at, thread = 0.42) {
  for (const [a, b, r] of at) { const d = hypot(u - a, v - b); if (d < r * 0.56) return lit(0xffffff); if (d < r) return venom(0.7); if (d < r + 0.55) return N.deep; }
  for (let i = 1; i < at.length; i++) if (seg(u, v, at[i - 1], at[i]) < thread) return venom(0.45);
  return null;
}
/** A grip, or a haft, of small plates lapped toward the pommel. */
const lapped = (h = 3.4) => (z, a) => { const v = wrapT(-z / h - abs(sin(a)) * 0.12, 1); return plate(v, v > 0.42 && v < 0.76 ? 0.8 : 1); };
/** One finger of a pincer along `pts`: plates to begin with, then a hook as bright as a shear, saw-toothed on the side `way`. */
function hook(f, pts, r, { way = 1, teeth = 5, h = 0.72, n = 3, lift = 0 } = {}) {
  const w = (t) => r * (1 - t ** 2.2) + 0.3;
  const toothed = (t, a) => w(t) + (t > 0.2 && t < 0.88 ? saw(a, teeth, 0.6, 0.2) * r * 0.42 : 0);
  f.blade({ path: pts, l: way < 0 ? toothed : w, r: way > 0 ? toothed : w, h: (t) => r * h * (1 - t * 0.7), bevel: r * 0.7, grind: 0.8, cy: lift }, (p) => {
    if (p.t > 0.84) return met(p.t > 0.92 ? N.white : N.edge);
    if (p.side === way && p.d < 1.3) return met(p.d < 0.6 ? N.white : N.edge);
    const v = wrapT(p.t * n * 1.2 + abs(p.u) * 0.12, 1);
    return v < 0.09 ? met(B.hi) : v < 0.14 ? N.deep : p.u * way > 0.3 ? met(N.hi) : p.u * way > -0.3 ? met(N.mid) : met(N.base);
  });
}
const DROP = (f, x, y, z, r) => f.lathe(z - r * 3, z + 0.5, prof([z - r * 3, r * 0.4], [z - r * 2, r], [z - r, r * 0.6], [z, r * 0.3]), (q, a, k, px) => venom(px < x ? 0.95 : 0.5), { cx: x, cy: y });

/** The Knuckle's head at height Z, `s` its size: a fist that hits with its knuckles. */
function fist(f, Z, s, spiked) {
  const at = (x, y, z) => [x * s, y * s, Z + z * s];
  // The back of the claw: three plates lapped over it, and the eyes that were on it.
  f.fill(-13 * s, -11 * s, Z - 11 * s, 9 * s, 11 * s, Z + 13 * s, (X, Y, zz) => {
    const x = X / s, y = Y / s, z = (zz - Z) / s, q = (abs((x + 1.6) / 10.4) ** 2.5 + abs(y / 10) ** 2.5 + abs((z - 0.8) / 10.6) ** 2.5) ** (1 / 2.5);
    if (q > 1) return null;
    if (q < 0.8) return N.deep;
    if (x > 5) return met(N.lo);
    const v = (z + 10 + abs(y) * 0.22) / 7.4, i = floor(v), t = v - i;
    if (abs(y) < 0.7 && t > 0.14 && t < 0.8) return met(N.hi);
    return plate(1 - t, x < -8 ? 1.12 : 1);
  });
  f.orb(...at(9, 0, 2), 6 * s, 9.4 * s, 8 * s, N.deep, 3);
  for (const k of [-1, 1]) {
    f.orb(...at(-9.8, k * 4.4, 4.4), 3.4 * s, 3.4 * s, 3.4 * s, (dx, dy, dz) => (dx < -0.2 ? (hypot(dy + 0.3, dz - 0.36) < 0.26 ? lit(0xffffff) : venom(0.95 - hypot(dy, dz) * 0.8)) : met(B.hi)));
    f.tube([at(-9, k * 0.8, 9), at(-11.4, k * 4.6, 8.8), at(-9, k * 8.6, 6.4)], [1.6 * s, 0.7 * s], met(N.edge));
    f.tube([at(-8, k * 7, -3), at(-12.4, k * 8.8, -4.6), at(-15, k * 8, -9)], [2 * s, 0.4], (t) => met(t > 0.6 ? N.white : t > 0.2 ? N.hi : B.hi));
  }
  // Four fingers folded over, brass at every joint.
  for (let i = 0; i < 4; i++) {
    const y = -7.2 + i * 4.8, r = (i === 1 || i === 2 ? 2.9 : 2.6) * s, o = i === 1 || i === 2 ? 1 : 0;
    f.tube([at(-1, y, 9.4), at(8 + o, y, 10.6 + o), at(14.6 + o, y, 6.4), at(14 + o, y, -2.4), at(8, y, -6.4)], (t) => r * (abs(wrapT(t * 3.2 + 0.5, 1) - 0.5) < 0.06 ? 1.12 : 1) * (t > 0.86 ? lerp(1, 0.35, (t - 0.86) / 0.14) : 1), (t, q, x, Y, z, side) => {
      const v = wrapT(t * 3.2 + 0.5, 1);
      return t > 0.88 ? met(N.white) : abs(v - 0.5) < 0.06 ? met(B.hi) : v < 0.14 || v > 0.92 ? met(N.lo) : side > 0.2 ? met(N.hi) : met(N.mid);
    });
    f.orb(...at(15 + o, y, 7), 2.7 * s, 2.3 * s, 2.7 * s, (dx, dy, dz) => met(dx > 0.4 ? N.white : dx > 0 ? N.edge : N.hi));
    if (spiked) f.tube([at(16, y, 7.4), at(20, y, 9), at(22.6, y, 12.4)], [2.2 * s, 0.4], (t) => (t > 0.3 ? venom(0.4 + t * 0.6) : met(B.hi)));
  }
  // The thumb, hooked across under them.
  f.tube([at(-3, -8, -6), at(6, -10.4, -9), at(13.6, -5, -9.4), at(15.6, 3, -7.4), at(12.6, 8.6, -5)], (t) => lerp(3.3, 0.5, t ** 1.8) * s, (t, q, x, y, z, side) => (t > 0.76 ? met(N.white) : abs(wrapT(t * 3, 1) - 0.5) < 0.05 ? met(B.hi) : met(side > 0.2 ? N.hi : N.mid)));
}

const weapons = {
  // Nightlap: narrow, plate over plate to the point, the sky pricked through the length of it.
  stingsword() {
    const f = forge({ K: 2.5, x: 19, y: 8, z: [-20, 102] }), L = 90, n = 9;
    const taper = prof([0, 5.4], [0.5, 4.6], [0.86, 3.8], [1, 0]);
    const w = (t) => { const v = wrapT(t * n, 1); return taper(t) * (0.84 + 0.36 * v ** 1.6 * (t < 0.95 ? 1 : 0.3)); };
    const stars = [[8, 0.8, 1.5], [15, -1.6, 1.1], [23, 1.4, 1.1], [31, -0.8, 1.6], [40, 1.4, 1], [47, -1.4, 1.2], [55, 0.6, 1.5], [62, -1.2, 1], [69, 1, 1.1], [76, -0.2, 1.3]];
    f.blade({ path: [[0, 9], [0, 99]], curve: false, l: w, r: w, h: (t) => (2.2 - t * 1.2) * (0.86 + 0.24 * wrapT(t * n, 1)), bevel: 2, grind: 0.8 }, (p) => {
      const star = sign(p.a, p.s, stars, 0.45);
      if (star !== null && p.d > 0.6) return star === N.deep ? N.deep : p.a > 4 ? star : null;
      const v = wrapT(p.t * n - abs(p.u) * 0.1, 1);
      if (p.d < 0.55) return met(N.white);
      return p.d < 1.4 ? met(N.edge) : plate(v, p.s > 0 ? 1.15 : 0.9);
    });
    // The pincer: open above, its other joint closed down round the hand.
    f.orb(0, 0, 6.4, 6.4, 4.2, 5, (dx, dy, dz) => plate(1 - (dz + 1) / 2, 1));
    for (const y of [-1, 1]) f.orb(0, y * 3.4, 6.8, 2.6, 1.8, 2.6, bead(0.8));
    hook(f, [[4, 5], [13, 8.4], [14.6, 18], [7.4, 28]], 3.6, { way: -1, teeth: 4 });
    hook(f, [[-4, 5], [-12, 8], [-13, 16], [-7.4, 23.4]], 3, { way: 1, teeth: 4 });
    f.tube([[-6, 0, 4], [-11.4, 0, 0], [-11, 0, -8], [-4.6, 0, -13]], [2, 1.2], (t) => (abs(wrapT(t * 3, 1) - 0.5) < 0.08 ? met(B.hi) : met(t < 0.5 ? N.mid : N.hi)));
    f.lathe(-11, 3, prof([-11, 2.1], [-4, 2.4], [3, 2.1]), lapped(2.8));
    hoop(f, 2, 2.4, 1); hoop(f, -11, 2.2, 1.1);
    f.orb(0, 0, -14.2, 2.9, 2.9, 3.1, bead(0.7));
    for (const k of [-1, 1]) f.tube([[k * 2.4, 0, -11.6], [k * 3.9, 0, -14.4], [k * 1.6, 0, -18]], [1.1, 0.4], met(B.hi));
    return f.done({ whole: true });
  },
  stinghammer() {
    const f = forge({ K: 2.2, x: [-19, 21], y: 15, z: [-19, 72] });
    f.lathe(-13, 48, (z) => 2.2 + 0.5 * (1 - wrapT(z / 4.6, 1)), lapped(4.6)); for (const z of [-9.4, 9, 26]) hoop(f, z, 2.8, 1.1);
    f.lathe(36, 47, prof([36, 2.8], [47, 6]), (z) => plate(wrapT((47 - z) / 5.5, 1)));
    fist(f, 56, 1);
    f.tube([[0, 0, -13], [0, 0, -18]], [2.7, 0.5], (t) => (t < 0.3 ? met(B.hi) : venom(t)), { curve: false });
    return f.done({ whole: true });
  },
  // In two hands it has its spikes out, and what is left of the tail is wound about the haft.
  stinghammer_twohand() {
    const size = 2, Z = 92, f = forge({ K: size, x: [-26, 34], y: 24, z: [-26, 118] });
    f.lathe(-16, Z - 12, (z) => 2.7 + 0.6 * (1 - wrapT(z / 6, 1)), lapped(6)); for (const z of [14, 32]) hoop(f, z, 3.5, 1.3);
    f.lathe(Z - 28, Z - 13, prof([Z - 28, 3.4], [Z - 13, 8.4]), (z) => plate(wrapT((Z - 13 - z) / 7.5, 1)));
    fist(f, Z, 1.42, true);
    const pts = []; for (let i = 0; i <= 26; i++) { const t = i / 26, a = t * TAU * 1.7 + 2; pts.push([cos(a) * lerp(4.6, 6.4, t), sin(a) * lerp(4.6, 6.4, t), lerp(36, Z - 22, t)]); }
    f.tube(pts, (t) => lerp(1.3, 2.9, t) * (0.9 + 0.2 * wrapT(-t * 13, 1)), (t) => plate(wrapT(-t * 13, 1), 1.1), { curve: false });
    f.orb(0, 0, -19.6, 4, 4, 4.4, bead(0.7));
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4; f.tube([[cos(a) * 3, sin(a) * 3, -15], [cos(a) * 5, sin(a) * 5, -19.6], [cos(a) * 1.8, sin(a) * 1.8, -25]], [1.5, 0.5], met(B.hi)); }
    // Held a little nearer its foot, where the other hand reaches it all the way round a swing.
    const r = f.done({ whole: true, size: (0.015 / size) * 0.9 });
    return { ...r, oz: r.oz - 14 };
  },
  // The Tail: seven rings of it, the bead, and one drop that has been about to fall since Midnight.
  stingstaff() {
    const f = forge({ K: 2, x: [-22, 36], y: 14, z: [-40, 144] });
    f.lathe(-30, 84, (z) => 2.1 + 0.7 * (1 - wrapT(z / 7.6, 1)), lapped(7.6));
    f.lathe(-8, 10, 3, lapped(3)); for (const z of [-8.6, 10.6, 60]) hoop(f, z, 3, 1.3);
    f.tube([[0, 0, -29], [0, 0, -39]], [3.2, 0.4], (t) => (t < 0.2 ? met(B.hi) : met(t > 0.6 ? N.white : N.hi)), { curve: false });
    // Where it left the body: a collar of brass, and the last two legs, shut.
    f.lathe(80, 88, prof([80, 3], [84, 5.4], [88, 4.4]), (z, a) => (wrapT(a * 1.273, 1) < 0.2 ? met(B.lo) : met(z > 84 ? B.white : B.brass)));
    for (const k of [-1, 1]) f.tube([[k * 3, 0, 82], [k * 9, 0, 78], [k * 9.6, 0, 68], [k * 3.4, 0, 60]], [2, 0.6], (t) => (t > 0.8 ? met(N.white) : abs(wrapT(t * 3, 1) - 0.5) < 0.07 ? met(B.hi) : met(N.mid)));
    const rings = [[-1, 91, 5, 0], [-5.6, 100, 5.4, -0.45], [-9, 110, 5.8, -0.2], [-8.4, 120.6, 5.8, 0.35], [-1.6, 129, 5.6, 1], [8.6, 132, 5.4, 1.6], [18, 127.4, 5.2, 2.2]];
    for (const [i, [x, z, r, th]] of rings.entries()) {
      const e = [sin(th), cos(th)], L = 6.4;
      f.tube([[x - e[0] * L, 0, z - e[1] * L], [x + e[0] * L, 0, z + e[1] * L]], (t) => r * (0.7 + 0.36 * sin(min(1, t * 1.25) * Math.PI * 0.62)), (t, q, X, y, Z, side) => (t < 0.12 ? met(B.lo) : t > 0.93 ? met(N.mid) : t > 0.87 ? met(N.white) : t > 0.8 ? met(B.hi) : abs(y) < 0.9 && side > 0 ? met(N.hi) : sign(t * 12.8, y, [[4 + (i % 3), 0 - (i % 2) * 2.4 + 1.2, 1.2]]) ?? plate(t * 0.86, side > 0 ? 1.15 : 0.9)), { curve: false });
      // A keel of spines down the back of it.
      const back = [-e[1], e[0]]; f.tube([[x + back[0] * r * 0.8, 0, z + back[1] * r * 0.8], [x + back[0] * (r + 3.4) + e[0] * 1.5, 0, z + back[1] * (r + 3.4) + e[1] * 1.5]], [1.9, 0.4], (t) => met(t > 0.5 ? N.white : N.hi), { curve: false });
    }
    // The bead in its cage, the sting, the drop.
    f.orb(24.6, 0, 115.6, 7.4, 7.4, 8, bead(0.86));
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.785; f.tube([[22.6, 0, 123.4], [24.4 + cos(a) * 7, sin(a) * 7, 118.6], [24.8 + cos(a) * 7, sin(a) * 7, 112.6], [24, 0, 107]], [1.3, 0.9], (t) => met(t < 0.5 ? B.hi : B.white)); }
    f.tube([[24.4, 0, 109], [23.4, 0, 102.6], [18.4, 0, 97.4]], [3.4, 0.4], (t, q, x, y, z, side) => (t > 0.7 ? venom(t) : t < 0.14 ? met(B.hi) : met(side > 0 ? N.edge : N.mid)));
    f.tube([[18.6, 0, 97.6], [18.4, 0, 96]], 0.6, venom(0.5), { curve: false }); DROP(f, 18.4, 0, 96, 1.7);
    return f.done({ whole: true });
  },
  // The Pincer Bow: two of them, back to back.
  stingbow() {
    const f = forge({ K: 2.1, x: [-22, 32], y: 7, z: [-76, 76] });
    for (const k of [-1, 1]) {
      const pts = [[2.4, 6], [13, 20], [14.6, 40], [4, 57], [-11, 66]].map(([x, z]) => [x, z * k]);
      const stars = [[10, 0.6, 1.3], [17, -1.8, 1], [24, 1.6, 1.1], [32, -0.4, 1.5], [40, 1.2, 1], [47, -0.6, 1.2]];
      const w = prof([0, 3.4], [0.35, 5.6], [0.7, 4], [1, 0.9]), inner = k;
      const edge = (t, a) => w(t) + (t > 0.16 && t < 0.86 ? saw(a, 5.6, 0.6, 0.24) * 2.6 : 0);
      f.blade({ path: pts, l: inner < 0 ? w : edge, r: inner < 0 ? edge : w, h: prof([0, 2.9], [0.5, 2.6], [1, 1]), bevel: 2.4, grind: 0.7 }, (p) => {
        if (p.t > 0.93) return met(N.white);
        const v = wrapT(p.t * 6 - abs(p.u) * 0.1, 1);
        if (v < 0.07) return met(B.hi);
        const star = sign(p.a, p.s, stars);
        if (star !== null && p.d > 1) return star;
        return p.d < 0.6 ? met(N.white) : p.d < 1.5 ? met(N.edge) : plate(v, p.s * inner < 0 ? 1.12 : 0.92);
      });
      // The lesser finger, on the far side.
      hook(f, [[8, 12], [20, 22], [25, 36], [20.6, 50]].map(([x, z]) => [x, z * k]), 3.5, { way: -k, teeth: 5, n: 3 });
      f.orb(9.4, 0, 15 * k, 5, 4.4, 5, (dx, dy, dz) => (hypot(dx, dz) < 0.52 ? venom(1 - hypot(dx, dz)) : met(hypot(dx, dz) < 0.68 ? B.hi : N.mid)));
      f.lathe(min(6.6 * k, 9.2 * k), max(6.6 * k, 9.2 * k), 3.7, met(B.hi), { cx: 2.4 });
      f.orb(-11, 0, 65.4 * k, 1.9, 1.7, 1.9, venom(0.7));
    }
    f.lathe(-7.6, 7.6, 2.8, lapped(3), { cx: 1.4 });
    const n = [0, 65.4 * 0.015, -11.6 * 0.015];
    return f.done({ turn: true, whole: true, bowString: { top: n, bottom: [0, -n[1], n[2]], color: 0xb87aff, glow: true } });
  },
  // Underfloor: what you hear first is the drop.
  stingdagger() {
    const f = forge({ K: 3, x: [-14, 13], y: 6, z: [-20, 46] });
    const w = prof([0, 4], [0.2, 4.6], [0.6, 3], [1, 0]);
    f.blade({ path: [[0, 5], [2.6, 18], [1, 32], [-6, 43.6]], l: w, r: w, h: prof([0, 2.8], [0.5, 2.1], [1, 0.5]), bevel: 2.6, grind: 0.7 }, (p) => {
      const g = ease(0.36, 0.62, p.t + sin(p.s * 1.6) * 0.03);
      // The groove, and what runs in it.
      if (p.t > 0.12 && p.t < 0.8 && abs(p.s) < 0.85 * min(1, (0.8 - p.t) * 8)) return abs(p.y) < p.h - 0.7 ? venom(0.6 + p.t * 0.4) : null;
      if (g > 0.5) return p.d < 0.6 || p.t > 0.94 ? venom(0.8) : venom(g > 0.9 ? 0.44 - abs(p.u) * 0.3 : 0.1);
      if (p.d < 0.6) return met(N.white);
      return plate(wrapT(p.t * 11, 1), p.s > 0 ? 1.1 : 0.9);
    });
    f.orb(0, 0, 4.4, 5.6, 3.6, 3.8, (dx, dy, dz) => (hypot(dx, dz) < 0.42 ? venom(0.95 - hypot(dx, dz)) : hypot(dx, dz) < 0.56 ? met(B.hi) : plate(1 - (dz + 1) / 2)));
    for (const k of [-1, 1]) f.tube([[k * 3, 0, 3], [k * 9, 0, 3.4], [k * 11, 0, 8.6], [k * 8, 0, 13.4]], [2.1, 0.35], (t) => (t > 0.66 ? met(N.white) : abs(wrapT(t * 3, 1) - 0.5) < 0.08 ? met(B.hi) : met(N.mid)));
    f.lathe(-12, 2, prof([-12, 1.9], [-5, 2.4], [2, 2.1]), lapped(2.4)); hoop(f, -12, 2, 1);
    f.tube([[0, 0, -12.6], [0.4, 0, -15.6], [-2.6, 0, -18.4]], [2.3, 0.4], (t) => (t > 0.5 ? venom(t) : met(t < 0.2 ? B.hi : N.hi)));
    return f.done({ whole: true });
  },
};

/* ------------------------------ seven of its plates ------------------------------ */

/** The signs over the seven rooms, one to a plate: [across, down, size], from the middle of the plate. */
const SIGNS = [
  [[-11, 1, 1.2], [-6, -2, 1.5], [0, 0.6, 1.2], [6, -2, 1.5], [11, 1, 1.2]],
  [[-11, -1.4, 1.5], [-7, 1.8, 1.1], [-3, -0.6, 1.1], [4, 1.6, 1.3], [10, -1.4, 1.5]],
  [[-13, 1.6, 1.1], [-10.4, -1.8, 1.4]],
  [[-9.4, -1.4, 1.4], [-5, 1.6, 1.1], [1, -0.8, 1.2], [5, 1.8, 1.1], [9.4, -1, 1.5]],
  [[-7, 1.4, 1.2], [-2.6, -1.4, 1.5], [2.6, 1.6, 1.1], [7, -1, 1.3]],
  [[-4.6, -1.2, 1.3], [0, 1.6, 1.2], [4.6, -1.2, 1.3]],
  [[0, -2, 1.4], [0, 3.4, 1.1]],
];
function skathrixshield() {
  const f = forge({ K: 2, x: 31, y: [-1, 15], z: [-42, 44] });
  const wide = [17, 19.4, 19, 17, 14, 10.4, 6.4], top = (i) => -32 + i * 9.6;
  // From the point up, each lying over the one below it.
  for (let i = 6; i >= 0; i--) {
    const z0 = top(i), w = wide[i], long = i === 6 ? 17 : 13.6, lift = (6 - i) * 0.34;
    f.fill(-w - 1, 0, z0 - 1, w + 1, 13, z0 + long + 3, (x, y, z) => {
      const ax = abs(x), u = ax / w, foot = i === 6 ? z0 + long * (1 - u ** 1.5) : z0 + long - u ** 2.4 * 5 + (wrapT(ax + 2.2, 7.4) < 1 ? -1.2 : 0), head = z0 + u ** 2 * (i ? 2 : 6);
      if (ax > w || z > foot || z < head) return null;
      const v = (z - z0) / long, s = 2.6 + lift + 4.6 * sqrt(max(0, 1 - (x / 24) ** 2)) * (i > 4 ? 0.86 : 1) + v * 1.7;
      if (y > s) return null;
      if (s - y > 1.3 && y < s - 1.3) return N.lo;
      const e = min(w - ax, foot - z);
      if (e < 0.9) return met(N.white);
      if (e < 2) return met(N.edge);
      if (i === 0 && z - head < 1.6) return met(B.hi);
      const c = sign(x, z - z0 - long * 0.52, SIGNS[i]);
      if (c !== null && !(i === 2 && ax < 8)) return c;
      if (i === 2) { const m = sign(-x, z - z0 - long * 0.52, SIGNS[i]); if (m !== null) return m; }
      return met(ax < 0.7 && i !== 2 ? N.hi : v < 0.3 ? N.lo : e < 4 ? N.mid : v > 0.62 ? N.mid : N.base);
    });
  }
  // The bead at the heart of it, in brass.
  f.fill(-8, 4, -14, 8, 9.6, 2, (x, y, z) => { const r = hypot(x, z + 6); return r > 7 ? null : r > 5.6 ? met(r > 6.3 ? B.white : B.hi) : met(B.lo); });
  f.orb(0, 9.4, -6, 5.4, 4.6, 5.4, (dx, dy, dz) => (hypot(dx + 0.34, dz + 0.4) < 0.24 ? lit(0xffffff) : venom(1 - hypot(dx, dz) * 0.8)));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; f.tube([[cos(a) * 6.6, 8.6, -6 + sin(a) * 6.6], [cos(a) * 5, 12.4, -6 + sin(a) * 5], [cos(a) * 2.6, 13.4, -6 + sin(a) * 2.6]], [1.5, 0.5], met(B.hi)); }
  // The two pincers, folded up the sides.
  for (const k of [-1, 1]) {
    f.tube([[k * 9, 3.4, 26], [k * 18.6, 4.4, 18], [k * 23, 5, 5]], [2.8, 3.6], (t) => (abs(wrapT(t * 2, 1) - 0.5) < 0.06 ? met(B.hi) : plate(wrapT(t * 4, 1))));
    f.orb(k * 23, 5, 1, 5.6, 4.6, 8, (dx, dy, dz) => (hypot(dx, dz) < 0.3 && dy > 0 ? venom(0.9) : hypot(dx, dz) < 0.42 && dy > 0 ? met(B.hi) : plate((dz + 1) / 2, 1.05)));
    hook(f, [[k * 24.4, -3], [k * 28, -14], [k * 26.6, -25], [k * 18, -34]], 4, { way: k > 0 ? -1 : 1, teeth: 5, lift: 5.4 });
    hook(f, [[k * 20.6, -3], [k * 18.6, -11], [k * 19.4, -19], [k * 22.4, -25]], 2.7, { way: k > 0 ? 1 : -1, teeth: 4, lift: 6.4 });
  }
  return f.done({ whole: true });
}

/** The Midnight Band: plates round a finger, and the bead held up on a sting. */
const skathrixring = () => finger((a, r, z) => {
  const v = wrapT((a / TAU) * 12, 1), e = 4 - abs(z);
  if (r > 15 + v * 1.5 - (abs(z) / 4) ** 4 * 1.4) return null;
  return r < 13.2 ? met(N.lo) : e < 0.9 ? met(B.hi) : v < 0.1 ? N.deep : v > 0.86 ? met(N.white) : abs(z) < 0.7 && v > 0.3 && v < 0.6 ? venom(0.7) : plate(v);
}, (f) => {
  f.orb(0, 15.6, 0, 6.4, 2.8, 4.6, (dx, dy, dz) => (abs(dx) > 0.8 ? met(B.hi) : plate((dx + 1) / 2)));
  // Four rings of a tail, bent over to hold what it has.
  for (const [i, [x, y, r]] of [[4.6, 18.4, 3.1], [8, 22.6, 2.9], [8.4, 27.6, 2.7], [5.2, 31.8, 2.5]].entries()) f.orb(x, y, 0, r, r, r * 1.06, (dx, dy, dz) => (abs(dz) < 0.24 && dx > 0.5 ? met(N.white) : dy > 0.5 ? met(i & 1 ? N.edge : B.hi) : met(dx > 0 ? N.hi : N.mid)));
  f.tube([[4.6, 32, 0], [0, 33.4, 0], [-3.4, 30, 0]], [2, 0.4], (t) => met(t > 0.5 ? N.white : N.edge));
  for (const s of [-1, 1]) f.tube([[-3, 16.6, s * 2], [-6.4, 20, s * 3.2], [-4.6, 24.4, s * 3.4], [-1.4, 26.4, s * 2.6]], [1.4, 0.5], met(B.hi));
  f.orb(-1.4, 23.4, 0, 4.9, 4.9, 4.9, (dx, dy, dz) => (hypot(dx + 0.36, dy - 0.4) < 0.26 ? lit(0xffffff) : venom(1 - hypot(dx, dy) * 0.78)));
}, { high: 40, wide: 24 });

const swing = (b, t) => ({ b: [0, 0, b], t: [0, 0, t], col: 0x9a5cff, hot: 0xf0dcff });
export const sting = {
  weapons,
  shields: { skathrixshield },
  rings: { skathrixring },
  trails: { stingsword: swing(0.4, 1.47), stinghammer: swing(0.64, 1.04), stinghammer_twohand: swing(1.1, 1.61), stingdagger: swing(0.12, 0.64) },
};
