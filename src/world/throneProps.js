import { hash3, mix, shade } from '../engine/voxel.js';
import { SKIN, pieces } from './joinery.js';
import { cross, go, lerp3 } from './cutKit.js';
import { figure, flame, sword } from './furnish.js';
import { Wall } from './houseKit.js';
import { battlement, wallBanner } from './falenstineKit.js';
import { horn, lavaCrack, pinnacle, spike } from './castleParts.js';
import { glazing } from './drownedKit.js';
import { leaves, links } from './castleKit.js';
import { carve } from './carveKit.js';
import { egg, melt, rod } from './tideKit.js';
import { TAU, archRing, bed, course, dais, drawn, fluted, gateway, laid, offset, pointedPath, reveal, ringOf, shapeOf, trio } from './throneKit.js';

/**
 * The insides of the two keeps (throneHall.js): wall bays, columns, doorways and the thrones themselves, in the marble,
 * gilt and blue glass of Dawnspire (dawnspire.js) and the black ashlar, iron and fire of Hellspire (hellspire.js). A wall
 * bay faces +z with its face at z 0 and its stone behind it; everything else stands on its own middle.
 */

/** A wall bay is this many units wide (4 m); a unit is KS metres, which bays are measured in. */
export const BAY = 20;
const KS = 0.2;
const DEEP = 1.2;
const O = [0, 0, 0];
const UP = [0, 1, 0];
const Z = [0, 0, 1];
const [ST, MB, BR, IR, BO] = [SKIN.STONE, SKIN.MARBLE, SKIN.BRASS, SKIN.IRON, SKIN.BONE];
/** How far forward of the dais's back edge a throne stands (m), clear of the great wall behind it. */
const SEAT = 2.2;

/* ---------------------------------------------------- Dawnspire ---------------------------------------------------- */

const MARBLE = [0xeceae4, 0xe1ded6, 0xf4f2ed, 0xd8d4cb];
const JOINT = 0xa39d8f;
const TRIM = 0xf3efe6;
const GOLD = 0xe6b94a;
const GOLD_HI = 0xf4d27a;
const BLUE = [0x2f5fb8, 0x3a6ec8, 0x2a549f];
const LIGHT = 0xfff0b0;

/** The gold sun of the Holy Juggernaut, `r` to the rim of its disc: `at(a, b, d)` lays it down, `n` is the way it looks. */
function sun(K, G, at, n, r, { rays = 8, tones = [GOLD_HI, 0xb98a2c] } = {}) {
  K.next();
  K.of(BR, n);
  const P = (a, q, d) => at(Math.cos(a) * q, Math.sin(a) * q, d);
  for (let k = 0; k < rays * 2; k++) {
    // Long rays and short by turns, each a ridge with a lit side and a dark.
    const a = (k / (rays * 2)) * TAU;
    const [w, l] = k % 2 ? [0.085, r * 1.55] : [0.115, r * 2.1];
    const tip = P(a, l, 0.02);
    for (const s of [-1, 1]) K.face([P(a, r * 1.08, 0.045), P(a + s * w, r * 1.1, 0.012), tip], n, tones[(s > 0) === (Math.cos(a) > -0.2) ? 0 : 1], { rims: [0, 1, 0] });
  }
  const ring = ringOf(20, 1);
  for (let k = 0; k < 20; k++) {
    const [p, q] = [ring[k], ring[(k + 1) % 20]];
    const f = (a, b, d0, d1, c) => K.face([at(p[0] * a, p[1] * a, d0), at(q[0] * a, q[1] * a, d0), at(q[0] * b, q[1] * b, d1), at(p[0] * b, p[1] * b, d1)], n, c, { rims: [1, 0, 1, 0] });
    f(r, r * 0.9, 0.02, 0.07, GOLD);
    f(r * 0.9, r * 0.72, 0.07, 0.03, tones[1]);
  }
  K.of();
  const D = G ?? K.of(BR);
  D.next();
  for (let k = 0; k < 12; k++) D.face([at(0, 0, 0.1), ...[k, k + 1].map((i) => P((i / 12) * TAU, r * 0.72, 0.04))], n, k % 2 ? LIGHT : mix(LIGHT, 0xffffff, 0.4));
  D.of();
}

/** A gilt cross with splayed ends, `h` tall about (x, y) on a wall, and a line of light down its arms. */
function pattee(K, G, x, y, h, d = 0.12) {
  const w = h * 0.075;
  const c = [x, y + h * 0.14, 0];
  for (const [a, l] of [[[0, 1, 0], h * 0.36], [[0, -1, 0], h * 0.64], [[1, 0, 0], h * 0.33], [[-1, 0, 0], h * 0.33]]) {
    const s = [a[1], -a[0], 0];
    const P = (t, e, z) => go(go(go(c, a, t), s, e), Z, z);
    const e = l * 0.24;
    const O2 = [[w, w], [l - e, w], [l, w * 2.3]];
    K.next();
    K.of(BR, a);
    for (let k = 0; k < 2; k++) {
      const [[t0, w0], [t1, w1]] = [O2[k], O2[k + 1]];
      for (const q of [-1, 1]) {
        K.face([P(t0, 0, d * 1.35), P(t1, 0, d * 1.35), P(t1, q * w1, d), P(t0, q * w0, d)], go(Z, s, q * 0.5), q > 0 ? GOLD_HI : GOLD, { rims: [0, k, 1, 0] });
        K.face([P(t0, q * w0, d), P(t1, q * w1, d), P(t1, q * w1, 0), P(t0, q * w0, 0)], go(O, s, q), shade(GOLD, 0.78));
      }
    }
    K.face([P(l, w * 2.3, d), P(l, -w * 2.3, d), P(l, -w * 2.3, 0), P(l, w * 2.3, 0)], a, GOLD);
    G.face([P(w * 1.5, w * 0.28, d * 1.42), P(w * 1.5, -w * 0.28, d * 1.42), P(l * 0.8, -w * 0.12, d * 1.42), P(l * 0.8, w * 0.12, d * 1.42)], Z, 0xffe9a0);
  }
  K.of();
  K.turn(c, 'z', [[w * 1.9, 0], [w * 1.9, d, GOLD], [w * 1.5, d * 1.7, GOLD_HI], [w * 1.1, d * 1.5, GOLD]], { sides: 12, stuff: BR });
  G.turn(c, 'z', [[w * 1.1, d * 1.5], [w * 0.6, d * 2.1, 0xffe9a0], [0, d * 2.3, 0xffffff]], { sides: 8 });
}

/** The half of a fluted pilaster that stands at a bay's side `s`: the next bay brings the other half. */
function pilaster(K, s, w, y0, y1) {
  const x = (s * w) / 2;
  const half = (prof, a, b, stuff) => drawn(K, [x, a, 0], [0, b - a, 0], [s > 0 ? -1 : 1, 0, 0], Z, prof, stuff);
  const [m, t] = [MARBLE[2], shade(MARBLE[1], 0.8)];
  half([[0, 0.23], [0.05, 0.25, t], [0.075, 0.31, m], [0.155, 0.31, m], [0.18, 0.25, t], [0.23, 0.23, t], [0.28, 0.25, t], [0.305, 0.31, m], [0.38, 0.31, m], [0.38, 0, shade(m, 0.86)]], y0 + 0.42, y1 - 0.66, MB);
  const ring = (y, h, e, c, stuff = MB) => half([[0, e], [0.38 + e - 0.3, e, c], [0.38 + e - 0.3, 0, shade(c, 0.86)]], y, y + h, stuff);
  // Its foot in two rolls, its cap of gilt leaves under a square.
  ring(y0, 0.16, 0.44, TRIM);
  ring(y0 + 0.16, 0.12, 0.4, GOLD, BR);
  ring(y0 + 0.28, 0.14, 0.36, TRIM);
  ring(y1 - 0.66, 0.08, 0.36, GOLD, BR);
  ring(y1 - 0.58, 0.44, 0.27, MARBLE[1]);
  ring(y1 - 0.14, 0.14, 0.5, GOLD, BR);
  K.next();
  K.of(BR, UP);
  for (let k = 0; k < 3; k++) {
    // Each leaf is a blade in two halves whose tip curls out.
    const [c, wide, tall] = [[0.2, 0.17, 0.42], [0.4, 0.1, 0.3], [0, 0.1, 0.3]][k];
    const at = (e, y, d) => [x - s * Math.max(0, c + e), y1 - 0.6 + y, d];
    for (const q of [-1, 1]) {
      const A = [at(q * wide * 0.7, 0, 0.29), at(0, 0, 0.31), at(0, tall * 0.7, 0.38), at(q * wide, tall * 0.62, 0.35)];
      K.face(A, [-s * q * 0.4, 0, 1], q > 0 ? GOLD : shade(GOLD, 0.84));
      K.face([A[3], A[2], at(0, tall, 0.5)], [-s * q * 0.4, 0.1, 1], GOLD_HI);
    }
  }
  K.of();
}

const HOLY = { tones: MARBLE, row: 0.72, long: 1.35 };
/** What every bay of the castle has: footing, courses, a frieze of blue lozenges, the cornice and the crest on it. */
function holyWall(K, w, h, ways = [], back = null) {
  const [a, b] = [-w / 2, w / 2];
  K.stones([a, 0, 0.32], [w, 0, 0], [0, 0.56, 0], MARBLE.map((c) => shade(c, 0.93)), { row: 0.56, long: 1.33, out: 0.03, mortar: JOINT, seed: 3 });
  course(K, a, b, [[0.56, 0.32], [0.56, 0.42, TRIM], [0.62, 0.42, TRIM], [0.63, 0.38, GOLD, BR], [0.72, 0.38, GOLD, BR], [0.8, 0, TRIM]]);
  back?.();
  laid(K, a, b, 0.8, h - 1.8, MARBLE, { ...HOLY, seed: 7, ways });
  course(K, a, b, [[h - 1.8, 0], [h - 1.77, 0.12, GOLD, BR], [h - 1.65, 0.12, GOLD, BR], [h - 1.6, 0, TRIM], [h - 0.8, 0, MARBLE[0]], [h - 0.76, 0.12, GOLD, BR], [h - 0.66, 0.12, GOLD, BR], [h - 0.6, 0.2, TRIM], [h - 0.42, 0.42, TRIM], [h - 0.3, 0.54, MARBLE[2]], [h - 0.27, 0.6, GOLD, BR], [h - 0.1, 0.6, GOLD, BR], [h, 0.5, TRIM], [h, -DEEP, MARBLE[1]]]);
  const n = Math.round(w / 0.8);
  K.next();
  for (let k = 0; k < n; k++) {
    const x = a + ((k + 0.5) * w) / n;
    const loz = (r, z, c, stuff) => K.of(stuff).face([[x - r * 0.72, h - 1.2, z], [x, h - 1.2 - r, z], [x + r * 0.72, h - 1.2, z], [x, h - 1.2 + r, z]], Z, c, { rims: [1, 1, 1, 1] });
    loz(0.36, 0.012, GOLD, BR);
    loz(0.27, 0.02, BLUE[k % 3], MB);
    for (const s of [-1, 1]) K.of(BR).face([[x + s * 0.4 - 0.06, h - 1.2, 0.012], [x + s * 0.4, h - 1.28, 0.012], [x + s * 0.4 + 0.06, h - 1.2, 0.012], [x + s * 0.4, h - 1.12, 0.012]], Z, GOLD);
    // Brackets under the cornice.
    for (const s of [-0.2, 0.2]) K.of(MB).hexa([[x + s - 0.09, h - 0.62, 0.1], [x + s + 0.09, h - 0.62, 0.1], [x + s + 0.09, h - 0.62, 0.22], [x + s - 0.09, h - 0.62, 0.22], [x + s - 0.09, h - 0.36, 0.1], [x + s + 0.09, h - 0.36, 0.1], [x + s + 0.09, h - 0.36, 0.5], [x + s - 0.09, h - 0.36, 0.5]], TRIM, { skip: 'af' });
  }
  K.of();
  battlement(K, new Wall([a + 0.2, 0, 0.4], [1, 0, 0], w - 0.4), h, { w: 0.6, gap: 0.4, h: 0.8, thick: 1.4, color: MARBLE[0], cap: GOLD, out: 0.03 });
  if (w > 3) for (const s of [-1, 1]) pilaster(K, s, w, 0.8, h - 1.8);
}

