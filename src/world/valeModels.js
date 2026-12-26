import { hash2, hash3, mix, shade, valueNoise } from '../engine/voxel.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { go, lerp3 } from './cutKit.js';
import { IRON_C, IRON_DARK, ROPE_C, crate, sack, wheel } from './furnish.js';
import { buildPine } from './models.js';
import { join } from './plantKit.js';
import { fieldRock } from './rockSculpt.js';

/**
 * What stands in Glassfall Vale (src/world/battlefield.js puts it there): the camps with their palisades and tents, the
 * kilns, the saltworks, the Delve's headframe, the beacon on the Crag, the last piers of the Ninth Gate. Each is made to
 * the measure of its obstacle in src/data/battlefield.js: `r` for round ones, `hw` and `hd` for boxes, foot at y 0.
 */

const TAU = Math.PI * 2;
/** Gateglass: what came down out of the Ninth Gate, and what the whole vale is fought for. */
export const GLASS = [0x5ff2d6, 0x8afbe6, 0x3fd8c4, 0xc8fff4];
const WOODS = [0x7a5130, 0x8a5e38, 0x6b4527, 0x946a42];
const DARK_WOOD = 0x52371f;
const STONES = [0x8d8a84, 0x7f7c78, 0x9a968e, 0x74726e];
const GATESTONE = [0xd9dce6, 0xc8ccd8, 0xe6e8f0, 0xb8bccb];
const BRICK = [0x7e4c39, 0x6d4030, 0x8a5843, 0x623c2d];
const SALTBRICK = [0xa8a096, 0x989088, 0xb4aca0, 0x8c847c];
const SNOW = 0xeef4fa;
const COALS = [0xff7a1a, 0xffc24a, 0xff5a14];
const CANVAS = 0xe6dabc;

const start = (seed = 1) => {
  const K = new Joiner(seed * 13 + 5);
  const G = new Joiner(seed * 13 + 6);
  G.foot = 1;
  G.vary = 0;
  return [K, G];
};
const pick = (list, ...k) => list[Math.floor(hash3(k[0] ?? 0, k[1] ?? 0, k[2] ?? 0, 731) * list.length) % list.length];

/** One spar of gateglass: clear at its edges, near white at its point. */
function spar(G, at, dir, len, r, seed = 1) {
  G.crystal(at, dir, len, r, (t, k) => (t > 0.72 ? GLASS[3] : GLASS[(k + seed) % 3]), { sides: 5, bands: 2, seed, shoulder: 0.66, neck: 0.8, foot: 0.7, tip: GLASS[3] });
}

/** Snow lying along the top of something: a low, soft-edged strip from a to b. */
function drift(K, a, b, w, h = 0.05, n = 4, seed = 1) {
  const f = [b[0] - a[0], 0, b[2] - a[2]];
  const l = Math.hypot(f[0], f[2]) || 1;
  const s = [-f[2] / l, 0, f[0] / l];
  const lift = [0, h * 0.4, h, h * 0.4, 0];
  K.of(SKIN.PLASTER).cloth(n, 4, (i, j) => {
    const p = lerp3(a, b, i / n);
    const e = (j / 4 - 0.5) * w * (0.9 + hash2(i, j, seed) * 0.2) * (i === 0 || i === n ? 0.7 : 1);
    return [p[0] + s[0] * e, p[1] + lift[j] * (i === 0 || i === n ? 0.3 : 0.8 + hash2(i, j, seed + 1) * 0.4), p[2] + s[2] * e];
  }, SNOW, { stuff: SKIN.PLASTER, out: [0, 1, 0] });
  K.of();
}

/* -------------------------------- the camps -------------------------------- */

/** A length of palisade: four stakes with their points cut, two rails lashed behind them. */
export function buildStakes(snow) {
  const [K] = start(1);
  for (let k = 0; k < 4; k++) {
    const x = -0.48 + k * 0.32;
    const top = 2.7 + hash2(k, 3, 7) * 0.42;
    const c = shade(WOODS[k], 0.94);
    const r = 0.15 + hash2(k, 5, 7) * 0.012;
    K.turn([x, 0, 0.02], 'y', [[r * 1.04, 0], [r, top * 0.5, c, SKIN.ROUGH], [r * 0.96, top, c, SKIN.ROUGH], [0, top + 0.34, snow ? SNOW : 0xc69a62, snow ? SKIN.PLASTER : SKIN.WOOD]], { sides: 7, grain: 'along', spin: k * 0.04 });
  }
  for (const [y, t] of [[0.95, 0.01], [2.18, -0.02]]) {
    K.rod([-0.66, y, -0.2], [0.66, y + t, -0.2], [0.075, 0.065], DARK_WOOD, { sides: 6, stuff: SKIN.ROUGH });
    for (const x of [-0.48, 0.16]) for (const s of [-0.03, 0.03]) K.turn([x + s, y, -0.09], 'x', [[0.17, -0.025], [0.19, 0, ROPE_C], [0.17, 0.025, ROPE_C]], { sides: 7, stuff: SKIN.ROPE, squash: 1.35, smooth: false });
  }
  return pieces(K);
}

/** A round campaign tent in its company's colours: walls and roof stretched over ribs, a scalloped fall, guys, a pennant. */
export function buildTent({ r }, hex, snow) {
  const [K] = start(hex & 63);
  const R = r - 0.16;
  const n = 12;
  const [wall, top] = [1.42, 3.92];
  const A = (i) => (i / (n * 2)) * TAU + TAU / 4 - TAU / (n * 2);
  const P = (i, rad, y) => [Math.cos(A(i)) * rad, y, Math.sin(A(i)) * rad];
  const slack = (i, k) => (((i % 2) + 2) % 2 ? 1 - k : 1);
  const door = (i) => i === 0 || i === 1;
  // The wall, panel by panel; the one at the door is tied back.
  K.cloth(n * 2, 2, (i, j) => P(i, (R + (1 - j / 2) * 0.05) * slack(i, 0.035), wall * (1 - j / 2) + 0.02), (i) => (door(i) ? 0x1d1712 : (i >> 1) % 3 === 1 ? hex : i % 4 < 2 ? CANVAS : shade(CANVAS, 0.93)), { out: null, seams: false });
  for (const s of [-1, 1]) {
    const a = TAU / 4 + s * (TAU / (n * 2)) * 1.02;
    const at = (o, y, d) => [Math.cos(a + s * o) * (R + d), y, Math.sin(a + s * o) * (R + d)];
    K.cloth(2, 4, (i, j) => at(-0.02 + (i / 2) * (0.1 + Math.abs(j - 2) * 0.05), wall * (1 - j / 4) + 0.03, 0.03 + (i === 1 ? 0.07 : 0.01)), shade(CANVAS, 1.03), { out: [Math.cos(a), 0, Math.sin(a)] });
    K.turn(at(0.03, wall * 0.5, 0.03), 'y', [[0.05, -0.03], [0.075, 0, ROPE_C], [0.05, 0.03, ROPE_C]], { sides: 6, stuff: SKIN.ROPE });
    K.rod(at(-0.05, 0, 0.03), at(-0.05, wall + 0.04, 0.03), 0.04, DARK_WOOD, { sides: 6, stuff: SKIN.WOOD });
  }
  // The roof: it hangs in a curve from the pole and sinks between its ribs.
  const nv = 6;
  const roof = (i, j) => {
    const t = j / nv;
    const rad = 0.13 + (R + 0.12 - 0.13) * t;
    return P(i, rad * slack(i, 0.03 * t), top - (top - wall + 0.04) * (t ** 0.78) - (((i % 2) + 2) % 2 ? 0.05 * Math.sin(t * Math.PI) : 0));
  };
  K.cloth(n * 2, nv, roof, (i, j) => {
    if (snow && hash3(i >> 1, j, 3, 4) > 0.42) return SNOW;
    return (i >> 1) % 3 === 1 || j === 0 ? hex : i % 4 < 2 ? CANVAS : shade(CANVAS, 0.93);
  }, { seams: false });
  // The fall under the eaves, cut in scallops.
  K.cloth(n * 2, 1, (i, j) => P(i, (R + 0.13) * slack(i, 0.03), wall - 0.03 - j * (((i % 2) + 2) % 2 ? 0.3 : 0.17)), (i) => ((i >> 1) % 2 ? hex : 0xf0e2b8), { seams: false });
  for (let i = 0; i < n * 2; i += 2) K.line([roof(i, 0), roof(i, 2), roof(i, 4), roof(i, nv)], 0.018, 0xb89f70, { sides: 4, ends: false });
  // Guys and pegs.
  for (let k = 0; k < 8; k++) {
    const i = 3 + k * 2.86;
    const e = P(i, R + 0.12, wall);
    const g = P(i, R + 0.36, 0.04);
    K.line([e, g], 0.013, ROPE_C, { sides: 3, ends: false });
    K.rod(go(g, [0, 1, 0], -0.04), go(g, [-(g[0] / R) * 0.1, 0.16, -(g[2] / R) * 0.1], 1), 0.025, DARK_WOOD, { sides: 5, stuff: SKIN.WOOD });
  }
  // The pole through it, a collar, a gilt knob and the pennant.
  K.turn([0, top - 0.05, 0], 'y', [[0.17, 0], [0.13, 0.1, hex, SKIN.CLOTH], [0.05, 0.14, DARK_WOOD, SKIN.WOOD], [0.045, 1.24, DARK_WOOD, SKIN.WOOD]], { sides: 8 });
  K.orb([0, top + 1.25, 0], 0.085, 0xe0b24a, { rows: 4, sides: 7, stuff: SKIN.BRASS });
  K.cloth(5, 2, (i, j) => [0.05 + i * 0.18, top + 1.12 - j * 0.26 * (1 - i / 5.4) - i * 0.03 - (i / 5) * 0.12, Math.sin(i * 1.3) * 0.07], (i, j) => shade(hex, j ? 0.94 : 1.06), { along: 'u' });
  // A mat before the door.
  K.box(-0.42, 0, R - 0.3, 0.42, 0.03, R + 0.12, 0x8a6a48, { stuff: SKIN.STRAW });
  return pieces(K);
}

