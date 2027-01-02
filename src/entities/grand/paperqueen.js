import { Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth } from '../beastMoves.js';
import { clock } from '../elfRig.js';
import { hangCloth, poseFighter } from '../fighterMoves.js';
import { handTo, placed } from '../handTo.js';
import { buildMan, drift, poseMan, stance } from '../man.js';
import { mix } from '../tornBlock.js';
import { along } from './fighterBody.js';
import { letFall } from './letFall.js';
import { CROWN, QUEEN_BONES as B0, QUEEN_U as U, paperqueenForm } from './paperqueenForm.js';
import { CHECKS, turnedAt } from './specials/paperqueen.js';

/**
 * How Vellora goes about it (her body is src/entities/grand/paperqueenForm.js; what she does to the hall is src/entities/grand/bosses/paperqueen.js).
 *
 * She moves as the pieces move, and no other way. As the rook: bolt upright, and straight down the line. As the bishop: across, and she has to turn the other side of her
 * to you for that one. As the knight: two and one, and she is off the floor between. As the king, one step, and the sceptre comes down. Her pawns she does not even look at.
 *
 * Left alone she taps with the foot of it on the floor, and waits; she turns about, so that the other queen may have a look at you; she puts her crown straight; or she
 * thinks, with her chin in her hand. Struck down, she does what a king does: she is laid down on the board, and rolls a little, and the crown goes on without her.
 */
const { abs, cos, exp, max, min, PI, sin } = Math;
const UPRIGHT = -PI / 2;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));

/* ------------------------------------------------------------ how she stands ------------------------------------------------------------ */

/** Quite straight; the sceptre on the floor beside her, and the other hand at her waist. */
const CALM = stance({ lean: -0.03, twist: 0, crouch: 0.01, rx: -0.14, ry: 0, rz: 0.56, re: -0.3, rb: UPRIGHT, ra: 0, lx: -0.3, ly: 0.95, lz: 0.2, le: -1.5, x0: 0, z0: 0.02, x1: 0, z1: -0.02, hx: -0.06 });
/** The sceptre before her; and that hand out, palm up: it is your move. */
const UP = stance({ lean: 0.02, twist: 0.22, turn: 0.1, crouch: 0.03, rx: -0.72, ry: 0, rz: 0.56, re: -0.5, rb: UPRIGHT, ra: 0, lx: -0.55, ly: -0.3, lz: 0.5, le: -1, x0: 0, z0: 0.12, x1: 0, z1: -0.1, hx: 0, hy: 0.04 }, CALM);
const STRUCK = stance({ lean: -0.3, twist: 0.3, roll: 0.16, crouch: 0.04, fwd: -0.06, rx: -0.1, rz: 1, re: -0.6, rb: -1.1, ra: 0.5, lx: -1, lz: 1.2, le: -0.9, z0: 0.14, z1: -0.24, hx: -0.34, hz: 0.24 }, UP);

