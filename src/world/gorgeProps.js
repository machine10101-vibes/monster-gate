import { SKIN, pieces, trio } from './dwarfKit.js';
import { MOSS, beard, cushion, luck } from './fenKit.js';
import { TAU, UP, along, bedded, between, blobby, clamp, cross, go, hash3, lerp3, limb, mix, noise3, polar, shade, shell, sub, unit, vein, wander } from './formKit.js';
import { strand, weed } from './drownedKit.js';
import { SOBEK as C } from '../data/sobekar.js';

/**
 * What stands in the Primeval Basin (sobekarDen.js) and round its gate in the Southmead jungle: the fossil ribs over the gorge
 * and in the flooded floor, a three-horned skull, raptor nests, amber, cycads, horsetails and drifts of old bone.
 */

/** Old bone: its hollows, its body, where it is worn; a crack, the green that creeps up it from the ground. */
const BONE = { lo: 0x9a8a66, mid: 0xc4b58e, hi: 0xe2d7b6, crack: 0x4e4231, stain: 0x74734a };
const FERN = [0x1c5a2a, 0x2b7a34, 0x4f9c3e, 0x86c24e];
const OLDER = [0x3c5a22, 0x5c7c2c, 0x86a43a, 0xb8c05c];
const DEAD = [0x5a4426, 0x7c6034, 0x9c7c46, 0xb89a60];
const MUD = [0x3a2a1c, 0x503a26, 0x66492f];
const STICK = [0x7c6240, 0x5c4730, 0x94794f, 0x6c543a];
const DOWN = [0xd8c8a0, 0xe8dcbc, 0xb8a67c];
const EGG = { lo: 0xbcae8a, mid: 0xded4b4, hi: 0xf6f0dc, speck: 0x3a8a80, dark: 0x285a58, in: 0xf0d8a0 };
const TRUNK = [0x3a2c1b, 0x544028, 0x705637];
const SAND = [0xa5573a, 0xc58a52, 0x8f8574, 0xd2a873];
const PETAL = [0xf6e6f0, 0xf2c040];

const bezier = (a, b, c) => (t) => [0, 1, 2].map((k) => (1 - t) * (1 - t) * a[k] + 2 * t * (1 - t) * b[k] + t * t * c[k]);
/** A tone of old bone from its hollows (0) to where it is worn (1). */
const boneTone = (t) => (t < 0.5 ? mix(BONE.lo, BONE.mid, t * 2) : mix(BONE.mid, BONE.hi, t * 2 - 1));

/**
 * A fossil bone through `pts`, `r(t, q)` thick, `up` the way its back lies: streaked along its length, green where it leaves the
 * ground, moss on its back from `moss` up. `n` cracks run down it. Returns the corners of it, as `limb` does.
 */
function fossil(K, pts, r, up, seed, { sides = 9, moss = 99, foot = 0.9, base = 0, cracks = 0, capA = null, capB = null, wet = 0 } = {}) {
  const at = limb(K, pts, r, null, {
    sides, up, stuff: SKIN.BONE, smooth: 0.7, capA, capB,
    paint: (t, q, k, j) => {
      const p = pts[k];
      const grain = noise3(Math.cos(q) * 2.2 + seed, k * 0.23, Math.sin(q) * 2.2, 641);
      let c = boneTone(clamp(0.46 + (grain - 0.5) * 1.1 + Math.cos(q) * 0.2 + (hash3(j, k, seed, 642) - 0.5) * 0.16, 0, 1));
      c = mix(c, BONE.stain, clamp(1 - (p[1] - base) / foot - (grain - 0.5) * 0.6, 0, 1) * 0.75);
      if (wet) c = mix(c, 0x2c4c30, clamp((wet - (p[1] - base)) / wet + (grain - 0.5) * 1.6, 0, 1) * 0.85);
      const grown = clamp((p[1] - moss) * 0.5 + Math.cos(q) * 1.5 * 0.6 + (noise3(p[0] * 0.8, p[1] * 0.8, p[2] * 0.8 + q, 643) - 0.5) * 5 - 0.9, 0, 1);
      return mix(c, shade(MOSS[Math.floor(hash3(j, k, seed, 644) * 4)], 0.92), grown * 0.8);
    },
  });
  const m = pts.length - 1;
  const spot = between(at, m);
  const split = Math.min(0.035, (typeof r === 'function' ? r(0.5, 0) : r) * 0.09);
  for (let k = 0; k < cracks; k++) {
    const h = (i) => hash3(k, i, seed, 645);
    vein(K, null, spot, wander(seed * 3 + k, h(1) * sides, m * (0.06 + h(2) * 0.66), (h(3) - 0.5) * 0.5, m * 0.04, 6, 0.5), (t) => split * (1.1 - t), 0, { side: -1, lip: BONE.crack, lift: 0.012 });
  }
  return at;
}
/** A pad of moss on p, standing out along n: a low dome with a ragged hem. */
function pad(K, p, n, r, h, seed) {
  const u = unit(cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : UP));
  const v = cross(n, u);
  const N = 7;
  const ring = (q, y) => Array.from({ length: N }, (_, k) => {
    const a = ((k + q * 0.3) / N) * TAU;
    const w = r * q * (0.72 + hash3(k, 1, seed, 678) * 0.5);
    return go(go(go(p, u, Math.cos(a) * w), v, Math.sin(a) * w * 0.8), n, y);
  });
  const [A, B, top] = [ring(1, -h * 0.35), ring(0.6, h * 0.7), go(p, n, h)];
  const c = MOSS[Math.floor(hash3(seed, 2, 3, 678) * 4)];
  const old = K.stuff;
  K.next();
  K.stuff = SKIN.LEAF;
  for (let k = 0; k < N; k++) {
    const i = (k + 1) % N;
    const out = sub(lerp3(A[k], A[i], 0.5), p);
    K.face([A[k], A[i], B[i], B[k]], go(unit(out), n, 0.5), shade(c, 0.78 + (k % 3) * 0.08));
    K.face([B[k], B[i], top], go(unit(out), n, 2.5), shade(c, 1.05 + (k % 2) * 0.12));
  }
  K.stuff = old;
}
/** Pads of moss down the back of a bone that runs along `run`, `r(t)` thick, its back toward `back(t)`: `n` of them from t0 to t1. */
function furred(K, run, r, back, n, seed, { t0 = 0.4, t1 = 1, size = 1 } = {}) {
  for (let k = 0; k < n; k++) {
    const h = (i) => hash3(k, i, seed, 679);
    const t = t0 + (t1 - t0) * ((k + h(1)) / n);
    const f = unit(sub(run(Math.min(1, t + 0.02)), run(Math.max(0, t - 0.02))));
    const b = unit(go(back(t), f, -(back(t)[0] * f[0] + back(t)[1] * f[1] + back(t)[2] * f[2])));
    const a = (h(2) - 0.5) * 2.3;
    const n_ = unit(go(go([0, 0, 0], b, Math.cos(a)), cross(f, b), Math.sin(a)));
    pad(K, go(run(t), n_, r(t) * 0.97), n_, (0.3 + h(3) * 0.36) * size, 0.13 * size, seed * 5 + k);
  }
}
/** A rib's own section: broad and flat, a groove down its inner side. `r(t)` is half its thickness, `flat` how much broader it is. */
const ribbed = (r, flat = 0.5) => (t, q) => r(t) * (1 + flat * Math.sin(q) ** 2 - 0.2 * Math.max(0, -Math.cos(q)) ** 6);

