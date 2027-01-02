import { forge, met, tone, lerp, prof } from '../../forgeKit.js';
import { bloom, drape } from '../castleKit.js';
import { finger, necklace } from '../trinkets.js';
import { vizard } from './vey.js';
import { RED, CRM, BLK, WHT, NIGHT, G, gilt, gesso, canvas, star, dapple, loop, round, waxing, write, abs, sin, cos, min, max, hypot, atan2, floor, sqrt, PI, TAU, hash3, noise, step, wrapT } from './carnivalPaint.js';

/** The small things of the Midnight Carnival: the looking-glass, two cloaks, the prizes, and what is left of a horse. */
const BRASS = { lo: 0x5a4014, mid: 0x8c6820, hi: 0xb88e36, edge: 0xe0bc68 };
const COPPER = { lo: 0x3e1e12, mid: 0x6c3820, hi: 0x925234, edge: 0xc07e58 };
/** A sculpt with its top the other way, so that a shield can be thought of standing up. */
const flip = (f) => ({
  ...f,
  fill: (x0, y0, z0, x1, y1, z1, fn) => f.fill(x0, y0, -z1, x1, y1, -z0, typeof fn === 'function' ? (x, y, z) => fn(x, y, -z) : fn),
  orb: (x, y, z, rx, ry, rz, p, pow) => f.orb(x, y, -z, rx, ry, rz, typeof p === 'function' ? (a, b, c, X, Y, Z) => p(a, b, -c, X, Y, -Z) : p, pow),
  tube: (pts, r, p, o) => f.tube(pts.map(([x, y, z]) => [x, y, -z]), r, typeof p === 'function' ? (t, q, x, y, z, s) => p(t, q, x, y, -z, -s) : p, o),
});

