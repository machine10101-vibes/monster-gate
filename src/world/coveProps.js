import { SKIN, TAU, cross, deathHead, go, hash3, lerp3, mix, pieces, sawn, shade, shank, stroke, sub, trio, unit } from './castleKit.js';
import { crust, cut, shipLamp, taper, weed } from './drownedKit.js';
import { sag, sword } from './furnish.js';

/**
 * What the crew of Blacktide Cove keep in their three caves, and the frame a ward hangs in: kegs and barrels coopered of
 * staves, canvas and rope, turned and riveted iron, and the ship's own timber put to use again. Built once and placed by
 * src/world/pirateCove.js.
 */

const { WOOD, ROUGH, END, CLOTH, LEATHER, BRASS, BONE, ICE, DARK, STONE } = SKIN;
const METAL = SKIN.IRON;
const UP = [0, 1, 0];
const OAK = [0x7a5532, 0x6c4a2b, 0x866038];
const TIMBER = [0x4a3524, 0x573f2a, 0x3d2b1d];
// Wreck timber left to the salt: pale enough to stand out against black rock by lamplight.
const BLEACHED = [0x6f5f4a, 0x7f6d54, 0x8d795d];
const IRON = 0x3a3d44;
const IRON_HI = 0x555a64;
const ROPE = 0x8a7650;
const BONES = 0xd8d2c0;
const RED = 0xb01f27;
const PEWTER = 0x9da1aa;
const SLIME = [0x2e4a34, 0x3a5a3a, 0x26402e];

/** A chain through points, its links by turns flat and on edge. */
function chain(K, pts, size) {
  let from = 0;
  const all = [];
  for (let k = 1; k < pts.length; k++) {
    const d = sub(pts[k], pts[k - 1]);
    const L = Math.hypot(...d);
    const f = unit(d);
    let l = from;
    for (; l < L; l += size * 0.8) all.push([go(pts[k - 1], f, l), f]);
    from = l - L;
  }
  all.forEach(([p, f], k) => {
    const u = unit(cross(f, Math.abs(f[1]) > 0.9 ? [0, 0, 1] : UP));
    const s = k % 2 ? u : cross(f, u);
    const at = (x, y) => go(go(p, s, x * size * 0.24), f, y * size * 0.46);
    K.line([at(-1, -0.7), at(-0.8, 1), at(0.8, 1), at(1, -0.7), at(-1, -0.7)], size * 0.115, k % 3 ? IRON : IRON_HI, { sides: 3, stuff: METAL, ends: false });
  });
}
/** A cask on its end at (x, y, z): staves bellied and hooped, its head let in under the chime. Returns its radius at height t (0 to 1). */
function cask(K, x, y, z, r, h, seed, { sides = 14, head = true } = {}) {
  const wood = OAK[seed % 3];
  const at = (t) => r * (0.83 + 0.17 * Math.sin(Math.min(1, Math.max(0, t)) * Math.PI));
  K.in([x, y, z], seed * 1.7, () => {
    K.turn([0, 0, 0], 'y', [0, 0.28, 0.5, 0.72, 1].map((t) => [at(t), t * h, wood, WOOD]), { sides, staves: true, grain: 'along' });
    for (const t of [0.08, 0.27, 0.73, 0.92]) K.turn([0, 0, 0], 'y', [[at(t - 0.03) + 0.004, (t - 0.03) * h], [at(t - 0.03) + 0.018, (t - 0.03) * h, IRON], [at(t + 0.03) + 0.018, (t + 0.03) * h, IRON], [at(t + 0.03) + 0.004, (t + 0.03) * h, IRON_HI]], { sides, stuff: METAL });
    if (head) {
      K.turn([0, 0, 0], 'y', [[at(1), h], [at(1) - 0.045, h, shade(wood, 1.2), END], [at(1) - 0.045, h - 0.06, shade(wood, 0.6), WOOD]], { sides });
      K.disc([0, h - 0.06, 0], 'y', at(1) - 0.04, shade(wood, 1.12), { sides, boards: 5, stuff: WOOD });
    }
  });
  return at;
}
/** The powder mark: a cross in red paint, two strokes of a wide brush, on the side of a cask facing +z. */
function mark(K, x, y, z, at, h, seed) {
  for (const s of [-1, 1]) {
    const o = hash3(seed, s, 1, 701) * 0.06;
    stroke(K, Array.from({ length: 6 }, (_, k) => { const t = k / 5 - 0.5; return [t * 0.62 * s + o, 0.5 + t * 0.4 + o * 0.4]; }), (t) => 0.1 + Math.sin(t * 9 + seed) * 0.022, (a, b) => { const q = at(b) + 0.024; return [x + Math.sin(a / at(0.5)) * q, y + b * h, z + Math.cos(a / at(0.5)) * q]; }, [0, 0, 1], RED, { stuff: CLOTH });
  }
}