/** A fern's frond through `pts`: its rib, and `n` pairs of leaflets that shorten toward the tip and hang a little, `reach` long. */
function frond(K, pts, reach, seed, { n = 12, tones = FERN, w = 0.1, hang = 0.3, sweep = 0.5, from = 0.1, rib = 0.05, both = true } = {}) {
  const m = pts.length - 1;
  const spot = (t) => {
    const v = clamp(t, 0, 1) * m;
    const k = Math.min(m - 1, Math.floor(v));
    return lerp3(pts[k], pts[k + 1], v - k);
  };
  const level = unit(cross(sub(pts[m], pts[0]), UP));
  strand(K, pts, rib, shade(tones[1], 1.1), UP, { side: level, tip: 0.1, back: both });
  K.next();
  const old = K.stuff;
  K.stuff = SKIN.LEAF;
  for (let k = 0; k < n; k++) {
    const t = from + ((k + 0.5) / n) * (1 - from);
    const p = spot(t);
    const f = unit(sub(spot(t + 0.04), spot(t - 0.04)));
    const s = unit(cross(f, UP));
    const o = cross(s, f);
    const long = reach * Math.sin(Math.min(1, t * 1.15 + 0.14) * Math.PI) ** 0.7 * (0.9 + hash3(k, 1, seed, 646) * 0.2);
    if (long < 0.04) continue;
    for (const e of [-1, 1]) {
      const d = unit(go(go(go([0, 0, 0], s, e), f, sweep + t * 0.5), UP, -hang * (0.6 + hash3(k, e + 2, seed, 647) * 0.8)));
      const tip = go(p, d, long);
      const mid = go(go(p, d, long * 0.42), UP, long * 0.05);
      const c = shade(mix(tones[1], t > 0.62 ? tones[3] : tones[2], hash3(k, e + 5, seed, 648) * 0.7 + t * 0.2), 0.9 + (e > 0 ? 0.12 : 0));
      const [a, b] = [go(mid, f, -w * 0.5), go(mid, f, w * 0.5)];
      K.face([p, a, tip, b], o, c, { tones: [0.72, 0.95, 1.16, 1] });
      if (both) K.face([p, b, tip, a], go([0, 0, 0], o, -1), shade(c, 0.66));
    }
  }
  K.stuff = old;
}
/** A creeper hanging from p: a thin stem, leaves in pairs down it, perhaps a flower at its end. */
function creeper(K, p, len, seed, flower = null) {
  const h = luck(seed, 649);
  const n = Math.max(3, Math.round(len / 0.42));
  const yaw = h(1) * TAU;
  const at = (t) => go(go(p, UP, -t * len), [Math.cos(yaw), 0, Math.sin(yaw)], Math.sin(t * len * 1.7 + seed) * 0.1 * Math.min(1, t * 4));
  K.line(along(at, n), (t) => 0.034 - t * 0.014, (t) => mix(0x4c5c2a, FERN[1], t), { sides: 3, stuff: SKIN.LEAF, ends: false });
  for (let k = 1; k <= n * 2; k++) {
    const q = at(k / (n * 2));
    const a = yaw + k * 2.4;
    const l = 0.36 * (0.8 + h(k, 2) * 0.5) * (1 - (k / (n * 2)) * 0.3);
    K.leaf({ at: q, yaw: a, up: -0.1, down: -1.1, len: l, w: [l * 0.3, l * 0.62, l * 0.44], color: k % 3 ? FERN[1 + (k % 2)] : FERN[3], point: true, soft: 0.4 });
  }
  if (flower == null) return;
  const e = at(1);
  for (let k = 0; k < 5; k++) K.leaf({ at: e, yaw: yaw + (k / 5) * TAU, up: 0.1, down: -0.7, len: 0.24, w: [0.07, 0.16], color: flower, point: true });
  K.orb(go(e, UP, -0.04), 0.045, 0xf8e08a, { rows: 3, sides: 5 });
}
/** Ferns that have taken root at (x, z): `n` fronds that spring up and bow over, `len` long. */
function fernTuft(K, [x, y, z], n, len, seed, o = {}) {
  const h = luck(seed, 650);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + h(k, 1) * 0.7;
    const l = len * (0.7 + h(k, 2) * 0.5);
    const d = [Math.cos(a), 0, Math.sin(a)];
    frond(K, along(bezier([x, y - 0.04, z], go([x, y + l * 0.72, z], d, l * 0.3), go([x, y + l * (0.12 + h(k, 3) * 0.3), z], d, l * 0.86)), 5), l * 0.27, seed + k, { n: 8, w: 0.075 * len, tones: h(k, 4) > 0.86 ? OLDER : FERN, ...o });
  }
}

/** A vertebra about the origin of K, its hollow along z, `s` in size: a waisted drum, a spine on its back, a wing to either side, a hook at each end. */
function vertebra(K, s, seed, { spine = 1.4, wing = 1.2, sides = 11, moss = 99, long = 1 } = {}) {
  const half = s * 0.92 * long;
  fossil(K, along((t) => [0, 0, (t * 2 - 1) * half], 6), (t) => s * [1.0, 1.06, 0.8, 0.7, 0.8, 1.06, 1.0][Math.round(t * 6)], UP, seed, { sides, moss, foot: 0.01, base: -99 });
  // The hollow of each end, ringed the way it grew.
  for (const e of [-1, 1]) K.turn([0, 0, e * half], [0, 0, e], [[s * 1.0, 0], [s * 0.86, 0.05 * s, BONE.hi], [s * 0.52, -0.01 * s, BONE.lo], [0, -0.03 * s, 0x857852]], { sides, stuff: SKIN.BONE });
  // The arch over the cord, the spine leaning back off it, the wings the ribs hung from.
  fossil(K, along(bezier([0, s * 0.6, 0], [0, s * (0.9 + spine * 0.5), -s * 0.1], [0, s * (0.9 + spine), -s * 0.62]), 5), (t, q) => s * (0.36 - t * 0.1) * (0.5 + 1.0 * Math.cos(q) ** 2) * (t > 0.9 ? 0.8 : 1), [0, 0, 1], seed + 1, { sides: 8, moss: moss - 0.6, capB: BONE.hi, foot: 0.01, base: -99 });
  for (const e of [-1, 1]) {
    fossil(K, along(bezier([e * s * 0.5, s * 0.35, 0], [e * s * (0.9 + wing * 0.4), s * 0.72, 0], [e * s * (0.8 + wing), s * (0.62 + wing * 0.25), s * 0.18]), 4), (t, q) => s * (0.34 - t * 0.12) * (0.75 + 0.5 * Math.sin(q) ** 2), UP, seed + 3 + e, { sides: 7, moss, capB: BONE.hi, foot: 0.01, base: -99 });
    fossil(K, along((t) => [e * s * 0.34, s * (0.8 + t * 0.26), s * (0.5 + t * 0.72)], 2), (t) => s * (0.22 - t * 0.09), UP, seed + 5 + e, { sides: 6, capB: BONE.hi, foot: 0.01, base: -99 });
  }
}

/**
 * A pair of fossil ribs and another behind it arching over the gorge: each climbs from the foot of a wall and curves in to a
 * great vertebra overhead, moss on their backs, creepers hanging from them, fern about their feet. x runs across the way.
 */
