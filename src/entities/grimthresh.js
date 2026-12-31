import * as THREE from 'three';
import { BOSS_SPECIALS } from '../data/bossSpecials.js';
import { GRIMTHRESH_RAGE, GRIMTHRESH_SKILLS } from '../data/grimthresh.js';
import { GRIM_AT, GRIM_BONES, GRIM_U, grimthreshForm } from './grimthreshForm.js';
import { clamp, glance, lerp, ramp, smooth, soon, spring } from './beastMoves.js';
import { blowTime, keysAt, worldBlow } from './blow.js';
import { comeApart, settleFlat } from './boneMan.js';
import { fallFighter, offFloor, placeOf } from './fighterMoves.js';
import { FX, LASHES, clearBaleMark, crowsUp, falls, lands, lash, raging, reapArc, sheds, slamCrack, throwBale, tickBales } from './grimthreshAI.js';
import { buildMan, drift, poseMan, stance, swing } from './man.js';

/**
 * How Grimthresh goes about it (his body is src/entities/grimthreshForm.js, hung on the man's rig of src/entities/man.js; his
 * brain, and what flies and is heard, src/entities/grimthreshAI.js). He was put up to stand in a field, and he moves like
 * something that was: his weight hangs from his shoulders, his head rolls after the rest of him, and every blow is a farm hand's
 * work gone wrong. He mows all round him on one leg; he brings the scythe down over his hat; he threshes the ground with what
 * hangs from his left wrist; he hauls the burning bale off his own back and throws it; he sends his crows; he plants the shaft and
 * the corn comes up; and with the fire in him out of hand he hugs it to him, and lets go.
 *
 * The scythe is in the hand on +x. The flail is a length of chain that hangs, drags and flies as a chain does.
 */
const { sin, cos, min, max, abs, PI, exp, atan2, hypot } = Math;
const TAU = PI * 2;
const U = GRIM_U;
/** How much bigger than his model he is drawn. */
export const GRIMTHRESH_SCALE = 1.8;

const CALM = stance({ lean: 0.16, crouch: 0.03, twist: 0.05, rx: 0.33, ry: -0.24, rz: 0.52, re: -1.27, rb: -1.55, ra: -0.11, rr: -1.79, lx: 0.12, lz: 0.2, le: -0.95, x0: -0.05, x1: 0.05, z0: 0.05, z1: -0.05, hx: 0.04, hz: 0.14 });
const UP = stance({ lean: 0.36, crouch: 0.1, twist: 0.2, turn: 0.08, rx: 0.19, ry: -0.13, rz: 0.55, re: -1.79, rb: -1.37, ra: 0.3, rr: -0.95, lx: 0.19, ly: -0.27, lz: 0.74, le: -1.67, x0: -0.08, x1: 0.08, z0: 0.16, z1: -0.14, hx: -0.02, hz: 0.06, jaw: 0.08 }, CALM);
const at = (o) => stance(o, UP);

/* ------------------------------------------------------------ his attacks ------------------------------------------------------------ */

