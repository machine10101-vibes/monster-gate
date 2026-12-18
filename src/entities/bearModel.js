import * as THREE from 'three';
import { hash3, mix, shade, clamp } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { Rig, makeKind, instantiate, smooth2 } from './beastKit.js';

/**
 * Grizzly Bear. One master grid is sculpted and painted as a big male grizzly: a muscled hump over the shoulders
 * that stands above the rump, a deep barrel chest and sagging belly, a broad skull with a dished face, a long tan
 * muzzle and small round ears set wide apart, thick straight forelegs with wide paws and long pale claws, and flat
 * plantigrade hind feet. The coat is dark chocolate on the legs and belly, warmer brown on the flanks, and tipped
 * silver-blond over the hump, back and ruff (the "grizzle" it is named for), laid in streaks that follow the lie of
 * the hair. The mouth is sculpted open in a snarl, so the fangs, gums and tongue are all there to see.
 *
 * It is sculpted twice from the same shapes, like the tiger: the head, jaw and ears from a fine grid (HEAD_K), the
 * rest from a coarser one (BODY_K), and both are greedy-meshed. Design units are BEAR.S world units; +z forward, +y up, x > 0 is the bear's left.
 */
export const BEAR = {
  S: 0.03,
  dark: 0x271a11,
  lo: 0x3c2a1b,
  coat: 0x574029,
  mid: 0x6c5134,
  hi: 0x866845,
  tip: 0xb89a6c,
  tipHi: 0xd2b98c,
  muzzle: 0x96744e,
  muzzleHi: 0xb39367,
  wrinkle: 0x6a4e34,
  nose: 0x141010,
  noseHi: 0x2c2624,
  lip: 0x1a1312,
  iris: 0x6b3c14,
  irisHi: 0x9a5c1e,
  pupil: 0x0c0806,
  glint: 0xfff6e2,
  tooth: 0xe9dfc2,
  toothLo: 0xc4b288,
  gum: 0x8a2f3a,
  mouth: 0x4a141c,
  tongue: 0xb9505f,
  tongueHi: 0xd47683,
  claw: 0xc9bb9c,
  clawHi: 0xe6dcc2,
  clawLo: 0x6f5f4a,
  pad: 0x1b1411,
  earIn: 0x57402c,
};
const C = BEAR;
const HEAD_K = 1.8;
const BODY_K = 1.12;
/** The head is sculpted a little larger and lower than its numbers: scaled about a point high over the neck joint. */
const HS = 1.14;
const HC = [0, 68, 36];
const hp = (p) => p.map((v, i) => HC[i] + (v - HC[i]) * HS);
let K = BODY_K;

/** A hash per voxel of the grid being carved, for the fine grain of the coat. */
const h = (x, y, z, s = 0) => hash3(Math.floor(x * K), Math.floor(y * K), Math.floor(z * K), s);
/** Locks of guard hair: long thin cells in design units, so both grids lay the coat the same way. */
const lockSide = (x, y, z, s) => hash3(Math.floor(x / 1.5), Math.floor((y - z * 0.45) / 0.95), Math.floor((z + y * 0.45) / 3.6), s);
const lockTop = (x, y, z, s) => hash3(Math.floor(x / 0.95), Math.floor(y / 3), Math.floor(z / 3.8), s);
const lockLeg = (x, y, z, s) => hash3(Math.floor(x / 1.3), Math.floor(y / 3.4), Math.floor(z / 1.3), s);
const lockHead = (x, y, z, s) => hash3(Math.floor(x / 1.1), Math.floor(y / 1.1), Math.floor(z / 2.6), s);

/** The coat's browns in steps from the near-black legs to the sun-bleached flank, and each step tipped silver-blond. */
const STOPS = [C.dark, C.lo, C.coat, C.mid, C.hi];
const RAMP = Array.from({ length: 14 }, (_, i) => {
  const f = (i / 13) * (STOPS.length - 1);
  const j = Math.min(STOPS.length - 2, Math.floor(f));
  return mix(STOPS[j], STOPS[j + 1], f - j);
});
const TIP = RAMP.map((c) => mix(c, C.tip, 0.4));
const TIP_HI = RAMP.map((c) => mix(c, C.tipHi, 0.58));
const step = (n) => clamp(Math.floor(n * RAMP.length), 0, RAMP.length - 1);

