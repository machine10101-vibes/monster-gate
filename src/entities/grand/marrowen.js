import { Euler, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { after, bendy, ripple, rippling } from '../adrift.js';
import { clamp, lerp, ramp, smooth, soon } from '../beastMoves.js';
import { lights } from '../bossFire.js';
import { clock } from '../elfRig.js';
import { dropHeld, placeOf, poseFighter } from '../fighterMoves.js';
import { placed } from '../handTo.js';
import { looseChain, swingChain } from '../looseChain.js';
import { buildMan, poseMan, stance } from '../man.js';
import { many } from '../manyLegs.js';
import { monsterDice } from '../monsterDice.js';
import { mix } from '../tornBlock.js';
import { armTo, closeOn, turnedAs } from './bladeArms.js';
import { along } from './fighterBody.js';
import { place, shaftsAt } from './longbow.js';
import { BEADS, CENSER, CROSIER, CUFF, HEM, LINK, MARROWEN_BONES, MARROWEN_U, NAIL, NAILS, marrowenForm } from './marrowenForm.js';

/**
 * How Abbess Marrowen, the Blood Abbess, goes about it (her body is src/entities/grand/marrowenForm.js; what she does to the chapel is
 * src/entities/grand/bosses/bloodabbess.js).
 *
 * She does not touch the floor. Whatever it is that has her, has her by the crown of the head: that goes where she is going, and the rest of her comes after it as a thing
 * does that is hung up, and swings a little when it stops. She goes no faster for that and no slower, as though she were being carried in a procession. What runs off her
 * feet stands under her, and follows. Her eyes are shut, and are open while she strikes.
 *
 * Left alone she takes up the end of her beads and puts it to her lips; she lets herself down until one toe is on the floor, and has it away again; she gets one of the nails half
 * out, and thinks better of it; and she writes a blessing on the air, and it runs. Struck down, she is let go of. Her feet are on the floor, and she stands there and looks at them;
 * and then it is not a floor.
 */
const { atan2, ceil, cos, exp, floor, hypot, max, min, PI, sin, sqrt } = Math;
const TAU = PI * 2;
const U = MARROWEN_U;
const B0 = MARROWEN_BONES;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));

/* ------------------------------------------------------------ how she holds herself ------------------------------------------------------------ */

const CALM = stance({ hx: 0.14, rx: -0.22, ry: -0.5, rz: 0.78, re: -0.62, lx: -0.72, lz: 0.32, le: -2.02 });
const UP = stance({ lean: 0.04, twist: 0.12, hx: 0.06, rx: -0.4, ry: -0.4, rz: 0.84, re: -0.6, lx: -0.9, lz: 0.4, le: -1.75 }, CALM);
const STRUCK = stance({ lean: -0.2, twist: 0.2, roll: 0.12, hx: -0.4, hz: 0.24, rx: -0.9, rz: 0.9, re: -0.3, lx: -0.7, lz: 1, le: -0.6 }, UP);

/** Both hands to it; and leaned out against the weight of that, all the way round. */
const LIFTS = stance({ lean: -0.06, twist: 0.1, hx: 0, rx: -1.7, rz: 0.1, re: -0.9, lx: -1.5, lz: 0.1, le: -1 }, UP);
const WHIRLS = stance({ lean: -0.3, tip: -0.1, twist: 0, hx: 0.16, rx: -2.1, rz: -0.04, re: -0.24, lx: -1.6, lz: 0, le: -0.8 }, UP);
/** Out of her sleeve; down the nave with it; along the lines; and the last one she says aloud. */
const DRAWS = stance({ lean: 0.06, twist: 0.5, turn: 0.2, hx: 0.34, hy: -0.2, rx: -0.3, rz: 0.7, re: -0.8, lx: -0.7, ly: -0.5, lz: -0.2, le: -1.9 }, UP);
const FLINGS = stance({ lean: 0.24, twist: -0.5, turn: -0.2, hx: 0.06, hy: 0.3, rx: -0.2, rz: 0.8, re: -0.6, lx: -0.86, ly: 0, lz: 0.06, le: -0.1 }, UP);
const READS = stance({ lean: 0.08, twist: -0.16, hx: 0.36, hy: 0.04, rx: -0.5, rz: 0.66, re: -0.8, lx: -1.12, lz: 0.06, le: -0.4 }, UP);
const CRIES = stance({ lean: -0.2, twist: 0.1, hx: -0.42, rx: -1.3, rz: 0.66, re: -0.5, lx: -2.3, lz: 0.5, le: -0.2 }, UP);
/** It fills her hand; it is held up over them; and given. */
const FILLS = stance({ lean: 0.04, hx: 0.4, hy: -0.16, rx: -0.5, rz: 0.66, re: -0.7, lx: -0.9, lz: 0.1, le: -1.2 }, UP);
const POURS = stance({ lean: -0.16, twist: -0.1, hx: -0.4, hy: -0.1, rx: -0.4, rz: 0.86, re: -0.5, lx: -2.3, lz: 0.34, le: -0.34 }, UP);
const GIVES = stance({ lean: 0.24, twist: 0.12, hx: 0.36, rx: -0.6, rz: 0.96, re: -0.5, lx: -0.96, lz: 1.06, le: -0.14 }, UP);
/** Up for the rope; down on it with all there is of her; and it takes her up. */
const REACHES = stance({ lean: -0.1, twist: 0.1, hx: -0.5, hy: -0.06, rx: -0.4, rz: 0.56, re: -0.8, lx: -2.95, lz: -0.02, le: -0.12 }, UP);
const HAULS = stance({ lean: 0.2, twist: 0.06, hx: 0.24, rx: -0.4, rz: 0.6, re: -0.8, lx: -1.7, lz: 0, le: -1.5 }, UP);
const RISES = stance({ lean: -0.12, twist: 0.12, hx: -0.44, rx: -0.2, rz: 0.7, re: -0.7, lx: -3.02, lz: -0.02, le: -0.05 }, UP);
const RINGS = stance({ lean: 0.34, tip: 0.06, twist: -0.04, hx: 0.3, rx: -0.3, rz: 0.8, re: -0.7, lx: -1.15, lz: 0, le: -1.35 }, UP);
/** Her head down, and her hands; and wide; and there they go. */
const BOWS = stance({ lean: 0.24, hx: 0.56, rx: -0.9, rz: 0.24, re: -1.1, lx: -0.9, lz: 0, le: -2.1 }, UP);
const OPENS = stance({ lean: -0.24, hx: -0.46, rx: -0.34, rz: 1.5, re: -0.24, lx: -0.34, lz: 1.56, le: -0.2 }, UP);
const SENDS = stance({ lean: 0.3, hx: 0.12, rx: -1, rz: 1, re: -0.2, lx: -1, lz: 1.06, le: -0.1 }, UP);
/** She is standing on something; she looks to see what; and that is that. */
const LANDS = stance({ lean: 0.12, hx: 0.2, rx: -0.5, rz: 0.9, re: -0.5, lx: -0.5, lz: 0.9, le: -0.5 }, UP);
const LOOKS = stance({ lean: 0.1, hx: 0.62, rx: -0.26, rz: 0.34, re: -0.5, lx: -0.26, lz: 0.34, le: -0.5 }, UP);
const FOLDS = stance({ lean: 0, hx: 0.16, rx: -0.6, rz: 0.1, re: -1.4, lx: -0.6, lz: 0.1, le: -1.4 }, UP);

