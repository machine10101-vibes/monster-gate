import * as THREE from 'three';
import { hash3 } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { Rig, makeKind, instantiate } from './beastKit.js';
import { GRIM as C } from '../data/grimthresh.js';

/**
 * Grimthresh, the Wicker Harvester, and the Strawlings that wait in his cellars. Both are sculpted with the beast
 * kit: one voxel body cut at its joints. +z is forward, +y is up, x > 0 is the creature's left. Design unit = one
 * voxel of S; the game scales the whole model up (GRIMTHRESH_SCALE, STRAWLING_SCALE).
 *
 * Grimthresh stands three storeys tall: legs of bound straw on splayed straw feet, hips of woven wicker, and a
 * ribcage that is a hollow wicker cage with a fire roaring inside it, seen through the open front of a farmer's long
 * coat gone to rags and patches. His head is a great carved gourd, its eyes and grin lit by the flame inside it,
 * under a broad hat with a crow on the brim; another crow rides his shoulder. Sickles are lashed along his right
 * forearm and pitchfork tines bristle from his left; his right hand holds a rusted scythe taller than he is, his
 * left a flail of burning straw on a twine swingle, and a hay bale is strapped across his back.
 */
const S = 0.05;
/** How much bigger than their models they are drawn. */
export const GRIMTHRESH_SCALE = 1.8;
export const STRAWLING_SCALE = 0.95;

const h = (x, y, z, s = 0) => hash3(Math.floor(x), Math.floor(y), Math.floor(z), s);
const frac = (v) => v - Math.floor(v);
const lerp = (a, b, t) => a + (b - a) * t;

const clampi = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** One flat tone out of a ramp (dark to light). Flat tones in small patches let the greedy mesher fold them up. */
const ramp = (pal, lvl) => pal[clampi(Math.round(lvl), 0, pal.length - 1)];

const STRAW_R = [0x6e4e16, 0x9a7426, C.straw, C.strawMid, C.strawHi, C.strawPale];
const WICKER_R = [0x2a180a, C.wickerLo, 0x56341a, C.wicker, C.wickerMid, C.wickerHi, 0xcc9c5a];
const TWINE_R = [0x4a3820, C.twineLo, C.twine, C.twineHi];
/** The coat: weathered slate, so the straw, the gourd and the fire stand out against it. */
const COAT_R = [0x10141b, 0x181f29, 0x232c38, 0x303d4a, 0x40515e, 0x566a78];
const LINING_R = [0x2e100c, 0x4a1a14, 0x66261a];
const PATCH_R = [0x5e2a1c, C.patch, C.patchHi, 0xb86a44];
const MUSTARD_R = [0x7a5a14, 0xa8801e, 0xc8a030];
const GREEN_R = [0x2a3626, C.patchGreen, 0x566a48];
const HAT_R = [0x120c08, 0x20160e, 0x32241a, 0x483626, 0x5e4832];
const GOURD_R = [C.gourdLo, 0x9c4410, C.gourd, C.gourdMid, C.gourdHi, 0xffb054];
const IRON_R = [0x1e1c1c, C.ironLo, C.iron, C.ironMid, C.ironHi];
const RUST_R = [0x3e1c0c, C.rustLo, C.rust, C.rustHi];
const WOOD_R = [0x24180e, C.woodLo, C.wood, 0x70502e, C.woodHi];
const SACK_R = [0x3e3020, C.sackLo, 0x74603f, C.sack, 0x9e8760, C.sackHi, 0xc8b48c];
const CHAR_R = [0x0e0a08, C.char, 0x2a201a, C.charHi];

/**
 * Straw in a bundle: strands that run the length of it. `a` and `b` are the two coordinates across the bundle and
 * `along` the one down it; each strand is one tone for a long run, so the bundle reads as stalks and not as speckle.
 */
function strawC(a, b, along, lvl = 2.6, seed = 0) {
  const ca = Math.floor(a / 1.6);
  const cb = Math.floor(b / 1.6);
  const run = Math.floor((along + h(ca, 0, cb, 201 + seed) * 12) / 12);
  const r = h(ca, run, cb, 203 + seed);
  if (r < 0.045) return C.strawRot;
  return ramp(STRAW_R, lvl + (r - 0.5) * 2.7);
}
const twine = (x, y, z, lvl = 2) => ramp(TWINE_R, lvl + (h(x / 1.5, y / 1.5, z / 1.5, 211) - 0.5) * 1.4);
/**
 * Over-and-under wicker, `u` round the piece and `v` up it: withies in rows `row` tall woven over stakes every
 * `cell`; each withy is lit along its top and dips dark where it passes behind a stake, with a black gap between rows.
 */
function weave(u, v, row = 3, cell = 6, lvl = 3.4) {
  const r = Math.floor(v / row);
  const fv = frac(v / row);
  if (fv < 0.22) return WICKER_R[0];
  const q = u / cell + (r & 1) * 0.5;
  const over = (Math.floor(q) & 1) === 0;
  if (!over) return ramp(WICKER_R, lvl - 1.6);
  const fu = frac(q);
  return ramp(WICKER_R, lvl + (fv > 0.62 ? 1.3 : 0) + (fu > 0.3 && fu < 0.7 ? 0.7 : fu < 0.12 || fu > 0.88 ? -0.8 : 0));
}
/**
 * The coat: heavy slate canvas hanging in folds (`fold` -1 in a crease to 1 on a ridge), with big sewn-on patches
 * of rust red, mustard and faded green, each stitched round in pale twine.
 */
function coat(x, y, z, fold = 0, lvl = 2.4) {
  const px = Math.floor((x + 60) / 10);
  const py = Math.floor((y + 4) / 12);
  const pz = Math.floor((z + 60) / 10);
  const ph = h(px, py, pz, 301);
  if (ph > 0.8 || ph < 0.1) {
    const fx = frac((x + 60) / 10) * 10;
    const fy = frac((y + 4) / 12) * 12;
    const fz = frac((z + 60) / 10) * 10;
    const inx = fx > 1.6 && fx < 8.4 && fz > 1.6 && fz < 8.4 && fy > 2 && fy < 10;
    const rim = !inx && fx > 0.7 && fx < 9.3 && fz > 0.7 && fz < 9.3 && fy > 1 && fy < 11;
    if (rim) return (Math.floor((fx + fy + fz) / 2) & 1) ? C.twine : COAT_R[1];
    if (inx) {
      const pal = ph > 0.9 ? PATCH_R : ph > 0.8 ? MUSTARD_R : ph < 0.05 ? GREEN_R : PATCH_R;
      return ramp(pal, 1 + fold * 0.9 + (h(x / 3, y / 3, z / 3, 304) - 0.5) * 1.2);
    }
  }
  return ramp(COAT_R, lvl + fold * 1.5 + (h(x / 3, y / 4, z / 3, 305) - 0.5) * 1.1);
}
/** Rusted iron, pitted: rust blooms over grey iron. */
function rustIron(x, y, z, seed = 0, lvl = 2) {
  const r = h(x / 2.5, y / 2.5, z / 2.5, 311 + seed);
  return r > 0.52 ? ramp(RUST_R, 1.6 + (h(x / 1.5, y / 1.5, z / 1.5, 312) - 0.5) * 2.4) : ramp(IRON_R, lvl + (h(x / 1.5, y / 1.5, z / 1.5, 313) - 0.5) * 2);
}
const wood = (x, y, z, lvl = 2.2) => ramp(WOOD_R, lvl + (h(x / 1.5, y / 5, z / 1.5, 321) - 0.5) * 2.6);
const char = (x, y, z) => ramp(CHAR_R, 1.4 + (h(x / 1.5, y / 1.5, z / 1.5, 331) - 0.5) * 2.6);
/** Fire: white-gold at the heart, through orange to deep ember red at the edge. */
const fire = (d) => (d < 0.3 ? C.flameCore : d < 0.55 ? C.flameHi : d < 0.8 ? C.flame : d < 0.92 ? C.ember : C.emberLo);

/** A chain of tapered capsules through `pts` with radii `rs`; fn sees t as 0..1 along the whole chain. */
function chain(R, pts, rs, fn, squash, glow = false) {
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) R.cap(pts[i], pts[i + 1], rs[i], rs[i + 1], (x, y, z, t, u) => fn(x, y, z, (i + t) / n, u), squash, glow);
}

/**
 * A bundle of straw bound with `ties` turns of twine: it swells between the ties and is cinched in at each, the
 * twine lying in the groove, a shadow under every swell.
 */
function bound(R, a, b, ra, rb, ties, seed = 0, lvl = 2.6) {
  R.cap(a, b, ra, rb, (x, y, z, t, u) => {
    const f = frac(t * ties + 0.5);
    const swell = 0.84 + 0.16 * Math.sqrt(Math.sin(f * Math.PI));
    if (u > swell) return null;
    const tie = f < 0.075 || f > 0.925;
    if (tie) return u > 0.6 ? twine(x, y, z, f < 0.075 ? 2.6 : 1.6) : C.twineLo;
    return strawC(x, z, y, lvl + (u > swell - 0.12 ? 0.5 : -0.3) - (f < 0.2 ? 1 : 0) + (f > 0.5 && f < 0.8 ? 0.5 : 0), seed);
  });
}

/** A tuft of loose straw bursting out of a seam: thin stalks fanning from `p` around direction `d`. */
function tuft(R, p, d, n, len, seed, r0 = 0.6) {
  const L = Math.hypot(...d) || 1;
  const f = d.map((v) => v / L);
  for (let i = 0; i < n; i++) {
    const r1 = h(i, seed, 1, 341) - 0.5;
    const r2 = h(i, seed, 2, 342) - 0.5;
    const r3 = h(i, seed, 3, 343) - 0.5;
    const l = len * (0.6 + h(i, seed, 4, 344) * 0.6);
    const e = [p[0] + (f[0] + r1 * 0.9) * l, p[1] + (f[1] + r2 * 0.9) * l - l * 0.12, p[2] + (f[2] + r3 * 0.9) * l];
    const tone = h(i, seed, 5, 345) > 0.5 ? 1 : 0;
    R.cap(p, e, r0, r0 * 0.5, (x, y, z, t) => STRAW_R[clampi(2 + tone + (t > 0.7 ? 2 : t > 0.35 ? 1 : 0), 0, 5)]);
  }
}

/** A sickle: a short wooden handle and a crescent of rusted iron with a bright worn edge. */
function sickle(R, base, dir, side, size = 1, seed = 1) {
  const L = Math.hypot(...dir) || 1;
  const f = dir.map((v) => v / L);
  const hEnd = base.map((v, k) => v + f[k] * 5 * size);
  R.cap(base, hEnd, 1.1 * size, 0.9 * size, (x, y, z) => wood(x, y, z));
  R.ell(hEnd, 1.3 * size, (x, y, z) => twine(x, y, z));
  // The crescent bends round toward `side`.
  const n = 26;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * Math.PI * 1.05;
    const r = 7 * size;
    const p = [0, 1, 2].map((k) => hEnd[k] + f[k] * Math.sin(a) * r + side[k] * (1 - Math.cos(a)) * r * 0.9);
    const w = (1 - t) * 1.6 * size + 0.5;
    R.ell(p, [w, w, w], (x, y, z, tt, u) => (u > 0.62 && t > 0.12 ? (t > 0.8 ? 0xf2ece0 : C.edge) : rustIron(x, y, z, seed)));
  }
}

