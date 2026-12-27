/**
 * The Leatherman's shop in Oakhollow: a tannery on the flat beside the west road, between the village houses and the
 * ranger camp. A signed house under a russet roof, and a yard in front of it with hides laced in frames, a tanning vat, a
 * fleshing beam, a cutting bench and a rail of finished leathers in the colours of seven beasts. The Leatherman Trainer
 * stands in the yard, facing the road.
 */
import { hash3 } from '../engine/voxel.js';
import { HIDES, HIDE_LIST } from '../data/leather.js';
import { IRON_C } from './furnish.js';
import { Joiner, SKIN, mix, pieces, shade } from './joinery.js';
import * as M from './models.js';

const TAU = Math.PI * 2;

/** The house, its door to the road, and where the trainer stands in front of it. */
export const LEATHER_SHOP = { x: 53.2, z: 71.2, w: 6, d: 4 };
export const TANNER_SPOT = { x: 53.2, z: 75.3 };
export const TANNER_FACING = 0;

const [OAK, PALE, THONG] = [0x7a4e2c, 0xa8763f, 0xe6d9ba];
const Z = [0, 0, 1];
/** The joiners of one piece: what is solid, and what glows. */
const pair = (seed) => {
  const [K, G] = [new Joiner(seed), new Joiner(seed)];
  G.foot = 1;
  G.vary = 0;
  return [K, G];
};

/**
 * What the beast left on its leather, drawn over a sheet of it. `at(u, v)` is a point a hair off the sheet, u from -1 to 1
 * across and v from 0 at the top to 1 at the foot; `out` is the way the sheet faces, `size` its half width and its length.
 */
