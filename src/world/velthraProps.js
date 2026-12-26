import { VEL } from '../data/velthra.js';
import { trio } from './dwarfKit.js';
import { beard, cushion, woundRound } from './fenKit.js';
import { SKIN, pieces } from './joinery.js';
import { luck, ramp } from './nestKit.js';
import { curve } from './drownedKit.js';
import { TAU, UP, along, blobby, clamp, go, limb, mix, polar, ribbon, shell, sub, unit, vnoise } from './formKit.js';

/**
 * What stands in the Briarheart Hollow: the elm's roots over the way and round the great hollow, the briars wound in them, the
 * Briar Queen's flowers and thorns, and the sap that lights it all. Metres, y up; from fixed seeds, the same for every hunter.
 */

const ELM = [VEL.barkLo, VEL.bark, VEL.barkHi];
const GREEN = [0x2c4a1a, 0x3f6a24, 0x55812e, 0x36581f];
const LEAF = [VEL.leafLo, VEL.leaf, VEL.leafHi];
const THORN = [VEL.thornLo, VEL.thorn, VEL.thornHi];
const SAP = [VEL.sapLo, VEL.sap, VEL.sapHi];
const bent = (a, b, c) => (t) => [0, 1, 2].map((k) => (1 - t) ** 2 * a[k] + 2 * (1 - t) * t * b[k] + t * t * c[k]);

/**
 * An elm's root through `P`, `r0` thick to `r1`: `flutes` ropes of it grown together and turned about each other, black in the
 * grooves, silver on the crowns, moss on what looks up. `flare` is how much wider it stands at its foot. Returns the points it runs through.
 */
function root(K, P, r0, r1, seed, { sides = 10, flutes = 4, twist = 1.4, ridge = 0.3, mossy = 0.5, flare = 0, n = 3, tones = ELM, silver = VEL.barkSilver, cap = null, moss = GREEN } = {}) {
  const pts = curve(P, n);
  const m = pts.length - 1;
  const level = pts.map((_, k) => {
    const f = sub(pts[Math.min(m, k + 1)], pts[Math.max(0, k - 1)]);
    return Math.hypot(f[0], f[2]) / (Math.hypot(...f) || 1);
  });
  const rope = (t, q) => Math.abs(Math.sin((q * flutes) / 2 + t * twist * Math.PI + seed));
  limb(K, pts, (t, q) => (r0 + (r1 - r0) * t + flare * Math.max(0, 1 - t * 6) ** 2) * (1 - ridge * (1 - rope(t, q)) ** 1.5 + (vnoise(t * m * 0.8 + 5, seed) - 0.5) * 0.12), null, {
    sides, stuff: SKIN.ROUGH, smooth: 0.8, capB: cap,
    paint: (t, q, k, j) => {
      const o = rope(t, q);
      const s = vnoise(j * 1.7 + seed, k * 0.45 + 3, 961);
      let c = ramp(tones, 0.1 + o * 0.62 + (s - 0.5) * 0.5);
      if (silver) c = mix(c, silver, clamp((o - 0.82) * 4, 0, 1) * clamp((s - 0.42) * 2.4, 0, 1) * 0.7);
      const damp = vnoise(k * 0.55 + seed * 3, j * 0.6 + 7, 962);
      const grown = clamp((Math.cos(q) * level[k] * 0.9 + (damp - 0.5) * 1.5 + mossy - 0.62) * 2.6, 0, 1);
      return mix(c, moss[(k + j * 3) % 3], grown * 0.86);
    },
  });
  return pts;
}

/** A leaf or three where a briar buds. */
function leaves(K, p, n, len, seed) {
  const s = luck(seed, 941);
  K.of(SKIN.LEAF);
  for (let k = 0; k < n; k++) K.leaf({ at: p, yaw: s(k, 1) * TAU, up: 0.9 - s(k, 2) * 1.2, down: -0.5 - s(k, 3) * 0.7, len: len * (0.7 + s(k, 4) * 0.6), w: [len * 0.2, len * 0.36, len * 0.16], color: (t) => ramp(LEAF, 0.2 + t * 0.4 + s(k, 5) * 0.4), point: true });
  K.of();
}

/** One curved thorn out of `p` along `d`: black at the root, rose at the point. */
function thorn(K, p, d, len, r, tip = VEL.rose) {
  const f = unit(d);
  const q = go(go(p, f, len * 0.55), UP, len * 0.05);
  limb(K, [p, q, go(go(p, f, len), UP, len * 0.22)], (t) => r * (1 - t) + 0.004, (t) => (t > 0.45 ? tip : VEL.thornHi), { sides: 4, stuff: SKIN.BARE, smooth: 0.6 });
}

