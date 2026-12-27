import { hash3, shade } from '../engine/voxel.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { IRON_C, IRON_DARK, ROPE_C, lantern } from './furnish.js';
import { windowSet } from './houseKit.js';
import { Wall, block, go, plaster, timber } from './falenstineKit.js';
import { bale, stalks } from './stableKit.js';

/**
 * The Gilantre riding stable's house: the walls with their doors, windows and lanterns (they stay up while a hunter is
 * inside), and the roof with its hay-loft dormer, cupola and chimney stack (it lifts off). What is inside is in
 * ridingInterior.js, the yard and the paddock in ridingYard.js, and where it all stands in ridingStable.js.
 */
export const RIDING = {
  width: 16,
  depth: 8,
  plinth: 1,
  eave: 3.6,
  ridge: 6.6,
  /** Half the main doorway's width, and its height. */
  door: 1.25,
  doorTop: 2.75,
  /** Where the stall fronts cross the building, and the three stalls' centres. */
  stallFront: -4,
  stalls: [-3.2, 0, 3.2],
  /** The office ends and the feed room begins at these x. */
  office: -4.8,
  feed: 4.8,
  /** The floor inside stands this far above the ground. */
  floor: 0.0625,
};

/** The paddock: centre in stable space, half sizes, and its gate on the front (+z) side. */
export const PADDOCK = { x: -18.5, z: -1.5, hw: 6.5, hd: 5.5, gate: 1.2 };

/** Shuttered windows along the front (centres), and the office's two leaded windows. */
const WINDOWS = [-3.75, 3.75, 6.4];
const LEADED = [-7.0, -5.6];
const WIN = { half: 0.5, lead: 0.3125, y0: 1.375, y1: 2.375 };
export const CUPOLA = { half: 0.75, base: 7.0, frieze: 7.75, eave: 7.875, apex: 8.55 };

const UP = [0, 1, 0];
export const OAK = 0x4e3322;
export const OAK2 = 0x5f4029;
export const GREEN = 0x316343;
export const RUBBLE = [0x8d8678, 0x9a9384, 0x7f7a6e, 0xa39c8d];
export const DRESSED = 0xb7ae9e;
const PLASTER = 0xe9dfc8;
const SLATE = [0x4a5160, 0x535b6a, 0x444a58, 0x5b6372];
const COPPER = 0x5aa892;
const WHITE = 0xece6d6;
const [HW, D] = [RIDING.width / 2, RIDING.depth];
/** The top of the walls' plate: the roof lies on it. */
const PLATE = 3.44;

/** A wrought curl: a line wound in on itself, in the plane of `u` and up. */
export function curl(K, o, u, r, turns = 1.2, thick = 0.014) {
  const n = Math.round(turns * 9);
  K.line(Array.from({ length: n + 1 }, (_, k) => {
    const [a, q] = [(k / n) * turns * Math.PI * 2, r * (1 - (k / n) * 0.72)];
    return go(go(o, u, Math.cos(a) * q), UP, Math.sin(a) * q);
  }), thick, IRON_C, { sides: 4, stuff: SKIN.IRON });
}

/** An iron arm out of a wall at `o` along `out`, on a curved stay with a curl under it. */
export function bracket(K, o, out, reach, drop = 0.34) {
  const at = (d, y) => go(go(o, out, d), UP, y);
  K.bar(at(-0.01, 0), at(reach, 0), 0.04, 0.045, IRON_DARK, { up: UP, stuff: SKIN.IRON });
  K.line(Array.from({ length: 7 }, (_, k) => at(0.01 + (reach * 0.72 * k) / 6, -drop * Math.max(0, Math.cos((k / 6) * 1.5708)) ** 0.8)), 0.017, IRON_DARK, { sides: 4, stuff: SKIN.IRON });
  curl(K, at(reach * 0.26, -drop * 0.34), out, drop * 0.2);
}

/** A ledged leaf of upright boards about x = 0 with its foot at y 0 and its back at z 0: a frame, braces in two panels, straps. */
export function leaf(K, w, h, color, { frame = shade(color, 1.18), boards = 6, rails = [0, 0.5, 1], t = 0.05 } = {}) {
  const x = w / 2;
  K.boards([x - 0.02, 0.02, t], [0, h - 0.04, 0], [-w + 0.04, 0, 0], boards, t, (k) => shade(color, 0.92 + hash3(k, boards, 7, 720) * 0.14), { warp: 0.002, skip: 'cnf' });
  const f = t + 0.045;
  for (const s of [-1, 1]) K.box(s * x, 0, 0, s * (x - 0.12), h, f, frame, { stuff: SKIN.WOOD, grain: 'y', skip: 'a' });
  const ys = rails.map((r) => r * (h - 0.16));
  for (const y of ys) K.box(-x + 0.12, y, t - 0.01, x - 0.12, y + 0.16, f, frame, { stuff: SKIN.WOOD, grain: 'x', skip: 'abd' });
  for (let k = 1; k < ys.length; k++) for (const s of [-1, 1]) K.bar([-s * (x - 0.14), ys[k - 1] + 0.18, t + 0.018 + s * 0.003], [s * (x - 0.14), ys[k] - 0.02, t + 0.018 + s * 0.003], 0.09, 0.035, shade(frame, 0.94), { up: [0, 0, 1], stuff: SKIN.WOOD, skip: 'nf' });
}

/* ----------------------------------------- the walls ----------------------------------------- */

