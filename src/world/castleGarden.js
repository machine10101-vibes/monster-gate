import { curve, cut } from './drownedKit.js';
import { limb, shell } from './formKit.js';
import { lantern } from './furnish.js';
import {
  ASH, BONE, EMBER, FLAME, GOLDEN, JET, LEAF, MARBLE, OAK, SKIN, TAU, UP, Z,
  blade, bloom, cross, go, h1, hash3, lerp3, lick, links, mix, pick, pieces, shade, steps, string, sub, trio, unit,
} from './castleKit.js';

/** The gardens of Castle Sangrave: clipped box and red roses, the dead in marble, bare trees, briars, leaves, lamps and fire. */

/* ------------------------------------------------------------ clipped box ------------------------------------------------------------ */

/** Small leaves over a surface: `at(k)` gives each its place, the way the surface looks there and how much light finds it (0 to 1). */
function clothe(K, n, at, seed, { size = 0.19, wide = 0.7, tones = LEAF, shag = 0.5 } = {}) {
  K.of(SKIN.LEAF);
  for (let k = 0; k < n; k++) {
    const [p, out, lit] = at(k);
    const q = (i) => h1(k, seed, i + 40);
    const o = unit(out);
    const lie = unit([o[0] + (q(1) - 0.5) * shag * 1.6, o[1] + 0.25 + (q(2) - 0.5) * shag, o[2] + (q(3) - 0.5) * shag * 1.6]);
    const a = q(4) * TAU;
    // They lie every way, more of them down than up.
    const f = unit(cross(cross(lie, [Math.cos(a), Math.sin(a) * 0.8 - 0.35, Math.cos(a * 1.7 + 1)]), lie));
    const s = size * (0.72 + q(5) * 0.56);
    const t = 1.5 + lit * 2.3 + q(6) * 1.5;
    K.next();
    blade(K, go(p, f, -s * 0.4), f, lie, s, s * wide, mix(tones[Math.min(5, Math.floor(t))], tones[Math.min(5, Math.floor(t) + 1)], t % 1), 0.12);
  }
  K.of();
}
/** A block of clipped box, `w` by `d` and `tall`: a dark lumpy body and leaves over it, close as shears leave them. */
function clipped(K, w, d, tall, seed, leaves) {
  const [hw, hd] = [w / 2, d / 2];
  const cell = 0.34;
  const [mx, mz, my] = [Math.round((w - 0.12) / cell), Math.round((d - 0.12) / cell), Math.round(tall / 0.38)];
  const e = 0.06;
  const ring = [];
  for (let k = 0; k < mx; k++) ring.push([-hw + e + ((w - e * 2) * k) / mx, -hd]);
  for (let k = 0; k < mz; k++) ring.push([hw, -hd + e + ((d - e * 2) * k) / mz]);
  for (let k = 0; k < mx; k++) ring.push([hw - e - ((w - e * 2) * k) / mx, hd]);
  for (let k = 0; k < mz; k++) ring.push([-hw, hd - e - ((d - e * 2) * k) / mz]);
  const n = ring.length;
  // Down the middle of each face it is full to the edge, so that nothing shows between one block and the next.
  const full = new Set([0, mx, mx + mz, mx * 2 + mz].map((from, f) => from + Math.round((f % 2 ? mz : mx) / 2)));
  shell(K, n, my, (i, j) => {
    const k = ((i % n) + n) % n;
    const [x, z] = ring[k];
    const g = (full.has(k) ? 0 : 0.03 + hash3(k, j, seed, 1920) * 0.09) + (j === my ? 0.1 : 0);
    return [x * (1 - g / hw), j === my ? tall - 0.03 : (tall - 0.12) * (j / (my - 1)), z * (1 - g / hd)];
  }, (i, j) => LEAF[(hash3(i, j, seed, 1921) > 0.5 ? 1 : 2) - (j < 1 ? 1 : 0)], { stuff: SKIN.LEAF, wrap: true, smooth: 0.4 });
  const top = (i, j) => [-hw * 0.94 + (w * 0.94 * i) / mx, tall - 0.02 - (i % mx && j % mz ? hash3(i, j, seed, 1923) * 0.07 : 0.03), -hd * 0.94 + (d * 0.94 * j) / mz];
  shell(K, mx, mz, top, (i, j) => LEAF[hash3(i, j, seed, 1924) > 0.5 ? 2 : 3], { stuff: SKIN.LEAF, smooth: 0.4 });
  const [side, end, roof] = [w * tall, d * tall, w * d];
  const all = (side + end) * 2 + roof;
  clothe(K, leaves, (k) => {
    const q = (i) => h1(k, seed, i + 60);
    let f = (((k + q(1)) / leaves) * all);
    // Even over a face: the golden cut of it.
    const [a, b] = [(k * 0.618034 + q(2) * 0.1) % 1, (k * 0.7548777 + q(3) * 0.1) % 1];
    const y = 0.05 + b * (tall - 0.12);
    const o = -0.015 - q(4) * 0.05;
    const lit = (y / tall) * 0.7 + q(5) * 0.2;
    if (f < roof) return [[(a - 0.5) * (w - 0.08), tall + o, (b - 0.5) * (d - 0.08)], UP, 0.95];
    f -= roof;
    if (f < side * 2) { const s = f < side ? 1 : -1; return [[(a - 0.5) * (w - 0.06), y, s * (hd + o)], [0, 0, s], lit]; }
    const s = f < side * 2 + end ? 1 : -1;
    return [[s * (hw + o), y, (a - 0.5) * (d - 0.06)], [s, 0, 0], lit];
  }, seed);
}

/** Clipped box with red roses in it, `w` by `d` metres and `tall`. Set end to end it makes a hedge. */
export function buildHedge(seed, w = 2, d = 2, tall = 2.2, roses = 9) {
  const [K] = trio(seed);
  K.foot = 0.6;
  K.footHigh = 0.9;
  const area = (w + d) * 2 * tall + w * d;
  clipped(K, w, d, tall, seed, Math.round(area * 30));
  const [hw, hd] = [w / 2, d / 2];
  for (let k = 0; k < roses; k++) {
    const f = Math.floor(h1(k, seed, 1) * 5);
    const u = (h1(k, seed, 2) - 0.5) * 0.84;
    const y = 0.5 + h1(k, seed, 3) * (tall - 0.9);
    const r = 0.13 + h1(k, seed, 4) * 0.07;
    const s = h1(k, seed, 5) > 0.5 ? 1 : -1;
    if (f < 2) bloom(K, [u * w, y, hd], [0.2 * s, 0.35, 1], r, k);
    else if (f === 2) bloom(K, [s * hw, y, u * d], [s, 0.35, 0.2], r, k);
    else bloom(K, [u * w, tall + 0.02, (h1(k, seed, 6) - 0.5) * 0.7 * d], [u, 1, 0.3 * s], r + 0.02, k);
  }
  return pieces(K);
}

