import { hash3 } from '../../../engine/voxel.js';
import { forge, lit, met, tone, blend, lerp, ease, prof, line, wraps, ring } from '../../forgeKit.js';
import { GRAIN, piece, trunk, fingers, stand } from '../../regalia.js';
import { drape, noise, step, wrapT } from '../castleKit.js';
import { finger, necklace } from '../trinkets.js';

/**
 * What the goblins of the Squibworks are wearing when it goes off (src/data/lowCasGear.js): Bangbottle's kettle and his
 * tools, the shift whistle, and what was nailed to the boar. Kettle copper gone brown between the rivets, boiler iron, red
 * paper and red quilting, brass where a hand goes; and on most of it a fuse, and on some of the fuses a light.
 */
const { abs, sin, cos, min, max, hypot, atan2, floor, sqrt, PI } = Math;
const TAU = PI * 2;
const CU = { deep: 0x22100a, lo: 0x3c1c0c, mid: 0x602e12, hi: 0x7a3e1b, edge: 0x9e5c32 };
const I = { lo: 0x111215, dark: 0x1b1c20, base: 0x27292d, mid: 0x373a3f, hi: 0x565a60, edge: 0x92969c };
const Z = { lo: 0x32220a, base: 0x523a10, mid: 0x6e4f18, hi: 0x8e6a26, edge: 0xb8923e };
const RED = { deep: 0x260706, lo: 0x420c0a, mid: 0x6c1610, hi: 0x8c241a, edge: 0xb24a34 };
const GOLD = { lo: 0x6a4a14, mid: 0x9a7224, hi: 0xc69a3c };
const PAPER = { lo: 0x7c6a48, mid: 0xa39068, hi: 0xc4b186 };
const HIDE = { lo: 0x1e120a, mid: 0x3c2414, hi: 0x5a3a22 };
const WOOD = { lo: 0x2c1a0e, mid: 0x4c3019, hi: 0x6a4726, edge: 0x8a6438 };
const TUSK = { lo: 0x7c6a48, mid: 0xa8966c, hi: 0xcfc096, soot: 0x1a1613 };
const INK = 0x1c1512;

/** A fuse end, a furnace, a star: 0 at the edge of it, 1 in the middle. */
const ember = (h) => lit(h > 0.8 ? 0xfff2c8 : h > 0.5 ? 0xffc050 : h > 0.24 ? 0xf07c1c : 0xa83a0a);
/** The green of a lens with somebody behind it. */
const glass = (h) => lit(h > 0.8 ? 0xe2ffc0 : h > 0.5 ? 0x96d84a : h > 0.25 ? 0x4f9a26 : 0x265a16);

/* ------------------------------ surfaces ------------------------------ */

/** Kettle copper: beaten in broad flats, brown where it has been hot. `k` lightens it. */
const copper = (u, v, k = 1) => { const n = noise(u, v, 0, 4.2, 11); return met(tone(n > 0.84 ? CU.hi : n < 0.16 ? CU.lo : CU.mid, step(k * (noise(u, v, 1, 8, 12) > 0.66 ? 0.88 : 1.02)))); };
const iron = (u, v, w = 0, k = 1) => { const n = noise(u, v, w, 2.8, 21); return met(tone(n > 0.76 ? I.mid : n < 0.18 ? I.dark : I.base, step(k))); };
/** Red quilting, in squares `n` across: stitched round, and each one filled. */
const quilt = (u, v, n = 6, k = 1) => { const a = wrapT(u, n), b = wrapT(v, n), e = min(a, n - a, b, n - b); return e < 0.5 ? (wrapT(u + v, 1.3) < 0.6 ? GOLD.lo : RED.deep) : tone(e < 1.3 ? RED.lo : hypot(a - n * 0.4, b - n * 0.6) < n * 0.24 ? RED.hi : RED.mid, k); };
const hide = (u, v, k = 1) => { const n = noise(u, v, 0, 3.6, 8); return tone(n > 0.8 ? HIDE.hi : n < 0.16 ? HIDE.lo : HIDE.mid, step(k)); };
const staves = (u, z, w = 3.4, k = 1) => { const a = wrapT(u, w), s = floor(u / w), g = noise(u, z * 0.16, s, 1.5, 17); return a < 0.4 ? WOOD.lo : tone(g > 0.82 ? WOOD.hi : g < 0.1 ? WOOD.lo : WOOD.mid, k * (0.9 + hash3(s, 0, 0, 3) * 0.24)); };
const brass = (t, q, x, y, z, side) => met(side > 0 ? Z.hi : Z.mid);
/** A rivet, and a row of them at `pts`. */
const rivets = (f, pts, r = 1.05, c = CU.edge) => { for (const [x, y, z] of pts) f.orb(x, y, z, r, r, r, met(c)); };
/** Fuse: cord, tarred every other turn. */
const fuse = (f, pts, r = 0.95) => f.tube(pts, r, (t, q, x, y, z) => (wrapT(t * pts.length * 3.2, 1) < 0.36 ? 0x3c3022 : 0x8a7852));
/** The lit end of one, and what comes off it. */
function spark(f, [x, y, z], r = 1.9, n = 7, seed = 1) {
  f.orb(x, y, z, r, r, r, (dx, dy, dz) => ember(1.1 - hypot(dx, dy, dz) * 0.6));
  for (let i = 0; i < n; i++) { const a = i * 2.4 + seed, c = 1 - ((i + 0.5) / n) * 1.5, s = sqrt(max(0, 1 - c * c)), l = r * (1.7 + hash3(i, seed, 0, 2) * 1.1); f.tube([[x, y, z], [x + cos(a) * s * l, y + sin(a) * s * l, z + c * l]], [r * 0.42, r * 0.16], (t) => ember(0.9 - t * 0.6), { curve: false }); }
}
/** A five-pointed star: how far inside it (u, v) is, 1 at the middle. */
const star = (u, v, n = 5, deep = 0.46) => { const w = TAU / n, a = abs(wrapT(atan2(u, v) + w / 2, w) - w / 2), r = hypot(u, v), px = r * cos(a), py = r * sin(a), bx = deep * cos(w / 2), by = deep * sin(w / 2); return ((1 - px) * by - py * (1 - bx)) / by; };

/** Letters five high, in strips from the top. */
const ABC = {
  A: ['010', '101', '111', '101', '101'], D: ['110', '101', '101', '101', '110'], E: ['111', '100', '110', '100', '111'], F: ['111', '100', '110', '100', '100'], G: ['011', '100', '101', '101', '011'], H: ['101', '101', '111', '101', '101'],
  L: ['100', '100', '100', '100', '111'], N: ['110', '101', '101', '101', '101'], O: ['111', '101', '101', '101', '111'], P: ['111', '101', '111', '100', '100'], S: ['011', '100', '010', '001', '110'], T: ['111', '010', '010', '010', '010'], U: ['101', '101', '101', '101', '111'],
};
/** Is there ink at (u, v) of `text`, u along it and v up it, `s` units to a dot? */
function inked(text, u, v, s) {
  const i = floor(u / s), j = 4 - floor(v / s);
  if (i < 0 || j < 0 || j > 4) return false;
  return ABC[text[floor(i / 4)]]?.[j]?.[i % 4] === '1';
}

/* ------------------------------ the Walking Kettle ------------------------------ */