function markings(K, G, h, at, out, seed, { hair = false, size: [su, sv] = [0.27, 1.15] } = {}) {
  const L = h.look;
  const q = (i, k) => hash3(i, k, seed, 751);
  /** A line `wide` metres to each side at its middle, thinning to nothing at its ends. */
  const stroke = (J, pts, wide, color, stuff) => {
    J.next();
    J.of(stuff);
    const n = pts.length - 1;
    const w = (i) => (i === 0 || i === n ? 0 : wide * (0.7 + 0.3 * Math.sin((i / n) * Math.PI)));
    for (let i = 0; i < n; i++) {
      const [A, B] = [pts[i], pts[i + 1]];
      const [dx, dy] = [(B[0] - A[0]) * su, (B[1] - A[1]) * sv];
      const l = Math.hypot(dx, dy) || 1;
      const [nx, ny] = [-dy / l / su, dx / l / sv];
      const p = [at(A[0] - nx * w(i), A[1] - ny * w(i)), at(B[0] - nx * w(i + 1), B[1] - ny * w(i + 1)), at(B[0] + nx * w(i + 1), B[1] + ny * w(i + 1)), at(A[0] + nx * w(i), A[1] + ny * w(i))];
      J.face(p.filter((_, k) => !(k === 3 && !w(i)) && !(k === 2 && !w(i + 1))), out, color);
    }
    J.of();
  };
  const blot = (u, v, ru, rv, color, n = 9) => {
    K.next();
    K.of(SKIN.LEATHER).face(Array.from({ length: n }, (_, k) => {
      const a = (k / n) * TAU;
      const r = 0.7 + q(k + Math.round(u * 20), Math.round(v * 30)) * 0.5;
      return at(u + Math.cos(a) * ru * r, v + Math.sin(a) * rv * r);
    }), out, color);
    K.of();
  };
  if (h.id === 'cow' && hair) {
    // A piebald coat.
    for (const [u, v, ru, rv] of [[-0.42, 0.26, 0.36, 0.13], [0.5, 0.4, 0.33, 0.14], [-0.15, 0.6, 0.4, 0.12], [0.45, 0.76, 0.3, 0.09], [0.08, 0.1, 0.16, 0.06], [-0.55, 0.83, 0.22, 0.06]]) blot(u, v, ru, rv, 0x3a2a22);
  } else if (h.id === 'cow') {
    for (const [u, v] of [[-0.4, 0.4], [0.35, 0.62]]) blot(u, v, 0.32, 0.09, shade(L.main, 1.12));
  } else if (h.id === 'boar') {
    // Bristle down the back.
    for (let i = 0; i < 11; i++) for (const s of [-1, 1]) stroke(K, [[s * 0.04, 0.1 + i * 0.073], [s * 0.2, 0.125 + i * 0.073], [s * (0.34 + q(i, s) * 0.14), 0.18 + i * 0.073]], 0.011, i % 2 ? L.trim : L.lo, SKIN.STRAW);
  } else if (h.id === 'wolf') {
    for (let i = 0; i < 16; i++) {
      const [u, v] = [(q(i, 1) - 0.5) * 1.7, 0.12 + (i / 16) * 0.76];
      stroke(K, [[u, v], [u * 1.06, v + 0.035], [u * 1.12, v + 0.085]], 0.007, i % 3 ? L.lo : L.accent, SKIN.STRAW);
    }
  } else if (h.id === 'croc') {
    // Square scutes, row on row, the great ones down the middle.
    for (let j = 0; j < 9; j++) for (let i = 0; i < 4; i++) {
      const us = [-0.86, -0.42, 0, 0.42, 0.86];
      const [a, b] = [us[i] + 0.035, us[i + 1] - 0.035];
      const [c, d] = [0.1 + j * 0.094, 0.1 + j * 0.094 + 0.078];
      K.next();
      K.of(SKIN.LEATHER).face([at(a, c), at(b, c), at(b, d), at(a, d)], out, shade(mix(L.main, L.accent, 0.1 + q(i, j) * 0.14), i === 1 || i === 2 ? 1.18 : 1.02), { rims: [1, 1, 1, 1], tones: [1.12, 1.12, 0.86, 0.86] });
    }
    K.of();
  } else if (h.id === 'rex') {
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
      const v = 0.14 + i * 0.135 + (s > 0 ? 0.05 : 0);
      stroke(K, [[s * 1.0, v - 0.02], [s * 0.88, v], [s * 0.62, v + 0.028], [s * 0.34, v + 0.012], [s * (0.02 + q(i, s) * 0.12), v + 0.05]], 0.02, mix(L.trim, L.lo, 0.2), SKIN.LEATHER);
    }
  } else if (h.id === 'giant') {
    for (let i = 0; i < 6; i++) stroke(K, [[-0.8 + q(i, 1) * 0.3, 0.16 + i * 0.125], [-0.2, 0.19 + i * 0.125], [0.3, 0.17 + i * 0.125], [0.85 - q(i, 2) * 0.3, 0.2 + i * 0.125]], 0.006, shade(L.lo, 0.9), SKIN.DARK);
  } else if (h.id === 'hell') {
    // Cracks with a coal behind them.
    for (const [u, v, s] of [[-0.55, 0.16, 1], [0.6, 0.38, -1], [-0.35, 0.66, 1]]) {
      const run = [[u, v], [u + s * 0.2, v + 0.05], [u + s * 0.32, v + 0.03], [u + s * 0.6, v + 0.12], [u + s * 0.82, v + 0.11]];
      stroke(K, run, 0.016, 0x120708, SKIN.DARK);
      stroke(G, run, 0.008, L.accent, SKIN.BARE);
      stroke(G, [[u + s * 0.32, v + 0.03], [u + s * 0.38, v + 0.1], [u + s * 0.3, v + 0.16]], 0.006, 0xffb060, SKIN.BARE);
    }
  }
}

/** A roll of leather along x, its ends wound, tied twice, the loose edge lying over it. */
function roll(K, [x0, x1], y, z, r, h, seed = 1) {
  const L = h.look;
  const w = x1 - x0;
  const tie = [0.16, 0.84];
  const n = h.id === 'rex' ? 9 : h.id === 'croc' ? 10 : 3;
  const band = (k) => (j) => (h.id === 'rex' ? (k % 2 ? mix(L.trim, L.lo, 0.2) : L.main) : h.id === 'croc' ? shade(L.main, [0.92, 1.12][(j + k) % 2]) : h.id === 'boar' && j % 5 === 1 ? mix(L.main, L.trim, 0.3) : shade(L.main, 0.97 + hash3(j >> 1, k, seed, 752) * 0.08));
  K.turn([x0, y, z], 'x', [[r * 0.94, 0], [r, 0.012, band(0), SKIN.LEATHER], ...Array.from({ length: n }, (_, k) => [r, 0.012 + ((w - 0.024) * (k + 1)) / n, band(k), SKIN.LEATHER]), [r * 0.94, w, band(n), SKIN.LEATHER]], { sides: 10 });
  for (const [x, s] of [[x0, -1], [x1, 1]]) {
    K.turn([x, y, z], [s, 0, 0], [[r * 0.94, 0], [r * 0.72, -0.004, L.main, SKIN.LEATHER], [r * 0.6, 0.004, L.accent, SKIN.LEATHER], [r * 0.4, 0, L.main, SKIN.LEATHER], [r * 0.28, 0.004, L.accent, SKIN.LEATHER], [0, 0, shade(L.lo, 0.8), SKIN.LEATHER]], { sides: 10 });
  }
  for (const t of tie) K.turn([x0 + w * t, y, z], 'x', [[r, -0.018], [r + 0.012, -0.014, L.trim, SKIN.LEATHER], [r + 0.012, 0.014, L.trim, SKIN.LEATHER], [r, 0.018, L.trim, SKIN.LEATHER]], { sides: 10 });
  K.hexa([[x0 + 0.015, y + r * 0.95, z + r * 0.1], [x1 - 0.015, y + r * 0.95, z + r * 0.1], [x1 - 0.015, y + r * 0.66, z + r * 0.86], [x0 + 0.015, y + r * 0.66, z + r * 0.86], [x0 + 0.015, y + r * 1.05, z + r * 0.1], [x1 - 0.015, y + r * 1.05, z + r * 0.1], [x1 - 0.015, y + r * 0.76, z + r * 0.93], [x0 + 0.015, y + r * 0.76, z + r * 0.93]], shade(L.main, 1.12), { skip: 'n' });
}

