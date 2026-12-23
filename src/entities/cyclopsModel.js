import { hash3 } from '../engine/voxel.js';
import { GLOW } from './piratePaint.js';
import { both, carveForm, clamp01, ell, hoop, path, shine, slab, toneAt, vnoise } from './giantForm.js';
import { carveAt, graspForm, hang, hangSkirt, leather, ragged, rebody, shag, wool } from './giantBody.js';

/**
 * The one-eyed giants of the Titan's Fold, carved on the bodies of src/entities/giantBody.js. Lengths are in the
 * skeleton's units, measured from each part's own pivot; +z is the way the giant faces, x > 0 its right hand.
 */

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

const BONE = [0x7e6f54, 0xa89a78, 0xcabd9a, 0xe2d8ba, 0xf4edd8];
const COPPER = [0x54290f, 0x7e401b, 0xaa5f29, 0xcc803c, 0xeaae68];
const IRON = [0x26282d, 0x3a3d44, 0x53575f, 0x70757e, 0x969ca6];
const WOOD = [0x33230f, 0x4a3420, 0x63492e, 0x7e6140, 0x9c7c55];
const BARK = [0x1c130c, 0x2c2017, 0x3f2f22, 0x56422f, 0x6f573f];
const PELT = [0x17100c, 0x281d15, 0x3d2d21, 0x574232, 0x755c46];
const ROCK = [0x39322b, 0x51473d, 0x6a5e52, 0x857869, 0xa19584];
const HIDE = [0x2a1b10, 0x432d1b, 0x5e4127, 0x7a5736, 0x977148];
const FLEECE = [0x86775d, 0xb0a182, 0xd0c4a4, 0xe8dfc4, 0xf8f2e0];
const HAIR = [0x0d0a08, 0x1b1512, 0x2c221c, 0x423329];
const RUSSET = [0x3c1c0e, 0x5e2f16, 0x7e4420, 0xa05e30];
const GREY = [0x5d574f, 0x817a70, 0xa59d91, 0xc7bfb2, 0xe2dccf];
const ROBE = [0x26221f, 0x37322e, 0x4a443e, 0x605850, 0x786f65];
const CLAY = 0xeee6d2;
const RUST = 0x9c3a22;
const EYE = 0xffc83a;
const EYE_HI = 0xfff2b0;
const EYE_DEEP = 0xd8741a;

const SKIN = {
  brute: [0x5b3b25, 0x7a5233, 0x986b43, 0xb18154, 0xc79869, 0xdbb083],
  hurler: [0x50402c, 0x6c573c, 0x886f4d, 0xa28660, 0xba9e76, 0xd0b68d],
  herd: [0x552d1d, 0x75422b, 0x94583a, 0xae704b, 0xc48860, 0xd8a179],
  seer: [0x45443f, 0x5f5e59, 0x7a7872, 0x94918b, 0xaeaaa3, 0xc8c4bb],
  king: [0x492f1f, 0x66452e, 0x845d3d, 0x9f754e, 0xb78e64, 0xcda87d],
};

/** `K` is how finely each is carved: the larger it stands, the finer, so a voxel is about as big on all of them. */
const BUILD = {
  brute: { W: 13.4, D: 8.6, belly: 1.05, arm: 5.1, leg: 6, shoulderX: 18, legX: 7, neck: 5.2, K: 1.45 },
  hurler: { W: 11.6, D: 7.2, belly: 0.2, arm: 4.4, leg: 5.2, shoulderX: 16, legX: 6.2, neck: 4.4, K: 1.45 },
  herd: { W: 13.4, D: 8.6, belly: 0.8, arm: 5.2, leg: 6.1, shoulderX: 18.2, legX: 7, neck: 5.2, K: 1.6 },
  seer: { W: 11.2, D: 7, belly: 0, arm: 4, leg: 5, shoulderX: 15.6, legX: 6, neck: 4.1, K: 1.6 },
  king: { W: 14.4, D: 9.4, belly: 1.1, arm: 5.8, leg: 6.8, shoulderX: 19.5, legX: 7.6, neck: 5.8, K: 1.75 },
};

/* ------------------------------------------------------------ skin ------------------------------------------------------------ */

/** A straight cut across the skin from (x0, y0) to (x1, y1), as seen from the front: how far a point is from it. */
const cut = (x, y, x0, y0, x1, y1) => {
  const vx = x1 - x0;
  const vy = y1 - y0;
  const t = clamp01(((x - x0) * vx + (y - y0) * vy) / (vx * vx + vy * vy));
  return Math.hypot(x - x0 - vx * t, y - y0 - vy * t);
};

const LIGHT = { base: 0.55, top: 0.2, front: 0.1, fold: 0.42, mottle: 0.26, size: 4.2, seed: 11 };
const flesh = (ramp, q, more = 0) => toneAt(ramp, shine(q, LIGHT) + more);

/** Bare skin, wherever nothing is worn over it. `scars` are cuts across the chest: [x0, y0, x1, y1]. */
function skin(ramp, part, k, q, { scars = [], hair = 0 } = {}) {
  if (q.d > 0) return 0;
  const { x, y, z } = q;
  if (part === 'torso') {
    const front = q.nz > 0.1;
    if (front) {
      for (const s of scars) {
        const c = cut(x, y, ...s);
        // A scar is pale, puckered darker along both sides.
        if (c < 0.42) return ramp[5];
        if (c < 1) return ramp[1];
      }
      if (Math.hypot(x, (y - 7.4) * 0.8) < 0.85) return ramp[0];
      const nip = Math.hypot(Math.abs(x) - q.W * 0.46, y - 16.4);
      if (nip < 1) return nip < 0.5 ? ramp[0] : ramp[1];
      // Hair on the chest and down the middle of the belly.
      if (hair && ((y > 15.5 && y < 23 && Math.abs(x) < 5.4 - Math.abs(y - 19.5)) || (y > 6 && Math.abs(x) < 0.9)) && hash3(Math.floor(x * 1.1), Math.floor(y * 0.6), 0, 21) < hair) return ramp[1];
    }
    // Ribs under the arms.
    if (Math.abs(q.nx) > 0.5 && y > 9 && y < 18 && Math.abs((((y + Math.abs(z) * 0.4) % 2.6) + 2.6) % 2.6 - 1.3) < 0.36) return flesh(ramp, q, -0.16);
    return flesh(ramp, q);
  }
  if (part === 'shin' && q.tag === 'toe' && q.ny > -0.2 && q.nz > 0.5) return BONE[1];
  if (part === 'foreArm' && q.tag === 'finger') {
    const t = q.shape.along(x, y, z);
    // The knuckles, and the nail at each fingertip.
    if (t > 0.9) return BONE[1];
    if (Math.abs(t - 0.24) < 0.05 || Math.abs(t - 0.52) < 0.04) return flesh(ramp, q, -0.2);
    return flesh(ramp, q, 0.03);
  }
  // Veins stand out down the forearms and the biceps.
  if ((part === 'foreArm' || part === 'upperArm') && q.nz > 0.2 && Math.abs(x + k * Math.sin(y * 0.55) * 1.1) < 0.36 && y < -2 && y > -11 && vnoise(y * 0.5, k, 0, 22) > 0.42) return flesh(ramp, q, 0.18);
  return flesh(ramp, q);
}

/** A belt round the hips from `y0` to `y1`, standing `th` proud, stitched along both edges; studded if `stud` is a ramp. */
function belt(q, y0, y1, th, ramp = HIDE, stud = null) {
  if (q.y < y0 || q.y > y1 || q.d > th) return 0;
  const a = Math.atan2(q.x, q.z) * 9;
  const e = Math.min(q.y - y0, y1 - q.y);
  if (stud && Math.abs(q.y - (y0 + y1) / 2) < 0.75 && ((a % 3.4) + 3.4) % 3.4 < 1.4) return toneAt(stud, 0.6 + q.ny * 0.3);
  if (e > 0.6 && e < 1.1 && ((a % 1.6) + 1.6) % 1.6 < 0.7) return ramp[0];
  return leather(ramp, a, q.y, e);
}

/** A strap lying over the body: `off` is how far a point is across it, `along` how far down it. */
function strap(q, off, half, along, th = 0.95, ramp = HIDE, stud = null) {
  const e = half - Math.abs(off);
  if (e < 0 || q.d > th) return 0;
  if (stud && Math.abs(off) < 0.7 && ((along % 3) + 3) % 3 < 1.3) return toneAt(stud, 0.7);
  return leather(ramp, along, off, e);
}

/** A limb wrapped in a strip of hide wound round it, from `y0` up to `y1`. */
function wound(q, y0, y1, ramp = HIDE, pitch = 1.9, th = 0.9) {
  if (q.y < y0 || q.y > y1) return 0;
  const a = Math.atan2(q.x, q.z) / (Math.PI * 2);
  const f = (((q.y / pitch + a) % 1) + 1) % 1;
  if (q.d > th * (0.45 + 0.55 * f)) return 0;
  return f < 0.2 ? ramp[0] : toneAt(ramp, 0.35 + f * 0.4 + (hash3(Math.floor(q.y / pitch + a), 0, 0, 23) - 0.5) * 0.24);
}

