import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { IRON_C, IRON_DARK, SKIN, UP, block, bucket, go, hash3, lash, lerp3, loft, mix, pieces, pole, sag, shade, trio } from './dwarfKit.js';
import { lantern } from './furnish.js';

/**
 * What lies about on the coast's boats and piers, joined rather than carved: rope, spars, lanterns, floats, pots, nets, crates
 * of the catch. Every fitting takes the Joiner it is drawn with and stands where it is told, in metres; the Rig of
 * windwardModels.js puts them on its hulls and decks, and the quay's own pieces at the end are made of nothing else.
 */

const TAU = Math.PI * 2;
const HEMP = [0xcfbb8a, 0xb9a270];
const CORK = [0xe07a2a, 0xf2e9d0];
const SPAR = 0x6a4526;
const BRASS = 0x9a7a30;

/** Lists of parts made one: a single mesh of each kind, however many hands made it. */
export function weld(...lists) {
  const out = [];
  for (const kind of ['solid', 'glow', 'window']) {
    const all = lists.flat().filter((p) => p.kind === kind).map((p) => p.geo);
    if (!all.length) continue;
    const geo = all.length > 1 ? mergeGeometries(all) : all[0];
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    out.push({ geo, kind });
  }
  return out;
}

/** A rope from a to b, hanging `drop` between. */
export const rope = (K, a, b, drop = 0, { r = 0.04, color = null, sides = 5, n = null } = {}) => {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const k = n ?? (drop ? Math.max(3, Math.min(9, Math.round(L / 0.45))) : 1);
  K.line(k === 1 ? [a, b] : sag(a, b, drop, k), r, color ?? ((t, j) => HEMP[j % 2]), { sides, ends: L < 1 });
};
/** A round spar from a to b, tapering to its ends, with an iron band inside each. */
export function spar(K, a, b, r, color = SPAR, { ends = 0.72, bands = true } = {}) {
  const d = go(b, a, -1);
  const L = Math.hypot(...d);
  const f = d.map((v) => v / L);
  const S = SKIN.WOOD;
  K.turn(a, f, [[0, 0], [r * ends, 0, shade(color, 1.3), SKIN.END], [r * 0.96, L * 0.3, color, S], [r, L * 0.55, shade(color, 1.04), S], [r * ends, L, color, S], [0, L, shade(color, 1.3), SKIN.END]], { sides: 8, grain: 'along' });
  if (bands) for (const t of [0.03, 0.97]) K.turn(go(a, f, L * t), f, [[r * ends, -r * 0.35], [r * ends + 0.02, -r * 0.35, IRON_C], [r * ends + 0.02, r * 0.35, IRON_C], [r * ends, r * 0.35, IRON_C]], { sides: 8, stuff: SKIN.IRON });
}
/** A mast stepped at [x, y0, z]: a pole tapering to a gilt truck, hooped low down, its foot wedged in a collar. */
export function mast(K, x, z, y0, y1, r) {
  const H = y1 - y0;
  K.turn([x, y0, z], 'y', [[r, 0], [r, H * 0.32, SPAR], [r * 0.82, H * 0.66, shade(SPAR, 1.08), SKIN.WOOD], [r * 0.55, H, shade(SPAR, 1.14), SKIN.WOOD]], { sides: 10, grain: 'along', stuff: SKIN.WOOD });
  K.turn([x, y0, z], 'y', [[r * 1.7, 0], [r * 1.7, r * 0.4, 0x5a3b22], [r * 1.02, r * 0.75, 0x6a4a2c]], { sides: 10, stuff: SKIN.WOOD });
  for (const t of [0.06, 0.2, 0.32, 0.64]) K.turn([x, y0 + H * t, z], 'y', [[r * 0.8, -0.05], [r * 1.09 * (t > 0.5 ? 0.86 : 1), -0.05, IRON_C], [r * 1.09 * (t > 0.5 ? 0.86 : 1), 0.05, IRON_C], [r * 0.8, 0.05, IRON_C]], { sides: 10, stuff: SKIN.IRON });
  K.orb([x, y1 + r * 0.5, z], [r * 0.8, r * 0.62, r * 0.8], 0xd9a94a, { rows: 4, sides: 8, stuff: SKIN.BRASS });
}
/** A sail rolled on its spar and tied down: soft folds between the ties. */
export function furled(K, x0, x1, y, z, r, P) {
  const L = x1 - x0;
  const n = Math.max(2, Math.round(L / 0.7));
  const rows = [[0, 0]];
  for (let k = 0; k < n; k++) {
    const swell = r * (0.82 + hash3(k, 2, Math.round(L * 10), 840) * 0.22) * (k && k < n - 1 ? 1 : 0.86);
    rows.push([r * 0.62, (L * k) / n + (k ? 0.04 : 0), P.sailLo], [swell, (L * (k + 0.3)) / n, P.sail], [swell * 0.97, (L * (k + 0.7)) / n, shade(P.sail, 0.96)], [r * 0.62, (L * (k + 1)) / n - 0.04, P.sail]);
  }
  rows.push([0, L, P.sailLo]);
  K.turn([x0, y, z], 'x', rows, { sides: 7, stuff: SKIN.CLOTH, grain: 'along', color: P.sail });
  for (let k = 1; k < n; k++) K.turn([x0 + (L * k) / n, y, z], 'x', [[r * 0.6, -0.04], [r * 0.74, 0, HEMP[1]], [r * 0.6, 0.04, HEMP[0]]], { sides: 7, stuff: SKIN.ROPE });
}
/** A sail between corners [x, y], bellied to one side: cloths seamed together, two rows of reef points, roped edges. */
export function sail(K, pts, belly, P, z = 0) {
  // A jib's fourth corner is its head again.
  const [t, p, c, f] = pts.length === 4 ? [pts[1], pts[2], pts[3], pts[0]] : [pts[1], pts[1], pts[2], pts[0]];
  const wide = Math.max(4, Math.round(Math.abs(f[0] - c[0]) / 0.9));
  const at = (u, v) => {
    const a = [t[0] + (p[0] - t[0]) * u, t[1] + (p[1] - t[1]) * u];
    const b = [f[0] + (c[0] - f[0]) * u, f[1] + (c[1] - f[1]) * u];
    return [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v, z + belly * Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.04)) * Math.sin(Math.PI * (0.12 + v * 0.8))];
  };
  K.cloth(wide, 7, (i, j) => at(i / wide, j / 7), (i, j) => shade(j === 5 || j === 6 ? mix(P.sail, P.sailLo, 0.5) : P.sail, 0.97 + (i % 2) * 0.05), { out: [0, 0, Math.sign(belly) || 1], seams: true, thin: 0.03 });
  for (const v of [5 / 7, 6 / 7]) for (let i = 0; i < wide * 2; i++) {
    const q = at((i + 0.5) / (wide * 2), v);
    for (const s of [-1, 1]) K.line([[q[0], q[1] + 0.02, q[2] + s * 0.03], [q[0] + 0.02, q[1] - 0.24, q[2] + s * 0.06]], 0.016, HEMP[1], { sides: 3, ends: false });
  }
  const edge = (g) => K.line(Array.from({ length: 8 }, (_, k) => g(k / 7)), 0.035, HEMP[1], { sides: 4, ends: false });
  edge((k) => at(k, 1));
  edge((k) => at(0, k));
  edge((k) => at(1, k));
}
/** A flag streaming aft (-x) from [x, y, z], `len` by `h`; `cross` lays a pale cross on it. */
export function flag(K, x, y, z, len, h, color, { cross = null, fork = false, droop = 0.2 } = {}) {
  const [nu, nv] = [8, cross ? 5 : 2];
  K.cloth(nu, nv, (i, j) => {
    const u = i / nu;
    const v = (j / nv - 0.5) * (fork ? 1 - u * 0.55 : 1);
    return [x - u * len, y - h / 2 - v * h - droop * len * u * u, z + Math.sin(u * 7) * h * 0.14 * (0.3 + u)];
  }, (i, j) => (cross && (i === 2 || j === 2) ? cross : shade(color, 0.93 + (i % 2) * 0.12)), { out: [0, 0, -1], thin: 0.012 });
}
/** A ship's lantern with its foot at [x, y, z]: iron and brass round a lit glass, `size` across. */
export function lamp(K, G, x, y, z, size = 0.3) {
  const o = { w: size, h: size * 1.62, metal: BRASS, glass: 0xffc860, bars: size > 0.3 };
  K.in([x, y, z], 0, () => G.in([x, y, z], 0, () => lantern(K, G, o)));
}

