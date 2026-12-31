import { hash3 } from '../../../engine/voxel.js';
import { forge, lit, met, tone, blend, lerp, ease, prof, line, wraps, ring, shard } from '../../forgeKit.js';
import { GRAIN, piece, trunk, dome, fingers, stand } from '../../regalia.js';
import { drape, noise, step, wrapT } from '../castleKit.js';
import { finger, necklace } from '../trinkets.js';

/**
 * What the crew of the Rimewake went down in (src/data/lowGear.js): Jarl Hrodvar's drowned mail, his long sword Wakecleaver
 * and the steering oar, the shieldmaiden's bow, hammer, board and torc, and what there is of the walrus. Sea-iron gone
 * dark, bronze gone brown, white fur frozen into points, and the crew's own teal light wherever two pieces meet.
 */
const { abs, sin, cos, min, max, hypot, atan2, floor, sqrt, PI } = Math;
const TAU = PI * 2;
const I = { lo: 0x10151b, dark: 0x1b232b, base: 0x27323c, mid: 0x35424d, hi: 0x53636e, edge: 0x82949e };
const Z = { lo: 0x24150a, base: 0x46290f, mid: 0x643f18, hi: 0x8a5d28, edge: 0xb98a4a };
const FUR = { lo: 0x5d676f, mid: 0x7f8990, hi: 0x9fa9af, tip: 0xc9d6dd };
const HIDE = { lo: 0x1c130e, mid: 0x36261b, hi: 0x574030 };
const WOOL = { lo: 0x262b33, mid: 0x363d47, hi: 0x4a525d };
const ICE = { lo: 0x2f5f72, mid: 0x5f97aa, hi: 0xa9d3df, edge: 0xeefbff };
const SILVER = { lo: 0x4b545f, base: 0x7c8894, hi: 0xb4c0ca, edge: 0xeaf2f8 };
const IVORY = { lo: 0x7c6844, mid: 0xb09c70, hi: 0xd6c8a0, edge: 0xf4ecd2 };
const OAK = { lo: 0x23190f, mid: 0x44311f, hi: 0x64492f };
const ROPE = { lo: 0x4a3a22, hi: 0x86704a };
/** The light the drowned see by, 0 to 1. */
const corpse = (h) => lit(h > 0.8 ? 0xd2fff4 : h > 0.55 ? 0x66e2cc : h > 0.3 ? 0x29a892 : 0x10605a);

/** The same where it only shows through a join: here and there, never as a line. */
const glimmer = (u, seed = 0) => { const n = noise(u, seed, 0, 2.6, 33); return n > 0.62 ? corpse(n > 0.86 ? 0.6 : 0.34) : met(0x0c1418); };

/* ------------------------------ surfaces ------------------------------ */

/** Sea-iron: beaten, dark, a little frost in the hollows. */
const iron = (x, y, z, k = 1) => { const n = noise(x, y, z, 3.6, 21); return met(tone(n > 0.8 ? I.mid : n < 0.18 ? I.dark : I.base, step(k))); };
const bronze = (t, q, x, y, z, side) => met(side > 0 ? Z.hi : Z.mid);
/** Ring mail: `u` across and `z` up, each row half a ring along from the one below. */
const mail = (u, z, k = 1) => {
  const row = floor(z / 1.67), a = wrapT(u + (row & 1) * 1.25, 2.5);
  return met(tone(a < 0.9 ? I.lo : a < 1.7 ? I.mid : I.base, k * (wrapT(z, 1.67) > 0.83 ? 1.16 : 0.92)));
};
const wood = (u, z, k = 1) => { const g = sin(u * 2.3 + sin(z * 0.1) * 1.6); return tone(g > 0.62 ? OAK.hi : g < -0.6 ? OAK.lo : OAK.mid, k); };
const wool = (u, z, k = 1) => tone(sin(u * 0.8 + sin(z * 0.2) * 0.8) > 0.55 ? WOOL.hi : noise(u, z, 0, 4, 5) < 0.2 ? WOOL.lo : WOOL.mid, step(k));
const hide = (u, z, k = 1) => { const n = noise(u, z, 0, 4.4, 8); return tone(n > 0.82 ? HIDE.hi : n < 0.14 ? HIDE.lo : HIDE.mid, step(k)); };
const tarred = wraps.wind(0x4c3c28, 0x1c140c, 2.1, 0.26);
const rope = wraps.wind(ROPE.hi, ROPE.lo, 2.2, 0.26);

/** The thick of the fur, in streaks that run with it: `u` across, `z` along. */
const pelt = (u, z) => { const n = hash3(floor(u * 0.9), floor(z / 7 + hash3(floor(u * 0.9), 1, 0, 3)), 0, 7); return n > 0.7 ? FUR.hi : n < 0.24 ? FUR.lo : FUR.mid; };

/** One lock of frozen fur from `at` along `dir`, hanging by `sag` as it goes: grey at the root, ice at the point. */
function lock(f, at, dir, long, r = 1.5, sag = 0.3, k = 1) {
  const P = [0, 0.5, 1].map((t) => at.map((v, i) => v + dir[i] * long * t - (i === 2 ? sag * long * t * t : 0)));
  f.tube(P, (t) => r * (1 - t) ** 0.7 + 0.15, (t, q, x, y, z, side) => tone(t > 0.8 ? FUR.tip : t > 0.5 ? FUR.hi : t > 0.2 || side > 0 ? FUR.mid : FUR.lo, k));
}
/** Rows of locks round an oval at (cx, cy): `rows` of [z, radius x, radius y, length, slope down, how many]. */
function ruff(f, rows, { cx = 0, cy = 0, only = null, r = 1.7 } = {}) {
  rows.forEach(([z, rx, ry, long, down, n], j) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + (j & 1) * 0.5) / n) * TAU, h = hash3(i, j, n, 4);
      if (only && !only(a)) continue;
      const c = cos(a), s = sin(a);
      lock(f, [cx + c * rx, cy + s * ry, z + (h - 0.5) * 1.2], [c * 0.8, s * 0.8, -down], long * (0.8 + h * 0.4), r, 0.25, 0.94 + (i % 3) * 0.05);
    }
  });
}
/** Icicles hanging at each [x, y, z, length]. */
const icicles = (f, list, r = 0.9) => { for (const [x, y, z, l] of list) f.tube([[x, y, z], [x * 1.01, y * 1.01, z - l]], [r, 0.2], (t, q, X, Y, Q, side) => (t > 0.75 ? ICE.edge : side > 0 ? ICE.hi : ICE.mid), { curve: false }); };

/**
 * The knot the crew carved on everything, on a disc of radius 1: one cord in four loops, in a ring. 0 off the cord, 1 on
 * it, 2 on its bright side.
 */
const knot = (u, v) => {
  const r = hypot(u, v), a = atan2(v, u), d = r - (0.46 + 0.24 * cos(a * 4));
  return r > 1 ? 0 : r > 0.84 ? (r > 0.92 ? 1 : 2) : abs(d) < 0.11 ? (d > 0 ? 2 : 1) : 0;
};
/** The same where there is room for it: two cords, each going over the other and then under. */
const braid = (u, v) => {
  const r = hypot(u, v), a = atan2(v, u);
  if (r > 1) return 0;
  if (r > 0.86) return r > 0.93 ? 1 : 2;
  const p = r - (0.45 + 0.27 * cos(a * 4)), q = r - (0.45 - 0.27 * cos(a * 4)), first = sin(a * 4) > 0, [m, n] = first ? [p, q] : [q, p];
  if (abs(m) < 0.09) return m > 0 ? 2 : 1;
  if (abs(m) < 0.13) return 0;
  return abs(n) < 0.09 ? (n > 0 ? 2 : 1) : 0;
};

/** Three ways out of `at`: forward, up and to the side, `s` units to one. */
function frame(at, fwd, up, s) {
  const n = (v) => { const l = hypot(...v) || 1; return v.map((q) => q / l); };
  const e = n(fwd), d = e.reduce((q, v, i) => q + v * up[i], 0), u = n(up.map((v, i) => v - e[i] * d));
  const w = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]];
  return (a, b, c = 0) => at.map((v, i) => v + (e[i] * a + u[i] * b + w[i] * c) * s);
}
/** The head on the prow: long jaws, a curl at the end of the nose, ears laid back. `cols` [lo, mid, hi, edge]. */
function drake(f, at, fwd, up, s, { cols = [Z.lo, Z.mid, Z.hi, Z.edge], M = met, eye = corpse(0.7), curl = true } = {}) {
  const P = frame(at, fwd, up, s), T = (pts, r, paint, o) => f.tube(pts.map((p) => P(...p)), typeof r === 'function' ? (t) => r(t) * s : r.map((v) => v * s), paint, o);
  const skin = (t, q, x, y, z, side) => M(side > 0 ? cols[2] : cols[1]);
  T([[-3.4, -0.4], [0, 0.6], [3.4, 0.6], [6.6, 0.3]], prof([0, 2.3], [0.35, 2.5], [0.7, 1.7], [1, 1.35]), skin);
  if (curl) T([[6, 0.6], [8.2, 1.4], [8.8, 3.2], [7.4, 4.2], [6.3, 3.2]], [1.25, 0.5], (t) => M(t > 0.7 ? cols[3] : cols[2]));
  T([[-1, -1.8], [2.4, -3.2], [5.6, -3.4], [7.2, -2.6]], [1.35, 0.55], (t) => M(t > 0.8 ? cols[2] : cols[1]));
  for (const c of [-1, 1]) {
    for (const a of [3, 4.6, 6.1]) T([[a, -0.5, c * 0.9], [a + 0.1, -2.1, c * 0.9]], [0.5, 0.2], M === met ? met(cols[3]) : cols[3], { curve: false });
    T([[-0.8, 2.5, c * 1.3], [1.4, 3, c * 1.6], [3.6, 2, c * 1.3]], [0.75, 0.45], M(cols[3]));
    T([[-1.4, 1.8, c * 1.4], [-4, 3.8, c * 2], [-7.2, 4.4, c * 1.8], [-9.4, 3.2, c * 1.4]], [1.3, 0.35], (t) => M(t > 0.65 ? cols[3] : cols[2]));
    f.orb(...P(1.6, 1.3, c * 1.7), 0.95 * s, 0.95 * s, 0.95 * s, eye);
  }
}
/** A raven's head, its beak along `fwd`. */
function raven(f, at, fwd, up, s, { cols = [SILVER.lo, SILVER.base, SILVER.hi, SILVER.edge], M = met, eye = corpse(0.6), ruffled = true } = {}) {
  const P = frame(at, fwd, up, s), T = (pts, r, paint, o) => f.tube(pts.map((p) => P(...p)), r.map((v) => v * s), paint, o);
  T([[-3, -0.8], [-0.4, 0.4], [1.8, 0.2]], [2.1, 1.9], (t, q, x, y, z, side) => M(side > 0 ? cols[2] : cols[1]));
  f.orb(...P(0, 0.4), 2.6 * s, 2.6 * s, 2.6 * s, (dx, dy, dz) => M(dz + dx > 0.5 ? cols[2] : cols[1]));
  T([[1.4, 0.5], [4.4, 0.6], [6.6, 0], [7.8, -1.6]], [1.7, 0.35], (t, q, x, y, z, side) => M(t > 0.75 ? cols[3] : side > 0 ? cols[2] : cols[1]));
  T([[1.6, -1], [4.4, -1.1], [6.4, -1.5]], [1, 0.35], M(cols[0]));
  for (const c of [-1, 1]) {
    f.orb(...P(0.9, 1, c * 2), 0.85 * s, 0.85 * s, 0.85 * s, eye);
    if (ruffled) for (const [b, l] of [[1.2, 3.4], [-0.6, 4.4], [-2, 3.8]]) T([[-1, b, c * 1.3], [-3.4, b - 0.4, c * 1.8], [-3 - l * 0.7, b - 1.6, c * 1.6]], [0.95, 0.25], (t) => M(t > 0.6 ? cols[2] : cols[1]));
  }
}