/** Up, in both hands; and down, with a castle on the end of it. */
const RAISES = stance({ lean: -0.16, twist: 0.1, turn: 0, rx: -2.6, ry: 0, rz: 0.14, re: -0.5, rb: -1.9, ra: 0, two: 1, hx: -0.16, hy: 0 }, UP);
const TOWERS = stance({ lean: -0.26, crouch: -0.02, rx: -2.85, rb: -2.3, hx: -0.24 }, RAISES);
const KNOCKS = stance({ lean: 0.56, tip: 0.1, twist: 0, turn: 0, crouch: 0.2, fwd: 0.14, rx: -1.2, ry: -0.06, rz: 0.06, re: -0.24, rb: 0.42, ra: 0, two: 1, z0: 0.44, z1: -0.36, hx: -0.14 }, UP);
/** As the rook stands; and as it goes: nothing of her moves. */
const STANDS = stance({ lean: -0.06, twist: 0, turn: 0, crouch: 0, rx: -1.0, ry: -0.44, rz: 0.1, re: -1.1, rb: UPRIGHT, ra: 0, two: 1, x0: 0, z0: 0, x1: 0, z1: 0, hx: -0.1, hy: 0 }, UP);
const SLIDES = stance({ lean: 0.14, twist: 0, turn: 0, rx: -1.3, ry: -0.2, rz: 0.06, re: -0.3, rb: 0.02, ra: 0, two: 1, hx: -0.1, x0: 0, z0: 0, x1: 0, z1: 0 }, UP);
/** Shut up like a fan, with it across her; and open, with an arm down each of two lines. */
const FOLDS = stance({ lean: 0.1, twist: 0, turn: 0, crouch: 0.06, rx: -1.0, ry: -0.9, rz: 0, re: -1.7, rb: -0.5, ra: -1.2, lx: -1, ly: 0.9, lz: 0, le: -1.9, x0: 0, z0: 0, x1: 0, z1: 0, hx: 0.2, hy: 0 }, UP);
const CROSSES = stance({ lean: -0.06, twist: 0, turn: 0, crouch: 0, rx: 0, ry: 0, rz: 1.52, re: -0.04, rb: 0, ra: PI / 2, lx: 0, ly: 0, lz: 1.52, le: -0.04, x0: 0, z0: 0, x1: 0, z1: 0, hx: -0.16, hy: 0 }, UP);
/** Two; and one. */
const TAPS = stance({ lean: 0.04, twist: 0.1, turn: 0, crouch: 0.1, rx: -0.5, rz: 0.3, re: -0.3, rb: UPRIGHT, lx: -1.3, ly: 0, lz: 0.1, le: -0.2, hx: 0.12 }, UP);
const LIFTS = stance({ lean: -0.06, crouch: 0, rx: -1.3, rz: 0.4, re: -1.1, rb: UPRIGHT }, TAPS);
const LEAPS = stance({ lean: -0.1, twist: 0, turn: 0, crouch: 0.14, rx: -2.5, rz: 0.4, re: -0.5, rb: UPRIGHT - 0.1, lx: -0.5, ly: 0, lz: 1.5, le: -0.3, x0: 0, z0: 0, x1: 0, z1: 0, hx: 0.1 }, UP);
const LANDS = stance({ lean: 0.2, crouch: 0.24, rx: -0.7, rz: 0.4, re: -0.5, rb: UPRIGHT, lx: -0.3, lz: 1.3, le: -0.2, z0: 0.2, z1: -0.2, hx: 0.2 }, LEAPS);
/** She holds it up, and looks at nobody; and sweeps them on with the flat of her hand. */
const SUMMONS = stance({ lean: -0.24, twist: 0, turn: 0, crouch: -0.02, rx: -2.7, ry: 0, rz: 0.5, re: -0.16, rb: UPRIGHT - 0.05, ra: 0, lx: -2.5, ly: 0, lz: 0.6, le: -0.3, hx: -0.4, hy: 0 }, UP);
const SWEEPS = stance({ lean: 0.16, twist: -0.5, turn: -0.24, crouch: 0.06, rx: -1.3, ry: 0, rz: 0.7, re: -0.3, rb: -0.5, ra: 0.4, lx: -1.1, ly: 0, lz: 0.9, le: -0.1, hx: 0.1, hy: 0.3 }, UP);

/** And what nobody else has: `spin`: how far about she is turned (half way is the black queen); `up`: how far off the floor, in units; `glides`: her feet are left out of it. */
const REST = { spin: 0, up: 0, glides: 0 };
export const MOVES = {
  sceptre: { wind: 1.1, rows: [[-1.1, null], [-0.56, RAISES], [-0.12, TOWERS], [0, KNOCKS, 'in'], [0.36, KNOCKS], [0.95, null]], more: [[-1.1, null], [0.95, null]] },
  rookslide: { wind: 1.2, rows: [[-1.2, null], [-0.7, STANDS], [-0.14, STANDS], [0.05, SLIDES, 'in'], [0.62, SLIDES], [1.15, null]], more: [[-1.2, null], [-0.72, { glides: 1 }], [0.64, { glides: 1 }], [0.66, null], [1.15, null]] },
  bishopcut: {
    wind: 1.35, rows: [[-1.35, null], [-0.8, FOLDS], [-0.16, FOLDS], [0, CROSSES, 'in'], [0.62, CROSSES], [1.2, null]],
    more: [[-1.35, null], [-1.1, { glides: 1 }], [-0.7, { glides: 1, spin: PI }], [-0.14, { glides: 1, spin: PI - 0.3 }], [0, { glides: 1, spin: PI * 1.25 }, 'in'], [0.6, { glides: 1, spin: PI * 3 }, 'out'], [1.1, { glides: 1, spin: PI * 4 }], [1.101, null], [1.2, null]],
  },
  knightfork: {
    wind: 1.35, rows: [[-1.35, null], [-1.06, LIFTS], [-0.96, TAPS, 'in'], [-0.8, LIFTS], [-0.7, TAPS, 'in'], [-0.56, TAPS], [-0.28, LEAPS], [-0.08, LEAPS], [0, LANDS, 'in'], [0.34, LANDS], [1, null]],
    more: [[-1.35, null], [-0.5, { glides: 1 }], [-0.24, { glides: 1, up: 21, spin: PI / 4 }, 'out'], [-0.12, { glides: 1, up: 21, spin: PI / 2 }], [0, { glides: 1, up: 0, spin: PI / 2 }, 'in'], [0.4, { glides: 1, spin: PI / 2 }], [0.9, { glides: 1 }], [0.91, null], [1, null]],
  },
  pawnstorm: { wind: 1.5, rows: [[-1.5, null], [-0.9, SUMMONS], [-0.14, SUMMONS], [0.06, SWEEPS, 'in'], [0.5, SWEEPS], [1.2, null]], more: [[-1.5, null], [1.2, null]] },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];