/** A stack of powder kegs marked with a red cross, a linstock left across the top one with its slow match still glowing. */
export function buildPowderKegs(seed = 0) {
  const [K, G] = trio(seed * 7 + 701);
  const j = (k) => (hash3(k, seed, 1, 702) - 0.5) * 0.06;
  const h = 1.5;
  for (const [k, x, y, z, red] of [[1, -1.12, 0, -0.62, true], [2, 0.6, 0, -0.74, true], [3, -0.25, 0, 0.74, seed % 2 === 0], [4, -0.25, h, -0.34, true]]) {
    const at = cask(K, x + j(k), y, z + j(k + 9), 0.75, h, seed + k);
    if (red) mark(K, x + j(k), y, z + j(k + 9), at, h, seed + k);
  }
  // The linstock: a turned staff, forked at the head, the match wound down it.
  const [a, b] = [[-0.98, 3.05, -0.72], [0.56, 3.09, 0.24]];
  const f = unit(sub(b, a));
  K.turn(a, f, [[0.03, 0], [0.028, 0.1, OAK[0]], [0.034, 1.2, OAK[2]], [0.05, 1.3, IRON, METAL], [0.05, 1.42, IRON, METAL], [0, 1.46, IRON_HI, METAL]], { sides: 6, stuff: WOOD, grain: 'along' });
  const s = unit(cross(f, UP));
  for (const e of [-1, 1]) K.line([go(a, f, 1.42), go(go(a, f, 1.52), s, e * 0.09), go(go(a, f, 1.66), s, e * 0.1), go(go(a, f, 1.74), s, e * 0.03)], (t) => 0.026 * (1 - t * 0.6), IRON, { sides: 4, stuff: METAL });
  K.line(Array.from({ length: 30 }, (_, k) => { const q = k * 0.95; return go(go(go(a, f, 0.5 + k * 0.029), s, Math.cos(q) * 0.048), UP, Math.sin(q) * 0.048); }).concat([go(a, f, 1.62), go(go(a, f, 1.76), UP, 0.03)]), 0.017, ROPE, { sides: 3 });
  const lit = go(go(a, f, 1.79), UP, 0.035);
  G.orb(lit, 0.032, 0xff6a24, { rows: 4, sides: 6 });
  G.turn(lit, 'y', [[0.02, 0], [0.036, 0.05, 0xff9a3a], [0, 0.15, 0xffd070]], { sides: 5 });
  // Powder spilt from a sprung stave, a copper scoop in it, loose shot.
  K.of(DARK).face(Array.from({ length: 11 }, (_, k) => { const t = (k / 11) * TAU; const r = 0.3 + hash3(k, seed, 2, 702) * 0.16; return [0.72 + Math.cos(t) * r * 1.2, 0.012, 0.62 + Math.sin(t) * r]; }), UP, 0x17161a);
  K.of();
  K.in([0.74, 0.05, 0.66], { yaw: seed + 0.6, pitch: 0.12 }, () => {
    K.turn([0, 0, 0], 'z', [[0.075, 0], [0.085, 0.2, 0xb86a3a]], { sides: 7, stuff: BRASS, from: 0.5, to: 1 });
    K.turn([0, 0, 0], 'z', [[0.066, 0.004], [0.076, 0.2, 0x7a4428]], { sides: 7, stuff: BRASS, from: 0.5, to: 1, inside: true });
    K.rod([0, -0.03, 0], [0, 0.03, -0.26], [0.02, 0.026], OAK[1], { sides: 5, stuff: WOOD });
  });
  for (const [k, [x, z]] of [[1.56, 0.5], [1.72, 0.92], [1.36, 1.1], [-1.6, 0.72], [-1.38, 0.9]].entries()) K.orb([x, 0.12, z], 0.125, k % 2 ? IRON : IRON_HI, { rows: 6, sides: 9, stuff: METAL });
  return pieces(K, G);
}