/** Shaggy boots tied on with thongs, from `y1` down to `y0`; the toes are bare. */
function furBoot(q, y0, y1, ramp = FLEECE, ties = [-8.6, -14]) {
  if (q.y < y0 || q.y > y1 || q.tag === 'toe') return 0;
  for (const t of ties) if (Math.abs(q.y - t - Math.abs(q.x) * 0.12) < 0.7 && q.d < 1) return q.d > 0.4 ? HIDE[2] : HIDE[1];
  const l = shag(Math.atan2(q.x, q.z) * 5, q.y, q.d, 1.7);
  return l < 0 ? 0 : toneAt(ramp, l + 0.08);
}

/* ------------------------------------------------------------ heads ------------------------------------------------------------ */

const EY = 7.9;

/** The one eye: white shot with blood, an iris that burns, and what looks out of it. */
function eyeball(q, iris, slit) {
  const dx = q.x;
  const dy = q.y - EY;
  const r = Math.hypot(dx, dy);
  if (Math.hypot(dx + 0.95, dy - 1.05) < 0.62) return 0xffffff | GLOW;
  if (slit ? Math.hypot(dx * 1.9, dy * 0.72) < 1.12 : r < 0.98) return 0x120804;
  if (r < 2.15) {
    const ray = hash3(Math.floor((Math.atan2(dy, dx) + Math.PI) * 3.4), 0, 0, 31);
    return (r < 1.5 ? (ray > 0.45 ? EYE_HI : iris) : ray > 0.6 ? iris : EYE_DEEP) | GLOW;
  }
  if (r < 2.55) return 0x6a3410;
  const vein = Math.abs(Math.sin(Math.atan2(dy, dx) * 5 + Math.sin(r * 2.4) * 0.9));
  return vein < 0.16 && r > 2.9 ? 0xc47a62 : r > 3.1 ? 0xd8ccac : 0xf4ecd4;
}

/**
 * A cyclops's head. `form` adds what it wears; `wear(q)` paints that and anything standing off the skin; `tusks` is
 * how long the lower tusks are, `copper` bands them, `clay` paints the face, `slit` narrows the pupil.
 */
function cyclopsHead(ramp, K, { tusks = 3.2, copper = false, mark = () => 0, form = [], wear = () => 0, slit = false, iris = EYE, box = [-13, 13, -4, 22, -11, 12], shell = 1.3, lid = 0 } = {}) {
  const shapes = [
    ell('skull', [0, 8.9, -1], [7.2, 6.9, 7.3]),
    ell('skull', [0, 11.2, -1.6], [6.7, 6, 6.8]),
    ell('jaw', [0, 1.9, 1.8], [6.4, 3.9, 5.6]),
    ell('chin', [0, -0.7, 5], [3.5, 2.1, 2.3]),
    path('brow', [[-5.9, 8.2, 3.4], [-4, 11.2, 5.5], [0, 12.1, 6.5], [4, 11.2, 5.5], [5.9, 8.2, 3.4]], 1.6, 1.6),
    path('bag', [[-4.3, 5.7, 4.9], [-2.2, 4.6, 6.1], [0, 4.2, 6.5], [2.2, 4.6, 6.1], [4.3, 5.7, 4.9]], 1.05, 1.05),
    ell('eye', [0, EY, 4.5], [3.55, 3.5, 3.2], { hard: true }),
    ell('nose', [0, 3.7, 7.5], [1.85, 1.6, 1.9]),
    path('lipTop', [[-4.3, 1.9, 5.1], [0, 2.3, 6.7], [4.3, 1.9, 5.1]], 0.78, 0.78),
    path('lip', [[-4.4, 0, 5.4], [0, -0.3, 7.2], [4.4, 0, 5.4]], 1.05, 1.05),
    ...both((k) => [
      ell('cheek', [k * 4.9, 4.7, 3], [2.8, 2.7, 3.1]),
      ell('jowl', [k * 5.1, 0.9, 1.2], [2.4, 2.7, 3.6]),
      ell('nostril', [k * 1.75, 3.2, 6.9], [1.15, 1.05, 1.3]),
      ell('ear', [k * 7.9, 6.5, -0.6], [1.15, 3.1, 2.4], { rot: [0, k * 0.4, k * -0.22] }),
      path('tusk', [[k * 3.5, 0.3, 6.6], [k * 4.4, 2.2, 7.7], [k * 4.5, 0.6 + tusks, 7.3]], 1.2, 0.3, { hard: true }),
    ]),
    ...[-2, -1, 0, 1, 2].map((i) => slab('tooth', [i * 1.2, 1, 6.7 - Math.abs(i) * 0.28], [0.48, 0.8, 0.5], 0.2)),
    ...form,
  ];
  return carveForm({
    K, box, shapes, shell, blend: 1.1, core: ramp[0], paint: (q) => {
      const { x, y, z, d, tag } = q;
      const w = wear(q);
      if (w) return w < 0 ? 0 : w;
      if (tag === 'eye') {
        // The lids: a fold of skin over the ball, heavy above and thin below.
        const up = y - EY - 1.75 + lid + Math.abs(x) * 0.14;
        const low = EY - 2.25 - y + Math.abs(x) * 0.1;
        if (up > 0 || low > 0) return d < 0.85 ? (Math.min(Math.abs(up), Math.abs(low)) < 0.5 ? ramp[0] : flesh(ramp, q, -0.08)) : 0;
        return d <= 0 ? eyeball(q, iris, slit) : 0;
      }
      if (d > 0) return 0;
      if (tag === 'tusk') {
        const t = q.shape.along(x, y, z);
        if (copper && Math.abs(t - 0.42) < 0.13) return toneAt(COPPER, 0.6 + q.ny * 0.3);
        return toneAt(BONE, 0.45 + t * 0.5 + q.nz * 0.1);
      }
      if (tag === 'tooth') return y > 1.4 ? BONE[3] : BONE[2];
      // Behind the teeth it is dark.
      if (z > 4.2 && y > 0.4 && y < 1.6 && Math.abs(x) < 4.2 && tag !== 'lip' && tag !== 'lipTop' && tag !== 'cheek') return 0x1c0c0a;
      const m = mark(q);
      if (m) return m;
      if (tag === 'ear') return q.nx * Math.sign(x) > 0.55 && Math.hypot(y - 6.6, z + 0.6) < 1.7 ? ramp[0] : flesh(ramp, q, -0.06);
      if (tag === 'nostril' && q.ny < -0.25) return ramp[0];
      if (tag === 'lip' || tag === 'lipTop') return flesh(ramp, q, -0.2);
      if (tag === 'brow') return flesh(ramp, q, Math.abs((((x + 20) % 2.6) - 1.3)) < 0.3 && q.ny > 0 ? -0.2 : 0.02);
      if (tag === 'bag') return flesh(ramp, q, -0.14);
      // Lines across the forehead, and warts.
      if (tag === 'skull' && z > 3 && Math.abs(((y + Math.cos(x * 0.5) * 0.5) % 1.7) - 0.85) < 0.28 && Math.abs(x) < 4.6 && y > 12.6) return flesh(ramp, q, -0.2);
      if (hash3(Math.floor(x * 0.8), Math.floor(y * 0.8), Math.floor(z * 0.8), 32) > 0.975) return ramp[1];
      return flesh(ramp, q);
    },
  });
}

/** Hair drawn in strands down whatever it hangs on. */
const strands = (ramp, u, v, s = 41) => toneAt(ramp, 0.2 + hash3(Math.floor(u * 1.3), Math.floor((v + hash3(Math.floor(u * 1.3), 0, 0, s) * 5) / 4), 0, s + 1) * 0.75);
/** A braid: its lobes cross from side to side down its length. */
const braid = (ramp, t, x, n) => toneAt(ramp, 0.3 + 0.5 * Math.abs(Math.sin(t * n * Math.PI + (x > 0 ? 0.8 : -0.8))));

/* ------------------------------------------------------------ what they carry ------------------------------------------------------------ */

/** A haft wound in hide where it is held. */
const gripWrap = (uy, a, ramp = HIDE) => {
  const f = (((uy / 1.7 + a / (Math.PI * 2)) % 1) + 1) % 1;
  return f < 0.25 ? ramp[0] : toneAt(ramp, 0.35 + f * 0.45);
};

/**
 * A club that was a tree, carved where the cutlass is (the grip at the fist, the trunk up the blade's line).
 * `len` long and `r` thick at the head; `iron` hoops it; `roots` leaves the root ball on, bound in iron, with tusks
 * and broken blades driven into it. Without them it is set with shards of flint lashed in with rope.
 */