/* ------------------------------ the Drowned Mail ------------------------------ */

const suit = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-20, 20], [-26, 24], [-13, 40]);
    const front = (x, out = 0) => -(14.6 + out) * max(0.02, 1 - min(1, abs(x) / (13.8 + out)) ** 2.3) ** (1 / 2.3);
    // The curtain of mail, from the brow band to the shoulders, open at the face.
    trunk(f, -12, 14, (z) => 13.4 + max(0, 4 - z) * 0.22, (z) => 14.2 + max(0, 4 - z) * 0.18, (z) => 14.4 + max(0, 4 - z) * 0.2, (p) => {
      if (p.front && abs(p.x) < 9.4 + max(0, -p.z) * 0.06) return null;
      const foot = -11.4 + abs(sin(p.u * 0.5)) * 1.8;
      return p.z < foot ? null : p.z < foot + 1.3 ? met(Z.mid) : mail(p.u, p.z);
    }, { inner: 1.8, pow: 2.2 });
    // The skull: four plates of sea-iron between bands.
    dome(f, 13, 15, 29.6, 13.8, 14.8, 14.8, (p) => {
      const a = atan2(p.x, -p.y), rib = abs(wrapT(a * 4 / PI + 0.5, 1) - 0.5) * (1.2 - p.h * 0.5) * 11;
      if (p.z < 17.6) return p.z < 13.8 ? glimmer(p.u) : p.z > 16.9 || p.z < 14.6 ? met(I.hi) : wrapT(a * 5.1, 1) < 0.24 ? met(I.edge) : met(I.mid);
      if (rib < 1.5) return met(rib < 0.7 ? I.hi : I.mid);
      return noise(p.x, p.y, p.z, 2.4, 3) > 0.9 && p.z > 24 ? ICE.hi : iron(p.x, p.y, p.z, 0.96 + p.h * 0.1);
    }, { core: I.lo });
    // The spectacles: a ring of iron round each eye and a bar down the nose, bronze brows drawn up over them.
    f.fill(-13, -19, 1, 13, -4, 16, (x, y, z) => {
      const ax = abs(x), d = y - front(x, 0.6);
      if (d < 0 || d > 1.9) return null;
      const r = hypot((ax - 5.4) / 4.9, (z - 10.6) / 4.2), hole = hypot((ax - 5.4) / 3.3, (z - 10.8) / 2.5);
      if (hole < 1) return 0;
      if (r < 1) return met(hole < 1.22 ? I.lo : r > 0.86 ? I.edge : I.hi);
      if (ax < 1.7 && z > 2.6 && z < 13) return met(ax < 0.6 ? I.edge : z < 3.6 ? I.edge : I.mid);
      return z > 12.6 && ax < 12 ? met(I.mid) : null;
    });
    for (const k of [-1, 1]) {
      f.tube([[k * 1.2, front(1, 2), 13.4], [k * 5, front(5, 2.2), 16.2], [k * 9.6, front(9.6, 2.2), 15.6], [k * 13.4, front(12.6, 2.4), 18.6]], [1.35, 0.6], (t, q, x, y, z, side) => met(wrapT(t * 8, 1) < 0.2 ? Z.lo : side * k > 0 ? Z.edge : Z.hi));
      // Cheek plates, hung on a rivet.
      f.fill(k > 0 ? 7 : -16, -16, -5, k > 0 ? 16 : -7, 3, 11, (x, y, z) => {
        const ax = abs(x), q = hypot((y + 6) / 8.4, (z - 3.6) / 7.6), out = 15.2 * max(0, 1 - min(1, abs(y) / 16) ** 2.4) ** (1 / 2.4), d = out - ax;
        if (q > 1 || d < 0 || d > 1.8 || ax < 7.4) return null;
        return q > 0.88 ? met(I.edge) : q > 0.76 ? met(I.dark) : iron(x, y, z, 1.1);
      });
      f.orb(k * 14.8, -4, 9, 1.4, 1.6, 1.6, met(Z.hi));
    }
    // The dragon over the crest, its chin on the brow and its tail down the nape.
    const spine = [[0, 15.8, 6], [0, 16, 15], [0, 12.4, 24.6], [0, 4, 31], [0, -5, 32.4], [0, -11.4, 28.8], [0, -14.4, 25]];
    f.tube(spine, prof([0, 0.8], [0.25, 1.9], [0.7, 2.5], [1, 2.2]), (t, q, x, y, z, side) => met(wrapT(t * 24, 1) < 0.24 ? Z.lo : abs(x) < 0.8 ? Z.hi : Z.mid));
    for (let i = 0; i < 9; i++) {
      const t = 0.14 + i * 0.09, q = t * 6, j = floor(q), p = spine[j].map((v, n) => lerp(v, spine[min(6, j + 1)][n], q - j)), l = hypot(p[1], p[2] - 14) || 1;
      f.tube([p, [0, p[1] + (p[1] / l) * 4.6 + 1.2, p[2] + ((p[2] - 14) / l) * 4.6]], [1.3, 0.3], (v) => met(v > 0.5 ? Z.edge : Z.hi), { curve: false });
    }
    drake(f, [0, -16.4, 23.6], [0, -0.93, -0.36], [0, -0.36, 0.93], 1.12);
    icicles(f, [[-11.8, front(11, 1.4), 13.6, 5], [-9.6, front(9.6, 1.8), 13.4, 2.6], [11.4, front(11, 1.4), 13.6, 3.6], [9, front(9, 1.8), 13.4, 2.2], [-13.8, -2.4, 13.6, 3], [13.8, -3, 13.6, 5], [14, 2, 13.6, 3.4], [-14, 3, 13.6, 4.4]], 0.95);
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 27, [-30, 24], [-13, 47]);
    const A = prof([-9, 18], [0, 16.8], [9, 15.8], [25, 17.8], [34, 17.2], [38, 13.4]), Y = prof([-9, 16.4], [0, 15], [9, 14.2], [25, 17], [32, 15.8], [38, 11.6]), B = prof([-9, 16.2], [0, 15], [9, 13.8], [26, 14.6], [38, 11.4]);
    // Ring mail to the hip, a belt of hide round it.
    trunk(f, -9, 38, A, Y, B, (p) => {
      if (p.z < -7.6) return met(wrapT(p.u, 2.5) < 0.9 ? Z.lo : Z.hi);
      if (p.z > 1 && p.z < 7.4) return p.z < 1.9 || p.z > 6.5 ? HIDE.hi : wrapT(p.u + 2, 4.2) < 1.2 && abs(p.z - 4.2) < 0.9 ? met(Z.hi) : HIDE.mid;
      return mail(p.u, p.z);
    }, { core: I.lo });
    // Three broad bands of iron, each lapped over the one below, and the light between them.
    for (let i = 0; i < 3; i++) {
      const z0 = 9.4 + i * 8.2, up = (z) => 0.9 + (z0 + 8.6 - z) * 0.22;
      trunk(f, z0 - 1.6, z0 + 8.6, (z) => A(z) + up(z), (z) => Y(z) + up(z), (z) => B(z) + up(z), (p) => {
        const sag = p.front ? 1.6 * max(0, 1 - (p.x / 15) ** 2) : 0, v = p.z - z0 + sag, ax = abs(p.u);
        if (v < 0 || v > 9.4) return null;
        if (ax > 18 && ax < 21.6) return abs(v - 4.2) < 1.5 ? (abs(v - 4.2) < 0.6 && abs(ax - 19.8) < 0.8 ? met(Z.hi) : HIDE.mid) : null;
        if (v < 0.9) return met(I.edge);
        if (v < 1.7) return met(I.lo);
        if (v > 7.7) return glimmer(p.u, i);
        if (abs(v - 3.2) < 0.9 && abs(wrapT(p.u, 7.4) - 3.7) < 0.9) return met(I.hi);
        return iron(p.u, 0, p.z, 0.96 + v * 0.02);
      }, { inner: 2.6 });
    }
    // The longship, in bronze: hull, posts, shields along the side, and the sail full.
    const skin = (x, z) => -Y(z) * max(0.05, 1 - (abs(x) / A(z)) ** 2.6) ** (1 / 2.6) - 3.3;
    const at = (x, z, o = 0) => [x, skin(x, z) - o, z];
    f.fill(-11, -26, 12, 11, -12, 32, (x, y, z) => {
      const d = y - skin(x, z);
      if (abs(d) > 1.5) return null;
      const keel = 14.4 + (x / 9.6) ** 2 * 2.6, rail = 18 + (abs(x) / 9.6) ** 2.4 * 4;
      if (abs(x) < 9.8 && z > keel && z < rail) return met(z > rail - 0.9 ? Z.edge : wrapT(z - (x / 9.6) ** 2 * 3, 1.7) < 0.6 ? Z.lo : Z.mid);
      const w = 6 - abs(z - 26.4) * 0.12, belly = (x / 6) ** 2 * 1.4;
      if (abs(x) < w && z > 21.6 + belly && z < 31 && abs(d) < 1.2) return z > 30 || z < 22.4 + belly ? met(Z.edge) : floor((x + 30) / 2.4) & 1 ? met(Z.hi) : 0x5e1c1a;
      return null;
    });
    f.tube([at(0, 18, 0.4), at(0, 32.4, 0.4)], 0.8, met(Z.hi), { curve: false });
    for (const k of [-1, 1]) f.tube([at(k * 9, 19, 0.4), at(k * 11, 22.4, 0.6), at(k * 11.4, 26, 0.8), at(k * 9.4, 27.4, 1), at(k * 8.6, 25.6, 1)], [1.3, 0.6], bronze);
    for (let i = -3; i <= 3; i++) f.orb(...at(i * 2.5, 18.6 + abs(i) ** 2 * 0.2, 1), 1.35, 0.9, 1.35, (dx, dy, dz) => met(hypot(dx, dz) < 0.4 ? Z.edge : i & 1 ? I.edge : Z.hi));
    for (const i of [-3, -1, 1, 3]) f.tube([at(i * 2.2, 17, 0.6), at(i * 2.8, 12.6, 1.2)], [0.6, 0.45], met(Z.hi), { curve: false });
    // The buckle: a knot in a ring.
    f.fill(-5, -19.4, -0.8, 5, -13, 9.2, (x, y, z) => { const q = knot(x / 4.8, (z - 4.2) / 4.8), r = hypot(x, z - 4.2) / 4.8; return r > 1 || y < -16.6 - (q ? 1.2 : 0) ? null : q === 2 ? met(Z.edge) : q ? met(Z.hi) : met(Z.lo); });
    // White fur at the collar, stiff with frost.
    f.lathe(33.4, 42.4, prof([33.4, 15.6], [38, 14.4], [42.4, 12.6]), (z, a, q) => (q < 0.74 ? null : pelt(a * 14, z)));
    ruff(f, [[35.4, 14.6, 13.2, 8.4, 1.15, 30], [37.6, 14, 12.8, 7.6, 0.7, 28], [40.4, 12.6, 12, 5.6, 0.16, 24]], { r: 1.7 });
    return stand(f);
  }], ['back', () => {
    const f = piece(GRAIN.body, 18, [10, 26], [4, 40]);
    // The crew's knot between the shoulders, on two straps.
    for (const k of [-1, 1]) f.tube([[k * 13.4, 14.2, 33], [k * 8, 17.6, 27], [0, 18.4, 21.6], [-k * 9, 17.4, 14], [-k * 14, 14.6, 8]], 1.7, (t, q, x, y, z) => (q > 0.8 ? HIDE.hi : HIDE.mid), { flat: 0.6 });
    f.fill(-8, 15, 13.6, 8, 23, 29.6, (x, y, z) => { const u = x / 7.6, v = (z - 21.6) / 7.6, q = knot(u, v), r = hypot(u, v); return r > 1 || y > 19.4 + (q ? 1.5 : 0) ? null : q === 2 ? met(Z.edge) : q ? met(Z.hi) : r < 0.2 ? corpse(0.8) : met(I.dark); });
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-17, 26], [-21, 22], [-19, 26]);
    // A sleeve of mail, and the one round plate over it, rimmed and bossed as a shield is.
    f.lathe(-17, 9, prof([-17, 11.6], [-6, 12.8], [9, 12.4]), (z, a, q, x) => (x < -9 ? null : z < -15.8 ? met(wrapT(a * 5, 1) < 0.4 ? Z.lo : Z.hi) : mail(a * 12, z)), { cx: 1, cy: 1 });
    f.orb(6.4, 1, -1.6, 13.4, 14.2, 14.2, (dx, dy, dz, x, y, z) => {
      const r = hypot(dy, dz), a = atan2(dz, dy);
      if (dx < 0.12) return null;
      if (r < 0.24) return met(r < 0.12 ? Z.edge : Z.hi);
      if (r < 0.3) return met(I.lo);
      if (r > 0.88) return met(r > 0.94 ? I.edge : Z.mid);
      if (r > 0.82) return met(I.lo);
      if (abs(r - 0.56) < 0.07 && abs(wrapT(a * 4 / PI, 1) - 0.5) < 0.24) return met(Z.hi);
      return iron(y, z, 0, 1.06);
    }, 2.1);
    // The light, where the plate meets the mail.
    f.lathe(-14.6, -13.6, 12.9, (z, a, q, x) => (x < 2 || q < 0.9 ? null : glimmer(a * 12, 5)), { cx: 1, cy: 1 });
    // The fur: laid over the top of it, combed down and frozen.
    f.orb(-0.6, 1, 9, 13.4, 14, 8, (dx, dy, dz, x, y, z) => (z < 5 ? null : pelt(atan2(y - 1, x + 0.6) * 13, hypot(x, y) * 1.4)), 2.2);
    ruff(f, [[6.6, 12, 12.8, 9, 1.5, 26], [9.8, 11.4, 12.2, 9, 1.1, 24], [13, 9.4, 10, 8.4, 0.7, 20], [15.6, 5.6, 6.4, 7.6, 0.3, 14], [16.6, 1.4, 1.8, 5.4, -0.2, 6]], { cx: -0.6, cy: 1, r: 1.8, only: (a) => cos(a) > -0.8 });
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, [-16, 18], [-15, 18], [-18, 8]);
    // Hide, laced under splints of iron; two arm-rings a jarl gave for rowing, one of them twisted, one with a head at each end.
    f.lathe(-15, 1.6, prof([-15, 9.2], [-10, 8.8], [-2, 9.4], [1.6, 9.8]), (z, a) => (z < -13.8 ? HIDE.hi : hide(a * 9, z)), { cy: 1 });
    for (let i = 0; i < 7; i++) {
      const a = -PI * 0.5 + (i - 3) * 0.6 + 0.4;
      f.tube([[cos(a) * 9.5, 1 + sin(a) * 9.5, -13], [cos(a) * 9.7, 1 + sin(a) * 9.7, -0.4]], 1.5, (t, q, x, y, z, side) => met(t < 0.08 || t > 0.92 ? I.edge : side > 0 ? I.hi : I.base), { curve: false });
    }
    const coil = (z, n, t0) => Array.from({ length: n + 1 }, (_, i) => { const a = t0 + (i / n) * TAU * 0.94; return [cos(a) * 11.2, 1 + sin(a) * 11.2, z + sin(i * 0.2) * 0.2]; });
    f.tube(coil(-10.6, 30, 0), 1.35, (t, q, x, y, z) => met(wrapT(t * 26 + (z + 10.6) * 0.3, 1) < 0.3 ? Z.lo : wrapT(t * 26 + (z + 10.6) * 0.3, 1) > 0.75 ? Z.edge : Z.hi), { curve: false });
    f.tube(coil(-5, 30, -0.5), 1.25, bronze, { curve: false });
    drake(f, [9.8, -4.6, -5], [0.5, 0.86, 0.1], [0, 0, 1], 0.46);
    ruff(f, [[0.4, 9.4, 9.4, 5, 1, 22], [2.6, 8.8, 8.8, 4.6, 0.3, 18]], { cy: 1, r: 1.4 });
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 14, [-10, 13], [-17, 3]);
    // Mail on the back of the hand, hide in the palm where the oar goes.
    fingers(f, (t, i, e) => (t > 0.62 ? hide(t * 20, i * 3, 1.1) : t < 0.05 ? met(I.mid) : mail(t * 26, i * 4 + e * 2)), 2.45);
    f.lathe(-8, 0.6, prof([-8, 7.6], [-4, 8.7], [0.6, 8.8]), (z, a, q, x) => (z > -0.6 ? met(Z.hi) : x < 1 ? hide(a * 8, z) : mail(a * 8, z)), { cy: 1 });
    f.fill(6, -5, -7.4, 12, 7, 0, (x, y, z) => { const q = knot((y - 1) / 3.6, (z + 3.8) / 3.4); return hypot((y - 1) / 3.6, (z + 3.8) / 3.4) > 1 || x > 9.8 + (q ? 0.8 : 0) ? null : q ? met(q === 2 ? Z.edge : Z.hi) : met(Z.lo); });
    return stand(f);
  }]],
  legs: [['thigh', () => {
    const f = piece(GRAIN.body, [-14, 19], [-18, 16], [-30, 4]);
    f.lathe(-28, -12, prof([-28, 9.8], [-12, 10.6]), (z, a) => wool(a * 10, z), { cx: 1, cy: 0.6 });
    // The skirt of mail, slit before and behind for the bench, its edges bound in hide.
    f.lathe(-21, 2, prof([-21, 14], [-8, 12.6], [2, 11.4]), (z, a, q) => {
      if (q < 0.88) return null;
      const slit = min(abs(wrapT(a + PI * 0.56 + PI, TAU) - PI), abs(wrapT(a - PI * 0.56 + PI, TAU) - PI)) - max(0, -z - 3) * 0.021;
      if (slit < 0) return null;
      const foot = z + 20.6 - abs(sin(a * 6)) * 1.6;
      if (foot < 0) return null;
      return slit < 0.1 ? HIDE.hi : foot < 1.3 ? met(Z.mid) : mail(a * 13, z);
    }, { cx: 1, cy: 0.6 });
    // A ship's axe-loop and a coil of line at the hip.
    f.tube(Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * TAU; return [13.6, 0.4 + cos(a) * 3.4, -5 + sin(a) * 4]; }), 1.15, (t) => (wrapT(t * 16, 1) < 0.3 ? ROPE.lo : ROPE.hi), { curve: false });
    f.tube(Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * TAU + 0.6; return [14.8, 1 + cos(a) * 3, -5.8 + sin(a) * 4.4]; }), 1.05, (t) => (wrapT(t * 16 + 0.4, 1) < 0.3 ? ROPE.lo : tone(ROPE.hi, 0.9)), { curve: false });
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-13, 16], [-19, 13], [-24, 10]);
    // Wool, wound in strips.
    f.lathe(-23, 8, prof([-23, 9], [-12, 10], [-2, 9.8], [8, 9.8]), (z, a) => (wrapT(z + a * 0.7, 4.4) < 0.7 ? WOOL.lo : wool(a * 10, z, 1.06)), { cx: 1, cy: 0.5 });
    // Splints down the shin, two straps across them.
    for (let i = -2; i <= 2; i++) {
      const a = -PI / 2 + i * 0.5, long = -20 + abs(i) * 1.4;
      f.tube([[1 + cos(a) * 10, 0.5 + sin(a) * 9.8, long], [1 + cos(a) * 11.2, 0.5 + sin(a) * 11, -12], [1 + cos(a) * 11, 0.5 + sin(a) * 10.8, -5]], 1.95, (t, q, x, y, z, side) => met(t < 0.08 || t > 0.94 ? I.edge : side > 0.5 ? I.hi : side < -2 ? I.dark : I.base));
    }
    for (const z of [-9.4, -17]) f.lathe(z - 1.1, z + 1.1, (q) => 12.4 - (q < -14 ? 0.7 : 0), (q, a, k, x, y) => (k < 0.86 ? null : abs(wrapT(a * 5.1, 1) - 0.5) < 0.16 && abs(q - z) < 0.7 ? met(Z.hi) : HIDE.mid), { cx: 1, cy: 0.5 });
    // The knee: iron, with the knot on it in bronze and the light coming through between the cords.
    f.orb(1, -5.4, 1, 8.8, 7.6, 8.4, (dx, dy, dz) => (hypot(dx, dz) > 0.98 ? met(I.hi) : dy < 0.2 ? iron(dx * 8, 0, dz * 8, 1.05) : met(I.dark)), 2.3);
    f.fill(-6, -17, -6, 8, -8, 8, (x, y, z) => {
      const u = (x - 1) / 6, v = (z - 1) / 6, r = hypot(u, v), q = knot(u, v);
      return r > 1 || y < -13.2 - (1 - r * r) * 1.4 - (q ? 1 : 0) ? null : q === 2 ? met(Z.edge) : q ? met(Z.hi) : r < 0.3 ? corpse(0.6 - r) : met(Z.lo);
    });
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-14, 16], [-25, 17], [-10, 9]);
    f.fill(-9, -22, -8.2, 11, 10, 3, (x, y, z) => {
      const u = x - 1, w = y > -9 ? 8.8 : 8.8 * sqrt(max(0, 1 - ((-9 - y) / 11.6) ** 2.3)), h = y < -5 ? 1.8 + (y + 5) * 0.36 : 2.4;
      if (abs(u) > w || z > h || (y > 5 && ((y - 5) / 5) ** 2 + (u / 9) ** 2 > 1)) return null;
      if (z < -6.4) return z < -7.4 ? HIDE.lo : HIDE.hi;
      if (z < -5.6) return HIDE.lo;
      // Iron at the toe, nailed on.
      if (y < -12) return y > -13.2 ? met(I.edge) : iron(x, y, z, 1.1);
      if (abs(u) < 0.6 && y < 0) return HIDE.lo;
      return hide(y, z + x * 0.4, 1.1);
    });
    for (const u of [-4, 0, 4]) f.orb(1 + u, -12.8, 0.4 - abs(u) * 0.16, 0.9, 0.9, 0.9, met(I.edge));
    for (const [x, y] of [[-4.4, -16], [1, -19], [6.4, -16]]) f.tube([[x, y, -6.8], [x, y - 1.6, -8.6], [x, y - 2.6, -9.6]], [1.2, 0.35], (t) => met(t > 0.5 ? I.edge : I.hi));
    // The fur turned out at the ankle, bound with cord.
    f.lathe(-1, 5, prof([-1, 10.4], [5, 10.8]), (z, a, q) => (q < 0.7 ? null : pelt(a * 11, z)), { cx: 1 });
    ruff(f, [[1.6, 9.8, 9.6, 5, 1.5, 24], [4.4, 9.6, 9.4, 4.8, 0.8, 22]], { cx: 1, r: 1.45 });
    for (const z of [-2.4, -4.2]) f.lathe(z - 0.7, z + 0.7, 9.8, (q, a, k) => (k < 0.8 ? null : wrapT(a * 4, 1) < 0.3 ? ROPE.lo : ROPE.hi), { cx: 1, cy: 0.4 });
    return stand(f);
  }]],
};