/**
 * And what is not a man's. `up`: how much higher than she hangs, in units. `sx` how far the top of her crosier is leaned out before her, `sz` out from her, `sy` how far the crook of it is
 * turned away from the front. `both`: her other hand is on it. `run`: how much chain is out; `hers`: how far the censer goes where she sends it (`far` from her, `low` over the floor), and not where it would.
 * `spin`: how far round she has gone. `eyes`: 1 open. `nails`: how much of them is where they belong. `wide` how far her skirts stand out.
 */
const REST = { up: 0, sx: 0, sy: 1.1, sz: 0.1, both: 0, run: 6, hers: 0, far: 20, low: 40, spin: 0, eyes: 0, nails: 1, wide: 0, grasp: 0 };
export const SWINGS = { far: 80, low: 17 };
const ROUND = [-0.55, 0.55];
/** Once round before the landing, and once after: at the landing it is before her, and at its fastest. */
export const spun = (s) => { const q = clamp((s - ROUND[0]) / (ROUND[1] - ROUND[0]), 0, 1); return 2 * TAU * (q * q * (3 - 2 * q)); };
const OUTRUN = { sx: 1, sy: 0, sz: 0, both: 1 };
export const MOVES = {
  censer: {
    wind: 0.95, hand: [[-9, 'bless'], [-0.8, 'holds'], [0.86, 'bless']],
    rows: [[-0.95, null], [-0.6, LIFTS], [-0.3, WHIRLS], [0.42, WHIRLS], [0.7, LIFTS], [1.15, null]],
    more: [
      [-0.95, null], [-0.62, { up: 3, sx: 0.5, sy: 0.2, sz: 0, both: 1, run: 10 }], [-0.34, { ...OUTRUN, up: 5, run: 16, hers: 1, far: 46, low: 26, wide: 0.4 }], [-0.1, { ...OUTRUN, up: 5, run: 28, hers: 1, ...SWINGS, wide: 0.9, eyes: 1 }],
      [0.24, { ...OUTRUN, up: 4, run: 28, hers: 1, ...SWINGS, wide: 0.9, eyes: 1 }], [0.52, { ...OUTRUN, sx: 0.8, up: 3, run: 20, hers: 1, far: 50, low: 24, wide: 0.5, eyes: 1 }], [0.72, { sx: 0.4, sy: 0.2, sz: 0, both: 1, up: 1, run: 12, eyes: 0 }], [1.15, null],
    ],
  },
  litany: {
    wind: 1.15, hand: [[-9, 'bless'], [-0.96, 'holds'], [-0.04, 'handL'], [0.9, 'bless']],
    rows: [[-1.15, null], [-0.78, DRAWS], [-0.54, FLINGS, 'in'], [-0.38, READS], [-0.1, READS], [0, CRIES, 'in'], [0.52, CRIES], [1.2, null]],
    more: [[-1.15, null], [-0.54, { up: 1 }], [-0.1, { up: 3, sz: 0.1 }], [0, { up: 8, sz: 0.24, eyes: 1, wide: 0.24 }], [0.52, { up: 7, sz: 0.2, eyes: 1 }], [1.2, null]],
  },
  communion: {
    wind: 1.2, hand: [[-9, 'bless'], [-1.02, 'handL'], [0.94, 'bless']],
    rows: [[-1.2, null], [-0.84, FILLS], [-0.5, POURS], [-0.1, POURS], [0, GIVES, 'in'], [0.5, GIVES], [1.2, null]],
    more: [[-1.2, null], [-0.84, { up: 1, sz: 0.1 }], [-0.5, { up: 8, sz: 0.16 }], [-0.1, { up: 9, sz: 0.16 }], [0, { up: 0, sz: 0.3, eyes: 1, wide: 0.3 }, 'in'], [0.5, { up: 1, sz: 0.24, eyes: 1 }], [1.2, null]],
  },
  vesperbell: {
    wind: 1.25, hand: [[-9, 'bless'], [-1.06, 'handL'], [-0.86, 'holds'], [0.86, 'bless']],
    rows: [[-1.25, null], [-0.86, REACHES], [-0.62, HAULS, 'in'], [-0.26, RISES], [-0.14, RISES], [0, RINGS, 'in'], [0.1, RINGS], [0.42, RISES], [0.7, HAULS], [1.25, null]],
    more: [
      [-1.25, null], [-0.86, { up: 5, grasp: 1 }], [-0.62, { up: 0, grasp: 1 }, 'in'], [-0.22, { up: 24, grasp: 1, sz: 0.14 }], [-0.14, { up: 25, grasp: 1, sz: 0.14 }], [0, { up: -1, grasp: 1, sz: 0.3, eyes: 1, wide: 0.7 }, 'in'], [0.08, { up: -1, grasp: 1, sz: 0.3, eyes: 1, wide: 0.6 }],
      [0.42, { up: 20, grasp: 1, sz: 0.1, eyes: 1 }], [0.7, { up: 7, grasp: 1 }], [1.25, null],
    ],
  },
  ninewounds: {
    wind: 1.15, hand: [[-9, 'bless'], [-1, 'handL'], [1, 'bless']],
    rows: [[-1.15, null], [-0.76, BOWS], [-0.3, OPENS], [-0.08, OPENS], [0, SENDS, 'in'], [0.44, SENDS], [1.2, null]],
    more: [[-1.15, null], [-0.76, { up: 0, nails: 0.6 }], [-0.64, { up: 1, nails: 0 }], [-0.3, { up: 9, sz: 0.24, nails: 0 }], [-0.08, { up: 11, sz: 0.3, nails: 0, wide: 0.2 }], [0, { up: 1, sz: 0.4, nails: 0, eyes: 1, wide: 0.8 }, 'in'], [0.44, { up: 2, sz: 0.3, nails: 0, eyes: 1, wide: 0.2 }], [0.9, { nails: 0 }], [1.06, { nails: 1 }], [1.2, null]],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];

/* ------------------------------------------------------------ left to herself, by how far into it she is, 0 to 1 ------------------------------------------------------------ */

/** The end of her beads, that has come up to her lips. */
const lifts = within(0.05, 0.28, 0.7, 0.9);
const kisses = within(0.36, 0.46, 0.56, 0.66);
/** Down; and it is as cold as it ever was; and up. */
export const TOE = { down: [0.08, 0.44], at: 0.46, up: [0.46, 0.53], calm: [0.6, 0.94] };
const sinks = (u) => ramp(...TOE.down, u) * (1 - ramp(...TOE.up, u));
const starts = (u) => ramp(...TOE.up, u) * (1 - ramp(...TOE.calm, u));
/** Hand to it; out it comes, as far as that; and in again. */
const takes = within(0.05, 0.24, 0.76, 0.92);
const drawn = within(0.3, 0.5, 0.62, 0.69);
/** Down, and across, and round; and it runs. */
export const WRITES = { from: 0.14, to: 0.62, runs: [0.7, 0.88] };
const writes = within(0.04, 0.16, 0.66, 0.84);
const STROKES = [
  Array.from({ length: 13 }, (_, i) => [0, 9 - i * 1.4]),
  Array.from({ length: 11 }, (_, i) => [-6.5 + i * 1.3, 2.4]),
  Array.from({ length: 20 }, (_, i) => [4.4 * sin((i * TAU) / 19), 2.4 + 4.4 * cos((i * TAU) / 19)]),
];
const SIGN = STROKES.flat();
/** Her finger is lifted from the end of one to where the next begins, and that is as long as six of them. */
const WHEN = STROKES.flatMap((l, k) => l.map((_, i) => i + STROKES.slice(0, k).reduce((n, q) => n + q.length + 5, 0)));

export const MARROWEN_KIND = {
  calm: CALM, up: UP,
  poses: { LIFTS, WHIRLS, DRAWS, FLINGS, READS, CRIES, FILLS, POURS, GIVES, REACHES, HAULS, RISES, RINGS, BOWS, OPENS, SENDS, LANDS, LOOKS, FOLDS, STRUCK },
  run: { lean: 0.02, hx: 0.02, rx: -0.5 },
  habits: [
    ({ into: u }) => { const [k, q] = [lifts(u), kisses(u)]; return { hx: 0.14 + 0.2 * k + 0.16 * q, hy: -0.1 * k, lean: 0.05 * k }; },
    ({ into: u }) => { const [k, q] = [sinks(u), starts(u)]; return { hx: 0.14 + 0.42 * k - 0.5 * q, hy: 0.1 * k, lean: 0.06 * k - 0.16 * q, lx: lerp(-0.72, -0.5, k) - 0.24 * q, lz: 0.32 + 0.5 * k - 0.5 * q, le: lerp(-2.02, -0.9, k) - 1.1 * q, rz: 0.78 + 0.1 * k }; },
    ({ into: u }) => { const [k, q] = [takes(u), drawn(u)]; return { hx: 0.14 + 0.1 * k + 0.12 * q, hy: -0.16 * k, hz: 0.2 * k + 0.1 * q, lean: 0.03 * q, twist: 0.1 * k }; },
    ({ into: u }) => { const k = writes(u); return { hx: 0.14 - 0.1 * k, lean: 0.05 * k, twist: 0.14 * k }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, o]) => [k, [UP, UP, { hold: overAt(o), back: 0 }]])),
  stagger: STRUCK,
  beat: { breaths: 0.4, every: 8.6, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const B = bodyOf(m);
    const own = habitsOf(m);
    const u = C.into ?? 0;
    const O = s != null ? MOVES[blow] : null;
    // (Its windup may be shorter in a rage: what is written for before the landing is squeezed as her poses are.)
    const w = O && s < 0 ? (s * O.wind) / wind : s;
    const want = O ? along(O.more, REST, s, wind, O.wind) : { ...REST };
    const calm = !O && C.what != null && /^(idle|wander)$/.test(m.state || 'idle');
    let hand = O ? shaftsAt(O.hand, w)[1] : 'bless';
    if (O && blow === 'censer') want.spin = spun(w);
    if (calm) {
      want.up += -6.1 * own[1] * sinks(u) + 6.6 * own[1] * starts(u);
      want.eyes = own[1] * starts(u) > 0.4 && u < 0.72 ? 1 : 0;
      if (own[0] * lifts(u) > 0.08 || own[2] * takes(u) > 0.2) hand = 'holds';
      if (own[1] * (sinks(u) + starts(u)) > 0.3) hand = 'handL';
    }
    if (m.state === 'stagger') want.eyes = 1;
    if (m.raging) want.eyes = 1;
    const now = (B.now ||= { ...want });
    for (const q in REST) now[q] += (want[q] - now[q]) * (O || B.was ? soon(dt, 60) : soon(dt, own[1] * starts(u) > 0.1 ? 30 : 7));
    now.spin = want.spin;
    B.was = O ? 0.12 : max(0, (B.was || 0) - dt);
    hers(m, dt, C, { ...now, s, w, blow, O, own, u, hand, calm });
  },
  fall: { gone: 5 },
};
/** How far she has gone over to each of her habits: all of the way, for as long as she is at it at all. */
const habitsOf = (m) => MARROWEN_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, (m.fighting.habit || 0) * 6) : 0));
const bodyOf = (m) => (m.marrowen ||= { on: {}, bob: null, smoke: [], lets: 0 });