/**
 * Brown fur. `tone` runs from the dark legs (0) to the sun-bleached flank (1); `frost` is the share of locks tipped
 * silver-blond; `lock` picks which way the hair lies. Each lock is one flat tone, so the coat reads as strands and
 * the mesher can join a lock's faces; between the locks the coat falls into shadow.
 */
function fur(x, y, z, tone, frost, lock = lockSide) {
  const s = lock(x, y, z, 3);
  let n = tone + (s - 0.5) * 0.3 + (smooth2(x * 0.19 + 3, z * 0.15 + y * 0.12, 5) - 0.5) * 0.3;
  if (s > 0.9) n -= 0.17;
  const g = h(x, y, z, 4);
  if (g < 0.07) n += 0.08;
  else if (g > 0.93) n -= 0.08;
  const i = step(n);
  const f = lock(x, y, z, 9);
  if (f < frost) return f < frost * 0.3 ? TIP_HI[i] : TIP[i];
  return RAMP[i];
}

/** The line of the back: the hump over the shoulders, a dip behind it, the lower rump. */
const backY = (z) => 56 + 8.6 * Math.exp(-(((z - 11) / 13) ** 2)) - clamp((-8 - z) * 0.12, 0, 4.2);

function bodyCoat(x, y, z) {
  const top = backY(z);
  const up = clamp((y - 33) / 24, 0, 1);
  // Chocolate underneath, warming up the flank; the brisket and belly stay dark.
  let tone = 0.26 + up * 0.36;
  if (y < 31) tone = 0.16;
  if (z > 20 && y < 42) tone -= 0.12;
  // Silver tips: thick over the hump and shoulders, thinning down the flank and toward the rump.
  const sh = Math.exp(-(((z - 12) / 17) ** 2));
  const high = clamp((y - (top - 17)) / 13, 0, 1);
  const frost = high * (0.12 + sh * 0.3) + up * 0.03;
  return fur(x, y, z, tone, frost, y > top - 5.5 ? lockTop : lockSide);
}

function neckCoat(x, y, z) {
  const up = clamp((y - 38) / 18, 0, 1);
  return fur(x, y, z, 0.24 + up * 0.34, 0.06 + up * 0.3, y > 55 ? lockTop : lockSide);
}

/** Legs: near black at the foot, chocolate above, a few pale tips where the arm meets the shoulder. */
function legCoat(x, y, z) {
  const up = clamp((y - 10) / 32, 0, 1);
  return fur(x, y, z, 0.06 + up * 0.3, up > 0.75 ? (up - 0.75) * 0.6 : 0, lockLeg);
}

function headCoat(x, y, z) {
  const ax = Math.abs(x);
  // The muzzle pales to tan from the stop forward, lightest on its sides; the bridge stays a shade darker.
  if (z > 49.4 && y < 49.4 - (z - 49.4) * 0.12) {
    const t = clamp((z - 49.4) / 3.4, 0, 1);
    const side = clamp((ax - 1.4) / 2.4, 0, 1);
    const base = mix(C.mid, mix(C.muzzle, C.muzzleHi, side * 0.7), t);
    const s = lockHead(x, y, z, 31);
    return s > 0.86 ? shade(base, 0.84) : s < 0.12 ? shade(base, 1.07) : base;
  }
  // Dark round the eyes; grizzled crown and cheek ruffs.
  const eye = Math.hypot((ax - 4.2) / 3.2, (y - 48.2) / 2.6, (z - 49) / 4);
  if (eye < 1) return fur(x, y, z, 0.1 + eye * 0.22, 0, lockHead);
  const up = clamp((y - 42) / 11, 0, 1);
  return fur(x, y, z, 0.3 + up * 0.26, 0.05 + up * 0.2 + (ax > 7.5 ? 0.1 : 0), lockHead);
}

/** Leaves a ragged outer shell so the hump, ruff, belly and britches read as shaggy fur. */
const rough = (fn, thr, cut, seed) => (x, y, z, t, u) => (u > cut && h(x, y, z, seed) < thr ? null : fn(x, y, z));