const suit = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-24, 24], [-25, 34], [-7, 44]);
    const R = prof([-5, 13.6], [0, 17], [8, 19.2], [15, 19], [22, 15.8], [27, 10.6], [29, 8]), cy = 1.4;
    // The kettle: two copper shells, one over the other, joined at the middle in a riveted band.
    f.lathe(-5, 29, R, (z, a, q) => {
      if (q < 0.84) return z > 26 ? CU.deep : null;
      if (z < -2.6) return met(z < -3.8 ? CU.lo : CU.edge);
      if (z > 2.4 && z < 5.4) return met(z < 3 || z > 4.8 ? CU.edge : CU.lo);
      const hot = z < 2 && noise(a * 9, z, 0, 3, 5) > 0.5;
      return hot ? met(0x38251c) : copper(a * 16, z, 1.1 + (z > 20 ? 0.1 : 0));
    }, { cy, flat: 1.02 });
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; f.orb(cos(a) * 18.6, cy + sin(a) * 18.9, 3.9, 1, 1, 1, met(CU.edge)); }
    // A seam up the front of it, between the eyes, and six holes to breathe by.
    f.fill(-1.5, -21, 5, 1.5, -12, 22, (x, y, z) => { const r = R(z) * 1.02, d = -(y - cy) - sqrt(max(0, r * r - x * x)); return d > 1 || d < -1.6 ? null : abs(x) > 0.9 ? met(CU.edge) : met(CU.hi); });
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) f.fill(k * (3.4 + i * 3.6) - 0.8, -20, -2, k * (3.4 + i * 3.6) + 0.8, -8, 1.8, (x, y, z) => { const r = R(z), d = -(y - cy) - sqrt(max(0, r * r - x * x)); return d > -1.4 ? (d < 0.6 ? 0 : null) : d > -3 ? CU.deep : null; });
    // The lenses: green, thick, in brass, with a screw at each quarter. The left one is the larger.
    for (const [x, r] of [[7.4, 5.6], [-7.3, 6.3]]) {
      const z0 = 12.4, y0 = -17.4, tilt = x * 0.036;
      f.fill(x - r - 3, -26, z0 - r - 3, x + r + 3, -10, z0 + r + 3, (X, y, z) => {
        const q = hypot(X - x, z - z0), d = -(y - y0) - (X - x) * -tilt;
        if (q > r + 1.9 || d < -6) return null;
        if (q > r - 0.5) return d > 4 ? null : met(q > r + 1.1 || d < 2.4 ? Z.mid : d > 3.1 ? Z.edge : Z.hi);
        const dome = 1.3 + 2 * sqrt(max(0, 1 - (q / r) ** 2));
        if (d > dome) return null;
        const gx = (X - x) / r, gz = (z - z0) / r;
        return hypot(gx + 0.36, gz - 0.4) < 0.24 ? glass(1) : hypot(gx - 0.1, gz + 0.1) < 0.26 ? 0x142c0c : glass(gz - gx > 0.5 ? 0.6 : q > r * 0.7 ? 0.1 : gz < -0.3 ? 0.55 : 0.34);
      });
      for (const a of [0.78, 2.36, 3.93, 5.5]) f.orb(x + cos(a) * (r + 0.6), y0 - 3.4, z0 + sin(a) * (r + 0.6), 0.95, 0.9, 0.95, met(I.hi));
    }
    f.tube([[-1.4, -19.6, 13.4], [0, -21, 14.4], [1.4, -19.6, 13.4]], 1.4, met(Z.hi));
    // The lid, up a little on its hinge: it does that when he thinks.
    f.fill(-12, -12, 27, 12, 14, 44, (x, y, z) => {
      const h = z - 29.6 - (y - 9) * -0.16, r = hypot(x, y - cy);
      if (r > 10.4 || h < 0) return null;
      if (h < 1.7) return met(r > 9.6 ? CU.edge : CU.lo);
      const t = 1.7 + 3.6 * sqrt(max(0, 1 - (r / 9.4) ** 2));
      if (h < t) return copper(x, y, 1.24);
      return null;
    });
    f.lathe(35.6, 38.6, prof([35.6, 2.2], [37, 1.5], [38.6, 2.4]), met(Z.mid), { cy });
    f.orb(0, cy, 40.4, 2.9, 2.9, 2.5, (dx, dy, dz) => met(dx - dy + dz > 0.5 ? Z.edge : dz < -0.4 ? Z.mid : Z.hi));
    for (const x of [-3.4, 0, 3.4]) f.tube([[x - 1.5, 11.6, 29], [x + 1.5, 11.6, 29]], 1.9, met(x ? I.hi : I.edge), { curve: false });
    // The spout, at the back, and a little of what he is thinking.
    f.tube([[0, 17, 6], [0, 25, 9], [0, 27.6, 17], [0, 30.6, 24]], [5, 2.7], (t, q, x, y, z, side) => (t > 0.94 ? (q < 0.62 ? CU.deep : met(CU.edge)) : abs(t - 0.3) < 0.03 ? met(CU.edge) : copper(x, t * 30, side > 0 ? 1.2 : 1)));
    // A bail each side, with a turned grip: how you lift him off.
    for (const k of [-1, 1]) { f.tube([[k * 17, cy, 12.6], [k * 20, cy, 12.6]], 4.2, (t, q) => met(q > 0.78 ? CU.edge : q < 0.3 ? I.edge : CU.hi), { curve: false }); f.tube([[k * 20, cy, 14.6], [k * 22.4, cy, 12], [k * 20, cy, 10]], 1, met(Z.hi)); }
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 29, [-30, 24], [-10, 48]);
    const S = prof([-2, 15.6], [6, 18.4], [16, 20.4], [27, 20], [34, 16.6], [38, 12.6]), F = prof([-2, 15.4], [6, 18.4], [16, 20.6], [27, 19.8], [34, 15], [38, 11]), B = prof([-2, 15], [6, 16.6], [16, 17.6], [28, 17], [38, 11.6]);
    // The barrel: copper, in three courses, a hoop of iron over every seam.
    const HOOPS = [1.4, 12.4, 24.6, 35.4];
    trunk(f, -2, 38, S, F, B, (p) => {
      const h = HOOPS.find((v) => abs(p.z - v) < 1.9);
      if (h != null) return abs(p.z - h) > 1.2 ? met(I.hi) : iron(p.u, h, 0, 1.3);
      if (p.d > 2.2) return CU.deep;
      // The joint of each course, up the side; and brown round the door.
      if (!p.front && abs(abs(p.u) - 9) < 0.5) return met(CU.edge);
      const hot = p.front && hypot(p.u, (p.z - 15) * 0.9) < 11.6 && noise(p.u, p.z, 0, 2.4, 6) > 0.36;
      return hot ? met(0x34211a) : copper(p.ang * 18, p.z, 1.08 + (p.z - 14) * 0.004);
    }, { core: CU.deep, skin: 3, pow: 2.2 });
    const P = (x, z) => [x, -F(z) * max(0.05, 1 - (abs(x) / S(z)) ** 2.2) ** (1 / 2.2), z], K = (x, z) => [x, B(z) * max(0.05, 1 - (abs(x) / S(z)) ** 2.2) ** (1 / 2.2), z];
    for (const h of HOOPS) for (let i = -4; i <= 4; i++) { const x = i * 4.3; if (abs(x) < S(h) - 1 && !(h > 4 && h < 30 && abs(x) < 8)) { const [a, b, c] = P(x, h); f.orb(a, b - 0.4, c, 1.15, 0.9, 1.15, met(CU.edge)); } const [a, b, c] = K(x, h); if (abs(x) < S(h) - 1) f.orb(a, b + 0.4, c, 1.15, 0.9, 1.15, met(CU.edge)); }
    // The furnace door: iron, arched, on two hinges, with the fire showing through the bars of it.
    f.fill(-9, -26, 4, 9, -15, 27, (x, y, z) => {
      const d = -y - F(15) - 0.2, top = 16.6 + sqrt(max(0, 54 - x * x)), e = min(7.4 - abs(x), z - 6.4, top - z);
      if (e < 0 || d < -4 || d > 2.8) return null;
      if (e < 1.5) return d > 2 && e > 0.5 ? met(I.edge) : met(I.hi);
      const slot = z > 11 && e > 2.7 && abs(wrapT(x + 1.3, 2.6) - 1.3) < 0.8;
      if (slot) return d > 0.4 ? null : ember(0.96 - (z - 11) * 0.055 - noise(x, z, 0, 1.3, 4) * 0.3);
      return d > 1.9 ? null : z < 10.4 && e > 2.4 && z > 8.6 ? (abs(x) < 3.4 ? I.lo : iron(x, z, 0, 1.2)) : iron(x, z, 0, 1.25);
    });
    for (const z of [10, 19]) { f.tube([[-9.4, -20.8, z], [-5.4, -23.6, z]], [1.6, 1.1], met(I.hi), { curve: false, flat: 0.7 }); f.lathe(z - 2.2, z + 2.2, 1.5, met(I.edge), { cx: -9, cy: -21 }); }
    f.tube([[6.4, -23.4, 14.6], [6.4, -25.4, 14.6], [6.4, -25.6, 11.4]], [1, 1.2], met(Z.edge));
    // The gauge, up over his heart, its needle well round into the red.
    const [gx, gy, gz] = [10.6, -P(10.6, 29.6)[1], 29.6];
    f.fill(gx - 7, -gy - 5, gz - 7, gx + 7, -gy + 6, gz + 7, (x, y, z) => {
      const u = x - gx, v = z - gz, r = hypot(u, v), d = -y - gy + u * 0.3, a = atan2(u, v);
      if (r > 5.7 || d < -3) return null;
      if (r > 4.3) return d > 2.8 ? null : met(d > 2 && r < 5.3 ? Z.edge : Z.hi);
      if (d > 1.5) return null;
      if (abs(a - 1.5) < 0.24 * (1.6 - r * 0.25) && r < 3.9 || r < 0.9) return INK;
      if (r > 3.1) return a > 0.9 && a < 2.5 ? 0xa22418 : abs(wrapT(a, 0.52) - 0.26) < 0.1 ? INK : PAPER.hi;
      return PAPER.hi;
    });
    f.tube([[gx, -gy - 0.6, gz - 5], [gx + 0.6, -gy - 2.4, gz - 9], [gx - 1.4, -gy - 3, gz - 13], [7, -20, 14]], 1, brass);
    // A pipe round the neck for a collar, with a tap on it.
    const ringPts = (rx, ry, z, c = 0) => Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * TAU; return [cos(a) * rx, c + sin(a) * ry, z(a)]; });
    f.tube(ringPts(14.2, 12.8, (a) => 38.4 - max(0, -sin(a)) * 2.2), 2.9, (t, q, x, y, z, side) => (wrapT(t * 8 + 0.5, 1) < 0.16 ? met(CU.edge) : copper(t * 80, side, side > 0 ? 1.24 : 1)), { curve: false });
    f.tube([[-7, -11.6, 36.6], [-7, -16.4, 36.4], [-7, -17.4, 33.6]], [1.7, 1.5], brass);
    f.tube([[-9.6, -15.4, 39.6], [-4.4, -15.4, 39.6]], 1.1, met(Z.edge), { curve: false });
    f.tube([[-7, -15.4, 36.6], [-7, -15.4, 39.6]], 0.9, met(Z.hi), { curve: false });
    f.orb(-7, -17.8, 31.4, 0.8, 0.8, 1.3, 0xcfe4ec);
    return stand(f);
  }], ['back', () => {
    const f = piece(GRAIN.body, 19, [10, 31], [-4, 46]);
    // The boiler proper: a copper bottle each side of a brass stop-cock, strapped on, and a pipe to let it out by.
    for (const k of [-1, 1]) {
      f.lathe(2, 31, prof([2, 4.6], [4, 6.8], [26, 6.8], [29.6, 5], [31, 2.6]), (z, a) => (abs(z - 9) < 1.2 || abs(z - 21) < 1.2 ? met(abs(z - 9) > 0.7 && abs(z - 21) > 0.7 ? I.edge : I.mid) : copper(a * 7 + k * 20, z, 1.14)), { cx: k * 7.8, cy: 21 });
      f.lathe(30, 34, prof([30, 2.6], [32, 2.2], [32.6, 2.9], [34, 2.6]), met(Z.hi), { cx: k * 7.8, cy: 21 });
    }
    f.tube([[-7.8, 21, 33], [-7.4, 21, 37.6], [0, 21, 38.6], [7.4, 21, 37.6], [7.8, 21, 33]], 1.5, brass);
    f.tube([[0, 21, 38], [0, 21.4, 41], [0, 24, 43.6], [0, 27.6, 44]], [1.7, 2.2], (t, q, x, y, z, side) => (t > 0.94 ? (q < 0.6 ? CU.deep : met(CU.edge)) : copper(x, t * 9, side > 0 ? 1.2 : 1)));
    // The wheel that nobody is to touch.
    for (let i = 0; i < 4; i++) { const a = (i / 4) * PI; f.tube([[cos(a) * 4, 28, 22 + sin(a) * 4], [-cos(a) * 4, 28, 22 - sin(a) * 4]], 0.8, met(RED.edge), { curve: false }); }
    f.fill(-6, 26, 16, 6, 30, 28, (x, y, z) => { const r = hypot(x, z - 22); return r > 5.3 || r < 3.5 || abs(y - 28) > 1.1 ? null : met(r > 4.8 ? RED.edge : RED.hi); });
    f.tube([[0, 16, 22], [0, 29, 22]], 1.3, met(Z.edge), { curve: false });
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-17, 31], [-22, 24], [-21, 27]);
    // A pan, upside down, with its rim rolled and its bottom black; a smaller one under that.
    const pan = (z0, r, h, cx, k, black) => {
      f.lathe(z0, z0 + h, prof([z0, r], [z0 + h * 0.5, r * 0.95], [z0 + h * 0.82, r * 0.8], [z0 + h, r * 0.5]), (z, a, q, x, y) => {
        if (q < 0.84 && z < z0 + h * 0.72) return z < z0 + h * 0.66 ? null : CU.deep;
        const t = (z - z0) / h;
        if (black && t > 0.82) return noise(x, y, 0, 2.2, 3) > 0.3 ? met(0x1e1814) : met(0x3a2820);
        return copper(a * r, z, k + t * 0.1);
      }, { cx, cy: 1 });
      f.lathe(z0 - 1.5, z0 + 1.5, (z) => r + sqrt(max(0, 2.4 - (z - z0) ** 2)), (z, a, q) => (q < 0.8 ? null : met(z > z0 + 0.5 ? CU.edge : CU.hi)), { cx, cy: 1 });
    };
    f.lathe(-20, 8, prof([-20, 10.2], [0, 11.4], [8, 9.6]), (z, a, q, x) => (x < -9.6 ? null : quilt(a * 11, z, 6)), { cx: 1, cy: 1 });
    pan(-8.6, 14.2, 11, 2, 1.02, false);
    pan(2, 17, 15, 1.4, 1.14, true);
    // The stub of the handle, where it used to hang, and its two rivets.
    f.tube([[17, 1, 6.4], [21.6, 1, 6.8], [25.4, 1, 5]], [2, 2.5], (t, q, x, y, z, side) => (t > 0.9 ? met(I.edge) : iron(x, y, z, side > 0 ? 1.7 : 1.2)), { flat: 1.5 });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + 0.3; f.orb(1.4 + cos(a) * 16.4, 1 + sin(a) * 16.4, 6, 1.1, 1.1, 1.1, met(CU.edge)); }
    // Brass pipe down the outside to the elbow.
    for (const y of [-5.6, 7]) { f.tube([[11, y, -4], [14.4, y, -9], [14, y, -15], [11.4, y, -20]], 1.7, (t, q, x, Y, z, side) => (abs(t - 0.5) < 0.07 ? met(Z.edge) : met(side > 0 ? Z.hi : Z.mid))); }
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, 18, [-17, 20], [-18, 9]);
    // The gauntlet: a bucket of iron, flaring to the elbow, hooped in copper.
    f.lathe(-16, 5, prof([-16, 9.4], [-9, 10.6], [-1, 12.8], [5, 14.4]), (z, a, q) => {
      if (q < 0.7) return HIDE.mid;
      if (z > 3.4) return met(CU.edge);
      if (abs(z + 12.4) < 1.4 || abs(z + 2) < 1.4) return met(abs(z + 12.4) < 0.8 || abs(z + 2) < 0.8 ? CU.mid : CU.edge);
      return iron(a * 11, z, 0, 1.4);
    }, { cy: 1 });
    for (const [z, r] of [[-12.4, 10.4], [-2, 12.8]]) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; f.orb(cos(a) * r, 1 + sin(a) * r, z, 1, 1, 1, met(Z.edge)); }
    f.tube([[11.6, -3.6, 6], [13.4, -3.6, 1], [11.6, -3.6, -6], [10, -3, -14]], 1.4, brass);
    f.lathe(-7, -4, 2.6, (z) => met(abs(z + 5.5) < 0.8 ? Z.mid : Z.edge), { cx: 12, cy: -3.6, sides: 6 });
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 15, [-11, 14], [-17, 3]);
    fingers(f, (t, i, e) => (t > 0.66 ? HIDE.hi : abs(wrapT(t * 3.2, 1) - 0.5) < 0.1 ? met(I.lo) : met(e > 0.5 ? I.mid : I.hi)), 2.6);
    f.lathe(-8.6, 1, prof([-8.6, 8], [-4, 9.4], [1, 9]), (z, a, q, x) => (x < -4 ? hide(a * 9, z, 1.1) : z > -1 ? met(I.edge) : iron(a * 9, z, 0, 1.4)), { cy: 1 });
    // A copper plate over the knuckles, with four rivets, one to a finger.
    f.block(9.6, 1, -4.4, 1.7, 8, 2.9, (x, y, z, e) => (e < 0.7 ? met(CU.edge) : copper(y, z, 1.2)), 0.24);
    for (let i = 0; i < 4; i++) f.orb(11.5, -5.2 + i * 4.2, -4.4, 1, 1.15, 1.15, met(Z.edge));
    return stand(f);
  }]],
  legs: [['thigh', () => {
    const f = piece(GRAIN.body, [-15, 20], [-18, 17], [-33, 7]);
    f.lathe(-32, 1, prof([-32, 10.8], [-12, 11.2], [0, 11]), (z, a) => quilt(a * 11.4, z, 6.2), { cx: 1, cy: 0.6 });
    // Three plates of copper, one below another, hung by chain at the corners.
    for (let i = 0; i < 3; i++) {
      const z1 = 2 - i * 8.2, R = 13.9 - i * 0.5;
      f.fill(-14, -17, z1 - 10, 19, 15, z1 + 1, (x, y, z) => {
        const a = atan2(y - 0.6, x - 1), r = hypot(x - 1, y - 0.6), w = 1.62 - i * 0.16, b = z1 - 7.6 + (abs(a + 0.66) / w) ** 2 * 1.4, e = min((w - abs(a + 0.66)) * R, z1 - z, z - b);
        if (e < 0 || r > R + 1 + (z1 - z) * 0.1 || r < R - 1) return null;
        return e < 1.1 ? met(CU.edge) : copper(a * R, z + i * 7, 1.14);
      });
      for (const d of [-1.24, -0.42, 0.42, 1.24]) { const a = -0.66 + d * (1 - i * 0.1), c = cos(a), s = sin(a); f.orb(1 + c * (R + 1), 0.6 + s * (R + 1), z1 - 2, 1.1, 1.1, 1.1, met(Z.edge)); if (i < 2 && abs(d) > 1) f.tube([[1 + c * (R + 1.4), 0.6 + s * (R + 1.4), z1 - 3], [1 + c * (R + 1.6), 0.6 + s * (R + 1.6), z1 - 8.6]], 0.85, (t) => met(wrapT(t * 4, 1) < 0.5 ? I.edge : I.mid), { curve: false }); }
    }
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-14, 17], [-22, 15], [-26, 12]);
    // The shin: iron stovepipe, hooped.
    f.lathe(-25, 3, prof([-25, 9.8], [-12, 11.4], [-4, 10.8], [3, 11]), (z, a) => { const h = [-22.6, -15.6, -8.6].find((v) => abs(z - v) < 1.3); return h != null ? met(abs(z - h) > 0.7 ? CU.edge : CU.mid) : iron(a * 11, z, 0, 1.36); }, { cx: 1, cy: 0.5 });
    for (const z of [-22.6, -15.6, -8.6]) for (let i = 0; i < 7; i++) { const a = -PI + (i + 0.5) * 0.45; f.orb(1 + cos(a) * 11.4, 0.5 + sin(a) * 11.4, z, 0.9, 0.9, 0.9, met(Z.edge)); }
    f.lathe(1, 9, prof([1, 11.8], [9, 11.4]), (z, a) => quilt(a * 11.4, z, 5), { cx: 1, cy: 0.5 });
    // The knee: a copper dish, and a brass valve standing out of the middle of it.
    f.orb(1, -8.6, 1, 8.4, 5.2, 8, (dx, dy, dz, x, y, z) => (dy > 0.4 ? null : hypot(dx, dz) > 0.86 ? met(CU.edge) : copper(x, z, 1.22)));
    f.tube([[1, -12, 1], [1, -18, 1]], 1.9, met(Z.hi), { curve: false });
    f.fill(-6, -20, -6, 8, -15.4, 8, (x, y, z) => { const r = hypot(x - 1, z - 1), a = atan2(z - 1, x - 1); return r > 6 || (r < 4.4 && r > 1.7 && abs(wrapT(a + 0.4, PI / 2) - PI / 4) > 0.3) || abs(y + 17.6) > 1.25 ? null : met(r > 5.3 ? Z.edge : r < 1.7 ? I.edge : Z.hi); });
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-14, 16], [-26, 24], [-10, 15]);
    f.fill(-11, -25, -9, 13, 13, 5, (x, y, z) => {
      const u = x - 1, w = y > -10 ? 9.8 : 9.8 * sqrt(max(0, 1 - ((-10 - y) / 13.4) ** 2.4)), h = y < -5 ? 1.6 + (y + 5) * 0.14 : 3;
      const cap = y < -11.4;
      if (abs(u) > w + (cap ? 0.7 : 0) || z > h + (cap ? 0.9 : 0) || (y > 5 && ((y - 5) / 6.4) ** 2 + (u / 10) ** 2 > 1)) return null;
      if (z < -6.4) return z < -7.4 || wrapT(y, 3) < 1 ? I.lo : met(I.mid);
      if (cap) return y > -12.4 ? met(CU.edge) : z < -5 ? met(CU.lo) : copper(x, y + z, 1.24);
      return abs(wrapT(y + 2, 6.4)) < 0.7 ? met(I.hi) : iron(x, y + z, 0, 1.4);
    });
    f.lathe(-1, 11.4, prof([-1, 10.6], [5, 11.2], [11.4, 12.4]), (z, a, q) => (q < 0.74 ? null : z > 9.8 ? met(CU.edge) : z < 1 ? met(I.hi) : iron(a * 11, z, 0, 1.34)), { cx: 1, cy: 0.6 });
    for (let i = 0; i < 5; i++) { const a = -PI + 0.5 + i * 0.54; f.orb(1 + cos(a) * 11.6, 0.6 + sin(a) * 11.6, 6, 1.1, 1.1, 1.1, met(CU.edge)); }
    rivets(f, [[-6, -12, 3.2], [1, -12, 3.9], [8, -12, 3.2]], 1.1, Z.edge);
    // A chimney at the heel, still in use.
    f.tube([[1, 9, -3.4], [1, 15, -2.4], [1, 16.6, 3], [1, 17, 10]], [3.3, 2.7], (t, q, x, y, z, side) => (t > 0.95 ? (q < 0.6 ? ember(0.5 - q * 0.4) : met(0x1c1715)) : abs(t - 0.42) < 0.04 ? met(CU.edge) : t > 0.8 ? met(0x2a201b) : copper(x, t * 20, side > 0 ? 1.24 : 1)));
    f.lathe(8.6, 10.4, 3.7, (z, a, q) => (q < 0.7 ? null : met(CU.edge)), { cx: 1, cy: 17 });
    return stand(f);
  }]],
};

