import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, spring } from '../beastMoves.js';
import { clock, leap } from '../elfRig.js';
import { cornersOf, dropHeld, fallFighter, hangCloth, placeOf, poseFighter } from '../fighterMoves.js';
import { buildMan, drift, poseMan, stance } from '../man.js';
import { plumb } from '../plumb.js';
import { armTo, closeOn } from './bladeArms.js';
import { UPRIGHT, bothHands, pointed } from './bothHands.js';
import { along } from './fighterBody.js';
import { HARRAT_BONES, HARRAT_U, JAW, MAUL, TOOLS, harratForm } from './harratForm.js';

/**
 * How Harrat, the Wellbreaker, goes about it (his body is src/entities/grand/harratForm.js; what he does to the hall is
 * src/entities/grand/bosses/wellbreaker.js).
 *
 * The stone stands on the floor and he leans on the beam of it. When somebody has come he has it up across him, in both hands. He puts all of himself into
 * everything, and it takes him as long to stop.
 *
 * Left alone he wipes the sweat off his head; holds the stone up and looks at you through the hole; and knocks on the floor with it, and listens for water. Struck
 * down, the stone comes off the beam, and he goes to his knees to watch it roll away.
 *
 * (Where his right fist is on the maul, and which way that points, stand in his right arm's channels: src/entities/grand/bothHands.js.)
 */
const { cos, max, min, PI, sin } = Math;
const TAU = PI * 2;
const U = HARRAT_U;
const B0 = HARRAT_BONES;
const LIMB = [B0.arm * U, B0.grip * U];
const DOWN = PI / 2;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const mix = (a, b, k) => { const o = { ...a }; for (const q in b) o[q] = lerp(a[q] ?? 0, b[q], k); return o; };

/* ------------------------------------------------------------ how he stands ------------------------------------------------------------ */

const CALM = stance({ lean: 0.16, twist: -0.08, crouch: 0.03, rx: 1.9, ry: 3.7, rz: 1.2, rb: DOWN, ra: 0, rr: PI / 2 - 0.3, two: 0, lx: 0.1, ly: 0, lz: 0.4, le: -0.7, x0: -0.12, z0: 0.02, x1: 0.12, z1: -0.04, hx: 0.1 });
const UP = stance({ lean: 0.24, twist: 0.2, turn: 0.1, crouch: 0.12, rx: 0.66, ry: 2.72, rz: 1.9, rb: -0.86, ra: 1.12, rr: 0.9, two: 1, x0: -0.14, z0: 0.18, x1: 0.16, z1: -0.18, hx: 0.02, hy: -0.04 }, CALM);
const STRUCK = stance({ lean: -0.14, twist: 0.3, turn: 0.12, roll: 0.06, crouch: 0.16, fwd: -0.08, rx: 0.9, ry: 2.8, rz: 1.8, rb: -0.6, ra: 1.3, z0: 0.12, z1: -0.34, hx: 0.16, hy: 0.3, hz: 0.16, jaw: 0.4 }, UP);