/* ------------------------------ what they fought with ------------------------------ */

/** Runes down a stave: one every 7 units of `a`, `s` across. Which strokes a rune has is its own affair. */
const rune = (a, s) => {
  const n = floor(a / 7), v = a - n * 7;
  if (v > 5.4 || abs(s) > 1.6) return false;
  if (abs(s + 0.9) < 0.36) return true;
  const h = floor(hash3(n, 3, 1, 9) * 5), up = (from, lean) => abs(v - from - (s + 0.9) * lean) < 0.42 && s > -0.9;
  return h === 0 ? up(4.6, -0.9) || up(2.8, -0.9) : h === 1 ? up(2.2, 0.9) : h === 2 ? up(3.6, -1) || up(1.2, 1) : h === 3 ? up(4.8, -0.8) : up(1.4, 0.9) || up(4.8, -0.9);
};
/** Ice in broad cuts, white at an edge. */
const cut = (x, y, z, k = 5) => { const a = wrapT(x + z * 0.6 + y * 0.4, k), b = wrapT(x * 0.7 - z + y * 0.5, k * 1.3); return a < 0.5 || b < 0.5 ? ICE.edge : [ICE.mid, ICE.hi, blend(ICE.lo, ICE.mid, 0.5)][floor(noise(floor((x + z * 0.6) / k) * 3, floor((x * 0.7 - z) / k) * 3, 0, 1, 5) * 2.99)]; };
const spike = (f, a, b, r) => shard(f, a, b, r, [ICE.mid, ICE.edge, ICE.lo], { glow: false });
/** A longship as a knife would scratch it, about 5 across: true where the line goes. */
const scratched = (u, v) => {
  const keel = -1.1 + (u / 2.5) ** 2 * 0.9, rail = -0.1 + (u / 2.5) ** 4 * 1.7;
  return (abs(u) < 2.5 && (abs(v - keel) < 0.2 || abs(v - rail) < 0.2)) || (abs(u) < 0.18 && v > -0.1 && v < 3.2) || (abs(u) < 1.4 && (abs(v - 2.9) < 0.18 || abs(v - 1.2) < 0.18)) || (abs(abs(u) - 1.4) < 0.18 && v > 1.2 && v < 2.9)
    || (abs(wrapT(u, 0.9) - 0.45 - (v + 1) * 0.3) < 0.14 && v < -0.5 && v > -2 && abs(u) < 2);
};