/* ------------------------------ what they fought with ------------------------------ */

/** A keg lying along x about (0, 0, zc): `h` half its length, `r` its girth, and how much it bulges. Hoops at `at`. */
function keg(f, zc, h, r, bulge, { wood = (a, x) => staves(a * r, x), hoops = [], face = null, w = 1.5 } = {}) {
  const R = (x) => r + bulge * (1 - (x / h) ** 2), m = r + bulge + 2;
  f.fill(-h - 1, -m, zc - m, h + 1, m, zc + m, (x, y, z) => {
    const q = hypot(y, z - zc), a = atan2(z - zc, y), g = R(x), on = hoops.some((v) => abs(abs(x) - v) < w);
    if (abs(x) > h || q > g + (on ? 1 : 0)) return null;
    if (on && q > g - 0.8) { const e = min(...hoops.map((v) => abs(abs(x) - v))); return e > w - 0.6 ? met(CU.edge) : copper(a * r, x, 1.2); }
    // The chime: the staves stand out past the head of it.
    const d = h - abs(x);
    if (q < g - 2.6) return d < 2 ? null : d < 3.4 ? (face ? face(y, z - zc, x > 0 ? 1 : -1) : staves(y, z, 4)) : q < g - 5 ? null : WOOD.lo;
    return d < 0.7 ? tone(WOOD.edge, 0.9) : wood(a, x);
  });
}