/** A bay of a hall of the castle, `h` units high: 'window', 'cloth', 'niche', 'cross' or 'plain'. */
export function holyBay(variant, h, w = BAY) {
  const [K, G, W] = trio(variant.length * 5 + h);
  [h, w] = [h * KS, w * KS];
  const [a, b, top] = [-w / 2, w / 2, h - 1.8];
  const whole = () => bed(K, a, b, 0.8, top, JOINT);
  if (variant === 'window') {
    // Two lights under a roundel, in blue glass leaded with red and gold, behind mullions of gilt stone.
    const [hw, foot, rise] = [0.95, 1.9, 1.5];
    const spring = h - 4;
    const path = pointedPath(hw, spring, rise, { jamb: 4, n: 6, y0: foot });
    holyWall(K, w, h, [[0, path, 0.26]], () => {
      bed(K, a, b, 0.8, foot, JOINT);
      bed(K, a, b, foot, top, JOINT, path);
    });
    archRing(K, path, 0.13, -0.05, 0.14, GOLD, { stuff: BR, gap: 0.004 });
    archRing(K, offset(path, 0.13), 0.24, -0.02, 0.09, [TRIM, MARBLE[1], MARBLE[2]], { proud: 0.02 });
    const inner = reveal(K, path, 0.5, MARBLE[1], { splay: 0.08 });
    K.hexa([[-1.35, foot - 0.26, 0], [1.35, foot - 0.26, 0], [1.35, foot - 0.26, 0.3], [-1.35, foot - 0.26, 0.3], [-1.35, foot + 0.06, -0.5], [1.35, foot + 0.06, -0.5], [1.35, foot, 0.34], [-1.35, foot, 0.34]], TRIM, { skip: 'an' });
    K.box(-1.4, foot - 0.34, 0, 1.4, foot - 0.26, 0.3, GOLD, { stuff: BR, skip: 'a' });
    const low = spring - 0.35;
    // The head behind the tracery first.
    glazing(K, W, shapeOf(inner).filter(([, y]) => y > low - 0.2 || y < foot + 0.1), -0.5, { edge: 0, size: [0.24, 0.34], seed: 9, tones: ['deep', 'deep', 'blue'], gone: (x, y) => y < low + 0.1 });
    for (const s of [-1, 1]) {
      const p = pointedPath(0.4, low, 0.72, { jamb: 1, n: 4, y0: foot + 0.08 });
      const y = foot + 0.08 + (low - foot) * 0.6;
      glazing(K, W, shapeOf(p, s * 0.45), -0.47, { edge: 0.07, size: [0.27, 0.46], seed: 5 + s, tones: ['deep', 'blue', 'blue', 'pale'], tales: [['star', s * 0.45, y, 0.3]] });
      archRing(K, p, 0.05, -0.5, -0.4, GOLD, { stuff: BR, cx: s * 0.45, gap: 0 });
      for (let q = foot + 0.75; q < low; q += 0.8) if (Math.abs(q - y) > 0.4) K.bar([s * 0.05, q, -0.45], [s * 0.85, q, -0.45], 0.035, 0.05, GOLD, { stuff: BR, skip: 'nfa' });
    }
    const c = spring + 0.62;
    K.of(IR).face(ringOf(12, 0.3, 0, c).map(([x, y]) => [x, y, -0.48]), Z, 0x0e1626);
    W.of(SKIN.BARE);
    for (let k = 0; k < 8; k++) W.face([[0, c, -0.465], ...[k + 0.06, k + 0.5, k + 0.94].map((i, q) => [Math.cos((i / 8) * TAU) * (q === 1 ? 0.27 : 0.2), c + Math.sin((i / 8) * TAU) * (q === 1 ? 0.27 : 0.2), -0.465])], Z, k % 2 ? 0xffe6a8 : 0xffb63c);
    K.turn([0, c, -0.5], 'z', [[0.29, 0], [0.29, 0.12, GOLD], [0.37, 0.12, GOLD], [0.37, 0, GOLD]], { sides: 12, stuff: BR, smooth: false });
    K.bar([0, foot, -0.42], [0, low + 0.12, -0.42], 0.1, 0.18, TRIM, { up: Z, stuff: MB, skip: 'nf' });
  } else if (variant === 'cloth') {
    holyWall(K, w, h, [], whole);
    const y = h - 2.15;
    for (const s of [-1, 1]) {
      // The rod's brackets, and a light in each finial.
      K.line([[s * 1.12, y - 0.36, 0.03], [s * 1.12, y - 0.3, 0.26], [s * 1.12, y, 0.32]], 0.04, GOLD, { sides: 5, stuff: BR });
      K.turn([s * 1.36, y, 0.32], [s, 0, 0], [[0.04, 0], [0.09, 0.03, GOLD], [0.09, 0.07, GOLD], [0.05, 0.1, GOLD]], { sides: 8, stuff: BR });
      G.orb([s * 1.5, y, 0.32], 0.085, LIGHT, { rows: 4, sides: 7 });
    }
    wallBanner(K, new Wall([a, 0, 0], [1, 0, 0], w), b, y, 2.3, h - 3.9, {
      color: BLUE[1], trim: GOLD, d: 0.32, seed: 4, nu: 8, nv: h > 10 ? 9 : 7,
      badge: (J, z) => {
        const m = -(h - 3.9) * 0.42;
        sun(J, null, (p, q, d) => [p, m + q, z(p, -(m + q)) + d], Z, 0.42);
        // A band of lozenges at its head and its foot.
        for (const q of [-0.42, -(h - 3.9) * 0.76]) for (let k = -3; k <= 3; k++) J.of(SKIN.CLOTH).face([[k * 0.3 - 0.1, q, z(k * 0.3 - 0.1, -q) + 0.004], [k * 0.3, q - 0.13, z(k * 0.3, -q) + 0.004], [k * 0.3 + 0.1, q, z(k * 0.3 + 0.1, -q) + 0.004], [k * 0.3, q + 0.13, z(k * 0.3, -q) + 0.004]], Z, GOLD_HI);
        J.of();
      },
    });
  } else if (variant === 'niche') {
    // A knight of the order in marble, standing guard before a field of blue mosaic.
    const [hw, foot] = [1.02, 1.4];
    const spring = h - 4.3;
    const path = pointedPath(hw, spring, 1.5, { jamb: 4, n: 6, y0: foot });
    holyWall(K, w, h, [[0, path, 0.26]], () => {
      bed(K, a, b, 0.8, foot, JOINT);
      bed(K, a, b, foot, top, JOINT, path);
    });
    archRing(K, path, 0.12, -0.05, 0.13, GOLD, { stuff: BR, gap: 0.004 });
    archRing(K, offset(path, 0.12), 0.22, -0.02, 0.08, [TRIM, MARBLE[1], MARBLE[2]], { proud: 0.02 });
    const inner = reveal(K, path, 0.85, MARBLE[1], { splay: 0.04, sill: MARBLE[0] });
    const wall = shapeOf(inner);
    K.next();
    K.of(MB).face(wall.map(([x, y]) => [x, y, -0.85]), Z, BLUE[2]);
    for (let j = 0; j < 14; j++) for (let i = -2; i <= 2; i++) {
      const [x, y] = [(i + (j % 2) / 2) * 0.44, foot + 0.3 + j * 0.33];
      if (Math.abs(x) + 0.12 > hw * (y > spring ? 1 - ((y - spring) / 1.5) ** 1.4 : 1) || y > spring + 1.3) continue;
      const r = j % 2 ? 0.055 : 0.085;
      K.of(BR).face([[x - r, y, -0.84], [x, y - r * 1.5, -0.84], [x + r, y, -0.84], [x, y + r * 1.5, -0.84]], Z, GOLD);
    }
    K.of();
    K.turn([0, 0.8, 0.02], 'y', [[0.2, 0], [0.42, 0.14, TRIM], [0.36, 0.24, TRIM], [0.8, 0.52, MARBLE[2]], [0.86, 0.55, GOLD, BR], [0.86, 0.64, GOLD, BR], [0.8, 0.68, TRIM], [0, 0.68, MARBLE[0]]], { sides: 12, from: 0, to: 0.5, stuff: MB });
    knight(K, G, [0, foot + 0.08, -0.38], Math.min(3.5, spring + 0.5 - foot));
  } else if (variant === 'cross') {
    holyWall(K, w, h, [], whole);
    const [hw, y0, y1] = [1.2, 1.9, h - 2.5];
    const path = (e) => [[-hw + e, y0 + e], [hw - e, y0 + e], [hw - e, y1 - e], [-hw + e, y1 - e]];
    K.next();
    K.of(MB).face(path(0.14).map(([x, y]) => [x, y, 0.056]), Z, BLUE[2]);
    for (let k = 0; k < 4; k++) {
      const [p, q, r, s] = [path(0)[k], path(0)[(k + 1) % 4], path(0.14)[(k + 1) % 4], path(0.14)[k]];
      const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - (y0 + y1) / 2, 0];
      K.of(BR);
      K.face([[...p, 0.05], [...q, 0.05], [...r, 0.13], [...s, 0.13]], go(Z, mid, 0.2), k > 1 ? GOLD_HI : GOLD, { rims: [1, 1, 1, 1] });
      K.face([[...s, 0.13], [...r, 0.13], [...r, 0.05], [...s, 0.05]], go(O, mid, -1), shade(GOLD, 0.7));
      // A boss at each corner.
      K.turn([p[0] + (p[0] < 0 ? 0.07 : -0.07), p[1] + (p[1] < 3 ? 0.07 : -0.07), 0.08], 'z', [[0.16, 0], [0.14, 0.07, GOLD], [0.06, 0.12, GOLD_HI], [0, 0.12, GOLD_HI]], { sides: 8, stuff: BR });
    }
    // Its light goes out from behind it in gilt rays.
    const m = (y0 + y1) / 2;
    const c = m + (y1 - y0) * 0.115;
    K.next();
    for (let k = 0; k < 24; k++) {
      const an = ((k + 0.5) / 24) * TAU;
      const l = Math.min(1.0 / Math.max(0.01, Math.abs(Math.cos(an))), (k % 2 ? 0.75 : 1.15));
      K.of(BR).face([[Math.cos(an - 0.05) * 0.4, c + Math.sin(an - 0.05) * 0.4, 0.066], [Math.cos(an + 0.05) * 0.4, c + Math.sin(an + 0.05) * 0.4, 0.066], [Math.cos(an) * l, c + Math.sin(an) * l, 0.066]], Z, k % 2 ? shade(GOLD, 0.8) : GOLD);
    }
    K.of();
    pattee(K, G, 0, m, (y1 - y0) * 0.82, 0.13);
  } else {
    holyWall(K, w, h, [], whole);
    if (w > 3) for (const s of [-1, 1]) archRing(K, pointedPath(0.55, h - 3.6, 0.8, { jamb: 4, n: 4, y0: 1.2 }), 0.14, 0, 0.12, [TRIM, MARBLE[1]], { cx: s * 0.75 });
  }
  return pieces(K, G, W);
}

/** One of the order in marble, `h` tall, both hands on a gilt sword set point down. */
function knight(K, G, at, h) {
  K.in(at, 0, () => G.in(at, 0, () => {
    const u = h / 1.8;
    const S = (p) => p.map((v) => v * u);
    figure(K, { h, skin: MARBLE[0], cloth: MARBLE[2], stuff: MB, hands: [[-0.05, 1.0, 0.25], [0.05, 0.94, 0.26]], helm: MARBLE[1], belt: GOLD, cape: MARBLE[1], wide: 1.08 });
    K.turn(S([0, 0, 0.005]), 'y', [[0.19 * u, 0.98 * u], [0.225 * u, 1.12 * u, MARBLE[0]], [0.27 * u, 1.3 * u, MARBLE[2]], [0.23 * u, 1.42 * u, MARBLE[0]], [0.12 * u, 1.47 * u, GOLD, BR]], { sides: 10, stuff: MB, squash: 0.74 });
    for (const s of [-1, 1]) {
      K.turn(S([s * 0.29, 1.38, 0]), [s * 0.75, 0.65, 0], [[0.135 * u, -0.05 * u], [0.12 * u, 0.02 * u, MARBLE[2]], [0.05 * u, 0.07 * u, GOLD, BR], [0, 0.08 * u, GOLD, BR]], { sides: 8, stuff: MB });
      for (let k = 0; k < 2; k++) K.bar(S([s * 0.12, 1.66 + k * 0.03, 0]), S([s * (0.19 + k * 0.015), 1.8 + k * 0.05, -0.07 - k * 0.03]), 0.055 * u, 0.014 * u, GOLD, { up: [s, 0, 0], to: [0.3, 1], stuff: BR });
      G.box(...S([s * 0.04 - 0.02, 1.627, 0.112]), ...S([s * 0.04 + 0.02, 1.641, 0.124]), 0x8fd0ff);
    }
    const z = 0.29;
    K.orb(S([0, 1.12, z]), 0.036 * u, GOLD, { rows: 4, sides: 7, stuff: BR });
    K.rod(S([0, 0.84, z]), S([0, 1.1, z]), 0.021 * u, 0x3c5a8c, { sides: 6, stuff: SKIN.LEATHER });
    K.bar(S([-0.18, 0.83, z]), S([0.18, 0.83, z]), 0.036 * u, 0.045 * u, GOLD, { stuff: BR });
    for (const s of [-1, 1]) {
      K.next();
      K.of(IR, UP).face([S([0, 0.82, z + 0.018]), S([s * 0.045, 0.82, z]), S([s * 0.034, 0.12, z]), S([0, 0, z + 0.004])], [s * 0.35, 0, 1], shade(0xd2dae6, s > 0 ? 1.05 : 0.9));
      K.of();
    }
  }));
}