export function buildRibArch(seed) {
  const [K] = trio(seed);
  K.foot = 1;
  const runs = [];
  for (const z of [-0.8, 0.8]) for (const s of [-1, 1]) {
    const h = (i) => hash3(z > 0 ? 1 : 0, s + 1, seed, 651 + i);
    const run = bezier([s * 5.28, -0.15, z], [s * (5.55 + h(1) * 0.2), 9.6, z * 0.85], [s * 0.86, 8.86, z * 0.62]);
    const pts = along(run, 18);
    fossil(K, pts, ribbed((t) => (0.44 - t * 0.17) * (t > 0.94 ? 1.22 : 1) * (1 + Math.sin(t * 21 + seed + s) * 0.02)), [s, 0, 0], seed * 11 + s + z, { sides: 9, moss: 4.6 + h(2) * 1.6, foot: 1.2, cracks: 3, capB: BONE.mid });
    furred(K, run, (t) => 0.44 - t * 0.17, () => [s * 0.6, 1, 0], 11, seed * 13 + s + z * 3, { t0: 0.42, t1: 0.98 });
    runs.push(run);
  }
  K.in([0, 8.86, 0], 0, () => vertebra(K, 0.84, seed * 7, { spine: 0.62, wing: 1.25, moss: -1.2, long: 1.62 }));
  // What hangs from them.
  for (let k = 0; k < 11; k++) {
    const h = (i) => hash3(k, i, seed, 655);
    const run = runs[Math.floor(h(1) * 4)];
    const p = run(0.52 + h(2) * 0.42);
    creeper(K, go(p, UP, -0.2), 0.8 + h(3) * 2.3, seed * 20 + k, k % 3 ? null : PETAL[k % 2]);
  }
  for (let k = 0; k < 5; k++) {
    const p = runs[k % 4](0.6 + hash3(k, 7, seed, 655) * 0.3);
    beard(K, go(p, UP, -0.2), 0.7, seed * 9 + k, { n: 4, side: [0.8, 0, 0.6] });
  }
  for (let k = 0; k < 4; k++) fernTuft(K, go(runs[k](0.66 + hash3(k, 8, seed, 655) * 0.22), UP, 0.3), 4, 0.8, seed * 15 + k);
  for (const [s, z] of [[-1, 0.1], [1, -0.2]]) {
    fernTuft(K, [s * 4.72, 0.25, z], 5, 1.25, seed * 5 + s);
    cushion(K, [s * 5.0, 0.26, z + 0.9], 0.5, 0.16, seed + s);
  }
  return pieces(K);
}

/** A great beast's thigh bone from a to b: a shaft drawn in at its middle, a ball at one end, two knuckles at the other. */
function thigh(K, a, b, r, seed) {
  const d = unit(sub(b, a));
  const s = unit(cross(d, UP));
  fossil(K, along((t) => go(lerp3(a, b, t), UP, Math.sin(t * Math.PI) * r * 0.3), 7), (t) => r * (0.72 + 0.62 * Math.abs(t * 2 - 1) ** 3), UP, seed, { sides: 8, cracks: 2, foot: 0.5, capA: BONE.lo, capB: BONE.lo });
  for (const [c, q] of [[go(go(a, s, r * 0.55), UP, r * 0.35), 1.0], [go(b, s, r * 0.72), 0.95], [go(b, s, -r * 0.72), 1.02]]) blobby(K, c, r * q, null, { sides: 8, rows: 5, stuff: SKIN.BONE, paint: (i, j) => boneTone(0.35 + (j ?? 0) * 0.1 + hash3(i, j, seed, 656) * 0.2) });
}

/** An egg standing about c: `r` its half width, `h` its half height, speckled; `open` one that has hatched. */
function egg(K, c, r, h, seed, open = false) {
  const [sides, rows] = [11, 8];
  const torn = (i) => 0.12 + hash3(((i % sides) + sides) % sides, 1, seed, 657) * 0.42;
  const skin = (off) => (i, j) => {
    const q = (i / sides) * TAU;
    const v = -Math.cos((clamp(j, 0, rows) / rows) * Math.PI);
    const e = open ? Math.min(v, torn(i)) : v;
    const w = r * Math.sqrt(Math.max(0, 1 - e * e)) * (1 - e * 0.16) + off;
    return [c[0] + Math.cos(q) * w, c[1] + e * h, c[2] + Math.sin(q) * w];
  };
  const last = open ? 5 : rows;
  shell(K, sides, last, skin(0), null, { wrap: true, smooth: 0.9, stuff: SKIN.BONE, paint: (i, j) => shade(mix(EGG.lo, EGG.hi, clamp(j / rows + 0.08, 0, 1)), 0.97 + hash3(i, j, seed, 658) * 0.06) });
  if (open) shell(K, sides, last, skin(-0.025), null, { wrap: true, smooth: 0.9, side: -1, stuff: SKIN.BONE, paint: (i, j) => mix(0xc89438, EGG.in, j / last) });
  // Speckles, thickest round its shoulder.
  const spot = skin(0.008);
  K.next();
  for (let k = 0; k < (open ? 9 : 19); k++) {
    const t = (i) => hash3(k, i, seed, 659);
    const [i, j] = [t(1) * sides, open ? 1.4 + t(2) * 2.2 : 2 + (t(2) + t(3)) * 2.6];
    const s = 0.16 + t(4) * 0.26;
    const p = spot(i, j);
    K.face([0, 1, 2, 3, 4].map((n) => spot(i + Math.cos(n * 1.257 + k) * s, j + Math.sin(n * 1.257 + k) * s * 0.9)), sub(p, c), t(5) > 0.55 ? EGG.dark : EGG.speck, { stuff: SKIN.BONE });
  }
}
/** A raptor's nest: a ring of mud with sticks trodden into it, fern laid round the rim, down in its hollow, a clutch of speckled eggs. */
export function buildNest(seed) {
  const [K] = trio(seed);
  const h = luck(seed, 660);
  const nu = 24;
  const rim = (i) => 1.9 + Math.sin((i / nu) * TAU * 5 + seed) * 0.13 + (h(((i % nu) + nu) % nu, 1) - 0.5) * 0.14;
  const prof = [[0.6, -0.06], [0.44, 0.2], [0.22, 0.6], [0, 0.78], [-0.22, 0.66], [-0.46, 0.36], [-0.8, 0.25], [-1.9, 0.22]];
  K.of(SKIN.EARTH);
  shell(K, nu, prof.length - 1, (i, j) => {
    const n = ((i % nu) + nu) % nu;
    const [o, y] = prof[j];
    return polar((n / nu) * TAU, Math.max(0, rim(n) + o + (j < 6 ? (h(n, j + 4) - 0.5) * 0.1 : 0)), y * (j && j < 6 ? 0.86 + h(n, j + 20) * 0.28 : 1));
  }, null, { wrap: true, smooth: 0.55, paint: (i, j) => (j > 5 ? mix(DOWN[2], DOWN[0], h(i, j + 40)) : mix(MUD[0], MUD[2], clamp([0.1, 0.35, 0.7, 0.95, 0.6, 0.25][j] + (h(i, j + 40) - 0.5) * 0.4, 0, 1))) });
  // Sticks, each laid along the ring and pressed in, their ends standing out of it.
  for (let k = 0; k < 60; k++) {
    const a = (k / 60) * TAU + h(k, 2) * 0.2;
    const lay = h(k, 3);
    const o = [0.46, 0.25, 0.02, -0.22][k % 4];
    const y = [0.24, 0.56, 0.8, 0.7][k % 4] + (lay - 0.5) * 0.1;
    const c = polar(a, rim((a / TAU) * nu) + o, y);
    const t = a + Math.PI / 2 + (lay - 0.5) * 1.5;
    const l = 0.34 + h(k, 4) * 0.42;
    const d = [Math.cos(t), (h(k, 5) - 0.5) * 0.5, Math.sin(t)];
    const r = 0.03 + h(k, 6) * 0.032;
    K.line([go(c, d, -l), go(go(c, d, 0.05), UP, 0.05), go(c, d, l)], (u) => r * (1 - u * 0.45), STICK[k % 4], { sides: 4, stuff: SKIN.ROUGH });
    if (k % 5 === 0) K.line([go(c, d, l * 0.3), go(go(c, d, l * 0.6), UP, 0.2)], r * 0.6, STICK[k % 4], { sides: 3, stuff: SKIN.ROUGH });
  }
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + seed;
    const [p0, p2] = [polar(a, 1.72, 0.8), polar(a + 0.34, 2.56, 0.16 + h(k, 7) * 0.12)];
    frond(K, along(bezier(p0, go(lerp3(p0, p2, 0.5), UP, 0.42), p2), 5), 0.46, seed * 9 + k, { n: 10, w: 0.14, tones: k % 4 === 3 ? DEAD : k % 3 ? FERN : OLDER, hang: 0.15 });
  }
  // Down: a drift of it in the hollow, a few long feathers.
  K.next();
  for (let k = 0; k < 30; k++) {
    const a = h(k, 8) * TAU;
    const p = polar(a, 0.25 + Math.sqrt(h(k, 9)) * 1.15, 0.25);
    const b = h(k, 10) * TAU;
    const feather = k % 10 === 0;
    const l = feather ? 0.5 : 0.17 + h(k, 11) * 0.1;
    K.leaf({ at: p, yaw: b, up: 0.7, down: -0.4, len: l, w: feather ? [0.05, 0.12, 0.09] : [0.07, 0.1], color: feather ? (k ? 0x3c6660 : 0x9a4a28) : DOWN[k % 3], point: true });
  }
  // The clutch.
  const eggs = 3 + (seed % 3);
  for (let k = 0; k < eggs; k++) {
    const a = (k / eggs) * TAU + seed * 0.7;
    const open = k === 0 && seed % 2 === 1;
    const r = 0.38 + h(k, 12) * 0.05;
    egg(K, polar(a, eggs > 3 ? 0.68 : 0.52, 0.22 + r * 1.3), r, r * 1.36, seed * 7 + k, open);
    // Bits of shell that lie about the one that has hatched.
    if (open) for (let q = 0; q < 7; q++) {
      const p = polar(a + (q - 3) * 0.32, 1.05 + h(q, 13) * 0.3, 0.29);
      const s = 0.07 + h(q, 14) * 0.08;
      K.face([0, 1, 2, 3].map((n) => go(go(p, [Math.cos(n * 1.6 + q), 0, Math.sin(n * 1.6 + q)], s * (0.7 + h(q, n + 15) * 0.6)), UP, n % 2 ? 0.05 : 0)), UP, q % 3 ? EGG.hi : EGG.in, { stuff: SKIN.BONE });
    }
  }
  return pieces(K);
}