/** A briar wound round the way a root runs: polished black, thorned all along, a leaf here and there. */
function briar(K, pts, off, turns, r, seed, { from = 0, to = 1, thorns = 10, leafy = 5, start = 0 } = {}) {
  const s = luck(seed, 942);
  const way = root(K, woundRound(pts, off, turns, { from, to, start }), r, r * 0.55, seed, { tones: THORN, silver: null, mossy: -1, sides: 5, ridge: 0.08, n: 2 });
  for (let k = 0; k < thorns; k++) {
    const i = clamp(Math.round(((k + 0.3 + s(k) * 0.4) / thorns) * (way.length - 1)), 1, way.length - 2);
    const mid = pts[clamp(Math.round((from + (to - from) * (i / (way.length - 1))) * (pts.length - 1)), 0, pts.length - 1)];
    const f = unit(sub(way[i + 1], way[i - 1]));
    thorn(K, way[i], go(unit(sub(way[i], mid)), f, 0.5), r * 4.4, r * 0.8);
  }
  for (let k = 0; k < leafy; k++) leaves(K, way[clamp(Math.round(((k + s(k, 9)) / leafy) * (way.length - 1)), 0, way.length - 1)], 2, r * 5.5, seed * 7 + k);
  return way;
}

/** A crimson bell hung on a stem `len` long from `p`: five petals curling out at the lip, and sap alight in its throat. */
export function bell(K, G, p, len, r, seed) {
  const s = luck(seed, 943);
  const sway = [(s(1) - 0.5) * 0.3 * len, 0, (s(2) - 0.5) * 0.3 * len];
  const c = go(go(p, UP, -len), sway, 1);
  limb(K, [p, go(go(p, UP, -len * 0.55), sway, 0.8), c], r * 0.07 + 0.008, (t) => ramp(LEAF, t * 0.6), { sides: 4, stuff: SKIN.LEAF });
  const nu = 10;
  const N = [[0.16, 0.04], [0.46, -0.16], [0.6, -0.62], [0.82, -1.02], [1.12, -1.18]];
  const spot = (inn) => (i, j) => {
    const a = (i / nu) * TAU + seed;
    const [o, y] = N[j];
    const notch = i % 2 ? 1 : 0;
    return go(c, [Math.cos(a) * r * (o - inn) * (j > 3 && !notch ? 0.86 : 1), (y + (j > 3 && !notch ? 0.26 : 0) + inn * 0.4) * r, Math.sin(a) * r * (o - inn) * (j > 3 && !notch ? 0.86 : 1)], 1);
  };
  const tone = (i, j) => mix([VEL.petalLo, VEL.petal, VEL.petal, VEL.petalHi, VEL.petalLip][j], VEL.petalLo, (i % 2 ? 0 : 0.28) + s(i, j) * 0.1);
  shell(K.of(SKIN.CLOTH), nu, 4, spot(0), null, { wrap: true, side: -1, stuff: SKIN.CLOTH, smooth: 0.7, paint: tone });
  shell(K, nu, 4, spot(0.03), null, { wrap: true, stuff: SKIN.CLOTH, smooth: 0.7, paint: (i, j) => mix(tone(i, j), j < 3 ? VEL.sapLo : VEL.petalLip, j < 3 ? 0.5 : 0.35) });
  // The green it hangs from, and the light in it.
  for (let k = 0; k < 4; k++) K.of(SKIN.LEAF).leaf({ at: go(c, UP, r * 0.06), yaw: k * 1.57 + seed, up: -0.35, down: -1.2, len: r * 0.6, w: [r * 0.15, r * 0.12], color: LEAF[1 + (k % 2)], point: true });
  K.of();
  G.of().crystal(go(c, UP, -r * 0.42), [0, -1, 0], r * 0.72, r * 0.17, (t) => ramp(SAP, 0.55 + t * 0.45), { sides: 5, seed, bands: 1, tip: VEL.sapHi, foot: 1 });
}

/** A great rose at `p` that faces `out`, `r` across to its lip: whorls of cupped petals round a heart of sap. */
function rose(K, G, p, out, r, seed) {
  const s = luck(seed, 944);
  const yaw = Math.atan2(out[0], out[2]);
  const pitch = Math.atan2(Math.hypot(out[0], out[2]), out[1]);
  const build = () => {
    for (const [n, len, e0, e1, w, z, dark] of [[6, 1, 0.55, -0.1, 0.5, -0.06, 0.15], [5, 0.76, 0.95, 0.35, 0.44, 0, 0], [4, 0.5, 1.3, 0.95, 0.32, 0.05, 0.3]]) {
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + n * 0.7 + (s(k, n) - 0.5) * 0.2;
        const [c, d] = [Math.cos(a), Math.sin(a)];
        const line = [[0.08, z]];
        for (let j = 1; j <= 3; j++) {
          const e = e0 + (e1 - e0) * ((j - 0.5) / 3);
          line.push([line[j - 1][0] + (Math.cos(e) * len) / 3, line[j - 1][1] + (Math.sin(e) * len) / 3]);
        }
        const at = (under) => (i, j) => {
          const u = (i - 1) * [0.14, 0.8, 1, 0.55][j] * w;
          const cup = (i === 1 ? -0.06 : 0.04) + (j === 3 ? (i === 1 ? 0.02 : -0.05) : 0) - (under ? 0.018 : 0);
          return [(c * line[j][0] - d * u) * r, (line[j][1] + cup) * r, (d * line[j][0] + c * u) * r];
        };
        const paint = (under) => (i, j) => mix(mix([VEL.petalLo, VEL.petal, VEL.petalHi, VEL.petalLip][j], VEL.petalLo, (i === 1 ? 0.22 : 0) + dark * (1 - j / 4)), VEL.petalLo, under ? 0.45 : 0);
        shell(K, 2, 3, at(false), null, { stuff: SKIN.CLOTH, smooth: 0.7, side: 1, paint: paint(false) });
        shell(K, 2, 3, at(true), null, { stuff: SKIN.CLOTH, smooth: 0.7, side: -1, paint: paint(true) });
      }
    }
    for (let k = 0; k < 5; k++) K.of(SKIN.LEAF).leaf({ at: [0, -0.08 * r, 0], yaw: k * 1.257 + 0.3, up: 0.1, down: -0.4, len: r * 1.12, w: [r * 0.16, r * 0.2, r * 0.08], color: (t) => ramp(LEAF, 0.2 + t * 0.6), point: true });
    K.of();
  };
  const turn = { yaw, pitch };
  K.in(p, turn, build);
  G.in(p, turn, () => {
    G.orb([0, 0.16 * r, 0], 0.19 * r, VEL.sap, { rows: 3, sides: 8 });
    for (let k = 0; k < 7; k++) G.crystal(polar(k * 0.9, 0.1 * r, 0.2 * r), [Math.cos(k * 0.9) * 0.7, 1, Math.sin(k * 0.9) * 0.7], 0.26 * r, 0.03 * r, VEL.sapHi, { sides: 4, seed: k, bands: 1, tip: 0xfff4cc, foot: 1 });
  });
}