/** A fish `len` long, lying or hung: nose at p, tail the way `f` points. */
function fish(K, p, f, len, k) {
  const back = [0x4f6f86, 0x5f7f6c, 0x8a6a50][k % 3];
  K.line([0, 0.18, 0.5, 0.82, 1].map((t) => go(p, f, t * len)), (t) => len * [0.03, 0.105, 0.12, 0.055, 0.025][Math.round(t * 4)], (t, j) => (j % 3 ? back : 0xd4dfe4), { sides: 6, stuff: SKIN.BARE });
  const e = go(p, f, len * 0.97);
  const [sx, sz] = [-f[2], f[0]];
  for (const s of [-1, 1]) K.face([e, go(go(e, f, len * 0.18), [sx * s, 0, sz * s], len * 0.12), go(e, f, len * 0.1)], UP, back, { stuff: SKIN.LEATHER });
}
/** An open crate, `w` by `d`: slats on corner posts, the catch lying on crushed ice in it or bare boards if it is empty. */
export function fishCrate(K, x, y, z, w, d, seed, full = true) {
  const h = 0.36;
  const [a, b] = [w / 2, d / 2];
  const wood = [0x9a7446, 0x8c683c, 0xa88252][seed % 3];
  const t = 0.028;
  K.in([x, y, z], 0, () => {
    const tone = (k) => shade(wood, 0.9 + hash3(k, seed, 1, 841) * 0.22);
    K.of(SKIN.WOOD);
    for (let k = 0; k < 2; k++) {
      const [y0, y1] = [0.015 + k * 0.18, 0.175 + k * 0.18];
      for (const s of [-1, 1]) {
        K.box(-a, y0, s * b, a, y1, s * (b - t), tone(k * 4 + s), { stuff: SKIN.WOOD, grain: [1, 0, 0], skip: '' });
        K.box(s * a, y0, -b + t, s * (a - t), y1, b - t, tone(k * 4 + s + 20), { stuff: SKIN.WOOD, grain: [0, 0, 1], skip: '' });
      }
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) K.box(sx * (a - t), 0, sz * (b - t), sx * (a - 0.075), h * 0.96, sz * (b - 0.075), shade(wood, 0.72), { stuff: SKIN.WOOD });
      // A rope handle through each end.
      K.line([-0.11, -0.07, 0.07, 0.11].map((q, i) => [sx * (a + (i % 3 ? 0.045 : -0.005)), h * (i % 3 ? 0.62 : 0.78), q]), 0.014, HEMP[1], { sides: 4 });
    }
    K.next();
    if (!full) {
      for (let k = 0; k < 4; k++) K.face([[-a + t, 0.05, -b + t + (k * (d - t * 2)) / 4 + 0.006], [a - t, 0.05, -b + t + (k * (d - t * 2)) / 4 + 0.006], [a - t, 0.05, -b + t + ((k + 1) * (d - t * 2)) / 4 - 0.006], [-a + t, 0.05, -b + t + ((k + 1) * (d - t * 2)) / 4 - 0.006]], UP, shade(tone(k), 0.7), { stuff: SKIN.WOOD });
      K.of();
      return;
    }
    // Ice, heaped to the middle, and the catch laid across it head to tail.
    const ice = (i, j) => [-a + t + ((w - t * 2) * i) / 5, h * 0.66 + (i % 5 && j % 3 ? 0.03 + hash3(i, j, seed, 842) * 0.05 : 0), -b + t + ((d - t * 2) * j) / 3];
    K.cloth(5, 3, ice, (i, j) => [0xe2eef4, 0xcfe2ec, 0xf0f6f8][(i + j * 2) % 3], { out: UP, stuff: SKIN.ICE, thin: 0 });
    const n = Math.max(3, Math.round(w / 0.17));
    for (let k = 0; k < n; k++) {
      const s = k % 2 ? 1 : -1;
      const px = -a + 0.12 + ((w - 0.24) * (k + 0.5)) / n;
      const yaw = (hash3(k, seed, 3, 843) - 0.5) * 0.7;
      fish(K, [px, h * 0.8 + hash3(k, seed, 4, 843) * 0.03, s * (b - 0.1)], [Math.sin(yaw), 0, -s * Math.cos(yaw)], Math.min(0.5, d * 0.66), k + seed);
    }
    K.of();
  });
}
/** A lobster pot: a half-round cage of laths over withy hoops on a slatted base, netted at the ends. */
export function lobsterPot(K, x, y, z, len, seed, along = 'x') {
  const [r, h] = [0.26, 0.39];
  const L = len / 2;
  K.in([x, y, z], along === 'x' ? 0 : Math.PI / 2, () => {
    const at = (t, l, g = 1) => [l, 0.05 + Math.sin(t * Math.PI) * h * g * 0.88, Math.cos(t * Math.PI) * r * g];
    const wood = (k) => shade([0xa07c46, 0x8c6a3a, 0xb08e58][k % 3], 0.92 + hash3(k, seed, 1, 844) * 0.16);
    for (const s of [-1, 0, 1]) K.box(-L, 0, s * r * 0.8 - 0.035, L, 0.045, s * r * 0.8 + 0.035, shade(0x6a4a2c, 1 + s * 0.06), { stuff: SKIN.WOOD, grain: [1, 0, 0], skip: 'd' });
    for (const l of [-L + 0.03, 0, L - 0.03]) K.line([0, 0.17, 0.34, 0.5, 0.66, 0.83, 1].map((t) => at(t, l)), 0.022, 0x7a5a32, { sides: 4, stuff: SKIN.WOOD });
    for (let k = 0; k < 7; k++) {
      const t = 0.07 + (k / 6) * 0.86;
      const n = [0, Math.sin(t * Math.PI), Math.cos(t * Math.PI)];
      K.bar(go(at(t, -L), n, 0.028), go(at(t, L), n, 0.028), 0.055, 0.016, wood(k + seed), { up: n, stuff: SKIN.WOOD, skip: '' });
    }
    // Twine over the ends, drawn in to the way in.
    for (const s of [-1, 1]) {
      for (let k = 0; k < 5; k++) K.line([at((k + 0.5) / 5, s * (L - 0.03), 0.97), [s * (L - 0.12), 0.2 + Math.sin(((k + 0.5) / 5) * Math.PI) * 0.06, Math.cos(((k + 0.5) / 5) * Math.PI) * 0.07]], 0.008, 0x5f7a5c, { sides: 3, ends: false });
      K.line([0, 0.25, 0.5, 0.75, 1].map((t) => [s * (L - 0.07), 0.16 + Math.sin(t * Math.PI) * 0.17, Math.cos(t * Math.PI) * 0.15]), 0.008, 0x5f7a5c, { sides: 3, ends: false });
    }
  });
}
/** A net between a head rope and its own foot: `at(u, v)`, u along the rope and v down, diamonds about `cell` across, floats along the foot. */
export function mesh(K, at, [wide, deep], color, { cell = 0.24, r = 0.011, floats = 'foot' } = {}) {
  const [n, m] = [Math.max(3, Math.round(wide / cell)), Math.max(3, Math.round(deep / (cell * 0.62)))];
  // Each knot's two strands part and meet again in the next row but one.
  for (const s of [-0.5, 0.5]) for (let i = 0; i <= n; i++) {
    if (s < 0 ? i === n : !i) continue;
    K.line(Array.from({ length: m + 1 }, (_, k) => at(Math.min(1, Math.max(0, (i - (k % 2 ? s : 0)) / n)), k / m)), r, shade(color, 0.92 + (i % 3) * 0.09), { sides: 3, ends: false });
  }
  K.line(Array.from({ length: n + 1 }, (_, i) => at(i / n, 0)), 0.026, HEMP[0], { sides: 5 });
  K.line(Array.from({ length: n + 1 }, (_, i) => at(i / n, 1)), 0.018, HEMP[1], { sides: 4 });
  if (floats) for (let i = 0; i < n; i += 2) K.orb(at((i + 0.5) / n, floats === 'foot' ? 1 : 0), [0.055, 0.045, 0.055], CORK[(i >> 1) % 2], { rows: 4, sides: 6, stuff: SKIN.WOOD });
}
/** A net hung to dry between two points: deep in the middle, drawn up at its ends. */
export function netSheet(K, a, b, drop, seed, tone = 0x3f7a60) {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const n = [-(b[2] - a[2]) / L, (b[0] - a[0]) / L];
  mesh(K, (u, v) => {
    const p = lerp3(a, b, u);
    const w = Math.sin(u * Math.PI);
    const len = drop * (0.58 + 0.42 * w + 0.07 * Math.sin(u * 11 + seed));
    const o = Math.sin(u * 8 + v * 2.4 + seed) * 0.05 * v + 0.02;
    return [p[0] + n[0] * o, p[1] - w * Math.min(0.25, L * 0.1) - v * len, p[2] + n[1] * o];
  }, [L, drop], tone);
}
/** A net dropped in a heap: folds of it, the twine crossing them, its floats and head rope lying where they fell. */
export function netHeap(K, x, y, z, rx, ry, rz, seed, tone = 0x3f6f5a) {
  K.in([x, y, z], 0, () => {
    const at = (u, v) => {
      const a = u * TAU;
      const f = 1 + 0.11 * Math.sin(a * 5 + seed) + 0.07 * Math.sin(a * 9 + v * 3);
      return [Math.cos(a) * rx * v * f, ry * Math.sqrt(Math.max(0, 1 - v ** 2.4)) * (1 - 0.18 * Math.max(0, Math.sin(a * 4 + v * 5 + seed))), Math.sin(a) * rz * v * f];
    };
    K.cloth(16, 4, (i, j) => at(i / 16, [0.08, 0.42, 0.7, 0.9, 1.02][j]), (i, j) => shade(tone, 0.62 + ((i * 3 + j) % 4) * 0.1), { out: null, stuff: SKIN.ROPE, thin: 0 });
    for (let k = 0; k < 7; k++) K.line([0.1, 0.42, 0.7, 0.92, 1.04].map((v, i) => go(at((k + 0.5) / 7 + (i % 2) * 0.05, v), UP, 0.012)), 0.013, shade(tone, 1.3), { sides: 3, ends: false });
    K.line(Array.from({ length: 13 }, (_, i) => go(at(i / 13 + 0.02, 0.62 + 0.3 * Math.sin(i * 1.3 + seed)), UP, 0.03)), 0.022, HEMP[0], { sides: 4 });
    for (let k = 0; k < 6; k++) K.orb(go(at(k / 6 + 0.04, 0.5 + hash3(k, seed, 1, 845) * 0.5), UP, 0.05), [0.06, 0.05, 0.06], CORK[k % 2], { rows: 4, sides: 6, stuff: SKIN.WOOD });
  });
}
/** A marker buoy stood on deck or on the planks: a lean pole through a painted float, its flag at the top. */
export function markerBuoy(K, x, y, z, lean, color) {
  const at = (h) => [x + lean * h, y + h, z + lean * 0.4 * h];
  const f = [lean, 1, lean * 0.4];
  const l = Math.hypot(...f);
  const ax = f.map((v) => v / l);
  K.rod(at(0), at(1.72), [0.028, 0.02], 0x6a5638, { sides: 5, stuff: SKIN.WOOD });
  K.turn(at(0.34), ax, [[0.04, 0], [0.15, 0.06, color], [0.175, 0.16, 0xf2f2ee], [0.15, 0.26, 0xf2f2ee], [0.04, 0.34, color]], { sides: 9, stuff: SKIN.CLOTH });
  K.turn(at(0.04), ax, [[0.05, 0], [0.05, 0.1, IRON_DARK], [0.02, 0.12, IRON_DARK]], { sides: 6, stuff: SKIN.IRON });
  const e = at(1.7);
  K.cloth(4, 2, (i, j) => [e[0] + i * 0.09, e[1] - j * 0.13 - i * 0.012, e[2] + Math.sin(i * 1.5) * 0.03], (i) => shade(color, 0.92 + (i % 2) * 0.14), { out: [0, 0, 1], thin: 0.008 });
}
/** A rope fender hung over the side: a hitched pudding of old rope on its lanyard. */
export function fender(K, x, y, z, len = 0.6) {
  const h = len;
  K.turn([x, y - h, z], 'y', [[0.05, 0], [0.12, h * 0.12, 0xb09a66], [0.145, h * 0.35, 0xc4ae7a], [0.145, h * 0.65, 0xb39d6a], [0.11, h * 0.9, 0xc4ae7a], [0.04, h, 0x8a744a]], { sides: 8, stuff: SKIN.ROPE });
  for (const t of [0.24, 0.5, 0.76]) K.turn([x, y - h + h * t, z], 'y', [[0.13, -0.03], [0.158, 0, 0x7a6640], [0.13, 0.03, 0x7a6640]], { sides: 8, stuff: SKIN.ROPE });
  K.line([[x, y - 0.02, z], [x, y + 0.32, z]], 0.022, HEMP[1], { sides: 4 });
}
/** A life ring on a wall that faces z: white, bound in red, its grab line looped round it. */
export function lifeRing(K, x, y, z, s = 1) {
  const n = 16;
  K.line(Array.from({ length: n + 1 }, (_, k) => [x + Math.cos((k / n) * TAU + 0.2) * 0.24, y + Math.sin((k / n) * TAU + 0.2) * 0.24, z + s * 0.05]), 0.072, (t) => ((Math.floor(t * n) + 1) % 4 === 0 ? 0xc0392b : 0xf2f2ee), { sides: 7, ends: false, stuff: SKIN.CLOTH });
  for (let q = 0; q < 4; q++) K.line([0, 0.5, 1].map((t) => { const a = ((q + t) / 4) * TAU + 0.5; const r = t === 0.5 ? 0.36 : 0.31; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z + s * 0.05]; }), 0.011, HEMP[1], { sides: 3, ends: false });
}
/** Rope coiled down flat, `r` across its half: each layer a spiral lying in the last one's grooves, its end thrown over the top. */
export function coil(K, x, y, z, r, { thick = r * 0.105, layers = 2, rounds = 3 } = {}) {
  K.in([x, y, z], hash3(Math.round(x * 9), Math.round(z * 9), 1, 846) * 6, () => {
    const N = 12;
    const gap = thick * 1.86;
    const up = (l) => thick * (0.95 + l * 1.55);
    for (let l = 0; l < layers; l++) {
      const n = rounds - (l ? 1 : 0);
      const out = r - thick - (l % 2) * thick * 0.9;
      const pts = Array.from({ length: n * N + 1 }, (_, k) => {
        const a = (k / N) * TAU + l * 2.1;
        const q = out - (k / N) * gap + (hash3(k % 5, l, 2, 846) - 0.5) * thick * 0.24;
        return [Math.cos(a) * q, up(l) + (hash3(k, l, 3, 846) - 0.5) * thick * 0.16, Math.sin(a) * q];
      });
      K.line(pts, thick, (t, j) => shade(HEMP[j % 2], [0.9, 1.08, 0.98][Math.floor(t * n * 0.999 + l) % 3]), { sides: 5 });
    }
    const h = up(layers);
    K.line([[r * 0.3, h - thick * 1.2, -r * 0.25], [r * 0.52, h, 0.02], [r * 0.9, h - thick * 1.1, r * 0.2], [r * 1.04, h * 0.4, r * 0.3], [r * 1.05, thick * 0.9, r * 0.5], [r * 0.95, thick * 0.9, r * 0.75]], thick * 0.96, HEMP[0], { sides: 5 });
  });
}
/** A keg standing on end: staves in iron hoops, its lid let in under the chime. */
export function keg(K, x, y, z, r, h, seed = 1) {
  const wood = [0x8a5a30, 0x7a5030, 0x96683c][seed % 3];
  const [S, I] = [SKIN.WOOD, SKIN.IRON];
  const at = (t) => r * (0.84 + 0.16 * Math.sin(t * Math.PI));
  K.in([x, y, z], seed, () => {
    K.turn([0, 0, 0], 'y', [[at(0), 0], [at(0.04), h * 0.04, wood, S], [at(0.04) + 0.014, h * 0.04, IRON_C, I], [at(0.13) + 0.014, h * 0.13, IRON_C, I], [at(0.13), h * 0.13, IRON_C, I], [r, h * 0.5, wood, S], [at(0.87), h * 0.87, shade(wood, 1.06), S], [at(0.87) + 0.014, h * 0.87, IRON_C, I], [at(0.96) + 0.014, h * 0.96, IRON_C, I], [at(1), h, wood, S], [at(1) - 0.035, h, shade(wood, 1.15), SKIN.END], [at(1) - 0.035, h * 0.94, shade(wood, 0.6), S]], { sides: 10, staves: true });
    K.disc([0, h * 0.94, 0], 'y', at(1) - 0.03, shade(wood, 1.16), { sides: 10, boards: 3, stuff: S });
  });
}
/** A small bucket: `fill` is the colour of what stands in it. */
export const pail = (K, x, y, z, r, h, fill) => K.in([x, y, z], x * 3 + z, () => bucket(K, { r, h, fill }));

