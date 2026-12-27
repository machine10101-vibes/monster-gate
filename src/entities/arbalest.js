import { ARBALEST_AT, CRANK, HALF, NOCK, TIP, arbalestForm } from './arbalestForm.js';
import { clamp, lerp, ramp } from './beastMoves.js';
import { DWARF_U } from './dwarfForm.js';
import { buildDwarf, hangings } from './dwarfRig.js';
import { fade, gather } from './elfRig.js';
import { stance, swing } from './man.js';

/**
 * How the Blackrock Arbalest goes about it (his body is src/entities/arbalestForm.js): planted and in no hurry, the great bow
 * level before him, the pavise on his back. He shoots from the shoulder, or squats behind it like a gun on its carriage; it
 * throws him back on his heel, and he winds it up again with the crank on its side, four turns, before he takes a step. Left
 * alone he gives the crank a turn and listens to it, looks along the rail, or shrugs the shield higher.
 */
const { atan2, cos, exp, hypot, max, min, sin, PI } = Math;

const CALM = stance({ lean: 0.08, twist: 0.37, turn: 0.2, crouch: 0.05, rx: -0.75, ry: -1.38, rz: 0.14, re: -1.28, rb: -0.11, ra: 0.45, rr: 0.83, two: 1, lx: -0.3, lz: 0.2, le: -1.1, x0: -0.06, z0: 0.12, x1: 0.06, z1: -0.1, hy: -0.35, hx: 0.05 });
const UP = stance({ lean: 0.16, twist: 0.46, turn: 0.26, crouch: 0.12, rx: -1.38, ry: -1.18, rz: -0.39, re: -1.23, rb: -0.46, ra: 0.01, rr: 0.76, two: 1, z0: 0.24, z1: -0.2, x0: -0.06, x1: 0.08, hy: -0.5, hx: 0.02 }, CALM);

/** How the shield leans on his back. */
const PROP = 0.06;
/** Where along the stock his left hand has hold of it, in metres from his right. */
const HOLD = 0.4;
/** How the shot goes, by seconds from the moment the bolt leaves: the string lies slack, his hand is on the crank, it is wound home, his hand is back under the stock. */
const WOUND = [0.26, 0.44, 1.02, 1.2];
const TURNS = 3;

/** The third of his habits: he sinks and comes up under the shield, twice. */
const hitch = (into) => (into > 0.36 && into < 0.72 ? sin(((into - 0.36) / 0.36) * 2 * PI) ** 2 : 0);