/** Sap weeping down from `p`: a run of amber light with a dark lip, a drop at its end. `out` the way the bark faces there. */
function weep(K, G, p, out, len, w, seed) {
  const s = luck(seed, 945);
  const n = unit(out);
  const side = unit([n[2], 0, -n[0]]);
  const pts = along((t) => go(go(p, UP, -len * t), side, Math.sin(t * 5 + seed) * w * 0.8 + (s(1) - 0.5) * w * t), 6);
  const wide = (t) => w * (0.6 + 0.4 * Math.sin(t * 9 + seed)) * (1 - t * 0.6) * 0.5 + 0.004;
  ribbon(K, pts, pts.map(() => n), (t) => wide(t) * 1.7 + 0.01, VEL.barkLo, { stuff: SKIN.ROUGH, lift: 0.012 });
  ribbon(G, pts, pts.map(() => n), wide, (t) => ramp(SAP, 0.35 + 0.6 * Math.abs(Math.sin(t * 4 + seed))), { lift: 0.03 });
  G.orb(go(pts.at(-1), n, w * 0.3), w * 0.42, VEL.sapHi, { rows: 2, sides: 6 });
}

/**
 * A briar arch over the root tunnel: two gnarled elm roots climb from the floor on either side, cross overhead and
 * twist together, wound in thorn vines, with crimson flowers hanging from the crown and amber sap weeping from the bark.
 */
export function buildRootArch(seed) {
  const [K, G] = trio(seed * 53 + 3);
  const s = luck(seed, 946);
  const legs = [
    along(bent([-5.12, -0.1, -0.32], [-5.76 + seed * 0.16, 7.9, 0.16], [2.2, 7.15, 0.18]), 5),
    along(bent([5.12, -0.1, 0.32], [5.76 - seed * 0.16, 8.1, -0.16], [-2.2, 7.4, -0.2]), 5),
  ];
  legs.forEach((P, k) => {
    const pts = root(K, P, 0.8, 0.2, seed * 9 + k, { sides: 13, flutes: 5, mossy: 0.44, flare: 0.5, cap: ELM[1] });
    // A second root grown along it, and the briar round both.
    root(K, woundRound(pts, (t) => 0.72 - t * 0.4, 0.8, { start: k * 2 + 1, to: 0.92 }), 0.27, 0.12, seed * 9 + k + 4, { sides: 7, flutes: 3, mossy: 0.42 });
    briar(K, pts, (t) => 1.0 - t * 0.5, 3.2, 0.08, seed * 9 + k + 6, { from: 0.14, to: 0.98, thorns: 15, leafy: 9, start: k * 1.7 });
    // Its toes run out over the floor.
    for (let q = 0; q < 4; q++) {
      const a = (k ? 0 : Math.PI) + (q - 1.5) * 0.95;
      const reach = 0.85 + s(q, k + 1) * 0.5;
      root(K, [go(P[0], polar(a, 0.35, 0.55), 1), go(P[0], polar(a, 0.8, 0.2), 1), go(P[0], polar(a + 0.2, reach + 0.3, 0), 1)], 0.24, 0.07, seed * 31 + k * 5 + q, { sides: 6, n: 2, mossy: 0.5 });
    }
    // Sap from a split in the bark, on both faces of the arch.
    for (const [j, z] of [[3, 1], [6, -1], [9, 1]]) weep(K, G, go(pts[j], [0, 0.1, z * 0.76 * (1 - j * 0.03)], 1), [k ? -0.3 : 0.3, 0, z], 0.55 + s(j, k) * 0.4, 0.1, seed * 17 + j + k);
    leaves(K, pts[Math.round(pts.length * 0.7)], 5, 0.42, seed * 3 + k);
  });
  // Rootlets from the crown, some ending in flowers, and moss hanging between them.
  for (let k = 0; k < 9; k++) {
    const x = -3.5 + k * 0.88 + (s(k, 11) - 0.5) * 0.4;
    const y = 7.0 - Math.abs(x) * 0.16 - Math.max(0, Math.abs(x) - 2.2) * 0.35;
    const z = (s(k, 12) - 0.5) * 0.9;
    const len = 0.7 + s(k, 13) * 1.1;
    if (k % 2 === 0) bell(K, G, [x, y, z], len * 0.8, 0.26 + s(k, 14) * 0.08, seed * 10 + k);
    else if (k % 4 === 1) beard(K, [x, y, z], len, seed * 10 + k, { tones: GREEN, w: 0.08, wide: 0.5 });
    else limb(K, [[x, y, z], [x + 0.1, y - len * 0.6, z], [x - 0.04, y - len * 1.2, z + 0.06]], (t) => 0.035 * (1 - t) + 0.008, ELM[1], { sides: 4, stuff: SKIN.ROUGH });
  }
  for (let k = 0; k < 16; k++) leaves(K, [-3.2 + k * 0.43, 7.5 - Math.abs(-3.2 + k * 0.43) * 0.13 + s(k, 15) * 0.3, (s(k, 16) - 0.5) * 1.1], 3, 0.36, seed * 41 + k);
  for (let k = 0; k < 5; k++) cushion(K, [-2 + k + (s(k, 17) - 0.5) * 0.5, 7.52 - Math.abs(-2 + k) * 0.05, (s(k, 18) - 0.5) * 0.5], 0.34 + s(k, 19) * 0.16, 0.16, seed + k, GREEN);
  return pieces(K, G);
}