/** A pitchfork tine driven through: a long iron spike, rust at the root, bright at the point. */
function tine(R, a, b, r = 1.1) {
  R.cap(a, b, r, 0.3, (x, y, z, t) => (t > 0.82 ? C.edge : t > 0.45 ? ramp(IRON_R, 3 + (t > 0.65 ? 1 : 0)) : rustIron(x, y, z, 352)));
}

/** A hay bale lying along x between the given corners: strands end to end, two turns of twine, cut ends showing. */
function baleBlock(R, x0, y0, z0, x1, y1, z1, burning = false) {
  const cy = (y0 + y1) / 2;
  const cz = (z0 + z1) / 2;
  const hy = (y1 - y0) / 2;
  const hz = (z1 - z0) / 2;
  R.box(x0, y0, z0, x1, y1, z1, (x, y, z) => {
    // Round the long edges off, so it is a packed bale and not a brick.
    const ey = Math.abs(y - cy) - (hy - 1.6);
    const ez = Math.abs(z - cz) - (hz - 1.6);
    if (ey > 0 && ez > 0 && Math.hypot(ey, ez) > 1.6) return null;
    const strap = Math.abs(Math.abs(x - (x0 + x1) / 2) - (x1 - x0) * 0.27) < 0.75;
    if (strap) return twine(x, y, z, 2.4);
    if (Math.abs(Math.abs(x - (x0 + x1) / 2) - (x1 - x0) * 0.27) < 1.6) return strawC(y, z, x, 1.2, 3);
    if (x < x0 + 1 || x > x1 - 1) return h(y / 1.2, z / 1.2, 0, 441) > 0.6 ? STRAW_R[1] : h(y / 1.2, z / 1.2, 1, 441) > 0.6 ? STRAW_R[4] : STRAW_R[2];
    if (burning && h(x / 2, y / 2, z / 2, 561) > 0.9) return C.ember;
    return strawC(y, z, x, 2.6 + (y > cy + hy - 2 ? 0.8 : y < cy - hy + 2 ? -0.8 : 0), 3);
  });
}

// ------------------------------------------------------------------------------------------- Grimthresh

const ARMS = [
  { id: 'AL', s: 1 },
  { id: 'AR', s: -1 },
];
const LEGS = [
  { id: 'LL', s: 1 },
  { id: 'LR', s: -1 },
];
const SX = (p, s) => [p[0] * s, p[1], p[2]];
const ARM = { shoulder: [21, 88, -1], elbow: [27, 66, 4], wrist: [29, 47, 12] };
const LEG = { hip: [9, 46, -1], knee: [11, 25, 3], ankle: [12, 6, 0] };
/** The cage round his fire, and the fire's heart. */
const CAGE = { c: [0, 74, 1], r: [17, 18.5, 13.5] };
const GOURD = { c: [0, 102.5, 5], r: [12.5, 10, 11.5] };
/** The scythe's snath runs from the butt to the top through his right hand. */
const SNATH = { a: [-28, 5, 6], b: [-31, 106, 24.5] };
const HAND_R = [-29.2, 45, 13.2];
const FLAIL = { grip: [29, 46, 12], tip: [31, 38, 20], head0: [31, 26, 20.5], head1: [31.5, 14, 22] };
/**
 * The hat sits on the gourd at `c`, pushed back on it: the brim droops at the sides and the back, and its front is
 * shorter and turned right up, so the carved face shows from the game's camera, which looks down on him from
 * above his own height. `brimDrop` is how far the brim hangs below `c` at angle `a` (0 ahead) and radius `r`.
 */
const HAT = { c: [0, 112, 3], brim: 21.5, tilt: 0.2 };
const brimDrop = (a, r) => {
  const k = r / HAT.brim;
  const f = Math.max(0, Math.cos(a));
  const flip = Math.max(0, (r - 9) / 12.5);
  return k * k * (5 * Math.sin(a) ** 2 + 3.4 * Math.max(0, -Math.cos(a)) - 2.6 * f) + Math.sin(a * 3) * 0.4 * k - r * Math.cos(a) * HAT.tilt - f * f * flip * flip * 6.5;
};
/** The face is carved looking up a little, toward a hunter's eye: this far round from straight ahead. */
const FACE_TILT = 0.28;
const FACE_C = Math.cos(FACE_TILT);
const FACE_S = Math.sin(FACE_TILT);
/** A point of the face (across, up, out from the gourd's middle) in design coordinates. */
const faceAt = (fx, fy, fz) => [GOURD.c[0] + fx, GOURD.c[1] + fy * FACE_C + fz * FACE_S, GOURD.c[2] - fy * FACE_S + fz * FACE_C];

/** The gourd's carved face, in face coordinates (fx across, fy up from the gourd's middle): true is cut through. */
function carved(fx, fy) {
  // Two slanted triangle eyes, points up, angled in toward the nose like a scowl.
  for (const s of [-1, 1]) {
    const ex = fx - s * 5.4;
    const ey = fy - 2.4;
    const lean = ey - s * ex * 0.38;
    if (lean > -2.7 && lean < 3.4 && Math.abs(ex) < 4.5 - (lean + 2.7) * 0.64) return true;
  }
  // The nose, a small triangle.
  if (fy > -1.8 && fy < 0.8 && Math.abs(fx) < (0.8 - fy) * 0.75) return true;
  // The grin: a wide jagged crescent with three teeth.
  const smile = -4.2 + (fx / 9.5) ** 2 * 3.6;
  if (Math.abs(fx) < 9.5 && fy < smile + 1.3 && fy > smile - 2.6 + (fx / 9.5) ** 2 * 1.3) {
    const tooth = [-4.6, 0, 4.6].some((tx) => Math.abs(fx - tx) < 1.1) && fy > smile - 0.3;
    const fang = [-2.3, 2.3].some((tx) => Math.abs(fx - tx) < 0.9) && fy < smile - 1.3;
    return !tooth && !fang;
  }
  return false;
}

/** The voxel colour of the gourd shell at a design position, or null where the face is cut through. */
function gourdShell(x, y, z) {
  const [cx, cy, cz] = GOURD.c;
  const a = Math.atan2(x - cx, z - cz);
  const rib = Math.cos(a * 8) * 0.5 + 0.5;
  const fx = x - cx;
  // The face's own up and out: the carving is turned up by FACE_TILT.
  const fy = (y - cy) * FACE_C - (z - cz) * FACE_S;
  const fz = (y - cy) * FACE_S + (z - cz) * FACE_C;
  if (fz > 6 && carved(fx, fy)) return null;
  // The cut edges show the pale flesh of the rind; round the eyes they are scorched black by the coals behind them,
  // so the eyes stand out of the rind from across the hall and from above.
  if (fz > 6 && (carved(fx + 0.8, fy) || carved(fx - 0.8, fy) || carved(fx, fy + 0.8) || carved(fx, fy - 0.8))) return fy > -0.6 && Math.abs(fx) > 1.4 ? 0x3a1606 : C.gourdRind;
  if (fz > 6 && fy > -0.6 && Math.abs(fx) > 1.4 && (carved(fx + 1.7, fy) || carved(fx - 1.7, fy) || carved(fx, fy + 1.7) || carved(fx, fy - 1.7))) return GOURD_R[1];
  if (rib < 0.14) return GOURD_R[0];
  // Lit from above and from the fire below; a few scabbed blotches.
  if (h(x / 4, y / 4, z / 4, 403) > 0.9) return 0x8a6a2a;
  return ramp(GOURD_R, 1.6 + rib * 1.6 + ((y - cy) / 10) * 1.6 + (h(x / 3, y / 3, z / 3, 404) - 0.5) * 0.9);
}