const weapons = {
  // Wakecleaver: broad as an oar and shaped like one, water in the grain of it, two dragons of ice on the guard.
  hrodvargreatsword() {
    const f = forge({ K: 2.1, x: 31, y: 9, z: [-34, 128] });
    const w = prof([0, 6.4], [0.12, 6.7], [0.55, 8], [0.8, 8.8], [0.93, 6], [1, 0]);
    f.blade({ path: [[0, 12], [0, 125]], curve: false, l: w, r: w, h: 2.1, bevel: 3, hollow: (p) => (p.t < 0.86 && abs(p.s) < 3.6 ? 0.7 * sqrt(max(0, 1 - (p.s / 3.6) ** 2)) : 0) }, (p) => {
      if (p.a < 9 + noise(p.s, 0, 0, 1.4, 3) * 9 - p.d * 1.1) return p.d < 0.6 ? ICE.edge : noise(p.x, p.z, 0, 2, 4) > 0.55 ? ICE.hi : ICE.mid;
      if (p.d < 0.5) return met(0xdde8ee);
      if (p.d < 1.7) return met(p.side > 0 ? 0x8d9ca8 : 0x74838f);
      if (p.d < 2.2) return met(I.base);
      // The weld: twisted rods beaten flat, so that the pattern runs down it and round itself.
      const v = wrapT(p.s * 0.8 + sin(p.a * 0.3 + p.s * 0.5) * 1.3 + sin(p.a * 0.09 + 1) * 1.6, 2.4) / 2.4;
      return met(v < 0.24 ? 0x26313b : v < 0.44 ? 0x3f4d59 : v < 0.8 ? 0x566572 : 0x7d8e9a);
    });
    f.block(0, 0, 9.4, 9, 3, 2.3, (x, y, z, e) => met(e < 0.7 ? I.edge : abs(wrapT(x, 3.6) - 1.8) < 0.5 ? Z.hi : I.mid), 0.9);
    for (const k of [-1, 1]) {
      f.tube([[k * 5, 0, 9.4], [k * 12, 0, 8], [k * 17.4, 0, 9.6], [k * 20.4, 0, 14]], [3.3, 2.7], (t, q, x, y, z, side) => (wrapT(t * 7, 1) < 0.18 ? ICE.lo : side * k > 0.6 ? ICE.edge : side * k > -0.8 ? ICE.hi : ICE.mid), { flat: 0.95 });
      drake(f, [k * 21, 0, 16.4], [k * 0.72, 0, 0.7], [-k * 0.7, 0, 0.72], 1.02, { cols: [ICE.lo, ICE.mid, ICE.hi, ICE.edge], M: (c) => c, eye: corpse(0.8) });
      for (const [x, y, z, a, b] of [[3, 2, 10, 5.4, 19], [6.6, -1.4, 10, 9.4, 17], [1.4, -2.6, 10, 1.6, 21], [10, 1.6, 9, 12.4, 14.6]]) spike(f, [k * x, y * k, z], [k * a, y * k * 1.5, b], 1.5);
      icicles(f, [[k * 7.4, 1, 7.4, 4], [k * 11, -1, 6.8, 6], [k * 14.6, 0.6, 7.4, 4.4], [k * 17.4, 0, 8, 2.8]], 1);
      // The crew's knot at the cross, on either face.
      f.fill(-4, k > 0 ? 0 : -4.6, 5.4, 4, k > 0 ? 4.6 : 0, 13.4, (x, y, z) => { const u = x / 3.9, v = (z - 9.4) / 3.9, q = knot(u, v); return hypot(u, v) > 1 || abs(y) > 3.6 + (q ? 0.7 : 0) ? null : q === 2 ? met(Z.edge) : q ? met(Z.hi) : hypot(u, v) < 0.24 ? corpse(0.7) : met(Z.lo); });
    }
    f.lathe(-23, 7.4, (z) => 2.1 + sin(((z + 23) / 30) * PI) * 0.3, tarred);
    for (const z of [-23, -8, 6.6]) ring(f, z, 2.2, Z.hi, { w: 1.1 });
    // The pommel, in five lobes.
    f.block(0, 0, -25.4, 6.2, 2.9, 1.7, (x, y, z, e) => met(e < 0.6 ? I.edge : I.mid), 0.8);
    for (const [x, r] of [[-4.6, 1.9], [4.6, 1.9], [-2.5, 2.4], [2.5, 2.4], [0, 3]]) f.orb(x, 0, -27.4 - (r - 1.9), r, r * 1.02, r * 1.3, (dx, dy, dz) => met(dz > 0.62 ? Z.hi : dx < -0.3 ? I.hi : I.mid));
    return f.done({ whole: true });
  },

  // The Steering Oar: its loom, sawn off below, and the light that is frozen to the top of it.
  hrodvarstaff() {
    const f = forge({ K: 1.9, x: 20, y: 12, z: [-54, 132] });
    f.lathe(-42, 96, prof([-42, 3.2], [-20, 2.7], [60, 2.9], [96, 3.6]), (z, a, q, x, y) => {
      if (abs(y) > 1.6 && z > 15 && z < 72 && rune(z, y > 0 ? x : -x)) return z > 50 ? corpse(0.62) : z > 32 ? corpse(0.32) : OAK.lo;
      return wood(a * 3, z, z > 15 && z < 72 && abs(y) > 1.7 ? 1.2 : 1);
    }, { flat: 0.86 });
    // The shoulder of the blade, sawn off square: the rings of the tree on the end of it.
    f.fill(-11, -3, -51, 11, 3, -33, (x, y, z) => {
      const w = prof([-51, 9.6], [-44, 8], [-37, 4.2], [-33, 2.6])(z), h = 2.3 * sqrt(max(0, 1 - (x / (w + 0.8)) ** 2)) + 0.3;
      if (abs(x) > w || abs(y) > h) return null;
      if (z < -50) return wrapT(hypot(x * 0.5, y * 2 + 3), 1.4) < 0.5 ? 0x8a7048 : 0xa88c5c;
      return z < -47.6 + noise(x, y, 0, 2, 3) * 2 ? 0x7e6540 : wood(x * 1.6, z, 1.05);
    });
    f.lathe(-8, 11, 3.1, rope, { flat: 0.92 });
    for (const z of [-8.6, 11.4]) ring(f, z, 3, Z.hi, { w: 1.2 });
    // The tiller block: oak in two irons, and the stub of the tiller through it.
    f.tube([[-9, 0, 84], [13, 0, 84]], [2.1, 1.7], (t, q, x, y, z) => (t > 0.92 || t < 0.06 ? met(Z.hi) : wood(y * 2, x, 1.2)), { curve: false });
    f.orb(14, 0, 84, 2.7, 2.7, 2.7, (dx, dy, dz) => met(abs(dx) < 0.2 ? Z.lo : dz > 0.1 ? Z.edge : Z.hi));
    f.block(0, 0, 84, 6.4, 5, 8.4, (x, y, z, e) => { const v = abs(z - 84); return v > 4.6 && v < 7.2 ? met(e < 0.6 || v > 6.6 || v < 5.2 ? I.edge : I.mid) : e < 0.6 ? OAK.hi : wood(x * 1.2 + y, z, 1.1); }, 1.4);
    for (const s of [-1, 1]) f.fill(-4.2, s > 0 ? 4 : -6.4, 79.8, 4.2, s > 0 ? 6.4 : -4, 88.2, (x, y, z) => { const u = x / 4, v = (z - 84) / 4, q = knot(u, v); return hypot(u, v) > 1 || abs(y) > 5.2 + (q ? 0.8 : 0) ? null : q ? met(q === 2 ? Z.edge : Z.hi) : met(Z.lo); });
    // The ice: a lump as it froze, clear enough to see the light in it. The light leans to the north, however it is held.
    const lump = (x, y, z) => hypot((x - 1) / 11.8, y / 8.6, (z - 106) / 15.4) + (noise(x, y, z, 5, 6) - 0.5) * 0.12 + max(0, abs(wrapT(atan2(y, x) * 1.27, 1) - 0.5) - 0.2) * 0.26;
    f.fill(-14, -10, 88, 16, 10, 124, (x, y, z) => {
      if (lump(x, y, z) > 1) return null;
      // Clear in the middle: a hollow right through it, blue at the lip and teal within.
      const w = hypot((x - 0.8 - (z - 105) * 0.12) / 6.4, (z - 105.4) / 9.4) + (noise(x, 0, z, 2.4, 7) - 0.5) * 0.14;
      if (w < 1) return 0;
      if (w < 1.16) return abs(y) > 5 ? ICE.edge : corpse(0.3);
      return w < 1.3 && abs(y) < 5 ? corpse(0.2) : cut(x, y, z, 6);
    });
    f.tube([[-1.4, 0, 95], [-1, 0, 100], [1.4, 0, 106], [4.6, 0, 112.6]], prof([0, 2.2], [0.35, 3.7], [0.7, 2], [1, 0.4]), (t, q) => corpse(q < 0.5 ? 0.95 : q < 0.8 ? 0.7 : 0.42));
    for (const [x, y, z] of [[-3.4, 1.4, 103], [4.6, -1.6, 102], [-0.6, -1.4, 111]]) f.tube([[x, y, z], [x * 1.9, y, z + (z > 108 ? 6 : 1)]], [0.8, 0.5], corpse(0.75));
    for (const [a, b, r] of [[[-6, 0, 95], [-15, 1, 112], 3], [[8, 1, 96], [16.4, -1, 107], 2.7], [[-4, 3, 110], [-8, 4.4, 125], 2.7], [[5, -2, 110], [9.4, -3, 129], 3.1], [[0, 5, 96], [2, 9.4, 106], 2.3], [[1, -5, 96], [-2, -9.4, 104], 2.3]]) spike(f, a, b, r);
    icicles(f, [[-6, 2.4, 92.4, 6], [-3, -4.4, 92, 8], [4.4, 4.2, 92, 5], [7, -1.4, 92.6, 9], [9.6, 1, 94, 4]], 1.15);
    return f.done({ whole: true });
  },

  // Ravenfeather: pale ash, wide and flat, horn at the tips; a raven at either end has the string.
  sigrunnbow() {
    const f = forge({ K: 2.2, x: [-22, 16], y: 9, z: [-72, 72] });
    const LIMB = [[1.4, 4], [4.6, 15], [4.8, 29], [1, 43], [-5.4, 55], [-8.4, 62]];
    const ash = (a, s, y) => { const g = sin(s * 2.4 + y * 1.3 + sin(a * 0.12) * 1.8); return g > 0.6 ? 0xa48c66 : g < -0.72 ? 0x6e5a3e : 0x8c7552; };
    for (const k of [-1, 1]) {
      const w = prof([0, 2.5], [0.3, 2.2], [0.75, 1.6], [1, 1.5]);
      f.blade({ path: LIMB.map(([x, z]) => [x, z * k]), l: w, r: w, h: prof([0, 2.5], [0.22, 4.4], [0.6, 3.6], [0.85, 2], [1, 1.9]), bevel: 0.9, grind: 0.5 }, (p) => {
        if (p.t > 0.8) return p.t < 0.82 ? met(SILVER.edge) : tone(p.t > 0.94 ? 0x2a241e : 0x3c332a, wrapT(p.a, 3) < 0.6 ? 0.7 : p.s * k > 0 ? 1.35 : 1);
        if (p.t < 0.13 && p.t > 0.105) return met(SILVER.edge);
        // Knotwork burnt into the face of it, near the hand.
        const v = p.t * 62;
        if (abs(p.y) < 2.7 && p.t > 0.15 && p.t < 0.44) { const q = sin(v * 0.62) * 1.7; if (abs(p.y - q) < 0.42 || abs(p.y + q) < 0.42) return 0x3a2a1a; }
        return p.h - abs(p.y) < 0.5 ? 0xb8a078 : ash(p.a, p.s, p.y);
      });
      for (const t of [0.5, 0.56]) f.lathe(k > 0 ? 58 * t + 2 : -58 * t - 3.6, k > 0 ? 58 * t + 3.6 : -58 * t - 2, 2.5, (z) => (wrapT(z, 0.9) < 0.4 ? 0x1c140c : 0x4c3c28), { cx: lerp(4.7, 3.9, (t - 0.5) * 16), flat: 1.62 });
      raven(f, [-7, 0, 64.4 * k], [-1, 0, -0.12 * k], [0, 0, k], 1.08, { cols: [0x2a241e, 0x453b30, 0x6a5c4a, 0x9c8a70], M: (c) => c, eye: corpse(0.8) });
    }
    // White fur round the grip.
    f.lathe(-8, 8, prof([-8, 3.1], [0, 3.5], [8, 3.1]), (z, a) => pelt(a * 6, z), { cx: 1.4 });
    for (const [z, d] of [[7.6, -1], [4, -1], [0.4, -1], [-3.4, -1]]) for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + z; lock(f, [1.4 + cos(a) * 2.8, sin(a) * 2.8, z], [cos(a) * 0.4, sin(a) * 0.4, d], 5.2, 1.05, 0); }
    for (const z of [-8.4, 8.4]) f.lathe(z - 1.2, z + 1.2, 3.4, (q, a) => (wrapT(q, 0.8) < 0.3 ? HIDE.lo : HIDE.hi), { cx: 1.4 });
    // One bird for going and one for coming back.
    f.tube([[2, 2.6, -9], [5.6, 3.4, -10], [7, 1, -12.6]], 0.6, HIDE.hi);
    f.tube([[2, -2.6, -9], [4.4, -3.6, -11], [4.6, -1.4, -14]], 0.6, HIDE.hi);
    for (const [x, y, z, a, l] of [[7, 1, -12, 0.34, 19], [4.6, -1.4, -13.4, 0.06, 22]]) {
      f.orb(x, y, z, 1.2, 1.2, 1.5, met(SILVER.hi));
      f.blade({ path: [[x, z], [x + sin(a) * l * 0.5, z - cos(a) * l * 0.5], [x + sin(a) * l * 0.9, z - cos(a) * l]], l: prof([0, 0.5], [0.24, 2.3], [0.75, 2], [1, 0]), r: prof([0, 0.5], [0.24, 1.9], [0.75, 1.7], [1, 0]), h: 0.5, bevel: 0.5, cy: y }, (p) => (abs(p.s) < 0.4 ? 0x5c6678 : p.d > 0.7 && wrapT(p.a - abs(p.s) * 1.2, 5.4) < 0.5 ? null : wrapT(p.a - abs(p.s) * 1.2, 1.8) < 0.6 ? 0x0c0e13 : p.s > 0 ? 0x262c3a : 0x181c25));
    }
    const n = [0, 60.4 * 0.015, -15.4 * 0.015];
    return f.done({ turn: true, whole: true, bowString: { top: n, bottom: [0, -n[1], n[2]], color: 0xc8c2b0, glow: false } });
  },

  // Shieldmaiden's Answer: a short square block, a knot of silver let into each cheek.
  sigrunnhammer() {
    const f = forge({ K: 2.5, x: 17, y: 11, z: [-18, 66] }), Zc = 51;
    f.lathe(-13, 45, prof([-13, 1.9], [0, 2.1], [30, 1.9], [45, 2.4]), (z, a) => (z < 34 ? wraps.wind(0x9a958a, 0x5a554c, z < 10 ? 2.4 : 3.6, 0.2)(z, a) : wood(a * 3, z)));
    for (const z of [-12.6, 10, 34.4]) ring(f, z, 2.2, SILVER.hi, { w: 1.1 });
    // Langets down the haft.
    for (const s of [-1, 1]) f.fill(-1.6, s > 0 ? 1 : -3.4, 34, 1.6, s > 0 ? 3.4 : -1, 46, (x, y, z) => (hypot(x, max(0, 36 - z)) > 1.6 ? null : met(abs(x) > 1 ? I.edge : abs(wrapT(z, 4) - 2) < 0.6 ? SILVER.edge : I.mid)));
    const HX = 13, HY = 7.4, HZ = 7.6;
    f.block(0, 0, Zc, HX, HY, HZ, (x, y, z, e) => {
      const end = HX - abs(x);
      if (end < 1.2) return met(e < 1 ? I.edge : noise(y, z, 0, 2, 5) > 0.7 ? 0x9aa8b2 : 0x74828d);
      if (end < 3.6 && end > 2.4) return met(SILVER.lo);
      if (e < 0.75) return met(I.edge);
      if (end < 2.4) return met(I.hi);
      return iron(x, y, z, z > Zc ? 1.35 : 1.15);
    }, 2.2);
    for (const s of [-1, 1]) f.fill(-7, s > 0 ? 6 : -9, Zc - 7, 7, s > 0 ? 9 : -6, Zc + 7, (x, y, z) => {
      const u = x / 6.8, v = (z - Zc) / 6.8, r = hypot(u, v), q = braid(u, v);
      return r > 1 || abs(y) > 7.4 + (q ? 0.8 : 0) ? null : q ? met(q === 2 ? SILVER.edge : SILVER.hi) : met(r < 0.13 ? SILVER.edge : I.dark);
    });
    // A cap on the eye of it, and what has frozen under the head.
    f.lathe(Zc + 7, Zc + 12, prof([Zc + 7, 3.8], [Zc + 9, 3], [Zc + 12, 0.6]), (z, a) => met(z < Zc + 8.4 ? SILVER.hi : wrapT(a * 1.27, 1) < 0.2 ? I.lo : I.hi), { sides: 4 });
    icicles(f, [[-10, 3, Zc - 7, 5], [-7, -3, Zc - 7, 3.4], [9.4, -2, Zc - 7, 4.6], [6.4, 4, Zc - 7, 3], [11, 4, Zc - 7, 3]], 0.9);
    f.orb(0, 0, -14.6, 2.9, 2.9, 2.4, (dx, dy, dz) => met(abs(dz) < 0.2 ? SILVER.lo : dz > 0 ? SILVER.hi : SILVER.base));
    return f.done({ whole: true });
  },

  // Tusk Splinter: ivory, two edges, little ships.
  brinebackdagger() {
    const f = forge({ K: 3.2, x: [-12, 10], y: 6, z: [-20, 46] });
    const path = [[0, 4], [1.2, 17], [0.8, 30], [-3.4, 44]];
    f.blade({ path, l: line([0, 3.4], [0.2, 3.9], [0.6, 3.6], [0.85, 2.3], [1, 0]), r: line([0, 3.4], [0.3, 4.3], [0.62, 3.8], [0.88, 2], [1, 0]), h: prof([0, 2.3], [0.6, 1.9], [1, 0.5]), bevel: 2.6, grind: 0.8 }, (p) => {
      if (p.d < 0.5) return IVORY.edge;
      for (const [a, m, k] of [[8.4, 1, 1.45], [19, -1, 1.4], [29, 1, 1.15]]) if (p.d > 0.6 && scratched(((p.a - a) * m) / (k * 1.1), (p.s * m * (p.y > 0 ? 1 : -1)) / k + 0.8)) return 0x2c2118;
      if (p.d < 1.5) return IVORY.hi;
      return tone(p.t < 0.1 ? IVORY.lo : noise(p.s * 2, 0, p.a, 5, 4) > 0.66 ? IVORY.hi : IVORY.mid, wrapT(p.a + p.s * p.s * 0.14, 6.4) < 0.36 ? 0.84 : 1);
    });
    f.lathe(-11.4, 3.6, prof([-11.4, 2.1], [-5, 2.5], [3.6, 2.2]), tarred);
    // A knot of the same rope for a guard, and another to stop it slipping out of a wet hand.
    for (const [z, R, r] of [[4.6, 3.1, 1.5], [2.6, 2.9, 1.3], [-12.6, 2.4, 1.6]]) f.tube(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU; return [cos(a) * R, sin(a) * R * 0.86, z + sin(a * 3) * 0.7]; }), r, (t) => (wrapT(t * 11, 1) < 0.26 ? 0x1c140c : 0x5a4830), { curve: false });
    f.orb(0, 0, -14.6, 2.3, 2.3, 2, (dx, dy, dz, x, y, z) => (wrapT(x + z, 1.5) < 0.5 ? 0x1c140c : 0x5a4830));
    f.tube([[0, 0, -15.6], [1.6, 0, -17.6], [3.4, 0, -17]], [0.9, 0.7], 0x5a4830);
    return f.done({ whole: true });
  },

  // Ice-Breaker: the butt of the tusk, banded twice; one end flat, and the other for the ice.
  brinemaul() {
    const f = forge({ K: 1.9, x: [-24, 37], y: 15, z: [-20, 118] }), Zc = 96;
    f.lathe(-11.6, 110, prof([-11.6, 2.5], [40, 2.8], [110, 3.4]), (z, a) => (z > 107 ? OAK.hi : wood(a * 3, z)), { flat: 0.95 });
    for (const [a, b] of [[-9, 13], [30, 44]]) { f.lathe(a, b, 3.2, rope); for (const z of [a, b]) ring(f, z, 3, Z.hi, { w: 1.1 }); }
    const R = prof([0, 11.4], [0.3, 11], [0.55, 9.4], [0.8, 5.6], [0.95, 1.9], [1, 0.7]);
    f.tube([[-21, 0, Zc + 0.6], [-4, 0, Zc + 1], [12, 0, Zc - 0.6], [25, 0, Zc - 5.6], [35, 0, Zc - 14]], R, (t, q, x, y, z) => {
      if (x < -16.6) return x < -17.4 || q < 0.86 ? tone(q < 0.2 ? 0x6e5a3a : wrapT(q * 11, 2.6) < 0.7 ? IVORY.lo : noise(y, z, 0, 2.4, 5) > 0.7 ? IVORY.mid : IVORY.hi, 1) : IVORY.lo;
      const g = wrapT(x + sin(atan2(z - Zc, y) * 3) * 0.7, 5.6) < 0.5;
      return tone(blend(IVORY.mid, IVORY.edge, (t - 0.55) * 2.2), (g ? 0.8 : 1) * (noise(atan2(z - Zc, y) * 5, 0, x, 6, 3) < 0.2 ? 0.88 : 1));
    }, { flat: 0.94 });
    // Sawn off flat, and rung on that end.
    f.fill(-34, -15, Zc - 16, -18, 15, Zc + 16, () => 0);
    for (const [x, r, w] of [[-10, 12, 3], [9.4, 11.2, 2.6]]) f.fill(x - w, -14, Zc - 15, x + w, 14, Zc + 15, (X, y, z) => {
      const d = hypot(y / 0.94, z - Zc - (x < 0 ? 0.9 : -0.4)), a = atan2(z - Zc, y), v = abs(X - x) / w;
      if (d > r + (v > 0.76 ? 0.7 : 0) || d < r - 2.4) return null;
      if (v > 0.76) return met(I.edge);
      return abs(wrapT(a * 1.273 + 0.5, 1) - 0.5) < 0.09 && v < 0.4 ? met(Z.edge) : noise(a * 9, X, 0, 2.6, 9) > 0.8 ? ICE.hi : iron(X, a * 12, 0, 1.2);
    });
    for (const s of [-1, 1]) {
      // Straps to the haft, and rope over all.
      f.fill(-3, s > 0 ? 2 : -13, Zc - 24, 3, s > 0 ? 13 : -2, Zc + 8, (x, y, z) => { const h = z < Zc - 12 ? 4.8 : z < Zc - 2 ? lerp(4.8, 12, ease(Zc - 13, Zc - 4, z)) : 12; return abs(abs(y) - h) > 1.1 ? null : met(abs(x) > 2.2 ? I.edge : abs(wrapT(z, 6) - 3) < 0.9 && abs(x) < 0.9 ? Z.edge : I.mid); });
      f.tube([[-6, 0, Zc + 11.6], [-3, s * 9, Zc + 8.4], [2, s * 11.4, Zc], [6, s * 8.4, Zc - 8], [3, 0, Zc - 12]], 1.4, (t) => (wrapT(t * 18, 1) < 0.3 ? ROPE.lo : ROPE.hi));
    }
    icicles(f, [[-12, 5, Zc - 9.4, 8], [-9, -6, Zc - 9, 6], [-7.6, 2, Zc - 10.6, 10], [8, 5, Zc - 9, 6], [10.6, -4, Zc - 9.4, 8], [11, 2, Zc - 10, 5]], 1.35);
    f.orb(0, 0, -12.6, 4, 4, 3, (dx, dy, dz) => met(dz > 0.3 ? I.edge : I.mid));
    return f.done({ whole: true });
  },
};