/** Each wall from without and from within, with where x (or z) falls along it, and the openings cut in both. */
function walls() {
  const [o, i] = [0.07, 0.2];
  const L = {
    front: [new Wall([-HW, 0, -o], [1, 0, 0], HW * 2), (x) => x + HW, new Wall([HW - i, 0, -i], [-1, 0, 0], (HW - i) * 2), (x) => HW - i - x],
    back: [new Wall([HW, 0, -D + o], [-1, 0, 0], HW * 2), (x) => HW - x, new Wall([-HW + i, 0, -D + i], [1, 0, 0], (HW - i) * 2), (x) => x + HW - i],
    right: [new Wall([HW - o, 0, 0], [0, 0, -1], D), (z) => -z, new Wall([HW - i, 0, -D + i], [0, 0, 1], D - i * 2), (z) => z + D - i],
    left: [new Wall([-HW + o, 0, -D], [0, 0, 1], D), (z) => z + D, new Wall([-HW + i, 0, -i], [0, 0, -1], D - i * 2), (z) => -i - z],
  };
  const cut = (side, a, b, y0, y1) => {
    for (const k of [0, 2]) {
      const l = [L[side][k + 1](a), L[side][k + 1](b)].sort((p, q) => p - q);
      L[side][k].hole(l[0], y0, l[1], y1);
    }
  };
  cut('front', -RIDING.door, RIDING.door, 0, RIDING.doorTop);
  for (const c of WINDOWS) cut('front', c - WIN.half, c + WIN.half, WIN.y0, WIN.y1);
  for (const c of LEADED) cut('front', c - WIN.lead, c + WIN.lead, WIN.y0, WIN.y1);
  for (const c of RIDING.stalls) cut('back', c - 0.375, c + 0.375, 2.875, 3.25);
  return L;
}

/** A row of coping stones along the top of a plinth. */
function coping(K, x0, z0, x1, z1, y, h = 0.08) {
  const long = x1 - x0 > z1 - z0;
  const n = Math.max(1, Math.round((long ? x1 - x0 : z1 - z0) / 1.05));
  K.of(SKIN.STONE);
  for (let k = 0; k < n; k++) {
    const [a, b] = [k / n, (k + 1) / n];
    const g = 0.004;
    const c = shade(DRESSED, 0.94 + hash3(k, Math.round(x0 * 3 + z0 * 5), 1, 721) * 0.12);
    if (long) K.box(x0 + (x1 - x0) * a + g, y, z0, x0 + (x1 - x0) * b - g, y + h, z1, c, { skip: (k ? 'd' : '') + (k < n - 1 ? 'b' : '') });
    else K.box(x0, y, z0 + (z1 - z0) * a + g, x1, y + h, z0 + (z1 - z0) * b - g, c, { skip: (k ? 'a' : '') + (k < n - 1 ? 'c' : '') });
  }
  K.of();
}

function plinths(K) {
  const o = { row: 0.23, long: 0.52, out: 0.03, mortar: 0x5f594f };
  const [a, b, y] = [0.125, 0.3, 0.93];
  for (const s of [-1, 1]) {
    const [x0, x1] = s < 0 ? [-HW - a, -RIDING.door - 0.22] : [RIDING.door + 0.22, HW + a];
    K.masonry(x0, 0, -b, x1, y, a, RUBBLE, o);
    coping(K, x0 - 0.03, -b - 0.03, x1 + (s > 0 ? 0.03 : 0), a + 0.04, y);
    const [p, q] = s < 0 ? [-HW - a, -HW + b] : [HW - b, HW + a];
    K.masonry(p, 0, -D + b, q, y, -b, RUBBLE, { ...o, sides: 'xX' });
    coping(K, p - 0.035, -D + b + 0.03, q + 0.035, -b - 0.03, y);
  }
  K.masonry(-HW - a, 0, -D - a, HW + a, y, -D + b, RUBBLE, o);
  coping(K, -HW - a - 0.03, -D - a - 0.04, HW + a + 0.03, -D + b + 0.03, y);
}