/** A hammock slung between two posts, a blanket bundled in it and a sea chest under it. */
export function buildHammock(seed = 0) {
  const [K] = trio(seed * 7 + 731);
  const red = seed % 2 === 1;
  const [cloth, stripe] = red ? [0x96292f, 0x7c1e26] : [0xa49a7c, 0x7f7a66];
  // The posts: spars wedged in a ring of stones, a turn of lashing where the hammock is made fast.
  for (const s of [-1, 1]) {
    const lean = s * 0.05;
    K.turn([s * 2.36, 0, 0], unit([lean, 1, 0]), [[0.12, 0], [0.105, 1.3, TIMBER[seed % 3]], [0.09, 2.55, TIMBER[(seed + 1) % 3]], [0.05, 2.61, 0x8f7048, END], [0, 2.62, 0x9a7a50, END]], { sides: 8, stuff: ROUGH, grain: 'along' });
    K.turn([s * 2.43, 2.08, 0], unit([lean, 1, 0]), [-0.06, -0.02, 0.02, 0.06].flatMap((y) => [[0.092, y - 0.02], [0.125, y, ROPE], [0.092, y + 0.02, ROPE]]), { sides: 8, stuff: SKIN.ROPE });
    for (let k = 0; k < 6; k++) { const a = k * 1.1 + s; K.chunk([s * 2.34 + Math.cos(a) * 0.2, 0.04, Math.sin(a) * 0.21], [0.13, 0.1, 0.11], shade(0x50545c, 0.86 + hash3(k, s, seed, 732) * 0.3), { n: 7, seed: k + seed * 6 + (s > 0 ? 40 : 0), stuff: STONE }); }
  }
  // The canvas, its ends gathered on their clews.
  const [L, n, m] = [1.72, 18, 8];
  const y = (x) => 2.0 - 1.02 * Math.cos((x / 2.3) * Math.PI * 0.5) ** 1.2;
  const at = (i, j) => {
    const [t, w] = [(i / n) * 2 - 1, (j / m) * 2 - 1];
    const half = 0.16 + 0.44 * Math.cos(t * 1.5) ** 0.8;
    const x = t * L;
    return [x, y(x) + w * w * (0.1 + half * 0.34) + Math.sin(w * 9 + i) * 0.012 * Math.abs(t), w * half + Math.sin(t * 3 + seed) * 0.03];
  };
  K.cloth(n, m, at, (i, j) => (j % 4 === 1 ? stripe : shade(cloth, 0.95 + (i % 5 === 0 ? 0.08 : 0))), { out: UP, thin: 0.014 });
  for (const s of [-1, 1]) for (let j = 0; j <= m; j += 1) {
    const p = at(s < 0 ? 0 : n, j);
    K.line([p, lerp3(p, [s * 2.3, 2.08, 0], 0.55), [s * 2.3, 2.08, 0]], 0.012, ROPE, { sides: 3, ends: false });
  }
  // The blanket he left, and a rolled jacket for a pillow.
  const by = (x, z) => y(x) + 0.05 + Math.max(0, 0.15 - Math.abs(z) * 0.1) + Math.sin(x * 7 + z * 5) * 0.022;
  K.cloth(8, 5, (i, j) => { const [x, z] = [-0.42 + (i / 8) * 1.24, ((j / 5) * 2 - 1) * 0.44]; const e = i === 0 || i === 8 || j === 0 || j === 5; return [x, by(x, z) + z * z * 0.9 - (e ? 0.05 : 0), z]; }, (i, j) => shade(red ? 0x2f3440 : 0x4a2c30, 0.9 + ((i >> 1) + j) % 2 * 0.12), { out: UP, thin: 0 });
  K.line([[-1.0, y(-1.0) + 0.17, -0.24], [-0.98, y(-0.98) + 0.2, 0], [-0.98, y(-0.98) + 0.17, 0.25]], 0.1, (t, k) => (k % 3 ? 0x3e4658 : 0x323a4a), { sides: 7, stuff: CLOTH });
  // The sea chest: boards dovetailed at the corners, strapped, rope beckets at its ends.
  const [cx, w, d, h] = [-0.12, 0.74, 0.46, 0.5];
  const board = (k) => shade([0x6a4526, 0x5a3a20][k % 2], 1);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      K.box(cx - w, 0.02 + k * 0.24, s * (d - 0.03), cx + w, 0.25 + k * 0.24, s * d, board(k), { stuff: WOOD, grain: [1, 0, 0], skip: 'nfa' });
      K.box(cx + s * (w - 0.03), 0.02 + k * 0.24, -d + 0.02, cx + s * w, 0.25 + k * 0.24, d - 0.02, board(k + 1), { stuff: WOOD, grain: [0, 0, 1], skip: 'nfd' });
    }
    for (const x of [-0.5, 0.5]) K.box(cx + x - 0.045, 0.02, s * d, cx + x + 0.045, h, s * (d + 0.014), IRON, { stuff: METAL, skip: 'na' });
    for (const z of [-1, 1]) K.box(cx + s * (w - 0.07), 0, z * (d - 0.07), cx + s * (w + 0.014), h, z * (d + 0.015), IRON, { stuff: METAL });
    K.line([[cx + s * (w + 0.01), 0.36, -0.13], [cx + s * (w + 0.06), 0.27, -0.1], [cx + s * (w + 0.07), 0.23, 0], [cx + s * (w + 0.06), 0.27, 0.1], [cx + s * (w + 0.01), 0.36, 0.13]], 0.02, ROPE, { sides: 5, ends: false });
  }
  K.box(cx - w - 0.03, h, -d - 0.03, cx + w + 0.03, h + 0.09, d + 0.03, board(0), { stuff: WOOD, grain: [1, 0, 0] });
  for (const x of [-0.5, 0.5]) K.box(cx + x - 0.045, h + 0.02, -d - 0.045, cx + x + 0.045, h + 0.104, d + 0.045, IRON, { stuff: METAL });
  K.box(cx - 0.07, h - 0.14, d, cx + 0.07, h + 0.05, d + 0.045, 0xc79a3a, { stuff: BRASS });
  K.box(cx - 0.012, h - 0.1, d + 0.045, cx + 0.012, h - 0.03, d + 0.049, 0x14100c, { stuff: DARK });
  // His boots, and a bottle rolled under.
  for (const s of [0, 1]) K.in([0.98 + s * 0.2, 0, 0.32 - s * 0.05], 0.3 + s * 0.35, () => {
    K.turn([0, 0, 0], 'y', [[0.075, 0.03], [0.07, 0.16, 0x2c2320], [0.085, 0.36, 0x362b26], [0.1, 0.4, 0x5a4432], [0.085, 0.4, 0x5a4432], [0.07, 0.3, 0x15100e]], { sides: 7, stuff: LEATHER });
    K.line([[0, 0.055, 0.02], [0, 0.06, 0.15], [0, 0.045, 0.21]], (t) => 0.07 - t * 0.02, 0x2c2320, { sides: 6, stuff: LEATHER });
  });
  K.in([1.42, 0.06, -0.24], { yaw: 0.7 + seed, pitch: Math.PI / 2 }, () => bottle(K, [0, 0, 0], 0x2f6b40));
  return pieces(K);
}