/** The Long Mirror: a face over it laughing, a face under it not, and whoever is in the glass is very short and very wide. */
function pennyseershield() {
  const f = flip(forge({ K: 2.1, x: 27, y: [-3, 17], z: [-46, 47] })), A = 15.4, B = 27;
  // The glass, in waves. What is in it: the lamps of the hall, the dark, and you.
  f.fill(-18, 0, -30, 18, 9, 30, (x, y, z) => {
    const q = hypot(x / (A + 1.5), z / (B + 1.5)), h = 3.4 + 2.2 * sqrt(max(0, 1 - q * q));
    if (q > 1 || y > h) return null;
    if (h - y > 1.4) return 0x3e2a1a;
    const v = z + sin(x * 0.34) * 0.8, u = x + sin(z * 0.3) * 1.3, e = (cx, cz, a, b) => hypot((abs(u) - cx) / a, (v - cz) / b);
    // You, as the glass has you: as wide as a barrel, no neck, and hardly any legs.
    if (abs(v - 7.4) < 0.7 && abs(u) < 8.2 || (abs(u) < 5 && v > 7 && v < 10)) return met(v > 8 && v < 8.8 ? 0xb08a48 : 0x2a2a34);
    if (e(0, 3.6, 5.8, 4) < 1) return met(abs(abs(u) - 2.4) < 0.7 && abs(v - 4.6) < 0.7 ? 0x1c1c24 : abs(v - 2) < 0.4 && abs(u) < 2.6 ? 0x5a2c2c : u < -2.6 ? 0xb0937a : 0x8a6e58);
    if (e(0, -6, 10.6, 7.6) < 1) return met(abs(v + 8) < 0.9 ? (abs(u) < 1.5 ? 0xe0c070 : 0x3a2818) : abs(u) < 0.6 && abs(wrapT(v, 3) - 1.5) < 0.7 ? 0xd8b060 : u < -5 ? 0x9a464a : e(0, -6, 9.6, 6.6) > 1 ? 0x3c181e : 0x6a2c34);
    if (e(11.4, -6, 2.4, 4.6) < 1) return met(v < -8 ? 0x8a6e58 : 0x5c2630);
    if (abs(abs(u) - 4.4) < 3 && v < -12 && v > -18) return met(v < -16 ? 0x1c1c24 : 0x3a4252);
    const lamp = abs(wrapT(u + 2.6, 5.2) - 2.6), row = 15 + abs(u) * 0.16;
    if (hypot(lamp, v - row) < 1) return 0xe8c070;
    const s = wrapT((x + z * 0.5) * 0.05 + 0.1, 1);
    return met(s < 0.13 ? 0xe2eaee : v > row + 2.4 ? 0x5a6a7c : s < 0.3 ? 0x96a6b4 : v < -17 ? 0x4c5664 : 0x74869a);
  });
  // The frame: a heavy moulding, egg and dart, a bead inside it.
  f.fill(-21, 0, -33, 21, 11, 33, (x, y, z) => {
    const q = hypot(x / A, z / B), d = (q - 1) * (A * B) / hypot(B * (x / (q * A || 1)), A * (z / (q * B || 1)) || 1);
    if (d < -0.6 || d > 4.8) return null;
    const a = atan2(z / B, x / A), h = 5.4 + 3 * sin(((d + 0.6) / 5.4) * PI) + (d < 0.9 ? 0.5 : 0);
    if (y > h) return null;
    if (h - y > 1.5) return G.lo;
    return d < 0.9 ? met(wrapT(a * 20, 1) < 0.24 ? G.lo : G.edge) : abs(d - 1.5) < 0.34 ? met(G.deep) : wrapT(a * 13, 1) < 0.16 ? met(G.lo) : gesso(x, 0, z);
  });
  // Scrolls all round, springing from the sides, and a rose at each turn.
  for (const k of [-1, 1]) {
    const curl = (x, z, r, from, turn) => Array.from({ length: 15 }, (_, i) => { const w = from + (turn * i) / 14, q = r * (1 - i / 17); return [k * (x + cos(w) * q), 5.4 + i * 0.12, z + sin(w) * q]; });
    for (const [p, r] of [[curl(18.6, 15.6, 6.2, -1.9, 6.4), 2], [curl(18.6, -15.6, 6.2, 1.9, -6.4), 2], [curl(13.4, 27.4, 5, -0.5, 6), 1.7], [curl(13.4, -27.4, 5, 0.5, -6), 1.7]]) f.tube(p, [r, r * 0.55], gilt);
    f.tube([[k * 19, 5, -11], [k * 22.6, 5.6, -4], [k * 22.6, 5.6, 4], [k * 19, 5, 11]], prof([0, 1.3], [0.5, 2.6], [1, 1.3]), gilt);
    for (const [x, z] of [[21.6, 7], [21.6, -7], [17.6, 21.4], [17.6, -21.4]]) for (const s of [-1, 1]) f.tube([[k * x, 6, z], [k * (x + 2), 6.8, z + s * 3], [k * (x + 1.6), 6, z + s * 5.4]], (t) => 0.4 + 1.3 * sin(PI * min(1, t * 0.9 + 0.1)), (t, q) => met(q > 0.7 ? G.edge : G.mid), { flat: 0.6 });
    for (const [x, z, r] of [[21.4, 0, 4.6], [17.4, 21, 3.7], [17.4, -21, 3.7]]) bloom(f, k * x, 7.4, z, r, { to: [0, 1, 0], metal: true, cols: [G.lo, G.hi, 0xe6c478] });
  }
  for (const s of [1, -1]) {
    const Z = s * 35;
    // A fan of leaves behind each face.
    for (let i = -3; i <= 3; i++) { const a = PI / 2 * s + i * 0.44; f.tube([[cos(a) * 3, 4.6, Z - s * 2 + sin(a) * 3], [cos(a) * 8.4, 5, Z - s * 2 + sin(a) * 8.4], [cos(a) * 11.6, 6, Z - s * 2 + sin(a) * 11.4]], prof([0, 1.8], [0.6, 2.2], [1, 0.4]), (t, q) => met(q < 0.24 ? G.lo : t > 0.8 ? G.edge : G.hi), { flat: 0.7 }); }
    vizard(f, [0, 5.6, Z], 8.4, { n: [0, 1, 0], v: [0, 0, 1], smile: s, skin: met(G.edge), rim: met(G.hi), tint: 0, lip: RED.hi, eye: 0x1c1008, tear: s < 0, deep: 0.5, solid: true });
  }
  // The back of it: a board, two battens and a strap.
  f.fill(-15, -1.4, -26, 15, 0.6, 26, (x, y, z) => (hypot(x / 15, z / 26) > 1 ? null : wrapT(x + 2, 6) < 0.4 ? 0x1e140c : 0x3e2a1a));
  for (const z of [-12, 12]) f.fill(-13, -2.8, z - 1.6, 13, -1, z + 1.6, () => 0x5a3e26);
  return f.done({ whole: true });
}