function frames(K) {
  const L = walls();
  const y0 = 1;
  const top = PLATE - 0.2;
  for (const side of Object.values(L)) for (const k of [0, 2]) plaster(K, side[k], y0, top + 0.02, k ? shade(PLASTER, 0.95) : PLASTER);
  /** A timber on both faces of a wall, or on its outside only. */
  const T = (side, a, b, w = 0.24, both = true, c = OAK) => {
    const [out, lo, inn, li] = L[side];
    timber(K, out, [lo(a[0]), a[1]], [lo(b[0]), b[1]], w, 0.07, c);
    if (both) timber(K, inn, [Math.max(0, Math.min(inn.len, li(a[0]))), a[1]], [Math.max(0, Math.min(inn.len, li(b[0]))), b[1]], w, 0.05, c);
  };
  const rail = (side, y, spans) => {
    for (const [a, b] of spans) T(side, [a, y], [b, y], 0.22);
  };
  const dj = RIDING.door + 0.2;
  const front = [[-HW, -dj], [dj, HW]];
  rail('front', y0 + 0.11, front);
  rail('front', 2.62, front);
  for (const side of ['back', 'left', 'right']) {
    const span = side === 'back' ? [[-HW, HW]] : [[-D, 0]];
    rail(side, y0 + 0.11, span);
    rail(side, 2.62, span);
  }
  const end = HW - 0.13;
  for (const x of [-end, RIDING.office, RIDING.feed, end]) T('front', [x, y0], [x, top + 0.02], 0.26, true, OAK2);
  const back = [-end, RIDING.office, -1.6, 1.6, RIDING.feed, end];
  for (const x of back) T('back', [x, y0], [x, top + 0.02], 0.26, true, OAK2);
  for (let k = 1; k < back.length; k++) {
    const [a, b] = [back[k - 1] + 0.16, back[k] - 0.16];
    T('back', [a, 1.24], [b, 2.5], 0.15, false);
    T('back', [a, 2.5], [b, 1.24], 0.15, false);
  }
  const zs = [-D + 0.13, (-D * 2) / 3, -D / 3, -0.13];
  for (const side of ['left', 'right']) {
    for (const z of zs) T(side, [z, y0], [z, top + 0.02], 0.26, true, OAK2);
    for (let k = 1; k < zs.length; k++) if (side === 'right' || k !== 2) {
      const [a, b] = [zs[k - 1] + 0.16, zs[k] - 0.16];
      T(side, [a, 1.24], [b, 2.5], 0.15, false);
      T(side, [a, 2.5], [b, 1.24], 0.15, false);
    }
  }
  // The plate they all carry, its scarf joints pegged, and the doorway's posts and head.
  K.of(SKIN.WOOD);
  for (const z of [-0.12, -D + 0.12]) K.box(-HW - 0.1, top, z - 0.15, HW + 0.1, PLATE, z + 0.15, OAK, { grain: 'x' });
  for (const s of [-1, 1]) K.box(s * (HW + 0.03), top, -D + 0.27, s * (HW - 0.27), PLATE, -0.27, OAK, { grain: 'z', skip: 'ac' });
  for (const s of [-1, 1]) {
    K.box(s * RIDING.door, 0, -0.34, s * (RIDING.door + 0.25), RIDING.doorTop, 0.1, OAK2, { grain: 'y', skip: 'nf' });
    K.box(s * (RIDING.door - 0.02), 0, -0.38, s * (RIDING.door + 0.29), 0.16, 0.15, DRESSED, { stuff: SKIN.STONE, skip: 'n' });
  }
  K.box(-RIDING.door - 0.38, RIDING.doorTop, -0.36, RIDING.door + 0.38, 3.02, 0.125, OAK, { grain: 'x' });
  K.of();
  // The barred vents high in the stalls.
  const [w, l] = L.back;
  for (const c of RIDING.stalls) {
    const [a, b] = [l(c + 0.375), l(c - 0.375)];
    for (const [p, q, y, h] of [[a - 0.05, b + 0.05, 2.82, 0.055], [a - 0.05, b + 0.05, 3.25, 0.055]]) block(K, w, p, q, y, y + h, -0.14, 0.04, OAK2, { stuff: SKIN.WOOD, skip: '' });
    for (const p of [a - 0.05, b]) block(K, w, p, p + 0.05, 2.875, 3.25, -0.14, 0.04, OAK2, { stuff: SKIN.WOOD, grain: UP, skip: 'nf' });
    for (let k = 1; k < 5; k++) K.bar(w.at(a + (0.75 * k) / 5, 2.87, -0.05), w.at(a + (0.75 * k) / 5, 3.255, -0.05), 0.04, 0.04, IRON_DARK, { stuff: SKIN.IRON, skip: 'nf' });
  }
  return L;
}

function chimneyFoot(K) {
  K.masonry(-8.875, 0.3, -4.875, -HW, 3.36, -3.125, RUBBLE.map((c) => shade(c, 1.05)), { row: 0.27, long: 0.46, out: 0.02, mortar: 0x6a645b, sides: 'xzZ' });
  K.of(SKIN.STONE);
  K.box(-8.93, 0, -4.93, -HW, 0.32, -3.07, shade(DRESSED, 0.92));
  // Weathered shoulders up to the stack.
  K.hexa([[-8.92, 3.34, -4.92], [-HW, 3.34, -4.92], [-HW, 3.34, -3.08], [-8.92, 3.34, -3.08], [-8.92, 3.42, -4.92], [-HW, 3.42, -4.92], [-HW, 3.42, -3.08], [-8.92, 3.42, -3.08]], DRESSED, { skip: 'n' });
  K.next();
  K.hexa([[-8.9, 3.42, -4.9], [-HW, 3.42, -4.9], [-HW, 3.42, -3.1], [-8.9, 3.42, -3.1], [-8.74, 3.72, -4.62], [-8.1, 3.72, -4.62], [-8.1, 3.72, -3.38], [-8.74, 3.72, -3.38]], shade(DRESSED, 0.94), { skip: 'n' });
  K.of();
}