/**
 * One of the great roots that vault the hollow: it climbs out of the wall (x 0), arches up and in toward the trunk overhead
 * and thins as it goes, moss on its back, a briar wound round it and flowers hanging off its belly.
 */
export function buildVaultRib(seed) {
  const [K, G] = trio(seed * 59 + 5);
  const s = luck(seed, 947);
  const lean = seed % 2 ? 0.75 : -0.75;
  const pts = root(K, along(bent([1, -0.3, 0], [2 + seed * 0.75, 18.9, lean], [24, 18.5, 0]), 8), 1.6, 0.55, seed, { sides: 16, flutes: 6, twist: 2, mossy: 0.44, flare: 1.0, cap: ELM[1] });
  root(K, woundRound(pts, (t) => 1.6 - t * 0.95, 1.2, { start: 1 }), 0.55, 0.2, seed + 3, { sides: 8, flutes: 3, mossy: 0.42, flare: 0.3 });
  root(K, woundRound(pts, (t) => 1.55 - t * 0.9, -0.9, { start: 3.4 }), 0.42, 0.16, seed + 5, { sides: 8, flutes: 3, mossy: 0.4, flare: 0.3 });
  briar(K, pts, (t) => 2.1 - t * 1.2, 4.5, 0.13, seed + 7, { from: 0.1, thorns: 26, leafy: 14 });
  // What hangs from its belly: bells on long stems, moss, and sap.
  for (let k = 0; k < 8; k++) {
    const i = Math.round((0.34 + k * 0.082) * (pts.length - 1));
    const p = go(pts[i], UP, -(1.3 - (i / pts.length) * 0.8));
    if (k % 3 === 1) beard(K, go(p, UP, 0.25), 1.6 + s(k, 1) * 1.6, seed * 13 + k, { tones: GREEN, w: 0.16, wide: 1.1, n: 6, side: [0.6, 0, 0.8], out: [0.8, 0, -0.6] });
    else bell(K, G, go(p, [0, 0.2, (s(k, 2) - 0.5) * 0.9], 1), 0.7 + s(k, 3) * 1.7, 0.42 + s(k, 4) * 0.14, seed * 13 + k);
  }
  for (const [j, z] of [[3, 1], [5, -1], [8, 1]]) weep(K, G, go(pts[j], [0.75, 0, z * 1.35], 1), [0.6, 0, z], 1.4 + s(j, 5) * 0.8, 0.2, seed * 19 + j);
  for (let k = 0; k < 7; k++) cushion(K, go(pts[Math.round((0.42 + k * 0.08) * (pts.length - 1))], UP, 1.0 - k * 0.07), 0.6 + s(k, 6) * 0.3, 0.26, seed + k, GREEN);
  return pieces(K, G);
}