function paintClub(K, len, r, { iron = false, roots = false } = {}) {
  const shapes = [path('trunk', [[0, -9, 0], [0, 4, 0], [0.4, len * 0.45, 0.2], [-0.3, len * 0.8, 0], [0, len - r * 0.6, 0]], 1.35, r, { pow: 1.15 })];
  // Knots and the stubs of branches.
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4 + 0.6;
    const y = len * (0.42 + i * 0.075);
    const rr = r * (0.5 + i * 0.09);
    shapes.push(path('stub', [[Math.sin(a) * rr * 0.6, y, Math.cos(a) * rr * 0.6], [Math.sin(a) * (rr + 1.9), y + 1.6, Math.cos(a) * (rr + 1.9)]], 1.3, 0.85));
  }
  const hoops = iron ? [0.52, 0.68, 0.84].map((f) => len * f) : [];
  if (roots) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      const long = 9 - (i % 3) * 1.8;
      const at = (o, y) => [Math.sin(a + o * 0.03) * o, y, Math.cos(a + o * 0.03) * o];
      shapes.push(path('root', [at(r * 0.4, len - 4), at(r * 0.95, len + 1), at(r + 2.6, len + long * 0.6), at(r + 2 + (i % 2) * 2, len + long)], 1.9, 0.6));
    }
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.5;
      const y = len * (0.6 + (i % 3) * 0.08);
      shapes.push(path(i % 3 === 2 ? 'blade' : 'fang', [[Math.sin(a) * r * 0.6, y, Math.cos(a) * r * 0.6], [Math.sin(a) * r * 1.35, y + 0.8, Math.cos(a) * r * 1.35], [Math.sin(a) * r * 1.95, y + 3.4, Math.cos(a) * r * 1.95]], 1.35, 0.3, { hard: true }));
    }
  } else {
    for (let i = 0; i < 7; i++) {
      const a = i * 2.05;
      const y = len * (0.62 + (i % 4) * 0.095);
      shapes.push(ell('flint', [Math.sin(a) * r * 1.0, y, Math.cos(a) * r * 1.0], [0.8, 2, 2.3], { hard: true, rot: [0.3, a + Math.PI / 2, 0] }));
    }
  }
  const reach = roots ? r * 2 + 3 : r + 4;
  return carveForm({
    K, box: [-reach, reach, -11, len + (roots ? 11 : 3), -reach, reach], shapes, shell: 0.9, blend: 1, core: WOOD[1], paint: (q) => {
      const { x, y, z, d, tag } = q;
      const a = Math.atan2(x, z);
      if (y < 9 && tag === 'trunk') {
        if (y < -7.2) return d < 0.7 ? toneAt(BARK, 0.6) : 0;
        if (y > -5.4 && y < 8) return d < 0.45 ? gripWrap(y, a) : 0;
      }
      if (tag === 'fang') return d > 0 ? 0 : toneAt(BONE, 0.4 + q.shape.along(x, y, z) * 0.6);
      if (tag === 'blade') return d > 0 ? 0 : toneAt(IRON, 0.35 + q.shape.along(x, y, z) * 0.6);
      if (tag === 'flint') return d > 0 ? 0 : toneAt(ROCK, 0.3 + q.ny * 0.3 + hash3(Math.floor(x), Math.floor(y), Math.floor(z), 51) * 0.4);
      for (const h of hoops) if (Math.abs(y - h) < 1.3 && tag !== 'root') return d > 0.8 ? 0 : Math.abs(y - h) > 0.8 ? IRON[1] : ((a * 5) % 2.2 + 2.2) % 2.2 < 0.8 ? IRON[4] : toneAt(IRON, 0.55 + q.nz * 0.2);
      // Rope lashed round the head, holding the flints in.
      if (!iron && [0.58, 0.8].some((f) => Math.abs(y - len * f) < 1.2)) return d > 0.6 ? 0 : ((y * 2.4 + a * 4) % 2 + 2) % 2 < 0.8 ? HIDE[1] : HIDE[4];
      if (d > 0.45) return 0;
      if (tag === 'stub' && q.shape.along(x, y, z) > 0.86) return WOOD[4];
      // Bark in long plates, split to the pale wood between them.
      const split = Math.abs(Math.sin(a * 5 + Math.sin(y * 0.35) * 0.9));
      if (d > 0) return split > 0.42 ? toneAt(BARK, 0.35 + q.ny * 0.2 + hash3(Math.floor(a * 3), Math.floor(y / 4), 0, 52) * 0.5) : 0;
      if (y > len - 0.8 && !roots) return Math.floor(Math.hypot(x, z) * 1.3) % 2 ? WOOD[4] : WOOD[2];
      return split > 0.42 ? BARK[1] : vnoise(a * 3, y * 0.2, 0, 53) > 0.62 ? WOOD[3] : BARK[0];
    },
  });
}

/** Brakk's crook: a whole young ash, its head bent round into a hook shod with iron, hung with the herd's bells. */
function paintCrook(K) {
  const L = 52;
  const shapes = [
    path('haft', [[0, -9, 0], [0.3, 14, 0.2], [-0.2, 34, 0], [0, L, 0], [0, L + 4.4, 2.2], [0, L + 6.4, 6], [0, L + 4.8, 9.9], [0, L + 0.6, 11.6], [0, L - 3.2, 10.6]], 1.55, 1.15),
    path('iron', [[0, L + 1.4, 11.5], [0, L - 2.6, 11.3], [0, L - 5.8, 8.6]], 1.6, 0.4, { hard: true }),
    ...[0, 1, 2].map((i) => ell('bell', [0, L - 6 - i * 0.8 - (i === 1 ? 1.4 : 0), 1.9 + i * 1.9], [1.1, 1.5, 1.1], { hard: true })),
    path('cord', [[0, L - 1, 0.6], [0, L - 3.6, 2.4], [0, L - 3.4, 5.6], [0, L - 1.6, 9.8]], 0.36, 0.36, { hard: true }),
  ];
  return carveForm({
    K, box: [-4, 4, -11, L + 9, -4, 15], shapes, shell: 0.6, blend: 0.8, core: WOOD[1], paint: (q) => {
      const { x, y, z, d, tag } = q;
      if (tag === 'bell') return d > 0 ? 0 : y < L - 7.4 - (z > 3 && z < 5 ? 1.4 : 0) ? COPPER[1] : toneAt(COPPER, 0.5 + q.ny * 0.35 + q.nz * 0.1);
      if (tag === 'cord') return d > 0 ? 0 : HIDE[3];
      if (tag === 'iron') return d > 0 ? 0 : toneAt(IRON, 0.45 + q.ny * 0.25 + q.nz * 0.2);
      const a = Math.atan2(x, z);
      if (y < -7) return d > 0.5 ? 0 : toneAt(IRON, 0.5);
      if (y > -5.4 && y < 9) return d > 0.4 ? 0 : gripWrap(y, a);
      for (const b of [30, 44]) if (Math.abs(y - b) < 1.3 && z < 3) return d > 0.6 ? 0 : Math.abs(y - b) < 0.5 ? BONE[3] : BONE[1];
      if (d > 0) return 0;
      // Notches cut in the haft: one for every ram he has lost.
      if (y > 16 && y < 28 && q.nz > 0.4 && Math.abs((y % 2) - 1) < 0.35) return WOOD[0];
      return toneAt(WOOD, 0.45 + vnoise(a * 2, y * 0.18, 0, 54) * 0.5 - q.crease * 0.2);
    },
  });
}

/** Mogra's staff: a splinter of standing stone held in the roots of a dead ash, cut with the eye. */
function paintStoneStaff(K) {
  const L = 44;
  const shapes = [
    path('haft', [[0, -9, 0], [0.3, 12, 0.3], [-0.3, 28, -0.2], [0, L, 0]], 1.25, 1.5),
    ell('stone', [0, L + 6.6, 0], [2.4, 9.6, 3.7], { hard: true }),
    ...[0, 1, 2, 3].map((i) => {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      return path('claw', [[Math.sin(a) * 0.8, L - 4, Math.cos(a) * 0.8], [Math.sin(a) * 2.9, L - 0.5, Math.cos(a) * 3.6], [Math.sin(a) * 2.7, L + 4.6, Math.cos(a) * 3.9], [Math.sin(a) * 1.6, L + 7.4, Math.cos(a) * 2.8]], 1.05, 0.4);
    }),
    ...both((k) => path('cord', [[k * 1.2, L - 3, -1], [k * 1.9, L - 8, -1.4], [k * 1.5, L - 12, -1.2]], 0.34, 0.34, { hard: true })),
    ...both((k) => ell('charm', [k * 1.5, L - 13.4, -1.2], [0.9, 1.5, 0.9], { hard: true })),
  ];
  return carveForm({
    K, box: [-5, 5, -11, L + 17, -6, 6], shapes, shell: 0.4, blend: 0.8, core: ROCK[1], paint: (q) => {
      const { x, y, z, d, tag } = q;
      if (tag === 'stone') {
        if (d > 0) return 0;
        const r = Math.hypot(y - L - 6.4, z * 0.9);
        if (Math.abs(q.nx) > 0.5) {
          if (r < 0.75) return EYE_HI | GLOW;
          if (r > 1.35 && r < 2.35) return EYE | GLOW;
          // Rays cut round the eye.
          if (r > 2.9 && r < 4.6 && Math.abs(Math.sin(Math.atan2(y - L - 6.4, z) * 4)) < 0.24) return EYE_DEEP | GLOW;
        }
        return toneAt(ROCK, 0.5 + q.ny * 0.25 + (vnoise(x * 0.4, y * 0.4, z * 0.4, 55) - 0.5) * 0.7);
      }
      if (tag === 'charm') return d > 0 ? 0 : toneAt(BONE, 0.6 + q.ny * 0.3);
      if (tag === 'cord') return d > 0 ? 0 : HIDE[3];
      if (y > -5.4 && y < 8) return d > 0.4 ? 0 : gripWrap(y, Math.atan2(x, z), ROBE);
      return d > 0 ? 0 : toneAt(BARK, 0.55 + vnoise(Math.atan2(x, z) * 2, y * 0.25, 0, 56) * 0.5 - q.crease * 0.3);
    },
  });
}