/* ------------------------------ the board, the sail, the torc and the ring ------------------------------ */

/** The Raven Board: seven planks of limewood, a white raven across them, and a boss that has been hit a great deal. */
function sigrunnshield() {
  const f = forge({ K: 1.9, x: 31, y: [-2, 17], z: [-31, 31] }), R = 28.6;
  const feathers = [[0.5, 0.4, 0.88, 0.16], [0.47, 0.38, 0.83, -0.06], [0.42, 0.33, 0.73, -0.25], [0.36, 0.28, 0.6, -0.4], [0.28, 0.22, 0.45, -0.47], [0.2, 0.16, 0.31, -0.44]];
  /** The raven: how far outside it (u, v) is, in shares of the shield. The second figure says which part. */
  const bird = (u, v) => {
    const a = abs(u);
    const seg = (ax, av, bx, bv, r0, r1) => { const [dx, dv] = [bx - ax, bv - av], t = min(1, max(0, ((a - ax) * dx + (v - av) * dv) / (dx * dx + dv * dv))); return hypot(a - ax - dx * t, v - av - dv * t) - lerp(r0, r1, t); };
    const head = min(hypot(u - 0.02, v - 0.58) - 0.115, u > 0 ? seg(0.06, 0.6, 0.27, 0.53, 0.07, 0.012) : 9);
    const tail = v < -0.24 && v > -0.8 + abs(wrapT(u + 0.055, 0.11) - 0.055) * 1.2 && a < 0.07 + (-0.24 - v) * 0.46 && !(v < -0.42 && abs(wrapT(u, 0.11) - 0.055) < 0.016) ? -0.05 : 9;
    let wing = min(seg(0.06, 0.24, 0.5, 0.42, 0.13, 0.075), seg(0, 0.56, 0, -0.3, 0.1, 0.15));
    for (const [ax, av, bx, bv] of feathers) wing = min(wing, seg(ax, av, bx, bv, 0.066, 0.034));
    return min(head, tail, wing);
  };
  f.fill(-R, -2, -R, R, 9, R, (x, y, z) => {
    const r = hypot(x, z), a = atan2(z, x);
    // Two bites out of the rim, where somebody meant it.
    if (r > R || (hypot(x - 21.4, z + 21) < 3.4) || (abs(x * 0.42 + z * 0.9 - 26.6) < 0.7 && r > 23 && x < 0)) return null;
    const rim = r > 25.4, joint = abs(wrapT(x + 4, 8) - 4) > 3.62, bow = 2 + 3.2 * (1 - (r / R) ** 2);
    const h = bow + (rim ? 1.3 : joint ? -0.8 : 0);
    if (y > h || y < bow - 3.6) return null;
    if (h - y > 1.2) return rim ? 0x5e4a30 : wood(x, z, 1.2);
    if (rim) {
      // Rawhide, stitched over the edge, and iron clips on that.
      if (abs(wrapT(a * 8 / TAU + 0.5, 1) - 0.5) < 0.075) return r > 27.8 || r < 26 ? met(I.edge) : abs(wrapT(a * 8 / TAU + 0.5, 1) - 0.5) < 0.02 ? met(SILVER.edge) : met(I.mid);
      return r < 26.4 && wrapT(a * 11, 1) < 0.3 ? 0x2c2014 : tone(0x7c6644, noise(a * 26, 0, 0, 3, 5) > 0.6 ? 1.12 : 0.95);
    }
    if (joint) return 0x0e151f;
    const d = bird(x / 26, -z / 26), worn = noise(x * 1.4, z * 0.35, 0, 1.6, 41);
    // Cuts across the paint, down to the wood.
    const slash = abs(z + 9 - x * 0.5) < 0.42 && x > -20 && x < -6 || abs(z - 12 + x * 0.8) < 0.42 && x > 7 && x < 17 || abs(z - 18 - x * 0.24) < 0.4 && x < -3 && x > -14;
    if (slash || worn > 0.965) return 0x8c7450;
    if (d < 0) return worn < 0.12 ? 0x8b959e : d > -0.018 ? 0x9aa3ab : 0xb4bcc2;
    if (d < 0.03) return 0x0c1626;
    if (r > 24.2) return 0x8b959e;
    return tone(0x1b3a66, step(worn > 0.7 ? 1.16 : worn < 0.2 ? 0.84 : 1));
  });
  // The boss: a flange, eight nails, a dome with other people's work in it.
  f.fill(-9.4, 2, -9.4, 9.4, 14.6, 9.4, (x, y, z) => {
    const r = hypot(x, z), a = atan2(z, x);
    if (r > 9) return null;
    if (r > 6.6) return y > 6.2 ? null : r > 8.3 ? met(I.edge) : met(I.mid);
    if (y > 5 + 8.6 * sqrt(max(0, 1 - (r / 6.9) ** 2))) return null;
    for (const [px, py, pz, pr] of [[-3.2, 14.6, -3.2, 3], [3.8, 13.4, 2.6, 2.4], [-2, 14.6, 4, 2.3], [6.4, 11, -3, 2.2]]) { const d = hypot(x - px, y - py, z - pz) - pr; if (d < 0) return 0; if (d < 0.8) return met(z > pz + pr * 0.35 ? I.edge : I.dark); }
    return wrapT(a * 0.955 + r * 0.06, 1) < 0.06 ? met(I.hi) : iron(x, y, z, 1.35);
  });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; f.orb(cos(a) * 7.7, 6.2, sin(a) * 7.7, 0.95, 0.95, 0.95, met(SILVER.edge)); }
  // Frost along the bottom of it, and what hangs from that.
  for (const [a, l] of [[1.2, 3], [1.42, 5], [1.62, 3.4], [1.86, 4.4], [2.04, 2.6]]) f.tube([[cos(a) * 27.4, 2.4, sin(a) * 27.4 - 0.4], [cos(a) * 27.4, 2.4, min(30.8, sin(a) * 27.4 + l)]], [1.1, 0.25], (t) => (t > 0.7 ? ICE.edge : ICE.hi), { curve: false });
  return f.done({ whole: true });
}

