import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon, spring } from './beastMoves.js';
import { lights } from './bossFire.js';
import { clock } from './elfRig.js';
import { placeOf, poseFighter, strokePose } from './fighterMoves.js';
import { COLLAR, COLLAR_AT, EAR, GRIM_BONES, GRIM_U, grimmaulForm, JAW, LID_AT, LINK, TAIL, TAIL_AT, TOES } from './grimmaulForm.js';
import { poseFoot } from './footfall.js';
import { handTo, layHand } from './handTo.js';
import { buildMan, stance, swing } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { turning } from './strokes.js';
import { mix } from './tornBlock.js';

/**
 * How Grimmaul, the Kennel Beast, goes about it (his body is src/entities/grimmaulForm.js). He is a dog, and goes like one, on all four of
 * his feet, wherever he is going; what he has on the end of his chain comes after him along the floor. When he has got there he stands up. He
 * tears with both hands and shuts his jaws on what is left; he goes over your head and comes down on his fists; he rakes the floor behind him and
 * comes at you the length of the kennels; he calls the pack; and he goes round and round after his own tail with the wall flying out behind him,
 * until the chain parts. Left alone he sits and scratches under the collar, casts about for a scent, shakes himself, and hears somebody
 * whistle, a long way off, whom nobody else can hear. In the end he turns round once, as a dog will, and lies down with his head on his paws;
 * and whoever it was that whistled takes the collar off him.
 */
const { sin, cos, max, min, abs, exp, sqrt, atan2, hypot, PI } = Math;
const U = GRIM_U;
const TAU = PI * 2;
const H = GRIM_BONES.hip;

/* His hands are put where they are to go, as a Gravehusk's are: `two` is how far that holds (0: his arms hang); rb, rr and ra are where the pads of the
   right one's fingers are and sp, sy and sr the left's: how far round to that side, in radians, how high, and how far out, both in tens of his
   units. ry and ly: how far the palm is turned from inward (0) to back, or down (1); and at 1 a hand that low is flat on the floor. */
const CALM = stance({ lean: 0.5, twist: 0.06, turn: 0.03, tip: 0.16, crouch: 0.17, rx: -0.62, ry: 0.2, rz: 0.2, re: -0.62, lx: -0.5, ly: 0.2, lz: 0.22, le: -0.74, two: 0, rb: 0.4, rr: 1.7, ra: 1.9, sp: 0.42, sy: 1.8, sr: 1.8, hx: 0.1, x0: -0.03, z0: 0.1, x1: 0.03, z1: -0.06 });
const UP = stance({ lean: 0.72, twist: -0.14, turn: -0.08, tip: 0.26, crouch: 0.22, two: 1, rb: 0.78, rr: 1.8, ra: 2.2, ry: 0.5, sp: 0.62, sy: 2.2, sr: 2.2, ly: 0.5, hx: -0.04, x0: -0.06, z0: 0.22, x1: 0.08, z1: -0.16, jaw: 0.16 }, CALM);
/** On all fours: a stride of his from the shoulder, his head up. Where his forefeet stand then, across and ahead, in units. */
const FOURS = stance({ lean: 1.36, twist: 0, turn: 0, tip: 0.86, crouch: 0.36, rx: -1.7, re: -0.9, lx: -1.7, le: -0.9, two: 1, rb: 0.4, rr: 0.2, ra: 2, ry: 1, sp: 0.4, sy: 0.2, sr: 2, ly: 1, hx: 0, hy: 0, x0: 0, z0: 0.02, x1: 0, z1: 0.02, jaw: 0.1 }, UP);
const PAWS = { x: 6.8, z: 18, high: 7 };

/* Rend: both of them, up and out; across each other and down before him; and then apart. */
const REARS = stance({ lean: 0.1, twist: 0.1, turn: 0, tip: -0.04, crouch: 0.1, z0: 0.26, z1: -0.22, rb: 0.95, rr: 6.3, ra: 2.2, ry: 0.5, sp: 0.95, sy: 6.1, sr: 2.2, ly: 0.5, hx: -0.1, jaw: 0.5 }, UP);
const CROSSED = stance({ lean: 0.98, twist: 0, turn: 0, tip: 0.36, crouch: 0.3, fwd: 0.14, z0: 0.46, z1: -0.34, rb: -0.42, rr: 1.5, ra: 3, ry: 0.3, sp: -0.42, sy: 2.2, sr: 3.1, ly: 0.3, hx: -0.12, jaw: 0.4 }, UP);
const APART = stance({ lean: 0.72, twist: 0, turn: 0, tip: 0.28, crouch: 0.24, fwd: 0.16, z0: 0.46, z1: -0.34, rb: 1.5, rr: 2.8, ra: 3, ry: 0.6, sp: 1.5, sy: 3, sr: 3, ly: 0.6, hx: -0.24, jaw: 0 }, UP);
/* Moonleap: down, with his eye on the place; off the ground, all his length; and his fists into the floor. */
const LOWERS = stance({ lean: 1.2, tip: 0.94, crouch: 0.5, fwd: -0.1, z0: 0.2, z1: 0.16, hx: -0.3, jaw: 0.1 }, FOURS);
const FLIES = stance({ lean: 1.12, tip: 0.94, crouch: -0.04, x0: -0.02, x1: 0.02, z0: -0.62, z1: -0.74, u0: 0.3, u1: 0.42, rb: 0.3, rr: 4.8, ra: 4.6, ry: 0.4, sp: 0.3, sy: 5.2, sr: 4.4, ly: 0.4, hx: 0.1, jaw: 0.5 }, UP);
const FALLS = stance({ lean: 0.36, tip: 0.1, crouch: 0.14, z0: 0.36, z1: 0.2, u0: 0.26, u1: 0.2, rb: 0.3, rr: 6.6, ra: 1.9, ry: 0.4, sp: 0.3, sy: 6.7, sr: 1.8, ly: 0.4, hx: 0.5, jaw: 0.5 }, UP);
const POUNDS = stance({ lean: 1.2, tip: 0.6, crouch: 0.46, fwd: 0.02, x0: -0.14, z0: 0.26, x1: 0.14, z1: -0.2, rb: 0.34, rr: 0.34, ra: 2.7, ry: 1, sp: 0.34, sy: 0.34, sr: 2.7, ly: 1, hx: -0.1, jaw: 0.34 }, UP);
/* Kennelrush: he rakes the floor behind him; gathers; and is gone. */
const RAKES = stance({ lean: 1.44, tip: 0.8, crouch: 0.4, fwd: -0.06, hx: 0.12, jaw: 0.3 }, FOURS);
const GATHERS = stance({ lean: 1.2, tip: 1, crouch: 0.5, fwd: -0.2, z0: 0.16, z1: 0.12, hx: 0.02, jaw: 0.4 }, FOURS);
const GALLOPS = stance({ lean: 1.4, tip: 0.9, crouch: 0.34, hx: 0.06, jaw: 0.5 }, FOURS);
/* Packhowl: he takes it all in; and lets it go. */
const DRAWS = stance({ lean: 1.02, tip: 0.36, crouch: 0.34, z0: 0.2, z1: -0.1, rb: 0.24, rr: 2.3, ra: 1.8, ry: 0.2, sp: 0.24, sy: 2.5, sr: 1.7, ly: 0.2, hx: 0.5, jaw: 0 }, UP);
const HOWLS = stance({ lean: -0.2, tip: -0.1, crouch: 0.08, x0: -0.08, z0: 0.16, x1: 0.08, z1: -0.16, rb: 1.36, rr: 2.3, ra: 2.5, ry: -0.5, sp: 1.36, sy: 2.4, sr: 2.5, ly: -0.5, hx: -0.8, jaw: 0.42 }, UP);
/* Frenzy: he has seen his tail. */
const SEES = stance({ lean: 0.5, twist: 0.5, turn: 0.4, tip: 0.1, crouch: 0.26, z0: 0.06, z1: 0.06, x0: -0.08, x1: 0.08, rb: 1.2, rr: 2.6, ra: 2.2, ry: 0.4, sp: 0.2, sy: 2.6, sr: 2.1, ly: 0.4, hy: 0.9, hx: 0.06, jaw: 0.4 }, UP);
const SPINS = stance({ lean: 0.42, twist: -0.3, turn: 0, tip: 0.1, crouch: 0.24, roll: 0.16, z0: 0.06, z1: 0.02, x0: -0.08, x1: 0.08, rb: 1.5, rr: 3.4, ra: 3.6, ry: 0.5, sp: 1.5, sy: 3.7, sr: 3.6, ly: 0.5, hy: -0.7, hx: 0.04, jaw: 0.5 }, UP);