/** Amber's own light: `v` from its dark foot and edges (0) to its heart (1). */
const honey = (v) => (v < 0.35 ? mix(C.amberLo, C.amber, v / 0.35) : v < 0.75 ? mix(C.amber, C.amberHi, (v - 0.35) / 0.4) : mix(C.amberHi, C.amberCore, (v - 0.75) / 0.25));
/**
 * A lump of it from `p` along `d`, `h` high and `r` thick: resin that welled up, set, and broke to flat faces, its crown broken
 * off slantwise. Its foot is dark, light gathers in its shoulders; every face has its own depth.
 */
function resin(G, p, d, h, r, seed, { sides = 7, rows = 5 } = {}) {
  const u = unit(d);
  const s = unit(cross(u, [0.3, 0.1, 1]));
  const w = cross(s, u);
  const q = luck(seed, 661);
  const wide = [0.74, 1.0 + q(1) * 0.12, 0.96 + q(2) * 0.14, 0.82 + q(3) * 0.14, 0.5 + q(4) * 0.16, 0.2];
  const high = [0, 0.2 + q(5) * 0.1, 0.46 + q(6) * 0.1, 0.72 + q(7) * 0.06, 0.92, 1];
  const slant = q(8) * TAU;
  const at = (i, j) => {
    const k = ((i % sides) + sides) % sides;
    const a = (k / sides) * TAU + (j % 2) * (TAU / sides) * 0.42 + (q(k, 9) - 0.5) * 0.34;
    const b = r * wide[j] * (0.86 + q(k, j + 10) * 0.28);
    return go(go(go(p, u, h * (high[j] - (j > 2 ? (Math.cos(a - slant) * 0.5 + 0.5) * 0.11 * (j - 2) : 0))), s, Math.cos(a) * b), w, Math.sin(a) * b);
  };
  const tone = (i, j, n) => {
    const lit = n[0] * 0.2 + n[1] * 0.5 + n[2] * 0.26;
    return clamp(0.02 + (j / rows) * 0.62 + lit * 0.3 + (hash3(((i % sides) + sides) % sides, j, seed, 663) - 0.5) * 0.5, 0, 1);
  };
  // Each face is cut in two where it would bend, and runs from its own dark edge to its light one.
  G.next();
  for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) {
    const P = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
    for (const [k, T] of [[0, [P[0], P[1], P[2]]], [1, [P[0], P[2], P[3]]]]) {
      const c = lerp3(lerp3(T[0], T[1], 0.5), T[2], 0.333);
      const y = sub(c, p).reduce((t, e, m) => t + e * u[m], 0);
      const o = unit(sub(c, go(p, u, y * 0.8 + h * 0.08)));
      const n = unit(cross(sub(T[1], T[0]), sub(T[2], T[0])));
      const f = n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0 ? go([0, 0, 0], n, -1) : n;
      G.face(T, f, honey(tone(i, j + k * 0.4, f)), { stuff: SKIN.BARE, tones: k ? [0.86, 1.06, 1] : [0.84, 0.92, 1.1] });
    }
  }
  G.face(Array.from({ length: sides }, (_, i) => at(i, rows)), u, honey(0.95), { stuff: SKIN.BARE });
  return at;
}
/** Amber broken out of the gorge's wall: honey-gold lumps on a foot of banded stone, resin run down it, and a long-legged fly caught in the biggest. */
export function buildAmber(seed) {
  const [K, G] = trio(seed);
  const h = luck(seed, 664);
  const foot = (q, y) => (1.36 - y * 0.62) * (0.86 + noise3(Math.cos(q) * 1.4, 0, Math.sin(q) * 1.4 + seed, 665) * 0.32);
  bedded(K, seed, {
    h: 0.74, R: foot,
    beds: [[0.2, 0.05, SAND[0]], [0.13, -0.07, SAND[2]], [0.24, 0.04, SAND[1]], [0.2, -0.03, SAND[0]]], nu: 12, top: SAND[2], tops: mix(SAND[1], MOSS[0], 0.5), rough: 0.1, lap: 0.05, crown: 0.12, smooth: 0.25,
  });
  const tall = [2.95, 3.2, 2.75][seed % 3];
  const lobes = 3 + (seed % 3);
  const big = resin(G, [0, 0.42, 0], [0.04, 1, 0.03], tall - 0.2, 0.82, seed * 5, { sides: 8 });
  for (let k = 1; k < lobes; k++) {
    const a = (k / lobes) * TAU + seed + (h(k, 1) - 0.5) * 0.5;
    const l = 1.15 + h(k, 2) * 0.95;
    resin(G, polar(a, 0.72, 0.34), [Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3], l, 0.5 + h(k, 3) * 0.16, seed * 5 + k);
  }
  // Runs of it over the lip of the stone, each with a drop at its end.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + h(k, 4) * 0.8;
    const to = 0.08 + h(k, 5) * 0.34;
    const on = (t, y, o = 0.04) => polar(a + (t % 2 ? 0.05 : -0.04), foot(a, y) + o, y);
    const w = 0.07 + h(k, 6) * 0.05;
    G.line([polar(a, foot(a, 0.7) - 0.5, 0.86), on(0, 0.72, -0.12), on(1, 0.62), on(2, (0.62 + to) / 2), on(3, to)], (t) => w * (t < 0.75 ? 1 - t * 0.35 : 1.25), (t) => honey(0.72 - t * 0.6), { sides: 6, stuff: SKIN.BARE });
  }
  // The fly, wings spread, set into the face of the biggest that looks out of the wall.
  const face = [big(1, 2), big(2, 2), big(2, 3), big(1, 3)];
  const mid = lerp3(lerp3(face[0], face[1], 0.5), lerp3(face[2], face[3], 0.5), 0.45);
  const out = unit(cross(sub(face[2], face[0]), sub(face[3], face[1])));
  const n = out[2] < 0 ? go([0, 0, 0], out, -1) : out;
  const side = unit(cross(UP, n));
  const high = cross(n, side);
  const on = (x, y, o = 0.05) => go(go(go(mid, side, x), high, y), n, o);
  const INK = 0x2a1606;
  K.line([on(0, -0.17), on(0, -0.06), on(0, 0.06), on(0, 0.11), on(0, 0.15), on(0, 0.21)], (t) => [0.02, 0.05, 0.05, 0.025, 0.048, 0.02][Math.round(t * 5)], INK, { sides: 5, stuff: SKIN.BARE });
  for (const s of [-1, 1]) {
    for (const [q, e] of [[0.09, 0.2], [0.02, 0.01], [-0.04, -0.2]]) K.line([on(s * 0.03, q), on(s * 0.17, q + e * 0.8 + 0.06, 0.07), on(s * 0.27, q + e * 1.4 - 0.06)], 0.01, INK, { sides: 3, stuff: SKIN.BARE, ends: false });
    K.face([on(s * 0.02, 0.07, 0.075), on(s * 0.16, 0.29, 0.075), on(s * 0.26, 0.2, 0.075), on(s * 0.15, 0.04, 0.075)], n, 0x9a5a18, { stuff: SKIN.BARE });
  }
  return pieces(K, G);
}