/** Where a hedge ends: a block of it clipped to a pedestal, a ball on top, and a smaller one on that. */
export function buildTopiary(seed, w = 2, tall = 2.2) {
  const [K] = trio(seed);
  K.foot = 0.6;
  K.footHigh = 0.9;
  const big = w > 1.5;
  const R = big ? 0.84 : 0.46;
  clipped(K, w, w, tall, seed, Math.round((w * tall * 4 + w * w * 0.4) * 30));
  // A line clipped into it under the top, a step in, then the balls on their stem.
  const s = w / 2;
  const [c0, c1] = [tall + 0.1 + R, tall + 0.02 + R * 2 + 0.36];
  K.rod([0, tall - 0.05, 0], [0, big ? c1 : c0, 0], 0.07, OAK[2], { sides: 6, stuff: SKIN.ROUGH, ends: '' });
  const ball = (cy, r, sides, rows, n, salt) => {
    shell(K, sides, rows, (i, j) => {
      const [a, b] = [(((i % sides) + sides) % sides / sides) * TAU, (j / rows) * Math.PI];
      const e = r * (0.86 + (j % rows ? hash3((i + sides) % sides, j, seed, salt) * 0.1 : 0));
      return [Math.cos(a) * Math.sin(b) * e, cy - Math.cos(b) * e, Math.sin(a) * Math.sin(b) * e];
    }, (i, j) => LEAF[j < rows * 0.4 ? 1 : 2], { stuff: SKIN.LEAF, wrap: true, smooth: 0.5 });
    clothe(K, n, (k) => {
      const y = 1 - ((k + 0.5) / n) * 1.94;
      const a = k * 2.39996 + seed;
      const h = Math.sqrt(1 - y * y);
      const o = [Math.cos(a) * h, y, Math.sin(a) * h];
      const e = r * (0.93 + h1(k, seed, 70) * 0.05);
      return [[o[0] * e, cy + o[1] * e, o[2] * e], o, 0.35 + y * 0.4 + 0.2];
    }, seed + salt);
  };
  ball(c0, R, 14, 9, Math.round(R * R * 12.6 * 26), 5);
  if (big) ball(c1, 0.42, 10, 6, 70, 6);
  // The shoulders of the pedestal, sheared up toward the stem.
  const slope = (a, t) => { const q = (s * 0.93 * (1 - t * 0.72)) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); return [Math.cos(a) * q, tall - 0.06 + t * s * 0.32, Math.sin(a) * q]; };
  shell(K, 16, 2, (i, j) => slope((((i + 0.5) % 16) / 16) * TAU, j / 2), () => LEAF[2], { stuff: SKIN.LEAF, wrap: true, smooth: 0.4 });
  clothe(K, Math.round(w * w * 26), (k) => { const a = k * 2.39996; const t = 1 - Math.sqrt(1 - ((k * 0.7548777) % 1) * 0.94); return [slope(a, t), [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], 0.85]; }, seed + 4);
  for (let k = 0; k < 6; k++) {
    const a = h1(k, seed, 1) * TAU;
    const o = unit([Math.cos(a), (h1(k, seed, 2) - 0.4) * 0.9, Math.sin(a)]);
    bloom(K, [o[0] * R * 0.97, c0 + o[1] * R * 0.97, o[2] * R * 0.97], o, 0.14, k);
  }
  return pieces(K);
}

/** An iron arch over a gap in a hedge, `span` metres of it, grown through with roses. */
export function buildRoseArch(seed, span = 4) {
  const [K] = trio(seed);
  const half = span / 2 + 0.3;
  // From one foot over the crown to the other: `t` 0 to 1, as many lengths up the sides as over.
  const at = (t, z = 0, more = 0) => {
    const l = t * (4.4 + Math.PI);
    if (l < 2.2) return [-half - more, l, z];
    if (l > 2.2 + Math.PI) return [half + more, 4.4 + Math.PI - l, z];
    const a = Math.PI - (l - 2.2);
    return [Math.cos(a) * (half + more), 2.2 + Math.sin(a) * (1.6 + more), z];
  };
  const out = (t) => {
    const [a, b] = [at(Math.max(0, t - 0.01)), at(Math.min(1, t + 0.01))];
    return unit([a[1] - b[1], b[0] - a[0], 0]);
  };
  for (const z of [-0.36, 0.36]) {
    K.line(steps(22, (t) => at(t, z)), 0.045, JET[3], { sides: 5, stuff: SKIN.IRON, ends: false });
    for (const s of [-1, 1]) K.turn([s * half, 0, z], 'y', [[0.11, 0], [0.09, 0.08, JET[4]], [0.05, 0.14, JET[3]]], { sides: 6, stuff: SKIN.IRON });
  }
  for (let k = 1; k < 13; k++) K.bar(at(k / 13, -0.36), at(k / 13, 0.36), 0.05, 0.03, JET[4], { stuff: SKIN.IRON, skip: 'nf' });
  // Three canes climb each side and meet over the way.
  for (const s of [0, 1]) for (let c = 0; c < 3; c++) {
    const end = 0.52 + h1(c, seed, s) * 0.2;
    K.line(steps(16, (t) => { const q = t * end; const p = at(s ? 1 - q : q, Math.sin(t * 9 + c * 2.1 + seed) * 0.36, 0.05 + Math.cos(t * 7 + c * 2) * 0.05); return p; }), (t) => 0.055 * (1 - t * 0.7), (t) => (t > 0.6 ? LEAF[3] : OAK[2]), { sides: 4, stuff: SKIN.ROUGH, ends: false });
  }
  const n = Math.round(620 + span * 90);
  clothe(K, n, (k) => {
    const t = ((k + h1(k, seed, 80)) / n) * 0.96 + 0.02;
    const o = out(t);
    const y = at(t)[1];
    const thick = y < 1.2 ? 0.12 + y * 0.1 : (0.3 + 0.1 * Math.sin(t * 40 + seed)) * (0.5 + h1(k, seed, 82) * 0.6);
    const a = h1(k, seed, 81) * TAU;
    // About the hoops: out, over either edge, and some under them.
    const e = Math.sin(a) * 0.8 + 0.2;
    return [go(at(t, Math.cos(a) * 0.46), o, e * thick), go(go([0, 0, 0], o, e), Z, Math.cos(a)), 0.25 + Math.max(0, y - 1) * 0.14 + Math.max(0, e) * 0.2];
  }, seed, { size: 0.26, shag: 0.8 });
  for (let k = 0; k < 26; k++) {
    const t = 0.16 + ((k + h1(k, seed) * 0.8) / 26) * 0.68;
    const o = out(t);
    const s = [1, 0, -1, 1][k % 4];
    bloom(K, go(at(t, s * 0.48), o, s ? 0.16 : 0.4), go(go([0, 0, 0], o, s ? 0.4 : 1), Z, s), 0.15 + h1(k, seed, 2) * 0.05, k, { sepals: k % 2 === 0 });
  }
  return pieces(K);
}

/* ------------------------------------------------------------ briars and leaves ------------------------------------------------------------ */