/** A column of the castle: a gilt-banded plinth, a fluted marble shaft and a capital of gold leaves. `h` in metres. */
export function buildHolyColumn(h = 9, r = 1.2, seed = 1) {
  const [K, G] = trio(seed + 20);
  const p = r + 0.3;
  const n = r > 1.7 ? 24 : 16;
  const sides = r > 1.7 ? 24 : 18;
  // The plinth, square, with a blue panel in each side; the foot in two rolls with a hollow between.
  K.box(-p, 0, -p, p, 0.6, p, MARBLE[1], { stuff: MB, keep: true, skip: 'n' });
  K.turn(O, 'y', [[(p + 0.06) * Math.SQRT2, 0.6], [(p + 0.06) * Math.SQRT2, 0.7, GOLD, BR], [(p - 0.04) * Math.SQRT2, 0.78, GOLD, BR], [0, 0.78, TRIM, MB]], { sides: 4, spin: 0.125, smooth: false });
  for (let k = 0; k < 4; k++) K.in(O, (k * Math.PI) / 2, () => {
    K.next();
    const f = (e, z, c, stuff) => K.of(stuff).face([[-p + e, e * 0.55, z], [p - e, e * 0.55, z], [p - e, 0.6 - e * 0.55, z], [-p + e, 0.6 - e * 0.55, z]], Z, c, { rims: [1, 1, 1, 1] });
    f(0.18, p + 0.012, GOLD, BR);
    f(0.28, p + 0.02, BLUE[1], MB);
    K.of();
  });
  K.turn(O, 'y', [[r + 0.18, 0.78], [r + 0.26, 0.86, TRIM], [r + 0.26, 0.98, TRIM], [r + 0.14, 1.06, TRIM], [r + 0.02, 1.14, GOLD, BR], [r + 0.04, 1.24, GOLD, BR], [r + 0.13, 1.3, MARBLE[0]], [r + 0.13, 1.4, MARBLE[0]], [r, 1.48, TRIM], [r - 0.14, 1.52, TRIM]], { sides, stuff: MB });
  const [y0, y1] = [1.5, h - 1.75];
  fluted(K, r - 0.12, y0, y1, n, MARBLE[0], MB);
  // A blue cloth wound three times about the shaft at the height of a hunter's eye, held between gold rings.
  const b = h * 0.42;
  const R = r - 0.1;
  for (const [y, t] of [[b - 0.02, 0.16], [b + 1.4, 0.16]]) K.turn([0, y, 0], 'y', [[R - 0.1, 0], [R + 0.1, 0.02, GOLD], [R + 0.13, t / 2, GOLD_HI], [R + 0.1, t - 0.02, GOLD], [R - 0.1, t, GOLD]], { sides, stuff: BR });
  for (let q = 0; q < 3; q++) {
    const lap = (i, y) => {
      const a = (i / sides) * TAU;
      const e = R + 0.05 + Math.sin((i % sides) * 2.3) * 0.012 + (y ? 0 : 0.055);
      return [Math.cos(a) * e, b + 0.12 + q * 0.42 + y * 0.5 + (y && q === 2 ? 0 : Math.sin(a + q * 1.9) * 0.07), Math.sin(a) * e];
    };
    K.next();
    K.of(SKIN.CLOTH);
    for (let i = 0; i < sides; i++) {
      const a = ((i + 0.5) / sides) * TAU;
      K.face([lap(i, 0), lap(i + 1, 0), lap(i + 1, 1), lap(i, 1)], [Math.cos(a), 0, Math.sin(a)], BLUE[1], { rims: [1, 0, 0, 0], tones: [1.06, 1.06, 0.72, 0.72] });
    }
    K.of();
  }
  K.turn(O, 'y', [[R * 0.88, y1], [R * 0.9 + 0.1, y1 + 0.04, GOLD, BR], [R * 0.9 + 0.1, y1 + 0.12, GOLD, BR], [R * 0.92, y1 + 0.16, GOLD, BR], [R * 0.92, y1 + 0.95, MARBLE[1]], [r + 0.12, h - 0.42, MARBLE[0]], [r + 0.2, h - 0.34, GOLD, BR]], { sides, stuff: MB });
  const m = r > 1.7 ? 12 : 8;
  leaves(K, [0, y1 + 0.16, 0], m, R * 0.94, 0.8, 0.34, GOLD, { stuff: BR });
  leaves(K, [0, y1 + 0.42, 0], m, R * 0.95, 0.98, 0.5, GOLD_HI, { spin: 0.5, stuff: BR });
  // Scrolls at its four corners, under a square slab with hollowed sides.
  const c = r + 0.38;
  for (let k = 0; k < 4; k++) {
    const a = ((k + 0.5) / 4) * TAU;
    const [d, s] = [[Math.cos(a), 0, Math.sin(a)], [-Math.sin(a), 0, Math.cos(a)]];
    const e = go([0, h - 0.62, 0], d, c * 1.2);
    K.line([go([0, y1 + 0.5, 0], d, R), go(go([0, h - 0.7, 0], d, c * 0.95), s, 0), go(e, UP, 0.16)], (t) => 0.05 + t * 0.04, GOLD, { sides: 5, stuff: BR });
    K.turn(go(e, s, -0.12), s, [[0, 0], [0.17, 0, GOLD_HI], [0.17, 0.24, GOLD], [0, 0.24, GOLD_HI]], { sides: 9, stuff: BR, smooth: false });
  }
  K.next();
  const slab = (e, y) => Array.from({ length: 16 }, (_, k) => {
    const [side, t] = [Math.floor(k / 4), (k % 4) / 4];
    const q = (side + 0.5) * (Math.PI / 2) + 0;
    const [p0, p1] = [[Math.cos(q), Math.sin(q)], [Math.cos(q + Math.PI / 2), Math.sin(q + Math.PI / 2)]];
    const l = [0, 1].map((i) => (p0[i] + (p1[i] - p0[i]) * t) * (c + e) * Math.SQRT2);
    const dip = 1 - Math.sin(t * Math.PI) * 0.1;
    return [l[0] * dip, y, l[1] * dip];
  });
  const [s0, s1] = [slab(-0.06, h - 0.36), slab(0.02, h - 0.16)];
  for (let k = 0; k < 16; k++) {
    const i = (k + 1) % 16;
    K.of(BR).face([s0[k], s0[i], s1[i], s1[k]], go(s0[k], s0[i], 1), GOLD, { rims: [1, 0, 1, 0] });
  }
  K.of(BR).face(s1, UP, GOLD_HI);
  K.of();
  K.box(-p, h - 0.16, -p, p, h + 0.3, p, MARBLE[0], { stuff: MB, skip: 'n' });
  K.box(-p - 0.1, h + 0.3, -p - 0.1, p + 0.1, h + 0.4, p + 0.1, GOLD, { stuff: BR });
  return pieces(K, G);
}

const HOLY_ORDERS = [[0.3, 0.36, [TRIM, MARBLE[1]]], [0.16, 0.26, GOLD, BR], [0.42, 0.16, [MARBLE[2], MARBLE[0], MARBLE[1]]], [0.14, 0.24, GOLD, BR], [0.26, 0.1, [TRIM, MARBLE[1]]]];
const holyDoor = (span, h) => gateway({
  span, h, seed: 60, tones: MARBLE, mortar: JOINT, orders: HOLY_ORDERS, floor: MARBLE.map((c) => shade(c, 0.86)),
  more: {
    face(K, G, [hw, spring], half, top) {
      // A gilt-headed shaft on each side of the way, the sun on the keystone, a cross over each pier.
      for (const s of [-1, 1]) {
        const x = s * (half - 0.28);
        K.turn([x, 0, 0.06], 'y', [[0.42, 0], [0.42, 0.5, TRIM], [0.36, 0.56, GOLD, BR], [0.36, 0.66, GOLD, BR], [0.22, 0.8, TRIM], [0.2, spring - 0.6, MARBLE[0]], [0.26, spring - 0.54, GOLD, BR], [0.24, spring - 0.46, GOLD, BR], [0.36, spring, GOLD, BR], [0.44, spring + 0.04, TRIM], [0.44, spring + 0.24, TRIM], [0.1, spring + 0.3, TRIM]], { sides: 10, stuff: MB, from: -0.02, to: 0.52 });
        pattee(K, G, s * (half - 0.95), top - 1.75, 1.7, 0.08);
      }
      sun(K, G, (a, b, d) => [a, top - 0.62 + b, 0.3 + d], Z, 0.46);
      K.turn([0, top - 0.62, 0], 'z', [[0.62, 0], [0.62, 0.3, TRIM], [0, 0.3, TRIM]], { sides: 16, stuff: MB, smooth: false });
      void hw;
    },
    crown(K, G, way, half, top, d) {
      const e = 0.18;
      for (const s of [-1, 1]) drawn(K, [s * half, top - 0.3, s * d], [-s * half * 2, 0, 0], UP, [0, 0, s], [[0, 0], [0.06, 0.14, GOLD, BR], [0.18, 0.14, GOLD, BR], [0.3, e + 0.12, TRIM], [0.44, e + 0.12, TRIM], [0.46, 0, TRIM]]);
      for (const s of [-1, 1]) {
        battlement(K, new Wall([s * -half, 0, s * d], [s, 0, 0], half * 2), top, { w: 0.66, gap: 0.4, h: 0.66, thick: 0.4, color: MARBLE[0], cap: GOLD, out: 0.03 });
        pinnacle(K, [s * (half - 1.2), top, 0], 2.6, 0.42, MARBLE, { trim: GOLD });
        G.orb([s * (half - 1.2), top + 2.72, 0], [0.13, 0.2, 0.13], LIGHT, { rows: 4, sides: 7 });
      }
    },
  },
});

/** A lion's head in gilt, looking along +z: `s` across. */
function lion(K, G, at, s) {
  K.in(at, { yaw: 0, size: s }, () => G.in(at, { yaw: 0, size: s }, () => {
    K.of(BR);
    // Two rings of locks for a mane, then brow, muzzle, ears and jaw.
    for (const [n, r, l, z, sp] of [[12, 0.42, 0.34, -0.1, 0], [10, 0.34, 0.26, 0.08, 0.5]]) for (let k = 0; k < n; k++) {
      const a = ((k + sp) / n) * TAU;
      const p = [Math.cos(a) * r, Math.sin(a) * r, z];
      K.turn(p, [Math.cos(a) * 0.85, Math.sin(a) * 0.85 - 0.2, -0.32], [[0.1, -0.1], [0.13, 0.06, shade(GOLD, 0.8)], [0, l, GOLD]], { sides: 4, stuff: BR });
    }
    K.orb([0, 0.06, 0.12], [0.38, 0.4, 0.34], GOLD, { rows: 5, sides: 9 });
    K.orb([0, -0.08, 0.42], [0.21, 0.17, 0.22], GOLD_HI, { rows: 5, sides: 8 });
    K.orb([0, -0.26, 0.36], [0.15, 0.09, 0.18], GOLD, { rows: 4, sides: 7 });
    K.box(-0.075, 0.0, 0.56, 0.075, 0.07, 0.65, 0x7a5a1c);
    K.bar([0, 0.28, 0.4], [0, 0.04, 0.6], 0.14, 0.1, GOLD_HI, { up: Z, to: [0.8, 0.8] });
    for (const x of [-1, 1]) {
      K.bar([x * 0.06, 0.22, 0.42], [x * 0.3, 0.27, 0.32], 0.1, 0.1, shade(GOLD, 0.9), { up: Z });
      G.orb([x * 0.16, 0.13, 0.43], 0.05, 0xbfe4ff, { rows: 3, sides: 6 });
      K.turn([x * 0.27, 0.36, 0.1], [x * 0.5, 0.8, 0.1], [[0.12, 0], [0.09, 0.1, GOLD], [0, 0.18, GOLD]], { sides: 5 });
    }
    K.of();
  }));
}

/** A wing in marble and gilt, spread from (x, y, z) to side `s`: an arm and three rows of feathers, longest at its tip. */
function wing(K, [x, y, z], s, u) {
  const arm = (t) => [x + s * u * (t * 1.1 + Math.sin(t * 3) * 0.12), y + u * (Math.sin(t * 2.2) * 1.5), z - t * 0.12];
  K.line([0, 0.25, 0.5, 0.75, 1].map(arm), (t) => 0.15 - t * 0.08, MARBLE[2], { sides: 6, stuff: MB });
  for (const [n, l0, l1, w, e, c] of [[10, 1.1, 3.3, 0.3, 0, MARBLE[2]], [9, 0.7, 1.7, 0.28, 0.07, MARBLE[0]], [8, 0.35, 0.8, 0.26, 0.14, GOLD]]) for (let k = 0; k < n; k++) {
    const t = 0.05 + (k / (n - 1)) * 0.95;
    const p = go(arm(t), Z, e);
    const a = 0.1 + t * 1.15;
    const d = [s * Math.sin(a), 0.15 - Math.cos(a) * 1.0 + t * t * 0.9, 0];
    const l = (l0 + (l1 - l0) * Math.sin(t * 1.7)) * u * 0.62;
    const m = go(p, d, l * 0.74);
    const stuff = c === GOLD ? BR : MB;
    K.bar(p, m, w * 0.72, 0.05, shade(c, 0.94 + (k % 3) * 0.04), { up: Z, to: [1.3, 1], stuff, skip: 'n' });
    K.bar(m, go(p, d, l), w * 0.94, 0.05, c === GOLD ? GOLD_HI : shade(c, 0.97), { up: Z, to: [0.2, 0.7], stuff, skip: 'n' });
  }
}

/** A square pier, its corners struck off, from y0 to y1 with gilt bands at `bands`. */
function pier(K, x, z, half, y0, y1, bands, { stone, band, stuff, metal }) {
  const q = half * Math.SQRT2;
  const prof = [[q, y0]];
  for (const y of bands) prof.push([q, y, stone, stuff], [q * 1.12, y + 0.03, band, metal], [q * 1.12, y + 0.17, band, metal], [q, y + 0.2, band, metal]);
  prof.push([q, y1, stone, stuff]);
  K.turn([x, 0, z], 'y', prof, { sides: 4, spin: 0.125, smooth: false });
}

