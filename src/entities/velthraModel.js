import * as THREE from 'three';
import { hash3, jitter, mix } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { Rig, makeKind, instantiate } from './beastKit.js';
import { VEL as C } from '../data/velthra.js';

/**
 * Velthra, the Briar Queen, and the Thornlings that guard her hollow. Both are sculpted with the beast kit: one
 * voxel body cut at its joints. +z is forward, +y is up, x > 0 is the creature's left. Design unit = one voxel of
 * S; the game scales the whole model up (VELTHRA_SCALE, THORNLING_SCALE).
 *
 * Velthra is a mantis queen grown out of an ancient elm and its bramble: a long abdomen of lapped bark plates
 * wound with thorn vines and trailing roots, a tall prothorax rising to a narrow, triangular head with great
 * amber compound eyes, and two raptorial forelimbs of polished blackthorn whose scythes are serrated in rose red.
 * Translucent leaf-wings veined in gold lie folded over her back, and a crown of huge crimson blooms, their hearts
 * welling with glowing sap, rises from her head. Sap glows in the seams between her plates.
 */
const S = 0.05;
/** How much bigger than their models they are drawn. */
export const VELTHRA_SCALE = 2;
export const THORNLING_SCALE = 1.3;

const h = (x, y, z, s = 0) => hash3(Math.floor(x), Math.floor(y), Math.floor(z), s);
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
const frac = (v) => v - Math.floor(v);

const BARKS = [C.bark, C.barkMid, C.bark, C.barkLo, C.barkMid, C.barkHi, C.bark, C.barkMid];
const THORNS = [C.thorn, C.thorn, C.thornLo, C.thornHi, C.thorn];
const LEAVES = [C.leaf, C.leafHi, C.leaf, C.leafLo, C.moss];
/** A seam between plates: painted flat first, then some of it is lit as welling sap by sap(). */
const SEAM = 0x1e140c;

/** Elm bark plates: a mosaic of grey-brown tiles with dark fissures between them and a silver sheen on top. */
function bark(x, y, z, hi = 0, tile = 2.4) {
  const tx = x / tile;
  const ty = y / (tile * 1.6);
  const tz = z / tile;
  if (frac(tx + Math.sin(ty * 1.7) * 0.3) < 0.1) return jitter(C.barkLo, 0.06, h(x, y, z, 14));
  let c = pick(BARKS, h(tx, ty, tz, 11));
  if (h(tx, ty, tz, 12) > 0.93) c = C.barkSilver;
  if (hi > 0) c = mix(c, C.barkSilver, hi * 0.35);
  return jitter(c, 0.06, h(x, y, z, 13));
}
/** Moss on the upper side of the plates. */
const moss = (x, y, z) => jitter(pick([C.moss, C.mossHi, C.moss, C.mossLo], h(x / 1.5, y / 1.5, z / 1.5, 31)), 0.07, h(x, y, z, 32));
/** Polished blackthorn, catching the light in streaks. */
const thorn = (x, y, z) => jitter(pick(THORNS, h(x / 2, y / 2, z / 2, 41)), 0.06, h(x, y, z, 42));
const leaf = (x, y, z) => jitter(pick(LEAVES, h(x / 2, y / 2, z / 2, 51)), 0.06, h(x, y, z, 52));
/** A thorn: blackthorn at the root, rose red toward the point. */
const spine = (x, y, z, t) => (t > 0.62 ? (t > 0.85 ? C.roseHi : C.rose) : t > 0.4 ? C.roseLo : thorn(x, y, z));
/** A compound eye: amber facets, lit from inside. */
const facet = (x, y, z) => jitter(pick([C.eye, C.eye, C.eyeLo, C.eyeHi], h(x, y, z, 61)), 0.1, h(x, y, z, 62));

/** A chain of tapered capsules through `pts` with radii `rs`; fn sees t as 0..1 along the whole chain. */
function chain(R, pts, rs, fn, squash) {
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) R.cap(pts[i], pts[i + 1], rs[i], rs[i + 1], (x, y, z, t, u) => fn(x, y, z, (i + t) / n, u), squash);
}

