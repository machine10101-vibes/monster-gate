/**
 * Wilhelmina Weftwood's corner of Oakhollow: a floor loom with a cloth half made on it, a spinning wheel, a basket of
 * wool and a line of finished cloth hung out in the colours of six flocks. She stands in front of it, facing the well.
 */
import { SHEEP_LIST } from '../data/weaving.js';
import { Joiner, SKIN, mix, pieces, shade } from './joinery.js';

const TAU = Math.PI * 2;

/** Where she stands: the flat green between the market stalls and the pond. She and her loom face north, to the village. */
export const WEAVER_SPOT = { x: 60.5, z: 89 };
export const WEAVER_FACING = Math.PI;

const [OAK, PALE, YARN] = [0x7a4e2c, 0xb98a52, 0xf3ead2];
const [X, Z] = [[1, 0, 0], [0, 0, 1]];
/** A thread, or a flat strip, seen from both its sides: from a to b, `w` wide along `s`. */
function strip(K, a, b, s, w, color, n) {
  const m = (p, k) => [p[0] + (s[0] * w * k) / 2, p[1] + (s[1] * w * k) / 2, p[2] + (s[2] * w * k) / 2];
  for (const d of [1, -1]) K.face([m(a, -1), m(b, -1), m(b, 1), m(a, 1)], [n[0] * d, n[1] * d, n[2] * d], d > 0 ? color : shade(color, 0.82));
}