const weapons = {
  // Fuse Cutter: blue steel, hooked; seven scratches, and what somebody wrote after them.
  squibdagger() {
    const f = forge({ K: 4.2, x: [-12, 10], y: 6, z: [-20, 47] });
    f.blade({ path: [[0, 4], [0.6, 16], [0.8, 28], [-1, 37], [-7.6, 44.6]], l: line([0, 3.1], [0.3, 3.6], [0.66, 3.4], [0.88, 2], [1, 0]), r: line([0, 3.1], [0.2, 3.9], [0.66, 4.2], [0.88, 2.6], [1, 0]), h: prof([0, 2], [0.7, 1.5], [1, 0.4]), bevel: 2, grind: 0.85 }, (p) => {
      // The notch, for measuring.
      if (p.side > 0 && p.d < 2.2 && abs(p.a - 4.6) < 1.1 - p.d * 0.2) return 0;
      if (p.d < 0.45) return met(0xcdd8e4);
      const u = p.a - 1.8, v = p.s * (p.y > 0 ? 1 : -1);
      if (p.d > 0.5) {
        for (let i = 0; i < 7; i++) if (abs(u - 3.4 - i * 1 - v * 0.1 - (i === 4 ? v * 0.14 : 0)) < 0.24 && abs(v) < 1.6 - (i % 3) * 0.14) return met(0xb4c4d4);
        if (inked('OFTEN ENOUGH', u - 11, v + 1.2, 0.476)) return met(0xc4d2e0);
      }
      if (p.d < 1.4) return met(p.side > 0 ? 0x6e86a2 : 0x5a7088);
      return met(tone(noise(p.s, 0, p.a, 2.4, 6) > 0.7 ? 0x2e4664 : 0x24384f, 1 + p.t * 0.16));
    });
    // A brass collar, a short guard turned up at the one end to hook a fuse on.
    f.block(0, 0, 4.2, 4.2, 2.7, 1.5, (x, y, z, e) => met(e < 0.6 ? Z.edge : Z.hi), 0.3);
    f.tube([[-3, 0, 4], [-7, 0, 4.4], [-9, 0, 7]], [1.6, 1.1], brass);
    f.tube([[3, 0, 4], [6, 0, 3.4], [7.4, 0, 1.6]], [1.6, 1.2], brass);
    f.lathe(-12.6, 3.6, (z) => 2.3 + sin(((z + 12.6) / 16.2) * PI) * 0.5, wraps.wind(RED.hi, RED.deep, 1.9, 0.3), { flat: 0.86 });
    ring(f, -12.4, 2.3, Z.edge, { w: 1 });
    // The pommel: a brass ring with an end of fuse through it, which is out.
    f.tube(Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * TAU; return [sin(a) * 2.7, 0, -15.6 + cos(a) * 2.7]; }), 1, met(Z.hi), { curve: false });
    fuse(f, [[2, -1.4, -14], [3.6, 0.6, -16.8], [1, 1.6, -18.4], [-2.4, 0, -17.4], [-5, -1, -15.4]], 0.8);
    f.orb(-5.4, -1, -15, 1.1, 1.1, 1.1, TUSK.soot);
    return f.done({ whole: true });
  },

  // The Second Stage: a rocket to each limb. For show.
  squibbow() {
    const f = forge({ K: 2.1, x: [-24, 18], y: 10, z: [-82, 82] });
    const LIMB = [[2, 4], [6.6, 14], [6, 30], [0.4, 46], [-7.4, 58], [-14, 67]];
    for (const k of [-1, 1]) {
      f.tube(LIMB.map(([x, z]) => [x, 0, z * k]), prof([0, 3.1], [0.5, 2.7], [1, 1.7]), (t, q, x, y, z, side) => {
        // Lacquer, lined in gold; copper sleeves at the root, the middle and the tip.
        if (t < 0.17 || abs(t - 0.56) < 0.045 || t > 0.9) return abs(t - 0.17) < 0.022 || abs(abs(t - 0.56) - 0.045) < 0.018 || abs(t - 0.9) < 0.018 ? met(CU.edge) : copper(x + y, z, side > 0 ? 1.24 : 1.02);
        return abs(side) < 0.5 ? GOLD.mid : side > 0 ? RED.hi : RED.mid;
      }, { flat: 1.3 });
      // Fins.
      for (const a of [0.5, 1.7, 2.9, 4.1, 5.3]) f.fill(-24, -8, k > 0 ? 58 : -80, -6, 8, k > 0 ? 80 : -58, (x, y, z) => { const u = x + 13, h = abs(z) - 62, c = u * cos(a) + y * sin(a), s = -u * sin(a) + y * cos(a); return c < 1 || abs(s) > 0.62 || h < 0 || c > 1.4 + min(5.4, h * 0.62) || h > 13 + c * 0.5 ? null : c > 0.6 + min(5.4, h * 0.62) - 0.2 || h > 12 + c * 0.5 ? GOLD.hi : RED.hi; });
      f.lathe(k > 0 ? 62 : -77, k > 0 ? 77 : -62, (z) => (abs(z) > 74 ? 2.2 : 2), (z, a) => (abs(abs(z) - 74) < 1 ? met(CU.edge) : copper(a * 2, z, 1.1)), { cx: -13 });
      // The rocket: paper, in a spiral, with a red nose, and its fuse tucked under the strap.
      const A = [11.4, 18 * k], B = [4.4, 52 * k], at = (t, o = 0) => [lerp(A[0], B[0], t) + o, 0, lerp(A[1], B[1], t)];
      f.tube([at(0), at(0.8)], 3, (t, q, x, y, z) => (q < 0.7 && t < 0.03 ? INK : t < 0.05 || t > 0.95 ? met(Z.hi) : wrapT(t * 5 + atan2(y, x - at(t * 0.8)[0]) / TAU, 1) < 0.4 ? PAPER.hi : 0x24405c), { curve: false });
      f.tube([at(0.78), at(1.04)], [3.5, 0.5], (t, q, x, y, z, side) => (t < 0.1 ? GOLD.hi : side > 0 ? RED.edge : RED.hi), { curve: false });
      for (const t of [0.2, 0.62]) f.tube([at(t, 3.1), [at(t)[0], 3.4, at(t)[2]], [at(t)[0] - 4.4, 3.1, at(t)[2] - k], [at(t)[0] - 7.4, 0, at(t)[2] - k], [at(t)[0] - 4.4, -3.1, at(t)[2] - k], [at(t)[0], -3.4, at(t)[2]], at(t, 3.1)], 1.1, (v) => (abs(v - 0.9) < 0.05 ? met(Z.edge) : HIDE.hi), { flat: 1.6 });
      fuse(f, [at(0.02), [12.6, 0, 14.6 * k], [10.6, 2, 11.6 * k], [7.4, 2, 12.4 * k]], 0.75);
      f.orb(7, 2, 12.6 * k, 1.1, 1.1, 1.1, ember(0.4));
    }
    f.lathe(-8.4, 8.4, prof([-8.4, 3], [0, 3.5], [8.4, 3]), wraps.wind(HIDE.hi, HIDE.lo, 2.4, 0.26), { cx: 2.2 });
    // The sight: a brass ring on a post, a bead in it.
    f.tube([[4, 0, 11], [4, -5, 12.6]], [1.2, 1], met(Z.hi), { curve: false });
    f.tube(Array.from({ length: 19 }, (_, i) => { const a = (i / 18) * TAU; return [4 + sin(a) * 2.7, -6.2, 15.4 + cos(a) * 2.7]; }), 0.75, met(Z.edge), { curve: false });
    f.tube([[4, -6.2, 12.8], [4, -6.2, 15.2]], [0.6, 0.8], met(Z.edge), { curve: false });
    const n = [0, 66 * 0.015, -14.4 * 0.015];
    return f.done({ turn: true, whole: true, bowString: { top: n, bottom: [0, -n[1], n[2]], color: 0xd8c8a0, glow: false } });
  },

  // The Long Fuse: one boiler plate, cut straight, riveted down the back of it; and the fuse, lit.
  bangbottlegreatsword() {
    const f = forge({ K: 2, x: 15, y: 10, z: [-34, 132] });
    const w = line([0, 6.6], [0.03, 7.4], [0.9, 7.8], [1, 0.4]), l = line([0, 6.6], [0.03, 7.4], [0.94, 7.8], [1, 5]);
    f.blade({ path: [[0, 21], [0, 127]], curve: false, l, r: w, h: prof([0, 2.5], [0.8, 2.2], [1, 1.5]), bevel: 3, grind: 0.9, hollow: (p) => (abs(p.s + 0.6) < 1.5 && p.t < 0.93 ? 1.1 : 0) }, (p) => {
      if (p.side > 0 && p.d < 0.5) return met(0xd4d4d2);
      if (p.side > 0 && p.d < 3) return met(wrapT(p.a - p.s, 3.4) < 0.5 ? 0x747678 : p.d < 1.6 ? 0x9a9c9e : 0x84878a);
      if (abs(p.s + 0.6) < 1.5 && p.t < 0.93) return INK;
      if (abs(abs(p.s + 0.6) - 1.9) < 0.42 && p.t < 0.94) return met(CU.edge);
      if (p.d < 0.7) return met(I.edge);
      // Where the boiler ran hot, and two courses of plate with a lap between.
      if (abs(p.a - 52) < 0.7) return met(I.hi);
      const n = noise(p.s, 0, p.a, 3, 7);
      return n > 0.88 ? met(0x40291c) : met(tone(n > 0.6 ? I.mid : n < 0.16 ? I.dark : I.base, p.a > 52 ? 1.24 : 1.1));
    });
    for (let i = 0; i < 14; i++) for (const s of [-1, 1]) f.orb(-5, s * 2.1, 34 + i * 6.6, 1.3, 0.95, 1.3, (dx, dy, dz) => met(dx - dz < 0 ? CU.edge : CU.hi));
    // The fuse, laid in its groove on both faces, and the light at the end of it.
    for (const s of [-1, 1]) { fuse(f, Array.from({ length: 14 }, (_, i) => [-0.6 + sin(i * 1.9) * 0.35, s * 1.5, 20 + i * 7.3]), 1.05); f.tube([[-0.6, s * 1.5, 113], [-0.6, s * 1.6, 118]], 1, TUSK.soot, { curve: false }); }
    spark(f, [-0.6, 1.9, 118.6], 1.7, 6, 1); spark(f, [-0.6, -1.9, 118.6], 1.7, 6, 2);
    // The guard: a valve wheel off the main, rimmed in red, five spokes, and a hand has worn the paint.
    const C = 18;
    f.fill(-14, -3, C - 14, 14, 3, C + 14, (x, y, z) => {
      const r = hypot(x, z - C), a = atan2(x, z - C);
      if (r > 11.4 + (wrapT(a * 2.546, 1) < 0.5 ? 0.9 : 0)) return null;
      if (r > 8.6) return hypot(r - 10.1, y) > 2.1 ? null : noise(a * 9, y, 0, 2.2, 5) > 0.74 ? met(I.hi) : met(r > 10.8 || abs(y) > 1.3 ? RED.hi : RED.mid);
      if (r < 4.2) return abs(y) > 2.9 ? null : met(r > 3.4 ? I.edge : I.hi);
      return abs(wrapT(a + PI / 5, TAU / 5) - PI / 5) * r < 1.5 - r * 0.05 && abs(y) < 1.5 ? met(abs(y) > 1 ? RED.hi : RED.lo) : null;
    });
    for (const s of [-1, 1]) { f.orb(0, s * 2.8, C, 2.9, 1.7, 2.9, (dx, dy, dz) => met(hypot(dx, dz) < 0.34 ? Z.lo : Z.edge)); }
    f.fill(-4.4, -3.1, 22.4, 4.4, 3.1, 34, (x, y, z) => { const e = min(4.4 - (z - 22.4) * 0.14 - abs(x), 33.2 - abs(x) * 0.6 - z); return e < 0 ? null : e < 0.8 ? met(CU.edge) : copper(x, z, 1.2); });
    f.lathe(-23, 7, (z) => 2.5 + sin(((z + 23) / 30) * PI) * 0.35, wraps.cross(HIDE.hi, HIDE.lo));
    for (const z of [-22.6, 6]) ring(f, z, 2.7, Z.hi, { w: 1.3 });
    // The pommel: a brass nut, and the other end of the fuse coming out of it.
    f.lathe(-30, -23, prof([-30, 3.6], [-28.6, 4.6], [-24.4, 4.6], [-23, 3.4]), (z) => met(z < -29 || z > -24 ? Z.edge : Z.mid), { sides: 6 });
    fuse(f, [[0, 0, -29], [1.6, 0, -32], [4.6, 1, -31.6], [6.6, 0, -28]], 0.95);
    return f.done({ whole: true });
  },

  // The Bung Mallet: a small barrel, red, on a short iron haft.
  bangbottlehammer() {
    const f = forge({ K: 2.3, x: 19, y: 13, z: [-18, 66] }), C = 51;
    f.lathe(-12, 42, prof([-12, 1.9], [0, 2.1], [16, 2], [38, 2.5], [42, 3.6]), (z, a) => (z < 12 ? wraps.wind(HIDE.hi, HIDE.lo, 2.3, 0.26)(z, a) : iron(a * 2, z, 0, 1.4)));
    for (const z of [-12, 12.4]) ring(f, z, 2.3, Z.hi, { w: 1.3 });
    for (const z of [22, 30]) ring(f, z, 2.2, I.edge, { w: 0.9 });
    f.lathe(-16.4, -12, prof([-16.4, 2.2], [-14.6, 3.7], [-12, 2.6]), (z) => met(z < -15.4 ? I.edge : I.mid));
    f.tube([[2, 0, -14.6], [5, 0, -15.6], [4.6, 1, -19]], [0.9, 0.9], RED.hi);
    keg(f, C, 14, 8, 2.2, { hoops: [4.6, 11.2], wood: (a, x) => { const n = wrapT(a * 8, 3.2), s = floor((a * 8) / 3.2); return n < 0.4 ? RED.deep : noise(a * 8, x, 0, 2.2, 7) > 0.84 ? WOOD.hi : tone(sin(a * 30 + sin(x * 0.2) * 2) > 0.7 ? RED.hi : RED.mid, 0.94 + hash3(s, 1, 0, 2) * 0.2); }, face: (y, z) => staves(y, z, 3.4, 1.1) });
    // The bungs: brass, domed, dented from use.
    for (const k of [-1, 1]) f.fill(k > 0 ? 11 : -18, -6, C - 6, k > 0 ? 18 : -11, 6, C + 6, (x, y, z) => { const q = hypot(y, z - C), d = abs(x); return q > 5 || d > 16.2 - (q / 5) ** 2 * 1.4 - (hypot(y - 1.4, z - C - 1.6) < 1.5 ? 0.9 : 0) ? null : q > 4.1 ? met(Z.edge) : hypot(y - 1.4, z - C - 1.6) < 1.5 ? met(Z.mid) : met(Z.hi); });
    // The strap that holds it on, over the top, and the rivets down the staves.
    f.fill(-3.2, -12.6, 38, 3.2, 12.6, 64, (x, y, z) => { const q = hypot(y, z - C), on = z > C ? q > 9.4 && q < 11.6 : abs(y) > 9.4 && abs(y) < 11.6 - (C - z) * 0.1; return !on || abs(x) > 2.4 || z < 41 ? null : abs(x) > 1.6 ? met(I.edge) : iron(x, y, z, 1.35); });
    f.tube([[0, -10.6, 42.4], [0, 0, 40], [0, 10.6, 42.4]], 2.2, (t, q, x, y, z) => iron(x, y, z, 1.4));
    f.lathe(61, 65, prof([61, 3], [63.4, 2.6], [65, 1.4]), met(Z.edge), { sides: 6 });
    for (const s of [-1, 1]) for (const z of [46, 56]) f.orb(0, s * (z > C ? 10.8 : 11.2), z, 1.1, 1.1, 1.1, met(Z.edge));
    return f.done({ whole: true });
  },

  // Roman Candle: paper, red and gold, and it asks you not to.
  bangbottlestaff() {
    const f = forge({ K: 2.6, x: 18, y: 15, z: [-53, 144] });
    const LABEL = (z) => z > -46.8 && z < -11.4;
    f.lathe(-48, 106, (z) => 3.7 + (LABEL(z) ? 0.3 : 0), (z, a, q, x, y) => {
      // The label: two words of it would have done.
      if (LABEL(z)) {
        for (const o of [PI / 2, -PI / 2]) { const d = wrapT(a - o + PI, TAU) - PI; if (abs(d) < 1.3) { const e = min(z + 46.8, -11.4 - z); return e < 0.8 || abs(d) > 1.14 ? RED.hi : inked('DO NOT HOLD', z + 45.5, -d * 4 + 1.925, 0.77) ? INK : noise(z, d * 4, 0, 3, 4) > 0.84 ? PAPER.mid : PAPER.hi; } }
      }
      const s = wrapT((a / TAU) * 2 + z / 15, 1);
      if (abs(wrapT(z, 30) - 15) < 0.22) return RED.deep;
      return s < 0.06 || abs(s - 0.5) < 0.05 ? GOLD.lo : s < 0.5 ? tone(RED.hi, noise(a * 4, z, 0, 3, 2) > 0.7 ? 1.12 : 0.96) : noise(a * 4, z, 0, 3, 3) > 0.7 ? GOLD.hi : GOLD.mid;
    });
    f.lathe(-51.4, -46, prof([-51.4, 2.4], [-49.8, 3.8], [-47, 5.1], [-46, 5]), (z, a) => (z > -47.2 || z < -50.4 ? met(CU.edge) : copper(a * 5, z, 1.14)));
    f.lathe(-10, 12, 4.5, wraps.wind(HIDE.hi, HIDE.lo, 2.5, 0.26));
    for (const z of [-10, 12.4]) ring(f, z, 4.3, CU.edge, { w: 1.3 });
    f.lathe(60, 64, 4.7, (z) => met(abs(z - 62) > 1.2 ? CU.edge : CU.mid));
    // The cap: copper, belled, four holes round it with a light in each.
    f.lathe(98, 113, prof([98, 4.6], [101, 5.2], [106, 7.4], [110, 8.6], [111, 8.8], [113, 5]), (z, a, q) => (z < 99.4 || abs(z - 110.4) < 0.9 ? met(CU.edge) : z > 103 && z < 108 && hypot(wrapT(a * 1.2732, 2) * 5 - 5, z - 105.4) < 1.5 ? ember(q > 0.9 ? 0.5 : 0.8) : copper(a * 7, z, 1.2)));
    // The star, on its pin. It goes round.
    const C = 126.6, S = 15.4;
    f.tube([[0, 0, 112], [0, 0, C]], [2.2, 1.5], met(Z.mid), { curve: false });
    f.fill(-16, -4, C - 16, 16, 4, C + 16, (x, y, z) => {
      const u = x / S, v = (z - C) / S, d = star(u, v), h = 0.7 + d * 2.9;
      if (d < 0 || abs(y) > h) return null;
      const w = TAU / 5, side = wrapT(atan2(u, v) + w / 2, w) > w / 2;
      return hypot(u, v) < 0.2 ? met(hypot(u, v) < 0.1 ? I.edge : CU.hi) : d < 0.07 ? met(0xe8c878) : met(side ? Z.hi : Z.mid);
    });
    for (const s of [-1, 1]) f.orb(0, s * 3.4, C, 1.8, 1.2, 1.8, met(CU.edge));
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; f.orb(sin(a) * S * 1.0, 0, C + cos(a) * S * 1.0, 1.25, 1.25, 1.25, ember(0.7)); }
    fuse(f, [[5, 0, 60], [7.4, 0, 52], [5.4, 3.4, 44], [1, 5, 38], [-4, 4, 32], [-6.4, 2, 26]], 0.9);
    f.orb(-6.6, 1.8, 25.4, 1.3, 1.3, 1.3, TUSK.soot);
    return f.done({ whole: true });
  },

  // The Loud One: a whole keg of it. It is nearly empty.
  kegmaul() {
    const f = forge({ K: 1.6, x: [-33, 33], y: 19, z: [-24, 120] }), C = 97;
    f.lathe(-13, 84, prof([-13, 2.8], [0, 3], [50, 3.1], [80, 3.8], [84, 4.6]), (z, a) => { const g = sin(a * 5 + sin(z * 0.08) * 2.4); return tone(g > 0.66 ? WOOD.edge : g > 0 ? WOOD.hi : g < -0.8 ? WOOD.lo : WOOD.mid, 1); });
    for (const [a, b] of [[-9, 11], [30, 44]]) { f.lathe(a, b, 3.5, wraps.wind(HIDE.hi, HIDE.lo, 2.5, 0.26)); for (const z of [a, b]) ring(f, z, 3.2, CU.edge, { w: 1.2 }); }
    // Shod in iron at the foot, strapped in iron at the head.
    f.lathe(-16.6, -10, prof([-16.6, 2.2], [-15, 3.6], [-11, 3.9], [-10, 3.5]), (z, a) => (z > -11 || z < -16 ? met(I.edge) : iron(a * 3, z, 0, 1.5)));
    f.lathe(66, 84, prof([66, 4], [76, 4.8], [84, 7.6]), (z, a) => (z < 67.2 || abs(z - 76) < 0.6 ? met(I.edge) : iron(a * 4, z, 0, 1.4)));
    keg(f, C, 19, 13.2, 3.2, {
      hoops: [4.8, 15.4], w: 1.8, wood: (a, x) => staves(a * 15, x, 4.2, 1.1),
      face: (y, z) => (hypot(y, z) > 9.4 ? staves(y, z, 4, 0.8) : staves(y, z, 4, 1.15)),
    });
    for (const k of [-1, 1]) {
      // A tusk let into each face, in an iron collar.
      f.tube([[k * 15.6, 0, C - 2], [k * 18.4, 0, C - 2]], 6, (t, q, x, y, z) => (q > 0.84 ? met(I.edge) : iron(y, z, x, 1.4)), { curve: false });
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; f.orb(k * 18.8, cos(a) * 4.9, C - 2 + sin(a) * 4.9, 0.9, 0.9, 0.9, met(Z.edge)); }
      f.tube([[k * 16, 0, C - 2], [k * 23, 0, C - 2.6], [k * 28, 0, C + 1.6], [k * 30.6, 0, C + 9]], [4.1, 0.9], (t, q, x, y, z, side) => (t > 0.86 ? TUSK.hi : wrapT(t * 11 + noise(y, z, 0, 2, 2) * 0.3, 1) < 0.14 ? TUSK.lo : side > 0 ? TUSK.hi : TUSK.mid));
    }
    // The strap over it, and the bung, with a fuse out of it that goes the whole way down to your thumb.
    f.fill(-3.4, -20, 78, 3.4, 20, 117, (x, y, z) => { const q = hypot(y, z - C); return q < 15.6 || q > 18.2 || abs(x) > 2.6 ? null : abs(x) > 1.7 ? met(I.edge) : iron(y, z, x, 1.36); });
    for (let i = 0; i < 9; i++) { const a = -0.5 + (i / 8) * (PI + 1); f.orb(0, cos(a) * 18, C + sin(a) * 18, 1.2, 1.2, 1.2, met(CU.edge)); }
    const run = [[9.6, -11.4, 104], [10.2, -14.4, 97], [8.4, -12.4, 86], [5.6, -6, 79], [4.9, -2, 70]];
    for (let i = 0; i <= 9; i++) { const a = -0.5 + i * 0.9; run.push([cos(a) * 4.4, sin(a) * 4.4, 64 - i * 5.6]); }
    fuse(f, run, 1.05);
    f.orb(9.4, -11, 105, 2.9, 2.6, 2.9, (dx, dy, dz) => met(hypot(dx, dz) < 0.4 ? Z.lo : Z.hi));
    const end = run.at(-1);
    f.orb(...end, 1.5, 1.5, 1.5, TUSK.soot);
    return f.done({ whole: true });
  },
};