/** A great root column down from the roof of the hollow to its floor, `r` thick: roots grown together, splayed at the foot. */
export function buildRootColumn(seed, r = 2) {
  const [K, G] = trio(seed * 61 + 7);
  const s = luck(seed, 948);
  const H = 15.4;
  root(K, [[0, -0.2, 0], [0.2, 5, 0], [-0.1, 10, 0.1], [0, H, 0]], r * 0.84, r * 0.8, seed, { sides: 14, flutes: 6, mossy: 0.2, n: 2 });
  const n = 7;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + s(k, 1) * 0.35;
    const w = r * (0.3 + s(k, 2) * 0.16);
    const twist = 1.15;
    const at = (t) => polar(a + t * twist, r * (0.78 + Math.max(0, 0.16 - t) * 2.2 + Math.max(0, t - 0.8) * 1.0), t * H - 0.25);
    const pts = root(K, along(at, 6), w, w * 0.8, seed * 7 + k, { sides: 9, flutes: 3, mossy: 0.3, flare: 0.12, n: 2 });
    // Its foot, gripping the floor.
    root(K, [go(pts[1], [0, 0, 0], 1), polar(a - 0.05, r + 0.55, 0.2), polar(a + (s(k, 3) - 0.5) * 0.5, r + 1.15 + s(k, 4) * 0.4, -0.12)], w * 0.7, 0.1, seed * 11 + k, { sides: 6, n: 2, mossy: 0.5 });
    if (k % 2 === 0) briar(K, pts, w * 1.12 + 0.1, 2.2, 0.075, seed * 13 + k, { from: 0.06, to: 0.75, thorns: 9, leafy: 5 });
    if (k % 3 === 0) weep(K, G, go(polar(a + 0.45, r * 1.12, 3.4 + s(k, 5)), UP, 0), polar(a + 0.45, 1), 1.7, 0.16, seed + k);
  }
  for (let k = 0; k < 6; k++) {
    const a = k * 1.1 + 0.4;
    cushion(K, polar(a, r + 0.5 + s(k, 6) * 0.4, 0.12), 0.4 + s(k, 7) * 0.25, 0.2, seed * 3 + k, GREEN);
    if (k % 2) beard(K, polar(a, r * 1.2, 5 + s(k, 8) * 3), 1.3 + s(k, 9), seed * 5 + k, { tones: GREEN, side: [-Math.sin(a), 0, Math.cos(a)], out: polar(a, 1), w: 0.11, wide: 0.7 });
    else bell(K, G, polar(a, r * 1.3, 6.4 + s(k, 10) * 2), 0.6 + s(k, 11) * 0.6, 0.34, seed * 5 + k);
  }
  return pieces(K, G);
}

/** A root come down a wall `tall` high at z 0: over its brow from behind, crooked down the face, forking, and out along the floor (toward +z). */
export function buildWallRoot(seed, tall = 5.4) {
  const [K, G] = trio(seed * 67 + 11);
  const s = luck(seed, 949);
  const n = 1 + (seed % 3);
  for (let k = 0; k < n; k++) {
    const x = (k - (n - 1) / 2) * 0.95 + (s(k, 1) - 0.5) * 0.5;
    const r = (k === 0 ? 0.4 : 0.2) * (0.85 + s(k, 2) * 0.4);
    const drift = (s(k, 3) - 0.5) * 1.8;
    const sway = (t) => x + drift * t + Math.sin(t * (4 + s(k, 4) * 3) + s(k, 5) * TAU) * 0.3 * Math.min(1, t * 3) + Math.sin(t * 13 + seed) * 0.07;
    // Some give out halfway down and go back into the earth.
    const ends = k > 0 && s(k, 6) < 0.5 ? 0.35 + s(k, 7) * 0.3 : 0;
    const m = 7;
    const P = [[x, tall - 0.1, -1.4], [x, tall + 0.12, -0.45]];
    for (let q = 0; q <= m; q++) {
      const t = q / m;
      const y = tall - 0.35 - t * (tall - 0.7) * (1 - ends);
      P.push([sway(t), y, 0.1 + 0.12 * Math.sin(t * 7 + k * 2) + (ends && q === m ? -0.4 : 0)]);
    }
    if (!ends) P.push([sway(1.06), 0.1, 0.55], [sway(1.12) + drift * 0.2, -0.16, 1.2 + s(k, 8) * 0.6]);
    const pts = root(K, P, r * 0.85, r * 0.42, seed * 7 + k, { sides: 9, flutes: 3, twist: 2.2, ridge: 0.34, mossy: 0.36, n: 2 });
    // A fork or two off it, thinner, across the face and into the earth.
    for (let f = 0; f < (k ? 1 : 2); f++) {
      const at = pts[Math.round((0.3 + f * 0.24 + s(k, 9 + f) * 0.1) * (pts.length - 1))];
      const e = (f + k + seed) % 2 ? 1 : -1;
      const reach = 0.8 + s(k, 11 + f) * 0.9;
      const fall = Math.min(at[1] - 0.3, 1.2 + s(k, 13 + f) * 1.6);
      root(K, [at, go(at, [e * reach * 0.45, -fall * 0.25, 0.04], 1), go(at, [e * reach * 0.8, -fall * 0.65, -0.02], 1), go(at, [e * reach, -fall, -0.4], 1)], r * 0.42, r * 0.14, seed * 17 + k * 3 + f, { sides: 6, flutes: 2, mossy: 0.36, n: 2 });
    }
    if (k === 0) briar(K, pts, r * 1.05 + 0.06, 2.4, 0.045, seed * 11 + k, { from: 0.2, to: 0.86, thorns: 9, leafy: 6 });
  }
  for (let k = 0; k < 4; k++) cushion(K, [(s(k, 15) - 0.5) * 2, tall + 0.02, -0.35 - s(k, 16) * 0.5], 0.3 + s(k, 17) * 0.22, 0.16, seed * 3 + k, GREEN);
  beard(K, [(s(1, 18) - 0.5) * 1.2, tall - 0.1, 0.24], 0.9 + s(2, 18) * 0.8, seed, { tones: GREEN, w: 0.09, wide: 0.7 });
  if (seed % 2) weep(K, G, [s(3, 18) * 0.4, tall * 0.62, 0.4], [0, 0, 1], 0.8, 0.09, seed);
  return pieces(K, G);
}

