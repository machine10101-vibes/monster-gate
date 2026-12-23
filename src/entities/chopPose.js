/**
 * The woodcutting stroke, keyed over one swing (u from 0 to 1, the bit meets the trunk at STRIKE_AT).
 *
 * Side cuts, as a tree is felled: the axe is worked free of the last cut, lifted across the front, drawn back over
 * one shoulder and swung round and slightly down into that side of the trunk. The next swing comes from the other
 * side. A swing starts where the one before it ended (the bit in the far side's cut), so they flow into each other.
 *
 * The axe itself is keyed, not the joints: where the upper fist is, which way the haft runs and which way the cutting
 * edge faces, all in the hunter's own frame (+z ahead, +y up, +x the weapon-hand side; the origin at the hips). The
 * arms are then brought to it (hunterArms.js workAxe), so the edge always leads the cut.
 */
import { STRIKE_AT } from '../systems/gatherFx.js';

/** The top of the backswing, where the cut begins. */
export const DRAWN_AT = 0.4;
/** The bit stays in the wood until here, then is worked free. */
export const FREE_AT = 0.8;

// fist, haft, edge: the axe. grip: how far up the haft the upper fist holds (it slides down to the foot for the cut).
// Written for a cut from the +x side; the other side is its mirror image, but for the top of the backswing.
/** In the wood: arms out ahead, haft level toward the trunk, the edge in its near side. */
const BITE = { fist: [0.12, 0.32, 0.55], haft: [0.34, -0.03, 1], edge: [-0.88, -0.36, 0.3], grip: 0.17, yaw: -0.12, lean: 0.34, crouch: 0.11, tilt: 0.03, hipX: -0.03, headYaw: 0.12, headPitch: 0.12 };
/** Just levered loose. */
const LOOSE = { fist: [0.17, 0.37, 0.45], haft: [0.5, 0.12, 1], edge: [-0.85, -0.3, 0.45], grip: 0.2, yaw: 0.05, lean: 0.23, crouch: 0.08, tilt: 0.02, hipX: -0.01, headYaw: 0.03, headPitch: 0.12 };
/** Crossing the front of the chest, head up, the edge turned to the trunk. */
const CROSS = { fist: [0, 0.5, 0.4], haft: [0, 0.95, 0.42], edge: [0, -0.42, 0.95], grip: 0.36, yaw: 0, lean: 0.06, crouch: 0.03, tilt: 0, hipX: 0, headYaw: 0, headPitch: 0.06 };
/** Drawn back over the shoulder, weight on that leg. */
const DRAWN = { fist: [0.27, 0.6, 0.2], haft: [0.6, 0.62, -0.62], edge: [0.45, 0.3, 0.85], grip: 0.42, yaw: 0.72, lean: -0.07, crouch: 0.05, tilt: -0.05, hipX: 0.05, headYaw: -0.45, headPitch: 0.08 };
/** ...over the far shoulder, across the body: tighter, as far as the lower hand's arm lets it go. */
const DRAWN_FAR = { ...DRAWN, fist: [0.24, 0.58, 0.21], haft: [0.72, 0.6, -0.4], grip: 0.3, yaw: 0.45 };
/** Coming round: the haft out to the side, the edge leading. */
const ROUND = { fist: [0.27, 0.47, 0.4], haft: [0.95, 0.2, 0.4], edge: [-0.4, -0.25, 0.9], grip: 0.28, yaw: 0.3, lean: 0.12, crouch: 0.08, tilt: -0.02, hipX: 0.02, headYaw: -0.2, headPitch: 0.1 };

const SCALARS = ['grip', 'yaw', 'lean', 'crouch', 'tilt', 'hipX', 'headYaw', 'headPitch'];
/** What turns over in the mirror. */
const FLIPS = new Set(['yaw', 'tilt', 'hipX', 'headYaw']);

const mirror = (k, s) => {
  if (s > 0) return k;
  const out = { ...k };
  for (const v of ['fist', 'haft', 'edge']) out[v] = [-k[v][0], k[v][1], k[v][2]];
  for (const v of FLIPS) out[v] = -k[v];
  return out;
};

const unit = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((x) => x / l);
};

const ROUND_AT = DRAWN_AT + (STRIKE_AT - DRAWN_AT) * 0.62;

/** The keys of a swing from side `s` (+1 the weapon hand's, -1 the other). `stop`: the axe is at rest there. */
function timeline(s) {
  const from = -s;
  return [
    { u: 0, k: mirror(LOOSE, from) },
    { u: 0.17, k: CROSS },
    { u: DRAWN_AT, k: mirror(s > 0 ? DRAWN : DRAWN_FAR, s), stop: true },
    { u: ROUND_AT, k: mirror(ROUND, s) },
    // The wood stops it dead: full speed in, none out.
    { u: STRIKE_AT, k: mirror(BITE, s), hit: true },
    { u: FREE_AT, k: mirror(BITE, s), stop: true },
    { u: 1, k: mirror(LOOSE, s) },
    // Where the next swing goes, so its start and this end move alike.
    { u: 1.17, k: CROSS },
  ];
}

const LINES = { 1: timeline(1), '-1': timeline(-1) };
/** ...and where the last one came from. */
for (const s of [1, -1]) LINES[s].unshift({ u: FREE_AT - 1, k: mirror(BITE, -s), stop: true });

/** A smooth curve through the keys that carries its speed across them, resting where a key says so. */
function curve(keys, i, u, get) {
  const a = keys[i];
  const b = keys[i + 1];
  const h = b.u - a.u;
  const p0 = get(a.k);
  const p1 = get(b.k);
  const slope = (n) => (get(keys[n + 1].k) - get(keys[n - 1].k)) / (keys[n + 1].u - keys[n - 1].u);
  const m0 = a.stop || a.hit ? 0 : slope(i);
  const m1 = b.stop ? 0 : b.hit ? ((p1 - p0) / h) * 1.2 : slope(i + 1);
  const t = (u - a.u) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p0 + (t3 - 2 * t2 + t) * h * m0 + (3 * t2 - 2 * t3) * p1 + (t3 - t2) * h * m1;
}

/** Which side the swing told as `swing` (0, 1, 0, ...) comes from: the first from the hunter's right, then the left. */
export const chopSide = (swing) => ((swing || 0) >= 0.5 ? 1 : -1);

/** The pose for one moment of the swing. `haft` and `edge` are unit vectors, square to each other. */
export function chopPose(u, swing = 0) {
  u = ((Number(u) || 0) % 1 + 1) % 1;
  const keys = LINES[chopSide(swing)];
  let i = 1;
  while (keys[i + 1].u <= u) i++;
  const vec = (name) => [0, 1, 2].map((n) => curve(keys, i, u, (k) => k[name][n]));
  const haft = unit(vec('haft'));
  const raw = vec('edge');
  const along = raw[0] * haft[0] + raw[1] * haft[1] + raw[2] * haft[2];
  const out = { fist: vec('fist'), haft, edge: unit(raw.map((x, n) => x - haft[n] * along)) };
  for (const name of SCALARS) out[name] = curve(keys, i, u, (k) => k[name]);
  // The jolt of the blow, and the heave that frees the bit.
  if (u >= STRIKE_AT && u < FREE_AT) {
    const s = chopSide(swing);
    const v = (u - STRIKE_AT) / (FREE_AT - STRIKE_AT);
    const jolt = Math.exp(-v * 7) * Math.sin(v * 26) * 0.02;
    out.fist[0] += s * jolt;
    out.lean += Math.exp(-v * 5) * Math.sin(v * 14) * 0.03;
  }
  return out;
}
