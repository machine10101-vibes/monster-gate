import { hash3, mix, shade } from '../engine/voxel.js';
import { Cutter, go, lerp3, outline, partsOf } from './cutKit.js';

const LONG = 4; // along z, the door at +z
const HALF = 1.68;
const HIGH = 2.5;
const POLE = 0x6b4325;
const ROPE = 0xd8c49a;

/**
 * A ridge tent: cloth slung over a pole between two crossed frames, sagging between them and pulled out to its pegs by
 * ropes. `main` is its cloth, `accent` its hem and the diamond worked into each side. The door flaps are tied back on a
 * rug and a bedroll. `snow` lays a fall of it on the roof.
 */
export function buildTent(seed, main = 0x2f9a8e, accent = 0xf2ead3, { snow = false } = {}) {
  const S = new Cutter();
  const L = new Cutter();
  const NX = 18;
  const NY = 9;
  /** A point of the cloth on side `s`: u along the tent, v from the ridge down to the hem. */
  const cloth = (s, u, v) => {
    const slack = Math.sin(u * Math.PI);
    const drop = Math.sin(v * Math.PI) * (0.1 + 0.05 * slack);
    const fold = Math.cos(u * Math.PI * 6) * 0.035 * v;
    return [s * (0.05 + v * (HALF - 0.05) - drop * 0.55 + fold + (v > 0.94 ? 0.06 : 0)), Math.max(0.03, HIGH * (1 - v) - drop * 0.75 - slack * 0.09 * (1 - v) + (v > 0.94 ? Math.cos(u * Math.PI * 6) * -0.02 + 0.02 : 0)), (u - 0.5) * LONG];
  };
  const mark = (i, j) => {
    // The diamond, two tones deep, and the bands along the ridge and hem.
    const d = Math.abs(i + 0.5 - NX / 2) / 4.2 + Math.abs(j + 0.5 - NY * 0.52) / 2.9;
    if (j === NY - 1) return shade(accent, 0.82);
    if (j === NY - 2) return shade(main, 0.76);
    if (j === 0) return shade(main, 1.14);
    if (d < 0.42) return main;
    if (d < 1) return accent;
    return null;
  };
  for (const s of [-1, 1]) {
    S.sheet(NX, NY, (i, j) => cloth(s, i / NX, j / NY), (i, j) => {
      const c = mark(i, j) ?? shade(main, i % 6 < 3 ? 1 : 0.93);
      return shade(c, 0.95 + hash3(i, j, seed + s, 610) * 0.11);
    }, { out: [s, 0.6, 0] });
    S.sheet(6, 3, (i, j) => go(cloth(s, i / 6, j / 3), [-s * 0.05, -0.05, 0], 1), shade(main, 0.42), { out: [-s, -0.4, 0] });
    // Seams between the widths of cloth, each with a stitch or two showing.
    for (const u of [1 / 3, 2 / 3]) for (let k = 0; k < 8; k++) {
      const [a, b] = [cloth(s, u, 0.1 + k * 0.1), cloth(s, u, 0.17 + k * 0.1)];
      const o = [s * 0.012, 0.01, 0];
      S.flat([go(go(a, o, 1), [0, 0, 0.014], -1), go(go(a, o, 1), [0, 0, 0.014], 1), go(go(b, o, 1), [0, 0, 0.014], 1), go(go(b, o, 1), [0, 0, 0.014], -1)], [s, 0.6, 0], shade(main, 0.6));
    }
  }
  // The back is laced shut; the front hangs in two flaps drawn aside.
  const gable = (z, d) => {
    const N = 8;
    for (const s of [-1, 1]) for (let j = 1; j < N; j++) {
      const [v0, v1] = [j / N, (j + 1) / N];
      const open = d > 0 ? (v) => 0.12 + v * 0.42 - Math.max(0, v - 0.62) * 0.5 : () => 0;
      const A = cloth(s, d > 0 ? 1 : 0, v0);
      const B = cloth(s, d > 0 ? 1 : 0, v1);
      const ia = d > 0 ? s * HALF * v0 * Math.min(0.8, open(v0) * 1.6) : 0;
      const ib = d > 0 ? s * HALF * v1 * Math.min(0.8, open(v1) * 1.6) : 0;
      const steps = 3;
      for (let k = 0; k < steps; k++) {
        const q = (t, e, p) => [p + (e[0] * 0.98 - p) * t, e[1], z + d * Math.sin(t * 9 + j) * 0.02];
        const c = j === N - 1 ? shade(accent, 0.76) : shade(main, 0.84 + (k % 2) * 0.08 + hash3(k, j, seed + s, 611) * 0.05);
        S.flat([q(k / steps, A, ia), q((k + 1) / steps, A, ia), q((k + 1) / steps, B, ib), q(k / steps, B, ib)], [0, 0, d], c);
      }
      if (d > 0) {
        // The turned edge of the flap and its lighter lining.
        S.flat([[ia, A[1], z + 0.012], [ib, B[1], z + 0.012], [ib + s * 0.1, B[1], z + 0.07], [ia + s * 0.08, A[1], z + 0.07]], [-s * 0.3, 0, 1], shade(accent, 0.92 + (j % 2) * 0.08));
      } else if (j > 1) {
        S.flat([[-0.05, A[1], z - 0.012], [0.05, A[1] - 0.05, z - 0.012], [0.05, A[1] - 0.075, z - 0.012], [-0.05, A[1] - 0.025, z - 0.012]], [0, 0, -1], ROPE);
      }
    }
    // The dark top of the gable where the cloth meets.
    const T = cloth(1, d > 0 ? 1 : 0, 1 / N);
    S.flat([[-T[0], T[1], z], [T[0], T[1], z], [0, HIGH, z]], [0, 0, d], shade(accent, 0.9));
  };
  gable(LONG / 2 - 0.02, 1);
  gable(-LONG / 2 + 0.02, -1);
  S.flat([[-HALF, 0.03, -LONG / 2 + 0.06], [HALF, 0.03, -LONG / 2 + 0.06], [0, HIGH, -LONG / 2 + 0.06]], [0, 0, 1], shade(main, 0.36));
  for (const s of [-1, 1]) {
    // A cord round each flap where it is gathered.
    const y = 0.92;
    S.tube([[s * 0.56, y, LONG / 2 + 0.02], [s * 0.74, y - 0.04, LONG / 2 + 0.09], [s * 0.98, y + 0.03, LONG / 2 + 0.02]], 0.028, ROPE, { sides: 5, seed });
    S.tube([[s * 0.74, y - 0.05, LONG / 2 + 0.09], [s * 0.73, y - 0.26, LONG / 2 + 0.1]], 0.02, ROPE, { sides: 4, seed, cap: ROPE });
  }
  // Frames of two crossed poles, and the ridge laid in their forks.
  for (const d of [-1, 1]) {
    const z = d * (LONG / 2 + 0.1);
    for (const s of [-1, 1]) {
      const o = s * d * 0.05;
      S.tube([[s * (HALF + 0.04), 0, z + o], [0, HIGH + 0.02, z + o], [-s * 0.3, HIGH + 0.45, z + o]], (t) => 0.062 - t * 0.012, (t, up, k, j) => shade(POLE, 0.9 + (j % 3) * 0.12), { sides: 6, seed: seed + d + s, cap: 0xa8784a });
    }
    for (let k = -1; k <= 1; k++) S.tube([[-0.09, HIGH - 0.03 + k * 0.035, z - 0.1], [0, HIGH + 0.05 + k * 0.035, z + 0.12 * d], [0.09, HIGH - 0.03 + k * 0.035, z - 0.1]], 0.02, ROPE, { sides: 4, seed: k + 2 });
    // A strip of the tent's own colours let fly from the crossing.
    for (let k = 0; k < 3; k++) S.flat([[0.02 + k * 0.17, HIGH + 0.3 - k * 0.05, z], [0.19 + k * 0.17, HIGH + 0.25 - k * 0.05 + (k % 2) * 0.04, z + 0.05], [0.19 + k * 0.17, HIGH + 0.13 - k * 0.03, z + 0.05], [0.02 + k * 0.17, HIGH + 0.13 - k * 0.03, z]], [0, 0, d], k % 2 ? accent : main);
    for (let k = 0; k < 3; k++) S.flat([[0.02 + k * 0.17, HIGH + 0.3 - k * 0.05, z], [0.19 + k * 0.17, HIGH + 0.25 - k * 0.05 + (k % 2) * 0.04, z + 0.05], [0.19 + k * 0.17, HIGH + 0.13 - k * 0.03, z + 0.05], [0.02 + k * 0.17, HIGH + 0.13 - k * 0.03, z]], [0, 0, -d], shade(k % 2 ? accent : main, 0.8));
  }
  S.tube([[0, HIGH + 0.05, -LONG / 2 - 0.3], [0, HIGH + 0.02, 0], [0, HIGH + 0.05, LONG / 2 + 0.3]], 0.065, (t, up) => shade(POLE, up > 0 ? 1.12 : 0.85), { sides: 6, seed, cap: 0xa8784a });
  // Ropes from the hem to their pegs.
  for (const s of [-1, 1]) for (const u of [0.06, 1 / 3, 2 / 3, 0.94]) {
    const a = cloth(s, u, 0.72);
    const p = [s * (HALF + 0.42), 0.1, (u - 0.5) * LONG * 1.06];
    S.tube([a, lerp3(a, p, 0.5).map((v, i) => (i === 1 ? v - 0.03 : v)), p], 0.014, ROPE, { sides: 4, seed });
    S.lump(a, 0.035, shade(accent, 0.8), { n: 6, seed: 1, under: 1 });
    S.prism([p[0] - s * 0.05, -0.02, p[2]], [s * 0.4, 1, 0], 0.2, 0.032, POLE, { sides: 5, shoulder: 0.9, neck: 1.1, tip: 0xa8784a });
  }
  // Inside: a groundsheet, a woven rug running out of the door, a bedroll and a lamp.
  S.flat([[-HALF * 0.92, 0.02, -LONG / 2 + 0.1], [HALF * 0.92, 0.02, -LONG / 2 + 0.1], [HALF * 0.92, 0.02, LONG / 2 - 0.05], [-HALF * 0.92, 0.02, LONG / 2 - 0.05]], [0, 1, 0], 0x4a3a2c);
  for (let k = 0; k < 7; k++) S.flat([[-0.42, 0.034, 0.5 + k * 0.28], [0.42, 0.034, 0.5 + k * 0.28], [0.42, 0.034, 0.78 + k * 0.28], [-0.42, 0.034, 0.78 + k * 0.28]], [0, 1, 0], [mix(main, 0x8a3a2a, 0.5), accent, shade(main, 0.8)][k % 3]);
  for (let k = 0; k < 7; k++) S.flat([[-0.4 + k * 0.125, 0.034, 2.46], [-0.35 + k * 0.125, 0.034, 2.46], [-0.375 + k * 0.125, 0.02, 2.56]], [0, 1, 0], ROPE);
  S.slab(outline(-0.86, -0.3, [0.36, 1], 8, seed, 0.1), 0.02, 0.17, mix(accent, 0xb89a6a, 0.4), shade(accent, 0.6), { bevel: 0.04 });
  S.tube([[-1.18, 0.27, -1.1], [-0.54, 0.27, -1.1]], 0.12, (t, up, k, j) => shade(main, j % 2 ? 0.8 : 1), { sides: 8, seed, cap: shade(accent, 0.9) });
  S.tube([[0.62, 0.03, 0.2], [0.62, 0.09, 0.2]], 0.1, 0x3a3c43, { sides: 7, cap: 0x4a4d55 });
  L.tube([[0.62, 0.09, 0.2], [0.62, 0.27, 0.2]], (t) => 0.062 + Math.sin(t * 3) * 0.02, (t, up, k, j) => (j % 2 ? 0xffd27a : 0xffb347), { sides: 6, seed });
  S.tube([[0.62, 0.27, 0.2], [0.62, 0.34, 0.2]], (t) => 0.08 - t * 0.05, 0x3a3c43, { sides: 7, cap: 0x4a4d55 });
  if (snow) {
    const white = [0xf6faff, 0xeaf2fc, 0xdfeaf8, 0xfdfeff];
    for (const s of [-1, 1]) {
      const reach = (i) => 0.24 + hash3(i, seed, s + 3, 612) * 0.34;
      const N = 14;
      for (let i = 0; i < N; i++) {
        const [u0, u1] = [i / N, (i + 1) / N];
        const [r0, r1] = [reach(i), reach(i + 1)];
        const p = (u, v, up) => go(cloth(s, u, v), [s * 0.55 * up, 0.8 * up, 0], 1);
        const c = white[Math.floor(hash3(i, seed, s, 613) * 4)];
        S.flat([p(u0, 0, 0.1), p(u1, 0, 0.1), p(u1, r1 * 0.55, 0.1), p(u0, r0 * 0.55, 0.1)], [s * 0.5, 1, 0], c);
        S.flat([p(u0, r0 * 0.55, 0.1), p(u1, r1 * 0.55, 0.1), p(u1, r1, 0.075), p(u0, r0, 0.075)], [s, 1, 0], shade(c, 0.97));
        S.flat([p(u0, r0, 0.075), p(u1, r1, 0.075), p(u1, r1 + 0.035, 0), p(u0, r0 + 0.035, 0)], [s, -0.2, 0], 0xc8daf0);
      }
      for (let k = 0; k < 6; k++) S.mound(s * (HALF + 0.08), -1.7 + k * 0.68, [0.34, 0.44], 0.2, white, { seed: seed + k + s, rings: 2, sides: 7 });
    }
  }
  return partsOf(S, L);
}
