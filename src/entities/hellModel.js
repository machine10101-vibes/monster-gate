import { S } from '../data/pirates.js';
import { hash3 } from '../engine/voxel.js';
import { GLOW } from './piratePaint.js';
import { shard, tongue } from './cinderModel.js';
import { both, carveForm, clamp01, ell, hoop, links, path, plates, ramp01, shine, slab, toneAt, vnoise, web } from './giantForm.js';
import { carveAt, graspForm, hang, hangSkirt, hoofForm, leather, ragged, rebody } from './giantBody.js';

/**
 * The demons of the Hellmaw, carved on the bodies of src/entities/giantBody.js: hoofed, clawed and horned, in hide the
 * red of blood with the mark of the pit burned into it. What they wear is black iron, bolted on. Their fire is the red
 * of blood too, never the orange of the Emberdeep's. Lengths are in the skeleton's units; +z is the way they face.
 */

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

const HORN = [0x0d0a0e, 0x1a1519, 0x2a2328, 0x41363a, 0x62534f, 0x8d7a6c];
const IRON = [0x121116, 0x1f1d24, 0x312e38, 0x494552, 0x6a6575, 0x958f9e];
const BONE = [0x4c3a2a, 0x7a6248, 0xa88e6a, 0xcdb68e, 0xe8d8b4];
const HIDE = [0x1b1012, 0x2b181b, 0x3e2326, 0x563235, 0x704649];
const RAG = [0x1c0a0e, 0x300f15, 0x48161d, 0x632028, 0x803038];
const BRASS = [0x4a2c12, 0x74481c, 0xa06a2a, 0xcb9440, 0xecc474];
const WHITE = 0xffe6da | GLOW;
const HOT = 0xff8a72 | GLOW;
const FIRE = 0xff3040 | GLOW;
const RED = 0xc8102a | GLOW;
const DEEP = 0x74061a | GLOW;
const CHAR = 0x0b0608;

const SKIN = {
  brute: [0x35090d, 0x561116, 0x791b1c, 0x9b2b25, 0xbd4334, 0xda6448],
  caller: [0x38191b, 0x592a2a, 0x7b3e3a, 0x9b5850, 0xb8786a, 0xd29c88],
  warden: [0x240e13, 0x3e171d, 0x5a2329, 0x783236, 0x964845, 0xb26558],
  tyrant: [0x29060b, 0x480b12, 0x6b121a, 0x8f1e20, 0xb4342a, 0xd6573c],
};

/** `K` is how finely each is carved: the larger it stands, the finer, so a voxel is about as big on all of them. */
const BUILD = {
  brute: { W: 14, D: 8.8, belly: 0.3, arm: 5.7, leg: 5.6, shoulderX: 19, legX: 6.8, neck: 5.6, K: 1.45 },
  caller: { W: 9, D: 5.8, belly: 0, arm: 3.2, leg: 4.1, shoulderX: 13, legX: 5, neck: 3, K: 1.45 },
  warden: { W: 13.4, D: 8.6, belly: 0.5, arm: 5.3, leg: 6, shoulderX: 18.4, legX: 7, neck: 5, K: 1.6 },
  tyrant: { W: 15, D: 9.2, belly: 0, arm: 6.1, leg: 6.9, shoulderX: 20.6, legX: 7.8, neck: 5.6, K: 1.65 },
};

/* ------------------------------------------------------------ hide, horn, iron, fire ------------------------------------------------------------ */

const LIGHT = { base: 0.52, top: 0.22, front: 0.1, fold: 0.44, mottle: 0.24, size: 4, seed: 401 };
const flesh = (ramp, q, more = 0) => toneAt(ramp, shine(q, LIGHT) + more);
/** Hellfire: near white at the foot, blood red at the tips. */
const blaze = (q, shift = 0) => {
  if (q.d > 0) return 0;
  const t = q.shape.along(q.x, q.y, q.z) + (vnoise(q.x * 0.55, q.y * 0.22, q.z * 0.55, 402) - 0.5) * 0.55 + shift;
  return t < 0.12 ? WHITE : t < 0.36 ? HOT : t < 0.7 ? FIRE : t < 0.9 ? RED : DEEP;
};
const burn = (h) => (h > 0.86 ? WHITE : h > 0.62 ? HOT : h > 0.36 ? FIRE : h > 0.18 ? RED : h > 0.06 ? DEEP : CHAR);
const iron = (q, more = 0) => toneAt(IRON, 0.42 + q.ny * 0.28 + q.nz * 0.1 + more + (vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 403) - 0.5) * 0.3);
/** Horn in rings, paler toward the point; `hot` is how far up it hellfire still shows between them. */
const keratin = (q, rings = 12, hot = 0) => {
  if (q.d > 0) return 0;
  const t = q.shape.along(q.x, q.y, q.z);
  const f = (t * rings) % 1;
  if (t < 0.93 && f < 0.24) return t < hot ? (q.d > -0.25 ? burn(0.72 - (t / hot) * 0.6) : 0) : HORN[0];
  return toneAt(HORN, 0.2 + t * 0.42 + q.ny * 0.2 + (f > 0.8 ? 0.12 : 0));
};
/** A plate of black iron standing on the body: `u`, `v` from its middle, `hw`, `hh` half its size, a bolt at each corner. */
function plate(q, u, v, hw, hh, th = 1.15) {
  const e = Math.min(hw - Math.abs(u), hh - Math.abs(v));
  if (e < 0 || q.d > th) return 0;
  if (Math.abs(Math.abs(u) - hw + 1.5) < 0.62 && Math.abs(Math.abs(v) - hh + 1.5) < 0.62) return IRON[5];
  return e < 0.5 ? IRON[4] : e < 1 ? IRON[1] : iron(q, 0.04);
}
/** The mark of the pit: a ring, a stroke down through it and a pair of horns. True on the strokes, for (u, v) from its middle. */
export function pitMark(u, v, r = 3) {
  const a = Math.abs(u) / r;
  const b = v / r;
  return Math.abs(Math.hypot(a, b) - 1) < 0.15 || (a < 0.13 && b > -1.6 && b < 0.3) || (Math.abs(b - 0.3 - a * 0.9) < 0.17 && a < 0.62);
}
/** A band riveted round a limb between `y0` and `y1`. */
function ring(q, y0, y1, th = 1.2, more = 0) {
  if (q.y < y0 || q.y > y1 || q.d > th) return 0;
  const e = Math.min(q.y - y0, y1 - q.y);
  if (e < 0.45) return IRON[4];
  const a = ((Math.atan2(q.x, q.z) * 4.4) % 1.6 + 1.6) % 1.6;
  return Math.abs(q.y - (y0 + y1) / 2) < 0.6 && a < 0.7 ? IRON[5] : iron(q, more);
}
/** A chain wound round a limb: links lying one way and standing the other. */
function wrapped(q, y0, y1, pitch = 3.2) {
  if (q.y < y0 || q.y > y1 || q.d > 1.3) return 0;
  const a = Math.atan2(q.x, q.z) / (Math.PI * 2);
  const run = q.y / pitch + a;
  const f = (((run % 1) + 1) % 1) - 0.5;
  if (Math.abs(f) > 0.34) return 0;
  const n = (((a + Math.floor(run)) * 9) % 2 + 2) % 2;
  if (n < 1) {
    // A link lying flat: a ring with a hole in it.
    const h = Math.hypot(f * 2.6, (n - 0.5) * 1.7);
    return h > 0.86 || (h < 0.34 && q.d > 0.1) ? 0 : q.d > 0.95 ? 0 : toneAt(IRON, 0.66 + q.ny * 0.3);
  }
  return Math.abs(f) < 0.13 ? toneAt(IRON, 0.8 + q.ny * 0.2) : 0;
}

/** Bare demon's hide, wherever nothing is worn over it: claws, hooves, ribs, scars, and the brand burned into it. */
function hide(ramp, part, k, q, { ribs = 0.16, brand = null } = {}) {
  const { x, y, z, d, tag } = q;
  if (tag === 'spur' || tag === 'claw') return keratin(q, 7);
  if (d > 0) return 0;
  if (tag === 'hoof') return Math.abs(x) < 0.5 ? HORN[0] : toneAt(HORN, 0.34 + q.ny * 0.3 + (Math.abs(((y + 40) % 1.7) - 0.85) < 0.26 ? -0.16 : 0.1));
  if (tag === 'tuft') return toneAt(HORN, 0.24 + hash3(Math.floor(Math.atan2(x, z) * 5), Math.floor((y + 30) / 1.6), 0, 404) * 0.5);
  if (tag === 'finger' || tag === 'thumb') {
    const t = q.shape.along(x, y, z);
    // The hands go black toward the claws.
    return t > 0.74 ? toneAt(HORN, 0.3 + (t - 0.74) * 1.6) : Math.abs(t - 0.26) < 0.05 || Math.abs(t - 0.54) < 0.05 ? ramp[0] : flesh(ramp, q, -t * 0.4);
  }
  if (part === 'torso') {
    if (brand && q.nz > 0.1 && pitMark(x - brand[0], y - brand[1], brand[2])) return d > -0.5 ? RED : DEEP;
    if (Math.abs(q.nx) > 0.42 && y > 8 && y < 18.6 && Math.abs((((y + Math.abs(z) * 0.4) % 2.6) + 2.6) % 2.6 - 1.3) < 0.4) return flesh(ramp, q, -ribs);
    // Dark down the spine and over the shoulders.
    return flesh(ramp, q, z < -1 ? -0.16 : 0);
  }
  if (part === 'shin') return flesh(ramp, q, -0.06 - ramp01(-6, -17, y) * 0.34);
  if (part === 'foreArm') return flesh(ramp, q, -ramp01(-6, -13, y) * 0.2);
  // Old cuts across the thick of the arm.
  if (part === 'upperArm' && q.nz > 0 && [[-4, 0.5], [-6.6, 0.4], [-9, 0.6]].some(([h, s]) => Math.abs(y - h - x * s * k) < 0.4 && Math.abs(x) < 2.6)) return ramp[5];
  return flesh(ramp, q);
}

