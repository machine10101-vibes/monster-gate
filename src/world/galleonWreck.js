import { IRON_C, IRON_DARK, SKIN, UP, cross, go, hash3, len3, lerp3, mix, pieces, sag, shade, sub, trio, unit } from './dwarfKit.js';
import { hullShape } from './galleon.js';

/**
 * The galleon the jungle kept: thrown inland long ago, heeled over in a bank of earth. Her frames stand bare where the
 * planking has gone, her mast leans with rags on its yard, and moss, creepers and ferns have the rest. Bow +x.
 */

const TAU = Math.PI * 2;
const X = [1, 0, 0];
const { ROUGH, LEAF, WOOD, CLOTH } = SKIN;
const [L, B, SEED] = [20, 7.2, 31];
const HEEL = (12 * Math.PI) / 180;
const LIFT = 0.72;
const OLD = [0x7a6a52, 0x6a5a46, 0x8a7a60, 0x5e5040];
const GREEN = [0x4a7a3a, 0x3c6a30, 0x5b8a40];
const rnd = (a, b = 0, c = 0) => hash3(a, b, c, SEED);
const grey = (a, b = 0, c = 0) => shade(OLD[Math.floor(rnd(a, b, c) * 4) % 4], 0.92 + rnd(a, b, c + 7) * 0.18);

/** The bank she lies in: how high it stands `x` along her and `z` across. */
function bank(x, z) {
  const d = Math.hypot(x / 11.6, z / 5.4);
  const e = Math.max(0, 1.1 - d);
  return -0.5 + 0.5 * Math.min(1, e * 6) + 1.5 * e ** 1.4 + Math.sin(x * 1.1 + z * 0.7) * 0.09 * Math.min(1, e * 4) + Math.sin(z * 2.1 - x * 0.4) * 0.07 * Math.min(1, e * 4);
}
function earth(K) {
  const R = [1.12, 1.02, 0.9, 0.74, 0.55, 0.34, 0.12];
  K.cloth(30, R.length - 1, (i, j) => {
    const a = (i / 30) * TAU;
    const q = R[j] * (1 + (j < 2 ? (rnd(i % 30, j, 2) - 0.5) * 0.09 : 0));
    const [x, z] = [Math.cos(a) * q * 11.5, Math.sin(a) * q * 5.35];
    return [x, bank(x, z), z];
  }, (i, j) => shade(rnd(i, j, 3) > 0.86 ? 0x5a4630 : [0x3c7a30, 0x2e6a2c, 0x4c8a38][Math.floor(rnd(i, j, 4) * 3)], 0.9 + rnd(i, j, 5) * 0.18), { out: UP, stuff: LEAF, thin: 0 });
  for (let k = 0; k < 9; k++) {
    const a = rnd(k, 8) * TAU;
    const [x, z] = [Math.cos(a) * 10.2, Math.sin(a) * (4.4 + rnd(k, 9) * 0.6)];
    K.orb([x, bank(x, z) + 0.05, z], [0.34 + rnd(k, 10) * 0.25, 0.2, 0.28], 0x6a6a5c, { rows: 4, sides: 7, stuff: SKIN.STONE });
  }
}