/** Scoops an ellipsoid out of the grid (eye sockets, nostrils); it follows Rig.scaled like the shapes do. */
function carve(R, c, r) {
  const k = R.k;
  c = R.T(c);
  r = r.map((v) => R.R(v));
  for (let z = Math.floor((c[2] - r[2]) * k); z <= Math.ceil((c[2] + r[2]) * k); z++)
    for (let y = Math.floor((c[1] - r[1]) * k); y <= Math.ceil((c[1] + r[1]) * k); y++)
      for (let x = Math.floor((c[0] - r[0]) * k); x <= Math.ceil((c[0] + r[0]) * k); x++) {
        const dx = ((x + 0.5) / k - c[0]) / r[0];
        const dy = ((y + 0.5) / k - c[1]) / r[1];
        const dz = ((z + 0.5) / k - c[2]) / r[2];
        if (dx * dx + dy * dy + dz * dz <= 1) R.clearG(x, y, z);
      }
}

/** The jaw hangs open by this much as sculpted; the animation closes it (bearAI.js). */
export const BEAR_JAW_OPEN = 0.4;
const JAW_PIVOT = [41.2, 45.5];

const tooth = (x, y, z, t) => (t < 0.2 ? C.toothLo : C.tooth);
const clawFn = (x, y, z, t) => (t < 0.22 ? C.clawLo : t > 0.7 ? C.clawHi : C.claw);
const CLAWS = new Set([C.claw, C.clawHi, C.clawLo]);