/** A cycad: a squat trunk armoured in the stubs of old leaves, a crown of long stiff fronds over a skirt of dead ones, an orange cone at its heart. */
export function buildCycad(seed) {
  const [K] = trio(seed);
  const h = luck(seed, 666);
  const tall = (16 + (seed % 3) * 6) * 0.13;
  const r = (t) => 0.62 + Math.sin(t * Math.PI) * 0.12 + Math.max(0, 0.2 - t) * 0.9;
  K.of(SKIN.ROUGH);
  K.turn([0, -0.05, 0], 'y', along((t) => [r(t) * 0.96, t * tall, t > 0.9 ? 0x5e4a2c : TRUNK[0]], 6), { sides: 10 });
  // A stub to each leaf it has ever dropped, in rings that lie between one another.
  const rows = Math.round(tall / 0.19);
  for (let j = 0; j < rows; j++) {
    K.next();
    for (let i = 0; i < 12; i++) {
      const a = ((i + (j % 2) / 2) / 12) * TAU;
      const t = (j + 0.5) / rows;
      const [o, s] = [[Math.cos(a), 0, Math.sin(a)], [-Math.sin(a), 0, Math.cos(a)]];
      const c = go([0, t * tall, 0], o, r(t) * 0.93);
      const end = go(go(c, o, 0.13 + h(i, j) * 0.05), UP, 0.07);
      const [w, u] = [0.185 + (r(t) - 0.62) * 0.2, 0.125];
      const P = [go(c, s, -w), go(c, UP, -u), go(c, s, w), go(c, UP, u)];
      const tone = shade(mix(TRUNK[1], TRUNK[2], h(i, j + 50)), 0.86 + t * 0.2);
      K.tri(P[0], P[1], end, go(go(o, s, -0.6), UP, -0.6), shade(tone, 0.72));
      K.tri(P[1], P[2], end, go(go(o, s, 0.6), UP, -0.6), shade(tone, 0.8));
      K.tri(P[2], P[3], end, go(go(o, s, 0.6), UP, 0.7), shade(tone, 1.14));
      K.tri(P[3], P[0], end, go(go(o, s, -0.6), UP, 0.7), tone);
    }
  }
  K.of();
  const n = 12 + (seed % 3) * 2;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + seed * 0.4;
    const up = [0.9, 0.45, 0.1][k % 3];
    const l = (30 + h(k, 60) * 8) * 0.13;
    const d = [Math.cos(a), 0, Math.sin(a)];
    const at = bezier(go([0, tall - 0.12, 0], d, 0.2), go([0, tall + (12 + up * 14) * 0.13, 0], d, l * 0.45), go([0, tall + (up * 16 - (1 - up) * 10) * 0.13, 0], d, l));
    frond(K, along(at, 8), 0.84, seed * 30 + k, { n: 22, w: 0.17, tones: k % 4 === 0 ? OLDER : FERN, hang: 0.12, sweep: 0.75, from: 0.14, rib: 0.1 });
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + seed;
    const d = [Math.cos(a), 0, Math.sin(a)];
    const l = Math.min(1.9, tall * 0.8);
    frond(K, along(bezier(go([0, tall - 0.1, 0], d, 0.5), go([0, tall + 0.1, 0], d, 1.25), go([0, tall - l, 0], d, 1.05)), 5), 0.36, seed * 40 + k, { n: 9, w: 0.1, tones: DEAD, hang: 0.4 });
  }
  // The cone, its scales in rows.
  const [cs, cr] = [10, 6];
  shell(K, cs, cr, (i, j) => polar(((i + (j % 2) * 0.5) / cs) * TAU, 0.03 + 0.38 * Math.sin((0.16 + (j / cr) * 0.84) * Math.PI) ** 0.8, tall - 0.1 + j * 0.2), (i, j) => mix(0xb45a1e, 0xf09a3c, 0.25 + ((i + j) % 2) * 0.45 + j * 0.04), { wrap: true, smooth: 0.1, stuff: SKIN.ROUGH });
  return pieces(K);
}