/* ------------------------------------------------------------ skulls ------------------------------------------------------------ */

/** A horned skull about `c`, `r` across: a buckle, a boss, a lantern. */
function skullShapes(c, r, { horns = 1, jaw = true } = {}) {
  const at = (x, y, z) => [c[0] + x * r, c[1] + y * r, c[2] + z * r];
  return [
    ell('cranium', at(0, 0.24, -0.06), [r * 0.92, r * 0.84, r * 0.94]),
    ell('muzzle', at(0, -0.46, 0.34), [r * 0.56, r * 0.46, r * 0.6]),
    ...(jaw ? [ell('muzzle', at(0, -0.98, 0.26), [r * 0.56, r * 0.26, r * 0.56])] : []),
    ...both((k) => [
      ell('cranium', at(k * 0.6, -0.16, 0.42), [r * 0.3, r * 0.26, r * 0.34]),
      ...(horns ? [path('skhorn', [at(k * 0.7, 0.62, 0), at(k * 1.4, 0.86, 0.04), at(k * 1.8 * Math.min(1.2, horns), 1.5 * horns, 0.24), at(k * 1.6 * Math.min(1.2, horns), 2.1 * horns, 0.5)], r * 0.32, 0.2, { hard: true })] : []),
    ]),
  ];
}
function skullPaint(q, c, r, ramp, { lit = 1 } = {}) {
  if (q.d > 0) return 0;
  if (q.tag === 'skhorn') return keratin(q, 8);
  const x = (q.x - c[0]) / r;
  const y = (q.y - c[1]) / r;
  const z = (q.z - c[2]) / r;
  const ax = Math.abs(x);
  if (z > 0.1) {
    const e = Math.hypot((ax - 0.4) * 0.92, y - 0.1 + ax * 0.2);
    if (e < 0.28) return !lit ? CHAR : e < 0.14 ? WHITE : e < 0.21 ? HOT : RED;
    if (ax < 0.17 && ax > 0.03 && y > -0.42 && y < -0.14) return CHAR;
    if (y < -0.62 && y > -0.86) return Math.floor((x + 9) / 0.19) % 2 ? toneAt(ramp, 0.9) : lit ? RED : CHAR;
  }
  return toneAt(ramp, 0.56 + q.ny * 0.26 + q.nz * 0.08 - q.crease * 0.4 + (vnoise(q.x * 0.6, q.y * 0.6, q.z * 0.6, 405) - 0.5) * 0.3);
}
const paintSkullPiece = (K, r, ramp = BONE, opts = {}) => carveForm({
  K, box: [-r * 2.6, r * 2.6, -r * 1.5, r * 2.6 * (opts.horns || 1), -r * 1.1, r * 1.3], blend: r * 0.24, core: ramp[0], shapes: skullShapes([0, 0, 0], r, opts), paint: (q) => (q.z < -r * 0.8 ? 0 : skullPaint(q, [0, 0, 0], r, ramp, opts)),
});

/* ------------------------------------------------------------ heads ------------------------------------------------------------ */

/** The Ravager's: a battering ram with teeth. Horns that sweep forward past the snout, and a jaw of tusks. */
const bruteHead = (K) => carveForm({
  K, box: [-17, 17, -6, 24, -12, 21], blend: 1.1, shell: 0.8, core: SKIN.brute[0],
  shapes: [
    ell('skull', [0, 8.8, -0.4], [6.7, 6.2, 7.2]),
    ell('snout', [0, 5.2, 5.8], [4.5, 3.4, 4.6]),
    ell('nose', [0, 7.2, 9.4], [2.7, 1.5, 1.6]),
    path('brow', [[-6.2, 10.4, 3.2], [-3, 10.2, 7.2], [0, 9.2, 8.4], [3, 10.2, 7.2], [6.2, 10.4, 3.2]], 1.6, 1.6),
    path('jaw', [[-6, 3.4, -1], [-5, -0.6, 4.2], [0, -1.6, 9], [5, -0.6, 4.2], [6, 3.4, -1]], 2.7, 2.7),
    ...both((k) => [
      path('horn', [[k * 5.2, 12.6, -0.6], [k * 11, 13.8, -3], [k * 14.6, 13, 2.4], [k * 13.2, 13, 10], [k * 9.8, 16, 17]], 3.1, 0.3, { hard: true, pow: 1.1 }),
      path('tusk', [[k * 3.7, -0.2, 8], [k * 5.4, 3, 9.8], [k * 5.2, 7.4, 9.6]], 1.4, 0.25, { hard: true }),
      path('tusk', [[k * 5.4, 0.6, 4], [k * 7.2, 3, 4.4], [k * 7, 5.6, 4.2]], 1.05, 0.22, { hard: true }),
      path('ear', [[k * 6, 8.8, -1.4], [k * 9, 9.4, -4.6], [k * 11, 10.8, -6.8]], 1.7, 0.3, { flat: 0.6 }),
      ell('cheek', [k * 4.6, 5, 3], [2.2, 2, 3]),
    ]),
    ...[0, 1, 2, 3].map((i) => shard('spur', [0, 14 - i * i * 0.5, 2 - i * 3], [0, 0.72, -0.62], 6 - i * 0.4, 1.4)),
  ],
  paint: (q) => {
    const { x, y, z, d, tag } = q;
    if (tag === 'horn') return keratin(q, 15);
    if (tag === 'spur') return keratin(q, 5);
    if (tag === 'tusk') return d > 0 ? 0 : toneAt(BONE, 0.3 + q.shape.along(x, y, z) * 0.7);
    // An iron strap riveted over the snout, with the ring he was led by.
    if (z > 1 && y > 3 && Math.abs(z - 5.6) < 1.1 && tag !== 'jaw' && tag !== 'brow') return d > 0.7 ? 0 : Math.abs(z - 5.6) > 0.7 ? IRON[4] : iron(q, 0.06);
    if (d > 0) return 0;
    const ax = Math.abs(x);
    if (z > 4) {
      const e = Math.hypot((ax - 3.3) * 0.72, y - 8.4 - (ax - 3.3) * 0.3);
      if (e < 1.05) return e < 0.5 ? WHITE : FIRE;
      if (e < 1.6) return SKIN.brute[0];
      if (tag === 'nose' && Math.hypot(ax - 1.2, y - 6.9) < 0.62 && z > 9) return RED;
      // The mouth, and the teeth in it.
      if (y > 0.7 && y < 3.4 && ax < 5) return Math.floor((x + 30.5) / 1.3) % 2 && (y > 2.4 || y < 1.6) ? toneAt(BONE, 0.8) : y > 1.5 && y < 2.5 ? FIRE : CHAR;
    }
    return flesh(SKIN.brute, q, (tag === 'nose' ? -0.2 : 0) - (z < -1 ? 0.14 : 0) + (tag === 'brow' ? 0.08 : 0));
  },
});