function sculpt(k) {
  K = k;
  const R = new Rig(-30, 0, -60, 30, 78, 76, K);
  const rnd = (i, s) => hash3(i, 7, 3, s);

  /* ------------------------------ trunk ------------------------------ */
  R.own('chest');
  R.ell([0, 42, 9], [16, 15.6, 17], bodyCoat); // ribcage
  R.ell([0, 40.5, -10], [17, 14.8, 17], bodyCoat); // belly
  R.ell([0, 41.5, -30], [15.2, 13.4, 12.5], bodyCoat); // rump
  R.cap([0, 55.5, 16], [0, 49.5, -34], 7.4, 7, bodyCoat, [1.4, 0.9, 1]); // the back
  for (const s of [-1, 1]) {
    R.ell([s * 10, 46.5, 14], [8, 12, 10.5], bodyCoat); // shoulder
    R.ell([s * 10, 38.5, -29], [8, 12.4, 11.5], bodyCoat); // haunch
  }
  R.ell([0, 55.4, 11.5], [11.2, 9.4, 12.5], rough(bodyCoat, 0.42, 0.86, 21)); // the hump
  R.ell([0, 36.5, 21.5], [12, 11.5, 7.5], rough(bodyCoat, 0.4, 0.86, 22)); // brisket
  R.ell([0, 31.5, -8], [12.5, 6.5, 19], rough(bodyCoat, 0.45, 0.82, 23)); // belly shag
  // Tufts standing off the hump and spine, and a fringe hanging under the belly.
  for (let i = 0; i < 30; i++) {
    const z = 26 - i * 2.1 + rnd(i, 41) * 1.4;
    const x = (rnd(i, 42) - 0.5) * 15;
    const y = backY(z) - Math.abs(x) * 0.24 - 1.3;
    R.cap([x, y, z], [x * 1.06, y + 1.4 + rnd(i, 43) * 1.4, z - 2.6 - rnd(i, 44) * 1.6], 1.4, 0.45, bodyCoat);
  }
  for (let i = 0; i < 26; i++) {
    const z = 24 - i * 1.8 + rnd(i, 45);
    const x = (rnd(i, 46) - 0.5) * 22;
    R.cap([x, 27.5, z], [x * 1.03, 27.5 - 2.2 - rnd(i, 47) * 2.4, z - 1.6], 1.5, 0.45, bodyCoat);
  }
  R.reown('chest', 'hips', (x, y, z) => z < -4);

  /* ------------------------------- neck ------------------------------- */
  R.own('neck');
  R.cap([0, 47.5, 22], [0, 44, 35], 12.6, 10.4, rough(neckCoat, 0.42, 0.84, 24));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const z = 24 + rnd(i, 48) * 9;
    const r = 11.2 - (z - 24) * 0.16;
    const cy = 47.5 - (z - 22) * 0.27;
    R.cap([Math.sin(a) * r, cy + Math.cos(a) * r, z], [Math.sin(a) * (r + 1.6), cy + Math.cos(a) * (r + 1.6) - 1.2, z - 3], 1.6, 0.45, neckCoat);
  }

  R.scaled(HS, HC, () => {
    /* ------------------------------- head ------------------------------- */
    R.own('head');
    R.ell([0, 46, 42], [9.6, 8.6, 9.2], headCoat); // skull
    R.ell([0, 50.6, 43.5], [7, 3.6, 5.6], headCoat); // the high forehead behind the stop
    for (const s of [-1, 1]) {
      R.ell([s * 7.3, 42.6, 40.5], [4.8, 6, 6.8], rough(headCoat, 0.42, 0.8, 25)); // cheek ruff
      R.cap([s * 9.4, 42, 40], [s * 12, 39.4, 37.4], 2.4, 0.6, headCoat);
      R.cap([s * 8.6, 39.6, 41], [s * 10.2, 36.2, 39], 2.2, 0.6, headCoat);
    }
    // Muzzle: long, deep and square-ended, set below the brow so the face is dished.
    R.cap([0, 43.8, 48.6], [0, 42.9, 60.2], 5.4, 4.3, headCoat, [1, 0.86, 1]);
    for (const s of [-1, 1]) R.ell([s * 2.7, 41.4, 57], [2.9, 2.5, 4.6], headCoat); // the flews over the fangs
    // The snarl: the skin of the muzzle rucked up in ridges behind the nose.
    for (const z of [51.4, 53.2, 55]) R.stamp([0, 47.6, z], [3.6 - (z - 51.4) * 0.3, 1.8, 0.34], () => C.wrinkle, true);
    // Nose: a broad black pad with open nostrils and a cleft down to the lip.
    R.ell([0, 43.5, 61.8], [3.3, 3, 2.2], (x, y, z, t, u) => (y > 45.6 && u > 0.6 ? C.noseHi : C.nose));
    for (const s of [-1, 1]) carve(R, [s * 1.6, 43.4, 63.8], [0.75, 0.6, 0.8]);
    R.cap([0, 41, 62.6], [0, 39.6, 61.4], 0.45, 0.45, () => C.lip);
    for (const s of [-1, 1]) {
      // Heavy brows drawn down toward the nose: the scowl.
      R.cap([s * 1.7, 49.4, 50.4], [s * 6.6, 51.5, 47.2], 1.6, 1.4, (x, y, z) => (y < 49.2 + (Math.abs(x) - 1.7) * 0.4 ? C.dark : headCoat(x, y, z)));
      // Small deep-set eyes: a dark lid, a brown iris, a black pupil and one point of light.
      carve(R, [s * 4.2, 48.2, 50.7], [1.25, 0.9, 0.8]);
      R.stamp([s * 4.2, 48.2, 49.7], [1.8, 1.35, 2.4], () => C.pupil, true);
      R.stamp([s * 4.2, 48.2, 49.7], [1.0, 0.8, 2.2], (x, y, z, u) => (u > 0.6 ? C.iris : C.irisHi), true);
      R.stamp([s * 4.25, 48.2, 49.9], [0.48, 0.52, 2.2], () => C.pupil, true);
      R.stamp([s * 4.62, 48.62, 49.9], [0.3, 0.3, 2.2], () => C.glint, true);
      // Upper teeth: the long fangs, three small incisors a side and the cheek teeth behind.
      R.cap([s * 3.4, 40.2, 58.4], [s * 3.5, 35.8, 59], 1.0, 0.3, tooth);
      for (let i = 0; i < 3; i++) R.cap([s * (0.45 + i * 0.8), 39.6, 61.1 - i * 0.25], [s * (0.45 + i * 0.8), 38.5, 61.2 - i * 0.25], 0.42, 0.3, tooth);
      for (let i = 0; i < 4; i++) R.cap([s * 4.2, 39.7, 55.8 - i * 1.9], [s * 4.2, 38.7 + (i > 1 ? 0.3 : 0), 55.8 - i * 1.9], 0.6, 0.38, tooth);
    }

    for (const s of [-1, 1]) {
      R.own('ear' + (s > 0 ? 'L' : 'R'));
      // Small round ears set wide on the skull: grizzled backs and rims, dark inside.
      R.ell([s * 7.7, 54.2, 39.3], [3.5, 3.7, 2], (x, y, z) => {
        const rim = Math.hypot((Math.abs(x) - 7.7) / 3.5, (y - 54.2) / 3.7);
        if (z > 39.5 && rim < 0.52) return rim < 0.24 ? C.lo : C.earIn;
        return fur(x, y, z, 0.42, rim > 0.7 ? 0.4 : 0.15, lockHead);
      });
    }

    /* ------------------------------- jaw ------------------------------- */
    R.own('jaw');
    const ca = Math.cos(BEAR_JAW_OPEN);
    const sa = Math.sin(BEAR_JAW_OPEN);
    const jp = (x, y, z) => [x, JAW_PIVOT[0] + (y - JAW_PIVOT[0]) * ca - (z - JAW_PIVOT[1]) * sa, JAW_PIVOT[1] + (z - JAW_PIVOT[1]) * ca + (y - JAW_PIVOT[0]) * sa];
    const chin = (x, y, z) => {
      const s = lockHead(x, y, z, 34);
      return s > 0.8 ? C.lo : s < 0.2 ? C.mid : C.coat;
    };
    R.cap(jp(0, 39.5, 45.5), jp(0, 38.5, 60), 4.8, 3.6, chin, [1.05, 0.6, 1]);
    R.ell(jp(0, 37.9, 59.6), [3.3, 1.9, 2.2], chin);
    for (let i = 0; i < 6; i++) R.cap(jp((rnd(i, 51) - 0.5) * 5, 37, 49 + i * 1.6), jp((rnd(i, 52) - 0.5) * 5, 35.2 - rnd(i, 53), 48 + i * 1.6), 1.2, 0.4, chin); // chin tuft
    R.cap(jp(0, 41.3, 47), jp(0, 40.3, 57.6), 2.8, 2.2, (x, y, z, t, u) => (u > 0.7 ? C.tongue : C.tongueHi), [1, 0.5, 1]); // tongue
    for (const s of [-1, 1]) {
      R.cap(jp(s * 3, 40.4, 57.6), jp(s * 3.1, 43.8, 58.1), 0.92, 0.3, tooth);
      for (let i = 0; i < 2; i++) R.cap(jp(s * (0.45 + i * 0.8), 40, 60.6), jp(s * (0.45 + i * 0.8), 41.1, 60.7), 0.42, 0.3, tooth);
      for (let i = 0; i < 4; i++) R.cap(jp(s * 3.6, 41.2, 54.6 - i * 1.9), jp(s * 3.6, 42.2, 54.6 - i * 1.9), 0.58, 0.36, tooth);
    }
  });

  // Inside the mouth: black lips round the rim, wet gums and a dark throat, on the underside of the muzzle and
  // the top of the jaw. Teeth and tongue keep their own colours. The head is scaled, so its cells are read back
  // in the numbers it was sculpted in.
  const KEEP = new Set([C.tooth, C.toothLo, C.tongue, C.tongueHi]);
  const lip = K > 1.5 ? 2 : 1;
  const rim = (gx, gy, gz) => !R.has(gx + lip, gy, gz) || !R.has(gx - lip, gy, gz) || !R.has(gx, gy, gz + lip);
  R.paint((sx, sy, sz, c, id, gx, gy, gz) => {
    if (KEEP.has(c) || (id !== 'jaw' && id !== 'head')) return null;
    const x = HC[0] + (sx - HC[0]) / HS;
    const y = HC[1] + (sy - HC[1]) / HS;
    const z = HC[2] + (sz - HC[2]) / HS;
    if (id === 'jaw' && !R.has(gx, gy + 1, gz) && Math.abs(x) < 4.9 && z > 46) return rim(gx, gy, gz) ? C.lip : z < 50 ? C.mouth : C.gum;
    if (id === 'head' && z > 48.5 && z < 62.5 && Math.abs(x) < 5.6 && y < 41.2 && !R.has(gx, gy - 1, gz)) return rim(gx, gy, gz) ? C.lip : z < 51.5 ? C.mouth : C.gum;
    return null;
  });

  /* ------------------------------- legs ------------------------------- */
  for (const s of [-1, 1]) {
    const nm = s > 0 ? 'L' : 'R';
    const X = s * FX;
    R.own('fU' + nm);
    R.cap([s * (FX - 0.4), 46, 14], [X, 28, 11], 8.6, 6.6, rough(legCoat, 0.36, 0.88, 26));
    R.own('fM' + nm);
    R.cap([X, 28, 11], [X, 8, 13], 6.3, 5, legCoat);
    // Feathering down the back of the forearm.
    for (let i = 0; i < 6; i++) R.cap([X + (rnd(i, 54) - 0.5) * 5, 27 - i * 3.2, 6.4], [X + (rnd(i, 55) - 0.5) * 5, 23.8 - i * 3.2, 4 - rnd(i, 56)], 1.6, 0.45, legCoat);
    R.own('fP' + nm);
    R.cap([X, 8, 13], [X, 4.2, 15], 5, 4.9, legCoat);
    R.ell([X, 2.9, 18], [5.5, 2.9, 6.4], legCoat); // the wide forepaw
    for (let i = -2; i <= 2; i++) {
      const a = Math.abs(i);
      const tx = X + i * 2.05 - s * 0.5;
      const tz = 23.2 - a * 0.9;
      R.ell([tx, 2.5, tz], [1.25, 1.7, 1.7], legCoat); // toe
      // Long pale claws, hooked down to the ground: a grizzly's are as long as a man's fingers.
      R.cap([tx, 2.7, tz + 1.1], [tx + i * 0.16, 2, tz + 3.4], 0.8, 0.58, clawFn);
      R.cap([tx + i * 0.16, 2, tz + 3.4], [tx + i * 0.24, 0.45, tz + 5], 0.58, 0.3, (x, y, z, t) => (t > 0.3 ? C.clawHi : C.claw));
    }

    const HX = s * HXD;
    R.own('hU' + nm);
    R.cap([s * (HXD - 1.1), 44, -30], [s * (HXD + 0.4), 27, -22], 10, 7.2, rough(legCoat, 0.36, 0.88, 27), [0.9, 1, 1]);
    R.own('hM' + nm);
    R.cap([s * (HXD + 0.4), 27, -22], [HX, 8, -33], 6.8, 4.9, legCoat);
    for (let i = 0; i < 5; i++) R.cap([HX + (rnd(i, 57) - 0.5) * 5, 24 - i * 3.2, -30 - i * 1.4], [HX + (rnd(i, 58) - 0.5) * 5, 20.8 - i * 3.2, -33.2 - i * 1.4], 1.6, 0.45, legCoat);
    R.own('hP' + nm);
    R.cap([HX, 8, -33], [HX, 3.6, -31], 4.9, 4.6, legCoat);
    R.ell([HX, 2.7, -27], [5.3, 2.7, 8], legCoat); // the long flat hind foot
    for (let i = -2; i <= 2; i++) {
      const a = Math.abs(i);
      const tx = HX + i * 1.95;
      const tz = -19.6 - a * 0.8;
      R.ell([tx, 2.3, tz], [1.2, 1.6, 1.6], legCoat);
      R.cap([tx, 2.2, tz + 1], [tx + i * 0.14, 0.5, tz + 3.4], 0.72, 0.3, clawFn);
    }
  }
  // Bare black pads under each foot.
  R.paint((x, y, z, c, id, gx, gy, gz) => ((id.startsWith('fP') || id.startsWith('hP')) && y < 1.3 && !R.has(gx, gy - 1, gz) && !CLAWS.has(c) ? C.pad : null));

  /* ------------------------------- tail ------------------------------- */
  R.own('tail');
  R.ell([0, 46, -42.6], [2.8, 3, 3], rough((x, y, z) => fur(x, y, z, 0.3, 0.06), 0.4, 0.78, 28));

  return R;
}