/** A gull standing on `y`, looking along `face` (-1 or 1) of x. */
export function gull(K, x, y, z, face = 1) {
  K.in([x, y, z], face > 0 ? 0 : Math.PI, () => {
    for (const s of [-1, 1]) K.rod([0.01, 0, s * 0.035], [-0.01, 0.12, s * 0.035], 0.011, 0xe0a03a, { sides: 4, stuff: SKIN.BARE });
    K.line([[-0.32, 0.17, 0], [-0.18, 0.2, 0], [0, 0.2, 0], [0.12, 0.26, 0], [0.17, 0.36, 0], [0.2, 0.44, 0], [0.26, 0.47, 0]], (t) => [0.015, 0.06, 0.1, 0.09, 0.062, 0.066, 0.03][Math.round(t * 6)], 0xf4f4f0, { sides: 7, stuff: SKIN.BARE });
    for (const s of [-1, 1]) {
      // A folded wing, dark at its tip.
      const w = [[0.1, 0.27, s * 0.075], [-0.12, 0.29, s * 0.085], [-0.38, 0.2, s * 0.03], [-0.16, 0.15, s * 0.095], [0.06, 0.17, s * 0.1]];
      K.next();
      K.face([w[0], w[1], w[3], w[4]], [0, 0.4, s], 0x9aa6b0, { stuff: SKIN.BARE });
      K.face([w[1], w[2], w[3]], [0, 0.4, s], 0x2a2d33, { stuff: SKIN.BARE });
      K.face([[0.232, 0.465, s * 0.05], [0.25, 0.485, s * 0.046], [0.262, 0.462, s * 0.042]], [0.2, 0, s], 0x1c1c20, { stuff: SKIN.DARK });
    }
    K.rod([0.26, 0.465, 0], [0.36, 0.44, 0], [0.024, 0.006], 0xe8a83a, { sides: 5, stuff: SKIN.BARE });
  });
}
/** An iron horn cleat on `y`, lying along x, with a line made fast on it. */
export function cleat(K, x, y, z) {
  K.box(x - 0.09, y, z - 0.05, x + 0.09, y + 0.07, z + 0.05, IRON_DARK, { stuff: SKIN.IRON });
  K.line([[x - 0.2, y + 0.13, z], [x - 0.09, y + 0.1, z], [x + 0.09, y + 0.1, z], [x + 0.2, y + 0.13, z]], (t) => 0.036 - Math.abs(t - 0.5) * 0.03, IRON_C, { sides: 5, stuff: SKIN.IRON });
  for (const s of [-1, 1]) K.line([[x - s * 0.13, y + 0.08, z - 0.05], [x, y + 0.155, z], [x + s * 0.13, y + 0.08, z + 0.05]], 0.02, HEMP[(s + 1) / 2], { sides: 4 });
}
/** A windlass on its bitts, the cable round its barrel, across x at [x, y], `w` wide. */
export function windlass(K, x, y, w) {
  for (const s of [-1, 1]) {
    K.box(x - 0.11, y, s * (w / 2), x + 0.11, y + 0.56, s * (w / 2 - 0.11), 0x5a3b22, { stuff: SKIN.WOOD });
    K.box(x - 0.13, y + 0.52, s * (w / 2 + 0.015), x + 0.13, y + 0.6, s * (w / 2 - 0.125), IRON_C, { stuff: SKIN.IRON });
    K.bar([x, y + 0.36, s * (w / 2 + 0.1)], [x + 0.3, y + 0.62, s * (w / 2 + 0.1)], 0.045, 0.045, IRON_C, { stuff: SKIN.IRON });
  }
  const h = w / 2 - 0.1;
  K.turn([x, y + 0.34, 0], 'z', [[0.13, -h], [0.16, -h * 0.9, IRON_C, SKIN.IRON], [0.16, -h * 0.5, 0x7a5632, SKIN.WOOD], [0.16, h * 0.5, 0x6a4a2c, SKIN.WOOD], [0.16, h * 0.9, 0x7a5632, SKIN.WOOD], [0.13, h, IRON_C, SKIN.IRON]], { sides: 8, staves: true });
  const n = Math.max(3, Math.min(7, Math.round((h * 0.9) / 0.09)));
  lash(K, [x, y + 0.34, 0], [0, 0, 1], 0.155, n, { thick: 0.045, sides: 8 });
}
/** An anchor hung by its ring at [x, y, z], flukes down, its face to z. */
export function anchor(K, x, y, z) {
  const I = { sides: 5, stuff: SKIN.IRON };
  K.rod([x, y - 0.9, z], [x, y, z], 0.045, IRON_C, I);
  K.line([-1, -0.7, 0, 0.7, 1].map((t) => [x + t * 0.36, y - 0.94 + t * t * 0.3, z]), (t) => 0.055 - Math.abs(t - 0.5) * 0.05, IRON_C, I);
  for (const s of [-1, 1]) K.face([[x + s * 0.24, y - 0.7, z + 0.035], [x + s * 0.44, y - 0.62, z + 0.035], [x + s * 0.32, y - 0.5, z + 0.035]].slice(0), [0, 0, z < 0 ? -1 : 1], IRON_DARK, { stuff: SKIN.IRON });
  K.rod([x - 0.3, y - 0.12, z], [x + 0.3, y - 0.12, z], 0.045, 0x5a3b22, { sides: 6, stuff: SKIN.WOOD });
  K.line(Array.from({ length: 8 }, (_, k) => [x + Math.cos((k / 7) * TAU) * 0.075, y + 0.06 + Math.sin((k / 7) * TAU) * 0.075, z]), 0.016, IRON_C, { sides: 4, stuff: SKIN.IRON, ends: false });
}
/** A pile driven at [x, z], bottom to top: black and barnacled below the water, weed at its line, a banded head, rope round it if `wrap`. */
export function pile(K, x, z, bottom, top, waterline, wrap, seed) {
  const o = { sides: 10, stuff: SKIN.ROUGH, grain: 'along' };
  const w = waterline;
  const low = Math.min(top - 0.2, w + 0.45);
  const rows = [[0.27, bottom], [0.27, w - 1.2, 0x43483a], [0.245, w - 0.28, 0x46543e], [0.265, w - 0.14, 0x2c5034], [0.262, w + 0.08, 0x35643d], [0.235, w + 0.14, 0x36563a], [0.23, low, 0x55452f], [0.22, top, 0x7a5632, SKIN.WOOD]].filter(([, y]) => y <= top + 1e-6);
  if (rows.at(-1)[1] < top) rows.push([0.24, top, 0x4a4a38]);
  K.turn([x, 0, z], 'y', rows, o);
  K.turn([x, 0, z], 'y', [[0.22, top], [0.2, top + 0.04, 0x8f7048], [0, top + 0.075, 0xa5855a]], { sides: 10, stuff: SKIN.END });
  for (let k = 0; k < 9; k++) {
    const a = hash3(k, seed, 1, 847) * TAU;
    const y = w - 0.35 - hash3(k, seed, 2, 847) * 0.9;
    if (k % 3) K.orb([x + Math.cos(a) * 0.25, y, z + Math.sin(a) * 0.25], 0.03 + (k % 4) * 0.008, k % 2 ? 0xd2cfbe : 0xa09c8c, { rows: 3, sides: 5, stuff: SKIN.BONE });
    else {
      const c = [Math.cos(a), 0, Math.sin(a)];
      const p = go([x, w - 0.02, z], c, 0.26);
      K.face([go(p, [-c[2], 0, c[0]], 0.07), go(p, [-c[2], 0, c[0]], -0.07), go(go(p, c, 0.05), UP, -0.34 - (k % 2) * 0.12)], c, 0x3a6a3f, { stuff: SKIN.LEAF });
    }
  }
  if (top < w) return;
  K.turn([x, top - 0.25, z], 'y', [[0.2, -0.045], [0.245, -0.045, IRON_C], [0.245, 0.045, IRON_C], [0.2, 0.045, IRON_C]], { sides: 10, stuff: SKIN.IRON });
  if (wrap) lash(K, [x, top - 0.47, z], UP, 0.215, 3, { thick: 0.046, sides: 9 });
}
/** A rope through points. */
export const run = (K, pts, r = 0.04) => K.line(pts, r, (t, j) => HEMP[j % 2], { sides: 5, ends: false });
/** An iron bitt on a berth, a mooring line's turns left on it. */
export function bitt(K, x, z) {
  K.turn([x, 0, z], 'y', [[0.2, 0], [0.19, 0.04, IRON_DARK], [0.125, 0.09, IRON_C], [0.12, 0.38, IRON_DARK], [0.19, 0.44, IRON_C], [0.19, 0.5, 0x565a62], [0, 0.54, 0x666b74]], { sides: 10, stuff: SKIN.IRON });
  turns(K, x, z, 0.12, 0.32, 0.12);
}
/** An iron ring hung flat to a wall that faces z. */
export const ring = (K, x, y, z, r) => K.line(Array.from({ length: 13 }, (_, k) => [x + Math.cos((k / 12) * TAU) * r, y + Math.sin((k / 12) * TAU) * r, z]), 0.03, IRON_C, { sides: 5, stuff: SKIN.IRON, ends: false });
/** A painted float hung by its cord from `top`. */
export function float(K, x, top, y, z, color) {
  K.line([[x, top, z], [x, y + 0.1, z]], 0.018, HEMP[1], { sides: 4, ends: false });
  K.orb([x, y, z], [0.1, 0.12, 0.1], color, { rows: 5, sides: 8, stuff: SKIN.WOOD });
}
/** A ship's wheel facing along x, its middle at [x, y, z] and its handles `r` out. */
export function helm(K, x, y, z, r) {
  const p = (a, l) => [x, y + Math.sin(a) * l, z + Math.cos(a) * l];
  K.turn([x, y, z], 'x', [[r * 0.64, -0.035], [r * 0.8, -0.035, 0x7a4e2c], [r * 0.8, 0.035, 0x7a4e2c], [r * 0.64, 0.035, 0x7a4e2c], [r * 0.64, -0.035, 0x5a3b22]], { sides: 16, stuff: SKIN.WOOD, smooth: false });
  K.turn([x, y, z], 'x', [[0, -0.08], [0.1, -0.06, BRASS, SKIN.BRASS], [0.1, 0.06, BRASS, SKIN.BRASS], [0, 0.08, 0xd9a94a, SKIN.BRASS]], { sides: 8 });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    K.rod(p(a, 0.08), p(a, r * 0.8), 0.026, 0x8a5a30, { sides: 5, stuff: SKIN.WOOD, ends: '' });
    K.rod(p(a, r * 0.8), p(a, r), [0.022, 0.034], 0xa06c3c, { sides: 5, stuff: SKIN.WOOD, ends: 'b' });
  }
}
/** A trawl wound on its drum, across from z0 to z1 at [x, y]: iron cheeks, the net bulging between, its floats showing. */
export function netDrum(K, x, y, z0, z1, r) {
  const L = z1 - z0;
  K.turn([x, y, z0], 'z', [[0, 0], [r * 1.12, 0, IRON_C, SKIN.IRON], [r * 1.12, 0.06, IRON_C, SKIN.IRON], [r * 0.5, 0.07, IRON_C, SKIN.IRON], ...Array.from({ length: 9 }, (_, k) => [r * (0.86 + (k % 2) * 0.1 + hash3(k, 2, 3, 850) * 0.06), 0.1 + ((L - 0.2) * k) / 8, [0x3f6f5a, 0x2f5646][k % 2], SKIN.ROPE]), [r * 0.5, L - 0.07, 0x2f5646, SKIN.ROPE], [r * 1.12, L - 0.06, IRON_C, SKIN.IRON], [r * 1.12, L, IRON_C, SKIN.IRON], [0, L, IRON_C, SKIN.IRON]], { sides: 12 });
  for (let k = 0; k < 9; k++) {
    const a = 0.4 + hash3(k, 1, 1, 851) * 2.4;
    K.orb([x + Math.cos(a) * r * 0.96, y + Math.sin(a) * r * 0.96, z0 + 0.25 + ((L - 0.5) * k) / 8], 0.075, CORK[k % 2], { rows: 4, sides: 6, stuff: SKIN.WOOD });
  }
  for (let k = 0; k < 5; k++) K.line(Array.from({ length: 7 }, (_, i) => { const a = -0.3 + i * 0.6; const l = z0 + 0.3 + ((L - 0.6) * k) / 5 + i * 0.07; return [x + Math.cos(a) * r, y + Math.sin(a) * r, l]; }), 0.022, 0x5a8a72, { sides: 3, ends: false });
}
/** Turns of rope round something `r` thick, from y0 up to y1. */
export function turns(K, x, z, y0, y1, r) {
  const n = Math.max(1, Math.round((y1 - y0) / 0.09));
  lash(K, [x, (y0 + y1) / 2, z], UP, r, n, { thick: (y1 - y0) / n / 2, sides: 9 });
}