/** A boulder, faceted and lichened; `eye` cuts a burning eye in its face (the Stone-Seer's seeing-stone). `net` slings it in rope. */
function paintRock(K, r, { eye = false, net = false, seed = 85 } = {}) {
  const shapes = [ell('rock', [0, 0, 0], [r, r * 0.88, r * 0.96])];
  for (let i = 0; i < 6; i++) {
    const v = [hash3(i, 1, 0, seed) - 0.5, hash3(i, 2, 0, seed) - 0.5, hash3(i, 3, 0, seed) - 0.5];
    const l = Math.hypot(...v) || 1;
    shapes.push(ell('rock', v.map((c) => (c / l) * r * 0.5), r * (0.56 + hash3(i, 4, 0, seed) * 0.14)));
  }
  return carveForm({
    K, box: [-(r + 2), r + 2, -(r + 2), r + 3, -(r + 2), r + 2], shapes, shell: net ? 0.7 : 0.2, blend: 0.6, core: ROCK[1], paint: (q) => {
      const { x, y, z, d } = q;
      if (net) {
        const u = Math.atan2(x, z) * r * 0.9;
        if (Math.abs((((u + y) % 3.4) + 3.4) % 3.4 - 1.7) < 0.36 || Math.abs((((u - y) % 3.4) + 3.4) % 3.4 - 1.7) < 0.36) return d < 0.55 ? HIDE[d > 0.2 ? 4 : 2] : 0;
      }
      if (d > 0) return 0;
      if (eye && z > 0) {
        const e = Math.hypot(x, y);
        if (e < r * 0.2) return EYE_HI | GLOW;
        if (e > r * 0.34 && e < r * 0.54) return EYE | GLOW;
        if (e > r * 0.66 && Math.abs(Math.sin(Math.atan2(y, x) * 4)) < 0.24) return EYE_DEEP | GLOW;
      }
      if (!eye && q.ny > 0.3 && vnoise(x * 0.5, y * 0.5, z * 0.5, seed + 2) > 0.66) return 0x6c7048;
      return toneAt(ROCK, 0.46 + q.ny * 0.28 - q.crease * 0.2 + (vnoise(x * 0.34, y * 0.34, z * 0.34, seed + 1) - 0.5) * 0.5);
    },
  });
}

/* ------------------------------------------------------------ what they wear ------------------------------------------------------------ */

/** A ring of horns round a limb (a bracer's spikes): `n` of them `L` long out from radius `r`, on a studded band. */
function paintSpikeRing(K, r, n, L, band, spike) {
  const shapes = [hoop('band', [0, 0, 0], r - 0.3, 1.15, 'y', { h: 2 })];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4;
    shapes.push(path('horn', [[Math.sin(a) * r, 0, Math.cos(a) * r], [Math.sin(a) * (r + L * 0.6), 0.3, Math.cos(a) * (r + L * 0.6)], [Math.sin(a) * (r + L), 1.4, Math.cos(a) * (r + L)]], 1.25, 0.25, { hard: true }));
  }
  const m = r + L + 1.5;
  return carveForm({
    K, box: [-m, m, -3.5, 3.5, -m, m], shapes, core: band[1], paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'horn') return toneAt(spike, 0.35 + q.shape.along(q.x, q.y, q.z) * 0.6);
      return Math.abs(q.y) > 1.5 ? band[4] : Math.abs(q.y) < 0.5 && ((Math.atan2(q.x, q.z) * r) % 2.2 + 2.2) % 2.2 < 0.9 ? band[4] : toneAt(band, 0.45 + (hash3(Math.floor(q.x), 0, Math.floor(q.z), 61) - 0.5) * 0.4);
    },
  });
}

/** A shield strapped on as armour: dished iron with a copper rim, rivets, a boss and a spike, and the cuts it has taken. */
function paintShieldPlate(K, r, spike = 0) {
  return carveAt(K, [-(r + 1), r + 1, -(r + 1), r + 1, -3, 4 + spike], (x, y, z) => {
    const d = Math.hypot(x, y);
    const a = Math.atan2(x, y);
    if (spike && z > 1.4 && z < 1.6 + spike && Math.hypot(x, y) < 1.35 * (1 - (z - 1.6) / spike) + 0.25) return toneAt(BONE, 0.35 + ((z - 1.6) / spike) * 0.6);
    if (d > r) return 0;
    const dish = 1.9 * (1 - (d / r) ** 2);
    const lift = d < r * 0.3 ? 1.3 * Math.sqrt(1 - (d / (r * 0.3)) ** 2) : d > r - 1.3 ? 0.7 : 0;
    if (z > dish + 0.6 + lift || z < dish - 1) return 0;
    if (d < r * 0.3) return toneAt(COPPER, 0.55 + y / r);
    if (d > r - 1.3) return ((a * r * 0.6) % 2.6 + 2.6) % 2.6 < 0.9 ? COPPER[4] : COPPER[2];
    // Four straps of copper across the iron, and old cuts.
    if (Math.abs(Math.sin(a * 2)) < 0.9 / d) return COPPER[1];
    if (Math.abs(y - x * 0.6 - 1) < 0.34 && d < r * 0.85) return IRON[0];
    return toneAt(IRON, 0.5 + (y / r) * 0.3 + (vnoise(x * 0.6, y * 0.6, 0, 62) - 0.5) * 0.5);
  });
}

/** A skull for a buckle: some lesser giant's, one socket in the middle of it. */
function paintSkullBuckle(K, r) {
  const shapes = [ell('skull', [0, 0.6, 0], [r, r * 0.92, r * 0.62]), ell('jaw', [0, -r * 0.72, 0.2], [r * 0.58, r * 0.5, r * 0.5]), ...both((k) => ell('cheek', [k * r * 0.52, -r * 0.24, r * 0.3], [r * 0.32, r * 0.28, r * 0.3])), ...both((k) => path('tusk', [[k * r * 0.4, -r * 0.8, r * 0.4], [k * r * 0.62, -r * 0.3, r * 0.75]], 0.55, 0.2, { hard: true }))];
  return carveForm({
    K, box: [-(r + 1), r + 1, -(r * 1.5), r + 1.6, -1.5, r], shapes, blend: 0.7, core: BONE[0], paint: (q) => {
      if (q.d > 0 || q.z < -1) return 0;
      const s = Math.hypot(q.x, q.y - 0.8);
      if (s < r * 0.34) return s < r * 0.12 ? EYE | GLOW : 0x1a0c04;
      if (q.tag === 'jaw' && Math.abs(q.y + r * 0.62) < 0.8 && Math.floor((q.x + 20) / 0.9) % 2) return BONE[0];
      if (Math.abs(q.x) < 0.45 && q.y < -0.7 && q.y > -r * 0.5) return BONE[0];
      return toneAt(BONE, 0.58 + q.ny * 0.24 - q.crease * 0.4);
    },
  });
}

/** What hangs over the shoulders and down the back: a roll of it round the neck and a skin behind. `fur(q)` paints it. */
function paintMantle(B, len, fur, more = [], shell = 2, K = B.K) {
  const { W, D, shoulderX: X, neck } = B;
  const shapes = [
    path('roll', [[X - 3.4, -3.2, 1.6], [X - 4, -1.6, -2.2], [neck + 2.4, 0.2, -3.6], [0, 1.2, -neck - 1.2], [-neck - 2.4, 0.2, -3.6], [-X + 4, -1.6, -2.2], [-X + 3.4, -3.2, 1.6]], 2.5, 2.5),
    ...both((k) => path('roll', [[k * (X - 4), -2, -1], [k * (neck + 3), -0.8, 3.4], [k * (neck + 1), -4.6, D * 0.9 + 0.8]], 2.3, 1.5)),
    ell('back', [0, -len * 0.42, -(D + 0.6)], [W * 0.98, len * 0.68, 2.3]),
    ...more,
  ];
  const hem = ragged(len, 16, 5, 71);
  return carveForm({
    K, box: [-(X + 2), X + 2, -(len + 2), 5, -(D + 6), D + 6], shapes, shell, blend: 1.6, core: PELT[0], paint: (q) => {
      if (q.tag === 'back' && (-q.y > hem(q.x / W) || q.z > -D * 0.55)) return 0;
      return fur(q);
    },
  });
}

/* ------------------------------------------------------------ the five of them ------------------------------------------------------------ */