/** To the place; up, and he leans back under it; and down, with his feet off the floor. */
const MARKS = stance({ lean: 0.4, twist: 0, turn: 0, crouch: 0.14, rx: 0.1, ry: 2.5, rz: 2.2, rb: 0.3, ra: 0, rr: 0, x0: -0.14, z0: 0.2, x1: 0.14, z1: -0.16, hx: 0.14 }, UP);
const HOISTS = stance({ lean: -0.16, twist: 0, turn: 0, crouch: 0, fwd: -0.06, rx: 0.16, ry: 4.9, rz: 0.6, rb: -2.0, ra: 0, rr: 0, z0: 0.24, z1: -0.24, hx: -0.16, jaw: 0.3 }, MARKS);
const TOPS = stance({ lean: -0.24, crouch: -0.03, ry: 5, rz: 0.36, rb: -2.24, hx: -0.06, jaw: 0.6 }, HOISTS);
const COMES = stance({ lean: 0.16, crouch: 0.08, ry: 4.5, rz: 2.4, rb: -1.1, hx: 0 }, HOISTS);
const BURIES = stance({ lean: 0.72, tip: 0.1, crouch: 0.32, rx: 0.1, ry: 1.9, rz: 2.5, rb: 0.24, ra: 0, rr: 0, x0: -0.2, z0: 0.36, x1: 0.2, z1: -0.3, hx: -0.1, jaw: 0.5 }, MARKS);
const PULLS = stance({ lean: 0.2, tip: 0, crouch: 0.26, fwd: -0.12, ry: 2.6, rz: 2.1, rb: -0.1, hx: 0.1, jaw: 0 }, BURIES);
/** Round once with the stone on the floor; and once more with it off. */
const DRAGS = stance({ lean: 0.3, twist: 0.7, turn: 0.3, crouch: 0.24, rx: 1.4, ry: 2, rz: 1.2, rb: 0.42, ra: 1.7, rr: PI / 2, x0: -0.18, z0: 0.12, x1: 0.18, z1: -0.12, hx: 0.06, hy: -0.4 }, UP);
const HEAVES = stance({ lean: -0.18, twist: 0.1, turn: 0, crouch: 0.16, fwd: -0.1, rx: 0.2, ry: 2.5, rz: 2.3, rb: 0.3, ra: 0.1, rr: PI / 2, hx: 0.1, hy: 0, jaw: 0.3 }, DRAGS);
const WHIRLS = stance({ lean: -0.24, twist: 0, crouch: 0.12, ry: 2.9, rb: -0.1, ra: -0.1, jaw: 0.6 }, HEAVES);
const STOPS = stance({ lean: 0.4, twist: -0.44, turn: -0.24, crouch: 0.26, rx: -0.6, ry: 2, rz: 2.2, rb: 0.36, ra: -0.7, z0: 0.3, z1: -0.3, hx: 0.2, jaw: 0.1 }, HEAVES);
/** The stone goes straight up into the roof, twice; and he puts his arm over his head. */
const SQUATS = stance({ lean: 0.1, twist: 0, turn: 0, crouch: 0.3, rx: 0.4, ry: 1.9, rz: 1.9, rb: UPRIGHT, ra: 0, rr: 0.5, x0: -0.2, z0: 0.06, x1: 0.2, z1: -0.02, hx: -0.5 }, UP);
const RAMS = stance({ lean: -0.06, crouch: -0.06, ry: 4.9, rz: 1.3, hx: -0.66, jaw: 0.4 }, SQUATS);
const COVERS = stance({ lean: 0.5, crouch: 0.3, ry: 2.4, rz: 2, rx: 0.9, rb: UPRIGHT, two: 0, hx: 0.5, hz: 0.1 }, SQUATS);
/** The bucket goes first. */
const BRACES = stance({ lean: 0.42, twist: 1, turn: 0.44, crouch: 0.3, fwd: -0.12, rx: 1.66, ry: 1.9, rz: -0.2, rb: 0.3, ra: 2.7, rr: 0, two: 0, lx: -0.5, lz: 0.3, le: -1.8, x0: -0.12, z0: 0.34, x1: 0.14, z1: -0.34, hx: 0.06, hy: -0.7 }, UP);
const CHARGES = stance({ lean: 0.66, crouch: 0.15, fwd: 0.06, rz: -0.5, z0: 0.12, z1: -0.12, hx: -0.14, jaw: 0.6 }, BRACES);
const SKIDS = stance({ lean: 0.1, crouch: 0.34, fwd: -0.1, z0: 0.44, z1: -0.2, hx: 0.04 }, BRACES);
/** Up on end, over him, stone downward; and he comes down with it. */
const LIFTS = stance({ lean: -0.1, twist: 0, turn: 0, crouch: 0.02, rx: 0.36, ry: 5, rz: 1.86, rb: DOWN, ra: 0, rr: 0, x0: -0.16, z0: 0.1, x1: 0.16, z1: -0.06, hx: 0.24, jaw: 0.4 }, UP);
const DRIVES = stance({ lean: 0.56, crouch: 0.32, ry: 2.6, rz: 2.4, x0: -0.24, x1: 0.24, z0: 0.04, z1: -0.02, hx: 0.3, jaw: 0.7 }, LIFTS);