function sculptGrimthresh() {
  const R = new Rig(-92, -1, -42, 50, 140, 48, 1);

  // ---------------------------------------------------------------- the hips: a basket of woven wicker
  R.own('body');
  R.ell([0, 49, 0], [15, 9, 11.5], (x, y, z) => weave(Math.atan2(z, x) * 14, y));
  // A rim of plaited withies round the top of the basket, and a rope belt with a knot.
  for (let a = 0; a < 6.3; a += 0.02) {
    const p = [Math.sin(a) * 15.2, 56.2, Math.cos(a) * 11.6];
    R.ell(p, 1.7, () => (Math.floor(a * 9) & 1 ? WICKER_R[5] : WICKER_R[3]));
  }
  for (let a = 0; a < 6.3; a += 0.02) R.ell([Math.sin(a) * 16, 53 + Math.sin(a * 2 + 1) * 0.8, Math.cos(a) * 12.3], 1.3, () => (Math.floor(a * 14) & 1 ? TWINE_R[3] : TWINE_R[1]));
  R.ell([4, 52.5, 12.8], 2.4, (x, y, z) => twine(x, y, z, 2.4));
  R.cap([4, 52, 13], [2.5, 44, 14], 1.1, 0.8, (x, y, z, t) => (t > 0.85 ? C.strawPale : twine(x, y, z)));
  R.cap([5, 52, 13], [6.5, 45.5, 14.5], 1.1, 0.8, (x, y, z, t) => (t > 0.85 ? C.strawPale : twine(x, y, z)));
  // A bunch of dried gourds and a rusted sickle hung from it.
  for (const [x, y, z, r, pal] of [[10, 49.5, 13, 3, GOURD_R], [13, 46.5, 10.5, 2.5, [0x5e6a2a, 0x7a8438, 0x9aa04a, 0xb8b860]], [8, 46, 14, 2.2, [0xa08a4a, 0xc8b06a, 0xe4d08c, 0xf4e6b0]]]) {
    R.ell([x, y, z], [r, r * 1.15, r], (xx, yy, zz) => (Math.cos(Math.atan2(xx - x, zz - z) * 6) > 0.6 ? pal[0] : ramp(pal, 1.5 + (yy - y) / r * 1.5)));
    R.cap([x, y + r, z], [x - 1, 53, z - 1], 0.6, 0.5, C.stalk);
  }
  sickle(R, [-13, 54, 10], [0, -1, 0.2], [-1, 0, 0.3], 1, 361);
  tuft(R, [0, 42, 6], [0, -1, 0.5], 8, 7, 1, 0.8);
  tuft(R, [-8, 43, 5], [-0.3, -1, 0.4], 6, 6, 2, 0.8);

  // ---------------------------------------------------------------- the coat tails, hanging from the waist
  // A flared skirt of canvas from the belt to below the knee, hanging in pleats, cut into tattered ribbons and open
  // at the front; lined in oxblood, a worn pale hem above the charred ends.
  const tails = (ang) => {
    if (Math.abs(ang) < 0.6) return null;
    if (Math.abs(ang) > Math.PI - 1.1) return 'coatB';
    return ang > 0 ? 'coatL' : 'coatR';
  };
  const pleat = (ang) => Math.sin(ang * 9 + Math.sin(ang * 3) * 1.2);
  for (let y = 12; y <= 56; y++) {
    const t = (56 - y) / 44;
    const steps = 190;
    for (let k = 0; k < steps; k++) {
      const ang = (k / steps) * Math.PI * 2 - Math.PI;
      const part = tails(ang);
      if (!part) continue;
      const fold = pleat(ang);
      const r = lerp(16.6, 22.5, t) + fold * 1.5 * t;
      // Ribbons: strips of varying length, and holes burned through here and there.
      const strip = Math.floor((ang + Math.PI) / 0.26);
      const bottom = 12 + h(strip, 1, 2, 411) * 14 + (Math.abs(ang) < 1.2 ? 5 : 0);
      if (y < bottom) continue;
      // A notch torn up between some strips.
      if (h(strip, 2, 2, 413) > 0.6 && frac((ang + Math.PI) / 0.26) < 0.14 && y < bottom + 9) continue;
      const hole = h(Math.floor(ang * 4), Math.floor(y / 5), 3, 412) > 0.95;
      if (hole) continue;
      R.own(part);
      for (const dr of [0, 0.95, 1.9]) {
        const x = Math.sin(ang) * (r + dr);
        const z = Math.cos(ang) * (r + dr) * 0.86 - 1;
        const frayed = y < bottom + 1.5 || h(Math.floor(ang * 4), Math.floor((y + 1) / 5), 3, 412) > 0.95;
        let c;
        if (frayed) c = char(x, y, z);
        else if (dr === 0) c = ramp(LINING_R, 1 + fold * 0.9);
        else if (y < bottom + 4.5 && y >= bottom + 3) c = COAT_R[4];
        else if (Math.abs(ang) < 0.72) c = ramp(COAT_R, 3.6 + fold);
        else c = coat(x, y, z, fold, 2.5 - t * 0.8);
        R.set(x, y, z, c);
      }
    }
  }

  // ---------------------------------------------------------------- the torso: spine, cage, coat
  R.own('chest');
  // The spine: a thick wicker column up the back.
  R.cap([0, 54, -7], [0, 93, -5], 5, 4.2, (x, y, z) => weave(x * 3, y, 2.4, 4));
  // The cage: an open lattice of wicker ribs round a hollow, densest at the back, wide open at the front.
  {
    const [cx, cy, cz] = CAGE.c;
    const [rx, ry, rz] = CAGE.r;
    for (let z = Math.floor(cz - rz - 2); z <= cz + rz + 2; z++)
      for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++)
        for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
          const dx = (x + 0.5 - cx) / rx;
          const dy = (y + 0.5 - cy) / ry;
          const dz = (z + 0.5 - cz) / rz;
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (d > 1.07 || d < 0.88) continue;
          const ang = Math.atan2(x + 0.5 - cx, z + 0.5 - cz);
          const front = Math.cos(ang) > 0.25;
          // Ribs: hoops round the cage every five units; staves: meridians crossing them.
          const ribV = frac((y + 0.5 - cy + 40) / 5.2);
          const rib = ribV < (front ? 0.3 : 0.42);
          const stave = frac((ang + Math.PI) / (Math.PI * 2) * (front ? 8 : 16)) < (front ? 0.09 : 0.22);
          // The sternum: a broad woven plate down the front with the ribs bent into it.
          const sternum = front && Math.abs(x + 0.5 - cx) < 1.8 && y < cy + 8;
          if (!rib && !stave && !sternum) continue;
          let c;
          if (sternum) c = weave(y, (x + 20) * 1.4, 1.5, 3, 3.6);
          else if (rib && !stave) c = ramp(WICKER_R, (ribV < 0.08 ? 2.4 : ribV < 0.2 ? 5.6 : 4) + (d > 1 ? 0.6 : -0.6) + (Math.floor(ang * 7) & 1 ? 0.5 : -0.3));
          else c = ramp(WICKER_R, 2.6 + (Math.floor(y / 3) & 1));
          R.set(x, y, z, c);
        }
  }
  // The coat over the shoulders and round the back and sides, open down the front over the cage.
  {
    const cc = [0, 75, 0];
    const rr = [20.2, 21.6, 16.2];
    for (let z = -19; z <= 19; z++)
      for (let y = 54; y <= 97; y++)
        for (let x = -23; x <= 23; x++) {
          const dx = (x + 0.5 - cc[0]) / rr[0];
          const dy = (y + 0.5 - cc[1]) / rr[1];
          const dz = (z + 0.5 - cc[2]) / rr[2];
          const ang = Math.atan2(x + 0.5, z + 0.5);
          const fold = Math.sin(ang * 9 + Math.sin(ang * 3) * 1.2 + y * 0.05);
          const d = Math.sqrt(dx * dx + Math.max(0, dy) ** 2 * 0.9 + dz * dz) - fold * 0.022;
          if (d > 1 || d < 0.86) continue;
          if (y + 0.5 > cc[1] + rr[1] * 0.95) continue;
          // The front hangs open: a gap that widens toward the bottom, with broad lapels folded back.
          const gap = 11.5 + (78 - y) * 0.2;
          if (z > 2 && Math.abs(x + 0.5) < gap) continue;
          const lapel = z > 2 && Math.abs(x + 0.5) < gap + 4;
          // Holes burned through, edged in char, and the odd glowing ember in them near the fire.
          const hk = (a, b, c) => h(Math.floor(a / 4), Math.floor(b / 4), Math.floor(c / 4), 421) > 0.975;
          if (hk(x, y, z) && y > 58 && y < 90) continue;
          if (hk(x, y + 1, z) || hk(x + 1, y, z) || hk(x, y - 1, z)) {
            const hot = h(x, y, z, 422) > 0.8;
            R.set(x, y, z, hot ? C.ember : char(x, y, z), hot);
            continue;
          }
          let c;
          if (lapel) {
            const edge = Math.abs(x + 0.5) < gap + 1;
            // Wooden toggles down the wearer's left lapel, their loops on the right.
            const tog = Math.abs(((y - 60) % 9) - 4) < 1.3 && Math.abs(Math.abs(x + 0.5) - gap - 2.3) < 1.2 && y > 58 && y < 88;
            c = tog ? (x > 0 ? WOOD_R[4] : TWINE_R[3]) : edge ? COAT_R[5] : ramp(COAT_R, 3.8 + fold * 0.6);
          } else c = coat(x, y, z, fold, 2.6 + (y > 86 ? 0.8 : y < 62 ? -0.6 : 0) - (d < 0.9 ? 1 : 0));
          R.set(x, y, z, c);
        }
  }
  // Wicker shoulder yokes under the coat.
  for (const s of [-1, 1]) R.ell([s * 18, 88, -1], [7.5, 6, 7.5], (x, y, z) => weave(z * 1.5, y, 2.4, 5));
  // A mantle of thatch over the shoulders and round the back of the neck: two tiers of straw, the upper lapping
  // the lower, every stalk a different length at the eaves.
  {
    const [gx, gy, gz] = GOURD.c;
    const tier = (yc, r, lo, hi, lvl, seed) =>
      R.cap([-19, yc, -2], [19, yc, -2], r, r, (x, y, z, t, u) => {
        if (u < 0.7) return null;
        if (z > 3 && Math.abs(x) < 13.5) return null;
        if (Math.hypot((x - gx) / (GOURD.r[0] + 1.5), (y - gy) / (GOURD.r[1] + 1.5), (z - gz) / (GOURD.r[2] + 1.5)) < 1) return null;
        // Hanks of straw a few stalks wide, each standing out from the next and cut to its own length at the eaves.
        const hank = Math.floor(Math.atan2(z + 2, x) * 11 + x * 0.5 + seed * 0.37);
        const hr = h(hank, seed, 1, 425);
        const eave = lo + hr * 4.4;
        if (y < eave || y > hi) return null;
        if (u > 0.9 + h(hank, seed, 2, 425) * 0.1) return null;
        // The straw nearest the face is lit by it.
        const lit = y > 93 && z > -5 && Math.abs(x) < 18 ? 1.5 : 0;
        return strawC(x * 1.1 + 40, z * 1.1 + 40, y, lvl + (hr - 0.5) * 2.2 + (y < eave + 1.6 ? 1.4 : 0) - (y > hi - 1.4 ? 1.2 : 0) + lit, seed);
      }, [1, 0.8, 1.15]);
    tier(86.5, 11.6, 77.5, 90.5, 1.9, 21);
    tier(88, 12.6, 87.5, 99, 2.8, 22);
    // The twine that binds the upper tier on.
    R.cap([-19, 88, -2], [19, 88, -2], 12.7, 12.7, (x, y, z, t, u) => (u < 0.93 || Math.abs(y - 93.4) > 0.7 || (z > 3 && Math.abs(x) < 13.5) || Math.hypot((x - gx) / 14, (y - gy) / 11.5, (z - gz) / 13) < 1 ? null : twine(x, y, z, 1.6)), [1, 0.8, 1.15]);
  }
  // Tithe ribbons knotted into the thatch at each shoulder: barn red, the Strawlings' colour, plain to see from above.
  for (const s of [-1, 1])
    for (const [dz, len, out] of [[5, 9, 1.5], [0, 12, 3], [-6, 10, 2]]) {
      const p0 = [s * 20, 96.5, -2 + dz];
      R.ell(p0, [1.7, 1.3, 1.7], () => COAT_RED[4]);
      R.cap(p0, [s * (25.5 + out), 96.5 - len, -2 + dz * 1.5], 1.5, 1.1, (x, y, z, t) => (t > 0.88 ? COAT_RED[1] : COAT_RED[2 + ((Math.floor(t * 5) + (dz > 0 ? 1 : 0)) & 1)]), [0.55, 1, 1]);
    }
  // A knotted sackcloth scarf round the neck, its ends hanging over the cage, straw bursting out of the collar.
  // Its front, under the chin, is lit by the fire in the face.
  const SPILL = [0x9a5a26, 0xc47a34, 0xe89c48, 0xffc070];
  R.ell([0, 93, 1], [10.5, 3, 8.6], (x, y, z, t, u) => {
    if (u < 0.5) return null;
    const fold = Math.floor(Math.atan2(z - 1, x) * 5) & 1;
    if (z > 4.5 && Math.abs(x) < 8.5 && y > 92.4) return SPILL[clampi(Math.round(1 + fold + (y > 94 ? 1 : 0) - Math.abs(x) / 6), 0, 3)];
    return ramp(SACK_R, 3 + fold * 1.6 + (y > 94 ? 1 : 0));
  });
  R.ell([-3, 91.5, 10], [2.8, 2.5, 2.2], () => SACK_R[2]);
  R.cap([-3, 90, 10.5], [-5.5, 80, 13.5], 2, 1.3, (x, y, z, t) => (t > 0.9 ? SACK_R[6] : ramp(SACK_R, 3.4 + Math.sin(y * 1.1) * 1.1)), [1, 1, 0.5]);
  R.cap([-2, 90, 10.5], [1.5, 82.5, 13], 1.8, 1.1, (x, y, z, t) => (t > 0.9 ? SACK_R[6] : ramp(SACK_R, 4.4 + Math.sin(y * 1.1) * 1.1)), [1, 1, 0.5]);
  for (const s of [-1, 1]) tuft(R, [s * 9.5, 93.5, 5], [s * 0.6, 0.7, 0.5], 7, 6, 10 + s, 0.8);
  // The hay bale strapped across the back, its own part so he can tear it free and hurl it.
  R.own('bale');
  baleBlock(R, -10, 67, -28, 10, 85, -17);
  // A tithe cloth thrown over the bale: red, a mustard hem, the sun-wheel worked on the part that hangs down his back.
  for (let x = -7; x <= 7; x++) {
    const hem = Math.abs(x) === 7;
    for (let z = -29; z <= -17; z++) R.set(x, 85.6, z, hem || z === -17 ? MUSTARD_R[2] : COAT_RED[2 + ((x + 20) % 4 === 0 ? 0 : 1 + ((z + 40) >> 2 & 1))]);
    const rag = Math.round(h(x >> 1, 3, 3, 431) * 3);
    for (let y = 85; y >= 70 + rag; y--) {
      const d = Math.hypot(x, y - 78);
      const wheel = (d > 3.6 && d < 4.8) || d < 1.3 || (d < 3.6 && (Math.abs(x) < 0.6 || Math.abs(y - 78) < 0.6));
      R.set(x, y, -29, hem || y <= 71 + rag ? MUSTARD_R[y <= 70 + rag ? 0 : 2] : wheel ? MUSTARD_R[2] : COAT_RED[2 + ((x + 20) % 4 === 0 ? 0 : 1)]);
    }
  }
  for (let k = 0; k < 14; k++) {
    const x = -9 + h(k, 1, 1, 443) * 18;
    const y = 68 + h(k, 2, 1, 443) * 16;
    R.cap([x, y, -27.5], [x + (h(k, 3, 1, 443) - 0.5) * 3, y - 1.5, -30.5], 0.6, 0.4, STRAW_R[4 + (k & 1)]);
  }
  R.own('chest');
  for (const s of [-1, 1]) {
    R.cap([s * 5.4, 85, -17], [s * 9, 93, -8], 1, 1, (x, y, z) => twine(x, y, z));
    R.cap([s * 5.4, 67.5, -17], [s * 11, 62, -12], 1, 1, (x, y, z) => twine(x, y, z));
  }

  // ---------------------------------------------------------------- the fire in the cage
  R.own('fire');
  {
    const [cx, cy, cz] = CAGE.c;
    // A burning heart: a lump of glowing coal round a core of white fire, and flames climbing to the collar.
    R.ell([cx, cy - 3, cz], [10.5, 9.5, 8.5], (x, y, z, t, u) => fire(u * 0.62), true);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + 0.4;
      const r = 4 + (k % 3) * 2;
      const b = [cx + Math.cos(a) * r, cy + 2, cz + Math.sin(a) * r * 0.7];
      const top = [b[0] * 0.6 + Math.sin(k * 1.7) * 2, cy + 11 + (k % 4) * 2.4, b[2] * 0.6];
      R.cap(b, top, 3.4 - (k % 3) * 0.5, 0.4, (x, y, z, t) => fire(0.35 + t * 0.6), [1, 1, 1], true);
    }
    // Charred straw and coals heaped at the bottom of the cage.
    R.ell([cx, cy - 13, cz], [11, 3.4, 8.5], (x, y, z) => (h(x / 1.5, y, z / 1.5, 451) > 0.6 ? C.ember : C.char), false);
  }

  // ---------------------------------------------------------------- the arms
  for (const A of ARMS) {
    const { s } = A;
    const sh = SX(ARM.shoulder, s);
    const el = SX(ARM.elbow, s);
    const wr = SX(ARM.wrist, s);
    const dir = [el[0] - sh[0], el[1] - sh[1], el[2] - sh[2]];
    const L = Math.hypot(...dir);
    const f = dir.map((v) => v / L);
    R.own(`${A.id}1`);
    // A heavy coat sleeve over a straw arm, creased round it, a patch on the outside, ragged at the elbow.
    R.cap(sh, el, 8.4, 7, (x, y, z, t, u) => {
      if (u < 0.6) return strawC(x, z, y, 2, 4);
      const fold = Math.sin(t * 19 + Math.sin(x * 0.4 + z * 0.3) * 1.3);
      if (u > 0.92 - (fold < -0.5 ? 0.07 : 0) + 0.08) return null;
      return coat(x, y, z, fold * 0.8, 2.8 - t * 0.5);
    });
    R.ell(sh, 8.6, (x, y, z, t, u) => (u < 0.7 ? null : coat(x, y, z, 0, 3.2)));
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      const len = 2.5 + h(k, s, 1, 461) * 5;
      const p = [el[0] + Math.cos(a) * 6.6, el[1] + f[1] * 1.5, el[2] + Math.sin(a) * 6.6];
      const burnt = h(k, s, 2, 462) > 0.7;
      R.cap(p, [p[0] + f[0] * len, p[1] + f[1] * len, p[2] + f[2] * len], 1.5, 0.8, (x, y, z, t) => (burnt || t > 0.8 ? char(x, y, z) : ramp(COAT_R, 2 + (k & 1) * 1.4)));
    }
    R.own(`${A.id}2`);
    tuft(R, el, [s * 0.3, -0.4, 0.8], 10, 7.5, 20 + s, 0.8);
    // The forearm: a fat bundle of straw bound in twine, a woven wicker bracer round the middle.
    bound(R, el, wr, 6, 5, 4, 5 + s, 2.8);
    const mid = lerp3(el, wr, 0.47);
    R.cap(lerp3(el, wr, 0.3), lerp3(el, wr, 0.64), 6.9, 6.4, (x, y, z, t) => (t < 0.1 || t > 0.9 ? WICKER_R[t < 0.1 ? 5 : 2] : weave(Math.atan2(z - mid[2], x - mid[0]) * 7, y * 1.15, 2.4, 4.4, 3.6)));
    // The hand: a fist of knotted twine and straw and five thick twig fingers with split ends.
    R.ell(wr, 4.7, (x, y, z) => (h(x / 2, y / 2, z / 2, 471) > 0.45 ? twine(x, y, z) : strawC(x, z, y, 2.4, 6)));
    const fingers = s > 0
      ? [[3, -6, 4], [1, -7, 6], [-1, -7, 5], [-2.5, -5.5, 3], [3.5, -3, 6]]
      : [[-3, -2, 6], [-1, -1, 7.5], [1, -1.5, 7], [2.5, -3, 5], [-3.5, -5, 3]];
    fingers.forEach(([fx, fy, fz]) => {
      const k1 = [wr[0] + fx * s * 0.7, wr[1] + fy * 0.7, wr[2] + fz * 0.7];
      const k2 = [wr[0] + fx * s * 1.25, wr[1] + fy * 1.25, wr[2] + fz * 1.25];
      R.cap(wr, k1, 1.7, 1.3, (x, y, z) => wood(x, y, z, 2.6));
      R.ell(k1, 1.5, () => WOOD_R[1]);
      R.cap(k1, k2, 1.2, 0.5, (x, y, z, t) => (t > 0.75 ? WOOD_R[0] : wood(x, y, z, 3)));
    });
    if (s < 0) {
      // Right forearm: two rusted sickles lashed along the outside, blades sweeping back.
      sickle(R, [0, 1, 2].map((k) => lerp(el[k], wr[k], 0.2) + [s * 5.5, 0, -2][k]), [s * 0.3, 0.6, -0.8], [s * 1, 0.2, 0], 1.3, 481);
      sickle(R, [0, 1, 2].map((k) => lerp(el[k], wr[k], 0.7) + [s * 5.5, 0, -1.5][k]), [s * 0.4, 0.5, -0.8], [s * 1, -0.1, -0.2], 1.15, 482);
    } else {
      // Left forearm: pitchfork tines driven clean through it, bristling out the back and the top.
      for (const [tt, dx, dy, dz, l] of [[0.25, 0.6, 0.5, -0.8, 14], [0.45, 0.8, 0.2, -0.6, 16], [0.65, 0.5, 0.7, -0.5, 12]]) {
        const p = lerp3(el, wr, tt);
        tine(R, [p[0] - dx * 4, p[1] - dy * 4, p[2] - dz * 4], [p[0] + dx * l, p[1] + dy * l, p[2] + dz * l], 1.3);
      }
    }
  }
  // Tines through the left shoulder too, and a crow perch of twigs on it.
  R.own('chest');
  tine(R, [14, 86, 2], [29, 105, -10], 1.4);
  tine(R, [16, 88, -4], [25, 107, -19], 1.3);
  R.cap([15, 98, 2], [28, 99, -6], 1.1, 0.9, (x, y, z) => wood(x, y, z));

  // ---------------------------------------------------------------- the scythe, in his right hand
  R.own('scythe');
  {
    const { a, b } = SNATH;
    // The snath: old ash, a little crooked, worn pale where hands have held it, bound in twine at the nibs.
    const bend = (t) => Math.sin(t * Math.PI) * 1.4;
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      pts.push([lerp(a[0], b[0], t) + bend(t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]);
    }
    chain(R, pts, pts.map((p, i) => (i === 0 ? 1.6 : 2.2)), (x, y, z, t) => (Math.abs(t - 0.38) < 0.05 || Math.abs(t - 0.7) < 0.03 ? twine(x, y, z, Math.floor(y / 1.2) & 1 ? 2.6 : 1.4) : wood(x, y, z, Math.abs(t - 0.5) < 0.1 ? 3.4 : 2.2)));
    // The two nibs, the upper one sticking out to the side.
    const nib = pts[8];
    R.cap(nib, [nib[0] - 4, nib[1] + 1, nib[2] + 4], 1.3, 1.1, (x, y, z) => wood(x, y, z, 3));
    // An iron ferrule at the top where the blade is bolted on, and a corn dolly hanging from it on a twist of twine.
    const top = pts[12];
    R.cap([top[0], top[1] - 4, top[2] - 0.8], [top[0], top[1] + 1, top[2]], 3, 3, (x, y, z) => rustIron(x, y, z, 1, 3));
    R.cap([top[0] + 1, top[1] - 3, top[2] + 2], [top[0] + 2, top[1] - 10, top[2] + 3], 0.6, 0.6, (x, y, z) => twine(x, y, z));
    R.ell([top[0] + 2, top[1] - 13.5, top[2] + 3], [2, 3.8, 2], (x, y, z) => (Math.abs(y - (top[1] - 12)) < 0.6 ? C.patch : strawC(x, z, y, 3, 7)));
    R.ell([top[0] + 2, top[1] - 9.3, top[2] + 3], 1.5, () => C.strawPale);
    // The blade: a long curved crescent of rusted iron sweeping out from the top, its width hanging down and in,
    // a dark forged back, a bright honed edge along its underside and a hooked point.
    const spine = [top, [-46, 106.5, 31], [-61, 104, 33], [-74, 98, 29], [-83, 89, 21], [-86, 81, 12]];
    const along = [];
    for (let i = 0; i < spine.length - 1; i++)
      for (let k = 0; k < 14; k++) {
        const t = k / 14;
        along.push([0, 1, 2].map((j) => lerp(spine[i][j], spine[i + 1][j], t)));
      }
    along.push(spine[spine.length - 1]);
    const n = along.length - 1;
    along.forEach((p, i) => {
      const t = i / n;
      const w = 10.5 * (1 - t ** 1.35) + 0.6;
      const thick = lerp(1.9, 0.7, t);
      // Width direction: down, and in toward him.
      const dw = [0.25, -0.92, 0.3];
      const nick = h(Math.floor(i / 3), 1, 1, 494) > 0.86 ? 0.9 : 0;
      for (let v = 0; v <= w - nick; v += 0.5) {
        const q = [p[0] + dw[0] * v, p[1] + dw[1] * v, p[2] + dw[2] * v];
        const edge = v > w - 2.2;
        const back = v < 1.6;
        const fuller = !back && !edge && Math.abs(v - w * 0.38) < 0.7;
        R.ell(q, thick * (edge ? 0.6 : back ? 1.25 : 1), (x, y, z) => {
          if (edge) return v > w - 1 ? 0xf2ece0 : C.edge;
          if (back) return IRON_R[1 + (Math.floor(i / 5) & 1)];
          if (fuller) return IRON_R[1];
          return rustIron(x, y, z, 2, 2.6);
        });
      }
    });
  }

  // ---------------------------------------------------------------- the burning flail, in his left hand
  R.own('AL2');
  R.cap(FLAIL.grip, FLAIL.tip, 1.6, 1.4, (x, y, z) => wood(x, y, z));
  R.own('flail');
  R.cap(FLAIL.tip, FLAIL.head0, 0.8, 0.8, (x, y, z, t) => (frac(t * 6) < 0.5 ? C.twine : C.twineLo));
  R.cap(FLAIL.head0, FLAIL.head1, 3.6, 4.2, (x, y, z, t, u) => {
    const f = frac(t * 3.2);
    if (u > 0.86 + 0.14 * Math.sqrt(Math.sin(f * Math.PI))) return null;
    if (f < 0.12) return twine(x, y, z);
    return t > 0.62 ? (h(x / 1.5, y / 1.5, z / 1.5, 501) > 0.5 ? C.char : C.ember) : strawC(x, z, y, 2.6, 5);
  });
  // Its burning end: flames licking up round the bundle, all glow.
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const b = [FLAIL.head1[0] + Math.cos(a) * 3, FLAIL.head1[1] + 1, FLAIL.head1[2] + Math.sin(a) * 3];
    R.cap(b, [b[0] + Math.cos(a) * 2.2, b[1] + 5 + (k % 3), b[2] + Math.sin(a) * 2.2], 1.4, 0.3, (x, y, z, t) => fire(0.3 + t * 0.6), [1, 1, 1], true);
  }
  R.ell([FLAIL.head1[0], FLAIL.head1[1] - 0.5, FLAIL.head1[2]], [3.6, 1.6, 3.6], (x, y, z, t, u) => fire(0.3 + u * 0.5), true);

  // ---------------------------------------------------------------- the gourd head
  R.own('head');
  {
    const [cx, cy, cz] = GOURD.c;
    // Ribbed, hollow, the flame inside showing through the carving.
    R.ell(GOURD.c, GOURD.r, (x, y, z, t, u) => {
      const a = Math.atan2(x - cx, z - cz);
      const k = 0.93 + 0.07 * (Math.cos(a * 8) * 0.5 + 0.5);
      if (u > k || u < k - 0.2) return null;
      return gourdShell(x, y, z);
    });
    // The flame inside lights the hollow: a glowing lining just inside the rind, seen through every cut.
    R.ell(GOURD.c, GOURD.r, (x, y, z, t, u) => {
      const a = Math.atan2(x - cx, z - cz);
      const k = 0.93 + 0.07 * (Math.cos(a * 8) * 0.5 + 0.5);
      if (u >= k - 0.2 || u < k - 0.34) return null;
      // Hottest behind the eyes and the grin: two coals and a furnace mouth.
      const fy = (y - cy) * FACE_C - (z - cz) * FACE_S;
      const eye = Math.min(Math.hypot(x - cx - 5.4, fy - 2.6), Math.hypot(x - cx + 5.4, fy - 2.6));
      return eye < 1.3 ? C.flameCore : eye < 3.2 ? C.flameHi : fy > 6.5 || fy > -1 ? C.flame : fy > -3 ? C.flameHi : C.flameCore;
    }, true);
    R.ell([cx, cy - 1, cz], [7.6, 6, 6.6], (x, y, z, t, u) => fire(0.1 + u * 0.4), true);
    // Flames licking up out of the eyes.
    for (const s of [-1, 1]) {
      R.cap(faceAt(s * 5.4, 3, 9.6), faceAt(s * 6.6, 8, 12.4), 1.5, 0.3, (x, y, z, t) => fire(0.2 + t * 0.7), [1, 1, 1], true);
      R.cap(faceAt(s * 4.2, 2.4, 10), faceAt(s * 3.4, 5.8, 11.8), 1, 0.3, (x, y, z, t) => fire(0.3 + t * 0.6), [1, 1, 1], true);
    }
    // The dried stalk on top, curling, poking out under the hat brim at the back.
    R.cap([cx, cy + 9, cz - 1], [cx + 1, cy + 11, cz - 6], 1.6, 1.2, C.stalk);
    R.cap([cx + 1, cy + 11, cz - 6], [cx + 3, cy + 10, cz - 10], 1.2, 0.6, C.stalkHi);
    // A withered vine and two leaves trailing from the stalk down the back of the gourd.
    R.cap([cx + 2, cy + 9.5, cz - 8], [cx + 6, cy + 2, cz - 11.5], 0.7, 0.6, C.stalk);
    R.ell([cx + 7, cy + 1, cz - 11], [2.6, 2, 1], (x, y) => (y > cy + 1 ? C.stalkHi : C.stalk));
    R.ell([cx - 4, cy + 6, cz - 10.5], [2.4, 1.8, 1], (x, y) => (y > cy + 6 ? 0x8a7a3a : 0x6a5a26));
  }
  // ---------------------------------------------------------------- the hat
  R.own('hat');
  {
    const hc = HAT.c;
    // The brim: broad felt, tattered and holed, riding up at the front and drooping over the shoulders.
    for (let z = -23; z <= 23; z++)
      for (let x = -23; x <= 23; x++) {
        const r = Math.hypot(x + 0.5, z + 0.5);
        const a = Math.atan2(x + 0.5, z + 0.5);
        const f = Math.max(0, Math.cos(a));
        // Shorter at the front, where it is turned up.
        const edge = HAT.brim - f * f * 3.6 - h(Math.floor(a * 6), 1, 1, 511) * 3.6 * (1 - f * 0.6) - (h(Math.floor(a * 6), 2, 1, 511) > 0.8 ? 3 * (1 - f) : 0);
        if (r > edge) continue;
        if (r > 11 && f < 0.3 && h(Math.floor(x / 3), 0, Math.floor(z / 3), 512) > 0.95) continue;
        const y = hc[1] - brimDrop(a, r);
        const ring = Math.floor(r / 3.4);
        let top = r > edge - 1.4 ? HAT_R[4] : ramp(HAT_R, 2.2 + (ring & 1) * 0.9 + (h(Math.floor(a * 4), ring, 1, 513) - 0.5) * 1.2);
        // What a hunter sees of him from above is this brim: a stitched hem, and patches sewn on in his own colours.
        const patch = (x0, x1, z0, z1, pal) => {
          if (x < x0 || x > x1 || z < z0 || z > z1) return;
          top = x === x0 || x === x1 || z === z0 || z === z1 ? ((x + z) & 1 ? C.twineHi : C.stitch) : pal[(Math.floor(x / 2) + Math.floor(z / 2)) & 1];
        };
        patch(10, 16, -6, 1, [MUSTARD_R[1], MUSTARD_R[2]]);
        patch(-9, -3, -18, -12, [PATCH_R[1], PATCH_R[2]]);
        patch(-18, -13, -9, -4, [SACK_R[4], SACK_R[5]]);
        // The underside takes the light of the face: fire-lit felt over his brow, falling off to the hem.
        let under = r > edge - 1.4 ? HAT_R[2] : HAT_R[0];
        if (f > 0.25 && r > 6) {
          const lit = f * (1 - Math.max(0, (r - 9) / (edge - 9)) * 0.75);
          under = lit > 0.8 ? 0xf09234 : lit > 0.6 ? 0xc86c20 : lit > 0.4 ? 0x94481a : lit > 0.25 ? 0x62301a : under;
        }
        R.set(hc[0] + x, y - 0.9, hc[2] + z, under);
        R.set(hc[0] + x, y, hc[2] + z, HAT_R[1]);
        R.set(hc[0] + x, y + 0.9, hc[2] + z, top);
      }
    // A harvest wreath round the foot of the crown: ears of wheat laid heads-out on the brim, rose hips between.
    for (let k = 0; k < 22; k++) {
      const a = (k / 22) * Math.PI * 2 + 0.14;
      // Not where the feathers and the wheat spray stand, nor under the nest.
      if (Math.abs(a - 4.75) < 0.42 || Math.abs(a - 2.55) < 0.36) continue;
      const at = (r, up) => [hc[0] + Math.sin(a) * r, hc[1] - brimDrop(a, r) + up, hc[2] + Math.cos(a) * r];
      R.cap(at(10.6, 1.7), at(12.2, 1.7), 0.55, 0.55, C.husk);
      R.cap(at(12.2, 1.7), at(14.6 + (k % 3) * 0.5, 1.7), 0.85, 0.55, (x, y, z, t) => (t > 0.8 ? C.grainHi : k & 1 ? C.grain : C.husk));
      if (k % 5 === 1) R.ell(at(11.4, 2.2), [1, 1, 1], () => 0xb8301c);
    }
    // The crown: tall, crooked, creased where it has folded over, its point flopped back; a rust-red band with crow
    // feathers and a spray of dry wheat in it, and a mustard patch sewn on the front.
    const H = 24;
    for (let y = -3; y <= H; y += 0.5) {
      const t = Math.max(0, y) / H;
      const rr = lerp(10.6, 2.6, t ** 0.85) * (1 - 0.16 * Math.exp(-(((t - 0.52) / 0.07) ** 2)));
      const ox = Math.sin(t * 2.4) * 3.2 * t;
      const oz = -(t ** 2.2) * 13;
      const oy = 112.6 + y - t ** 3 * 5;
      R.ell([hc[0] + ox, oy, hc[2] + oz], [rr, 0.9, rr * 0.94], (xx, yy, zz) => {
        const a = Math.atan2(xx - hc[0] - ox, zz - hc[2] - oz);
        if (y >= 1.5 && y <= 5) return y > 4.2 ? PATCH_R[3] : y < 2.2 ? PATCH_R[0] : ramp(PATCH_R, 1.5 + (h(Math.floor(a * 5), 1, 1, 524) > 0.5 ? 0.6 : 0));
        if (y > 7 && y < 13 && Math.abs(a - 0.5) < 0.42) return y > 12 || y < 8 || Math.abs(a - 0.5) > 0.34 ? ((Math.floor(y * 2 + a * 9) & 1) ? C.twineHi : HAT_R[1]) : MUSTARD_R[1 + (h(Math.floor(a * 9), Math.floor(y / 2), 1, 525) > 0.6 ? 1 : 0)];
        const fold = Math.sin(a * 5 + y * 0.35);
        return ramp(HAT_R, 2.2 + fold * 1.1 + (Math.abs(t - 0.52) < 0.05 ? -1.2 : 0) + (t > 0.9 ? 1 : 0));
      });
    }
    tuft(R, [hc[0] + 1.6, 131, hc[2] - 13], [0.2, 0.3, -1], 6, 5, 50, 0.6);
    for (const [dx, len, lean] of [[-3, 15, 0.25], [0, 18, 0.05], [3, 13, -0.2]]) {
      const b0 = [hc[0] - 9.5 + Math.abs(dx) * 0.2, 115, hc[2] + 2 + dx];
      const b1 = [hc[0] - 15 + Math.abs(dx) * 0.3, 115 + len, hc[2] - 2 + dx + lean * 12];
      R.cap(b0, b1, 1.7, 0.5, (x, y, z, t, u) => (t < 0.12 ? 0xd8d0c0 : u < 0.35 ? 0x5a5a8a : t > 0.8 ? C.crowSheen : (Math.floor(t * 14) & 1) ? C.crow : C.crowHi), [0.45, 1, 1]);
    }
    for (let k = 0; k < 7; k++) {
      const e = [hc[0] - 14 - k * 0.5, 123 + k * 0.9, hc[2] + 9 - k * 0.9];
      R.cap([hc[0] - 9.5, 115, hc[2] + 5], e, 0.5, 0.5, C.husk);
      R.ell(e, [0.9, 2, 0.9], (x, y) => (y > e[1] ? C.grainHi : C.grain));
    }
    // A crow's nest of twigs on the back of the brim.
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      const r = 4 + h(k, 2, 2, 523) * 1.5;
      const ny = 111.4 - brimDrop(Math.atan2(9, -14), 16.6);
      R.cap([9 + Math.cos(a) * r, ny + (k % 3) * 0.6, -11 + Math.sin(a) * r], [9 + Math.cos(a + 0.6) * r, ny + 0.5 + (k % 2), -11 + Math.sin(a + 0.6) * r], 0.6, 0.5, WOOD_R[1 + (k % 4)]);
    }
    for (const [ex, ez] of [[8, -11], [10.2, -10]]) R.ell([ex, 112.2 - brimDrop(Math.atan2(9, -14), 16.6), ez], [1.1, 1.4, 1.1], () => 0xcfe0d8);
  }

  // ---------------------------------------------------------------- the legs
  for (const Lg of LEGS) {
    const { s } = Lg;
    const hip = SX(LEG.hip, s);
    const kn = SX(LEG.knee, s);
    const an = SX(LEG.ankle, s);
    R.own(`${Lg.id}1`);
    // The thigh: a fat bundle of straw, bound every few hands with twine.
    bound(R, hip, kn, 8, 6.8, 3, 7 + s, 2.6);
    // A woven wicker knee-cop, rimmed, straw bursting out at the side of it.
    R.ell(kn, 6.9, (x, y, z) => weave(Math.atan2(z - kn[2], x - kn[0]) * 7.5, y, 2.4, 4.2, 3.4));
    R.ell([kn[0], kn[1], kn[2] + 4.6], [4.2, 4.2, 3.4], (x, y, z, t, u) => (u > 0.78 ? WICKER_R[5] : weave(x * 1.4, y, 2, 3, 4)));
    tuft(R, [kn[0] + s * 5, kn[1] + 2, kn[2] + 2], [s * 0.8, 0.4, 0.5], 6, 5.5, 30 + s, 0.8);
    R.own(`${Lg.id}2`);
    // The shin: straw, with ragged slate trouser cloth tied off below the knee.
    bound(R, kn, an, 6.2, 5.4, 3, 9 + s, 2.4);
    R.cap(kn, lerp3(kn, an, 0.34), 6.7, 6.3, (x, y, z, t, u) => {
      if (u < 0.8) return null;
      const strip = Math.floor(Math.atan2(z - kn[2], x - kn[0]) * 4);
      if (t > 0.62 + h(strip, s, 1, 532) * 0.38) return null;
      return t > 0.5 && t < 0.6 ? twine(x, y, z) : ramp(COAT_R, 2.4 + (strip & 1) * 1.2 - (t > 0.8 ? 1.4 : 0));
    });
    // The foot: a splayed broom of straw, bound at the ankle, its bristles on the ground.
    R.ell([an[0], an[1] + 1, an[2]], [6, 4, 6], (x, y, z) => twine(x, y, z, Math.floor(y / 1.3) & 1 ? 2.6 : 1.4));
    for (let k = 0; k < 11; k++) {
      const a = -0.9 + (k / 10) * 1.8;
      const l = 10.5 + h(k, s, 1, 531) * 4.5;
      const e = [an[0] + Math.sin(a) * l * 0.8, 0.7, an[2] + Math.cos(a) * l + 2];
      const tone = 2 + (k % 3);
      R.cap([an[0] + Math.sin(a) * 2.5, 3.5, an[2] + Math.cos(a) * 2.5], e, 2, 0.8, (x, y, z, t) => STRAW_R[clampi(tone + (t > 0.7 ? 1 : t < 0.25 ? -1 : 0), 0, 5)]);
    }
    for (let k = 0; k < 5; k++) {
      const a = Math.PI - 0.6 + (k / 4) * 1.2;
      R.cap([an[0], 3, an[2]], [an[0] + Math.sin(a) * 7, 0.7, an[2] + Math.cos(a) * 7], 1.5, 0.7, STRAW_R[1 + (k % 3)]);
    }
  }

  // Char where the fire has licked the wicker round the front of the cage, and the odd ember in it.
  const [fx0, fy0, fz0] = CAGE.c;
  R.paint((x, y, z, col, owner, gx, gy, gz) => {
    if (owner !== 'chest') return null;
    const d = Math.hypot((x - fx0) / 17, (y - fy0) / 18.5, (z - fz0) / 13.5);
    if (d > 1.08 || z < fz0 + 4) return null;
    const r = h(gx / 2, gy / 2, gz / 2, 541);
    if (r > 0.95 && R.exposed(gx, gy, gz)) {
      R.tintG(gx, gy, gz, C.ember, true);
      return null;
    }
    return r > 0.88 ? char(x, y, z) : null;
  });
  return R;
}