const paintKilt = (ramp, seed, stitch = true) => (p) => {
  const u = p.a * 11;
  const patch = hash3(Math.floor((u + p.h * 0.3) / 5.4), Math.floor(p.h / 6.4), 0, seed);
  const fx = (((u + p.h * 0.3) % 5.4) + 5.4) % 5.4;
  const fy = ((p.h % 6.4) + 6.4) % 6.4;
  // Skins sewn edge to edge with thongs, each its own brown, worn pale at the hem.
  if (stitch && p.e > 0.45) {
    if (Math.min(fx, fy) < 0.5) return ramp[0];
    if ((fx < 1.4 && fy % 1.6 < 0.6) || (fy < 1.4 && fx % 1.6 < 0.6)) return ramp[4];
  }
  return toneAt(ramp, 0.4 + (patch - 0.5) * 0.4 + p.fold * 0.16 + (p.hem < 1 ? 0.25 : 0) - p.t * 0.06);
};
const paintWool = (p) => {
  const l = wool(p.x, p.h, p.z, (p.e - 0.4) * 2.4, 1.6);
  return l < 0 ? 0 : toneAt(FLEECE, l + 0.06);
};

function dress(parts, piece, key, { head, headK = 0.25, worn, skinOpts = {}, ...body }) {
  const B = BUILD[key];
  const ramp = SKIN[key];
  rebody(parts, piece, B, {
    shell: 1.8,
    core: ramp[0],
    head: () => cyclopsHead(ramp, B.K + headK, head),
    paint: (part, k, q) => {
      q.W = B.W;
      const c = worn(part, k, q, B);
      return c < 0 ? 0 : c || skin(ramp, part, k, q, skinOpts);
    },
    ...body,
  });
  parts.eyes = parts.head;
  return B;
}

export function bruteExtras(parts, piece) {
  const B = dress(parts, piece, 'brute', {
    skinOpts: { hair: 0.5, scars: [[-8, 21, -3.4, 14.6], [3, 12.4, 8.6, 10]] },
    head: {
      box: [-13, 13, -4, 23, -12, 12],
      form: [
        ell('hair', [0, 17.4, -1.8], [2.4, 2.8, 2.4]),
        path('hair', [[0, 18.4, -2.4], [0, 19, -5.4], [0.4, 15, -8.6], [0.8, 10.4, -9.6]], 1.9, 0.7),
        hoop('tie', [0, 15.4, -1.6], 1.7, 0.6),
        path('pin', [[-4.6, 16.4, -1.4], [4.6, 17.4, -2]], 0.5, 0.42, { hard: true }),
        hoop('ring', [8.7, 3.2, -0.8], 1.15, 0.36, 'x'),
      ],
      wear: (q) => {
        if (q.tag === 'hair') return q.d > 0 ? -1 : strands(HAIR, Math.atan2(q.x, q.z + 3) * 4, q.y);
        if (q.tag === 'tie') return q.d > 0 ? -1 : HIDE[3];
        if (q.tag === 'pin') return q.d > 0 ? -1 : BONE[3];
        if (q.tag === 'ring') return q.d > 0 ? -1 : COPPER[3];
        return 0;
      },
      // Three days of stubble along the jaw.
      mark: (q) => (q.tag === 'jaw' || q.tag === 'jowl' || q.tag === 'chin') && q.y < 1.4 && hash3(Math.floor(q.x * 1.2), Math.floor(q.y * 1.2), Math.floor(q.z * 1.2), 33) > 0.66 ? SKIN.brute[1] : 0,
    },
    worn: (part, k, q) => {
      if (part === 'torso') {
        const b = belt(q, 0.8, 5.6, 1.3, HIDE, BONE);
        if (b) return b;
        // One shoulder of a bear's skin, held across the chest by a strap.
        const off = q.y - (13.5 + q.x * 0.72);
        const s = strap(q, off * 0.8, 1.4, q.x * 1.4, 0.95, HIDE);
        if (s && q.y > 5) return s;
        if (off * 0.8 > 1.4 && q.x < -3 && q.y > 14 && q.y < 27) {
          const l = shag(q.x * 1.3 + q.z, q.y, q.d, 1.7);
          return l < 0 ? 0 : toneAt(PELT, l);
        }
      }
      if (part === 'foreArm' && k > 0) return wound(q, -10, -2.4, HIDE);
      if (part === 'foreArm' && (Math.abs(q.y + 9) < 0.8 || Math.abs(q.y + 7) < 0.8) && q.tag !== 'hand') return q.d > 0.7 ? 0 : ((Math.atan2(q.x, q.z) * 4) % 1.6 + 1.6) % 1.6 < 1.1 ? BONE[3] : HIDE[1];
      if (part === 'upperArm' && k < 0 && q.y > -3.4) {
        const l = shag(q.x * 1.3 + q.z, q.y, q.d, 1.7);
        return l < 0 ? 0 : toneAt(PELT, l);
      }
      return part === 'shin' ? furBoot(q, -17.6, -5.2, PELT) : 0;
    },
  });
  hangSkirt(parts, piece, 'kilt', {
    len: 20, flare: 2.6, layers: [
      { out: 0.5, thick: 1.1, hem: ragged(13.5, 11, 5, 91), folds: 9, deep: 0.5, paint: paintKilt(HIDE, 92) },
      { out: -0.8, thick: 1.2, hem: ragged(20, 15, 4.5, 93), folds: 11, deep: 0.5, paint: (p) => toneAt(PELT, 0.45 + p.fold * 0.2 + (p.hem < 1.2 ? 0.25 : 0) + (hash3(Math.floor(p.a * 14), Math.floor(p.h / 3), 0, 94) - 0.5) * 0.4) },
    ],
  });
  // Trophies at his belt.
  hang(parts.body, piece, 'trophy', () => paintSkullBuckle(B.K, 2.5), -8.6, 0.6, B.D * 0.86);
  parts.sword.add(piece('club', () => paintClub(B.K, 34, 4.4)));
}

export function hurlerExtras(parts, piece) {
  const B = dress(parts, piece, 'hurler', {
    hands: [graspForm(BUILD.hurler.arm, -1, 3.2, 2.6)],
    skinOpts: { scars: [[2, 20, 7, 15]] },
    head: {
      tusks: 2.4,
      box: [-13, 13, -9, 19, -13, 12],
      form: [
        path('hair', [[-4.6, 11, -5], [-6, 5, -7.4], [-5.4, -3, -7.6]], 2.4, 0.9),
        path('hair', [[0, 12, -6.6], [0, 5, -8.8], [0, -5, -8.8]], 3, 1),
        path('hair', [[4.6, 11, -5], [6, 5, -7.4], [5.4, -3, -7.6]], 2.4, 0.9),
        path('tail', [[2, 13.2, -7.4], [3.4, 10, -10], [3, 5.6, -10.6]], 0.8, 0.5, { hard: true }),
      ],
      wear: (q) => {
        if (q.tag === 'hair') return q.d > 0 ? -1 : strands(HAIR, q.x + q.z * 0.4, q.y);
        if (q.tag === 'tail') return q.d > 0 ? -1 : RUST;
        // The headband: a strip of red cloth with a flint let into it.
        if (q.tag !== 'eye' && q.y > 12.6 && q.y < 15) {
          if (q.d > 0.85) return 0;
          if (q.z > 4 && Math.hypot(q.x, q.y - 13.8) < 1) return ROCK[4];
          return Math.min(q.y - 12.6, 15 - q.y) < 0.4 ? 0x5e1f14 : (hash3(Math.floor(Math.atan2(q.x, q.z) * 5), Math.floor(q.y), 0, 34) > 0.5 ? RUST : 0x84301c);
        }
        return 0;
      },
      // Two fingers of ash drawn down under the eye.
      mark: (q) => q.z > 2 && q.y < 5.6 && q.y > 1.8 && Math.abs(Math.abs(q.x) - 3.9) < 1.1 && Math.abs(Math.abs(q.x) - 3.9) > 0.3 && q.tag !== 'nose' ? 0x3a322a : 0,
    },
    worn: (part, k, q) => {
      if (part === 'torso') {
        const b = belt(q, 1.2, 5, 1.1);
        if (b) return b;
        const off = q.y - (15.5 - q.x * 0.92);
        const s = strap(q, off * 0.74, 1.9, q.x * 1.4, 1.1, HIDE, BONE);
        if (s && q.y > 5) return s;
      }
      // The throwing arm is bound to the shoulder.
      if (part === 'foreArm' && q.tag !== 'finger' && q.tag !== 'thumb') return wound(q, k < 0 ? -10.6 : -9.6, -1.6, k < 0 ? ROBE : HIDE);
      if (part === 'upperArm' && k < 0) return wound(q, -12, -5, ROBE);
      return part === 'shin' ? wound(q, -17.8, -3.6, HIDE, 2.3) : 0;
    },
  });
  hangSkirt(parts, piece, 'kilt', {
    len: 18, flare: 2.2, layers: [
      { out: 0.6, thick: 1, hem: (a) => (Math.abs(a) < 0.62 ? 17 - Math.abs(a) * 6 : 5), folds: 0, paint: (p) => (p.hem < 1 || Math.abs(Math.abs(p.a) - 0.5) < 0.05 ? 0x5e1f14 : toneAt([0x5e1f14, 0x84301c, RUST, 0xb04c30], 0.5 + (hash3(Math.floor(p.a * 8), Math.floor(p.h / 3), 0, 95) - 0.5) * 0.5)) },
      { out: -0.6, thick: 1.2, hem: ragged(17, 13, 5, 96), folds: 9, deep: 0.5, paint: paintKilt(HIDE, 97) },
    ],
  });
  // A netted bag of boulders at the left hip, and the next one always in the left hand: the same arm throws it.
  parts.bag = hang(parts.body, piece, 'bag', () => paintRock(B.K, 4.6, { net: true, seed: 95 }), 11.5, 0.5, -1.5);
  parts.gun = hang(parts.handL, piece, 'rock', () => paintRock(B.K, 3.2), 0, -2.6, 0.5);
  parts.gun.userData.muzzle = [0, 0, 0];
  parts.sword.visible = false;
}