/* ------------------------------ the lid, the cloak, the whistle and the ring ------------------------------ */

/** A skull, in red lead, by somebody with a wide brush: is (u, v) painted, for a skull about ten high. */
function skull(u, v) {
  const a = abs(u), top = hypot(a / 7.2, (v - 1.6) / 5.8) < 1, jaw = a < 3.9 && v > -7.4 && v < -2;
  if (!top && !jaw) return false;
  if (hypot((a - 3) / 1.9, (v - 0.6) / 2) < 1 || (a < 1 - (v + 3.6) * -0.3 && v < -1.4 && v > -3.4)) return false;
  return !(v < -4.4 && v > -7 && abs(wrapT(u + 0.95, 1.9) - 0.95) < 0.3);
}

/** Keg Lid: oak, in two hoops. The arrow is not a mistake, he says. */
function kegtuskshield() {
  const f = forge({ K: 1.8, x: 31, y: [-4, 13], z: [-32, 32] });
  const H = (r) => 5.2 - (r / 29) ** 2 * 2.4;
  f.fill(-31, -4, -31, 31, 12, 31, (x, y, z) => {
    const r = hypot(x, z), h = H(r), u = x, v = -z;
    if (r > 29.6) return null;
    // The hoops, the one at the rim and the one half way.
    const rim = r > 26.4, mid = abs(r - 18.6) < 1.5;
    if (rim || mid) {
      const e = rim ? min(29.6 - r, r - 26.4) : 1.5 - abs(r - 18.6), t = h + (rim ? 2.2 : 1.5);
      if (y > t || y < (rim ? -2.4 : h - 1)) return null;
      return e < 0.55 ? met(CU.edge) : y < 0 ? met(CU.lo) : copper(x, z, 1.24);
    }
    if (y > h || y < h - 3.2) return null;
    const plank = floor((u + 29) / 5.3), seam = wrapT(u + 29, 5.3) < 0.44;
    if (seam && y > h - 1.1) return null;
    if (y < h - 2) return staves(u + 29, z, 5.3, 0.7);
    // Burnt about the middle, where the fuse goes in.
    const soot = 1 - ease(3, 6, r + noise(x, z, 0, 1.6, 3) * 2);
    if (soot > 0.6) return 0x1d1612;
    const worn = noise(x, z, 0, 1.3, 9) > 0.94;
    if (!worn) {
      if (hypot((abs(u) - 5.25) / 3.1, v / 3.3) < 1) return 0x1d1612;
      if (r < 17 && skull(u / 1.75, v / 1.75 + 0.6)) return v > 6 && u < 2 ? 0xb23a26 : 0x9a2618;
      // Drips.
      if ((abs(u - 2.6) < 0.6 && v < -12 && v > -24) || (abs(u + 4.2) < 0.6 && v < -12 && v > -17)) return 0x9a2618;
      if (inked('UP', u + 7.4, v - 20.3, 1)) return 0xa82c1c;
      if ((abs(u - 3.6) < 0.8 && v > 22 && v < 25.4) || (v >= 20.2 && v < 22.8 && abs(u - 3.6) < v - 19.9)) return 0xa82c1c;
    }
    const g = noise(u, z * 0.15, plank, 1.3, 8);
    return tone(g > 0.86 ? WOOD.edge : g > 0.34 ? WOOD.hi : g < 0.05 ? WOOD.lo : WOOD.mid, step(0.94 + hash3(plank, 4, 0, 1) * 0.26));
  });
  for (const [R, n, h] of [[28, 16, 2.1], [18.6, 10, 1.4]]) for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TAU; f.orb(cos(a) * R, H(R) + h, sin(a) * R, 1.35, 1, 1.35, met(R > 20 ? I.edge : Z.edge)); }
  // The stub of the fuse, in a brass collar.
  f.fill(-4, 2, -4, 4, 8, 4, (x, y, z) => { const r = hypot(x, z); return r > 3.3 || r < 1 || y > 7 - (r > 2.4 ? 0.8 : 0) ? null : met(r > 2.4 ? Z.hi : Z.edge); });
  fuse(f, [[0, 3, 0], [0.4, 8, 0], [2.4, 10, -1.4], [4.6, 9.8, -3.6]], 1.05);
  f.orb(5, 9.6, -4, 1.4, 1.4, 1.4, TUSK.soot);
  // Two battens across the back, and a strap.
  for (const z of [-11, 11]) f.block(0, -0.2, z, 22 - (z > 0 ? 1 : 0), 2, 2.6, (x, y, q, e) => (e < 0.5 ? WOOD.edge : staves(q, x, 9, 0.94)), 0.1);
  f.tube([[0, -1.6, -11], [0, -3.4, -5], [0, -3.4, 5], [0, -1.6, 11]], 1.5, HIDE.hi, { flat: 1.6 });
  return f.done({ whole: true });
}