/** How far out from the midline the fore and hind legs stand. */
const FX = 10.2;
const HXD = 10.8;

const SPEC = [
  // The body turns about the hip joint, so the bear can rear up on its hind legs with its feet planted.
  { id: 'body', parent: null, pivot: [0, 44, -30] },
  { id: 'chest', parent: 'body', pivot: [0, 44, -4] },
  // The neck and head hinge at the nape, so the top line stays whole when the head drops and any gap opens
  // out of sight under the throat.
  { id: 'neck', parent: 'chest', pivot: [0, 58, 21] },
  { id: 'head', parent: 'neck', pivot: [0, 50, 34] },
  { id: 'jaw', parent: 'head', pivot: hp([0, JAW_PIVOT[0], JAW_PIVOT[1]]) },
  { id: 'earL', parent: 'head', pivot: hp([7.2, 51.4, 39.3]) },
  { id: 'earR', parent: 'head', pivot: hp([-7.2, 51.4, 39.3]) },
  { id: 'fUL', parent: 'chest', pivot: [FX - 0.4, 46, 14] },
  { id: 'fML', parent: 'fUL', pivot: [FX, 28, 11] },
  { id: 'fPL', parent: 'fML', pivot: [FX, 8, 13] },
  { id: 'fUR', parent: 'chest', pivot: [-(FX - 0.4), 46, 14] },
  { id: 'fMR', parent: 'fUR', pivot: [-FX, 28, 11] },
  { id: 'fPR', parent: 'fMR', pivot: [-FX, 8, 13] },
  { id: 'hips', parent: 'body', pivot: [0, 44, -4] },
  { id: 'hUL', parent: 'hips', pivot: [HXD - 1.1, 44, -30] },
  { id: 'hML', parent: 'hUL', pivot: [HXD + 0.4, 27, -22] },
  { id: 'hPL', parent: 'hML', pivot: [HXD, 8, -33] },
  { id: 'hUR', parent: 'hips', pivot: [-(HXD - 1.1), 44, -30] },
  { id: 'hMR', parent: 'hUR', pivot: [-(HXD + 0.4), 27, -22] },
  { id: 'hPR', parent: 'hMR', pivot: [-HXD, 8, -33] },
  { id: 'tail', parent: 'hips', pivot: [0, 46.5, -40.5] },
];