/** The Caller's: a skull's grin in a torn cowl of its own skin, and horns that curl back over it. */
const callerHead = (K) => carveForm({
  K, box: [-13, 13, -9, 25, -17, 10], blend: 1, shell: 1.1, core: SKIN.caller[0],
  shapes: [
    ell('face', [0, 8, 0.4], [4.9, 6, 5.6]),
    ell('face', [0, 2.4, 2.8], [3.3, 3.2, 3.4]),
    path('brow', [[-4.2, 9.8, 3], [-2, 10, 5.2], [0, 9, 5.7], [2, 10, 5.2], [4.2, 9.8, 3]], 0.9, 0.9),
    ...both((k) => [
      ell('cheek', [k * 3.4, 5.4, 3.4], [1.4, 1.1, 1.8]),
      path('horn', [[k * 3.8, 12.8, 0.6], [k * 6.6, 18.4, -1.6], [k * 8, 20.4, -8], [k * 8.6, 16, -13.4], [k * 9.4, 10.6, -13], [k * 10, 8.8, -9.4]], 2, 0.3, { hard: true }),
      path('cowl', [[k * 5.4, 11.4, 1.2], [k * 6.3, 5.6, 1.6], [k * 6, -0.6, 1.4], [k * 5.4, -5.6, 3]], 1.35, 0.8),
    ]),
    ell('hood', [0, 9.8, -2.6], [6.6, 6.6, 6.2]),
    ell('hood', [0, 2.6, -4], [6.2, 6.4, 4.6]),
  ],
  paint: (q) => {
    const { x, y, z, d, tag } = q;
    if (tag === 'horn') return keratin(q, 20);
    const ax = Math.abs(x);
    if (tag === 'hood' || tag === 'cowl') {
      // The skin was cut in strips and pulled up; its edge is torn, and it has been stitched where it split.
      if (d > 0.5) return 0;
      if (tag === 'hood' && z > 3.4) return 0;
      if (Math.abs(x + Math.sin(y * 0.9) * 0.5) < 0.42 && z < 0) return CHAR;
      if (Math.abs(x) < 1.4 && z < 0 && ((y % 2) + 2) % 2 < 0.6) return BONE[2];
      const fold = Math.sin(Math.atan2(x, z) * 9 + y * 0.2);
      return toneAt(SKIN.brute, 0.3 + fold * 0.14 + q.ny * 0.22 - q.crease * 0.2);
    }
    if (d > 0) return 0;
    if (z > 2) {
      const e = Math.hypot((ax - 2.2) * 0.9, y - 7.5 + (ax - 2.2) * 0.2);
      if (e < 0.75) return WHITE;
      if (e < 1.15) return FIRE;
      if (e < 1.9) return CHAR;
      if (ax < 0.95 && ax > 0.18 && y > 4.6 && y < 6.4) return CHAR;
      // A grin from ear to ear, turned up at the ends.
      const lip = 2.4 + ax * ax * 0.13;
      if (Math.abs(y - lip) < 1.3 && ax < 4) return Math.abs(y - lip) < 0.34 ? RED : Math.floor((x + 30.45) / 0.9) % 2 ? toneAt(BONE, 0.9) : CHAR;
    }
    return flesh(SKIN.caller, q, 0.06);
  },
});

/** Krazhul's: horns sawn short and capped, and an iron muzzle riveted over everything under the eyes. */
const wardenHead = (K) => carveForm({
  K, box: [-15, 15, -6, 25, -14, 13], blend: 1, shell: 0.9, core: SKIN.warden[0],
  shapes: [
    ell('skull', [0, 9.2, -0.6], [6.4, 6.6, 7]),
    ell('jaw', [0, 2.8, 2], [5.4, 4.4, 5.2]),
    path('brow', [[-5.8, 10.8, 3], [-3, 10.8, 6], [0, 9.8, 6.8], [3, 10.8, 6], [5.8, 10.8, 3]], 1.4, 1.4),
    // The muzzle: a bucket of iron with bars across the mouth, strapped round the back of the skull.
    ell('muzzle', [0, 3.2, 5], [5.5, 5, 5], { hard: true }),
    hoop('strap', [0, 6.2, -0.6], 6.6, 0.75, 'y', { h: 1.5, sq: 1.08 }),
    path('strap', [[0, 7.6, 8], [0, 12, 7], [0, 15.8, 2.4], [0, 15.6, -3.4], [0, 11, -7.4], [0, 6, -7.8]], 0.9, 0.9, { hard: true, flat: 1.5 }),
    ...[-1.5, -0.5, 0.5, 1.5].map((i) => path('bar', [[i * 1.9, 5.6, 9.8 - Math.abs(i) * 0.7], [i * 1.9, 0.6, 9.9 - Math.abs(i) * 0.7]], 0.6, 0.6, { hard: true })),
    ...both((k) => [
      path('stump', [[k * 4.6, 13.4, 0.6], [k * 8.4, 17, 0.6]], 2.6, 2.3, { hard: true }),
      path('horn', [[k * 5.8, 11, -3], [k * 10.4, 13.4, -7], [k * 12.6, 11, -11], [k * 11.4, 6, -12.4]], 2.3, 0.3, { hard: true }),
      ell('cap', [k * 9, 17.6, 0.6], [2.5, 2.2, 2.5], { hard: true }),
      hoop('ring', [k * 7.2, 3.6, -1], 1.5, 0.42, 'x'),
    ]),
  ],
  paint: (q) => {
    const { x, y, z, d, tag } = q;
    if (tag === 'horn') return keratin(q, 12);
    if (tag === 'stump') return keratin(q, 4);
    if (tag === 'cap') return d > 0 ? 0 : Math.abs(y - 17) < 0.4 ? IRON[0] : iron(q, 0.16);
    if (tag === 'ring' || tag === 'bar') return d > 0 ? 0 : iron(q, 0.22);
    if (tag === 'strap') return d > 0 ? 0 : (((y + x + 60) % 3) < 1.1 ? IRON[5] : iron(q, 0.04));
    const ax = Math.abs(x);
    if (tag === 'muzzle') {
      if (d > 0) return 0;
      // Red breath between the bars; a rim with rivets along the top.
      if (z > 6.4 && y > 0.4 && y < 5.4 && ax < 3.6) return burn(0.5 + (vnoise(x * 0.6, y * 0.6, 0, 406) - 0.5) * 0.6);
      if (y > 6.6) return Math.floor((Math.atan2(x, z) + 9) * 6) % 2 ? IRON[5] : IRON[3];
      return Math.abs(y - 0) < 0.35 ? IRON[0] : iron(q);
    }
    if (d > 0) return 0;
    if (z > 3) {
      const e = Math.hypot((ax - 2.9) * 0.62, y - 9.2 + (ax - 2.9) * -0.16);
      if (e < 0.5) return WHITE;
      if (e < 0.95) return HOT;
      if (e < 1.5) return CHAR;
      // A brand over the brow.
      if (y > 11.6 && Math.abs(Math.abs(x) - (y - 11.6) * 0.8) < 0.45 && y < 14.4) return DEEP;
    }
    return flesh(SKIN.warden, q, tag === 'brow' ? 0.1 : 0);
  },
});

/** The Tyrant's: a war mask of flesh, a beard of spines, and six horns for a crown with hellfire standing between them. */
const tyrantHead = (K) => carveForm({
  K, box: [-25, 25, -12, 45, -15, 14], blend: 1.05, shell: 0.9, core: SKIN.tyrant[0],
  shapes: [
    ell('skull', [0, 9.4, -0.6], [6.7, 6.8, 7.1]),
    ell('snout', [0, 5, 4.6], [4.3, 3.8, 4.3]),
    ell('nose', [0, 6.6, 8.2], [1.9, 1.5, 1.3]),
    path('jaw', [[-6, 4, -0.6], [-5, -0.8, 3.4], [0, -2.4, 7.2], [5, -0.8, 3.4], [6, 4, -0.6]], 2.4, 2.4),
    path('brow', [[-7, 13, 2.4], [-3.6, 10.8, 6.6], [0, 8.8, 8.4], [3.6, 10.8, 6.6], [7, 13, 2.4]], 1.6, 1.6),
    ell('mouth', [0, 1.8, 6.2], [3.8, 1.9, 2.8]),
    // The crown: a band of iron let into the bone, and the horns grown up through it.
    hoop('band', [0, 13.4, -0.6], 6.6, 1.05, 'y', { h: 1.5, sq: 1.05 }),
    ...both((k) => [
      path('horn', [[k * 5.4, 13.6, 0.4], [k * 12, 14.4, -1.4], [k * 18.6, 19.4, -2.4], [k * 21.2, 28, 0], [k * 18.4, 37, 4.4]], 3.4, 0.35, { hard: true, pow: 1.15 }),
      path('horn2', [[k * 4.6, 15, -2.6], [k * 8.4, 22, -5.6], [k * 9.4, 30, -6.6], [k * 7.4, 38, -4.4]], 2.4, 0.3, { hard: true }),
      path('horn2', [[k * 2.2, 15.4, 3.6], [k * 3.4, 20.4, 4.4], [k * 3, 25.6, 6.4]], 1.5, 0.25, { hard: true }),
      path('horn2', [[k * 6.6, 8, -1.6], [k * 10.4, 7, -3.4], [k * 13, 4, -2.6], [k * 13.4, 0, 0.4]], 1.8, 0.25, { hard: true }),
      ell('cheek', [k * 4.5, 5.6, 3.6], [2, 1.7, 2.5]),
      path('fang', [[k * 2.7, -0.4, 7.4], [k * 3.5, 2.8, 8.6], [k * 3.2, 5.4, 8.4]], 0.95, 0.2, { hard: true }),
      path('fang', [[k * 2, 3.4, 8], [k * 2.1, 0.6, 8.6]], 0.8, 0.2, { hard: true }),
      path('ear', [[k * 6.2, 9.4, -2], [k * 10, 11.6, -6]], 1.6, 0.3, { flat: 0.6 }),
    ]),
    ...[-2, -1, 0, 1, 2].map((i) => path('beard', [[i * 2, -1.8, 6.2 - Math.abs(i) * 1.2], [i * 2.3, -5.4 + Math.abs(i) * 0.6, 7.8 - Math.abs(i) * 1.2], [i * 2.1, -10.4 + Math.abs(i) * 1.7, 8.4 - Math.abs(i)]], 1.35, 0.25, { hard: true })),
    tongue(0, 14, -1, 20, 4, 0.8, -3, 1), tongue(-3.6, 14, -1.4, 15, 3, -2, -3, 2), tongue(3.6, 14, -1.4, 16, 3, 2.2, -3.4, 3), tongue(0, 14, -5, 15, 3.2, -0.8, -4, 4), tongue(-1.6, 15, 2, 10, 2, -1, 0.6, 5), tongue(1.8, 15, 2, 11, 2, 1, 0.4, 6),
  ],
  paint: (q) => {
    const { x, y, z, d, tag } = q;
    if (tag === 'flame') return blaze(q);
    if (tag === 'horn') return keratin(q, 17, 0.5);
    if (tag === 'horn2') return keratin(q, 12, 0.24);
    if (tag === 'beard') return keratin(q, 6);
    if (tag === 'fang') return d > 0 ? 0 : toneAt(BONE, 0.4 + q.shape.along(x, y, z) * 0.6);
    if (tag === 'band') return d > 0 ? 0 : Math.abs(y - 13.4) < 0.6 && Math.floor((Math.atan2(x, z) + 9) * 4) % 2 ? RED : iron(q, 0.12);
    if (d > 0) return 0;
    const ax = Math.abs(x);
    if (z > 3) {
      // Long eyes under the brow, white at the heart.
      const u = ax - 3.2;
      const v = y - 8.5 - u * 0.36;
      const lid = Math.abs(v) / (1.05 - Math.min(1, (u / 2.1) ** 2) * 0.8);
      if (Math.abs(u) < 2 && lid < 1.8) return lid > 1.1 ? CHAR : Math.abs(u) < 0.8 ? WHITE : HOT;
      if (tag === 'mouth' || (y > 0.5 && y < 3 && ax < 3.8 && z > 6)) return Math.floor((x + 30.4) / 1.05) % 2 && Math.abs(y - 1.8) > 0.55 ? toneAt(BONE, 0.85) : burn(0.95 - Math.hypot(ax * 0.14, (y - 1.8) * 0.3));
      if (tag === 'nose' && Math.hypot(ax - 0.95, y - 6.2) < 0.55) return RED;
    }
    // Black runs up from the jaw and down from the crown, as paint would.
    if (tag === 'jaw' || (ax > 4.6 && y < 7)) return flesh(SKIN.tyrant, q, -0.24);
    if (ax < 0.9 && y > 9.4) return flesh(SKIN.tyrant, q, -0.26);
    return flesh(SKIN.tyrant, q, tag === 'brow' ? 0.12 : 0.03);
  },
});