/* ------------------------------------------------------------ places and ways ------------------------------------------------------------ */

const [_v, _w, _a, _b, _c, _d, _h, _p, _s] = Array.from({ length: 9 }, () => new Vector3());
const _m = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _e = new Euler();
const ONE = new Vector3(1, 1, 1);
const DOWN = new Vector3(0, -1, 0);
const TOP = new Vector3(0, 1, 0);
const LIMB = [B0.arm * U, B0.wrist * U];
const units = (v, x, y, z) => v.set(x * U, y * U, z * U);
const at = (m, o, v, x, y, z) => placed(m, o, v, x * U, y * U, z * U);
const AWAY = new Matrix4().makeScale(1e-4, 1e-4, 1e-4).setPosition(0, 1.2, 0);
const facing = (m) => m.vyaw ?? m.yaw ?? 0;
/** From the model into the world, and back. */
const abroad = (m, v) => { const [k, a] = [m.baseScale || 1, facing(m)]; const [x, z] = [v.x * k, v.z * k]; return v.set((m.x || 0) + x * cos(a) + z * sin(a), (m.y || 0) + v.y * k, (m.z || 0) - x * sin(a) + z * cos(a)); };
const home = (m, v) => { const [k, a] = [m.baseScale || 1, facing(m)]; const [x, z] = [(v.x - (m.x || 0)) / k, (v.z - (m.z || 0)) / k]; return v.set(x * cos(a) - z * sin(a), (v.y - (m.y || 0)) / k, x * sin(a) + z * cos(a)); };
/** Puts one of many on the floor of the hall, by the world's metres. */
export function laid(m, meshes, i, x, y, z, yaw, sx, sy, sz) {
  const k = m.baseScale || 1;
  home(m, _p.set(x, y, z));
  place(meshes, i, _m.compose(_p, _q.setFromAxisAngle(TOP, yaw - facing(m)), _s.set(sx / k, sy / k, sz / k)));
}
export const cleared = (meshes, from = 0) => { for (let i = from; i < meshes[0].count; i++) place(meshes, i, AWAY); };

/* ------------------------------------------------------------ how she hangs ------------------------------------------------------------ */

