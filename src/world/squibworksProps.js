import { along, blobby, hash3, limb, mix, pick, polar, shade, shell, SKIN, TAU, UP } from './formKit.js';
import { block, lash, loft, ngon, pieces, pole, rect, rubble, trio } from './dwarfKit.js';
import { barrel, book, bucket, crate, lantern, ropeCoil, sack, table, wheel } from './furnish.js';
import { go, lerp3, sub } from './cutKit.js';
import { LETTERS as FONT } from './glyphs.js';

/**
 * What stands in the Squibworks and round its gate: a goblin powder mill that has found out about fireworks. Kegs in hundreds,
 * copper kettles, racks of rockets each in its maker's colours, a boar's bed and the field they painted for him, targets, the
 * desk it is all set off from, and the one that is meant for the moon. Metres, y up, each facing +z about its own foot. Where
 * they stand is in squibworks.js.
 */

const WOOD = [0x6e4c30, 0x60422a, 0x7a5638];
const PALE = [0x9c7e54, 0x8c7048, 0xa88a5e];
const COPPER = 0x8e5230;
const COPPER_HI = 0xb47444;
const VERDI = [0x3e6e60, 0x4a7c6c];
const BRASS = 0x96743a;
const IRON = 0x48484e;
const IRON_HI = 0x66666e;
const STONE = [0x7a7264, 0x6a6356, 0x8a8172];
const STRAW = [0xa08444, 0x8e743a, 0xb09450];
const EARTH = [0x6c5238, 0x5c4630, 0x7c6042];
const ROPE = 0x94784e;
const SOOT = 0x26231f;
const CREAM = 0xb0a482;
const RED = 0x8e3026;
const LAMP = 0xffb850;
/** The colours of their rockets: what each is painted, and what it burns. */
const PAINT = [0x9c3a5c, 0x2e6c8e, 0x6c8a2e, 0xa87c28, 0x8e3026, 0x6a4a8a];
const BURN = [0xff6aa8, 0x5ac8ff, 0xb8f05a, 0xffd85a, 0xff8a4a, 0xc08aff];

const r1 = (seed, a, b = 0) => hash3(a, b, seed, 991);
const wood = (k, seed = 1, dim = 1) => shade(WOOD[Math.floor(hash3(k, seed, 7, 992) * 3)], dim * (0.9 + hash3(k, seed, 8, 992) * 0.2));

/** Powder spilt at a foot, `r` out, of one of the colours or black. */
function spill(K, at, r, c, seed, h = 0.14) {
  shell(K, 12, 2, (i, j) => { const a = ((i % 12) / 12) * TAU; const w = 1 + (r1(seed, i % 12, 3) - 0.5) * 0.5; return [at[0] + Math.cos(a) * r * [1, 0.5, 0][j] * w, at[1] + [0.005, h * 0.6, h][j], at[2] + Math.sin(a) * r * [1, 0.5, 0][j] * w]; }, (i, j) => shade(c, 0.86 + r1(seed, i, j) * 0.24), { wrap: true, stuff: SKIN.EARTH, smooth: 0.9 });
}
/** Earth or straw banked at a foot `r` out. */
function bank(K, r, seed, { h = 0.3, at = [0, 0, 0], squash = 1, tones = EARTH, stuff = SKIN.EARTH, n = 13 } = {}) {
  shell(K, n, 3, (i, j) => { const a = ((i % n) / n) * TAU; const w = 1 + (r1(seed, i % n, 11) - 0.5) * 0.34; return [at[0] + Math.cos(a) * r * [1.35, 1.05, 0.6, 0][j] * w, at[1] + [-0.05, 0.42, 0.85, 1][j] * h, at[2] + Math.sin(a) * r * [1.35, 1.05, 0.6, 0][j] * w * squash]; }, (i, j) => pick(tones, i, j, seed), { wrap: true, stuff, smooth: 0.8 });
}
/** A powder keg: copper hoops, for iron strikes sparks, its head painted. */
function keg(K, { r = 0.34, h = 0.74, paint = null, seed = 1 } = {}) {
  barrel(K, { r, h, wood: wood(seed, 3, 1.05), hoop: COPPER, lid: paint ?? PALE[seed % 3] });
  if (paint == null) return;
  // A splash of its colour round the middle.
  K.turn([0, 0, 0], 'y', [[r * 1.0, h * 0.42], [r * 1.02, h * 0.42, paint, SKIN.WOOD], [r * 1.02, h * 0.58, paint, SKIN.WOOD], [r * 1.0, h * 0.58, paint, SKIN.WOOD]], { sides: 14 });
}
/** A rocket standing on y 0 in the frame it is given: `len` its tube, `r` its half thickness, `c` which colour. `stick` its tail, `fins` in its place. */
function rocket(K, { len = 0.9, r = 0.1, c = 0, stick = 0, fins = 0, sides = 10, bands = 3, seed = 1 } = {}) {
  const a = PAINT[c % 6];
  const b = PAINT[(c + 2 + (seed % 3)) % 6];
  const row = [[r * 0.8, 0], [r, 0.02, IRON, SKIN.IRON]];
  for (let k = 0; k < bands; k++) row.push([r, len * ((k + 0.68) / bands), (j) => (seed % 2 && (j + k) % 4 === 0 ? CREAM : a), SKIN.PLASTER], [r * 1.02, len * ((k + 0.7) / bands), BRASS, SKIN.BRASS], [r * 1.02, len * ((k + 0.98) / bands), b, SKIN.PLASTER], [r, len * ((k + 1) / bands), BRASS, SKIN.BRASS]);
  row.push([r * 1.24, len * 1.01, CREAM, SKIN.PLASTER], [r * 1.1, len + r * 0.8, a, SKIN.PLASTER], [r * 0.56, len + r * 2.2, a, SKIN.PLASTER], [0, len + r * 3.3, b, SKIN.PLASTER]);
  K.turn([0, 0, 0], 'y', row, { sides });
  if (stick) K.rod([r * 1.1, len * 0.5, 0], [r * 1.1, -stick, 0], r * 0.16, PALE[0], { sides: 5, stuff: SKIN.WOOD });
  for (let k = 0; k < fins; k++) { const q = (k / fins) * TAU; const p = (o, y) => [Math.cos(q) * o, y, Math.sin(q) * o]; for (const s of [-1, 1]) K.of(SKIN.BRASS).face([p(r * 0.95, len * 0.42), p(r * 2.1, len * 0.02), p(r * 2.2, -len * 0.12), p(r * 0.95, len * 0.04)].map((v) => go(v, [-Math.sin(q), 0, Math.cos(q)], s * r * 0.05)), [-Math.sin(q) * s, 0, Math.cos(q) * s], k % 2 ? b : a, { stuff: SKIN.BRASS }); }
}
/** A board with words painted on it, its middle at the frame's origin. */
function words(K, lines, px, { w, h, boards = 3, ink = 0x2a2018, tone = CREAM, deep = 0.008 } = {}) {
  for (let k = 0; k < boards; k++) K.of(SKIN.WOOD).box(-w / 2 + r1(k, 4, 2) * 0.03, -h / 2 + (k * h) / boards + 0.006, -0.03, w / 2 - r1(k, 5, 2) * 0.03, -h / 2 + ((k + 1) * h) / boards - 0.006, 0.03, shade(tone, 0.84 + (k % 2) * 0.08), { grain: 'x', skip: '' });
  const len = (t) => [...t].reduce((n, ch) => n + (FONT[ch] ? FONT[ch][0].length + 1 : 3), 0) * px;
  lines.forEach((t, k) => K.letters(t, FONT, [-len(t) / 2, h / 2 - ((k + 1) * h) / (lines.length + 0.35), 0.03], [1, 0, 0], UP, px, Array.isArray(ink) ? ink[k % ink.length] : ink, { deep, stuff: SKIN.WOOD }));
}
/** A starburst painted flat on a face at z, as their postcards have them. */
function burst(K, at, r, c, seed, n = 14) {
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + seed;
    const l = r * (k % 2 ? 1 : 0.66) * (0.9 + r1(seed, k) * 0.2);
    const p = (q, o) => go(at, [Math.cos(q) * o, Math.sin(q) * o, 0], 1);
    K.of(SKIN.BARE).face([p(a - 0.16, r * 0.16), p(a, l), p(a + 0.16, r * 0.16)], [0, 0, 1], [PAINT[c % 6], PAINT[(c + 3) % 6], 0xb89a48][k % 3], { stuff: SKIN.PLASTER });
    K.of(SKIN.BARE).disc(go(p(a, l * 1.14), [0, 0, 0.002], 1), [0, 0, 1], r * 0.045, CREAM, { sides: 5, stuff: SKIN.PLASTER });
  }
}
/** A handprint at p on a face that looks along `n`, `u` across it: a palm and four fingers, or three. */
function hand(K, p, u, n, s, c, turn = 0, fingers = 4) {
  const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const [cs, sn] = [Math.cos(turn), Math.sin(turn)];
  const at = (x, y) => go(go(go(p, u, (x * cs - y * sn) * s), v, (x * sn + y * cs) * s), n, 0.012);
  const o = { stuff: SKIN.PLASTER };
  K.of(SKIN.PLASTER).face([[-0.3, -0.3], [0.25, -0.34], [0.36, 0.2], [0, 0.32], [-0.36, 0.2]].map(([x, y]) => at(x, y)), n, c, o);
  for (let k = 0; k < fingers; k++) { const a = -0.5 + k * 0.33; const e = [Math.sin(a), Math.cos(a)]; const w = 0.075; K.face([[e[0] * 0.3 - e[1] * w, e[1] * 0.3 + e[0] * w], [e[0] * 0.3 + e[1] * w, e[1] * 0.3 - e[0] * w], [e[0] * 0.82 + e[1] * w, e[1] * 0.82 - e[0] * w], [e[0] * 0.82 - e[1] * w, e[1] * 0.82 + e[0] * w]].map(([x, y]) => at(x, y)), n, c, o); }
  K.face([[0.28, -0.14], [0.66, 0.06], [0.6, 0.2], [0.3, 0.08]].map(([x, y]) => at(x, y)), n, c, o);
}

/* ------------------------------------------------------------ light ------------------------------------------------------------ */