/** Canes as thick as an arm that came in from the wood and grew to their own shape, thorns and red roses on them. */
export function buildBriar(seed = 1, w = 1.6, tall = 1.9) {
  const [K] = trio(seed);
  const bark = (t, j) => pick([OAK[1], OAK[2], OAK[2], OAK[3]], j, seed, Math.floor(t * 9));
  const spray = (p, dir, n, salt) => {
    // A rose's leaf: leaflets by pairs along a stalk.
    K.of(SKIN.LEAF);
    const s = unit(cross(dir, UP));
    const lie = unit(cross(s, dir));
    for (let k = 0; k < n; k++) {
      const q = k === n - 1 ? 0 : k % 2 ? 1 : -1;
      const f = unit(go(dir, s, q * 1.3));
      K.next();
      blade(K, go(p, dir, Math.floor(k / 2) * 0.13), f, lie, 0.2, 0.14, LEAF[3 + Math.floor(h1(k, salt, 5) * 3)]);
    }
    K.of();
  };
  for (let k = 0; k < 6; k++) {
    const a = k * 1.3 + seed * 0.9;
    const o = 0.3 + h1(k, seed) * 0.4;
    const top = tall * (0.6 + h1(k, seed, 1) * 0.3) * (k === 5 ? 0.6 : 1);
    const on = (b, r, y) => [Math.cos(b) * w * r, y, Math.sin(b) * w * r * 0.88];
    // Up, over, down, and in again where it touched.
    const P = curve([on(a, o, -0.04), on(a + 0.3, o + 0.16, top * 0.66), on(a + 0.6, 0.72, top), on(a + 1.1, 0.96, top * 0.82), on(a + 1.6, 1, top * 0.42), on(a + 2.05, 0.8, 0.03)], 3);
    const thick = (t) => 0.115 * (1 - t * 0.62) + 0.012 * Math.sin(t * 30);
    K.line(P, thick, bark, { sides: 5, stuff: SKIN.ROUGH, ends: false });
    const N = P.length - 1;
    for (let q = 1; q < N; q++) for (let e = 0; e < 2; e++) {
      const f = unit(sub(P[q + 1], P[q - 1]));
      const b = h1(q, seed, k * 5 + e) * TAU;
      const u = unit(cross(f, Math.abs(f[1]) > 0.8 ? [1, 0, 0] : UP));
      const n = unit(go(go(go([0, 0, 0], u, Math.cos(b)), cross(f, u), Math.sin(b)), f, -0.45));
      const r = thick(q / N);
      K.turn(go(P[q], f, e * 0.09), n, [[r * 0.5, r * 0.6], [0, r + 0.16, BONE[2]]], { sides: 3, stuff: SKIN.BONE, smooth: false });
    }
    // Side shoots, leaves on all of it, a rose at the ends.
    for (let q = 0; q < 4; q++) {
      const i = 4 + q * 3;
      const f = unit(sub(P[i + 1], P[i - 1]));
      const b = a + q * 2.2;
      const dir = unit([Math.cos(b), 0.6 + h1(q, seed, k) * 0.7, Math.sin(b)]);
      const e = go(P[i], dir, 0.3 + h1(q, seed, k + 9) * 0.2);
      K.line([P[i], go(lerp3(P[i], e, 0.5), f, 0.05), e], (t) => 0.03 - t * 0.014, LEAF[2], { sides: 4, stuff: SKIN.LEAF, ends: false });
      spray(lerp3(P[i], e, 0.4), unit(go(dir, f, 0.8)), 5, seed + k * 7 + q);
      spray(lerp3(P[i], e, 0.7), unit(go(dir, f, -0.9)), 5, seed + k * 5 + q);
      if ((q + k) % 2) bloom(K, e, go(dir, UP, 0.5), 0.16 + h1(q, k, seed) * 0.05, q + k, { sepals: true });
      else spray(e, dir, 3, k + q);
    }
  }
  return pieces(K);
}

/** Leaves lying on a surface given by `on(k)`, [p, n]: gold, brown and here and there a red one. */
function strewn(K, n, on, seed, size) {
  K.of(SKIN.LEAF);
  for (let k = 0; k < n; k++) {
    const [p, o] = on(k);
    const q = (i) => h1(k, seed, i + 90);
    const lie = unit([o[0] + (q(1) - 0.5) * 0.9, o[1], o[2] + (q(2) - 0.5) * 0.9]);
    const a = q(3) * TAU;
    const f = unit(cross(cross(lie, [Math.cos(a), 0, Math.sin(a)]), lie));
    const s = size * (0.7 + q(4) * 0.6);
    K.next();
    blade(K, go(go(p, f, -s / 2), lie, 0.02 + q(5) * 0.02), f, lie, s, s * 0.7, shade(pick(GOLDEN, k, seed, 7), 0.86 + q(6) * 0.4), 0.2);
  }
  K.of();
}
/** Leaves swept into a heap as high as a hunter's belt, and red roses growing on it. */
export function buildLeafHeap(seed = 1, w = 1.8) {
  const [K] = trio(seed);
  const high = (x, z) => 1.05 * Math.max(0, 1 - (Math.hypot(x, z * 1.15) / w) ** 1.6) * (1 + Math.sin(x * 3 + seed) * 0.08 + Math.cos(z * 3.4 + seed * 2) * 0.08);
  const [N, M] = [18, 6];
  shell(K, N, M, (i, j) => {
    const [a, r] = [(((i % N) + N) % N / N) * TAU, w * (1 - j / M) * (1 - (j ? 0 : hash3((i + N) % N, 1, seed, 1995) * 0.1))];
    const [x, z] = [Math.cos(a) * r, (Math.sin(a) * r) / 1.15];
    return [x, j ? high(x, z) - 0.02 : 0, z];
  }, (i, j) => shade(GOLDEN[Math.floor(hash3(i, j, seed, 1996) * 5)], 0.72), { stuff: SKIN.LEAF, wrap: true, smooth: 0.3 });
  strewn(K, 420, (k) => {
    const [a, r] = [k * 2.39996, w * Math.sqrt((k + 0.5) / 420) * 1.06];
    const [x, z] = [Math.cos(a) * r, (Math.sin(a) * r) / 1.15];
    const e = 0.08;
    return [[x, Math.max(0.01, high(x, z)), z], [high(x - e, z) - high(x + e, z), e * 2, high(x, z - e) - high(x, z + e)]];
  }, seed, 0.2);
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4 + seed;
    const r = 0.2 + (k / 7) * w * 0.62;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const y = high(x, z);
    const e = [x + Math.cos(a) * 0.16, y + 0.4, z + Math.sin(a) * 0.16];
    K.line([[x, y - 0.08, z], [x + Math.cos(a) * 0.03, y + 0.2, z + Math.sin(a) * 0.03], e], 0.022, LEAF[3], { sides: 4, stuff: SKIN.LEAF, ends: false });
    K.of(SKIN.LEAF);
    for (let q = 0; q < 4; q++) {
      const b = a + q * 1.9;
      const f = unit([Math.cos(b), 0.35, Math.sin(b)]);
      K.next();
      blade(K, [x + Math.cos(a) * 0.05, y + 0.1 + q * 0.07, z + Math.sin(a) * 0.05], f, unit([-f[0] * 0.35, 1, -f[2] * 0.35]), 0.22, 0.13, LEAF[3 + (q % 3)]);
    }
    bloom(K, e, [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], 0.17, k + seed, { sepals: true });
  }
  return pieces(K);
}