/** A floor loom: four posts, two beams, the warp stretched between them and rose cloth growing from the front beam. */
export function buildLoom(seed = 3) {
  const K = new Joiner(seed);
  const wood = { stuff: SKIN.WOOD };
  for (const s of [-1, 1]) {
    const x = s * 0.845;
    K.box(x - 0.09, 0, -0.75, x + 0.09, 0.12, 0.87, shade(OAK, 0.9), { ...wood, skip: 'n' });
    K.bar([x, 0.1, -0.595], [x, 2.0, -0.595], 0.17, 0.17, OAK, { up: Z, ...wood });
    K.bar([x, 0.1, 0.595], [x, 1.14, 0.595], 0.17, 0.17, OAK, { up: Z, ...wood });
    K.box(x - 0.07, 0.88, -0.52, x + 0.07, 1.04, 0.52, shade(OAK, 1.08), { ...wood, skip: 'ac' });
    // Braces under the rail.
    K.bar([x, 0.62, -0.52], [x, 0.89, -0.25], 0.07, 0.08, shade(OAK, 1.12), { up: X, ...wood, skip: 'nf' });
    K.bar([x, 0.62, 0.52], [x, 0.89, 0.25], 0.07, 0.08, shade(OAK, 1.12), { up: X, ...wood, skip: 'nf' });
    // A ratchet and its pawl on each roller's end.
    for (const [y, z] of [[1.655, -0.655], [1.0, 0.66]]) K.turn([s * 0.93, y, z], [s, 0, 0], [[0.1, 0], [0.1, 0.035, 0x4a4e56, SKIN.IRON], [0.03, 0.035, 0x5a5e66, SKIN.IRON], [0.03, 0.055, 0x4a4e56, SKIN.IRON], [0, 0.055, 0x4a4e56, SKIN.IRON]], { sides: 8, smooth: false });
  }
  K.box(-1.0, 1.82, -0.69, 1.0, 1.98, -0.5, shade(OAK, 1.12), wood);
  K.box(-0.76, 0.3, -0.63, 0.76, 0.4, -0.56, shade(OAK, 0.95), { ...wood, skip: 'fbd' });
  // The warp beam, wound with yarn, and the breast beam in front.
  K.rod([-0.9, 1.655, -0.655], [0.9, 1.655, -0.655], 0.07, PALE, { sides: 8, ...wood });
  K.turn([-0.7, 1.655, -0.655], 'x', [[0.07, 0], [0.094, 0.01, shade(YARN, 0.94), SKIN.ROPE], [0.094, 1.39, shade(YARN, 0.94), SKIN.ROPE], [0.07, 1.4, shade(YARN, 0.94), SKIN.ROPE]], { sides: 8, grain: 'round' });
  K.rod([-0.9, 1.0, 0.66], [0.9, 1.0, 0.66], 0.085, PALE, { sides: 8, ...wood });
  // The warp: every thread from the back beam down through the heddles to the edge of the cloth.
  K.next();
  K.of(SKIN.BARE);
  for (let i = 0; i < 22; i++) {
    const x = -0.67 + (i * 1.34) / 21;
    const up = i % 2 ? 0.035 : -0.035;
    const [a, b, c] = [[x, 1.735, -0.62], [x, 1.37 + up, -0.1], [x, 1.1, 0.33]];
    strip(K, a, b, X, 0.014, i % 2 ? YARN : 0xe6d9ba, [0, 1, 0.5]);
    strip(K, b, c, X, 0.014, i % 2 ? YARN : 0xe6d9ba, [0, 1, 0.5]);
  }
  // Two heddle frames, one lifted, hung from the top beam.
  for (const [z, lift] of [[-0.17, 0.1], [0.02, 0]]) {
    K.box(-0.75, 1.6 + lift, z - 0.022, 0.75, 1.68 + lift, z + 0.022, PALE, wood);
    K.box(-0.75, 1.1 + lift, z - 0.022, 0.75, 1.16 + lift, z + 0.022, PALE, wood);
    K.next();
    K.of(SKIN.ROPE);
    for (let i = 0; i < 14; i++) strip(K, [-0.67 + i * 0.103, 1.16 + lift, z], [-0.67 + i * 0.103, 1.6 + lift, z], X, 0.016, 0xd9cba6, Z);
    for (const x of [-0.5, 0.5]) strip(K, [x, 1.68 + lift, z], [x, 1.84, -0.52], X, 0.02, 0xc8ac7a, [0, 0.4, 1]);
  }
  // The beater on its two arms, its reed of split cane.
  for (const s of [-1, 1]) K.bar([s * 0.74, 0.92, 0.2], [s * 0.74, 1.52, 0.29], 0.045, 0.07, shade(OAK, 1.2), { up: Z, ...wood });
  K.box(-0.76, 1.04, 0.235, 0.76, 1.1, 0.305, PALE, wood);
  K.box(-0.76, 1.42, 0.25, 0.76, 1.5, 0.32, PALE, wood);
  K.next();
  K.of(SKIN.WOOD, [0, 1, 0]);
  for (let i = 0; i < 18; i++) strip(K, [-0.68 + i * 0.08, 1.1, 0.27], [-0.68 + i * 0.08, 1.42, 0.285], X, 0.02, 0xc9a878, Z);
  // The cloth: rose, cream and green, over the breast beam and down to its roller.
  const rose = 0xc4607e;
  const tones = [YARN, rose, rose, 0x7f9f5a, rose, YARN, rose, rose, 0x7f9f5a, rose, YARN, rose, 0x7f9f5a, rose];
  const path = [[1.102, 0.33], [1.1, 0.42], [1.098, 0.5], [1.096, 0.58], [1.092, 0.67], [1.06, 0.735], [1.0, 0.757], [0.92, 0.757], [0.84, 0.755], [0.78, 0.753], [0.7, 0.75], [0.62, 0.745], [0.56, 0.738], [0.48, 0.725], [0.42, 0.7]];
  K.cloth(2, path.length - 1, (i, j) => [(i - 1) * 0.688, path[j][0], path[j][1]], (i, j) => tones[j], { out: [0, 0.7, 0.7], thin: 0.012, along: 'u' });
  K.rod([-0.76, 0.38, 0.63], [0.76, 0.38, 0.63], 0.05, PALE, { sides: 7, ...wood });
  K.turn([-0.69, 0.38, 0.63], 'x', [[0.05, 0], [0.088, 0.004, shade(rose, 0.85), SKIN.CLOTH], [0.088, 0.46, rose, SKIN.CLOTH], [0.088, 0.92, rose, SKIN.CLOTH], [0.088, 1.376, rose, SKIN.CLOTH], [0.05, 1.38, shade(rose, 0.85), SKIN.CLOTH]], { sides: 9 });
  // Treadles under it, corded to the heddles, and a shuttle left on the cloth.
  for (const [x, y] of [[-0.25, 0.14], [0, 0.22], [0.25, 0.14]]) {
    K.bar([x, 0.08, -0.45], [x, y, 0.5], 0.11, 0.04, shade(PALE, 0.96), { up: [0, 1, 0], ...wood });
    K.next();
    K.of(SKIN.ROPE);
    strip(K, [x, (0.08 + y) / 2, -0.02], [x * 0.7, 1.1, -0.05], X, 0.014, 0xc8ac7a, Z);
  }
  K.in([0.22, 1.115, 0.45], 0.2, () => {
    K.next();
    K.of(SKIN.WOOD, X);
    const P = [[-0.16, 0.012, 0], [-0.08, 0, -0.03], [0.08, 0, -0.03], [0.16, 0.012, 0], [0.08, 0, 0.03], [-0.08, 0, 0.03]];
    K.face(P.map(([a, b, c]) => [a, b + 0.028, c]), [0, 1, 0], 0x8a4a24, { rims: Array(6).fill(1) });
    for (let k = 0; k < 6; k++) K.face([P[k], P[(k + 1) % 6], ...[P[(k + 1) % 6], P[k]].map(([a, b, c]) => [a, b + 0.028, c])], [P[k][0] + P[(k + 1) % 6][0], 0, P[k][2] + P[(k + 1) % 6][2]], 0x7a3e1e);
    K.of(SKIN.ROPE).face([[-0.06, 0.03, -0.014], [0.06, 0.03, -0.014], [0.06, 0.03, 0.014], [-0.06, 0.03, 0.014]], [0, 1, 0], rose);
  });
  K.of();
  return pieces(K);
}