/** A safety lamp on an iron post: glass all round, a copper hat, a drip-tray of water under it. They are careful about some things. */
export function buildSafetyLamp(seed, h = 2.5) {
  const [K, G] = trio(seed + 100);
  K.of(SKIN.IRON).turn([0, 0, 0], 'y', [[0.3, 0], [0.3, 0.06, IRON], [0.1, 0.14, IRON], [0.06, 0.2, IRON], [0.05, h - 0.7, IRON], [0.1, h - 0.66, BRASS, SKIN.BRASS], [0.24, h - 0.58, COPPER, SKIN.BRASS], [0.25, h - 0.52, COPPER_HI, SKIN.BRASS], [0.1, h - 0.54, COPPER, SKIN.BRASS]], { sides: 12 });
  G.turn([0, h - 0.5, 0], 'y', [[0.14, 0], [0.19, 0.1, LAMP], [0.19, 0.34, LAMP], [0.13, 0.42, 0xffdc90]], { sides: 12 });
  for (let k = 0; k < 6; k++) { const p = polar((k / 6) * TAU, 0.215); K.bar(go(p, UP, h - 0.52), go(p, UP, h - 0.06), 0.022, 0.022, IRON, { stuff: SKIN.IRON }); }
  K.of(SKIN.BRASS).turn([0, h - 0.08, 0], 'y', [[0.26, 0], [0.27, 0.03, COPPER], [0.14, 0.17, COPPER_HI], [0.08, 0.2, COPPER], [0.08, 0.28, COPPER], [0.12, 0.3, COPPER_HI], [0, 0.35, COPPER]], { sides: 12 });
  K.in([0, h * 0.5, 0.06], { roll: (r1(seed, 1) - 0.5) * 0.2 }, () => { K.of(SKIN.IRON).box(-0.2, -0.14, 0, 0.2, 0.14, 0.02, RED, { skip: '' }); K.bar([-0.12, -0.08, 0.025], [0.12, 0.08, 0.025], 0.04, 0.01, CREAM, { stuff: SKIN.BARE }); K.turn([0, 0, 0.02], 'z', [[0.1, 0], [0.1, 0.01, CREAM], [0.07, 0.01, CREAM]], { sides: 12, stuff: SKIN.BARE }); });
  return pieces(K, G);
}
/** A fountain of sparks in a copper pot, lit because it is pretty: `c` its colour. */
export function buildSparkPot(seed, c = 0) {
  const [K, G] = trio(seed + 120);
  for (let k = 0; k < 3; k++) { const p = polar((k / 3) * TAU + 0.4, 0.34); K.bar(p, go(polar((k / 3) * TAU + 0.4, 0.2), UP, 0.6), 0.05, 0.05, IRON, { stuff: SKIN.IRON }); }
  K.of(SKIN.BRASS).turn([0, 0.36, 0], 'y', [[0.1, 0], [0.3, 0.08, COPPER], [0.36, 0.26, COPPER_HI], [0.28, 0.44, COPPER], [0.32, 0.5, BRASS], [0.24, 0.5, COPPER], [0.2, 0.36, SOOT]], { sides: 14 });
  K.in([0, 0.6, 0], 0, () => { K.turn([0, 0, 0], 'y', [[0.15, 0], [0.15, 0.3, PAINT[c % 6], SKIN.PLASTER], [0.15, 0.36, CREAM, SKIN.PLASTER], [0.06, 0.5, PAINT[c % 6], SKIN.PLASTER]], { sides: 10 }); });
  G.orb([0, 1.14, 0], 0.09, 0xfff2c8, { rows: 4, sides: 7 });
  for (let k = 0; k < 9; k++) { const a = k * 2.4; G.crystal([0, 1.12, 0], [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], 0.3 + r1(seed, k) * 0.5, 0.022, BURN[c % 6], { sides: 4, seed: k, bands: 1, tip: 0xfff2c8 }); }
  spill(K, [0.2, 0, 0.3], 0.5, SOOT, seed, 0.03);
  return pieces(K, G);
}

/* ------------------------------------------------------------ powder ------------------------------------------------------------ */

/** Kegs on their sides in a rack, three rows high, each head in a colour. */
export function buildKegStack(seed, wide = 4) {
  const [K, G] = trio(seed + 160);
  const s = 0.76;
  for (let y = 0; y < 3; y++) for (let k = 0; k < wide - y; k++) {
    if (y === 2 && r1(seed, k, 1) > 0.74) continue;
    K.in([(k - (wide - y - 1) / 2) * s, 0.37 + y * 0.66, 0.42], { pitch: Math.PI / 2, yaw: 0 }, () => K.in([0, -0.42, 0], k * 1.3, () => keg(K, { r: 0.36, h: 0.84, seed: seed * 9 + k + y * 4, paint: r1(seed, k, y + 3) > 0.34 ? PAINT[Math.floor(r1(seed, k, y + 7) * 6)] : null })));
  }
  for (const z of [-0.28, 0.3]) K.bar([-wide * s * 0.56, 0.07, z], [wide * s * 0.56, 0.07, z], 0.14, 0.16, wood(z * 5 + 3, seed));
  for (const x of [-1, 1]) K.in([x * wide * s * 0.52, 0.1, 0], { roll: x * -0.5 }, () => K.box(-0.09, 0, -0.4, 0.09, 0.34, 0.42, wood(x + 7, seed), { stuff: SKIN.WOOD, skip: '' }));
  if (seed % 2) spill(K, [wide * 0.3, 0, 0.95], 0.5, PAINT[seed % 6], seed);
  return pieces(K, G);
}
/** A few kegs stood about, one of them open with a scoop in it. */
export function buildKegs(seed) {
  const [K, G] = trio(seed + 180);
  const at = [[0, -0.3], [-0.74, 0.1], [0.7, 0.16], [0.02, 0.5]];
  at.forEach(([x, z], k) => K.in([x, 0, z], k + seed, () => (k === 3 ? barrel(K, { r: 0.33, h: 0.66, wood: wood(k, seed, 1.05), hoop: COPPER, fill: seed % 2 ? 0x8a4a66 : SOOT }) : keg(K, { seed: seed * 3 + k, paint: k === 1 ? null : PAINT[(seed + k) % 6] }))));
  if (seed % 2) K.in([0, 0.74, -0.3], 0.6, () => keg(K, { r: 0.3, h: 0.6, seed: seed + 9, paint: PAINT[(seed + 4) % 6] }));
  K.in([0.1, 0.66, 0.52], { roll: -0.7, yaw: 0.6 }, () => { K.rod([0, 0, 0], [0, 0.42, 0], 0.025, PALE[0], { sides: 6, stuff: SKIN.WOOD }); K.turn([0, -0.12, 0], 'y', [[0.05, 0], [0.1, 0.05, COPPER_HI], [0.1, 0.16, COPPER]], { sides: 9, stuff: SKIN.BRASS }); });
  spill(K, [0.5, 0, 0.86], 0.42, seed % 2 ? 0x8a4a66 : SOOT, seed);
  return pieces(K, G);
}
/** A heap of empty kegs as high as a cottage: what Copperhold paid for, and what was done with it. */
export function buildKegHeap(seed, r = 3) {
  const [K, G] = trio(seed + 200);
  bank(K, r * 0.7, seed, { h: r * 0.56 });
  const n = 30;
  for (let k = 0; k < n; k++) {
    const t = Math.sqrt((k + 0.4) / n);
    const a = k * 2.4;
    const y = (1 - t * t * 0.96) * r * 0.86 + 0.18;
    K.in([Math.cos(a) * t * r, y, Math.sin(a) * t * r], { yaw: r1(seed, k, 1) * 6, pitch: 0.6 + r1(seed, k, 2) * 1.6, roll: (r1(seed, k, 3) - 0.5) }, () => K.in([0, -0.36, 0], k, () => { if (k % 3) keg(K, { seed: k, paint: k % 2 ? PAINT[k % 6] : null }); else barrel(K, { r: 0.34, h: 0.7, wood: wood(k, seed, 0.9), hoop: COPPER, fill: SOOT }); }));
  }
  return pieces(K, G);
}
/** A handcart with kegs roped on it. */
export function buildHandcart(seed) {
  const [K, G] = trio(seed + 220);
  for (const s of [-1, 1]) { K.in([s * 0.72, 0.46, 0], { yaw: Math.PI / 2 }, () => wheel(K, { r: 0.46, wide: 0.1, spokes: 8, wood: WOOD[2], tyre: COPPER })); K.bar([s * 0.44, 0.6, -1.15], [s * 0.38, 0.72, 1.9], 0.1, 0.09, wood(s + 3, seed, 1.1)); K.bar([s * 0.42, 0.56, 1.0], [s * 0.42, 0, 1.0], 0.08, 0.08, wood(s + 6, seed)); }
  K.rod([-0.8, 0.46, 0], [0.8, 0.46, 0], 0.05, IRON, { sides: 7, stuff: SKIN.IRON });
  K.rod([-0.48, 0.72, 1.86], [0.48, 0.72, 1.86], 0.045, PALE[0], { sides: 7, stuff: SKIN.WOOD });
  K.boards([-0.56, 0.7, 0.95], [1.12, 0, 0], [0, 0, -2.1], 8, 0.05, (k) => wood(k, seed, 1.1));
  const load = [[-0.28, -0.72], [0.3, -0.7], [-0.27, 0.02], [0.3, 0.04], [0, 0.62]];
  load.forEach(([x, z], k) => K.in([x, 0.7, z], k, () => keg(K, { r: 0.28, h: 0.62, seed: seed + k, paint: k % 2 ? PAINT[(k + seed) % 6] : null })));
  K.in([0.02, 1.32, -0.34], { yaw: 0.4 }, () => K.in([0, 0.27, -0.3], { pitch: Math.PI / 2 }, () => keg(K, { r: 0.27, h: 0.6, seed: seed + 8, paint: PAINT[seed % 6] })));
  for (const z of [-0.72, 0.04]) K.line([[-0.6, 0.72, z], [-0.56, 1.3, z], [0, 1.4, z], [0.58, 1.3, z], [0.6, 0.72, z]], 0.028, ROPE);
  return pieces(K, G);
}
/** A rack of rockets against a wall, every one a different colour and signed. Back to -z. */
export function buildRocketRack(seed, n = 7) {
  const [K, G] = trio(seed + 240);
  const W = n * 0.42 + 0.3;
  for (const s of [-1, 1]) { K.bar([s * W * 0.5, 0, 0.1], [s * W * 0.5, 2.3, -0.16], 0.13, 0.13, wood(s + 3, seed)); K.bar([s * W * 0.5, 0.05, 0.7], [s * W * 0.5, 1.2, -0.02], 0.1, 0.1, wood(s + 5, seed)); }
  for (const [y, z] of [[0.46, 0.2], [1.6, 0.02]]) { K.bar([-W * 0.56, y, z], [W * 0.56, y, z], 0.13, 0.1, wood(y * 9, seed, 1.1)); for (let k = 0; k <= n; k++) K.rod([(k - n / 2) * 0.42, y + 0.02, z], [(k - n / 2) * 0.42, y + 0.06, z + 0.3], 0.03, PALE[1], { sides: 5, stuff: SKIN.WOOD }); }
  for (let k = 0; k < n; k++) if (r1(seed, k, 1) > 0.1) { const s = 0.9 + r1(seed, k, 2) * 0.4; K.in([(k - (n - 1) / 2) * 0.42, 0.52, 0.34], { pitch: -0.14, yaw: k }, () => rocket(K, { len: 1.05 * s, r: 0.13, c: k + seed, stick: 0.46, seed: seed * 5 + k })); }
  K.in([0, 2.36, -0.1], 0, () => words(K, [['BERT', 'NOBBS', 'TILLY', 'GRUNDLE'][seed % 4]], 0.04, { w: 1.1, h: 0.34, boards: 1, ink: PAINT[seed % 6] }));
  return pieces(K, G);
}

/* ------------------------------------------------------------ the mixing floor ------------------------------------------------------------ */