/** A square post of mouldings `[half its width, y, colour, stuff]` where two walls meet at an outer corner. */
const cornerPost = (K, prof, stuff) => K.turn(O, 'y', prof.map(([e, ...rest]) => [e * Math.SQRT2, ...rest]), { sides: 4, spin: 0.125, smooth: false, stuff });
const holyCorner = (h) => {
  const [K, G] = trio(41);
  h *= KS;
  cornerPost(K, [[0.44, 0], [0.44, 0.56, MARBLE[1]], [0.5, 0.58, TRIM], [0.46, 0.64, GOLD, BR], [0.46, 0.74, GOLD, BR], [0.34, 0.8, TRIM], [0.34, 1.02, TRIM], [0.27, 1.08, GOLD, BR], [0.27, h - 2.5, MARBLE[0]], [0.36, h - 2.46, GOLD, BR], [0.36, h - 2.36, GOLD, BR], [0.27, h - 2.34, GOLD, BR], [0.4, h - 1.95, MARBLE[1]], [0.46, h - 1.93, GOLD, BR], [0.46, h - 1.8, GOLD, BR], [0.24, h - 1.76, GOLD, BR], [0.24, h - 0.8, MARBLE[0]], [0.32, h - 0.76, GOLD, BR], [0.32, h - 0.66, GOLD, BR], [0.58, h - 0.42, TRIM], [0.66, h - 0.28, MARBLE[2]], [0.66, h - 0.08, GOLD, BR], [0.56, h, TRIM], [0.44, h + 0.8, MARBLE[0]], [0, h + 1.05, GOLD, BR]], MB);
  return pieces(K, G);
};
const hellCorner = (h) => {
  const [K, G] = trio(141);
  h *= KS;
  const prof = [[0.44, 0], [0.44, 0.74, BLACK[0]], [0.5, 0.76, IRON, IR], [0.5, 0.96, IRON, IR], [0.34, 1.02, IRON_HI, IR]];
  const [y0, n] = [1.02, Math.round((h - 3.02) / 2.4)];
  for (let k = 0; k < n; k++) {
    const y = y0 + ((h - 3.02) * (k + 1)) / n;
    prof.push([0.34, y - 0.32, OBSIDIAN[k % 4]], [0.42, y - 0.3, IRON, IR], [0.42, y - 0.02, IRON, IR], [0.34, y, IRON_HI, IR]);
  }
  prof.push([0.3, h - 0.82, BLACK[1]], [0.6, h - 0.8, IRON, IR], [0.64, h - 0.62, IRON, IR], [0.56, h - 0.6, IRON_HI, IR], [0.68, h - 0.12, OBSIDIAN[0]], [0.58, h, OBSIDIAN[2]], [0.44, h + 0.02, SLAB], [0.44, h + 0.42, BLACK[2]], [0, h + 0.42, SLAB]);
  cornerPost(K, prof, ST);
  spike(K, [0, h + 0.42, 0], 1.98, 0.2, { iron: IRON, sides: 5 });
  return pieces(K, G);
};

/** The Dawn Throne on its steps: a high seat of white marble and gold, blue-cushioned, between spread wings. */
export function holyThrone(w, d) {
  const [K, G] = trio(80);
  dais(K, w, d, MARBLE, { c: GOLD, stuff: BR, floor: MB }, BLUE.slice(0, 2), GOLD, 81);
  K.in([0, 2.4, SEAT], 0, () => G.in([0, 2.4, SEAT], 0, () => {
    // The footing and the seat's front of gilt-framed panels.
    K.box(-2.12, 0, 0.02, 2.12, 0.62, 4.25, MARBLE[1], { stuff: MB, skip: 'n', keep: true });
    drawn(K, [-2.12, 0.62, 4.25], [4.24, 0, 0], UP, Z, [[0, 0], [0.02, 0.07, GOLD], [0.11, 0.07, GOLD], [0.13, -0.2, GOLD_HI]], BR);
    for (const s of [-1, 1]) drawn(K, s > 0 ? [2.12, 0.62, 4.25] : [-2.12, 0.62, 0.02], [0, 0, -s * 4.23], UP, [s, 0, 0], [[0, 0], [0.02, 0.07, GOLD], [0.11, 0.07, GOLD], [0.13, -0.2, GOLD_HI]], BR);
    for (let k = -2; k <= 2; k++) archRing(K, pointedPath(0.26, 0.26, 0.22, { jamb: 1, n: 3, y0: 0.08 }), 0.05, 4.25, 4.3, GOLD, { cx: k * 0.8, stuff: BR, gap: 0 });
    K.box(-1.55, 0.7, 0.4, 1.55, 2.42, 3.4, MARBLE[0], { stuff: MB, skip: 'n' });
    for (let k = -1; k <= 1; k++) {
      const x = k * 0.98;
      K.next();
      K.of(MB).face([[x - 0.36, 1.0, 3.415], [x + 0.36, 1.0, 3.415], [x + 0.36, 2.16, 3.415], [x - 0.36, 2.16, 3.415]], Z, BLUE[2]);
      for (const [a, b] of [[[-0.4, 0.96], [0.4, 0.96]], [[-0.4, 2.2], [0.4, 2.2]], [[-0.4, 0.92], [-0.4, 2.24]], [[0.4, 0.92], [0.4, 2.24]]]) K.bar([x + a[0], a[1], 3.43], [x + b[0], b[1], 3.43], 0.08, 0.08, GOLD, { stuff: BR, skip: 'nf' });
      sun(K, null, (a, b, e) => [x + a, 1.58 + b, 3.42 + e], Z, 0.15, { rays: 6 });
    }
    // Its cushion, swelling between its cords, and a tassel at each corner.
    K.of(SKIN.CLOTH);
    K.cloth(8, 7, (i, j) => {
      const [a, b] = [i / 4 - 1, j / 3.5 - 1];
      const e = Math.max(0, (1 - a ** 4) * (1 - b ** 4)) ** 0.5;
      return [a * 1.42, 2.44 + e * 0.42 - (i % 4 === 2 && j % 4 === 2 ? 0.05 : 0), 2.02 + b * 1.42];
    }, (i, j) => BLUE[(i + j) % 2], { out: UP, thin: 0 });
    K.line([[-1.42, 2.46, 3.46], [1.42, 2.46, 3.46]], 0.05, GOLD, { sides: 5, stuff: SKIN.ROPE });
    for (const s of [-1, 1]) {
      K.line([[s * 1.44, 2.46, 0.6], [s * 1.44, 2.46, 3.46], [s * 1.44, 2.2, 3.52]], 0.045, GOLD, { sides: 4, stuff: SKIN.ROPE });
      // The arms end in lions' heads on lions' feet.
      K.box(s * 1.55, 0.7, 0.75, s * 2.12, 3.5, 3.4, MARBLE[0], { stuff: MB, skip: 'n' });
      K.box(s * 1.5, 3.5, 0.7, s * 2.17, 3.62, 3.46, GOLD, { stuff: BR });
      K.turn([s * 1.835, 3.62, 0.9], 'z', [[0.3, 0], [0.33, 0.1, GOLD], [0.29, 0.2, BLUE[0], SKIN.CLOTH], [0.31, 1.2, BLUE[1], SKIN.CLOTH], [0.29, 2.2, BLUE[0], SKIN.CLOTH], [0.33, 2.3, GOLD], [0.33, 2.44, GOLD]], { sides: 7, from: 0, to: 0.5, stuff: BR });
      lion(K, G, [s * 1.835, 3.42, 3.52], 0.86);
      K.turn([s * 1.835, 0.7, 3.42], 'y', [[0.36, 0], [0.34, 0.16, GOLD], [0.18, 0.34, GOLD], [0.15, 1.2, TRIM, MB], [0.17, 2.0, TRIM, MB], [0.3, 2.3, GOLD]], { sides: 8, stuff: BR });
      for (let k = -1; k <= 1; k++) K.orb([s * 1.835 + k * 0.17, 0.78, 3.76], [0.09, 0.1, 0.15], GOLD_HI, { rows: 3, sides: 6, stuff: BR });
      // The posts of the back, and a light on each.
      pier(K, s * 1.92, 0.36, 0.3, 0.7, 8.6, [1.6, 3.4, 5.2, 7.0], { stone: MARBLE[2], band: GOLD, stuff: MB, metal: BR });
      pinnacle(K, [s * 1.92, 8.6, 0.36], 1.6, 0.3, MARBLE, { trim: GOLD });
      G.orb([s * 1.92, 10.3, 0.36], [0.12, 0.2, 0.12], LIGHT, { rows: 4, sides: 7 });
      wing(K, [s * 2.1, 4.5, 0.3], s, 1.95);
    }
    // The back: quilted blue cloth in a gilt frame that comes to a point, the sun on it.
    const path = pointedPath(1.5, 7.9, 2.2, { jamb: 5, n: 7, y0: 2.6 });
    archRing(K, path, 0.2, 0.05, 0.72, [TRIM, MARBLE[1]], { stuff: MB });
    archRing(K, offset(path, -0.12), 0.12, 0.5, 0.66, GOLD, { stuff: BR, gap: 0.003 });
    K.of(MB).face(shapeOf(path).map(([x, y]) => [x, y, 0.05]), [0, 0, -1], MARBLE[1]);
    const half = path.slice(0, 13);
    const wide = (y) => {
      for (let k = 1; k < half.length; k++) if (half[k][1] >= y) return half[k - 1][0] + ((half[k][0] - half[k - 1][0]) * (y - half[k - 1][1])) / (half[k][1] - half[k - 1][1]);
      return 0;
    };
    const quilt = (i, j) => {
      const y = 2.6 + (j / 16) * 7.45;
      return [(i / 5 - 1) * Math.max(0.04, wide(y) - 0.1), y, 0.4 + ((i + j) % 2 ? 0.1 : 0)];
    };
    K.cloth(10, 16, quilt, (i, j) => BLUE[(i + j) % 2], { out: Z, thin: 0 });
    for (let j = 1; j < 14; j++) for (let i = 1; i < 10; i++) if ((i + j) % 2 === 0) K.turn(quilt(i, j), 'z', [[0.05, 0], [0, 0.07, GOLD_HI]], { sides: 5, stuff: BR });
    K.turn([0, 7, 0.4], 'z', [[1.0, 0], [1.0, 0.12, TRIM, MB], [0.9, 0.2, GOLD], [0, 0.2, BLUE[2], MB]], { sides: 20, stuff: BR, smooth: false });
    sun(K, G, (a, b, e) => [a, 7 + b, 0.62 + e], Z, 0.42);
    // Over its point, a ring of light on a gilt stem.
    K.turn([0, 10.1, 0.38], 'y', [[0.3, 0], [0.2, 0.14, GOLD], [0.1, 0.3, GOLD]], { sides: 8, stuff: BR });
    K.turn([0, 10.36, 0.38], 'z', [[0.14, -0.05], [0.24, -0.05, GOLD], [0.24, 0.05, GOLD_HI], [0.14, 0.05, GOLD]], { sides: 12, stuff: BR, smooth: false });
    G.orb([0, 10.36, 0.38], 0.12, LIGHT, { rows: 4, sides: 8 });
  }));
  return pieces(K, G);
}