/** The Safety Net: white cord, knotted, over a striped lining, and gilt balls to hold it down. */
function farrowscape() {
  const f = forge({ K: 1.7, x: 26, y: [-72, 9], z: [-20, 14] }), L = 62, W = 9.2, V = 8;
  const o = { top: 14.4, bot: 22.5, length: L, folds: 0.42, deep: 1.7, curve: 3.8 };
  const at = (x, d) => { const t = max(0, d / L), u = x / (o.top + (o.bot - o.top) * t ** 0.8); return -2.6 - (1 - u * u) * o.curve - sin(x * o.folds + sin(t * 3 + 0.6) * 0.7) * o.deep * (0.24 + t * 0.9); };
  // The lining comes down in points; stripes as broad as a hand.
  drape(f, { ...o, thick: 0.95, len: (x) => 55 - abs(wrapT(x + W / 2, W) - W / 2) * 1.2, paint: (p) => (p.edge < 1.1 ? CRM.mid : canvas(p.x / (1 + p.t * 0.5) + 2.3, p.d, 4.6, step(1.02 + p.fold * -0.12 - p.t * 0.1))) });
  // The net over it: diamonds, each cord twisted, a knot wherever two of them meet.
  const cord = (pts) => f.tube(pts, 0.74, (t, q, x, y, z, side) => (wrapT(t * 6, 1) < 0.2 ? WHT.mid : WHT.edge), { curve: false });
  const P = (i, j) => { const d = 3 + j * V, w = (o.top + (o.bot - o.top) * (d / L) ** 0.8) / 19.4, x = (i * W + (j & 1 ? W / 2 : 0)) * w; return [x, -d, at(x, d) - 1.7]; };
  for (let j = 0; j <= 7; j++) for (let i = -2; i <= 2; i++) {
    if ((j & 1) && i === 2) continue;
    const p = P(i, j);
    f.orb(...p, 1.5, 1.6, 1.4, (dx, dy) => (abs(dy) < 0.2 ? WHT.lo : WHT.edge));
    if (j < 7) for (const k of (j & 1 ? [0, 1] : [-1, 0])) { if (!(j & 1) && (i + k < -2 || i + k > 1)) continue; const q = P(i + k, j + 1); cord([p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, at((p[0] + q[0]) / 2, -(p[1] + q[1]) / 2) - 1.7], q]); }
    // At the foot of it, the balls.
    if (j === 7) { const z = p[2]; cord([p, [p[0], p[1] - 3.4, z]]); f.orb(p[0], p[1] - 4.8, z, 2.3, 2.3, 2.3, (dx, dy, dz) => met(abs(dy) < 0.14 ? G.lo : dy - dz > 0.2 ? G.edge : G.hi)); }
  }
  // The edge: a rope up either side and round the neck, and a brass ring at each shoulder, off the pegs.
  const rope = (t, q, x, y, z, side) => { const w = wrapT(t * 40 + side * 0.16, 1); return w < 0.24 ? WHT.lo : w < 0.6 ? WHT.hi : WHT.edge; };
  for (const k of [-1, 1]) f.tube(Array.from({ length: 12 }, (_, i) => { const d = 1 + i * 4.9, w = o.top + (o.bot - o.top) * (d / L) ** 0.8 - 0.4; return [k * w, -d, at(k * w, d) - 0.6]; }), 1.4, rope);
  f.tube([[-14, -0.6, -2], [-12.4, 1.2, 4.6], [-7, -2.4, 8.4], [0, -4, 9.6], [7, -2.4, 8.4], [12.4, 1.2, 4.6], [14, -0.6, -2]], 1.7, rope);
  f.tube([[-14, 0, -2], [-8, 1.4, -6], [0, 1.8, -7], [8, 1.4, -6], [14, 0, -2]], 2.1, rope);
  for (const k of [-1, 1]) { f.tube(loop([k * 12.8, 0.6, 5.2], 2.9, { up: true }), 0.95, met(G.hi), { curve: false }); f.orb(k * 12.8, 0.8, 5.2, 1.3, 1.5, 1.3, met(G.edge)); }
  return f.done({ whole: true });
}