/** Cloak of the Long Row: the ship's own sail, its reef lines still in it, fur at the neck and ice at the hem. */
function rimejarlcape() {
  const f = forge({ K: 1.7, x: 26, y: [-70, 10], z: [-18, 13] });
  const L = 60, len = (x) => 57 + sin(x * 0.7) * 1.2 - hash3(floor((x + 40) / 5), 3, 0, 21) * 3.4;
  const o = { top: 14, bot: 20.5, length: L, folds: 0.6, deep: 1.6, curve: 3.6 };
  drape(f, {
    ...o, len,
    paint: (p) => {
      const x = p.x / lerp(1, 1.4, p.t), stripe = floor((x + 45) / 6) & 1, seam = abs(wrapT(x + 45, 6) - 3) > 2.72;
      if (p.edge < 0.9) return p.d > 40 ? ICE.hi : ROPE.hi;
      if (p.edge < 1.8) return ROPE.lo;
      if (p.d > p.foot - 8 && noise(p.x, p.d, 0, 1.7, 6) < (p.d - p.foot + 8) / 9) return noise(p.x, p.d, 3, 1.7, 6) > 0.6 ? ICE.edge : 0x8ea0aa;
      if (seam) return 0x2c2826;
      const weave = noise(p.x, p.d, 0, 1.2, 8) > 0.8 ? 1.1 : 1, k = step((1.02 - p.t * 0.14 + p.fold * 0.12) * weave * (p.inner ? 0.72 : 1));
      if (stripe) return tone(noise(p.x, p.d, 1, 4, 11) > 0.76 ? 0x6c2f2a : 0x5a2320, k);
      return tone(noise(p.x, p.d, 2, 5, 12) > 0.76 ? 0x757570 : 0x656661, k);
    },
  });
  /** Where the cloth hangs at (x, d down), as drape has it. */
  const back = (x, d) => { const t = d / L, u = x / (o.top + (o.bot - o.top) * t ** 0.8); return -2.6 - (1 - u * u) * o.curve - sin(x * o.folds + sin(t * 3 + 0.6) * 0.7) * o.deep * (0.24 + t * 0.9); };
  // Two rows of reef points: a short cord through the sail at every seam.
  for (const d of [19, 34]) for (let i = -3; i <= 3; i++) {
    const x = i * 6 * lerp(1, 1.4, d / L) + 0.4;
    if (abs(x) > 15.4) continue;
    const z = back(x, d) - 1.4;
    f.orb(x, -d, z, 1.05, 1.05, 0.9, ROPE.hi);
    f.tube([[x, -d, z - 0.2], [x + 0.7, -d - 2.4, z - 0.6], [x + 0.2, -d - 5.6, back(x, d + 5) - 1.7]], [0.62, 0.45], (t) => (wrapT(t * 5, 1) < 0.3 ? ROPE.lo : ROPE.hi));
  }
  // The ice that rattles.
  for (let i = 0; i < 17; i++) {
    const x = -18.6 + i * 2.32, h = hash3(i, 2, 0, 6), d = len(x) - 1.4;
    f.tube([[x, -d, back(x, d)], [x + 0.2, -d - 3 - h * 6.4, back(x, d) - 0.2]], [1.15 + h * 0.4, 0.25], (t, q, X, Y, Q, side) => (t > 0.76 || side > 0.6 ? ICE.edge : t > 0.3 ? ICE.hi : ICE.mid), { curve: false });
  }
  // The collar.
  for (const [n, dy, long, out, r] of [[25, -0.6, 9, 0.46, 1.9], [23, 1.8, 7.6, 0.8, 1.9], [21, 3.6, 5.6, 1, 1.7]]) for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1, x = u * 15, z = 3.4 - (1 - u * u) * 9.4, h = hash3(i, n, 0, 3), nx = u * 0.8, nz = -((1 - u * u) ** 0.6);
    f.tube([[x, dy, z], [x + nx * long * out * 0.6, dy - long * 0.3, z + nz * long * out * 0.6], [x + nx * long * out * 0.8, dy - long * (0.9 + h * 0.3), z + nz * long * out * 0.8]], (t) => r * (1 - t) ** 0.6 + 0.2, (t, q, X, Y, Q, side) => (t > 0.8 ? FUR.tip : t > 0.45 || h > 0.7 ? FUR.hi : side > 0 ? FUR.mid : tone(FUR.mid, 0.88)));
  }
  // The dragons that hold it, and the chain from one to the other.
  for (const k of [-1, 1]) {
    f.orb(k * 12.6, 1, 4.4, 3, 3, 2, (dx, dy) => met(hypot(dx, dy) > 0.7 ? Z.hi : Z.lo));
    f.tube([[k * 13.4, -3.4, 3.6], [k * 14, 0.6, 5], [k * 12.6, 3.4, 7]], [1.4, 1.9], bronze);
    drake(f, [k * 11.6, 3.6, 8.4], [-k * 0.7, -0.24, 0.62], [-k * 0.2, 0.95, 0], 0.82);
  }
  for (let i = 0; i <= 10; i++) { const u = i / 5 - 1; f.orb(u * 8, -1.6 - (1 - u * u) * 4, 8.6 + (1 - u * u) * 1.4, 1.1, i & 1 ? 0.8 : 1.2, i & 1 ? 1.2 : 0.8, met(i & 1 ? Z.hi : Z.edge)); }
  return f.done();
}