/** The horns of a ram, curled down past the jaw and forward again. */
const ramHorns = () => both((k) => {
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const s = i / 14;
    const a = -0.6 + s * 5;
    const r = 5.4 * (1 - s * 0.36);
    pts.push([k * (7.4 + s * 4.4), 11.4 + Math.cos(a) * r, -1.6 - Math.sin(a) * r]);
  }
  return path('horn', pts, 2.7, 0.5, { hard: true });
});

export function herdmasterExtras(parts, piece) {
  const B = dress(parts, piece, 'herd', {
    skinOpts: { hair: 0.7, scars: [[-7, 14, -2, 11], [4, 21, 9, 17], [1, 9.6, 6, 11]] },
    head: {
      tusks: 4,
      lid: 0.3,
      box: [-15, 15, -9, 21, -11, 13],
      shell: 1.9,
      form: [
        ...ramHorns(),
        ell('ram', [0, 14.4, 4.4], [3, 2, 4.8], { rot: [0.42, 0, 0] }),
        ell('ram', [0, 15, -1], [6.6, 3.6, 6.8]),
        ...both((k) => ell('beard', [k * 5, -1, 3], [2.6, 3.6, 3.2])),
        ell('beard', [0, -3, 4.8], [3.8, 4.4, 2.9]),
      ],
      wear: (q) => {
        const { x, y, z, d, tag } = q;
        if (tag === 'horn') {
          if (d > 0) return -1;
          const t = q.shape.along(x, y, z);
          return ((t * 26) % 1) < 0.34 ? BONE[0] : toneAt(BONE, 0.4 + t * 0.35 + q.ny * 0.14);
        }
        if (tag === 'beard') {
          const l = wool(x, y, z, d, 1.4);
          return l < 0 ? -1 : toneAt(GREY, l);
        }
        if (tag === 'ram' || (tag === 'skull' && y > 12.4)) {
          if (d > 0.5) return -1;
          // The dead ram's sockets and the seam down its nose.
          if (Math.hypot(Math.abs(x) - 2.6, y - 14.4, z - 5.4) < 1.15) return 0x1a120c;
          if (Math.abs(x) < 0.36 && z > 3) return BONE[0];
          return toneAt(BONE, 0.62 + q.ny * 0.2 - q.crease * 0.4 + (vnoise(x * 0.5, y * 0.5, z * 0.5, 35) - 0.5) * 0.3);
        }
        return 0;
      },
    },
    worn: (part, k, q) => {
      if (part === 'torso') {
        const w = belt(q, 0.6, 5.8, 1.5, HIDE, COPPER);
        if (w) return w;
        // Two broad straps crossed over the chest and the back, studded with copper.
        for (const m of [-1, 1]) {
          const s = strap(q, (q.y - (17.6 + m * q.x * 0.62)) * 0.85, 1.45, q.x * 1.3 * m, 0.95, HIDE, COPPER);
          if (s && q.y > 5.8 && q.y < 26) return s;
        }
      }
      if (part === 'foreArm' && q.tag !== 'finger' && q.tag !== 'thumb') return belt(q, -10.4, -4.2, 1, HIDE);
      if (part === 'shin') {
        if (q.y > -18 && q.y < -4.6 && q.tag !== 'toe') {
          if (Math.abs(q.y + 8.4) < 0.7 || Math.abs(q.y + 13.4) < 0.7) return q.d < 1.1 ? HIDE[2] : 0;
          const l = wool(q.x, q.y, q.z, q.d, 1.7);
          return l < 0 ? 0 : toneAt(FLEECE, l);
        }
      }
      return 0;
    },
  });
  parts.head.scale.setScalar(1.12);
  hang(parts.body, piece, 'boss', () => paintShieldPlate(B.K, 3.5), 0, 17.4, B.D + 0.9);
  for (const elbow of [parts.elbowL, parts.elbowR]) hang(elbow, piece, 'bracer', () => paintSpikeRing(B.K, B.arm * 0.86, 5, 3, HIDE, BONE), 0, -7.4, 0);
  hangSkirt(parts, piece, 'fleece', {
    len: 21, flare: 3, layers: [
      { out: 0.4, thick: 1.8, hem: ragged(15, 11, 4, 98), folds: 7, deep: 0.5, paint: paintWool },
      { out: -1, thick: 1.2, hem: ragged(21, 15, 4, 99), folds: 11, deep: 0.5, paint: paintKilt(HIDE, 100) },
    ],
  });
  parts.cape = hang(parts.body, piece, 'mantle', () => paintMantle(B, 22, (q) => {
    const l = wool(q.x, q.y, q.z, q.d, 1.9);
    return l < 0 ? 0 : toneAt(FLEECE, l + 0.04);
  }, [], 2, 1.3), 0, 25.5, 0);
  // The horn he calls the flock with, slung at his hip.
  hang(parts.body, piece, 'horn', () => carveForm({
    K: B.K, box: [-4, 4, -9, 4, -5, 5], core: BONE[0], shapes: [path('horn', [[0, 2, -3], [0, -3, -2.6], [0, -5.6, 0.6], [0, -4.4, 3.8]], 0.8, 2.3)], paint: (q) => {
      if (q.d > 0) return 0;
      const t = q.shape.along(q.x, q.y, q.z);
      return t < 0.1 || t > 0.9 || Math.abs(t - 0.55) < 0.05 ? toneAt(COPPER, 0.6 + q.ny * 0.3) : toneAt(BONE, 0.7 - t * 0.5 + q.ny * 0.2);
    },
  }), -(B.W * 0.92), 1.5, 2.4);
  parts.sword.add(piece('crook', () => paintCrook(B.K)));
  parts.staff = 22;
}