/** The great kettle: a copper pan as wide as a cart, its paddles on a beam, a ladder up to it, pink in the bottom. */
export function buildMixer(seed) {
  const [K, G] = trio(seed + 300);
  const c = seed % 2 ? 0 : 1;
  K.drum([0, 0, 0], 1.55, 0, 0.72, (a, b) => STONE[Math.floor(hash3(a ?? 0, b ?? 0, seed, 993) * 3)], { inner: 0, row: 0.24, long: 0.5, seed });
  K.of(SKIN.BRASS).turn([0, 0.72, 0], 'y', [[0.9, 0], [1.42, 0.14, COPPER], [1.62, 0.5, COPPER_HI], [1.66, 1.02, COPPER], [1.76, 1.08, COPPER_HI], [1.76, 1.16, COPPER_HI], [1.58, 1.14, COPPER], [1.5, 0.8, 0x54321e]], { sides: 26 });
  for (let k = 0; k < 18; k++) K.of(SKIN.BRASS).orb(polar((k / 18) * TAU, 1.67, 1.5), 0.05, BRASS, { rows: 3, sides: 6 });
  shell(K, 22, 5, (i, j) => { const a = ((i % 22) / 22) * TAU; const r = 1.52 * (1 - j / 5); return [Math.cos(a) * r, 1.5 + Math.sin(r * 5 + a * 2) * 0.06 + (1 - j / 5) * 0.06, Math.sin(a) * r]; }, (i, j) => shade(PAINT[c], 0.86 + ((i + j) % 3) * 0.1), { wrap: true, stuff: SKIN.EARTH, smooth: 0.8 });
  for (const s of [-1, 1]) { K.bar([s * 2, 0, 0], [s * 1.94, 3.3, 0], 0.22, 0.22, wood(s + 3, seed)); K.bar([s * 2, 0.1, 0.9], [s * 1.96, 1.8, 0.1], 0.14, 0.14, wood(s + 5, seed)); }
  K.bar([-2.3, 3.36, 0], [2.3, 3.36, 0], 0.26, 0.24, wood(9, seed, 1.1));
  K.of(SKIN.IRON).turn([0, 1.5, 0], 'y', [[0.07, 0], [0.07, 2.3, IRON_HI]], { sides: 8 });
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + seed; K.bar([0, 1.72, 0], [Math.cos(a) * 1.36, 1.7, Math.sin(a) * 1.36], 0.1, 0.08, wood(k + 12, seed, 1.1)); K.in([Math.cos(a) * 1.1, 1.5, Math.sin(a) * 1.1], -a, () => K.box(-0.3, -0.12, -0.03, 0.2, 0.26, 0.03, COPPER_HI, { stuff: SKIN.BRASS, skip: '' })); }
  K.in([0, 3.7, 0], 0, () => K.turn([0, 0, 0], 'y', [[0.8, -0.1], [0.86, -0.1, WOOD[1], SKIN.WOOD], [0.86, 0.08, (j) => (j % 2 ? WOOD[0] : SOOT), SKIN.WOOD], [0, 0.1, WOOD[2], SKIN.WOOD]], { sides: 24, smooth: false }));
  // Steps to it, a gauge with its needle well past the red.
  for (const s of [-1, 1]) K.bar([s * 0.3 + 0.2, 0, 2.5], [s * 0.3 + 0.2, 1.7, 1.72], 0.08, 0.08, wood(s + 20, seed, 1.1));
  for (let k = 0; k < 5; k++) K.bar([-0.1, 0.24 + k * 0.32, 2.38 - k * 0.15], [0.5, 0.24 + k * 0.32, 2.38 - k * 0.15], 0.07, 0.1, wood(k + 24, seed, 1.15));
  K.in([-0.95, 1.3, 1.38], { yaw: -0.6 }, () => gauge(K, 0.26, 5.4));
  spill(K, [1.5, 0, 1.6], 0.6, PAINT[c], seed);
  spill(K, [-1.7, 0, 1.3], 0.4, SOOT, seed + 1);
  return pieces(K, G);
}
/** A dial `r` across its half, looking to +z: cream, a red quarter, the needle at `at` radians. */
function gauge(K, r, at) {
  K.of(SKIN.BRASS).turn([0, 0, 0], 'z', [[r * 0.9, -0.06], [r * 1.12, 0, BRASS], [r * 1.12, 0.06, BRASS], [r * 0.96, 0.07, BRASS], [r * 0.96, 0.03, COPPER]], { sides: 18 });
  K.disc([0, 0, 0.035], [0, 0, 1], r, CREAM, { sides: 18, stuff: SKIN.PLASTER });
  const p = (a, o, z = 0.042) => [Math.cos(a) * r * o, Math.sin(a) * r * o, z];
  for (let k = 0; k < 4; k++) K.of(SKIN.PLASTER).face([p(-0.9 + k * 0.28, 0.6), p(-0.9 + k * 0.28, 0.92), p(-0.62 + k * 0.28, 0.92), p(-0.62 + k * 0.28, 0.6)], [0, 0, 1], RED, { stuff: SKIN.PLASTER });
  for (let k = 0; k < 9; k++) K.bar(p(k * 0.5 + 0.4, 0.74, 0.045), p(k * 0.5 + 0.4, 0.92, 0.045), r * 0.05, 0.01, SOOT, { stuff: SKIN.BARE });
  K.bar(p(at + Math.PI, 0.2, 0.06), p(at, 0.84, 0.06), r * 0.08, 0.015, SOOT, { stuff: SKIN.IRON });
}
/** The edge-runner: two stones as high as a goblin, rolled round a bed by a boar, before he stopped liking it. */
export function buildEdgeRunner() {
  const [K, G] = trio(340);
  K.drum([0, 0, 0], 1.9, 0, 0.5, (a, b) => STONE[Math.floor(hash3(a ?? 0, b ?? 0, 4, 993) * 3)], { inner: 0, row: 0.25, long: 0.5, seed: 4 });
  K.of(SKIN.STONE).turn([0, 0.5, 0], 'y', [[1.95, -0.06], [1.95, 0.16, STONE[2]], [1.76, 0.16, STONE[1]], [1.72, 0.06, STONE[0]], [0, 0.06, STONE[0]]], { sides: 24 });
  shell(K, 20, 1, (i, j) => polar(((i % 20) / 20) * TAU, [1.6, 0.6][j] * (1 + (r1(4, i % 20, j) - 0.5) * 0.14), 0.58 + j * 0.03), (i) => shade(i % 5 ? SOOT : PAINT[0], 0.9 + (i % 3) * 0.15), { wrap: true, stuff: SKIN.EARTH });
  for (const s of [-1, 1]) K.in([s * 1.02, 1.34, 0], { yaw: Math.PI / 2 }, () => { K.of(SKIN.STONE).turn([0, 0, 0], 'z', [[0.72, -0.24], [0.8, -0.2, STONE[1]], [0.8, 0.2, STONE[2]], [0.72, 0.24, STONE[1]]], { sides: 20 }); for (const f of [-1, 1]) { K.disc([0, 0, f * 0.24], [0, 0, f], 0.72, STONE[0], { sides: 20, stuff: SKIN.STONE }); K.of(SKIN.BRASS).turn([0, 0, f * 0.24], [0, 0, f], [[0.2, 0], [0.16, 0.08, COPPER], [0, 0.09, BRASS]], { sides: 10 }); } });
  K.rod([-1.6, 1.34, 0], [3.1, 1.34, 0], 0.09, wood(1, 4, 1.1), { sides: 8, stuff: SKIN.WOOD });
  K.of(SKIN.WOOD).turn([0, 0.5, 0], 'y', [[0.2, 0], [0.18, 2.5, WOOD[0]], [0.12, 2.6, COPPER, SKIN.BRASS], [0, 2.64, COPPER, SKIN.BRASS]], { sides: 10 });
  // His harness, hung up with a turnip in it.
  K.turn([2.9, 1.2, 0.02], 'x', [[0.36, -0.07], [0.46, 0, 0x5a3a26, SKIN.LEATHER], [0.36, 0.07, 0x5a3a26, SKIN.LEATHER], [0.3, 0, 0x6a4630, SKIN.LEATHER], [0.36, -0.07, 0x6a4630, SKIN.LEATHER]], { sides: 14 });
  turnip(K, [2.9, 1, 0.05], 0.14, 2);
  spill(K, [1.9, 0, 1.3], 0.5, SOOT, 5);
  return pieces(K, G);
}
/** Kettles and pipes along a wall, each feeding the next, steam where the joints are. Back to -z. */
export function buildKettles(seed) {
  const [K, G] = trio(seed + 360);
  const at = [[-1.15, 0.62, 0.62], [0.35, 0.8, 0.76], [1.55, 0.5, 0.5]];
  at.forEach(([x, r, h], k) => {
    K.in([x, 0, 0.3], 0, () => {
      for (let q = 0; q < 3; q++) K.bar(polar((q / 3) * TAU + 0.5, r * 0.8), go(polar((q / 3) * TAU + 0.5, r * 0.6), UP, h), 0.08, 0.08, IRON, { stuff: SKIN.IRON });
      K.of(SKIN.BRASS).turn([0, h * 0.7, 0], 'y', [[r * 0.5, 0], [r * 0.9, r * 0.2, COPPER], [r, r * 0.7, COPPER_HI], [r * 0.96, r * 1.1, k === 1 ? VERDI[0] : COPPER], [r * 0.7, r * 1.5, COPPER_HI], [r * 0.3, r * 1.72, COPPER], [r * 0.24, r * 1.95, BRASS], [r * 0.3, r * 2, BRASS], [0, r * 2.08, BRASS]], { sides: 18 });
      for (let q = 0; q < 12; q++) K.of(SKIN.BRASS).orb(polar((q / 12) * TAU, r * 1.0, h * 0.7 + r * 0.72), 0.035, BRASS, { rows: 3, sides: 6 });
      G.turn([x, h * 0.7 + r * 0.45, 0.3 + r * 0.93], 'z', [[0.15, 0], [0.15, 0.03, 0xff8a30], [0, 0.05, 0xffc060]], { sides: 10 });
      K.of(SKIN.BRASS).turn([0, h * 0.7 + r * 0.45, r * 0.9], 'z', [[0.15, 0.02], [0.21, 0.08, BRASS], [0.15, 0.1, BRASS]], { sides: 10 });
    });
  });
  const pipe = (pts, r = 0.1) => { K.line(pts, r, COPPER, { sides: 8, stuff: SKIN.BRASS }); for (const p of pts.slice(1, -1)) K.of(SKIN.BRASS).orb(p, r * 1.35, BRASS, { rows: 4, sides: 8 }); };
  pipe([[-1.15, 1.6, 0.3], [-1.15, 2.3, 0.3], [0.35, 2.5, 0.1], [0.35, 2.1, 0.3]]);
  pipe([[0.35, 2.2, 0.3], [0.9, 2.9, 0.1], [1.55, 2.7, 0.1], [1.55, 1.3, 0.3]], 0.085);
  pipe([[-1.15, 2.3, 0.3], [-1.9, 2.7, 0], [-1.9, 4, -0.2]], 0.12);
  K.in([-0.4, 1.7, 0.5], 0, () => { K.rod([0, 0, 0], [0, 0.4, -0.2], 0.03, IRON, { stuff: SKIN.IRON }); gauge(K, 0.2, 5.6); });
  K.in([1.1, 1.15, 0.72], 0, () => gauge(K, 0.16, 4.9));
  K.in([2.2, 0, 0.5], 0.3, () => bucket(K, { r: 0.2, h: 0.3, wood: WOOD[2], fill: PAINT[seed % 6] }));
  return pieces(K, G);
}
/** A bench where they are made: tubes, paste, paper, string, and something left fizzing. */
export function buildRocketBench(seed) {
  const [K, G] = trio(seed + 380);
  table(K, { w: 2.5, d: 1, h: 0.86, wood: WOOD[2], leg: 0.11 });
  K.bar([-1.2, 1.5, -0.44], [1.2, 1.5, -0.44], 0.05, 0.2, wood(3, seed, 1.1));
  for (const s of [-1, 1]) K.bar([s * 1.12, 0.86, -0.44], [s * 1.12, 1.9, -0.44], 0.07, 0.07, wood(s + 5, seed));
  for (let k = 0; k < 6; k++) K.in([-0.95 + k * 0.36, 1.53, -0.42], k, () => K.turn([0, 0, 0], 'y', [[0.07, 0], [0.1, 0.05, PAINT[k], SKIN.CLAY], [0.1, 0.16, PAINT[k], SKIN.CLAY], [0.06, 0.2, CREAM, SKIN.CLAY], [0.05, 0.24, PALE[1], SKIN.WOOD]], { sides: 9 }));
  K.in([-0.7, 0.95, 0.05], { yaw: 0.4, roll: Math.PI / 2 }, () => rocket(K, { len: 0.8, r: 0.1, c: seed, seed }));
  K.in([0.35, 0.86, 0], 0, () => rocket(K, { len: 0.6, r: 0.11, c: seed + 1, seed: seed + 1 }));
  for (let k = 0; k < 4; k++) K.in([0.8 + (k % 2) * 0.16, 0.9 + (k > 1 ? 0.1 : 0), 0.2 - k * 0.1], { yaw: 0.2, pitch: Math.PI / 2 }, () => K.turn([0, -0.25, 0], 'y', [[0.05, 0], [0.06, 0, CREAM, SKIN.PLASTER], [0.06, 0.5, CREAM, SKIN.PLASTER], [0.045, 0.5, CREAM, SKIN.PLASTER]], { sides: 8 }));
  K.in([0.02, 0.865, 0.34], 0.2, () => { K.of(SKIN.PLASTER).box(-0.24, 0, -0.16, 0.24, 0.012, 0.16, CREAM, { skip: '' }); K.in([0, 0.014, 0], { pitch: -Math.PI / 2 }, () => burst(K, [0, 0, 0], 0.12, seed, seed, 10)); });
  K.in([-1.5, 0, 0.2], 0, () => sack(K, { r: 0.28, h: 0.6, cloth: 0x8c7a58, open: PAINT[(seed + 2) % 6], seed }));
  K.in([1.5, 0, 0.1], 0.3, () => crate(K, { w: 0.6, h: 0.5, wood: WOOD[2], open: false }));
  K.in([1.5, 0.5, 0.1], 0, () => { for (let k = 0; k < 5; k++) K.in([(k - 2) * 0.1, 0.02, 0], { roll: (k - 2) * 0.16 }, () => rocket(K, { len: 0.44, r: 0.055, c: k, seed: k, sides: 7, bands: 2 })); });
  return pieces(K, G);
}
/** What is painted on the walls and nailed up: a postcard of an explosion, as big as a door. Back to -z, its foot at y 0. */
export function buildPostcard(seed) {
  const [K, G] = trio(seed + 400);
  K.in([0, 2, 0.06], { roll: (r1(seed, 1) - 0.5) * 0.14 }, () => {
    K.boards([-1, -0.66, 0], [2, 0, 0], [0, 1.32, 0], 5, 0.05, (k) => shade([0x1e2840, 0x24304a, 0x1a2238][(k + seed) % 3], 1));
    for (const [a, b] of [[[-1.04, -0.7], [1.04, -0.7]], [[1.04, -0.7], [1.04, 0.7]], [[1.04, 0.7], [-1.04, 0.7]], [[-1.04, 0.7], [-1.04, -0.7]]]) K.bar([...a, 0.03], [...b, 0.03], 0.09, 0.1, PALE[seed % 3]);
    burst(K, [-0.1, 0.1, 0.01], 0.48, seed, seed);
    burst(K, [0.62, 0.34, 0.012], 0.22, seed + 1, seed + 2, 10);
    K.of(SKIN.PLASTER).face([[-0.96, -0.62, 0.012], [0.96, -0.62, 0.012], [0.96, -0.4, 0.012], [0.4, -0.28, 0.012], [-0.1, -0.44, 0.012], [-0.6, -0.3, 0.012], [-0.96, -0.42, 0.012]], [0, 0, 1], 0x3a4a2c, { stuff: SKIN.PLASTER });
  });
  return pieces(K, G);
}