/** What a broom leaves: a wind-row of leaves along the edge of a path, two metres of it along z. */
export function buildLeafRow(seed = 1) {
  const [K] = trio(seed);
  const mid = (z) => Math.sin(z * 2.4 + seed) * 0.1;
  const high = (x, z) => Math.max(0, 0.26 * (1 - Math.abs(x - mid(z)) * 2.5)) * (0.8 + 0.3 * Math.sin(z * 5 + seed * 2));
  shell(K, 4, 6, (i, j) => { const z = -1 + j / 3; const x = mid(z) + (i - 2) * 0.17; return [x, i % 4 ? high(x, z) : 0, z]; }, (i, j) => shade(GOLDEN[Math.floor(hash3(i, j, seed, 1997) * 5)], 0.72), { stuff: SKIN.LEAF, smooth: 0.3 });
  strewn(K, 195, (k) => {
    const z = -1 + ((k + 0.5) / 195) * 2;
    const x = mid(z) + (h1(k, seed, 1) + h1(k, seed, 2) - 1) * 0.5;
    return [[x, high(x, z) + 0.005, z], [Math.sign(x - mid(z)) * (high(x, z) > 0.03 ? 0.6 : 0), 1, 0]];
  }, seed, 0.17);
  return pieces(K);
}

/* ------------------------------------------------------------ the dead in marble ------------------------------------------------------------ */

/** Marble's tone for a face that looks along `n`: paler above, greyer below. */
const carved = (ramp, more = 0) => (t, q, n) => mix(ramp[2], ramp[4], Math.max(0, Math.min(1, 0.55 + n[1] * 0.4 + more)));
/** A limb of marble through points, `r` thick (a number or t => r). */
const hewn = (K, pts, r, ramp, o = {}) => limb(K, curve(pts, o.fine ?? 2), r, carved(ramp, o.more), { sides: 8, stuff: SKIN.MARBLE, smooth: 0.85, ...o });
/**
 * Cloth in stone, hanging in folds: `rows` lists [y, x half, z half, middle x, middle z, depth of its folds] from the hem
 * up; `folds` go round it, tight at the waist and full at the foot.
 */
function drapery(K, rows, ramp, { sides = 28, folds = 9, phase = 0, from = 0, to = 1, more = 0 } = {}) {
  const n = rows.length - 1;
  const deep = (i, j) => Math.sin(((from + ((to - from) * i) / sides) * TAU + phase + j * 0.05) * folds);
  shell(K, sides, n, (i, j) => {
    const [y, rx, rz, cx = 0, cz = 0, f = 0] = rows[j];
    const a = (from + ((to - from) * i) / sides) * TAU;
    const e = 1 + (f * deep(i, j)) / Math.max(rx, rz);
    return [cx + Math.cos(a) * rx * e, y, cz + Math.sin(a) * rz * e];
  }, null, { stuff: SKIN.MARBLE, wrap: to - from > 0.99, smooth: 0.8, paint: (i, j) => mix(ramp[1], ramp[4], Math.max(0, Math.min(1, 0.72 + deep(i, j) * 0.36 * Math.min(1, (rows[j][5] ?? 0) * 18) + more))) });
}
/** The stone a figure stands on: two steps, a die with a panel sunk in each face, a slab. Its top is at y 1.2. */
function die(K, ramp) {
  string(K, 1.6, 1.6, 0, 0.4, 0.04, ASH[4], { slope: 0.2, under: false });
  K.box(-0.62, 0.4, -0.62, 0.62, 1.06, 0.62, ASH[3], { stuff: SKIN.STONE, skip: 'nf' });
  string(K, 1.24, 1.24, 0.4, 0.09, 0.06, ASH[4], { slope: 0.8, under: false });
  for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
    const P = (x, y, d) => [a * d + b * x, y, b * d - a * x];
    K.next();
    K.of(SKIN.STONE).face([P(-0.42, 0.56, 0.622), P(0.42, 0.56, 0.622), P(0.42, 0.94, 0.622), P(-0.42, 0.94, 0.622)], [a, 0, b], ASH[1], { rims: [1, 1, 1, 1] });
    K.of();
  }
  string(K, 1.36, 1.36, 1.04, 0.16, 0.06, ASH[4], { slope: 0.4 });
}
/** A hand lying closed on something: a palm and four fingers, at p, the fingers along `f` and their backs to `n`. */
function fist(K, p, f, n, s, ramp) {
  const u = unit(cross(f, n));
  K.bar(go(p, f, -0.05 * s), go(p, f, 0.06 * s), 0.12 * s, 0.07 * s, ramp[4], { up: n, stuff: SKIN.MARBLE });
  for (let k = 0; k < 4; k++) {
    const o = go(go(p, u, (k - 1.5) * 0.03 * s), f, 0.05 * s);
    K.line([o, go(go(o, f, 0.07 * s), n, -0.01 * s), go(go(o, f, 0.09 * s), n, -0.07 * s)], 0.017 * s, ramp[4], { sides: 3, stuff: SKIN.MARBLE });
  }
}
/**
 * The house's dead in marble, twice as tall as they were: 0 a veiled woman with a lamp burning in her hands, 1 a knight
 * leaning on a sword, 2 an angel with its face in its hands and its wings folded, 3 a hound sitting. Faces +z.
 */