/** The crown of her head, over her hips: she turns about that. */
const CROWN = 25;
function hangs(m, dt, C, now) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const { pace } = C;
  const a = facing(m);
  const h = p.hip;
  const quiet = now.O ? 0.3 : 1;
  const f = clamp(((m.avx || 0) * sin(a) + (m.avz || 0) * cos(a)) / 3.5, -1.2, 1.6);
  const l = clamp(((m.avx || 0) * cos(a) - (m.avz || 0) * sin(a)) / 3.5, -1.2, 1.2);
  // Struck, she swings from it.
  const hurt = clamp(C.hk || 0, 0, 1);
  const [hf, hs] = m.flashDir ? [m.flashDir.x * sin(a) + m.flashDir.z * cos(a), m.flashDir.x * cos(a) - m.flashDir.z * sin(a)] : [-1, 0];
  B.f = after(B.on, 'f', 0.2 * f - 0.62 * hurt * hf, 17, 2.7, dt);
  B.l = after(B.on, 'l', -0.16 * l + 0.62 * hurt * hs, 17, 2.7, dt);
  const beat = pace * quiet;
  const tip = B.f + 0.018 * sin(T * 0.83) * quiet;
  const roll = B.l + (0.016 * sin(T * 0.61 + 1)) * quiet + 0.045 * beat * sin(C.a);
  // As those do who carry something between them, in step.
  const rise = 0.9 * sin(T * 0.72) * quiet + 1.1 * beat * Math.abs(sin(C.a)) - 0.5 * beat;
  B.lifted = now.up + rise;
  h.position.y += U * (B.lifted + CROWN * (2 - cos(tip) - cos(roll)));
  h.position.z -= U * CROWN * sin(tip);
  h.position.x += U * (CROWN * sin(roll) + 0.7 * beat * sin(C.a));
  h.rotation.x += tip;
  h.rotation.z += roll;
  h.rotation.y += now.spin + 0.07 * sin(T * 0.37 + 2) * quiet;
  p.head.rotation.x -= 0.75 * tip;
  p.head.rotation.z -= 0.75 * roll;
  B.turned = after(B.on, 'y', clamp((m.yawRate || 0) * 0.3, -1, 1), 24, 5, dt);
}
/** One foot is over the other, as they were put; and the toes are down. */
function feet(m, C, now, stands = 0) {
  const { walk: W } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const reach = now.own ? now.own[1] * sinks(now.u) : 0;
  const drag = 0.24 * (B.f || 0) + 0.02 * sin(T * 0.9);
  W.legs.forEach((L, i) => {
    // (The one that goes to see how the water is comes a little before the other.)
    const [x, z, knee, toes] = i ? [0.03, -0.085, 0.06, 0.98] : [-0.1 - 0.16 * reach, 0.09, 0.12, 1.02 + 0.2 * reach];
    const shy = i ? 0.24 * reach : 0;
    const k = 1 - stands;
    L.hip.rotation.set((x + drag - 0.2 * shy) * k, 0, z * k + (i ? 0.02 : -0.02) * stands);
    L.knee.rotation.set((knee + shy + 0.4 * max(0, B.f || 0)) * k + 0.04 * stands, 0, 0);
    L.foot.rotation.set(toes * k + 0.04 * sin(T * 0.7 + i) * k, 0, 0);
  });
}

/* ------------------------------------------------------------ what she wears ------------------------------------------------------------ */

const upTo = (v) => clamp(v, 0, 1);
const round = (x, z, by, out) => { const r = max(0.1, hypot(x, z)); out[0] = (x / r) * by; out[2] = (z / r) * by; };
const SKIRT_BENDS = (() => {
  const h = (y) => upTo((-2 - y) / 34);
  return [(x, y, z, out) => { out[2] = 10 * h(y) ** 1.5; }, (x, y, z, out) => { out[0] = 10 * h(y) ** 1.5; }, (x, y, z, out) => { round(x, z, 10 * h(y) ** 1.3, out); out[1] = 3 * h(y); }, ...rippling((x, y, z, out) => { round(x, z, h(y) ** 1.4, out); return 3 * atan2(x, z) - 3 * h(y); })];
})();
const VEIL_BENDS = (() => {
  const h = (y) => upTo((3 - y) / 30);
  return [(x, y, z, out) => { out[2] = 10 * h(y) ** 1.2; }, (x, y, z, out) => { out[0] = 10 * h(y) ** 1.2; }, ...rippling((x, y, z, out) => { out[2] = h(y); return -6 * h(y) + 0.14 * x; })];
})();
const SLEEVE_BENDS = (() => {
  const h = (y) => upTo((CUFF.top - y) / (CUFF.top - CUFF.low));
  return [(x, y, z, out) => { out[2] = 6 * h(y) ** 1.4; }, (x, y, z, out) => { out[0] = 6 * h(y) ** 1.4; }, (x, y, z, out) => { out[1] = 6 * h(y); out[2] = -2 * h(y); }, ...rippling((x, y, z, out) => { out[2] = h(y); return -4 * h(y); })];
})();

function cloth(m, dt, C, now) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const J = B.on;
  const spins = now.O && now.blow === 'censer' ? 1 - Math.abs(2 * clamp((now.w - ROUND[0]) / (ROUND[1] - ROUND[0]), 0, 1) - 1) : 0;
  const rise = dt > 0 && B.high != null ? clamp((p.hip.position.y / U - B.high) / dt / 60, -1.4, 1.4) : 0;
  B.high = p.hip.position.y / U;
  B.r = after(J, 'r', rise, 40, 7, dt);
  /* Her skirts come after her feet, and stand out when she comes down, or round. */
  const gz = clamp(after(J, 'gz', -0.7 * B.f, 20, 4.4, dt), -0.8, 0.8);
  const gx = clamp(after(J, 'gx', 0.7 * B.l - 0.24 * B.turned, 20, 4.4, dt), -0.8, 0.8);
  const open = clamp(after(J, 'go', now.wide + 0.5 * spins - 0.34 * B.r, 60, 9, dt), -0.16, 1.1);
  // They are never longer than there is room for.
  const tip = p.hip.rotation.x;
  const need = -HEM.back * cos(tip) + 13 * max(0, -sin(tip)) + 1.2;
  const fits = clamp((p.hip.position.y / U - 0.7) / need, 0.2, 1);
  for (const o of p.skirting) {
    const g = o.morphTargetInfluences;
    [g[0], g[1], g[2]] = [gz, gx, open];
    ripple(o, 3, 0.5 + 0.7 * C.pace + 0.8 * spins, T * 1.5 + C.a);
  }
  for (const o of p.skirtings) o.scale.y = fits;
  /* Her veil: straight down from where it is pinned, whatever her head does; and no nearer to her back than that. */
  const v = p.veilMesh.morphTargetInfluences;
  const nod = p.head.rotation.x + p.body.rotation.x + tip;
  v[0] = clamp(after(J, 'vz', 2.6 * sin(clamp(nod, -0.5, 0.9)) * 0.85 - 0.5 * max(0, B.f) - 0.5 * spins - 0.3 * max(0, B.r), 30, 6, dt), -1.6, 1.7);
  v[1] = clamp(after(J, 'vx', 1.2 * sin(p.head.rotation.y) * 0.4 + 2.2 * sin(p.head.rotation.z) - 0.7 * B.turned, 26, 5, dt), -1.4, 1.4);
  ripple(p.veilMesh, 2, 0.5 + 0.6 * C.pace + 0.7 * spins, T * 1.7 + C.a);
  /* A sleeve hangs from the under side of her arm, whichever that is, and slides to her elbow as the arm goes up. */
  for (const [k, o, mesh] of p.sleeving) {
    turnedAs(m, p[`elbow${k}`], _q).invert();
    _v.copy(DOWN).applyQuaternion(_q);
    const level = hypot(_v.x, _v.z);
    if (level > 0.12) { const to = atan2(-_v.x, -_v.z); const by = to - (B[`sl${k}`] ?? to); B[`sl${k}`] = (B[`sl${k}`] ?? to) + (by - Math.round(by / TAU) * TAU) * soon(dt, 14 * level); }
    o.rotation.y = B[`sl${k}`] || 0;
    const g = mesh.morphTargetInfluences;
    g[0] = clamp(after(J, `s0${k}`, -0.5 * (level - 0.6) + 0.3 * B.r, 30, 6, dt), -0.7, 0.7);
    g[1] = clamp(after(J, `s1${k}`, -0.3 * B.l - 0.3 * B.turned, 30, 6, dt), -0.7, 0.7);
    g[2] = clamp(after(J, `s2${k}`, 1.1 * max(0, _v.y), 50, 9, dt), 0, 1.15);
    ripple(mesh, 3, 0.3 + 0.4 * C.pace, T * 1.9 + (k === 'L' ? 2 : 0));
  }
}