/** Raven Torc: three rods of silver twisted into one, open at the throat; one bird looks out and the other looks up. */
const sigrunnneck = (worn) => necklace(worn, (f) => {
  f.fill(-5.4, 4, -5, 5.4, 18, 5, () => 0);
  for (const k of [-1, 1]) {
    f.tube([[k * 12, 11.4, -2.6], [k * 9, 10.6, -0.8], [k * 6.6, 10, 0.6]], [2.9, 3.1], (t, q, x, y, z, side) => met(abs(t - 0.2) < 0.12 || abs(t - 0.8) < 0.12 ? SILVER.lo : side > 0 ? SILVER.edge : SILVER.hi));
    for (const x of [11.4, 7.6]) f.orb(k * x, 11, -1.4 + (11.4 - x) * 0.4, 1, 3.9, 3.9, (dx, dy, dz) => met(dy + dz > 0.4 ? SILVER.edge : SILVER.base));
  }
  const bird = { ruffled: false, eye: 0x10161c };
  raven(f, [-8.2, 7.6, 2.4], [-0.5, -0.86, 0.2], [0.86, -0.5, 0], 1.75, bird);
  raven(f, [8, 11.4, 2.2], [-0.3, 0.95, 0.2], [0.95, 0.3, 0], 1.75, bird);
}, { top: 10, r: 2.35, link: (t, q, x, y, z) => { const a = atan2(y - 10, hypot(x, z)), v = wrapT(t * 58 + a * 0.9 + q * 0.2, 1); return met(v < 0.2 ? SILVER.lo : v < 0.46 ? SILVER.base : v < 0.76 ? SILVER.hi : SILVER.edge); } });