/** Supply crates, stacked, the company's mark on the top one, a sack thrown down beside them. */
export function buildCrates({ hw, hd }, hex) {
  const [K] = start(3);
  K.in([-hw + 0.64, 0, -0.08], 0.05, () => crate(K, { w: 1.24, h: 1.08, d: hd * 1.66, wood: 0x9a6c42, nails: false }));
  K.in([hw - 0.68, 0, -0.14], -0.04, () => crate(K, { w: 1.28, h: 0.94, d: hd * 1.6, wood: 0x8a5e38, nails: false }));
  K.in([-0.26, 1.08, -0.1], 0.13, () => {
    crate(K, { w: 1.46, h: 0.92, d: hd * 1.36, wood: 0xa57a4c, nails: false });
    // A painted board with the ring of the Gate on it.
    K.box(-0.34, 0.24, hd * 0.68, 0.34, 0.7, hd * 0.68 + 0.035, hex, { stuff: SKIN.WOOD });
    K.turn([0, 0.47, hd * 0.68 + 0.035], 'z', [[0.17, 0], [0.165, 0.018, 0xf2e6c0], [0.11, 0.018, 0xf2e6c0], [0.105, 0, 0xf2e6c0]], { sides: 14, stuff: SKIN.WOOD, smooth: false });
  });
  K.in([hw - 0.4, 0.94, -0.2], 0.4, () => sack(K, { r: 0.3, h: 0.52 }));
  K.in([0.12, 0, hd - 0.24], 0.9, () => sack(K, { r: 0.25, h: 0.42, cloth: 0xbfa676 }));
  K.line([[-hw + 0.1, 1.1, 0.3], [-hw + 0.05, 0.9, 0.78], [-hw + 0.4, 0.5, 0.82], [-hw + 0.7, 0.1, 0.84]], 0.025, ROPE_C);
  return pieces(K);
}

/** A company's banner on a pole, for the gates of its camp. */
export function buildCampBanner(hex) {
  const [K] = start(hex & 31);
  K.turn([-0.88, 0, -0.08], 'y', [[0.09, 0], [0.08, 3, DARK_WOOD, SKIN.WOOD], [0.065, 6.3, DARK_WOOD, SKIN.WOOD]], { sides: 7, grain: 'along' });
  K.rod([-1.0, 5.98, -0.08], [0.88, 5.98, -0.08], 0.045, DARK_WOOD, { sides: 6, stuff: SKIN.WOOD });
  for (const p of [[-0.88, 6.36, -0.08], [0.9, 5.98, -0.08]]) K.orb(p, 0.085, 0xe0b24a, { rows: 4, sides: 7, stuff: SKIN.BRASS });
  const z = (x, y) => -0.06 + Math.sin(x * 4 + y * 1.4) * 0.05 * (y / 3.3);
  const at = (i, j) => {
    const x = (i / 8) * 1.44;
    const y = (j / 9) * (3.32 - Math.abs(i - 4) * 0.16);
    return [-0.64 + x, 5.92 - y, z(x, y)];
  };
  K.cloth(8, 9, at, (i, j) => (j < 1 ? shade(hex, 0.68) : i === 0 || i === 7 || j === 8 ? 0xe6c46a : hex), { seams: true, out: [0, 0, 1], back: 0.9 });
  // The ring of the Gate, both sides.
  for (const f of [1, -1]) for (let k = 0; k < 12; k++) {
    const p = (a, r) => {
      const [x, y] = [0.72 + Math.cos(a) * r, 1.55 + Math.sin(a) * r];
      return [-0.64 + x, 5.92 - y, z(x, y) + f * 0.02];
    };
    const [a, b] = [(k / 12) * TAU, ((k + 1) / 12) * TAU];
    K.of(SKIN.CLOTH).face([p(a, 0.3), p(b, 0.3), p(b, 0.42), p(a, 0.42)], [0, 0, f], 0xf2e6c0);
  }
  K.of();
  for (let k = 0; k < 4; k++) K.turn([-0.5 + k * 0.38, 5.96, -0.08], 'x', [[0.05, -0.03], [0.075, 0, shade(hex, 0.6)], [0.05, 0.03, shade(hex, 0.6)]], { sides: 6, stuff: SKIN.CLOTH });
  for (let k = 0; k < 4; k++) K.of(SKIN.STONE).chunk([-0.88 + Math.cos(k * 1.6) * 0.15, 0.06, -0.08 + Math.sin(k * 1.6) * 0.15], 0.13, STONES[k], { n: 7, seed: k });
  return pieces(K);
}

/** A hearth: a ring of stones round split logs on a bed of ash. */
export function buildHearth() {
  const [K] = start(7);
  K.of(SKIN.EARTH).mound(0, 0, 0.8, 0.07, [0x3a322e, 0x2a2420, 0x4a423e], { seed: 2, rings: 2, sides: 11 });
  K.of(SKIN.STONE);
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * TAU;
    const s = 0.22 + hash2(k, 1, 3) * 0.07;
    K.chunk([Math.cos(a) * 0.95, s * 0.55, Math.sin(a) * 0.95], [s * 1.05, s, s * 1.05], shade(STONES[k % 4], 0.8 + hash2(k, 2, 3) * 0.3), { n: 8, seed: k + 3 });
  }
  K.of();
  for (let k = 0; k < 5; k++) {
    const a = k * 1.257 + 0.3;
    const c = k % 2 ? 0x4a3628 : 0x5e4028;
    K.rod([Math.cos(a) * 0.62, 0.1, Math.sin(a) * 0.62], [Math.cos(a) * -0.06, 0.42, Math.sin(a) * -0.06], [0.1, 0.07], c, { sides: 6, stuff: SKIN.ROUGH });
  }
  return pieces(K);
}

/* -------------------------------- the kilns -------------------------------- */

/** An arched mouth in a round wall at +z, fire inside: a stone frame standing proud, an iron lintel over it. */
function mouth(K, G, z, w, h, stones, { fire = true, seed = 1 } = {}) {
  K.box(-w / 2, 0, z - 0.5, w / 2, h + 0.1, z - 0.06, 0x15110f, { stuff: SKIN.DARK, keep: true });
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) K.box(s * (w / 2 + 0.13) - 0.14, (h * k) / 3 + 0.006, z - 0.5, s * (w / 2 + 0.13) + 0.14, (h * (k + 1)) / 3, z + 0.02 + (k % 2) * 0.03, pick(stones, k, s, seed), { stuff: SKIN.STONE });
  const n = 7;
  for (let k = 0; k < n; k++) {
    const [a, b] = [Math.PI - (k / n) * Math.PI, Math.PI - ((k + 1) / n) * Math.PI];
    const p = (t, r, d) => [Math.cos(t) * r, h + Math.sin(t) * r * 0.62, d];
    const [ri, ro] = [w / 2 - 0.01, w / 2 + 0.27];
    const g = 0.02;
    K.of(SKIN.STONE).hexa([p(a - g, ri, z - 0.5), p(b + g, ri, z - 0.5), p(b + g, ro, z - 0.5), p(a - g, ro, z - 0.5), p(a - g, ri, z + 0.04), p(b + g, ri, z + 0.04), p(b + g, ro, z + 0.04), p(a - g, ro, z + 0.04)], pick(stones, k, 9, seed), { skip: 'n' });
  }
  K.of();
  if (!fire) return;
  for (let k = 0; k < 7; k++) G.chunk([(hash2(k, 1, seed) - 0.5) * w * 0.74, 0.1 + hash2(k, 2, seed) * 0.12, z - 0.08 - hash2(k, 3, seed) * 0.1], 0.11 + hash2(k, 4, seed) * 0.05, COALS[k % 3], { n: 7, seed: k });
}