/* What he gets up to by himself, by how far into it he is, 0 to 1. */
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
/** Down on his haunches, and up with a hind foot under the collar. */
const SITS = stance({ lean: 0.5, twist: 0.1, turn: 0, tip: -0.12, crouch: 0.76, two: 1, x0: -0.1, z0: 0.42, x1: 0.1, z1: 0.42, rb: 0.2, rr: 0.2, ra: 2.2, ry: 1, sp: 0.36, sy: 0.2, sr: 2.2, ly: 1, hx: 0.14 }, CALM);
const itches = within(0.32, 0.36, 0.7, 0.74);
/** Where the scent goes: his nose follows it, to one side and the other. */
const SNIFFS = stance({ lean: 1.66, tip: 0.84, crouch: 0.4, hx: 0.66, jaw: 0 }, FOURS);
const casts = (u) => 0.62 * sin((u - 0.24) * 17) * ramp(0.24, 0.34, u);
/** From when to when he shakes himself: it begins at his nose, and his tail has it last. */
const SHAKES = [0.34, 0.62];
const shake = (u, late, every, t) => { const a = lerp(SHAKES[0], SHAKES[1], 0) + late * 0.05; return ramp(a, a + 0.05, u) * (1 - ramp(SHAKES[1] + late * 0.05 - 0.06, SHAKES[1] + late * 0.05, u)) * sin(t * 27 - late * 1.7); };
/** Up go his ears; his head on one side, and on the other; and nobody comes. */
const HEARS = { up: [0.22, 0.25], left: [0.32, 0.36], right: [0.46, 0.5], sees: [0.6, 0.66], gives: [0.76, 0.86] };
const heeds = within(HEARS.up[0], HEARS.up[1], HEARS.gives[0], HEARS.gives[1]);
const cocks = (u) => 0.46 * ramp(...HEARS.left, u) - 0.9 * ramp(...HEARS.right, u) + 0.44 * ramp(...HEARS.sees, u);

export const GRIMMAUL_KIND = {
  calm: CALM, up: UP,
  // What of a run is in it at the pace he hunts at he does on all fours: see `after`.
  run: {},
  habits: [
    ({ into: u }) => ({ ...SITS, hz: 0.5 * itches(u), hy: 0.36 * itches(u), hx: 0.14 + 0.2 * itches(u), twist: 0.1 + 0.16 * itches(u), roll: -0.12 * itches(u), jaw: 0.3 * itches(u) }),
    ({ into: u }) => ({ ...SNIFFS, hy: casts(u), twist: 0.2 * casts(u), turn: 0.24 * casts(u) }),
    () => ({ ...FOURS, x0: -0.05, x1: 0.05, jaw: 0 }),
    ({ into: u }) => ({ lean: 0.5 - 0.24 * heeds(u), tip: 0.16 - 0.1 * heeds(u), crouch: 0.17 - 0.09 * heeds(u), hx: lerp(0.12, -0.06, heeds(u)) + 0.3 * ramp(...HEARS.gives, u), hz: cocks(u), hy: -0.16 * cocks(u) }),
  ],
  blows: {
    rend: [REARS, CROSSED, { swing: 0.2, late: 0.02, past: 0.04, hold: 0.55, back: 0.7 }],
    moonleap: [FALLS, POUNDS, { swing: 0.14, late: 0, past: 0.06, hold: 0.62, back: 0.7 }],
    kennelrush: [GATHERS, GALLOPS, { swing: 0.1, late: 0, past: 0, hold: 0.52, back: 0.7 }],
    packhowl: [DRAWS, HOWLS, { swing: 0.3, late: 0.04, past: 0.06, hold: 0.86, back: 0.7 }],
    frenzy: [SEES, SPINS, { swing: 0.24, late: 0, past: 0.04, hold: 0.74, back: 0.7 }],
  },
  stagger: stance({ lean: 0.1, twist: 0.4, turn: 0.1, crouch: 0.2, z0: 0.16, z1: -0.34, two: 0, rx: 0.2, rz: 0.9, re: -0.7, lx: -0.2, lz: 1, le: -0.9, hx: -0.3, hy: 0.4, hz: 0.4, jaw: 0.5 }, UP),
  beat: { breaths: 1.5, every: 8.2, slouch: 0 },
  after(stand, m, dt, s) {
    // He goes down on his hands as he sets off, and is up again when he has got there.
    const B = bodyOf(m);
    const goes = s == null && hypot(m.avx || 0, m.avz || 0) > 0.2 * (m.baseScale || 1) ? 1 : 0;
    B.four += (goes - B.four) * soon(dt, goes ? 5 : 3.4);
    const k = smooth(clamp(B.four, 0, 1));
    if (k < 0.002) return;
    const calm = 1 - (m.man?.up || 0);
    for (const q in FOURS) stand[q] = lerp(stand[q], FOURS[q], k);
    // With nobody to go after he has his nose down.
    stand.hx += 0.3 * calm * k;
  },
  each(m, dt, C, s, wind, blow) {
    const B = bodyOf(m);
    const does = { s, wind, blow, k: s == null ? null : clamp(1 + s / wind, 0, 1) };
    B.does = does;
    lands(m, C, does);
    paws(m, C, does);
    faces(m, dt, C, does);
    wags(m, dt, C, does);
    drags(m, dt, C, does);
    shows(m, dt, C, does);
  },
};

/** When, through its windup, he leaves the ground: as the shared brain has it for a leap (src/entities/areaBossAI.js). */
const LEAVES = 0.5;
/** Seconds from the landing of a rush to the end of it. */
const RUNS = [-0.05, 0.54];
/** How often he gathers himself in a second of it. */
const BOUNDS = 2.7;
/** Twice, and gone: when through the windup he rakes the floor with a hind foot. */
const RAKED = [0.26, 0.48, 0.7];