/** The Final Curtain: wine velvet, a hand deep in gold, and all its moons on the inside. Do not pull the left cord. */
function ringmastercape() {
  const f = forge({ K: 1.7, x: 28, y: [-72, 10], z: [-24, 14] }), L = 66;
  const o = { top: 15, bot: 24, length: L, folds: 0.86, deep: 2.5, curve: 4.2, thick: 1.35 };
  const at = (x, d) => { const t = max(0, d / L), u = x / (o.top + (o.bot - o.top) * t ** 0.8); return -2.6 - (1 - u * u) * o.curve - sin(x * o.folds + sin(t * 3 + 0.6) * 0.7) * o.deep * (0.24 + t * 0.9); };
  const MOONS = []; for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) MOONS.push([(i - 1.5) * 9.4 + (j & 1 ? 2.4 : -2.4), 9 + j * 10.4, (i + j * 3) % 8]);
  drape(f, {
    ...o, len: () => 64,
    paint: (p) => {
      const up = p.foot - p.d;
      // The fringe: a braid, then threads, parted here and there.
      if (up < 9.6) { const w = wrapT(p.x, 1.7); if (up > 8) return met(wrapT(p.x + up, 1.8) < 0.7 ? G.lo : G.edge); if (up > 7.2) return met(G.lo); return w < 0.42 && up < 6.4 ? null : met(w < 0.9 ? G.mid : up < 1 ? G.edge : p.fold > 0 ? G.edge : G.hi); }
      if (up < 11) return RED.deep;
      if (p.inner) {
        for (const [x, d, k] of MOONS) { const u = (p.x - x) / 3.7, v = (p.d - d) / 3.7; if (hypot(u, v) < 1) return (k < 4 ? waxing(u, v, (k + 1) / 4) : waxing(-u, v, (8 - k) / 4)) ? WHT.hi : 0x1c2440; }
        return hash3(floor(p.x * 1.5), floor(p.d * 1.5), 0, 5) > 0.985 ? WHT.mid : p.fold > 0.3 ? 0x11162c : 0x0c1022;
      }
      if (p.edge < 1.5) return met(wrapT(p.d, 2) < 0.7 ? G.lo : G.hi);
      const v = p.fold * 0.7 + sin(p.x * 2.3 + p.d * 0.04) * 0.3;
      return tone(v > 0.62 ? RED.hi : v > 0.1 ? RED.mid : v > -0.5 ? RED.lo : RED.deep, step(1.1 - p.t * 0.12));
    },
  });
  // The pelmet: swags of it across the shoulders, edged in gilt, gathered up at four places.
  for (let i = 0; i < 3; i++) {
    const c = (i - 1) * 10, w = 5.6;
    f.fill(c - w, -13, -17, c + w, 3, 2, (x, y, z) => { const u = (x - c) / w, foot = 11.4 - u * u * 7, d = -y, h = at(x, max(0, d)) - 2.4 - sin(PI * max(0, d / foot)) * 1.5 - abs(sin(d * 1.05 + u * u * 2.6)) * 0.9; if (d < -1.6 || d > foot || abs(z - h) > 1.25) return null; return foot - d < 1.7 ? met(wrapT(x, 1.5) < 0.5 ? G.lo : G.edge) : sin(d * 1.05 * 2 + u * u * 5.2) > 0.1 ? RED.hi : RED.lo; });
  }
  for (const x of [-15, -5, 5, 15]) {
    const z = at(x, 2) - 4, big = abs(x) > 10;
    f.orb(x, -1.4, z + (big ? 1.6 : 0), 2.3, 2.5, 2.2, (dx, dy) => met(abs(dy) < 0.2 ? G.lo : sin(dx * 9) > 0 ? G.edge : G.hi));
    // Tassels hang down -y here.
    const l = big ? 20 : 10, r = big ? 2.1 : 1.5;
    f.tube([[x, -2, z - 0.6], [x + (big ? sin(x) * 0.8 : 0), -l * 0.5, z - 2.6], [x, -l, z - 2.4]], 0.85, (t) => met(wrapT(t * l, 1.6) < 0.6 ? G.lo : G.edge));
    f.orb(x, -l - 1, z - 2.4, r, r, r, (dx, dy, dz) => met(dy - dz > 0 ? G.edge : G.hi));
    f.tube([[x, -l - 1.6, z - 2.4], [x, -l - 9, z - 2.7]], [r * 0.7, r * 1.25], (t, q, X) => (t > 0.1 && t < 0.18 ? RED.hi : t > 0.9 && wrapT(X, 1.2) < 0.4 ? null : met(wrapT(X * 1.3, 1.2) < 0.45 ? G.lo : G.edge)), { curve: false });
  }
  // The rail's own cord for a collar, and a mask's worth of gilt to shut it.
  f.tube([[-15, 0, -2], [-12.6, 1.6, 4.6], [-7, -2, 8.6], [0, -3.6, 9.8], [7, -2, 8.6], [12.6, 1.6, 4.6], [15, 0, -2]], 1.5, (t, q, x, y, z, side) => met(wrapT(t * 26 + side * 0.2, 1) < 0.34 ? G.lo : G.edge));
  f.tube([[-15, 0.4, -3], [-8, 2, -6.4], [0, 2.4, -7.6], [8, 2, -6.4], [15, 0.4, -3]], 2.5, (t, q, x) => (wrapT(x, 2.2) < 0.6 ? RED.lo : q > 0.5 ? RED.hi : RED.mid));
  round(f, [0, -4, 10.4], [0, 0, 1], 3.5, 1.2, (q, o, u, v) => (o < 0 ? met(G.mid) : q > 0.8 ? met(G.edge) : waxing(u / 0.78, v / 0.78, 0.36) ? WHT.edge : NIGHT.mid));
  return f.done({ whole: true });
}