/** A charcoal kiln: a beehive of sooty brick bound with iron, an ember at its vent and at its door. */
export function buildKiln({ r }, snow) {
  const [K, G] = start(11);
  const R = r - 0.2;
  const H = 3.46;
  const at = (y) => R * Math.sqrt(Math.max(0.02, 1 - (Math.max(0, y) / H) ** 2.6));
  const rows = 11;
  for (let q = 0; q < rows; q++) {
    // Courses draw in as they rise; soot thickens toward the vent.
    const [y0, y1] = [(q / rows) * (H - 0.14), ((q + 1) / rows) * (H - 0.14)];
    const soot = Math.max(0, q / rows - 0.42) * 1.35;
    const per = Math.max(7, Math.round((TAU * at(y0)) / 0.62));
    K.drum([0, 0, 0], at(y0), y0, y1, (a, b) => (snow && q > 7 && hash3(q, b, 1, 5) > 0.5 ? SNOW : mix(pick(BRICK, q, b, 3), 0x1c1816, Math.min(0.82, soot + hash3(q, b, 2, 6) * 0.16))), { row: 1, r1: at(y1), per, top: false, mortar: mix(0x5a463a, 0x1c1816, Math.min(0.8, soot + 0.2)), seed: q + 21, out: 0.03 });
  }
  // The vent.
  const v = H - 0.16;
  K.turn([0, v, 0], 'y', [[at(v) + 0.06, 0], [0.42, 0.1, 0x2a2220], [0.38, 0.32, 0x2a2220], [0.27, 0.34, 0x3a302c], [0.24, 0.14, 0x15110f, SKIN.DARK]], { sides: 11, stuff: SKIN.STONE });
  G.turn([0, v, 0], 'y', [[0.25, 0.2], [0, 0.26, 0xff8a2a]], { sides: 9 });
  // Hoops, drawn tight with a wedge.
  for (const y of [0.92, 2.02]) {
    const q = at(y) + 0.045;
    K.turn([0, y, 0], 'y', [[q - 0.04, -0.07], [q + 0.012, -0.065, IRON_C], [q + 0.004, 0.065, IRON_C], [q - 0.05, 0.07, IRON_C]], { sides: 22, stuff: SKIN.IRON, smooth: true });
    for (const a of [0.6, 3.9]) K.in([Math.cos(a) * q, y, Math.sin(a) * q], -a, () => K.box(-0.03, -0.13, -0.1, 0.07, 0.13, 0.1, IRON_DARK, { stuff: SKIN.IRON, keep: true }));
  }
  mouth(K, G, R + 0.1, 0.66, 0.6, BRICK, { seed: 3 });
  K.box(-0.55, 1.12, R - 0.4, 0.55, 1.22, R + 0.13, IRON_C, { stuff: SKIN.IRON, keep: true });
  // What was raked out, and the rake.
  for (let k = 0; k < 7; k++) K.of(SKIN.DARK).chunk([0.62 + hash2(k, 1, 5) * 0.5, 0.05, R - 0.12 + hash2(k, 2, 5) * 0.3], 0.07 + hash2(k, 3, 5) * 0.05, 0x26211f, { n: 6, seed: k });
  K.of();
  K.rod([-0.72, 0.02, R + 0.1], [-0.98, 1.5, R - 0.62], 0.025, WOODS[1], { sides: 5, stuff: SKIN.WOOD });
  return pieces(K, G);
}

/** Cordwood for the kilns, split and stacked between two posts. */
export function buildStack({ hw, hd }, snow) {
  const [K] = start(13);
  const r = 0.235;
  const L = hd * 1.96;
  for (let q = 0; q < 3; q++) {
    const n = 9 - q;
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * r * 2.12;
      const y = r + q * r * 1.78;
      const l = L * (0.93 + hash2(k, q, 3) * 0.08);
      const z = (hash2(k, q, 5) - 0.5) * 0.08;
      const s = r * (0.94 + hash2(k, q, 6) * 0.1);
      const c = shade(WOODS[Math.floor(hash2(k, q, 7) * 4)], 0.78 + hash2(k, q, 8) * 0.22);
      const spin = hash2(k, q, 9);
      K.turn([x, y, z - l / 2], 'z', [[s, 0], [s * 0.97, l, c, SKIN.ROUGH]], { sides: 7, grain: 'along', spin });
      for (const f of [-1, 1]) K.disc([x, y, z + (f * l) / 2], [0, 0, f], s * (f > 0 ? 0.97 : 1), shade(0xd8b888, 0.9 + hash2(k, q, 10) * 0.16), { sides: 7, stuff: SKIN.END, spin: f > 0 ? spin : -spin + 0.5 });
    }
  }
  for (const s of [-1, 1]) for (const z of [-0.5, 0.5]) {
    K.rod([s * (hw - 0.05), 0, z], [s * (hw - 0.02), 1.72 - (z > 0 ? 0.1 : 0), z], [0.075, 0.06], DARK_WOOD, { sides: 6, stuff: SKIN.ROUGH });
  }
  for (const s of [-1, 1]) K.line([[s * (hw - 0.04), 1.4, -0.5], [s * (hw - 0.04), 1.34, 0], [s * (hw - 0.04), 1.36, 0.5]], 0.022, ROPE_C, { sides: 4 });
  // The axe left in it.
  K.in([0.7, 1.22, 0.3], { roll: -0.7, yaw: 0.3 }, () => {
    K.rod([0, 0, 0], [0, 0.74, 0], 0.028, 0xb98a55, { sides: 6, stuff: SKIN.WOOD });
    K.hexa([[-0.02, 0, -0.02], [0.03, 0, -0.02], [0.03, 0.13, -0.02], [-0.02, 0.13, -0.02], [-0.02, -0.02, 0.02], [0.03, -0.02, 0.02], [0.03, 0.13, 0.02], [-0.02, 0.13, 0.02]], IRON_C);
    K.bar([0.02, 0.06, 0], [0.24, 0.05, 0], 0.045, 0.12, 0x9aa0aa, { up: [0, 1, 0], to: [0.15, 1.7], stuff: SKIN.IRON });
  });
  // Snow lying along the backs of the top row.
  if (snow) for (let k = 0; k < 7; k++) {
    const q = r * (1.03 + hash2(k, 1, 21) * 0.08);
    K.cloth(4, 4, (i, j) => {
      const a = Math.PI / 2 + (i / 4 - 0.5) * (1.7 + hash2(i, j, k) * 0.5) * (j === 0 || j === 4 ? 0.8 : 1);
      return [(k - 3) * r * 2.12 + Math.cos(a) * q, r * 4.56 + Math.sin(a) * q * (i === 0 || i === 4 ? 0.98 : 1.1), (j / 4 - 0.5) * L * (0.94 + hash2(k, i, 22) * 0.06)];
    }, SNOW, { stuff: SKIN.PLASTER, out: [0, 1, 0] });
  }
  return pieces(K);
}

/** Loose stuff heaped along a cart's bed. */
function load(K, hw, hd, y, tones, stuff) {
  K.of(stuff);
  for (const [x, h, w] of [[-hw * 0.42, 0.42, 0.62], [hw * 0.34, 0.52, 0.66]]) K.mound(x, 0, [w, hd * 0.82], h, tones, { seed: Math.round(x * 9), rings: 3, sides: 10, y });
  for (let k = 0; k < 14; k++) {
    const a = k * 2.399;
    const q = Math.sqrt((k + 0.5) / 14);
    K.chunk([Math.cos(a) * q * hw * 0.78, y + 0.12 + (1 - q) * 0.34, Math.sin(a) * q * hd * 0.6], 0.08 + hash2(k, 4, 7) * 0.05, tones[k % tones.length], { n: 6, seed: k });
  }
  K.of();
}

/** A hand cart, its load heaped: `salt` for the Stormwake's, charcoal for the Cinderguard's. */
export function buildCart({ hw, hd }, salt = false) {
  const [K] = start(salt ? 17 : 19);
  const [x, z, y] = [hw - 0.04, hd - 0.14, 0.76];
  const w = (k) => shade(WOODS[k & 3], 0.96);
  K.boards([-x, y, z], [x * 2, 0, 0], [0, 0, -z * 2], 5, 0.05, (k) => w(k));
  for (const s of [-1, 1]) {
    // Sides of three boards that flare, on stakes.
    for (let k = 0; k < 3; k++) K.bar([-x, y + 0.13 + k * 0.215, s * (z + 0.02 + k * 0.03)], [x, y + 0.13 + k * 0.215, s * (z + 0.02 + k * 0.03)], 0.035, 0.2, w(k + 1), { up: [0, 1, s * 0.14], stuff: SKIN.WOOD });
    for (const q of [-0.86, -0.3, 0.3, 0.86]) K.bar([q * x, y - 0.1, s * (z + 0.05)], [q * x, y + 0.72, s * (z + 0.14)], 0.07, 0.05, DARK_WOOD, { up: [0, 0, 1], stuff: SKIN.WOOD });
    K.bar([s * x, y + 0.27, -z], [s * x, y + 0.27, z], 0.04, 0.5, w(s + 2), { up: [0, 1, 0], stuff: SKIN.WOOD });
    // Under it.
    K.bar([-x + 0.05, y - 0.11, s * z * 0.62], [x + 0.02, y - 0.11, s * z * 0.62], 0.09, 0.12, DARK_WOOD, { up: [0, 1, 0], stuff: SKIN.WOOD });
    K.in([0, 0.7, s * (hd + 0.05)], s * 0, () => wheel(K, { r: 0.7, wide: 0.11, spokes: 8, wood: 0x7a5130 }));
    // The shafts, down on the ground.
    K.bar([x, y - 0.08, s * z * 0.62], [2.02, 0.06, s * z * 0.66], 0.075, 0.085, w(2), { to: [0.7, 0.7], stuff: SKIN.WOOD });
  }
  K.rod([0, 0.7, -hd - 0.08], [0, 0.7, hd + 0.08], 0.055, IRON_DARK, { sides: 6, stuff: SKIN.IRON });
  K.bar([1.86, 0.17, -z * 0.68], [1.86, 0.17, z * 0.68], 0.06, 0.06, DARK_WOOD, { stuff: SKIN.WOOD });
  load(K, hw, hd, y + 0.34, salt ? [0xf6f6f0, 0xe4e6e2, 0xffffff] : [0x2c2826, 0x383230, 0x221e1c], salt ? SKIN.PLASTER : SKIN.DARK);
  K.in([hw * 0.78, y + 0.36, 0.1], 0.5, () => sack(K, { r: 0.27, h: 0.56, cloth: salt ? 0xd8c8a0 : 0x8a7454, open: salt ? 0xf6f6f0 : 0x26211f }));
  K.rod([-hw * 0.5, y + 0.5, 0.1], [-hw * 0.72, y + 1.3, -0.12], 0.025, 0xb98a55, { sides: 5, stuff: SKIN.WOOD });
  return pieces(K);
}