/** A briar vine wound round the line a→b at radius r(t), `turns` times, with rose-tipped thorns. */
function briar(R, a, b, r, turns, phase = 0, seed = 1) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 2.5);
  // Any vector not along the line, for the two axes round it.
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const L = Math.hypot(...d) || 1;
  const f = d.map((v) => v / L);
  const up = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = [up[1] * f[2] - up[2] * f[1], up[2] * f[0] - up[0] * f[2], up[0] * f[1] - up[1] * f[0]];
  const ul = Math.hypot(...u);
  const e1 = u.map((v) => v / ul);
  const e2 = [f[1] * e1[2] - f[2] * e1[1], f[2] * e1[0] - f[0] * e1[2], f[0] * e1[1] - f[1] * e1[0]];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const ang = phase + t * turns * Math.PI * 2;
    const rr = typeof r === 'function' ? r(t) : r;
    const p = [0, 1, 2].map((k) => a[k] + d[k] * t + (e1[k] * Math.cos(ang) + e2[k] * Math.sin(ang)) * rr);
    R.ell(p, 0.85, thorn);
    if (h(i, seed, 3, 77) > 0.82) {
      const o = [0, 1, 2].map((k) => (e1[k] * Math.cos(ang) + e2[k] * Math.sin(ang)) * 2.2);
      R.cap(p, [p[0] + o[0], p[1] + o[1] + 0.4, p[2] + o[2]], 0.65, 0.2, spine);
    }
  }
}

/** Lights some of the seam voxels as welling amber sap, and paints the rest as dark fissure. */
function sap(R, keep = 0.6) {
  R.paint((x, y, z, col, owner, gx, gy, gz) => {
    if (col !== SEAM) return null;
    const r = h(gx / 3, gy / 3, gz / 3, 71);
    if (r > keep && R.exposed(gx, gy, gz)) {
      R.tintG(gx, gy, gz, pick([C.sap, C.sapHi, C.sap, C.sapLo], h(gx, gy, gz, 72)), true);
      return null;
    }
    return jitter(C.barkLo, 0.08, h(gx, gy, gz, 73));
  });
}

/**
 * A crimson bloom facing `n` (a unit vector): five broad petals pale at the lip round a heart of glowing sap,
 * with a cup of leaves behind.
 */
function bloom(R, c, r, n, seed) {
  const up = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = [up[1] * n[2] - up[2] * n[1], up[2] * n[0] - up[0] * n[2], up[0] * n[1] - up[1] * n[0]];
  const ul = Math.hypot(...u);
  const e1 = u.map((v) => v / ul);
  const e2 = [n[1] * e1[2] - n[2] * e1[1], n[2] * e1[0] - n[0] * e1[2], n[0] * e1[1] - n[1] * e1[0]];
  const m = Math.ceil(r) + 1;
  for (let z = -m; z <= m; z++)
    for (let y = -m; y <= m; y++)
      for (let x = -m; x <= m; x++) {
        const p = [x + 0.5, y + 0.5, z + 0.5];
        const along = p[0] * n[0] + p[1] * n[1] + p[2] * n[2];
        const a = p[0] * e1[0] + p[1] * e1[1] + p[2] * e1[2];
        const b = p[0] * e2[0] + p[1] * e2[1] + p[2] * e2[2];
        const d = Math.hypot(a, b);
        if (d > r) continue;
        // The petals cup forward toward their lips.
        const cup = (d / r) ** 2 * r * 0.45 - r * 0.15;
        if (Math.abs(along - cup) > 0.9 + (d < r * 0.35 ? 0.8 : 0)) {
          if (along < cup - 0.9 && along > cup - 2.2 && d < r * 0.7) R.set(c[0] + p[0], c[1] + p[1], c[2] + p[2], leaf(x, y, z + seed));
          continue;
        }
        const ang = Math.atan2(b, a);
        const lobe = Math.cos(ang * 5 + seed) * 0.5 + 0.5;
        if (d > r * (0.7 + 0.3 * lobe)) continue;
        const heart = d < r * 0.3;
        const col = heart ? (d < r * 0.16 ? C.sapHi : C.sap) : d > r * (0.6 + 0.3 * lobe) ? C.petalLip : lobe < 0.25 && d > r * 0.45 ? C.petalLo : h(x, y, z, seed) > 0.6 ? C.petalHi : C.petal;
        R.set(c[0] + p[0], c[1] + p[1], c[2] + p[2], heart ? col : jitter(col, 0.05, h(x, y, z, seed + 1)), heart);
      }
}