/** A bottle standing at p: glass blown a little out of true, a cork driven in it. */
function bottle(K, p, glass, h = 0.52, r = 0.07) {
  K.turn(p, 'y', [[r * 0.8, 0], [r, 0.03, glass], [r * 1.04, h * 0.5, glass], [r * 0.4, h * 0.68, shade(glass, 1.15)], [r * 0.36, h * 0.92, shade(glass, 1.2)], [r * 0.48, h * 0.93, shade(glass, 1.3)], [r * 0.46, h * 0.97, shade(glass, 1.3)]], { sides: 8, stuff: ICE });
  K.turn(p, 'y', [[r * 0.34, h * 0.96], [r * 0.38, h * 1.06, 0xb89868], [0, h * 1.07, 0xc8aa7a]], { sides: 6, stuff: SKIN.BARE });
}
/** A pewter tankard standing at p, its handle to `yaw`. */
function tankard(K, p, yaw, full = true) {
  K.in(p, yaw, () => {
    K.turn([0, 0, 0], 'y', [[0.092, 0], [0.095, 0.02, PEWTER], [0.078, 0.05, PEWTER], [0.074, 0.22, PEWTER], [0.082, 0.24, shade(PEWTER, 1.15)], [0.068, 0.24, shade(PEWTER, 1.15)], [0.066, 0.18, shade(PEWTER, 0.6)], ...(full ? [[0, 0.18, 0xe8dcc0, SKIN.BARE]] : [])], { sides: 9, stuff: BRASS });
    K.line([[0.075, 0.2, 0], [0.13, 0.19, 0], [0.145, 0.12, 0], [0.12, 0.06, 0], [0.076, 0.055, 0]], 0.012, PEWTER, { sides: 4, stuff: BRASS, ends: false });
  });
}