/**
 * And what is not a man's. `hold` and `left`: how far up the maul his two hands are. `right`: his right one has hold of it. `sunk`: how far into the floor it may be. `spin`: how far he has gone
 * round. `hop`: how far he is off the floor. `arm`: his left fist goes to gx, gy, gz. `runs`: he is running at you.
 */
const REST = { hold: 1, left: -12, right: 1, sunk: 0, spin: 0, hop: 0, arm: 0, gx: -4, gy: 52, gz: 10, runs: 0 };
const SWUNG = { hold: -8, left: -13.6 };
export const MOVES = {
  wellfall: {
    wind: 1.2,
    rows: [[-1.2, null], [-0.82, MARKS], [-0.68, MARKS], [-0.36, HOISTS], [-0.14, TOPS], [-0.09, COMES, 'in'], [-0.03, BURIES, 'lin'], [0.12, BURIES], [0.46, BURIES], [0.72, PULLS, 'out'], [1.15, null]],
    more: [[-1.2, null], [-0.82, SWUNG], [-0.36, SWUNG], [-0.14, { ...SWUNG, hop: 0.02 }], [-0.09, { ...SWUNG, hop: 0.05 }], [-0.03, { ...SWUNG, sunk: 6 }, 'in'], [0.46, { ...SWUNG, sunk: 6 }], [0.72, { ...SWUNG, sunk: 1 }], [1.15, null]],
  },
  wellswing: {
    wind: 1.25,
    rows: [[-1.25, null], [-0.9, DRAGS], [-0.74, DRAGS], [-0.3, HEAVES], [-0.04, WHIRLS, 'in'], [0.36, WHIRLS], [0.56, STOPS, 'out'], [0.78, STOPS], [1.25, null]],
    more: [[-1.25, null], [-0.9, SWUNG], [-0.74, { ...SWUNG, spin: 0.2 }], [-0.36, { ...SWUNG, spin: -2.2 }, 'in'], [0, { ...SWUNG, spin: -TAU }, 'lin'], [0.14, { ...SWUNG, spin: -TAU - 3 }, 'lin'], [0.28, { ...SWUNG, spin: -TAU - 5.4 }, 'lin'], [0.46, { ...SWUNG, spin: -2 * TAU }, 'out'], [0.8, { ...SWUNG, spin: -2 * TAU }], [1.25, { spin: -2 * TAU }]],
  },
  cavein: {
    wind: 1.45,
    rows: [[-1.45, null], [-1.14, SQUATS], [-0.96, RAMS, 'in'], [-0.86, RAMS], [-0.62, SQUATS], [-0.44, RAMS, 'in'], [-0.32, RAMS], [-0.06, COVERS], [0.62, COVERS], [1.15, null]],
    more: [[-1.45, null], [-1.14, { hold: -6, left: -13 }], [-0.32, { hold: -6, left: -13 }], [-0.08, { hold: -6, left: -13, arm: 1, gx: -3, gy: 41, gz: 9 }], [0.62, { hold: -6, left: -13, arm: 1, gx: -3, gy: 41, gz: 9 }], [1.15, null]],
  },
  brickrush: {
    wind: 1.25,
    rows: [[-1.25, null], [-0.8, BRACES], [-0.12, BRACES], [0, CHARGES, 'in'], [0.5, CHARGES], [0.66, SKIDS, 'out'], [0.86, SKIDS], [1.3, null]],
    more: [[-1.25, null], [-0.8, { hold: -9 }], [-0.04, { hold: -9 }], [0.04, { hold: -9, runs: 1 }], [0.5, { hold: -9, runs: 1 }], [0.6, { hold: -9 }], [0.86, { hold: -9 }], [1.3, null]],
  },
  faultlines: {
    wind: 1.4,
    rows: [[-1.4, null], [-1.0, stance({ ry: 3.7, rz: 2, lean: 0.3, crouch: 0.2 }, LIFTS)], [-0.5, LIFTS], [-0.16, LIFTS], [0, DRIVES, 'in'], [0.16, DRIVES], [0.62, DRIVES], [1.25, null]],
    more: [[-1.4, null], [-1.0, { hold: -4, left: -13 }], [-0.5, { hold: -4, left: -13 }], [-0.3, { hold: -4, left: -13, hop: 0.04 }], [-0.13, { hold: -4, left: -13, hop: 0.46 }, 'out'], [0, { hold: -4, left: -13, sunk: 7 }, 'in'], [0.62, { hold: -4, left: -13, sunk: 7 }], [1.25, null]],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];

/* ------------------------------------------------------------ left to himself, by how far into it he is, 0 to 1 ------------------------------------------------------------ */

const wipes = within(0.1, 0.24, 0.7, 0.86);
const spies = within(0.08, 0.28, 0.72, 0.92);
/** Three knocks, and an ear to it. */
export const KNOCKS = [0.27, 0.36, 0.45];
const sounds = within(0.06, 0.16, 0.8, 0.94);
const lifted = (u) => KNOCKS.reduce((k, a) => max(k, ramp(a - 0.06, a - 0.02, u) * (1 - ramp(a - 0.012, a, u))), 0);
const hears = within(0.48, 0.56, 0.76, 0.84);
const SPIES = stance({ lean: 0.06, twist: 0, crouch: 0.02, rx: 0.02, ry: 3, rz: 1.7, rb: UPRIGHT, ra: 0, rr: PI / 2, hx: 0.06 }, CALM);
const LISTENS = stance({ lean: 0.62, crouch: 0.26, ry: 3.5, rz: 2.3, x0: -0.18, z0: 0.2, x1: 0.18, z1: -0.2, hx: 0.3, hy: 0.7, hz: 0.34 }, CALM);
const between = (to, k, more = {}) => Object.fromEntries(Object.keys(to).map((c) => [c, lerp(CALM[c], to[c], k) + (more[c] || 0)]));

export const HARRAT_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.4, crouch: 0.1 },
  habits: [
    ({ into: u }) => { const k = wipes(u); return { lean: CALM.lean - 0.04 * k, hx: CALM.hx + 0.22 * k, hz: 0.1 * k, two: 1 - k, hy: 0.12 * k * sin(u * 40) }; },
    ({ into: u }) => { const k = spies(u); return between(SPIES, k, { hy: 0.1 * k * sin(u * 22), hz: 0.06 * k * sin(u * 17), twist: 0.12 * k * sin(u * 22) }); },
    ({ into: u }) => { const [k, l, h] = [sounds(u), lifted(u), hears(u)]; return between(LISTENS, h * k, { ry: 1.1 * l, crouch: -0.02 * l, lean: 0.1 * k * (1 - h) * (1 - l) }); },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, [UP, UP, { hold: overAt(O), back: 0 }]])),
  stagger: STRUCK, beat: { breaths: 1.3, every: 8.6, slouch: 0.05 },
  each: (m, dt, C, s, wind, blow) => his(m, dt, C, now(m, C, s, wind, blow)),
  fall: { gone: 0 },
};
const NONE = [0, 0, 0];
function now(m, C, s, wind, blow) {
  const O = MOVES[blow];
  const u = C.into ?? 0;
  if (O && s != null) return { ...along(O.more, REST, s, wind, O.wind), own: NONE, u, s };
  const own = HARRAT_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
  const up = smooth(clamp(m.man?.up || 0, 0, 1));
  const N = { ...REST, own, u, s: null };
  // Leant on, his hand is on the end of it.
  N.hold = lerp(-9.6, REST.hold, up);
  N.left = lerp(-14.6, REST.left, up);
  N.hold = lerp(N.hold, 1.6, own[1] * spies(u));
  const w = own[0] * wipes(u);
  if (w > 0) Object.assign(N, { arm: w, gx: -2.4 + 3.4 * sin(u * 44) * w, gy: 53.5, gz: 6 + 3 * cos(u * 44) });
  return N;
}