/** A spinning wheel: a spoked wheel on a slanted bench, the flyer in front and a hank of fleece on the distaff. */
export function buildSpinningWheel(seed = 5) {
  const K = new Joiner(seed);
  const [cy, cz, r] = [0.94, -0.36, 0.585];
  const wood = { stuff: SKIN.WOOD };
  const oak = 0x8a5a32;
  const on = (a, l, x = 0) => [x, cy + Math.sin(a) * l, cz + Math.cos(a) * l];
  // The wheel: a grooved rim, turned spokes, a turned hub.
  K.turn([0, cy, cz], 'x', [[r * 0.86, -0.045], [r * 0.985, -0.045, 0x7a4a28, SKIN.WOOD], [r, -0.03, 0x8a5630, SKIN.WOOD], [r * 0.965, 0, 0x5a3820, SKIN.WOOD], [r, 0.03, 0x5a3820, SKIN.WOOD], [r * 0.985, 0.045, 0x8a5630, SKIN.WOOD], [r * 0.86, 0.045, 0x7a4a28, SKIN.WOOD], [r * 0.86, -0.045, 0x5f3a20, SKIN.WOOD]], { sides: 22, smooth: false });
  for (let k = 0; k < 10; k++) {
    const a = ((k + 0.2) / 10) * TAU;
    K.turn(on(a, 0.07), [0, Math.sin(a), Math.cos(a)], [[0.016, 0], [0.016, 0.1, PALE, SKIN.WOOD], [0.03, 0.17, shade(PALE, 1.08), SKIN.WOOD], [0.017, 0.25, PALE, SKIN.WOOD], [0.015, r * 0.88 - 0.07, PALE, SKIN.WOOD]], { sides: 5 });
  }
  K.turn([0, cy, cz], 'x', [[0, -0.12], [0.03, -0.12, 0x5a3820, SKIN.WOOD], [0.05, -0.08, oak, SKIN.WOOD], [0.095, -0.05, oak, SKIN.WOOD], [0.095, 0.05, shade(oak, 1.1), SKIN.WOOD], [0.05, 0.08, oak, SKIN.WOOD], [0.03, 0.12, oak, SKIN.WOOD], [0, 0.12, 0x5a3820, SKIN.WOOD]], { sides: 9 });
  // The bench it stands on, sloping up to the spinner, on three splayed legs.
  const bench = (z) => 0.43 + (z + 0.68) * 0.14;
  K.bar([0, bench(-0.68) - 0.035, -0.68], [0, bench(0.86) - 0.035, 0.86], 0.36, 0.07, shade(oak, 1.06), { up: [0, 1, 0], ...wood });
  const leg = (a, b) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = Math.hypot(...d);
    K.turn(a, d, [[0, 0], [0.03, 0.004, oak, SKIN.WOOD], [0.024, l * 0.2, oak, SKIN.WOOD], [0.04, l * 0.42, oak, SKIN.WOOD], [0.026, l * 0.6, oak, SKIN.WOOD], [0.036, l, oak, SKIN.WOOD]], { sides: 7 });
  };
  for (const s of [-1, 1]) leg([s * 0.19, 0, -0.72], [s * 0.12, bench(-0.55) - 0.05, -0.55]);
  leg([0, 0, 0.94], [0, bench(0.74) - 0.05, 0.74]);
  for (const s of [-1, 1]) K.turn([s * 0.145, bench(cz) - 0.02, cz], 'y', [[0.034, 0], [0.026, 0.1, oak, SKIN.WOOD], [0.04, 0.24, oak, SKIN.WOOD], [0.026, 0.38, oak, SKIN.WOOD], [0.036, 0.52, oak, SKIN.WOOD], [0, 0.56, shade(oak, 1.1), SKIN.WOOD]], { sides: 7 });
  // The treadle, and the rod that turns the crank.
  K.bar([0, 0.05, -0.3], [0, 0.11, 0.42], 0.24, 0.03, PALE, { up: [0, 1, 0], to: [0.8, 1], ...wood });
  K.rod([-0.17, 0.05, -0.3], [0.17, 0.05, -0.3], 0.02, oak, { sides: 6, ...wood });
  K.line([[0.07, 0.08, -0.05], [0.15, 0.5, -0.2], [0.13, cy - 0.08, cz + 0.03], [0.13, cy - 0.06, cz], [0.1, cy, cz]], 0.013, 0x4a4e56, { sides: 4, stuff: SKIN.IRON });
  // The maidens with the flyer between them, its bobbin wound with new thread.
  const [fy, fz] = [0.86, 0.5];
  for (const s of [-1, 1]) K.turn([s * 0.15, bench(fz) - 0.02, fz], 'y', [[0.026, 0], [0.02, 0.08, PALE, SKIN.WOOD], [0.032, 0.16, PALE, SKIN.WOOD], [0.02, 0.24, PALE, SKIN.WOOD], [0.03, 0.34, PALE, SKIN.WOOD], [0, 0.4, PALE, SKIN.WOOD]], { sides: 6 });
  K.turn([-0.15, fy, fz], 'x', [[0.012, 0], [0.012, 0.03, 0x4a4e56, SKIN.IRON], [0.06, 0.032, oak, SKIN.WOOD], [0.06, 0.055, oak, SKIN.WOOD], [0.045, 0.06, oak, SKIN.WOOD], [0.075, 0.11, 0xf1ead9, SKIN.ROPE], [0.075, 0.19, 0xf1ead9, SKIN.ROPE], [0.045, 0.24, 0xe4dbc4, SKIN.ROPE], [0.06, 0.245, oak, SKIN.WOOD], [0.06, 0.262, oak, SKIN.WOOD], [0.012, 0.265, oak, SKIN.WOOD], [0.012, 0.3, 0x4a4e56, SKIN.IRON]], { sides: 9, smooth: false });
  for (const s of [-1, 1]) K.line([[-0.09, fy, fz], [-0.08, fy + s * 0.085, fz + 0.02], [0.07, fy + s * 0.1, fz + 0.02]], 0.011, 0x6a4426, { sides: 4, stuff: SKIN.WOOD });
  // The drive band, round the wheel and the whorl.
  const d = Math.atan2(fy - cy, fz - cz);
  for (const s of [-1, 1]) K.line([on(d + s * 1.42, r * 0.975, 0), [-0.105, fy + s * 0.058, fz]], 0.007, 0xe6d9ba, { sides: 3, stuff: SKIN.ROPE, ends: false });
  // The distaff and its fleece, a ribbon round it, and the thread that runs down from it.
  K.rod([0, bench(0.78) - 0.02, 0.78], [0, 1.68, 0.78], [0.022, 0.014], oak, { sides: 6, ...wood });
  K.turn([0, 1.68, 0.78], 'y', [[0.014, 0], [0.028, 0.03, oak, SKIN.WOOD], [0, 0.075, oak, SKIN.WOOD]], { sides: 6 });
  K.turn([0, 1.17, 0.78], 'y', [[0.03, 0], [0.15, 0.06, 0xd6cbb2, SKIN.ROPE], [0.2, 0.17, 0xe8dfc8, SKIN.ROPE], [0.175, 0.29, 0xf1ead9, SKIN.ROPE], [0.1, 0.41, 0xf1ead9, SKIN.ROPE], [0.02, 0.47, 0xf8f2e4, SKIN.ROPE]], { sides: 10, squash: 0.92 });
  K.turn([0, 1.36, 0.78], 'y', [[0.17, 0], [0.202, 0.004, 0xa84a5c, SKIN.CLOTH], [0.194, 0.034, 0xa84a5c, SKIN.CLOTH], [0.16, 0.036, 0xa84a5c, SKIN.CLOTH]], { sides: 10, squash: 0.92 });
  K.line([[0.03, 1.2, 0.66], [0.06, 1.02, 0.6], [0.02, fy + 0.07, fz + 0.02]], 0.006, 0xf1ead9, { sides: 3, stuff: SKIN.ROPE, ends: false });
  K.of();
  return pieces(K);
}