/** First Prize: a bull with a man under each arm. What is on the back of it has been done quite neatly. */
const strongmanneck = (worn) => necklace(worn, (f) => {
  const R = 16.6, C = -3, TEXT = 'STRONGEST MAN ALIVE', N = TEXT.length * 4;
  f.fill(-18, C - 18, -4, 18, C + 18, 8, (x, y, z) => {
    const u = x, v = y - C, q = hypot(u, v), a = atan2(u, v), rim = q > R - 1.3, h = rim ? 2.4 + (wrapT(a * 14, 1) < 0.5 ? 0.3 : 0) : q > R - 6.2 ? 1.1 : 0.9 + 1.1 * (1 - (q / 11) ** 2);
    if (q > R || z > h || z < -2) return null;
    if (z < -1.2) { const s = write('(FORMERLY)', (-u + 11) * 1.8, (3 - v) * 1.2); return s ? G.deep : met(rim ? G.edge : G.mid); }
    if (h - z > 0.8) return met(G.mid);
    if (rim) return met(G.edge);
    if (q > R - 6.2) return q > R - 1.9 || q < R - 5.7 ? met(G.lo) : write(TEXT, (a + 2.52) / 5.04 * N, (R - 2.3 - q) / 0.64) ? RED.deep : met(0xe0bc68);
    return wrapT(a * 5.1, 1) < 0.5 ? met(G.lo) : met(G.mid);
  });
  // Him, in relief: head down, horns out, a chest like a wardrobe.
  const g = (dx, dy, dz) => met(dy + dz > 0.5 ? 0xe6c478 : dz > -0.1 ? G.hi : G.mid);
  f.orb(0, C - 7.4, 2, 3.8, 3, 2, (dx, dy, dz) => (abs(dy) < 0.2 ? met(G.lo) : g(dx, dy, dz)));
  f.orb(0, C - 1, 2.4, 5.6, 5.8, 2.9, g, 2.6);
  for (const s of [-1, 1]) {
    f.orb(s * 2.1, C - 9, 1.8, 1.7, 2.6, 1.6, g);
    f.tube([[s * 4, C + 3, 3], [s * 7.8, C + 2, 3.8], [s * 8.2, C - 2.4, 5], [s * 4.6, C - 3.6, 5.4]], [2.1, 1.3], (t, q, x, y, z) => met(z > 5 ? 0xe6c478 : G.hi));
    f.tube([[s * 2, C + 7.2, 3.8], [s * 5.4, C + 7.6, 3.8], [s * 6.4, C + 10.2, 3.6]], [1.3, 0.4], met(WHT.hi));
    // The men: heads out in front of his arm, feet behind it.
    f.orb(s * 7.2, C + 4.6, 5, 1.5, 1.6, 1.4, (dx, dy) => (dy > 0.3 ? RED.lo : met(0xe6c478)));
    f.tube([[s * 7, C + 3.2, 4.6], [s * 6.6, C - 1, 3.8], [s * 7.6, C - 5.4, 3]], [1.7, 1.2], (t) => (t < 0.6 ? RED.hi : met(G.mid)));
    f.tube([[s * 7.6, C - 5, 3], [s * 9.4, C - 7, 2.6]], 0.8, met(G.hi)); f.tube([[s * 7.4, C - 5, 3], [s * 6.2, C - 8, 2.6]], 0.8, met(G.hi));
  }
  f.orb(0, C + 6.4, 4, 3, 3.1, 2.5, g); f.orb(0, C + 4.6, 5.8, 1.9, 1.5, 1.4, (dx, dy, dz) => (abs(abs(dx) - 0.4) < 0.2 && abs(dy) < 0.35 && dz > 0 ? G.deep : met(0xe6c478)));
  for (const s of [-1, 1]) f.orb(s * 1.5, C + 7, 6, 0.55, 0.6, 0.6, G.deep);
  // The ribbon: a bow's worth of it gathered into the bar.
  f.fill(-5.6, C + 15, -1.4, 5.6, 19, 1.6, (x, y, z) => { const t = (y - C - 15) / 7, w = lerp(5.4, 2.6, max(0, t)); return abs(x) > w ? null : canvas((x / w) * 5.4 + 1.1, y, 2.2, 1); });
  f.tube([[-6, C + 16, 0.2], [6, C + 16, 0.2]], 1.3, met(G.edge), { curve: false });
}, { K: 3, top: 18, r: 1.9, link: (t, q, x, y, z, side) => (side > 0.7 || side < -0.7 ? RED.hi : CRM.hi) });

/** The Brass Ring: plain, and thick, and very nearly out of reach. Somebody's fingers have been along the top of it. */
const dapplegrinring = () => finger((a, r, z) => {
  const e = abs(z), u = abs(a), n = hypot(wrapT(a * 15, 3.4) - 1.7, wrapT(z + 1.7, 3.4) - 1.7);
  if (r < 13.2) return met(BRASS.lo);
  // Two turned lines round it, and bright where it has been caught.
  if (abs(e - 4.4) < 0.36) return met(BRASS.lo);
  const worn = u < 0.9 + sin(z) * 0.1;
  return met(worn ? (e < 1.6 ? 0xf4dca0 : 0xe6c478) : n < 0.7 && u > 1.2 && e < 4 ? BRASS.mid : u < 1.3 + sin(z * 2) * 0.08 ? 0xcca24a : BRASS.hi);
}, (f) => {
  // The flat of it where it hung, and the eye of the arm that let it go.
  f.fill(-5, 15, -3, 5, 23, 3, (x, y, z) => { const q = hypot(x, y - 18.6); return q > 4.2 || q < 1.9 || abs(z) > 1.5 - max(0, q - 3.4) ? null : met(q > 3.5 ? 0xe6c478 : q < 2.4 ? BRASS.lo : BRASS.hi); });
}, { half: 6.4, r1: (a, z) => 18.4 - (abs(z) / 6.4) ** 3 * 2.2, K: 2.6, high: 24 });