export function grimTrack(stand, s, wind, blow) {
  const k = clamp(1 + s / wind, 0, 1);
  const { blows } = GRIMMAUL_KIND;
  if (blow === 'rend' && s > 0.14 && s < 1.24) return mix(strokePose(stand, blows.rend, s, wind), APART, ramp(0.14, 0.26, s) * (1 - ramp(0.6, 1.2, s)));
  if (blow === 'moonleap' && s < 0) {
    if (k < LEAVES) return mix(stand, LOWERS, ramp(0, 0.3, k));
    const u = (k - LEAVES) / (1 - LEAVES);
    return u < 0.6 ? mix(mix(LOWERS, FLIES, ramp(0, 0.3, u)), FALLS, ramp(0.34, 0.6, u)) : strokePose(FALLS, blows.moonleap, s, 0.4 * (1 - LEAVES) * wind);
  }
  if (blow === 'frenzy' && s > -0.2 && s < SPUN) {
    const T = strokePose(stand, blows.frenzy, s, wind);
    // Hopping round, from the one foot to the other.
    const a = turning(s, SPUN) * 1.5;
    const w = ramp(-0.2, -0.05, s) * (1 - ramp(SPUN * 0.8, SPUN * 0.92, s));
    T.u0 += 0.16 * max(0, sin(a)) * w;
    T.u1 += 0.16 * max(0, -sin(a)) * w;
    T.crouch -= 0.05 * abs(sin(a)) * w;
    return T;
  }
  if (blow === 'kennelrush' && s < 0.9) {
    if (s < RUNS[0]) {
      const T = mix(mix(stand, RAKES, ramp(0, 0.2, k)), GATHERS, ramp(RAKED[2], RAKED[2] + 0.14, k));
      const [n, u] = rake(k);
      // His weight is on the others.
      if (n >= 0) { T[`z${n}`] += lerp(0.3, -0.5, smooth(ramp(0.3, 0.75, u))) * sin(PI * u) ** 0.5; T[`u${n}`] += 0.17 * sin(PI * u) * (1 - ramp(0.3, 0.5, u)) + 0.06 * sin(PI * u); T.roll += (n ? -0.07 : 0.07) * sin(PI * u); }
      return T;
    }
    const on = ramp(RUNS[0], 0.02, s) * (1 - ramp(RUNS[1] - 0.12, RUNS[1], s));
    const T = mix(mix(GATHERS, GALLOPS, ramp(RUNS[0], 0.04, s)), stand, ramp(RUNS[1], 0.9, s));
    const a = s * BOUNDS * TAU;
    T.lean += 0.16 * sin(a + 0.6) * on;
    T.tip -= 0.3 * sin(a + 0.2) * on;
    T.crouch -= (0.05 + 0.07 * cos(a - 0.6)) * on;
    // His hind feet come forward past where the fore ones were, and for a moment he is on none of them.
    for (const i of [0, 1]) { const b = a + 1.6 - 0.5 * i; T[`z${i}`] = lerp(T[`z${i}`], 0.1 + 0.5 * cos(b), on); T[`u${i}`] = 0.2 * max(0, -sin(b)) * on; }
    return T;
  }
  return null;
}
/** Which hind foot is raking, and how far through it. */
const rake = (k) => { for (const i of [0, 1]) if (k > RAKED[i] && k < RAKED[i + 1]) return [1 - i, (k - RAKED[i]) / (RAKED[i + 1] - RAKED[i])]; return [-1, 0]; };

/* ------------------------------------------------------------ what he keeps in mind ------------------------------------------------------------ */

/** How far he has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === GRIMMAUL_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
/** The same for what begins and ends by itself: all of the way, for as long as he is at it at all. */
const doing = (m, n) => min(1, habitOf(m, n) * 8);
const raging = (m) => !!(m.enraged || m.hp < m.maxHp / 2);
const bodyOf = (m) => (m.grim ||= { four: 0, down: 0, spin: 0, off: new Vector3(), lag: 0, ears: 0, shut: 0, freed: null, tail: 0 });

const _m = new Matrix4();
const _n = new Matrix4();
const _o = new Matrix4();
const _q = new Quaternion();
const _e = new Euler();
const _v = new Vector3();
const _w = new Vector3();
const _t = new Vector3();
const _d = new Vector3();
const _s = new Vector3();
const UP_Y = new Vector3(0, 1, 0);
const DOWN = new Vector3(0, -1, 0);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const on = (m, o, v, x, y, z) => at(v, x, y, z).applyMatrix4(placeOf(o, m.model.root, _n));

/* ------------------------------------------------------------ where all of him is ------------------------------------------------------------ */

/** In a leap he is carried to where it comes down, and in a frenzy he goes round: `off` and `spin` are what his hands and his chain have to know of it. */
function lands(m, C, { s, blow }) {
  const { fighter: F, walk: W } = m.model;
  const B = bodyOf(m);
  const L = blow === 'moonleap' ? m.leap : null;
  B.off.set(0, 0, 0);
  if (L) B.off.set(L.x, 1.3 * sin(L.k * PI), L.z);
  B.spin = s != null && blow === 'frenzy' ? turning(s, SPUN) : 0;
  const b = F.base;
  if (B.spin) {
    // His feet go round under him, one and then the other.
    const [c, n] = [cos(B.spin), sin(B.spin)];
    b.rotation.y += B.spin;
    b.position.set(b.position.x * c + b.position.z * n, b.position.y, b.position.z * c - b.position.x * n);
  }
  b.position.add(B.off);
  const flown = L && L.k > 0 && L.k < 1 ? 1 : 0;
  const rush = s != null && blow === 'kennelrush' ? ramp(RUNS[0], 0.02, s) * (1 - ramp(RUNS[1] - 0.06, RUNS[1] + 0.06, s)) : 0;
  // (Off the walk, nothing makes up for the give of his knees.)
  W.soft = W.legs[0].held || rush || flown ? 0 : 0.02;
  // How far over his haunches are tipped, for his knees to know which way is forward.
  const tip = m.model.parts.hip.rotation.x;
  for (const g of W.legs) { g.held = max(flown, rush, B.spin && B.spin > -TAU * 2 + 0.05 ? 1 : 0); g.tilt = tip; }
}
/** How long the strike of his frenzy is (src/data/greatBosses.js). */
const SPUN = 0.75;
/** From where he would be standing to where he is. */
const into = (B, v) => v.applyAxisAngle(UP_Y, B.spin).add(B.off);

/* ------------------------------------------------------------ his hands ------------------------------------------------------------ */

