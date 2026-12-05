import * as THREE from 'three';
import { hash3, jitter, mix } from '../engine/voxel.js';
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
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
const frac = (v) => v - Math.floor(v);
const lerp = (a, b, t) => a + (b - a) * t;

const STRAWS = [C.straw, C.strawMid, C.straw, C.strawHi, C.strawLo, C.strawMid, C.straw, C.strawPale];
const COATS = [C.coat, C.coatMid, C.coat, C.coatLo, C.coatMid, C.coat];
const IRONS = [C.iron, C.ironMid, C.iron, C.ironLo];
const RUSTS = [C.rust, C.rustHi, C.rust, C.rustLo];

/** Straw: strands running along the bundle, old gold, pale at the tips, with the odd rotten stalk. */
function straw(x, y, z, seed = 0) {
  if (h(x / 1.3, y / 7, z / 1.3, 201 + seed) < 0.07) return jitter(C.strawRot, 0.06, h(x, y, z, 202));
  return jitter(pick(STRAWS, h(x / 1.2, y / 9, z / 1.2, 203 + seed)), 0.07, h(x, y, z, 204));
}
/** Straw on a bundle running along any line: streaks keyed on the bundle's own `t` and `u`. */
const strawT = (x, y, z, t, seed = 0) => jitter(pick(STRAWS, h(x * 0.8 + z * 0.6, t * 6, y * 0.3, 205 + seed)), 0.07, h(x, y, z, 206));
const twine = (x, y, z) => jitter(h(x, y, z, 211) > 0.7 ? C.twineHi : C.twine, 0.05, h(x, y, z, 212));
/** Over-and-under wicker: withies in rows `row` tall, crossing every `cell`; a dark gap between rows. */
function weave(u, v, x, y, z, row = 2.2, cell = 5) {
  const r = Math.floor(v / row);
  const fv = frac(v / row);
  if (fv < 0.15) return jitter(C.wickerLo, 0.05, h(x, y, z, 221));
  const over = (Math.floor((u + (r & 1) * cell * 0.5) / cell) & 1) === 0;
  return jitter(over ? (fv > 0.62 ? C.wickerHi : C.wickerMid) : C.wicker, 0.06, h(x, y, z, 222));
}
/** The coat: oiled canvas with creases, sewn-on patches of rust red and faded green, stitched round. */
function coat(x, y, z) {
  const px = Math.floor((x + 60) / 9);
  const py = Math.floor((y + 4) / 11);
  const pz = Math.floor((z + 60) / 9);
  const ph = h(px, py, pz, 301);
  if (ph > 0.84 || ph < 0.07) {
    const fx = frac((x + 60) / 9);
    const fy = frac((y + 4) / 11);
    if (fx < 0.12 || fy < 0.1 || fx > 0.9) return jitter(C.twineLo, 0.04, h(x, y, z, 302));
    return jitter(ph > 0.84 ? (h(x, y, z, 303) > 0.7 ? C.patchHi : C.patch) : C.patchGreen, 0.05, h(x, y, z, 304));
  }
  const crease = Math.abs(Math.sin(x * 0.55 + z * 0.4 + Math.sin(y * 0.18) * 1.6)) < 0.16;
  return jitter(crease ? C.coatLo : pick(COATS, h(x / 2, y / 3, z / 2, 305)), 0.06, h(x, y, z, 306));
}
/** Rusted iron, pitted: rust blooms over grey iron. */
function rustIron(x, y, z, seed = 0) {
  const r = h(x / 2, y / 2, z / 2, 311 + seed);
  return jitter(r > 0.55 ? pick(RUSTS, h(x, y, z, 312)) : pick(IRONS, h(x, y, z, 313)), 0.06, h(x, y, z, 314));
}
const wood = (x, y, z) => jitter(pick([C.wood, C.woodHi, C.wood, C.woodLo], h(x / 1.5, y / 4, z / 1.5, 321)), 0.05, h(x, y, z, 322));
const char = (x, y, z) => jitter(h(x, y, z, 331) > 0.6 ? C.charHi : C.char, 0.06, h(x, y, z, 332));
/** Fire: white-gold at the heart, through orange to deep ember red at the edge. */
const fire = (d) => (d < 0.3 ? C.flameCore : d < 0.55 ? C.flameHi : d < 0.8 ? C.flame : d < 0.92 ? C.ember : C.emberLo);

/** A chain of tapered capsules through `pts` with radii `rs`; fn sees t as 0..1 along the whole chain. */
function chain(R, pts, rs, fn, squash, glow = false) {
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) R.cap(pts[i], pts[i + 1], rs[i], rs[i + 1], (x, y, z, t, u) => fn(x, y, z, (i + t) / n, u), squash, glow);
}

/** A tuft of loose straw bursting out of a seam: thin stalks fanning from `p` around direction `d`. */
function tuft(R, p, d, n, len, seed) {
  const L = Math.hypot(...d) || 1;
  const f = d.map((v) => v / L);
  for (let i = 0; i < n; i++) {
    const r1 = h(i, seed, 1, 341) - 0.5;
    const r2 = h(i, seed, 2, 342) - 0.5;
    const r3 = h(i, seed, 3, 343) - 0.5;
    const l = len * (0.6 + h(i, seed, 4, 344) * 0.6);
    const e = [p[0] + (f[0] + r1 * 0.9) * l, p[1] + (f[1] + r2 * 0.9) * l - l * 0.12, p[2] + (f[2] + r3 * 0.9) * l];
    R.cap(p, e, 0.55, 0.25, (x, y, z, t) => (t > 0.7 ? C.strawPale : t > 0.35 ? C.strawHi : C.straw));
  }
}