/* ------------------------------------------------------------ her hands ------------------------------------------------------------ */

/** Her crosier stands as it is told to, whatever her arm is doing. */
function upholds(m, now) {
  const { parts: p } = m.model;
  _r.setFromAxisAngle(TOP, now.spin).multiply(_q.setFromEuler(_e.set(now.sx, now.sy, -now.sz, 'XZY')));
  p.hand.position.set(0, -B0.grip * U, 0);
  p.hand.quaternion.copy(turnedAs(m, p.elbowR, _q).invert()).multiply(_r);
  // (Sooner than that it should touch the floor, it goes up through her fist.)
  const short = 2.2 * U - at(m, p.hand, _v, 0, CROSIER.foot, 0).y;
  if (short > 0) p.hand.position.add(_v.set(0, short, 0).applyQuaternion(p.hand.quaternion));
  _e.setFromQuaternion(p.hand.quaternion, 'XZY');
  p.handR.rotation.set(clamp(_e.x - PI / 2, -0.75, 0.75), _e.y * 0.5, clamp(_e.z, -0.5, 0.5), 'XZY');
  _e.order = 'XYZ';
}
/** Before her mouth; before the breast of her, where she writes; and the rope, over her head. */
const LIPS = [0.6, 2, 6.2];
const SLATE = [-5, 13, 16.5];
const wrote = (u) => clamp((u - WRITES.from) / (WRITES.to - WRITES.from), 0, 1) * WHEN[WHEN.length - 1];
/** Where her finger is, that far into it. */
function signAt(v, q) {
  let i = 0;
  while (i < WHEN.length - 2 && WHEN[i + 1] <= q) i++;
  const k = smooth(clamp((q - WHEN[i]) / (WHEN[i + 1] - WHEN[i]), 0, 1));
  return units(v, SLATE[0] + lerp(SIGN[i][0], SIGN[i + 1][0], k), SLATE[1] + lerp(SIGN[i][1], SIGN[i + 1][1], k), SLATE[2]);
}
function hands(m, dt, now) {
  const { parts: p } = m.model;
  const { own, u, hand, calm } = now;
  p.handL.rotation.set(0, 0, 0);
  /* Palm to whoever it is, and the fingers of it straight up. */
  if (hand === 'bless') { turnedAs(m, p.elbowL, _q).invert(); _v.set(0, 1, 0).applyQuaternion(_q); p.handL.rotation.set(clamp(atan2(-_v.z, -_v.y), -0.7, 0.7), 1.45, clamp(atan2(_v.x, -_v.y), -0.5, 0.5)); } else if (hand === 'handL') p.handL.rotation.y = now.O && now.blow === 'communion' && now.w < -0.6 ? -1.3 : 1.2;
  if (now.both > 0.01) {
    at(m, p.hand, _h, 0, -9.4, 0);
    _d.set(0, 1, 0).applyQuaternion(turnedAs(m, p.hand, _q));
    armTo(m, 'L', LIMB, _h, _w.set(-1, -0.4, -0.3), smooth(now.both));
    closeOn(m, 'L', _c.copy(_d), smooth(now.both));
  }
  if (calm) {
    const [k, n, q] = [own[0] * lifts(u), own[2] * takes(u), own[3] * writes(u)];
    if (k > 0.002) armTo(m, 'L', LIMB, at(m, p.head, _h, LIPS[0], LIPS[1] - 1.4 * (1 - kisses(u)), LIPS[2] + 2.4 * (1 - kisses(u))), _w.set(-1, -0.7, 0.2), smooth(k));
    if (n > 0.002) {
      const N = NAILS[PULLED];
      const out = NAIL - 1.4 + pulls(m, now);
      at(m, p.head, _h, ...N.at.map((c, i) => c + N.way[i] * out));
      armTo(m, 'L', LIMB, _h, _w.set(-1, -0.1, 0.4), smooth(n));
      closeOn(m, 'L', _c.set(...N.way).applyQuaternion(turnedAs(m, p.head, _q)), smooth(n));
    }
    if (q > 0.002) { placed(m, p.body, _h, ...signAt(_v, wrote(u)).toArray()); _h.y -= 4.2 * U; _h.z -= 2 * U; armTo(m, 'L', LIMB, _h, _w.set(-1, -0.6, 0), smooth(q)); }
  }
  p.bless.visible = hand === 'bless';
  p.holds.visible = hand === 'holds';
  p.palm.visible = hand === 'handL';
}

/* ------------------------------------------------------------ the nine ------------------------------------------------------------ */