/** A whole hide laced into a standing frame: legs, neck and all, hair side to the front. */
export function buildHideFrame(id = 'cow', seed = 3) {
  const h = HIDES[id] || HIDES.cow;
  const [K, G] = pair(seed);
  const L = h.look;
  const wood = { stuff: SKIN.WOOD };
  // Two posts, two rails lashed across them, struts behind so it stands.
  for (const s of [-1, 1]) {
    K.bar([s * 1.03, 0, 0.02], [s * 1.03, 2.31, 0.02], 0.13, 0.13, OAK, { up: Z, ...wood });
    K.bar([s * 1.03, 0, -0.45], [s * 1.03, 1.5, -0.045], 0.1, 0.08, shade(OAK, 0.9), { up: Z, ...wood });
  }
  for (const y of [0.28, 2.09]) {
    K.bar([-1.19, y, 0.01], [1.19, y, 0.01], 0.12, 0.15, shade(OAK, 1.14), { up: [0, 1, 0], ...wood });
    for (const s of [-1, 1]) for (const d of [-0.05, 0.05]) K.bar([s * 1.03 + d - 0.07, y - 0.09, 0.09], [s * 1.03 + d + 0.07, y + 0.09, 0.09], 0.022, 0.02, 0xc8ac7a, { up: Z, stuff: SKIN.ROPE, skip: 'nf' });
  }
  // The hide: how wide it is at each height, foot to neck.
  const [y0, y1] = [0.52, 1.86];
  const half = (t) => 0.55 + 0.27 * Math.exp(-(((t - 0.13) / 0.075) ** 2)) + 0.25 * Math.exp(-(((t - 0.78) / 0.075) ** 2)) - (t > 0.86 ? (t - 0.86) * 2.5 : 0) - (t < 0.04 ? 0.28 : 0);
  const at = (u, t, d = 0) => [u * half(t), y0 + (y1 - y0) * t + Math.abs(u) * (t > 0.5 ? 0.05 : -0.05) * Math.max(0, half(t) - 0.55) * 4, 0.075 + 0.018 * Math.sin(t * 9 + seed) * (1 - u * u) + d];
  const us = [-1, -0.93, -0.5, 0, 0.5, 0.93, 1];
  const ts = [0, 0.05, 0.1, 0.16, 0.22, 0.3, 0.42, 0.56, 0.66, 0.72, 0.78, 0.84, 0.9, 1];
  const coat = h.id === 'cow' ? 0xe9dcc4 : L.main;
  K.cloth(us.length - 1, ts.length - 1, (i, j) => at(us[i], ts[j]), (i, j) => (i === 0 || i === us.length - 2 || j === 0 || j === ts.length - 2 ? shade(L.accent, 0.84) : coat), { stuff: SKIN.LEATHER, out: Z, thin: 0.014, back: 0.86 });
  markings(K, G, h, (u, v) => at(u * 0.9, 0.95 - v * 0.9, 0.007), Z, seed, { hair: true, size: [0.55, 1.2] });
  // The lacing, out to the frame all round.
  const lace = (a, b) => K.bar(a, b, 0.016, 0.014, THONG, { up: Z, stuff: SKIN.ROPE, skip: 'nf' });
  for (const s of [-1, 1]) {
    for (const [t, y] of [[0.1, 0.5], [0.16, 0.8], [0.32, 1.02], [0.5, 1.22], [0.64, 1.4], [0.75, 1.62], [0.8, 1.9]]) {
      const p = at(s * 0.985, t, 0.006);
      lace(p, [s * 0.97, y, 0.088]);
    }
    for (const [u, x] of [[0.3, 0.16], [0.75, 0.5]]) lace(at(s * u, 0.012, 0.006), [s * x, 0.35, 0.088]);
    lace(at(s * 0.6, 0.985, 0.006), [s * 0.34, 2.02, 0.088]);
  }
  lace(at(0, 0.985, 0.006), [0, 2.02, 0.088]);
  K.of();
  return pieces(K, G);
}