/* ------------------------------------------------------------ the sty ------------------------------------------------------------ */

function turnip(K, at, r, seed) {
  K.in(at, { yaw: seed * 2, pitch: (r1(seed, 1) - 0.5) * 1.4 }, () => {
    K.turn([0, 0, 0], 'y', [[0, -r * 1.5], [r * 0.2, -r * 1, 0xa89a84, SKIN.CLAY], [r * 0.9, -r * 0.35, 0xb4a692, SKIN.CLAY], [r, r * 0.15, 0x946080, SKIN.CLAY], [r * 0.6, r * 0.6, 0x7e4a6c, SKIN.CLAY], [0, r * 0.66, 0x6c6a3c, SKIN.CLAY]], { sides: 9 });
    for (let k = 0; k < 4; k++) K.of(SKIN.LEAF).crystal([0, r * 0.6, 0], [Math.cos(k * 1.6) * 0.5, 1, Math.sin(k * 1.6) * 0.5], r * (1.1 + r1(seed, k) * 0.6), r * 0.26, [0x5a7030, 0x4a6028][k % 2], { sides: 4, bands: 1, flat: 0.3, seed: k });
  });
}
/** A mountain of turnips, put down and run away from. */
export function buildTurnipHeap(seed, r = 1.5) {
  const [K, G] = trio(seed + 440);
  bank(K, r * 0.6, seed, { h: r * 0.5 });
  for (let k = 0; k < 42; k++) { const t = Math.sqrt((k + 0.4) / 42); const a = k * 2.4; turnip(K, [Math.cos(a) * t * r, (1 - t * t) * r * 0.66 + 0.16, Math.sin(a) * t * r], 0.17 + r1(seed, k, 3) * 0.08, seed * 50 + k); }
  return pieces(K, G);
}
/** His bed: a ring of hay bales with straw trodden into the shape of him, a quilt somebody has made from powder sacks. Back to -z. */
export function buildBoarBed() {
  const [K, G] = trio(460);
  bank(K, 1.9, 3, { h: 0.5, tones: STRAW, stuff: SKIN.STRAW, n: 18 });
  for (let k = 0; k < 8; k++) { const a = Math.PI + (k / 7) * Math.PI; const p = polar(a, 2.35); K.in([p[0], 0, p[2]], Math.PI / 2 - a, () => { K.of(SKIN.STRAW).box(-0.56, 0, -0.36, 0.56, 0.62, 0.36, STRAW[k % 3], { skip: 'n' }); for (const x of [-0.25, 0.25]) K.bar([x, 0.63, -0.37], [x, 0.63, 0.37], 0.03, 0.02, ROPE, { stuff: SKIN.ROPE }); if (k % 3 === 1) K.in([0.05, 0.62, 0], 0.2, () => K.of(SKIN.STRAW).box(-0.52, 0, -0.34, 0.52, 0.56, 0.34, STRAW[(k + 1) % 3])); }); }
  const patch = [0x7c6a4a, 0x6a3c34, 0x3c5666, 0x6a6c3a, 0x8a7a56];
  K.cloth(8, 7, (i, j) => { const [u, v] = [i / 8 - 0.5, j / 7]; return [u * 2.5, 0.5 + Math.sin((u + 0.5) * Math.PI) * 0.26 - v * 0.34 + Math.sin(i * 2 + j) * 0.03, -0.9 + v * 2.3]; }, (i, j) => patch[(i * 3 + j * 2) % 5], { out: UP, seams: true });
  // And what he likes to hold: a stuffed one of himself, with one ear.
  K.in([0.95, 0.56, 0.1], { yaw: 0.6 }, () => { const c = 0x7a5438; blobby(K, [0, 0.16, 0], [0.19, 0.17, 0.28], () => c, { sides: 9, rows: 6, stuff: SKIN.CLOTH }); blobby(K, [0, 0.2, 0.3], [0.13, 0.13, 0.14], () => c, { sides: 8, rows: 5, stuff: SKIN.CLOTH }); K.turn([0, 0.17, 0.42], 'z', [[0.07, -0.02], [0.07, 0.05, 0xa07a5c, SKIN.CLOTH], [0, 0.05, 0xa07a5c, SKIN.CLOTH]], { sides: 8 }); K.of(SKIN.CLOTH).crystal([0.08, 0.3, 0.28], [0.3, 1, 0], 0.14, 0.05, c, { sides: 4, bands: 1, seed: 2 }); for (const x of [-0.05, 0.05]) K.of(SKIN.BRASS).orb([x, 0.24, 0.42], 0.02, SOOT, { rows: 3, sides: 6 }); });
  return pieces(K, G);
}
/** The field they painted him: boards as wide as a cart at the height of a boar's eye, green and a tree and a sky with nothing in it. Back to -z. */
export function buildPaintedField() {
  const [K, G] = trio(480);
  const [W, H] = [5.6, 2.5];
  const hill = (x) => 1.02 + Math.sin(x * 0.9 + 0.6) * 0.24;
  const far = (x) => 1.36 + Math.sin(x * 0.7 - 1.4) * 0.22;
  const n = 14;
  for (let k = 0; k < n; k++) {
    const [a, b] = [(k / n - 0.5) * W + 0.008, ((k + 1) / n - 0.5) * W - 0.008];
    const top = H + (r1(7, k) - 0.5) * 0.16;
    K.of(SKIN.WOOD).box(a, 0.1, -0.05, b, top, 0, wood(k, 7), { grain: 'y', skip: '' });
    const strip = (y0, y1, c, z) => K.of(SKIN.PLASTER).face([[a, y0(a), z], [b, y0(b), z], [b, y1(b), z], [a, y1(a), z]], [0, 0, 1], shade(c, 0.95 + r1(8, k, z * 1000) * 0.1), { stuff: SKIN.PLASTER });
    strip(far, () => top - 0.3, 0x6c94ac, 0.004);
    strip(() => top - 0.5, () => top - 0.02, 0x86a8b6, 0.006);
    strip(hill, far, 0x6a8a4c, 0.008);
    strip(() => 0.12, hill, 0x56783a, 0.01);
  }
  // A tree, a white fence, daisies, the sun in the corner with its rays, two clouds.
  K.of(SKIN.PLASTER);
  K.bar([1.25, 0.9, 0.018], [1.3, 1.65, 0.018], 0.1, 0.01, 0x5c4028, { stuff: SKIN.PLASTER });
  for (const [x, y, r] of [[1.28, 1.86, 0.34], [1.02, 1.7, 0.22], [1.54, 1.72, 0.24]]) K.disc([x, y, 0.022], [0, 0, 1], r, 0x486830, { sides: 11, stuff: SKIN.PLASTER });
  for (const [x, y] of [[1.2, 1.9], [1.4, 1.7], [1.05, 1.66]]) K.disc([x, y, 0.028], [0, 0, 1], 0.05, 0x9c3a2c, { sides: 7, stuff: SKIN.PLASTER });
  K.disc([-2.2, 2.1, 0.02], [0, 0, 1], 0.24, 0xc09a3c, { sides: 14, stuff: SKIN.PLASTER });
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; K.bar([-2.2 + Math.cos(a) * 0.3, 2.1 + Math.sin(a) * 0.3, 0.02], [-2.2 + Math.cos(a) * 0.42, 2.1 + Math.sin(a) * 0.42, 0.02], 0.04, 0.01, 0xc09a3c, { stuff: SKIN.PLASTER }); }
  for (const [x, y] of [[-0.6, 2.06], [2.1, 2.2]]) for (const [d, r] of [[-0.2, 0.12], [0, 0.17], [0.22, 0.12]]) K.disc([x + d, y, 0.02 + d * 0.01], [0, 0, 1], r, 0xb4b2a8, { sides: 9, stuff: SKIN.PLASTER });
  for (let k = 0; k < 8; k++) K.bar([-2.5 + k * 0.3, 0.72, 0.022], [-2.5 + k * 0.3, 1.02, 0.022], 0.06, 0.01, 0xb4ac98, { stuff: SKIN.PLASTER });
  for (const y of [0.8, 0.94]) K.bar([-2.6, y, 0.02], [-0.3, y, 0.02], 0.04, 0.01, 0xb4ac98, { stuff: SKIN.PLASTER });
  for (let k = 0; k < 20; k++) K.disc([(r1(9, k) - 0.5) * W * 0.94, 0.24 + r1(10, k) * 0.56, 0.02], [0, 0, 1], 0.045, k % 3 ? 0xb8b4a4 : 0xb88a3a, { sides: 6, stuff: SKIN.PLASTER });
  for (const s of [-1, 1]) K.bar([s * W * 0.5, 0, -0.1], [s * W * 0.5, H + 0.2, -0.1], 0.16, 0.16, wood(s + 20, 7));
  return pieces(K, G);
}
/** Hay bales stacked in a corner, a fork stuck in them. */
export function buildBales(seed) {
  const [K, G] = trio(seed + 520);
  const at = [[-0.7, 0, 0, 0.1], [0.62, 0, 0.08, -0.06], [-0.1, 0.62, -0.06, 0.16], [0.5, 0, 1.0, 1.4], [-0.86, 0, 1.06, 0.5]];
  at.slice(0, 3 + (seed % 3)).forEach(([x, y, z, yaw], k) => K.in([x, y, z], yaw, () => { K.of(SKIN.STRAW).box(-0.6, 0, -0.38, 0.6, 0.61, 0.38, STRAW[(k + seed) % 3], { skip: 'n' }); for (const q of [-0.26, 0.26]) { K.bar([q, 0.615, -0.39], [q, 0.615, 0.39], 0.03, 0.02, ROPE, { stuff: SKIN.ROPE }); K.bar([q, 0, 0.39], [q, 0.62, 0.39], 0.03, 0.02, ROPE, { stuff: SKIN.ROPE }); } }));
  bank(K, 1, seed, { h: 0.14, at: [0.2, 0, 1], tones: STRAW, stuff: SKIN.STRAW });
  K.in([0.2, 1.1, 0.1], { roll: 0.3, pitch: -0.2 }, () => { K.rod([0, 0, 0], [0, 1.5, 0], 0.03, PALE[0], { sides: 6, stuff: SKIN.WOOD }); for (const x of [-0.12, 0, 0.12]) K.bar([x, -0.3, 0], [x, 0.04, 0], 0.03, 0.03, COPPER_HI, { stuff: SKIN.BRASS }); K.bar([-0.14, 0.03, 0], [0.14, 0.03, 0], 0.04, 0.04, COPPER_HI, { stuff: SKIN.BRASS }); });
  return pieces(K, G);
}
/** A trough, its water for putting him out. */
export function buildTrough(seed) {
  const [K, G] = trio(seed + 500);
  loft(K, [rect(2.2, 0.66, 0.16), rect(2.5, 0.96, 0.72)], (b, j) => wood(j + 2, seed), { stuff: SKIN.WOOD, end: 0x2c3c40 });
  for (const s of [-1, 1]) { K.bar([s * 0.9, 0.09, -0.5], [s * 0.9, 0.09, 0.5], 0.14, 0.18, wood(s + 7, seed)); K.of(SKIN.BRASS).box(s * 0.7 - 0.05, 0.2, 0.33, s * 0.7 + 0.05, 0.72, 0.51, COPPER); }
  K.disc([0, 0.725, 0], UP, 0.44, 0x2e4a54, { sides: 12, stuff: SKIN.MARBLE, squash: 1 });
  for (let k = 0; k < 3; k++) turnip(K, [-0.7 + k * 0.66, 0.72, 0.1], 0.14, k + seed);
  for (let k = 0; k < 3; k++) K.in([1.5 + (k % 2) * 0.1, k * 0.0, -0.3 + k * 0.42], 0, () => bucket(K, { r: 0.18, h: 0.28, wood: WOOD[2], fill: 0x2e4a54 }));
  K.in([0, 1.5, -0.5], 0, () => words(K, ['BOAR', 'OUT'], 0.045, { w: 0.9, h: 0.6, ink: RED }));
  K.bar([0, 0, -0.56], [0, 1.9, -0.56], 0.1, 0.1, wood(9, seed));
  return pieces(K, G);
}