/* ------------------------------------------------------------ what they carry ------------------------------------------------------------ */

const wrap = (y, a, ramp = RAG) => {
  const f = (((y / 1.7 + a / (Math.PI * 2)) % 1) + 1) % 1;
  return f < 0.25 ? ramp[0] : toneAt(ramp, 0.35 + f * 0.45);
};

/** The Ravager's cleaver: a door of black iron with a hole in its corner, ground bright along one edge. */
const paintCleaver = (K) => carveAt(K, [-3, 3, -11, 42, -6, 13], (x, y, z) => {
  const ax = Math.abs(x);
  if (y < 8) {
    const r = Math.hypot(x, z);
    if (y < -8.2) return r < 2.2 - Math.abs(y + 9.4) * 0.5 ? toneAt(IRON, 0.5 + x * 0.1) : 0;
    return r < 1.45 ? wrap(y, Math.atan2(x, z)) : 0;
  }
  if (y < 10.4) return ax < 1.9 && z > -3.6 && z < 5 ? (Math.abs(y - 9.2) < 0.5 ? IRON[5] : IRON[2]) : 0;
  const t = (y - 10.4) / 30;
  // Broad and nearly square, sagging toward the point, its edge notched.
  const back = -3.4 - Math.sin(Math.min(1, t * 1.1) * Math.PI) * 0.8;
  const notch = Math.max(0, 1.5 - Math.abs(((y * 0.9 + hash3(Math.floor(y / 7.3), 0, 0, 411) * 5) % 7.3) - 3.6)) * 1.2;
  const edge = 7.4 + t * 3.6 - notch;
  const top = 40.4 - (z < 0 ? 0 : 0) - Math.max(0, -z - 0.5) * 0.9;
  if (y > top || z < back || z > edge) return 0;
  if (Math.hypot(y - 35.4, z - 0.4) < 1.7) return 0;
  const e = edge - z;
  const thick = e < 3 ? 0.35 + e * 0.3 : 1.3;
  if (ax > thick) return 0;
  if (e < 1.2) return IRON[5];
  if (e < 3) return toneAt(IRON, 0.62 + (hash3(Math.floor(y / 1.4), 0, 0, 412) - 0.5) * 0.3);
  if (Math.hypot(y - 35.4, z - 0.4) < 2.6 || z < back + 0.8) return IRON[4];
  // The mark of the pit, let into the flat, and what it has been used for.
  if (pitMark(z - 1.6, y - 22, 3)) return ax > thick - 0.8 ? RED : DEEP;
  return vnoise(y * 0.35, z * 0.35, x > 0 ? 1 : 2, 413) > 0.66 ? 0x4a1218 : toneAt(IRON, 0.32 + (vnoise(y * 0.6, z * 0.6, 0, 414) - 0.5) * 0.5);
});

/** Krazhul's glaive: a long curved blade on an iron haft, a hook on the back of it for pulling. */
function paintGlaive(K) {
  const L = 44;
  return carveForm({
    K, box: [-5, 5, -18, L + 27, -14, 13], shell: 0.5, blend: 0.7, core: IRON[1],
    shapes: [
      path('haft', [[0, -16, 0], [0, 10, 0], [0, L, 0]], 1.3, 1.45),
      ...[12, 26, L - 3].map((y) => hoop('collar', [0, y, 0], 1.4, 0.85, 'y', { h: 1.5 })),
      path('blade', [[0, L - 1, 0.6], [0, L + 8, 3.6], [0, L + 16, 4.4], [0, L + 25, 0.4]], 3.6, 0.6, { hard: true, flat: 0.3 }),
      path('hook', [[0, L + 3, -1], [0, L + 7.6, -5], [0, L + 6.4, -10], [0, L + 1.4, -11.6], [0, L - 2.4, -9.4]], 1.9, 0.35, { hard: true, flat: 0.62 }),
      shard('hook', [0, -15, 0], [0, -1, 0], 3, 1.4),
      ...links('link', [0, L - 4, -1.4], [0, L - 13, -2.4], 0, 0.85),
    ],
    paint: (q) => {
      const { x, y, z, d, tag } = q;
      if (tag === 'collar' || tag === 'link') return d > 0 ? 0 : iron(q, 0.2);
      if (tag === 'blade') {
        if (d > 0) return 0;
        const m = 0.6 + (y < L + 8 ? ((y - L + 1) / 9) * 3 : y < L + 16 ? 3 + ((y - L - 8) / 8) * 0.8 : 4.4 - ((y - L - 16) / 9) * 4);
        if (z > m + 1.4) return IRON[5];
        return Math.abs(z - m + 0.6) < 0.5 && y < L + 19 ? (Math.abs(x) > 0.5 ? FIRE : HOT) : iron(q, z > m ? 0.16 : -0.06);
      }
      if (tag === 'hook') return d > 0 ? 0 : q.shape.along(x, y, z) > 0.8 ? IRON[5] : iron(q, 0.08);
      if (y > -6 && y < 9) return d > 0.4 ? 0 : wrap(y, Math.atan2(x, z), HIDE);
      return d > 0 ? 0 : iron(q, -0.12);
    },
  });
}

/**
 * The Tyrant's great sword: a slab of black iron as wide as a man, hellfire running down a channel in the middle, one
 * edge ground bright and the other broken into teeth, a skull between two horns for a guard.
 */
function paintGreatsword(K) {
  const L = 58;
  const g = 9.6;
  const at = (y) => clamp01((y - g) / (L - g));
  const teeth = Array.from({ length: 7 }, (_, i) => shard('tooth', [0, 17 + i * 5.2, -4.6], [0, 0.62, -0.78], 4.8 - i * 0.24, 1.5));
  return carveForm({
    K, box: [-14, 14, -15, L + 3, -11, 12], shell: 0.4, blend: 0.8, core: IRON[0],
    shapes: [
      path('grip', [[0, -11, 0], [0, g - 1, 0]], 1.5, 1.6),
      ...skullShapes([0, g + 1.6, 0], 3.3, { horns: 0, jaw: false }),
      ...both((k) => path('skhorn', [[k * 1.8, g + 1, 0], [k * 7, g - 1, 0], [k * 11, g + 2, 0], [k * 12.6, g + 8, 0]], 2, 0.3, { hard: true })),
      ell('pommel', [0, -12, 0], [2.1, 2.3, 2.1], { hard: true }),
      shard('skhorn', [0, -13, 0], [0, -1, 0], 2.4, 1.2),
      slab('blade', [0, (L + g) / 2, 0.6], [1.5, (L - g) / 2, 5.4], 0.5),
      ...teeth,
    ],
    paint: (q) => {
      const { x, y, z, d, tag } = q;
      if (tag === 'tooth') return d > 0 ? 0 : toneAt(IRON, 0.4 + q.shape.along(x, y, z) * 0.6);
      if (tag === 'skhorn' || tag === 'cranium' || tag === 'muzzle') return skullPaint(q, [0, g + 1.6, 0], 3.3, IRON);
      if (tag === 'pommel') return d > 0 ? 0 : Math.abs(y + 12) < 0.7 ? RED : iron(q, 0.12);
      if (tag === 'grip') return d > 0.35 ? 0 : wrap(y, Math.atan2(x, z), RAG);
      if (d > 0) return 0;
      const t = at(y);
      // The point: cut on the slant, the long edge to the front.
      const edge = 6 - Math.max(0, t - 0.8) * 26;
      const back = -4.6 + Math.max(0, t - 0.9) * 40 * 0.6;
      if (z > edge || z < back) return 0;
      const ax = Math.abs(x);
      const e = edge - z;
      if (ax > 0.3 + e * 0.42) return 0;
      if (e < 1.5) return IRON[5];
      const c = Math.abs(z - 0.5) + (vnoise(y * 0.5, 0, 0, 415) - 0.5) * 0.9;
      if (c < 1.05 && t < 0.86) return ax > 0.95 ? 0 : burn(0.96 - t * 0.55 + (vnoise(y * 0.4, 3, 0, 416) - 0.5) * 0.3);
      if (c < 1.6 && t < 0.88) return DEEP;
      return Math.abs(((y * 0.5 + 40) % 6) - 3) < 0.22 && z < -1 ? IRON[0] : toneAt(IRON, 0.36 + (z > 2 ? 0.16 : 0) + (vnoise(y * 0.3, z * 0.5, 0, 417) - 0.5) * 0.5);
    },
  });
}