/** A tanning vat: a wide staved tub of bark liquor with a hide half sunk in it and a paddle leaning on the rim. */
export function buildTanVat(seed = 5) {
  const K = new Joiner(seed);
  const n = 20;
  const w = (j) => shade(OAK, [1, 0.88, 1.1, 0.94][(j * 7) % 4]);
  K.turn([0, 0, 0], 'y', [[0.7, 0], [0.735, 0.875, w, SKIN.WOOD], [0.65, 0.875, shade(OAK, 1.2), SKIN.WOOD], [0.63, 0.66, shade(OAK, 0.7), SKIN.WOOD]], { sides: n, staves: true, grain: 'along' });
  for (const [y, r] of [[0.19, 0.7075], [0.64, 0.7256]]) K.turn([0, y, 0], 'y', [[r, 0], [r + 0.014, 0.004, IRON_C, SKIN.IRON], [r + 0.0165, 0.07, IRON_C, SKIN.IRON], [r, 0.074, IRON_C, SKIN.IRON]], { sides: n });
  // The liquor, with scum and bark afloat on it.
  K.turn([0, 0.7, 0], 'y', [[0.645, 0], [0.4, 0.004, 0x5a2e16, SKIN.CLAY], [0, 0.002, 0x4a2412, SKIN.CLAY]], { sides: n });
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4 + 2.2;
    const l = 0.16 + hash3(k, seed, 1, 753) * 0.38;
    const [x, z] = [Math.cos(a) * l, Math.sin(a) * l];
    if (x > 0.1 && Math.abs(z) < 0.36) continue;
    const r = 0.05 + hash3(k, seed, 2, 753) * 0.07;
    K.next();
    K.of(SKIN.CLAY).face(Array.from({ length: 7 }, (_, j) => [x + Math.cos((j / 7) * TAU) * r * (0.7 + hash3(j, k, seed, 754) * 0.6), 0.708 + k * 0.0006, z + Math.sin((j / 7) * TAU) * r]), [0, 1, 0], k % 3 ? 0xa87a4a : 0x7a4a28);
    if (k % 2) K.box(x - 0.05, 0.706, z + 0.05, x + 0.05, 0.722, z + 0.085, 0x4a2c18, { stuff: SKIN.ROUGH, skip: 'n' });
  }
  // The hide: over the rim on one side, its other end under the brown water.
  const path = [[-0.08, 0.7], [0.1, 0.725], [0.34, 0.73], [0.52, 0.77], [0.62, 0.87], [0.7, 0.905], [0.775, 0.87], [0.8, 0.72], [0.805, 0.52], [0.795, 0.3]];
  K.cloth(6, path.length - 1, (i, j) => {
    const u = i / 3 - 1;
    const [x, y] = path[j];
    const out = j > 6 ? 1 : 0;
    const wide = 0.27 + (j > 5 ? 0.07 : 0) * Math.sin((j - 5) * 1.1) + (j === 8 ? 0.07 : 0);
    // The rim is round, so the hide's edges fall back with it.
    const round = j > 3 ? (Math.sqrt(Math.max(0, x * x - (u * wide) ** 2)) - x) : 0;
    return [x + round + out * Math.sin(u * 5 + j) * 0.008, y + (j === path.length - 1 ? (i % 2 ? 0.07 : 0) + Math.abs(u) * 0.05 : 0) + (j < 4 ? Math.sin(u * 4 + j) * 0.008 : 0), u * wide];
  }, (i, j) => (j < 2 ? 0x6a3a1c : j < 4 ? 0x96653a : 0xbf9060), { stuff: SKIN.LEATHER, out: [0.7, 0.7, 0], thin: 0.02 });
  // The paddle.
  const [a, b] = [[-0.35, 0.35, -0.385], [-0.6, 2.06, -0.66]];
  const p = (t) => a.map((v, i) => v + (b[i] - v) * t);
  K.bar(p(0), p(0.3), 0.17, 0.03, 0x6a4020, { up: [0.68, 0, 0.73], to: [0.6, 1], stuff: SKIN.WOOD });
  K.rod(p(0.26), p(1), [0.026, 0.024], 0xb98a52, { sides: 7, stuff: SKIN.WOOD });
  K.orb(p(1), 0.034, 0xb98a52, { rows: 4, sides: 7, stuff: SKIN.WOOD });
  return pieces(K);
}

