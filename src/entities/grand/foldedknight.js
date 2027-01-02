import { Vector3 } from 'three';
import { clamp, lerp, ramp, smooth } from '../beastMoves.js';
import { clock } from '../elfRig.js';
import { hangCloth, poseFighter } from '../fighterMoves.js';
import { handTo, placed } from '../handTo.js';
import { buildMan, drift, poseMan, stance, swing } from '../man.js';
import { mix } from '../tornBlock.js';
import { along } from './fighterBody.js';
import { FOLD_BONES as B, FOLD_U, PAGE, SHEET, foldedForm } from './foldedForm.js';
import { letFall } from './letFall.js';
import { TURNS, pageAt } from './specials/foldedknight.js';

/**
 * How Sir Crease goes about it (his body is src/entities/grand/foldedForm.js; what his attacks do to the hall is src/entities/grand/bosses/foldedknight.js).
 *
 * He does it as it is done in books. He puts the sword up as high as it goes, and lets you see it there, and brings it down; he cuts from one side to the other and back. And
 * then he remembers what he is made of: he opens out into four sails and goes round; he bends and turns down a corner of the floor; he folds himself in half, and in half
 * again, and is a dart, and throws himself.
 *
 * Left alone he salutes, in case; reads what it says on the inside of his arm, and looks round for somebody; runs a thumb down the crease of his sword to sharpen it; or
 * there is a draught, and he has to hold on to the floor. Struck down he comes undone, a crease at a time, and what there is then is a very large sheet of paper.
 */
const { abs, cos, max, min, PI, sin } = Math;
const TAU = PI * 2;
const U = FOLD_U;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));

/* ------------------------------------------------------------ how he stands ------------------------------------------------------------ */

/** At attention, and the sword at the carry. */
const CALM = stance({ lean: -0.03, twist: 0, crouch: 0, rx: -0.1, ry: 0, rz: 0.24, re: -1.36, rb: -1.5, ra: 0.06, rr: 0, lx: 0.02, ly: 0, lz: 0.2, le: -0.16, x0: 0, z0: 0.02, x1: 0, z1: -0.02, hx: 0.02 });
/** As it is in the picture: one foot before the other, and the sword across him. */
const UP = stance({ lean: 0.1, twist: 0.42, turn: 0.26, crouch: 0.1, rx: -0.5, ry: -0.3, rz: 0.5, re: -1.2, rb: -0.95, ra: -0.24, rr: 0, lx: -0.74, ly: 0.5, lz: 0.42, le: -1.24, x0: -0.03, z0: 0.3, x1: 0.05, z1: -0.28, hx: 0, hy: 0.06 }, CALM);
const STRUCK = stance({ lean: -0.34, twist: 0.5, turn: 0.1, roll: 0.1, crouch: 0.08, fwd: -0.07, rx: 0.3, rz: 1, re: -0.8, rb: -0.8, ra: 0.6, lx: -1.2, lz: 1, le: -0.5, z0: 0.16, z1: -0.4, hx: -0.3, hz: 0.2 }, UP);