// ---------------------------------------------------------------------------------------------- Velthra

const ARMS = [
  { id: 'AL', s: 1 },
  { id: 'AR', s: -1 },
];
const LEGS = [
  { id: 'ML', s: 1, root: [8, 31, 4], knee: [24, 46, 12], foot: [34, 0, 18], row: 0 },
  { id: 'MR', s: -1, root: [8, 31, 4], knee: [24, 46, 12], foot: [34, 0, 18], row: 0 },
  { id: 'HL', s: 1, root: [7, 30, -6], knee: [24, 44, -18], foot: [32, 0, -32], row: 1 },
  { id: 'HR', s: -1, root: [7, 30, -6], knee: [24, 44, -18], foot: [32, 0, -32], row: 1 },
];
const SX = (p, s) => [p[0] * s, p[1], p[2]];
/** The raptorial forelimb: coxa from the shoulder, the femur rising forward, the scythe folding down. */
const ARM = { shoulder: [6, 57, 13], elbow: [10, 50, 24], wrist: [12, 64, 35] };
const ABD = [[0, 33, -8], [0, 31, -25], [0, 25, -42], [0, 14, -57]];
const ABD_R = [9, 12.5, 10.5, 4];

/** Bark-plated abdomen segment: lapped bands with a sap seam between them, moss on top, a pale leafy belly. */
const abdomen = (x, y, z, t, u) => {
  const band = frac((z + 60) / 6.5);
  const belly = y < 26 - (z + 40) * 0.25 && u > 0.6;
  if (belly) return frac(z / 3) < 0.18 ? C.leafLo : leaf(x, y, z);
  if (u > 0.86 && band > 0.9) return SEAM;
  if (u > 0.86 && band < 0.18) return bark(x, y, z, 0.6);
  if (u > 0.8 && y > 34 && h(x / 2, y / 2, z / 2, 33) > 0.55) return moss(x, y, z);
  return bark(x, y, z, Math.max(0, (y - 32) / 12));
};