const GRIM_SPEC = [
  { id: 'body', parent: null, pivot: [0, 48, 0] },
  { id: 'coatB', parent: 'body', pivot: [0, 55, -12] },
  { id: 'coatL', parent: 'body', pivot: [13, 55, 0] },
  { id: 'coatR', parent: 'body', pivot: [-13, 55, 0] },
  { id: 'chest', parent: 'body', pivot: [0, 55, -1] },
  { id: 'fire', parent: 'chest', pivot: [0, 70, 1] },
  { id: 'bale', parent: 'chest', pivot: [0, 77, -21] },
  { id: 'head', parent: 'chest', pivot: [0, 93, 3] },
  { id: 'hat', parent: 'head', pivot: [0, 112, 3] },
  ...ARMS.flatMap((A) => [
    { id: `${A.id}1`, parent: 'chest', pivot: SX(ARM.shoulder, A.s) },
    { id: `${A.id}2`, parent: `${A.id}1`, pivot: SX(ARM.elbow, A.s) },
  ]),
  { id: 'scythe', parent: 'AR2', pivot: HAND_R },
  { id: 'flail', parent: 'AL2', pivot: FLAIL.tip },
  ...LEGS.flatMap((L) => [
    { id: `${L.id}1`, parent: 'body', pivot: SX(LEG.hip, L.s) },
    { id: `${L.id}2`, parent: `${L.id}1`, pivot: SX(LEG.knee, L.s) },
  ]),
];