/** The great doors slid open on their track, the lanterns, the windows, the bench, the sign's arm and the ivy. */
function front(K, G, W, L, seed) {
  const both = (at, fn) => K.in(at, 0, () => G.in(at, 0, fn));
  for (const s of [-1, 1]) K.in([s * 2, 0.06, 0.15], 0, () => {
    leaf(K, 1.24, 2.75, GREEN);
    for (const x of [-0.42, 0.42]) {
      K.box(x - 0.035, 2.3, 0.095, x + 0.035, 3.0, 0.12, IRON_C, { stuff: SKIN.IRON, grain: 'y' });
      K.turn([x, 2.985, 0.085], 'z', [[0, -0.05], [0.075, -0.05, IRON_C], [0.09, -0.03, IRON_C], [0.09, 0.02, IRON_C], [0.03, 0.045, IRON_DARK], [0, 0.05, IRON_DARK]], { sides: 9, stuff: SKIN.IRON, smooth: false });
      for (const y of [2.38, 2.62]) K.orb([x, y, 0.122], 0.016, IRON_DARK, { rows: 3, sides: 5, stuff: SKIN.IRON });
    }
    K.line([[-s * 0.56, 1.1, 0.09], [-s * 0.56, 1.12, 0.17], [-s * 0.56, 1.42, 0.17], [-s * 0.56, 1.44, 0.09]], 0.02, IRON_DARK, { sides: 5, stuff: SKIN.IRON });
  });
  K.box(-2.82, 2.9, 0.19, 2.82, 2.965, 0.235, IRON_DARK, { stuff: SKIN.IRON });
  for (const x of [-2.6, -1.3, 0, 1.3, 2.6]) K.box(x - 0.035, 2.86, 0.1, x + 0.035, 2.99, 0.2, IRON_C, { stuff: SKIN.IRON, skip: 'a' });
  for (const x of [-2.84, 2.8]) K.box(x, 2.9, 0.17, x + 0.045, 3.09, 0.3, IRON_C, { stuff: SKIN.IRON });
  for (const [x, y, z, r] of [[0, 3.16, 0.1, 0.47], [RIDING.office, 3.05, 0, 0.36], [RIDING.feed, 3.05, 0, 0.36]]) {
    bracket(K, [x, y, z], [0, 0, 1], r, 0.3);
    both([x, y - 0.6, z + r - 0.05], () => lantern(K, G, { w: 0.3, h: 0.5 }));
  }
  const [out, lo, inn, li] = L.front;
  WINDOWS.forEach((c, k) => {
    windowSet(K, W, out, lo(c - WIN.half), WIN.y0, WIN.half * 2, WIN.y1 - WIN.y0, { frame: OAK2, shutters: GREEN, flowers: true, cross: [2, 2], deep: 0.07, seed: seed + k, wood: shade(GREEN, 0.92), glass: 0xffdca2 });
    windowSet(K, W, inn, li(c + WIN.half), WIN.y0, WIN.half * 2, WIN.y1 - WIN.y0, { frame: OAK2, cross: [2, 2], deep: 0.06, glass: 0xffdca2 });
  });
  LEADED.forEach((c, k) => {
    const [w, h] = [WIN.lead * 2, WIN.y1 - WIN.y0];
    for (const [wall, l, flowers] of [[out, lo(c - WIN.lead), k === 1], [inn, li(c + WIN.lead), false]]) {
      windowSet(K, W, wall, l, WIN.y0, w, h, { frame: OAK2, cross: [1, 0], deep: 0.07, flowers, seed: seed + 9, wood: shade(GREEN, 0.92), glass: 0xffdca2 });
      // Quarries: leads crossing at a slant.
      for (let q = -3; q < 5; q++) for (const s of [-1, 1]) {
        const at = (t) => q * 0.25 + (s > 0 ? t : 1 - t) * h;
        const [t0, t1] = [0, 1].map((e) => Math.max(0, Math.min(1, s > 0 ? (e * w - q * 0.25) / h : 1 - (e * w - q * 0.25) / h)));
        const [a, b] = [Math.min(t0, t1), Math.max(t0, t1)];
        if (b - a < 0.06) continue;
        K.bar(wall.at(l + at(a), WIN.y0 + a * h, -0.058), wall.at(l + at(b), WIN.y0 + b * h, -0.058), 0.014, 0.014, 0x3a3a3e, { up: wall.n, stuff: SKIN.IRON, skip: 'nf' });
      }
    }
  });
  bench(K, -5.575, 0.33, 1.2);
  bracket(K, [7.875, 3.1, 0], [0, 0, 1], 1.48, 0.56);
  K.orb([7.875, 3.1, 1.5], 0.05, 0xd9a843, { rows: 4, sides: 7, stuff: SKIN.BRASS });
  for (const z of [0.455, 1.195]) K.chain([[7.875, 3.08, z], [7.875, 2.85, z]], 0.07, IRON_C);
  ivy(K, seed);
}

/** A plank bench along x, its seat at 0.5. */
export function bench(K, x, z, w, { y = 0, wood = 0x7a4e2c } = {}) {
  K.boards([x - w / 2, y + 0.5, z + 0.18], [w, 0, 0], [0, 0, -0.36], 2, 0.05, (k) => shade(wood, 0.96 + k * 0.08), { warp: 0.002 });
  for (const s of [-1, 1]) {
    const q = x + s * (w / 2 - 0.12);
    for (const e of [-1, 1]) K.bar([q + s * 0.03, y, z + e * 0.15], [q, y + 0.46, z + e * 0.09], 0.07, 0.06, shade(wood, 0.8), { up: [1, 0, 0], stuff: SKIN.WOOD, skip: 'nf' });
    K.box(q - 0.03, y + 0.38, z - 0.15, q + 0.03, y + 0.455, z + 0.15, shade(wood, 0.8), { stuff: SKIN.WOOD });
  }
  K.bar([x - w / 2 + 0.12, y + 0.24, z], [x + w / 2 - 0.12, y + 0.24, z], 0.05, 0.07, shade(wood, 0.86), { up: UP, stuff: SKIN.WOOD, skip: 'nf' });
}

/** A few pointed leaves lying against a wall about `c`, facing `n`. */
function leaves(K, c, n, count, spread, seed, size = 0.1) {
  const greens = [0x3f6a2e, 0x4f7f3a, 0x5a8c40, 0x35602a];
  const u = [n[2], 0, -n[0]];
  K.of(SKIN.LEAF);
  for (let k = 0; k < count; k++) {
    const q = (i) => hash3(k, i, seed, 722);
    const a = q(1) * Math.PI * 2;
    const o = go(go(go(c, u, (q(2) - 0.5) * spread), UP, (q(3) - 0.5) * spread), n, 0.01 + q(4) * 0.05);
    const s = size * (0.7 + q(5) * 0.6);
    const d = go(go([0, 0, 0], u, Math.cos(a)), UP, Math.sin(a) * 0.8 - 0.35);
    const e = go(go([0, 0, 0], u, -Math.sin(a)), UP, Math.cos(a) * 0.8);
    K.next();
    K.face([o, go(go(go(o, d, s * 0.5), e, s * 0.42), n, 0.03), go(go(o, d, s), n, 0.012), go(go(go(o, d, s * 0.5), e, -s * 0.42), n, 0.03)], go(n, UP, 0.5), greens[k % 4], { rims: [0, 0, 0, 0] });
  }
  K.of();
}