/** The rose window over the throne: a wheel of blue glass and gold tracery in a marble wall, `w` by `h` metres. */
export function roseWall(w, h) {
  const [K, G, W] = trio(90);
  const [a, b, cy, R] = [-w / 2, w / 2, h - 4.8, 3.6];
  const N = 48;
  const at = (k, r, z) => [Math.cos((k / N) * TAU) * r, cy + Math.sin((k / N) * TAU) * r, z];
  K.stones([a, 0, 0.32], [w, 0, 0], [0, 0.56, 0], MARBLE.map((c) => shade(c, 0.93)), { row: 0.56, long: 1.33, out: 0.03, mortar: JOINT, seed: 3 });
  course(K, a, b, [[0.56, 0.32], [0.56, 0.42, TRIM], [0.62, 0.42, TRIM], [0.63, 0.38, GOLD, BR], [0.72, 0.38, GOLD, BR], [0.8, 0, TRIM]]);
  // The wall, open where the wheel is.
  const low = cy - R - 0.9;
  bed(K, a, b, 0.8, low, JOINT);
  K.next();
  K.of(ST);
  const edge = (k) => {
    const [c, s] = [Math.cos((k / N) * TAU), Math.sin((k / N) * TAU)];
    const t = Math.min((w / 2) / Math.max(1e-6, Math.abs(c)), (s > 0 ? h - 0.8 - cy : cy - low) / Math.max(1e-6, Math.abs(s)));
    return [c * t, cy + s * t, 0];
  };
  for (let k = 0; k < N; k++) K.face([at(k, R, 0), at(k + 1, R, 0), edge(k + 1), edge(k)], Z, JOINT);
  laid(K, a, b, 0.8, low, MARBLE, { ...HOLY, seed: 9, ways: [-2, -1, 0, 1, 2].map((k) => [k * 2.05, pointedPath(0.62, low - 2.4, 1.05, { jamb: 4, n: 5, y0: 1.5 }), 0.16]) });
  const chord = (y) => Math.sqrt(Math.max(0, (R + 0.42) ** 2 - (y - cy) ** 2));
  const rows = Math.round((h - 0.8 - low) / 0.72);
  for (let r = 0; r < rows; r++) {
    const [y0, y1] = [low + ((h - 0.8 - low) * r) / rows, low + ((h - 0.8 - low) * (r + 1)) / rows];
    const c = chord(Math.abs((y0 + y1) / 2 - cy) < 0.4 ? cy : (y0 + y1) / 2);
    for (const [x0, x1] of c ? [[a, -c], [c, b]] : [[a, b]]) K.stones([x0, y0, 0], [x1 - x0, 0, 0], [0, y1 - y0, 0], MARBLE, { row: y1 - y0, long: 1.3, out: 0.035, seed: 40 + r });
  }
  // Five blind lights of blue mosaic behind the throne.
  for (let k = -2; k <= 2; k++) {
    const p = pointedPath(0.62, low - 2.4, 1.05, { jamb: 4, n: 5, y0: 1.5 });
    K.of(MB).face(shapeOf(p, k * 2.05).map(([x, y]) => [x, y, 0.01]), Z, BLUE[(k + 3) % 3]);
    archRing(K, p, 0.16, 0, 0.13, [TRIM, MARBLE[1]], { cx: k * 2.05 });
    for (let j = 0; j < 12; j++) {
      const [x, y] = [k * 2.05 + (j % 2 ? 0.22 : -0.22), 2 + j * 0.56];
      if (y < low - 2.3) K.of(BR).face([[x - 0.09, y, 0.02], [x, y - 0.15, 0.02], [x + 0.09, y, 0.02], [x, y + 0.15, 0.02]], Z, GOLD);
    }
    K.of();
  }
  course(K, a, b, [[low - 0.5, 0], [low - 0.46, 0.14, GOLD, BR], [low - 0.34, 0.14, GOLD, BR], [low - 0.28, 0.2, TRIM], [low - 0.16, 0.2, TRIM], [low - 0.1, 0, TRIM]]);
  course(K, a, b, [[h - 0.8, 0], [h - 0.76, 0.12, GOLD, BR], [h - 0.66, 0.12, GOLD, BR], [h - 0.6, 0.2, TRIM], [h - 0.42, 0.42, TRIM], [h - 0.3, 0.54, MARBLE[2]], [h - 0.27, 0.6, GOLD, BR], [h - 0.1, 0.6, GOLD, BR], [h, 0.5, TRIM], [h, -DEEP, MARBLE[1]]]);
  battlement(K, new Wall([a + 0.2, 0, 0.4], [1, 0, 0], w - 0.4), h, { w: 0.6, gap: 0.4, h: 0.8, thick: 1.4, color: MARBLE[0], cap: GOLD, out: 0.03 });
  // The rim: voussoirs outside, a gilt roll, and the splay back to the glass.
  for (let k = 0; k < N / 2; k++) {
    const g = 0.05;
    const q = [k * 2 + g, k * 2 + 2 - g];
    K.next();
    K.of(ST).hexa([at(q[0], R + 0.1, 0), at(q[1], R + 0.1, 0), at(q[1], R + 0.85, 0), at(q[0], R + 0.85, 0), at(q[0], R + 0.1, 0.26), at(q[1], R + 0.1, 0.26), at(q[1], R + 0.82, 0.2), at(q[0], R + 0.82, 0.2)], k % 2 ? TRIM : MARBLE[1], { skip: 'n' });
  }
  K.of();
  K.turn([0, cy, 0], 'z', [[R + 0.86, 0], [R + 0.98, 0.1, GOLD, BR], [R + 0.88, 0.2, GOLD, BR]], { sides: N });
  K.turn([0, cy, 0], 'z', [[R - 0.1, -0.5], [R, 0, MARBLE[1], MB]], { sides: N, inside: true });
  K.turn([0, cy, 0], 'z', [[R - 0.02, 0.02], [R, 0.3, GOLD_HI], [R + 0.14, 0.3, GOLD]], { sides: N, inside: true, stuff: BR });
  // The glass: a wheel of eight about its hub, sixteen petals round that, a roundel in the head of each.
  const zg = -0.46;
  K.of(IR).disc([0, cy, -0.5], 'z', R, 0x0e1626, { sides: N });
  K.of();
  W.of(SKIN.BARE);
  const P = (t, r) => [Math.cos(t * TAU) * r, cy + Math.sin(t * TAU) * r, zg];
  const quad = (t0, t1, r0, r1, c, g = 0.05) => W.face([P(t0 + g / r0 / TAU, r0 + g), P(t1 - g / r0 / TAU, r0 + g), P(t1 - g / r1 / TAU, r1 - g), P(t0 + g / r1 / TAU, r1 - g)], Z, c);
  const glass = [0x1c50d8, 0x3f86e8, 0x5aa0f4, 0x7fc0ff, 0xbfe4ff];
  for (let k = 0; k < 16; k++) {
    const [t0, t1, tm] = [k / 16, (k + 1) / 16, (k + 0.5) / 16];
    // Inner wheel: a petal to every two, split down its middle.
    const e = k % 2 ? [tm - 1 / 32, t1] : [t0, tm + 1 / 32];
    quad(e[0], e[1], 0.72, 1.3, k % 4 < 2 ? glass[4] : 0xffe6a8, 0.03);
    quad(e[0], e[1], 1.3, 1.9, glass[1 + ((k >> 1) % 2) * 2], 0.03);
    // Outer petals in three bands of deepening blue, red in the spandrels.
    quad(t0, tm, 1.98, 2.45, glass[3 - (k % 2)], 0.03);
    quad(tm, t1, 1.98, 2.45, glass[2 + (k % 2)], 0.03);
    for (const [r, t] of [[0.02, t0], [-0.02, t1]]) W.face([P(t + r / 6, 2.52), P(t + (r > 0 ? 1 : -1) * 0.02, 2.5), P(t + r / 6, 3.0)], Z, 0xf03a58);
    quad(t0, tm, 3.18, 3.56, glass[0], 0.03);
    quad(tm, t1, 3.18, 3.56, glass[1], 0.03);
    const c = P(tm, 2.84);
    for (let j = 0; j < 8; j++) W.face([[c[0], c[1], zg + 0.01], ...[j, j + 1].map((i) => [c[0] + Math.cos((i / 8) * TAU) * 0.3, c[1] + Math.sin((i / 8) * TAU) * 0.3, zg + 0.01])], Z, j % 2 ? 0xffe9a0 : 0xffb63c);
    K.turn([c[0], c[1], zg], 'z', [[0.31, 0], [0.31, 0.16, GOLD], [0.4, 0.16, GOLD_HI], [0.4, 0, GOLD]], { sides: 10, stuff: BR, smooth: false });
    K.bar(P(t0, 1.95).map((v, i) => (i === 2 ? v + 0.08 : v)), P(t0, R).map((v, i) => (i === 2 ? v + 0.08 : v)), 0.12, 0.18, GOLD, { up: Z, stuff: BR, skip: 'nfa' });
    if (k % 2 === 0) K.bar(P(t0, 0.6).map((v, i) => (i === 2 ? v + 0.08 : v)), P(t0, 1.9).map((v, i) => (i === 2 ? v + 0.08 : v)), 0.12, 0.2, GOLD, { up: Z, stuff: BR, skip: 'nfa' });
  }
  for (const [r, z] of [[1.94, 0.24], [0.66, 0.3]]) K.turn([0, cy, zg], 'z', [[r - 0.07, 0], [r - 0.07, z, GOLD], [r + 0.07, z, GOLD_HI], [r + 0.07, 0, GOLD]], { sides: 32, stuff: BR, smooth: false });
  W.turn([0, cy, zg], 'z', [[0.6, 0.1], [0.3, 0.24, LIGHT], [0, 0.3, 0xffffff]], { sides: 16 });
  W.of();
  return pieces(K, G, W);
}

/* ---------------------------------------------------- Hellspire ---------------------------------------------------- */

const BLACK = [0x2f2f37, 0x28282f, 0x393942, 0x222229];
const PITCH = 0x111115;
const SLAB = 0x3c3c46;
const IRON = 0x4c4e58;
const IRON_HI = 0x74767f;
const FANG = [0xd8d0bc, 0xc8bfa8, 0xe4dcc8];
const LAVA = [0xff4a14, 0xff6a1a, 0xff8a24, 0xffb236];
const OBSIDIAN = [0x24242f, 0x1c1c26, 0x2e2e3c, 0x191920];
const HORN = [0x4a4048, 0x17141a];
const RED = [0x7c1512, 0x941c16, 0x64100f];
const VIOLET = 0x9a5cff;
const lava = (a, b = 0) => LAVA[Math.floor(hash3(a, b, 9, 821) * 4)];

/** A fang from `at` along `d`, `l` long, bent a little toward `n`. */
const fang = (K, at, d, l, r, n = Z) => K.line([at, go(go(at, d, l * 0.5), n, l * 0.1), go(at, d, l)], (t) => r * (1 - t) + 0.008, (t) => (t < 0.3 ? shade(FANG[1], 0.8) : FANG[t > 0.7 ? 2 : 0]), { sides: 5, stuff: BO });
/** Rivets along a line. */
const rivets = (K, a, b, n, r, d) => {
  for (let k = 0; k < n; k++) K.turn(lerp3(a, b, (k + 0.5) / n), d, [[r, 0], [r * 0.7, r * 0.6, IRON_HI], [0, r * 0.8, IRON_HI]], { sides: 6, stuff: IR });
};

/** The Shadow King's black sun, `r` to the edge of its disc, in a ring of violet light: laid down by `at(a, b, d)` as `sun` is. */
function blackSun(K, G, at, n, r, rays = 8) {
  K.next();
  K.of(IR, n);
  const P = (a, q, d) => at(Math.cos(a) * q, Math.sin(a) * q, d);
  for (let k = 0; k < rays * 2; k++) {
    const a = (k / (rays * 2)) * TAU;
    const [w, l] = k % 2 ? [0.08, r * 1.65] : [0.11, r * 2.15];
    for (const s of [-1, 1]) K.face([P(a, r * 1.3, 0.05), P(a + s * w, r * 1.32, 0.014), P(a, l, 0.02)], n, s > 0 ? 0x34303f : 0x15121c, { rims: [0, 1, 0] });
  }
  const m = 16;
  for (let k = 0; k < m; k++) {
    const [a, b] = [(k / m) * TAU, ((k + 1) / m) * TAU];
    K.face([P(a, r, 0.07), P(b, r, 0.07), at(0, 0, 0.13)], n, k % 2 ? 0x0c0912 : 0x120e1a);
    G.next();
    G.face([P(a, r, 0.05), P(b, r, 0.05), P(b, r * 1.32, 0.03), P(a, r * 1.32, 0.03)], n, k % 2 ? VIOLET : 0xb887ff);
  }
  K.of();
}

/** The shape of a skull about 2 wide and 3 high, its jaw hung open, looking along +z. */
const skullShape = (() => {
  const solid = melt(0.2, egg([0, 0.5, -0.12], [0.98, 0.92, 0.86]), rod([0.06, 0.12, 0.62], [0.74, 0.34, 0.3], 0.19, 0.17), rod([-0.06, 0.12, 0.62], [-0.74, 0.34, 0.3], 0.19, 0.17), rod([0.34, -0.34, 0.5], [0.8, -0.16, 0], 0.17, 0.13), rod([-0.34, -0.34, 0.5], [-0.8, -0.16, 0], 0.17, 0.13), egg([0, -0.4, 0.34], [0.48, 0.42, 0.42]));
  const jaw = melt(0.16, rod([0.72, -0.3, -0.1], [0.5, -1.16, 0.3], 0.13, 0.17), rod([-0.72, -0.3, -0.1], [-0.5, -1.16, 0.3], 0.13, 0.17), rod([-0.36, -1.24, 0.46], [0.36, -1.24, 0.46], 0.2));
  const holes = [egg([0.4, 0.02, 0.74], [0.25, 0.2, 0.42]), egg([-0.4, 0.02, 0.74], [0.25, 0.2, 0.42]), egg([0.075, -0.34, 0.84], [0.075, 0.17, 0.28]), egg([-0.075, -0.34, 0.84], [0.075, 0.17, 0.28])];
  const pit = (x, y, z) => Math.min(...holes.map((h) => h(x, y, z)));
  const at = (x, y, z) => Math.min(Math.max(solid(x, y, z), -pit(x, y, z)), jaw(x, y, z));
  return Object.assign(at, { pit });
})();

/** That skull cut in bone at `at`, `s` metres to its half width, fire in its sockets and horns curling from its brow. `back` closes it behind. */
function deathMask(K, G, at, s, { yaw = 0, step = 0.15, dim = 1, eyes = [0xff3a10, 0xffb236], horns = 1, back = false } = {}) {
  const turn = { yaw, size: s };
  K.in(at, turn, () => G.in(at, turn, () => {
    carve(K, skullShape, [-1.12, -1.55, back ? -1.1 : 0, 1.12, 1.5, 1.2], {
      step, smooth: 0.6, stuff: BO,
      // Pits are dark, ridges bleached.
      color: ([x, y, z], n) => {
        const pit = skullShape.pit(x, y, z) < 0.012 ? 0.3 : 1;
        return shade(FANG[Math.floor(hash3(Math.round(x * 5), Math.round(y * 5), 3, 7) * 3)], dim * pit * (0.82 + n[1] * 0.16 + Math.min(0.12, z * 0.1)));
      },
    });
    for (const e of [-1, 1]) {
      G.orb([e * 0.4, 0.0, 0.42], [0.2, 0.15, 0.12], eyes[0], { rows: 4, sides: 8 });
      G.orb([e * 0.38, 0.0, 0.52], [0.09, 0.08, 0.07], eyes[1], { rows: 3, sides: 6 });
      for (let k = 0; k < 4; k++) {
        const x = e * (0.07 + k * 0.125);
        const z = 0.72 - k * k * 0.028;
        fang(K, [x, -0.7, z], [0, -1, 0.04], k === 2 ? 0.4 : 0.2, 0.062);
        fang(K, [x * 0.9, -1.1, z - 0.08], [0, 1, 0.04], k === 1 ? 0.3 : 0.17, 0.055);
      }
      if (horns) horn(K, G, [[e * 0.7, 0.84, 0.12], [e * (1.05 + horns * 0.75), 0.86, 0.62], [e * (0.8 + horns * 0.45), 1.1 + horns * 0.95, 0.5]], 0.23, HORN, { n: 9, sides: 6, rings: 7 });
    }
  }));
}

/** The half of a pier of obsidian, bound in iron, that stands at a bay's side `s`. */
function hellPier(K, s, w, y0, y1) {
  const x = (s * w) / 2;
  const half = (prof, a, b, stuff) => drawn(K, [x, a, 0], [0, b - a, 0], [s > 0 ? -1 : 1, 0, 0], Z, prof, stuff);
  const n = Math.max(1, Math.round((y1 - y0) / 2.4));
  const step = (y1 - y0) / n;
  for (let k = 0; k < n; k++) half([[0, 0.5], [0.14, 0.5, OBSIDIAN[(k * 2) % 4]], [0.36, 0.28, OBSIDIAN[(k * 2 + 1) % 4]], [0.36, 0, OBSIDIAN[3]]], y0 + k * step + 0.3, y0 + (k + 1) * step);
  for (let k = 0; k <= n; k++) {
    const y = k === n ? y1 - 0.3 : y0 + k * step;
    half([[0, 0.58], [0.18, 0.58, IRON, IR], [0.43, 0.32, IRON, IR], [0.43, 0, shade(IRON, 0.7), IR]], y, y + 0.3, IR);
    K.next();
    K.of(IR).face([[x, y + 0.3, 0], [x, y + 0.3, 0.58], [x - s * 0.18, y + 0.3, 0.58], [x - s * 0.43, y + 0.3, 0.32], [x - s * 0.43, y + 0.3, 0]], UP, IRON_HI);
    K.of();
    K.turn([x - s * 0.3, y + 0.15, 0.45], [-s * 0.72, 0, 0.69], [[0.07, 0], [0.05, 0.05, IRON_HI], [0, 0.07, IRON_HI]], { sides: 6, stuff: IR });
  }
  fang(K, [x - s * 0.02, y1 - 0.62, 0.5], [0, 0.35, 0.8], 0.5, 0.11, UP);
}