/** The Lucky Penny: a head on it, in profile. It is nobody that you have heard of. */
const pennyseerneck = (worn) => necklace(worn, (f) => {
  const R = 14, head = (u, v) => {
    // Brow, nose, lips and chin down the right of it; hair in a knot behind.
    const front = 4.1 + (v > 2 ? -0.11 * (v - 2) ** 2 : 0) + max(0, 1 - ((v + 0.9) / 1.5) ** 2) * (v > -0.9 ? 1.7 : 1.1) + max(0, 1 - ((v + 3.5) / 0.7) ** 2) * 0.8 + max(0, 1 - ((v + 4.8) / 0.6) ** 2) * 0.5 + max(0, 1 - ((v + 7) / 1.4) ** 2) * 0.9 - max(0, -2.8 - v) * 0.16;
    const skull = hypot((u + 0.2) / 6.2, (v - 1.4) / 7), bun = hypot(u + 7.2, v - 0.6) / 2.6, neck = u > -3.6 + max(0, -9 - v) * -0.9 && u < 1.9 + max(0, -9.6 - v) * 1.2 && v < -4 && v > -11.6;
    return bun < 1 ? 3 : (skull < 1 && (u < 2 || u < front)) || (u > 0 && u < front && v < 2 && v > -8.4) ? (u < 1.4 - (v < 1 ? (1 - v) * 0.7 : 0) && v > -4.4 && u < 2.6 || v > 4.4 ? 2 : 1) : neck ? 1 : 0;
  };
  f.fill(-R - 1, -R - 1, -3, R + 1, R + 1, 4, (x, y, z) => {
    const q = hypot(x, y), a = atan2(y, x), hole = hypot(x, y - 10.4);
    if (q > R || hole < 1.9) return null;
    const k = head(x + 0.4, y + 0.6), rim = q > R - 1.5, lip = hole < 2.9, h = rim || lip ? 2.1 : k ? 1.5 + (k === 3 ? 0.5 : k === 2 ? 0.3 : 0.6) * (1 - (q / 14) ** 2) : 0.9;
    if (abs(z) > h) return null;
    if (h - abs(z) > 0.7) return met(COPPER.mid);
    if (rim) return met(wrapT(a * 16, 1) < 0.24 ? COPPER.mid : COPPER.edge);
    if (lip) return met(COPPER.edge);
    if (k) {
      if (hypot(x - 2.5, (y - 0.5) * 1.5) < 0.9) return COPPER.lo;
      return met(k === 1 ? COPPER.edge : wrapT(k === 3 ? hypot(x + 7.2, y - 0.2) * 1.2 : hypot(x - 2, y + 4) * 0.8, 1.2) < 0.4 ? COPPER.lo : COPPER.hi);
    }
    // A ring of small stars where a name ought to be, and a little green where nobody has rubbed.
    const w = wrapT(a * 2.55 + 0.5, 1), su = (w - 0.5) * 4.3, sv = q - 11;
    return star(su / 1.15, sv / 1.15) > 0 ? met(COPPER.edge) : met(q > R - 2.1 ? COPPER.lo : q > R - 3.4 && noise(x, y, 1, 0.8, 7) > 0.6 ? 0x35503f : COPPER.mid);
  });
  f.tube([[-1.4, 16.6, -2.4], [-0.6, 11.6, -3], [0, 10.4, 0], [0.6, 11.6, 3], [1.4, 16.6, 2.4]], 1.5, (t, q, x, y, z, side) => (side > 0 ? BLK.hi : BLK.mid));
  f.orb(0, 17, 0, 3.4, 2.3, 2.9, (dx) => (sin(dx * 8) > 0.5 ? BLK.edge : BLK.hi));
}, { K: 2.6, top: 17, r: 2.2, link: (t, q, x, y, z, side) => (abs(side) > 1.9 ? BLK.edge : noise(x, y, z, 1.1, 4) > 0.7 ? BLK.hi : BLK.mid) });

/* ------------------------------ what goes to the forge ------------------------------ */