const REAP_COIL = at({ lean: 0.3, twist: 0.95, turn: 0.42, crouch: 0.16, rx: 0.54, ry: -0.28, rz: 0.50, re: -1.31, rb: -3.99, ra: 1.27, rr: -2.4, lx: 0.07, ly: -1, lz: 0.65, le: -2.0, z0: 0.24, z1: -0.2, hy: -0.35, jaw: 0.25 });
// On one leg, the other drawn up behind it: he turns on that foot as a gate does on its post.
const REAPING = at({ lean: 0.24, twist: 0.1, turn: 0.05, crouch: 0.1, rx: 0.58, ry: -0.91, rz: 1.07, re: -0.18, rb: -3.98, ra: 1.17, rr: -2.08, lx: 0.19, ly: -0.96, lz: 1.3, le: -1.05, x1: -0.14, z1: 0, x0: -0.02, z0: -0.16, u0: 0.17, hz: -0.22, hx: -0.06, jaw: 0.4 });
const REAPED = at({ lean: 0.36, twist: -0.7, turn: -0.32, crouch: 0.18, rx: 0.57, ry: -0.27, rz: 1.42, re: -1.94, rb: 1.33, ra: 1.19, rr: -3.14, lx: -0.6, ly: -0.7, lz: 1.02, le: -1.31, z0: -0.1, z1: 0.24, hy: 0.35, hz: 0.24, jaw: 0.3 });
const SLAM_UP = at({ lean: -0.25, tip: -0.08, twist: 0.2, turn: 0.08, crouch: 0, two: 1, rx: -1.6, ry: -0.45, rz: -0.13, re: -1.33, rb: -2.8, ra: 0.28, rr: -0.33, z0: 0.2, z1: -0.18, hx: -0.1, jaw: 0.35 });
const SLAMMED = at({ lean: 0.6, tip: 0.22, twist: 0.12, crouch: 0.2, fwd: 0.08, two: 1, rx: -0.52, ry: -0.8, rz: 0.07, re: -1.53, rb: 0.05, ra: 0.63, rr: 0, z0: 0.42, z1: -0.34, hx: -0.24, jaw: 0.5 });
const FLAIL_UP = at({ lean: -0.12, tip: -0.04, twist: -0.2, turn: -0.1, crouch: 0.05, rx: 0.9, ry: 0.01, rz: 0.43, re: -1.43, rb: -2.39, ra: 0.38, rr: -3.01, lx: -1.38, ly: 1, lz: 1.35, le: -0.61, z0: -0.14, z1: 0.14, hx: -0.14, jaw: 0.35 });
const ARM = { rx: 0.77, ry: 0.39, rz: 0.15, re: -1.6, rb: -2.22, ra: 1.18, rr: -2.3 };
/** Where each lash of the flail comes down: straight ahead, out to the side it hangs on, and across him. */
const LASHED = {
  0: at({ ...ARM, lean: 0.5, tip: 0.16, twist: 0.45, turn: 0.2, crouch: 0.16, fwd: 0.06, lx: -1.09, ly: -0.6, lz: -0.12, le: -1.5, z0: 0.34, z1: -0.28, hx: -0.16, jaw: 0.45 }),
  '-1': at({ rx: 0.9, ry: 0.52, rz: -0.09, re: -1.93, rb: -2.29, ra: 0.84, rr: -2.6, lean: 0.52, tip: 0.18, twist: -0.15, turn: -0.08, crouch: 0.2, lx: -0.73, ly: 0, lz: 1.0, le: -0.6, z0: 0.3, z1: -0.26, hy: 0.3, hx: -0.16, jaw: 0.45 }),
  1: at({ rx: 0.65, ry: 0.17, rz: 0.35, re: -1.66, rb: -2.07, ra: 1.18, rr: -2.04, lean: 0.46, tip: 0.14, twist: 0.8, turn: 0.36, crouch: 0.18, lx: -0.43, ly: 0.7, lz: 1.45, le: -1.0, z0: 0.38, z1: -0.3, hy: -0.3, hx: -0.16, jaw: 0.45 }),
};
const CROW_CALL = at({ lean: -0.34, tip: -0.1, twist: 0, turn: 0, crouch: 0.03, rx: -0.74, ry: -0.12, rz: 1.6, re: -1.39, rb: -3.58, ra: 1.5, rr: -2.6, lx: -1.29, ly: 0.57, lz: 1.24, le: -0.35, z0: 0.06, z1: -0.06, hx: -0.5, hz: 0, jaw: 0.5 });
const CROWS_SENT = at({ lean: 0.46, tip: 0.14, twist: 0.4, turn: 0.2, crouch: 0.16, fwd: 0.08, rx: 0.73, ry: 0.75, rz: 0.21, re: -1.84, rb: -1.5, ra: 1.26, rr: -1.28, lx: -1.7, ly: -0.64, lz: 0, le: -0.7, z0: 0.36, z1: -0.28, hx: -0.12, jaw: 0.5 });
const BALE_REACH = at({ lean: 0.14, twist: 0.35, turn: 0.12, crouch: 0.12, rx: -0.3, ry: -0.08, rz: 0.14, re: -0.23, rb: -1.45, ra: 0.16, rr: -0.94, lx: -3.2, ly: 0.55, lz: 0.57, le: -1.87, z0: 0.08, z1: -0.08, hy: 0.4, jaw: 0.2 });
const BALE_COCK = at({ lean: -0.3, tip: -0.1, twist: -0.6, turn: -0.26, crouch: 0.06, rx: 0.7, ry: -0.34, rz: 0.83, re: -0.89, rb: -2.36, ra: 0.66, rr: -2.66, lx: -2.01, ly: 0.62, lz: 0.66, le: -0.81, z0: -0.22, z1: 0.24, hx: -0.12, jaw: 0.4 });
const BALE_THROWN = at({ lean: 0.55, tip: 0.18, twist: 0.5, turn: 0.24, crouch: 0.16, fwd: 0.1, rx: 0.57, ry: 0.61, rz: 0.07, re: -1.52, rb: -1.54, ra: 1.23, rr: -1.39, lx: -1.43, ly: 0.05, lz: 0.9, le: -0.8, z0: 0.4, z1: -0.3, hx: -0.14, jaw: 0.5 });
const GLOATS = at({ lean: -0.24, tip: -0.08, twist: 0.1, turn: 0, crouch: 0.02, rx: -0.18, ry: 0.37, rz: 0.89, re: -1.89, rb: -1.2, ra: 0.02, rr: -0.4, lx: -0.66, ly: -0.67, lz: 0.54, le: -0.98, z0: 0.12, z1: -0.1, hx: -0.34, hz: -0.14, jaw: 0.5 });
const PLANT_UP = at({ lean: -0.16, tip: -0.05, twist: 0, turn: 0, crouch: -0.01, two: 1, rx: -0.71, ry: -0.15, rz: -0.15, re: -1.44, rb: -1.52, ra: 0.04, rr: -1.54, z0: 0.05, z1: -0.05, hx: -0.16, jaw: 0.25 });
const PLANTED = at({ lean: 0.42, tip: 0.2, twist: 0, turn: 0, crouch: 0.28, two: 1, rx: -1.14, ry: -0.55, rz: -0.17, re: -0.19, rb: -1.36, ra: 0.36, rr: -1.75, x0: -0.14, x1: 0.14, z0: 0.2, z1: -0.2, hx: -0.36, jaw: 0.5 });
const HUGGED = at({ lean: 0.6, tip: 0.16, twist: 0, turn: 0, crouch: 0.24, rx: -0.78, ry: -0.26, rz: -0.12, re: -2.13, rb: -1.18, ra: 0.09, rr: -1.53, lx: -0.83, ly: 0.74, lz: 0.24, le: -2.12, x0: -0.08, x1: 0.08, z0: 0.04, z1: -0.04, hx: 0.35, hz: 0 });
const BURST = at({ lean: -0.4, tip: -0.12, twist: 0, turn: 0, crouch: 0.05, rx: -1.63, ry: 0.63, rz: 1.59, re: -1.66, rb: -1.83, ra: 0.32, rr: -0.26, lx: -0.98, ly: -0.2, lz: 1.58, le: -0.86, x0: -0.16, x1: 0.16, z0: 0.08, z1: -0.08, hx: -0.6, hz: 0, jaw: 0.5 });
const MOON_COIL = at({ lean: 0.34, twist: 1, turn: 0.45, crouch: 0.2, rx: 0.9, ry: 0.26, rz: 1.02, re: -1.86, rb: -3.69, ra: 1.43, rr: -2.07, lx: -0.56, ly: -1.17, lz: 0.92, le: -2.0, z0: 0.24, z1: -0.22, hy: -0.35, jaw: 0.3 });
const MOON_THROWN = at({ lean: 0.42, tip: 0.14, twist: -0.7, turn: -0.3, crouch: 0.18, rx: -0.97, ry: 0.13, rz: 0.88, re: -0.6, rb: -0.28, ra: -0.03, rr: 2.06, lx: -0.6, ly: -0.88, lz: 0.97, le: -1.16, z0: -0.16, z1: 0.32, hy: 0.4, jaw: 0.5 });
const MOON_WAIT = at({ lean: 0.1, twist: -0.1, turn: -0.05, crouch: 0.12, rx: -1.18, ry: 0.24, rz: 1.3, re: -1.45, rb: -0.93, ra: 0.84, rr: 0.25, lx: 0.6, ly: 0.33, lz: 0.9, le: -1.38, hx: -0.1, hy: 0.3 });
const MOON_CAUGHT = at({ lean: -0.06, twist: 0.5, turn: 0.2, crouch: 0.12, rx: -1.08, ry: -0.02, rz: 0.72, re: -1.39, rb: -0.8, ra: 0.77, rr: 0.1, lx: 0.54, ly: -0.7, lz: 0.7, le: -1.78, z0: 0.2, z1: -0.2, hx: -0.2, jaw: 0.4 });
const more = (from, o) => stance(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, from[k] + v])), from);

/**
 * Each of them in whole poses: [seconds from when it lands, how he is then (null: as he would be standing), ease]. What comes
 * before it lands goes quicker when the fire has got hold of him, and is written here for when it has not.
 */