function sculptVelthra() {
  const R = new Rig(-46, -1, -74, 46, 110, 64, 1);

  // Mesothorax: the knot of bark the legs and the wings grow from.
  R.own('body');
  R.cap([0, 31, -8], [0, 39, 8], 8.5, 7, (x, y, z, t, u) => (u > 0.85 && frac(z / 5) > 0.88 ? SEAM : bark(x, y, z, 0.2)));
  for (const s of [1, -1]) {
    R.ell([s * 7, 31, 4], [4.2, 4.6, 4.2], (x, y, z) => bark(x, y, z, 0.3));
    R.ell([s * 6.5, 30, -6], [4.2, 4.6, 4.2], (x, y, z) => bark(x, y, z, 0.3));
  }
  briar(R, [0, 30, 8], [0, 34, -8], 8.4, 1.6, 0.4, 3);

  // The abdomen: three segments that sway, lapped in bark, wound with briar, trailing roots.
  for (let i = 0; i < 3; i++) {
    R.own(`t${i + 1}`);
    R.cap(ABD[i], ABD[i + 1], ABD_R[i], ABD_R[i + 1], abdomen);
    briar(R, ABD[i], ABD[i + 1], (t) => ABD_R[i] + (ABD_R[i + 1] - ABD_R[i]) * t + 0.3, 1.2, i * 2.1 + 1, 4 + i);
    // A ridge of thorns down the spine.
    for (let k = 1; k < 4; k++) {
      const t = k / 4;
      const p = [0, 1, 2].map((j) => ABD[i][j] + (ABD[i + 1][j] - ABD[i][j]) * t);
      const r = ABD_R[i] + (ABD_R[i + 1] - ABD_R[i]) * t;
      if (r < 5) continue;
      R.cap([0, p[1] + r - 1.5, p[2]], [0, p[1] + r + 3.5 + (i === 1 ? 1.5 : 0), p[2] - 3], 1.6, 0.3, spine);
    }
  }
  // Roots trailing from the tip of the abdomen and dragging on the ground behind her.
  const root = (x, y, z, t) => jitter(t > 0.7 ? C.rootHi : t > 0.35 ? C.root : C.barkMid, 0.08, h(x, y, z, 91));
  for (const [dx, dz, len] of [[0, 0, 1], [3, -2, 0.8], [-3, -2, 0.9], [5, 3, 0.7], [-5, 3, 0.75]]) {
    chain(R, [[dx * 0.4, 15, -55], [dx * 1.2, 7, -60 + dz * 0.4], [dx * 2, 1.5, -64 - 6 * len + dz], [dx * 2.6, 0.5, -64 - 12 * len + dz]], [2.6, 1.9, 1.2, 0.4], root);
  }

  // The wings: broad leaves of translucent green, veined in gold, lying folded over the abdomen.
  for (const s of [1, -1]) {
    R.own(s > 0 ? 'WL' : 'WR');
    const L = 52;
    for (let i = 0; i <= L; i++) {
      const t = i / L;
      const w = 12 * Math.sin(Math.PI * Math.min(1, t * 1.08)) ** 0.8 + 0.6;
      const z = -1 - t * L;
      const y = 45.5 - t * 13 + Math.sin(t * Math.PI) * 4;
      for (let k = 0; k <= w * 1.6; k++) {
        const v = k / (w * 1.6);
        const x = s * (1.5 + v * w * 1.05);
        const yy = y - v * v * 4.5;
        // Gold veins: the midrib, and side veins sweeping back from it.
        const mid = Math.abs(v - 0.32) < 0.06;
        const side = frac(t * 9 - v * 1.4) < 0.12 && v > 0.3;
        const edge = v > 0.94;
        const col = mid ? C.veinHi : side ? C.vein : edge ? C.wingLo : jitter(v > 0.6 ? C.wingHi : C.wing, 0.05, h(i, k, s, 95));
        R.set(x, yy, z, col, mid || (side && h(i, k, s, 96) > 0.55));
      }
    }
  }

  // The prothorax: a tall stalk of bark rising to the head, a shield of plates on top and a collar of thorns.
  R.own('chest');
  chain(R, [[0, 37, 6], [0, 50, 10], [0, 62, 14]], [6.5, 5, 4.8], (x, y, z, t, u) => (u > 0.85 && frac(y / 5) > 0.86 ? SEAM : bark(x, y, z, 0.2 + t * 0.2)));
  R.ell([0, 57, 12], [7.5, 6, 6.5], (x, y, z, t, u) => (u > 0.88 && y > 60 ? moss(x, y, z) : bark(x, y, z, 0.5)));
  briar(R, [0, 38, 6], [0, 61, 14], 5.6, 2.2, 1.2, 8);
  for (const s of [1, -1]) {
    R.cap([s * 5, 60, 10], [s * 10, 66, 6], 1.6, 0.3, spine);
    R.cap([s * 3, 61, 8], [s * 5, 69, 3], 1.4, 0.3, spine);
    R.cap([s * 6, 52, 8], [s * 11, 54, 3], 1.4, 0.3, spine);
  }
  R.cap([0, 61, 9], [0, 70, 3], 1.7, 0.3, spine);
  // Leaves and hanging flowers at the collar.
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    R.cap([Math.cos(a) * 5, 55, 11 + Math.sin(a) * 5], [Math.cos(a) * 9, 51, 11 + Math.sin(a) * 9], 1.6, 0.5, leaf, [1, 0.4, 1]);
  }

  // The raptorial forelimbs.
  for (const A of ARMS) {
    const { s } = A;
    const sh = SX(ARM.shoulder, s);
    const el = SX(ARM.elbow, s);
    const wr = SX(ARM.wrist, s);
    R.own(`${A.id}1`);
    R.cap(sh, el, 3.6, 3.2, (x, y, z, t) => (frac(t * 2.5) < 0.16 ? SEAM : bark(x, y, z, 0.3)));
    R.ell(sh, 4, (x, y, z) => bark(x, y, z, 0.4));
    R.own(`${A.id}2`);
    // Femur: polished blackthorn, two rows of spines along its inner edge.
    R.cap(el, wr, 3.2, 2.7, (x, y, z, t, u) => (u > 0.8 && t > 0.1 && t < 0.9 && frac(t * 5) < 0.14 ? C.thornHi : thorn(x, y, z)), [1, 1, 1]);
    R.ell(el, 3.4, (x, y, z) => bark(x, y, z, 0.2));
    for (let k = 1; k <= 5; k++) {
      const t = k / 6;
      const p = [0, 1, 2].map((j) => el[j] + (wr[j] - el[j]) * t);
      const len = 3 + (k % 2) * 1.6;
      R.cap([p[0], p[1] - 1.8, p[2] - 1.2], [p[0] - s * 0.6, p[1] - 2 - len, p[2] - 2.2], 1.1, 0.25, spine);
      R.cap([p[0] - s * 1.5, p[1] - 1.5, p[2] - 0.8], [p[0] - s * 2.6, p[1] - 1.6 - len * 0.7, p[2] - 1.6], 0.9, 0.25, spine);
    }
    R.own(`${A.id}3`);
    // The scythe: a flat, curved blade of blackthorn hanging from the wrist, hooked at the point,
    // its inner (rear) edge cut into rose-red serrations.
    const blade = [[wr[0], wr[1] + 1, wr[2]], [s * 12.5, 58, 39], [s * 12.5, 50, 41], [s * 12, 43, 38], [s * 11.5, 39.5, 32]];
    chain(R, blade, [3, 2.8, 2.5, 1.8, 0.4], (x, y, z, t, u) => (u > 0.7 && t > 0.3 ? C.thornHi : thorn(x, y, z)), [0.55, 1, 1]);
    for (let k = 0; k < 9; k++) {
      const t = 0.12 + k * 0.095;
      const seg = Math.min(3, Math.floor(t * 4));
      const f = t * 4 - seg;
      const p = [0, 1, 2].map((j) => blade[seg][j] + (blade[seg + 1][j] - blade[seg][j]) * f);
      // Toward the inner edge: back toward the femur.
      const back = seg < 2 ? [0, -0.2, -1] : [0, 0.6, -0.8];
      const r = [2.8, 2.5, 1.8, 0.8][seg] + 0.2;
      const base = [p[0], p[1] + back[1] * r * 0.8, p[2] + back[2] * r * 0.8];
      R.cap(base, [base[0], base[1] + back[1] * 2.4 + 0.6, base[2] + back[2] * 2.4], 0.9, 0.2, (x, y, z, tt) => (tt > 0.4 ? C.roseHi : C.rose), [0.6, 1, 1]);
    }
    // The tarsus: a small barbed claw behind the scythe.
    R.cap([wr[0], wr[1] - 1, wr[2] - 1], [s * 12.5, 56, 30], 1.2, 0.4, thorn);
    R.cap([s * 12.5, 56, 30], [s * 12, 53, 28.5], 0.8, 0.25, spine);
  }

  // The head: narrow and triangular, great amber eyes at its corners, mandibles of thorn, long antennae.
  R.own('head');
  R.ell([0, 68, 17], [8.5, 5.5, 5.5], (x, y, z) => bark(x, y, z, 0.5, 1.8));
  R.cap([0, 67, 19], [0, 59, 23], 5.5, 2.2, (x, y, z, t) => (t > 0.85 ? C.thornHi : bark(x, y, z, 0.3, 1.6)), [1, 1, 0.8]);
  for (const s of [1, -1]) {
    R.ell([s * 7.8, 69.5, 17.5], [3.6, 4.6, 4.2], facet);
    R.set(s * 9.5, 71, 19.5, C.eyeHi, true);
    R.set(s * 10.3, 70, 18.5, C.eyeHi, true);
    R.set(s * 9, 68, 20.5, C.eyeHi, true);
    R.set(s * 8.5, 72, 19, C.eyeHi, true);
    // Three small simple eyes in the brow.
    R.set(s * 1.6, 72.5, 21, C.eyeHi, true);
    // Mandibles.
    R.cap([s * 2.2, 60, 23], [s * 0.6, 57, 26.5], 1.2, 0.3, spine);
    R.cap([s * 3.2, 61, 22], [s * 3.8, 58, 24], 0.9, 0.3, thorn);
    // Antennae, sweeping up and back over the crown.
    chain(R, [[s * 2, 72.5, 20], [s * 6, 82, 24], [s * 12, 92, 18], [s * 17, 96, 8]], [0.8, 0.7, 0.55, 0.4], (x, y, z, t) => (t > 0.85 ? C.roseHi : t > 0.5 ? C.thornHi : C.thorn));
  }
  R.set(0, 73.5, 21.5, C.eyeHi, true);

  // The crown of blooms, its own part so it can open wide and turn blood red when she rages.
  R.own('crown');
  R.ell([0, 74, 15], [6.5, 2.5, 4.5], (x, y, z) => (h(x, y, z, 97) > 0.5 ? leaf(x, y, z) : C.leafLo));
  // A tiara of thorns under the flowers.
  for (let k = 0; k < 9; k++) {
    const a = -Math.PI * 0.9 + (k / 8) * Math.PI * 1.8;
    const x = Math.sin(a) * 6.5;
    const z = 15 - Math.cos(a) * 3.5;
    R.cap([x, 73, z], [x * 1.3, 79 + (k % 2) * 3, z - 2], 1, 0.25, spine);
  }
  const BLOOMS = [
    { c: [0, 82, 12], r: 6.2, n: [0, 0.75, 0.66] },
    { c: [8.5, 79, 11], r: 5, n: [0.6, 0.6, 0.5] },
    { c: [-8.5, 79, 11], r: 5, n: [-0.6, 0.6, 0.5] },
    { c: [5, 79, 4], r: 4.4, n: [0.4, 0.8, -0.45] },
    { c: [-5, 79, 4], r: 4.4, n: [-0.4, 0.8, -0.45] },
    { c: [12, 75, 15], r: 3.4, n: [0.9, 0.2, 0.4] },
    { c: [-12, 75, 15], r: 3.4, n: [-0.9, 0.2, 0.4] },
  ];
  BLOOMS.forEach((b, i) => {
    const l = Math.hypot(...b.n);
    // Its stalk.
    R.cap([b.c[0] * 0.5, 74, 14], b.c.map((v, k) => v - (b.n[k] / l) * 2), 1.1, 0.9, leaf);
    bloom(R, b.c, b.r, b.n.map((v) => v / l), i * 1.7);
  });

  // The walking legs: long jointed stalks of bark and thorn ending in hooked feet.
  for (const L of LEGS) {
    const r = SX(L.root, L.s);
    const kn = SX(L.knee, L.s);
    const ft = SX(L.foot, L.s);
    R.own(`${L.id}u`);
    R.cap(r, kn, 3, 2.3, (x, y, z, t) => (frac(t * 3) < 0.14 ? SEAM : bark(x, y, z, 0.3)));
    R.ell(kn, 2.8, thorn);
    R.cap(kn, [kn[0] + L.s * 1.5, kn[1] + 4, kn[2] - 1], 1, 0.3, spine);
    R.own(`${L.id}l`);
    R.cap(kn, [ft[0], 4, ft[2]], 2.2, 1.4, (x, y, z, t) => (frac(t * 4) < 0.12 ? C.thornHi : t > 0.5 ? thorn(x, y, z) : bark(x, y, z, 0.1)));
    R.cap([ft[0], 4, ft[2]], [ft[0] + L.s * 1, 0.5, ft[2] + 3], 1.4, 0.4, thorn);
    R.cap([ft[0], 3, ft[2]], [ft[0] + L.s * 2, 0.5, ft[2] - 1.5], 0.9, 0.3, thorn);
    // Leaves sprouting at the knee.
    R.cap(kn, [kn[0] + L.s * 3, kn[1] - 1, kn[2] + 2], 1.6, 0.4, leaf, [1, 0.45, 1]);
  }
  sap(R);
  return R;
}

