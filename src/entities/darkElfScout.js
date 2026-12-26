import { ramp, soon } from './beastMoves.js';
import { EDGE, SCOUT_AT, darkElfScoutForm } from './darkElfScoutForm.js';
import { buildElf, trappings } from './elfRig.js';
import { stance } from './man.js';

/**
 * How the Dark Elf Scout goes about it (his body is src/entities/darkElfScoutForm.js): low, on the balls of his feet, the
 * crescent up before him and his free hand feeling the air. Between fights he reads the ground, listens, and turns the blade
 * over in the light.
 */
const { sin, PI } = Math;

const CALM = stance({ lean: 0.1, twist: 0.26, turn: 0.14, crouch: 0.05, rx: 0.02, rz: 0.26, re: -1.3, rb: -0.7, ra: 0.12, lx: 0.06, lz: 0.2, le: -0.5, lw: -0.1, x0: -0.04, z0: 0.1, x1: 0.05, z1: -0.1, hx: 0.02 });
const UP = stance({ lean: 0.3, twist: 0.5, turn: 0.3, crouch: 0.13, rx: -0.42, rz: 0.42, re: -1.25, rb: -0.62, ra: 0.1, lx: -0.95, ly: 0, lz: 0.3, le: -0.85, lw: -0.45, x0: -0.05, z0: 0.24, x1: 0.08, z1: -0.24, hx: -0.02 }, CALM);