/* ------------------------------------------------------------ the range ------------------------------------------------------------ */

/** Somebody made of straw and sacking, with a bullseye, and not much left of them. */
export function buildTarget(seed) {
  const [K, G] = trio(seed + 540);
  K.bar([0, 0, 0], [0, 2.1, 0], 0.12, 0.12, wood(1, seed));
  K.bar([-0.8, 1.5, 0], [0.8, 1.5 + (r1(seed, 1) - 0.5) * 0.3, 0], 0.09, 0.09, wood(2, seed));
  if (seed % 2) {
    blobby(K, [0, 1.2, 0.04], [0.42, 0.56, 0.3], (n, i, j) => (r1(seed, i, j) > 0.84 ? SOOT : shade(0x8c7650, 0.9 + (i % 3) * 0.08)), { sides: 12, rows: 7, stuff: SKIN.CLOTH });
    blobby(K, [0, 2.02, 0.04], [0.24, 0.27, 0.24], (n, i, j) => shade(0x947e58, 0.9 + (i % 2) * 0.1), { sides: 10, rows: 6, stuff: SKIN.CLOTH });
    for (const x of [-0.08, 0.08]) { K.bar([x - 0.04, 2.02, 0.28], [x + 0.04, 2.1, 0.28], 0.02, 0.01, SOOT, { stuff: SKIN.BARE }); K.bar([x - 0.04, 2.1, 0.28], [x + 0.04, 2.02, 0.28], 0.02, 0.01, SOOT, { stuff: SKIN.BARE }); }
    K.in([0, 2.2, 0], { roll: 0.2 }, () => K.of(SKIN.BRASS).turn([0, 0, 0], 'y', [[0.34, 0], [0.3, 0.05, COPPER], [0.24, 0.2, COPPER_HI], [0, 0.28, COPPER]], { sides: 12 }));
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) K.of(SKIN.STRAW).crystal([s * 0.78, 1.5, 0], [s, (k - 2.5) * 0.25, (k % 3 - 1) * 0.3], 0.28, 0.02, STRAW[k % 3], { sides: 4, bands: 1, seed: k });
  } else {
    [[0.9, CREAM], [0.68, RED], [0.46, CREAM], [0.24, RED]].forEach(([r, c], k) => K.turn([0, 1.3, 0.1 + k * 0.02], 'z', [[0, -0.12 + k * 0.1], [r, -0.1 + k * 0.1, STRAW[1], SKIN.STRAW], [r, 0.04, c, SKIN.STRAW], [0, 0.045, c, SKIN.STRAW]], { sides: 20 }));
    for (let k = 0; k < 4; k++) K.disc([(r1(seed, k, 3) - 0.5) * 1.2, 1.3 + (r1(seed, k, 4) - 0.5) * 1.2, 0.22], [0, 0, 1], 0.1 + r1(seed, k, 5) * 0.12, SOOT, { sides: 8, stuff: SKIN.BARE });
  }
  K.in([0, 0.7, 0.3], { roll: 0.5, pitch: 0.3 }, () => K.rod([0, 0, 0], [0.9, 0.3, 0.6], 0.02, PALE[1], { sides: 5, stuff: SKIN.WOOD }));
  rubble(K, [0, 0, 0], 0.4, 5, 0.18, STONE, seed);
  spill(K, [0, 0, 0.5], 0.9, SOOT, seed, 0.02);
  return pieces(K, G);
}
/** Sandbags laid up to hide behind, not very high. */
export function buildSandbags(seed) {
  const [K, G] = trio(seed + 560);
  for (let y = 0; y < 4; y++) for (let k = 0; k < 5 - (y > 2 ? 2 : 0); k++) K.in([(k - 2 + (y % 2) * 0.5 + (y > 2 ? 0.6 : 0)) * 0.66, 0.13 + y * 0.23, (r1(seed, k, y) - 0.5) * 0.06], { yaw: (r1(seed, k, y + 9) - 0.5) * 0.24 }, () => blobby(K, [0, 0, 0], [0.36, 0.15, 0.24], (n, i, j) => shade([0x8c7650, 0x7c6846, 0x98825c][(k + y) % 3], 0.94 + (i % 2) * 0.08), { sides: 10, rows: 5, stuff: SKIN.CLOTH }));
  K.in([1.2, 0, 0.6], 0, () => bucket(K, { r: 0.2, h: 0.32, wood: WOOD[2], fill: 0x2e4a54 }));
  return pieces(K, G);
}
/** The far wall's marks: how high each one got, with the day it did it, in Madam Squib's hand; and at the top the hole. Back to -z, 8 high. */
export function buildMarksWall() {
  const [K, G] = trio(580);
  const W = 5.6;
  for (let k = 0; k < 9; k++) { const x = (k / 9 - 0.5) * W; K.of(SKIN.WOOD).box(x + 0.01, 0, -0.12, x + W / 9 - 0.01, 7.3 + (k > 2 && k < 7 ? -1.2 - r1(11, k) * 0.7 : r1(12, k) * 0.3), 0, wood(k, 11, 0.95), { grain: 'y', skip: '' }); }
  for (const s of [-1, 1]) K.bar([s * W * 0.51, 0, -0.06], [s * W * 0.51, 7.7, -0.06], 0.24, 0.24, wood(s + 20, 11));
  for (const y of [0.3, 3.4]) K.bar([-W * 0.5, y, 0.04], [W * 0.5, y, 0.04], 0.16, 0.1, wood(y * 7, 11, 0.9));
  const days = ['MAY 2', 'MAY 9', 'JUN 1', 'JUN 7', 'JUL 4', 'AUG 3', 'SEP 1'];
  days.forEach((t, k) => {
    const y = 0.75 + k * 0.78;
    const x = -1.6 + (k % 3) * 1.1;
    K.bar([x - 0.7, y, 0.02], [x + 1.5, y, 0.02], 0.045, 0.02, k > 4 ? RED : CREAM, { stuff: SKIN.BARE });
    K.letters(t, FONT, [x - 0.66, y + 0.06, 0], [1, 0, 0], UP, 0.034, k > 4 ? 0xa84434 : CREAM, { deep: 0.01 });
    K.disc([x + 1.25, y + 0.1, 0.012], [0, 0, 1], 0.24, SOOT, { sides: 9, stuff: SKIN.BARE });
    burst(K, [x + 1.25, y + 0.1, 0.02], 0.15, k, k, 8);
  });
  // The hole: torn boards and the night beyond, with one star in it.
  K.disc([0.1, 6.7, -0.1], [0, 0, 1], 0.95, 0x0c1220, { sides: 14, stuff: SKIN.BARE });
  for (let k = 0; k < 13; k++) { const a = (k / 13) * TAU; K.in([0.1 + Math.cos(a) * 1.02, 6.7 + Math.sin(a) * 1.02, -0.02], { roll: a - Math.PI / 2 }, () => K.of(SKIN.WOOD).crystal([0, 0.1, 0.02], [(r1(13, k) - 0.5) * 0.6, -1, 0.5], 0.34 + r1(14, k) * 0.3, 0.1, k % 2 ? SOOT : wood(k, 12), { sides: 4, bands: 1, seed: k })); }
  for (const [x, y, r] of [[0.3, 6.9, 0.05], [-0.25, 6.5, 0.03], [0.05, 6.35, 0.025], [-0.1, 7.1, 0.03]]) G.orb([x, y, -0.06], r, 0xfff6d8, { rows: 3, sides: 6 });
  return pieces(K, G);
}
/** Her rail: a slide of greased timber pointed down the range, a saddle left on it. */
export function buildRail(seed) {
  const [K, G] = trio(seed + 600);
  for (const s of [-1, 1]) K.bar([s * 0.28, 0.5, -1.8], [s * 0.28, 1.25, 1.9], 0.14, 0.12, wood(s + 3, seed, 1.1));
  for (const [z, h] of [[-1.5, 0.5], [0, 0.82], [1.5, 1.12]]) for (const s of [-1, 1]) K.bar([s * 0.62, 0, z], [s * 0.26, h, z], 0.12, 0.12, wood(s + z * 3 + 8, seed));
  K.in([0, 1.2, 0.2], { pitch: -1.37 }, () => K.in([0, -1, 0], 0, () => rocket(K, { len: 1.9, r: 0.2, c: seed, fins: 4, seed, sides: 12, bands: 4 })));
  shell(K, 6, 6, (i, j) => { const u = (i / 6 - 0.5) * 2; const v = j / 6 - 0.5; return [u * 0.3, 1.42 - Math.abs(u) ** 2 * 0.34 + Math.abs(v) ** 2 * 0.6, 0.1 + v * 0.7]; }, () => 0x6a3c28, { side: -1, stuff: SKIN.LEATHER });
  return pieces(K, G);
}

/* ------------------------------------------------------------ the launching floor ------------------------------------------------------------ */