/** From his wrist to the pads of his fingers. */
const PAD_AT = 7.3 * U;
/** How long a foot is down at a walk and on all fours, and how long his stride is for his height then. */
const GAIT = { two: [0.64, 1], four: [0.52, 0.72] };
/** By its share of a stride: how far ahead of his shoulder a forefoot is, how high, and how far it is rolled up on its toes. */
function forefoot(C, k, far) {
  const D = GAIT.four[0];
  // It comes down with the hind foot across from it.
  const f = (((C.a / TAU + (k === 'L' ? -0.02 : 0.48)) % 1) + 1) % 1;
  const from = (D * far) / 2;
  if (f < D) return [from - f * far, 0, 0.8 * ramp(0.66, 1, f / D)];
  const u = (f - D) / (1 - D);
  // It is still going back as it comes up, and going back already as it comes down.
  return [lerp(-from, from, smooth(u)) - 0.5 * far * (1 - D) * u * (1 - u) * (1 - 2 * u), sin(u ** 0.8 * PI), u < 0.34 ? lerp(0.8, 1.7, u / 0.34) : lerp(1.7, 0, smooth((u - 0.34) / 0.66))];
}
function paws(m, C, { s, blow }) {
  const { root, parts: p, walk: W } = m.model;
  const { sp } = m.fighting;
  const B = bodyOf(m);
  const four = s == null ? smooth(clamp(B.four, 0, 1)) : 0;
  W.stay[0] = lerp(GAIT.two[0], GAIT.four[0], four);
  W.stride = lerp(GAIT.two[1], GAIT.four[1], four);
  const far = min(46, W.rate > 0.01 ? W.speed / W.rate / ((m.baseScale || 1) * U) : 46);
  const floor = max(0, -root.position.y / U);
  const runs = s != null && blow === 'kennelrush' ? ramp(RUNS[0], 0.02, s) * (1 - ramp(RUNS[1] - 0.12, RUNS[1], s)) : 0;
  const itch = doing(m, 0) * itches(C.into ?? 0);
  for (const [k, side, [round, high, out], palm] of [['R', 1, [sp.rb, sp.rr, sp.ra], sp.ry], ['L', -1, [sp.sp, sp.sy, sp.sr], sp.ly]]) {
    let [x, y, z] = [side * sin(round) * out * 10, max(0.24, high) * 10, cos(round) * out * 10];
    let roll = 0;
    if (four > 0) {
      const [ahead, up, r] = forefoot(C, k, far);
      x = lerp(x, side * PAWS.x, four);
      z = lerp(z, PAWS.z + ahead * C.pace, four);
      y = lerp(y, 2.2 + PAWS.high * up * C.pace, four);
      roll = r * C.pace * four;
    }
    if (runs > 0) {
      const a = s * BOUNDS * TAU + 0.5 * (k === 'L' ? 1 : 0);
      z = lerp(z, 20 + 15 * cos(a), runs);
      y = lerp(y, 2.2 + 8 * max(0, -sin(a)), runs);
      x = lerp(x, side * 6, runs);
      roll = lerp(roll, sin(a) < 0 ? 1.4 * max(0, -cos(a + 0.8)) : 0.7 * ramp(0.3, -1, cos(a)), runs);
    }
    const w = max(clamp(sp.two, 0, 1), smooth(min(1, four * 1.6)));
    // Flat on the floor when it is down on it; else its claws are out before it.
    const flat = max(four, runs, ramp(0.8, 1, palm) * (1 - ramp(4, 9, y)));
    // Its claws hang lower than the pads of it do.
    y = max(y, 2.2 + 3.6 * sqrt(1 - flat));
    const lift = floor + 0.9 * sin(roll);
    at(_t, x, y + lift, z);
    handTo(m, k, into(B, _t), w, 0.62, PAD_AT);
    if (k === 'R') p.handR.rotation.set(0, -PI / 2 * palm * w, -0.16 * w, 'YXZ');
    else p.handL.rotation.set(0, PI / 2 * palm * w, 0.16 * w, 'YXZ');
    if (flat > 0) {
      at(_t, x, y + lift, z);
      layHand(m, k, into(B, _t), _d.set(side * 0.08, -sin(roll), cos(roll)).applyAxisAngle(UP_Y, B.spin), _w.set(0, -cos(roll), -sin(roll)).applyAxisAngle(UP_Y, B.spin), w * flat, PAD_AT, 0.25);
    }
  }
  if (itch > 0) scratches(m, C, itch);
}

/** Under the collar, with a hind foot, as fast as it will go. */
function scratches(m, C, k) {
  const { walk: W, parts: p, root } = m.model;
  const t = clock(m);
  const L = W.legs[1];
  const g = sin(t * 30);
  on(m, p.body, _t, 7.4, 16.4 + 0.7 * g, 5.4 + 1.8 * g);
  // The ends of his toes are to be there, and his heel out behind them.
  const [hip, knee, foot] = [L.hip, L.knee, L.foot].map((o) => o.quaternion.clone());
  _v.copy(_t).add(at(_w, 4.6, -5.4, -4.6));
  _m.copy(placeOf(L.hip.parent, root, _n)).invert();
  _v.applyMatrix4(_m).sub(L.hip.position);
  bends(L, _v);
  // And the rest of the foot from there to it.
  placeOf(L.knee, root, _o);
  _s.copy(L.foot.position).applyMatrix4(_o);
  _d.copy(_t).sub(_s).normalize();
  _q.setFromUnitVectors(FOOT_WAY, _d);
  L.foot.quaternion.setFromRotationMatrix(_m.extractRotation(_o)).invert().multiply(_q);
  for (const [o, was] of [[L.hip, hip], [L.knee, knee], [L.foot, foot]]) o.quaternion.slerpQuaternions(was, o.quaternion.clone(), k);
  L.held = max(L.held || 0, k);
}
const FOOT_WAY = new Vector3(0, TOES[1], TOES[2]).normalize();
/** A leg bent, its knee up and out, so that its ankle is at `v` from the hip. */
function bends(L, v) {
  const far = clamp(v.length(), abs(L.upper - L.lower) + 0.01, (L.upper + L.lower) * 0.99);
  const A = Math.acos(clamp((L.upper ** 2 + far ** 2 - L.lower ** 2) / (2 * L.upper * far), -1, 1));
  const K = PI - Math.acos(clamp((L.upper ** 2 + L.lower ** 2 - far ** 2) / (2 * L.upper * L.lower), -1, 1));
  _d.copy(v).normalize();
  _q.setFromUnitVectors(DOWN, _d);
  // The knee goes up and out to that side.
  _s.set(0, 0, 1).applyQuaternion(_q);
  _w.set(0.8, 0.5, -0.4).addScaledVector(_d, -_w.dot(_d)).normalize();
  const turn = atan2(_v2.crossVectors(_s, _w).dot(_d), _s.dot(_w));
  L.hip.quaternion.setFromAxisAngle(_d, turn).multiply(_q).multiply(_r2.setFromAxisAngle(X, -A));
  L.knee.quaternion.setFromAxisAngle(X, K);
}
const X = new Vector3(1, 0, 0);
const _v2 = new Vector3();
const _r2 = new Quaternion();

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

function faces(m, dt, C, { s, blow, k }) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const u = C.into ?? 0;
  const four = max(s == null ? smooth(clamp(B.four, 0, 1)) : 0, habitOf(m, 2), s != null && blow === 'kennelrush' ? ramp(0, 0.2, k) * (1 - ramp(RUNS[1], 0.9, s)) : 0, s != null && blow === 'moonleap' ? ramp(0, 0.3, k) * (1 - ramp(0.5, 0.6, k)) : 0);
  // His neck goes further back than a man's.
  p.head.rotation.x -= 0.42 * four * (1 - 0.7 * (1 - (m.man?.up ?? 1)) * (s == null ? 1 : 0));
  if (blow === 'packhowl' && s != null) p.head.rotation.x -= 0.34 * ramp(-0.12, 0.08, s) * (1 - ramp(0.8, 1.2, s));
  const w = doing(m, 2);
  if (w > 0) {
    const by = (late, much) => w * much * shake(u, late, 0, t);
    p.head.rotation.z += by(0, 0.62);
    p.body.rotation.y += by(0.8, 0.26);
    p.hip.rotation.z += by(1.8, 0.16);
  }
  if (s != null && s > 0 && blow === 'packhowl') {
    // It goes through all of him, and his nose goes round with it.
    const h = 1 - ramp(0.7, 0.9, s);
    p.jaw.rotation.x += 0.05 * sin(t * 31) * h;
    p.head.rotation.z += 0.14 * sin(s * 7) * h;
    p.body.rotation.z += 0.012 * sin(t * 43) * h;
    p.body.rotation.x -= 0.05 * ramp(0, 0.7, s) * h;
  }
  // His ears: forward for what he hears, flat for what he is about to do to you.
  const fierce = s == null ? 0.4 * (m.man?.up || 0) : 1;
  const ears = doing(m, 3) * heeds(u);
  B.ears += (ears - fierce * (1 - ears) - B.ears) * soon(dt, 12);
  [p.earL, p.earR].forEach((o, i) => {
    o.rotation.x += 0.24 * max(0, B.ears) - 0.9 * max(0, -B.ears) + w * 0.5 * abs(shake(u, 0.2, 0, t));
    o.rotation.z += (i ? 1 : -1) * w * 0.5 * shake(u, 0.4, 0, t);
  });
  // He blinks; and he shuts his eyes when it is as good as that.
  const blink = (t * 0.23 + (B.wink ??= monsterDice(m, 'blink', 0)())) % 1;
  const shut = max(blink < 0.035 ? sin((blink / 0.035) * PI) : 0, 0.8 * doing(m, 0) * itches(u), w * ramp(SHAKES[0] - 0.02, SHAKES[0], u) * (1 - ramp(SHAKES[1], SHAKES[1] + 0.03, u)), 0.8 * clamp(C.hk, 0, 1), blow === 'packhowl' && s != null ? 0.7 * ramp(-0.1, 0.1, s) * (1 - ramp(0.7, 0.9, s)) : 0);
  p.lids.rotation.x = lerp(LID.open, LID.shut, shut);
  lights(m.model.fire, 0.86 + 0.06 * sin(t * 2.2) + 0.24 * (raging(m) ? 1 : 0) + (s != null && s < 0 ? 0.3 * k : 0));
}
const LID = { open: -1.15, shut: 0 };