const FOUL = { tones: BLACK, row: 0.72, long: 1.3 };
/** What every bay of the fortress has: footing, courses, an iron band, the cornice with its fangs and the spikes on it. */
function hellWall(K, G, w, h, seed, ways = [], back = null) {
  const [a, b] = [-w / 2, w / 2];
  K.stones([a, 0, 0.32], [w, 0, 0], [0, 0.74, 0], BLACK.map((c) => shade(c, 0.9)), { row: 0.74, long: 1.33, out: 0.035, mortar: PITCH, seed: 3 });
  course(K, a, b, [[0.74, 0.3], [0.74, 0.42, IRON], [0.94, 0.42, IRON], [1.0, 0.36, IRON_HI], [1.02, 0, IRON]], IR);
  rivets(K, [a, 0.84, 0.42], [b, 0.84, 0.42], Math.round(w / 0.8), 0.06, Z);
  back?.();
  laid(K, a, b, 1.0, h - 2, BLACK, { ...FOUL, seed: seed + 7, ways });
  course(K, a, b, [[h - 2, 0], [h - 2, 0.12, IRON], [h - 1.62, 0.12, IRON], [h - 1.6, 0, IRON_HI]], IR);
  rivets(K, [a, h - 1.81, 0.12], [b, h - 1.81, 0.12], Math.round(w), 0.085, Z);
  K.stones([a, h - 1.6, 0], [w, 0, 0], [0, 0.8, 0], BLACK, { row: 0.8, long: 1.33, out: 0.035, mortar: PITCH, seed: seed + 5 });
  course(K, a, b, [[h - 0.8, 0], [h - 0.8, 0.54, IRON, IR], [h - 0.62, 0.58, IRON, IR], [h - 0.6, 0.5, IRON_HI, IR], [h - 0.12, 0.62, OBSIDIAN[0]], [h, 0.54, OBSIDIAN[2]], [h, 0.36, SLAB]]);
  const n = Math.round(w / 0.8);
  for (let k = 0; k < n; k++) fang(K, [a + ((k + 0.5) * w) / n, h - 0.76, 0.4], [0, -1, 0.08], k % 2 ? 0.42 : 0.66, 0.11);
  // The parapet, and the spikes set in it.
  K.stones([a, h, 0.36], [w, 0, 0], [0, 0.4, 0], BLACK, { row: 0.4, long: 1.0, out: 0.02, mortar: PITCH, seed: seed + 9 });
  course(K, a, b, [[h + 0.4, 0.42], [h + 0.4, -1.0, SLAB]]);
  const m = Math.round(w / 1.33);
  for (let k = 0; k < m; k++) spike(K, [a + ((k + 0.5) * w) / m, h + 0.4, -0.2], k % 2 ? 1.95 : 1.55, 0.17, { iron: IRON, sides: 5 });
  if (w > 3) for (const s of [-1, 1]) hellPier(K, s, w, 1.0, h - 2);
}

/** A bay of a hall of the fortress, `h` units high: 'window', 'cloth', 'niche', 'cross' or 'plain'. */
export function hellBay(variant, h, w = BAY) {
  const seed = variant.length * 5 + h;
  const [K, G, W] = trio(seed);
  [h, w] = [h * KS, w * KS];
  const [a, b, top] = [-w / 2, w / 2, h - 2];
  const whole = () => bed(K, a, b, 1.0, top, PITCH);
  const wall = new Wall([a, 0, 0], [1, 0, 0], w);
  /** Cracks with fire in them: [along, foot, length]. */
  const cracks = (...list) => list.forEach(([x, y, l], k) => lavaCrack(K, G, wall, b + x, y, l, seed + k, { w: 0.075 }));
  if (variant === 'window') {
    // Three slits with a furnace behind them, the middle one tallest, barred with iron.
    const slits = [[-1, h - 5.4], [0, h - 4.2], [1, h - 5.4]].map(([x, tall]) => [x * 0.98, pointedPath(0.3, 1.9 + tall - 0.6, 0.6, { jamb: 3, n: 4, y0: 1.9 }), 0.16]);
    hellWall(K, G, w, h, seed, slits, () => {
      bed(K, a, b, 1.0, 1.9, PITCH);
      slits.forEach(([x, p], k) => bed(K, k ? x - 0.49 : a, k < 2 ? x + 0.49 : b, 1.9, top, PITCH, p, x));
    });
    for (const [x, p] of slits) {
      const spring = p[3][1];
      archRing(K, p, 0.1, -0.05, 0.14, IRON, { stuff: IR, cx: x, gap: 0.004 });
      archRing(K, offset(p, 0.1), 0.16, 0, 0.08, [SLAB, BLACK[2]], { cx: x, proud: 0.02 });
      const inner = reveal(K, p, 0.5, BLACK[2], { splay: 0.02, cx: x });
      // Hottest at its foot, and never of one tone.
      const n = Math.round((spring - 1.9) / 0.42);
      W.of(SKIN.BARE);
      const hot = (t, k) => mix(mix(0xffd060, 0xff7a1c, Math.min(1, t * 1.8)), 0xc8260c, Math.max(0, t * 1.5 - 0.6 + (hash3(k, Math.round(x * 3), 2, 77) - 0.5) * 0.3));
      const hw = inner[0][0];
      for (let k = 0; k < n; k++) {
        const y = (q) => 1.9 + ((spring - 1.9) * q) / n;
        const lick = (q) => (q % n ? (q % 2 ? 0.14 : -0.14) : 0);
        W.next();
        W.face([[x - hw, y(k) + lick(k), -0.48], [x + hw, y(k) - lick(k), -0.48], [x + hw, y(k + 1) - lick(k + 1), -0.48], [x - hw, y(k + 1) + lick(k + 1), -0.48]], Z, hot(k / (n + 1), k));
      }
      W.face(inner.slice(3, -3).map(([p0, y]) => [x + p0, y, -0.48]), Z, hot(1, n));
      K.box(x - 0.44, 1.66, 0, x + 0.44, 1.9, 0.28, IRON, { stuff: IR, skip: 'a' });
      K.of(ST).face([[x - 0.3, 1.9, 0.2], [x + 0.3, 1.9, 0.2], [x + 0.3, 1.9, -0.5], [x - 0.3, 1.9, -0.5]], UP, SLAB);
      for (const e of [-0.1, 0.1]) K.rod([x + e, 1.9, -0.2], [x + e, spring + 0.32, -0.2], 0.028, IRON, { sides: 5, stuff: IR, ends: '' });
      for (let y = 2.7; y < spring; y += 0.95) {
        K.bar([x - 0.3, y, -0.2], [x + 0.3, y, -0.2], 0.09, 0.05, IRON, { stuff: IR, skip: 'nf' });
        spike(K, [x, y, -0.18], 0.32, 0.05, { dir: Z, iron: IRON_HI, sides: 4, collar: false });
      }
    }
  } else if (variant === 'cloth') {
    hellWall(K, G, w, h, seed, [], whole);
    const y = h - 2.4;
    for (const s of [-1, 1]) {
      K.line([[s * 1.12, y - 0.4, 0.03], [s * 1.12, y - 0.34, 0.28], [s * 1.12, y, 0.34]], 0.045, IRON, { sides: 5, stuff: IR });
      fang(K, [s * 1.3, y, 0.34], [s * 0.7, 0.7, 0], 0.42, 0.075, UP);
    }
    let z = null;
    const [m, tall] = [-(h - 4.2) * 0.42, h - 4.2];
    wallBanner(K, new Wall([a, 0, 0], [1, 0, 0], w), b, y, 2.3, tall, { color: RED[0], trim: 0x2f2f36, hem: 'torn', d: 0.34, seed: 6, nu: 8, nv: h > 10 ? 9 : 7, badge: (J, at) => { z = at; } });
    const at = [0, y, 0.34];
    K.in(at, 0, () => G.in(at, 0, () => blackSun(K, G, (p, q, d) => [p, m + q, z(p, -(m + q)) + d], Z, 0.44)));
    cracks([1.38, 1.05, 2.6]);
  } else if (variant === 'niche') {
    // A horned skull in a black recess, its ledge hung with chain.
    const path = pointedPath(1.05, h * 0.5 + 0.9, 1.1, { jamb: 4, n: 5, y0: h * 0.5 - 1.6 });
    const foot = path[0][1];
    hellWall(K, G, w, h, seed, [[0, path, 0.26]], () => {
      bed(K, a, b, 1.0, foot, PITCH);
      bed(K, a, b, foot, top, PITCH, path);
    });
    archRing(K, path, 0.12, -0.05, 0.14, IRON, { stuff: IR, gap: 0.004 });
    archRing(K, offset(path, 0.12), 0.24, 0, 0.09, [SLAB, BLACK[2], BLACK[0]], { proud: 0.03 });
    const inner = reveal(K, path, 0.4, BLACK[1], { splay: 0.02 });
    K.of(ST).face(shapeOf(inner).map(([x, y]) => [x, y, -0.4]), Z, 0x0c0b0f);
    deathMask(K, G, [0, h * 0.5 + 0.22, -0.18], 0.86, { step: 0.24, dim: 0.86, horns: 1 });
    K.box(-1.45, foot - 0.32, 0, 1.45, foot, 0.44, IRON, { stuff: IR, skip: 'a' });
    rivets(K, [-1.45, foot - 0.16, 0.44], [1.45, foot - 0.16, 0.44], 6, 0.07, Z);
    K.of(IR).face([[-1.1, foot, 0], [1.1, foot, 0], [1.1, foot, -0.4], [-1.1, foot, -0.4]], UP, IRON);
    for (const s of [-1, 1]) {
      K.bar([s * 1.1, foot - 0.95, 0.04], [s * 1.1, foot - 0.32, 0.36], 0.14, 0.12, IRON, { stuff: IR });
      const p = Array.from({ length: 5 }, (_, k) => [s * (1.1 - k * 0.275), foot - 0.34 - Math.sin((k / 4) * Math.PI) * 0.42, 0.34]);
      for (let k = 0; k < 4; k++) links(K, p[k], p[k + 1], 0.42, IRON);
    }
    cracks([-1.42, 1.05, 2.4]);
  } else if (variant === 'cross') {
    // Black blades racked on iron, chains either side.
    hellWall(K, G, w, h, seed, [], whole);
    const y = h - 3.4;
    for (const [q, e] of [[y, 0.26], [2.5, 0.2]]) {
      K.bar([-1.25, q, 0.2], [1.25, q, 0.2], 0.16, 0.08, IRON, { stuff: IR });
      for (const s of [-1, 1]) K.bar([s * 1.1, q, 0], [s * 1.1, q, e], 0.12, 0.12, IRON, { stuff: IR, skip: 'n' });
      rivets(K, [-1.25, q, 0.24], [1.25, q, 0.24], 5, 0.05, Z);
    }
    for (const [x, len, wide] of [[-0.62, y - 1.5, 0.3], [0.62, y - 1.9, 0.34]]) {
      const p = [x, y + 0.86, 0.32];
      K.in(p, { yaw: 0, roll: Math.PI, size: len }, () => sword(K, { len: 1.18, blade: 0x6a6a78, hilt: IRON_HI, grip: 0x5a1a14, wide: wide / len * 1.6 }));
      G.orb(go(p, [0, 0, 1], 0.03), [0.07, 0.08, 0.07], 0xff5a14, { rows: 4, sides: 7 });
    }
    // An axe between them, a crescent on each side of its haft.
    K.rod([0, 1.9, 0.3], [0, y + 1.0, 0.3], 0.055, 0x3a2620, { sides: 7, stuff: SKIN.WOOD });
    for (const s of [-1, 1]) {
      const at = (t, r) => [s * (0.05 + r * Math.cos((t - 0.5) * 1.9)), y - 0.55 + Math.sin((t - 0.5) * 1.9) * (r + 0.1), 0.3];
      K.next();
      for (let k = 0; k < 5; k++) for (const f of [-1, 1]) {
        const [t, u] = [k / 5, (k + 1) / 5];
        K.of(IR).face([go(at(t * 0.36 + 0.32, 0.03), Z, f * 0.05), go(at(u * 0.36 + 0.32, 0.03), Z, f * 0.05), go(at(u * 0.8 + 0.1, 0.4), Z, f * 0.03), go(at(t * 0.8 + 0.1, 0.4), Z, f * 0.03)], [s * 0.1, 0, f], 0x5a5a68);
        K.face([go(at(t * 0.8 + 0.1, 0.4), Z, f * 0.03), go(at(u * 0.8 + 0.1, 0.4), Z, f * 0.03), at(u, 0.54), at(t, 0.54)], [s * 0.3, 0, f], 0xa8aab4, { rims: [0, 0, 1, 0] });
      }
      K.of();
    }
    fang(K, [0, y + 0.98, 0.3], UP, 0.4, 0.07);
    for (const s of [-1, 1]) links(K, [s * 1.42, h - 2.05, 0.2], [s * 1.42, 2.6, 0.2], 0.34, IRON);
    cracks([-0.2, 1.05, 2.2]);
  } else {
    hellWall(K, G, w, h, seed, [], whole);
    if (w > 3) cracks([-0.9, 1.05, h * 0.5], [0.9, 1.05, h * 0.36]);
    else cracks([-0.3, 1.1, h * 0.35]);
  }
  return pieces(K, G, W);
}