/** Fine roots, moss and ivy hanging over the brow of a wall (y 0) down its face (z 0, toward +z), two metres of it. */
export function buildRootFringe(seed) {
  const [K, G] = trio(seed * 71 + 13);
  const s = luck(seed, 950);
  for (let k = 0; k < 6; k++) {
    const x = -0.95 + k * 0.38 + (s(k, 1) - 0.5) * 0.2;
    const len = 0.7 + s(k, 2) ** 1.6 * 2;
    limb(K, [[x, 0.1, -0.35], [x, 0.02, 0.1], [x + (s(k, 3) - 0.5) * 0.3, -len * 0.55, 0.14], [x + (s(k, 4) - 0.5) * 0.4, -len, 0.18]], (t) => 0.045 * (1 - t) + 0.008, (t) => ramp(ELM, 0.3 + t * 0.4), { sides: 4, stuff: SKIN.ROUGH });
  }
  for (let k = 0; k < 2; k++) beard(K, [-0.5 + k + (s(k, 5) - 0.5) * 0.4, 0.04, 0.14], 0.6 + s(k, 6) * 0.7, seed * 3 + k, { tones: GREEN, w: 0.1, wide: 0.8, n: 6 });
  for (let k = 0; k < 7; k++) leaves(K, [-0.9 + k * 0.3, -s(k, 7) * 0.9, 0.18], 2, 0.24, seed * 5 + k);
  if (seed % 3 === 0) bell(K, G, [0.3, -0.05, 0.3], 0.5, 0.2, seed);
  return pieces(K, G);
}

/**
 * Velthra's throne of thorns: a seat woven of blackthorn on a dais of roots, its back a fan of huge thorns tipped in
 * rose-red, briars laced between them, hung with crimson blooms whose hearts weep glowing sap. Faces +z.
 */