const VELTHRA_SPEC = [
  { id: 'body', parent: null, pivot: [0, 34, 0] },
  { id: 't1', parent: 'body', pivot: ABD[0] },
  { id: 't2', parent: 't1', pivot: ABD[1] },
  { id: 't3', parent: 't2', pivot: ABD[2] },
  { id: 'WL', parent: 'body', pivot: [3, 45, -1] },
  { id: 'WR', parent: 'body', pivot: [-3, 45, -1] },
  { id: 'chest', parent: 'body', pivot: [0, 38, 6] },
  { id: 'head', parent: 'chest', pivot: [0, 63, 15] },
  { id: 'crown', parent: 'head', pivot: [0, 73, 15] },
  ...ARMS.flatMap((A) => [
    { id: `${A.id}1`, parent: 'chest', pivot: SX(ARM.shoulder, A.s) },
    { id: `${A.id}2`, parent: `${A.id}1`, pivot: SX(ARM.elbow, A.s) },
    { id: `${A.id}3`, parent: `${A.id}2`, pivot: SX(ARM.wrist, A.s) },
  ]),
  ...LEGS.flatMap((L) => [
    { id: `${L.id}u`, parent: 'body', pivot: SX(L.root, L.s) },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: SX(L.knee, L.s) },
  ]),
];