/* -------------------------------- the saltworks -------------------------------- */

/** A salt boiler: a brick furnace with a wide iron pan of brine on it, crusted at the rim, and a stack behind. */
export function buildBoiler({ r }, snow) {
  const [K, G] = start(23);
  const R = r - 0.34;
  K.drum([0, 0, 0], R, 0, 1.24, SALTBRICK, { row: 0.31, long: 0.62, mortar: 0x5a5650, top: false, seed: 41 });
  mouth(K, G, R + 0.12, 0.62, 0.42, SALTBRICK, { seed: 5 });
  // The pan: a flared iron dish on the wall, riveted, with a white crust along its lip.
  K.turn([0, 0, 0], 'y', [[R - 0.05, 1.22], [r - 0.12, 1.3, IRON_C], [r - 0.06, 1.86, IRON_C], [r + 0.02, 1.88, shade(IRON_C, 1.2)], [r + 0.02, 1.94, shade(IRON_C, 1.2)], [r - 0.16, 1.94, IRON_C], [r - 0.2, 1.6, IRON_DARK]], { sides: 24, stuff: SKIN.IRON });
  for (let k = 0; k < 24; k += 2) {
    const a = (k / 24) * TAU;
    K.orb([Math.cos(a) * (r - 0.085), 1.62, Math.sin(a) * (r - 0.085)], 0.04, shade(IRON_C, 1.3), { rows: 3, sides: 5, stuff: SKIN.IRON });
  }
  K.of(SKIN.ICE).turn([0, 0, 0], 'y', [[r - 0.18, 1.66], [r * 0.4, 1.67, 0xcfe6e2], [0, 1.67, 0xdcf0ec]], { sides: 20 });
  K.of(SKIN.PLASTER);
  for (let k = 0; k < 17; k++) {
    const a = k * 0.37 + hash2(k, 1, 6) * 0.2;
    const q = 0.13 + hash2(k, 2, 6) * 0.1;
    K.chunk([Math.cos(a) * (r - 0.2), 1.74 + hash2(k, 3, 6) * 0.1, Math.sin(a) * (r - 0.2)], [q, q * 0.7, q], k % 3 ? 0xf4f2ea : 0xe2e4de, { n: 7, seed: k });
  }
  K.mound(-r * 0.44, -r * 0.18, [0.56, 0.46], 0.5, [0xffffff, 0xf0f0ea, 0xe4e6e2], { seed: 4, rings: 3, sides: 11, y: 1.64 });
  for (let k = 0; k < 5; k++) K.chunk([Math.cos(k * 2.4) * 0.8 + 0.5, 1.67, Math.sin(k * 2.4) * 0.7 + 0.2], [0.24, 0.02, 0.18], 0xf0f0ea, { n: 7, seed: k + 30 });
  K.of();
  // A skimmer laid over the pan.
  K.rod([0.1, 1.98, 0.6], [r + 0.02, 2.02, -0.5], 0.03, 0xb98a55, { sides: 6, stuff: SKIN.WOOD });
  K.turn([0.0, 1.96, 0.64], 'y', [[0.02, 0], [0.2, 0.03, IRON_C], [0.21, 0.06, IRON_C], [0.17, 0.04, IRON_DARK], [0, 0.03, IRON_DARK]], { sides: 9, stuff: SKIN.IRON });
  // The stack.
  const z = -r + 0.44;
  const soot = (q, k) => mix(pick(SALTBRICK, q, k, 7), 0x2a2624, Math.min(0.85, Math.max(0, (q - 7) / 9)));
  K.masonry(-0.36, 0, z - 0.36, 0.36, 4.74, z + 0.36, soot, { row: 0.32, long: 0.42, mortar: 0x4a4642, seed: 9 });
  const cap = snow ? 0xd8dee4 : 0x5a544e;
  K.of(SKIN.STONE);
  K.box(-0.47, 4.74, z - 0.47, 0.47, 4.92, z + 0.47, cap, { keep: true });
  for (const s of [-1, 1]) {
    K.box(s * 0.35 - 0.1, 4.92, z - 0.45, s * 0.35 + 0.1, 5.1, z + 0.45, shade(cap, 0.94));
    K.box(-0.25, 4.92, z + s * 0.35 - 0.1, 0.25, 5.1, z + s * 0.35 + 0.1, shade(cap, 0.94));
  }
  K.of();
  K.box(-0.25, 4.92, z - 0.25, 0.25, 4.94, z + 0.25, 0x120f0e, { stuff: SKIN.DARK });
  if (snow) drift(K, [-0.44, 5.1, z + 0.35], [0.44, 5.1, z + 0.35], 0.22, 0.07);
  // Split wood by the mouth.
  for (let k = 0; k < 5; k++) K.rod([0.72 + (k % 3) * 0.17, 0.09 + (k > 2 ? 0.15 : 0), R + 0.06], [0.76 + (k % 3) * 0.17 + (k > 2 ? 0.08 : 0), 0.09 + (k > 2 ? 0.15 : 0), R - 0.5], 0.08, WOODS[k & 3], { sides: 6, stuff: SKIN.ROUGH });
  return pieces(K, G);
}

/** Salt raked into heaps on boards, a shovel left standing in one. */
export function buildSaltheap({ hw, hd }) {
  const [K, G] = start(29);
  K.of(SKIN.PLASTER);
  K.mound(-hw * 0.42, 0, [hw * 0.56, hd * 0.98], 1.12, [0xf8f8f3, 0xeceee8, 0xffffff], { seed: 3, rings: 4, sides: 14, shape: (t) => (1 - t) ** 1.15 });
  K.mound(hw * 0.44, 0.02, [hw * 0.5, hd * 0.92], 0.88, [0xf2f2ec, 0xe6e8e2, 0xfcfcf8], { seed: 5, rings: 4, sides: 13, shape: (t) => (1 - t) ** 1.15 });
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4;
    K.chunk([Math.cos(a) * hw * (0.6 + hash2(k, 1, 7) * 0.32), 0.05, Math.sin(a) * hd * 0.84], 0.07 + hash2(k, 2, 7) * 0.08, k % 3 ? 0xf4f4ee : 0xe0e2dc, { n: 6, seed: k });
  }
  K.of();
  for (const [x, y, z, k] of [[-hw * 0.56, 0.36, hd * 0.5, 1], [-hw * 0.3, 0.42, hd * 0.42, 2], [hw * 0.55, 0.3, hd * 0.46, 3], [-hw * 0.5, 0.4, -hd * 0.46, 4]]) spar(G, [x, y - 0.08, z], [(x > 0 ? 1 : -1) * 0.3, 1, z], 0.26, 0.05, k);
  // The shovel, blade down in the salt.
  K.in([hw * 0.44, 0.62, 0], { roll: 0.14, pitch: -0.08 }, () => {
    K.rod([0, 0.1, 0], [0, 1.34, 0], 0.032, 0xa8794a, { sides: 6, stuff: SKIN.WOOD });
    K.bar([-0.15, 1.38, 0], [0.15, 1.38, 0], 0.06, 0.06, 0x8a5e38, { stuff: SKIN.WOOD });
    K.box(-0.16, -0.12, -0.015, 0.16, 0.2, 0.015, 0x8a909c, { stuff: SKIN.IRON, keep: true });
    K.bar([0, 0.1, 0.02], [0, 0.36, 0], 0.07, 0.05, IRON_C, { stuff: SKIN.IRON });
  });
  // A basket for carrying it.
  K.in([hw * 0.02, 0, hd * 0.66], 0, () => K.turn([0, 0, 0], 'y', [[0.17, 0], [0.24, 0.26, 0xb58a50], [0.26, 0.3, 0x8a6236], [0.21, 0.28, 0x8a6236], [0.18, 0.2, 0xf6f6f0, SKIN.PLASTER], [0, 0.27, 0xffffff, SKIN.PLASTER]], { sides: 11, stuff: SKIN.STRAW }));
  return pieces(K, G);
}