/** The Fireproof: red quilting, a gold star to every square, and a burn through every star. */
function bangbottlecape() {
  const f = forge({ K: 1.7, x: 31, y: [-70, 14], z: [-20, 15] });
  const SQ = 9.6, len = (x) => 64 + (noise(x, 0, 0, 2.2, 4) > 0.74 ? -1.4 : 0);
  const cell = (x, d) => [wrapT(x + SQ / 2, SQ) - SQ / 2, wrapT(d - 4, SQ) - SQ / 2, floor((x + SQ / 2) / SQ), floor((d - 4) / SQ)];
  drape(f, {
    top: 14, bot: 22, length: 64, len, folds: 0.38, deep: 1.5, curve: 3, thick: 2,
    paint: (p) => {
      const [a, b, i, j] = cell(p.x, p.d);
      if (p.foot < 2.4 || p.edge < 1.5) return p.foot < 0.8 || p.edge < 0.6 ? GOLD.hi : wrapT(p.foot < 2.4 ? p.x : p.d, 2.4) < 0.5 ? GOLD.lo : GOLD.mid;
      if (p.inner) return wrapT(p.x + p.d, 5) < 0.5 || wrapT(p.x - p.d, 5) < 0.5 ? 0x241a16 : 0x3a2a22;
      const e = SQ / 2 - max(abs(a), abs(b));
      if (e < 0.55) return wrapT(p.x + p.d, 1.5) < 0.75 ? RED.deep : RED.mid;
      // The burn: a hole scorched brown at the lip, never twice in the same place.
      const h = hash3(i, j, 0, 31), g = hash3(i, j, 1, 31), q = hypot(a - (h - 0.5) * 1.6, b - (g - 0.5) * 1.6) * (1 + 0.16 * sin(atan2(b, a) * 5 + h * 9)), R = 0.35 + h * 0.5;
      if (q < R) return 0x0d0908;
      if (q < R + 0.5) return q < R + 0.24 && g > 0.7 ? 0x8a3a10 : 0x22130c;
      const s = star(a / 4.1, -b / 4.1);
      if (s > 0) return q < R + 0.9 ? GOLD.lo : s < 0.1 ? GOLD.lo : a - b > 0 ? GOLD.mid : GOLD.hi;
      return tone(e < 1.2 ? RED.lo : RED.hi, step(1.1 + p.fold * 0.14 - p.t * 0.1));
    },
  });
  // The collar, stuffed, and high enough to get behind.
  for (let i = 0; i <= 24; i++) { const u = i / 12 - 1; f.orb(u * 15, 1.6 + (1 - u * u) * 2.6, 3 - (1 - u * u) * 9.4, 3, 3.6, 2.8, (dx, dy) => (dy > 0.72 ? GOLD.hi : i & 1 ? RED.hi : RED.mid)); }
  // Two pan-lids, with the knobs on, and a chain from one to the other.
  for (const k of [-1, 1]) {
    f.fill(k * 13 - 8, -8, 2, k * 13 + 8, 8, 14, (x, y, z) => { const r = hypot(x - k * 13, y - 0.4), d = z - 5.4; return r > 7 || d < -1.4 || d > 2.6 - (r / 7) ** 2 * 1.7 + (r > 6 ? 0.6 : 0) ? null : r > 6 ? met(CU.edge) : abs(r - 4) < 0.35 ? met(CU.lo) : copper(x, y, 1.24); });
    f.orb(k * 13, 0.4, 9.6, 1.9, 1.9, 1.9, (dx, dy) => met(dx - dy > 0.3 ? Z.mid : Z.edge));
  }
  f.tube([[-8, -2.4, 8], [-4, -5.2, 9], [0, -6, 9.2], [4, -5.2, 9], [8, -2.4, 8]], 1.15, (t) => met(wrapT(t * 9, 1) < 0.5 ? Z.edge : Z.mid));
  return f.done();
}