/** A round basket heaped with balls of wool, one in each breed's colour. */
export function buildWoolBasket(seed = 7) {
  const K = new Joiner(seed);
  const n = 20;
  const weave = (k) => (j) => shade(0xb98a50, (j + k) % 2 ? 0.86 : 1.06);
  const R = (y) => 0.4 + y * 0.18;
  const rows = 6;
  K.turn([0, 0, 0], 'y', [[R(0) - 0.02, 0], ...Array.from({ length: rows }, (_, k) => [R(((k + 1) / rows) * 0.45), ((k + 1) / rows) * 0.45, weave(k), SKIN.ROPE])], { sides: n, smooth: false });
  // Its rim is a plait; two handles.
  K.turn([0, 0.44, 0], 'y', [[0.465, 0], [0.5, 0.015, (j) => shade(0x8a5a32, j % 2 ? 0.9 : 1.12), SKIN.ROPE], [0.485, 0.05, (j) => shade(0x8a5a32, j % 2 ? 1.12 : 0.9), SKIN.ROPE], [0.44, 0.045, 0x8a5a32, SKIN.ROPE], [0.43, 0.0, 0x6a4426, SKIN.ROPE]], { sides: n });
  K.turn([0, 0.4, 0], 'y', [[0.44, 0], [0, 0.02, 0x5a3a20, SKIN.DARK]], { sides: 12 });
  for (const s of [-1, 1]) K.line(Array.from({ length: 6 }, (_, k) => [Math.sin((k / 5 - 0.5) * 2.4) * 0.12, 0.44 + Math.sin((k / 5) * Math.PI) * 0.13, s * 0.475]), 0.018, 0x8a5a32, { sides: 5, stuff: SKIN.ROPE });
  /** A ball of yarn: wound one way, then wound across, with the last turns lying on top. */
  const ball = (c, r, s, k) => {
    const { wool, woolLo } = s.look;
    const t = [k * 1.3, k * 0.7 + 0.4];
    const ax = [Math.sin(t[0]) * Math.cos(t[1]), Math.sin(t[1]) + 0.35, Math.cos(t[0]) * Math.cos(t[1])];
    const l = Math.hypot(...ax);
    const f = ax.map((v) => v / l);
    const foot = f.map((v, i) => c[i] - v * r);
    const P = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 7) * Math.PI;
      return [i % 7 ? Math.sin(a) * r : 0, r - Math.cos(a) * r, i % 2 ? wool : shade(mix(wool, woolLo, 0.45), 1.02), SKIN.ROPE];
    });
    K.turn(foot, f, P, { sides: 10 });
    const u = Math.abs(f[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0];
    const d = u[0] * f[0] + u[1] * f[1];
    const g = [u[0] - f[0] * d, u[1] - f[1] * d, -f[2] * d];
    const gl = Math.hypot(...g);
    for (const off of [-0.32, 0, 0.3]) {
      const w = r * Math.sqrt(1 - off * off);
      const o = g.map((v, i) => c[i] + (v / gl) * r * off);
      K.turn(o, g, [[w - 0.004, -0.017], [w + 0.009, -0.006, shade(wool, 1.05), SKIN.ROPE], [w + 0.009, 0.006, shade(wool, 1.08), SKIN.ROPE], [w - 0.004, 0.017, shade(woolLo, 1.02), SKIN.ROPE]], { sides: 12, smooth: false });
    }
  };
  SHEEP_LIST.forEach((s, i) => {
    const a = (i / SHEEP_LIST.length) * TAU;
    ball(i ? [Math.cos(a) * 0.268, 0.54, Math.sin(a) * 0.268] : [0.0, 0.69, 0], 0.178, s, i + 1);
  });
  // Two needles stuck through the top one, and an end that has got away over the rim.
  for (const [a, b] of [[[-0.17, 0.62, -0.13], [0.2, 0.86, 0.12]], [[0.18, 0.63, -0.1], [-0.17, 0.85, 0.15]]]) {
    K.rod(a, b, [0.004, 0.009], 0xcfa468, { sides: 4, stuff: SKIN.WOOD });
    K.orb(b, 0.018, 0x8a4a24, { rows: 3, sides: 6, stuff: SKIN.WOOD });
  }
  K.line([[0.2, 0.6, 0.3], [0.27, 0.52, 0.42], [0.3, 0.42, 0.42], [0.27, 0.2, 0.41], [0.3, 0.02, 0.42], [0.18, 0.008, 0.49]], 0.009, SHEEP_LIST[1].look.wool, { sides: 4 });
  K.of();
  return pieces(K);
}