/* ------------------------------------------------------------ his maul ------------------------------------------------------------ */

const _a = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _m = new Matrix4();
const _q = new Quaternion();
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const units = (o, x, y, z) => o.set(x * U, y * U, z * U);
const { grips, nearer, sways } = bothHands(U, B0);
const bodyOf = (m) => (m.quarry ||= { up: 0, sway: { x: { x: 0, v: 0 }, z: { x: 0, v: 0 } }, shook: 0, out: 0 });
/** What of him it does not go through: [whose, how high the middle is, half as wide, as high, as deep], in units. */
const KEEP = [['head', 4, 6.4, 8.4, 8], ['body', 6, 12, 11, 12.6], ['legL', -4, 6, 9, 7], ['legR', -4, 6, 9, 7]];
const BEAM = [];
for (let y = MAUL.butt; y <= MAUL.stone + MAUL.r; y += 2) BEAM.push([y, 0], ...(y > MAUL.stone - MAUL.r + 1 ? [[y, -7], [y, 7]] : []));
/** As far before him as it has to be. */
function clears(m, pole, B, dt) {
  let most = 0;
  for (const [who, up, a, b, c] of KEEP) {
    placeOf(m.model.parts[who], m.model.root, _m).invert();
    for (const [y, z] of BEAM) {
      const q = units(_a, 0, y, z).applyQuaternion(pole.quaternion).add(pole.position).applyMatrix4(_m).divideScalar(U);
      const k = 1 - (q.x / a) ** 2 - ((q.y - up) / b) ** 2;
      if (k > 0) most = max(most, (c * k ** 0.5 - q.z) * ramp(-0.8 * c, -0.2 * c, q.z));
    }
  }
  B.out = lerp(B.out, min(most, 12), 1 - Math.exp(-dt * (most > B.out ? 40 : 14)));
  pole.position.z += B.out * U;
}
function wields(m, dt, C, N) {
  const B = bodyOf(m);
  const { parts: p, fighter: F, walk: W } = m.model;
  const { sp } = m.fighting;
  const { pole } = p;
  const holds = smooth(clamp(N.right, 0, 1));
  const two = smooth(clamp(sp.two, 0, 1)) * (1 - N.arm);
  const hurt = clamp(C.hk || 0, 0, 1);
  units(pole.position, sp.rx * 10, sp.ry * 10, sp.rz * 10).addScaledVector(sways(m, _a), holds);
  // Going anywhere with it hung before him, he has it off the floor.
  const goes = N.s == null ? smooth(clamp((C.pace || 0) * 3, 0, 1)) : 0;
  pole.position.y += (3.4 * (1 - (m.man?.up || 0)) + 0.5 * cos(2 * (C.a || 0))) * goes * U;
  if (hurt > B.shook + 0.2) { B.sway.x.v -= 2; B.sway.z.v += 1.8; }
  B.shook = hurt;
  // It is heavier than he is: it starts late, and stops late.
  const late = clamp((m.accAlong || 0) * 0.02 + 0.05 * sin((C.a || 0) * 2) * goes, -0.2, 0.2);
  const side = clamp(-(m.yawRate || 0) * 0.05 - 0.05 * sin(C.a || 0) * goes, -0.2, 0.2);
  pointed(sp, 0, pole.quaternion).premultiply(_q.setFromAxisAngle(X, clamp(spring(B.sway.x, late, 60, 9, dt), -0.4, 0.4))).premultiply(_q.setFromAxisAngle(_v.set(0, 0, 1), clamp(spring(B.sway.z, side, 60, 9, dt), -0.4, 0.4)));
  pole.position.addScaledVector(_a.set(0, 1, 0).applyQuaternion(pole.quaternion), -N.hold * U);
  clears(m, pole, B, dt);
  nearer(m, [['L', N.left, two], ['R', N.hold, holds]], true);
  const ground = (W?.drop || 0) / (m.baseScale || 1);
  let low = Infinity;
  for (const v of m.model.pole) low = min(low, _a.copy(v).applyQuaternion(pole.quaternion).y);
  pole.position.y = max(pole.position.y, ground + 0.01 - N.sunk * U - low);
  /* Round he goes, and it goes with him. */
  if (N.spin) {
    const b = F.base;
    b.rotation.y += N.spin;
    b.position.applyAxisAngle(Y, N.spin);
    pole.position.applyAxisAngle(Y, N.spin);
    pole.quaternion.premultiply(_q.setFromAxisAngle(Y, N.spin));
  }
  const round = N.spin < -0.2 && N.spin > -2 * TAU + 0.05 ? 1 : 0;
  const runs = N.runs > 0.01 ? 1 : 0;
  W.soft = round || runs || W.legs[0].held ? 0 : 0.02;
  W.legs.forEach((L, i) => {
    L.held = round || runs;
    L.tilt = p.hip.rotation.x;
    if (round) { const up = max(0, sin(N.spin * 1.5 + i * PI)); const k = i ? 'R' : 'L'; p[`leg${k}`].rotation.x -= 0.5 * up; p[`knee${k}`].rotation.x += 0.8 * up; }
    // Too fast for his feet to be found places one by one: he runs as he would on the spot.
    if (runs) { const a = N.s * 15 + i * PI; const k = i ? 'R' : 'L'; p[`leg${k}`].rotation.x += N.runs * (0.62 * sin(a) - 0.16); p[`knee${k}`].rotation.x += N.runs * (0.2 + 0.8 * max(0, cos(a))); }
  });
  grips(m, 'R', N.hold, holds, 0.7);
  grips(m, 'L', N.left, two, 0.7);
}

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

