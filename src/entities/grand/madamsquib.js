import { Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon } from '../beastMoves.js';
import { clock } from '../elfRig.js';
import { cornersOf, hangCloth, poseFighter } from '../fighterMoves.js';
import { handTo, placed } from '../handTo.js';
import { buildMan, poseMan, stance } from '../man.js';
import { mix } from '../tornBlock.js';
import { UPRIGHT, bothHands, pointed } from './bothHands.js';
import { along } from './fighterBody.js';
import { letFall } from './letFall.js';
import { GOGGLES, HAT, LANCE, MADAM_BONES as B, MADAM_U, madamForm } from './madamForm.js';
import { HEAD } from './squibPaint.js';

/**
 * How Madam Squib goes about it (her body is src/entities/grand/madamForm.js; what her attacks do to the hall is src/entities/grand/bosses/madamsquib.js).
 *
 * She fires from the hip, and it takes her back a step. She spins the lance before her by the middle till it throws sparks from both ends of it, and
 * goes round with it. She walks it across in front of her, a star at a time. She stands it on its end and sends up seven, and then she looks at the
 * floor and holds on to her hat. And she pulls her goggles down, sits side-saddle on it, crosses her boots, and goes.
 *
 * Left alone she leans on the lance and blows across the mouth of it; puts out one of the rockets in her hat, between finger and thumb, without looking; and raps
 * the engine with her knuckles, and it coughs, and she beats out her coat. At the end she sits down. The three in her hat go up one after the other,
 * and she watches them, and pulls the hat down over her eyes.
 *
 * (Where the lance is stands in what are her right arm's channels: src/entities/grand/bothHands.js. y is up from where her hands go to it.)
 */
const { max, min, PI, sin } = Math;
const U = MADAM_U;
const TAU = PI * 2;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));

/* ------------------------------------------------------------ how she stands ------------------------------------------------------------ */

/** The lance on its bell beside her, and her other hand on her hip. */
const CALM = stance({ lean: -0.02, twist: 0.1, turn: 0.06, roll: 0.03, crouch: 0.006, rx: 1.12, ry: 2.26, rz: 0.42, rb: UPRIGHT, ra: 0, rr: 0, lx: 0.42, ly: -0.5, lz: 0.72, le: -1.75, x0: -0.03, z0: 0.06, x1: 0.05, z1: -0.04, hx: -0.02, hy: -0.06 });
/** Under her arm, and the mouth of it before her. */
const UP = stance({ lean: 0.1, twist: 0.46, turn: 0.3, crouch: 0.08, rx: 0.62, ry: 2.62, rz: 0.72, rb: -0.1, ra: -0.05, lx: -0.8, ly: 0.3, lz: 0.1, le: -0.7, x0: -0.06, z0: 0.26, x1: 0.08, z1: -0.22, hx: 0, hz: 0.04 }, CALM);
const STRUCK = stance({ lean: -0.2, twist: 0.5, turn: 0.2, roll: 0.06, crouch: 0.09, fwd: -0.05, rx: 0.9, ry: 2.9, rz: 0.5, rb: -0.8, ra: 0.5, lx: -1, ly: 0.2, lz: 0.9, le: -0.7, z0: 0.16, z1: -0.34, hx: -0.24, hy: 0.2, hz: 0.14, jaw: 0.3 }, UP);