/** A stand of giant horsetails, taller than a hunter: jointed stems, a dark collar and a whorl of needles at every joint, a spore cone on top. */
export function buildHorsetails(seed) {
  const [K] = trio(seed);
  const n = 5 + (seed % 3);
  for (let k = 0; k < n; k++) {
    const h = (i, j = 0) => hash3(k, i + j * 7, seed, 667);
    // (Spread over the bed so that no two stand in one another.)
    const a = k * 2.4 + seed;
    const o = polar(a, 0.28 + Math.sqrt(k / n) * 1.0);
    const tall = 3.3 + ((k * 0.37 + h(3) * 0.35) % 1) * 3.9;
    const lean = [(h(4) - 0.5) * 0.14, (h(5) - 0.5) * 0.14];
    const at = (y) => [o[0] + lean[0] * y, y, o[2] + lean[1] * y];
    const joints = Math.round(tall / 0.72);
    const r = (y) => 0.1 * (1 - (y / tall) * 0.5);
    K.line(along((t) => at(-0.05 + t * tall), joints), (t) => r(t * tall), (t, i) => mix(0x3e8238, 0x74b04c, clamp(t * 0.8 + ((i ?? 0) % 2) * 0.12, 0, 1)), { sides: 6, stuff: SKIN.LEAF, ends: false });
    for (let j = 1; j <= joints; j++) {
      const y = (j / (joints + 0.35)) * tall;
      const p = at(y);
      const w = r(y);
      K.turn(p, 'y', [[w * 1.04, -0.05], [w * 1.3, 0.0, 0x2a3a1c], [w * 1.34, 0.07, 0xa89a58], [w, 0.1, 0x8a7c40]], { sides: 6, stuff: SKIN.LEAF });
      if (j === joints) continue;
      const reach = 0.3 + 0.62 * Math.sin((y / tall) * Math.PI) ** 0.8;
      const m = 9;
      K.next();
      const old = K.stuff;
      K.stuff = SKIN.LEAF;
      for (let q = 0; q < m; q++) {
        const b = ((q + (j % 2) / 2) / m) * TAU;
        const [d, s] = [[Math.cos(b), 0, Math.sin(b)], [-Math.sin(b), 0, Math.cos(b)]];
        const l = reach * (0.8 + hash3(q, j, seed + k, 668) * 0.4);
        const [A, B, E] = [go(go(p, d, w), UP, 0.05), go(go(p, d, w + l * 0.55), UP, l * 0.22), go(go(p, d, w + l), UP, l * 0.62)];
        const c = mix(0x3f8e3a, 0x86c850, hash3(q, j, seed, 669));
        for (const e of [1, -1]) {
          K.face([go(A, s, -0.03), go(A, s, 0.03), go(B, s, 0.034), go(B, s, -0.034)], [0, e, 0], shade(c, e > 0 ? 0.85 : 0.6));
          K.face([go(B, s, -0.034), go(B, s, 0.034), E], [0, e, 0], shade(c, e > 0 ? 1.15 : 0.75));
        }
      }
      K.stuff = old;
    }
    const top = at(tall - 0.05);
    K.turn(top, 'y', [[0.045, 0, 0x7a8a40], [0.12, 0.05, 0x8a6428], [0.14, 0.18, 0xc89a4a], [0.12, 0.33, 0x9a7030], [0.07, 0.46, 0xc89a4a], [0, 0.52, 0x8a6428]], { sides: 7, stuff: SKIN.ROUGH });
  }
  // New shoots about their feet, and the moss they stand in.
  for (let k = 0; k < 6; k++) {
    const p = polar(k * 1.1 + seed * 2, 0.7 + hash3(k, 9, seed, 667) * 0.8);
    const l = 0.3 + hash3(k, 10, seed, 667) * 0.5;
    K.line([p, go(p, UP, l)], (t) => 0.045 - t * 0.012, (t) => mix(0x7a6a3c, 0x9ac050, t), { sides: 5, stuff: SKIN.LEAF });
  }
  for (let k = 0; k < 3; k++) cushion(K, polar(k * 2.1 + seed, 0.7, 0), 0.62, 0.13, seed * 3 + k);
  return pieces(K);
}

/** Half widths, roof, floor and how square the horned skull is, from the back of its neck to the root of its beak. */
const SKULL = [
  [-3.0, 0.7, 1.9, -0.2], [-2.4, 1.3, 2.5, -0.4], [-1.7, 1.62, 2.62, -0.5], [-0.9, 1.6, 2.5, -0.5], [-0.2, 1.4, 2.2, -0.5], [0.5, 1.16, 1.86, -0.5],
  [1.2, 0.98, 1.66, -0.5], [1.9, 0.82, 1.55, -0.5], [2.5, 0.64, 1.42, -0.42], [3.1, 0.46, 1.32, -0.2], [3.7, 0.3, 1.02, -0.1], [4.15, 0.17, 0.5, -0.25], [4.4, 0.05, -0.1, -0.4],
];
/**
 * The skull of a three-horned giant, half sunk in the mud and facing +x: a broad scalloped frill with two windows in it, a long
 * horn over each empty eye and a short one on the nose, a hooked beak; moss on the frill, fern growing out through an eye.
 */