/* -------------------------------- stone and wall -------------------------------- */

/** Highland stone, frost-split, with a little gateglass bedded in it where the rain of it struck. */
export function buildValeRock({ r }, seed, snow) {
  const stone = fieldRock(seed + 3, true, snow ? 'snow' : 'grey', r * 1.75, r * 1.6, r * 1.28, { shape: ['outcrop', 'ledges', 'standing'][seed % 3] });
  const [K, G] = start(seed);
  const a = hash2(seed, 1, 9) * TAU;
  for (let k = 0; k < 4; k++) {
    const b = a + (k - 1.5) * 0.42;
    const d = r * (0.58 + (k % 2) * 0.14);
    spar(G, [Math.cos(b) * d, r * (0.12 + (k % 2) * 0.1), Math.sin(b) * d], [Math.cos(b) * 0.75, 1, Math.sin(b) * 0.75], 0.5 + ((k + seed) % 3) * 0.34, 0.1 + (k % 2) * 0.05, k + seed);
  }
  // Scree at its foot.
  K.of(SKIN.STONE);
  for (let k = 0; k < 6; k++) {
    const b = k * 1.05 + seed;
    const q = 0.14 + hash2(k, seed, 11) * 0.14;
    K.chunk([Math.cos(b) * r * 0.86, q * 0.4, Math.sin(b) * r * 0.82], [q, q * 0.8, q], STONES[k % 4], { n: 7, seed: k + seed });
  }
  return join([...stone, ...pieces(K, G)]);
}

/** A drystone wall, waist high: long stones laid flat, cope stones on edge, slumped at one end. */
export function buildValeWall({ hw, hd }, seed, snow) {
  const [K] = start(seed + 31);
  const top = (x) => 0.82 - valueNoise((x + hw) * 1.6, seed, 101) * 0.2 - Math.max(0, x - (hw - 1.1)) * 0.42;
  const rows = 4;
  K.of(SKIN.STONE, [1, 0, 0]);
  for (let q = 0; q < rows; q++) {
    let x = -hw + (q % 2 ? 0 : hash2(q, seed, 5) * 0.2);
    let k = 0;
    while (x < hw - 0.12) {
      const l = Math.min(hw - x, 0.42 + hash3(q, k, seed, 6) * 0.4);
      const h = top(x + l / 2) / rows;
      const y = q * h;
      const w = hd * (0.98 - q * 0.05);
      const c = hash3(q, k, seed, 8) > 0.86 ? mix(STONES[k & 3], 0x7a8a50, 0.45) : pick(STONES, q, k, seed);
      if (q < rows - 1 || hash3(q, k, seed, 9) > (x > hw - 1.4 ? 0.6 : 0.08)) {
        const j = (n) => (hash3(q * 9 + n, k, seed, 7) - 0.5) * 0.07;
        const [a, b, y0, y1] = [x + 0.008, x + l - 0.008, y + (q ? 0.008 : 0), y + h];
        K.next();
        K.hexa([[a, y0, -w + j(1)], [b, y0, -w + j(2)], [b, y1 + j(3) * 0.4, -w * 0.97 + j(2)], [a, y1 + j(4) * 0.4, -w * 0.97 + j(1)], [a, y0, w + j(5)], [b, y0, w + j(6)], [b, y1 + j(3) * 0.4, w * 0.97 + j(6)], [a, y1 + j(4) * 0.4, w * 0.97 + j(5)]], c, { skip: q ? '' : 'a' });
      }
      x += l;
      k++;
    }
  }
  // Copes on edge, leaning on one another.
  for (let x = -hw + 0.1, k = 0; x < hw - 1.3; x += 0.2 + hash2(k, seed, 12) * 0.08, k++) {
    if (hash2(k, seed, 13) > 0.9) continue;
    const y = top(x) - 0.02;
    const h = 0.2 + hash2(k, seed, 15) * 0.07;
    K.of(SKIN.STONE).in([x, y, 0], { roll: -0.2 - hash2(k, seed, 14) * 0.16 }, () => {
      K.box(-0.075, 0, -hd * 0.8, 0.075, h, hd * 0.8, pick(STONES, k, seed, 16), { keep: true, skip: 'n' });
      if (snow) K.hexa([[-0.09, h - 0.03, -hd * 0.83], [0.14, h - 0.03, -hd * 0.83], [0.1, h + 0.06, -hd * 0.72], [-0.05, h + 0.08, -hd * 0.72], [-0.09, h - 0.03, hd * 0.83], [0.14, h - 0.03, hd * 0.83], [0.1, h + 0.05, hd * 0.72], [-0.05, h + 0.07, hd * 0.72]], SNOW, { skip: 'a' });
    });
  }
  // What fell.
  for (let k = 0; k < 6; k++) K.chunk([hw - 0.75 + hash2(k, seed, 17) * 0.8, 0.08, (hash2(k, seed, 18) - 0.5) * hd * 1.9], [0.2, 0.11, 0.15], STONES[k & 3], { n: 8, seed: k + seed });
  K.of();
  return pieces(K);
}

/* -------------------------------- the Ninth Gate -------------------------------- */

const RUNE = [
  [[0, -1, 0, 1], [-0.7, 0.3, 0.7, 0.3]], [[-0.6, -1, 0.6, 1], [0.6, -1, 0.6, 0.2]], [[-0.7, 0, 0, 1], [0, 1, 0.7, 0], [0, -1, 0, 1]],
  [[-0.5, -1, -0.5, 1], [-0.5, 1, 0.6, 0.2], [0.6, 0.2, -0.5, -0.1]], [[-0.6, 0.8, 0, 0.1], [0.6, 0.8, 0, 0.1], [0, 0.1, 0, -1]],
];
/** A rune cut in a flat face and alight: `o` its middle, `u` across, `v` up, `s` half its height. */
function rune(G, o, u, v, n, s, k, color) {
  for (const [a, b, c, d] of RUNE[((k % 5) + 5) % 5]) {
    const p = (x, y) => go(go(go(o, u, x * s * 0.62), v, y * s), n, 0.012);
    const l = Math.hypot((c - a) * 0.62, d - b);
    const t = [(-(d - b) / l) * 0.1, (((c - a) * 0.62) / l) * 0.1];
    const q = (x, y, f) => p(x + (t[0] * f) / 0.62, y + t[1] * f);
    G.face([q(a, b, -1), q(a, b, 1), q(c, d, 1), q(c, d, -1)], n, color);
  }
}

/** Stones of the Ninth Gate where they fell, their runes still alight. */
export function buildRubble({ hw, hd }) {
  const [K, G] = start(37);
  const block = (at, turn, w, h, d, k) => {
    const c = GATESTONE[k & 3];
    K.in(at, turn, () => G.in(at, turn, () => {
      K.of(SKIN.MARBLE).box(-w / 2, 0, -d / 2, w / 2, h, d / 2, c, { keep: true });
      // A raised border, a rune in it on the faces one sees.
      for (const f of [-1, 1]) {
        for (const y of [0.04, h - 0.12]) K.box(-w / 2 + 0.03, y, f * (d / 2) - 0.035, w / 2 - 0.03, y + 0.08, f * (d / 2) + 0.035, shade(c, 1.05), { keep: true });
        for (let q = 0; q < Math.round(w / 0.42); q++) rune(G, [(q - (Math.round(w / 0.42) - 1) / 2) * 0.4, h / 2, f * (d / 2)], [f, 0, 0], [0, 1, 0], [0, 0, f], Math.min(0.16, h * 0.24), k + q, GLASS[q % 2]);
      }
      K.of();
    }));
  };
  block([-hw * 0.48, 0.02, 0.06], { yaw: 0.12, roll: 0.05 }, hw * 0.94, 0.74, hd * 1.3, 1);
  block([hw * 0.46, 0.05, -hd * 0.3], { yaw: -0.22, roll: -0.16, pitch: 0.06 }, hw * 0.86, 1.02, hd * 1.05, 2);
  block([hw * 0.56, 0, hd * 0.62], { yaw: 0.4 }, hw * 0.6, 0.42, hd * 0.52, 3);
  // A length of shaft, on its side.
  K.of(SKIN.MARBLE).turn([-hw * 0.72, 0.93, 0.2], [0.94, 0.08, -0.34], [[0, 0], [0.2, 0, GATESTONE[0]], [0.21, 0.06, GATESTONE[2]], [0.18, 0.1, GATESTONE[2]], [0.18, 0.72, GATESTONE[0]], [0, 0.78, GATESTONE[1]]], { sides: 10 });
  for (let k = 0; k < 7; k++) K.chunk([Math.cos(k * 1.9) * hw * 0.82, 0.07, Math.sin(k * 1.9) * hd * 0.86], [0.15, 0.1, 0.12], GATESTONE[k & 3], { n: 7, seed: k });
  K.of();
  spar(G, [0.04, 0.3, 0.2], [0.2, 1, 0.5], 0.72, 0.1, 3);
  spar(G, [-0.08, 0.3, 0.3], [-0.5, 1, 0.5], 0.46, 0.07, 4);
  return pieces(K, G);
}