export function seerExtras(parts, piece) {
  const rune = (x, y) => {
    // Marks cut in her skin that burn: short strokes, up, across and slant.
    const i = Math.floor(y / 3.2);
    const fy = (((y % 3.2) + 3.2) % 3.2) - 1.6;
    const kind = Math.floor(hash3(i, 0, 0, 36) * 4);
    return Math.abs(fy) < 1.15 && (kind === 0 ? Math.abs(x) < 0.32 : kind === 1 ? Math.abs(Math.abs(x) - 0.8) < 0.3 : kind === 2 ? Math.abs(x - fy * 0.7) < 0.32 : Math.abs(x) < 0.32 || (Math.abs(fy) < 0.32 && Math.abs(x) < 1.1));
  };
  const B = dress(parts, piece, 'seer', {
    hands: [graspForm(BUILD.seer.arm, -1, 3.5, 4.4)],
    head: {
      tusks: 2.2,
      lid: 0.5,
      headK: 0.3,
      iris: 0xffe08a,
      box: [-14, 14, -15, 25, -13, 12],
      form: [
        // A crown of standing stones, grown out of her skull, the tallest behind.
        ...[-2, -1, 0, 1, 2].map((i) => slab('stone', [i * 3.3, 15.4 + (2 - Math.abs(i)) * 1.5, -3.4 - (2 - Math.abs(i)) * 0.9], [1.35, 3.6 + (2 - Math.abs(i)) * 1.35, 0.95], 0.7, { rot: [0.16, 0, -i * 0.17] })),
        ...both((k) => path('hair', [[k * 5.2, 11.4, 0.4], [k * 7.6, 6, 3], [k * 6.8, -2, 5.6], [k * 6.2, -9, 6.6], [k * 6, -13.4, 6.4]], 1.9, 1.1)),
        path('locks', [[0, 12, -6], [0, 4, -8.4], [0, -8, -8.6]], 4.2, 2, { flat: 1.4 }),
      ],
      wear: (q) => {
        const { x, y, z, d, tag } = q;
        if (tag === 'stone') {
          if (d > 0) return -1;
          if (q.nz > 0.6 && Math.abs(x) < 1.3 && rune(x, y - 1)) return EYE | GLOW;
          return toneAt(ROCK, 0.55 + q.ny * 0.25 + (vnoise(x * 0.5, y * 0.5, z * 0.5, 37) - 0.5) * 0.6);
        }
        if (tag === 'hair') {
          const t = q.shape.along(x, y, z);
          if (d > 0) return -1;
          for (const r of [0.42, 0.7, 0.93]) if (Math.abs(t - r) < 0.035) return toneAt(COPPER, 0.6 + q.nz * 0.2);
          return braid(GREY, t, x - Math.sign(x) * 6.6, 13);
        }
        if (tag === 'locks') return d > 0 ? -1 : strands(GREY, x * 1.1, y, 42);
        // A band of beads across the brow.
        if (tag === 'skull' && Math.abs(y - 13) < 0.8 && d < 0.8) return ((Math.atan2(x, z) * 7) % 1.7 + 1.7) % 1.7 < 1.1 ? (z > 5 && Math.abs(x) < 0.9 ? EYE | GLOW : BONE[3]) : HIDE[1];
        return 0;
      },
      // Her eye is ringed in white clay, and white runs down from it.
      mark: (q) => {
        const r = Math.hypot(q.x, q.y - EY);
        if (q.z < 2 || q.tag === 'nose' || q.tag === 'nostril' || q.tag === 'lip') return 0;
        if (r > 3.6 && r < 5.2 && hash3(Math.floor(q.x * 1.4), Math.floor(q.y * 1.4), 0, 38) > 0.16) return CLAY;
        return q.y < 4 && [-3.6, -1.9, 1.9, 3.6].some((c) => Math.abs(q.x - c) < 0.4) && q.y > -2.4 ? CLAY : 0;
      },
    },
    worn: (part, k, q) => {
      if (part === 'torso') {
        const w = belt(q, 1, 4.6, 1.1, ROBE, COPPER);
        if (w) return w;
        // A binding across the breast, crossed at the back.
        if (q.y > 15 && q.y < 21.4) {
          const f = (((q.y + q.x * 0.24) % 1.7) + 1.7) % 1.7;
          if (q.d < 0.9) return f < 0.4 ? ROBE[0] : toneAt(ROBE, 0.45 + f * 0.24 + q.ny * 0.2);
          return 0;
        }
        if (q.d <= 0 && q.nz > 0.3 && q.y > 5 && q.y < 14.6 && rune(q.x, q.y)) return EYE_DEEP | GLOW;
      }
      if (part === 'foreArm' && q.tag !== 'finger' && q.tag !== 'thumb' && q.tag !== 'hand') {
        const w = wound(q, -10.6, -6, BONE, 1.5, 0.7);
        if (w) return w;
      }
      if (part === 'upperArm') {
        // Bands of white clay round the arm, and a line of marks between them.
        if (q.d <= 0 && (Math.abs(q.y + 4) < 0.6 || Math.abs(q.y + 9.8) < 0.6)) return CLAY;
        if (q.d <= 0 && q.nx * k > 0.5 && q.y < -4.6 && q.y > -9.2 && rune(q.z, q.y)) return EYE_DEEP | GLOW;
      }
      return part === 'shin' ? wound(q, -17.6, -9, ROBE, 2) : 0;
    },
  });
  parts.head.scale.setScalar(1.1);
  hangSkirt(parts, piece, 'robe', {
    len: 31, flare: 3.6, open: 1.2, layers: [
      { out: 0.7, thick: 0.9, hem: (a) => (Math.abs(a) < 0.5 ? 25 - Math.abs(a) * 8 : 0), paint: (p) => (p.hem < 1.1 || Math.abs(p.a) > 0.42 ? CLAY : rune(p.a * 9, p.h) ? EYE | GLOW : toneAt(ROBE, 0.22 + (hash3(Math.floor(p.a * 9), Math.floor(p.h / 4), 0, 101) - 0.5) * 0.3)) },
      { out: -0.7, thick: 1.2, hem: ragged(30, 19, 3.4, 102), folds: 13, deep: 0.9, paint: (p) => (Math.abs(p.hem - 3.4) < 0.6 ? CLAY : p.hem < 0.9 ? ROBE[0] : toneAt(ROBE, 0.48 + p.fold * 0.34 - p.t * 0.12)) },
    ],
  });
  // Tusks and knucklebones round her neck, and slabs of the Rockery's own stone over her shoulders.
  parts.collar = hang(parts.body, piece, 'collar', () => paintCollar(B.K, 6.6, 7), 0, 25.4, 0.4);
  for (const k of [-1, 1]) {
    hang(parts.body, piece, `slab${k}`, () => carveForm({
      K: B.K, box: [-8, 8, -5, 9, -6, 6], core: ROCK[1], blend: 0.6, shell: 0.3,
      shapes: [slab('stone', [k * 0.6, 0, 0], [4.8, 1.7, 4.4], 1, { rot: [0, 0, -k * 0.42] }), slab('stone', [k * 2.6, 3, -1.4], [1.5, 4.4, 1.3], 0.7, { rot: [0.16, 0, -k * 0.36] }), slab('stone', [k * 4.6, 1.6, 1.2], [1.2, 3.2, 1.2], 0.6, { rot: [-0.1, 0, -k * 0.6] })],
      paint: (q) => {
        if (q.d > 0.3 || (q.d > 0 && !(q.ny > 0.5 && vnoise(q.x * 0.6, 0, q.z * 0.6, 39) > 0.5))) return 0;
        if (q.d > 0) return 0x5d6640;
        return q.nz > 0.6 && rune(q.x - k * 2, q.y) ? EYE | GLOW : toneAt(ROCK, 0.52 + q.ny * 0.28 + (vnoise(q.x * 0.4, q.y * 0.4, q.z * 0.4, 40) - 0.5) * 0.6);
      },
    }), k * (B.shoulderX - 2.6), 24.6, 0);
  }
  parts.sword.add(piece('stonestaff', () => paintStoneStaff(B.K)));
  parts.staff = 20;
  // The seeing-stone turns over her open left hand; she sends it down the line she has marked.
  parts.gun = hang(parts.handL, piece, 'seeingstone', () => paintRock(B.K, 3.5, { eye: true, seed: 99 }), 0, -4.4, 0.5);
  parts.orb = parts.gun;
  parts.gun.userData.muzzle = [0, 0, 0];
}

/** A collar of knucklebones; tusks taken from lesser kings hang from it down the chest, the longest in the middle. */
function paintCollar(K, r, long) {
  const shapes = [hoop('cord', [0, 0, 0], r, 0.5)];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    shapes.push(ell('bone', [Math.sin(a) * r, 0, Math.cos(a) * r], [1.05, 1.25, 1.05], { hard: true }));
  }
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.34;
    const L = long - Math.abs(i) * 1.1;
    const p = (o, y) => [Math.sin(a) * o, y, Math.cos(a) * o];
    shapes.push(path('tusk', [p(r + 0.7, -0.6), p(r + 1.9, -L * 0.55), p(r + 1.5, -L)], 1.15, 0.25, { hard: true }));
  }
  return carveForm({
    K, box: [-(r + 3), r + 3, -(long + 1), 2.5, -(r + 3), r + 4], shapes, core: BONE[0], paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'cord') return HIDE[1];
      if (q.tag === 'tusk') return q.y > -2 ? toneAt(COPPER, 0.6 + q.ny * 0.3) : toneAt(BONE, 0.4 + q.shape.along(q.x, q.y, q.z) * 0.55);
      return toneAt(BONE, 0.55 + q.ny * 0.3);
    },
  });
}

/** Urgoth's crown: six shields beaten out and riveted to a band, a spearhead standing behind each gap between them. */
const crownForm = () => {
  const out = [hoop('band', [0, 12.6, -0.6], 7.1, 1.15, 'y', { h: 1.5 })];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const s = ell('shield', [Math.sin(a) * 7.6, 15.8, Math.cos(a) * 7.6 - 0.6], [3.4, 3.9, 0.85], { hard: true, rot: [0, a, 0] });
    s.a = a;
    s.metal = i % 2 ? COPPER : IRON;
    out.push(s);
    const b = a + Math.PI / 6;
    out.push(path('spear', [[Math.sin(b) * 7, 13, Math.cos(b) * 7 - 0.6], [Math.sin(b) * 7.3, 18, Math.cos(b) * 7.3 - 0.6], [Math.sin(b) * 7.6, 22.4, Math.cos(b) * 7.6 - 0.6]], 0.95, 0.25, { hard: true }));
  }
  return out;
};