/* ------------------------------------------------------------ the whole board ------------------------------------------------------------ */

/** There, she says; and it is the other one who says it. The foot of it on the floor; and they get up, a row at a time; and that is that. */
const POINTS = stance({ lean: 0.06, twist: 0, turn: 0, crouch: 0.02, rx: -0.3, rz: 0.4, re: -0.5, rb: UPRIGHT, lx: 1.3, ly: 0, lz: 0.2, le: -0.1, hx: 0.1 }, UP);
const HOISTS = stance({ lean: -0.1, rx: -1.7, rz: 0.4, re: -0.9, rb: UPRIGHT, lx: 1.1, lz: 0.5, hx: -0.1 }, POINTS);
const STAMPS = stance({ lean: 0.1, crouch: 0.05, rx: -0.2, rz: 0.42, re: -0.24, rb: UPRIGHT, lx: 0.9, lz: 0.6, le: -0.2, hx: 0.2 }, POINTS);
const RISES = stance({ lean: -0.12, crouch: -0.02, rx: -0.2, rz: 0.42, re: -0.3, rb: UPRIGHT, lx: 2.6, lz: 0.5, le: -0.1, hx: -0.2 }, STAMPS);
const MATE = stance({ lean: 0.34, tip: 0.1, crouch: 0.14, rx: -0.3, rz: 0.5, re: -0.5, rb: UPRIGHT, lx: -0.5, ly: 1, lz: 0.1, le: -1.7, z0: 0.14, z1: -0.2, hx: 0.3 }, UP);
Object.assign(CHECKS, { rows: [[-1.35, null], [-0.85, POINTS], [-0.5, POINTS], [-0.2, HOISTS], [-0.06, HOISTS], [0.06, STAMPS, 'in'], [0.16, STAMPS], [0.7, RISES], [0.9, RISES], [1.25, MATE], [1.5, MATE], [2, null]] });

/* ------------------------------------------------------------ left to herself ------------------------------------------------------------ */