/** Brimstone, burning: what he draws out of the air and throws (`doomfall`). */
const paintBrimstone = (K, r) => {
  const at = plates(4.4, 418);
  return carveForm({
    K, box: [-(r * 2 + 1), r * 2 + 1, -(r * 2 + 1), r * 2.4, -(r * 2 + 1), r * 2 + 1], shell: 1.2, blend: 1.4, core: RED & 0xffffff,
    shapes: [
      ...[0, 1, 2, 3, 4].map((i) => ell('stone', [(hash3(i, 1, 0, 419) - 0.5) * r * 0.9, (hash3(i, 2, 0, 419) - 0.5) * r * 0.9, (hash3(i, 3, 0, 419) - 0.5) * r * 0.9], r * (0.68 + hash3(i, 4, 0, 419) * 0.16))),
      ...Array.from({ length: 7 }, (_, i) => tongue(Math.sin(i * 0.9) * r * 0.7, r * 0.2, Math.cos(i * 0.9) * r * 0.7, r * 1.5, r * 0.3, Math.sin(i * 0.9) * r * 0.3, Math.cos(i * 0.9) * r * 0.3, i)),
    ],
    paint: (q) => {
      if (q.tag === 'flame') return blaze(q, 0.06);
      const p = at(q.x, q.y, q.z);
      if (p.edge < 0.6) return q.d > 0 ? 0 : burn(0.9 - p.edge);
      return q.d > 0.9 * (0.6 + p.id * 0.4) ? 0 : toneAt(HORN, 0.24 + p.id * 0.4 + q.ny * 0.24);
    },
  });
};

/* ------------------------------------------------------------ what they wear ------------------------------------------------------------ */

/** A shoulder of black iron on side `k`: lapped plates, spikes standing out of it, and a skull looking over the edge. */
function paintSpaulder(K, k, r, { spikes = 3, skull = 0 } = {}) {
  const shapes = [
    ell('lame', [k * r * 0.1, 0, 0], [r * 1.16, r * 0.86, r * 1.14]),
    ell('lame', [k * r * 0.42, -r * 0.5, 0], [r * 0.98, r * 0.8, r * 1.02]),
    ...Array.from({ length: spikes }, (_, i) => {
      const s = spikes === 1 ? 0 : (i / (spikes - 1) - 0.5) * 2;
      return path('skhorn', [[k * r * 0.4, r * 0.4, s * r * 0.62], [k * r * (1 - Math.abs(s) * 0.1), r * (1.24 - Math.abs(s) * 0.2), s * r * 0.86], [k * r * (1.1 - Math.abs(s) * 0.1), r * (2.1 - Math.abs(s) * 0.4), s * r * 1.02]], r * 0.27, 0.2, { hard: true });
    }),
    ...(skull ? skullShapes([k * r * 0.36, r * 0.1, r * 0.98], skull, { horns: 0.8 }) : []),
  ];
  const m = r * 2.2 + 1;
  return carveForm({
    K, box: [-m, m, -r * 1.7, r * 2.5, -r * 1.7, r * 1.4 + skull * 1.6], shapes, shell: 0.6, blend: 0.8, core: IRON[0], paint: (q) => {
      if (q.tag === 'cranium' || q.tag === 'muzzle') return skullPaint(q, [k * r * 0.36, r * 0.1, r * 0.98], skull, BONE);
      if (q.tag === 'skhorn') return keratin(q, 7);
      if (q.y < -r * 1.1 || -k * q.x > r * 0.9) return 0;
      // Three lames, each lapped over the one below, bolted along the edge.
      const h = (((q.y + r * 1.1) / (r * 0.62)) % 1 + 1) % 1;
      if (q.d > 0.6 * (1 - h)) return 0;
      if (h < 0.13) return IRON[5];
      if (h < 0.24) return IRON[0];
      return h > 0.4 && h < 0.62 && Math.floor((Math.atan2(q.z, k * q.x) + 9) * 3) % 3 === 0 && Math.abs(q.ny) < 0.8 ? IRON[5] : iron(q, 0.02);
    },
  });
}

/** Tatters of hide and cloth from the hips; `belt` of iron over them, set with spikes. */
const tatter = (ramp, seed) => (p) => toneAt(ramp, 0.42 + p.fold * 0.22 - p.t * 0.14 + (p.hem < 1 ? 0.24 : 0) + (hash3(Math.floor(p.a * 9), Math.floor(p.h / 4), 0, seed) - 0.5) * 0.24);

function demon(parts, piece, key, { head, worn = () => 0, skinOpts = {}, extra = () => [], spurs = true, ...body }) {
  const B = BUILD[key];
  const ramp = SKIN[key];
  const u = B.arm / 4.9;
  rebody(parts, piece, B, {
    shell: 1.6,
    core: ramp[0],
    shin: hoofForm,
    head: () => head(B.K + 0.22),
    extra: (part, k) => {
      const out = extra(part, k, B);
      if (part === 'foreArm' && spurs) {
        // Claws on the knuckles and a spur at the elbow.
        for (let i = 0; i < 4; i++) out.push(shard('claw', [k * 3.3 * u, -14 * 1 - 0.4 * u, (i - 1.5) * 2.05 * u], [k * 0.5, -0.85, 0], 3 * u, 0.85 * u));
        out.push(shard('spur', [0, -0.6, -B.arm * 0.5], [k * 0.1, 0.45, -0.9], 5 * u, 1.35 * u));
      }
      if (part === 'shin') out.push(shard('spur', [0, -13, -B.leg * 0.95], [0, 0.6, -0.8], 3.4, 1.1));
      return out;
    },
    paint: (part, k, q) => {
      q.W = B.W;
      const c = worn(part, k, q, B);
      return c < 0 ? 0 : c || hide(ramp, part, k, q, skinOpts);
    },
    ...body,
  });
  parts.eyes = parts.head;
  parts.flames = [];
  return B;
}

/* ------------------------------------------------------------ the four of them ------------------------------------------------------------ */

export function ravagerExtras(parts, piece) {
  const B = demon(parts, piece, 'brute', {
    head: bruteHead,
    skinOpts: { brand: [-5.6, 17, 2.9] },
    extra: (part, k) => {
      if (part === 'torso') return [0, 1, 2, 3, 4].map((i) => shard('spur', [0, 7 + i * 4, -(7.4 + Math.sin(i * 0.8) * 1)], [0, 0.42, -0.9], 4 + i * 0.7, 1.5));
      if (part === 'upperArm' && k < 0) return [shard('spur', [k * 4, 3, 0], [k * 0.7, 0.72, 0], 6, 1.7), shard('spur', [k * 3.4, 2.4, 3.4], [k * 0.56, 0.66, 0.5], 4.6, 1.4), shard('spur', [k * 3.4, 2.4, -3.4], [k * 0.56, 0.66, -0.5], 4.6, 1.4)];
      return [];
    },
    worn: (part, k, q) => {
      const { x, y, z } = q;
      if (part === 'torso') {
        const b = ring(q, 0.4, 5.4, 1.5);
        if (b) return b;
        // Plates bolted on over the worst of the scars, one on the chest and two down the back.
        if (q.nz > 0.1 && x > 0) return plate(q, x - 6, y - 17 + x * 0.12, 5, 4.6);
        if (q.nz < -0.1) return plate(q, x + 5, y - 18, 4.4, 4.4) || plate(q, x - 5, y - 11, 4, 3.6);
      }
      if (part === 'upperArm' && k > 0) return ring(q, -11, -7.4);
      if (part === 'foreArm' && q.tag !== 'finger' && q.tag !== 'thumb' && q.tag !== 'claw' && q.tag !== 'spur') return k > 0 ? ring(q, -4.4, -1.6) || ring(q, -9.8, -7) : wrapped(q, -10.4, -1.2);
      if (part === 'thigh' && k < 0 && q.nz > 0) return plate(q, x - k * 1.2, y + 9.4, 4, 5);
      if (part === 'shin' && q.nz > 0.1) return plate(q, x, y + 5, 3.2, 4.4);
      return 0;
    },
  });
  parts.head.scale.setScalar(1.06);
  hangSkirt(parts, piece, 'rags', {
    len: 21, flare: 2.4, layers: [
      { out: 0.4, thick: 1, hem: ragged(15, 9, 7, 421), folds: 7, deep: 0.5, paint: (p) => (p.h > 2 && p.h < 5 && Math.floor(p.a * 8) % 2 ? IRON[4] : p.h > 1.4 && p.h < 5.6 && Math.floor(p.a * 8) % 2 ? IRON[1] : leather(HIDE, p.a * 9, p.h, Math.min(p.hem, 2))) },
      { out: -0.8, thick: 1.1, hem: ragged(21, 13, 7, 422), folds: 11, deep: 0.5, paint: tatter(RAG, 423) },
    ],
  });
  hang(parts.body, piece, 'buckle', () => paintSkullPiece(B.K, 3, BONE, { horns: 0.8 }), 0, 3, B.D + 0.4);
  // One shoulder of iron; the other has only its own spurs.
  parts.pauldron = hang(parts.body, piece, 'spaulder', () => paintSpaulder(B.K, 1, 6.6, { spikes: 3 }), B.shoulderX - 0.4, 23.6, 0);
  parts.sword.add(piece('cleaver', () => paintCleaver(B.K)));
}