/** The Shift Whistle. Three blasts are for getting under the table. */
const madamsquibneck = (worn) => necklace(worn, (f) => {
  // A drum with a slot in the top of it, and the mouthpiece standing off to one side.
  const C = [-2.6, -5], R = 7.4;
  f.fill(-13, -15, -5, 17, 6, 7, (x, y, z) => {
    const u = x - C[0], v = y - C[1], r = hypot(u, v), d = 4.4 - abs(z - 1);
    if (d < 0) return null;
    const pipe = u > 0 && u < 17.6 && v > 1.4 && v < R - 0.1;
    if (r > R && !pipe) return null;
    // The slot, and a red pea down it.
    if (u > 2.6 && u < 6.4 && v > 3.6 && d > 1.2) return hypot(u - 4, v - 3.6) < 2 ? RED.edge : 0;
    if (r < R - 1.3 && d < 0.7) return hypot(u, v) < 1.6 ? met(Z.edge) : star(u / 5, v / 5) > 0 ? met(Z.lo) : met(Z.mid);
    if (pipe && u > 15.4) return met(Z.edge);
    if (d < 0.8) return met(Z.edge);
    return met(pipe && u > R ? Z.mid : Z.hi);
  });
  f.tube(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * TAU; return [-7.6 + sin(a) * 2.5, 3.6 + cos(a) * 2.9, 1]; }), 0.95, met(Z.edge), { curve: false });
  // The cord through it, knotted; and the end that somebody used for something else.
  f.tube([[-7.6, 5, 1], [-4.6, 9.6, 1.4], [0, 12, 0.6]], 1.5, (t) => (wrapT(t * 5, 1) < 0.3 ? RED.deep : RED.hi));
  f.orb(-1.4, 11, 1, 2.5, 2.3, 2.3, (dx, dy) => (abs(dx - dy) < 0.16 ? RED.deep : RED.hi));
  f.tube([[-1, 10.4, 1.6], [4.6, 7.4, 2.6], [8.6, 7, 2.2], [11.6, 3.6, 2.4]], [1.4, 1.1], (t) => (t > 0.84 ? 0x17110e : t > 0.72 ? 0x4a1c10 : wrapT(t * 6, 1) < 0.3 ? RED.deep : RED.hi));
  f.orb(12, 2.8, 2.4, 1.3, 1.6, 1.3, 0x2a211c);
}, { top: 12, r: 1.35, link: (t) => (wrapT(t * 52, 1) < 0.3 ? RED.deep : RED.hi) });