/** Which of them she cannot leave alone. */
const PULLED = 2;
/** How far out that one is. */
const pulls = (m, now) => (now.calm ? now.own[2] * drawn(now.u) * (3.4 + 0.22 * sin(clock(m) * 43) * ramp(0.4, 0.5, now.u)) : 0);
function nailed(m, now) {
  const { parts: p } = m.model;
  NAILS.forEach(({ at: [x, y, z], way, long }, i) => {
    const out = (i === PULLED ? pulls(m, now) : 0) + 6 * (1 - now.nails);
    const k = long * ramp(0, 0.4, now.nails);
    if (k < 0.01) { place(p.nails, i, AWAY); return; }
    units(_v, x + way[0] * out, y + way[1] * out, z + way[2] * out);
    place(p.nails, i, _m.compose(_v, _q.setFromUnitVectors(TOP, _w.set(...way)), _s.setScalar(k)));
  });
}
/** What she has written, for as long as it holds. */
function signs(m, now) {
  const { parts: p } = m.model;
  const on = now.calm ? now.own[3] : 0;
  const [q, runs] = [wrote(now.u), now.u];
  SIGN.forEach((_, i) => {
    const f = ramp(WRITES.runs[0] + (i % 5) * 0.012, WRITES.runs[1] + (i % 5) * 0.012, runs);
    const k = on > 0.5 && now.u > WRITES.from && WHEN[i] <= q ? 1 - f ** 3 : 0;
    if (k < 0.02) { place(p.motes, i, AWAY); return; }
    placed(m, p.body, _a, ...signAt(_v, WHEN[i]).toArray());
    _a.y -= 22 * U * f * f;
    place(p.motes, i, _m.compose(_a, _q.identity(), _s.set(k, k * (1 + 1.6 * f * (1 - f) * 4), k)));
  });
}

/* ------------------------------------------------------------ the censer ------------------------------------------------------------ */

const LINKS = 40;
const SMOKES = 21;
/** From the ring of it down to the coals. */
const DROP = -CENSER.ball;
/** It hangs from the crook, and swings as she goes; or it goes where she sends it. `B.ball` is where it is, in the world. */
function dangles(m, dt, now, dead = 0) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const size = m.baseScale || 1;
  const k = U * size;
  abroad(m, at(m, p.hand, _h, ...CROSIER.eye));
  const long = (now.run + DROP) * k;
  const Q = (B.bob ||= { at: _h.clone().addScaledVector(DOWN, long), v: new Vector3() });
  if (Q.at.distanceTo(_h) > 14 * size) { Q.at.copy(_h).addScaledVector(DOWN, long); Q.v.set(0, 0, 0); }
  const n = max(1, min(8, Math.round(dt * 90)));
  const step = min(0.06, dt) / n;
  const low = (m.y || 0) + (CENSER.ball - CENSER.low + (dead ? -1 : 0.4)) * k;
  for (let i = 0; i < n && step > 0; i++) {
    Q.v.y -= 17 * step;
    Q.v.multiplyScalar(exp(-1.5 * step));
    _a.copy(Q.at).addScaledVector(Q.v, step);
    _d.copy(_a).sub(_h).setLength(long);
    // (There is more chain than there is room: it lies on the floor.)
    if (dead && _a.distanceTo(_h) < long) _d.copy(_a).sub(_h);
    _a.copy(_h).add(_d);
    if (_a.y < low) { _a.y = low; if (dead) { _a.x = lerp(_a.x, Q.at.x, 0.4); _a.z = lerp(_a.z, Q.at.z, 0.4); } }
    Q.v.copy(_a).sub(Q.at).multiplyScalar(1 / step).clampLength(0, 9);
    Q.at.copy(_a);
  }
  if (now.hers > 0) {
    const a = now.spin - 0.34 * now.hers;
    Q.at.lerp(abroad(m, units(_a, sin(a) * now.far, now.low, cos(a) * now.far)), smooth(clamp(now.hers, 0, 1)));
    Q.v.multiplyScalar(0.5);
  }
  B.ball = (B.ball || new Vector3()).copy(Q.at);
  /* And here it is in the model: the ring of it, and the links from there up to the crook. */
  home(m, _a.copy(Q.at));
  home(m, _h);
  _d.copy(_a).sub(_h);
  const all = _d.length() || 1;
  _d.divideScalar(all);
  const c = p.censer;
  c.position.copy(_a).addScaledVector(_d, -DROP * U);
  c.quaternion.setFromUnitVectors(DOWN, _d);
  const chain = max(0, all / U - DROP);
  const links = min(LINKS, ceil(chain / LINK - 0.2));
  for (let i = 0; i < LINKS; i++) {
    if (i >= links) { place(p.links, i, AWAY); continue; }
    _v.copy(_h).addScaledVector(_d, ((i + 0.5) * chain * U) / links);
    place(p.links, i, _m.compose(_v, _q.copy(c.quaternion).multiply(_r.setFromAxisAngle(TOP, (i & 1) * (PI / 2))), _s.set(1, max(1, chain / links / LINK), 1)));
  }
  smokes(m, now, dead);
}
/** It smokes; and that stays where it was let go of, and goes up. */
function smokes(m, now, dead) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m) + (now.since || 0);
  const flung = now.hers > 0.5;
  const S = B.smoke;
  const every = flung ? 0.03 : 0.3;
  const n = floor(T / every);
  if (dead < 0.5 && (B.puffed ?? -1) !== n) { B.puffed = n; const i = (B.next = ((B.next ?? -1) + 1) % SMOKES); S[i] = { t: T, x: B.ball.x, y: B.ball.y, z: B.ball.z, life: flung ? 0.62 : 2.4, turn: n * 1.7 }; }
  for (let i = 0; i < SMOKES; i++) {
    const q = S[i];
    const u = q ? (T - q.t) / q.life : 1;
    if (!(u >= 0 && u < 1)) { place(p.smokes, i, AWAY); continue; }
    home(m, _v.set(q.x + 0.12 * sin(q.turn + 2.4 * u), q.y + (flung ? 0.3 : 0.9) * u * q.life * 0.6, q.z + 0.12 * cos(q.turn + 2 * u)));
    place(p.smokes, i, _m.compose(_v, _q.setFromAxisAngle(TOP, q.turn + u), _s.setScalar((flung ? 0.24 : 0.14) + (flung ? 0.6 : 0.36) * sin(PI * u ** 0.7))));
  }
}

/* ------------------------------------------------------------ what is under her ------------------------------------------------------------ */