function his(m, dt, C, N) {
  leap(m, N.hop, { tuck: 0.12 });
  wields(m, dt, C, N);
  if (N.arm > 0.002) {
    const w = smooth(clamp(N.arm, 0, 1));
    armTo(m, 'L', LIMB, units(_v, N.gx, N.gy, N.gz), _w.set(-1, 0.1, 0.3), w);
    closeOn(m, 'L', _w.set(1, 0.1, 0.3), w);
  }
  hangs(m, dt, C);
}
function hangs(m, dt, C) {
  const { parts: p } = m.model;
  const t = clock(m);
  const [fb, lr] = drift(m, C, t);
  p.bucket.quaternion.identity().slerp(p.armL.quaternion, 0.34);
  plumb(m, 'trowel', p.trowel, dt, { x: fb * 0.5, z: -0.12 + lr, low: -0.6, high: 0.9, stiff: 60, damp: 5 });
  plumb(m, 'bob', p.bob, dt, { x: fb * 0.8 + 0.08 * sin(t * 1.7), z: lr * 1.2 + 0.08 * cos(t * 1.7), low: -0.9, high: 1.2, stiff: 34, damp: 2.4 });
}

/* ------------------------------------------------------------ struck down ------------------------------------------------------------ */

/** When it comes off; when he is on his knees, and when on his face; how the stone goes; and when that has lain down. */
export const DONE = { snaps: 0.42, knees: 0.6, down: 1.75, rolls: [0.42, 1.5], rings: [1.5, 2.9], gone: 3.5 };
/** Where it is `u` seconds after he was struck, from where it came off: [ahead, right, up, how far it has rolled, which way it goes, how far over it is]. */
export function rolling(u, R) {
  const k = clamp((u - DONE.rolls[0]) / (DONE.rolls[1] - DONE.rolls[0]), 0, 1);
  const go = 1 - (1 - k) ** 1.7;
  const a = go * 2.5;
  const far = 2.5;
  // Off to his left and round; and it falls over as a coin does.
  const w = clamp((u - DONE.rings[0]) / (DONE.rings[1] - DONE.rings[0]), 0, 1);
  const over = PI / 2 - (1 - ramp(0, 0.24, w)) * (PI / 2 - 0.16 * k) - (w < 1 ? 0.2 * (1 - w) ** 1.6 * ramp(0.2, 0.3, w) : 0);
  return { x: -far * (1 - cos(a)), z: far * sin(a), roll: (go * 2.5 * far) / R, yaw: -a, over, wobble: w > 0.2 && w < 1 ? 26 * (w - 0.2) * (1 + 1.4 * w) : 0 };
}
export function goes(m, dt, u, { side = 1 } = {}) {
  const { parts: p, root } = m.model;
  if (u < DONE.snaps) {
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    const pose = mix(m.fighting?.sp || STRUCK, STRUCK, smooth(u / DONE.snaps));
    const C = poseFighter(m, dt, pose, { t: clock(m) + u, hk: 0, look: 0, rate: 16, calm: 0, breaths: 0 });
    Object.assign(C, { hk: 0, pace: 0 });
    hangCloth(m, dt);
    wields(m, dt, C, { ...REST, s: 0, own: NONE });
    hangs(m, dt, C);
    return;
  }
  p.stone.visible = false;
  for (const L of m.model.walk?.legs || []) { L.held = 0; L.tilt = 0; }
  fallFighter(m, dt, u - DONE.snaps, side, { way: 1, flat: 0.51, knees: DONE.knees, down: DONE.down - DONE.snaps });
  dropHeld(m, p.pole, dt, u - DONE.snaps, { from: 0.02, to: [1.05, 0.7], turn: 0.5, long: 0.4, weapon: { roll: 'y', tips: m.model.beam } });
  hangs(m, dt, { a: 0, pace: 0 });
}