/** Up, with both hands, and you may look at it; and down. */
const RAISES = stance({ lean: -0.3, twist: 0.24, turn: 0.1, crouch: -0.02, fwd: -0.06, rx: -2.72, ry: 0, rz: 0.16, re: -0.5, rb: -2.0, ra: 0.1, two: 1, x0: -0.02, z0: 0.26, x1: 0.02, z1: -0.26, hx: -0.2 }, UP);
const TOWERS = stance({ lean: -0.38, crouch: -0.03, rx: -2.9, rb: -2.3, hx: -0.28 }, RAISES);
const CLEAVES = stance({ lean: 0.66, tip: 0.1, twist: -0.1, turn: -0.06, crouch: 0.27, fwd: 0.16, rx: -1.16, ry: -0.1, rz: 0.06, re: -0.22, rb: 0.34, ra: 0, two: 1, x0: 0, z0: 0.6, x1: 0.02, z1: -0.46, hx: -0.16 }, UP);
/** From his left to his right, as flat as the page; and back. */
const ACROSS = stance({ lean: 0.14, twist: -0.9, turn: -0.5, crouch: 0.18, rx: -1.05, ry: -1.0, rz: 0.1, re: -1.3, rb: -0.1, ra: -1.5, rr: PI / 2, lx: 0.4, lz: 1, le: -0.5, x0: 0.04, z0: -0.3, x1: 0, z1: 0.34, hx: 0, hy: 0.24 }, UP);
const FLICKS = stance({ lean: 0.24, twist: 0.5, turn: 0.3, crouch: 0.22, fwd: 0.1, rx: -1.35, ry: 0.5, rz: 0.5, re: -0.14, rb: 0.02, ra: 0.5, rr: PI / 2, lx: -0.2, lz: 1.35, le: -0.2, x0: 0, z0: -0.36, x1: 0.02, z1: 0.48, hx: -0.02 }, UP);
const BACK = stance({ lean: 0.3, twist: -0.6, turn: -0.34, rx: -1.3, ry: -0.5, rz: 0, ra: -0.7, rr: -PI / 2, lx: 0.5, lz: 0.9, hy: 0.1 }, FLICKS);
/** In; and out like a windmill. */
const HUDDLES = stance({ lean: 0.4, twist: 0.5, turn: 0.2, crouch: 0.24, rx: -0.9, ry: -0.9, rz: 0, re: -1.9, rb: -1.5, ra: -0.1, lx: -0.9, ly: 0.9, lz: 0, le: -1.9, x0: 0.05, z0: 0.05, x1: -0.05, z1: -0.05, hx: 0.3 }, UP);
const TURNS_ROUND = stance({ lean: 0, twist: 0, turn: 0, crouch: -0.02, rx: 0, ry: 0, rz: 1.5, re: -0.04, rb: 0, ra: 1.5, lx: 0, ly: 0, lz: 1.5, le: -0.04, x0: 0.05, z0: 0, x1: -0.07, z1: 0.02, u1: 0.2, hx: -0.06, hy: 0 }, UP);
/** He bends for the corner; has it; and over with it, and a hand flat on that. */
const STOOPS = stance({ lean: 1.0, tip: 0.3, twist: 0.34, turn: 0.1, crouch: 0.3, fwd: -0.06, rx: 0.4, ry: 0, rz: 0.7, re: -0.7, rb: -0.5, ra: 1.1, lx: -1.3, lz: 0.1, le: -0.3, x0: -0.05, z0: 0.34, x1: 0.05, z1: -0.3, hx: 0.1 }, UP);
const LIFTS = stance({ lean: 0.1, tip: 0, twist: 0.5, turn: 0.2, crouch: 0.1, fwd: -0.04, rx: 0.3, rz: 0.9, rb: -0.6, lx: -2.3, lz: 0.2, le: -0.3, hx: -0.1 }, STOOPS);
const PRESSES = stance({ lean: 0.92, tip: 0.3, twist: 0.5, turn: 0.2, crouch: 0.38, fwd: 0.2, rx: 0.9, rz: 1.1, re: -0.5, rb: -0.7, ra: 1.2, lx: -1.4, lz: 0, le: -0.1, z0: 0.64, z1: -0.5, hx: -0.2 }, STOOPS);
/** In half, and in half again. */
const TUCKS = stance({ lean: 0.7, tip: 0.2, twist: 0, turn: 0, crouch: 0.36, rx: -1.3, ry: 0, rz: 0.02, re: -0.5, rb: 0.05, ra: 0, lx: -1.3, ly: 0, lz: 0.02, le: -0.5, x0: 0.08, z0: 0.04, x1: -0.08, z1: -0.04, hx: -0.3, hy: 0 }, UP);
const COMES_OUT = stance({ lean: 0.5, twist: -0.5, turn: -0.3, crouch: 0.3, fwd: 0.06, rx: -1.3, ry: 0.1, rz: 0.1, re: -0.1, rb: 0.06, ra: 0.06, lx: 0.6, lz: 0.7, le: -0.3, x0: 0, z0: -0.5, x1: 0, z1: 0.5, hx: -0.2 }, UP);