const ACTS = {
  reap: [[-0.95, null], [-0.45, REAP_COIL], [-0.16, more(REAP_COIL, { twist: 0.12, crouch: 0.03, lean: 0.05 })], [0.02, REAPING, 'in'], [0.46, REAPING], [0.66, REAPED, 'out'], [0.86, more(REAPED, { lean: 0.05, twist: -0.08 })], [1.45, null]],
  slam: [[-1.15, null], [-0.55, SLAM_UP], [-0.15, more(SLAM_UP, { lean: -0.1, crouch: -0.02, hx: -0.06 })], [0, SLAMMED, 'in'], [0.1, more(SLAMMED, { lean: 0.07, crouch: 0.05 }), 'out'], [0.55, SLAMMED], [1.35, null]],
  crows: [[-1.1, null], [-0.6, CROW_CALL, 'out'], [-0.16, more(CROW_CALL, { lean: -0.08, hx: -0.08 })], [0.04, CROWS_SENT, 'in'], [0.2, more(CROWS_SENT, { lean: 0.08, twist: 0.08 }), 'out'], [0.8, CROWS_SENT], [1.5, null]],
  bale: [[-1, null], [-0.74, BALE_REACH], [-0.66, more(BALE_REACH, { lean: 0.1, twist: 0.06, crouch: 0.04 })], [-0.5, BALE_COCK], [-0.46, more(BALE_COCK, { lean: -0.06 })], [-0.32, BALE_THROWN, 'in'], [-0.2, more(BALE_THROWN, { lean: 0.1, twist: 0.08, crouch: 0.03 }), 'out'], [0, BALE_THROWN], [0.24, GLOATS, 'out'], [0.8, GLOATS], [1.4, null]],
  sheaves: [[-1.2, null], [-0.6, PLANT_UP], [-0.15, more(PLANT_UP, { lean: -0.06, crouch: -0.02 })], [0, PLANTED, 'in'], [0.1, more(PLANTED, { lean: 0.06, crouch: 0.04 }), 'out'], [0.7, PLANTED], [1.45, null]],
  pyre: [[-1.35, null], [-0.85, HUGGED], [-0.1, more(HUGGED, { lean: 0.12, crouch: 0.06, hx: 0.1 })], [0.05, BURST, 'in'], [0.16, more(BURST, { lean: -0.08 }), 'out'], [0.75, BURST], [1.55, null]],
  harvestmoon: [[-1.2, null], [-0.62, MOON_COIL], [-0.5, more(MOON_COIL, { crouch: 0.03 })], [0.02, REAPING, 'in'], [0.12, MOON_THROWN, 'out'], [0.26, more(MOON_THROWN, { lean: 0.08, twist: -0.1 }), 'out'], [0.62, MOON_WAIT], [1.32, more(MOON_WAIT, { crouch: 0.04, rz: 0.06 })], [1.52, MOON_CAUGHT, 'in'], [1.66, more(MOON_CAUGHT, { lean: -0.05, twist: 0.16 }), 'out'], [2.5, null]],
};
/** When each of `n` lashes comes down, from when the first does. */
export const lashAt = (k, n) => 0.02 + (k * 0.88) / n;
const threshing = (n) => {
  const rows = [[-0.85, null], [-0.45, FLAIL_UP], [-0.14, more(FLAIL_UP, { lean: -0.06 })]];
  const gap = 0.88 / n;
  for (let k = 0; k < n; k++) {
    const hit = LASHED[LASHES[k]];
    if (k) rows.push([lashAt(k, n) - gap * 0.42, more(FLAIL_UP, { twist: hit.twist * 0.5, turn: hit.turn * 0.5, lean: 0.16, lx: -0.5 })]);
    rows.push([lashAt(k, n) - 0.03, hit, 'in'], [lashAt(k, n) + gap * 0.2, more(hit, { lean: 0.06, crouch: 0.03 }), 'out']);
  }
  rows.push([1.02, LASHED[LASHES[n - 1]]], [1.65, null]);
  return rows;
};
ACTS.flail = threshing(3);
const FURY = { flail: threshing(4), reap: [...ACTS.reap.slice(0, 4), [0.68, REAPING], [0.88, REAPED, 'out'], [1.05, more(REAPED, { lean: 0.05, twist: -0.08 })], [1.6, null]] };
const wrote = (name) => (GRIMTHRESH_SKILLS[name] || BOSS_SPECIALS.grimthresh).wind;

/** Which attack he is in and how far: { name, s: seconds from its landing (below zero in the windup), wind, whole }, or null. */
export function blowOf(m) {
  const c = m.special;
  if (c) return { name: 'harvestmoon', s: c.s, wind: c.wind, whole: c.broken ? max(0, 1 - c.gone / 0.35) : 1 };
  const b = worldBlow(m);
  if (b) {
    const name = b.name === 'attack' ? 'reap' : b.name;
    return GRIMTHRESH_SKILLS[name] ? { name, s: blowTime(m), wind: b.wind, whole: 1 } : null;
  }
  // On the landing tour he keeps his own times (src/entities/grimthreshAI.js).
  const { state: st = '', t = 0 } = m;
  const name = st === 'recover' ? m.atk : st.replace(/wind$/, '');
  const K = GRIMTHRESH_SKILLS[name];
  if (!K) return null;
  const wind = K.wind / (m.enraged ? GRIMTHRESH_RAGE : 1);
  return { name, s: st === 'recover' ? K.strike + t : st.endsWith('wind') ? min(-1e-4, t - wind) : t, wind, whole: 1 };
}
/** How far round he is, `s` seconds from the landing: from his right, past the front of him, and on. */
export function whirlOf({ name, s, wind }, rage) {
  if (name === 'reap') {
    const from = (-0.16 * wind) / wrote('reap');
    return -TAU * (rage ? 2 : 1) * smooth(clamp((s - from) / ((rage ? 0.84 : 0.6) - from), 0, 1)) ** 0.9;
  }
  // Once round, as one throws a hammer, before he lets the scythe go.
  if (name === 'harvestmoon') {
    const from = (-0.56 * wind) / wrote(name);
    return -TAU * clamp((s - from) / (0.07 - from), 0, 1) ** 1.7;
  }
  return 0;
}
/** When, by an unhurried windup, his hand closes on the bale, has it off his back, and lets it go. */
const BALE = { grips: -0.72, off: -0.58, lets: -0.4 };

/* ------------------------------------------------------------ left alone ------------------------------------------------------------ */

const jerk = (u, when) => ramp(when, when + 0.03, u);
const MOWS = [
  { lean: 0.3, twist: 0.5, turn: 0.2, crouch: 0.1, two: 1, rx: -0.26, ry: -1.18, rz: 0.44, re: -1, rb: 1.45, ra: 0.95, rr: -3.14, hx: 0.05, hz: 0.1, z0: 0.12, z1: -0.12 },
  { lean: 0.34, twist: -0.35, turn: -0.16, crouch: 0.12, two: 1, rx: -0.14, ry: -0.44, rz: 0.18, re: -1.52, rb: 0.66, ra: 0.31, rr: -4.59, hx: 0.05, hz: 0.1, z0: 0.12, z1: -0.12 },
];
/** What he does with himself, `C.into` 0 to 1 through the time between one thing and the next. */
const HABITS = {
  // He looks down into his own ribs, puts a hand in, and stirs the fire up.
  tends: (C, t) => ({ lean: 0.34, hx: 0.42, hz: 0.05, lx: -0.27 + 0.1 * sin(t * 3.1), ly: 0.56 + 0.12 * sin(t * 2.3), lz: 0.21, le: -1.89 + 0.14 * sin(t * 3.1 + 1) }),
  // He holds a hand out, and one of them comes down to it, and they look at one another.
  calls: (C) => ({ lx: -0.57, ly: -0.11, lz: 1.02, le: -1.42, hx: -0.02 + 0.08 * ramp(0.5, 0.6, C.into), hy: -0.62, hz: -0.2, lean: 0.06 }),
  // He hangs his head, sags until he hangs from his own shoulders, and is hauled up again in two pulls.
  sags: (C) => { const k = ramp(0.1, 0.5, C.into) * (1 - 0.5 * jerk(C.into, 0.62) - 0.5 * jerk(C.into, 0.7)); return { lean: 0.16 + 0.54 * k, tip: 0.16 * k, crouch: 0.03 + 0.09 * k, rx: lerp(0.33, 0.07, k), rz: 0.55, re: lerp(-1.27, -1.72, k), rb: lerp(-1.55, -1.64, k), lx: lerp(0.12, -0.72, k), ly: 0.65 * k, lz: lerp(0.2, 0.39, k), le: lerp(-0.95, -0.08, k), hx: 0.04 + 0.4 * k, hz: 0.14 + 0.16 * k }; },
  // He mows, there where there is nothing left to mow.
  mows: (C, t) => { const k = smooth(0.5 - 0.5 * cos(t * 1.9)); return Object.fromEntries(Object.keys(MOWS[0]).map((n) => [n, lerp(MOWS[0][n], MOWS[1][n], k)])); },
};