/* ------------------------------------------------------------ his tail ------------------------------------------------------------ */

function wags(m, dt, C, { s, blow, k }) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const u = C.into ?? 0;
  placeOf(p.hip, root, _m);
  // How far his haunches are tipped, whatever he is doing: it is carried by the floor and not by them.
  const e = _m.elements;
  const tip = atan2(e[6], e[5]);
  const four = s == null ? clamp(B.four, 0, 1) : blow === 'kennelrush' ? 1 : 0;
  const glad = doing(m, 3) * heeds(u) * (1 - ramp(HEARS.sees[0] + 0.04, HEARS.gives[0], u));
  const wag = glad * 0.5 * sin(t * 13);
  const w = doing(m, 2);
  const hung = 0.62 + 0.42 * four + 0.3 * C.pace + 0.4 * glad + (s != null ? 0.5 * (s < 0 ? k : 1 - ramp(0.3, 1, s)) : 0) - 0.25 * doing(m, 3) * ramp(...HEARS.gives, u);
  const out = [hung - tip, 0.12 + 0.14 * four, 0.2 + 0.1 * four, 0.24 + 0.1 * four];
  const sway = -(m.yawRate || 0) * 0.1 - 0.5 * (B.spin ? sin(-B.spin * 0.5) : 0);
  p.tail.forEach((o, i) => {
    const idle = 0.1 * sin(t * 1.3 - i * 0.9) + 0.13 * C.pace * sin(C.a - i * 0.8);
    swing(m, `tail${i}`, o, dt, { x: out[i] + 0.05 * C.pace * sin(C.a * 2 - i), z: idle + sway + wag * (1 + i * 0.3) + w * 0.34 * shake(u, 2.4 + i * 0.4, 0, t), stiff: 150 - i * 22, damp: 15 - i * 2 });
  });
}

/* ------------------------------------------------------------ his chain, and what is on the end of it ------------------------------------------------------------ */

const LINKS = 12;
/** How many of them he keeps when it parts. */
const KEEPS = 5;
/** How the stone lies: on its side, this high. */
const LIES = 4.5;
const ropes = { from: new Vector3(), over: new Vector3(), end: new Vector3(), way: new Vector3() };

/** The way from the ring over him to the floor and what lies there; or, once that is gone, what is left of it. */
function drags(m, dt, C, { s, blow, k }) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  if (B.was == null) { B.was = raging(m); if (B.was) B.freed = 99; }
  if (raging(m) && B.freed == null) parts(m);
  if (B.freed != null) { B.freed += dt; lets(m, B.freed); }
  const floor = max(0, -root.position.y / U);
  const four = max(s == null ? smooth(clamp(B.four, 0, 1)) : 0, habitOf(m, 1), habitOf(m, 2), s != null && blow === 'kennelrush' ? 1 - ramp(RUNS[1], 0.9, s) : 0);
  const { from, over, end, way } = ropes;
  on(m, p.collarL, from, ...COLLAR.ring);
  // Down the back of him; or off the point of his shoulder, and along his flank.
  on(m, p.hip, over, -3.6, 4.4, -7.6).lerp(on(m, p.body, _t, -10.4, 9, 1), four);
  // In a leap it comes over after him, and then it is before him.
  const [u, q, back] = blow === 'moonleap' && s != null ? thrown(s, k) : [0, 0, 1];
  over.lerp(from, 0.92 * smooth(q) * (1 - back));
  // It is left behind as he turns, and comes round after him.
  B.lag += -(m.yawRate || 0) * dt;
  B.lag = clamp(B.lag * exp(-dt * (0.9 + 2.2 * C.pace)), -1.3, 1.3);
  const n = B.freed == null ? LINKS : KEEPS;
  const all = n * LINK * U;
  const fly = s != null && blow === 'frenzy' ? ramp(-0.16, 0.04, s) * (1 - ramp(SPUN * 0.86, SPUN + 0.3, s)) : 0;
  let tight = 0;
  if (B.freed == null) {
    const left = max(8 * U, all - from.distanceTo(over));
    const high = over.y - (LIES + floor) * U;
    const reach = sqrt(max((12 * U) ** 2, (left * 0.9) ** 2 - high * high));
    const a = PI + B.lag + 0.14;
    end.set(over.x + sin(a) * reach, (LIES + floor) * U, over.z + cos(a) * reach);
    if (u > 0) tight = follows(B, u, q, back, reach, left);
    if (fly > 0) {
      // Out behind him, all the way it will go.
      const b = PI + turning(s - 0.05, SPUN) + 0.5;
      over.lerp(from, fly);
      way.set(sin(b) * all * 0.97, (25 + 6 * sin(b * 2)) * U, cos(b) * all * 0.97);
      way.x += B.off.x; way.z += B.off.z;
      end.lerp(way, fly);
      tight = max(tight, fly);
    }
  } else {
    // What is left of it hangs down him.
    end.copy(over).addScaledVector(DOWN, 16 * U);
    end.x += spring((B.stub ||= { x: 0, v: 0 }), (m.yawRate || 0) * 0.2, 60, 5, dt) * U * 20;
    end.z -= 3 * U * C.pace;
    if (fly > 0) { const b = PI + turning(s - 0.05, SPUN) + 0.7; over.lerp(from, fly); end.lerp(way.set(from.x + sin(b) * all, from.y, from.z + cos(b) * all), fly); }
  }
  lies(p.links.slice(0, n), ropes, all, tight, floor);
  if (B.freed == null) {
    // The staple is to the chain, and the rest of it away.
    const last = p.links[n - 1];
    p.wall.position.copy(end);
    way.copy(end).sub(last.position);
    if (way.lengthSq() < 1e-8) way.set(0, 0, -1);
    way.y *= fly;
    way.normalize().negate();
    // The same side of it down, whichever way that is.
    _s.crossVectors(UP_Y, way).normalize();
    p.wall.quaternion.setFromRotationMatrix(_m.makeBasis(_s, way, _d.crossVectors(_s, way)));
    // It jumps on the flags.
    const hops = C.pace * (B.off.y > 0 ? 0 : 1);
    p.wall.position.y += hops * (0.5 * abs(sin(C.a * 3 + 1)) + 0.4 * abs(sin(C.a * 5))) * U;
    p.wall.rotateZ(0.09 * hops * sin(C.a * 3));
  }
}
/** In a leap: how long the stone has been after him, how far over it is, and how far back again to where it is dragged. */
const thrown = (s, k) => {
  const u = s < 0 ? (k - LEAVES) / (1 - LEAVES) : 1 + s / 0.5;
  return [max(0, u), clamp((u - 0.24) / 0.94, 0, 1) ** 1.5, s > 0.62 ? ramp(0.62, 1.5, s) : 0];
};
/** Where the stone is then: it comes down after him, and before him, on his left, as far off as it will go. Returns how tight the chain is, as for `lies`. */
function follows(B, u, q, back, reach, left) {
  const { over, end } = ropes;
  const low = end.y;
  _t.set(lerp(end.x - B.off.x, over.x - 0.42 * reach, q), low + 44 * U * sin(PI * q ** 1.6), lerp(end.z - B.off.z, over.z + 0.9 * reach, q));
  // Never further from him than it goes; and round by his left side when he has done.
  _d.copy(_t).sub(over);
  if (_d.length() > left) _t.copy(over).addScaledVector(_d.normalize(), left);
  _t.y = max(_t.y, low);
  if (back > 0) _t.set(lerp(_t.x, end.x, back) - 14 * U * sin(PI * back), low, lerp(_t.z, end.z, back));
  end.copy(_t);
  return (1 - max(ramp(0.9, 1, q), back)) * ramp(0, 0.2, u) * (1 + smooth(sin(PI * q)));
}
/** The way it takes, as it is laid: so many points, and how far along each is. */
const WAY = Array.from({ length: 41 }, () => ({ p: new Vector3(), at: 0 }));
/**
 * Lays `list` along the way from the ring to the end, one after another, each as long as the next. It hangs as far between as there is of it to
 * spare, no lower than the floor; `tight`: 1, not at all; 2, it is flung up as far.
 */