/**
 * And what a man has not. `thin`: how nearly he is edge-on; `dart`: he is one, this far; `opens`: its wings; `high` and `back`: where it is, in units, and `nose` which way that points;
 * `sails`: how far they are out; `spin`: how far round he has gone; `holds`: his left hand is on the corner, and `over` how far that has been turned
 */
const REST = { thin: 0, dart: 0, opens: 0, high: 15, back: 0, nose: 0, sails: 0, spin: 0, holds: 0, over: 0 };
export const MOVES = {
  paperblade: { wind: 1.1, rows: [[-1.1, null], [-0.62, RAISES], [-0.14, TOWERS], [0, CLEAVES, 'in'], [0.34, CLEAVES], [0.95, null]], more: [[-1.1, null], [0.95, null]] },
  papercuts: { wind: 1.15, rows: [[-1.15, null], [-0.6, ACROSS], [-0.1, ACROSS], [0.02, FLICKS, 'in'], [0.16, FLICKS], [0.3, BACK, 'io'], [0.5, BACK], [1.1, null]], more: [[-1.15, null], [1.1, null]] },
  paperdart: {
    wind: 1.25,
    rows: [[-1.25, null], [-0.86, TUCKS], [0.44, TUCKS], [0.5, COMES_OUT], [0.86, COMES_OUT], [1.35, null]],
    more: [
      [-1.25, null], [-0.86, { thin: 0.1 }], [-0.66, { thin: 1 }], [-0.64, { thin: 1, dart: 0.5 }], [-0.52, { thin: 1, dart: 1, high: 17 }], [-0.34, { thin: 1, dart: 1, opens: 1, high: 20 }, 'out'], [-0.08, { thin: 1, dart: 1, opens: 1, high: 24, back: -16, nose: 0.16 }], [0.04, { thin: 1, dart: 1, opens: 0.94, high: 17, nose: -0.06 }, 'in'],
      [0.3, { thin: 1, dart: 1, opens: 1, high: 13, nose: 0.05 }], [0.46, { thin: 1, dart: 1, opens: 0.9, high: 16, nose: 0.34 }], [0.56, { thin: 1, dart: 0.5, high: 18, nose: 0.5 }], [0.58, { thin: 1 }], [0.76, { thin: 0 }, 'out'], [1.35, null],
    ],
  },
  windmill: {
    wind: 1.2, rows: [[-1.2, null], [-0.76, HUDDLES], [-0.52, HUDDLES], [-0.24, TURNS_ROUND, 'out'], [0.7, TURNS_ROUND], [0.94, HUDDLES], [1.45, null]],
    more: [[-1.2, null], [-0.5, { sails: 0 }], [-0.22, { sails: 1 }, 'out'], [-0.1, { sails: 1, spin: -0.3 }], [0, { sails: 1, spin: 0.2 }, 'in'], [0.66, { sails: 1, spin: TAU * 2 - 0.3 }, 'lin'], [0.86, { sails: 0, spin: TAU * 2 }, 'out'], [0.861, { sails: 0, spin: 0 }], [1.45, null]],
  },
  dogear: {
    wind: 1.4, rows: [[-1.4, null], [-0.94, STOOPS], [-0.72, STOOPS], [-0.3, LIFTS], [-0.14, LIFTS], [0, PRESSES, 'in'], [0.46, PRESSES], [1.1, null]],
    more: [[-1.4, null], [-0.94, { holds: 1 }], [-0.72, { holds: 1, over: 0 }], [-0.3, { holds: 1, over: 0.52 }], [-0.14, { holds: 1, over: 0.56 }], [0, { holds: 1, over: 1 }, 'in'], [0.46, { holds: 1, over: 1 }], [0.7, { holds: 0, over: 1 }], [1.1, { over: 1 }]],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];
/** The corner of the floor: how far ahead of him it is creased, and how long it is from there to the point, in metres of him. */
export const CORNER = { at: 0.9, tip: 0.75 };

/* ------------------------------------------------------------ with the floor in his hands ------------------------------------------------------------ */

/** He has the edge of it; up; and down with it, all of that. Then he has it by the other side, and goes under it, and it is over him. */
const TAKES = stance({ lean: 1.12, tip: 0.34, twist: 0, turn: 0, crouch: 0.36, fwd: -0.04, rx: -1.2, rz: 0.2, re: -0.3, lx: -1.2, lz: 0.2, le: -0.3, x0: -0.08, z0: 0.14, x1: 0.08, z1: -0.14, hx: -0.2, hy: 0, rb: -0.9, ra: 0.9 }, UP);
const HEAVES = stance({ lean: -0.3, tip: 0, crouch: 0.02, fwd: -0.08, rx: -2.6, lx: -2.6, rz: 0.3, lz: 0.3, re: -0.3, le: -0.3, rb: -1.5, ra: 0.3, x0: -0.06, z0: 0.24, x1: 0.06, z1: -0.24, hx: -0.34 }, TAKES);
const SLAMS = stance({ lean: 0.95, tip: 0.24, crouch: 0.34, fwd: 0.06, rx: -1.3, lx: -1.3, re: -0.12, le: -0.12, z0: 0.34, z1: -0.34, rb: 0, ra: 0.9, hx: -0.3 }, TAKES);
const UNDER = stance({ lean: 0.16, tip: 0, crouch: 0.42, fwd: 0, rx: -2.6, lx: -2.6, re: -0.8, le: -0.8, rb: -1.6, ra: 0.5, z0: 0.3, z1: -0.3, hx: -0.24 }, TAKES);
const THROWS = stance({ lean: -0.5, tip: -0.1, crouch: 0.2, fwd: 0.06, rx: -3.0, lx: -3.0, re: -0.2, le: -0.2, rb: -2.6, ra: 0.3, z0: 0.34, z1: -0.4, hx: -0.5 }, TAKES);
Object.assign(TURNS, { rows: [[-1.3, null], [-0.9, TAKES], [-0.7, TAKES], [-0.16, HEAVES], [0, HEAVES], [0.2, SLAMS, 'in'], [0.42, SLAMS], [0.74, UNDER], [0.86, UNDER], [1.15, THROWS, 'in'], [1.4, THROWS], [2, null]] });

/* ------------------------------------------------------------ left to himself, by how far into it he is, 0 to 1 ------------------------------------------------------------ */

/** Up before his face; and away to the side; and he bows over it. */
const salutes = within(0.1, 0.22, 0.44, 0.52);
const sweeps = within(0.44, 0.54, 0.76, 0.9);
const SALUTE = stance({ lean: -0.06, rx: -0.9, ry: -0.5, rz: 0.1, re: -1.75, rb: -1.57, ra: -0.02, rr: PI / 2, hx: 0.08 }, CALM);
const BOW = stance({ lean: 0.5, tip: 0.1, crouch: 0.05, rx: 0.2, ry: 0, rz: 1.1, re: -0.1, rb: 0.24, ra: 0.9, lx: -0.5, ly: 0.9, lz: 0.1, le: -1.7, z0: 0.12, z1: -0.1, hx: 0.3 }, CALM);
/** What it says; and is there one? */
const reads = within(0.1, 0.24, 0.5, 0.62);
const looks = within(0.54, 0.66, 0.84, 0.94);
const READS = stance({ lean: 0.08, twist: 0.1, lx: -1.15, ly: 0.5, lz: 0.02, le: -1.5, hx: 0.34, hy: -0.24, hz: 0.1 }, CALM);
const LOOKS = stance({ lean: -0.04, twist: -0.2, lx: -0.5, ly: 0.3, lz: 0.16, le: -0.9, hx: -0.18, hy: -0.75, hz: -0.06 }, CALM);
/** From the guard to the point, twice, with his thumb. */
const hones = within(0.1, 0.22, 0.82, 0.94);
export const HONE = { from: 6, to: 19 };
const honed = (u) => lerp(HONE.from, HONE.to, 0.5 - 0.5 * cos(clamp((u - 0.24) / 0.54, 0, 1) * TAU * 1.5));
const HONES = stance({ lean: 0.14, twist: 0.3, rx: -0.5, ry: -0.5, rz: 0.3, re: -1.35, rb: -0.3, ra: -1.0, rr: 0, hx: 0.3, hy: -0.3, z0: 0.08, z1: -0.06 }, CALM);
/** There it goes; and he is himself again. */
const draught = within(0.1, 0.24, 0.6, 0.7);
const mixed = (to, k) => Object.fromEntries(Object.keys(to).map((c) => [c, lerp(CALM[c], to[c], k)]));

export const CREASE_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.34, twist: 0.3, crouch: 0.06, rx: 0.3, rz: 0.5, re: -0.9, rb: -0.5, ra: 0.3, lx: -0.6, le: -1.1 },
  habits: [
    ({ into: u }) => { const [a, b] = [salutes(u), sweeps(u)]; return a > b ? mixed(SALUTE, a) : mixed(BOW, b); },
    ({ into: u }) => { const [a, b] = [reads(u), looks(u)]; const o = mixed(READS, a); return b > 0 ? Object.fromEntries(Object.keys(o).map((c) => [c, lerp(o[c], LOOKS[c], b)])) : o; },
    ({ into: u }) => mixed(HONES, hones(u)),
    ({ into: u }) => { const k = draught(u); const w = sin(u * 62) * k; return { lean: -0.03 - 0.26 * k + 0.1 * w, roll: 0.1 * k + 0.09 * w, twist: 0.3 * k + 0.1 * sin(u * 47) * k, crouch: 0.1 * k, lx: 0.02 - 0.5 * k, lz: 0.2 + 1 * k + 0.2 * w, rz: 0.24 + 0.4 * k, z0: 0.02 + 0.2 * k, z1: -0.02 - 0.2 * k, hx: 0.02 - 0.2 * k, hz: 0.2 * w }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, [UP, UP, { hold: overAt(O), back: 0 }]])),
  stagger: STRUCK,
  beat: { breaths: 0.5, every: 8.2, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const O = s != null ? MOVES[blow] : null;
    const N = O ? along(O.more, REST, s, wind, O.wind) : { ...REST };
    const does = CREASE_KIND.habits.map((h) => (!O && m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
    const u = C.into ?? 0;
    shaped(m, N);
    hones2(m, does[2] * hones(u), u);
    // By the point of it, and up; and when it is over, flat along the crease.
    if (N.holds > 0) { const [a, r] = [N.over * PI, CORNER.tip * lerp(0.9, 0.16, ramp(0.56, 1, N.over))]; handTo(m, 'L', _v.set(0.02, r * sin(a) + 0.07, CORNER.at - r * cos(a)), smooth(N.holds), 0.4, 0.06); }
    const page = m.special && !m.special.broken ? pageAt(m.special.s) : null;
    if (page?.held) { const r = PAGE.hole * U * 10 / 2; handTo(m, 'L', _v.set(-0.18, (page.y + r * 2 * sin(page.th)) / 2 * 1 + 0.04, r * cos(page.th)), page.held, 0.4, 0.06); }
    flutters(m, dt, C, N, does[3] * draught(u));
  },
  fall: { gone: 0 },
};
const _v = new Vector3();
const THIN = 0.05;
/** What he is at the moment: himself, or his own edge, or a dart; and his sails. */
function shaped(m, N) {
  const { fighter: F, parts: p, walk: W } = m.model;
  const thin = smooth(clamp(N.thin, 0, 1));
  const gone = thin > 0.96;
  p.hip.scale.set(lerp(1, THIN, thin), 1, 1);
  p.hip.visible = !gone;
  // (What is not there has no feet to put down; nor has one who goes round as fast as that.)
  for (const L of W.legs) L.held = gone || N.sails > 0.3 ? 1 : 0;
  if (N.spin) F.base.rotation.y += N.spin;
  const { dart } = p;
  dart.visible = N.dart > 0.02 && gone;
  if (dart.visible) {
    const t = clock(m);
    dart.scale.set(1.2, 1.2, 1.2 * lerp(0.4, 1, smooth(clamp(N.dart, 0, 1))));
    dart.position.set(0, (N.high + 0.5 * sin(t * 9)) * U, N.back * U);
    dart.rotation.set(-N.nose, 0, 0.07 * sin(t * 7));
    const a = lerp(1.5, 0.14 + 0.05 * sin(t * 23), smooth(clamp(N.opens, 0, 1)));
    p.wingR.rotation.z = a;
    p.wingL.rotation.z = -a;
  }
  p.vanes.forEach((o, i) => {
    o.visible = N.sails > 0.02;
    const k = smooth(clamp(N.sails, 0, 1));
    o.scale.set(max(0.02, k), 1, lerp(0.3, 1, k));
    o.rotation.y = lerp(PI / 4, i * (PI / 2), k);
  });
}
/** His thumb along it. */
function hones2(m, k, u) {
  if (!(k > 0.002)) return;
  handTo(m, 'L', placed(m, m.model.parts.hand, _v, 0, honed(u) * U, 0), smooth(k), 0.6, 0.07);
}
/** Whatever is loose on him goes with the air; and there is not much of him that it does not go through. */
function flutters(m, dt, C, N, blown) {
  const p = m.model.parts;
  const t = clock(m);
  const [fb, lr] = drift(m, C, t, 1.4);
  const round = abs(N.spin) > 0.3 ? 0.5 : 0;
  swing(m, 'plume', p.plume, dt, { x: -clamp(fb * 1.3, -0.5, 0.7) - 0.5 * blown * (1 + 0.5 * sin(t * 21)) - round + 0.02 * sin(t * 1.6), z: lr * 1.4, stiff: 120, damp: 5 });
  // Seen from the side he is a page, and a page gives.
  p.body.rotation.z += 0.02 * sin(t * 1.4) + 0.035 * C.pace * sin(C.a * 2 + 0.6);
  p.hip.scale.z = 1 + 0.03 * sin(t * 1.9) + 0.16 * blown * sin(t * 26);
}

/* ------------------------------------------------------------ undone ------------------------------------------------------------ */

/** The sword goes; he looks at his hands; he is down; he is flat; and then a side at a time. */
export const DONE = { drops: 0.24, kneels: [0.4, 0.95], flat: [1.15, 1.6], opens: [1.66, 2.0, 2.34, 2.68], each: 0.42, gone: 4.9 };
const LOOKS_AT = stance({ lean: 0.2, twist: 0, turn: 0, crouch: 0.1, rx: -1.0, rz: 0.1, re: -1.0, lx: -1.0, lz: 0.1, le: -1.0, z0: 0.1, z1: -0.1, hx: 0.5 }, UP);
const KNEELS = stance({ lean: 0.7, twist: 0, crouch: 0.62, rx: -0.3, rz: 0.3, re: -0.2, lx: -0.3, lz: 0.3, le: -0.2, z0: 0.14, z1: -0.4, hx: 0.6 }, UP);
export function comesUndone(m, dt, u, { sfx, safe }) {
  const { parts: p, root } = m.model;
  const g = m.game;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  if (m.model.walk) m.model.walk.drop = 0;
  const pose = mix(mix(STRUCK, LOOKS_AT, smooth(ramp(0.1, 0.4, u))), KNEELS, smooth(ramp(...DONE.kneels, u)));
  const C = poseFighter(m, dt, pose, { t: clock(m), hk: 0, look: 0, rate: 12, calm: 0, breaths: 1 - ramp(0.8, 1.2, u) });
  hangCloth(m, dt);
  shaped(m, REST);
  const rang = (m.undone ||= {});
  const once = (key, at, f) => { if (rang[key] || u < at) return; rang[key] = true; safe(f); };
  if (letFall(m, 'sword', p.hand, u, { from: DONE.drops, long: 0.5, to: [1.5, 0.07, 0.2], turn: [PI / 2, -0.5, 0], over: 0.2, rock: 0.06 })) once('sword', 0, () => sfx(g, 900, 0.18, 'triangle', 0.06, -500));
  flutters(m, dt, { ...C, pace: 0 }, REST, 0.5 * ramp(0.9, 1.3, u));
  const k = smooth(ramp(...DONE.flat, u));
  p.hip.scale.set(1 + 0.5 * k, max(0.03, 1 - k), 1 + 0.5 * k);
  p.hip.position.y = lerp(p.hip.position.y, 0.06, k);
  p.hip.visible = k < 0.97;
  const { sheet } = p;
  sheet.visible = k > 0.5;
  sheet.scale.setScalar(lerp(0.6, 1.16, ramp(0.5, 1, k)));
  for (const [i, [o, axis, way]] of [[p.sheetR, 'z', 1], [p.sheetL, 'z', -1], [p.sheetF, 'x', -1], [p.sheetB, 'x', 1]].entries()) {
    const at = DONE.opens[i];
    const open = smooth(ramp(at, at + DONE.each, u));
    o.rotation[axis] = way * lerp(PI * 0.985 - 0.014 * i, 0, open) + way * 0.05 * sin((u - at - DONE.each) * 16) * ramp(at + DONE.each - 0.02, at + DONE.each, u) * Math.exp(-max(0, u - at - DONE.each) * 7);
    // (The corners of it are on the sides, and go over with the ends.)
    if (axis === 'x') for (const e of ['R', 'L']) p[`corner${i === 2 ? 'F' : 'B'}${e}`].rotation.x = o.rotation.x;
    once(`fold${i}`, at + 0.04, () => { sfx(g, 340 + 50 * i, 0.3, 'sawtooth', 0.05, -200); });
    once(`flat${i}`, at + DONE.each, () => { sfx(g, 90, 0.16, 'square', 0.1, -40); const c = o.children[0]; if (c) { o.localToWorld(_v.set(axis === 'z' ? way * 0.5 : 0, 0.05, axis === 'x' ? -way * 0.5 : 0)); g.fx.dust(_v.x, m.y, _v.z, 8, 1.6, 0xb8a888); } });
  }
  return C;
}

export function buildFoldedknight() {
  const model = buildMan(foldedForm(), {
    unit: U, bones: B, fists: true, kind: CREASE_KIND, held: 'sword', skirts: 'skirts', skirtTop: -1, weapon: { grip: -0.11 },
    hem: { stiff: 90, damp: 6, wide: 0.1 }, gait: { stride: 0.96, lift: 0.2, wide: 0.02, swing: 0.9 },
    extra(p, hang) {
      const root = p.hip.parent;
      p.plume = hang(p.head, [0, 9.9, -2], 'plume');
      p.dart = hang(root, [0, 15, 0], 'keel');
      p.wingR = hang(p.dart, [0, 0, 0], 'wingR');
      p.wingL = hang(p.dart, [0, 0, 0], 'wingL');
      p.vanes = [0, 1, 2, 3].map(() => hang(p.hip, [0, 6, 0], 'sail'));
      p.sheet = hang(root, [0, 0.25, 0], 'sheet');
      p.sheetR = hang(p.sheet, [SHEET.x, 0, 0], 'sheetR');
      p.sheetL = hang(p.sheet, [-SHEET.x, 0, 0], 'sheetL');
      p.sheetF = hang(p.sheet, [0, 0, SHEET.z], 'sheetF');
      p.sheetB = hang(p.sheet, [0, 0, -SHEET.z], 'sheetB');
      for (const k of ['R', 'L']) {
        p[`cornerF${k}`] = hang(p[`sheet${k}`], [0, 0, SHEET.z], `cornerF${k}`);
        p[`cornerB${k}`] = hang(p[`sheet${k}`], [0, 0, -SHEET.z], `cornerB${k}`);
      }
      for (const o of [p.dart, p.sheet, ...p.vanes]) o.visible = false;
    },
  });
  const { parts: p } = model;
  model.walk.busy = new RegExp(`wind|${Object.keys(MOVES).join('|')}|${TURNS.name}|recover|stagger`);
  p.strikers = [{ node: p.hand, kind: 'blade' }];
  p.bust = p.head;
  const his = { model, obj: model.root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0 };
  for (let i = 0; i < 40; i++) poseMan(his, 0.05, { t: 0 });
  return model;
}