export const GRIM_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.5, twist: 0.16, turn: 0.06, crouch: 0.1, rx: 0.72, ry: 0.06, rz: 0.53, re: -1.79, rb: -2.86, ra: 0.63, rr: -3.06, lx: -0.5, ly: -0.2, lz: 0.5, le: -1.2 },
  habits: [HABITS.tends, null, HABITS.calls, HABITS.sags, null, HABITS.mows], blows: {},
  stagger: at({ lean: -0.3, twist: -0.3, turn: -0.1, crouch: 0.1, rx: 0.9, ry: 0.94, rz: 0.11, re: -1.82, rb: -1.05, ra: 1.02, rr: -0.68, lx: -0.63, ly: 0.96, lz: 0.52, le: -0.1, z0: 0.24, z1: -0.34, hx: 0.3, hz: 0.45, jaw: 0.45 }),
  beat: { breaths: 0.7, every: 7 },
};

/* ------------------------------------------------------------ how he hangs together ------------------------------------------------------------ */

/** The round each crow flies over him: how far out, how high, how fast. The first two live on him. */
const ROUNDS = [[3.3, 7.4, 0.5], [4.3, 7.9, 0.62], [3.1, 8.5, 0.7], [4.7, 7.1, 0.55], [3.9, 8.9, 0.66], [4.4, 8.2, 0.58]];
const PUSHED = -0.24;
const LOOK = {
  kind: GRIM_KIND, unit: U, bones: GRIM_BONES, burns: true, jaw: GRIM_AT.jaw, held: 'scythe', skirts: 'skirts', skirtTop: -3, hem: { stiff: 34, damp: 4.2, wide: 0.5 },
  weapon: { grip: 12 * U, span: [7 * U, 19 * U], slide: 6 * U }, gait: { stride: 0.98, lift: 0.2, soft: 0.03, round: 0.92, swing: 0.9 },
  extra(p, hang) {
    const root = p.hip.parent;
    const { shoulder: [sx, sy, sz] } = GRIM_BONES;
    p.hat = hang(p.head, GRIM_AT.hat, 'hat');
    p.hat.rotation.x = PUSHED;
    p.pads = [-1, 1].map((s) => hang(p.body, [sx * s, sy, sz], s < 0 ? 'padL' : 'padR'));
    p.fires = ['fireA', 'fireB'].map((id) => hang(p.body, GRIM_AT.fire, id));
    p.bale = hang(p.body, GRIM_AT.bale, 'bale');
    p.lantern = hang(p.hip, GRIM_AT.lantern, 'lantern');
    p.fingers = hang(p.handL, [0, -2.6, 0.2], 'fingers');
    p.fingers.rotation.x = -0.4;
    p.heat = hang(p.hand, [0, 0, 0], 'heat');
    p.heat.visible = false;
    p.chain = Array.from({ length: GRIM_AT.chain.n }, () => hang(root, [0, 0, 0], 'links'));
    p.flail = hang(root, [0, 0, 0], 'swipple');
    p.crows = ROUNDS.map(([r, y, speed], i) => {
      const g = hang(root, [0, 0, 0], 'crow');
      g.scale.setScalar(0.85);
      return { g, r, y, speed, phase: (i / ROUNDS.length) * TAU, home: i < 2 ? { on: i ? p.hat : p.pads[0], at: GRIM_AT.perch[i], yaw: i ? 0.5 : -0.7 } : null, wings: [1, -1].map((side) => Object.assign(hang(g, [1.3 * side, 3.6, 0.4], side > 0 ? 'wingL' : 'wingR'), { side })) };
    });
    p.heap = hang(root, [0, 0.4, 0], 'heap');
    p.heap.visible = false;
  },
};