const DROPS = 3;
const RINGS_OUT = 4;
/** What runs off her feet, and what it stands in. */
function drips(m, dt, now, { wide = 1, dry = 0 } = {}) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m) + (now.since || 0);
  const size = m.baseScale || 1;
  abroad(m, at(m, p.footL, _a, 0, -2.1, 4.8));
  B.toe = (B.toe || new Vector3()).copy(_a);
  const P = (B.pool ||= { x: _a.x, z: _a.z, yaw: facing(m), small: 0 });
  const off = hypot(_a.x - P.x, _a.z - P.z);
  if (off > 6 * size) [P.x, P.z] = [_a.x, _a.z];
  // It comes along behind; and there is less of it for that, and it is longer.
  const k = soon(dt, 5);
  P.x += (_a.x - P.x) * k;
  P.z += (_a.z - P.z) * k;
  P.small += (clamp(off / size, 0, 1) - P.small) * soon(dt, 4);
  const o = p.pool;
  home(m, _v.set(P.x, m.y || 0, P.z));
  o.position.set(_v.x, 0, _v.z);
  o.rotation.y = P.yaw - facing(m);
  const w = max(0.02, wide * (1 - dry) * (1 - 0.3 * P.small) * (1 + 0.03 * sin(T * 1.3)));
  o.scale.set(w, 1, w);
  o.visible = dry < 0.98;
  /* One after another, from the end of a toe. */
  const high = max(0.02, (_a.y - (m.y || 0)) / size);
  const falls = sqrt((2 * high) / 4.4);
  for (let i = 0; i < DROPS; i++) {
    const every = 2.1;
    const q = (((T + (i * every) / DROPS) % every) + every) % every;
    const wet = !now.dead && high > 0.08;
    home(m, _v.set(_a.x, _a.y, _a.z));
    const swell = ramp(0, 0.36, q);
    const f = max(0, q - 0.4);
    if (!wet || f > falls) place(p.drops, i, AWAY);
    else place(p.drops, i, _m.compose(_v.setY(max(0.6 * U, high - 2.2 * f * f)), _q.identity(), _s.set(swell, swell * (f ? 1.3 : 1), swell)));
    const r = (q - 0.4 - falls) / 0.9;
    if (!wet || r <= 0 || r >= 1) place(p.rings, i, AWAY);
    else place(p.rings, i, _m.compose(_c.set(o.position.x, 0.5 * U, o.position.z), _q.identity(), _s.set(0.2 + 1.1 * r, 1 - 0.7 * r, 0.2 + 1.1 * r)));
  }
  /* And when it is her toe, there is a great one. */
  const r = now.calm && now.own[1] ? (now.u - TOE.at) / 0.2 : 1;
  if (r <= 0 || r >= 1) place(p.rings, DROPS, AWAY);
  else place(p.rings, DROPS, _m.compose(_c.set(o.position.x, 0.5 * U, o.position.z), _q.identity(), _s.set(0.4 + 1.7 * r, 1.4 - r, 0.4 + 1.7 * r)));
}
/** How her beads hang: down from her girdle, or up to her hand. */
function tells(m, dt, now) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  B.beads ||= looseChain(p.beads, BEADS.long * U, { drag: 5, thick: 0.02 });
  const k = now.calm ? now.own[0] * lifts(now.u) : 0;
  let pull = null;
  if (k > 0.01 && B.beads.at) {
    abroad(m, at(m, p.handL, _h, 0.6, 0.6, 0));
    const end = B.beads.at[BEADS.links];
    pull = [(_h.x - end.x) * 420 * k, (_h.y - end.y) * 420 * k + 20 * k, (_h.z - end.z) * 420 * k];
  }
  swingChain(B.beads, dt, { size: m.baseScale || 1, floor: m.y || 0, pull, body: [p.hip, 0, -9 * U, -0.6 * U, 6.4 * U] });
}

/** What an attack has left about the chapel (`B.strewn`: which) goes when that is over. */
function swept(m, blow = null) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  if (!B.strewn || B.strewn === blow) return;
  B.strewn = null;
  cleared(p.sprays);
  cleared(p.gashes);
  cleared(p.drops, DROPS);
}

/** Everything of hers that is not a man's, this frame. */
function hers(m, dt, C, now) {
  const { fire, parts: p } = m.model;
  const T = clock(m);
  hangs(m, dt, C, now);
  feet(m, C, now);
  upholds(m, now);
  hands(m, dt, now);
  cloth(m, dt, C, now);
  nailed(m, now);
  signs(m, now);
  dangles(m, dt, now);
  drips(m, dt, now);
  tells(m, dt, now);
  p.eyes.visible = now.eyes > 0.5;
  swept(m, now.blow);
  lights(fire, 0.9 + (m.raging ? 0.25 : 0) + 0.07 * sin(T * 2.3) + 0.2 * now.eyes, 0);
}

/* ------------------------------------------------------------ the end of her ------------------------------------------------------------ */

/**
 * By seconds since: it has let go of her, and her feet are on the floor; she lets go of the crosier; she looks down; the nails are out of her head; her hands are folded; and she goes down into it as if it had been
 * waiting. It closes over her veil; and the nine of them are standing there round where that was.
 */