const TAP = [0.3, 0.42, 0.54];
const taps = within(0.1, 0.22, 0.66, 0.8);
const abouts = within(0.08, 0.3, 0.7, 0.92);
const rights = within(0.12, 0.28, 0.6, 0.78);
const thinks = within(0.1, 0.26, 0.76, 0.92);
const mixed = (to, k) => Object.fromEntries(Object.keys(to).map((c) => [c, lerp(CALM[c], to[c], k)]));
const WAITS = stance({ lean: 0.03, rx: -0.2, re: -0.5, lx: -0.6, ly: 0.6, lz: 0.3, le: -1.7, hx: 0.02, hz: 0.1, hy: 0.1 }, CALM);
const THINKS = stance({ lean: 0.06, twist: -0.1, lx: -1.3, ly: 0.5, lz: 0, le: -2, hx: 0.24, hy: 0.14, hz: 0.14 }, CALM);
export const QUEEN_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.1, twist: 0.1, crouch: 0.02, rx: -0.8, rz: 0.5, re: -0.5, rb: -1.5, lx: -0.5, lz: 0.5, le: -1 },
  habits: [
    ({ into: u }) => { const o = mixed(WAITS, taps(u)); const k = TAP.reduce((n, at) => max(n, 1 - abs(u - at) / 0.045), 0); o.rx -= 0.3 * k; o.re -= 0.3 * k; return o; },
    ({ into: u }) => ({ hx: -0.06 - 0.1 * abouts(u), lx: -0.3 - 0.2 * abouts(u) }),
    ({ into: u }) => ({ lean: -0.03 - 0.05 * rights(u), hz: 0.1 * rights(u) * sin(u * 30), hx: -0.06 + 0.06 * rights(u) }),
    ({ into: u }) => mixed(THINKS, thinks(u)),
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, [UP, UP, { hold: overAt(O), back: 0 }]])),
  stagger: STRUCK,
  beat: { breaths: 0.4, every: 8, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const O = s != null ? MOVES[blow] : null;
    const N = O ? along(O.more, REST, s, wind, O.wind) : { ...REST };
    const u = C.into ?? 0;
    const [, about, crowns, chin] = QUEEN_KIND.habits.map((h) => (!O && m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
    if (about > 0.5) { N.spin = PI * smooth(abouts(u)); N.glides = 1; }
    const c = m.special;
    if (c && !c.broken) { N.spin = turnedAt(c.s); N.glides = N.spin > 0.01 ? 1 : 0; }
    turnsAbout(m, N);
    const p = m.model.parts;
    // It had slipped by a hair.
    p.crown.rotation.z = crowns * rights(u) * 0.14 * sin(u * 30) * (1 - ramp(0.5, 0.6, u));
    if (crowns > 0) handTo(m, 'L', placed(m, p.head, _v, -4.6 * U, 11 * U, -0.6 * U), smooth(crowns * rights(u)), 0.9, 0.07);
    if (chin > 0) handTo(m, 'L', placed(m, p.head, _v, -0.5 * U, 0.2 * U, 2.6 * U), smooth(chin * thinks(u)), 0.2, 0.06);
    gives(m, C, N);
  },
  fall: { gone: 0 },
};
const _v = new Vector3();
function turnsAbout(m, N) {
  const { fighter: F, walk: W } = m.model;
  m.model.glides = N.glides > 0.5;
  for (const L of W.legs) L.held = m.model.glides ? 1 : 0;
  F.base.rotation.y += N.spin;
  F.base.position.y += N.up * U;
}
/** She is card: she does not bend, but she does give, and comes back. */
function gives(m, C, N) {
  const p = m.model.parts;
  const t = clock(m);
  const [fb, lr] = drift(m, C, t, 0.5);
  const k = clamp(C.hk || 0, 0, 1);
  p.body.rotation.z += 0.012 * sin(t * 1.3) + 0.09 * k * sin(t * 34) + lr * 0.08;
  p.head.rotation.z += 0.05 * k * sin(t * 34 + 1);
  p.body.rotation.x += 0.02 * C.pace * sin(C.a * 2) - 0.05 * fb;
  const wide = 1 + 0.06 * min(1, abs(N.up) / 10);
  p.skirts.scale.set(wide, 1, wide);
}

/* ------------------------------------------------------------ laid down ------------------------------------------------------------ */

/** The sceptre goes; she rocks; she is over; she rolls; and the crown, which was not pinned. */
export const DONE = { drops: 0.16, rocks: [0.3, 1.5], falls: [1.5, 2.12], crown: 1.86, rolls: [2.12, 3.5], gone: 5 };
const SHUT = stance({ lean: 0, twist: 0, turn: 0, crouch: 0, rx: -0.5, ry: -0.9, rz: 0, re: -1.9, rb: UPRIGHT, lx: -0.5, ly: 0.9, lz: 0, le: -1.9, x0: 0, z0: 0, x1: 0, z1: 0, hx: 0 }, CALM);
/** How wide and how deep she is at the foot; and how far past flat she lies, on the edge of that and of her collar. */
const FOOT = 14 * U;
const DEEP = 10.4 * U;
const LIES = 0.1;
const _q = new Quaternion();
const [_ay, _az] = [new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
export function laidDown(m, dt, u, { sfx, safe }) {
  const { parts: p, root } = m.model;
  const g = m.game;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  if (m.model.walk) m.model.walk.drop = 0;
  const shut = smooth(ramp(0.2, 0.9, u));
  const C = poseFighter(m, dt, mix(STRUCK, SHUT, shut), { t: clock(m), hk: 0, look: 0, rate: 12, calm: 0, breaths: 1 - shut });
  hangCloth(m, dt);
  p.skirts.scale.set(1, 1, 1);
  const rang = (m.laid ||= {});
  const once = (key, at, f) => { if (rang[key] || u < at) return; rang[key] = true; safe(f); };
  if (letFall(m, 'sword', p.hand, u, { from: DONE.drops, long: 0.52, to: [1.1, 0.08, 0.5], turn: [PI / 2 - 0.04, 0.5, 0], over: 0.2, rock: 0.1 })) once('sword', 0, () => { sfx(g, 1500, 0.4, 'triangle', 0.08, -500); sfx(g, 240, 0.2, 'square', 0.06, -90); });
  // Round on the edge of her foot, wider each time.
  const [a, b] = DONE.rocks;
  const k = clamp((u - a) / (b - a), 0, 1);
  const way = k * 9;
  const rock = 0.17 * k ** 1.4 * (1 - ramp(b, b + 0.1, u));
  const over = ramp(...DONE.falls, u) ** 2 * (PI / 2 + LIES) + (u > DONE.falls[1] ? -abs(0.1 * sin((u - DONE.falls[1]) * 13)) * exp(-(u - DONE.falls[1]) * 6) : 0);
  const rolled = smooth(ramp(...DONE.rolls, u));
  const back = 0.24 * sin((u - DONE.rolls[1]) * 3) * exp(-max(0, u - DONE.rolls[1]) * 2.4) * (u > DONE.rolls[1] ? 1 : 0);
  const h = lerp(p.hip.position.y, B0.hip * U, shut);
  const tip = max(over, 0);
  const round = 0.5 * rolled + back * 0.3;
  p.hip.quaternion.slerp(_q.identity(), shut);
  // Over her left side, about the edge that is on the floor.
  // (Which is nearer to the middle of her when it is the front of her that is under.)
  const own = 1.5 * rolled + back;
  const foot = lerp(FOOT, Math.hypot(FOOT * cos(own), DEEP * sin(own)), ramp(1, 1.5, tip));
  const [c, s] = [cos(tip), sin(tip)];
  _v.set(-FOOT + FOOT * c - h * s, foot * s + h * c, 0);
  p.hip.position.copy(_v.applyAxisAngle(_ay, round));
  p.hip.quaternion.premultiply(_q.setFromAxisAngle(_ay, own)).premultiply(_q.setFromAxisAngle(_az, tip)).premultiply(_q.setFromAxisAngle(_ay, round));
  if (rock > 0) { _v.set(cos(way), 0, sin(way)); p.hip.position.y += FOOT * sin(rock); p.hip.quaternion.premultiply(_q.setFromAxisAngle(_v, rock)); p.hip.position.applyAxisAngle(_v, rock); }
  // (Nothing in there moves any more.)
  if (u > a) for (const e of ['L', 'R']) for (const j of ['leg', 'knee', 'foot']) p[`${j}${e}`].quaternion.slerp(_q.identity(), shut);
  for (let i = 0; i < 4; i++) once(`rock${i}`, a + 0.3 * i + 0.1, () => sfx(g, 130 + 20 * i, 0.1, 'square', 0.05 + 0.01 * i, -40));
  once('down', DONE.falls[1], () => { sfx(g, 74, 0.4, 'square', 0.18, -30); sfx(g, 700, 0.16, 'sawtooth', 0.08, -500); for (let i = 0; i < 9; i++) g.fx.dust(m.x + sin(i * 0.7) * 1.8, m.y, m.z + cos(i * 0.7) * 1.8, 4, 1.8, 0xc8c0b0); g.shake?.(0.3); });
  if (letFall(m, 'crown', p.crown, u, { from: DONE.crown, long: 0.9, to: [-2.5, 0.01, 0.9], turn: [0, 2.4, 0], over: 0.5, spins: 1, rock: 0.2 })) once('crown', 0, () => { sfx(g, 1900, 0.5, 'triangle', 0.1, -300); sfx(g, 2500, 0.3, 'triangle', 0.05, -200); });
  return C;
}

export function buildPaperqueen() {
  const model = buildMan(paperqueenForm(), {
    unit: U, bones: B0, burns: true, fists: true, kind: QUEEN_KIND, held: 'sword', skirts: 'skirts', skirtTop: -2,
    hem: { stiff: 90, damp: 9, wide: 0.24, long: true }, weapon: { grip: -0.2 }, gait: { stride: 0.6, lift: 0.04, swing: 0.12 },
    extra(p, hang) { p.crown = hang(p.head, CROWN, 'crown'); },
  });
  const { parts: p, walk } = model;
  model.fire.toneMapped = false;
  walk.busy = new RegExp(`wind|${Object.keys(MOVES).join('|')}|${CHECKS.name}|recover|stagger`);
  p.strikers = [{ node: p.hand, kind: 'blade' }];
  p.bust = p.head;
  const hers = { model, obj: model.root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0 };
  for (let i = 0; i < 40; i++) poseMan(hers, 0.05, { t: 0 });
  return model;
}