const LOOK = {
  unit: U, bones: B0, burns: true, fists: true, kind: HARRAT_KIND, jaw: JAW, skirts: 'apron', skirtTop: -1.4,
  hem: { stiff: 70, damp: 7, wide: 0.24 }, gait: { stride: 0.86, lift: 0.11, swing: 0.5, wide: 0.05, round: 0.6 },
  extra(p, hang) {
    p.hip.rotation.order = 'YXZ';
    p.bucket = hang(p.body, [-B0.shoulder[0] - 0.8, B0.shoulder[1] + 0.6, B0.shoulder[2]], 'bucket');
    p.trowel = hang(p.hip, TOOLS.trowel, 'trowel');
    p.bob = hang(p.hip, TOOLS.bob, 'bob');
    p.pole = hang(p.hip.parent, [CALM.rx * 10, CALM.ry * 10, CALM.rz * 10], 'beam');
    p.stone = hang(p.pole, [0, MAUL.stone, 0], 'wellstone');
  },
};
export function buildHarrat() {
  const model = buildMan(harratForm(), LOOK);
  const { parts: p, root } = model;
  model.fire.toneMapped = false;
  model.walk.busy = /wind|wellfall|wellswing|cavein|brickrush|faultlines|recover|stagger/;
  p.strikers = [{ node: p.pole, kind: 'blunt' }];
  p.bust = p.head;
  model.pole = cornersOf(p.pole);
  p.stone.removeFromParent();
  model.beam = cornersOf(p.pole);
  p.pole.add(p.stone);
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0 };
  for (let i = 0; i < 40; i++) poseMan(still, 0.05, { t: 0 });
  return model;
}