/** Gives a part's solid meshes their own material (the wings, the crown), so they can be tinted alone. */
function ownMat(group, mat) {
  group.children.forEach((c) => {
    if (c.isMesh && c.castShadow) c.material = mat;
  });
}

let velthraKind = null;
export function buildVelthra() {
  if (!velthraKind) velthraKind = makeKind(sculptVelthra(), VELTHRA_SPEC, S, { cullGlow: true });
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(velthraKind, mat);
  // The leaf-wings let the light through; the crown can turn blood red on its own.
  const wingMat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000), transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false });
  const crownMat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  ownMat(g.WL, wingMat);
  ownMat(g.WR, wingMat);
  ownMat(g.crown, crownMat);
  const parts = {
    body: g.body,
    chest: g.chest,
    head: g.head,
    crown: g.crown,
    tail: [g.t1, g.t2, g.t3],
    wings: [{ g: g.WL, side: 1 }, { g: g.WR, side: -1 }],
    // side: +1 left, -1 right. Each: coxa, femur, scythe.
    arms: ARMS.map((A) => ({ a: g[`${A.id}1`], b: g[`${A.id}2`], c: g[`${A.id}3`], side: A.s })),
    // row: 0 middle, 1 hind.
    legs: LEGS.map((L) => ({ u: g[`${L.id}u`], l: g[`${L.id}l`], side: L.s, row: L.row })),
    wingMat,
    crownMat,
  };
  return { root, mat, parts, tris: velthraKind.tris };
}