/** Kegtusk's Nose Ring: as thick as it needed to be. Three rivets, and the tag. */
const kegtuskring = () => finger((a, r, z) => {
  const u = abs(a), e = abs(z);
  if (r < 13) return met(CU.lo);
  if (e > 4.6) return met(CU.edge);
  if (noise(a * 15, z, 0, 2.6, 6) > 0.86) return met(0x3f5a48);
  return abs(u - 0.66) < 0.05 ? met(CU.lo) : copper(a * 15, z, u < 0.66 ? 1.3 : 1.12);
}, (f) => {
  for (const a of [-0.42, 0, 0.42]) f.orb(sin(a) * 18.4, cos(a) * 18.4, a ? 0 : -2.4, 2.1, 2.1, 2.1, (dx, dy, dz) => met(dx - dz > 0.6 ? I.hi : I.edge));
  // A link through the middle of it, and the tag, standing so that it can be read.
  f.tube(Array.from({ length: 17 }, (_, i) => { const t = (i / 16) * TAU; return [-7.4 + sin(t) * 0.4, 20 + cos(t) * 3.4, 1.6 + sin(t) * 2.4]; }), 0.9, met(Z.edge), { curve: false });
  const c = cos(0.2), s = sin(0.2);
  f.fill(-13, 18, -1, 13, 34, 8, (x, y, z) => {
    const u = x * c + (y - 26) * s, v = -x * s + (y - 26) * c, d = z - 3.4, e = min(11.4 - abs(u), 4.7 - abs(v));
    if (e < 0 || abs(d) > 1 || (11.4 - abs(u)) + (4.7 - abs(v)) < 1.8) return null;
    if (hypot(u + 8.2, v + 2.9) < 0.9) return 0;
    if (e < 0.8) return met(Z.edge);
    return d > 0 && inked('PLEASE', u + 9.4, v + 2, 0.82) ? INK : met(Z.mid);
  });
  f.tube([[-6.6, 18, 2.6], [-7.2, 23, 4.8]], 1.1, met(Z.hi), { curve: false });
}, { half: (a) => 5.2 + max(0, 1 - abs(a) / 1) * 0.8, r1: (a, z) => 17.6 - (abs(z) / 5.6) ** 3 * 1.4, K: 2.1, high: 38 });

/* ------------------------------ what goes to the forge ------------------------------ */

/** A panel of boiler, riveted along two edges, torn along another, and black along the fourth. */
function kettlecopper() {
  const f = forge({ K: 2, x: 21, y: 17, z: [-1, 42] });
  const R = 21, C = 11;
  f.fill(-20, -15, 0, 20, 16, 41, (x, y, z) => {
    const r = hypot(x * 0.9, y - C), a = atan2(x * 0.9, -(y - C)), u = a * R, d = r - R;
    if (abs(d) > 1.15) return null;
    const torn = 39 - 2.4 * abs(sin(u * 0.34)) - noise(u, 0, 0, 1.6, 4) * 2.2, e = min(19.4 - abs(u), z - 1, torn - z);
    if (e < 0) return null;
    // A hole or two where a rivet has pulled; and one dent from the inside.
    if (hypot(u - 9, z - 30) < 1.5) return null;
    if (d < -0.3) return met(tone(CU.lo, z < 12 ? 0.6 : 1));
    const black = z - 5 - sin(u * 0.4) * 2 - noise(u, z, 0, 1.7, 5) * 4.4;
    if (black < 0) return black < -2 ? met(0x17120f) : met(0x2c1a12);
    if (torn - z < 0.9) return met(CU.edge);
    if (19.4 - abs(u) < 5.2 && 19.4 - abs(u) > 4.4) return met(CU.lo);
    return 19.4 - abs(u) < 0.8 ? met(CU.edge) : copper(u, z, (19.4 - abs(u) < 4.4 ? 1.36 : 1.18) - (black < 3 ? 0.24 : 0));
  });
  for (const k of [-1, 1]) for (let i = 0; i < 7; i++) { const a = (k * 17) / R, z = 4 + i * 5.4; f.orb((sin(a) * (R + 1.2)) / 0.9, C - cos(a) * (R + 1.2), z, 1.5, 1.5, 1.5, (dx, dy, dz) => met(z < 7 ? 0x2a1f19 : dz > -0.2 ? CU.edge : CU.hi)); }
  return f.done({ whole: true });
}

/** The end of a tusk, black half way down, in an iron cap with a stub of fuse to it. */
function powdertusk() {
  const f = forge({ K: 2.1, x: [-21, 17], y: 13, z: [-1, 48] });
  const WAY = [[9, 0, 7], [3, 0, 12], [-5, 0, 21], [-9, 0, 31], [-8, 0, 41], [-5, 0, 46]];
  f.tube(WAY, (t) => lerp(8, 1.1, t ** 1.25), (t, q, x, y, z, side) => {
    const n = noise(x, y, z, 1.8, 4), line1 = 0.5 + n * 0.12 + sin(atan2(y, side) * 3) * 0.03;
    if (t > line1) return t > line1 + 0.06 ? (n > 0.8 ? 0x2c2520 : TUSK.soot) : 0x4a3524;
    if (t > line1 - 0.06) return 0x7c5c38;
    const g = wrapT(t * 15 + sin(y * 0.5) * 0.3, 1);
    return sin(y * 1.9 + z * 0.16) > 0.9 ? TUSK.lo : g < 0.12 ? TUSK.lo : side > 0 || n > 0.7 ? TUSK.hi : TUSK.mid;
  });
  // The cap, at the thick end: iron, three bolts, a ring to hang it by, and the fuse.
  const P = (t) => [lerp(12.4, 6.4, t), 0, lerp(4.4, 9.2, t)];
  f.tube([P(0), P(1)], [7.6, 9], (t, q, x, y, z) => (q < 0.7 && t < 0.1 ? iron(x, y, z, 1) : t < 0.14 || t > 0.84 ? met(I.edge) : iron(y, z, x, 1.5)), { curve: false });
  for (const a of [-2, -0.9, 0.2, 1.4, 2.6]) { const [x, , z] = P(0.5), c = cos(a) * 8.4, s = sin(a) * 8.4; f.orb(x + c * 0.62, s, z + c * 0.78, 1.5, 1.5, 1.5, met(CU.edge)); }
  fuse(f, [[12, 0, 5], [15, -2, 3], [15.4, -6, 2.4], [11, -9.4, 2], [5, -10, 1.8]], 1.05);
  spark(f, [4, -10, 2], 1.5, 6, 3);
  return f.done({ whole: true });
}

const ironUnder = (x, y) => (y % 4 === 0 ? I.base : I.dark);
const redUnder = (x, y) => (x % 4 === 0 || y % 4 === 0 ? RED.deep : RED.lo);
const swing = (b, t) => ({ b: [0, 0, b], t: [0, 0, t], col: 0xe08a3c, hot: 0xfff0d0 });
export const squib = {
  regalia: { bangbottleset: suit },
  under: { bangbottleset: { helm: () => CU.deep, body: redUnder, arm: (x, y) => (y < 7 ? I.dark : redUnder(x, y)), legs: redUnder, boots: ironUnder } },
  cover: { bangbottleset: { skin: redUnder, belt: (x, y, z, b) => (b ? Z.hi : I.mid) } },
  weapons,
  shields: { kegtuskshield },
  capes: { bangbottlecape },
  necks: { madamsquibneck },
  rings: { kegtuskring },
  materials: { kettlecopper, powdertusk },
  trails: {
    squibdagger: swing(0.12, 0.62), bangbottlegreatsword: swing(0.5, 1.88), bangbottlehammer: swing(0.58, 0.94), kegmaul: swing(1.14, 1.68),
  },
};
