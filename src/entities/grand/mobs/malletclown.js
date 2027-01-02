import { Vector3 } from 'three';
import { lerp, ramp } from '../../beastMoves.js';
import { clock, leap } from '../../elfRig.js';
import { buildMan, stance } from '../../man.js';
import { CLOWN_BONES, CLOWN_U, MALLET, malletclownForm } from '../malletclownForm.js';

/**
 * How a Midnight Clown goes about it (his body is src/entities/grand/malletclownForm.js). He has it over his shoulder, and he goes along on
 * his heels. Before he hits you with it he holds it out at his side where you can see it, and looks at you, and waits; and then it comes round. Or he
 * puts the end of it into you like a man with a billiard cue; or he is up in the air with it in both hands. Left alone he tries
 * his nose, twice; bows, and looks up from there to see how that went; stands it on its head and leans on it, waiting for the laugh; and
 * has one himself, without any noise, holding on to his trousers.
 */
const { max, PI, sin } = Math;
const U = CLOWN_U;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const blend = (k, a, b) => { const o = {}; for (const q in b) o[q] = lerp(a[q] ?? 0, b[q], k); return o; };

const CALM = stance({ lean: 0.02, twist: 0.06, turn: 0.04, crouch: 0.05, rx: -0.5, rz: 0.42, re: -1.75, rb: -2.15, ra: 0.3, rr: -0.4, lx: 0.12, lz: 0.72, le: -1.1, x0: -0.07, z0: 0.05, x1: 0.07, z1: -0.04, hx: 0.04, hz: 0.1 });
const UP = stance({ lean: 0.2, twist: 0.3, turn: 0.18, crouch: 0.12, rx: -0.55, rz: 0.6, re: -1.55, rb: -2.0, ra: 0.4, rr: -0.4, lx: -0.85, lz: 0.55, le: -0.9, x0: -0.08, z0: 0.18, x1: 0.1, z1: -0.16, hx: 0.02, hz: 0.14 }, CALM);

/* ------------------------------ what he gets up to, by how far into it he is, 0 to 1 ------------------------------ */

/** His hand on his nose: once, and again to be sure. */
const reaches = within(0.1, 0.24, 0.72, 0.88);
const honks = (u) => max(within(0.3, 0.34, 0.38, 0.44)(u), within(0.5, 0.54, 0.58, 0.66)(u));
const bows = within(0.1, 0.34, 0.74, 0.92);
const peeps = within(0.42, 0.52, 0.68, 0.76);
/** It stands on its head, and he leans on that, one foot over the other. */
const stands = within(0.08, 0.24, 0.84, 0.95);
const taps = (u) => max(0, sin((u - 0.36) * PI * 2 * 9)) * within(0.36, 0.4, 0.7, 0.74)(u);
const laughs = within(0.1, 0.2, 0.78, 0.92);
const LEANS = { lean: 0.16, twist: 0.2, turn: 0.06, roll: -0.08, crouch: 0.02, rx: -0.5, rz: 0.62, re: -0.95, rb: 1.5, ra: 0, rr: 0, two: 0, lx: 0.1, lz: 0.72, le: -1.1, side: 0.03, hz: 0.24, hx: 0.02 };

/* ------------------------------ the one that he shows you ------------------------------ */

/** Out at his side, standing up, with the star on the end of it to you. */
const SHOWS = stance({ lean: -0.1, twist: 0.16, turn: 0.1, roll: -0.06, crouch: 0.03, rx: -0.85, rz: 1.1, re: -0.55, rb: -1.5, ra: 0.18, rr: 0, lx: -0.9, lz: 1.35, le: -0.35, x0: -0.08, z0: 0.08, x1: 0.1, z1: -0.1, hx: 0.06, hz: 0.34, hy: -0.1 }, UP);
const WOUND = stance({ lean: 0.18, twist: 1.02, turn: 0.5, crouch: 0.2, rx: -0.45, rz: 1.25, re: -0.85, rb: -0.35, ra: 1.5, rr: 1.4, two: 1, lx: -1.1, lz: 0.1, le: -0.4, x0: -0.12, z0: 0.3, x1: 0.14, z1: -0.28, hx: 0, hz: 0.1 }, UP);
const side = { ...SHOWS };
/** Where he has it `s` seconds from its landing: shown, and waited over, and only then drawn back. */
function shows(s) { const k = ramp(-0.42, -0.2, s); for (const q in side) side[q] = lerp(SHOWS[q], WOUND[q], k); }