/** The mess table: planks on two barrels, with bottles, tankards, a fish on its dish and a candle. */
export function buildMessTable(seed = 0) {
  const [K, G] = trio(seed * 7 + 761);
  const r = (k, i = 0) => hash3(k, i, seed, 703);
  for (const s of [-1, 1]) cask(K, s * 1.44, 0, 0, 0.6, 1.13, seed + 2 + s, { sides: 12, head: false });
  // The top: a hatch cover's planks on two battens.
  const top = 1.25;
  for (let k = 0; k < 6; k++) {
    const z = -1 + (k * 2) / 6;
    const [a, b] = [-2.36 + r(k, 1) * 0.1, 2.36 - r(k, 2) * 0.1];
    const y = (r(k, 3) - 0.5) * 0.012;
    K.box(a, top - 0.075 + y, z + 0.008, b, top + y, z + 1 / 3 - 0.008, shade([0x7a5632, 0x6a4a2c, 0x82603a][k % 3], 0.92 + r(k, 4) * 0.18), { stuff: WOOD, grain: [1, 0, 0], skip: '' });
    for (const x of [-1.95, 1.95]) for (const e of [0.08, 0.25]) K.disc([x + (r(k, 5) - 0.5) * 0.04, top + y + 0.003, z + e], 'y', 0.016, 0x2a2420, { sides: 5, stuff: METAL });
  }
  for (const x of [-1.95, 1.95]) K.box(x - 0.07, top - 0.15, -0.94, x + 0.07, top - 0.078, 0.94, TIMBER[0], { stuff: ROUGH, grain: [0, 0, 1], skip: '' });
  const on = top + 0.006;
  // What they drank.
  const glass = [0x2f6b40, 0x6d3028, 0x2f6b40, 0x2c4272];
  for (const [k, [x, z]] of [[-1.56, -0.44], [-0.94, 0.44], [0.94, -0.56], [1.69, 0.31]].entries()) bottle(K, [x + (r(k, 6) - 0.5) * 0.12, on, z + (r(k, 7) - 0.5) * 0.1], glass[(k + seed) % 4], 0.52 + r(k, 8) * 0.12);
  tankard(K, [-0.44, on, -0.56], 0.6 + seed);
  tankard(K, [1.31, on, 0.66], 2.4 + seed);
  K.in([0.34, on + 0.09, 0.62], { yaw: 0.8 + seed, pitch: Math.PI / 2 }, () => tankard(K, [0, 0, 0], 0, false));
  K.of(CLOTH).face(Array.from({ length: 9 }, (_, k) => { const a = (k / 9) * TAU; const q = 0.13 + r(k, 9) * 0.08; return [0.42 + Math.cos(a) * q * 1.5, on + 0.002, 0.82 + Math.sin(a) * q * 0.7]; }), UP, 0x4e3420);
  K.of();
  // A pewter dish, the fish on it eaten down to the bones at the tail.
  K.turn([0.04, on, -0.06], 'y', [[0.2, 0], [0.33, 0.035, PEWTER], [0.32, 0.045, shade(PEWTER, 1.15)], [0.22, 0.016, shade(PEWTER, 0.9)], [0, 0.014, shade(PEWTER, 0.9)]], { sides: 14, stuff: BRASS, squash: 0.62 });
  K.line([[-0.32, 0], [-0.22, 1], [-0.08, 2], [0.06, 3]].map(([x, k]) => [0.04 + x, on + 0.075, -0.06 + Math.sin(k) * 0.02]), (t) => [0.028, 0.068, 0.078, 0.05][Math.round(t * 3)], (t, k) => (k % 3 ? 0x7d8f9a : 0xcdd8dc), { sides: 7, stuff: SKIN.BARE });
  K.line([[0.08, on + 0.075, -0.04], [0.32, on + 0.06, -0.08]], 0.009, BONES, { sides: 3, stuff: BONE });
  for (let k = 0; k < 4; k++) K.line([[0.14 + k * 0.045, on + 0.03, -0.12 + k * 0.012], [0.12 + k * 0.045, on + 0.085, -0.05], [0.14 + k * 0.045, on + 0.03, 0.0 - k * 0.008]], 0.006, BONES, { sides: 3, stuff: BONE });
  K.next().of(LEATHER);
  for (const s of [-1, 1]) K.face([[0.31, on + 0.062, -0.08], [0.4, on + 0.03, -0.08 + s * 0.09], [0.37, on + 0.05, -0.08]], UP, 0x6d7f8a);
  K.of();
  // A knife stood in the boards, ship's biscuit, a pair of dice.
  K.in([-0.3, on + 0.42, 0.34], { yaw: 0.4, pitch: Math.PI + 0.22 }, () => sword(K, { len: 0.44, wide: 0.05, grip: 0x3a2418, hilt: 0x8a6a2e }));
  for (let k = 0; k < 3; k++) K.turn([-1.42 + k * 0.13, on + (k === 1 ? 0.03 : 0), 0.2 + (k % 2) * 0.12], 'y', [[0.075, 0], [0.08, 0.02, 0xb98d55], [0.07, 0.036, 0xd0a468], [0, 0.038, 0xd6ac70]], { sides: 9, stuff: SKIN.CLAY });
  for (const [x, z, a] of [[0.72, 0.3, 0.4], [0.84, 0.42, 1.1]]) K.in([x, on, z], a + seed, () => { K.box(-0.028, 0, -0.028, 0.028, 0.056, 0.028, BONES, { stuff: BONE }); K.disc([0, 0.0565, 0], 'y', 0.009, 0x1c1714, { sides: 5, stuff: DARK }); });
  // The candle, stuck in its own wax on an upturned dish.
  K.turn([0.06, on, -0.69], 'y', [[0.14, 0], [0.15, 0.02, PEWTER], [0.06, 0.035, 0xe6dcc0, BONE], [0, 0.04, 0xe6dcc0, BONE]], { sides: 9, stuff: BRASS });
  taper(K, G, [0.06, on + 0.03, -0.69], 0.44, 0.048, [0xff8a2a, 0xffc860, 0xfff0c0], { size: 0.26, seed });
  // A bench either side, one of them with a coat thrown on it.
  for (const s of [-1, 1]) {
    K.box(-1.85, 0.68, s * 1.25 - 0.15, 1.88, 0.75, s * 1.25 + 0.15, shade(0x674729, 1 + s * 0.05), { stuff: WOOD, grain: [1, 0, 0], skip: '' });
    for (const x of [-1.5, 1.5]) for (const e of [-1, 1]) K.bar([x + Math.sign(x) * 0.1, 0, s * 1.25 + e * 0.13], [x, 0.69, s * 1.25 + e * 0.07], 0.075, 0.075, TIMBER[0], { up: [1, 0, 0], stuff: WOOD, skip: 'nf' });
    K.bar([-1.52, 0.3, s * 1.25], [1.52, 0.3, s * 1.25], 0.06, 0.09, TIMBER[1], { up: UP, stuff: WOOD });
  }
  K.cloth(5, 7, (i, j) => { const t = j / 7; const [w, d] = [0.8 + i * 0.11 + Math.sin(t * 7) * 0.03, 0.2 - Math.abs(t - 0.5) * 0.02]; const q = (t - 0.5) * 2; return [w, 0.765 - Math.max(0, Math.abs(q) - 0.42) * 0.62 + Math.sin(i * 2.4 + t * 4) * 0.012, 1.25 + Math.sign(q) * Math.min(Math.abs(q) * 0.4, d - 0.02 + Math.abs(q) * 0.03)]; }, (i) => shade(0x7c2026, 0.9 + (i % 2) * 0.14), { out: UP, thin: 0.01 });
  return pieces(K, G);
}