/** A fleshing beam: half a log on two legs with a boar hide thrown over it and the two-handled knife left across its head. */
export function buildFleshingBeam(seed = 7) {
  const K = new Joiner(seed);
  const [log, cut] = [0x6e4424, 0xb98a52];
  const [z0, z1] = [-1.0, 0.94];
  const base = (z) => 0.4 + ((z - z0) / (z1 - z0)) * 0.8;
  const n = 8;
  const arc = (j, z, d = 0) => {
    const a = (j / n) * Math.PI;
    return [Math.cos(a) * (0.37 + d), base(z) + Math.sin(a) * (0.23 + d), z];
  };
  // The beam: peeled and polished above, a flat belly below.
  K.next();
  K.of(SKIN.WOOD, Z);
  for (let j = 0; j < n; j++) K.face([arc(j, z0), arc(j, z1), arc(j + 1, z1), arc(j + 1, z0)], [arc(j + 0.5, 0)[0], 0.25, 0], j < 2 || j > n - 3 ? shade(log, 1.05) : shade(cut, 0.95 + (j % 2) * 0.08), { rims: [j ? 0 : 1, 0, j === n - 1 ? 1 : 0, 0] });
  K.face([arc(0, z0), arc(0, z1), arc(n, z1), arc(n, z0)], [0, -1, 0], shade(log, 0.8));
  K.of(SKIN.END);
  for (const [z, s] of [[z0, -1], [z1, 1]]) K.face(Array.from({ length: n + 1 }, (_, j) => arc(j, z)), [0, 0, s], shade(cut, 1.02), { rims: Array(n + 1).fill(1) });
  // Its legs: a splayed pair under the head, stubs at the foot.
  for (const s of [-1, 1]) {
    K.bar([s * 0.34, 0, 0.78], [s * 0.2, base(0.7) + 0.03, 0.68], 0.1, 0.1, log, { up: Z, stuff: SKIN.WOOD });
    K.bar([s * 0.27, 0, -0.84], [s * 0.2, base(-0.82) + 0.03, -0.82], 0.11, 0.11, log, { up: Z, stuff: SKIN.WOOD });
  }
  K.bar([-0.3, 0.32, 0.755], [0.3, 0.32, 0.755], 0.06, 0.07, shade(log, 1.1), { up: [0, 1, 0], stuff: SKIN.WOOD });
  // The hide, hanging down on both sides, bristle along the back of it.
  const L = HIDES.boar.look;
  const [h0, h1] = [-0.46, 0.5];
  const over = [-1, -0.8, -0.62, -0.4, -0.2, 0, 0.2, 0.4, 0.62, 0.8, 1];
  const at = (u, v, d = 0.02) => {
    const z = h0 + (h1 - h0) * v;
    const s = Math.sign(u) || 1;
    const k = Math.abs(u);
    if (k <= 0.62) {
      const a = Math.PI / 2 - (u / 0.62) * (Math.PI / 2);
      return [Math.cos(a) * (0.37 + d), base(z) + Math.sin(a) * (0.23 + d), z];
    }
    const drop = ((k - 0.62) / 0.38) * (0.3 + 0.13 * Math.sin(v * 9 + 1 + s) * (0.5 + v * 0.5));
    return [s * (0.37 + d + Math.sin(v * 11 + s) * 0.018 * (k - 0.62) * 2.6), base(z) - drop, z];
  };
  K.cloth(10, 7, (i, j) => at(over[i], j / 7), (i, j) => (i === 0 || i === 9 ? mix(L.main, L.trim, 0.55) : shade(L.main, i % 2 ? 0.97 : 1.04)), { stuff: SKIN.LEATHER, out: [0, 1, 0], thin: 0.012 });
  K.of(SKIN.STRAW);
  for (let k = 0; k < 13; k++) {
    const v = 0.05 + k * 0.07;
    for (const s of [-1, 1]) {
      K.next();
      const [a, b, c] = [at(0.02 * s, v, 0.026), at(0.02 * s, v + 0.045, 0.026), at(s * (0.2 + hash3(k, s, seed, 755) * 0.12), v + 0.05, 0.045)];
      K.face([a, b, c], [s * 0.3, 1, 0], k % 2 ? shade(L.lo, 0.9) : L.trim);
    }
  }
  // The knife.
  const y = base(0.82) + 0.235;
  K.next();
  K.of(SKIN.IRON);
  const curve = (t) => [(t - 0.5) * 0.46, y + 0.012 + (1 - (2 * t - 1) ** 2) * 0.03, 0.8];
  for (let k = 0; k < 4; k++) for (const s of [1, -1]) {
    const [a, b] = [curve(k / 4), curve((k + 1) / 4)];
    K.face([a, b, [b[0], b[1] + 0.012, b[2] + 0.075], [a[0], a[1] + 0.012, a[2] + 0.075]], [0, s, 0], shade(0xc9d0d8, s > 0 ? 1 : 0.7), { rims: [1, 0, 1, 0] });
  }
  for (const s of [-1, 1]) K.rod([s * 0.22, y + 0.02, 0.83], [s * 0.36, y + 0.02, 0.8], [0.018, 0.022], 0x4a2a18, { sides: 6, stuff: SKIN.WOOD });
  K.of();
  return pieces(K);
}