/** A scaffold three stages high with a rocket taller than a house standing against it. */
export function buildLaunchTower(seed, tall = 5.4) {
  const [K, G] = trio(seed + 640);
  for (const x of [-0.9, 0.9]) for (const z of [-1.7, -0.3]) K.bar([x, 0, z], [x * 0.9, tall + 0.8, z], 0.16, 0.16, wood(x * 3 + z * 5 + 9, seed));
  for (let k = 0; k < 3; k++) {
    const y = ((k + 1) * (tall + 0.4)) / 3.2;
    K.boards([-1, y, -0.2], [2, 0, 0], [0, 0, -1.6], 7, 0.06, (q) => wood(q + k * 7, seed, 1.1), { ragged: 0.05 });
    for (const s of [-1, 1]) { K.bar([s * 0.88, y - (tall + 0.4) / 3.2 + 0.1, -0.3], [s * 0.86, y - 0.06, -1.7], 0.09, 0.07, wood(s + k + 30, seed)); K.bar([s * 0.95, y + 0.7, -0.24], [s * 0.95, y + 0.7, -1.7], 0.07, 0.07, wood(s + k + 34, seed, 1.1)); }
    K.bar([-0.8, y - (tall + 0.4) / 3.2 + 0.1, -1.72], [0.8, y - 0.06, -1.72], 0.09, 0.07, wood(k + 40, seed));
  }
  for (const x of [0.36, 0.76]) K.bar([x, 0, -0.1], [x, tall + 0.2, -0.14], 0.06, 0.06, wood(x * 30, seed, 1.15));
  for (let k = 0; k < Math.floor(tall / 0.34); k++) K.bar([0.34, 0.3 + k * 0.34, -0.1], [0.78, 0.3 + k * 0.34, -0.1], 0.045, 0.05, PALE[1]);
  K.in([-0.1, 0.5, 0.62], 0, () => rocket(K, { len: tall * 0.72, r: 0.46, c: seed, fins: 4, sides: 18, bands: 4, seed }));
  for (let k = 0; k < 7; k++) hand(K, [-0.1 + Math.sin(-0.9 + k * 0.3) * 0.475, 1.2 + r1(seed, k, 4) * 1.5, 0.62 + Math.cos(-0.9 + k * 0.3) * 0.475], [Math.cos(-0.9 + k * 0.3), 0, -Math.sin(-0.9 + k * 0.3)], [Math.sin(-0.9 + k * 0.3), 0, Math.cos(-0.9 + k * 0.3)], 0.24, k % 2 ? CREAM : PAINT[(seed + k) % 6], r1(seed, k, 5) - 0.5, k % 3 ? 4 : 3);
  for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.5; K.bar([-0.1 + Math.cos(a) * 0.9, 0, 0.62 + Math.sin(a) * 0.9], [-0.1 + Math.cos(a) * 0.4, 0.62, 0.62 + Math.sin(a) * 0.4], 0.12, 0.1, IRON, { stuff: SKIN.IRON }); }
  K.line(along((t) => [-0.1 + t * 1.6, 0.5 * (1 - t) ** 2 + 0.05, 0.7 + Math.sin(t * 5) * 0.4 + t * 0.6], 12), 0.03, 0xa08c60);
  spill(K, [-0.1, 0, 0.7], 1.1, SOOT, seed, 0.03);
  return pieces(K, G);
}
/** A battery of mortars in a frame, pointed up, for when there is company. */
export function buildMortars(seed) {
  const [K, G] = trio(seed + 660);
  for (const z of [-0.5, 0.5]) for (const y of [0.16, 0.86]) K.bar([-1.5, y, z], [1.5, y, z], 0.14, 0.12, wood(z * 4 + y * 7 + 8, seed));
  for (let k = 0; k < 5; k++) for (const z of [-0.26, 0.26]) K.in([(k - 2) * 0.6, 0.06, z], { roll: (k - 2) * -0.07 }, () => { const c = k + (z > 0 ? 3 : 0) + seed; K.of(SKIN.BRASS).turn([0, 0, 0], 'y', [[0.2, 0], [0.22, 0.06, COPPER], [0.2, 0.9, k % 2 ? COPPER : COPPER_HI], [0.24, 1.0, BRASS], [0.24, 1.1, BRASS], [0.17, 1.1, COPPER], [0.15, 0.7, SOOT]], { sides: 12 }); K.disc([0, 0.98, 0], UP, 0.16, PAINT[c % 6], { sides: 10, stuff: SKIN.PLASTER }); K.line([[0.05, 1, 0], [0.12, 1.3, 0.05], [0.24, 1.2, 0.1]], 0.016, 0xa08c60); });
  spill(K, [0.6, 0, 0.9], 0.6, SOOT, seed, 0.03);
  return pieces(K, G);
}
/**
 * The arch over the way to the silo: a gantry of timber and iron `half` wide either side, the board that counts down hung on it,
 * and at its feet the desk it is all done from, with the red handle. Faces +z, about 8 high.
 */
export function buildGantry(half = 7) {
  const [K, G] = trio(700);
  for (const s of [-1, 1]) {
    for (const z of [-0.8, 0.8]) { K.bar([s * half, 0, z], [s * half, 7.6, z * 0.7], 0.36, 0.36, wood(s + z * 3 + 8, 7)); for (const y of [0.5, 3.6, 6.9]) K.in([s * half, y, z * (1 - y * 0.04)], 0, () => K.of(SKIN.BRASS).box(-0.22, -0.14, -0.22, 0.22, 0.14, 0.22, COPPER)); }
    for (let k = 0; k < 3; k++) { K.bar([s * half, 0.6 + k * 2.2, -0.76], [s * half, 2.6 + k * 2.2, 0.62], 0.14, 0.12, wood(k + s + 12, 7)); K.bar([s * half, 0.6 + k * 2.2, 0.76], [s * half, 2.6 + k * 2.2, -0.62], 0.14, 0.12, wood(k + s + 16, 7)); }
    K.bar([s * half, 5.2, 0.5], [s * (half - 2.4), 7.5, 0.5], 0.26, 0.24, wood(s + 20, 7));
    block(K, s * half - 0.7, -0.2, -1.3, s * half + 0.7, 0.42, 1.3, STONE[1], { b: 0.06 });
    // A lamp that turns round when something is about to go off, or has.
    G.turn([s * half, 7.96, 0], 'y', [[0.24, 0], [0.26, 0.3, 0xff6a30], [0.16, 0.46, 0xffa060], [0, 0.5, 0xffa060]], { sides: 12 });
    K.of(SKIN.BRASS).turn([s * half, 7.76, 0], 'y', [[0.34, 0], [0.34, 0.2, BRASS]], { sides: 12 });
  }
  for (const z of [-0.5, 0.5]) { K.bar([-half - 0.6, 7.66, z], [half + 0.6, 7.66, z], 0.36, 0.3, wood(z * 4 + 24, 7, 1.05)); K.bar([-half, 6.3, z], [half, 6.3, z], 0.2, 0.2, wood(z * 4 + 27, 7)); }
  for (let k = 0; k < 8; k++) K.bar([(k - 4) * (half / 4), 6.3, 0.5], [(k - 3) * (half / 4), 7.6, 0.5], 0.14, 0.12, wood(k + 30, 7), { stuff: SKIN.WOOD });
  // The count: every number crossed off but the last.
  K.in([0, 5.5, 0.7], { pitch: 0.04 }, () => {
    for (let k = 0; k < 4; k++) K.of(SKIN.WOOD).box(-3, -0.8 + k * 0.4 + 0.006, -0.05, 3, -0.8 + (k + 1) * 0.4 - 0.006, 0.05, shade(0x2a3a3c, 0.9 + (k % 2) * 0.1), { grain: 'x', skip: '' });
    for (const [a, b] of [[[-3.05, -0.85], [3.05, -0.85]], [[3.05, -0.85], [3.05, 0.85]], [[3.05, 0.85], [-3.05, 0.85]], [[-3.05, 0.85], [-3.05, -0.85]]]) K.bar([...a, 0.03], [...b, 0.03], 0.14, 0.16, COPPER, { stuff: SKIN.BRASS });
    K.letters('TO THE MOON', FONT, [-1.95, 0.26, 0.05], [1, 0, 0], UP, 0.062, CREAM, { deep: 0.012 });
    const nums = ['10', '9', '8', '7', '6', '5', '4', '3', '2', '1'];
    let x = -2.75;
    nums.forEach((t, k) => { K.letters(t, FONT, [x, -0.52, 0.05], [1, 0, 0], UP, 0.072, k > 7 ? 0xb85a3a : CREAM, { deep: 0.012 }); const w = [...t].length * 0.43; if (k < 8) K.bar([x - 0.06, -0.5, 0.075], [x + w - 0.02, -0.08, 0.075], 0.045, 0.012, RED, { stuff: SKIN.BARE }); x += w + 0.1; });
  });
  for (const s of [-1, 1]) K.chain([[s * 2.4, 6.24, 0.7], [s * 2.4, 7.5, 0.56]], 0.16, 0x58585e);
  // The desk, by the left foot as one comes up to it.
  K.in([-half + 1.5, 0, 1.9], 0.5, () => {
    loft(K, [rect(2.2, 0.9, 0), rect(2.2, 0.9, 0.9), rect(2.2, 0.4, 1.36, 0, 0, -0.25)], (b, j) => (b ? COPPER : wood(j, 9)), { stuff: SKIN.WOOD, end: COPPER_HI });
    for (let k = 0; k < 4; k++) K.in([-0.78 + k * 0.52, 1.14, 0.22], { pitch: -0.83 }, () => gauge(K, 0.17, 4.6 + k * 0.5));
    K.in([1.3, 0, 0.1], { roll: -0.22 }, () => { K.rod([0, 0, 0], [0, 1.9, 0], 0.07, IRON_HI, { sides: 8, stuff: SKIN.IRON }); K.of(SKIN.PLASTER).orb([0, 2, 0], 0.19, 0xa83024, { rows: 7, sides: 12 }); });
    K.of(SKIN.IRON).box(1.0, 0, -0.3, 1.6, 0.3, 0.5, IRON);
    K.in([0, 1.5, -0.3], 0, () => words(K, ['DO NOT PULL', 'YET'], 0.032, { w: 1.3, h: 0.42, boards: 2, ink: RED }));
  });
  G.in([-half + 1.5, 0, 1.9], 0.5, () => { for (let k = 0; k < 7; k++) G.orb([-0.9 + k * 0.3, 0.98, 0.42], 0.05, BURN[k % 6], { rows: 4, sides: 7 }); });
  K.in([half - 1.5, 0, 1.8], -0.4, () => { table(K, { w: 1.8, d: 0.9, h: 0.9, wood: WOOD[2] }); K.in([-0.2, 0.9, 0], 0.1, () => { K.of(SKIN.PLASTER).box(-0.55, 0, -0.38, 0.55, 0.012, 0.38, 0x3c5870, { skip: '' }); for (let k = 0; k < 5; k++) K.bar([-0.5, 0.016, -0.3 + k * 0.15], [0.5, 0.016, -0.3 + k * 0.15], 0.01, 0.005, 0x7c96a4, { stuff: SKIN.BARE }); K.in([0, 0.016, 0], { pitch: -Math.PI / 2 }, () => K.bar([-0.36, -0.2, 0], [0.34, 0.24, 0], 0.03, 0.006, CREAM, { stuff: SKIN.BARE })); }); K.in([0.62, 0.9, 0.1], 0.4, () => book(K, { w: 0.34, h: 0.44, t: 0.1, cover: RED })); K.in([0.6, 1, 0.1], 0, () => K.of(SKIN.BRASS).turn([0, 0, 0], 'y', [[0.07, 0], [0.09, 0.14, 0x8a8472, SKIN.CLAY], [0.07, 0.14, SOOT]], { sides: 9 })); });
  return pieces(K, G);
}

/**
 * The one for the moon: as tall as a church, painted by everybody, a handprint from each as far up as they could reach. A hatch in
 * its side stands open on two seats, one with a strap and a tin of sandwiches, and one that would about fit a boar. Faces +z.
 */