export function buildGrimthresh() {
  const model = buildMan(grimthreshForm(), LOOK);
  const { parts: p, root } = model;
  // His fire is to be the colour it is dyed: not paled by the light of the day.
  model.fire.toneMapped = false;
  p.scythe = p.hand;
  p.fire = p.fires[0];
  // Every one of his attacks is a stand he takes: his feet go where it has them.
  model.walk.busy = /wind$|^(reap|slam|flail|crows|bale|sheaves|pyre|harvestmoon|attack|recover|stagger)$/;
  // What a portrait of him is of: his face, not all of the hat.
  p.bust = p.head.children.find((o) => o.isMesh);
  p.strikers = [{ node: p.hand, kind: 'blade' }];
  // A picture of one is taken as it is built: he is flat on his feet, the crows are at home or in the air, and the flail hangs.
  for (const f of [p.footL, p.footR]) {
    f.parent.updateWorldMatrix(true, false);
    f.quaternion.copy(f.parent.getWorldQuaternion(_q).invert());
  }
  const still = { model, obj: root, baseScale: 1, yaw: 0, y: 0 };
  hangFlail(still, 0, {});
  p.crows.forEach((c, i) => {
    if (c.home) perch(root, c, c.home);
    else {
      const a = c.phase + 0.6;
      c.g.position.set(cos(a) * c.r * 0.8, c.y - 0.9, sin(a) * c.r * 0.8);
      c.g.rotation.set(0, atan2(-sin(a), cos(a)), 0.3, 'YXZ');
      fold(c, 0, [0.7, -0.4, 0.3, -0.1][i % 4]);
    }
  });
  let n = 0;
  root.traverse((o) => { if (o.isMesh) n += o.geometry.index.count / 3; });
  model.tris = n;
  return model;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const DOWN = new THREE.Vector3(0, -1, 0);
/** A point of one of his parts, in its own units, where it is in the world: left in `_v`. */
export function worldAt(node, [x, y, z]) {
  node.updateWorldMatrix(true, false);
  return node.localToWorld(_v.set(x * U, y * U, z * U));
}

/* ------------------------------------------------------------ the flail ------------------------------------------------------------ */

const LINK = GRIM_AT.chain.long * U;
const LONG = [...Array.from({ length: GRIM_AT.chain.n }, () => LINK), GRIM_AT.swipple * U];
/** How far the end of it can be from his wrist. */
export const REACH = LONG.reduce((a, b) => a + b);
const WRIST = [0, -GRIM_BONES.wrist + 1, 0];

/**
 * What hangs from his left wrist: links and a swipple, each held to the one before it, that fall, swing, lie along the ground
 * and are dragged after him. `to`: where the end of it is being thrown (in his own space, metres), `by` how surely.
 */
function hangFlail(m, dt, B, to = null, by = 0) {
  const { parts: p, root } = m.model;
  const from = worldAt(p.elbowL, WRIST).clone();
  const bs = max(1e-3, _w.setFromMatrixScale(root.matrixWorld).y);
  const S = (B.flail ||= { q: LONG.map(() => new THREE.Vector3()), v: LONG.map(() => new THREE.Vector3()), new: true });
  // (One that is growing into the world hangs as it would at that size.)
  if (S.new || abs(S.by - bs) > 0.01 * bs || S.q[0].distanceTo(from) > REACH * bs * 1.6) {
    // Hanging; and what there is no room for under his hand lies along the ground behind it.
    let [y, back] = [from.y, 0];
    S.q.forEach((q, i) => {
      const long = LONG[i] * bs;
      const down = min(long, y - (m.y || 0) - 4.9 * U * bs);
      back += Math.sqrt(max(0, long * long - down * down));
      y -= down;
      q.set(from.x - sin(m.yaw || 0) * back, y, from.z - cos(m.yaw || 0) * back);
      S.v[i].set(0, 0, 0);
    });
    S.new = false;
    S.by = bs;
  }
  const aim = to && root.localToWorld(_w.copy(to)).clone();
  // Thrown its full length the chain gives, link by link.
  const far = aim ? clamp((aim.distanceTo(from) / bs - LONG.at(-1)) / (LONG.length - 1) / LINK, 1, 1.45) : 1;
  S.give = (S.give || 1) + (far - (S.give || 1)) * soon(dt, aim ? 30 : 10);
  const long = (i) => LONG[i] * bs * (i < LONG.length - 1 ? S.give : 1);
  const n = clamp(Math.ceil(dt * 75), 0, 5);
  const h = dt / max(1, n);
  const floor = m.y || 0;
  for (let step = 0; step < n; step++) {
    const was = S.q.map((q) => q.clone());
    S.q.forEach((q, i) => { S.v[i].multiplyScalar(exp(-h * 3.2)); S.v[i].y -= 11 * h; q.addScaledVector(S.v[i], h); });
    if (aim) S.q.at(-1).lerp(aim, 1 - exp(-h * 60 * by));
    for (let k = 0; k < 6; k++) {
      let prev = from;
      S.q.forEach((q, i) => {
        // Each is drawn along by the one before it; the chain gives way to the swipple, not the swipple to the chain.
        const d = q.distanceTo(prev);
        const off = (d - long(i)) / max(1e-5, d);
        const heavy = i ? 0.62 : 1;
        _w.copy(prev).sub(q).multiplyScalar(off);
        q.addScaledVector(_w, heavy);
        if (i) prev.addScaledVector(_w, heavy - 1);
        q.y = max(q.y, floor + (i === LONG.length - 1 ? 4.9 : 1.2) * U * bs);
        prev = q;
      });
    }
    S.q.forEach((q, i) => {
      S.v[i].copy(q).sub(was[i]).divideScalar(max(1e-4, h)).clampLength(0, 60);
      // What is on the ground drags.
      if (q.y < floor + (i === LONG.length - 1 ? 5.1 : 1.4) * U * bs) S.v[i].multiplyScalar(0.86).setY(min(0, S.v[i].y));
    });
  }
  root.updateWorldMatrix(true, false);
  _m.copy(root.matrixWorld).invert();
  let prev = from.applyMatrix4(_m);
  [...p.chain, p.flail].forEach((o, i) => {
    const end = S.q[i].clone().applyMatrix4(_m);
    o.position.copy(prev);
    o.quaternion.setFromUnitVectors(DOWN, _w.copy(end).sub(prev).normalize());
    // Each length of links is turned across the one before it.
    if (i % 2 && o !== p.flail) o.quaternion.multiply(_q.setFromAxisAngle(DOWN, PI / 2));
    if (o !== p.flail) o.scale.y = S.give;
    prev = end;
  });
}
const _to = new THREE.Vector3();
/** Where the end of it is thrown, `s` seconds from the first lash, or null while it only hangs. */
function thrownTo(m, { s: now, wind }, n) {
  // The end of it comes after the hand that throws it.
  const s = now + 0.05;
  const hand = _v.copy(m.model.root.worldToLocal(worldAt(m.model.parts.elbowL, WRIST)));
  if (s < -0.1) {
    // Round over his head, faster and faster.
    const u = s + wind;
    const a = 3 * u + 9.5 * u * u;
    return _to.set(hand.x + cos(a) * REACH, hand.y + 0.25, hand.z + sin(a) * REACH);
  }
  const gap = 0.88 / n;
  const k = clamp(Math.ceil((s - 0.02) / gap), 0, n - 1);
  // It lies a moment where it struck.
  const u = clamp((s - (lashAt(k, n) - (k ? gap * 0.72 : 0.12))) / (k ? gap * 0.72 : 0.12), 0, 1);
  if (s > lashAt(n - 1, n) + 0.14) return null;
  const spot = (i) => { const [x, z] = lashSpot(i); return [x, 3.4 * U, z]; };
  const [x1, y1, z1] = spot(k);
  const [x0, , z0] = k ? spot(k - 1) : [hand.x, 0, hand.z - 1];
  // Lifted off the ground, over the top of him, and down on the next place.
  const v = u * u * (3 - 2 * u);
  const high = k ? sin(PI * u) : cos((PI / 2) * u);
  return _to.set(lerp(x0, x1, v), y1 + high * (hand.y + REACH * 0.8), lerp(z0, z1, v) - (k ? 1.6 * sin(PI * u) : 0));
}
/** Where lash `k` strikes the ground, in his own space, in metres of the model: [x, z]. */
export const lashSpot = (k) => { const { w, l } = GRIMTHRESH_SKILLS.flail; return [(LASHES[k] * w * 0.26) / GRIMTHRESH_SCALE, (l * (LASHES[k] ? 0.46 : 0.5)) / GRIMTHRESH_SCALE]; };

/* ------------------------------------------------------------ the crows ------------------------------------------------------------ */

/** Wings folded down the back, or open and `beat` (-1 to 1) up or down. */
function fold(c, shut, beat = 0) {
  const open = 1 - shut;
  for (const w of c.wings) w.rotation.set(0.25 * shut, w.side * 1.42 * shut, w.side * (0.15 * open + 0.8 * beat * open - 1.35 * shut), 'YXZ');
}
/** Puts a crow where it sits: its feet on `on`, upright however that leans. */
function perch(root, c, { on, at: [x, y, z], yaw }, shut = 1, turn = 0, nod = 0) {
  placeOf(on, root, _m);
  c.g.position.set(x * U, y * U, z * U).applyMatrix4(_m);
  c.g.rotation.set(nod - 0.05, yaw + turn, 0, 'YXZ');
  fold(c, shut);
}
const fixed = (i, n) => { const v = sin(i * 91.7 + n * 47.3) * 43758.5453; return v - Math.floor(v); };
/** When, from the landing, each of them goes down the lane: the first are along it as the attack lands. */
const DIVE = 0.85;
const divesAt = (i) => -0.4 + i * 0.12;
/**
 * They wheel over him; two of them live on him, and come back to it when he has been quiet for a time. When he calls they all
 * go up over his hands in a knot, and then down the lane one after another, a yard off the ground.
 */
function crowsDo(m, dt, t, B, { hit, quiet, hand, spun }) {
  const { parts: p, root } = m.model;
  const called = hit?.name === 'crows' && hit.s < DIVE + 0.3 ? hit : null;
  // Their rounds are their own, whichever way he turns under them.
  const facing = (m.obj.rotation?.y ?? m.yaw ?? 0) + spun;
  p.crows.forEach((c, i) => {
    const S = ((B.crows ||= [])[i] ||= { sits: c.home && quiet ? 1 : 0, was: new THREE.Vector3(), head: 0, new: true });
    const home = i === 5 && hand > 0.35 ? { on: p.fingers, at: [0, 0.6, 1.4], yaw: 1.2 } : c.home;
    const wants = home && (i === 5 || quiet > 1.2) && !called ? 1 : 0;
    const G = glance(m, t + i * 7.3, 1.3 + i * 0.3);
    const a = c.phase + t * c.speed + facing;
    const flap = sin(t * (called ? 24 : 9 + i) + i * 2.1);
    let rate = 2.6;
    let [x, y, z] = [cos(a) * c.r, c.y + 0.35 * sin(t * 0.9 + i * 2), sin(a) * c.r];
    let nod = 0;
    if (called) {
      const { s, wind } = called;
      const own = divesAt(i);
      const u = (s - own) / DIVE;
      if (u < 0) {
        const b = c.phase + (s + wind) * 7;
        [x, y, z] = [cos(b) * (1.5 + 0.25 * (i % 3)), 7.3 + 0.35 * i, sin(b) * (1.5 + 0.25 * (i % 3)) - 0.6];
        rate = 7;
      } else if (u < 1) {
        const side = (fixed(i, 1) - 0.5) * 2 * 0.95;
        const down = ramp(0, 0.34, u);
        const far = GRIMTHRESH_SKILLS.crows.l / GRIMTHRESH_SCALE;
        [x, y, z] = [side * ramp(0, 0.3, u), lerp(7.4, 0.75 + 0.3 * fixed(i, 2), down) + 3.6 * ramp(0.84, 1, u), lerp(-0.4, far, u ** 1.15)];
        nod = 0.9 * sin(PI * clamp(u / 0.34, 0, 1)) - 0.6 * ramp(0.8, 1, u);
        rate = 26;
      }
    }
    S.sits += (wants - S.sits) * soon(dt, wants ? 3 : 14);
    if (wants) {
      placeOf(home.on, root, _m);
      _v.set(...home.at).multiplyScalar(U).applyMatrix4(_m);
      [x, y, z] = [_v.x, _v.y, _v.z];
      rate = 4;
    }
    const g = c.g.position;
    if (S.new) { g.set(x, y, z); S.was.copy(g); S.new = false; }
    const near = wants && g.distanceTo(_w.set(x, y, z)) < 0.35;
    S.down = near ? min(1, (S.down || 0) + dt * 5) : 0;
    if (S.down >= 1) {
      // A bird's head turns in jerks; now and then it leans down and has a peck, or shakes its feathers.
      const peck = G.what > 0.7 ? max(0, sin(ramp(0.2, 0.8, G.into) * PI * 5)) : 0;
      S.nod = (S.nod || 0) + (peck * 0.75 - (S.nod || 0)) * soon(dt, 26);
      S.turn = (S.turn || 0) + (G.yaw * 1.1 - (S.turn || 0)) * soon(dt, 20);
      perch(root, c, home, 1 - (G.what < 0.12 ? 0.35 * sin(ramp(0.2, 0.6, G.into) * PI) * abs(sin(t * 19)) : 0), S.turn, S.nod);
      S.head = home.yaw + S.turn;
      S.was.copy(g);
      return;
    }
    g.lerp(_w.set(x, y, z), near ? max(S.down, soon(dt, 12)) : soon(dt, rate));
    // It looks the way it goes.
    const [dx, dz] = [g.x - S.was.x, g.z - S.was.z];
    if (dt > 0 && hypot(dx, dz) > 0.25 * dt) { const to = atan2(dx, dz); S.head += (((to - S.head + PI) % TAU + TAU) % TAU - PI) * soon(dt, called ? 24 : 7); }
    S.was.copy(g);
    c.g.rotation.set(nod - (near ? 0.4 : 0), S.head, called ? 0 : 0.3 * (1 - S.sits), 'YXZ');
    // Beaten hard to climb and to land; held half shut as it goes down the lane.
    const stoops = called && called.s > divesAt(i) + 0.05 && called.s < divesAt(i) + DIVE * 0.8;
    fold(c, stoops ? 0.35 : 0, stoops ? 0.25 * flap : near ? sin(t * 30 + i) : flap * (0.55 + 0.45 * sin(t * 0.7 + i)));
  });
}

/* ------------------------------------------------------------ his pose this frame ------------------------------------------------------------ */

const hung = () => ({ x: 0, v: 0 });
const fresh = () => ({ neck: [hung(), hung()], hot: 0, rage: 0, quiet: 9, bale: 1, grip: 0.4, s: null, full: true, seen: 0, shook: 0 });
/** The turn of a wrist that is all the way round is no turn at all: `sp` is brought to within half of one of `T`. */
const unwind = (sp, T) => { for (const k of ['rb', 'rr']) sp[k] += TAU * Math.round((T[k] - sp[k]) / TAU); };
const nearTo = (a, b) => (a ? { ...b, rb: b.rb + TAU * Math.round((a.rb - b.rb) / TAU), rr: b.rr + TAU * Math.round((a.rr - b.rr) / TAU) } : b);

export function poseGrimthresh(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, root } = m.model;
  const B = (m.reaper ||= fresh());
  const st = m.state || 'idle';
  const reeling = st === 'stagger';
  const calm = /^(idle|wander)$/.test(st) && !m.special;
  const rage = raging(m);
  const hit = reeling ? null : blowOf(m);
  // One first seen in the middle of a blow has not gathered himself for it: he comes into it by degrees.
  const fresher = hit && (B.s == null || hit.s < B.s - 0.2);
  if (fresher) Object.assign(B, { full: hit.s < -0.4, seen: 0, threw: false, last: hit.s < 0.08 ? min(hit.s, 0) - 1e-3 : hit.s });
  const last = hit ? (fresher ? B.last : B.s) : null;
  const passed = (when) => last != null && last < when && hit.s >= when;
  let whole = 0;
  if (hit) {
    B.seen += dt;
    whole = hit.whole * (B.full ? 1 : ramp(0, 0.4, B.seen));
  }
  B.s = hit ? hit.s : null;
  const name = hit?.name;
  const n = rage ? 4 : 3;
  const sp = m.fighting?.sp;
  const track = (stand) => {
    const rows = hit && ((rage && FURY[name]) || ACTS[name]);
    if (!rows || hit.s >= rows.at(-1)[0]) {
      if (sp) unwind(sp, stand);
      return null;
    }
    const [a, b, k] = keysAt(rows, hit.s, hit.wind, wrote(name));
    const A = a || stand;
    const Z = nearTo(A, b || stand);
    const T = {};
    for (const q in stand) T[q] = lerp(A[q], Z[q], k);
    if (whole < 1) { const from = nearTo(T, stand); for (const q in T) T[q] = lerp(from[q], T[q], whole); }
    if (sp) unwind(sp, T);
    return T;
  };
  if (reeling && sp) unwind(sp, GRIM_KIND.stagger);
  // What he drives into the ground goes into it.
  const w = hit ? hit.wind / wrote(name) : 1;
  m.model.fighter.weapon.sunk = name === 'slam' ? 0.7 * ramp(-0.05, 0.01, hit.s) * (1 - ramp(0.6, 0.95, hit.s)) : name === 'sheaves' ? 0.75 * ramp(-0.05, 0.01, hit.s) * (1 - ramp(0.75, 1.05, hit.s)) : 0;
  const C = poseMan(m, dt, { t, hk, look, s: hit ? hit.s : null, wind: hit?.wind, blow: name, track });
  const { pace, a } = C;
  const spun = hit ? whirlOf(hit, rage) * whole : 0;
  m.spun = spun % TAU;
  const does = m.fighting.one;
  const own = (h) => (calm && does === h ? m.fighting.habit : 0);
  const [fb, lr] = drift(m, C, t);
  B.quiet = hit || hk > 0.35 || m.dead ? 0 : B.quiet + dt;

  /* His head is a gourd on a rope: it comes after the rest of him, and too far. */
  const r = p.head.rotation;
  const loose = hit ? 0.35 : 1;
  r.x = lerp(r.x, spring(B.neck[0], r.x + 0.06 * pace * sin(2 * a), 95, 9, dt), loose);
  r.z = lerp(r.z, spring(B.neck[1], r.z + 0.16 * sin(a) * pace + hk * 0.3 * sin(t * 27), 80, 7, dt), loose);
  p.hat.rotation.set(PUSHED - 0.05 * pace * sin(2 * a + 1.1) - 0.1 * hk, 0, 0.05 * sin(a) * pace + 0.02 * sin(t * 1.3));

  /* What is on his shoulders goes some of the way with his arms; his skirts gather when he goes down. */
  const jolt = pace * max(0, sin(a * 2)) ** 3 * 0.06;
  p.pads.forEach((pad, i) => { pad.quaternion.identity().slerp((i ? p.armR : p.armL).quaternion, 0.3); pad.rotateZ((i ? -1 : 1) * jolt); });
  p.skirts.scale.y = 1 - clamp((m.fighting.sp.crouch - 0.08) * 1.3 + p.hip.rotation.x * 0.3, 0, 0.4);
  swing(m, 'lantern', p.lantern, dt, { x: clamp(-p.hip.rotation.x + fb * 0.9, -0.9, 0.6), z: lr * 1.3 - 0.06, stiff: 26, damp: 2.6 });

  /* His open hand: a claw, shut round what it takes hold of. */
  const held = name === 'bale' && hit.s > BALE.grips * w && hit.s < BALE.lets * w;
  const shut = m.fighting.sp.two > 0.4 ? 1.6 : held ? 0.9 : name === 'bale' && hit.s < 0 ? 0.1 : name === 'crows' ? 0.05 : name === 'pyre' ? (hit.s < 0 ? 1.1 : 0.05) : 0.42 + 0.1 * sin(t * 1.1) + 0.5 * own(HABITS.tends) * (0.5 + 0.5 * sin(t * 3.1));
  B.grip += (shut - B.grip) * soon(dt, 14);
  p.fingers.rotation.x = -B.grip;

  /* The bale: off his back, over his head, and away. Another is tied on when he has done with that one. */
  if (name === 'bale' && B.full && !B.threw && passed(BALE.lets * w)) {
    B.threw = true;
    throwBale(m, worldAt(p.handL, [0, -8, 1.4]), max(0.12, -hit.s));
  }
  const gone = name === 'bale' && hit.s >= BALE.lets * w && hit.s < 0.8;
  B.bale = gone ? 0 : min(1, B.bale + dt * 1.6);
  p.bale.visible = B.bale > 0.02;
  p.bale.scale.setScalar(max(0.02, smooth(B.bale)));
  const lifts = held ? ramp(BALE.grips * w, BALE.off * w, hit.s) * whole : 0;
  p.bale.position.set(...GRIM_AT.bale).multiplyScalar(U);
  p.bale.rotation.set(0, 0, 0.05 * lr);
  if (lifts > 0) {
    p.bale.position.lerp(p.body.worldToLocal(worldAt(p.handL, [0, -8, 1.4])), lifts);
    p.bale.rotation.set(-1.2 * lifts, 0.3 * lifts, 0.5 * lifts);
  }

  /* The fire in him: it burns up as he gathers a blow, when he is hurt, and for good once he is half gone. */
  B.rage += ((rage ? 1 : 0) - B.rage) * soon(dt, 2);
  const gathers = hit ? (hit.s < 0 ? ramp(-hit.wind, -hit.wind * 0.2, hit.s) : 1 - ramp(0.05, 0.7, hit.s)) : 0;
  const roars = name === 'pyre' ? (hit.s < 0 ? 0.7 * ramp(-hit.wind * 0.7, 0, hit.s) : 1.5 * (1 - ramp(0.1, 0.9, hit.s))) : name === 'bale' && hit.s > 0 ? 0.6 * (1 - ramp(0.4, 1, hit.s)) : 0;
  B.hot += ((calm ? 0 : 0.25) + 0.4 * gathers + 0.5 * hk + 0.45 * own(HABITS.tends) + roars - B.hot) * soon(dt, 12);
  const up = 1 + 0.22 * B.rage + 0.3 * B.hot;
  p.fires.forEach((f, i) => {
    const lick = 0.13 * sin(t * (10.3 + i * 2.9) + i * 2) + 0.08 * sin(t * (17.1 - i * 3.3) + i);
    f.scale.set((0.86 + 0.2 * B.hot) * (1 - lick * 0.4), up * (0.9 + lick), (0.86 + 0.2 * B.hot) * (1 + lick * 0.3));
    f.rotation.set(clamp(-fb * 0.5 - p.body.rotation.x * 0.7, -0.45, 0.3), (i ? -1 : 1) * t * 0.9, clamp(lr * 0.8, -0.3, 0.3), 'XZY');
  });
  m.model.fire.color.setScalar(0.84 + 0.22 * B.hot + 0.12 * B.rage + (0.05 + 0.05 * B.hot) * sin(t * 7.3) * sin(t * 3.1 + 1));
  p.heat.visible = B.rage > 0.3;

  /* The chain at his wrist, and what is on the end of it. */
  const threshes = name === 'flail' && hit.s < lashAt(n - 1, n) + 0.14 && whole > 0.5;
  const to = threshes ? thrownTo(m, hit, n) : null;
  hangFlail(m, dt, B, to, to ? 0.5 + 0.5 * ramp(-hit.wind, -hit.wind * 0.5, hit.s) : 0);

  crowsDo(m, dt, t, B, { hit, quiet: B.quiet, hand: own(HABITS.calls), spun: m.spun });

  /* What each of them does to the ground, as it does it. */
  const turns = rage ? 2 : 1;
  if (name === 'reap') for (let k = 0; k < turns; k++) if (passed(k ? 0.34 : 0)) reapArc(m, k, turns);
  if (name === 'slam' && passed(0)) slamCrack(m);
  if (name === 'flail') for (let k = 0; k < n; k++) if (passed(lashAt(k, n))) lash(m, k, lashSpot(k));
  if (name === 'crows' && passed(-hit.wind * 0.55)) crowsUp(m);
  sheds(m, { hit, rage, hot: B.hot, held, pace, hk, stirs: own(HABITS.tends), blade: () => worldAt(p.hand, GRIM_AT.scythe.tip), end: () => worldAt(p.flail, [0, -GRIM_AT.swipple, 0]), fire: () => worldAt(p.body, [0, 13, 2]), hand: () => worldAt(p.handL, [0, -8, 1.4]) });
  if (name !== 'bale' && !m.bales?.length) clearBaleMark(m);
  if (!hit) m.windAt = null;
  root.updateMatrix();
  return C;
}

