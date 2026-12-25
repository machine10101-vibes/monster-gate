import { clamp, lerp } from './beastMoves.js';
import { buildMan, drift, stance, swing } from './man.js';
import { PIRATE, pirateForm } from './pirateForm.js';

/**
 * How the Pirate goes about it (his body is src/entities/pirateForm.js, the way any man moves src/entities/man.js): with a
 * roll to his walk as if the ground were a deck, and a cutlass he fights with as he brawls, all shoulder.
 */
const { sin, PI, abs } = Math;

const CALM = stance({ lean: -0.02, twist: 0.12, turn: 0.05, crouch: 0.025, rx: 0.1, rz: 0.26, re: -1.05, rb: -0.5, ra: 0.12, lx: 0.12, lz: 0.42, ly: 0.55, le: -1.35, x0: -0.05, z0: 0.09, x1: 0.06, z1: -0.07, hx: 0.02 });
const UP = stance({ lean: 0.13, twist: 0.42, turn: 0.26, crouch: 0.085, rx: -0.62, rz: 0.34, re: -1.0, rb: -0.72, ra: 0.1, lx: -0.55, ly: 0, lz: 0.34, le: -1.05, x0: -0.03, z0: 0.2, x1: 0.06, z1: -0.2 }, CALM);

export const PIRATE_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.2, twist: 0.06, turn: 0, rx: 0.15, rz: 0.34, re: -1.2, rb: -0.35, lx: -0.05, lz: 0.2, le: -1.0, crouch: 0.05 },
  habits: [
    // He shades his eyes and looks out to sea, tries the edge of his cutlass on his thumb, and weighs it in his fist.
    (C) => ({ lx: -2.05, ly: 0.2, lz: 0.42, le: -1.95, lw: -0.3, hx: -0.06, hy: 0.4 * sin(C.into * 7), lean: 0.05 }),
    (C) => ({ rx: -0.72, rz: -0.12, re: -1.25, rb: -0.85, ra: -0.45, lx: -0.8, ly: 0.1, lz: -0.2, le: -1.35, lw: 0.2, hx: 0.34, hy: 0.18 + 0.05 * sin(C.into * 30), twist: 0 }),
    (C) => ({ rx: -0.35, rz: 0.4, re: -1.25, rb: -0.7 + 0.25 * sin(C.into * 6), ra: 0.25 * sin(C.into * 6 + 1), hx: 0.12, hy: -0.2, twist: 0.2 }),
  ],
  blows: {
    overhead: [
      stance({ lean: -0.2, tip: -0.06, twist: 0.55, turn: 0.22, crouch: 0.06, rx: -2.7, rz: 0.25, re: -1.05, rb: -2.75, lx: -1.15, ly: 0, lz: 0.2, le: -0.5, z0: 0.22, z1: -0.16, jaw: 0.3, hx: 0.02 }, UP),
      stance({ lean: 0.5, tip: 0.14, twist: -0.42, turn: -0.2, crouch: 0.14, rx: -1.28, rz: -0.16, re: -0.2, rb: 0.5, ra: -0.12, lx: 0.65, ly: 0, lz: 0.6, le: -0.6, z0: 0.42, z1: -0.28, jaw: 0.42, hx: 0.04 }, UP), { past: 0.1, hold: 0.26, back: 0.5 },
    ],
    side: [
      stance({ lean: 0.04, twist: 1.1, turn: 0.45, crouch: 0.1, rx: -1.45, rz: 0.95, re: -0.95, rb: -0.7, ra: 0.75, rr: 1.3, lx: -1.2, ly: 0, lz: 0.05, le: -0.5, z0: 0.24, z1: -0.2, jaw: 0.1 }, UP),
      stance({ lean: 0.3, twist: -0.95, turn: -0.42, crouch: 0.15, rx: -1.35, rz: -0.35, re: -0.18, rb: 0.14, ra: -0.85, rr: 1.45, lx: 0.6, ly: 0, lz: 0.75, le: -0.4, z0: 0.06, z1: 0.24, jaw: 0.38 }, UP), { swing: 0.19, late: 0.08, past: 0.16, hold: 0.24, back: 0.5 },
    ],
    lunge: [
      stance({ lean: 0.04, twist: 0.8, turn: 0.4, crouch: 0.2, fwd: -0.12, rx: 0.4, rz: 0.12, re: -1.9, rb: -0.06, lx: -1.35, ly: 0, lz: 0.1, le: -0.2, z0: 0.2, z1: -0.3, jaw: 0.05 }, UP),
      stance({ lean: 0.4, twist: -0.6, turn: -0.35, crouch: 0.22, fwd: 0.16, rx: -1.9, rz: -0.05, re: -0.06, rb: 0.04, lx: 0.8, ly: 0, lz: 0.6, le: -0.3, z0: -0.36, z1: 0.52, jaw: 0.42 }, UP), { swing: 0.14, late: 0.01, past: 0.07, hold: 0.3, back: 0.55 },
    ],
  },
  stagger: stance({ lean: -0.32, twist: -0.35, turn: -0.1, crouch: 0.1, rx: -0.5, rz: 0.8, re: -0.7, rb: -0.3, ra: 0.5, lx: -0.7, ly: 0, lz: 0.95, le: -0.5, z0: 0.2, z1: -0.34, hx: 0.3, jaw: 0.4 }, CALM),
  beat: { breaths: 1.8, every: 3.4 },
  fall: { way: -1, flat: 0.32, knees: 0.3, down: 0.78, drop: { from: 0.12, to: [1.05, -0.2], turn: 2.3, over: PI / 2 } },
  each(m, dt, C, s) {
    const p = m.model.parts;
    const t = C.t ?? m.t;
    const [fb, lr] = drift(m, C, t);
    // Ends of his sash and scarf stream behind him; his hat gives a little to every step and blow.
    swing(m, 'sash', p.sash, dt, { x: fb * 0.8, z: lr * 1.2, stiff: 46, damp: 5 });
    swing(m, 'knot', p.knot, dt, { x: 0.25 + fb * 1.2 - p.head.rotation.x, z: lr * 1.4, stiff: 40, damp: 4.5 });
    const jerk = clamp((m.fighting?.sag.v || 0) * 0.02, -0.12, 0.12) + (s != null && abs(s) < 0.12 ? 0.05 : 0);
    swing(m, 'hat', p.hat, dt, { x: -jerk, z: sin(C.a) * 0.018 * C.pace, stiff: 160, damp: 12, rest: [-0.05, 0.08, 0.02] });
    // The roll of a deck under him, in his shoulders, as he strolls.
    p.body.rotation.z += sin(C.a) * 0.045 * C.pace * (1 - C.run);
  },
  fallen(m, dt, u, { over }) {
    const p = m.model.parts;
    // His hat comes off as he goes over and settles beyond his head.
    const k = clamp((u - 0.3) / 0.5, 0, 1);
    const H = (m.hatAt ||= p.hat.position.clone());
    p.hat.position.set(lerp(H.x, H.x - 0.1, k), lerp(H.y, H.y + 0.3, k), lerp(H.z, H.z - 0.1, k * k) + sin(k * PI) * 0.2);
    p.hat.rotation.set((PI / 2) * k * k, 0, 0.7 * k);
    p.sash.rotation.x += (0.1 * over - p.sash.rotation.x) * 0.1;
  },
};

export function buildPirate() {
  return buildMan(pirateForm(), {
    kind: PIRATE_KIND, held: 'cutlass', skirts: 'skirts', skirtTop: -1.5, jaw: PIRATE.jaw,
    weapon: { grip: 0 },
    extra(p, hang) {
      p.hat = hang(p.head, PIRATE.hat, 'hat');
      p.knot = hang(p.head, PIRATE.knot, 'knot');
      p.sash = hang(p.hip, PIRATE.sash, 'sash');
    },
  });
}