function lies(list, { from, over, end }, all, tight, floor) {
  const a = from.distanceTo(over);
  const b = max(1e-4, over.distanceTo(end));
  const low = (0.95 + floor) * U;
  const L = max(b, all - a);
  const deep = sqrt((3 / 16) * (L * L - b * b)) * (1 - tight);
  const N = WAY.length - 1;
  const n = max(1, min(N - 1, Math.round((N * a) / (a + b))));
  WAY.forEach((w, i) => {
    if (i <= n) { w.p.copy(from).lerp(over, i / n); w.p.z -= 0.8 * U * sin((i / n) * PI); } else {
      const q = (i - n) / (N - n);
      w.p.copy(over).lerp(end, q);
      const y = w.p.y - 4 * deep * q * (1 - q);
      // What there is too much of lies about on the floor.
      w.p.x += 0.24 * min(6 * U, max(0, low - y)) * sin(q * 7);
      w.p.y = max(low, y);
    }
    w.at = i ? WAY[i - 1].at + w.p.distanceTo(WAY[i - 1].p) : 0;
  });
  let i = 1;
  const put = (d, o) => {
    while (i < N && WAY[i].at < d) i++;
    const [p, q] = [WAY[i - 1], WAY[i]];
    return o.copy(p.p).lerp(q.p, clamp((d - p.at) / max(1e-6, q.at - p.at), 0, 1));
  };
  _v.copy(from);
  list.forEach((o, k) => {
    put(((k + 1) / list.length) * WAY[N].at, _w);
    o.position.copy(_v);
    _d.copy(_w).sub(_v);
    const long = max(1e-4, _d.length());
    o.scale.set(1, long / (LINK * U), 1);
    o.quaternion.setFromUnitVectors(DOWN, _d.divideScalar(long));
    _v.copy(_w);
  });
}
/** It has parted: what was on the end of it stays where it is. */
function parts(m) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  B.freed = 0;
  m.obj.updateWorldMatrix(true, true);
  B.left = [...p.links.slice(KEEPS), p.wall].map((o) => {
    m.obj.attach(o);
    return { o, at: m.obj.localToWorld(o.position.clone()), q: m.obj.getWorldQuaternion(new Quaternion()).multiply(o.quaternion), high: o === p.wall ? LIES : 0.95 };
  });
  const g = m.game;
  if (!g?.fx?.burst) return;
  const R = B.left[0].at;
  g.fx.burst(R.x, R.y, R.z, SPARKS, 22, 6, 0.1, 0.5);
}
/** For a while it lies there; then it is gone. */
function lets(m, u) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const list = B.left || [...p.links.slice(KEEPS), p.wall].map((o) => ({ o }));
  if (u > LEFT[1]) { for (const { o } of list) o.visible = false; return; }
  const k = m.baseScale || 1;
  m.obj.updateWorldMatrix(true, false);
  m.obj.getWorldQuaternion(_q).invert();
  for (const { o, at: a, q, high } of list) {
    _v.copy(a);
    _v.y = max(m.y + high * U * k, a.y - 9 * u * u);
    o.position.copy(m.obj.worldToLocal(_v));
    o.quaternion.copy(_q).multiply(q);
    o.scale.setScalar(max(0.001, 1 - ramp(LEFT[0], LEFT[1], u)));
  }
}
const LEFT = [2.6, 3.4];

/* ------------------------------------------------------------ what comes off him ------------------------------------------------------------ */