export function animate(m, dt, { t, hk, lookSm }) {
  tickBales(m, dt);
  poseGrimthresh(m, dt, { t: t || 0, hk: hk || 0, look: lookSm || 0 });
  return { rootY: 0, level: true, spin: m.spun || 0 };
}

/* ------------------------------------------------------------ struck down ------------------------------------------------------------ */

/** When he bursts; and how slowly things that big fall. */
const BURSTS = 1.05;
const SLOW = 0.68;
const piecesOf = (m, side) => {
  const p = m.model.parts;
  const thrown = 0.74;
  return (put, r) => {
    const piece = (o, at, [x, y, z], ...rest) => put(o, at, [x * thrown, y, z * thrown], ...rest);
    return [
      piece(p.hat, 0, [2.2 * side + r(), 5, 1.6 + r()], [2.4 + r(), r() * 2, 1.6 * side], 'top', { bounce: 0.05, big: true }),
      piece(p.flail, 0.02, [-3 + r(), 2, 1.4], [1.2, 0.6, -1.4], 'long', { bounce: 0.12 }), ...p.chain.map((o, i) => piece(o, 0.02, [-2.3 + 0.4 * i, 1.8 - 0.2 * i, 1.4 - 0.5 * i], [1, i * 0.6, 1 - i * 0.4], 'long', { bounce: 0.1 })),
      piece(p.bale, 0.04, [1 * side, 2.8, -3.4], [-1.4, 0.4, 0.5 * side], 'flat', { bounce: 0.16 }), piece(p.lantern, 0.06, [-1.9, 2, 2.4], [2, 0, 2], 'roll', { r: 0.2, bounce: 0.3 }),
      piece(p.pads[0], 0.05, [-3.6, 3.2, 0.4 + r()], [0.6, 0, 1.6], 'flat', { bounce: 0.05, big: true }), piece(p.pads[1], 0.03, [3.4, 3.4, -0.4 + r()], [0.6, 0, -1.6], 'flat', { bounce: 0.05, big: true }),
      piece(p.head, 0.1, [1.1 * side, 3.2, 3 + r() * 0.5], [2.6, 0, -1.2 * side], 'roll', { r: 0.52, bounce: 0.34 }),
      piece(p.hand, 0.08, [3 + r() * 0.5, 1, 1.4], [0, 0.5, -0.4], 'side', { bounce: 0.14, big: true }),
      piece(p.elbowR, 0.1, [2.8, 1.8, 1.6 + r()], [1, 0.6, 1.2], 'long', { bounce: 0.08 }), piece(p.elbowL, 0.08, [-2.8, 1.8, 1.3 + r()], [1, -0.6, -1.2], 'long', { bounce: 0.08 }),
      piece(p.armR, 0.12, [2.6, 1.4, -1.2 + r()], [-0.6, 0.8, 1], 'long', { bounce: 0.05 }), piece(p.armL, 0.11, [-2.6, 1.4, -1 + r()], [0.5, -0.8, -1], 'long', { bounce: 0.05 }),
      piece(p.skirts, 0.16, [-0.2 * side, 0.4, -1.4], [-1.1, 0, 0.3 * side], 'flat', { big: true, bounce: 0.03 }),
      piece(p.kneeR, 0.2, [1.4, 0.4, 1.4], [-0.7, 0.5, 0.3], 'long', { bounce: 0.05 }), piece(p.kneeL, 0.18, [-1.5, 0.4, 1.1], [0.7, -0.5, -0.3], 'long', { bounce: 0.05 }),
      piece(p.legR, 0.24, [1.3, 0, 0.3], [-0.9, 0.3, 0.3], 'long', { bounce: 0.05 }), piece(p.legL, 0.22, [-1.3, 0, -0.3], [0.9, -0.3, -0.3], 'long', { bounce: 0.05 }),
      piece(p.body, 0.2, [0.2 * side, 0.6, 0.9], [0.9, 0, -0.3 * side], 'flat', { big: true, bounce: 0.06 }), piece(p.hip, 0.24, [0, 0, 0], [0.6, 0, 0.2 * side], 'flat', { bounce: 0.05 }),
    ];
  };
};