export function hellcallerExtras(parts, piece) {
  const B = demon(parts, piece, 'caller', {
    head: callerHead,
    hands: [undefined, graspForm(BUILD.caller.arm, 1, 2.4, 2.6)],
    skinOpts: { ribs: 0.34 },
    spurs: false,
    extra: (part, k) => {
      if (part === 'foreArm' && k > 0) return [-0.86, -0.28, 0.3, 0.88].map((d) => shard('claw', [k * Math.cos(d) * 2.6, -17.6, 0.5 + Math.sin(d) * 2.6], [-k * 0.1, -1, 0], 4.4, 0.8));
      if (part === 'upperArm') return [shard('spur', [k * 1.4, 1.6, -0.6], [k * 0.7, 0.72, -0.1], 5.4, 1.2), shard('spur', [k * 1.2, 1.4, -2], [k * 0.44, 0.74, -0.5], 4, 1)];
      if (part === 'torso') return [0, 1, 2, 3, 4, 5].map((i) => shard('spur', [0, 5 + i * 3.4, -5.4], [0, 0.2, -1], 3.4, 1));
      return [];
    },
    worn: (part, k, q, b) => {
      const { x, y, z } = q;
      if (part === 'torso') {
        // Its ribs show through, and what is between them is lit from inside.
        const ax = Math.abs(x);
        if (q.nz > 0.2 && y > 7 && y < 20.4 && ax < b.W * 0.72 && q.tag !== 'spur') {
          if (ax < 1) return q.d > 0.7 ? -1 : toneAt(BONE, 0.5 + (((y % 2.4) + 2.4) % 2.4 < 0.5 ? -0.24 : 0.1));
          const u = (((y + ax * 0.42) % 2.8) + 2.8) % 2.8;
          if (u < 1.2) return q.d > 0.7 * Math.sin((u / 1.2) * Math.PI) ? -1 : toneAt(BONE, 0.3 + (u > 0.7 ? 0.3 : 0) - ax * 0.02);
          return q.d > -0.4 ? -1 : burn(0.62 - Math.hypot(x, y - 14) * 0.07);
        }
        // Its own skin, pulled up into the cowl, lies over the shoulders.
        if (y > 20.6 - Math.sin(Math.atan2(x, z) * 7) * 1.2) return q.d > 1 ? -1 : toneAt(SKIN.brute, 0.3 + Math.sin(Math.atan2(x, z) * 11) * 0.12 + q.ny * 0.2);
        return ring(q, 0.6, 3.6, 1.1);
      }
      if (part === 'foreArm') return wrapped(q, -9.6, -4.6, 2.8);
      return 0;
    },
  });
  // Long rags with the brands of the pit down the front of them.
  hangSkirt(parts, piece, 'robe', {
    len: 32, flare: 3, open: 0.5, layers: [
      { out: 0.7, thick: 0.9, hem: (a) => (Math.abs(a) < 0.5 ? 26 - Math.abs(a) * 9 : 0), paint: (p) => (p.hem < 0.9 || Math.abs(p.a) > 0.42 ? BRASS[1] : pitMark(p.a * 6.4, ((p.h + 1) % 7.4) - 3.7, 1.9) ? RED : RAG[1]) },
      { out: -0.6, thick: 1.1, hem: ragged(32, 15, 13, 431), folds: 11, deep: 0.8, paint: (p) => (p.hem < 0.8 ? DEEP : tatter(RAG, 432)(p)) },
    ],
  });
  hang(parts.body, piece, 'buckle', () => paintSkullPiece(B.K, 1.9, BONE, { horns: 0 }), 0, 2.4, B.D + 0.2);
  // The skull on its chain: it hangs from the left fist, where a gunner holds a pistol, and the same arm throws it.
  parts.gun = hang(parts.handL, piece, 'lantern', () => carveForm({
    K: B.K + 0.2, box: [-8, 8, -6, 13, -7, 7], blend: 0.8, core: HOT & 0xffffff,
    shapes: [...skullShapes([0, 0, 0], 3.1, { horns: 0 }), ...links('link', [0, 3.4, 0], [0, 11.4, 0], 0, 0.8), tongue(0, 1.6, -0.6, 8.4, 2.2, 0.8, -1.4, 1), tongue(-1.6, 1.4, -0.6, 6, 1.6, -1.6, -1, 2), tongue(1.8, 1.4, -0.4, 6.4, 1.6, 1.8, -0.8, 3), tongue(0, -1, -2.4, 6, 1.7, 0, -2.6, 4)],
    paint: (q) => (q.tag === 'flame' ? blaze(q) : q.tag === 'link' ? (q.d > 0 ? 0 : iron(q, 0.2)) : skullPaint(q, [0, 0, 0], 3.1, BONE)),
  }), 0.6, -11.2, 0);
  parts.orb = parts.gun;
  parts.gun.userData.muzzle = [0, 0, 0];
  parts.sword.visible = false;
}