/* ------------------------------------------------------------------ */
/* The quay's own pieces                                               */
/* ------------------------------------------------------------------ */

/** A mooring line along +x from the origin, `len` long, rising `rise` and hanging `drop` between. */
export function mooringLine(len = 2, rise = 0, drop = 0.25) {
  const [K] = trio(3);
  K.foot = 1;
  const at = (t) => [len * t, 0.04 + rise * t - Math.sin(t * Math.PI) * drop, 0.03];
  const n = Math.max(8, Math.min(26, Math.round(len / 0.22)));
  // Three strands, seen as light and shade winding round it, whipped at each end.
  K.line(Array.from({ length: n + 1 }, (_, k) => at(k / n)), 0.042, (t, j) => shade([0xcfbb8a, 0xb7a272, 0xc6b17e][(Math.round(t * n) + j) % 3], 1), { sides: 6 });
  for (const t of [0.012, 0.988]) K.turn(at(t), 'x', [[0.04, -0.05], [0.056, -0.03, 0x8a744a], [0.056, 0.03, 0x8a744a], [0.04, 0.05, 0x8a744a]], { sides: 6, stuff: SKIN.ROPE });
  return pieces(K);
}
/** A cast mooring bollard on a stone foot, rope turned round it and thrown down beside it. */
export function bollard(seed = 1, round = 3) {
  const [K] = trio(seed + 5);
  K.footHigh = 0.2;
  const I = { sides: 14, stuff: SKIN.IRON };
  block(K, -0.31, 0, -0.31, 0.31, 0.1, 0.31, 0xb2ac9d, { b: 0.02 });
  K.turn([0, 0, 0], 'y', [[0.28, 0.1], [0.28, 0.14, IRON_DARK], [0.2, 0.19, IRON_C], [0.165, 0.24, IRON_C], [0.16, 0.5, IRON_DARK], [0.2, 0.58, IRON_C], [0.28, 0.63, IRON_C], [0.29, 0.69, 0x565a62], [0.22, 0.76, 0x666b74], [0.1, 0.8, 0x737882], [0, 0.81, 0x737882]], I);
  for (let k = 0; k < 6; k++) K.turn([Math.cos((k / 6) * TAU) * 0.24, 0.138, Math.sin((k / 6) * TAU) * 0.24], 'y', [[0.024, 0], [0.018, 0.02, IRON_C], [0, 0.024, IRON_C]], { sides: 6, stuff: SKIN.IRON });
  if (round) {
    const pts = [];
    const n = Math.max(2, round) * 12;
    for (let k = 0; k <= n; k++) pts.push([Math.cos((k / 12) * TAU) * 0.2, 0.24 + (k / n) * 0.09 * round, Math.sin((k / 12) * TAU) * 0.2]);
    const e = pts[0];
    K.line([[0.05, 0.13, 0.29], [0.17, 0.125, 0.25], [e[0] + 0.02, 0.17, 0.13], ...pts], 0.036, (t, j) => shade(HEMP[j % 2], 1), { sides: 5 });
  }
  return pieces(K);
}
/** A harbour crane: a braced post on a cobbled footing, a slung jib out over the water on +z, its winch behind, a crate in the falls. */
export function harborCrane(seed = 1) {
  const [K] = trio(seed + 9);
  K.foot = 0.85;
  const W = SKIN.WOOD;
  const [beam, dark] = [0x6a4526, 0x5a3b22];
  K.masonry(-1.2, 0, -1.4, 1.2, 0.24, 1.2, [0xbdb7a7, 0xb2ac9d, 0xcac4b4], { row: 0.24, long: 0.5, out: 0.02, mortar: 0x7a7466, seed });
  for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) {
    const s = j % 2 ? 0.24 : 0;
    const [a, b] = [Math.max(-1.18, -1.18 + i * 0.48 - s), Math.min(1.18, -1.18 + (i + 1) * 0.48 - s)];
    if (b - a > 0.1) block(K, a + 0.01, 0.22, -1.38 + j * 0.512, b - 0.01, 0.3, -1.38 + (j + 1) * 0.512 - 0.02, [0xcac4b4, 0xbdb7a7, 0xd3cdbd, 0xb2ac9d][(i * 3 + j + seed) % 4], { b: 0.025 });
  }
  // The post, chamfered and hooped, and its braces.
  loft(K, [[0.24, 0.3], [0.24, 0.62], [0.21, 3.2], [0.19, 6.2]].map(([w, y]) => [[-w, -w * 0.6], [-w * 0.6, -w], [w * 0.6, -w], [w, -w * 0.6], [w, w * 0.6], [w * 0.6, w], [-w * 0.6, w], [-w, w * 0.6]].map(([x, z]) => [x, y, z])), beam, { stuff: W, grain: UP, ends: '' });
  for (const [y, r] of [[0.66, 0.27], [2.3, 0.25], [4.4, 0.235], [5.86, 0.22]]) K.turn([0, y, 0], 'y', [[r - 0.04, -0.07], [r + 0.01, -0.07, IRON_C], [r + 0.01, 0.07, IRON_C], [r - 0.04, 0.07, IRON_C]], { sides: 8, spin: 0.0625, stuff: SKIN.IRON, smooth: false });
  K.turn([0, 6.2, 0], 'y', [[0.2, -0.02], [0.32, 0, IRON_C], [0.32, 0.12, IRON_C], [0.16, 0.24, IRON_DARK], [0, 0.3, IRON_DARK]], { sides: 10, stuff: SKIN.IRON });
  for (const [x, z] of [[1, 0], [-1, 0], [0, -1.18]]) K.bar([x, 0.28, z], [x * 0.16, 2.24, z * 0.13], 0.17, 0.17, dark, { up: x ? [0, 0, 1] : [1, 0, 0], stuff: W });
  // The jib: two spars on an iron heel, spreaders between them, a strut under.
  for (const e of [-0.15, 0.15]) K.bar([e, 4.32, 0.12], [e * 0.7, 6.18, 4.72], 0.12, 0.2, shade(beam, 1.1), { up: [0, 1, 0], to: [0.9, 0.75], stuff: W });
  for (const t of [0.25, 0.5, 0.75]) K.bar([-0.2, 4.32 + 1.86 * t, 0.12 + 4.6 * t], [0.2, 4.32 + 1.86 * t, 0.12 + 4.6 * t], 0.1, 0.08, dark, { up: UP, stuff: W });
  K.bar([0, 2.62, 0.2], [0, 5.14, 2.2], 0.16, 0.18, dark, { up: UP, stuff: W });
  K.box(-0.24, 4.22, 0.05, 0.24, 4.42, 0.3, IRON_C, { stuff: SKIN.IRON });
  // Stays, and the falls: over the sheave, down to the hook, back to the winch.
  for (const e of [-0.12, 0.12]) rope(K, [e, 6.28, 0.06], [e, 6.2, 4.55], 0.05, { r: 0.032 });
  rope(K, [0, 6.26, -0.1], [0, 0.34, -1.9], 0.1, { r: 0.035 });
  K.turn([0, 6.02, 4.62], 'x', [[0, -0.05], [0.17, -0.05, IRON_C], [0.13, 0, IRON_DARK], [0.17, 0.05, IRON_DARK], [0, 0.05, IRON_C]], { sides: 12, stuff: SKIN.IRON });
  for (const s of [-1, 1]) K.box(s * 0.07, 5.8, 4.5, s * 0.1, 6.24, 4.74, IRON_DARK, { stuff: SKIN.IRON, skip: '' });
  rope(K, [0, 6.02, 4.78], [0, 2.86, 4.62], 0, { r: 0.035 });
  rope(K, [0.08, 6.2, 4.5], [0.27, 4.72, 0.1], 0.04, { r: 0.035 });
  rope(K, [0.27, 4.66, 0], [0.2, 1.44, -0.98], 0.03, { r: 0.035 });
  K.turn([0.27, 4.62, 0.06], 'x', [[0, -0.05], [0.12, -0.05, IRON_C], [0.09, 0, IRON_DARK], [0.12, 0.05, IRON_DARK], [0, 0.05, IRON_C]], { sides: 10, stuff: SKIN.IRON });
  K.turn([0, 2.76, 4.62], 'x', [[0, -0.06], [0.12, -0.06, 0x7a5632, W], [0.12, 0.06, 0x7a5632, W], [0, 0.06, 0x7a5632, W]], { sides: 8 });
  K.line([[0, 2.66, 4.62], [0, 2.52, 4.62], [0, 2.42, 4.7], [0, 2.38, 4.62], [0, 2.43, 4.55]], 0.03, IRON_C, { sides: 5, stuff: SKIN.IRON });
  for (const ex of [-0.42, 0.42]) for (const ez of [-0.42, 0.42]) K.line([[0, 2.42, 4.62], [ex, 1.76, 4.6 + ez]], 0.026, HEMP[1], { sides: 4 });
  // The load: a banded crate.
  const crate = (k) => shade(0x9a7446, 0.9 + hash3(k, seed, 1, 848) * 0.2);
  for (let k = 0; k < 4; k++) K.box(-0.46, 0.88 + k * 0.218, 4.14, 0.46, 0.88 + (k + 1) * 0.218 - 0.008, 5.06, crate(k), { stuff: W, grain: [1, 0, 0], skip: k === 3 ? '' : 'u' });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx * 0.5, 0.85, 4.6 + sz * 0.5, sx * 0.4, 1.78, 4.6 + sz * 0.4, 0x6a4424, { stuff: W, skip: '' });
  for (const y of [0.85, 1.68]) for (const s of [-1, 1]) {
    K.box(-0.4, y, 4.6 + s * 0.49, 0.4, y + 0.1, 4.6 + s * 0.44, 0x6a4424, { stuff: W, skip: '' });
    K.box(s * 0.49, y, 4.2, s * 0.44, y + 0.1, 5.0, 0x6a4424, { stuff: W, skip: '' });
  }
  // The winch: cheeks, a drum with its turns of rope, a toothed wheel, a crank at each side.
  for (const s of [-1, 1]) {
    K.bar([s * 0.56, 0.28, -1.36], [s * 0.56, 1.42, -1.12], 0.1, 0.14, dark, { up: [1, 0, 0], stuff: W });
    K.bar([s * 0.56, 0.28, -0.8], [s * 0.56, 1.42, -1.04], 0.1, 0.14, dark, { up: [1, 0, 0], stuff: W });
    K.bar([s * 0.5, 1.25, -1.08], [s * 0.88, 1.25, -1.08], 0.05, 0.05, IRON_C, { up: UP, stuff: SKIN.IRON });
    K.bar([s * 0.86, 1.25, -1.08], [s * 0.86, 1.25 + s * 0.34, -1.08], 0.05, 0.05, IRON_C, { up: [0, 0, 1], stuff: SKIN.IRON });
    K.rod([s * 0.86, 1.25 + s * 0.32, -1.08], [s * 1.08, 1.25 + s * 0.32, -1.08], 0.035, 0x8a6238, { sides: 6, stuff: W });
  }
  K.turn([0, 1.25, -1.08], 'x', [[0, -0.48], [0.3, -0.48, IRON_C, SKIN.IRON], [0.3, -0.42, IRON_C, SKIN.IRON], [0.16, -0.4, IRON_C, SKIN.IRON], [0.16, 0.4, dark, W], [0.26, 0.42, IRON_C, SKIN.IRON], [0.26, 0.48, IRON_C, SKIN.IRON], [0, 0.48, IRON_C, SKIN.IRON]], { sides: 12 });
  lash(K, [0, 1.25, -1.08], [1, 0, 0], 0.17, 7, { thick: 0.05, sides: 9 });
  return pieces(K);
}
/** Lobster pots stacked three, two and one, a line and its float thrown down beside them. */
export function potStack(seed = 1) {
  const [K] = trio(seed + 15);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) lobsterPot(K, (hash3(i, j, 0, seed) - 0.5) * 0.12, i * 0.41, -0.62 + j * 0.62 + i * 0.31, 0.85, seed + i * 3 + j);
  K.line([[0.36, 0.42, -0.74], [0.46, 0.22, -0.9], [0.5, 0.04, -1.04], [0.38, 0.03, -1.12], [0.44, 0.03, -1.2]], 0.024, HEMP[0], { sides: 5 });
  K.orb([0.5, 0.1, -1.2], [0.1, 0.09, 0.1], CORK[0], { rows: 5, sides: 8, stuff: SKIN.WOOD });
  return pieces(K);
}
/** Fish crates set down on the planks: two full of the catch, one more on top, a bucket of water beside them. */
export function fishCrates(seed = 1) {
  const [K] = trio(seed + 21);
  fishCrate(K, -0.18, 0, -0.35, 0.88, 0.62, seed);
  fishCrate(K, -0.15, 0, 0.35, 0.9, 0.62, seed + 1);
  K.in([-0.12, 0.365, 0.03], 0.09, () => fishCrate(K, 0, 0, 0, 0.9, 0.62, seed + 2, seed % 2 === 0));
  pail(K, 0.6, 0, 0.42, 0.15, 0.3, 0x4f8fb0);
  return pieces(K);
}
/** A rack with nets hung out to dry on it, marker buoys leant by, a net in a heap. Its long axis is x. */
export function netRack(seed = 1) {
  const [K] = trio(seed + 27);
  for (const x of [-2.2, 0, 2.2]) {
    pole(K, [x, 0, 0], [x, 2.18, 0], 0.07, 0x6a4a2c, { sides: 6, ends: 'b' });
    for (const s of [-1, 1]) pole(K, [x, 0, s * 0.62], [x, 1.16, s * 0.05], 0.045, 0x5a3b22, { sides: 5, ends: '' });
    lash(K, [x, 1.1, 0], UP, 0.085, 2, { thick: 0.024, sides: 6 });
    lash(K, [x, 2.08, 0], [1, 0, 0], 0.09, 3, { thick: 0.022, sides: 6 });
  }
  pole(K, [-2.38, 2.08, 0], [2.38, 2.1, 0], 0.06, 0x7a5632, { sides: 6 });
  netSheet(K, [-2.12, 2.04, 0.08], [-0.1, 2.04, 0.08], 1.45, seed + 1, 0x3f7a60);
  netSheet(K, [0.12, 2.04, -0.08], [2.12, 2.04, -0.08], 1.25, seed + 2, 0x4a708a);
  markerBuoy(K, -1.3, 0, 0.5, 0.12, 0xe07a2a);
  markerBuoy(K, 1.3, 0, -0.5, -0.1, 0xc0392b);
  netHeap(K, 0.9, 0, 0.5, 0.48, 0.32, 0.34, seed + 3);
  return pieces(K);
}
/** A coil of mooring rope with a pair of floats. */
export function ropeCoil(seed = 1) {
  const [K] = trio(seed + 33);
  K.footHigh = 0.12;
  coil(K, 0, 0, 0, 0.4, { layers: 3 });
  for (const [x, y, z, r, c] of [[0.3, 0.3, -0.06, 0.11, 0], [0.41, 0.09, -0.24, 0.1, 1]]) {
    K.orb([x, y, z], [r, r * 0.92, r], CORK[c], { rows: 5, sides: 8, stuff: SKIN.WOOD });
    K.turn([x, y, z], 'x', [[r * 0.98, -0.016], [r * 1.05, 0, 0x7a6640], [r * 0.98, 0.016, 0x7a6640]], { sides: 8, stuff: SKIN.ROPE });
  }
  return pieces(K);
}
/** A gangplank `run` along +x and `rise` up to a ship's rail, its foot at the origin: cleated boards on two stringers, stanchions with rope hand lines, hooks over the rail. */
export function gangplank({ run = 5, rise = 2.3, wid = 1.1, seed = 1 } = {}) {
  const [K] = trio(seed + 39);
  K.foot = 0.86;
  const hz = wid / 2;
  const L = Math.hypot(run, rise);
  const f = [run / L, rise / L, 0];
  const n = [-f[1], f[0], 0];
  const at = (t, up = 0, z = 0) => [run * t + n[0] * up, 0.12 + rise * t + n[1] * up, z];
  for (const s of [-1, 1]) K.bar(at(0.005, -0.12, s * (hz - 0.07)), at(1, -0.12, s * (hz - 0.07)), 0.13, 0.2, 0x5a3a24, { up: n, stuff: SKIN.WOOD });
  // Boards laid the long way, cleats across them: closer together on a steep brow, which is climbed like a stair.
  K.boards(at(0, 0.03, hz), go([0, 0, 0], f, L), [0, 0, -wid], Math.max(3, Math.round(wid / 0.27)), 0.06, (k) => shade([0xa07848, 0x946c3e, 0xac8654][k % 3], 0.94 + hash3(k, seed, 1, 849) * 0.12), { ragged: 0.03 });
  const steep = rise / run > 0.8;
  const step = steep ? 0.3 : 0.42;
  const m = Math.floor((L - 0.3) / step);
  for (let k = 0; k <= m; k++) {
    const t = (0.2 + (k * (L - 0.4)) / m) / L;
    K.bar(at(t, steep ? 0.07 : 0.055, -hz + 0.06), at(t, steep ? 0.07 : 0.055, hz - 0.06), 0.075, steep ? 0.09 : 0.055, shade(0x6a4a28, 0.94 + (k % 3) * 0.08), { up: n, stuff: SKIN.WOOD });
  }
  const posts = Math.max(2, Math.round(L / 1.5));
  for (const s of [-1, 1]) {
    const z = s * (hz + 0.05);
    let last = null;
    for (let i = 0; i <= posts; i++) {
      const xm = 0.15 + ((run - 0.3) * i) / posts;
      const y = 0.12 + (rise * xm) / run;
      K.turn([xm, y - 0.14, z], 'y', [[0.05, 0], [0.05, 0.16, 0x5a3b22], [0.042, 1.06, 0x6a4a2c], [0.06, 1.09, 0xc9a23a, SKIN.BRASS], [0.055, 1.17, 0xd9a94a, SKIN.BRASS], [0, 1.19, 0xd9a94a, SKIN.BRASS]], { sides: 7, stuff: SKIN.WOOD, grain: 'along' });
      if (last) for (const [h, d, r] of [[0.9, 0.1, 0.032], [0.5, 0.07, 0.026]]) rope(K, [last[0], last[1] + h, z], [xm, y + h, z], d, { r, n: 5 });
      last = [xm, y];
    }
    K.line([[run - 0.16, rise + 0.12, s * (hz - 0.2)], [run + 0.22, rise + 0.12, s * (hz - 0.2)], [run + 0.32, rise + 0.06, s * (hz - 0.2)], [run + 0.32, rise - 0.18, s * (hz - 0.2)]], 0.045, IRON_C, { sides: 6, stuff: SKIN.IRON });
  }
  K.rod([-0.02, 0.08, -hz - 0.1], [-0.02, 0.08, hz + 0.1], 0.08, IRON_C, { sides: 9, stuff: SKIN.IRON });
  return pieces(K);
}