export const SCOUT_KIND = {
  calm: CALM, up: UP,
  plain: ['fall', 'back', 'dart'],
  run: { lean: 0.46, twist: 0.1, turn: 0, rx: 0.12, rz: 0.4, re: -1.35, rb: -0.5, ra: 0.1, lx: 0.1, lz: 0.24, le: -1.1, crouch: 0.09 },
  habits: [
    // He drops to a crouch and reads the ground with his fingers; he lifts his chin to listen; he turns the blade in the light.
    (C) => ({ crouch: 0.4, lean: 0.62, tip: 0.1, twist: -0.24, turn: 0, fwd: -0.05, lx: -0.62, lz: -0.02, le: -0.16 + 0.07 * sin(C.into * 9), lw: 0.35, rx: -0.5, rz: 0.55, re: -1.25, rb: -0.75, hx: 0.3 - 0.75 * ramp(0.55, 0.75, C.into), hy: 0.1, z0: 0.14, z1: -0.24 }),
    (C) => ({ hx: -0.2, hy: 0.5 * sin(C.into * 6.3), hz: 0.18, lean: 0.03, lx: -0.2, le: -0.75, crouch: 0.07 }),
    (C) => ({ rx: -0.62, rz: 0.05, re: -1.35, rb: -0.85, ra: -0.15 + 0.2 * sin(C.into * 7), rr: 0.55 * sin(C.into * 7), hx: 0.18, hy: -0.16, twist: 0.08, lx: 0.2, le: -0.9 }),
  ],
  blows: {
    // Straight down from over his shoulder, up on his toes and then all the way into it.
    fall: [
      stance({ lean: -0.2, tip: -0.08, twist: 0.6, turn: 0.26, crouch: 0.02, rx: -2.75, rz: 0.24, re: -0.95, rb: -2.7, lx: -1.35, lz: 0.16, le: -0.3, lw: -0.4, z0: 0.28, z1: -0.2, jaw: 0.2, hx: 0.04 }, UP),
      stance({ lean: 0.62, tip: 0.18, twist: -0.4, turn: -0.2, crouch: 0.24, rx: -1.2, rz: -0.16, re: -0.16, rb: 0.5, ra: -0.12, lx: 0.95, lz: 0.55, le: -0.35, z0: 0.46, z1: -0.34, jaw: 0.4, hx: 0.02 }, UP), { swing: 0.17, past: 0.1, hold: 0.24, back: 0.5 },
    ],
    // Up and across, from beside his left hip, turning his whole back into it.
    back: [
      stance({ lean: 0.36, twist: -1.05, turn: -0.42, crouch: 0.2, rx: -0.85, rz: -0.72, re: -1.45, rb: 0.12, ra: -1.15, rr: -1.4, lx: 0.4, lz: 0.5, le: -0.8, z0: 0.18, z1: -0.24, jaw: 0.08 }, UP),
      stance({ lean: 0.12, twist: 0.95, turn: 0.42, crouch: 0.1, rx: -1.6, rz: 0.7, re: -0.16, rb: -0.35, ra: 0.6, rr: -1.4, lx: -0.7, lz: 0.75, le: -0.4, z0: 0.34, z1: -0.16, jaw: 0.4 }, UP), { swing: 0.18, late: 0.07, past: 0.16, hold: 0.24, back: 0.5 },
    ],
    // Down almost to the ground, and out of it at full stretch, the point first.
    dart: [
      stance({ lean: 0.34, tip: 0.1, twist: 0.85, turn: 0.45, crouch: 0.32, fwd: -0.16, rx: 0.5, rz: 0.2, re: -1.95, rb: -0.1, lx: -1.25, lz: 0.05, le: -0.15, lw: -0.5, z0: 0.24, z1: -0.34, jaw: 0.05, hx: -0.12 }, UP),
      stance({ lean: 0.66, tip: 0.16, twist: -0.7, turn: -0.42, crouch: 0.3, fwd: 0.2, rx: -2.1, rz: -0.06, re: -0.05, rb: 0.06, lx: 1.15, lz: 0.42, le: -0.12, z0: -0.4, z1: 0.62, jaw: 0.4, hx: -0.16 }, UP), { swing: 0.14, late: 0.01, past: 0.06, hold: 0.28, back: 0.55 },
    ],
  },
  stagger: stance({ lean: -0.3, twist: -0.4, turn: -0.14, crouch: 0.12, rx: -0.6, rz: 0.75, re: -0.8, rb: -0.5, ra: 0.4, lx: -0.8, lz: 0.85, le: -0.6, z0: 0.22, z1: -0.36, hx: 0.3, jaw: 0.35 }, CALM),
  beat: { breaths: 2.1, every: 2.9 },
  fall: { way: 1, flat: 0.27, knees: 0.42, down: 0.86, drop: { from: 0.14, to: [0.95, 0.75], turn: 0.7, over: PI / 2 } },
  each(m, dt, C) {
    trappings(m, dt, C);
  },
  fallen(m, dt, u, { over }) {
    const { parts: p } = m.model;
    // His cloak comes down over him a moment after he does.
    const late = ramp(0.7, 1.3, u);
    p.cloak.rotation.x += (0.5 * over * (1 - late) - 0.2 * late - p.cloak.rotation.x) * soon(dt, 9);
    p.cloak.rotation.z += (0 - p.cloak.rotation.z) * soon(dt, 6);
    p.tail.rotation.x += (-0.5 * over - p.tail.rotation.x) * soon(dt, 7);
    p.tail.rotation.z += (0.55 * over * (m.deadSide || 1) - p.tail.rotation.z) * soon(dt, 7);
    for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) cap.quaternion.identity().slerp(arm.quaternion, 0.42);
  },
};

const LOOK = {
  kind: SCOUT_KIND, at: SCOUT_AT, held: 'blade', skirts: 'skirts', skirtTop: -1.2, edge: EDGE, weapon: { grip: 0 }, hem: { stiff: 66, damp: 6.5 },
  cloths: { cloak: { top: -2, wide: 0.24, stiff: 38, damp: 5.5, behind: true } },
  gait: { stride: 1.08, lift: 0.18, swing: 1.05 },
  extra(p, hang) {
    p.cloak = hang(p.body, SCOUT_AT.cloak, 'cloak');
    p.tail = hang(p.head, SCOUT_AT.tail, 'tail');
    const [x, y, z] = SCOUT_AT.cap;
    p.capR = hang(p.body, [x, y, z], 'pauldron');
    p.capL = hang(p.body, [-x, y, z], 'peltL');
  },
};

export function buildDarkElfScout() {
  return buildElf(darkElfScoutForm(), LOOK);
}