const PINK = { lo: 0x8a4a54, mid: 0xa8606a, hi: 0xbe7a80, edge: 0xd29a9a };
/** Is (u across 0..1, v along) print on a ticket? Each is 13 long: ADMIT, ONE, a rule round it, and the one number. */
const ticket = (u, v) => {
  const k = wrapT(v, 13), e = min(u * 11, (1 - u) * 11, k - 0.7, 12.3 - k);
  if (k < 0.55) return wrapT(u * 11, 1.5) < 0.75 ? 0 : 2;
  if (abs(e - 0.9) < 0.3) return 1;
  return write('ADMIT', (k - 1.9) * 2.16, (u * 11 - 1.9) * 1.34) || write('ONE', (k - 3.6) * 2.16, (u * 11 - 6.1) * 1.34) ? 1 : 2;
};
/** A roll of tickets, and the end of it, which there is always another of. */
function ticketroll() {
  const f = forge({ K: 2.5, x: [-27, 34], y: 9, z: [-1, 41] }), R = 15, C = 17;
  f.fill(-17, -6, 0, 17, 6, 34, (x, y, z) => {
    const q = hypot(x, z - C), a = atan2(z - C, x), r = q + (a / TAU) * 1.3;
    if (r > R || q < 4.2) return null;
    if (q < 5.4) return abs(y) > 5.6 ? null : q < 4.8 ? 0x5a4630 : 0x7c6242;
    if (abs(y) > 5.4 - (hash3(floor(r / 1.3), 2, 0, 4) > 0.8 ? 0.5 : 0)) return null;
    if (r > R - 1) { const t = ticket((y + 5.4) / 10.8, a * R + 60); return t === 1 ? RED.lo : t === 0 ? PINK.lo : PINK.hi; }
    return wrapT(r, 1.3) < 0.5 ? PINK.lo : PINK.edge;
  });
  // The end comes off the top, over, and away along the ground in a curl.
  const way = [[0, 32], [9, 31], [16.6, 24], [18, 14], [20, 5], [25, 1.6], [30, 4.4], [31, 10], [27.6, 13], [24.4, 10.4]];
  const pts = []; for (let i = 0; i < way.length - 1; i++) for (let j = 0; j < 12; j++) { const t = j / 12, p = (k) => way[max(0, min(way.length - 1, k))], c = (n) => { const [a, b, d, e] = [p(i - 1)[n], p(i)[n], p(i + 1)[n], p(i + 2)[n]]; return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); }; pts.push([c(0), c(1)]); }
  const far = [0]; for (let i = 1; i < pts.length; i++) far.push(far[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  f.fill(-1, -6, -1, 33, 6, 35, (x, y, z) => {
    let b = 9, n = 0; for (let i = 0; i < pts.length; i++) { const d = hypot(pts[i][0] - x, pts[i][1] - z); if (d < b) { b = d; n = i; } }
    if (b > 0.62 || abs(y) > 5.4) return null;
    const t = ticket((y + 5.4) / 10.8, far[n] + 2.4);
    return n > pts.length - 2 && wrapT(y, 1.5) < 0.7 ? null : t === 1 ? RED.lo : t === 0 ? (abs(y) > 4.6 ? null : PINK.lo) : PINK.hi;
  });
  return f.done({ whole: true });
}

/** A piece of his side: paint over gesso over limewood, gold leaf along the edge. It twitches at flies. */
function gildedwood() {
  const k = forge({ K: 2.2, x: 24, y: 12, z: [-1, 42] }), turn = (pts) => pts.map(([x, y, z]) => [x, -y, z]);
  const f = { ...k, fill: (x0, y0, z0, x1, y1, z1, fn) => k.fill(x0, -y1, z0, x1, -y0, z1, (x, y, z) => fn(x, -y, z)), tube: (pts, ...o) => k.tube(turn(pts), ...o) };
  // The outline: two clean edges, which were carved, and two that were not.
  const edge = (x, z) => min(18 - x - z * 0.06, 38 - z + sin(x * 0.16) * 2, x + 19 - z * 0.2 - sin(z * 0.9) * 1.1 - sin(z * 2.3) * 0.7, z - 1 - (x > 0 ? x * 0.14 : 0) - abs(sin(x * 0.6)) * 1.4);
  const sw = (x, z) => 4.4 * sin(((x + 20) / 40) * PI) + 1.6 * sin(z * 0.11);
  f.fill(-22, -7, 0, 20, 11, 41, (x, y, z) => {
    const e = edge(x, z), h = sw(x, z), d = h + 3.4 - y, rough = min(x + 19 - z * 0.2 - sin(z * 0.9) * 1.1 - sin(z * 2.3) * 0.7, z - 1 - abs(sin(x * 0.6)) * 1.4);
    if (e < 0 || y < h - 5 || d < 0) return null;
    // Where it broke, the paint stops first, then the white under it, and then there is only wood.
    if (rough < 1.5 + noise(x, 0, z, 2, 3) * 2.2 && d < 1.5) return null;
    if (rough < 3.6 + noise(x, 0, z, 2, 3) * 2.2 && d < 0.75) return null;
    if (d < 0.75) {
      if (e < 3.4 && rough > 6) return e < 0.8 ? met(G.edge) : gesso(x, 0, z, 1.04);
      return e < 4.1 && rough > 6 ? RED.hi : dapple(x * 1.05, 0, z * 1.05, 1.04);
    }
    if (d < 1.5) return WHT.edge;
    const g = sin(x * 0.5 + sin(z * 0.18) * 2.4 + y * 1.4);
    return g > 0.6 ? 0x9a7a50 : g > -0.3 ? 0x86683f : 0x6a4e2c;
  });
  // A scroll off the harness, still on it, and one rose.
  const S = Array.from({ length: 18 }, (_, i) => { const w = -2.2 + i * 0.44, q = 7.6 * (1 - i / 21), x = 5 + cos(w) * q, z = 24 + sin(w) * q; return [x, sw(x, z) + 3.6, z]; });
  f.tube([[-9, sw(-9, 9) + 3.2, 9], [-2, sw(-2, 12.6) + 3.6, 12.6], ...S], prof([0, 0.8], [0.3, 2], [1, 1.1]), gilt);
  for (const [x, z, u, w] of [[-4, 11.6, -7, 17], [1, 15, 2, 8.6]]) f.tube([[x, sw(x, z) + 3.4, z], [(x + u) / 2, sw(x, z) + 4.6, (z + w) / 2], [u, sw(u, w) + 3.6, w]], (t) => 0.4 + 1.7 * sin(PI * min(1, t * 0.9 + 0.1)), (t, q) => met(q < 0.24 ? G.lo : G.edge), { flat: 0.6 });
  bloom(k, -8, -sw(-8, 26) - 4, 26, 4.8, { to: [0, -1, 0], cols: [RED.lo, RED.hi, 0xb4584e] });
  return f.done({ whole: true });
}

/** A length of barley-sugar pole, sawn off at both ends. One bar of a waltz. */
function brasspole() {
  const f = forge({ K: 2.5, x: 25, y: 12, z: [-1, 42] }), D = [0.94, 0, 0.341], A = [-20, 0, 6], LONG = 43;
  const bar = (x, y, z) => { const p = [x - A[0], y, z - A[2]], t = p[0] * D[0] + p[2] * D[2], v = -p[0] * D[2] + p[2] * D[0]; return [t, hypot(v, y), atan2(y, v)]; };
  f.fill(-22, -7, 0, 25, 7, 42, (x, y, z) => {
    const [t, r, a] = bar(x, y, z), w = wrapT((a / TAU) * 2 + t / 17, 1), out = 3.5 + 1.9 * sin(w * PI) ** 0.7, cut = min(t - sin(a) * 0.7, LONG - t + cos(a) * 0.9);
    if (cut < 0 || r > out || (r < 2.5 && cut < 5)) return null;
    if (r < 3 && cut < 5) return BRASS.lo;
    if (cut < 0.8) return met(0xf0d494);
    return met(w < 0.12 || w > 0.9 ? BRASS.lo : tone(w < 0.36 ? BRASS.hi : w < 0.66 ? 0xe6c478 : w < 0.8 ? BRASS.hi : BRASS.mid, t > 14 && t < 32 ? 1.06 : 0.9));
  });
  // A collar with a loop of red cord through it: the bolt that held the horse on is still there.
  for (const t of [8, 11.6]) { const c = [A[0] + D[0] * t, 0, A[2] + D[2] * t]; round(f, c, D, 6.4, 0.9, (q) => (q < 0.7 ? met(BRASS.mid) : met(0xe6c478))); }
  { const c = [A[0] + D[0] * 9.8, 0, A[2] + D[2] * 9.8]; round(f, c, D, 5.8, 1.6, (q, o, u, v) => (q < 0.8 ? met(BRASS.mid) : wrapT(atan2(v, u) * 3.5, 1) < 0.3 ? RED.lo : RED.hi)); }
  f.tube([[-12, -5.4, 9.6], [-12, -8.4, 5], [-9, -9.4, 1.4], [-4, -8.8, 1.2], [-4.6, -7, 4.6], [-9.6, -5.8, 8.6]], 0.95, (t) => (wrapT(t * 18, 1) < 0.3 ? RED.lo : RED.hi));
  // It lies across a scrap of horse, which has a rose on it.
  f.orb(9, 0, 3, 9.6, 8, 9.4, (dx, dy, dz, x, y, z) => { const [, q] = bar(x, y, z); return z < 0 || q < 3.4 ? null : z < 1.4 ? met(G.hi) : dapple(x, y, z); }, 2.4);
  bloom(f, 9, -8, 5.4, 3.9, { cols: [RED.lo, RED.hi, 0xb4584e] });
  return f.done({ whole: true });
}

export const shields = { pennyseershield };
export const capes = { farrowscape, ringmastercape };
export const necks = { strongmanneck, pennyseerneck };
export const rings = { dapplegrinring };
export const materials = { ticketroll, gildedwood, brasspole };