export const DONE = { falls: [0.12, 0.42], lets: 0.5, looks: [0.62, 1.1], nails: 1.05, each: 0.07, folds: [1.5, 2.1], shuts: 2, goes: [2.2, 3.9], dries: [3.7, 4.5], wide: 2.3, gone: MARROWEN_KIND.fall.gone };
const FELL = { from: DONE.lets, long: 0.7, to: [1.05, 0.3], turn: 0.5, over: PI / 2 };
/** How far down her hips come, for her to stand on it; and how far there is to go. */
const STANDS = B0.hip - (B0.thigh + B0.shin + B0.sole);
const UNDER = 78;
export function letsGo(m, dt, u) {
  const { parts: p, root, fire } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  B.falls ||= { R: monsterDice(m, 'nine'), up: B.lifted || 0 };
  const D = B.falls;
  const f = clamp((u - DONE.falls[0]) / (DONE.falls[1] - DONE.falls[0]), 0, 1);
  const stands = f * f;
  let pose = mix(STRUCK, LANDS, ramp(...DONE.falls, u));
  pose = mix(pose, LOOKS, ramp(...DONE.looks, u));
  pose = mix(pose, FOLDS, ramp(...DONE.folds, u));
  const C = poseFighter(m, dt, pose, { t: T, hk: 0, look: 0, rate: 13, calm: 0, breaths: 0.4 });
  C.hk = 0;
  const goes = clamp((u - DONE.goes[0]) / (DONE.goes[1] - DONE.goes[0]), 0, 1);
  const deep = UNDER * goes * goes * (1.6 - 0.6 * goes);
  // Her knees give, a very little, at what it is like.
  const gives = 1.6 * sin(clamp((u - DONE.falls[1]) / 0.5, 0, 1) * PI);
  const now = { ...REST, dead: true, since: u, own: null, u: 0, O: null, s: null, w: 0, calm: false, hand: u < DONE.folds[0] ? 'handL' : 'holds', wide: 0.5 * sin(PI * f), up: lerp(D.up, -STANDS, stands) - deep, eyes: u < DONE.shuts ? 1 : 0, nails: u < DONE.nails ? 1 : 0 };
  hangs(m, dt, C, now);
  p.hip.position.y -= gives * U;
  feet(m, C, now, ramp(0.2, 0.44, u));
  for (const L of m.model.walk.legs) { const b = Math.acos(clamp(1 - gives / (B0.thigh + B0.shin), -1, 1)); L.hip.rotation.x -= b; L.knee.rotation.x += 2 * b; L.foot.rotation.x -= b; }
  if (u < DONE.lets) upholds(m, now);
  hands(m, dt, now);
  /* One over the other, before her. */
  const folds = smooth(ramp(...DONE.folds, u));
  if (folds > 0) for (const [k, x] of [['L', -0.5], ['R', 1.1]]) armTo(m, k, LIMB, at(m, p.body, _h, x, 4.6 + (k === 'R' ? 1.2 : 0), 7.4), _w.set(k === 'L' ? -1 : 1, -0.8, -0.2), folds);
  if (now.hand === 'handL') p.handL.rotation.y = -1.2 * ramp(...DONE.looks, u);
  cloth(m, dt, C, now);
  // There is all the room for them now that there could be.
  for (const o of p.skirtings) o.scale.y = lerp(o.scale.y, 1, ramp(0, 0.1, goes));
  if (u >= DONE.lets) dropHeld(m, p.hand, dt, u, FELL);
  dangles(m, dt, now, ramp(DONE.lets, DONE.lets + 0.4, u));
  drips(m, dt, now, { wide: 1 + (DONE.wide - 1) * ramp(0.4, 1.9, u) + 0.24 * sin(PI * goes), dry: ramp(...DONE.dries, u) });
  tells(m, dt, now);
  signs(m, { ...now, own: [0, 0, 0, 0] });
  swept(m);
  cleared(p.nails);
  /* One, and another, and another; and they are standing. */
  for (let i = 0; i < NAILS.length; i++) {
    const from = DONE.nails + i * DONE.each;
    const k = clamp((u - from) / 0.5, 0, 1);
    if (!D[i]) D[i] = { at: at(m, p.head, new Vector3(), ...NAILS[i].at).clone(), lean: [(D.R() - 0.5) * 0.5, (D.R() - 0.5) * 0.5] };
    if (u < from) { at(m, p.head, D[i].at, ...NAILS[i].at); _d.set(...NAILS[i].way).applyQuaternion(turnedAs(m, p.head, _q)); D[i].q = _q.setFromUnitVectors(TOP, _d).clone(); place(p.struck, i, _m.compose(D[i].at, D[i].q, ONE)); continue; }
    const a = (i * TAU) / NAILS.length + 0.35;
    units(_v, sin(a) * 25, 0.8, cos(a) * 25);
    _p.lerpVectors(D[i].at, _v, k);
    _p.y = lerp(D[i].at.y, _v.y, k * k) + 20 * U * k * (1 - k);
    _q.setFromEuler(_e.set(D[i].lean[0], 0, D[i].lean[1]));
    place(p.struck, i, _m.compose(_p, _r.copy(D[i].q || _q).slerp(_q, smooth(k)), ONE));
  }
  /* What has gone under is not to be seen. */
  if (goes > 0) {
    D.meshes ||= (() => { const out = []; const not = new Set(); for (const o of [p.hand]) o.traverse((n) => not.add(n)); p.hip.traverse((n) => { if (n.isMesh && !n.isInstancedMesh && !not.has(n)) out.push(n); }); return out; })();
    for (const o of D.meshes) {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const { center, radius } = o.geometry.boundingSphere;
      if (_v.copy(center).applyMatrix4(placeOf(o, root, _m)).y < -radius) { o.visible = false; o.userData.under = true; }
    }
  }
  p.eyes.visible = now.eyes > 0.5 && !p.eyes.children[0]?.userData.under;
  lights(fire, max(0.14, 0.95 * (1 - ramp(1.6, 3.2, u))));
  const g = m.game;
  const rings = floor(goes * 5);
  if (g?.vfx?.ring && goes > 0 && goes < 1 && D.rung !== rings) { D.rung = rings; abroad(m, _v.set(0, 0.03, 0)); g.vfx.ring(_v.x, _v.y, _v.z, { color: 0xc21218, r0: 0.5, r1: 2.6, life: 0.7, thick: 0.12 }); }
}

/* ------------------------------------------------------------ putting her together ------------------------------------------------------------ */

export const SPRAYS = 42;
export const GASHES = 27;
export const STREAM = 60;
const meshesOf = (o) => o.children.filter((n) => n.isMesh);
const LOOK = {
  unit: U, bones: B0, burns: true, fists: true, kind: MARROWEN_KIND, held: 'crosier', weapon: { grip: 0, palm: 0.02 }, gait: { stride: 0.82, lift: 0.05, swing: 0.1, round: 0.5 },
  extra(p, hang) {
    const root = p.hip.parent;
    const ground = (p.ground = hang(root, [0, 0, 0], null));
    ground.updateMatrix = () => { ground.position.y = -root.position.y; Object3D.prototype.updateMatrix.call(ground); };
    p.skirtings = ['robe', 'skirt', 'scapular'].map((k) => hang(p.hip, [0, 0, 0], k));
    p.skirting = p.skirtings.flatMap(meshesOf).map((o) => bendy(o, U, SKIRT_BENDS));
    p.veil = hang(p.head, [0, 0, 0], 'veil');
    [p.veilMesh] = meshesOf(p.veil).map((o) => bendy(o, U, VEIL_BENDS));
    p.eyes = hang(p.head, [0, 0, 0], 'eyes');
    p.sleeving = ['L', 'R'].map((k) => { const o = hang(p[`elbow${k}`], [0, 0, 0], `sleeve${k}`); return [k, o, bendy(meshesOf(o)[0], U, SLEEVE_BENDS)]; });
    [p.palm] = meshesOf(p.handL);
    p.bless = hang(p.handL, [0, 0, 0], 'bless');
    p.holds = hang(p.handL, [0, 0, 0], 'holds');
    p.beads = [];
    for (let i = 0; i < BEADS.links; i++) p.beads.push(hang(i ? p.beads[i - 1] : p.hip, i ? [0, -BEADS.long, 0] : BEADS.at, `beads${i & 1}`));
    hang(p.beads[BEADS.links - 1], [0, -BEADS.long, 0], 'token');
    p.pool = hang(ground, [0, 0, 0], 'pool');
    p.censer = hang(ground, [14, 60, 20], 'censer');
    p.eyes.visible = p.holds.visible = p.palm.visible = false;
  },
};
export function buildMarrowen() {
  const form = marrowenForm();
  const model = buildMan(form, LOOK);
  const { root, fire, mat, walk, parts: p } = model;
  fire.toneMapped = false;
  // Her feet are not on the floor, and do not come down to it.
  walk.air = /^/;
  walk.free = 1;
  const some = (on, id, n) => { const o = many(on, form, id, mat, fire, n); cleared(o); return o; };
  p.nails = some(p.head, 'nail', NAILS.length);
  p.struck = some(p.ground, 'nail', NAILS.length);
  p.motes = some(p.ground, 'mote', SIGN.length);
  p.links = some(p.ground, 'link', LINKS);
  p.smokes = some(p.ground, 'puff', SMOKES);
  p.drops = some(p.ground, 'drop', DROPS + STREAM);
  p.rings = some(p.ground, 'ring', RINGS_OUT);
  p.sprays = some(p.ground, 'spray0', SPRAYS);
  p.gashes = some(p.ground, 'gash', GASHES);
  p.poured = { first: DROPS, n: STREAM };
  p.strikers = [{ node: p.hand, kind: 'blade' }];
  p.bust = p.head.children.find((o) => o.isMesh);
  // A picture of her is taken as she is built.
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0, hp: 1, maxHp: 1 };
  for (let i = 0; i < 40; i++) poseMan(still, 0.05, { t: 0 });
  return model;
}