/** An iron gibbet cage on a post, with what is left of somebody who crossed the captain. */
export function buildGibbet(seed = 0) {
  const [K] = trio(seed * 7 + 791);
  const wood = (k) => shade(TIMBER[(k + seed) % 3], 1.05);
  // The post: a squared timber wedged with stones, its arm let through it, a sawn brace under.
  K.bar([0, 0, 0], [0, 5.22, 0], 0.25, 0.25, wood(0), { up: [0, 0, 1], to: [0.86, 0.86], stuff: ROUGH, skip: 'n', end: 0x8f7048 });
  K.bar([-0.3, 5.0, 0], [1.56, 5.06, 0], 0.17, 0.2, wood(1), { up: UP, stuff: ROUGH, end: 0x8f7048 });
  cut(K, [[0.06, 3.92], [0.2, 3.86], [0.44, 4.14], [0.8, 4.92], [0.62, 4.94], [0.34, 4.42]].reverse(), (a, b, d) => [a, b, d], -0.06, 0.06, wood(2), { stuff: ROUGH });
  for (const y of [3.98, 5.03]) for (const s of [-1, 1]) K.orb([y > 4.5 ? 0 : 0.1, y, s * (y > 4.5 ? 0.11 : 0.12)], 0.035, IRON_HI, { rows: 2, sides: 6, stuff: METAL });
  K.turn([0, 4.72, 0], 'y', [[0.15, -0.05], [0.185, -0.05, IRON], [0.185, 0.05, IRON], [0.15, 0.05, IRON]], { sides: 4, spin: 0.125, stuff: METAL });
  for (let k = 0; k < 6; k++) { const a = k * 1.05 + seed; K.chunk([Math.cos(a) * 0.22, 0.05, Math.sin(a) * 0.22], [0.15, 0.13, 0.13], shade(0x50545c, 0.86 + hash3(k, 1, seed, 704) * 0.3), { n: 8, seed: k + seed * 9, stuff: STONE }); }
  // The cage hangs a little out of true.
  K.in([1.25, 4.98, 0], { roll: 0.03 + hash3(seed, 1, 1, 705) * 0.03, pitch: 0.02, yaw: hash3(seed, 2, 1, 705) * 1.2 - 0.6 }, () => {
    chain(K, [[0, 0, 0], [0, -0.5, 0]], 0.13);
    const I = { stuff: METAL, sides: 4, ends: false };
    const rib = [[0.03, -0.5], [0.2, -0.62], [0.42, -0.86], [0.49, -1.2], [0.5, -1.9], [0.47, -2.5], [0.3, -2.86], [0.06, -2.98]];
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; K.line(rib.map(([r, y]) => [Math.cos(a) * r, y, Math.sin(a) * r]), 0.022, k % 2 ? IRON : IRON_HI, I); }
    for (const [r, y] of [[0.44, -0.88], [0.5, -1.5], [0.505, -2.1], [0.46, -2.54]]) K.turn([0, y, 0], 'y', [[r - 0.012, -0.03], [r + 0.026, -0.03, IRON], [r + 0.026, 0.03, IRON], [r - 0.012, 0.03, IRON]], { sides: 16, stuff: METAL });
    K.orb([0, -0.56, 0], [0.09, 0.07, 0.09], IRON_HI, { rows: 3, sides: 6, stuff: METAL });
    // The bones: slumped against the bars, one arm through them, his legs hanging out below.
    K.line([[0.02, -2.34, 0], [0.05, -2.1, -0.06], [0.0, -1.86, -0.08], [-0.02, -1.62, -0.03]], 0.035, shade(BONES, 0.9), { sides: 5, stuff: BONE });
    for (let k = 0; k < 5; k++) for (const s of [-1, 1]) { const y = -1.68 - k * 0.085; const w = [0.13, 0.17, 0.18, 0.17, 0.13][k]; K.line([[0, y, -0.08], [s * w, y - 0.02, -0.04], [s * w * 0.95, y - 0.05, 0.08], [s * 0.03, y - 0.06, 0.13]], 0.015, shade(BONES, 0.94 + (k % 2) * 0.08), { sides: 3, stuff: BONE, ends: false }); }
    K.line([[0.01, -1.66, 0.12], [0.02, -2.0, 0.13]], 0.022, BONES, { sides: 4, stuff: BONE });
    for (const s of [-1, 1]) {
      K.line([[0, -1.62, -0.04], [s * 0.21, -1.62, 0]], 0.02, BONES, { sides: 4, stuff: BONE });
      const elbow = s > 0 ? [0.36, -1.86, 0.14] : [-0.27, -1.98, 0.05];
      const hand = s > 0 ? [0.4, -1.6, 0.44] : [-0.2, -2.28, 0.2];
      shank(K, [s * 0.21, -1.62, 0], elbow, 0.022, BONES, 4);
      shank(K, elbow, hand, 0.018, shade(BONES, 0.95), 4);
      for (let q = 0; q < 3; q++) K.line([hand, go(hand, [s * 0.3 * (q - 1), s > 0 ? 0.6 : -0.9, 0.5], 0.09)], 0.008, BONES, { sides: 3, stuff: BONE });
      const knee = [s * 0.17, -2.42 - (s > 0 ? 0.05 : 0), 0.32];
      shank(K, [s * 0.07, -2.36, 0], knee, 0.028, BONES, 4);
      shank(K, knee, [s * 0.15, -2.98, 0.4 - (s > 0 ? 0.08 : 0)], 0.022, shade(BONES, 0.94), 4);
    }
    K.orb([0, -2.36, -0.02], [0.13, 0.08, 0.09], shade(BONES, 0.88), { rows: 3, sides: 7, stuff: BONE });
    deathHead(K, [0.04, -1.4, 0.02], 0.17, 0.35, BONES, { pitch: 0.34, roll: 0.25, jaw: true });
    // What was his coat, and the captain's black spot hung round his neck.
    for (let k = 0; k < 5; k++) K.cloth(1, 4, (i, j) => { const a = -1.9 + k * 0.42; const q = 0.2 + j * 0.03; return [Math.cos(a + i * 0.34) * q, -1.66 - j * (0.17 + hash3(k, seed, 3, 705) * 0.07), Math.sin(a + i * 0.34) * q - 0.02 + Math.sin(j * 2 + k) * 0.02]; }, (i, j) => shade(k % 2 ? 0x4c2428 : 0x3a2a34, 1.05 - j * 0.07), { thin: 0.008, out: [0, 0, -1] });
    K.line([[-0.1, -1.6, 0.1], [0, -1.78, 0.17], [0.1, -1.6, 0.1]], 0.008, ROPE, { sides: 3 });
    K.disc([0, -1.84, 0.18], [0, 0, 1], 0.075, 0xcdbf98, { sides: 10, stuff: LEATHER });
    K.disc([0, -1.84, 0.183], [0, 0, 1], 0.045, 0x15120f, { sides: 9, stuff: CLOTH });
  });
  return pieces(K);
}