export const ARBALEST_KIND = {
  calm: CALM, up: UP,
  shots: ['shoulder', 'squat'],
  run: { lean: 0.3, twist: 0.4, turn: 0.1, crouch: 0.1 },
  habits: [
    // His hand on the crank, his ear down to it; one eye along the rail; and a hitch of the shoulders that settles the shield.
    (C) => ({ hx: 0.26, hy: -0.3, hz: 0.34 + 0.02 * sin(C.into * 26), lean: 0.14 }),
    (C) => ({ rx: -1.62, ry: -0.98, rz: -0.5, re: -1.12, rb: -0.42, ra: -0.22, rr: 0.78, twist: 0.42, turn: 0.3, hx: 0.12, hy: -0.62, hz: -0.24 + 0.02 * sin(C.into * 17), lean: 0.06 }),
    (C) => ({ crouch: 0.05 + 0.1 * hitch(C.into), lean: 0.12 + 0.12 * hitch(C.into), hx: 0.1 - 0.2 * hitch(C.into), hy: 0.3 * sin(C.into * 6) }),
  ],
  blows: {
    shoulder: [
      stance({ lean: 0.1, tip: 0.02, twist: 0.39, turn: 0.32, crouch: 0.12, rx: -1.87, ry: -0.85, rz: -0.59, re: -1.06, rb: -0.41, ra: -0.46, rr: 0.79, two: 1, z0: 0.32, z1: -0.24, hx: 0.08, hy: -0.7, hz: -0.22, jaw: 0.02 }, UP),
      stance({ lean: -0.06, tip: -0.04, twist: 0.8, turn: 0.38, crouch: 0.12, fwd: -0.04, rx: -1.95, ry: -0.79, rz: -0.61, re: -0.95, rb: -0.91, ra: -0.61, rr: 0.87, two: 1, z0: 0.3, z1: -0.28, hx: 0.02, hy: -0.7, hz: -0.1, jaw: 0.2 }, UP), { swing: 0.03, past: 0.05, hold: 0.2, back: 0.7 },
    ],
    squat: [
      stance({ lean: 0.2, tip: 0.03, twist: 0.27, turn: 0.3, crouch: 0.4, rx: -1.96, ry: -0.99, rz: -0.68, re: -1.06, rb: -0.39, ra: -0.36, rr: 0.87, two: 1, z0: 0.36, z1: -0.34, x0: -0.2, x1: 0.2, hx: 0.06, hy: -0.7, hz: -0.2, jaw: 0.02 }, UP),
      stance({ lean: 0.04, tip: -0.02, twist: 0.7, turn: 0.36, crouch: 0.4, fwd: -0.03, rx: -1.67, ry: -0.84, rz: -0.51, re: -1.17, rb: -0.71, ra: -0.33, rr: 0.67, two: 1, z0: 0.36, z1: -0.34, x0: -0.2, x1: 0.2, hx: 0.02, hy: -0.7, hz: -0.1, jaw: 0.2 }, UP), { swing: 0.03, past: 0.05, hold: 0.24, back: 0.7 },
    ],
  },
  stagger: stance({ lean: -0.22, twist: 0.6, turn: 0.2, crouch: 0.1, two: 1, z0: 0.2, z1: -0.28, hx: 0.26, jaw: 0.35, rx: -0.24, ry: -1.4, rz: 0.75, re: -1.28, rb: -0.09, ra: 0.84, rr: 0.97 }, CALM),
  beat: { breaths: 1.7, every: 3.4, slouch: 0.06 },
  fall: { way: 1, flat: 0.62, knees: 0.42, down: 0.95, drop: { from: 0.04, to: [0.95, 0.35], turn: 0.5, over: 0, long: 0.42 } },
  // Everyone counts from the same shot, whatever World 1 has him do next.
  after(stand, m, dt, s) {
    m.fired = s != null ? (s < 0 ? null : s) : m.fired == null || m.fired > 3 ? null : m.fired + dt;
  },
  each(m, dt, C, s, wind) {
    const [fb] = hangings(m, dt, C);
    gather(m, dt, s, wind);
    load(m, dt, C);
    // The shield knocks against his back as he steps, and swings out when the bow throws him back.
    const kick = s != null && s >= 0 ? sin(min(1, s / 0.3) * PI) * 0.14 : 0;
    const up = habitOf(m, 2) * hitch(C.into - 0.03);
    swing(m, 'pavise', m.model.parts.pavise, dt, { x: kick + max(0, fb) * 0.3 + C.pace * 0.05 * max(0, sin(C.a * 2)) ** 2, z: C.pace * 0.06 * sin(C.a), stiff: 120, damp: 11, rest: [PROP, 0, 0] });
    m.model.parts.pavise.position.y = (ARBALEST_AT.pavise[1] + 1.5 * up) * DWARF_U;
  },
  fallen(m, dt, u, { over }) {
    const { parts: p } = m.model;
    fade(m, dt);
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, 0.4);
    p.beard.rotation.set(0.1 * over - 0.45 * ramp(0.72, 0.92, u) * (1 - ramp(0.92, 1.35, u)), 0, 0.14 * over * (m.deadSide || 1));
    p.jaw.rotation.x = 0.26 * over;
    // He lies on his face; the shield comes down on him a moment after, and lies a little across.
    p.pavise.rotation.set(PROP + 0.34 * ramp(0.4, 0.8, u) * (1 - ramp(0.9, 1.12, u)) - 0.05 * over, 0, 0.12 * over * (m.deadSide || 1));
  },
};
/** How far over he has gone to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === ARBALEST_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);

/** The bow, `s` seconds after the shot: `at` how far up the stock the string is held, `wound` how far the crank has gone, 0 to 1, `reach` how far his hand is on it, `bolt` whether there is one on the rail. */
export function bowAt(s) {
  const [slack, grip, home, done] = WOUND;
  const [from, to] = NOCK;
  if (s == null || s < 0 || s >= done) return { at: from, wound: 0, reach: 0, bolt: true };
  const u = clamp((s - grip) / (home - grip), 0, 1);
  // Each half turn of the crank is a pull and a breath.
  const wound = u - sin(u * TURNS * 2 * PI) / (TURNS * 2 * PI) * 0.8;
  // It flies forward and shivers.
  const at = s < grip ? to + 0.6 * cos(s * 120) * exp(-s * 16) - (to - from) * max(0, 1 - s / 0.02) : to + (from - to) * wound;
  return { at, wound, reach: ramp(slack, grip, s) * (1 - ramp(home, done, s)), bolt: s > home + 0.04 };
}
/** `turn`: where the crank's handle is, in radians from straight up the stock. */
export const crankAt = (wound) => 1.1 + wound * TURNS * 2 * PI;