export const CLOWN_KIND = {
  calm: CALM, up: UP, plain: ['side', 'lunge', 'overhead'],
  run: { lean: 0.3, crouch: 0.05, rx: -0.35, rz: 0.5, re: -1.8, rb: -2.3, lx: -0.5, lz: 1.2, le: -0.5, hx: 0 },
  time: (s, wind, blow) => { if (blow === 'side') shows(s); return s; },
  habits: [
    ({ into: u }) => { const [k, b] = [reaches(u), honks(u)]; return { ...blend(k, CALM, { lx: -1.62, ly: 0.62, lz: -0.02, le: -1.52, hx: 0.06, hz: 0, lean: 0 }), hx: 0.04 + 0.1 * b, lean: 0.02 - 0.05 * b, crouch: 0.05 + 0.03 * b }; },
    ({ into: u }) => { const [k, p] = [bows(u), peeps(u)]; return blend(k, CALM, { lean: 0.78 - 0.1 * p, twist: 0.1, crouch: 0.1, lx: -0.5, ly: 0.9, lz: 0.1, le: -1.9, rx: -0.2, rz: 0.9, re: -1.5, rb: -2.2, ra: 0.55, z0: 0.24, z1: -0.12, hx: 0.5 - 0.95 * p, hz: 0.1 + 0.34 * p }); },
    ({ into: u }) => { const k = stands(u); return { ...blend(k, CALM, LEANS), crouch: 0.03 + 0.02 * taps(u) * k, hz: lerp(0.1, 0.26 + 0.05 * taps(u), k) }; },
    ({ into: u }) => { const k = laughs(u); const h = sin(u * 150) * k; return { ...blend(k, CALM, { lx: -0.32, ly: 0.7, lz: 0.2, le: -1.5, twist: -0.12, hx: -0.26, hz: -0.16 }), lean: lerp(0.02, -0.1, k) + 0.045 * h, crouch: 0.05 + 0.05 * k + 0.018 * h, roll: 0.05 * k * sin(u * 26) }; },
  ],
  blows: {
    side: [
      side,
      stance({ lean: 0.3, tip: 0.06, twist: -1.0, turn: -0.5, crouch: 0.18, side: -0.05, rx: -1.2, rz: -0.5, re: -1.1, rb: 0.04, ra: -0.75, rr: 1.5, two: 1, lx: -0.6, lz: 0.2, le: -0.7, x0: -0.14, z0: 0.02, x1: 0.1, z1: 0.3, hx: -0.04, hz: -0.2 }, UP), { swing: 0.2, late: 0.04, past: 0.16, hold: 0.28, back: 0.5 },
    ],
    // Along the haft of it, with one eye shut; and the end of it is in your stomach.
    lunge: [
      stance({ lean: 0.34, twist: 0.86, turn: 0.5, crouch: 0.24, fwd: -0.14, rx: 0.7, rz: 0.7, re: -1.6, rb: -0.1, ra: -0.1, rr: 0, two: 0.999, lx: -1.0, lz: 0.1, le: -0.5, x0: -0.06, z0: 0.34, x1: 0.1, z1: -0.34, hx: 0.06, hz: 0.28 }, UP),
      stance({ lean: 0.34, tip: 0.1, twist: 0.2, turn: 0.16, crouch: 0.2, fwd: 0.24, rx: -1.5, rz: 0.24, re: -0.3, rb: -0.06, ra: -0.12, rr: 0, two: 0.999, lx: -1.1, lz: 0.1, le: -0.3, x0: -0.06, z0: 0.62, x1: 0.12, z1: -0.42, hx: 0.02, hz: -0.1 }, UP), { swing: 0.13, late: 0.01, past: 0.05, hold: 0.26, back: 0.46 },
    ],
    overhead: [
      stance({ lean: -0.24, twist: 0.1, turn: 0.06, crouch: 0.03, rx: -2.5, rz: 0.1, re: -0.95, rb: -2.55, ra: 0, rr: 0, two: 1, lx: -2.2, lz: 0.1, le: -0.9, x0: -0.14, z0: 0.1, x1: 0.14, z1: -0.1, hx: 0.16, hz: 0 }, UP),
      stance({ lean: 0.74, tip: 0.2, twist: -0.06, crouch: 0.3, fwd: -0.04, rx: -1.0, rz: -0.35, re: -0.5, rb: 0.56, ra: 0, rr: 0, two: 1, lx: -1, lz: 0.1, le: -0.3, x0: -0.2, z0: 0.16, x1: 0.2, z1: -0.1, hx: -0.16, hz: 0 }, UP), { swing: 0.19, late: 0, past: 0.04, hold: 0.34, back: 0.5 },
    ],
  },
  stagger: stance({ lean: -0.26, twist: 0.4, turn: 0.16, crouch: 0.12, rx: -0.9, rz: 1.1, re: -0.7, rb: -1.3, ra: 0.7, lx: -1.3, lz: 1.3, le: -0.4, z0: 0.16, z1: -0.3, hx: -0.16, hz: 0.34 }, CALM),
  beat: { breaths: 2.6, every: 6, slouch: 0.03 },
  each(m, dt, C, s, wind, blow) {
    const { parts: p } = m.model;
    const t = clock(m);
    if (blow === 'overhead' && s != null) leap(m, 0.6 * ramp(-0.4, -0.18, s) * (1 - ramp(-0.13, 0.01, s) ** 2), { tuck: 0.3 });
    // From one foot to the other, as if to music; and his head goes the other way, and stops when he has something to show you.
    const sways = sin(t * 2.6) * (1 - 0.6 * C.pace) * (s == null ? 1 : 0);
    p.body.rotation.z += 0.04 * sways;
    p.head.rotation.z -= 0.09 * sways;
    lands(m, s, blow);
  },
  fall: { way: -1, flat: 0.36, knees: 0.3, down: 0.84, gone: 2.2, drop: { from: 0.14, to: [1.15, 0.7], turn: 1.2, over: PI / 2, tilt: 0.2 } },
  fallen: (m, dt, u) => ends(m, u),
};