export function buildThrone() {
  const [K, G] = trio(1301);
  const s = luck(1, 951);
  // The dais: a mound, and the roots knotted over it.
  shell(K.of(SKIN.ROUGH), 26, 4, (i, j) => {
    const a = (i / 26) * TAU;
    const o = [1, 0.88, 0.7, 0.45, 0][j];
    return [Math.cos(a) * 6.3 * o * (1 + (s(i, 1) - 0.5) * 0.08), [-0.1, 0.42, 0.95, 1.24, 1.32][j] + (j < 4 && j ? (s(i, j) - 0.5) * 0.16 : 0), Math.sin(a) * 3.8 * o * (1 + (s(i, 1) - 0.5) * 0.08)];
  }, (i, j) => mix(ELM[0], j % 2 ? GREEN[1] : ELM[1], 0.3 + s(i, j + 5) * 0.4), { wrap: true, stuff: SKIN.ROUGH, smooth: 0.5 });
  K.of();
  for (let k = 0; k < 17; k++) {
    const a = (k / 17) * TAU + (s(k, 2) - 0.5) * 0.2;
    const e = (q, o, y) => [Math.cos(q) * 6.3 * o, y, Math.sin(q) * 3.8 * o];
    const curl = (s(k, 3) - 0.5) * 0.9;
    const P = [e(a - curl, 0.3, 1.2), e(a - curl * 0.5, 0.62, 1.16), e(a, 0.9, 0.52), e(a + curl * 0.3, 1.04, 0.1), e(a + curl * 0.6, 1.14 + s(k, 4) * 0.05, -0.12)];
    const pts = root(K, P, 0.3 + s(k, 5) * 0.16, 0.12, 700 + k, { sides: 9, flutes: 4, mossy: 0.5, n: 2 });
    if (k % 3 === 0) briar(K, pts, 0.5, 1.6, 0.055, 730 + k, { thorns: 6, leafy: 3 });
  }
  for (let k = 0; k < 9; k++) cushion(K, [Math.cos(k * 0.7) * 5.2 * (0.7 + s(k, 6) * 0.3), 0.62, Math.sin(k * 0.7) * 3.1 * (0.75 + s(k, 7) * 0.25)], 0.5 + s(k, 8) * 0.3, 0.24, 760 + k, GREEN);

  // The seat: canes of blackthorn up its front and over, withies woven through them, dark behind.
  K.of(SKIN.WOOD).box(-2.75, 1.0, -1.6, 2.75, 2.12, 1.62, THORN[0], { skip: 'b' });
  const cane = (pts, r, seed, more = {}) => limb(K, pts, (t, q) => r * (1 + 0.08 * Math.sin(q * 3 + t * 9)), (t, q, n) => mix(THORN[1], THORN[2], clamp(0.25 + n[1] * 0.4 + (s(seed, 9) - 0.5) * 0.4, 0, 1)), { sides: 6, stuff: SKIN.WOOD, smooth: 0.85, ...more });
  for (let k = 0; k < 15; k++) {
    const x = -2.66 + k * 0.38;
    cane([[x, 0.7, 1.86], [x, 1.5, 1.76 + (k % 2) * 0.05], [x, 2.08, 1.68], [x, 2.24, 1.42], [x, 2.24, 0.2]], 0.105, k);
  }
  for (let j = 0; j < 4; j++) {
    const n = 30;
    cane(Array.from({ length: n + 1 }, (_, i) => [-2.95 + (i / n) * 5.9, 1.12 + j * 0.25, 1.82 + Math.cos((i + j * 2) * Math.PI * 0.5) * 0.1]), 0.075, 40 + j, { sides: 5 });
  }
  // Moss in the seat, fallen petals on it.
  shell(K.of(SKIN.LEAF), 18, 3, (i, j) => {
    const a = (i / 18) * TAU;
    const q = (v) => Math.sign(v) * Math.abs(v) ** 0.5;
    const o = [1, 0.96, 0.75, 0][j];
    return [q(Math.cos(a)) * 2.3 * o, [2.2, 2.44, 2.58, 2.6][j] + (j ? (s(i, j + 10) - 0.5) * 0.06 : 0), 0.15 + q(Math.sin(a)) * 1.42 * o];
  }, (i, j) => GREEN[(i * 7 + j * 3) % 4], { wrap: true, stuff: SKIN.LEAF, smooth: 0.7 });
  for (let k = 0; k < 16; k++) K.of(SKIN.CLOTH).leaf({ at: [(s(k, 12) - 0.5) * 3.8, 2.6 + (k % 3) * 0.012, 0.1 + (s(k, 13) - 0.5) * 2], yaw: s(k, 14) * TAU, up: 0.25, down: -0.15, len: 0.26 + s(k, 15) * 0.12, w: [0.06, 0.12, 0.05], color: (t) => mix(VEL.petal, VEL.petalLip, t * 0.8) });
  K.of();
  // The arms: each a great cane that rises, sweeps forward and curls in on itself.
  for (const e of [-1, 1]) {
    const curl = Array.from({ length: 13 }, (_, i) => {
      const q = Math.PI / 2 - (i / 12) * 5.2;
      const o = 0.62 * (1 - i / 16);
      return [e * (2.98 + i * 0.012), 2.86 + Math.sin(q) * o, 1.5 + Math.cos(q) * o];
    });
    limb(K, [[e * 3.0, 0.8, -1.5], [e * 3.05, 2.4, -1.35], [e * 3.0, 3.3, -0.6], [e * 2.98, 3.5, 0.5], ...curl], (t) => 0.36 - t * 0.24, (t, q, n, k) => mix(THORN[1], THORN[2], clamp(0.3 + n[1] * 0.5 + (k % 3) * 0.08, 0, 1)), { sides: 8, stuff: SKIN.WOOD, smooth: 0.85, capB: VEL.rose });
    for (let k = 0; k < 4; k++) cane([[e * 2.9, 1.1, -1.2 + k * 0.72], [e * (3.05 + (k % 2) * 0.1), 2.3, -1.1 + k * 0.72], [e * 2.96, 3.34, -0.9 + k * 0.7]], 0.12, 60 + k);
    for (let k = 0; k < 5; k++) thorn(K, [e * 3.2, 2.9 + (k % 2) * 0.3, -1 + k * 0.6], [e, 0.35, 0.1], 0.6, 0.09);
  }

  // The back: a fan of thirteen great thorns, bowed like scythes, the middle ones tallest.
  const horns = [];
  for (let k = 0; k < 13; k++) {
    const a = -1.25 + (k / 12) * 2.5;
    const len = 7.3 + Math.cos(a * 1.2) * 3.6 + s(k, 20);
    const base = [Math.sin(a) * 1.9, 1.7, -1.45 - (k % 2) * 0.3];
    const tip = [Math.sin(a) * len * 0.62, 1.96 + Math.cos(a) * len, -2.5 - Math.abs(a) * 0.5];
    const P = along(bent(base, [(base[0] + tip[0]) * 0.5 + Math.sin(a) * 1.1, (base[1] + tip[1]) * 0.5 - 0.2, -1.05 - (k % 2) * 0.35], tip), 11);
    horns.push(P);
    const side = Math.sign(a) || 1;
    // Flat to the front and keen along its outer edge.
    limb(K, P, (t, q) => 0.6 * (1 - t) ** 0.8 * (0.62 + 0.38 * Math.abs(Math.cos(q))) * (1 + 0.16 * Math.max(0, Math.cos(q * 2))) + 0.012, null, {
      sides: 8, up: [side, 0, 0], stuff: SKIN.BARE, smooth: 0.75,
      paint: (t, q, m, j) => {
        const edge = j % 4 === 0 ? 0.55 : 0;
        const c = mix(ramp(THORN, 0.3 + edge + (j % 2) * 0.12), VEL.roseLo, clamp((t - 0.5) * 3, 0, 1));
        return mix(c, t > 0.86 ? VEL.roseHi : VEL.rose, clamp((t - 0.68) * 5, 0, 1));
      },
    });
    for (let i = 2; i < 9; i += 2) {
      const w = i % 4 ? 1 : -1;
      thorn(K, go(P[i], [w * 0.4 * (1 - i / 11), 0, 0.1], 1), [w * 1.0, 0.75, 0.25], 0.85 * (1 - i / 16), 0.14 * (1 - i / 14));
    }
  }
  // Briars laced from thorn to thorn across the fan.
  for (const [h, r] of [[2, 0.1], [4, 0.085], [6, 0.07], [7.4, 0.055]]) {
    const P = horns.map((q, k) => {
      const f = h + (k % 2 ? 0.35 : -0.35);
      const [i, t] = [Math.floor(f), f % 1];
      return go([0, 1, 2].map((c) => q[i][c] + (q[i + 1][c] - q[i][c]) * t), [0, 0, (k % 2 ? 1 : -1) * 0.42 * (1 - h / 13)], 1);
    });
    const pts = root(K, P, r, r * 0.8, 800 + h, { sides: 5, n: 3, tones: THORN, silver: null, mossy: -1, ridge: 0.08 });
    for (let k = 2; k < pts.length - 2; k += 3) thorn(K, pts[k], [(s(k, h) - 0.5) * 1.6, s(k, h + 9) - 0.3, 0.8], r * 4.5, r * 0.8);
    for (let k = 1; k < pts.length; k += 4) leaves(K, pts[k], 2, 0.4, 820 + h * 40 + k);
  }

  // The blooms.
  for (const [x, y, z, r, o] of [[0, 7.7, -0.55, 1.35, [0, 0.1, 1]], [-2.7, 6.5, -0.75, 0.95, [-0.3, 0.05, 1]], [2.7, 6.5, -0.75, 0.95, [0.3, 0.05, 1]], [-4.2, 4.3, -0.8, 0.8, [-0.45, 0.1, 1]], [4.2, 4.3, -0.8, 0.8, [0.45, 0.1, 1]], [-2.98, 3.55, 1.05, 0.56, [-0.1, 1, 0.55]], [2.98, 3.55, 1.05, 0.56, [0.1, 1, 0.55]]]) rose(K, G, [x, y, z], o, r, Math.round(900 + x * 10 + y));
  for (const [k, i] of [[1, 9], [4, 6], [8, 6], [11, 9]]) bell(K, G, go(horns[k][i], [0, 0, 1], 0.12), 0.45 + (i % 2) * 0.2, 0.3, 920 + k);
  // Sap out of the great bloom, down the back and into the moss.
  for (const [x, y0, len, w] of [[0, 6.7, 3.7, 0.26], [-0.5, 6.4, 2.4, 0.14], [0.55, 6.5, 2.9, 0.16], [-2.7, 5.7, 1.4, 0.12], [2.7, 5.7, 1.6, 0.12]]) weep(K, G, [x, y0, -0.72], [0, 0, 1], len, w, 940 + Math.round(x * 7));
  return pieces(K, G);
}