/** Down on it, and one eye shut; and where that leaves her. */
const AIMS = stance({ lean: 0.26, twist: 0.6, turn: 0.36, crouch: 0.2, fwd: 0.02, rx: 0.7, ry: 2.42, rz: 0.9, rb: -0.02, ra: -0.02, z0: 0.44, z1: -0.34, hx: 0.04, hz: 0.2 }, UP);
const KICKS = stance({ lean: -0.3, twist: 0.86, turn: 0.46, crouch: 0.14, fwd: -0.16, rx: 0.86, ry: 2.86, rz: -0.1, rb: -0.3, ra: 0.06, z0: 0.36, z1: -0.56, hx: -0.14, hz: -0.1, jaw: 0.4 }, UP);
/** It lies back on her right; and then it is a wheel, before her. */
const WINDS = stance({ lean: 0.1, twist: 0.7, turn: 0.3, crouch: 0.16, rx: 0.7, ry: 2.9, rz: 0.9, rb: -0.3, ra: 0.8, lx: -0.5, lz: 0.9, le: -0.4, z0: 0.3, z1: -0.26, hx: 0.05, hy: -0.3 }, UP);
const WHEELS = stance({ lean: -0.1, twist: -0.1, turn: 0, crouch: 0.07, rx: 0.12, ry: 3.3, rz: 1.45, rb: -0.1, ra: 0, lx: -0.5, ly: 0, lz: 1.5, le: -0.1, x0: -0.1, z0: 0.14, x1: 0.12, z1: -0.12, hx: -0.1, jaw: 0.3 }, UP);
/** Across, from her left to her right. */
const LEFT = stance({ lean: 0.06, twist: 0.16, turn: 0.06, crouch: 0.13, rx: 0.5, ry: 2.8, rz: 0.85, rb: -0.16, ra: -0.56, x0: -0.12, z0: 0.2, x1: 0.14, z1: -0.16, hx: 0, hy: -0.2 }, UP);
const RIGHT = stance({ lean: -0.04, twist: 0.9, turn: 0.5, ra: 0.56, rx: 0.66, rz: 0.7, hy: 0.2, jaw: 0.3 }, LEFT);
/** On its end before her; and she holds on to her hat. */
const STANDS = stance({ lean: 0.1, twist: 0, turn: 0, crouch: 0.1, rx: 0.3, ry: 2.3, rz: 1.5, rb: UPRIGHT, ra: 0, x0: -0.1, z0: 0.14, x1: 0.1, z1: -0.1, hx: -0.5 }, UP);
const DUCKS = stance({ lean: 0.24, twist: -0.1, crouch: 0.26, rx: 0.5, rz: 1.4, hx: 0.52, hz: 0.06, lx: -2.2, lz: 0.6, le: -1.5, x0: -0.14, x1: 0.14 }, STANDS);
/** Her goggles; and up; and there she sits. */
const PULLS = stance({ lean: 0, twist: 0.3, turn: 0.14, crouch: 0.03, rx: 0.9, ry: 2.5, rz: 0.6, rb: -0.3, ra: 0.2, lx: -1.6, le: -1.9, lz: 0.3, hx: 0.14, jaw: 0.3 }, UP);
const SITS = stance({ lean: 0.02, twist: 0.6, turn: 0, crouch: 0, fwd: 0, rx: 0.1, ry: 1.85, rz: 0.9, rb: -0.03, ra: 0, lx: -2.2, lz: 0.7, le: -1.4, hx: -0.05, hy: 0.75, hz: 0, jaw: 0.14, x0: 0, z0: 0, x1: 0, z1: 0 }, UP);
const GOES = stance({ lean: 0.18, twist: 0.7, rb: 0, hy: 0.8, hx: -0.1, jaw: 0.5 }, SITS);
const LANDS = stance({ lean: 0.2, twist: 0.6, turn: 0.4, crouch: 0.3, fwd: -0.1, rx: 0.8, ry: 2.4, rz: 0.5, rb: -0.3, ra: 0.3, lx: -0.9, lz: 1.2, le: -0.3, z0: 0.46, z1: -0.36, hx: 0.1 }, UP);

/**
 * And what is not hers alone. `right` and `left`: how far along the lance her hands are; `two`: her left one has hold of it. `wheel`: how much of a wheel it is, and `a`, how
 * far that has gone; `spin`: how far round she has; `sit`: she is on it, `up` that much off the floor (units); `gog`: her goggles are down; `hat`: her hand is on
 * that; `jet`: what comes out of the engine; `load`: there is one in the mouth of it; `lit`: how bright it all is.
 */