export function chainWardenExtras(parts, piece) {
  const B = demon(parts, piece, 'warden', {
    head: wardenHead,
    extra: (part, k) => (part === 'upperArm' && k > 0 ? [shard('spur', [k * 3.4, 2.6, 0], [k * 0.7, 0.72, 0], 6.4, 1.6), shard('spur', [k * 3, 2, -3], [k * 0.5, 0.7, -0.5], 5, 1.4)] : []),
    worn: (part, k, q, b) => {
      const { x, y, z } = q;
      if (part === 'torso') {
        const w = ring(q, 0.2, 5, 1.5);
        if (w) return w;
        if (q.tag === 'neck' || y > 24) return 0;
        // A gaoler's coat, buttoned with shackles, a chain slung across it each way.
        for (const m of [-1, 1]) {
          const off = (y - (15 + m * x * 0.66)) * 0.84;
          if (Math.abs(off) < 1.15) {
            const n = (((x * 1.24 * m) % 3) + 3) % 3;
            const lie = Math.hypot(off * 0.95, (n - 1.5) * 1.1);
            if (n < 3 && lie < 1.1 && (lie > 0.42 || q.d < 0.6)) return q.d > 1.55 ? -1 : toneAt(IRON, 0.7 + q.ny * 0.3);
          }
        }
        if (q.d > 0.9) return 0;
        if (q.nz > 0.3 && Math.abs(x) < 0.5) return HIDE[0];
        return leather(HIDE, x * 1.4 + z, y, 2) + 0;
      }
      if (part === 'upperArm') return q.tag === 'spur' ? 0 : k < 0 ? (y > -9 ? (q.d > 0.8 ? 0 : leather(HIDE, Math.atan2(x, z) * 5, y, y + 9)) : 0) : wrapped(q, -11.6, -3.4);
      if (part === 'foreArm' && q.tag !== 'finger' && q.tag !== 'thumb' && q.tag !== 'claw' && q.tag !== 'spur') return wrapped(q, -8, -0.6) || ring(q, -11.4, -8.6, 1.4, 0.1);
      if (part === 'shin') return ring(q, -12.6, -9.8, 1.4, 0.1) || (q.nz > 0 ? plate(q, x, y + 3.6, 3.3, 4.4) : 0);
      return 0;
    },
  });
  parts.head.scale.setScalar(1.1);
  // The long skirts of the coat, hung all over with other people's keys and shackles.
  hangSkirt(parts, piece, 'coat', {
    len: 33, flare: 4, open: 2.2, layers: [
      { out: 1.2, thick: 1.1, hem: (a) => (Math.abs(a) > 0.36 && hash3(Math.floor(a * 6 + 40), 0, 0, 441) > 0.24 ? 9 + hash3(Math.floor(a * 6 + 40), 1, 0, 441) * 13 : 0), paint: (p) => {
        // A key on every nail: a ring for a bow, a shank, and two teeth at the foot of it.
        const u = ((((p.a * 6 + 40) % 1) + 1) % 1 - 0.5) * 3.4;
        const v = p.hem;
        const metal = hash3(Math.floor(p.a * 6 + 40), 2, 0, 441) > 0.5 ? BRASS : IRON;
        if (p.h < 1.4) return IRON[1];
        if (v > 7.6 && v < 10.6) return Math.abs(Math.hypot(u, v - 9.1) - 1) < 0.5 ? metal[4] : 0;
        if (v < 7.8) return Math.abs(u) < 0.42 || (u > 0 && u < 1.4 && (v < 0.9 || (v > 1.7 && v < 2.6))) ? metal[3] : 0;
        return Math.abs(u) < 0.34 ? IRON[3] : 0;
      } },
      { out: 0, thick: 1.1, hem: ragged(33, 13, 5, 442), folds: 9, deep: 0.8, paint: (p) => (p.hem > 1.4 && p.hem < 2.4 ? HIDE[0] : toneAt(HIDE, 0.46 + p.fold * 0.26 - p.t * 0.12 + (p.hem < 1.4 ? 0.2 : 0))) },
    ],
  });
  hang(parts.body, piece, 'buckle', () => paintSkullPiece(B.K, 3, IRON, { horns: 0 }), 0, 2.8, B.D + 0.8);
  parts.pauldronL = hang(parts.body, piece, 'spaulder', () => paintSpaulder(B.K, -1, 6.2, { spikes: 5 }), -(B.shoulderX - 0.4), 23.4, 0);
  // A cage at his hip with somebody still in it.
  hang(parts.body, piece, 'cage', () => carveForm({
    K: B.K, box: [-5, 5, -14, 7, -5, 5], blend: 0.6, core: CHAR,
    shapes: [
      hoop('bar', [0, 0, 0], 3.4, 0.6), hoop('bar', [0, -9.4, 0], 3.4, 0.6), hoop('bar', [0, -4.7, 0], 3.7, 0.45), ell('bar', [0, 2.4, 0], [1.4, 0.9, 1.4], { hard: true }), ell('bar', [0, -10.2, 0], [3.3, 0.7, 3.3], { hard: true }),
      ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; const p = (o, y) => [Math.sin(a) * o, y, Math.cos(a) * o]; return path('bar', [p(0.8, 2.4), p(3.4, 0), p(3.8, -4.8), p(3.4, -9.4)], 0.42, 0.42, { hard: true }); }),
      ...skullShapes([0, -5.6, 0.2], 2.1, { horns: 0 }), tongue(0, -5, -0.4, 5, 1.4, 0, 0, 1), ...links('link', [0, 3, 0], [0, 6.4, 0], 0, 0.8),
    ],
    paint: (q) => (q.tag === 'flame' ? blaze(q) : q.tag === 'cranium' || q.tag === 'muzzle' ? skullPaint(q, [0, -5.6, 0.2], 2.1, BONE) : q.d > 0 ? 0 : iron(q, 0.14)),
  }), -(B.W * 0.96), -2.4, 1.6);
  // Chains hang off his back and drag, a shackle open at the end of each.
  parts.cape = hang(parts.body, piece, 'chains', () => carveForm({
    K: 1.35, box: [-15, 15, -44, 4, -(B.D + 11), -2], core: IRON[0],
    shapes: [
      hoop('ring', [0, 0, -(B.D - 0.6)], 3.4, 0.9, 'z'),
      ...[[-9, -34, 0], [-3.4, -40, 1.6], [3, -36, 0.8], [8.6, -41, 0]].flatMap(([x, y, s]) => [...links('link', [x * 0.32, -1, -B.D], [x, y, -(B.D + 5 + s)], 0, 1.15), hoop('ring', [x, y - 2.4, -(B.D + 5 + s)], 1.9, 0.6, 'z')]),
    ],
    paint: (q) => (q.d > 0 ? 0 : iron(q, q.tag === 'ring' ? 0.2 : 0.1)),
  }), 0, 20, 0);
  parts.sword.add(piece('glaive', () => paintGlaive(B.K)));
  parts.staff = 20;
}

/* ------------------------------------------------------------ the Tyrant ------------------------------------------------------------ */

const WINGSKIN = [0x1c060a, 0x340a10, 0x50111a, 0x741c22, 0x9c2e2a];
/**
 * One wing, in two pieces that fold at the wrist: the arm with the web between it and his back, and the hand, whose
 * four long fingers hold the sail. It is torn, and it has been burned. Side `k`; the arm hangs from the shoulder
 * blade, the hand from the wrist.
 */
const WRIST = [19, 19, -2];
const TIPS = [[21, 22, -1], [27, 6, -2.4], [24, -12, -3], [14.6, -28, -2.4]];
const sail = (q, seed) => {
  const w = q.shape.at(q.x, q.y, q.z);
  if (q.d > 0) return 0;
  // Holes burned through it, and a hem that hangs in rags.
  if (w.edge < 5 * hash3(Math.floor(w.s * 9), 0, 0, seed) * (w.t > 0.6 ? 1 : 0)) return 0;
  const h = vnoise(q.x * 0.16, q.y * 0.16, 0, seed + 1);
  if (h > 0.86 && w.t > 0.3) return 0;
  if (h > 0.81 && w.t > 0.3) return DEEP;
  const vein = Math.abs(Math.sin(w.s * Math.PI * 3 + Math.sin(w.t * 9) * 0.5));
  return w.edge < 1.1 ? WINGSKIN[0] : toneAt(WINGSKIN, vein < 0.16 ? 0.9 : 0.62 - w.t * 0.34 + (h - 0.5) * 0.5);
};
const wingBone = (q) => (q.tag === 'claw' ? keratin(q, 7) : q.d > 0 ? 0 : toneAt(SKIN.tyrant, 0.3 + q.ny * 0.24 + q.nz * 0.1 - q.crease * 0.2));
function paintWingArm(K, k) {
  const m = (p) => [p[0] * k, p[1], p[2]];
  return carveForm({
    K, box: k < 0 ? [-26, 3, -28, 26, -8, 5] : [-3, 26, -28, 26, -8, 5], blend: 1.2, core: WINGSKIN[0],
    shapes: [
      path('bone', [m([0, 0, 0]), m([6, 8, -2.4]), m([12, 11, -3])], 3.2, 2.1), path('bone', [m([12, 11, -3]), m(WRIST)], 2.2, 2),
      ell('bone', m([4, 5, -1.4]), [3.6, 4.6, 3]),
      web('web', m([1, 1, -1]), m([4, -25, -1]), m(WRIST), m([WRIST[0] + 0.6, WRIST[1] - 24, -2.6]), 0.55, { dip: 0.24 }),
      web('web', m([1, 1, -1]), m([10, 10, -2.6]), m([3, -2, -1]), m(WRIST), 0.55, { dip: 0 }),
      path('claw', [m([WRIST[0], WRIST[1], -2]), m([WRIST[0] + 0.4, WRIST[1] + 5, -0.6]), m([WRIST[0] - 2.6, WRIST[1] + 8.4, 2.4])], 1.5, 0.2, { hard: true }),
      path('claw', [m([11.6, 12, -3]), m([11, 16, -3.6])], 1.2, 0.2, { hard: true }),
    ],
    paint: (q) => (q.tag === 'web' ? sail(q, 451) : wingBone(q)),
  });
}
function paintWingHand(K, k) {
  const m = (p) => [p[0] * k, p[1], p[2]];
  const tips = [...TIPS, [0.6, -24, -0.6]];
  return carveForm({
    K, box: k < 0 ? [-31, 3, -31, 27, -7, 4] : [-3, 31, -31, 27, -7, 4], blend: 1, core: WINGSKIN[0],
    shapes: [
      ell('bone', [0, 0, 0], [2.3, 2.3, 2]),
      ...TIPS.map((t, i) => path('bone', [[0, 0, 0], m([t[0] * 0.5 + (i < 2 ? 1 : 2), t[1] * 0.5 + 2.4 - i * 0.4, t[2] * 0.6]), m(t)], 1.7 - i * 0.12, 0.6)),
      ...TIPS.slice(0, 3).map((t) => shard('claw', m(t), m([t[0] * 0.03, t[1] * 0.03 - 0.2, 0]), 3.6, 0.8)),
      ...[0, 1, 2, 3].map((i) => web('web', [0, 0, 0], m(tips[i]), [0, 0, 0], m(tips[i + 1]), 0.55, { dip: 0.3 })),
    ],
    paint: (q) => (q.tag === 'web' ? sail(q, 455) : wingBone(q)),
  });
}