/** The cutting bench: rolls of tanned leather, a half-cut jerkin with its chalk line, an awl, a mallet and a moon knife. */
export function buildLeatherBench(seed = 9) {
  const K = new Joiner(seed);
  const top = 1.06;
  for (const x of [-1.13, 1.13]) for (const z of [-0.37, 0.37]) K.bar([x, 0, z], [x, 0.9, z], 0.19, 0.19, OAK, { up: Z, stuff: SKIN.WOOD });
  for (const z of [-0.37, 0.37]) K.box(-1.03, 0.74, z - 0.04, 1.03, 0.89, z + 0.04, shade(OAK, 0.92), { stuff: SKIN.WOOD, skip: 'fbd' });
  for (const x of [-1.13, 1.13]) K.box(x - 0.04, 0.74, -0.28, x + 0.04, 0.89, 0.28, shade(OAK, 0.92), { stuff: SKIN.WOOD, skip: 'fac' });
  K.boards([-1.25, 0.44, 0.44], [2.5, 0, 0], [0, 0, -0.88], 3, 0.07, (k) => shade(OAK, 1 + (k % 2) * 0.1));
  K.boards([-1.375, top, 0.625], [2.75, 0, 0], [0, 0, -1.25], 5, 0.14, (k) => shade(PALE, [1, 1.08, 0.95, 1.04, 0.98][k]));
  // The jerkin, laid flat: two halves of it, the armholes cut, chalk down its middle where the knife goes next.
  const L = HIDES.cow.look;
  const y = top + 0.012;
  const shape = [[0, 0.41], [0.36, 0.41], [0.35, -0.02], [0.52, -0.06], [0.53, -0.4], [0.2, -0.42], [0.13, -0.33], [0, -0.3]];
  const [cx, cz] = [-0.6, 0.0];
  for (const s of [-1, 1]) {
    const P = shape.map(([a, b]) => [cx + s * a, y + (s > 0 ? 0.004 : 0), cz + b]);
    K.next();
    K.of(SKIN.LEATHER).face([P[0], P[1], P[2], P[7]], [0, 1, 0], shade(L.main, s > 0 ? 1.08 : 1), { rims: [1, 1, 0, 0] });
    K.face([P[2], P[3], P[4], P[5], P[6], P[7]], [0, 1, 0], shade(L.main, s > 0 ? 1.08 : 1), { rims: [1, 1, 1, 1, 1, 0] });
    for (let k = 0; k < 7; k++) {
      const [a, b] = [P[k], P[k + 1]];
      K.face([a, b, [b[0], top, b[2]], [a[0], top, a[2]]], [a[0] + b[0] - 2 * cx, 0, a[2] + b[2]], shade(L.main, 0.7));
    }
    // A line of stitch holes inside the edge.
    K.of(SKIN.DARK);
    for (let k = 0; k < 7; k++) K.face([[0.315, 0.35 - k * 0.055], [0.33, 0.35 - k * 0.055], [0.33, 0.325 - k * 0.055], [0.315, 0.325 - k * 0.055]].map(([a, b]) => [cx + s * a, y + 0.007, cz + b]), [0, 1, 0], 0x3a2010);
    K.of(SKIN.PLASTER);
    for (let k = 0; k < 4; k++) K.face([[0.2, 0.36 - k * 0.1], [0.216, 0.36 - k * 0.1], [0.23, 0.29 - k * 0.1], [0.214, 0.29 - k * 0.1]].map(([a, b]) => [cx + s * a, y + 0.007, cz + b]), [0, 1, 0], 0xf3ead2);
  }
  for (let k = 0; k < 6; k++) K.of(SKIN.PLASTER).face([[-0.01, 0.38 - k * 0.11], [0.01, 0.38 - k * 0.11], [0.01, 0.32 - k * 0.11], [-0.01, 0.32 - k * 0.11]].map(([a, b]) => [cx + a, y + 0.009, cz + b]), [0, 1, 0], 0xf3ead2);
  // Rolls of leather, on the bench and on the shelf under it.
  roll(K, [0.2, 1.25], top + 0.18, -0.34, 0.18, HIDES.croc, 1);
  roll(K, [0.13, 1.18], top + 0.18, 0.1, 0.18, HIDES.cow, 2);
  roll(K, [0.26, 1.13], top + 0.48, -0.12, 0.175, HIDES.wolf, 3);
  roll(K, [-0.98, -0.12], 0.59, -0.08, 0.145, HIDES.boar, 4);
  roll(K, [0.02, 0.98], 0.59, 0.02, 0.145, HIDES.rex, 5);
  // The tools: a moon knife, an awl, a mallet, a lump of chalk.
  K.in([0.02, top, 0.46], 0.35, () => {
    K.next();
    K.of(SKIN.IRON);
    const rim = Array.from({ length: 8 }, (_, k) => [Math.cos((k / 7) * Math.PI) * 0.1, 0.012, 0.03 + Math.sin((k / 7) * Math.PI) * 0.085]);
    K.face(rim, [0, 1, 0], 0xc9d0d8, { rims: Array(8).fill(1) });
    K.rod([0, 0.018, 0.04], [0, 0.022, -0.12], [0.014, 0.022], 0x8a4a24, { sides: 6, stuff: SKIN.WOOD });
  });
  K.in([0.42, top, 0.46], -0.5, () => {
    K.rod([-0.07, 0.055, 0], [0.09, 0.055, 0], [0.058, 0.055], 0xb98a52, { sides: 9, stuff: SKIN.WOOD });
    K.rod([0.0, 0.05, 0.05], [0.02, 0.022, 0.2], [0.016, 0.02], 0x6e4424, { sides: 6, stuff: SKIN.WOOD });
  });
  K.in([0.74, top, 0.48], 1.2, () => {
    K.rod([0, 0.02, 0], [0, 0.02, 0.08], [0.012, 0.024], 0x8a4a24, { sides: 6, stuff: SKIN.WOOD });
    K.rod([0, 0.02, 0], [0, 0.006, -0.1], [0.006, 0.001], 0xc9d0d8, { sides: 4, stuff: SKIN.IRON });
  });
  K.box(-0.2, top, 0.5, -0.14, top + 0.03, 0.53, 0xf3ead2, { stuff: SKIN.PLASTER, skip: 'n' });
  K.of();
  return pieces(K);
}