/**
 * The fire goes up in him and his knees go; he comes down on them, holding himself up by the scythe. Then the withies let go, all
 * of them, and there is nothing in the coat: a hat, a gourd that rolls, and a heap of threshed straw with a few coals in it.
 */
export function dead(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  const { parts: p, root, fire, fighter: F } = m.model;
  const B = (m.reaper ||= fresh());
  o.rotation.set(0, m.yaw, 0);
  o.position.set(m.x, m.y, m.z);
  gone(m);
  m.spun = 0;
  F.weapon.sunk = 0;
  if (u < BURSTS) {
    fallFighter(m, dt, u, side, { knees: 0.85, down: 1e6, pose: { hx: 0.5, armR: [-0.85, 0, 0.42], er: -0.6, armL: [-0.5, 0, -0.35], el: -1.2 } });
    if (p.hand.parent !== o) {
      // It stands on its foot beside him, and slides up through his fist.
      placeOf(p.hand.parent, m.model.root, _m);
      p.hand.quaternion.slerp(_q.setFromRotationMatrix(_m.extractRotation(_m.clone())).invert().multiply(_r.setFromEuler(_e.set(0.05, 1.2, -0.06))), soon(dt, 9));
      offFloor(m, { ...F.weapon, slide: 30 * U });
      // His hand goes up the shaft as he sinks: the foot of it stays on the ground.
      const foot = root.worldToLocal(worldAt(p.hand, [0, GRIM_AT.scythe.foot, 0])).y;
      p.hand.position.addScaledVector(_v.set(0, 1, 0).applyQuaternion(p.hand.quaternion), -max(0, foot) * ramp(0.05, 0.6, u));
    }
    p.head.rotation.z += 0.03 * sin(u * 40) * ramp(0.4, 1, u);
    p.skirts.scale.y += (0.62 - p.skirts.scale.y) * soon(dt, 4);
  }
  const after = max(0, u - BURSTS) * SLOW;
  if (u >= BURSTS) {
    // (What falls is taken to be as big one way as another: how his skirts were gathered goes onto the cloth itself.)
    const gathered = p.skirts.scale.y;
    if (gathered !== 1) {
      for (const c of p.skirts.children) c.scale.y *= gathered;
      p.skirts.scale.y = 1;
    }
    comeApart(m, dt, after, piecesOf(m, side), (piece, hard) => {
      if (hard > 1.2) lands(m, piece.o.position.x * bs, piece.o.position.z * bs, hard);
    });
    // The coat goes flat over what has run out of it.
    settleFlat(p.body, 0.6, ramp(0.8, 1.2, after));
    settleFlat(p.skirts, 0.4, ramp(0.75, 1.15, after), 0.1);
  } else hangFlail(m, dt, B);

  // It burns up, higher than it ever did, and is out.
  const flare = u < BURSTS ? 0.3 + 0.9 * ramp(0.2, BURSTS, u) : 1.2 * (1 - ramp(BURSTS, BURSTS + 0.55, u));
  p.fires.forEach((f, i) => {
    f.visible = u < BURSTS + 0.5;
    f.scale.set(1 + 0.35 * flare, max(0.02, (1 + 0.6 * flare) * (0.92 + 0.12 * sin(u * 31 + i * 2)) * (1 - ramp(BURSTS, BURSTS + 0.5, u))), 1 + 0.35 * flare);
  });
  fire.color.setScalar(max(0.05, u < BURSTS ? 0.9 + 0.35 * flare : (1.2 - 1.12 * ramp(BURSTS + 0.3, BURSTS + 2.2, u)) * (1 - 0.14 * abs(sin(u * 19)))));
  const heap = ramp(BURSTS + 0.25, BURSTS + 1.25, u);
  p.heap.visible = heap > 0.01;
  p.heap.scale.set(0.3 + 0.7 * heap, max(0.02, heap * (1 - 0.12 * ramp(BURSTS + 1.25, BURSTS + 1.7, u))), 0.3 + 0.7 * heap);

  // They go up out of him, every way at once, and do not come back.
  p.crows.forEach((c, i) => {
    const S = ((B.crows ||= [])[i] ||= {});
    const v = max(0, u - (c.home ? 0.1 : 0) - i * 0.05);
    if (!S.left) { S.left = c.g.position.clone(); S.way = c.phase + side; }
    const far = 1.4 * v + 2.4 * v * v;
    c.g.position.set(S.left.x + sin(S.way) * far, S.left.y + 1.2 * v + 1.1 * v * v, S.left.z + cos(S.way) * far);
    c.g.rotation.set(-0.35, S.way, 0.15 * sin(u * 5 + i), 'YXZ');
    fold(c, v > 0 ? 0 : 1, sin(u * 30 + i * 2));
    c.g.visible = v < 1.9;
    if (!c.g.visible) c.g.position.set(0, 1, 0);
    c.g.scale.setScalar(max(0.01, 0.85 * (1 - ramp(1.2, 1.9, v))));
  });

  falls(m, u, B, BURSTS, side);
  const k = dissolve(2.9, 0.9, FX.death, 8);
  o.scale.setScalar(bs * (1 - min(1, k * k)));
}
function gone(m) {
  clearBaleMark(m);
  for (const b of m.bales || []) b.mesh?.parent?.remove(b.mesh);
  m.bales = null;
}