const REST = { right: 6, left: 9, two: 0, wheel: 0, a: 0, spin: 0, sit: 0, up: 0, gog: 0, hat: 0, pulls: 0, jet: 0, load: 1, lit: 0 };
const READY = { ...REST, right: -6.4, left: 7.4, two: 1 };
const HELD = { right: -6.4, left: 7.4, two: 1 };
/** The seven, and the stars, by the seconds from the blow at which each of them goes. */
export const SENDS = [-0.96, -0.87, -0.78, -0.69, -0.6, -0.51, -0.42];
export const STARS = [-0.02, 0.07, 0.16, 0.25, 0.34, 0.43];
export const MOVES = {
  rocketlance: {
    wind: 1.1,
    rows: [[-1.1, null], [-0.55, AIMS], [-0.06, AIMS], [0.04, KICKS, 'out'], [0.24, KICKS], [0.5, AIMS], [1.05, null]],
    more: [[-1.1, null], [-0.5, { ...HELD, jet: 0.15 }], [-0.08, { ...HELD, jet: 0.5, lit: 1 }, 'in'], [0, { ...HELD, jet: 1, load: 0, lit: 1 }], [0.3, { ...HELD, jet: 0.1, load: 0 }], [0.96, { ...HELD, load: 0 }], [1.05, null]],
  },
  catherinewheel: {
    wind: 1.2,
    rows: [[-1.2, null], [-0.8, WINDS], [-0.56, WHEELS], [0.62, WHEELS], [0.9, WINDS], [1.3, null]],
    more: [[-1.2, null], [-0.8, { right: 0, left: 0 }], [-0.56, { right: 0, left: 0, wheel: 1, a: -1.2, jet: 0.5, lit: 0.6 }], [-0.1, { right: 0, left: 0, wheel: 1, a: -8, jet: 0.8, lit: 1 }, 'in'], [0, { right: 0, left: 0, wheel: 1, a: -10.4, spin: -0.3, jet: 1, lit: 1 }, 'lin'], [0.6, { right: 0, left: 0, wheel: 1, a: -25.4, spin: -TAU, jet: 1, lit: 1 }, 'lin'], [0.9, { right: 0, left: 0, a: -25.4, spin: -TAU, jet: 0.2 }, 'out'], [1.3, { ...READY, spin: -TAU, a: -25.4 }]],
  },
  romancandle: {
    wind: 1.2,
    rows: [[-1.2, null], [-0.6, LEFT], [-0.06, LEFT], [0.46, RIGHT, 'lin'], [0.66, RIGHT], [1.15, null]],
    more: [[-1.2, null], [-0.6, { ...HELD, jet: 0.1, lit: 0.4 }], [-0.06, { ...HELD, jet: 0.3, lit: 1 }], [0.46, { ...HELD, jet: 0.5, lit: 1 }], [1.15, null]],
  },
  skyrockets: {
    wind: 1.5,
    rows: [[-1.5, null], [-1.1, STANDS], [-0.38, STANDS], [-0.22, DUCKS], [0.3, DUCKS], [0.56, STANDS], [1.15, null]],
    more: [[-1.5, null], [-1.1, { right: 3, left: 8, two: 1, lit: 0.6 }], [-0.4, { right: 3, left: 8, two: 1, lit: 1 }], [-0.22, { right: 3, left: 8, hat: 1 }], [0.34, { right: 3, left: 8, hat: 1 }], [0.56, { right: 3, left: 8 }], [1.15, null]],
  },
  rocketride: {
    wind: 1.3,
    rows: [[-1.3, null], [-1.02, PULLS], [-0.86, PULLS], [-0.56, SITS], [-0.1, SITS], [0.02, GOES, 'in'], [0.5, GOES], [0.66, LANDS, 'out'], [0.84, LANDS], [1.3, null]],
    more: [[-1.3, null], [-1.06, { right: 2, left: 4, pulls: 1 }], [-0.9, { right: 2, left: 4, pulls: 1, gog: 1 }], [-0.72, { right: 4, left: 4, gog: 1, sit: 0.3, up: 5 }], [-0.56, { right: 5, left: 4, gog: 1, sit: 1, hat: 0.7, jet: 0.2 }, 'in'], [-0.1, { right: 5, left: 4, gog: 1, sit: 1, hat: 1, up: 1.5, jet: 0.6, lit: 1 }], [0.02, { right: 5, left: 4, gog: 1, sit: 1, hat: 1, up: 3, jet: 1.5, lit: 1 }, 'in'], [0.48, { right: 5, left: 4, gog: 1, sit: 1, hat: 1, up: 3, jet: 1.3, lit: 1 }], [0.58, { right: 0, left: 4, gog: 1, sit: 0.5, up: 5, jet: 0.3 }], [0.68, { right: -2, left: 4, gog: 1, jet: 0.1 }, 'in'], [0.84, { right: -3, left: 4, gog: 1, pulls: 1 }], [1.02, { right: -5, left: 4, pulls: 1 }], [1.3, null]],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];

/* ------------------------------------------------------------ left to herself, by how far into it she is, 0 to 1 ------------------------------------------------------------ */

const leans = within(0.08, 0.24, 0.78, 0.94);
const blows = within(0.36, 0.46, 0.6, 0.68);
const LEANS = stance({ lean: 0.14, twist: -0.24, turn: -0.1, roll: 0.06, crouch: 0.03, rx: 0.5, ry: 2.3, rz: 1.3, rb: UPRIGHT + 0.24, ra: 0.3, lx: -0.2, lz: 0.4, le: -0.5, x0: 0.1, z0: 0.1, x1: 0.02, z1: -0.06, hx: 0.16, hz: 0.1 }, CALM);
/** One of them has started. */
const reaches = within(0.2, 0.32, 0.56, 0.7);
export const FIZZ = [0.14, 0.42];
const raps = within(0.1, 0.22, 0.44, 0.5);
const pats = within(0.54, 0.6, 0.82, 0.92);
export const COUGH = 0.48;
const RAPS = stance({ lean: 0.42, twist: -0.3, turn: -0.1, crouch: 0.12, rx: 0.9, ry: 2.26, rz: 0.9, rb: UPRIGHT, ra: 0, lx: -0.5, lz: 0.1, le: -0.5, z0: 0.16, z1: -0.1, hx: 0.3, hy: 0.3 }, CALM);
const PATS = stance({ lean: 0.1, twist: -0.66, turn: -0.3, crouch: 0.06, lx: 0.7, ly: 0, lz: 0.4, le: -0.3, hx: 0.3, hy: -0.7, x0: -0.06, x1: 0.08, jaw: 0.3 }, CALM);
const mixed = (to, k) => Object.fromEntries(Object.keys(to).map((c) => [c, lerp(CALM[c], to[c], k)]));

export const MADAM_KIND = {
  calm: CALM, up: UP, run: { lean: 0.3, crouch: 0.05, rb: -0.16 },
  habits: [
    ({ into: u }) => { const k = leans(u); const o = mixed(LEANS, k); const b = blows(u); return { ...o, hx: o.hx - 0.14 * b, lean: o.lean + 0.06 * b, jaw: 0.4 * b }; },
    ({ into: u }) => { const k = reaches(u); return { hx: 0.02 * k, hz: 0.07 * k, hy: lerp(CALM.hy, -0.3, k), roll: CALM.roll + 0.04 * k, lx: lerp(CALM.lx, -2.3, k), lz: lerp(CALM.lz, 0.6, k), ly: lerp(CALM.ly, 0.2, k), le: lerp(CALM.le, -1.5, k) }; },
    ({ into: u }) => { const [k, b] = [raps(u), pats(u)]; const o = k > b ? mixed(RAPS, k) : mixed(PATS, b); const c = ramp(COUGH, COUGH + 0.02, u) * (1 - ramp(COUGH + 0.04, COUGH + 0.1, u)); return { ...o, lean: o.lean - 0.3 * c, crouch: o.crouch + 0.03 * c, lx: o.lx - 0.35 * b * max(0, sin(u * 110)) }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, [UP, UP, { hold: overAt(O), back: 0 }]])),
  stagger: STRUCK, beat: { breaths: 1.5, every: 7.4, slouch: 0.03 },
  each: (m, dt, C, s, wind, blow) => hers(m, dt, C, now(m, C, s, wind, blow), s, blow),
  fall: { gone: 0 },
};
const NONE = [0, 0, 0];
function now(m, C, s, wind, blow) {
  const O = MOVES[blow];
  const k = smooth(clamp(m.man?.up || 0, 0, 1));
  const rest = { ...REST, right: lerp(REST.right, READY.right, k), left: READY.left, two: ramp(0.6, 1, k) };
  if (O && s != null) return { ...along(O.more, rest, s, wind, O.wind), own: NONE, u: 0, s };
  const own = MADAM_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
  return { ...rest, own, u: C.into ?? 0 };
}