/** A tattered strip of black sailcloth hung from the spar at x. */
const rag = (K, x, y, z, w, len, k) => K.cloth(2, 5, (i, j) => [x + (i / 2 - 0.5) * w * (1 - (j / 5) ** 2 * 0.55) + Math.sin(j * 1.3 + k) * 0.05, y - (j / 5) * len - (j === 5 && i !== 1 ? -0.16 : 0), z + Math.sin(j * 1.1 + k * 2 + i) * 0.06], (i, j) => shade(0x26262e, 1.1 - j * 0.05), { out: [0, 0, 1], thin: 0.012 });

/** Where the skull on a ward's frame looks from, for the den to light: the middle of each socket and how wide its eye is. */
const SKULL = { at: [0, 6.98, 0.46], r: 0.7 };
/** The skull's eyes, for the den to colour: red while the ward stands, sea-green once it has fallen. In the frame's own place. */
export function wardEyes() {
  const [, G] = trio(1);
  const { at, r } = SKULL;
  for (const s of [-1, 1]) G.orb([at[0] + s * 0.32 * r, at[1] + 0.1 * r, at[2] + 0.64 * r], [0.15 * r, 0.115 * r, 0.07 * r], 0xffffff, { rows: 5, sides: 9 });
  return G.part('glow').geo;
}

/**
 * The frame a ward hangs in: two ship's ribs driven into the rock either side of the way, a spar lashed across their
 * heads with chain hanging from it, and a skull nailed up at the middle. `span` is the clear width between the ribs
 * in metres. The curtain and the skull's light are drawn by the den.
 */