// ------------------------------------------------------------------------------------------------ crows

/** A crow: perched (wings folded) or flying (wings as their own parts, spread). */
function sculptCrow(flying) {
  const R = new Rig(-14, -4, -8, 14, 8, 8, 1);
  // Seen from above against a dark floor: a blue sheen down the crown and the back, a paler nape, a bone beak.
  const feather = (x, y, z) => (y > 0.9 && Math.abs(x) < 1 ? (z > 2.2 ? C.crowSheen : (Math.floor(z * 0.9 + 9) & 1) ? C.crowSheen : C.crowHi) : h(x / 1.5, y / 1.5, z / 1.5, 551) > 0.72 ? C.crowHi : y > 1.2 && h(x, y, z, 552) > 0.6 ? C.crowSheen : C.crow);
  R.own('body');
  R.ell([0, 0, 0], [2, 1.9, 3.4], feather);
  R.ell([0, 1.3, 3.2], [1.6, 1.6, 1.6], feather);
  R.cap([0, 1.2, 4.4], [0, 0.6, 6.6], 0.8, 0.2, (x, y, z) => (y > 0.9 || z > 5.6 ? 0x9a9080 : C.beak));
  for (const s of [-1, 1]) R.set(s * 1.2, 1.8, 3.9, C.crowEye, true);
  // A fanned tail.
  for (let k = -2; k <= 2; k++) R.cap([0, 0, -2.8], [k * 0.9, -0.4 + Math.abs(k) * 0.1, -7], 0.7, 0.4, (x, y, z) => (k % 2 ? C.crowLo : C.crow));
  if (!flying) {
    for (const s of [-1, 1]) {
      R.ell([s * 1.8, 0.2, -0.6], [0.8, 1.6, 3.2], (x, y, z) => (y > 0.8 && z < -1.4 && z > -2.6 ? 0x5a5a8a : h(x, y, z, 554) > 0.6 ? C.crowLo : C.crowHi));
      R.cap([s * 0.8, -1.6, 0.4], [s * 0.9, -3.6, 0.8], 0.4, 0.3, C.beak);
    }
  } else {
    for (const s of [-1, 1]) {
      R.own(s > 0 ? 'WL' : 'WR');
      for (let k = 0; k < 5; k++) {
        const l = 7 + k * 1.2 - (k > 3 ? 1.5 : 0);
        R.cap([s * 1.2, 0.4, 1.2 - k * 0.8], [s * (1.2 + l), 0.8 - k * 0.1, -0.6 - k * 1.1], 1, 0.35, (x, y, z, t) => (t > 0.8 ? C.crowLo : t > 0.36 && t < 0.5 ? 0x5a5a8a : k === 0 ? C.crowSheen : k % 2 ? C.crowHi : C.crow));
      }
    }
  }
  return R;
}
const CROW_SPEC_PERCH = [{ id: 'body', parent: null, pivot: [0, 0, 0] }];
const CROW_SPEC_FLY = [
  { id: 'body', parent: null, pivot: [0, 0, 0] },
  { id: 'WL', parent: 'body', pivot: [1.2, 0.4, 0] },
  { id: 'WR', parent: 'body', pivot: [-1.2, 0.4, 0] },
];