function load(m, dt, C) {
  const { parts: p, fighter: F } = m.model;
  const { at, wound, bolt } = bowAt(m.fired);
  // His hand is put on it before this is run, so it is told where the handle will be.
  const next = bowAt(m.fired == null ? null : m.fired + dt);
  // Left alone he tries it: back a click, and home again.
  const tried = habitOf(m, 0);
  const reach = max(next.reach, tried);
  const back = 0.5 * tried * max(0, sin(C.into * 26));
  p.crank.rotation.x = crankAt(wound) - back;
  const a = crankAt(next.wound) - back;
  const [x, y, z] = CRANK.at;
  F.weapon.grip = lerp(HOLD, (y + CRANK.arm * cos(a)) * DWARF_U, reach);
  F.weapon.beside = [(x - CRANK.out) * reach * DWARF_U, (z + CRANK.arm * sin(a)) * reach * DWARF_U];
  lay(p, at);
  p.bolt.visible = bolt;
}
/** Each half of the string from the end of the bow to where it is held. */
function lay(p, at) {
  for (const [o, side] of [[p.stringL, -1], [p.stringR, 1]]) {
    const [x, y] = [-side * TIP[0], at - TIP[1]];
    o.rotation.z = atan2(-x, y);
    o.scale.y = hypot(x, y) / HALF;
  }
}

const LOOK = {
  kind: ARBALEST_KIND, at: ARBALEST_AT, held: 'crossbow', skirts: 'skirts', skirtTop: -1, weapon: { grip: HOLD, palm: 0.02, out: 0.8, span: [-0.1, 0.7] }, hem: { stiff: 74, damp: 7, wide: 0.2 },
  gait: { lift: 0.13 },
  extra(p, hang) {
    p.pavise = hang(p.body, ARBALEST_AT.pavise, 'pavise');
    p.gun = p.hand;
    p.muzzle = hang(p.hand, ARBALEST_AT.mouth, null);
    p.muzzle.name = 'muzzle';
    p.crank = hang(p.hand, CRANK.at, 'crank');
    p.bolt = hang(p.hand, [0, NOCK[0], ARBALEST_AT.high - 0.2], 'bolt');
    for (const [k, s] of [['stringL', -1], ['stringR', 1]]) p[k] = hang(p.hand, [s * TIP[0], TIP[1], ARBALEST_AT.high], 'string');
    lay(p, NOCK[0]);
  },
};

export function buildArbalest() {
  return buildDwarf(arbalestForm(), LOOK);
}