const SPARKS = [0xfff0c0, 0xffc860, 0xff8a2a];
const EARTH = [0x5a5750, 0x45423c, 0x6e6a60, 0x3a3228];
const BREATH = 0xd8dce4;
const from = (m, o, x, y, z) => o.localToWorld(at(_v, x, y, z));
function shows(m, dt, C, { s, blow, k }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const u = C.into ?? 0;
  const big = m.baseScale || 1;
  const howls = blow === 'packhowl' && s != null && s > -0.05 && s < 0.8;
  // His breath stands before him; when he howls it goes up like smoke.
  for (const { R } of monsterEvents(m, 'breath', howls ? 46 : (raging(m) ? 12 : 5) + 5 * C.tired)) {
    from(m, p.jaw, (R() - 0.5) * 2, 0.6, 9);
    _w.set((R() - 0.5) * 0.3, 0.1, 1).transformDirection(p.jaw.matrixWorld);
    const v = howls ? 4 + 3 * R() : 1.1 + R();
    g.fx.emit(_v.x, _v.y, _v.z, _w.x * v, _w.y * v + 0.2, _w.z * v, BREATH, (howls ? 0.05 : 0.035) * big, howls ? 0.9 : 0.6, -0.4);
  }
  // Froth.
  for (const { R } of monsterEvents(m, 'froth', raging(m) ? 9 : 2)) { from(m, p.jaw, R() < 0.5 ? -1.5 : 1.5, 0.4, 5 + R() * 4); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.4, -0.2, (R() - 0.5) * 0.4, 0xf0f0e8, 0.02 * big, 0.6, 9); }
  // The stone on the flags; and in a frenzy, whatever it meets.
  const flies = blow === 'frenzy' && s != null && s > -0.1 && s < SPUN;
  if (B.freed == null) for (const { R } of monsterEvents(m, 'grinds', 26, (C.pace > 0.3 && B.off.y === 0) || (blow === 'kennelrush' && s != null && s > 0 && s < RUNS[1]))) {
    p.wall.getWorldPosition(_v);
    const a = R() * TAU;
    g.fx.emit(_v.x + cos(a) * 0.3 * big * 0.4, m.y + 0.06, _v.z + sin(a) * 0.3 * big * 0.4, cos(a), 0.9 + R() * 1.4, sin(a), R() < 0.3 ? SPARKS[(R() * 3) | 0] : EARTH[(R() * 4) | 0], (0.02 + 0.02 * R()) * big, 0.5, 9);
  }
  for (const { R } of monsterEvents(m, 'whips', 40, flies)) {
    const o = p.links[(R() * (B.freed == null ? LINKS : KEEPS)) | 0];
    o.getWorldPosition(_v);
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 3, R() * 2, (R() - 0.5) * 3, SPARKS[(R() * 3) | 0], 0.03 * big, 0.35, 5);
  }
  // What he rakes out behind him.
  if (blow === 'kennelrush' && s != null) {
    const [n, w] = rake(k);
    for (const { R } of monsterEvents(m, 'rakes', 70, n >= 0 && w > 0.34 && w < 0.72 && s < 0)) {
      p[n ? 'toesR' : 'toesL'].getWorldPosition(_v);
      const a = m.yaw + PI + (R() - 0.5) * 0.7;
      const v = 3 + R() * 4;
      g.fx.emit(_v.x, m.y + 0.08, _v.z, sin(a) * v, 2 + R() * 3, cos(a) * v, EARTH[(R() * 4) | 0], (0.025 + 0.03 * R()) * big, 0.7, 11);
    }
  }
  // Out of his coat, as he shakes himself; and under the collar.
  const shaken = doing(m, 2) * ramp(SHAKES[0], SHAKES[0] + 0.03, u) * (1 - ramp(SHAKES[1], SHAKES[1] + 0.06, u));
  for (const { R } of monsterEvents(m, 'shakes', 90, shaken > 0.5)) {
    const o = [p.head, p.body, p.body, p.hip][(R() * 4) | 0];
    from(m, o, (R() - 0.5) * 12, R() * 12, -3 + (R() - 0.5) * 8);
    const a = R() * TAU;
    g.fx.emit(_v.x, _v.y, _v.z, cos(a) * 3.4, 1 + R() * 2, sin(a) * 3.4, [0x8a857c, 0x5c574e, 0x2e2a2c][(R() * 3) | 0], (0.014 + 0.016 * R()) * big, 0.8, 4);
  }
  for (const { R } of monsterEvents(m, 'scratched', 16, doing(m, 0) * itches(u) > 0.5)) { from(m, p.body, 7 + R(), 16 + R() * 2, 4 + R() * 3); g.fx.emit(_v.x, _v.y, _v.z, 0.6 + R(), -0.2, (R() - 0.5), 0x3a353d, 0.014 * big, 0.9, 1.6); }
  // At the scent.
  for (const { R } of monsterEvents(m, 'sniffs', 7, habitOf(m, 1) > 0.6)) { from(m, p.head, (R() - 0.5) * 2, 5.6, 16); g.fx.emit(_v.x, m.y + 0.08, _v.z, (R() - 0.5) * 1.6, 0.3, (R() - 0.5) * 1.6, 0x8f8a80, 0.02 * big, 0.5, 0.4); }
  if (s == null || s < 0 || m.pounded === m.stateN) return;
  m.pounded = m.stateN;
  if (blow === 'moonleap') for (const h of [p.handL, p.handR]) { h.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 10, 1.4 * big, EARTH[0]); g.fx.burst?.(_v.x, m.y + 0.2, _v.z, EARTH, 14, 5, 0.12, 0.7); }
}

/* ------------------------------------------------------------ the end of him ------------------------------------------------------------ */