/** The tail, in four lengths, each hung from the end of the last: ridged on top, with a fluke of horn at the tip. */
const TAIL = [[0, -9, -9], [0, -9.6, -9], [0, -6, -11], [0, -1, -13]];
function paintTail(K, i) {
  const [r0, r1] = [[5, 4], [4, 3.1], [3.1, 2.2], [2.2, 1]][i];
  const v = TAIL[i];
  const l = Math.hypot(...v);
  const up = [0, -v[2] / l, v[1] / l];
  const shapes = [path('tail', [[0, 0, 0], v], r0, r1)];
  for (let j = 0; j < 3; j++) shapes.push(shard('spur', [0, v[1] * (0.2 + j * 0.3) + up[1] * r1 * 0.7, v[2] * (0.2 + j * 0.3) + up[2] * r1 * 0.7], [0, up[1] * 0.8, up[2] * 0.8 - 0.5], r0 * 1.3, r0 * 0.34));
  if (i === 3) shapes.push(...both((k) => path('spur', [[0, v[1] * 0.8, v[2] * 0.8], [k * 5, v[1], v[2] - 1], [k * 4, v[1], v[2] + 5]], 1.5, 0.2, { hard: true, flat: 1.2 })), shard('spur', [0, v[1], v[2] + 1], [0, 0, -1], 8, 1.7));
  return carveForm({
    K, box: [-8, 8, v[1] - 7, 9, v[2] - (i === 3 ? 9 : 5), 6], shapes, blend: 1, core: SKIN.tyrant[0], paint: (q) => {
      if (q.tag === 'spur') return keratin(q, 4);
      if (q.d > 0) return 0;
      const t = q.shape.along(q.x, q.y, q.z);
      const under = q.y * up[1] + q.z * up[2] < -r1 * 0.4;
      return under ? toneAt(SKIN.tyrant, 0.72 + ((t * 7) % 1 < 0.24 ? -0.4 : 0)) : flesh(SKIN.tyrant, q, -0.2 + ((t * 7) % 1 < 0.16 ? -0.14 : 0));
    },
  });
}

export function pitTyrantExtras(parts, piece) {
  const B = demon(parts, piece, 'tyrant', {
    head: tyrantHead,
    skinOpts: { brand: null },
    extra: (part, k) => {
      if (part === 'torso') return [0, 1, 2, 3, 4].map((i) => shard('spur', [0, 4 + i * 4.4, -(7.6 + Math.sin(i * 0.8) * 1.1)], [0, 0.4, -0.92], 5 + i * 0.8, 1.6));
      if (part === 'thigh') return [ell('cuisse', [k * 2.6, -9, 1.4], [5, 7.6, 6], { hard: true }), shard('spur', [k * 6.4, -6, 2], [k * 0.8, 0.5, 0.2], 5, 1.4)];
      if (part === 'shin') return [path('cuisse', [[0, 1.4, 3.6], [0, -6, 2], [0, -11, -0.6]], 3.4, 2.5, { hard: true }), shard('spur', [0, 1.6, 6], [0, 0.6, 0.8], 5, 1.5)];
      return [];
    },
    worn: (part, k, q, b) => {
      const { x, y, z } = q;
      if (q.tag === 'cuisse') return q.d > 0.4 ? -1 : q.nz > 0.5 && pitMark(x - (part === 'thigh' ? k * 2.6 : 0), y + (part === 'thigh' ? 9 : 40), 2.6) ? RED : Math.abs((((y + 60) % 4.6) - 2.3)) < 0.32 ? IRON[0] : iron(q, 0.04);
      if (q.tag === 'spur' || q.tag === 'claw') return 0;
      if (part === 'torso') {
        const w = ring(q, -0.4, 5, 1.7, 0.06);
        if (w) return w;
        // The fire in him shows through the hide in cracks that run out from the breastbone.
        if (q.nz > 0.1 && y > 5) {
          const a = Math.atan2(x, y - 17);
          const r = Math.hypot(x, y - 17);
          const c = Math.abs(Math.sin(a * 3.5 + Math.sin(r * 0.8 + a) * 0.7)) * r;
          if (r > 2.6 && r < 12.4 && c < 0.62 - r * 0.028) return q.d > -0.3 ? (q.d > 0 ? 0 : burn(0.95 - r * 0.07)) : HOT;
          // A black iron star bolted over the heart of it.
          if (r < 3.4 && q.d < 1.3) return r < 1.5 ? (q.d > 0.6 ? 0 : WHITE) : r > 2.8 ? IRON[5] : iron(q, 0.06);
        }
        return 0;
      }
      if (part === 'upperArm') return ring(q, -11.8, -8.8, 1.4, 0.06);
      if (part === 'foreArm' && !['finger', 'thumb', 'hand'].includes(q.tag)) {
        // Vambraces of lapped iron.
        if (y > -1.4 || y < -11.4) return 0;
        const h = (((y + 11.4) / 3.3) % 1 + 1) % 1;
        if (q.d > 1.5 * (1 - h * 0.7)) return -1;
        return h < 0.14 ? IRON[5] : h < 0.26 ? IRON[0] : iron(q, 0.04);
      }
      return 0;
    },
  });
  parts.head.scale.setScalar(1.3);
  // Tassets edged like teeth over a war-skirt burned at the hem.
  const seg = Math.PI / 4.5;
  const at = (a) => ((((a + seg / 2) % seg) + seg) % seg) / seg;
  hangSkirt(parts, piece, 'tassets', {
    len: 28, flare: 4.4, open: 0, layers: [
      { out: 1.4, thick: 1.4, hem: (a) => { const u = Math.abs(at(a) - 0.5); return u < 0.43 ? 20 - u * 20 + (u < 0.06 ? 2 : 0) : 0; }, paint: (p) => {
        const u = (at(p.a) - 0.5) * 9;
        if (p.h < 2.2) return Math.floor(p.a * 12) % 2 ? IRON[5] : IRON[2];
        if (p.hem < 0.9 || Math.abs(u) > 3.2) return IRON[4];
        if (p.e > 0.5 && pitMark(u, p.h - 8.4, 2)) return RED;
        return Math.abs(((p.h + 1) % 5) - 2.5) < 0.24 ? IRON[0] : toneAt(IRON, 0.46 - p.t * 0.12 + (vnoise(p.a * 5, p.h * 0.4, 0, 461) - 0.5) * 0.36);
      } },
      { out: -0.6, thick: 1.2, hem: ragged(28, 19, 10, 462), folds: 11, deep: 0.6, paint: (p) => (p.hem < 0.9 ? HOT : p.hem < 2 ? FIRE : p.hem < 3.2 ? DEEP : tatter(RAG, 463)(p)) },
    ],
  });
  hang(parts.body, piece, 'buckle', () => paintSkullPiece(B.K, 4.6, BONE, { horns: 0.9 }), 0, 2.6, B.D + 0.9);
  // A gorget of spikes, a horned skull on each shoulder.
  hang(parts.body, piece, 'gorget', () => carveForm({
    K: B.K, box: [-15, 15, -4, 9, -14, 14], core: IRON[0],
    shapes: [hoop('band', [0, 0, 0], B.neck + 2.6, 1.7, 'y', { h: 1.5 }), ...Array.from({ length: 9 }, (_, i) => { const a = ((i - 4) / 9) * Math.PI * 2; return shard('spur', [Math.sin(a) * (B.neck + 3), 0.6, -Math.cos(a) * (B.neck + 3)], [Math.sin(a) * 0.62, 0.72, -Math.cos(a) * 0.62], 6.4 - Math.abs(i - 4) * 0.6, 1.3); })],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'spur' ? keratin(q, 5) : Math.abs(q.y) < 0.5 ? (Math.floor((Math.atan2(q.x, q.z) + 9) * 5) % 2 ? IRON[5] : IRON[1]) : iron(q, 0.06)),
  }), 0, 25.4, -0.6);
  for (const k of [-1, 1]) {
    const g = hang(parts.body, piece, `spaulder${k}`, () => paintSpaulder(B.K, k, 7.6, { spikes: 3, skull: 4 }), k * (B.shoulderX - 0.2), 25, 0);
    if (k > 0) parts.pauldron = g;
    else parts.pauldronL = g;
    // The wing hangs from the shoulder blade; its outer half folds at the wrist.
    const wing = hang(parts.body, piece, `wing${k}`, () => paintWingArm(1.4, k), k * 6, 21, -(B.D * 0.82));
    const hand = hang(wing, piece, `wingHand${k}`, () => paintWingHand(1.4, k), k * WRIST[0], WRIST[1], WRIST[2]);
    (parts.wings ??= []).push({ side: k, arm: wing, hand });
  }
  let from = parts.body;
  let p = [0, 3, -(B.D * 0.7)];
  parts.tail = TAIL.map((v, i) => {
    const g = hang(from, piece, `tail${i}`, () => paintTail(B.K - i * 0.05, i), ...p);
    from = g;
    p = v;
    return g;
  });
  parts.flames.push(parts.pauldron, parts.pauldronL);
  parts.sword.add(piece('greatsword', () => paintGreatsword(B.K)));
  parts.shouldered = true;
  // The brimstone he draws out of the air: hidden until he does (src/entities/areaBossAI.js moves it).
  parts.boulder = hang(parts.hip.parent, piece, 'brimstone', () => paintBrimstone(B.K, 6));
  parts.boulder.visible = false;
}

/** How far the wings reach, in metres before the Tyrant's own scale: for whoever has to keep clear of them. */
export const WING_SPAN = (WRIST[0] + TIPS[1][0] + 6) * S;