/** Creepers: a stem through points, leaves on it by turns. */
function creeper(K, pts, k) {
  K.line(pts, 0.028, shade(0x3a5a28, 0.9 + rnd(k, 20) * 0.3), { sides: 3, ends: false, stuff: ROUGH });
  const n = (pts.length - 1) * 2;
  for (let i = 1; i <= n; i++) {
    const t = (i / n) * (pts.length - 1);
    const j = Math.min(pts.length - 2, Math.floor(t));
    const p = lerp3(pts[j], pts[j + 1], t - j);
    const a = rnd(i, k, 21) * TAU;
    const f = [Math.cos(a), 0, Math.sin(a)];
    const s = [-f[2], 0, f[0]];
    const w = 0.13 + rnd(i, k, 22) * 0.08;
    const L4 = [p, go(go(p, f, w), s, w * 0.6), go(go(p, f, w * 2), UP, -w * 0.9), go(go(p, f, w), s, -w * 0.6)];
    const c = shade([0x3f8a34, 0x57a03e, 0x2f7030][(i + k) % 3], 0.92 + rnd(i, k, 23) * 0.2);
    K.next();
    for (const u of [1, -1]) K.face(L4, [0.2 * u, u, 0], u > 0 ? c : shade(c, 0.7), { stuff: LEAF });
  }
}
/** A fern rooted at p: fronds arching out all round it. */
function fern(K, p, size, k) {
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = ((i + rnd(i, k, 24) * 0.6) / n) * TAU;
    const f = [Math.cos(a), 0, Math.sin(a)];
    const s = [-f[2], 0, f[0]];
    const l = size * (0.8 + rnd(i, k, 25) * 0.4);
    const at = (t) => go(go(p, f, l * t), UP, l * (t * 1.15 - t * t * 1.05));
    const c = shade(mix(0x2f8a3c, 0x7cc050, rnd(i, k, 26) * 0.6), 0.95);
    const w = [0.05, 0.15, 0.13, 0.01];
    for (let q = 0; q < 3; q++) {
      const [A, D] = [at(q / 3), at((q + 1) / 3)];
      const P = [go(A, s, -w[q] * l), go(A, s, w[q] * l), go(D, s, w[q + 1] * l), go(D, s, -w[q + 1] * l)];
      K.next();
      for (const u of [1, -1]) K.face(P, [f[0] * 0.3 * u, u, f[2] * 0.3 * u], shade(c, (u > 0 ? 0.86 : 0.6) + q * 0.1), { stuff: LEAF, grain: f });
    }
  }
}
const tuft = (K, p, r, k) => K.orb(p, [r * (1.2 + rnd(k, 27) * 0.6), r * 0.45, r], GREEN[k % 3], { rows: 3, sides: 7, stuff: LEAF });