/** A rail between two posts hung with a side of every leather there is, cowhide to hellhide. */
export function buildLeatherRail(seed = 11) {
  const [K, G] = pair(seed);
  const wood = 0x5f3b1e;
  for (const s of [-1, 1]) {
    K.bar([s * 2.405, 0, 0], [s * 2.405, 2.0, 0], 0.16, 0.16, wood, { up: Z, stuff: SKIN.WOOD });
    K.box(s * 2.405 - 0.14, 0, -0.15, s * 2.405 + 0.14, 0.1, 0.2, shade(wood, 0.9), { stuff: SKIN.WOOD, skip: 'n' });
    for (const d of [-1, 1]) K.bar([s * 2.405, 0.08, d * 0.15], [s * 2.405, 0.45, d * 0.06], 0.07, 0.05, shade(wood, 1.1), { up: Z, stuff: SKIN.WOOD });
  }
  K.rod([-2.56, 1.875, -0.02], [2.56, 1.875, -0.02], 0.062, OAK, { sides: 8, stuff: SKIN.WOOD });
  HIDE_LIST.forEach((h, i) => {
    const L = h.look;
    const cx = (6 + i * 10 + 4.5 - 41) * 0.0625;
    const len = (17 + ((i * 7) % 6)) * 0.0625;
    const q = (k) => hash3(k, i, seed, 756);
    // Down the front from the rail, uneven where the belly was, waisted at the flanks; a short flap behind.
    const us = [-1, -0.5, 0, 0.5, 1];
    const sheet = (u, v, d = 0) => {
      const w = 0.275 * (1 - 0.13 * Math.sin(Math.min(1, v * 1.05) * Math.PI) ** 2 + (v > 0.86 ? -(v - 0.86) * 0.9 : 0));
      const foot = 1 - (Math.abs(u) ** 2) * 0.1 + (q(1) - 0.5) * u * 0.08;
      return [cx + u * w, 1.94 - v * len * foot, 0.075 + 0.02 * v + Math.sin(u * 3.4 + i * 1.3) * 0.022 * (0.2 + v) + d];
    };
    K.cloth(4, 7, (a, b) => sheet(us[a], b / 7), (a, b) => shade(L.main, 0.96 + hash3(a, b, i, 757) * 0.08), { stuff: SKIN.LEATHER, out: Z, thin: 0.014, back: 1 });
    const back = [[1.94, 0.075], [1.955, 0.03], [1.955, -0.07], [1.93, -0.115], [1.66, -0.135], [1.42, -0.13]];
    K.cloth(2, 5, (a, b) => [cx + (a - 1) * 0.272, back[b][0] - (b === 5 && a !== 1 ? 0.05 : 0), back[b][1]], shade(L.main, 0.92), { stuff: SKIN.LEATHER, out: [0, 1, -0.6], thin: 0.014 });
    markings(K, G, h, (u, v) => sheet(u, v, 0.008), Z, seed + i);
    // A tag of its trim, riveted at the shoulder.
    K.next();
    K.of(SKIN.LEATHER).face([sheet(0.62, 0.04, 0.012), sheet(0.9, 0.04, 0.012), sheet(0.9, 0.13, 0.012), sheet(0.76, 0.16, 0.012), sheet(0.62, 0.13, 0.012)], Z, L.trim, { rims: [1, 1, 1, 1, 0] });
    const t = sheet(0.76, 0.07, 0.014);
    K.turn(t, 'z', [[0.012, 0], [0, 0.008, L.metal, SKIN.BRASS]], { sides: 5 });
    K.of();
  });
  return pieces(K, G);
}