/** Ivy climbing the right-hand corner, over the plinth and up the plaster. */
function ivy(K, seed) {
  const at = (t) => [7.62 + Math.sin(t * 7) * 0.09, 0.02 + t * 3.1, t * 3.1 < 1.02 ? 0.17 : 0.02];
  K.line(Array.from({ length: 16 }, (_, k) => at(k / 15)), (t) => 0.022 - t * 0.012, 0x4a3a22, { sides: 4, stuff: SKIN.WOOD });
  for (let k = 0; k < 24; k++) leaves(K, at(0.07 + (k / 23) * 0.93), [0, 0, 1], k < 16 ? 7 : 5, 0.4 - k * 0.007, seed + k, 0.13);
}

/* ----------------------------------------- the roof ----------------------------------------- */

const PITCH = (RIDING.ridge - RIDING.eave) / (D / 2);
/** The boards' height over z on the main roof, and over x on the dormer's. */
const roofY = (z) => RIDING.eave - 0.06 + (D / 2 - Math.abs(z + D / 2)) * PITCH;
const DORMER = { half: 1.5, apex: 6.4, pitch: 0.9, out: 1.78 };
const dormerY = (x) => DORMER.apex - Math.abs(x) * DORMER.pitch;
const TILE = { stuff: SKIN.STONE, row: 0.37, wide: 0.4, thick: 0.035 };

/** Saddle tiles nose to tail along a ridge from `a` to `b`, `u` across it. */
function ridge(K, a, b, u, slope, color) {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const f = [(b[0] - a[0]) / len, 0, (b[2] - a[2]) / len];
  const n = Math.max(1, Math.round(len / 0.55));
  const q = 0.17;
  K.of(SKIN.STONE, f);
  for (let k = 0; k < n; k++) {
    K.next();
    const up = 0.055 + (k % 2) * 0.012;
    const P = (t, s) => go(go(go(a, f, len * t), u, s * q), UP, up - Math.abs(s) * q * slope);
    const [t0, t1] = [k / n, Math.min(1, (k + 1.05) / n)];
    const c = shade(color, 0.94 + (k % 3) * 0.05);
    for (const s of [-1, 1]) K.face([P(t0, 0), P(t1, 0), P(t1, s), P(t0, s)], go(UP, u, s), c, { rims: [1, 1, 1, 1] });
    for (const [t, o] of [[t0, -1], [t1, 1]]) K.face([P(t, -1), P(t, 1), P(t, 0)], go([0, 0, 0], f, o), shade(c, 0.7));
  }
  K.of();
}

/** A turned finial on a ridge's end. */
function finial(K, at) {
  K.turn(at, 'y', [[0.06, 0], [0.05, 0.3, OAK2], [0.1, 0.34, OAK2], [0.1, 0.4, OAK2], [0.06, 0.44, OAK], [0.13, 0.56, OAK2], [0.11, 0.68, OAK2], [0, 0.84, OAK2]], { sides: 8, stuff: SKIN.WOOD });
}

function mainRoof(K, seed) {
  const [ex, z0, zr] = [8.5, 0.75, -D / 2];
  const eave = roofY(z0);
  const top = roofY(zr);
  const w = DORMER.half;
  // The front slope in three: beside the dormer down to the eaves, and over it only what shows past its valleys.
  for (const [a, b, s] of [[-ex, -w, 1], [w, ex, 2]]) K.tiles([a, eave, z0], [b, eave, z0], [b, top, zr], [a, top, zr], SLATE, { ...TILE, seed: seed + s });
  const zm = (z0 + zr) / 2;
  K.tiles([-w, roofY(zm), zm], [w, roofY(zm), zm], [w, top, zr], [-w, top, zr], SLATE, { ...TILE, seed: seed + 3, hole: (p) => p[1] < dormerY(p[0]) - 0.5 });
  const zb = -D - z0;
  K.tiles([ex, eave, zb], [-ex, eave, zb], [-ex, top, zr], [ex, top, zr], SLATE, { ...TILE, seed: seed + 4 });
  // Its boards from below, the fascias and the rafters' tails.
  K.of(SKIN.WOOD, [1, 0, 0]);
  for (const [a, b, z] of [[-ex, -w, z0], [w, ex, z0], [-ex, ex, zb]]) {
    K.next();
    const zi = z > zr ? -0.05 : -D + 0.05;
    K.face([[a, eave - 0.07, z], [b, eave - 0.07, z], [b, roofY(zi) - 0.07, zi], [a, roofY(zi) - 0.07, zi]], [0, -1, 0], 0x5a4030);
    K.box(a, eave - 0.13, z - 0.02, b, eave + 0.01, z + 0.02, OAK, { grain: 'x', skip: 'f' });
    const n = Math.round((b - a) / 0.8);
    for (let k = 0; k < n; k++) {
      const x = a + ((b - a) * (k + 0.5)) / n;
      const e = z > zr ? 1 : -1;
      K.bar([x, eave - 0.11 + PITCH * 0.08, z - e * 0.08], [x, roofY(zi) - 0.13, zi], 0.09, 0.11, OAK2, { up: UP, stuff: SKIN.WOOD, skip: 'f' });
    }
  }
  K.of();
  for (const s of [-1, 1]) for (const z of [z0, zb]) K.bar([s * (ex + 0.03), eave - 0.05, z], [s * (ex + 0.03), top - 0.05, zr], 0.07, 0.25, OAK, { up: UP, stuff: SKIN.WOOD });
  for (const s of [-1, 1]) for (const z of [z0, zb]) {
    // The soffit out beyond the gable.
    K.next();
    K.of(SKIN.WOOD).face([[s * ex, eave - 0.07, z], [s * 7.9, eave - 0.07, z], [s * 7.9, top - 0.07, zr], [s * ex, top - 0.07, zr]], [0, -1, 0], 0x5a4030);
  }
  K.of();
  ridge(K, [-ex, top + 0.03, zr], [-0.7, top + 0.03, zr], [0, 0, 1], PITCH, 0x3a404c);
  ridge(K, [0.7, top + 0.03, zr], [ex, top + 0.03, zr], [0, 0, 1], PITCH, 0x3a404c);
  finial(K, [ex - 0.02, top - 0.1, zr]);
}