/** What is left of the hull, in her own frame: upright, her waterline at 0. */
function hulk(K) {
  const H = hullShape(L, B);
  const h = L / 2;
  const N = 20;
  const S = Array.from({ length: N + 1 }, (_, k) => (k < 13 ? -1 + (k / 13) * 1.45 : 0.45 + ((k - 13) / 7) ** 0.78 * 0.55));
  const row = 0.44;
  const y0 = -1.1;
  const p = (sx, y, sd, o = 0) => [sx * h, y, sd * Math.max(0.02, H.wAt(sx, y) + o)];
  // How high the planking still stands along her, one side worse than the other.
  const stand = (k, sd) => 1.95 + Math.sin(k * 0.8 + sd * 1.4) * 1.0 + (rnd(k, sd + 3, 30) - 0.5) * 1.0 + (S[k] > 0.6 ? 0.9 : 0) + (S[k] < -0.5 ? 0.9 : 0);
  const there = (k, r, sd) => {
    if (k < 0 || k >= N || r < 0) return false;
    const y = y0 + (r + 0.5) * row;
    const x = ((S[k] + S[k + 1]) / 2) * h;
    if (y > stand(k, sd)) return false;
    if (sd > 0 && Math.hypot((x - 2.2) / 1.9, (y - 1.2) / 1.1) < 1) return false;
    return !(y > 0.6 && rnd((k + r) >> 1, r, sd + 31) > 0.88);
  };
  for (const sd of [-1, 1]) for (let r = 0; r < 12; r++) for (let k = 0; k < N; k++) {
    if (!there(k, r, sd)) continue;
    const [ya, yb] = [y0 + r * row + 0.012, y0 + (r + 1) * row - 0.012];
    // A plank that has lost its neighbour ends short, split.
    const [s0, s1] = [S[k] + (there(k - 1, r, sd) ? 0 : 0.012 + rnd(k, r, 32) * 0.03), S[k + 1] - (there(k + 1, r, sd) ? 0 : 0.012 + rnd(k, r, 33) * 0.03)];
    const wet = r < 3;
    const mossy = rnd(k >> 1, r, sd + 34) > 0.62;
    let c = r % 3 === 2 ? shade(grey(k >> 1, r, sd + 2), 0.78) : grey(k >> 1, r, sd + 2);
    if (wet) c = mix(c, 0x35452e, 0.55);
    else if (mossy) c = mix(c, GREEN[(k + r) % 3], 0.62);
    const P = [p(s0, ya, sd), p(s1, ya, sd), p(s1, yb, sd), p(s0, yb, sd)];
    const Q = [p(s0, ya, sd, -0.12), p(s1, ya, sd, -0.12), p(s1, yb, sd, -0.12), p(s0, yb, sd, -0.12)];
    let n = unit(cross(sub(P[1], P[0]), sub(P[3], P[0])));
    if (n[2] * sd < 0 || (Math.abs(n[2]) < 1e-3 && n[0] < 0)) n = go([0, 0, 0], n, -1);
    const o = { stuff: mossy && !wet ? LEAF : ROUGH, grain: X, end: false };
    K.next();
    K.face(P, n, c, { ...o, rims: [-1, there(k + 1, r, sd) ? 0 : 1, -1, there(k - 1, r, sd) ? 0 : 1] });
    K.face(Q, go([0, 0, 0], n, -1), shade(c, 0.62), o);
    if (!there(k, r + 1, sd)) K.face([P[3], P[2], Q[2], Q[3]], UP, shade(mossy ? GREEN[k % 3] : c, 1.08), { ...o, rims: [1, 0, 1, 0] });
    if (!there(k - 1, r, sd)) K.face([P[0], P[3], Q[3], Q[0]], [-1, 0, 0], shade(c, 1.15), { stuff: SKIN.END });
    if (!there(k + 1, r, sd)) K.face([P[1], P[2], Q[2], Q[1]], X, shade(c, 1.15), { stuff: SKIN.END });
  }
  // Frames, some standing clear of the planks, some snapped.
  for (let i = 0; i < 14; i++) for (const sd of [-1, 1]) {
    const sx = -0.93 + i * 0.135;
    // Never less than the planks it holds.
    const j = Math.max(0, S.findIndex((v) => v > sx) - 1);
    const top = Math.max(1.9 + rnd(i, sd + 2, 35) * 2.7, stand(j, sd) + 0.25);
    const c = shade(grey(i, sd + 9), 0.86);
    let last = null;
    const n = 6;
    for (let k = 0; k <= n; k++) {
      const y = -0.9 + ((top + 0.9) * k) / n;
      const q = p(sx, y, sd, -0.26 - 0.5 * Math.max(0, (y - 1.6) / 3) ** 1.6);
      if (last) K.bar(last, q, 0.24, 0.26, k > n - 2 ? mix(c, 0x9a8a70, 0.4) : c, { up: X, stuff: ROUGH, skip: k === n ? 'n' : 'nf', to: k === n ? [0.7, 0.55] : null });
      last = q;
    }
    if (rnd(i, sd, 36) > 0.5) tuft(K, go(last, UP, 0.02), 0.17, i + sd);
  }
  // Keel ends: the stem curving up, the sternpost, a length of the transom.
  const stem = [[h - 0.9, -1.2, 0], [h - 0.1, -0.4, 0], [h + 0.24, 0.8, 0], [h + 0.34, 2.2, 0], [h + 0.62, 3.7, 0]];
  for (let k = 0; k < 4; k++) K.bar(stem[k], stem[k + 1], 0.3, 0.44, grey(k, 40), { up: X, stuff: ROUGH, skip: k < 3 ? 'nf' : 'n', to: k === 3 ? [0.8, 0.6] : null });
  K.bar([-h, -1.1, 0], [-h - 0.1, 3.5, 0], 0.3, 0.34, grey(4, 41), { up: X, stuff: ROUGH, skip: 'n' });
  for (let r = 0; r < 10; r++) {
    const y = -0.9 + r * row;
    const w = H.wAt(-1, y);
    const [a, b] = [-w * (r > 5 ? 0.5 + rnd(r, 42) * 0.5 : 1), w * (r > 4 ? rnd(r, 43) : 1)];
    if (b - a > 0.5) K.box(-h - 0.06, y + 0.01, a, -h + 0.08, y + row - 0.01, b, mix(grey(r, 44), GREEN[r % 3], r % 3 === 1 ? 0.5 : 0), { stuff: ROUGH, grain: [0, 0, 1], skip: '' });
  }
  for (const z of [-1.7, 0.1]) {
    K.box(-h - 0.12, 2.5, z, -h - 0.02, 2.62, z + 1.0, 0x8a7a4a, { stuff: WOOD });
    for (const e of [0, 0.92]) K.box(-h - 0.12, 2.62, z + e, -h - 0.02, 3.4 - e * 0.4, z + e + 0.08, 0x8a7a4a, { stuff: WOOD });
  }
  // Deck beams across her and what boards still lie on them.
  for (let i = 0; i < 9; i++) {
    const x = -7.6 + i * 1.75;
    const w = H.wAt(x / h, 0.4) - 0.2;
    if (rnd(i, 45) > 0.8) continue;
    const broke = rnd(i, 46) > 0.6;
    K.bar([x, 0.42, -w], [x + (broke ? 0.3 : 0), broke ? -0.35 : 0.42, broke ? w * 0.2 : w], 0.24, 0.24, shade(grey(i, 47), 0.8), { up: UP, stuff: ROUGH });
  }
  for (let j = 0; j < 14; j++) {
    const z = -2.7 + j * 0.42;
    const a = -7.4 + rnd(j, 48) * 6;
    const l = 2 + rnd(j, 49) * 6;
    const end = Math.min(a + l, 6.4 - Math.abs(z));
    if (end - a < 1.2 || rnd(j, 50) > 0.8) continue;
    K.bar([a, 0.58, z], [end, 0.58 - (rnd(j, 51) > 0.75 ? 0.5 : 0), z + (rnd(j, 52) - 0.5) * 0.2], 0.36, 0.07, rnd(j, 53) > 0.66 ? mix(grey(j, 54), GREEN[j % 3], 0.6) : grey(j, 54), { up: UP, stuff: ROUGH });
  }
  // Her mast, sprung and leaning aft, the yard still slung on it.
  const m = (k) => [1.2 - 0.224 * k, 0.2 + 0.913 * k, 0.083 * k];
  const f = unit(sub(m(1), m(0)));
  const tall = 8.2;
  K.turn(m(0), f, [[0.44, 0], [0.42, tall * 0.35, grey(1, 55)], [0.36, tall * 0.7, grey(2, 55)], [0.3, tall, grey(3, 55)], [0.22, tall + 0.05, 0xa08a66, SKIN.END], [0, tall + 0.35, 0xa08a66, SKIN.END]], { sides: 9, stuff: ROUGH, grain: 'along' });
  for (const k of [1.1, 3.1, 5.0, 7.1]) K.turn(m(k), f, [[0.3, -0.07], [0.46 - k * 0.012, -0.07, IRON_DARK], [0.46 - k * 0.012, 0.07, 0x5a3a2a], [0.3, 0.07, IRON_C]], { sides: 9, stuff: SKIN.IRON });
  for (let i = 0; i < 5; i++) K.rod(go(m(tall), [Math.cos(i * 1.3) * 0.2, 0, Math.sin(i * 1.3) * 0.2], 1), go(m(tall + 0.3 + rnd(i, 56) * 0.5), [Math.cos(i * 1.3) * 0.2, 0, Math.sin(i * 1.3) * 0.2], 1), [0.07, 0.01], 0xa08a66, { sides: 4, stuff: ROUGH, ends: '' });
  const c = go(m(5.0), X, 0.42);
  const [y1, y2] = [[c[0] - 0.05, c[1] + 0.3, c[2] - 4.0], [c[0] + 0.1, c[1] - 0.4, c[2] + 3.5]];
  K.turn(y1, unit(sub(y2, y1)), [[0.08, 0], [0.17, len3(sub(y2, y1)) * 0.5, grey(5, 57)], [0.07, len3(sub(y2, y1)), grey(6, 57)], [0, len3(sub(y2, y1)), 0xa08a66]], { sides: 7, stuff: ROUGH, grain: 'along' });
  // Rags of the sail.
  for (let k = 0; k < 9; k++) {
    const t = 0.06 + k * 0.105;
    const a = lerp3(y1, y2, t);
    const len = 1.1 + rnd(k, 58) * 2.4;
    const w = 0.24 + rnd(k, 59) * 0.24;
    const nv = 5;
    K.cloth(2, nv, (i, j) => {
      const v = j / nv;
      return [a[0] + 0.12 + Math.sin(v * 3.4 + k) * 0.22, a[1] - 0.05 - v * len - (j === nv ? rnd(i, k, 60) * 0.4 : 0), a[2] + (i / 2 - 0.5) * w * 2 * (1 - v * 0.45) + Math.sin(v * 2 + k * 2) * 0.12];
    }, (i, j) => shade(mix(0x8a8a82, 0x6a6a5a, rnd(k, j, 61)), j > 3 ? 0.85 : 1), { out: X, stuff: CLOTH, thin: 0.015 });
  }
  // Shrouds gone slack.
  for (const [q, x, z] of [[4.8, -2.6, 3.2], [4.8, -1.2, 3.3], [4.9, -2.4, -3.2], [4.9, 0.4, -3.4], [7.6, 7.2, 0.6]]) K.line(sag(m(q), [x, 1.6, z], 0.55, 5), 0.035, 0x5a4a30, { sides: 4, ends: false });
  // Moss along the broken top of her, creepers over her sides.
  for (let i = 0; i < 26; i++) {
    const sd = i % 2 ? 1 : -1;
    const k = Math.floor(rnd(i, 62) * (N - 2)) + 1;
    let r = 11;
    while (r > 0 && !there(k, r, sd)) r--;
    const q = p((S[k] + S[k + 1]) / 2, y0 + (r + 1) * row, sd, -0.06);
    tuft(K, q, 0.22 + rnd(i, 63) * 0.14, i);
    if (i % 3 === 2) continue;
    const drop = Math.min(2.6, 0.9 + rnd(i, 64) * 2);
    creeper(K, [0, 1, 2, 3, 4].map((j) => { const y = q[1] + 0.05 - (drop * j) / 4; return p((S[k] + S[k + 1]) / 2 + Math.sin(j * 1.4 + i) * 0.02, y, sd, 0.07 + (j ? 0 : -0.05)); }), i);
  }
  for (let i = 0; i < 4; i++) creeper(K, sag(go(lerp3(y1, y2, 0.15 + i * 0.22), UP, -0.1), go(m(1.5 + i * 0.9), X, 0.4), 0.7, 5), i + 40);
}