export function buildHornSkull(seed) {
  const [K] = trio(seed);
  K.footHigh = 1.2;
  const h = luck(seed, 670);
  const tone = (p, i, j, lift = 0) => {
    const grain = noise3(p[0] * 0.8, p[1] * 0.8, p[2] * 0.8, 671);
    let c = boneTone(clamp(0.45 + lift + (grain - 0.5) * 1.0 + (hash3(i, j, seed, 672) - 0.5) * 0.18, 0, 1));
    c = mix(c, BONE.stain, clamp(0.9 - p[1] - (grain - 0.5) * 0.8, 0, 1) * 0.8);
    return mix(c, MOSS[Math.floor(hash3(i, j, seed, 673) * 4)], clamp((p[1] - 2.7) * 0.5 + (noise3(p[0] * 0.7 + 9, p[1] * 0.7, p[2] * 0.7, 674) - 0.5) * 4 - 0.3, 0, 0.92));
  };
  // The skull, run forward to its beak; its roof ridged, its cheeks drawn in under the eye.
  const nu = 18;
  const nv = SKULL.length - 1;
  const body = (i, j) => {
    const [x, w, top, low] = SKULL[clamp(j, 0, nv)];
    const q = (i / nu) * TAU;
    const [c, s] = [Math.cos(q), Math.sin(q)];
    const mid = (top + low) / 2;
    const cheek = 1 - 0.2 * Math.max(0, -s) * (j > 3 && j < 9 ? 1 : 0.3);
    return [x, mid + Math.sign(s) * Math.abs(s) ** 0.8 * (top - mid) + (j > 1 && j < 9 ? 0.09 * Math.max(0, 1 - Math.abs(c) * 5) : 0), Math.sign(c) * Math.abs(c) ** 0.75 * w * cheek];
  };
  // (Cells under the ground are left out, and those an eye looks out of.)
  const eyeAt = [-0.55, 1.42];
  const hole = (i, j) => {
    const p = [0, 1].map((k) => (body(i, j)[k] + body(i + 1, j)[k] + body(i, j + 1)[k] + body(i + 1, j + 1)[k]) / 4);
    return Math.hypot((p[0] - eyeAt[0]) / 0.52, (p[1] - eyeAt[1]) / 0.5) < 1;
  };
  shell(K, nu, nv, body, (i, j) => (body(i, j)[1] < -0.3 && body(i + 1, j)[1] < -0.3 ? null : hole(i, j) ? null : 1), { wrap: true, smooth: 0.7, stuff: SKIN.BONE, paint: (i, j, p) => tone(p, i, j, j > 9 ? 0.12 : 0) });
  for (const s of [-1, 1]) {
    // The socket: a hollow in the dark, a heavy rim round it.
    K.next();
    const z = s * 1.42;
    const ring = (r, d, n = 10) => Array.from({ length: n }, (_, k) => [eyeAt[0] + Math.cos((k / n) * TAU) * 0.62 * r, eyeAt[1] + Math.sin((k / n) * TAU) * 0.58 * r, z - s * d - s * 0.12 * Math.sin((k / n) * TAU)]);
    const [A, B] = [ring(1.15, 0.05), ring(0.55, 0.75)];
    for (let k = 0; k < 10; k++) K.face([A[k], A[(k + 1) % 10], B[(k + 1) % 10], B[k]], sub(eyeAt.concat(z), lerp3(A[k], A[(k + 1) % 10], 0.5)), 0x3c3122, { stuff: SKIN.BONE, tones: [1.2, 1.2, 0.5, 0.5] });
    K.face(B, [0, 0, s], 0x120d08, { stuff: SKIN.BARE });
    const R = ring(1.12, 0.03, 12);
    limb(K, [...R, R[0]], (t) => 0.15 + 0.06 * Math.sin(t * TAU), null, { sides: 6, up: [0, 0, s], stuff: SKIN.BONE, paint: (t, q, k, j) => tone(R[k % 12], k, j, 0.2) });
    // The nostril, a long slit ahead of it; the cheek horn; a row of seams along the jaw.
    K.face(Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * TAU; return [2.2 + Math.cos(a) * 0.36, 0.86 + Math.sin(a) * 0.2 + Math.cos(a) * 0.06, s * (0.79 - Math.cos(a) * 0.12)]; }), [0.2, 0.1, s], 0x1c140c, { stuff: SKIN.BARE });
    fossil(K, along(bezier([-1.0, 0.5, s * 1.45], [-1.1, 0.1, s * 1.9], [-1.5, -0.1, s * 2.15]), 4), (t) => 0.32 * (1 - t) ** 0.7 + 0.03, UP, seed + 20 + s, { sides: 7, foot: 0.8 });
    // The brow horn; one of them may have been broken long ago.
    const snapped = seed % 2 === 0 && s > 0 ? 0.52 : 1;
    const run = bezier([-0.75, 1.95, s * 1.15], [0.7, 4.0, s * 1.65], [3.15, 5.2, s * 1.95]);
    fossil(K, along((t) => run(t * snapped), Math.round(14 * snapped)), (t) => (0.52 * (1 - t * snapped) ** 0.75 + 0.035) * (t < 0.08 ? 1.18 : 1), UP, seed + 30 + s, { sides: 9, moss: 4.2, foot: 0.01, base: -9, cracks: 2, capB: snapped < 1 ? BONE.crack : null });
  }
  fossil(K, along(bezier([2.05, 1.4, 0], [2.55, 2.25, 0], [3.4, 2.62, 0]), 7), (t) => 0.38 * (1 - t) ** 0.75 + 0.03, UP, seed + 40, { sides: 8, foot: 0.01, base: -9 });
  // The frill: a dished shield, front and back, over the neck.
  const [fu, fv] = [26, 7];
  const lobes = 13;
  const [a0, a1] = [-0.12 * Math.PI, 1.12 * Math.PI];
  const bite = seed % 2 ? 9.5 : 17.5;
  const frill = (off) => (i, j) => {
    const t = i / fu;
    const a = a0 + (a1 - a0) * t;
    const r = (0.14 + 0.86 * (j / fv)) * (1 + (j === fv ? 0.035 * Math.cos(t * lobes * TAU) - Math.max(0, 1 - Math.abs(i - bite) / 1.6) * 0.17 : 0));
    const y = 0.45 + Math.sin(a) * 5.1 * r;
    return [-3.15 - r * r * 1.35 + y * 0.22 - off * (1 - 0.35 * r), y, Math.cos(a) * 4.05 * r];
  };
  const window = (i, j) => {
    const [, y, z] = frill(0)(i + 0.5, j + 0.5);
    return Math.hypot((Math.abs(z) - 1.95) / 0.8, (y - 2.75) / 1.2) < 1;
  };
  for (const [off, side] of [[0, -1], [0.34, 1]]) shell(K, fu, fv, frill(off), (i, j) => (window(i, j) || frill(off)(i + 0.5, j + 1)[1] < -0.35 ? null : 1), { side, smooth: 0.6, stuff: SKIN.BONE, paint: (i, j, p) => tone(p, i, j, j === fv ? 0.25 : j === fv - 1 ? -0.12 : 0) });
  const [F, Bk] = [frill(0), frill(0.34)];
  K.next();
  for (let i = 0; i < fu; i++) if (F(i, fv)[1] > -0.35) K.face([F(i, fv), F(i + 1, fv), Bk(i + 1, fv), Bk(i, fv)], sub(F(i + 0.5, fv), [-3.6, 0.45, 0]), tone(F(i, fv), i, 3, 0.2), { stuff: SKIN.BONE });
  for (const s of [-1, 1]) {
    const P = Array.from({ length: 15 }, (_, k) => {
      const [z, y] = [s * (1.95 + Math.cos((k / 14) * TAU) * 0.92), 2.75 + Math.sin((k / 14) * TAU) * 1.32];
      const r = Math.hypot(z / 4.05, (y - 0.45) / 5.1);
      return [-3.15 - r * r * 1.35 + y * 0.22 - 0.15, y, z];
    });
    limb(K, P, (t, q) => 0.2 * (1 + 0.35 * Math.abs(Math.cos(q))), null, { sides: 6, up: [1, 0, 0], stuff: SKIN.BONE, paint: (t, q, k, j) => tone(P[k], k, j, 0.12) });
  }
  // The knobs along its rim.
  for (let k = 0; k < lobes; k++) {
    const i = ((k + 0.5) / lobes) * fu;
    if (Math.abs(i - bite) < 1.8) continue;
    const p = lerp3(F(i, fv), Bk(i, fv), 0.5);
    if (p[1] < 0.2) continue;
    const d = unit([0, p[1] - 0.45, p[2] * 1.3]);
    fossil(K, along((t) => go(p, d, -0.16 + t * 0.5), 3), (t) => 0.34 * (1 - t) ** 0.6 + 0.03, [1, 0, 0], seed * 3 + k, { sides: 6, moss: 3.2, foot: 0.01, base: -9 });
  }
  // What has grown on it: moss in the lap of the frill, fern out through an eye and about its foot.
  for (let k = 0; k < 5; k++) beard(K, go(F(4 + k * 4.5 + h(k, 2) * 2, fv), [1, 0, 0], 0.08), 0.6 + h(k, 3) * 0.5, seed * 7 + k, { side: [0, 0, 1], out: [1, 0, 0] });
  for (let k = 0; k < 5; k++) {
    const a = k * 1.3 + seed;
    const p = [eyeAt[0], eyeAt[1] - 0.1, 1.2];
    frond(K, along(bezier(p, [p[0] + Math.cos(a) * 0.7, 3.0, 2.0], [p[0] + Math.cos(a) * 1.7, 1.7 + (k % 3) * 0.35, 3.0 + Math.sin(a) * 0.7]), 6), 0.52, seed * 8 + k, { n: 10, w: 0.17 });
  }
  fernTuft(K, [1.0, 0, -1.5], 5, 1.0, seed * 13);
  for (let k = 0; k < 22; k++) {
    const [i, j] = [2 + h(k, 4) * (fu - 4), 3 + h(k, 5) * 3.6];
    const p = F(i, j);
    if (window(i - 0.5, j - 0.5) || p[1] < 2.6 - h(k, 6) * 1.6) continue;
    pad(K, p, [0.94, 0.3, 0], 0.34 + h(k, 7) * 0.34, 0.16, seed * 31 + k);
  }
  cushion(K, [-1.9, 2.5, 0.2], 0.85, 0.2, seed);
  cushion(K, [-2.6, 0.05, 2.1], 0.9, 0.26, seed + 3);
  return pieces(K);
}