let perchKind = null;
let flyKind = null;
let crowMat = null;
/** A crow to perch on Grimthresh or to wheel round him. Flying crows have `wings` to flap. */
export function buildCrow(flying = false) {
  if (flying && !flyKind) flyKind = makeKind(sculptCrow(true), CROW_SPEC_FLY, S, { cullGlow: true });
  if (!flying && !perchKind) perchKind = makeKind(sculptCrow(false), CROW_SPEC_PERCH, S, { cullGlow: true });
  crowMat ||= toonMaterial({ vertexColors: true });
  const { root, groups } = instantiate(flying ? flyKind : perchKind, crowMat);
  return { root, wings: flying ? [{ g: groups.WL, side: 1 }, { g: groups.WR, side: -1 }] : [] };
}

let grimKind = null;
export function buildGrimthresh() {
  if (!grimKind) grimKind = makeKind(sculptGrimthresh(), GRIM_SPEC, S, { greedy: true });
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(grimKind, mat);
  // Two crows perched on him (the hat brim and the left shoulder), and four wheeling round his hat.
  const perched = [
    { at: g.hat, pos: [-13, 113.4 - brimDrop(Math.atan2(-13, 4), 13.6), 7], yaw: 0.7, base: HAT.c },
    { at: g.chest, pos: [21, 100.2, -2], yaw: 1.4, base: [0, 55, -1] },
  ].map((c) => {
    const crow = buildCrow(false);
    crow.root.position.set((c.pos[0] - c.base[0]) * S, (c.pos[1] - c.base[1]) * S, (c.pos[2] - c.base[2]) * S);
    crow.root.rotation.y = c.yaw;
    crow.root.scale.setScalar(1.25);
    c.at.add(crow.root);
    return { g: crow.root, yaw: c.yaw, y: crow.root.position.y };
  });
  const wheel = Array.from({ length: 4 }, (_, i) => {
    const crow = buildCrow(true);
    crow.root.scale.setScalar(1.35);
    root.add(crow.root);
    return { g: crow.root, wings: crow.wings, phase: (i / 4) * Math.PI * 2, r: 2.9 + (i % 2) * 1.3, y: 6.4 + i * 0.3, speed: 0.55 + i * 0.08 };
  });
  const parts = {
    body: g.body,
    chest: g.chest,
    fire: g.fire,
    bale: g.bale,
    head: g.head,
    hat: g.hat,
    coat: [{ g: g.coatB, side: 0 }, { g: g.coatL, side: 1 }, { g: g.coatR, side: -1 }],
    // side: +1 left, -1 right. Each: upper arm, forearm.
    arms: ARMS.map((A) => ({ a: g[`${A.id}1`], b: g[`${A.id}2`], side: A.s })),
    scythe: g.scythe,
    flail: g.flail,
    legs: LEGS.map((L) => ({ u: g[`${L.id}1`], l: g[`${L.id}2`], side: L.s })),
    perched,
    wheel,
  };
  return { root, mat, parts, tris: grimKind.tris };
}