export function kingExtras(parts, piece) {
  const paint = (q) => {
    // Three strokes of white clay drawn down over the heart with the fingers, and a hand's print on the belly.
    for (let i = 0; i < 3; i++) if (Math.abs(q.x + 8.4 - i * 2 - (q.y - 19) * 0.16) < 0.62 && q.y > 14.6 - i * 0.6 && q.y < 22.6 - i * 0.4 && hash3(Math.floor(q.x * 2), Math.floor(q.y * 1.4), 0, 43) > 0.14) return CLAY;
    return 0;
  };
  const B = dress(parts, piece, 'king', {
    skinOpts: { hair: 0.6, scars: [[3, 23, 10, 15.4], [1.4, 21.4, 7.6, 14.4], [-9, 12, -3, 9.4], [4, 9.4, 9.6, 11.6]] },
    headK: 0.35,
    head: {
      tusks: 5.2, copper: true, slit: true, lid: 0.35, box: [-15, 15, -15, 25, -12, 14],
      form: [
        ...crownForm(),
        path('beard', [[0, -1.6, 4.6], [0, -6, 6.4], [0, -13, 7]], 3.6, 1.3, { flat: 1.3 }),
        ...both((k) => path('side', [[k * 5, 1.4, 3.2], [k * 5.8, -4, 5.2], [k * 4.6, -9.4, 6.6]], 2.3, 0.95)),
        hoop('ring', [8.9, 3.1, -0.8], 1.4, 0.42, 'x'),
        hoop('ring', [-8.9, 3.1, -0.8], 1.4, 0.42, 'x'),
        hoop('nosering', [0, 2.4, 8.6], 1.15, 0.36, 'z'),
      ],
      wear: (q) => {
        const { x, y, z, d, tag } = q;
        if (tag === 'shield') {
          if (d > 0) return -1;
          const { a, metal } = q.shape;
          const u = x * Math.cos(a) - (z + 0.6) * Math.sin(a);
          const r = Math.hypot(u / 3.4, (y - 15.8) / 3.9);
          // The one in front carries his eye; the rest a boss of bone.
          if (r < 0.3) return a === 0 ? (r < 0.15 ? EYE_HI : EYE) | GLOW : BONE[3];
          if (r > 0.78) return metal[4];
          if (Math.abs(r - 0.6) < 0.08 && Math.floor(Math.atan2(u, y - 15.8) * 2.4) % 2) return metal[4];
          return toneAt(metal, 0.42 + (y - 15.8) * 0.05 + (vnoise(u * 0.7, y * 0.7, i6(a), 44) - 0.5) * 0.5);
        }
        if (tag === 'band') return d > 0 ? -1 : ((Math.atan2(x, z) * 6) % 1.8 + 1.8) % 1.8 < 0.7 && Math.abs(y - 12.6) < 0.8 ? COPPER[4] : toneAt(IRON, 0.5 + q.ny * 0.2);
        if (tag === 'spear') return d > 0 ? -1 : toneAt(IRON, 0.4 + q.shape.along(x, y, z) * 0.55);
        if (tag === 'ring' || tag === 'nosering') return d > 0 ? -1 : COPPER[4];
        if (tag === 'beard' || tag === 'side') {
          if (d > 0) return -1;
          const t = q.shape.along(x, y, z);
          for (const r of tag === 'beard' ? [0.55, 0.88] : [0.62, 0.94]) if (Math.abs(t - r) < 0.05) return toneAt(COPPER, 0.65 + q.nz * 0.2);
          return t > 0.3 ? braid(RUSSET, t, x - (tag === 'side' ? Math.sign(x) * 5 : 0), 9) : strands(RUSSET, x * 1.3, y, 45);
        }
        return 0;
      },
      mark: (q) => (q.z > 1 && q.y < 5.4 && q.y > 2.2 && Math.abs(q.x) > 3 && Math.abs(((q.y + Math.abs(q.x) * 0.3) % 1.7) - 0.85) < 0.42 ? CLAY : 0),
    },
    worn: (part, k, q) => {
      if (part === 'torso') {
        const w = belt(q, 0, 6.4, 1.7, HIDE, COPPER);
        if (w) return w;
        for (const m of [-1, 1]) {
          const s = strap(q, (q.y - (18 + m * q.x * 0.58)) * 0.86, 1.6, q.x * 1.3 * m, 1.05, HIDE, COPPER);
          if (s && q.y > 6.4 && q.y < 26) return s;
        }
        if (q.d <= 0 && q.nz > 0.1) return paint(q);
      }
      if (part === 'foreArm' && q.tag !== 'finger' && q.tag !== 'thumb' && q.tag !== 'hand' && q.y < -3 && q.y > -10.6) {
        // Copper sleeves in three lames.
        const f = (((q.y + 10.6) % 2.55) + 2.55) % 2.55;
        if (q.d > 0.7 + f * 0.26) return 0;
        return f < 0.4 ? COPPER[0] : f > 2 ? COPPER[4] : toneAt(COPPER, 0.42 + q.nz * 0.2 + (hash3(Math.floor(Math.atan2(q.x, q.z) * 2), Math.floor((q.y + 10.6) / 2.55), 0, 46) - 0.5) * 0.3);
      }
      if (part === 'upperArm' && q.d <= 0 && (Math.abs(q.y + 6.4) < 0.75 || Math.abs(q.y + 8.8) < 0.75) && hash3(Math.floor(Math.atan2(q.x, q.z) * 4), 0, 0, 47) > 0.1) return CLAY;
      return part === 'shin' ? furBoot(q, -17.8, -4.4, PELT, [-7.4, -12.4]) : 0;
    },
  });
  // A king's head is a size too big for his shoulders.
  parts.head.scale.setScalar(1.3);
  hangSkirt(parts, piece, 'kilt', {
    len: 23, flare: 3.4, layers: [
      // Plates cut from broken shields hang over the front and the hips.
      { out: 1.3, thick: 0.9, from: 1, hem: (a) => (Math.abs(((((a + 0.42) % 0.84) + 0.84) % 0.84) - 0.42) < 0.34 ? 11 - Math.abs(((((a + 0.42) % 0.84) + 0.84) % 0.84) - 0.42) * 8 : 0), paint: (p) => {
        const m = Math.floor((p.a + 0.42) / 0.84) % 2 ? IRON : COPPER;
        return p.hem < 0.9 || p.h < 1.9 ? m[4] : Math.abs(p.h - 3.4) < 0.5 && Math.floor(p.a * 12) % 2 ? m[4] : toneAt(m, 0.5 - p.t * 0.2 + (vnoise(p.a * 8, p.h * 0.5, 0, 48) - 0.5) * 0.5);
      } },
      { out: 0, thick: 1.2, hem: ragged(18, 13, 5, 103), folds: 9, deep: 0.5, paint: paintKilt(HIDE, 104) },
      { out: -1.2, thick: 1.2, hem: ragged(23, 17, 4.6, 105), folds: 13, deep: 0.5, paint: (p) => toneAt(PELT, 0.45 + p.fold * 0.2 + (p.hem < 1.2 ? 0.25 : 0) + (hash3(Math.floor(p.a * 16), Math.floor(p.h / 3), 0, 106) - 0.5) * 0.4) },
    ],
  });
  // Where the straps cross, a shield boss; a skull for a buckle; shields for a shoulder and knees.
  hang(parts.body, piece, 'boss', () => paintShieldPlate(B.K, 4.2), 0, 17.6, B.D + 1);
  hang(parts.body, piece, 'buckle', () => paintSkullBuckle(B.K + 0.3, 3.8), 0, 4, B.D * 1.36);
  const pauldron = hang(parts.body, piece, 'pauldron', () => paintShieldPlate(B.K, 7.4, 5), -(B.shoulderX + 1.8), 28, 0);
  pauldron.rotation.set(-Math.PI / 2, -0.62, 0);
  for (const [elbow, knee] of [[parts.elbowL, parts.kneeL], [parts.elbowR, parts.kneeR]]) {
    hang(elbow, piece, 'bracer', () => paintSpikeRing(B.K, B.arm * 0.86, 6, 3.6, COPPER, BONE), 0, -7.4, 0);
    hang(knee, piece, 'kneecap', () => paintShieldPlate(B.K, 4.4, 2.4), 0, 0.5, B.leg * 0.86);
  }
  parts.cape = hang(parts.body, piece, 'mantle', () => paintMantle(B, 26, (q) => {
    if (q.tag === 'claw') return q.d > 0 ? 0 : toneAt(BONE, 0.4 + q.shape.along(q.x, q.y, q.z) * 0.5);
    const l = shag(q.x * 0.9 + q.z * 0.7, q.y, q.d, 2.1);
    return l < 0 ? 0 : toneAt(PELT, l);
    // The beast's forepaws hang down over his chest, claws and all.
  }, both((k) => [path('paw', [[k * 8.2, -2.6, B.D * 0.72], [k * 9, -7, B.D + 1.4], [k * 8.4, -10.6, B.D + 1.5]], 2, 2.2), ...[-1, 0, 1].map((i) => path('claw', [[k * 8.4 + i * 1.3, -11.4, B.D + 2.4], [k * 8.4 + i * 1.5, -14, B.D + 2.8]], 0.7, 0.2, { hard: true }))])), 0, 25.5, 0);
  parts.collar = hang(parts.body, piece, 'collar', () => paintCollar(B.K, 8.4, 7.4), 0, 25.4, 0.4);
  parts.sword.add(piece('oak', () => paintClub(B.K, 46, 5.4, { iron: true, roots: true })));
  parts.shouldered = true;
  // The boulder he tears out of the floor: hidden until he does (src/entities/areaBossAI.js moves it).
  parts.boulder = hang(parts.hip.parent, piece, 'boulder', () => paintRock(B.K, 7, { seed: 87 }));
  parts.boulder.visible = false;
}

const i6 = (a) => Math.round(a * 3);