export function buildStatue(kind = 0, ramp = MARBLE) {
  const [K, G] = trio(kind + 40);
  K.vary = 0.03;
  die(K, ramp);
  const u = 1.2;
  const M = { stuff: SKIN.MARBLE };
  if (kind === 0) {
    drapery(K, [[u, 0.6, 0.56, 0, 0, 0.05], [u + 0.1, 0.56, 0.52, 0, 0, 0.055], [u + 0.5, 0.47, 0.42, 0, 0, 0.045], [u + 1.0, 0.39, 0.34, 0, 0, 0.035], [u + 1.36, 0.32, 0.25, 0, 0, 0.02], [u + 1.7, 0.36, 0.25, 0, 0, 0.012], [u + 1.98, 0.36, 0.22], [u + 2.16, 0.17, 0.15], [u + 2.4, 0.09, 0.09, 0, 0.02]], ramp);
    // The face, half in the shadow of the veil.
    limb(K, [[0, u + 2.3, 0.05], [0, u + 2.42, 0.08], [0, u + 2.6, 0.07], [0, u + 2.78, 0.02]], (t, q) => [0.07, 0.125, 0.15, 0.08][Math.round(t * 3)] * (Math.abs(Math.cos(q)) > 0.7 ? 1.1 : 0.94), ramp[3], { sides: 10, up: Z, capB: ramp[3], ...M });
    K.bar([0, u + 2.62, 0.2], [0, u + 2.5, 0.235], 0.035, 0.05, ramp[4], { to: [1.5, 1], up: Z, ...M });
    for (const s of [-1, 1]) K.bar([s * 0.03, u + 2.61, 0.2], [s * 0.1, u + 2.6, 0.175], 0.022, 0.014, ramp[1], { up: Z, ...M, skip: 'nf' });
    K.bar([-0.035, u + 2.42, 0.215], [0.035, u + 2.42, 0.215], 0.018, 0.012, ramp[1], { up: Z, ...M, skip: 'nf' });
    // The veil: over the head, open at the face, down behind to her knees.
    const V = [[2.94, 0.06, 0.02, 0], [2.88, 0.17, 0.0, 0], [2.72, 0.235, -0.02, 0.006], [2.45, 0.25, -0.04, 0.012], [2.18, 0.33, -0.08, 0.02], [1.9, 0.43, -0.08, 0.03], [1.5, 0.45, -0.1, 0.04], [1.05, 0.46, -0.13, 0.045], [0.66, 0.49, -0.16, 0.05]];
    for (const inside of [0, 1]) shell(K, 18, V.length - 1, (i, j) => {
      const [y, r, cz, f] = V[j];
      const gap = [0, 0.05, 0.1, 0.13, 0.16, 0.24, 0.27, 0.3, 0.32][j];
      const a = (0.25 + gap + ((1 - gap * 2) * i) / 18) * TAU;
      const e = r - inside * 0.02 + f * Math.sin(i * 1.75 + 0.6);
      return [Math.cos(a) * e, u + y - Math.abs(i - 9) * 0.012 * (j > 6 ? 1 : 0), cz + Math.sin(a) * e];
    }, null, { ...M, smooth: 0.8, side: inside ? 1 : -1, paint: (i, j) => (inside ? ramp[1] : mix(ramp[1], ramp[4], 0.74 + Math.sin(i * 1.75 + 0.6) * 0.26 * Math.min(1, V[j][3] * 40))) });
    for (const s of [-1, 1]) {
      hewn(K, [[s * 0.33, u + 1.94, 0.02], [s * 0.43, u + 1.6, 0.1], [s * 0.36, u + 1.4, 0.24], [s * 0.15, u + 1.44, 0.44]], (t) => 0.1 + 0.05 * t + (t > 0.95 ? 0.02 : 0), ramp, { capB: ramp[1] });
      K.line([[s * 0.17, u + 1.44, 0.4], [s * 0.13, u + 1.42, 0.5], [s * 0.05, u + 1.38, 0.53]], (t) => 0.05 - t * 0.012, ramp[4], { sides: 5, ...M });
      K.cloth(2, 2, (i, j) => [s * (0.15 + i * 0.07), u + 1.36 - j * (0.16 + i * 0.05), 0.42 - i * 0.11 - j * 0.02], ramp[3], { thin: 0.02, out: [s, 0, 0.4], ...M });
    }
    K.turn([0, u + 1.4, 0.5], 'y', [[0, 0], [0.09, 0.01, ramp[2]], [0.05, 0.05, ramp[3]], [0.13, 0.1, ramp[4]], [0.2, 0.18, ramp[5]], [0.17, 0.18, ramp[3]], [0.1, 0.12, ramp[1]], [0, 0.11, EMBER]], { sides: 10, ...M });
    lick(G, [0, u + 1.52, 0.5], 0.42, 0.1);
    lick(G, [0.05, u + 1.5, 0.47], 0.26, 0.07);
  } else if (kind === 1) {
    for (const s of [-1, 1]) {
      // Greaves, knee, thigh, a pointed shoe.
      K.turn([s * 0.17, u, 0.03], 'y', [[0.12, 0], [0.11, 0.12, ramp[3]], [0.14, 0.3, ramp[4]], [0.12, 0.46, ramp[4]], [0.16, 0.5, ramp[5]], [0.17, 0.58, ramp[4]], [0.13, 0.66, ramp[3]], [0.17, 0.86, ramp[4]]], { sides: 8, ...M });
      K.hexa([[s * 0.17 - 0.1, u, -0.06], [s * 0.17 + 0.1, u, -0.06], [s * 0.2 + 0.05, u, 0.36], [s * 0.2 - 0.05, u, 0.36], [s * 0.17 - 0.07, u + 0.17, -0.04], [s * 0.17 + 0.07, u + 0.17, -0.04], [s * 0.2 + 0.03, u + 0.06, 0.34], [s * 0.2 - 0.03, u + 0.06, 0.34]], ramp[4], { skip: 'n', ...M });
    }
    drapery(K, [[u + 0.66, 0.44, 0.35, 0, 0, 0.03], [u + 0.9, 0.38, 0.29, 0, 0, 0.022], [u + 1.18, 0.31, 0.23, 0, 0, 0.006], [u + 1.24, 0.31, 0.23], [u + 1.6, 0.4, 0.28], [u + 1.9, 0.42, 0.27], [u + 2.08, 0.26, 0.2], [u + 2.24, 0.15, 0.15]], ramp, { sides: 18, folds: 6 });
    K.turn([0, u + 1.14, 0], 'y', [[0.32, 0], [0.345, 0.02, ramp[5]], [0.345, 0.09, ramp[5]], [0.32, 0.11, ramp[3]]], { sides: 16, squash: 0.76, ...M });
    crescentOn(K, [0, u + 1.68, 0.28], 0.13, ramp[5]);
    for (const s of [-1, 1]) {
      for (const [y, r] of [[1.88, 0.2], [1.98, 0.21], [2.06, 0.17]]) K.orb([s * 0.43, u + y - 0.06, 0], [r, 0.13, r], ramp[4], { rows: 3, sides: 8, from: 0.45, ...M });
      hewn(K, [[s * 0.45, u + 1.86, 0], [s * 0.5, u + 1.58, 0.08], [s * 0.36, u + 1.44, 0.3], [s * 0.1, u + 1.5, 0.48]], (t) => 0.115 - t * 0.035, ramp, { sides: 7 });
      K.orb([s * 0.49, u + 1.57, 0.09], 0.115, ramp[5], { rows: 4, sides: 7, ...M });
    }
    fist(K, [0.04, u + 1.52, 0.5], [-1, 0, 0.1], [0, 0.4, 1], 1.4, ramp);
    fist(K, [-0.03, u + 1.42, 0.52], [1, 0, 0.1], [0, 0.4, 1], 1.4, ramp);
    // The helm: a bowl and a visor with a slit and breaths cut in it, a crest.
    K.turn([0, u + 2.16, 0.01], 'y', [[0.2, 0], [0.17, 0.1, ramp[3]], [0.215, 0.2, ramp[4]], [0.215, 0.36, ramp[4]], [0.17, 0.5, ramp[5]], [0.08, 0.58, ramp[5]], [0, 0.6, ramp[5]]], { sides: 12, ...M });
    K.hexa([[-0.17, u + 2.24, 0.12], [0.17, u + 2.24, 0.12], [0.02, u + 2.2, 0.3], [-0.02, u + 2.2, 0.3], [-0.2, u + 2.48, 0.1], [0.2, u + 2.48, 0.1], [0.03, u + 2.5, 0.27], [-0.03, u + 2.5, 0.27]], ramp[4], { skip: 'a', ...M });
    for (const s of [-1, 1]) K.bar([s * 0.2, u + 2.52, 0.105], [s * 0.02, u + 2.53, 0.255], 0.03, 0.02, ramp[0], { up: Z, ...M, skip: 'nf' });
    cut(K, steps(7, (t) => [-0.2 + t * 0.4, Math.sin(t * Math.PI) * 0.12]), (a, b, d) => [d, u + 2.68 + b, a], -0.02, 0.02, ramp[4], M);
    // The cloak behind him.
    for (const inside of [0, 1]) shell(K, 10, 4, (i, j) => {
      const t = j / 4;
      const a = (0.52 + 0.46 * (i / 10)) * TAU;
      const r = 0.36 + t * 0.2 + Math.sin(i * 1.9) * 0.03 * t - inside * 0.02;
      return [Math.cos(a) * r * 1.1, u + 2.1 - t * 2, -0.02 + Math.sin(a) * r];
    }, null, { ...M, smooth: 0.8, side: inside ? 1 : -1, paint: (i) => (inside ? ramp[1] : mix(ramp[1], ramp[4], 0.7 + Math.sin(i * 1.9) * 0.3)) });
    // The sword he leans on, its point in the stone.
    const [y0, y1] = [u + 0.01, u + 1.3];
    for (const s of [-1, 1]) for (const x of [-1, 1]) K.of(SKIN.MARBLE, UP).face([[0, y0, 0.5 + s * 0.012], [x * 0.05, y0 + 0.16, 0.5], [x * 0.075, y1, 0.5], [0, y1, 0.5 + s * 0.03]], [x * 0.4, 0, s], x > 0 ? ramp[5] : ramp[4], { rims: [0, 1, 0, 0] });
    K.of();
    K.bar([-0.32, y1, 0.5], [0.32, y1, 0.5], 0.07, 0.07, ramp[5], M);
    for (const s of [-1, 1]) K.orb([s * 0.33, y1, 0.5], 0.055, ramp[4], { rows: 4, sides: 6, ...M });
    K.rod([0, y1, 0.5], [0, y1 + 0.3, 0.5], 0.035, ramp[2], { sides: 6, ends: '', ...M });
    K.orb([0, y1 + 0.34, 0.5], 0.075, ramp[5], { rows: 4, sides: 8, ...M });
  } else if (kind === 2) {
    drapery(K, [[u, 0.58, 0.54, 0, 0.02, 0.05], [u + 0.1, 0.54, 0.5, 0, 0.02, 0.055], [u + 0.5, 0.45, 0.42, 0, 0.01, 0.045], [u + 0.95, 0.36, 0.33, 0, 0, 0.03], [u + 1.3, 0.29, 0.24, 0, 0, 0.016], [u + 1.7, 0.36, 0.25, 0, 0.03, 0.008], [u + 1.96, 0.36, 0.22, 0, 0.08], [u + 2.12, 0.18, 0.16, 0, 0.13], [u + 2.24, 0.09, 0.09, 0, 0.17]], ramp, { phase: 0.3 });
    K.turn([0, u + 1.26, 0], 'y', [[0.31, 0], [0.325, 0.03, ramp[5]], [0.31, 0.07, ramp[4]]], { sides: 16, squash: 0.84, ...M });
    // The head bowed into the hands, hair falling about it.
    K.orb([0, u + 2.38, 0.24], [0.17, 0.21, 0.19], ramp[4], { rows: 6, sides: 10, ...M });
    for (let k = 0; k < 11; k++) {
      const a = 0.25 + ((k + 0.5) / 11 - 0.5) * 0.76 + 0.5;
      const o = [Math.cos(a * TAU), 0, Math.sin(a * TAU)];
      K.line([[o[0] * 0.05, u + 2.6, 0.2 + o[2] * 0.05], [o[0] * 0.17, u + 2.5, 0.23 + o[2] * 0.18], [o[0] * 0.2, u + 2.3, 0.24 + o[2] * 0.2], [o[0] * (0.2 + 0.03 * (k % 2)), u + 2.06, 0.22 + o[2] * 0.2]], (t) => 0.058 * (1.1 - t * 0.7), k % 2 ? ramp[3] : ramp[4], { sides: 4, ...M });
    }
    for (const s of [-1, 1]) {
      hewn(K, [[s * 0.32, u + 1.9, 0.1], [s * 0.44, u + 1.62, 0.28], [s * 0.34, u + 1.74, 0.46], [s * 0.12, u + 2.16, 0.46]], (t) => 0.12 - t * 0.04 + (t > 0.4 && t < 0.7 ? 0.03 : 0), ramp);
      K.cloth(3, 2, (i, j) => [s * (0.42 - i * 0.07), u + 1.6 + i * 0.06 - j * (0.2 - i * 0.045), 0.3 + i * 0.055 - j * 0.03], ramp[3], { thin: 0.02, out: [s, 0, 0.6], ...M });
      for (let k = 0; k < 4; k++) K.line([[s * (0.06 + k * 0.03), u + 2.2, 0.47], [s * (0.05 + k * 0.034), u + 2.34, 0.44], [s * (0.06 + k * 0.035), u + 2.46, 0.38]], 0.018, ramp[5], { sides: 4, ...M });
      // A wing folded at the back: the arm of it, and three rows of feathers.
      const arm = curve([[s * 0.12, u + 1.78, -0.24], [s * 0.34, u + 2.36, -0.36], [s * 0.56, u + 2.8, -0.38], [s * 0.72, u + 2.62, -0.36]], 3);
      limb(K, arm, (t) => 0.1 - t * 0.04, ramp[4], { sides: 6, capB: ramp[4], ...M });
      for (const [n, long, w, z, c] of [[8, 1.5, 0.16, -0.36, ramp[3]], [8, 0.9, 0.15, -0.42, ramp[4]], [7, 0.44, 0.13, -0.47, ramp[5]]]) for (let k = 0; k < n; k++) {
        const t = (k + 0.4) / n;
        const p = arm[Math.min(arm.length - 1, Math.round(t * (arm.length - 1)))];
        const l = long * (0.62 + t * 0.55);
        const a = go(p, [s * (0.1 - t * 0.12), 0, 0], 1);
        const e = [a[0] + s * (0.16 - t * 0.2) * l, Math.max(u + 0.12, a[1] - l), z - 0.02];
        const f = [a[0], a[1], z];
        const m = lerp3(f, e, 0.7);
        const v = unit(cross(sub(e, f), Z));
        K.next();
        K.of(SKIN.MARBLE, sub(e, f));
        for (const o of [-1, 1]) K.face([go(f, v, -w * 0.3), go(m, v, -w * 0.5), e, go(m, v, w * 0.5), go(f, v, w * 0.3)].map((q) => go(q, Z, o * 0.012 - k * 0.003)), [0, 0, o], o > 0 ? shade(c, 0.84) : c, { rims: [1, 1, 1, 1, 0] });
      }
      K.of();
    }
  } else {
    const fur = (pts, r, o) => hewn(K, pts, r, ramp, { sides: 9, ...o });
    // Haunches, back and chest in one, then the legs, and the head held up.
    fur([[0, u + 0.18, -0.52], [0, u + 0.46, -0.36], [0, u + 0.84, -0.02], [0, u + 1.2, 0.16], [0, u + 1.52, 0.26], [0, u + 1.72, 0.3]], (t, q) => [0.24, 0.35, 0.33, 0.27, 0.2, 0.17][Math.min(5, Math.round(t * 5))] * (Math.abs(Math.sin(q)) > 0.7 ? 0.9 : 1.04), { capA: ramp[2], fine: 2 });
    K.turn([0, u + 1.46, 0.23], [0, 1, 0.24], [[0.19, 0], [0.215, 0.02, ramp[5]], [0.21, 0.09, ramp[5]], [0.18, 0.1, ramp[3]]], { sides: 12, ...M });
    limb(K, [[0, u + 1.74, 0.16], [0, u + 1.8, 0.32], [0, u + 1.77, 0.5], [0, u + 1.71, 0.66], [0, u + 1.68, 0.84]], (t, q) => [0.13, 0.19, 0.15, 0.1, 0.075][Math.round(t * 4)] * (Math.abs(Math.cos(q)) > 0.7 ? 0.96 : 1), carved(ramp), { sides: 9, capA: ramp[3], capB: ramp[1], ...M });
    K.bar([-0.04, u + 1.72, 0.86], [0.04, u + 1.72, 0.86], 0.05, 0.04, ramp[1], { up: Z, ...M, skip: 'a' });
    for (const s of [-1, 1]) {
      K.of(SKIN.MARBLE);
      cut(K, [[0, 0], [0.13, 0.02], [0.1, 0.18], [0.02, 0.33]], (a, b, d) => [s * (0.06 + a * 0.9 + b * 0.1), u + 1.9 + b, 0.26 - b * 0.3 + d], -0.02, 0.02, ramp[4], M);
      K.of(SKIN.DARK).orb([s * 0.12, u + 1.83, 0.46], 0.025, ramp[0], { rows: 3, sides: 5 });
      fur([[s * 0.17, u + 0.98, 0.18], [s * 0.19, u + 0.6, 0.34], [s * 0.18, u + 0.07, 0.4]], (t) => (t < 0.1 ? 0.07 : 0.135 - t * 0.06), { sides: 6 });
      fur([[s * 0.2, u + 0.52, -0.42], [s * 0.3, u + 0.46, -0.14], [s * 0.35, u + 0.26, 0.06], [s * 0.35, u + 0.03, 0.04]], (t) => [0.12, 0.23, 0.26, 0.25, 0.19, 0.12, 0.09][Math.round(t * 6)], { sides: 7 });
      for (const [x, z] of [[0.18, 0.44], [0.35, 0.16]]) {
        K.orb([s * x, u + 0.05, z], [0.1, 0.075, 0.15], ramp[4], { rows: 4, sides: 8, from: 0.3, ...M });
        for (let k = 0; k < 3; k++) K.bar([s * x + (k - 1) * 0.055, u + 0.05, z + 0.1], [s * x + (k - 1) * 0.06, u + 0.02, z + 0.17], 0.045, 0.05, ramp[5], { ...M, skip: 'n' });
      }
    }
    K.line(curve([[0, u + 0.14, -0.62], [0.24, u + 0.07, -0.66], [0.5, u + 0.06, -0.44], [0.6, u + 0.05, -0.1]], 3), (t) => 0.07 - t * 0.04, ramp[3], { sides: 5, ...M });
  }
  return pieces(K, G);
}
/** A little crescent cut on a breast at c, its horns up. */
function crescentOn(K, c, r, color) {
  K.next();
  K.of(SKIN.MARBLE);
  const at = (t, q) => { const a = Math.PI / 2 + 0.6 + t * (TAU - 1.2); const e = r * (1 - q * Math.sin(t * Math.PI) * 0.42); return [c[0] + Math.cos(a) * e, c[1] + Math.sin(a) * e, c[2] + 0.02]; };
  for (let k = 0; k < 8; k++) K.face([at(k / 8, 0), at((k + 1) / 8, 0), at((k + 1) / 8, 1), at(k / 8, 1)], Z, color, { rims: [1, 0, 1, 0] });
  K.of();
}