/** A column of the fortress: grooved obsidian bound in iron, fire in its grooves and a crown of spikes. `h` in metres. */
export function buildHellColumn(h = 9, r = 1.3, seed = 1, chained = false) {
  const [K, G] = trio(seed + 40);
  const p = r + 0.3;
  const n = r > 1.7 ? 14 : 10;
  K.box(-p, 0, -p, p, 0.62, p, BLACK[0], { stuff: ST, keep: true, skip: 'n' });
  K.box(-p - 0.07, 0.62, -p - 0.07, p + 0.07, 0.82, p + 0.07, IRON, { stuff: IR });
  for (let k = 0; k < 4; k++) K.in(O, (k * Math.PI) / 2, () => {
    rivets(K, [-p, 0.72, p + 0.07], [p, 0.72, p + 0.07], 5, 0.07, Z);
    fang(K, [-p + 0.12, 0.8, p - 0.12], UP, 0.62, 0.12, [-0.6, 0, 0.6]);
  });
  // The shaft turns a little as it rises; its grooves hold what runs up them.
  const [y0, y1, R] = [0.82, h - 0.8, r - 0.06];
  const rows = Math.round((y1 - y0) / 1.2);
  const P = (k, j, e = 0) => {
    const y = y0 + ((y1 - y0) * k) / rows;
    const flare = k === 0 ? 0.12 : 0;
    const q = R * (j % 2 ? 0.86 : 1) + flare + e;
    const a = (j / (n * 2)) * TAU + (y - y0) * 0.13 + seed;
    return [Math.cos(a) * q, y, Math.sin(a) * q];
  };
  for (let k = 0; k < rows; k++) {
    K.next();
    K.of(ST, UP);
    for (let j = 0; j < n * 2; j++) {
      const m = lerp3(P(k, j), P(k + 1, j + 1), 0.5);
      const c = P(k, j % 2 ? j : j + 1);
      K.face([P(k, j), P(k, j + 1), P(k + 1, j + 1), P(k + 1, j)], [m[0] * 1.35 - c[0] * 0.8, 0, m[2] * 1.35 - c[2] * 0.8], shade(OBSIDIAN[Math.floor(hash3(k, j >> 1, seed, 6) * 4)], j % 2 ? 1.25 : 0.95), { rims: [0, j % 2 ? 1 : 0, 0, j % 2 ? 0 : 1] });
    }
  }
  K.of();
  G.of(SKIN.BARE);
  for (let i = 0; i < 4; i++) {
    const j = 1 + 2 * Math.floor(((i + hash3(i, seed, 2, 6) * 0.6) / 4) * n);
    const top = rows * (0.45 + hash3(i, seed, 1, 6) * 0.4);
    const m = Math.floor(top * 3);
    const side = (q, s) => {
      const k = q / 3;
      const f = Math.floor(k);
      const wide = q === m ? 0.02 : 0.22 + hash3(q, i, seed, 7) * 0.24;
      const lie = (kk) => lerp3(P(kk, j), P(kk, j + s), wide);
      return go(lerp3(lie(f), lie(f + 1), k - f), unitOut(P(k, j)), 0.012);
    };
    for (let q = 0; q < m; q++) {
      G.next();
      G.face([side(q, -1), side(q, 1), side(q + 1, 1), side(q + 1, -1)], unitOut(P(q / 3, j)), lava(q, i));
    }
  }
  G.of();
  const sides = n * 2;
  const step = 2.4;
  for (let y = 2.0; y < h - 1.5; y += step) {
    K.turn([0, y, 0], 'y', [[R - 0.16, -0.01], [R + 0.1, 0, IRON], [R + 0.14, 0.05, IRON_HI], [R + 0.14, 0.35, IRON], [R + 0.1, 0.4, IRON_HI], [R - 0.16, 0.41, IRON]], { sides, stuff: IR, smooth: false });
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) / 8) * TAU;
      spike(K, [Math.cos(a) * (R + 0.12), y + 0.2, Math.sin(a) * (R + 0.12)], 0.3, 0.09, { dir: [Math.cos(a), 0, Math.sin(a)], iron: IRON_HI, sides: 5, collar: false });
    }
  }
  // Its head opens like a claw under the ring that carries the spikes.
  K.turn(O, 'y', [[R - 0.1, h - 0.8], [R + 0.1, h - 0.6, OBSIDIAN[0]], [r + 0.34, h - 0.24, OBSIDIAN[2]], [r + 0.4, h - 0.22, IRON, IR], [r + 0.4, h, IRON, IR], [r + 0.28, h + 0.02, IRON_HI, IR], [0, h + 0.02, SLAB]], { sides, stuff: ST, smooth: false });
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * TAU;
    const d = [Math.cos(a), 0, Math.sin(a)];
    spike(K, go([0, h, 0], d, r + 0.16), k % 2 ? 0.95 : 1.45, 0.16, { iron: IRON, sides: 5 });
    fang(K, go([0, h - 0.4, 0], d, r + 0.18), [d[0] * 0.35, -0.9, d[2] * 0.35], 0.55, 0.1, d);
  }
  if (chained) for (let k = 0; k < 4; k++) {
    const d = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]][k];
    const at = (y) => go([0, y, 0], d, r + 0.5);
    links(K, at(h - 0.2), at(h * 0.36), 0.42, IRON);
    // Each ends in an open shackle.
    const s = cross(UP, d);
    K.line(Array.from({ length: 8 }, (_, i) => go(go(at(h * 0.36 - 0.2), s, Math.sin((i / 7 - 0.5) * 5.2) * 0.22), UP, Math.cos((i / 7 - 0.5) * 5.2) * 0.22)), 0.05, IRON_HI, { sides: 5, stuff: IR });
  }
  return pieces(K, G);
}
const unitOut = ([x, , z]) => {
  const l = Math.hypot(x, z) || 1;
  return [x / l, 0, z / l];
};

const HELL_ORDERS = [[0.2, 0.3, IRON, IR], [0.5, 0.36, [BLACK[0], BLACK[2], BLACK[1]]], [0.16, 0.2, IRON, IR], [0.42, 0.1, [SLAB, BLACK[2]]]];
const hellDoor = (span, h) => gateway({
  span, h, seed: 70, tones: BLACK, mortar: PITCH, orders: HELL_ORDERS, floor: BLACK,
  more: {
    face(K, G, way, half, top, front) {
      // A mouth: fangs round the arch, and chained piers beside it.
      const path = pointedPath(way[0] - 0.05, way[1], way[2], { jamb: 7, n: 12 });
      for (let k = 7; k < path.length - 7; k += 2) {
        const [x, y] = path[k];
        const mid = k === (path.length - 1) / 2;
        fang(K, [x, y + 0.08, 0.16], [-x * 0.05, -1, 0.05], mid ? 0.7 : k % 4 === 1 ? 1.15 : 0.75, 0.19);
      }
      const wall = new Wall([-half, 0, 0], [1, 0, 0], half * 2);
      for (const s of [-1, 1]) {
        const x = s * (half - 0.36);
        K.turn([x, 0, 0.02], 'y', [[0.5, 0], [0.5, 0.6, BLACK[2]], [0.42, 0.66, IRON, IR], [0.42, 0.9, IRON, IR], [0.28, 0.94, IRON_HI, IR], [0.28, 3.2, OBSIDIAN[0]], [0.38, 3.22, IRON, IR], [0.38, 3.5, IRON, IR], [0.28, 3.52, IRON_HI, IR], [0.28, 6.2, OBSIDIAN[2]], [0.42, 6.3, IRON, IR], [0.42, 6.6, IRON, IR], [0.3, 6.62, IRON_HI, IR], [0.05, 8.4, IRON, IR]], { sides: 8, stuff: ST, from: 0, to: 0.5, smooth: false });
        spike(K, [x, 8.3, 0.12], 1.3, 0.12, { iron: IRON_HI });
        lavaCrack(K, G, wall, half + s * (half - 1.5), 6.9, 1.9, 75 + s, { w: 0.12 });
      }
      course(K, -half, half, [[top - 0.34, 0], [top - 0.34, 0.16, IRON], [top - 0.02, 0.16, IRON], [top, 0, IRON_HI]], IR);
      rivets(K, [-half, top - 0.18, 0.16], [half, top - 0.18, 0.16], 14, 0.09, Z);
      void front;
    },
    crown(K, G, way, half, top, d) {
      // A skull on its brow holds the ward's stone in its jaws; spikes stand along the top.
      deathMask(K, G, [0, top + 0.6, d + 0.12], 0.86, { step: 0.16, back: true, horns: 1.5 });
      K.box(-0.9, top, -d * 0.6, 0.9, top + 0.7, d - 0.3, BLACK[2], { stuff: ST, skip: 'n' });
      for (let k = 0; k < 9; k++) {
        const x = (k / 8 - 0.5) * (half * 2 - 1);
        if (Math.abs(x) > 1.4) for (const s of [-1, 1]) spike(K, [x, top, s * (d - 0.32)], 1.5 + ((k * 5) % 4) * 0.36, 0.2, { iron: IRON, sides: 5 });
      }
    },
  },
});

/** The Shadow Throne on its steps: a seat of obsidian under a fan of black blades and a black sun. */
export function hellThrone(w, d) {
  const [K, G] = trio(100);
  // Violet fire runs along the foot of each step.
  dais(K, w, d, OBSIDIAN.map((c) => shade(c, 1.25)), { c: IRON, stuff: IR, floor: ST }, RED.slice(0, 2), 0x2f2f36, 101, { foot: (x, y0, z) => {
    const n = Math.round((x - 2) / 0.42);
    for (const s of [-1, 1]) for (let k = 0; k < n; k++) if (hash3(k, Math.round(z), s, 8) > 0.28) {
      const px = s * (2.05 + (k + 0.5) * ((x - 2.15) / n));
      const [hh, lean] = [0.12 + hash3(k, Math.round(z), s, 9) * 0.26, (hash3(k, 3, Math.round(z), 9) - 0.5) * 0.2];
      G.next();
      G.face([[px - 0.18, y0 + 0.02, z + 0.035], [px + 0.18, y0 + 0.02, z + 0.035], [px + 0.09, y0 + hh * 0.55, z + 0.05], [px - 0.09, y0 + hh * 0.5, z + 0.05]], Z, 0x7a3aff);
      G.face([[px - 0.09, y0 + hh * 0.5, z + 0.05], [px + 0.09, y0 + hh * 0.55, z + 0.05], [px + lean, y0 + hh * 1.3, z + 0.04]], Z, 0xb887ff);
    }
  } });
  K.in([0, 2.4, SEAT], 0, () => G.in([0, 2.4, SEAT], 0, () => {
    K.box(-2.12, 0, 0.02, 2.12, 0.6, 4.25, BLACK[2], { stuff: ST, skip: 'n', keep: true });
    K.box(-2.2, 0.6, 0.02, 2.2, 0.75, 4.33, IRON, { stuff: IR });
    rivets(K, [-2.2, 0.68, 4.33], [2.2, 0.68, 4.33], 9, 0.055, Z);
    // The seat's front is a jaw.
    K.box(-1.55, 0.75, 0.4, 1.55, 2.5, 3.3, OBSIDIAN[1], { stuff: ST, skip: 'n' });
    K.box(-1.6, 2.3, 0.4, 1.6, 2.52, 3.5, IRON, { stuff: IR });
    for (let k = 0; k < 7; k++) {
      const x = (k - 3) * 0.44;
      fang(K, [x, 2.32, 3.36], [0, -1, 0.1], k % 2 ? 0.62 : 0.86, 0.13);
      if (k < 6) fang(K, [x + 0.22, 0.75, 3.38], [0, 1, 0.1], k % 2 ? 0.72 : 0.5, 0.11);
    }
    K.of(SKIN.CLOTH);
    K.cloth(8, 6, (i, j) => {
      const [a, b] = [i / 4 - 1, j / 3 - 1];
      return [a * 1.4, 2.54 + Math.max(0, (1 - a ** 4) * (1 - b ** 4)) ** 0.5 * 0.3, 1.98 + b * 1.42];
    }, () => RED[1], { out: UP, thin: 0 });
    K.of();
    for (const s of [-1, 1]) {
      // Arms of black stone, a skull on the end of each, a claw for a foot.
      K.box(s * 1.52, 0.75, 0.75, s * 2.1, 3.55, 3.2, OBSIDIAN[0], { stuff: ST, skip: 'n' });
      K.box(s * 1.46, 3.55, 0.7, s * 2.16, 3.78, 3.3, IRON, { stuff: IR });
      for (const z of [1.2, 2.0, 2.8]) spike(K, [s * 2.14, 3.66, z], 0.34, 0.08, { dir: [s, 0.2, 0], iron: IRON_HI, sides: 5, collar: false });
      deathMask(K, G, [s * 1.81, 3.62, 3.2], 0.4, { step: 0.24, eyes: [VIOLET, 0xe2c4ff], horns: 0.7 });
      K.turn([s * 1.81, 0.75, 3.3], 'y', [[0.32, 0], [0.26, 0.3, IRON, IR], [0.16, 0.5, OBSIDIAN[2]], [0.18, 2.2, OBSIDIAN[2]]], { sides: 6, stuff: ST, smooth: false });
      for (let k = -1; k <= 1; k++) fang(K, [s * 1.81 + k * 0.17, 0.92, 3.52], [k * 0.3, -0.35, 0.9], 0.42, 0.1, UP);
      // Horns rise from the back and turn in over the seat.
      horn(K, G, [[s * 1.9, 4.0, 0.3], [s * 6.3, 8.0, 0.45], [s * 2.9, 12.1, 0.3]], 0.52, HORN, { hot: VIOLET, n: 18, sides: 8, rings: 11 });
      K.turn([s * 2.06, 4.12, 0.3], [s * 0.72, 0.69, 0], [[0.56, -0.05], [0.64, 0, IRON], [0.64, 0.26, IRON_HI], [0.52, 0.3, IRON]], { sides: 10, stuff: IR });
    }
    // The back: a fan of black blades with violet light between them.
    K.box(-1.95, 0.75, 0.05, 1.95, 2.9, 0.75, OBSIDIAN[1], { stuff: ST, skip: 'n' });
    for (let k = -5; k <= 5; k++) {
      const len = 9.25 - Math.abs(k) * 0.81;
      const z = 0.42 + Math.abs(k) * 0.012 + (k % 2 ? 0.05 : 0);
      const at = (t, e, f) => [k * (0.31 + t * 0.39) + e, 2.62 + len * t, z + f];
      const half = [0.2, 0.26, 0.2, 0.25, 0.2, 0];
      K.next();
      K.of(IR, UP);
      for (let i = 0; i < 5; i++) {
        const [t, u] = [i / 5, (i + 1) / 5];
        for (const s of [-1, 1]) for (const f of [-1, 1]) {
          const pts = [at(t, 0, f * 0.13), at(t, s * half[i], 0), at(u, s * half[i + 1], 0), at(u, 0, f * (i < 4 ? 0.13 : 0))];
          K.face(i < 4 ? pts : pts.slice(0, 3), [s * 0.5, 0, f], s > 0 ? 0x4a4860 : 0x24222e, { rims: i < 4 ? [0, 1, 0, 0] : [0, 1, 0] });
        }
      }
      K.of();
      if (k < 5) for (let i = 0; i < 6; i++) {
        const m = (t) => [(k + 0.5) * (0.31 + t * 0.39), 2.9 + (len - 0.4) * t, 0.4];
        const [t, u] = [i * 0.1, i * 0.1 + 0.092];
        const wide = (v) => 0.05 + v * 0.1;
        G.next();
        G.face([go(m(t), [1, 0, 0], -wide(t)), go(m(t), [1, 0, 0], wide(t)), go(m(u), [1, 0, 0], wide(u)), go(m(u), [1, 0, 0], -wide(u))], Z, hash3(k, i, 1, 9) > 0.5 ? 0x8a4aff : 0xb887ff);
      }
    }
    // The black sun over the Shadow King's head.
    K.turn([0, 8.75, 0.5], 'z', [[0.95, 0], [0.95, 0.12, IRON], [0.84, 0.16, IRON_HI]], { sides: 20, stuff: IR, smooth: false });
    blackSun(K, G, (a, b, e) => [a, 8.75 + b, 0.62 + e * 1.6], Z, 0.78);
  }));
  return pieces(K, G);
}