// --------------------------------------------------------------------------------------------- Thornling

const TLEGS = [
  { id: 'L1', s: 1, z: 4, dz: 3 },
  { id: 'R1', s: -1, z: 4, dz: 3 },
  { id: 'L2', s: 1, z: -1, dz: 0 },
  { id: 'R2', s: -1, z: -1, dz: 0 },
  { id: 'L3', s: 1, z: -6, dz: -3 },
  { id: 'R3', s: -1, z: -6, dz: -3 },
];

function sculptThornling() {
  const R = new Rig(-17, -1, -18, 17, 24, 22, 1);
  R.own('body');
  // The glowing seed at its heart, showing through the tangle.
  R.ell([0, 7.5, 0], [3.4, 3, 3.8], (x, y, z, t, u) => (u < 0.55 ? C.sapHi : u < 0.8 ? C.sap : C.sapLo), true);
  // A tangle of briar canes woven round it.
  for (let k = 0; k < 16; k++) {
    const a0 = h(k, 1, 2, 301) * Math.PI * 2;
    const a1 = a0 + 1.6 + h(k, 2, 3, 302) * 1.6;
    const e0 = (h(k, 3, 4, 303) - 0.3) * 1.2;
    const e1 = (h(k, 4, 5, 304) - 0.3) * 1.2;
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const a = a0 + (a1 - a0) * t;
      const e = e0 + (e1 - e0) * t;
      pts.push([Math.cos(a) * Math.cos(e) * 6, 7.5 + Math.sin(e) * 4.6, Math.sin(a) * Math.cos(e) * 8]);
    }
    chain(R, pts, pts.map(() => 1.3), (x, y, z) => (h(x, y, z, 305 + k) > 0.8 ? C.barkMid : thorn(x, y, z)));
  }
  // Leaves caught in the tangle.
  for (let k = 0; k < 8; k++) {
    const a = k * 0.8;
    R.cap([Math.cos(a) * 5.5, 10, Math.sin(a) * 6.5], [Math.cos(a) * 8, 8.5 + (k % 2) * 2, Math.sin(a) * 9], 1.4, 0.4, leaf, [1, 0.45, 1]);
  }
  // The thorn back: great hooked thorns along the spine, smaller ones down the flanks.
  for (const [z, len, lean] of [[-6, 4.5, -2.5], [-2.5, 6.5, -2], [1, 7, -1.5], [4.5, 5, -1]]) {
    chain(R, [[0, 11, z], [0, 11 + len * 0.6, z + lean * 0.4], [0, 11 + len, z + lean]], [1.8, 1.1, 0.3], spine);
  }
  for (const s of [1, -1]) {
    for (const [z, len] of [[-5, 3.5], [-1, 4.5], [3, 3.8]]) chain(R, [[s * 4.5, 10, z], [s * (5.5 + len * 0.5), 10 + len * 0.6, z - 1], [s * (5.5 + len), 10.5 + len * 0.7, z - 2]], [1.2, 0.8, 0.25], spine);
    R.cap([s * 5, 6, -6.5], [s * 7.5, 5.5, -10], 1, 0.3, spine);
  }

  // Head: a knot of bark with amber eyes and a pair of thorn mandibles.
  R.own('head');
  R.ell([0, 7.2, 8.6], [3.6, 3, 3.2], (x, y, z) => bark(x, y, z, 0.3, 1.5));
  for (const s of [1, -1]) {
    R.ell([s * 2.4, 8.2, 10.4], [1.2, 1.2, 1.1], facet);
    R.set(s * 2.6, 8.6, 11.2, C.eyeHi, true);
    chain(R, [[s * 1.8, 6, 10.6], [s * 2.6, 5.4, 13.5], [s * 1, 5.2, 15.5]], [1.1, 0.8, 0.25], spine);
    R.cap([s * 1.4, 9.6, 9.6], [s * 3, 12.5, 7.5], 0.6, 0.25, spine);
  }

  // Six twig legs.
  for (const L of TLEGS) {
    const { s, z, dz } = L;
    const knee = [s * 9.5, 9.5, z + dz];
    R.own(`${L.id}u`);
    R.cap([s * 4, 6.5, z], knee, 1.3, 1, (x, y, zz, t) => (frac(t * 2.5) < 0.2 ? C.barkMid : thorn(x, y, zz)));
    R.cap(knee, [knee[0] + s * 0.5, knee[1] + 2.4, knee[2] - 0.6], 0.6, 0.2, spine);
    R.own(`${L.id}l`);
    R.cap(knee, [s * 12.5, 0.5, z + dz * 1.6], 1, 0.4, (x, y, zz, t) => (t > 0.8 ? C.thornHi : thorn(x, y, zz)));
  }
  return R;
}

const THORNLING_SPEC = [
  { id: 'body', parent: null, pivot: [0, 7, 0] },
  { id: 'head', parent: 'body', pivot: [0, 7, 6] },
  ...TLEGS.flatMap((L) => [
    { id: `${L.id}u`, parent: 'body', pivot: [L.s * 4, 6.5, L.z] },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: [L.s * 9.5, 9.5, L.z + L.dz] },
  ]),
];

let thornKind = null;
export function buildThornling() {
  if (!thornKind) thornKind = makeKind(sculptThornling(), THORNLING_SPEC, S, { cullGlow: true });
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(thornKind, mat);
  const parts = {
    body: g.body,
    head: g.head,
    legs: TLEGS.map((L, i) => ({ u: g[`${L.id}u`], l: g[`${L.id}l`], side: L.s, row: i >> 1 })),
  };
  return { root, mat, parts, tris: thornKind.tris };
}