/* ------------------------------------------------------------ a bare tree ------------------------------------------------------------ */

/** A tree that died standing: black, bare, its crown spread flat as the ones on the hill over the castle were. */
export function buildDeadTree(seed = 1, tall = 5) {
  const [K] = trio(seed);
  const bark = (t, j) => pick([JET[1], JET[1], JET[2], JET[2], mix(JET[2], OAK[1], 0.5)], j, seed, Math.floor(t * 11));
  const at = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
  const wood = (pts, r0, r1, sides, fine = 3) => K.line(curve(pts, fine), (t) => (r0 + (r1 - r0) * t) * (1 + Math.sin(t * 17 + r0 * 40) * 0.07), bark, { sides, stuff: SKIN.ROUGH, ends: false });
  // The trunk, twisted and hollow on one side, on roots that grip.
  const trunk = [[0, 0, 0], [0.1, tall * 0.14, 0.05], [0.12, tall * 0.3, 0.06], [0, tall * 0.44, 0.02], [-0.08, tall * 0.56, 0]];
  const girth = (t, q) => (0.46 - 0.24 * t ** 0.7) * (1 + 0.16 * Math.sin(q * 3 + t * 4 + seed) + 0.08 * Math.sin(q * 5 - t * 3)) * (t < 0.05 ? 1.2 : 1);
  limb(K, curve(trunk, 3), girth, (t, q, n, k, j) => bark(t, j), { sides: 11, stuff: SKIN.ROUGH, smooth: 0.5 });
  cut(K, [[-0.09, 0], [0.09, 0.04], [0.12, 0.4], [0.03, 0.72], [-0.07, 0.5]], (x, y, d) => { const p = [0.11, 0.9 + y * 0.9, 0.05]; return [p[0] + x, p[1], p[2] + 0.31 - y * 0.03 + d]; }, 0, 0.012, 0x07060a, { stuff: SKIN.DARK, back: false });
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + seed + h1(k, seed, 6) * 0.4;
    const r = 0.8 + h1(k, seed, 7) * 0.45;
    wood([at(a, 0.2, 0.5), at(a, 0.42, 0.18), at(a + 0.12, r * 0.75, 0.06), at(a + 0.2, r, -0.05)], 0.17, 0.05, 6, 2);
  }
  // Boughs that go up and then out flat, each forking, and forking again.
  const twig = (p, a, r, y, n, thick) => {
    for (let k = 0; k < n; k++) {
      const b = a + (k - (n - 1) / 2) * (0.75 + h1(k, seed, 8) * 0.4);
      const l = r * (0.75 + h1(k + n, seed, Math.round(a * 9)) * 0.5);
      const e = [p[0] + Math.cos(b) * l, p[1] + y * (0.4 + h1(k, seed, 9 + n)), p[2] + Math.sin(b) * l];
      const m = lerp3(p, e, 0.5);
      K.line([p, [m[0] + Math.sin(b) * 0.07, m[1] + 0.06, m[2] - Math.cos(b) * 0.07], e], (t) => thick * (1 - t * 0.7), JET[3], { sides: 4, stuff: SKIN.ROUGH, ends: false });
      if (thick > 0.035) twig(e, b, r * 0.62, y * 0.8, 2, thick * 0.42);
    }
  };
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + seed * 0.7;
    const y = tall * (0.42 + (k % 3) * 0.055);
    const r = 1.35 + h1(k, seed) * 0.8;
    const e = at(a, r, tall * (0.76 + h1(k, seed, 1) * 0.08));
    wood([[-0.04, y, 0], at(a, r * 0.3, y + tall * 0.12), at(a + 0.16, r * 0.66, y + tall * 0.2), e], 0.17, 0.08, 6);
    twig(e, a, 0.72, 0.22, 3, 0.07);
    twig(at(a + 0.12, r * 0.55, y + tall * 0.185), a + 0.9 * (k % 2 ? 1 : -1), 0.7, 0.4, 1, 0.05);
  }
  return pieces(K);
}