/** A blazing hay bale for the bale throw: the same bale he carries, with fire licking off it. */
let baleKind = null;
export function buildBale() {
  if (!baleKind) {
    const R = new Rig(-12, -11, -8, 12, 15, 8, 1);
    R.own('body');
    baleBlock(R, -10, -9, -5.5, 10, 9, 5.5, true);
    for (let k = 0; k < 10; k++) {
      const x = -8 + h(k, 1, 1, 562) * 16;
      const z = -4 + h(k, 2, 1, 562) * 8;
      R.cap([x, 7.5, z], [x + (h(k, 3, 1, 562) - 0.5) * 2, 11 + (k % 3) * 1.5, z], 1.4, 0.3, (xx, yy, zz, t) => fire(0.3 + t * 0.6), [1, 1, 1], true);
    }
    baleKind = makeKind(R, [{ id: 'body', parent: null, pivot: [0, 0, 0] }], S, { cullGlow: true });
  }
  crowMat ||= toonMaterial({ vertexColors: true });
  return instantiate(baleKind, crowMat).root;
}

// ------------------------------------------------------------------------------------------------ Strawling

const SLEGS = [
  { id: 'L', s: 1 },
  { id: 'R', s: -1 },
];
/** How many voxels the Strawling's head is carved in per design unit: the face is small, so it is cut finer than the body. */
const SK = 1.25;
const COAT_RED = [0x3e1610, 0x5a2218, 0x7a3222, 0x96462e, 0xb25e3e];
const SHEAD = { c: [0, 27, 0.6], r: [5.3, 5.2, 4.9] };
/** The front of the Strawling's sack head at (x, y). */
const faceZ = (x, y) => SHEAD.c[2] + SHEAD.r[2] * Math.sqrt(Math.max(0, 1 - (x / SHEAD.r[0]) ** 2 - ((y - SHEAD.c[1]) / SHEAD.r[1]) ** 2));

/**
 * A Strawling: a child-sized scarecrow of straw and sackcloth. Its head is a stuffed sack tied off at the neck, with
 * two mismatched bone buttons for eyes (an ember behind each), a patch over the brow and a grin sewn shut in black
 * twine; it wears a crooked scrap of a hat and a ragged barn-red coat over a sackcloth belly, straw bursting from
 * the collar, the cuffs and the knees, and has a sickle for each hand.
 */