/** A pool of glowing sap, `r` across: bright and slow at its heart, a skin of old amber at the rim, bubbles and fallen petals on it. */
export function buildSapPool(r, seed) {
  const [K, G] = trio(seed * 73 + 17);
  const s = luck(seed, 952);
  const nu = Math.max(16, Math.round(r * 9));
  const edge = (i) => {
    const a = ((i % nu) / nu) * TAU;
    return r + (vnoise(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + 5, seed) - 0.5) * 0.9 * Math.min(1, r / 2);
  };
  const O = [1, 0.95, 0.86, 0.7, 0.5, 0.28, 0];
  shell(G, nu, 6, (i, j) => polar((i / nu) * TAU, edge(i) * O[j], 0.17 + [0, 0.012, 0.016, 0.018, 0.02, 0.02, 0.02][j]), null, {
    wrap: true,
    paint: (i, j, p) => ramp([0x8a3a08, VEL.sapLo, 0xf08a1c, VEL.sap, 0xffc85c, VEL.sapHi], clamp([0.06, 0.24, 0.42, 0.56, 0.72, 0.86, 1][j] + (vnoise(p[0] * 1.3 + 9 + Math.sin(p[2] * 1.4) * 0.6, p[2] * 1.3 + 9, seed + 1) - 0.5) * 0.5, 0, 1)),
  });
  // The rim: amber gone hard, lapped up over the moss.
  shell(K.of(SKIN.ICE), nu, 3, (i, j) => polar((i / nu) * TAU, edge(i) + [0.34, 0.2, 0.05, -0.05][j] * (0.7 + s(i, 1) * 0.6), [-0.02, 0.15, 0.225, 0.16][j] + (j === 1 || j === 2 ? s(i, 2) * 0.05 : 0)), null, { wrap: true, stuff: SKIN.ICE, smooth: 0.8, paint: (i, j) => mix([0x5a2a10, 0xa85a18, 0xe08a2c, 0xc86a14][j], 0x6a3410, s(i, j + 3) * 0.4) });
  K.of();
  for (let k = 0; k < 4 + r * 2; k++) {
    const p = polar(k * 2.4 + seed, r * Math.sqrt((k + 0.5) / (5 + r * 2)) * 0.8, 0.185);
    const b = 0.05 + s(k, 6) ** 2 * 0.13;
    blobby(K, p, [b, b * 0.8, b], () => [VEL.sapHi], { sides: 7, rows: 3, from: 0.5, G });
  }
  for (let k = 0; k < 3 + r; k++) K.of(SKIN.CLOTH).leaf({ at: polar(k * 1.9 + seed * 2, r * (0.35 + s(k, 7) * 0.45), 0.2), yaw: s(k, 8) * TAU, up: 0.15, down: 0.1, len: 0.17, w: [0.04, 0.08, 0.03], color: (t) => mix(VEL.petal, VEL.petalLip, t) });
  K.of();
  for (let k = 0; k < 5 + r * 2; k++) cushion(K, polar(k * (TAU / (5 + r * 2)) + s(k, 9) * 0.5, r + 0.42 + s(k, 10) * 0.2, 0.02), 0.2 + s(k, 11) * 0.16, 0.13, seed * 3 + k, GREEN);
  return pieces(K, G);
}