/* ------------------------------------------------------------ iron and light ------------------------------------------------------------ */

/** A post of iron with a crook to it and a lantern hung on that, over its own +x. */
export function buildLanternPost(seed = 1, color = FLAME) {
  const [K, G] = trio(seed);
  const I = SKIN.IRON;
  K.turn([0, 0, 0], 'y', [[0.27, 0], [0.26, 0.1, JET[3]], [0.15, 0.17, JET[4]], [0.08, 0.36, JET[3]], [0.05, 0.42, JET[3]], [0.05, 0.86, JET[3]], [0.1, 0.91, JET[4]], [0.05, 0.96, JET[4]], [0.045, 1.86, JET[3]], [0.085, 1.91, JET[4]], [0.045, 1.96, JET[4]], [0.04, 2.8, JET[3]]], { sides: 5, stuff: I });
  // The crook, ending in a curl, a thorn on its back, and the chain.
  const crook = [[0, 2.78], [0.02, 2.96], [0.12, 3.08], [0.3, 3.13], [0.48, 3.08], [0.6, 2.96], [0.64, 2.8], [0.56, 2.7], [0.47, 2.74], [0.48, 2.83]].map(([x, y]) => [x, y, 0]);
  K.line(crook, (t) => 0.042 - t * 0.022, JET[4], { sides: 4, stuff: I });
  K.turn([0.2, 3.1, 0], [-0.4, 1, 0], [[0.035, 0], [0, 0.14, JET[4]]], { sides: 4, stuff: I });
  links(K, [0.64, 2.79, 0], [0.64, 2.64, 0], 0.15, JET[4]);
  K.in([0.64, 2.06, 0], 0, () => G.in([0.64, 2.06, 0], 0, () => lantern(K, G, { w: 0.36, h: 0.58, metal: JET[3], glass: color, cap: JET[4] })));
  return pieces(K, G);
}