function sculptStrawling() {
  const RB = new Rig(-15, -1, -11, 15, 26, 13, 1);
  const RH = new Rig(-10, 20, -9, 10, 41, 10, SK);
  let R = RB;
  const sack = (x, y, z, lvl = 3.4) => ramp(SACK_R, lvl + (h(x / 3, y / 3, z / 3, 601) - 0.5) * 1.2);
  const red = (x, y, z, fold = 0, lvl = 2) => ramp(COAT_RED, lvl + fold * 1.2 + (h(x / 3, y / 4, z / 3, 611) - 0.5) * 0.9);
  R.own('body');
  // A stake up through the middle, showing below the coat and behind the neck.
  R.cap([0, 2, -1.8], [0, 24, -2.6], 0.9, 0.9, (x, y, z) => wood(x, y, z));
  // The belly: a sack stuffed fat with straw, a seam of cross-stitches down it and a twine belt.
  R.ell([0, 16, 0], [5.2, 6.6, 4.2], (x, y, z) => sack(x, y, z, 3 + (y - 16) * 0.18));
  for (let y = 11.5; y < 20; y += 0.25) R.stamp([Math.sin(y * 3.2) * 0.45, y, 4], [0.34, 0.2, 2.4], C.stitch);
  for (let y = 12; y < 20; y += 1.6) R.stamp([0, y, 4], [1, 0.3, 2.4], C.stitch);
  // A patch sewn on the belly, stitched round in pale twine.
  for (let y = 13; y <= 16.4; y += 0.33) for (let x = 1.6; x <= 4; x += 0.33) R.stamp([x, y, 3.4], [0.3, 0.3, 2.6], x < 1.9 || x > 3.7 || y < 13.3 || y > 16.1 ? (Math.floor((x + y) * 3) & 1 ? C.twineHi : C.stitch) : MUSTARD_R[1 + (Math.floor(x + y) & 1)]);
  // The coat: barn red gone ragged, open down the front, a turned-up collar, its skirt in tatters round the knees.
  R.ell([0, 16.6, -0.2], [6.3, 7, 5.2], (x, y, z, t, u) => {
    if (u < 0.8) return null;
    if (z > 1 && Math.abs(x) < 2.6 + (18 - y) * 0.12) return null;
    if (y > 22.4) return null;
    const a = Math.atan2(x, z);
    const fold = Math.sin(a * 7 + y * 0.3);
    if (z > 1 && Math.abs(x) < 3.5 + (18 - y) * 0.12) return COAT_RED[4];
    return red(x, y, z, fold, 2 + (y > 20 ? 0.8 : 0));
  });
  for (let k = 0; k < 13; k++) {
    const a = (k / 13) * Math.PI * 2 + 0.2;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) - Math.PI / 2) < 0.42) continue;
    const len = 3 + h(k, 1, 1, 604) * 4;
    const p0 = [Math.cos(a) * 5.6, 12, Math.sin(a) * 4.6 - 0.2];
    const p1 = [Math.cos(a) * 7, 12 - len, Math.sin(a) * 5.8 - 0.2];
    const tone = (k * 7) % 3;
    R.cap(p0, p1, 1.3, 0.7, (x, y, z, t) => (t > 0.86 ? CHAR_R[2] : COAT_RED[clampi(tone + (t < 0.3 ? 1 : 0), 0, 4)]), [1, 1, 1]);
  }
  R.cap([-5.4, 12.6, 0], [5.4, 12.6, 0], 0.75, 0.75, (x, y, z) => twine(x, y, z, 2.6), [1, 1, 6.2]);
  for (let a = 0; a < 6.3; a += 0.04) R.ell([Math.sin(a) * 6.3, 12.6 + Math.sin(a * 2) * 0.3, Math.cos(a) * 5.2 - 0.2], 0.6, () => (Math.floor(a * 12) & 1 ? TWINE_R[3] : TWINE_R[1]));
  R.ell([-1.6, 12.4, 5], 1, () => TWINE_R[3]);
  R.cap([-1.6, 12, 5.1], [-2.4, 8.6, 5.6], 0.5, 0.45, (x, y, z, t) => (t > 0.8 ? C.strawPale : C.twine));
  // A patch on the back of the coat.
  for (let y = 15; y <= 19; y += 0.33) for (let x = -3.4; x <= 0.4; x += 0.33) R.stamp([x, y, -4.6], [0.3, 0.3, 1.6], x < -3.1 || x > 0.1 || y < 15.3 || y > 18.7 ? (Math.floor((x + y) * 3) & 1 ? C.twineHi : C.stitch) : COAT_R[3 + (Math.floor(x * 0.7 + y) & 1)]);
  // Straw bursting out of the collar in a ruff, and out from under the coat.
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2;
    const p0 = [Math.cos(a) * 3, 21.6, Math.sin(a) * 2.6];
    const l = 2.6 + h(k, 3, 1, 612) * 2;
    R.cap(p0, [Math.cos(a) * (3 + l), 22 + h(k, 4, 1, 612) * 1.6, Math.sin(a) * (2.6 + l * 0.9)], 0.9, 0.6, (x, y, z, t) => STRAW_R[clampi(2 + (k % 3) + (t > 0.6 ? 1 : 0), 0, 5)]);
  }
  tuft(R, [0, 10, 0.6], [0, -1, 0.3], 6, 4.4, 41, 0.7);
  R = RH;
  R.own('head');
  // A stuffed sack for a head, lumpy, tied off at the neck with a gathered frill of sacking below the twine.
  R.ell(SHEAD.c, SHEAD.r, (x, y, z) => sack(x, y, z, 3.4 + (y - 27) * 0.3));
  R.ell([2.6, 29.4, -1], [3.2, 2.6, 3.4], (x, y, z) => sack(x, y, z, 4.4));
  R.ell([-3, 25, 0.4], [2.6, 2.4, 3.6], (x, y, z) => sack(x, y, z, 2.8));
  R.ell([0, 22.2, 0.5], [2.7, 1, 2.5], (x, y, z) => twine(x, y, z, Math.floor(Math.atan2(z, x) * 5) & 1 ? 2.8 : 1.4));
  // The seam of the sack, sewn up over the crown and down the back.
  for (let a = -0.3; a < 3.5; a += 0.03) R.stamp([0.3, 27 + Math.sin(a) * 5.2, 0.6 + Math.cos(a) * 4.9], [0.36, 0.5, 0.5], Math.floor(a * 9) & 1 ? C.stitch : SACK_R[1]);
  // A slate patch over the brow, stitched round.
  for (let y = 28.6; y <= 31; y += 0.33) for (let x = -4; x <= -0.6; x += 0.33) R.stamp([x, y, faceZ(x, y)], [0.3, 0.3, 1.2], x < -3.7 || x > -0.9 || y > 30.7 || y < 28.9 ? (Math.floor((x + y) * 3) & 1 ? C.twineHi : C.stitch) : COAT_R[3 + (Math.floor(x + y * 0.6) & 1)]);
  // Two mismatched bone buttons for eyes, sewn on with a cross of black thread, an ember alight behind the holes.
  for (const [ex, ey, er] of [[-2.2, 27.4, 1.55], [2.3, 27.1, 1.25]]) {
    const ez = faceZ(ex, ey);
    // The ember behind each button lights the sacking round it: a coal-red ring a hunter can see from across a floor.
    R.ell([ex, ey, ez + 0.1], [er + 0.45, er + 0.45, 0.7], () => 0xc8340a, true);
    R.ell([ex, ey, ez + 0.5], [er, er, 0.7], (x, y) => (Math.hypot(x - ex, y - ey) > er - 0.5 ? C.buttonLo : y > ey + 0.3 ? 0xfaf2de : C.button));
    for (const [hx, hy] of [[-0.42, 0], [0.42, 0]]) R.ell([ex + hx, ey + hy, ez + 0.9], [0.42, 0.42, 0.7], () => C.flameHi, true);
    R.ell([ex - er * 0.45, ey + er * 0.5, ez + 1], [0.34, 0.34, 0.5], () => 0xffffff);
  }
  // The grin: sewn shut in black twine from cheek to cheek, a stitch across it every other voxel, turned up at the
  // ends. Painted voxel by voxel on the front of the sack so the stitches stay one voxel wide.
  const front = (x, y, col) => {
    const gx = Math.floor(x * SK);
    const gy = Math.floor(y * SK);
    for (let gz = Math.ceil(10 * SK); gz >= 0; gz--)
      if (R.has(gx, gy, gz)) {
        R.tintG(gx, gy, gz, col);
        return;
      }
  };
  for (let i = -4; i <= 3; i++) {
    const x = (i + 0.5) / SK;
    const y = 24 + (x / 3) ** 2 * 1.6;
    front(x, y, C.stitch);
    if (i & 1) front(x, y + 1 / SK, SACK_R[1]);
    else front(x, y - 1 / SK, SACK_R[5]);
  }
  // A stub of a nose: a knot of twine.
  R.ell([0.2, 25.8, faceZ(0.2, 25.8) + 0.2], [0.6, 0.6, 0.6], () => TWINE_R[3]);
  // Straw poking out at the ears and the neck.
  tuft(R, [4.4, 26, -0.6], [1, 0.3, -0.2], 6, 3.6, 42, 0.55);
  tuft(R, [-4.4, 25.5, -0.6], [-1, 0.2, -0.2], 6, 3.6, 43, 0.55);
  // A scrap of a hat, pushed back on the sack: the torn brim turned up at the front so the face shows from above,
  // its hem stitched in pale twine and a mustard patch sewn on it; a crooked crown with a red band and a crow feather.
  for (let a = 0; a < Math.PI * 2; a += 0.03) {
    const f = Math.max(0, Math.cos(a));
    const edge = 7 - f * f * 1.2 - h(Math.floor(a * 3.2), 1, 1, 606) * 2.2 * (1 - f * 0.5);
    const hem = (Math.floor(a * 9) & 1) === 0;
    const patch = a > 1.9 && a < 2.8;
    for (let r = 0; r <= edge; r += 0.4) {
      const y = 31.2 - (r / 7) ** 2 * (1.6 * Math.sin(a) ** 2 + 1.4 * Math.max(0, -Math.cos(a)) - 1.5 * f) + r * Math.cos(a) * 0.16 + f * f * Math.max(0, (r - 3) / 4) ** 2 * 1.7;
      R.ell([Math.sin(a) * r, y, 0.2 + Math.cos(a) * r], [0.5, 0.42, 0.5], () => {
        if (r > edge - 0.9) return HAT_R[4];
        if (hem && r > edge - 2.1 && r <= edge - 1.3) return C.twineHi;
        if (patch && r > 3.6 && r < edge - 1.6) return a < 2 || a > 2.7 || r < 4.1 ? C.stitch : MUSTARD_R[1 + (Math.floor(r * 1.4) & 1)];
        return ramp(HAT_R, 2 + (Math.floor(r / 1.6) & 1) + (h(Math.floor(a * 3), Math.floor(r / 1.6), 2, 607) > 0.6 ? 1 : 0));
      });
    }
  }
  for (let y = 0; y <= 8; y += 0.3) {
    const t = y / 8;
    const rr = lerp(3.9, 1.2, t ** 0.9);
    R.ell([Math.sin(t * 2) * 1.6 * t, 31.4 + y - t ** 3 * 1.6, 0.2 - t * t * 4.4], [rr, 0.5, rr], (x, yy, z) => (y > 0.8 && y < 2.6 ? (y > 2.1 ? COAT_RED[4] : COAT_RED[2 + (Math.floor(Math.atan2(x, z) * 4) & 1)]) : ramp(HAT_R, 2.4 + Math.sin(Math.atan2(x, z) * 4 + y * 0.6) * 1.1 + (t > 0.85 ? 1 : 0))));
  }
  R.cap([-3.4, 32.4, 0.8], [-5.6, 38.6, -1.2], 0.9, 0.35, (x, y, z, t) => (t < 0.14 ? 0xd8d0c0 : t > 0.75 ? C.crowSheen : Math.floor(t * 9) & 1 ? C.crow : C.crowHi), [0.5, 1, 1]);
  R = RB;
  // Arms: straw in ragged red sleeves, bound at the wrist, ending in a sickle each.
  for (const s of [-1, 1]) {
    R.own(s > 0 ? 'AL' : 'AR');
    const sh = [s * 4.6, 19.5, 0];
    const wr = [s * 9.4, 12.6, 2.2];
    R.cap(sh, wr, 1.5, 1.25, (x, y, z, t) => (frac(t * 4) < 0.16 ? twine(x, y, z) : strawC(x, z, y, 2.8, 8)));
    R.cap(sh, lerp3(sh, wr, 0.66), 2.5, 2.1, (x, y, z, t, u) => {
      if (u < 0.55) return null;
      const strip = Math.floor(Math.atan2(z, y - 16) * 2.6);
      if (t > 0.72 + h(strip, s, 1, 613) * 0.28) return null;
      return red(x, y, z, Math.sin(t * 13), 2.2 + (t < 0.2 ? 0.8 : 0) - (t > 0.85 ? 1.2 : 0));
    });
    R.ell(sh, 2.8, (x, y, z, t, u) => (u < 0.6 ? null : red(x, y, z, 0, 3)));
    R.ell(lerp3(sh, wr, 0.92), 1.7, (x, y, z) => twine(x, y, z, Math.floor(y * 1.6) & 1 ? 2.8 : 1.4));
    tuft(R, lerp3(sh, wr, 0.7), [s * 0.5, -0.5, 0.5], 5, 3, 44 + s, 0.7);
    sickle(R, [s * 9.4, 12.4, 2.8], [0, -0.3, 1], [s * 0.6, 0.6, 0], 0.72, 609 + s);
  }
  for (const L of SLEGS) {
    const { s } = L;
    R.own(`${L.id}leg`);
    // Bundled straw legs: a sackcloth patch at the knee, twine ties, a splayed broom for a foot.
    bound(R, [s * 2.3, 10.5, 0], [s * 2.9, 1.8, 0.6], 2.1, 1.7, 3, 11 + s, 2.6);
    R.ell([s * 2.6, 6.4, 1.2], [1.6, 1.7, 1.3], (x, y, z, t, u) => (u > 0.72 ? ((Math.floor((x + y) * 2.4) & 1) ? C.stitch : C.twineHi) : sack(x, y, z, 2.6)));
    R.ell([s * 2.9, 1.9, 0.6], [2, 1.2, 2], (x, y, z) => twine(x, y, z, 2.4));
    for (let k = 0; k < 5; k++) {
      const a = -1 + k * 0.5;
      R.cap([s * 2.9, 1.6, 0.6], [s * 2.9 + Math.sin(a) * 3.2, 0.45, 0.6 + Math.cos(a) * 3.8], 0.85, 0.45, (x, y, z, t) => STRAW_R[clampi(2 + (k % 3) + (t > 0.7 ? 1 : 0), 0, 5)]);
    }
    for (let k = 0; k < 2; k++) R.cap([s * 2.9, 1.6, 0.6], [s * 2.9 + (k - 0.5) * 2, 0.45, -1.8], 0.8, 0.5, STRAW_R[1 + k]);
  }
  return { body: RB, head: RH };
}

const STRAWLING_SPEC = [
  { id: 'body', parent: null, pivot: [0, 11, 0] },
  { id: 'head', parent: 'body', pivot: [0, 22, 0] },
  { id: 'AL', parent: 'body', pivot: [4.6, 19.5, 0] },
  { id: 'AR', parent: 'body', pivot: [-4.6, 19.5, 0] },
  { id: 'Lleg', parent: 'body', pivot: [2, 10.5, 0] },
  { id: 'Rleg', parent: 'body', pivot: [-2, 10.5, 0] },
];

let strawKind = null;
let strawHeadKind = null;
export function buildStrawling() {
  if (!strawKind) {
    const rigs = sculptStrawling();
    strawKind = makeKind(rigs.body, STRAWLING_SPEC, S, { greedy: true });
    strawHeadKind = makeKind(rigs.head, [{ ...STRAWLING_SPEC[1], parent: null }], S, { greedy: true });
  }
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(strawKind, mat);
  // The head is cut from its own, finer block: its meshes hang on the body's head joint.
  for (const mesh of [...instantiate(strawHeadKind, mat).groups.head.children]) g.head.add(mesh);
  const parts = {
    body: g.body,
    head: g.head,
    arms: [{ g: g.AL, side: 1 }, { g: g.AR, side: -1 }],
    legs: SLEGS.map((L) => ({ g: g[`${L.id}leg`], side: L.s })),
  };
  return { root, mat, parts, tris: strawKind.tris + strawHeadKind.tris };
}