/** Raise the shop and its yard. Returns the trainer's spot, for world.npcSpots. */
export function buildLeatherShop(world) {
  const { x, z, w, d } = LEATHER_SHOP;
  const f = TANNER_FACING;
  const parts = M.buildHouse({
    w, d, wh: 24, seed: 12, sign: 'LEATHER', signOut: 2, bigDoor: true, wall: 0x8a5a34, pitch: 1.0, shutters: 0x6b2f22, flowers: false,
    roof: [0x7a3b28, 0x8a4630, 0x693020, 0x9a5238, 0x4e2a1e],
  });
  world.putAt(parts, x, z, f, 1);
  world.box(x, z, w / 2 + 0.1, d / 2 + 0.1);
  world.occupy(x, z, 4.4);
  world.mapRoofs.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, color: '#7a3b28' });
  // From the trainer: `ahead` toward the road, `side` to his left.
  const at = (ahead, side) => [TANNER_SPOT.x + Math.sin(f) * ahead + Math.cos(f) * side, TANNER_SPOT.z + Math.cos(f) * ahead - Math.sin(f) * side];
  const put = (model, ahead, side, turn, r) => {
    const [px, pz] = at(ahead, side);
    world.putAt(model, px, pz, f + turn, 1);
    if (r) world.circle(px, pz, r);
    return [px, pz];
  };
  put(buildLeatherBench(), -0.9, -2.5, -0.1, 0.95);
  put(buildTanVat(), -0.5, 2.3, 0.4, 0.86);
  put(buildHideFrame('cow'), 1.1, 4, -0.45, 0.9);
  put(buildFleshingBeam(), 1.5, -3.1, 0.8, 0.8);
  // The rail stands along the west side, by the ranger camp, its leathers to the yard.
  const rail = [x - w / 2 - 1.2, z + 0.1];
  world.putAt(buildLeatherRail(), rail[0], rail[1], Math.PI / 2, 1);
  for (const s of [-2.3, 0, 2.3]) world.circle(rail[0], rail[1] + s, 0.3);
  world.putAt(world.models.barrel[1], x + w / 2 - 0.2, z + d / 2 + 0.7, 0.4, 1.1);
  world.circle(x + w / 2 - 0.2, z + d / 2 + 0.7, 0.4);
  world.lamp(x + 1.8, TANNER_SPOT.z + 1.9);
  world.occupy(TANNER_SPOT.x, TANNER_SPOT.z, 5.2);
  return { otr_tanner: { ...TANNER_SPOT } };
}