/** By seconds: he is down on all fours; he turns round, once; lies down; hears it, and his tail goes; puts down his head; shuts his eyes; and somebody nobody can see opens the collar, takes it off him, and puts it down. */
export const GRIM_DONE = { drops: 0.5, turns: [0.5, 2.0], lies: [1.94, 2.6], hears: [2.6, 2.74, 3.06, 3.2], head: [3.1, 3.5], shuts: [3.4, 3.9], opens: [3.86, 4.08], taken: [4.06, 4.86], gone: 5.4 };
const DONE = GRIM_DONE;
const RESTS = stance({ lean: 1.3, twist: 0, tip: 1.24, crouch: 0.7, two: 1, x0: -0.1, z0: 0.38, x1: 0.1, z1: 0.38, hx: 0, jaw: 0 }, FOURS);
/** How many times each foot is taken up in going once round. */
const STEPS = 6;
/** One of his feet, as he goes round over it: how far round it has been left behind, and how high it is. */
function stepsRound(round, o) {
  const f = (((round / TAU) * STEPS + o) % 1 + 1) % 1;
  const a = (0.62 * TAU) / STEPS / 2;
  return f < 0.62 ? [lerp(a, -a, f / 0.62), 0] : [lerp(-a, a, smooth((f - 0.62) / 0.38)), sin(((f - 0.62) / 0.38) * PI)];
}
export function settles(m, dt, u, side = 1) {
  const { root, parts: p, walk: W, fighter: F } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  m.lasts = DONE.gone + 0.9;
  const first = !m.settling;
  const D = (m.settling ||= { spin: B.spin, off: B.off.clone(), R: monsterDice(m, 'settles', 0) });
  if (first && B.freed == null) { if (B.was == null) B.freed = 99; else parts(m); }
  const down = ramp(0.04, DONE.drops, u);
  const goes = smooth(clamp((u - DONE.turns[0]) / (DONE.turns[1] - DONE.turns[0]), 0, 1));
  const round = side * TAU * goes;
  const lie = ramp(...DONE.lies, u);
  const heard = ramp(DONE.hears[0], DONE.hears[1], u) * (1 - ramp(DONE.hears[2], DONE.hears[3], u));
  const rests = ramp(...DONE.head, u);
  const turns = sin(clamp((u - DONE.turns[0]) / (DONE.turns[1] - DONE.turns[0]), 0, 1) * PI);
  root.position.set(0, 0, 0);
  root.rotation.set(0, round, 0);
  const T = mix(mix(GRIMMAUL_KIND.stagger, FOURS, down), RESTS, lie);
  T.hx += 0.36 * (1 - lie) * down + 0.9 * rests - 0.3 * heard;
  T.hy = side * 0.55 * turns;
  T.hz = 0.3 * heard;
  T.twist += side * 0.1 * turns;
  // Nothing that struck him moves him any more.
  m.avx = m.avz = 0;
  const C = poseFighter(m, dt, T, { t, hk: 0, look: 0, rate: 13, calm: 0, breaths: 1.1 });
  C.hk = 0;
  const { sp } = m.fighting;
  B.spin = D.spin * (1 - ramp(0, 0.2, u));
  B.off.copy(D.off).multiplyScalar(1 - ramp(0, 0.3, u));
  F.base.position.add(B.off);

  /* His feet, which he takes up one after another; and then under him. */
  const tip = p.hip.rotation.x;
  W.legs.forEach((L, i) => {
    L.lean = -1.12 * lie;
    L.tilt = tip;
    const [a, h] = stepsRound(round * side, i ? 0.5 : 0);
    places(m, i, (sp[`x${i}`]) * H, sp[`z${i}`] * H, side * a * (1 - lie), h * 4.6 * turns);
  });
  for (const [k, q, o] of [['R', 1, 0.24], ['L', -1, 0.74]]) {
    const [a, h] = stepsRound(round * side, o);
    const [round0, high, out] = q > 0 ? [sp.rb, sp.rr, sp.ra] : [sp.sp, sp.sy, sp.sr];
    at(_t, lerp(q * sin(round0) * out * 10, q * lerp(PAWS.x, 5.2, lie), down), lerp(max(0.24, high) * 10, 2.2, down) + 6 * h * turns, lerp(cos(round0) * out * 10, lerp(PAWS.z, 27, lie), down));
    _t.applyAxisAngle(UP_Y, side * a * (1 - lie));
    const roll = 1.2 * h * turns;
    layHand(m, k, _t, _d.set(-q * 0.1 * lie, -sin(roll), cos(roll)), _w.set(0, -cos(roll), -sin(roll)), max(down, clamp(sp.two, 0, 1)), PAD_AT, lerp(0.25, 0.1, lie));
  }

  /* His head on his paws; his tail, once more; his eyes. */
  p.head.rotation.x -= 0.42 * down * (1 - lie);
  p.jaw.rotation.x *= 1 - lie;
  const thump = heard * max(0, sin((u - DONE.hears[1]) * 19));
  p.tail.forEach((o, i) => swing(m, `tail${i}`, o, dt, { x: ([lerp(0.9, 1.34, lie) - tip + 0.6 * thump, 0.2 * (1 - lie) + 0.03, 0.16 * (1 - lie), 0.2 * (1 - lie)][i]), z: side * (0.16 + 0.3 * lie) * (i ? 1 : 0.6) * (0.4 + 0.6 * lie) + 0.1 * sin(t * 1.3 - i) * (1 - lie), stiff: 150, damp: 15 }));
  [p.earL, p.earR].forEach((o, i) => { o.rotation.x += 0.3 * heard - 0.5 * rests; o.rotation.z += (i ? 1 : -1) * 0.3 * rests; });
  p.lids.rotation.x = lerp(LID.open, LID.shut, max(0.45 * rests, ramp(...DONE.shuts, u)));
  lights(m.model.fire, 0.9 * (1 - 0.94 * ramp(...DONE.shuts, u)));

  /* And nobody has him on a chain. */
  const open = ramp(...DONE.opens, u);
  const swung = open + 0.12 * sin(open * PI * 3) * (1 - open);
  p.collarL.rotation.set(COLLAR.tilt, -0.9 * swung, 0, 'YXZ');
  p.collarR.rotation.set(COLLAR.tilt, 0.9 * swung, 0, 'YXZ');
  for (const c of [p.collarL, p.collarR]) c.position.set(...COLLAR_AT).multiplyScalar(U);
  const took = clamp((u - DONE.taken[0]) / (DONE.taken[1] - DONE.taken[0]), 0, 1);
  if (took > 0) for (const c of [p.collarL, p.collarR]) offHim(m, c, took, c === p.collarL ? -0.9 : 0.9);
  if (B.freed != null) { B.freed += dt; lets(m, B.freed); }
  const { from: a0, over, end } = ropes;
  on(m, p.collarL, a0, ...COLLAR.ring);
  on(m, p.body, over, -9.6, 10, 0);
  over.y = max(over.y, 1.4 * U);
  end.set(over.x - 3 * U, 1.2 * U, over.z - 12 * U);
  over.lerp(at(_t, FELL[0] + 1, 1.2, FELL[2] - 6), took);
  end.lerp(at(_t, FELL[0] - 9, 1.2, FELL[2] - 17), took);
  lies(p.links.slice(0, KEEPS), ropes, KEEPS * LINK * U, 0, 0);
  if (took >= 0.98 && !D.clinks) {
    D.clinks = true;
    on(m, root, _v, FELL[0], 0.6, FELL[2] + 7);
    root.localToWorld(_v);
    m.game?.fx?.burst?.(_v.x, _v.y, _v.z, SPARKS, 8, 2.4, 0.06, 0.4);
  }
  for (const { R } of monsterEvents(m, 'breath', 4, u < DONE.shuts[1])) { if (!m.game?.fx?.emit) break; from(m, p.jaw, (R() - 0.5) * 2, 0.6, 9); m.game.fx.emit(_v.x, _v.y, _v.z, sin(m.yaw) * 0.6, 0.3, cos(m.yaw) * 0.6, BREATH, 0.035 * (m.baseScale || 1), 0.8, -0.4); }
}
/** Where the collar comes to lie, the hinge of it: on the floor, on his left. */
const FELL = [-23, 2.2, 15];
/** A half of the collar, as it is lifted off his neck and over his head and let go of just above the floor; `open`: how far that half has swung. */
function offHim(m, c, k, open) {
  placeOf(c.parent, m.model.root, _m);
  c.updateMatrix();
  _o.multiplyMatrices(_m, c.matrix).decompose(_v, _q, _s);
  _t.copy(_v).lerp(at(_w, ...FELL), smooth(k)).add(at(_w, 0, 9 * sin(min(1, k / 0.9) * PI) + 2.4 * smooth(min(1, k / 0.6)) * (1 - clamp((k - 0.88) / 0.1, 0, 1) ** 2), 0));
  _q.slerp(_r2.setFromEuler(_e.set(0, open - 0.7, 0)), smooth(k));
  _o.compose(_t, _q, _s.set(1, 1, 1));
  _m.invert().multiply(_o).decompose(c.position, c.quaternion, _s);
}
/** Hind foot `i` flat on its toes at (x, z) from where it rests, all of it turned `a` about the middle of him, `h` units off the floor. */
function places(m, i, x, z, a, h) {
  const L = m.model.walk.legs[i];
  const [c, n] = [cos(a), sin(a)];
  const [X0, Z0] = [L.rest.x + x * U, L.rest.z + z * U];
  poseFoot(m.model, i, X0 * c + Z0 * n - L.rest.x, h * U, Z0 * c - X0 * n - L.rest.z, 0.04 * h);
}

const LOOK = {
  unit: U, bones: GRIM_BONES, burns: true, fists: true, jaw: JAW, toes: TOES, kind: GRIMMAUL_KIND, held: null, skirts: 'skirts', skirtTop: -1,
  hem: { stiff: 60, damp: 6, wide: 0.2, behind: true }, gait: { stride: 1, lift: 0.15, swing: 0.7, wide: 0.02, round: 0.6, hang: 0.15 },
  extra(p, hang) {
    const root = p.hip.parent;
    p.hip.rotation.order = 'YXZ';
    p.lids = hang(p.head, LID_AT, 'lids');
    for (const [k, s] of [['R', 1], ['L', -1]]) {
      p[`ear${k}`] = hang(p.head, [EAR[0] * s, EAR[1], EAR[2]], `ear${k}`);
      p[`collar${k}`] = hang(p.body, COLLAR_AT, `collar${k}`);
      p[`collar${k}`].rotation.x = COLLAR.tilt;
    }
    p.tail = [];
    TAIL.forEach((_, i) => p.tail.push(hang(i ? p.tail[i - 1] : p.hip, i ? [0, -TAIL[i - 1], 0] : TAIL_AT, `tail${i}`)));
    p.links = Array.from({ length: LINKS }, () => hang(root, [0, 0, 0], 'chain'));
    p.wall = hang(root, [0, 0, 0], 'wall');
    // He fights with his hands: the ribbon behind a stroke comes off his claws (src/entities/strikeFx.js).
    p.strikers = [p.handR, p.handL].map((node) => ({ node, kind: 'claw' }));
  },
};
export function buildGrimmaul() {
  const model = buildMan(grimmaulForm(), LOOK);
  model.fire.toneMapped = false;
  // For a picture of him as he is built: his tail, his eyes, and his chain as it lies.
  const p = model.parts;
  const still = { model, obj: model.root, t: 0, phase: 0, state: 'stand', baseScale: 1, avx: 0, avz: 0, yaw: 0, hp: 1, maxHp: 1 };
  const C = { a: 0, pace: 0, still: 1, what: 0, into: 0, hk: 0, tired: 0, breath: 0, W: model.walk };
  p.lids.rotation.x = LID.open;
  still.fighting = { sp: { ...CALM }, habit: 0 };
  for (let i = 0; i < 40; i++) wags(still, 0.1, C, { s: null });
  drags(still, 0.1, C, { s: null });
  return model;
}