export function buildMoonRocket() {
  const [K, G] = trio(740);
  const R = 2.1;
  const line = [[1.5, 1.5], [1.9, 2.2], [2.1, 3.4], [2.16, 5.2], [2.1, 7.4], [1.94, 9.4], [1.6, 11.2], [1.05, 12.8], [0.4, 14], [0, 14.5]];
  const nu = 28;
  const tone = (i, j) => (j === 8 || j === 9 ? 0xa83828 : j === 7 ? CREAM : [0x2e5a7a, 0x2e5a7a, 0x34648a, 0x2c5474, 0x34648a, 0x2e5a7a, 0x8a7030][j] ?? CREAM);
  // Its belly, left open in front where the hatch is.
  const spot = (i, j) => { const a = Math.PI / 2 + ((i % nu) / nu) * TAU; const [r, y] = line[j]; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  shell(K, nu, line.length - 1, spot, (i, j) => (j === 2 && (i < 3 || i > nu - 4) ? null : shade(tone(i, j), 0.93 + ((i * 7 + j) % 3) * 0.06)), { wrap: true, stuff: SKIN.BRASS, smooth: 0.85 });
  for (const [k, c] of [[1, COPPER], [3, COPPER], [5, COPPER], [6, BRASS], [7, BRASS]]) K.of(SKIN.BRASS).turn([0, line[k][1], 0], 'y', [[line[k][0], -0.1], [line[k][0] + 0.07, -0.06, c], [line[k][0] + 0.07, 0.06, c], [line[k][0], 0.1, c]], { sides: nu });
  for (const k of [1, 3, 5]) for (let q = 0; q < 24; q++) K.of(SKIN.BRASS).orb(polar((q / 24) * TAU, line[k][0] + 0.08, line[k][1]), 0.045, COPPER_HI, { rows: 3, sides: 5 });
  // The cabin: a lamp, a picture of a moon, the two seats.
  shell(K, 12, 1, (i, j) => { const a = Math.PI / 2 - 1 + (i / 12) * 2 + Math.PI; return [Math.cos(a) * 1.5, 3.35 + j * 1.9, Math.sin(a) * 1.5 + 0.6]; }, (i) => shade(WOOD[i % 3], 0.9), { side: -1, stuff: SKIN.WOOD });
  K.of(SKIN.WOOD).box(-1.35, 3.3, -0.9, 1.35, 3.42, 1.85, WOOD[2], { skip: '' });
  for (const [x, w, c] of [[-0.66, 0.46, 0x7a3a30], [0.44, 0.9, 0x44586a]]) {
    K.of(SKIN.LEATHER).box(x - w / 2, 3.42, 0.3, x + w / 2, 3.42 + 0.3 * (w > 0.6 ? 0.8 : 1.2), 1.1, c, { skip: '' });
    K.of(SKIN.LEATHER).box(x - w / 2, 3.42, 0.14, x + w / 2, 4.3 + (w > 0.6 ? 0.3 : 0), 0.34, c, { skip: '' });
    blobby(K, [x, 3.78, 0.72], [w * 0.42, 0.1, 0.3], () => (w > 0.6 ? 0x8a7a56 : CREAM), { sides: 10, rows: 4, stuff: SKIN.CLOTH });
    K.bar([x - w * 0.44, 4.3, 0.37], [x + w * 0.4, 3.84, 0.86], 0.07, 0.02, 0x5a3c26, { stuff: SKIN.LEATHER });
  }
  K.in([-0.12, 3.42, 1.1], 0.2, () => { K.of(SKIN.IRON).box(-0.15, 0, -0.1, 0.15, 0.14, 0.1, 0x7a8a8e, { skip: '' }); K.of(SKIN.PLASTER).box(-0.11, 0.14, -0.07, 0.09, 0.2, 0.07, 0xb09a68, { skip: '' }); });
  G.orb([0, 5.0, 0.5], 0.14, LAMP, { rows: 5, sides: 8 });
  // The hatch swung down for a step, a ladder to it.
  K.in([0, 3.36, 2.06], { pitch: 1.35 }, () => { K.of(SKIN.BRASS).box(-0.9, 0, -0.06, 0.9, 1.1, 0.06, 0x34648a, { skip: '' }); for (const x of [-0.8, 0.8]) for (const y of [0.15, 0.95]) K.of(SKIN.BRASS).orb([x, y, 0.07], 0.05, COPPER_HI, { rows: 3, sides: 6 }); });
  for (const s of [-1, 1]) K.bar([s * 0.34, 0, 3.7], [s * 0.3, 3.5, 2.5], 0.09, 0.09, PALE[0]);
  for (let k = 0; k < 9; k++) K.bar([-0.34, 0.34 + k * 0.36, 3.6 - k * 0.123], [0.34, 0.34 + k * 0.36, 3.6 - k * 0.123], 0.05, 0.07, PALE[2]);
  // Round windows up its front, and everybody's hands.
  for (const [y, a] of [[6.4, 0], [6.4, 0.75], [6.4, -0.75], [8.6, 0]]) { const r = 2.16 - Math.max(0, y - 5.2) * 0.07; const p = [Math.sin(a) * r, y, Math.cos(a) * r]; const n = [Math.sin(a), 0, Math.cos(a)]; K.of(SKIN.BRASS).turn(p, n, [[0.34, -0.06], [0.46, 0, BRASS], [0.46, 0.08, BRASS], [0.34, 0.09, BRASS], [0.34, 0.02, COPPER]], { sides: 14 }); G.disc(go(p, n, 0.03), n, 0.35, 0xffd890, { sides: 12 }); }
  const reach = (k) => 1.9 + r1(15, k) * (k % 9 === 0 ? 1.9 : 1.1);
  for (let k = 0; k < 84; k++) {
    const a = 0.72 + (k / 84) * (TAU - 1.44);
    const y = k % 5 === 0 ? reach(k) + 1.5 : reach(k);
    let j = 1;
    while (j < line.length - 1 && line[j][1] < y) j++;
    const t = (y - line[j - 1][1]) / (line[j][1] - line[j - 1][1]);
    const r = line[j - 1][0] + (line[j][0] - line[j - 1][0]) * t + 0.03;
    hand(K, [Math.sin(a) * r, y, Math.cos(a) * r], [Math.cos(a), 0, -Math.sin(a)], [Math.sin(a), 0, Math.cos(a)], 0.26, [CREAM, PAINT[0], PAINT[3], PAINT[2], 0x5a9ab8][k % 5], r1(16, k) * 1.4 - 0.7, k % 4 ? 4 : 3);
  }
  // Fins, the bells underneath, the cradle, and a fuse the thickness of an arm.
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + Math.PI / 4;
    const p = (o, y, d) => [Math.cos(a) * o - Math.sin(a) * d, y, Math.sin(a) * o + Math.cos(a) * d];
    const F = [[1.9, 5], [3.5, 2.5], [3.7, 0.5], [3.3, 0.5], [1.8, 2]];
    for (const s of [-1, 1]) K.of(SKIN.BRASS).face(F.map(([o, y]) => p(o, y, s * 0.1)), [-Math.sin(a) * s, 0, Math.cos(a) * s], 0xa83828, { stuff: SKIN.BRASS });
    for (let q = 0; q < 5; q++) K.bar(p(...F[q], 0), p(...F[(q + 1) % 5], 0), 0.22, 0.12, COPPER, { stuff: SKIN.BRASS });
    K.in(p(3.5, 0, 0), 0, () => K.turn([0, 0, 0], 'y', [[0.4, 0], [0.32, 0.5, IRON, SKIN.IRON], [0, 0.5, IRON, SKIN.IRON]], { sides: 10 }));
    const b = polar(a + Math.PI / 4, 0.78);
    K.of(SKIN.BRASS).turn([b[0], 0.72, b[2]], 'y', [[0.6, 0], [0.5, 0.3, COPPER_HI], [0.3, 0.7, COPPER], [0.28, 0.95, COPPER]].map(([r, y, c]) => [r, y, c]), { sides: 14 });
    K.of(SKIN.BRASS).turn([b[0], 0.72, b[2]], 'y', [[0.24, 0.8], [0.56, 0.01, SOOT]], { sides: 14, inside: true });
  }
  K.line(along((t) => [Math.sin(t * 9) * 0.5 - t * 3.4, 0.9 * (1 - t) ** 3 + 0.08, 0.6 + t * 3.6], 20), 0.08, 0xa08c60);
  bank(K, 2, 9, { h: 0.1, tones: [SOOT, 0x34302a, 0x1e1b18] });
  return pieces(K, G);
}

/* ------------------------------------------------------------ the blast door ------------------------------------------------------------ */

/** The door itself, `w` wide: plates of iron riveted on oak, a stripe of warning across it, a wheel in its middle. Its foot is at y 0; it faces -z. */
export function buildBlastDoor(w = 8.4, H = 4.4) {
  const [K, G] = trio(780);
  K.of(SKIN.WOOD).box(-w / 2, 0, -0.14, w / 2, H, 0.14, WOOD[1], { skip: '' });
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) for (let y = 0; y < 2; y++) {
    const [x0, x1, y0, y1] = [-w / 2 + (k * w) / 4 + 0.02, -w / 2 + ((k + 1) * w) / 4 - 0.02, 0.04 + (y * H) / 2, ((y + 1) * H) / 2 - 0.04];
    K.of(SKIN.IRON).box(x0, y0, s * 0.14, x1, y1, s * 0.2, shade(IRON, 0.94 + r1(17, k, y) * 0.14));
    for (const [x, q] of [[x0 + 0.12, y0 + 0.12], [x1 - 0.12, y0 + 0.12], [x0 + 0.12, y1 - 0.12], [x1 - 0.12, y1 - 0.12], [(x0 + x1) / 2, y0 + 0.12], [(x0 + x1) / 2, y1 - 0.12]]) K.of(SKIN.BRASS).orb([x, q, s * 0.21], 0.055, COPPER, { rows: 3, sides: 6 });
  }
  // The stripes, and what it says over them, on the hunters' side.
  for (const s of [-1, 1]) for (let k = 0; k < 16; k++) { const x = -w / 2 + (k * w) / 16; const d = w / 16; K.of(SKIN.PLASTER).face([[x, 0.5, s * 0.212], [x + d, 0.5, s * 0.212], [x + d * 1.9 > w / 2 ? w / 2 : x + d * 1.9, 0.98, s * 0.212], [x + d * 0.9, 0.98, s * 0.212]], [0, 0, s], k % 2 ? 0xa8842c : SOOT, { stuff: SKIN.PLASTER }); }
  K.in([0, 3.36, -0.24], { yaw: Math.PI }, () => words(K, ['STAND BACK', 'IT IS LOVELY'], 0.045, { w: 2.9, h: 0.76, ink: [RED, 0x2e5a7a] }));
  K.in([0, 2.16, -0.34], { yaw: Math.PI }, () => { wheel(K, { r: 0.72, wide: 0.12, spokes: 6, wood: COPPER, tyre: COPPER_HI }); K.rod([0, 0, -0.14], [0, 0, 0.1], 0.1, IRON, { sides: 8, stuff: SKIN.IRON }); });
  for (const s of [-1, 1]) { G.orb([s * w * 0.36, 2.2, -0.25], 0.17, 0xff5a30, { rows: 6, sides: 10 }); K.of(SKIN.BRASS).turn([s * w * 0.36, 2.2, -0.18], [0, 0, -1], [[0.26, 0], [0.27, 0.08, BRASS], [0.18, 0.1, BRASS]], { sides: 12 }); for (let k = 0; k < 5; k++) hand(K, [s * (1.5 + r1(18, k, s) * 1), 1.3 + r1(19, k, s) * 0.5, -0.205], [-1, 0, 0], [0, 0, -1], 0.24, PAINT[(k + s + 6) % 6], r1(20, k, s) - 0.5, k % 2 ? 4 : 3); K.chain([[s * w * 0.3, H, 0], [s * w * 0.3, H + 3.8, 0]], 0.26, 0x58585e); }
  return pieces(K, G);
}
/** The frame it runs in: two towers of baulks with kegs of stones for counterweights, a beam, pulleys, a bell. */
export function buildBlastGate(half = 5.3) {
  const [K, G] = trio(800);
  for (const s of [-1, 1]) {
    for (const [x, z] of [[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62], [0.62, 0.62]]) K.bar([s * half + x, -0.1, z], [s * half + x * 0.8, 7.2, z * 0.8], 0.34, 0.34, wood(x * 3 + z * 5 + s + 10, 8));
    for (let k = 0; k < 3; k++) for (const z of [-0.7, 0.66]) { K.bar([s * half - 0.6, 0.5 + k * 2.1, z], [s * half + 0.6, 2.4 + k * 2.1, z], 0.13, 0.11, wood(k + s + 20, 8)); K.bar([s * half - 0.66, 2.5 + k * 2.1, z], [s * half + 0.66, 2.5 + k * 2.1, z], 0.2, 0.16, wood(k + s + 24, 8)); }
    block(K, s * half - 0.95, -0.2, -0.95, s * half + 0.95, 0.4, 0.95, STONE[s > 0 ? 0 : 2], { b: 0.06 });
    // Sandbags against its foot, a striped post.
    for (let k = 0; k < 5; k++) blobby(K, [s * (half - 0.5 + (k % 3) * 0.6), 0.14 + Math.floor(k / 3) * 0.24, -1.15], [0.34, 0.15, 0.22], () => [0x8c7650, 0x7c6846][k % 2], { sides: 9, rows: 4, stuff: SKIN.CLOTH });
    for (let k = 0; k < 7; k++) K.in([s * (half - 0.98), 0.4 + k * 0.5, -0.74], 0, () => K.of(SKIN.PLASTER).box(-0.07, 0, -0.07, 0.07, 0.49, 0.07, k % 2 ? 0xa8842c : SOOT));
    K.in([s * (half + 0.1), 4.1, -1.15], 0, () => { keg(K, { r: 0.42, h: 0.9, seed: 3 + s, paint: RED }); K.chain([[0, 0.9, 0], [0, 3.2, 0.3]], 0.22, 0x58585e); });
    K.in([s * (half - 0.2), 3.1, -0.98], { yaw: Math.PI }, () => G.in([s * (half - 0.2), 3.1, -0.98], { yaw: Math.PI }, () => lantern(K, G, { w: 0.4, h: 0.58, glass: LAMP, sides: 6, metal: COPPER, cap: COPPER })));
  }
  for (const z of [-0.5, 0.5]) K.bar([-half - 1, 7.3, z], [half + 1, 7.3, z], 0.42, 0.34, wood(z * 3 + 30, 8, 1.05));
  for (const x of [-half, -2.5, 2.5, half]) K.in([x, 7.66, 0], { yaw: Math.PI / 2 }, () => wheel(K, { r: 0.5, wide: 0.18, spokes: 5, wood: WOOD[2], tyre: COPPER }));
  K.in([0, 7.42, -0.72], { yaw: Math.PI }, () => words(K, ['NO. 9 DOOR'], 0.06, { w: 2.9, h: 0.6, boards: 2, ink: 0x2e5a7a }));
  K.of(SKIN.BRASS).turn([0, 5.9, -0.5], 'y', [[0.34, 0], [0.36, 0.05, BRASS], [0.24, 0.28, COPPER_HI], [0.16, 0.44, COPPER], [0, 0.48, COPPER]], { sides: 14 });
  return pieces(K, G);
}