const [_a, _v, _w] = [0, 1, 2].map(() => new Vector3());
const _q = new Quaternion();
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const units = (o, x, y, z) => o.set(x * U, y * U, z * U);
const { grips, nearer, sways, upHaft } = bothHands(U, B);
const groundOf = (m) => (m.model.walk?.drop || 0) / (m.baseScale || 1);

/* ------------------------------------------------------------ her lance, and herself on it ------------------------------------------------------------ */

function wields(m, N, s, blow) {
  const { parts: p, walk: W, fighter: F } = m.model;
  const { sp } = m.fighting;
  const { pole } = p;
  const t = clock(m);
  const up = m.man?.up || 0;
  units(pole.position, sp.rx * 10, sp.ry * 10, sp.rz * 10).addScaledVector(sways(m, _a), 1 - N.sit);
  if (N.s == null && !N.dead) pole.position.add(units(_a, 3 * sin(up * PI), 2 * sin(up * PI), 0));
  // Each of them that goes takes the lance back a little, and she brings it up again.
  let kick = 0;
  if (blow === 'skyrockets') for (const at of SENDS) kick = max(kick, ramp(at - 0.01, at + 0.01, s) * (1 - ramp(at + 0.01, at + 0.08, s)));
  if (blow === 'romancandle') for (const at of STARS) kick = max(kick, ramp(at - 0.01, at + 0.01, s) * (1 - ramp(at + 0.01, at + 0.08, s)));
  const shakes = 0.012 * (N.jet > 0.2 ? min(1, N.jet) : 0);
  pointed(sp, -0.12 * kick * (blow === 'romancandle' ? 1 : 0) + shakes * sin(t * 61), pole.quaternion);
  if (N.wheel > 0) pole.quaternion.slerp(_q.setFromAxisAngle(Z, N.a), smooth(min(1, N.wheel * 1.5)));
  pole.position.addScaledVector(_v.set(0, 1, 0).applyQuaternion(pole.quaternion), -2 * kick * U * (blow === 'romancandle' ? 1 : 0.3));
  if (N.sit < 0.02) nearer(m, [['R', N.right, 1], ...(N.two > 0.5 ? [['L', N.left, 1]] : [])]);
  const ground = groundOf(m);
  let low = Infinity;
  for (const v of m.model.pole) low = min(low, _a.copy(v).applyQuaternion(pole.quaternion).y);
  pole.position.y = max(pole.position.y + N.up * N.sit * U, ground + 0.01 - low);

  /* Round she goes, and it goes with her. */
  if (N.spin) for (const o of [F.base, pole]) { o.position.applyAxisAngle(Y, N.spin); if (o === F.base) o.rotation.y += N.spin; else o.quaternion.premultiply(_q.setFromAxisAngle(Y, N.spin)); }
  const round = N.spin < -0.35 && N.spin > -TAU + 0.05 ? 1 : 0;

  /* On it, side-saddle: her legs over the one side, and one boot over the other. */
  const sit = smooth(clamp(N.sit, 0, 1));
  if (sit > 0) {
    const b = F.base;
    upHaft(m, LANCE.seat, _a).addScaledVector(_v.set(0, 0, -1).applyQuaternion(pole.quaternion), 4.6 * U);
    _a.x -= 0.6 * U;
    b.position.lerp(_a, sit);
    b.position.y += N.up * U * (1 - sit);
    b.rotation.x = lerp(b.rotation.x, -0.06, sit);
    b.rotation.y = lerp(b.rotation.y, -PI / 2, sit);
    b.rotation.z = lerp(b.rotation.z, 0.02 * sin(t * 9), sit);
  }
  const off = max(round, sit > 0.02 ? 1 : 0);
  W.soft = off ? 0 : 0.02;
  W.legs.forEach((L, i) => {
    L.held = off;
    L.tilt = sit > 0.02 ? 0 : p.hip.rotation.x;
    const [leg, knee, foot] = [p[i ? 'legR' : 'legL'], p[i ? 'kneeR' : 'kneeL'], p[i ? 'footR' : 'footL']];
    if (round) { const k = max(0, sin(N.spin * 1.5 + i * PI)); leg.rotation.x -= 0.5 * k; knee.rotation.x += 0.85 * k; }
    if (sit > 0) {
      const swing = 0.06 * sin(t * 7 + i * 1.4);
      leg.rotation.x = lerp(leg.rotation.x, (i ? -1.32 : -1.2) + 0.3 * swing, sit);
      leg.rotation.y = lerp(leg.rotation.y, 0, sit);
      leg.rotation.z = lerp(leg.rotation.z, i ? -0.3 : 0.06, sit);
      knee.rotation.x = lerp(knee.rotation.x, (i ? 0.86 : 1.16) + swing, sit);
      foot.rotation.set(lerp(foot.rotation.x, 0.42, sit), lerp(foot.rotation.y, 0, sit), lerp(foot.rotation.z, 0, sit));
    }
  });

  /* Her hands. */
  const wheel = smooth(N.wheel);
  grips(m, 'R', N.right, 1 - (N.away || 0));
  // (It goes round in her hand, and her hand does not.)
  p.handR.quaternion.slerp(_q.identity(), wheel);
  if (wheel > 0) handTo(m, 'R', _w.copy(pole.position), wheel, 0.7, 0);
  grips(m, 'L', N.left, smooth(N.two));
  if (N.hat > 0) handTo(m, 'L', placed(m, p.hat, _w, (HAT.brim[0] + 1.4) * U, HAT.brim[1] * U, HAT.brim[2] * U), smooth(N.hat), 0.9, 0);
  if (N.pulls > 0) handTo(m, 'L', placed(m, p.goggles, _w, -3.4 * U, 0, 1.4 * U), smooth(N.pulls), 0.8, 0);
  // Left alone, it is on her hip.
  const idle = N.s == null && !N.dead ? (1 - ramp(0, 0.5, up)) * (1 - max(N.own[0] * leans(N.u), N.own[1] * reaches(N.u), N.own[2] * max(raps(N.u), pats(N.u)))) : 0;
  if (idle > 0) handTo(m, 'L', placed(m, p.hip, _w, -5.6 * U, 1.4 * U, 0.6 * U), smooth(idle), 1, 0);
  const pinch = N.own[1] * reaches(N.u);
  if (pinch > 0) handTo(m, 'L', placed(m, p.hatA, _w, 0, 5.4 * U, 0), smooth(pinch), 0.9, 0);
  const pat = N.own[2] * pats(N.u);
  if (pat > 0) handTo(m, 'L', placed(m, p.skirts, _w, (-7.4 - 2.4 * max(0, sin(N.u * 110))) * U, -6.5 * U, -3.6 * U), smooth(pat), 0.7, 0);
  const rap = N.own[2] * raps(N.u);
  if (rap > 0) handTo(m, 'L', upHaft(m, -9.2, _w).add(units(_a, -4.6 + 1.4 * max(0, sin(N.u * 130)), 0, 2)), smooth(rap), 0.6, 0);
}