export function buildGalleonWreck() {
  const [K] = trio(SEED);
  K.footHigh = 0.3;
  K.foot = 0.85;
  earth(K);
  K.in([0, LIFT + 0.03, -0.28], { pitch: -HEEL }, () => hulk(K));
  // Planks that fell, and the ferns that grew between them.
  for (let i = 0; i < 9; i++) {
    const a = rnd(i, 70) * TAU;
    const [x, z] = [Math.cos(a) * 8.6, Math.sin(a) * 4.5];
    const yaw = rnd(i, 71) * Math.PI;
    const l = 0.9 + rnd(i, 72) * 0.8;
    const e = (s) => { const q = [x + Math.cos(yaw) * l * s, z + Math.sin(yaw) * l * s]; return [q[0], bank(...q) + 0.07 + (s > 0 && i % 3 === 0 ? 0.35 : 0), q[1]]; };
    K.bar(e(-1), e(1), 0.34, 0.08, i % 3 ? grey(i, 73) : mix(grey(i, 73), GREEN[i % 3], 0.6), { up: UP, stuff: ROUGH });
  }
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU + rnd(i, 74) * 0.3;
    const q = 0.78 + rnd(i, 75) * 0.2;
    const [x, z] = [Math.cos(a) * q * 10.6, Math.sin(a) * q * 4.9];
    fern(K, [x, bank(x, z) - 0.03, z], 0.85 + rnd(i, 76) * 0.65, i);
  }
  for (const [x, y, z, k] of [[-4.6, 1.5, -0.6, 90], [3.4, 1.35, 0.4, 91], [6.2, 1.6, -0.4, 92]]) fern(K, [x, y, z], 1.2, k);
  return pieces(K);
}