const _v = new Vector3();
const STARS = [0xfff0b8, 0xffc860, 0xff4a9a, 0x3ad8c8];
/** What the end of it does to the boards, and the stars that you see. */
function lands(m, s, blow) {
  if (s == null || s < 0 || s > 0.3 || m.struckN === m.stateN) return;
  m.struckN = m.stateN;
  const g = m.game;
  m.model.parts.hand.localToWorld(_v.set(0, (MALLET.at + (blow === 'lunge' ? 4 : 0)) * U, (blow === 'overhead' ? MALLET.half : 0) * U));
  const y = max(_v.y, m.y + 0.15);
  g?.fx?.burst?.(_v.x, y, _v.z, STARS, 14, 3.4, 0.08, 0.5);
  if (blow !== 'overhead') return;
  g?.fx?.dust?.(_v.x, m.y, _v.z, 9, 2, 0xa8987c);
  g?.vfx?.ring?.(_v.x, m.y + 0.06, _v.z, { color: 0xffc860, r0: 0.2, r1: 1.5, life: 0.3, thick: 0.14 });
}
/** He goes over backwards, as he has ten thousand times, and it was always the biggest laugh; and paper stars come out of the ruff. */
function ends(m, u) {
  if (u < 0.84 || m.popped) return;
  m.popped = true;
  const g = m.game;
  m.model.parts.head.getWorldPosition(_v);
  g?.fx?.burst?.(_v.x, _v.y + 0.3, _v.z, STARS, 30, 3.6, 0.09, 1.1);
  g?.audio?.tone?.(310, 0.16, 'square', 0.04, -90);
  g?.audio?.tone?.(196, 0.3, 'square', 0.04, -50);
}

export function buildMalletclown() {
  const model = buildMan(malletclownForm(), {
    unit: U, bones: CLOWN_BONES, fists: true, kind: CLOWN_KIND, held: 'mallet',
    weapon: { grip: 0.1, span: [-5, 5] }, gait: { stride: 0.92, lift: 0.2, wide: 0.05, swing: 0.5 },
    extra(p, hang) { p.braces = hang(p.body, [0, 0, 0], 'braces'); },
  });
  model.edge = [(MALLET.at - 3) * U, (MALLET.at + 4) * U];
  return model;
}