/* ------------------------------------------------------------ what she wears, and what it all gives off ------------------------------------------------------------ */

const bodyOf = (m) => (m.rocketeer ||= { lit: 0.8, gog: 0 });
function wears(m, dt, C, N) {
  const { parts: p } = m.model;
  const t = clock(m);
  const g = smooth(clamp(N.gog, 0, 1));
  // (Over the brim of her hat on the way, and out round it.)
  const [A, D] = [GOGGLES.up, GOGGLES.down];
  units(p.goggles.position, lerp(A[0], D[0], g), lerp(A[1], D[1], g), lerp(A[2], D[2], g) + 6 * sin(PI * g));
  p.goggles.rotation.set(-0.3 * (1 - g), 0, HAT.tilt[2] * (1 - g));
  const over = N.over || 0;
  p.hat.rotation.set(HAT.tilt[0] + 0.5 * over - 0.05 * min(1, N.jet) * N.sit, HAT.tilt[1], HAT.tilt[2] + 0.03 * sin(t * 1.3) * C.pace);
  units(p.hat.position, HAT.at[0], HAT.at[1] - 1.4 * over, HAT.at[2] + 1.7 * over);
}
function burns(m, dt, N, s, blow) {
  const { parts: p, fire } = m.model;
  const t = clock(m);
  const L = bodyOf(m);
  L.lit = lerp(L.lit, 0.72 + 0.34 * N.lit + (m.raging ? 0.16 : 0), soon(dt, 12));
  fire.color.setScalar(L.lit * (1 + 0.1 * sin(t * 23) * sin(t * 9)));
  const cough = N.own[2] > 0.5 ? ramp(COUGH, COUGH + 0.01, N.u) * (1 - ramp(COUGH + 0.03, COUGH + 0.06, N.u)) : 0;
  const jet = N.jet + cough + (N.wheel > 0 ? 0.1 * sin(t * 40) : 0);
  p.jet.visible = jet > 0.03;
  p.jet.scale.set(0.7 + 0.3 * min(1, jet), max(0.05, jet * (1 + 0.16 * sin(t * 47))), 0.7 + 0.3 * min(1, jet));
  // While it is a wheel there is as much of it at the other end.
  p.jetB.visible = N.wheel > 0.5;
  p.jetB.scale.copy(p.jet.scale).multiplyScalar(0.8);
  p.shot.visible = N.load > 0.5 && !(blow === 'skyrockets' && s > SENDS[6]) && !(N.wheel > 0.5);
}