/** One pier of the Ninth Gate: leaning, its arch broken off overhead, runes up its inner face, gateglass grown down the break. */
export function buildGatepier() {
  const [K, G] = start(41);
  const H = 10.3;
  // It leans in over the way (+x), and narrows.
  const lean = (y) => (y / H) ** 2 * 1.0;
  const hx = (y) => 1.46 * (1 - (y / H) * 0.27);
  const hz = (y) => hx(y) * 0.8;
  const ring = (y, g = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [lean(y) + a * (hx(y) + g), y, b * (hz(y) + g)]);
  const course = (y0, y1, c, g = 0, g1 = g) => K.next().hexa([...ring(y0, g), ...ring(y1, g1)], c);
  K.of(SKIN.MARBLE);
  course(0, 0.34, GATESTONE[3], 0.24);
  course(0.34, 0.6, GATESTONE[1], 0.14, 0.04);
  const cuts = [0.6, 1.7, 2.8, 3.95, 5.1, 6.25, 7.4, 8.5, 9.5];
  for (let k = 0; k < 8; k++) {
    const banded = k === 2 || k === 5;
    course(cuts[k] + 0.012, cuts[k + 1], GATESTONE[k % 4], 0);
    if (banded) {
      course(cuts[k + 1] - 0.16, cuts[k + 1] + 0.14, GATESTONE[2], 0.1);
      course(cuts[k + 1] - 0.06, cuts[k + 1] + 0.04, 0x9aa6b8, 0.14);
    }
  }
  // A long sunk panel on each side face, framed.
  for (const f of [-1, 1]) for (const [y0, y1] of [[0.9, 3.6], [4.3, 7.0]]) {
    const p = (y, q, o = 0.03) => [lean(y) + q * hx(y) * 0.62, y, f * (hz(y) + o)];
    for (const [a, b] of [[p(y0, -1), p(y1, -1)], [p(y0, 1), p(y1, 1)], [p(y0, -1), p(y0, 1)], [p(y1, -1), p(y1, 1)]]) K.bar(a, b, 0.09, 0.09, GATESTONE[2], { stuff: SKIN.MARBLE });
    for (let q = 0; q < 3; q++) {
      const y = y0 + ((q + 0.5) * (y1 - y0)) / 3;
      rune(G, p(y, 0, 0.0), [f, 0, 0], [0, 1, 0], [0, 0, f], 0.3, q + (f > 0 ? 1 : 3), GLASS[(q + 1) % 3]);
    }
  }
  // The rune channel up the inner face: jambs, and the light between them.
  for (const z of [-0.3, 0.3]) for (let k = 0; k < 8; k++) {
    const [a, b] = [cuts[k] + 0.05, cuts[k + 1] - 0.02];
    K.bar([lean(a) + hx(a) + 0.02, a, z], [lean(b) + hx(b) + 0.02, b, z], 0.12, 0.12, GATESTONE[(k + 1) & 3], { stuff: SKIN.MARBLE });
  }
  for (let k = 0; k < 17; k++) {
    const y = 0.95 + k * 0.51;
    const p = [lean(y) + hx(y), y, 0];
    if (k % 2) rune(G, p, [0, 0, -1], [0, 1, 0], [1, 0, 0], 0.2, k, GLASS[1]);
    else {
      const q = [lean(y + 0.2) + hx(y + 0.2), y + 0.2, 0];
      G.bar(go(p, [0, -0.2, 0], 1), q, 0.03, 0.12, GLASS[k % 3], { up: [0, 0, 1] });
    }
  }
  // The broken head, and the springing of the arch.
  for (let k = 0; k < 7; k++) {
    const y = 9.42 + hash2(k, 1, 5) * 0.5;
    K.of(SKIN.MARBLE).chunk([lean(9.5) + (hash2(k, 2, 5) - 0.55) * hx(9.5) * 1.5, y, (hash2(k, 3, 5) - 0.5) * hz(9.5) * 1.4], [0.46, 0.5 + hash2(k, 4, 5) * 0.6, 0.42], GATESTONE[k & 3], { n: 9, seed: k + 2 });
  }
  const arch = [[1.55, 7.75], [2.05, 8.55], [2.5, 9.15], [2.92, 9.5]];
  for (let k = 0; k < 3; k++) {
    const [a, b] = [arch[k], arch[k + 1]];
    const t = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(...t);
    const n = [(-t[1] / l) * 0.62, (t[0] / l) * 0.62];
    const w = 0.62 - k * 0.05;
    K.next().hexa([[a[0], a[1], -w], [a[0] + n[0], a[1] + n[1], -w], [a[0] + n[0], a[1] + n[1], w], [a[0], a[1], w], [b[0], b[1], -w], [b[0] + n[0], b[1] + n[1], -w], [b[0] + n[0], b[1] + n[1], w], [b[0], b[1], w]], GATESTONE[(k * 2 + 1) & 3]);
    K.bar([a[0] + 0.02, a[1] - 0.02, w * 0.6], [b[0] + 0.02, b[1] - 0.02, w * 0.6], 0.12, 0.1, GATESTONE[2], { stuff: SKIN.MARBLE });
    K.bar([a[0] + 0.02, a[1] - 0.02, -w * 0.6], [b[0] + 0.02, b[1] - 0.02, -w * 0.6], 0.12, 0.1, GATESTONE[2], { stuff: SKIN.MARBLE });
  }
  K.of();
  for (const [p, d, l, r] of [[[2.86, 9.42, 0.1], [0.6, -1, 0.1], 1.15, 0.2], [[2.6, 9.15, -0.3], [0.3, -1, -0.3], 0.8, 0.15], [[2.7, 9.5, 0.3], [0.8, 0.5, 0.4], 0.7, 0.14], [[-1.2, 0.5, 1.1], [-0.3, 1, 0.35], 1.7, 0.24], [[-0.8, 0.5, 1.2], [0.1, 1, 0.5], 1.1, 0.17], [[-1.5, 0.4, 0.8], [-0.7, 1, 0.2], 0.9, 0.14]]) spar(G, p, d, l, r, Math.round(l * 10));
  for (let k = 0; k < 6; k++) K.of(SKIN.MARBLE).chunk([Math.cos(k * 1.1 + 1) * 1.72, 0.1, Math.sin(k * 1.1 + 1) * 1.42], [0.24, 0.16, 0.2], GATESTONE[k & 3], { n: 8, seed: k + 20 });
  return pieces(K, G);
}

/** Gateglass standing up out of the ground. */
export function buildShards(seed) {
  const [K, G] = start(seed + 43);
  const n = 4 + (seed % 2);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + seed;
    const d = k ? 0.17 + hash2(k, seed, 3) * 0.14 : 0;
    const l = k ? 0.35 + hash2(k, seed, 4) * 0.55 : 1.4;
    spar(G, [Math.cos(a) * d, -0.05, Math.sin(a) * d], [Math.cos(a) * (k ? 0.45 : 0.1), 1, Math.sin(a) * (k ? 0.45 : 0.1)], l, k ? 0.09 : 0.14, k + seed);
  }
  // The turf it broke.
  K.of(SKIN.EARTH);
  for (let k = 0; k < 4; k++) K.chunk([Math.cos(k * 1.6 + seed) * 0.33, 0.01, Math.sin(k * 1.6 + seed) * 0.33], [0.12, 0.06, 0.1], k % 2 ? 0x6a5a44 : 0x7a7c78, { n: 6, seed: k });
  return pieces(K, G);
}

/* -------------------------------- the Crag and the Delve -------------------------------- */