export function buildWardFrame(span, seed = 0) {
  const [K, G] = trio(seed * 7 + 821);
  const r = (k, i = 0) => hash3(k, i, seed, 706);
  const half = span / 2;
  const wood = (k) => shade(BLEACHED[Math.floor(r(k, 1) * 3)], 0.92 + r(k, 2) * 0.16);
  // Each rib of futtocks scarfed end to end, leaning in as it rises, as a ship's frame does.
  for (const s of [-1, 1]) {
    const x = (y) => s * (half + 0.4 - (Math.max(0, y) / 6) ** 2 * 0.6);
    const deep = (y) => 0.8 - (y / 6.5) * 0.2;
    const Y = [-0.1, 1.5, 3.0, 4.5, 6.1];
    const ring = (y, w = 0, z = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x(y) + a * (deep(y) / 2 + w), y, b * (0.31 + z)]);
    for (let k = 1; k < Y.length; k++) {
      // Two timbers side by side in each length, their joints broken.
      for (const e of [-1, 1]) {
        const [y0, y1] = [Y[k - 1] + (e > 0 && k > 1 ? 0.55 : 0), Math.min(6.1 + (e > 0 ? 0.28 : 0.1), Y[k] + (e > 0 ? 0.55 : 0))];
        const q = (y) => { const [a, b, c, d] = ring(y); return e < 0 ? [a, b, lerp3(b, c, 0.49), lerp3(a, d, 0.49)] : [lerp3(a, d, 0.51), lerp3(b, c, 0.51), c, d]; };
        const m = (y0 + y1) / 2;
        const o = { stuff: ROUGH };
        K.next();
        K.of(ROUGH, UP);
        K.hexa([...q(y0), ...q(m)], wood(k * 4 + e + s), { ...o, skip: 'nf' });
        K.hexa([...q(m), ...q(y1)], wood(k * 4 + e + s), { ...o, skip: 'n', end: 0xa08a68 });
        K.of();
      }
      // Treenails, their heads worn proud.
      for (const h of [0.35, 1.05]) K.orb([x(Y[k - 1] + h) + (h > 1 ? 0.18 : -0.16) * s, Y[k - 1] + h, 0.31], 0.045, 0x5a4a36, { rows: 2, sides: 6, stuff: WOOD });
    }
    for (const y of [0.9, 2.75, 4.35]) {
      const [a, b] = [ring(y - 0.09, 0.025, 0.025), ring(y + 0.09, 0.025, 0.025)];
      K.of(METAL).hexa([...a, ...b], IRON, { stuff: METAL });
      K.of();
      for (const e of [-0.22, 0.22]) K.orb([x(y) + e, y, 0.335], 0.035, IRON_HI, { rows: 2, sides: 6, stuff: METAL });
    }
    // Shells and weed at the foot.
    crust(K, (a, b) => [[x(b) + (a - 0.5) * 0.7, 0.08 + b * b * 1.2, 0.315], [0, 0, 1]], 9, 0.08, seed + (s > 0 ? 4 : 9));
    crust(K, (a, b) => [[x(b) - s * 0.39, 0.08 + b * b * 1.2, (a - 0.5) * 0.5], [-s, 0, 0]], 5, 0.07, seed + (s > 0 ? 14 : 19));
    weed(K, [x(1.1), 1.0, 0.31], { n: 5, len: 0.8, w: 0.1, wide: 0.6, seed: seed + s + 3, tones: SLIME });
    // The lashing that holds the spar: turns over it and round the rib's head.
    const [hx, hy] = [x(6.2), 6.28];
    for (let k = 0; k < 4; k++) for (const e of [-1, 1]) K.line([[hx + e * 0.36 + k * 0.03 * e, hy - 0.42 + k * 0.05, 0.32], [hx + k * 0.045 * e, hy, 0.43], [hx - e * 0.34 + k * 0.03 * e, hy + 0.36, 0.2], [hx - e * 0.36, hy + 0.3, -0.28]], 0.032, shade(ROPE, 0.9 + (k % 2) * 0.16), { sides: 4, ends: false });
    // A lamp on an iron arm, on the side a hunter comes from.
    const lx = s * (half - 0.4);
    K.line([[x(4.35) - s * 0.3, 4.28, 0.36], [lx + s * 0.1, 4.44, 0.6], [lx, 4.4, 0.75], [lx, 4.26, 0.78]], 0.032, IRON, { sides: 5, stuff: METAL });
    K.line([[x(3.8) - s * 0.3, 3.86, 0.34], [lx + s * 0.16, 4.22, 0.52]], 0.024, IRON, { sides: 4, stuff: METAL });
    shipLamp(K, G, [lx, 4.28, 0.75], 0.86, [0xff9a30, 0xffb040, 0xffd890], { metal: 0x9a7a30, sides: 6 });
    for (const [k, [o, l]] of [[0.52, 1.5], [0.86, 0.9]].entries()) rag(K, s * (half + 1.05 - o * 1.9 - 0.4), 6.02, -0.24, 0.3, l, k + seed + s);
  }
  // The spar, a topmast once: round, checked with age, banded at its ends.
  const w = half + 1.2;
  K.turn([-w, 6.3, 0.02], 'x', [[0.24, 0], [0.29, w * 0.5, wood(30)], [0.3, w * 1.3, wood(31)], [0.23, w * 2, wood(32)], [0, w * 2 + 0.03, 0xa08a68, END]], { sides: 10, stuff: ROUGH, grain: 'along' });
  K.disc([-w, 6.3, 0.02], [-1, 0, 0], 0.24, 0xa08a68, { sides: 10, stuff: END });
  for (const x of [-w + 0.2, w - 0.2, -half * 0.45, half * 0.45]) K.turn([x, 6.3, 0.02], 'x', [[0.24, -0.06], [0.315, -0.06, IRON], [0.315, 0.06, IRON], [0.24, 0.06, IRON]], { sides: 10, stuff: METAL });
  // Chain in loops under it.
  const loops = Math.max(2, Math.round(span / 2.8));
  for (let k = 0; k < loops; k++) {
    const [a, b] = [-half + 0.45 + ((span - 0.9) * k) / loops, -half + 0.45 + ((span - 0.9) * (k + 1)) / loops];
    chain(K, sag([a, 6.03, 0.02], [b, 6.03, 0.02], 0.62 + r(k, 7) * 0.24, 9), 0.25);
  }
  // The board from her name plate, and the skull nailed up on it.
  sawn(K, [[-0.92, 6.24], [0.88, 6.2], [0.94, 7.02], [0.8, 7.16], [0.84, 7.72], [0.3, 7.82], [0.12, 7.7], [-0.34, 7.84], [-0.86, 7.7], [-0.8, 7.2], [-0.95, 7.06]], (a, b, d) => [a, b, d], 0.24, 0.32, mix(BLEACHED[0], 0x6a2024, 0.45), { stuff: ROUGH });
  for (const y of [6.62, 7.12, 7.5]) K.of(DARK).face([[-0.84, y, 0.323], [0.83, y + 0.01, 0.323], [0.83, y + 0.03, 0.323], [-0.84, y + 0.02, 0.323]], [0, 0, 1], 0x241a16);
  K.of();
  for (const s of [-1, 1]) shank(K, [s * 0.7, 6.36, 0.4], [-s * 0.66, 7.34, 0.4], 0.055, shade(BONES, 0.92), 5);
  deathHead(K, SKULL.at, SKULL.r, 0, BONES);
  for (const [x, y] of [[-0.78, 6.36], [0.78, 6.34], [-0.72, 7.58], [0.72, 7.56]]) K.orb([x, y, 0.325], 0.04, IRON_HI, { rows: 2, sides: 6, stuff: METAL });
  K.rod([0.02, 7.44, 0.62], [0.03, 7.5, 0.86], [0.03, 0.045], IRON, { sides: 5, stuff: METAL });
  return pieces(K, G);
}