function hers(m, dt, C, N, s, blow) {
  wields(m, N, s, blow);
  wears(m, dt, C, N);
  burns(m, dt, N, s, blow);
}

/* ------------------------------------------------------------ and sits down ------------------------------------------------------------ */

/** She leans on it; sits; the three go up; she watches them; and the hat comes down over her eyes. */
export const DONE = { leans: [0.1, 0.45], sits: [0.5, 1.05], drops: 0.95, goes: [1.35, 1.75, 2.15], over: [2.6, 3], gone: 3.9 };
const PROPPED = stance({ lean: 0.24, twist: -0.1, turn: 0, crouch: 0.14, rx: 0.3, ry: 2.3, rz: 1.4, rb: UPRIGHT, ra: 0, lx: -0.5, lz: 0.2, le: -0.9, z0: 0.16, z1: -0.2, hx: 0.3, jaw: 0.3 }, UP);
const SAT = stance({ lean: 0.12, tip: -0.1, twist: 0, turn: 0, crouch: 0.83, fwd: -0.2, rx: 0.6, ry: 2.3, rz: 1.4, rb: UPRIGHT, ra: 0, lx: -0.15, ly: 0.2, lz: 0.3, le: -0.6, x0: -0.04, z0: 0.66, x1: 0.05, z1: 0.6, hx: 0.05 }, PROPPED);
const WATCHES = stance({ lean: -0.02, hx: -0.55, hz: 0.06, jaw: 0.25 }, SAT);
const SLEEPS = stance({ lean: 0.2, hx: 0.36, hz: 0.12 }, SAT);
export function sitsDown(m, dt, u) {
  const { parts: p, root } = m.model;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  if (m.model.walk) m.model.walk.drop = 0;
  if (m.man) m.man.up = 1;
  let pose = mix(STRUCK, PROPPED, ramp(...DONE.leans, u));
  pose = mix(pose, SAT, smooth(ramp(...DONE.sits, u)));
  pose = mix(pose, WATCHES, smooth(ramp(DONE.goes[0] - 0.05, DONE.goes[0] + 0.25, u)));
  pose = mix(pose, SLEEPS, smooth(ramp(...DONE.over, u)));
  const C = poseFighter(m, dt, pose, { t: clock(m) + u, hk: 0, look: 0, rate: 14, calm: 0, breaths: 0.7 * (1 - ramp(3, 3.5, u)) });
  C.hk = 0;
  C.pace = 0;
  hangCloth(m, dt);
  const pull = smooth(ramp(DONE.over[0] - 0.3, DONE.over[0], u) * (1 - ramp(DONE.over[1] + 0.05, DONE.over[1] + 0.4, u)));
  const N = { ...REST, right: lerp(3, 1, ramp(...DONE.sits, u)), left: 7, two: 1 - ramp(0.5, 0.75, u), hat: pull, over: smooth(ramp(...DONE.over, u)), own: NONE, u: 0, s: 0, dead: true, away: ramp(DONE.drops - 0.15, DONE.drops + 0.1, u), load: 0 };
  const lies = m.letGo?.lance ? [p.pole.position.clone(), p.pole.quaternion.clone()] : null;
  wields(m, N, null, null);
  if (lies) { p.pole.position.copy(lies[0]); p.pole.quaternion.copy(lies[1]); }
  letFall(m, 'lance', p.pole, u, { from: DONE.drops, long: 0.6, to: [0.72, 0.17, 0.36], turn: [PI / 2, 0.42, 0], over: 0.02, rock: 0.12 });
  wears(m, dt, C, N);
  burns(m, dt, N, null, null);
  m.model.fire.color.multiplyScalar(1 - 0.96 * ramp(0.5, 1.6, u));
  ['hatA', 'hatB', 'hatC'].forEach((k, i) => { p[k].visible = u < DONE.goes[i]; });
}