function gables(K) {
  for (const s of [-1, 1]) {
    const wall = s > 0 ? new Wall([HW - 0.07, 0, 0], [0, 0, -1], D) : new Wall([-HW + 0.07, 0, -D], [0, 0, 1], D);
    const half = (y) => Math.max(0, (roofY(-D / 2) - 0.07 - y) / PITCH);
    const top = roofY(-D / 2) - 0.07;
    if (s > 0) for (const l of [3.34, 4.14]) wall.hole(l, 5.42, l + 0.52, 5.86);
    plaster(K, wall, PLATE - 0.02, top, PLASTER, { shape: (y, e) => D / 2 + (e ? 1 : -1) * half(y) });
    timber(K, wall, [0.34, 3.55], [D - 0.34, 3.55], 0.2, 0.07, OAK);
    timber(K, wall, [D / 2, 3.6], [D / 2, top - 0.05], 0.24, 0.08, OAK2);
    timber(K, wall, [D / 2 - 1.42, 5.3], [D / 2 + 1.42, 5.3], 0.2, 0.07, OAK);
    for (const e of [-1, 1]) {
      timber(K, wall, [D / 2 + e * 2.6, 3.62], [D / 2 + e * 0.1, 5.2], 0.17, 0.05, OAK);
      timber(K, wall, [D / 2 + e * 3.35, top - 0.15 - 3.35 * PITCH], [D / 2 + e * 0.05, top - 0.15], 0.2, 0.06, OAK2);
    }
    if (s > 0) for (const l of [3.34, 4.14]) for (let k = 0; k < 4; k++) {
      const y = 5.42 + k * 0.11;
      K.next();
      K.of(SKIN.WOOD, wall.u);
      K.face([wall.at(l, y, 0.02), wall.at(l + 0.52, y, 0.02), wall.at(l + 0.52, y + 0.125, -0.07), wall.at(l, y + 0.125, -0.07)], [1, 0.8, 0], shade(OAK2, 1.12));
      K.face([wall.at(l, y - 0.025, 0.02), wall.at(l + 0.52, y - 0.025, 0.02), wall.at(l + 0.52, y, 0.02), wall.at(l, y, 0.02)], wall.n, OAK2);
    }
    K.of();
  }
  // Tie beams and the loft's boards, seen from the door.
  for (const x of [RIDING.office, -1.6, 1.6, RIDING.feed]) K.box(x - 0.12, 3.1, -D + 0.25, x + 0.12, 3.36, -0.25, OAK, { stuff: SKIN.WOOD, grain: 'z', skip: 'acf' });
  K.boards([-HW + 0.25, RIDING.eave - 0.02, -D + 0.25], [HW * 2 - 0.5, 0, 0], [0, 0, D - 0.5], 18, 0.03, (k) => shade(0x6a4a32, 0.9 + hash3(k, 1, 3, 723) * 0.2), { warp: 0, skip: 'bcdnf' });
}

function dormer(K, seed) {
  const w = DORMER.half;
  const wall = new Wall([-w, 0, -0.07], [1, 0, 0], w * 2).hole(w - 0.6, 3.86, w + 0.6, 5.35);
  plaster(K, wall, PLATE - 0.02, 4.92, PLASTER);
  plaster(K, wall, 4.92, 6.3, PLASTER, { shape: (y, e) => w + (e ? 1 : -1) * Math.min(w, (6.27 - y) / DORMER.pitch) });
  const T = (a, b, tw = 0.22, c = OAK) => timber(K, wall, [w + a[0], a[1]], [w + b[0], b[1]], tw, 0.07, c);
  T([-w, 3.66], [w, 3.66], 0.42);
  for (const s of [-1, 1]) {
    T([s * (w - 0.11), 3.86], [s * (w - 0.11), 5.05], 0.22, OAK2);
    T([s * 0.71, 3.86], [s * 0.71, 5.58], 0.2, OAK2);
    T([s * 0.8, 4.86], [s * (w - 0.2), 4.86], 0.17);
  }
  T([-0.92, 5.47], [0.92, 5.47], 0.22);
  T([0, 5.58], [0, 6.15], 0.2, OAK2);
  for (const s of [-1, 1]) {
    const x = s * w;
    const ze = -(4.9 - roofY(0)) / PITCH;
    K.next();
    K.of(SKIN.PLASTER).face([[x, roofY(-0.02) - 0.05, -0.02], [x, 4.95, -0.02], [x, 4.95, ze - 0.1]], [s, 0, 0], shade(PLASTER, 0.94));
    K.of(SKIN.WOOD).box(x - s * 0.05, 4.72, ze, x + s * 0.05, 4.92, -0.02, OAK, { grain: 'z', skip: 'f' });
    K.box(x - s * 0.1, PLATE - 0.02, -0.22, x + s * 0.05, 4.95, 0, OAK2, { grain: 'y', skip: 'nf' });
    K.of();
    const e = [s * DORMER.out, dormerY(DORMER.out)];
    const zf = 0.5;
    K.tiles([e[0], e[1], zf], [e[0], e[1], -3.86], [0, DORMER.apex, -3.86], [0, DORMER.apex, zf], SLATE, { ...TILE, seed: seed + 12 + s, hole: (p) => p[1] < roofY(p[2]) - 0.42 });
    K.next();
    K.of(SKIN.WOOD, [0, 0, 1]).face([[e[0], e[1] - 0.06, zf], [e[0], e[1] - 0.06, -2.2], [0, DORMER.apex - 0.06, -0.06], [0, DORMER.apex - 0.06, zf]], [0, -1, 0], 0x5a4030);
    K.box(e[0] - 0.02, e[1] - 0.12, -2.25, e[0] + 0.02, e[1] + 0.01, zf, OAK, { grain: 'z', skip: 'f' });
    K.bar([e[0], e[1] - 0.05, zf + 0.03], [0, DORMER.apex - 0.05, zf + 0.03], 0.07, 0.24, OAK, { up: UP, stuff: SKIN.WOOD });
  }
  ridge(K, [0, DORMER.apex + 0.03, 0.5], [0, DORMER.apex + 0.03, -3.75], [1, 0, 0], DORMER.pitch, 0x3a404c);
  finial(K, [0, DORMER.apex - 0.08, 0.46]);
  loft(K, seed);
}