/** Planar (y, z) joint chains of a front and a hind leg, ending at the pad that touches the ground. */
export const BEAR_CHAINS = {
  front: [[46, 14], [28, 11], [8, 13], [0.2, 18]],
  hind: [[44, -30], [27, -22], [8, -33], [0.2, -27]],
};
export const BEAR_UNIT = C.S;
/** The hip joint the body rears about, (y, z) in design units. */
export const BEAR_HIP = [44, -30];

/** Joined faces, shaded in the creases; the faces sawn through the body at a joint are one flat dark tone. */
const MESH = { greedy: true, innerDepth: 3, inner: C.dark };
const FINE = ['head', 'jaw', 'earL', 'earR'];
let kind = null;
export function buildGrizzly() {
  if (!kind) {
    const fine = (p) => FINE.includes(p.id);
    const body = makeKind(sculpt(BODY_K), SPEC.filter((p) => !fine(p)), C.S, MESH);
    const face = makeKind(sculpt(HEAD_K), SPEC.filter(fine), C.S, MESH);
    kind = { spec: SPEC, geos: { ...body.geos, ...face.geos }, size: C.S, tris: body.tris + face.tris, bodyTris: body.tris };
  }
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups } = instantiate(kind, mat);
  const g = groups;
  const parts = {
    body: g.body,
    chest: g.chest,
    hips: g.hips,
    neck: g.neck,
    head: g.head,
    jaw: g.jaw,
    ears: [g.earL, g.earR],
    legs: [
      { up: g.fUL, mid: g.fML, paw: g.fPL, front: true, side: 1 },
      { up: g.fUR, mid: g.fMR, paw: g.fPR, front: true, side: -1 },
      { up: g.hUL, mid: g.hML, paw: g.hPL, front: false, side: 1 },
      { up: g.hUR, mid: g.hMR, paw: g.hPR, front: false, side: -1 },
    ],
    tail: [g.tail],
  };
  // At rest the head hangs below the hump and the snarl is half shut (bearAI.js poses it from here).
  parts.neck.rotation.x = REST.neck;
  parts.head.rotation.x = REST.head;
  parts.jaw.rotation.x = REST.jaw - BEAR_JAW_OPEN;
  return { root, mat, parts, tris: kind.tris };
}

/** The standing pose: neck and head pitch, and how far the jaw hangs open. */
export const BEAR_REST = { neck: 0.06, head: 0.1, jaw: 0.14 };
const REST = BEAR_REST;