/** Where a raptor's skull is, back to front: [x, half width, roof, floor]. */
const RAPTOR = [[-0.62, 0.2, 0.34, 0.02], [-0.4, 0.33, 0.52, -0.02], [-0.12, 0.33, 0.55, 0.0], [0.15, 0.25, 0.44, 0.02], [0.5, 0.17, 0.36, 0.04], [0.85, 0.13, 0.31, 0.05], [1.1, 0.07, 0.2, 0.07]];
/** A drift of old bones: the ribs of something still standing in a row, its thigh across the front, its backbone come apart, a raptor's skull. */
export function buildBonePile(seed) {
  const [K] = trio(seed);
  const h = luck(seed, 675);
  for (let k = 0; k < 5; k++) {
    const x = -2.1 + k * 0.92 + h(k, 1) * 0.36;
    const lean = (h(k, 2) - 0.5) * 1.0;
    const cut = h(k, 3) > 0.78 ? 0.56 : 1;
    const run = bezier([x, -0.1, -1.15], [x + lean, 2.35 + h(k, 4) * 0.9, 0.05], [x + lean * 0.3, 0.1, 1.35]);
    fossil(K, along((t) => run(t * cut), Math.round(12 * cut)), ribbed((t) => 0.17 - Math.abs(t * cut - 0.35) * 0.12, 0.4), [0, 0, -1], seed * 6 + k, { sides: 7, moss: 1.5, foot: 0.7, cracks: 1, capB: cut < 1 ? BONE.crack : BONE.hi });
  }
  thigh(K, [-2.2, 0.26, -1.45], [1.85, 0.34, -0.85], 0.25, seed * 5);
  for (let k = 0; k < 4; k++) K.in([-1.7 + k * 1.02, 0.24 + (k === 2 ? 0.05 : 0), 0.62 + (k % 2) * 0.42], { yaw: 0.6 + h(k, 5) * 2.4, pitch: (h(k, 6) - 0.5) * 0.5, roll: k === 1 ? 1.4 : (h(k, 7) - 0.5) * 0.7 }, () => vertebra(K, 0.27, seed * 4 + k, { spine: 0.9, wing: 1, sides: 7 }));
  K.in([1.25, 0, 0.98], 0.18, () => {
    const at = (i, j) => {
      const [x, w, top, low] = RAPTOR[clamp(j, 0, 6)];
      const q = (i / 10) * TAU;
      return [x, (top + low) / 2 + Math.sin(q) * (top - low) * 0.5, Math.cos(q) * w];
    };
    shell(K, 10, 6, at, null, { wrap: true, stuff: SKIN.BONE, paint: (i, j, p) => boneTone(clamp(0.3 + p[1] * 0.9 + (hash3(i, j, seed, 676) - 0.5) * 0.25, 0, 1)) });
    for (const s of [-1, 1]) {
      for (const [x, y, z, a, b] of [[-0.18, 0.34, 0.335, 0.13, 0.12], [0.36, 0.26, 0.215, 0.13, 0.07]]) K.face(Array.from({ length: 8 }, (_, k) => [x + Math.cos((k / 8) * TAU) * a, y + Math.sin((k / 8) * TAU) * b, s * (z - (Math.cos((k / 8) * TAU) * a + a) * 0.18)]), [0.2, 0.1, s], 0x1c150d, { stuff: SKIN.BARE });
      for (let k = 0; k < 7; k++) K.tri([0.28 + k * 0.11, 0.09, s * (0.2 - k * 0.014)], [0.36 + k * 0.11, 0.09, s * (0.19 - k * 0.014)], [0.3 + k * 0.11, -0.03, s * (0.19 - k * 0.014)], [0, 0, s], BONE.hi);
    }
  });
  for (let k = 0; k < 7; k++) K.chunk([-2.2 + h(k, 8) * 4.3, 0.06, -0.6 + h(k, 9) * 1.9], [0.12 + h(k, 10) * 0.12, 0.08, 0.1], boneTone(0.3 + h(k, 11) * 0.5), { stuff: SKIN.BONE, n: 6, seed: seed + k, turn: k });
  fernTuft(K, [-0.4, 0, 0.35], 5, 0.8, seed * 3);
  cushion(K, [0.4, 0, -0.35], 0.6, 0.14, seed);
  return pieces(K);
}

/**
 * One of the great ribs that stand out of the basin's floor: thick as a tree at its root, curving up and in toward the middle
 * (+x), weed on its foot, moss on its back, creepers off its end; the broken stub of the next one beside it.
 */
export function buildGreatRib(seed) {
  const [K, G] = trio(seed);
  K.footHigh = 2.4;
  const run = bezier([0, -0.3, 0], [-1.8, 12.9, 0], [8.6, 16.1, seed % 2 ? 0.6 : -0.6]);
  const pts = along(run, 26);
  const r = (t) => (1.72 - t * 1.34) * (t > 0.95 ? Math.sqrt(1 - ((t - 0.95) / 0.055) ** 2 * 0.85) : 1);
  // (Broader than it is thick; its surface runs in long low ridges.)
  const wide = (t, q) => ribbed(r, 0.28)(t, q) * (1 + 0.035 * Math.sin(q * 5 + t * 6 + seed) + Math.max(0, 0.08 - t) * 1.6);
  fossil(K, pts, wide, [-1, 0, 0], seed * 17, { sides: 14, moss: 5.5, foot: 3.2, wet: 1.5, cracks: 7, capB: BONE.mid });
  const stub = along(bezier([1.55, -0.3, 1.9], [0.75, 2.8, 2.15], [1.75, 4.35, 1.9]), 8);
  fossil(K, stub, ribbed((t) => 0.78 - t * 0.24), [-1, 0, 0], seed * 19, { sides: 9, moss: 3.2, foot: 2, wet: 1.2, cracks: 2 });
  // Where it broke: a jagged collar round what was marrow.
  const [e, d] = [stub[8], unit(sub(stub[8], stub[7]))];
  const [u, v] = [unit(cross(d, [0, 0, 1])), [0, 0, 1]];
  K.next();
  const rim = Array.from({ length: 9 }, (_, k) => go(go(go(e, u, Math.cos((k / 9) * TAU) * 0.56), v, Math.sin((k / 9) * TAU) * 0.78), d, 0.05 + hash3(k, 1, seed, 677) * 0.42));
  const well = Array.from({ length: 9 }, (_, k) => go(go(go(e, u, Math.cos((k / 9) * TAU) * 0.3), v, Math.sin((k / 9) * TAU) * 0.44), d, -0.12));
  const lip = Array.from({ length: 9 }, (_, k) => go(go(e, u, Math.cos((k / 9) * TAU) * 0.55), v, Math.sin((k / 9) * TAU) * 0.79));
  for (let k = 0; k < 9; k++) {
    const n = (k + 1) % 9;
    const out = sub(lerp3(lip[k], lip[n], 0.5), e);
    K.face([lip[k], lip[n], rim[n], rim[k]], out, boneTone(0.62), { stuff: SKIN.BONE });
    K.face([rim[k], rim[n], well[n], well[k]], go(go([0, 0, 0], out, -1), d, 0.4), BONE.lo, { stuff: SKIN.BONE, tones: [1.1, 1.1, 0.5, 0.5] });
  }
  K.face(well, d, 0x3a2f20, { stuff: SKIN.ROUGH });
  furred(K, run, (t) => r(t) * 1.05, (t) => [-1, 0.2 + t, 0], 34, seed * 23, { t0: 0.36, t1: 0.97, size: 1.7 });
  // Weed combed round its foot, what hangs from its end.
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + seed;
    const out = [Math.cos(a), 0, Math.sin(a)];
    weed(K, go([-0.1, 0.95 + hash3(k, 2, seed, 677) * 0.7, 0], out, 1.94 + Math.abs(out[2]) * 0.42), { n: 5, len: 1.1, w: 0.2, wide: 0.9, side: [-out[2], 0, out[0]], out, seed: seed * 6 + k });
  }
  for (let k = 0; k < 7; k++) {
    const t = 0.58 + k * 0.058;
    const p = run(t);
    creeper(K, go(p, UP, -r(t) * 0.9), 1.6 + hash3(k, 3, seed, 677) * 2.8, seed * 30 + k, k % 3 === 1 ? PETAL[k % 2] : null);
  }
  for (let k = 0; k < 6; k++) beard(K, go(run(0.5 + k * 0.08), [0, -1, (k % 2) - 0.5], r(0.5 + k * 0.08) * 0.8), 1.1, seed * 12 + k, { n: 5, w: 0.1, wide: 0.6, side: [0.9, 0.3, 0] });
  // Orchids of the kind that glow a little, high on its back.
  for (let k = 0; k < 4; k++) {
    const t = 0.42 + k * 0.13;
    const p = go(run(t), unit(cross(sub(run(t + 0.02), run(t - 0.02)), [0, 0, -1])), r(t) * 0.98);
    fernTuft(K, p, 5, 1.3, seed * 21 + k);
    for (let q = 0; q < 3; q++) G.orb(go(p, [Math.cos(q * 2.1 + k) * 0.5, 0.42 + q * 0.12, Math.sin(q * 2.1 + k) * 0.5], 0.7), 0.055, 0xffe9a0, { rows: 3, sides: 5 });
  }
  return pieces(K, G);
}