/** Behind the dormer's doors: bales in the dark, hay hanging over the sill, and the hoist that brings them up. */
function loft(K, seed) {
  const [x, y0, y1, z] = [0.62, 3.86, 5.37, -1.25];
  const dark = 0x2a1d14;
  K.next();
  K.of(SKIN.DARK).face([[-x, y0, z], [x, y0, z], [x, y1, z], [-x, y1, z]], [0, 0, 1], dark);
  for (const s of [-1, 1]) K.face([[s * x, y0, z], [s * x, y0, -0.07], [s * x, y1, -0.07], [s * x, y1, z]], [-s, 0, 0], shade(dark, 1.2));
  K.face([[-x, y1, z], [x, y1, z], [x, y1, -0.07], [-x, y1, -0.07]], [0, -1, 0], dark);
  K.boards([-x, y0, 0.02], [x * 2, 0, 0], [0, 0, z - 0.02], 5, 0.04, 0x6a4a32, { skip: 'cnf' });
  K.in([-0.08, y0, -0.95], 0.04, () => bale(K, { l: 0.98, h: 0.46, d: 0.5, seed: seed + 1, n: 5 }));
  K.in([0.05, y0 + 0.46, -0.94], -0.06, () => bale(K, { l: 0.95, h: 0.46, d: 0.48, seed: seed + 2, n: 5 }));
  K.in([0.33, y0, -0.44], 1.45, () => bale(K, { l: 0.56, h: 0.42, d: 0.42, seed: seed + 3, n: 5 }));
  stalks(K, -0.55, -0.65, 0.55, 0, 18, { y: y0, seed: seed + 4 });
  for (let k = 0; k < 11; k++) {
    const q = (i) => hash3(k, i, seed, 724);
    const a = [-0.45 + q(1) * 0.9, y0 + 0.01, 0];
    K.bar(a, [a[0] + (q(2) - 0.5) * 0.12, y0 - 0.1 - q(3) * 0.18, 0.05 + q(4) * 0.05], 0.013, 0.013, [0xe0bf55, 0xd2ab45, 0xe9cb68][k % 3], { stuff: SKIN.STRAW, skip: 'nf' });
  }
  for (const s of [-1, 1]) K.in([s * 0.93, y0 + 0.02, 0.012], s * 0.05, () => {
    K.boards([0.3, 0, 0.045], [0, 1.46, 0], [-0.6, 0, 0], 4, 0.045, (k) => shade(0x7a4e2c, 0.94 + (k % 2) * 0.1), { warp: 0.002, skip: 'c' });
    for (const y of [0.16, 1.2]) K.box(-0.27, y, 0.045, 0.27, y + 0.11, 0.075, 0x5f4029, { stuff: SKIN.WOOD, skip: 'a' });
    K.bar([-0.24, 0.28, 0.058], [0.24, 1.19, 0.058], 0.09, 0.03, 0x5f4029, { up: [0, 0, 1], stuff: SKIN.WOOD, skip: 'nf' });
    for (const y of [0.215, 1.255]) K.box(-s * 0.31, y - 0.02, 0.075, -s * 0.02, y + 0.02, 0.087, IRON_C, { stuff: SKIN.IRON, skip: 'a' });
  });
  // The hoist: a beam out of the gable, its block, the rope down to a hook.
  K.of(SKIN.WOOD).box(-0.11, 5.84, -0.3, 0.11, 6.06, 1.26, OAK2, { grain: 'z' });
  K.bar([0, 5.5, 0.02], [0, 5.86, 0.52], 0.11, 0.11, OAK, { up: [1, 0, 0], stuff: SKIN.WOOD });
  K.box(-0.02, 5.72, 1.12, 0.02, 5.85, 1.18, IRON_C, { stuff: SKIN.IRON });
  for (const s of [-1, 1]) K.box(s * 0.035, 5.46, 1.05, s * 0.07, 5.74, 1.25, 0x7a5230, { stuff: SKIN.WOOD, grain: 'y' });
  K.turn([0, 5.6, 1.15], 'x', [[0, -0.034], [0.09, -0.034, IRON_C], [0.07, 0, IRON_DARK], [0.09, 0.034, IRON_C], [0, 0.034, IRON_C]], { sides: 10, stuff: SKIN.IRON });
  K.line([[0, 5.2, 0.99], [0, 5.55, 1.08], [0, 5.66, 1.11], [0, 5.68, 1.15], [0, 5.66, 1.2], [0, 5.55, 1.23], [0, 3.36, 1.23]], 0.016, ROPE_C, { sides: 5 });
  K.line([[0, 3.42, 1.23], [0, 3.28, 1.23], [0.06, 3.21, 1.23], [0.05, 3.12, 1.23], [-0.03, 3.1, 1.23], [-0.07, 3.17, 1.23]], (t) => 0.02 - t * 0.008, IRON_C, { sides: 5, stuff: SKIN.IRON });
}