/** A sickle: a short wooden handle and a crescent of rusted iron with a bright worn edge. */
function sickle(R, base, dir, side, size = 1, seed = 1) {
  const L = Math.hypot(...dir) || 1;
  const f = dir.map((v) => v / L);
  const hEnd = base.map((v, k) => v + f[k] * 5 * size);
  R.cap(base, hEnd, 1.1 * size, 0.9 * size, wood);
  R.ell(hEnd, 1.2 * size, (x, y, z) => twine(x, y, z));
  // The crescent bends round toward `side`.
  const n = 26;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * Math.PI * 1.05;
    const r = 7 * size;
    const p = [0, 1, 2].map((k) => hEnd[k] + f[k] * Math.sin(a) * r + side[k] * (1 - Math.cos(a)) * r * 0.9);
    const w = (1 - t) * 1.6 * size + 0.4;
    R.ell(p, [w, w, w], (x, y, z, tt, u) => (u > 0.7 && t > 0.15 ? jitter(C.edge, 0.06, h(x, y, z, seed)) : rustIron(x, y, z, seed)));
  }
}

/** A pitchfork tine driven through: a long iron spike, rust at the root, bright at the point. */
function tine(R, a, b, r = 1.1) {
  R.cap(a, b, r, 0.25, (x, y, z, t) => (t > 0.85 ? C.edge : t > 0.5 ? jitter(C.ironHi, 0.06, h(x, y, z, 351)) : rustIron(x, y, z, 352)));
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

/** The gourd's carved face, in face coordinates (fx across, fy up from the gourd's middle): true is cut through. */
function carved(fx, fy) {
  // Two slanted triangle eyes, points up, angled in toward the nose like a scowl.
  for (const s of [-1, 1]) {
    const ex = fx - s * 5.2;
    const ey = fy - 2.2;
    const lean = ey - s * ex * 0.35;
    if (lean > -2.2 && lean < 2.6 && Math.abs(ex) < 3.6 - (lean + 2.2) * 0.62) return true;
  }
  // The nose, a small triangle.
  if (fy > -1.8 && fy < 0.8 && Math.abs(fx) < (0.8 - fy) * 0.75) return true;
  // The grin: a wide jagged crescent with three teeth.
  const smile = -4.2 + (fx / 9) ** 2 * 3.2;
  if (Math.abs(fx) < 9 && fy < smile + 1.2 && fy > smile - 2.4 + (fx / 9) ** 2 * 1.2) {
    const tooth = [-4.5, 0, 4.5].some((tx) => Math.abs(fx - tx) < 1.1) && fy > smile - 0.2;
    const fang = [-2.2, 2.2].some((tx) => Math.abs(fx - tx) < 0.9) && fy < smile - 1.2;
    return !tooth && !fang;
  }
  return false;
}

/** The voxel colour of the gourd shell at a design position, or null where the face is cut through. */
function gourdShell(x, y, z, u) {
  const [cx, cy, cz] = GOURD.c;
  const a = Math.atan2(x - cx, z - cz);
  const rib = Math.cos(a * 8) * 0.5 + 0.5;
  const fx = x - cx;
  const fy = y - cy;
  if (z > cz + 6 && carved(fx, fy)) return null;
  // The cut edges show the pale flesh of the rind.
  if (z > cz + 6 && (carved(fx + 0.7, fy) || carved(fx - 0.7, fy) || carved(fx, fy + 0.7) || carved(fx, fy - 0.7))) return jitter(C.gourdRind, 0.05, h(x, y, z, 401));
  if (rib < 0.12) return jitter(C.gourdLo, 0.05, h(x, y, z, 402));
  const blotch = h(x / 3, y / 3, z / 3, 403);
  const c = blotch > 0.88 ? C.strawLo : rib > 0.75 ? (y > cy + 4 ? C.gourdHi : C.gourdMid) : C.gourd;
  return jitter(u > 0.97 && y > cy + 6 ? mix(c, C.gourdHi, 0.3) : c, 0.05, h(x, y, z, 404));
}

function sculptGrimthresh() {
  const R = new Rig(-86, -1, -40, 50, 128, 48, 1);

  // ---------------------------------------------------------------- the hips: a basket of woven wicker
  R.own('body');
  R.ell([0, 49, 0], [14, 8.5, 10.5], (x, y, z) => weave(Math.atan2(z, x) * 12, y, x, y, z));
  // A rope belt with a knot, a bunch of dried gourds and a rusted sickle hung from it.
  R.cap([-14.5, 55.5, 0], [14.5, 55.5, 0], 1.4, 1.4, (x, y, z) => twine(x, y, z), [1, 1, 8]);
  for (let a = 0; a < 6.3; a += 0.05) R.set(Math.sin(a) * 15.3, 55.5 + Math.sin(a * 7) * 0.4, Math.cos(a) * 11.4, twine(a * 9, 55, 0));
  R.ell([4, 55, 11.5], 2, (x, y, z) => twine(x, y, z));
  for (const [x, y, z, r] of [[8, 50, 12.5, 2.6], [10.5, 47.5, 11, 2.2], [6, 47, 13.2, 1.9]]) {
    R.ell([x, y, z], [r, r * 1.15, r], (xx, yy, zz) => (Math.cos(Math.atan2(xx - x, zz - z) * 6) > 0.6 ? C.gourdLo : yy > y + r * 0.4 ? C.strawHi : C.gourdMid));
    R.cap([x, y + r, z], [x, y + r + 3, z - 0.5], 0.5, 0.4, C.stalk);
  }
  sickle(R, [-12, 55, 9], [0, -1, 0.2], [-1, 0, 0.3], 0.9, 361);
  tuft(R, [0, 42, 6], [0, -1, 0.5], 8, 7, 1);
  tuft(R, [-8, 43, 5], [-0.3, -1, 0.4], 6, 6, 2);

  // ---------------------------------------------------------------- the coat tails, hanging from the waist
  // A flared skirt of canvas from the belt to below the knee, cut into tattered ribbons and open at the front.
  const tails = (y, ang) => {
    if (Math.abs(ang) < 0.62) return null;
    if (Math.abs(ang) > Math.PI - 1.1) return 'coatB';
    return ang > 0 ? 'coatL' : 'coatR';
  };
  for (let y = 15; y <= 56; y++) {
    const t = (56 - y) / 41;
    const r = lerp(15.8, 21, t);
    const steps = Math.ceil(r * 2 * Math.PI * 1.6);
    for (let k = 0; k < steps; k++) {
      const ang = (k / steps) * Math.PI * 2 - Math.PI;
      const part = tails(y, ang);
      if (!part) continue;
      // Ribbons: strips of varying length, and holes burned through here and there.
      const strip = Math.floor((ang + Math.PI) / 0.21);
      const bottom = 15 + h(strip, 1, 2, 411) * 13 + (Math.abs(ang) < 1.2 ? 4 : 0);
      if (y < bottom) continue;
      const hole = h(Math.floor(ang * 5), Math.floor(y / 4), 3, 412) > 0.93;
      if (hole) continue;
      for (const dr of [0, 0.9]) {
        const x = Math.sin(ang) * (r + dr);
        const z = Math.cos(ang) * (r + dr) * 0.86 - 1;
        R.own(part);
        const edge = y < bottom + 1.2 || h(Math.floor(ang * 5), Math.floor((y + 1) / 4), 3, 412) > 0.93;
        R.set(x, y, z, edge ? char(x, y, z) : coat(x, y, z));
      }
    }
  }

  // ---------------------------------------------------------------- the torso: spine, cage, coat
  R.own('chest');
  // The spine: a thick wicker column up the back.
  R.cap([0, 54, -7], [0, 93, -5], 5, 4.2, (x, y, z) => weave(x * 3, y, x, y, z, 2, 4));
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
          if (d > 1.06 || d < 0.9) continue;
          const ang = Math.atan2(x + 0.5 - cx, z + 0.5 - cz);
          const front = Math.cos(ang) > 0.25;
          // Ribs: hoops round the cage every five units; staves: meridians crossing them.
          const ribV = frac((y + 0.5 - cy + 40) / 5.2);
          const rib = ribV < (front ? 0.28 : 0.42);
          const stave = frac((ang + Math.PI) / (Math.PI * 2) * (front ? 8 : 16)) < (front ? 0.09 : 0.22);
          // The sternum: a broad woven plate down the front with the ribs bent into it.
          const sternum = front && Math.abs(x + 0.5 - cx) < 1.8 && y < cy + 8;
          if (!rib && !stave && !sternum) continue;
          const u = ang * 14;
          R.set(x, y, z, sternum ? weave(y * 2, x * 2, x, y, z, 1.6, 3) : weave(u, y, x, y, z, 2.6, 4));
        }
  }
  // The coat over the shoulders and round the back and sides, open down the front over the cage.
  {
    const cc = [0, 75, 0];
    const rr = [19.6, 21, 15.6];
    for (let z = -18; z <= 18; z++)
      for (let y = 54; y <= 97; y++)
        for (let x = -22; x <= 22; x++) {
          const dx = (x + 0.5 - cc[0]) / rr[0];
          const dy = (y + 0.5 - cc[1]) / rr[1];
          const dz = (z + 0.5 - cc[2]) / rr[2];
          const d = Math.sqrt(dx * dx + Math.max(0, dy) ** 2 * 0.9 + dz * dz);
          if (d > 1 || d < 0.87) continue;
          if (y + 0.5 > cc[1] + rr[1] * 0.95) continue;
          // The front hangs open: a gap that widens toward the bottom, with lapels folded back.
          const gap = 11.5 + (78 - y) * 0.2;
          if (z > 2 && Math.abs(x + 0.5) < gap) continue;
          const lapel = z > 2 && Math.abs(x + 0.5) < gap + 2.6;
          // Holes burned through, edged in char, and the odd glowing ember in them near the fire.
          const hole = h(Math.floor(x / 3), Math.floor(y / 3), Math.floor(z / 3), 421) > 0.975 && y > 58 && y < 90;
          if (hole) continue;
          const singed = h(Math.floor(x / 3), Math.floor((y + 1) / 3), Math.floor(z / 3), 421) > 0.975 || h(Math.floor((x + 1) / 3), Math.floor(y / 3), Math.floor(z / 3), 421) > 0.975;
          if (singed) {
            R.set(x, y, z, h(x, y, z, 422) > 0.8 ? C.ember : char(x, y, z), h(x, y, z, 422) > 0.8);
            continue;
          }
          R.set(x, y, z, lapel ? jitter(C.coatHi, 0.05, h(x, y, z, 423)) : coat(x, y, z));
        }
  }
  // A turned-up collar and a knotted sackcloth scarf round the neck, straw bursting out of both.
  R.ell([0, 93, 1], [11, 3.2, 9], (x, y, z, t, u) => (u < 0.55 ? null : jitter(h(x, y, z, 431) > 0.5 ? C.sack : C.sackHi, 0.05, h(x, y, z, 432))));
  R.ell([-3, 91.5, 10], [2.6, 2.4, 2], (x, y, z) => jitter(C.sackLo, 0.05, h(x, y, z, 433)));
  R.cap([-3, 90, 10.5], [-5, 82, 13], 1.8, 1.2, (x, y, z) => jitter(C.sack, 0.05, h(x, y, z, 434)), [1, 1, 0.5]);
  R.cap([-2, 90, 10.5], [1, 83.5, 12.5], 1.6, 1, (x, y, z) => jitter(C.sackHi, 0.05, h(x, y, z, 435)), [1, 1, 0.5]);
  for (const s of [-1, 1]) {
    R.cap([s * 9, 91, -2], [s * 11, 97, -4], 3, 2, (x, y, z) => coat(x, y, z), [1, 1, 0.6]);
    tuft(R, [s * 10, 93, 4], [s * 0.6, 0.8, 0.3], 7, 6, 10 + s);
  }
  // Wicker shoulder yokes under the coat.
  for (const s of [-1, 1]) R.ell([s * 18, 89, -1], [7, 5.5, 7], (x, y, z, t, u) => (u > 0.85 ? coat(x, y, z) : weave(z * 3, y, x, y, z)));
  // The hay bale strapped across the back, its own part so he can tear it free and hurl it.
  R.own('bale');
  R.box(-9, 69, -26, 9, 85, -16, (x, y, z) => {
    if (Math.abs(Math.abs(x) - 5) < 0.8) return twine(x, y, z);
    const end = x < -8 || x > 8;
    return end ? jitter(h(x, y, z, 441) > 0.6 ? C.strawLo : C.straw, 0.07, h(x, y, z, 442)) : straw(x, y * 0.3, z * 3, 3);
  });
  for (let k = 0; k < 14; k++) {
    const x = -8.5 + h(k, 1, 1, 443) * 17;
    const y = 69 + h(k, 2, 1, 443) * 16;
    R.cap([x, y, -26], [x + (h(k, 3, 1, 443) - 0.5) * 3, y - 1.5, -28.5], 0.5, 0.25, C.strawHi);
  }
  R.own('chest');
  for (const s of [-1, 1]) R.cap([s * 5, 85, -16], [s * 9, 93, -8], 0.9, 0.9, (x, y, z) => twine(x, y, z));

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
    R.ell([cx, cy - 13, cz], [11, 3.4, 8.5], (x, y, z, t, u) => (h(x, y, z, 451) > 0.6 ? C.ember : C.char), false);
  }

  // ---------------------------------------------------------------- the arms
  for (const A of ARMS) {
    const { s } = A;
    const sh = SX(ARM.shoulder, s);
    const el = SX(ARM.elbow, s);
    const wr = SX(ARM.wrist, s);
    R.own(`${A.id}1`);
    // A coat sleeve over a straw arm, ragged at the elbow with straw bursting out of the cuff.
    R.cap(sh, el, 7, 6, (x, y, z, t, u) => (u < 0.7 ? straw(x, y, z) : coat(x, y, z)));
    R.ell(sh, 7.2, (x, y, z, t, u) => (u < 0.75 ? null : coat(x, y, z)));
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const len = 2 + h(k, s, 1, 461) * 4;
      const dir = [el[0] - sh[0], el[1] - sh[1], el[2] - sh[2]];
      const L = Math.hypot(...dir);
      const f = dir.map((v) => v / L);
      const p = [el[0] + Math.cos(a) * 6, el[1] + f[1] * 1.5, el[2] + Math.sin(a) * 6];
      R.cap(p, [p[0] + f[0] * len, p[1] + f[1] * len, p[2] + f[2] * len], 1.2, 0.6, (x, y, z) => (h(k, s, 2, 462) > 0.7 ? char(x, y, z) : coat(x, y, z)));
    }
    R.own(`${A.id}2`);
    tuft(R, el, [s * 0.3, -0.4, 0.8], 10, 7, 20 + s);
    // The forearm: a bundle of straw bound in twine, a woven wicker bracer round the middle.
    R.cap(el, wr, 5, 4, (x, y, z, t) => (frac(t * 5) < 0.14 ? twine(x, y, z) : strawT(x, y, z, t, 1)));
    const mid = [0, 1, 2].map((k) => lerp(el[k], wr[k], 0.48));
    R.cap([0, 1, 2].map((k) => lerp(el[k], wr[k], 0.32)), [0, 1, 2].map((k) => lerp(el[k], wr[k], 0.62)), 5.8, 5.4, (x, y, z) => weave(Math.atan2(z - mid[2], x - mid[0]) * 8, y, x, y, z, 1.8, 3.4));
    // The hand: a knot of twine and five twig fingers.
    R.ell(wr, 3.8, (x, y, z) => (h(x, y, z, 471) > 0.4 ? twine(x, y, z) : straw(x, y, z)));
    const fingers = s > 0
      ? [[3, -6, 4], [1, -7, 6], [-1, -7, 5], [-2.5, -5.5, 3], [3.5, -3, 6]]
      : [[-3, -2, 6], [-1, -1, 7.5], [1, -1.5, 7], [2.5, -3, 5], [-3.5, -5, 3]];
    fingers.forEach(([fx, fy, fz], i) => {
      const k1 = [wr[0] + fx * s * 0.6, wr[1] + fy * 0.6, wr[2] + fz * 0.6];
      const k2 = [wr[0] + fx * s, wr[1] + fy, wr[2] + fz];
      R.cap(wr, k1, 1.3, 1, (x, y, z) => wood(x, y, z));
      R.cap(k1, k2, 1, 0.45, (x, y, z, t) => (t > 0.8 ? C.woodLo : wood(x, y, z)));
      void i;
    });
    if (s < 0) {
      // Right forearm: two rusted sickles lashed along the outside, blades sweeping back.
      sickle(R, [0, 1, 2].map((k) => lerp(el[k], wr[k], 0.2) + [s * 4.5, 0, -2][k]), [s * 0.3, 0.6, -0.8], [s * 1, 0.2, 0], 1.25, 481);
      sickle(R, [0, 1, 2].map((k) => lerp(el[k], wr[k], 0.7) + [s * 4.5, 0, -1.5][k]), [s * 0.4, 0.5, -0.8], [s * 1, -0.1, -0.2], 1.1, 482);
    } else {
      // Left forearm: pitchfork tines driven clean through it, bristling out the back and the top.
      for (const [tt, dx, dy, dz, l] of [[0.25, 0.6, 0.5, -0.8, 13], [0.45, 0.8, 0.2, -0.6, 15], [0.65, 0.5, 0.7, -0.5, 11]]) {
        const p = [0, 1, 2].map((k) => lerp(el[k], wr[k], tt));
        tine(R, [p[0] - dx * 4, p[1] - dy * 4, p[2] - dz * 4], [p[0] + dx * l, p[1] + dy * l, p[2] + dz * l], 1.1);
      }
    }
  }
  // Tines through the left shoulder too, and a crow perch of twigs on it.
  R.own('chest');
  tine(R, [14, 84, 2], [28, 101, -10], 1.3);
  tine(R, [16, 86, -4], [24, 104, -18], 1.2);
  R.cap([14, 94, 3], [27, 95, -6], 1, 0.8, wood);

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
    chain(R, pts, pts.map((p, i) => (i === 0 ? 1.4 : 1.9)), (x, y, z, t) => (Math.abs(t - 0.38) < 0.05 || Math.abs(t - 0.7) < 0.03 ? twine(x, y, z) : wood(x, y, z)));
    // The two nibs, the upper one sticking out to the side.
    const nib = pts[8];
    R.cap(nib, [nib[0] - 4, nib[1] + 1, nib[2] + 4], 1.2, 1, wood);
    // An iron ferrule at the top where the blade is bolted on, and a corn dolly hanging from it on a twist of twine.
    const top = pts[12];
    R.cap([top[0], top[1] - 4, top[2] - 0.8], [top[0], top[1] + 1, top[2]], 2.6, 2.6, (x, y, z) => rustIron(x, y, z, 1));
    R.cap([top[0] + 1, top[1] - 3, top[2] + 2], [top[0] + 2, top[1] - 10, top[2] + 3], 0.5, 0.5, (x, y, z) => twine(x, y, z));
    R.ell([top[0] + 2, top[1] - 13, top[2] + 3], [1.8, 3.4, 1.8], (x, y, z) => straw(x, y, z, 7));
    R.ell([top[0] + 2, top[1] - 9.5, top[2] + 3], 1.3, (x, y, z) => C.strawPale);
    // The blade: a long curved crescent of rusted iron sweeping out from the top, its width hanging down and in,
    // a bright honed edge along its underside and a hooked point.
    const spine = [top, [-46, 106, 31], [-60, 103, 33], [-72, 97, 29], [-80, 89, 21], [-82, 83, 13]];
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
      const w = 8.5 * (1 - t ** 1.35) + 0.6;
      const thick = lerp(1.8, 0.7, t);
      // Width direction: down, and in toward him.
      const dw = [0.25, -0.92, 0.3];
      for (let v = 0; v <= w; v += 0.5) {
        const q = [p[0] + dw[0] * v, p[1] + dw[1] * v, p[2] + dw[2] * v];
        const edge = v > w - 1.3;
        const back = v < 1.2;
        R.ell(q, thick * (edge ? 0.6 : 1), (x, y, z) => {
          if (edge) return jitter(h(x, y, z, 491) > 0.85 ? C.ironHi : C.edge, 0.05, h(x, y, z, 492));
          if (back) return jitter(C.ironLo, 0.05, h(x, y, z, 493));
          return rustIron(x, y, z, 2);
        });
      }
    });
  }

  // ---------------------------------------------------------------- the burning flail, in his left hand
  R.own('AL2');
  R.cap(FLAIL.grip, FLAIL.tip, 1.4, 1.2, wood);
  R.own('flail');
  R.cap(FLAIL.tip, FLAIL.head0, 0.7, 0.7, (x, y, z, t) => (frac(t * 6) < 0.5 ? C.twine : C.twineLo));
  R.cap(FLAIL.head0, FLAIL.head1, 3.3, 3.8, (x, y, z, t) => (frac(t * 3.2) < 0.18 ? twine(x, y, z) : t > 0.65 ? (h(x, y, z, 501) > 0.5 ? C.char : C.ember) : straw(x, y, z, 5)), [1, 1, 1], false);
  // Its burning end: flames licking up round the bundle, all glow.
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const b = [FLAIL.head1[0] + Math.cos(a) * 3, FLAIL.head1[1] + 1, FLAIL.head1[2] + Math.sin(a) * 3];
    R.cap(b, [b[0] + Math.cos(a) * 2.2, b[1] + 5 + (k % 3), b[2] + Math.sin(a) * 2.2], 1.4, 0.3, (x, y, z, t) => fire(0.3 + t * 0.6), [1, 1, 1], true);
  }
  R.ell([FLAIL.head1[0], FLAIL.head1[1] - 0.5, FLAIL.head1[2]], [3.4, 1.6, 3.4], (x, y, z, t, u) => fire(0.3 + u * 0.5), true);

  // ---------------------------------------------------------------- the gourd head
  R.own('head');
  {
    const [cx, cy, cz] = GOURD.c;
    // Ribbed, hollow, the flame inside showing through the carving.
    R.ell(GOURD.c, GOURD.r, (x, y, z, t, u) => {
      const a = Math.atan2(x - cx, z - cz);
      const k = 0.94 + 0.06 * (Math.cos(a * 8) * 0.5 + 0.5);
      if (u > k || u < k - 0.2) return null;
      return gourdShell(x, y, z, u);
    });
    // The flame inside lights the hollow: a glowing lining just inside the rind, seen through every cut.
    R.ell(GOURD.c, GOURD.r, (x, y, z, t, u) => {
      const a = Math.atan2(x - cx, z - cz);
      const k = 0.94 + 0.06 * (Math.cos(a * 8) * 0.5 + 0.5);
      if (u >= k - 0.2 || u < k - 0.34) return null;
      return y > cy + 2 ? C.flame : y > cy - 3 ? C.flameHi : C.flameCore;
    }, true);
    R.ell([cx, cy - 1, cz], [7.6, 6, 6.6], (x, y, z, t, u) => fire(0.1 + u * 0.4), true);
    // Flames licking up out of the eyes.
    for (const s of [-1, 1]) {
      R.cap([cx + s * 5.2, cy + 2.6, cz + 9.6], [cx + s * 5.8, cy + 6.4, cz + 11.6], 1.3, 0.3, (x, y, z, t) => fire(0.2 + t * 0.7), [1, 1, 1], true);
      R.cap([cx + s * 4.2, cy + 2.2, cz + 10], [cx + s * 3.6, cy + 5.2, cz + 11.4], 0.9, 0.25, (x, y, z, t) => fire(0.3 + t * 0.6), [1, 1, 1], true);
    }
    // The dried stalk on top, curling, poking out under the hat brim at the back.
    R.cap([cx, cy + 9, cz - 1], [cx + 1, cy + 11, cz - 6], 1.6, 1.2, C.stalk);
    R.cap([cx + 1, cy + 11, cz - 6], [cx + 3, cy + 10, cz - 10], 1.2, 0.6, C.stalkHi);
  }
  // ---------------------------------------------------------------- the hat
  R.own('hat');
  {
    const hc = [0, 112, 3];
    // The brim: broad, drooping, tattered and holed, lower at the front where it shades the eyes.
    for (let z = -20; z <= 20; z++)
      for (let x = -20; x <= 20; x++) {
        const r = Math.hypot(x + 0.5, z + 0.5);
        const a = Math.atan2(x + 0.5, z + 0.5);
        const edge = 18.5 - h(Math.floor(a * 7), 1, 1, 511) * 3.4 - Math.max(0, Math.cos(a)) * 4;
        if (r > edge) continue;
        if (r > 8 && h(Math.floor(x / 2), 0, Math.floor(z / 2), 512) > 0.95) continue;
        const droop = (r / 19) ** 2 * (3.4 - Math.cos(a) * 4.2) + Math.sin(a * 3) * 0.4;
        const y = hc[1] - droop;
        const col = r > edge - 1 ? C.hatLo : h(x, 0, z, 513) > 0.85 ? C.hatHi : C.hat;
        R.set(hc[0] + x, y, hc[2] + z, jitter(col, 0.05, h(x, 1, z, 514)));
        R.set(hc[0] + x, y + 0.9, hc[2] + z, jitter(r < edge - 1 ? C.hat : C.hatLo, 0.05, h(x, 2, z, 515)));
      }
    // The crown: tall, dented on top, a twine band with crow feathers and a spray of dry wheat in it.
    for (let y = 112; y <= 125; y++)
      for (let z = -11; z <= 11; z++)
        for (let x = -11; x <= 11; x++) {
          const t = (y - 112) / 13;
          const rr = lerp(9.8, 8.2, t) + Math.sin(Math.atan2(x, z) * 3 + y * 0.3) * 0.4;
          const d = Math.hypot(x + 0.5, (z + 0.5) * 1.12);
          if (d > rr) continue;
          const dent = y > 122 - Math.abs(x + 0.5) * 0.45;
          if (dent) continue;
          if (d < rr - 1.4 && y < 123.5 - Math.abs(x + 0.5) * 0.45) continue;
          const band = y >= 113 && y <= 115;
          R.set(hc[0] + x, y, hc[2] + z, band ? twine(x, y, z) : jitter(h(x, y, z, 521) > 0.8 ? C.hatHi : C.hat, 0.05, h(x, y, z, 522)));
        }
    for (const [dx, len, lean] of [[-2, 11, 0.2], [0, 13, 0.05], [2, 10, -0.15]]) {
      R.cap([hc[0] - 9 + dx * 0.3, 113, hc[2] + 3 + dx], [hc[0] - 12 + dx * 0.4, 113 + len, hc[2] + 1 + dx + lean * 10], 0.9, 0.3, (x, y, z, t) => (t > 0.8 ? C.crowSheen : C.crow));
    }
    for (let k = 0; k < 6; k++) R.cap([hc[0] - 9, 113, hc[2] - 2 + k * 0.6], [hc[0] - 13 - k * 0.6, 120 + k, hc[2] - 6 + k * 1.2], 0.45, 0.35, (x, y, z, t) => (t > 0.75 ? C.grainHi : C.husk));
    // A crow's nest of twigs on the back of the brim.
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      const r = 4 + h(k, 2, 2, 523) * 1.5;
      R.cap([7 + Math.cos(a) * r, 110 + (k % 3) * 0.6, -10 + Math.sin(a) * r], [7 + Math.cos(a + 0.6) * r, 110.5 + (k % 2), -10 + Math.sin(a + 0.6) * r], 0.6, 0.5, wood);
    }
  }

  // ---------------------------------------------------------------- the legs
  for (const L of LEGS) {
    const { s } = L;
    const hip = SX(LEG.hip, s);
    const kn = SX(LEG.knee, s);
    const an = SX(LEG.ankle, s);
    R.own(`${L.id}1`);
    // The thigh: a fat bundle of straw, bound every few hands with twine.
    R.cap(hip, kn, 6.8, 5.6, (x, y, z, t) => (frac(t * 4) < 0.13 ? twine(x, y, z) : strawT(x, y, z, t, 2)));
    // A woven wicker knee.
    R.ell(kn, 5.9, (x, y, z) => weave(Math.atan2(z - kn[2], x - kn[0]) * 9, y, x, y, z, 1.8, 3.2));
    tuft(R, [kn[0] + s * 4, kn[1] + 2, kn[2] + 2], [s * 0.8, 0.4, 0.5], 6, 5, 30 + s);
    R.own(`${L.id}2`);
    // The shin: straw, ragged trouser cloth tied off below the knee.
    R.cap(kn, an, 5.2, 4.6, (x, y, z, t) => (t < 0.32 ? (t > 0.26 ? twine(x, y, z) : coat(x, y + 40, z)) : frac(t * 4) < 0.12 ? twine(x, y, z) : strawT(x, y, z, t, 3)));
    // The foot: a splayed broom of straw, bound at the ankle, its bristles on the ground.
    R.ell([an[0], an[1] + 1, an[2]], [5, 3.6, 5], (x, y, z) => twine(x, y, z));
    for (let k = 0; k < 11; k++) {
      const a = -0.9 + (k / 10) * 1.8;
      const l = 9 + h(k, s, 1, 531) * 4;
      const e = [an[0] + Math.sin(a) * l * 0.75, 0.6, an[2] + Math.cos(a) * l + 2];
      R.cap([an[0] + Math.sin(a) * 2.5, 3.5, an[2] + Math.cos(a) * 2.5], e, 1.6, 0.6, (x, y, z, t) => (t > 0.7 ? C.strawPale : straw(x, y, z, 4)));
    }
    for (let k = 0; k < 5; k++) {
      const a = Math.PI - 0.6 + (k / 4) * 1.2;
      R.cap([an[0], 3, an[2]], [an[0] + Math.sin(a) * 6, 0.6, an[2] + Math.cos(a) * 6], 1.2, 0.5, (x, y, z) => straw(x, y, z, 6));
    }
  }

  // Char where the fire has licked the wicker round the front of the cage, and the odd ember in it.
  const [fx0, fy0, fz0] = CAGE.c;
  R.paint((x, y, z, col, owner, gx, gy, gz) => {
    if (owner !== 'chest') return null;
    const d = Math.hypot((x - fx0) / 17, (y - fy0) / 18.5, (z - fz0) / 13.5);
    if (d > 1.08 || z < fz0 + 4) return null;
    const r = h(gx / 2, gy / 2, gz / 2, 541);
    if (r > 0.94 && R.exposed(gx, gy, gz)) {
      R.tintG(gx, gy, gz, C.ember, true);
      return null;
    }
    return r > 0.78 ? char(x, y, z) : null;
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
  const feather = (x, y, z) => jitter(h(x, y, z, 551) > 0.75 ? C.crowHi : h(x, y, z, 552) > 0.9 ? C.crowSheen : C.crow, 0.05, h(x, y, z, 553));
  R.own('body');
  R.ell([0, 0, 0], [2, 1.9, 3.4], feather);
  R.ell([0, 1.3, 3.2], [1.6, 1.6, 1.6], feather);
  R.cap([0, 1.2, 4.4], [0, 0.6, 6.6], 0.8, 0.2, C.beak);
  for (const s of [-1, 1]) R.set(s * 1.2, 1.8, 3.9, C.crowEye, true);
  // A fanned tail.
  for (let k = -2; k <= 2; k++) R.cap([0, 0, -2.8], [k * 0.9, -0.4 + Math.abs(k) * 0.1, -7], 0.7, 0.4, (x, y, z) => (k % 2 ? C.crowLo : C.crow));
  if (!flying) {
    for (const s of [-1, 1]) {
      R.ell([s * 1.8, 0.2, -0.6], [0.8, 1.6, 3.2], (x, y, z) => (h(x, y, z, 554) > 0.6 ? C.crowLo : C.crowHi));
      R.cap([s * 0.8, -1.6, 0.4], [s * 0.9, -3.6, 0.8], 0.4, 0.3, C.beak);
    }
  } else {
    for (const s of [-1, 1]) {
      R.own(s > 0 ? 'WL' : 'WR');
      for (let k = 0; k < 5; k++) {
        const l = 7 + k * 1.2 - (k > 3 ? 1.5 : 0);
        R.cap([s * 1.2, 0.4, 1.2 - k * 0.8], [s * (1.2 + l), 0.8 - k * 0.1, -0.6 - k * 1.1], 1, 0.35, (x, y, z, t) => (t > 0.8 ? C.crowLo : k % 2 ? C.crowHi : C.crow));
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
  if (!grimKind) grimKind = makeKind(sculptGrimthresh(), GRIM_SPEC, S, { cullGlow: true });
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(grimKind, mat);
  // Two crows perched on him (the hat brim and the left shoulder), and four wheeling round his hat.
  const perched = [
    { at: g.hat, pos: [-12, 112.6, 6], yaw: 0.7, base: [0, 112, 3] },
    { at: g.chest, pos: [20, 96.2, -2], yaw: 1.4, base: [0, 55, -1] },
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
    const R = new Rig(-11, -10, -7, 11, 14, 7, 1);
    R.own('body');
    R.box(-9, -8, -5, 9, 8, 5, (x, y, z) => (Math.abs(Math.abs(x) - 5) < 0.8 ? twine(x, y, z) : h(x, y, z, 561) > 0.85 ? C.ember : straw(x, y * 0.3, z * 3, 3)));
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

/**
 * A Strawling: a child-sized scarecrow of straw and sackcloth, a sack for a head stitched shut with button eyes and
 * a sewn grin, a scrap of a hat, a ragged tunic belted with twine, and a sickle for each hand.
 */
function sculptStrawling() {
  const R = new Rig(-14, -1, -10, 14, 36, 12, 1);
  const sack = (x, y, z) => jitter(h(x / 1.5, y / 1.5, z / 1.5, 601) > 0.7 ? C.sackHi : h(x, y, z, 602) > 0.85 ? C.sackLo : C.sack, 0.06, h(x, y, z, 603));
  R.own('body');
  // A stake up through the middle, a straw-stuffed body in a sackcloth tunic, a twine belt.
  R.cap([0, 2, -1.5], [0, 26, -1.5], 0.8, 0.8, wood);
  R.ell([0, 16, 0], [5, 6.4, 3.8], (x, y, z) => (Math.abs(y - 13) < 0.7 ? twine(x, y, z) : sack(x, y, z)));
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    const len = 2 + h(k, 1, 1, 604) * 3;
    R.cap([Math.cos(a) * 4.6, 10.5, Math.sin(a) * 3.4], [Math.cos(a) * 5.4, 10.5 - len, Math.sin(a) * 4], 0.9, 0.5, (x, y, z) => (h(k, 2, 2, 605) > 0.5 ? sack(x, y, z) : C.sackLo));
  }
  tuft(R, [0, 21.5, 2.5], [0, 1, 0.6], 6, 3.4, 40);
  tuft(R, [0, 10, 0], [0, -1, 0.2], 8, 4, 41);
  // A patch sewn on the chest.
  for (let y = 15; y <= 18; y++) for (let x = 1; x <= 3; x++) R.set(x, y, 3.6, x === 1 || y === 15 ? C.stitch : C.patch);
  R.own('head');
  // A stuffed sack for a head, tied off at the neck, with two button eyes and a stitched grin.
  R.ell([0, 26, 0.5], [4.2, 4.4, 4], (x, y, z) => sack(x, y, z));
  R.ell([0, 22, 0.5], [2.4, 0.9, 2.2], (x, y, z) => twine(x, y, z));
  for (const s of [-1, 1]) {
    for (let a = 0; a < 6.3; a += 0.4) R.set(s * 1.7 + Math.cos(a) * 1.1, 27 + Math.sin(a) * 1.1, 4.3, C.buttonLo);
    R.set(s * 1.7, 27, 4.6, C.button);
    R.set(s * 1.7 - 0.5, 27, 4.6, C.button);
    R.set(s * 1.7 + 0.2, 27.2, 4.9, C.flameHi, true);
  }
  for (let x = -2.5; x <= 2.5; x += 0.5) {
    const y = 24.4 + (x / 2.5) ** 2 * 0.9;
    R.set(x, y, 4.2, C.stitch);
    if (Math.abs((x * 2) % 2) < 0.1) R.set(x, y + 0.6, 4.3, C.stitch);
  }
  // A scrap of a hat, brim torn, a straw poking out of it.
  for (let z = -6; z <= 6; z++)
    for (let x = -6; x <= 6; x++) {
      const r = Math.hypot(x, z);
      if (r > 6 - h(Math.floor(Math.atan2(x, z) * 4), 1, 1, 606) * 1.8) continue;
      R.set(x, 29.8 - (r / 6) ** 2 * 1.2, z + 0.5, jitter(r > 5 ? C.hatLo : C.hat, 0.05, h(x, 0, z, 607)));
    }
  R.cap([0, 30, 0.5], [0.5, 34, 0], 3.2, 2.6, (x, y, z) => jitter(y > 33 ? C.hatHi : C.hat, 0.05, h(x, y, z, 608)));
  tuft(R, [3.5, 26, -1], [1, 0.3, -0.3], 5, 3, 42);
  tuft(R, [-3.5, 25.5, -1], [-1, 0.2, -0.3], 5, 3, 43);
  // Arms: straw in sackcloth sleeves ending in a sickle each.
  for (const s of [-1, 1]) {
    R.own(s > 0 ? 'AL' : 'AR');
    R.cap([s * 4.6, 19.5, 0], [s * 9, 13, 2], 1.6, 1.3, (x, y, z, t) => (t > 0.85 ? twine(x, y, z) : sack(x, y, z)));
    tuft(R, [s * 9, 13, 2], [s * 0.5, -0.5, 0.5], 4, 2.4, 44 + s);
    sickle(R, [s * 9, 12.6, 2.6], [0, -0.3, 1], [s * 0.6, 0.6, 0], 0.65, 609 + s);
  }
  for (const L of SLEGS) {
    const { s } = L;
    R.own(`${L.id}leg`);
    R.cap([s * 2, 10.5, 0], [s * 2.6, 1.6, 0.6], 1.6, 1.3, (x, y, z, t) => (frac(t * 3) < 0.18 ? twine(x, y, z) : straw(x, y, z, 8)));
    for (let k = 0; k < 5; k++) {
      const a = -0.8 + k * 0.4;
      R.cap([s * 2.6, 1.6, 0.6], [s * 2.6 + Math.sin(a) * 2.6, 0.4, 0.6 + Math.cos(a) * 3], 0.7, 0.35, (x, y, z, t) => (t > 0.7 ? C.strawPale : C.straw));
    }
  }
  return R;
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
export function buildStrawling() {
  if (!strawKind) strawKind = makeKind(sculptStrawling(), STRAWLING_SPEC, S, { cullGlow: true });
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(strawKind, mat);
  const parts = {
    body: g.body,
    head: g.head,
    arms: [{ g: g.AL, side: 1 }, { g: g.AR, side: -1 }],
    legs: SLEGS.map((L) => ({ g: g[`${L.id}leg`], side: L.s })),
  };
  return { root, mat, parts, tris: strawKind.tris };
}