/** A line between two posts with six lengths of cloth on it. */
export function buildClothLine(seed = 9) {
  const [K, G] = [new Joiner(seed), new Joiner(seed)];
  G.foot = 1;
  G.vary = 0;
  const wood = 0x6b4325;
  for (const s of [-1, 1]) {
    K.bar([s * 2.03, 0, 0], [s * 2.03, 2.05, 0], 0.15, 0.15, wood, { up: Z, stuff: SKIN.WOOD });
    K.box(s * 2.03 - 0.15, 0, -0.15, s * 2.03 + 0.15, 0.11, 0.15, shade(wood, 0.88), { stuff: SKIN.WOOD, skip: 'n' });
    K.bar([s * 1.99, 1.5, 0], [s * 1.8, 1.9, 0], 0.05, 0.05, shade(wood, 1.12), { up: Z, stuff: SKIN.WOOD });
    K.bar([s * 2.05, 1.9, 0], [s * 1.74, 1.9, 0], 0.06, 0.06, shade(wood, 1.12), { up: Z, stuff: SKIN.WOOD });
    for (const y of [1.84, 1.885, 1.93]) K.turn([s * 2.03, y, 0], 'y', [[0.106, -0.022], [0.118, 0, 0xd9cba6, SKIN.ROPE], [0.106, 0.022, 0xd9cba6, SKIN.ROPE]], { sides: 4, spin: 0.125, smooth: false });
  }
  const sag = (x) => 1.9 - Math.cos((x / 1.97) * (Math.PI / 2)) * 0.15;
  K.line(Array.from({ length: 15 }, (_, k) => [-1.97 + k * 0.2814, sag(-1.97 + k * 0.2814), 0]), 0.012, 0xd9cba6, { sides: 5, ends: false });
  SHEEP_LIST.forEach((s, i) => {
    const L = s.look;
    const cx = (6 + i * 10 + 4 - 35) * 0.0625;
    const len = (15 + ((i * 5) % 7)) * 0.0625;
    const us = [-1, -0.86, -0.42, 0, 0.42, 0.86, 1];
    const vs = [0, 0.1, 0.24, 0.3, 0.45, 0.6, 0.76, 0.82, 0.93, 1];
    // Pinned at two corners, it dips between them and stirs lower down.
    const at = (u, v, d = 0) => [cx + u * 0.25 * (1 - v * 0.03), sag(cx + u * 0.25) + 0.012 - (1 - u * u) * 0.022 * (1 - v) - v * len, 0.012 + Math.sin(u * 3.6 + i * 1.1 + v * 1.9) * 0.05 * Math.min(1, v * 1.8) + d];
    K.cloth(6, 9, (a, b) => at(us[a], vs[b]), (a, b) => (a === 0 || a === 5 || b === 8 ? L.trim : b === 2 || b === 6 ? L.clothLo : L.cloth), { out: Z, thin: 0.012, back: 0.86 });
    for (const u of [-0.72, 0.72]) {
      const x = cx + u * 0.25;
      for (const z of [-0.022, 0.022]) K.box(x - 0.014, sag(x) - 0.06, z - 0.012, x + 0.014, sag(x) + 0.045, z + 0.012, PALE, { stuff: SKIN.WOOD, keep: true });
    }
    // The hems of the star-spun ones shine.
    if (s.glow) for (let k = 0; k < 5; k++) for (const d of [1, -1]) {
      const [u, v, w] = [-0.72 + k * 0.36, 0.965, 0.075];
      const off = d > 0 ? 0.006 : -0.019;
      G.next();
      G.face([at(u - w, v, off), at(u, v - 0.024, off), at(u + w, v, off), at(u, v + 0.024, off)], [0, 0, d], mix(L.trim, 0xffffff, 0.25));
    }
  });
  K.of();
  return pieces(K, G);
}

/** Set the corner up round WEAVER_SPOT. Returns the trainer's spot, for world.npcSpots. */
export function buildWeaverCorner(world) {
  const { x, z } = WEAVER_SPOT;
  const f = WEAVER_FACING;
  // From her: `ahead` toward the village, `side` to her left.
  const at = (ahead, side) => [x + Math.sin(f) * ahead + Math.cos(f) * side, z + Math.cos(f) * ahead - Math.sin(f) * side];
  const put = (parts, ahead, side, turn, r) => {
    const [px, pz] = at(ahead, side);
    world.putAt(parts, px, pz, f + turn, 1);
    world.circle(px, pz, r);
  };
  put(buildLoom(), -1.9, 0.9, 0, 1.0);
  put(buildSpinningWheel(), -0.4, -1.9, 0.35, 0.72);
  put(buildWoolBasket(), 0.35, 1.45, 0, 0.5);
  const [lx, lz] = at(-3.6, -0.6);
  world.putAt(buildClothLine(), lx, lz, f, 1);
  for (const s of [-2, 2]) world.circle(lx + Math.cos(f) * s, lz - Math.sin(f) * s, 0.3);
  world.occupy(...at(-1.4, 0), 4.2);
  return { otr_weaver: { x, z } };
}