function cupola(K) {
  const C = CUPOLA;
  const [h, z] = [C.half, -D / 2];
  K.in([0, 0, z], 0, () => {
    for (let k = 0; k < 4; k++) K.in([0, 0, 0], (k * Math.PI) / 2, () => {
      // White boards up from the roof, a sill, louvres in the dark, and the frieze.
      K.boards([h - 0.02, k % 2 ? 6.3 : 5.85, h - 0.04], [0, C.base - (k % 2 ? 6.3 : 5.85), 0], [-h * 2 + 0.04, 0, 0], 6, 0.03, (i) => shade(WHITE, 0.95 + (i % 2) * 0.06), { warp: 0.002, skip: 'cnf' });
      K.of(SKIN.WOOD).box(-h - 0.05, C.base - 0.03, h - 0.12, h + 0.05, C.base + 0.05, h + 0.05, shade(WHITE, 1.03), { grain: 'x', skip: 'abd' });
      K.box(h - 0.13, 5.85, h - 0.13, h, C.frieze, h, WHITE, { grain: 'y', skip: 'adnf' });
      K.of(SKIN.DARK).face([[-h + 0.1, C.base, h - 0.14], [h - 0.1, C.base, h - 0.14], [h - 0.1, C.frieze, h - 0.14], [-h + 0.1, C.frieze, h - 0.14]], [0, 0, 1], 0x1c1814);
      K.of(SKIN.WOOD, [1, 0, 0]);
      for (let i = 0; i < 5; i++) {
        const y = C.base + 0.08 + i * 0.135;
        K.next();
        K.face([[-h + 0.12, y, h - 0.01], [h - 0.12, y, h - 0.01], [h - 0.12, y + 0.1, h - 0.12], [-h + 0.12, y + 0.1, h - 0.12]], [0, 1, 0.8], WHITE);
        K.face([[-h + 0.12, y - 0.03, h - 0.01], [h - 0.12, y - 0.03, h - 0.01], [h - 0.12, y, h - 0.01], [-h + 0.12, y, h - 0.01]], [0, 0, 1], shade(WHITE, 0.92));
      }
      K.of();
      for (let i = -2; i <= 2; i++) if (i) K.bar([i * 0.3, C.eave + 0.09, 1.0], [i * 0.075, C.apex - 0.12, 0.25], 0.028, 0.03, shade(COPPER, 1.1), { up: UP, stuff: SKIN.BRASS, skip: 'nf' });
    });
    K.of(SKIN.WOOD).box(-h - 0.1, C.frieze, -h - 0.1, h + 0.1, C.frieze + 0.08, h + 0.1, OAK2);
    K.of();
    const r = Math.SQRT2;
    K.turn([0, 0, 0], 'y', [[(h + 0.06) * r, C.frieze + 0.08], [(h + 0.3) * r, C.eave, OAK, SKIN.WOOD], [(h + 0.3) * r, C.eave + 0.05, COPPER], [0.62 * r, C.eave + 0.27, COPPER], [0.25 * r, C.apex - 0.14, shade(COPPER, 1.05)], [0.07 * r, C.apex + 0.02, shade(COPPER, 1.08)], [0, C.apex + 0.03, COPPER]], { sides: 4, spin: 0.125, smooth: false, stuff: SKIN.BRASS });
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) K.line([[a * 1.05, C.eave + 0.055, b * 1.05], [a * 0.62, C.eave + 0.28, b * 0.62], [a * 0.25, C.apex - 0.13, b * 0.25], [a * 0.05, C.apex + 0.03, b * 0.05]], 0.028, shade(COPPER, 1.16), { sides: 5, stuff: SKIN.BRASS });
  });
}

function stack(K) {
  K.masonry(-8.75, 3.5, -4.625, -8.125, 7.42, -3.375, RUBBLE.map((c) => shade(c, 1.05)), { row: 0.27, long: 0.46, out: 0.02, mortar: 0x6a645b });
  K.of(SKIN.STONE);
  K.box(-8.82, 7.42, -4.7, -8.055, 7.52, -3.3, shade(DRESSED, 0.95));
  K.box(-8.88, 7.52, -4.76, -7.995, 7.62, -3.24, DRESSED);
  K.of();
  for (const z of [-4.32, -3.68]) K.turn([-8.4375, 7.6, z], 'y', [[0.2, 0], [0.17, 0.06, 0xb5603a], [0.15, 0.32, 0xb5603a], [0.19, 0.35, 0xa45434], [0.19, 0.41, 0xa45434], [0.13, 0.41, 0xa45434], [0.12, 0.2, 0x140e0a, SKIN.DARK], [0, 0.2, 0x140e0a, SKIN.DARK]], { sides: 10, stuff: SKIN.CLAY });
}

/** The walls, windows, doors and chimney foot cut into the joiners given: solid, glowing and glazed. */
export function ridingWalls(K, G, W, seed) {
  plinths(K);
  const L = frames(K);
  chimneyFoot(K);
  front(K, G, W, L, seed);
}

/** The roof's parts, which lift off together. */
export function buildRidingRoof(seed) {
  const K = new Joiner(seed + 1);
  K.foot = 1;
  mainRoof(K, seed);
  gables(K);
  dormer(K, seed);
  cupola(K);
  stack(K);
  return pieces(K);
}