/** The beacon: a round watch tower with an iron basket on its roof. */
export function buildBeacon(snow) {
  const [K] = start(47);
  const R = 2.46;
  K.drum([0, 0, 0], R + 0.22, 0, 0.62, STONES.map((c) => shade(c, 0.82)), { row: 0.31, long: 0.8, mortar: 0x4a4642, seed: 3, inner: R - 0.1 });
  K.drum([0, 0, 0], R, 0.6, 6.32, STONES, { row: 0.44, long: 0.74, mortar: 0x55524e, seed: 5, r1: R - 0.12, top: false });
  // Corbels, and the walk they carry.
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU;
    K.in([Math.cos(a) * (R - 0.14), 5.92, Math.sin(a) * (R - 0.14)], -a, () => K.of(SKIN.STONE).hexa([[0, 0, -0.14], [0.12, 0, -0.14], [0.42, 0.42, -0.14], [0, 0.42, -0.14], [0, 0, 0.14], [0.12, 0, 0.14], [0.42, 0.42, 0.14], [0, 0.42, 0.14]], STONES[k & 3]));
  }
  K.of();
  K.turn([0, 0, 0], 'y', [[R - 0.2, 6.32], [R + 0.36, 6.34, 0x8a8780], [R + 0.36, 6.72, 0x9a968e], [0, 6.74, snow ? SNOW : 0x7c7974]], { sides: 24, stuff: SKIN.STONE, smooth: false });
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    K.in([Math.cos(a) * (R + 0.12), 6.7, Math.sin(a) * (R + 0.12)], -a, () => {
      K.of(SKIN.STONE);
      K.box(-0.2, 0, -0.42, 0.22, 0.6, 0.42, STONES[k & 3], { keep: true });
      K.box(-0.24, 0.6, -0.46, 0.26, 0.7, 0.46, snow ? SNOW : shade(STONES[k & 3], 1.1), { keep: true, stuff: snow ? SKIN.PLASTER : SKIN.STONE });
      K.of();
    });
  }
  // The door, facing the standard: planks in an arch of dressed stone, a step before it.
  const z = R + 0.02;
  K.of(SKIN.STONE).box(-0.72, 0, R + 0.12, 0.72, 0.3, R + 0.5, 0x7c7974);
  K.box(-0.6, 0.3, R + 0.02, 0.6, 0.62, R + 0.32, 0x8a8780);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) K.box(s * 0.58 - 0.17, 0.62 + k * 0.37, z - 0.4, s * 0.58 + 0.17, 0.62 + (k + 1) * 0.37 - 0.012, z + 0.1 + (k % 2) * 0.03, STONES[(k + s + 1) & 3], { keep: true });
  for (let k = 0; k < 7; k++) {
    const [a, b] = [Math.PI - (k / 7) * Math.PI - 0.015, Math.PI - ((k + 1) / 7) * Math.PI + 0.015];
    const p = (t, r, d) => [Math.cos(t) * r, 2.1 + Math.sin(t) * r, d];
    K.next().hexa([p(a, 0.42, z - 0.4), p(b, 0.42, z - 0.4), p(b, 0.76, z - 0.4), p(a, 0.76, z - 0.4), p(a, 0.42, z + 0.12), p(b, 0.42, z + 0.12), p(b, 0.76, z + 0.12), p(a, 0.76, z + 0.12)], STONES[k & 3], { skip: 'n' });
  }
  K.of();
  K.boards([-0.42, 0.62, z + 0.0], [0, 1.86, 0], [0.84, 0, 0], 4, 0.08, (k) => shade(DARK_WOOD, 1 + (k % 2) * 0.12));
  for (const y of [0.98, 1.86]) K.box(-0.4, y, z, 0.4, y + 0.09, z + 0.03, IRON_C, { stuff: SKIN.IRON, keep: true });
  K.turn([0.26, 1.42, z + 0.03], 'z', [[0.05, 0], [0.08, 0.01, IRON_C], [0.08, 0.035, IRON_C], [0.05, 0.045, IRON_C]], { sides: 8, stuff: SKIN.IRON });
  // Slits up the stair.
  for (const [a, y] of [[1.2, 2.9], [3.6, 3.9], [5.4, 4.9], [2.5, 4.4]]) K.in([Math.cos(a) * (R - 0.06), y, Math.sin(a) * (R - 0.06)], -a, () => {
    K.box(0, 0, -0.1, 0.13, 0.86, 0.1, 0x14110f, { stuff: SKIN.DARK, keep: true });
    K.of(SKIN.STONE);
    for (const s of [-1, 1]) K.box(0, -0.06, s * 0.18 - 0.08, 0.17, 0.92, s * 0.18 + 0.08, 0x9a968e, { keep: true });
    K.box(0, 0.86, -0.3, 0.19, 1.02, 0.3, 0x8a8780, { keep: true });
    K.box(0, -0.16, -0.3, 0.2, 0, 0.3, 0x8a8780, { keep: true });
    K.of();
  });
  // The basket: legs, a floor and hoops of iron, the wood laid in it.
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.785;
    const p = (l, y) => [Math.cos(a) * l, y, Math.sin(a) * l];
    K.bar(p(0.98, 6.72), p(0.66, 8.02), 0.12, 0.12, IRON_DARK, { up: [Math.cos(a), 0, Math.sin(a)], stuff: SKIN.IRON });
    const b = a + TAU / 4;
    K.bar(p(0.9, 7.1), [Math.cos(b) * 0.78, 7.6, Math.sin(b) * 0.78], 0.06, 0.06, IRON_DARK, { stuff: SKIN.IRON });
  }
  K.turn([0, 7.98, 0], 'y', [[0, 0], [0.72, 0.02, IRON_DARK], [0.76, 0.1, IRON_DARK], [0, 0.12, 0x1c1614]], { sides: 12, stuff: SKIN.IRON });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    K.bar([Math.cos(a) * 0.74, 8.04, Math.sin(a) * 0.74], [Math.cos(a) * 1.02, 8.64, Math.sin(a) * 1.02], 0.07, 0.035, IRON_C, { up: [Math.cos(a), 0, Math.sin(a)], stuff: SKIN.IRON });
  }
  for (const [y, r] of [[8.28, 0.87], [8.54, 0.99]]) K.turn([0, y, 0], 'y', [[r - 0.03, -0.045], [r + 0.035, -0.045, IRON_C], [r + 0.035, 0.045, IRON_C], [r - 0.03, 0.045, IRON_C], [r - 0.03, -0.045, IRON_DARK]], { sides: 14, stuff: SKIN.IRON, smooth: false });
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9;
    const y = 8.18 + (k > 3 ? 0.17 : 0);
    K.rod([Math.cos(a) * 0.66, y, Math.sin(a) * 0.66], [-Math.cos(a + 0.4) * 0.6, y + 0.08, -Math.sin(a + 0.4) * 0.6], 0.085, k % 3 ? WOODS[k & 3] : 0x2a1c14, { sides: 6, stuff: SKIN.ROUGH });
  }
  return pieces(K);
}

/** The headframe over the Delve's shaft: four legs, a sheave wheel, a kibble of gateglass on its rope. */
export function buildHeadframe(snow) {
  const [K, G] = start(53);
  K.drum([0, 0, 0], 1.62, 0, 0.6, STONES, { row: 0.3, long: 0.6, inner: 1.14, seed: 7 });
  K.disc([0, 0.02, 0], 'y', 1.16, 0x0c0a0a, { sides: 14, stuff: SKIN.DARK });
  const leg = (sx, sz, y) => {
    const h = 1.98 - (y / 7.2) * 1.38;
    return [sx * h, y, sz * h];
  };
  const T = (a, b, w, k = 0, o = {}) => K.bar(a, b, w, w, shade(WOODS[k & 3], 0.92), { stuff: SKIN.WOOD, ...o });
  const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  C.forEach(([sx, sz], k) => {
    T(leg(sx, sz, 0), leg(sx, sz, 7.2), 0.27, k, { up: [sx, 0, sz] });
    K.of(SKIN.STONE).box(sx * 1.98 - 0.26, 0, sz * 1.98 - 0.26, sx * 1.98 + 0.26, 0.2, sz * 1.98 + 0.26, STONES[k]);
    K.of();
    const [tx, tz] = C[(k + 1) % 4];
    for (const [y0, y1] of [[0.7, 2.5], [2.5, 4.8], [4.8, 6.9]]) {
      T(leg(sx, sz, y1), leg(tx, tz, y1), 0.17, k + 1);
      const flip = (k + (y0 > 1 ? 1 : 0)) % 2;
      T(leg(flip ? sx : tx, flip ? sz : tz, y0 + 0.1), leg(flip ? tx : sx, flip ? tz : sz, y1 - 0.1), 0.12, k + 2);
    }
    for (const y of [2.5, 4.8]) {
      const p = leg(sx, sz, y);
      K.box(p[0] - 0.17, y - 0.13, p[2] - 0.17, p[0] + 0.17, y + 0.13, p[2] + 0.17, IRON_C, { stuff: SKIN.IRON, keep: true });
    }
  });
  // The platform and the wheel on its bearings.
  K.boards([-1, 7.42, 1], [2, 0, 0], [0, 0, -2], 6, 0.09, (k) => WOODS[k & 3]);
  for (const s of [-1, 1]) {
    T([-1.02, 7.26, s * 0.78], [1.02, 7.26, s * 0.78], 0.16, 1);
    T([-0.55, 7.42, s * 0.3], [-0.06, 8.24, s * 0.3], 0.14, 2);
    T([0.55, 7.42, s * 0.3], [0.06, 8.24, s * 0.3], 0.14, 2);
    K.box(-0.16, 8.1, s * 0.3 - 0.1, 0.16, 8.34, s * 0.3 + 0.1, IRON_C, { stuff: SKIN.IRON, keep: true });
  }
  K.in([0, 8.2, 0], 0, () => {
    wheel(K, { r: 0.98, wide: 0.12, spokes: 8, wood: 0x6b4527 });
    for (const s of [-1, 1]) K.turn([0, 0, s * 0.055], 'z', s > 0 ? [[0.96, 0], [1.05, 0.03, IRON_C], [0.94, 0.045, IRON_C]] : [[0.94, -0.045], [1.05, -0.03, IRON_C], [0.96, 0, IRON_C]], { sides: 16, stuff: SKIN.IRON });
  });
  K.rod([0, 8.2, -0.42], [0, 8.2, 0.42], 0.06, IRON_DARK, { sides: 7, stuff: SKIN.IRON });
  // The rope: over the wheel, down to the kibble, and off to its winch.
  K.line([[-1.55, 0.66, 0.05], [-0.98, 7.9, 0.02], [-0.72, 8.9, 0], [0, 9.19, 0], [0.72, 8.9, 0], [0.98, 8.2, 0], [0.92, 1.72, 0.02]], 0.03, 0xc8b890, { sides: 5 });
  K.in([0.92, 0.62, 0.02], 0.3, () => G.in([0.92, 0.62, 0.02], 0.3, () => {
    K.turn([0, 0, 0], 'y', [[0.3, 0], [0.4, 0.16, IRON_C], [0.44, 0.5, IRON_C], [0.4, 0.8, IRON_C], [0.44, 0.84, shade(IRON_C, 1.3)], [0.44, 0.9, shade(IRON_C, 1.3)], [0.37, 0.9, IRON_C], [0.34, 0.6, IRON_DARK], [0, 0.58, IRON_DARK]], { sides: 12, stuff: SKIN.IRON });
    for (const y of [0.22, 0.6]) K.turn([0, y, 0], 'y', [[0.4, -0.03], [0.465, -0.025, shade(IRON_C, 1.2)], [0.465, 0.025, shade(IRON_C, 1.2)], [0.4, 0.03, shade(IRON_C, 1.2)]], { sides: 12, stuff: SKIN.IRON, smooth: false });
    K.line(Array.from({ length: 7 }, (_, k) => [Math.cos((k / 6) * Math.PI) * 0.42, 0.84 + Math.sin((k / 6) * Math.PI) * 0.36, 0]), 0.025, IRON_DARK, { sides: 5, stuff: SKIN.IRON });
    for (let k = 0; k < 6; k++) spar(G, [Math.cos(k * 1.05) * 0.18, 0.58, Math.sin(k * 1.05) * 0.18], [Math.cos(k * 1.05) * 0.6, 1, Math.sin(k * 1.05) * 0.6], 0.42 + (k % 3) * 0.1, 0.08, k);
  }));
  // The winch the rope runs to, and a ladder up one leg's side.
  K.in([-1.55, 0.5, 0], 0, () => {
    K.rod([0, 0.18, -0.42], [0, 0.18, 0.42], 0.13, WOODS[1], { sides: 8, stuff: SKIN.WOOD });
    for (let k = 0; k < 6; k++) K.turn([0, 0.18, -0.24 + k * 0.095], 'z', [[0.13, -0.045], [0.165, 0, 0xc8b890], [0.13, 0.045, 0xc8b890]], { sides: 8, stuff: SKIN.ROPE });
    for (const s of [-1, 1]) K.box(-0.09, -0.1, s * 0.42 - 0.05, 0.09, 0.34, s * 0.42 + 0.05, DARK_WOOD, { stuff: SKIN.WOOD, keep: true });
  });
  if (snow) for (let k = 0; k < 3; k++) drift(K, [-0.95, 7.43, -0.66 + k * 0.66], [0.95, 7.43, -0.66 + k * 0.66], 0.6, 0.08, 4, k);
  return pieces(K, G);
}