/** Burnt sticks, paper, a spent case: what comes down afterwards. */
export function buildSquibLitter(seed) {
  const [K, G] = trio(seed + 840);
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4;
    const o = 0.1 + r1(seed, k, 1) * 0.8;
    const p = [Math.cos(a) * o, 0.03, Math.sin(a) * o];
    if (k % 3 === 0) K.in(p, { yaw: r1(seed, k, 2) * 6 }, () => { K.rod([-0.4, 0, 0], [0.34, 0.03, 0], 0.014, PALE[1], { sides: 4, stuff: SKIN.WOOD }); K.turn([0.2, 0.05, 0], 'x', [[0.045, 0], [0.05, 0, SOOT], [0.05, 0.2, PAINT[(k + seed) % 6], SKIN.PLASTER], [0.03, 0.2, SOOT]], { sides: 7 }); });
    else if (k % 3 === 1) for (let q = 0; q < 3; q++) K.in(go(p, [Math.cos(q * 2) * 0.16, 0.005 * q, Math.sin(q * 2) * 0.16], 1), { yaw: q * 2 + k, pitch: 0.1 }, () => K.of(SKIN.PLASTER).face([[-0.05, 0, -0.04], [0.05, 0.01, -0.03], [0.06, 0, 0.05], [-0.04, 0.02, 0.05]], UP, PAINT[(q + k) % 6], { stuff: SKIN.PLASTER }));
    else spill(K, [p[0], 0, p[2]], 0.16 + r1(seed, k, 3) * 0.14, k % 2 ? SOOT : PAINT[(seed + k) % 6], seed + k, 0.03);
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------ on the land ------------------------------------------------------------ */

/**
 * The Powder Door: a bank of turf with a timbered cutting into it, its doors blown off and hung back on, Copperhold's mark on the
 * lintel crossed out. The rune gate stands in the mouth. Faces +z, about 23 wide and 8 high.
 */
export function buildPowderDoor(seed = 1) {
  const [K, G] = trio(seed + 860);
  const half = 4.9;
  const grass = [0x5c8c3a, 0x6a9a44, 0x528034, 0x78a64e];
  // The bank: a horseshoe of earth and turf, open to the front.
  const nu = 30;
  const nv = 7;
  shell(K, nu, nv, (i, j) => {
    const a = -0.14 + (i / nu) * (Math.PI + 0.28);
    const t = j / nv;
    const out = [1, 0.97, 0.9, 0.8, 0.7, 0.62, 0.56, 0.53][j];
    const w = 1 + (r1(seed, i, j) - 0.5) * 0.05;
    const top = 6.5 - Math.abs(Math.cos(a)) ** 3 * 2.4;
    return [Math.cos(a) * 11.4 * out * w, -0.5 + Math.sin(t * Math.PI * 0.5) * (top + 0.5), 1.4 - Math.sin(a) * 9.6 * out * w];
  }, null, { stuff: SKIN.LEAF, smooth: 0.9, side: -1, paint: (i, j) => (r1(seed, i, j + 20) > 0.94 ? pick(EARTH, i, j, seed) : pick(grass, i, j, seed)) });
  // Its inside faces: earth held back by planks and props.
  const inner = (i, j) => { const a = -0.14 + (i / nu) * (Math.PI + 0.28); const top = 6.5 - Math.abs(Math.cos(a)) ** 3 * 2.4; return [Math.cos(a) * 11.4 * 0.5, -0.4 + (j / 4) * (top + 0.4), 1.4 - Math.sin(a) * 9.6 * 0.5]; };
  shell(K, nu, 4, inner, (i, j) => shade(wood(i * 5 + j, seed, 0.9), 1), { side: -1, stuff: SKIN.WOOD, smooth: 0.1 });
  shell(K, nu, 4, inner, (i, j) => shade(wood(i * 5 + j, seed, 0.9), 1), { side: 1, stuff: SKIN.WOOD, smooth: 0.1 });
  shell(K, nu, 1, (i, j) => (j ? inner(i, 4) : (() => { const a = -0.14 + (i / nu) * (Math.PI + 0.28); const top = 6.5 - Math.abs(Math.cos(a)) ** 3 * 2.4; const w = 1 + (r1(seed, i, 7) - 0.5) * 0.05; return [Math.cos(a) * 11.4 * 0.53 * w, top, 1.4 - Math.sin(a) * 9.6 * 0.53 * w]; })()), (i) => pick(grass, i, 9, seed), { side: -1, stuff: SKIN.LEAF });
  for (let k = 0; k < 9; k++) { const [x, , z] = inner(2 + k * 3.25, 0); K.bar([x * 0.95, 0, z + 0.1], [x * 0.95, 5.2, z + 0.1], 0.26, 0.24, wood(k + 40, seed)); }
  // The door-case, baulks and a lintel, and the two leaves of the door, one on its hinge and one leant where it fell.
  for (const s of [-1, 1]) {
    K.bar([s * half, -0.3, 2], [s * half, 7, 2], 0.56, 0.56, wood(s + 3, seed, 1.05));
    for (const y of [0.5, 2.6, 4.6, 6.5]) K.of(SKIN.BRASS).box(s * half - 0.33, y - 0.13, 1.67, s * half + 0.33, y + 0.13, 2.33, COPPER);
    const at = [s * half, 3.5, 2.5];
    K.in(at, 0, () => G.in(at, 0, () => lantern(K, G, { w: 0.42, h: 0.6, glass: LAMP, sides: 6, metal: COPPER, cap: COPPER })));
  }
  K.bar([-half - 0.9, 7.26, 2], [half + 0.9, 7.26, 2], 0.66, 0.6, wood(5, seed, 1.1));
  K.in([0, 7.26, 2.34], 0, () => { words(K, ['COPPERHOLD POWDER'], 0.05, { w: 5, h: 0.5, boards: 1, ink: 0x3a3a40 }); K.bar([-2.3, -0.16, 0.05], [2.3, 0.18, 0.05], 0.07, 0.014, RED, { stuff: SKIN.BARE }); });
  K.in([0, 8.06, 2.2], { roll: -0.03 }, () => { words(K, ['FIREWORKS'], 0.075, { w: 4.3, h: 0.78, boards: 2, ink: PAINT }); });
  const leaf = (flip) => { for (let k = 0; k < 6; k++) K.of(SKIN.WOOD).box(flip * (k * 0.42 + 0.01), 0, -0.08, flip * ((k + 1) * 0.42 - 0.01), 4.3 - (k % 2) * 0.06, 0.08, wood(k + 50, seed), { grain: 'y', skip: '' }); for (const y of [0.6, 2.1, 3.6]) K.of(SKIN.BRASS).box(flip * 0.04, y, 0.08, flip * 2.46, y + 0.24, 0.12, COPPER); K.disc([flip * 1.5, 1.4, 0.085], [0, 0, 1], 0.7, SOOT, { sides: 11, stuff: SKIN.BARE }); };
  K.in([half - 0.2, 0.1, 2.5], { yaw: -1.9 }, () => leaf(-1));
  K.in([-half - 3.1, 0, 3.3], { yaw: 0.24, pitch: -0.3 }, () => leaf(1));
  // Flowers somebody has put along the top of it, and a flagpole with a sock.
  for (let k = 0; k < 26; k++) { const a = 0.3 + r1(seed, k, 8) * 2.5; const o = 0.58 + r1(seed, k, 9) * 0.3; const top = 6.5 - Math.abs(Math.cos(a)) ** 3 * 2.4; const p = [Math.cos(a) * 11.4 * o, top * (1.06 - (o - 0.53) * 0.9), 1.4 - Math.sin(a) * 9.6 * o]; K.rod(go(p, UP, -0.5), go(p, UP, 0.1), 0.015, grass[0], { sides: 4, stuff: SKIN.LEAF }); K.of(SKIN.LEAF).orb(go(p, UP, 0.16), 0.13, PAINT[k % 6], { rows: 3, sides: 6 }); }
  pole(K, [5.6, 3, -2.6], [5.7, 10, -2.6], 0.07, wood(60, seed, 1.2));
  K.cloth(6, 2, (i, j) => [5.7 - (i / 6) * 1.7, 9.7 - j * 0.28 - (i / 6) * 0.3 + Math.sin(i * 1.4) * 0.06, -2.6 + Math.sin(i * 1.1) * 0.12], (i) => (i % 2 ? CREAM : RED));
  return pieces(K, G);
}
/** The notice by the door. Somebody has added to it. */
export function buildPowderNotice() {
  const [K, G] = trio(900);
  for (const s of [-1, 1]) K.bar([s * 1.05, -0.3, 0], [s * 1.02, 2.6, 0], 0.13, 0.13, wood(s + 3, 9));
  K.in([0, 1.72, 0.1], { pitch: -0.04 }, () => words(K, ['NO SMOKING', 'NO RUNNING', 'NO OPEN FLAMES'], 0.03, { w: 2.5, h: 1.1, boards: 4, ink: RED }));
  K.in([0.05, 0.94, 0.12], { roll: 0.05, pitch: -0.04 }, () => words(K, ['EXCEPT FOR WORK'], 0.027, { w: 2.1, h: 0.3, boards: 1, ink: CREAM, tone: 0x3a4442 }));
  K.in([0.9, 0, 0.5], 0.4, () => bucket(K, { r: 0.2, h: 0.32, wood: WOOD[2], fill: 0x8a744c }));
  return pieces(K, G);
}
/** A burnt-out rocket that came down point first in the grass. */
export function buildSpentRocket(seed) {
  const [K, G] = trio(seed + 920);
  K.in([0, 0.1, 0], { pitch: 0.3 + r1(seed, 1) * 0.3, yaw: seed * 2 }, () => { K.rod([0, 0, 0], [0, 1.9, 0], 0.03, PALE[1], { sides: 5, stuff: SKIN.WOOD }); K.turn([0.1, -0.1, 0], 'y', [[0.1, 0], [0.11, 0.3, SOOT, SKIN.PLASTER], [0.11, 0.66, PAINT[seed % 6], SKIN.PLASTER], [0.08, 0.68, SOOT]], { sides: 9 }); });
  spill(K, [0, 0, 0], 0.5, SOOT, seed, 0.03);
  return pieces(K, G);
}