/** Scrimshaw Ring: a longship right round it, her prow over her own stern. */
const brinebackring = () => finger((a, r, z) => {
  if (r < 14.6) return IVORY.lo;
  const u = abs(a), lift = max(0, 1 - u / 1.1) ** 2, keel = -4 + lift * 5.6, rail = -0.8 + lift * 4.4, INK = 0x2a1f16;
  if (r > 15.4) {
    if (abs(z - keel) < 0.42 || abs(z - rail) < 0.42) return INK;
    if (z > keel && z < rail) return abs(z - (keel + rail) / 2) < 0.26 ? 0x6e5a3c : IVORY.mid;
    const o = wrapT(a * 15 + (z + 4) * 0.34, 3.2);
    if (u > 0.7 && z < keel && o < 0.5) return INK;
    // Shields along the rail, the sail over the far side of the finger.
    const v = wrapT(a * 15, 3.4) - 1.7, s = hypot(v, z - rail - 1.4);
    if (u > 0.6 && s < 1.5) return s > 1 || s < 0.36 ? INK : IVORY.edge;
    if (u > 2.1 && z > 3.4) return INK;
  }
  if (abs(z) > 5.9) return IVORY.lo;
  return wrapT(a * 6 + z * 0.3, 3.4) < 0.24 ? tone(IVORY.mid, 0.86) : r > 16.6 ? IVORY.edge : IVORY.hi;
}, (f) => {
  const cols = [IVORY.lo, IVORY.mid, IVORY.hi, IVORY.edge], M = (c) => c, grain = (t, q, x, y, z, side) => (wrapT(t * 9, 1) < 0.2 ? 0x4a3a26 : side > 0 ? IVORY.edge : IVORY.hi);
  // The prow comes round and up on one side, the stern on the other.
  f.tube([[11.4, 11.6, 0], [8.6, 16.6, 0], [5.6, 21, 0], [3.6, 26, 0]], [3.4, 2.4], grain);
  drake(f, [2.6, 28.6, 0], [-0.92, 0.1, 0], [0.1, 1, 0], 1.12, { cols, M, eye: 0x20170f });
  f.tube([[-11.4, 11.6, 0], [-10.4, 17, 0], [-11.4, 22, 0], [-14.6, 25, 0], [-17.2, 22.8, 0], [-15.4, 20.4, 0]], [3.4, 1], grain);
  for (const z of [-4.4, 4.4]) f.tube(Array.from({ length: 9 }, (_, i) => { const a = -0.7 + (i / 8) * 1.4; return [sin(a) * 16.4, cos(a) * 16.4, z * (1 - abs(a) * 0.1)]; }), 0.9, (t) => (wrapT(t * 9, 1) < 0.34 ? 0x4a3a26 : IVORY.edge));
}, { half: 6.6, r1: (a, z) => 16.8 - (z / 6.6) ** 2 * 1.1, K: 2.1 });

/* ------------------------------ what goes to the forge ------------------------------ */

/** A lump of mail out of the sea, the rings of it still frozen into each other. */
function rimeiron() {
  const f = forge({ K: 2, x: 23, y: 15, z: [-1, 40] });
  const lump = (x, y, z) => hypot(x / 17.6, y / 11.4, (z - 11) / 12.6) + (noise(x, y, z, 6, 6) - 0.5) * 0.2 + max(0, abs(wrapT(atan2(y, x) * 1.1, 1) - 0.5) - 0.24) * 0.3;
  f.fill(-20, -13, 0, 20, 13, 26, (x, y, z) => { const d = lump(x, y, z); return d > 1 ? null : d < 0.5 ? 0x3d7f86 : cut(x, y, z, 5.6); });
  // Rings, each through the next, standing out of it.
  const hoop = (c, u, v, R, r, k) => f.tube(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU; return [0, 1, 2].map((n) => c[n] + (u[n] * cos(a) + v[n] * sin(a)) * R); }), r, (t, q, x, y, z, side) => met(abs(t - k) < 0.05 ? I.edge : noise(x, y, z, 2.4, 8) > 0.84 ? 0x9ab4be : side > 0 ? 0x5e6f7b : I.mid), { curve: false });
  hoop([-7, -7, 17], [0.95, -0.2, 0.2], [0.1, -0.3, 0.95], 7.8, 1.55, 0.3);
  hoop([3.4, -8, 21], [0.7, 0.7, 0.1], [-0.2, 0.05, 0.97], 7.8, 1.55, 0.6);
  hoop([12, -4, 14], [0.8, -0.5, -0.2], [0.2, -0.1, 0.96], 7.4, 1.55, 0.4);
  hoop([-2, -3, 28.4], [0.96, 0.1, 0.24], [0.2, -0.6, 0.76], 7.4, 1.55, 0.2);
  hoop([-13, -5, 8], [0.4, -0.8, 0.3], [0.5, 0.3, 0.8], 6.6, 1.5, 0.7);
  for (const [a, b, r] of [[[8, 4, 18], [14, 6, 31], 3.2], [[-10, 5, 16], [-17, 6, 27], 2.8], [[2, 6, 20], [3, 9, 34], 2.9]]) spike(f, a, b, r);
  f.orb(1, -10.4, 9, 2.2, 1.6, 2.2, corpse(0.6));
  return f.done({ whole: true });
}

/** The broken end of the tusk, and the iron that was meant to hold him. */
function brinetusk() {
  const f = forge({ K: 1.9, x: 27, y: 14, z: [-1, 46] });
  const P = [[-15, 1, 9], [-6, 0, 10], [5, -1, 14.6], [14, -1, 23], [19, 0, 34], [19.4, 0.6, 43]];
  f.tube(P, prof([0, 9], [0.3, 8.6], [0.6, 6.4], [0.86, 3], [1, 0.6]), (t, q, x, y, z, side) => {
    // Snapped, not cut: the end is all teeth, with the marrow of it dark in the middle.
    const e = x + 17 - noise(y * 1.3, z * 1.3, 0, 2, 5) * 7 - (1 - q) * 3;
    if (x < -8 && e < 0) return 0;
    if (x < -8 && e < 1.6) return q < 0.34 ? 0x5a4630 : q < 0.6 ? IVORY.mid : IVORY.edge;
    const old = tone(blend(0x9c8248, IVORY.hi, t * 1.2 - 0.2), wrapT(t * 13 + q * 0.2, 1) < 0.1 ? 0.78 : side > 0 ? 1.06 : 0.94);
    return noise(atan2(z, y) * 6, 0, t * 60, 8, 3) < 0.16 ? tone(old, 0.84) : old;
  });
  // The band, a ring through it.
  const at = [-3.4, -0.2, 10.8], n = [0.95, -0.08, 0.3];
  f.fill(-12, -13, -1, 6, 13, 24, (x, y, z) => {
    const d = [x - at[0], y - at[1], z - at[2]], a = d[0] * n[0] + d[1] * n[1] + d[2] * n[2], r = hypot(...d.map((v, i) => v - n[i] * a));
    if (abs(a) > 3.4 || r > 10.2 || r < 8 || z < 0) return null;
    return abs(a) > 2.5 ? met(I.edge) : abs(wrapT(atan2(d[2], d[1]) * 1.273 + 0.5, 1) - 0.5) < 0.1 && abs(a) < 1 ? met(Z.edge) : noise(x, y, z, 2.6, 9) > 0.84 ? 0x5e3820 : iron(x, y, z, 1.4);
  });
  f.tube([[-4.4, -10.4, 13], [-4, -12.4, 13]], 1.6, met(I.edge), { curve: false });
  f.tube(Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * TAU; return [-4 + sin(a) * 3.8, -11.8 - sin(a) * 0.8, 9.4 + cos(a) * 4.2]; }), 1.15, (t, q, x, y, z, side) => met(side > 0 ? I.edge : I.mid), { curve: false });
  return f.done({ whole: true });
}

const mailUnder = (x, y) => ((x + (y >> 1)) % 3 === 0 ? I.lo : y & 1 ? I.mid : I.base);
const woolUnder = (x, y) => (y % 6 === 0 ? WOOL.lo : WOOL.mid);
const swing = (b, t) => ({ b: [0, 0, b], t: [0, 0, t], col: 0x7cc4d4, hot: 0xeefcff });
export const rime = {
  regalia: { rimejarlset: suit },
  under: { rimejarlset: { helm: mailUnder, body: mailUnder, legs: woolUnder, boots: () => HIDE.mid, open: true } },
  cover: { rimejarlset: { skin: mailUnder, belt: (x, y, z, b) => (b ? Z.hi : HIDE.mid) } },
  weapons,
  shields: { sigrunnshield },
  capes: { rimejarlcape },
  necks: { sigrunnneck },
  rings: { brinebackring },
  materials: { rimeiron, brinetusk },
  trails: {
    hrodvargreatsword: swing(0.4, 1.86), sigrunnhammer: swing(0.55, 0.94), brinebackdagger: swing(0.12, 0.64), brinemaul: swing(1.1, 1.62),
  },
};