/* -------------------------------- the standards -------------------------------- */

/** A standard: stone steps, a tall pole with a crossbar for the cloth to hang from, a gilt ring over it. */
export function buildStandardPole() {
  const [K, G] = start(59);
  const GOLD = 0xe0b24a;
  K.of(SKIN.STONE);
  for (const [w, y0, y1, t] of [[0.96, 0, 0.32, 0.86], [0.66, 0.32, 0.64, 1], [0.36, 0.64, 0.96, 1.1]]) K.next().box(-w, y0, -w, w, y1, w, shade(STONES[0], t));
  K.of();
  for (let f = 0; f < 4; f++) {
    const a = (f * TAU) / 4;
    rune(G, [Math.sin(a) * 0.66, 0.48, Math.cos(a) * 0.66], [Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)], 0.11, f + 1, GLASS[1]);
  }
  K.turn([0, 0.96, 0], 'y', [[0.2, 0], [0.24, 0.05, GOLD], [0.22, 0.16, GOLD], [0.15, 0.2, GOLD]], { sides: 10, stuff: SKIN.BRASS });
  K.turn([0, 1.1, 0], 'y', [[0.135, 0], [0.125, 3, DARK_WOOD, SKIN.WOOD], [0.105, 6.26, DARK_WOOD, SKIN.WOOD]], { sides: 9, grain: 'along' });
  for (const y of [1.9, 3.8, 5.7]) K.turn([0, y, 0], 'y', [[0.12, -0.08], [0.165, -0.06, GOLD], [0.165, 0.06, GOLD], [0.12, 0.08, GOLD]], { sides: 9, stuff: SKIN.BRASS, smooth: false });
  K.rod([-0.92, 7.1, -0.06], [0.92, 7.1, -0.06], 0.055, DARK_WOOD, { sides: 7, stuff: SKIN.WOOD });
  for (const s of [-1, 1]) {
    K.turn([s * 0.9, 7.1, -0.06], 'x', s > 0 ? [[0.06, -0.06], [0.1, 0, GOLD], [0.06, 0.08, GOLD], [0, 0.14, GOLD]] : [[0, -0.14], [0.06, -0.08, GOLD], [0.1, 0, GOLD], [0.06, 0.06, GOLD]], { sides: 8, stuff: SKIN.BRASS });
    K.line([[0, 7.34, 0], [s * 0.86, 7.12, -0.05]], 0.016, ROPE_C, { sides: 4 });
  }
  // The ring of the Gate, standing over the pole.
  K.turn([0, 7.36, 0], 'y', [[0.1, 0], [0.13, 0.05, GOLD], [0.05, 0.14, GOLD]], { sides: 8, stuff: SKIN.BRASS });
  K.turn([0, 7.72, 0], 'z', [[0.17, -0.035], [0.27, -0.035, GOLD], [0.27, 0.035, GOLD], [0.17, 0.035, GOLD], [0.17, -0.035, shade(GOLD, 0.8)]], { sides: 14, stuff: SKIN.BRASS, smooth: false });
  spar(G, [0, 7.58, 0], [0, 1, 0], 0.3, 0.06, 2);
  return pieces(K, G);
}

/* -------------------------------- what grows -------------------------------- */

/** A highland pine: the world's own, grown to the vale's height. */
export function buildValePine(seed, snow) {
  return buildPine(seed + 4, snow).map((p) => ({ kind: p.kind, geo: p.geo.clone().scale(1.4, 1.75, 1.4) }));
}

/** Heather and rough grass. */
export function buildTuft(seed, snow) {
  const S = new Joiner(seed + 61);
  S.of(SKIN.LEAF);
  const [lo, hi] = seed % 2 ? [0x55643a, 0x93a25e] : [0x5a6440, 0x8a9a5a];
  for (let k = 0; k < 9; k++) {
    const a = k * 0.7 + seed;
    const r = 0.05 + (k % 3) * 0.08;
    S.leaf({ at: [Math.cos(a) * r, 0, Math.sin(a) * r], yaw: a, up: 1.35, down: 0.2, len: 0.3 + hash2(k, seed, 3) * 0.24, w: [0.03, 0.035, 0.012], color: (t) => (snow && t > 0.7 ? SNOW : mix(lo, hi, t)), under: false });
  }
  // Sprigs with their bells, on the heather.
  if (seed % 2 === 0) for (let k = 0; k < 10; k++) {
    const a = k * 2.4;
    const r = 0.04 + Math.sqrt(k / 10) * 0.2;
    const d = [Math.cos(a) * (0.2 + r * 1.6), 1, Math.sin(a) * (0.2 + r * 1.6)];
    const l = 0.38 - r * 0.6 + hash2(k, seed, 5) * 0.12;
    const p = [Math.cos(a) * r, 0, Math.sin(a) * r];
    S.prism(p, d, l, 0.008, 0x6a6a42, { sides: 3, shoulder: 0.9, neck: 0.8, turn: k });
    // Bells in a spiral up the stem, smaller toward its tip.
    const hue = [0x9a6a98, 0xb384ae, 0x86587f][k % 3];
    for (let q = 0; q < 9; q++) {
      const t = 0.42 + q * 0.066;
      const b = q * 2.4 + k;
      const w = 0.026 - q * 0.0017;
      const c = go(p, d, l * t);
      const [o, u] = [[Math.cos(b), 0.35, Math.sin(b)], [-Math.sin(b), 0, Math.cos(b)]];
      const m = go(c, o, w * 0.9);
      S.poly([go(c, [0, 1, 0], -w * 1.5), go(m, u, w), go(c, [0, 1, 0], w * 1.9), go(m, u, -w)], [o[0] * 0.75, 0.66, o[2] * 0.75], snow && q > 5 ? SNOW : shade(hue, 0.86 + ((q * 5) % 4) * 0.12), [0.8, 1, 1.12, 1]);
    }
  }
  return [S.part()];
}