/** The great wall behind the Shadow Throne, `w` by `h` metres: a skull the height of the hall, lava weeping from its eyes. */
export function skullWall(w, h) {
  const [K, G] = trio(110);
  const [a, b] = [-w / 2, w / 2];
  const [cy, s] = [h - 4.9, 2.3];
  hellWall(K, G, w, h, 111, [], () => bed(K, a, b, 1.0, h - 2, PITCH));
  deathMask(K, G, [0, cy, 0], s, { step: 0.14, dim: 0.8, eyes: [0xff5a14, 0xffc850], horns: 0 });
  for (const e of [-1, 1]) {
    horn(K, G, [[e * 1.75, cy + 1.9, 0.5], [e * 5.4, cy + 2.2, 1.1], [e * 4.3, cy + 6.6, 0.7]], 0.62, HORN, { hot: 0xff6a1a, n: 12, sides: 7, rings: 9 });
    // Lava wells out of the socket, over the cheek and down the wall.
    const line = [];
    for (let k = 0; k <= 26; k++) {
      const y = cy - 0.35 - (k / 26) * (cy - 1.6);
      const x = e * (0.92 + Math.min(1, k / 5) * 0.75 + Math.sin(k * 0.55 + e) * 0.12);
      let z = 0.07;
      for (let q = 3; q > 0.05; q -= 0.05) if (skullShape(x / s, (y - cy) / s, q / s) < 0) {
        z = q + 0.06;
        break;
      }
      line.push([x, y, z, k ? 0.17 + hash3(k, e, 1, 13) * 0.12 : 0.26]);
    }
    for (let k = 0; k < line.length - 1; k++) {
      const [p, q] = [line[k], line[k + 1]];
      const f = (J, wide, lift, c) => J.face([[p[0] - p[3] * wide, p[1], p[2] + lift], [p[0] + p[3] * wide, p[1], p[2] + lift], [q[0] + q[3] * wide, q[1], q[2] + lift], [q[0] - q[3] * wide, q[1], q[2] + lift]], [0, (q[2] - p[2]) * 1.2, Math.abs(q[1] - p[1])], c);
      K.next();
      K.of(SKIN.DARK);
      f(K, 1.7, -0.02, 0x140d0c);
      G.next();
      f(G, 1, 0, lava(k, e));
      f(G, 0.36, 0.012, 0xffd070);
    }
    K.of();
    const wall = new Wall([a, 0, 0], [1, 0, 0], w);
    for (const [x, y, l] of [[4.6, 1.1, 4.4], [3.4, 1.1, 2.6], [5.3, 7.4, 3.6]]) lavaCrack(K, G, wall, b + e * x, y, l, 113 + e + Math.round(x), { w: 0.09 });
    links(K, [e * 2.9, h - 2.1, 0.2], [e * 2.5, cy + 1.2, 0.75], 0.5, IRON);
  }
  return pieces(K, G);
}

/** The War Forge's work-floor, `r` across its half: a furnace under its chimney, an anvil with a blade hot on it. */
export function buildForge(r = 1.6) {
  const [K, G] = trio(120);
  K.drum(O, r, 0, 1.0, BLACK, { row: 0.5, long: 1.25, out: 0.03, mortar: PITCH, top: false, seed: 5 });
  K.turn(O, 'y', [[r, 0.98], [r + 0.08, 1.0, IRON], [r + 0.08, 1.18, IRON], [r - 0.12, 1.2, IRON_HI], [0, 1.2, SLAB, ST]], { sides: 18, stuff: IR, smooth: false });
  // The furnace: laid stone round an arched mouth, an iron hood, a chimney with the fire's light at its top.
  const [z, y] = [-0.28, 1.2];
  const path = pointedPath(0.52, y + 0.62, 0.66, { jamb: 2, n: 4, y0: y + 0.28 });
  K.in([0, 0, z], 0, () => {
    bed(K, -1.15, 1.15, y, y + 0.28, PITCH);
    bed(K, -1.15, 1.15, y + 0.28, 4, PITCH, path);
    laid(K, -1.15, 1.15, y, 4, BLACK, { row: 0.47, long: 0.78, seed: 4, ways: [[0, path, 0.12]] });
    archRing(K, path, 0.16, -0.05, 0.1, [SLAB, BLACK[2]], { proud: 0.02 });
    reveal(K, path, 0.6, BLACK[1], { sill: 0x3a1a12, splay: 0.02 });
  });
  K.masonry(-1.15, y, -1.42, 1.15, 4, z, BLACK, { sides: 'xXz', row: 0.56, long: 0.9, out: 0.03, mortar: PITCH, seed: 8 });
  G.of(SKIN.BARE).face(shapeOf(offset(path, -0.02)).map(([x, yy]) => [x, yy, z - 0.58]), Z, 0xff5a14);
  G.of();
  for (let k = 0; k < 11; k++) {
    // Coals, some red, heaped behind the lip.
    const p = [(k % 6 - 2.5) * 0.18 + (k > 5 ? 0.09 : 0), y + 0.33 + (k > 5 ? 0.12 : 0), z - 0.16 - (k > 5 ? 0.16 : 0) - (k % 2) * 0.08];
    (k % 3 ? K.of(ST) : G).chunk?.(p, 0.12, k % 3 ? 0x2a2020 : lava(k), { n: 6, seed: k });
  }
  K.of();
  for (let k = -1; k <= 1; k++) flame(G, [k * 0.28, y + 0.42, z - 0.32], k ? 0.55 : 0.75, 0.16, [0xff5a14, 0xff9a24, 0xffd860], { seed: k + 4, tongues: 1 });
  K.turn([0, 4, -0.85], 'y', [[1.28 * Math.SQRT2, 0], [1.28 * Math.SQRT2, 0.14, IRON], [0.62 * Math.SQRT2, 0.86, shade(IRON, 0.9)], [0.62 * Math.SQRT2, 0.98, IRON_HI], [0.52 * Math.SQRT2, 1.0, IRON]], { sides: 4, spin: 0.125, stuff: IR, smooth: false, squash: 0.62 });
  rivets(K, [-1.2, 4.07, -0.05], [1.2, 4.07, -0.05], 6, 0.05, Z);
  K.masonry(-0.5, 4.9, -1.2, 0.5, 6.6, -0.5, BLACK, { row: 0.56, long: 0.7, out: 0.025, mortar: PITCH, seed: 9 });
  K.turn([0, 6.6, -0.85], 'y', [[0.5 * Math.SQRT2, 0], [0.6 * Math.SQRT2, 0.06, IRON], [0.6 * Math.SQRT2, 0.24, IRON], [0.44 * Math.SQRT2, 0.26, IRON_HI], [0.4 * Math.SQRT2, 0.12, IRON]], { sides: 4, spin: 0.125, stuff: IR, smooth: false, squash: 0.74 });
  G.of(SKIN.BARE).face([[-0.42, 6.74, -1.13], [0.42, 6.74, -1.13], [0.42, 6.74, -0.57], [-0.42, 6.74, -0.57]], UP, LAVA[2]);
  G.of();
  flame(G, [0, 6.74, -0.85], 0.42, 0.2, [0xff5a14, 0xff9a24, 0xffd860], { seed: 9, tongues: 1 });
  // The anvil on its stump, the blade across it, the smith's hammer, a trough to quench in.
  K.turn([0, 1.2, 0.72], 'y', [[0.42, 0], [0.38, 0.42, 0x4a3226, SKIN.BARK], [0, 0.42, 0x8a6a48, SKIN.END]], { sides: 10 });
  K.turn([0, 1.34, 0.72], 'y', [[0.41, 0], [0.43, 0.02, IRON], [0.43, 0.1, IRON], [0.4, 0.12, IRON]], { sides: 10, stuff: IR });
  const A = (p) => [p[0], 1.62 + p[1], 0.72 + p[2]];
  K.of(IR);
  const ring = (hx, yy, hz) => [A([-hx, yy, -hz]), A([hx, yy, -hz]), A([hx, yy, hz]), A([-hx, yy, hz])];
  for (const [p, q] of [[ring(0.36, 0, 0.26), ring(0.3, 0.12, 0.2)], [ring(0.22, 0.12, 0.15), ring(0.2, 0.36, 0.13)], [ring(0.2, 0.36, 0.13), ring(0.62, 0.52, 0.25)], [ring(0.62, 0.52, 0.25), ring(0.62, 0.76, 0.25)]]) K.hexa([...p, ...q], IRON, { skip: 'n' });
  K.of();
  K.turn(A([0.6, 0.64, 0]), 'x', [[0.13, 0], [0.11, 0.2, IRON], [0, 0.52, IRON_HI]], { sides: 7, stuff: IR });
  const hot = [-1.15, -0.72, -0.3, 0.14, 0.5];
  G.of(SKIN.BARE);
  for (let k = 0; k < 4; k++) for (const e of [-1, 1]) G.face([A([hot[k], 0.84, 0]), A([hot[k + 1], 0.84, 0]), A([hot[k + 1], 0.79, e * 0.09]), A([hot[k], 0.79, k ? e * 0.09 : 0])], [0, 1, e * 0.4], [0xffd060, LAVA[3], LAVA[1], 0xc8300c][k]);
  G.of();
  K.bar(A([0.5, 0.81, 0]), A([0.95, 0.81, 0]), 0.05, 0.06, 0x2a2a30, { stuff: IR });
  K.rod(A([0.05, 0.8, 0.16]), A([0.4, 0.8, 0.42]), 0.03, 0x6a4a30, { sides: 5, stuff: SKIN.WOOD });
  K.box(...A([-0.12, 0.76, 0.02]), ...A([0.14, 0.92, 0.22]), IRON_HI, { stuff: IR, keep: true });
  for (const [x0, x1, z0, z1] of [[-1.28, -0.66, 0.1, 0.18], [-1.28, -0.66, 0.62, 0.7], [-1.28, -1.2, 0.18, 0.62], [-0.74, -0.66, 0.18, 0.62]]) K.box(x0, 1.2, z0, x1, 1.68, z1, 0x4a3226, { stuff: SKIN.WOOD, skip: 'n' });
  K.of(SKIN.ICE).face([[-1.2, 1.58, 0.18], [-0.74, 1.58, 0.18], [-0.74, 1.58, 0.62], [-1.2, 1.58, 0.62]], UP, 0x1c2a34);
  K.of();
  // Half-made blades stood in a rack.
  for (const x of [0.78, 1.24]) K.bar([x, 1.2, 0.3], [x, 2.1, 0.16], 0.06, 0.06, IRON, { stuff: IR });
  K.bar([0.72, 2.0, 0.2], [1.3, 2.0, 0.2], 0.05, 0.06, IRON, { stuff: IR });
  for (let k = 0; k < 3; k++) K.bar([0.86 + k * 0.15, 1.2, 0.42], [0.86 + k * 0.15, 2.4 - k * 0.12, 0.22], 0.09, 0.03, k === 1 ? 0x6a5a5a : 0x5a5a68, { stuff: IR, up: Z, to: [0.3, 1] });
  return pieces(K, G);
}

/** Everything one keep is dressed with. Built the first time a hunter walks in. */
export const THRONE_PIECES = {
  dawnthrone: { bay: holyBay, column: buildHolyColumn, door: holyDoor, throne: holyThrone, great: roseWall, corner: holyCorner },
  hellthrone: { bay: hellBay, column: buildHellColumn, door: hellDoor, throne: hellThrone, great: skullWall, corner: hellCorner },
};
/** A wall bay, or a doorway, of either keep. */
export const wallParts = (keep, variant, h, w = BAY) => THRONE_PIECES[keep].bay(variant, h, w);
export const doorway = (keep, span, h) => THRONE_PIECES[keep].door(span, h).parts;