/** A basket of coals on three legs; its fire is drawn apart, from 1.1 m up. */
export function buildBrazier(seed = 1, ramp = JET) {
  const [K, G] = trio(seed);
  const I = SKIN.IRON;
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094 + 0.52;
    const on = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    K.line([on(0.56, 0.05), on(0.42, 0.16), on(0.24, 0.42), on(0.2, 0.54), on(0.3, 0.7), on(0.42, 0.86)], (t) => 0.045 - Math.sin(t * Math.PI) * 0.008, ramp[3], { sides: 4, stuff: I });
    K.orb(on(0.54, 0.05), [0.1, 0.06, 0.1], ramp[4], { rows: 4, sides: 7, from: 0.25, stuff: I });
  }
  K.turn([0, 0.46, 0], 'y', [[0.17, 0], [0.24, 0.02, ramp[4]], [0.24, 0.07, ramp[4]], [0.17, 0.09, ramp[3]], [0.17, 0, ramp[2]]], { sides: 12, stuff: I });
  const R = (y) => 0.34 + (y - 0.7) * 0.42;
  K.turn([0, 0, 0], 'y', [[0.12, 0.64], [R(0.72), 0.7, ramp[2]], [R(0.78), 0.8, ramp[3]], [R(0.78) - 0.03, 0.8, ramp[4]]], { sides: 12, stuff: I });
  // Hoops and staves of the basket, the rim, and spikes along it.
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * TAU;
    const on = (y, e = 0) => [Math.cos(a) * (R(y) + e), y, Math.sin(a) * (R(y) + e)];
    K.bar(on(0.74), on(1.18), 0.045, 0.02, ramp[3], { up: [Math.cos(a), 0, Math.sin(a)], stuff: I, skip: 'nf' });
    if (k % 2 === 0) K.turn(on(1.2, 0.02), [Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3], [[0.04, 0], [0.028, 0.08, ramp[3]], [0, 0.2, ramp[5]]], { sides: 4, stuff: I });
  }
  for (const [y, h, c] of [[0.94, 0.04, ramp[3]], [1.13, 0.09, ramp[4]]]) K.turn([0, y, 0], 'y', [[R(y) - 0.02, 0], [R(y) + 0.03, 0, c], [R(y + h) + 0.03, h, c], [R(y + h) - 0.03, h, shade(c, 1.1)], [R(y) - 0.02, 0, shade(c, 0.6)]], { sides: 12, stuff: I });
  // The coals: dead ones over live ones.
  G.turn([0, 0.8, 0], 'y', [[0.36, 0], [0.4, 0.18, 0xd8501a], [0.24, 0.3, EMBER], [0, 0.34, 0xffa040]], { sides: 10, stuff: SKIN.BARE });
  for (let k = 0; k < 13; k++) {
    const a = k * 2.4 + seed;
    const r = 0.36 * Math.sqrt((k + 0.4) / 13);
    const s = 0.07 + h1(k, seed) * 0.05;
    const p = [Math.cos(a) * r, 1.14 - r * 0.42, Math.sin(a) * r];
    if (h1(k, seed, 1) > 0.74) G.chunk(p, s * 0.9, k % 2 ? EMBER : 0xff9a40, { n: 5, seed: k + seed });
    else K.chunk(p, s, k % 3 ? 0x2a1a18 : 0x4a2018, { n: 5, seed: k + seed, stuff: SKIN.ROUGH });
  }
  return pieces(K, G);
}