/* ------------------------------------------------------------ put together ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: B, burns: true, fists: true, kind: MADAM_KIND, jaw: HEAD.jaw, skirts: 'skirts', skirtTop: -1,
  hem: { stiff: 52, damp: 6, wide: 0.1, long: { shin: 2.6 * U, room: 0.05 } }, gait: { stride: 1.02, lift: 0.12, wide: 0.01 },
  extra(p, hang) {
    p.earR = hang(p.head, HEAD.ear, 'earR');
    p.earL = hang(p.head, [-HEAD.ear[0], HEAD.ear[1], HEAD.ear[2]], 'earL');
    p.hat = hang(p.head, HAT.at, 'hat');
    HAT.sticks.forEach(([x, y, z, rx, rz], i) => { p[`hat${'ABC'[i]}`] = hang(p.hat, [x, y, z], `hat${'ABC'[i]}`); p[`hat${'ABC'[i]}`].rotation.set(rx, 0, rz); });
    p.goggles = hang(p.head, GOGGLES.up, 'goggles');
    p.pole = hang(p.hip.parent, [CALM.rx * 10, CALM.ry * 10, CALM.rz * 10], 'lance');
    p.shot = hang(p.pole, [0, LANCE.mouth - 1.4, 0], 'shot');
    p.jet = hang(p.pole, [0, LANCE.bell + 1.6, 0], 'jet');
    p.jetB = hang(p.pole, [0, LANCE.mouth - 1, 0], 'jet');
    p.jetB.rotation.x = PI;
    p.jet.visible = p.jetB.visible = false;
  },
};
export function buildMadamsquib() {
  const model = buildMan(madamForm(), LOOK);
  const { parts: p, root } = model;
  model.fire.toneMapped = false;
  model.walk.busy = /wind|rocketlance|catherinewheel|romancandle|skyrockets|recover|stagger/;
  p.strikers = [{ node: p.pole, kind: 'blade' }];
  p.bust = p.head;
  const seen = [p.shot, p.jet, p.jetB].map((o) => { o.removeFromParent(); return o; });
  model.pole = cornersOf(p.pole);
  p.pole.add(...seen);
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0 };
  for (let i = 0; i < 40; i++) poseMan(still, 0.05, { t: 0 });
  return model;
}
