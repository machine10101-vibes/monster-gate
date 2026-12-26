import { ramp } from './beastMoves.js';
import { CORSAIR, corsairForm } from './corsairForm.js';
import { buildMan, drift, stance, swing } from './man.js';

/**
 * How the Blacktide Corsair goes about it (his body is src/entities/corsairForm.js, the way any man moves src/entities/man.js):
 * loose and quiet until he is on you, then low, side on, his scimitar cocked behind his head and his other hand out before
 * him to measure you by. He draws the blade back across his chest and the cut comes round from the side.
 */
const { sin, PI, abs } = Math;

const CALM = stance({ lean: 0.02, twist: 0.2, turn: 0.1, crouch: 0.03, rx: 0.12, rz: 0.3, re: -1.2, rb: -0.85, ra: 0.1, lx: 0.14, lz: 0.34, ly: 0.2, le: -0.72, x0: -0.05, z0: 0.12, x1: 0.06, z1: -0.09, hx: 0.05, hy: -0.12 });
const UP = stance({ lean: 0.18, twist: 0.72, turn: 0.42, crouch: 0.15, rx: -1.2, rz: 0.85, re: -1.85, rb: -1, ra: -0.35, rr: 0.5, lx: -1.15, ly: 0, lz: 0.1, le: -0.55, lw: -0.4, x0: -0.02, z0: 0.3, x1: 0.05, z1: -0.28, hx: 0.04, hy: -0.35 }, CALM);

export const CORSAIR_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.42, twist: 0.12, turn: 0, rx: 0.3, rz: 0.5, re: -1.35, rb: -0.78, ra: 0.3, rr: 0, lx: -0.35, lz: 0.2, le: -1.35, lw: 0, crouch: 0.09, hy: 0 },
  habits: [
    // He turns the blade over to see the light run down it; cracks his neck, one side and the other; and wipes the edge clean on his arm.
    (C) => ({ rx: -0.55, rz: 0.1, re: -1.35, rb: -0.9, ra: -0.1, rr: 1.5 * sin(PI * 2 * ramp(0.3, 0.72, C.into)), hx: 0.1, hy: -0.2, hz: 0.14, twist: 0.05 }),
    (C) => ({ hz: 0.42 * sin(PI * 2 * ramp(0.3, 0.7, C.into)), hx: 0.12, hy: 0, lean: 0.08, lx: 0.05, lz: 0.2, le: -0.4, crouch: 0.02 }),
    (C) => ({ rx: -0.82, rz: -0.2, re: -1.25, rb: -0.55, ra: -0.82, rr: 0.9, lx: -1.0, lz: -0.15, le: -1.35 + 0.3 * sin(C.into * 19), hx: 0.36, hy: -0.12, twist: 0.05 }),
  ],
  blows: {
    // A chop from over his shoulder, the whole of him coming round behind it.
    overhead: [
      stance({ lean: -0.16, tip: -0.06, twist: 0.95, turn: 0.42, crouch: 0.08, rx: -2.45, rz: 0.6, re: -1.35, rb: -2.6, ra: 0.3, lx: -1.5, ly: 0, lz: 0.1, le: -0.3, lw: -0.5, z0: 0.3, z1: -0.2, jaw: 0.1, hx: 0.04 }, UP),
      stance({ lean: 0.58, tip: 0.16, twist: -0.72, turn: -0.35, crouch: 0.22, rx: -1.15, rz: -0.35, re: -0.18, rb: 0.6, ra: -0.45, rr: 0.4, lx: 0.75, ly: 0, lz: 0.75, le: -0.35, lw: 0, z0: 0.05, z1: 0.42, jaw: 0.4, hx: -0.05 }, UP), { swing: 0.17, late: 0.05, past: 0.1, hold: 0.24, back: 0.46 },
    ],
    // Back across his chest, his shoulder behind it, and out from the side in one flat sweep.
    side: [
      stance({ lean: 0.24, twist: -1.0, turn: -0.42, crouch: 0.2, rx: -1.1, rz: -0.62, re: -1.5, rb: 0.32, ra: -1.06, rr: -2.08, lx: -0.55, ly: 0.3, lz: -0.2, le: -1.5, lw: 0, z0: -0.16, z1: 0.32, jaw: 0.05, hx: 0.02, hy: 0.45 }, UP),
      stance({ lean: 0.2, twist: 0.98, turn: 0.45, crouch: 0.18, rx: -1.35, rz: 0.85, re: -0.14, rb: 0.06, ra: 0.75, rr: -1.45, lx: 0.45, ly: 0, lz: 0.85, le: -0.45, lw: 0, z0: 0.34, z1: -0.12, jaw: 0.42, hx: 0.02, hy: -0.3 }, UP), { swing: 0.17, late: 0.07, past: 0.17, hold: 0.24, back: 0.46 },
    ],
    // Down almost to the ground, the point laid along his other arm, and through whoever is there.
    lunge: [
      stance({ lean: 0.34, twist: 1.0, turn: 0.5, crouch: 0.3, fwd: -0.14, rx: -0.5, rz: 0.6, re: -2.05, rb: -0.02, ra: -0.2, rr: 1.4, lx: -1.45, ly: 0, lz: 0, le: -0.12, lw: -0.5, z0: 0.34, z1: -0.36, jaw: 0.05, hx: -0.12 }, UP),
      stance({ lean: 0.52, twist: -0.62, turn: -0.38, crouch: 0.32, fwd: 0.18, rx: -1.95, rz: -0.02, re: -0.05, rb: 0.03, ra: 0, rr: 1.4, lx: 0.95, ly: 0, lz: 0.5, le: -0.12, lw: 0, z0: -0.46, z1: 0.6, jaw: 0.42, hx: -0.16 }, UP), { swing: 0.13, late: 0.01, past: 0.07, hold: 0.3, back: 0.5 },
    ],
  },
  stagger: stance({ lean: -0.2, twist: 0.6, turn: 0.25, crouch: 0.16, rx: -0.4, rz: 0.95, re: -0.6, rb: -0.1, ra: 0.6, lx: -0.9, ly: 0.4, lz: -0.1, le: -1.4, z0: 0.18, z1: -0.42, hx: 0.34, hy: 0.4, jaw: 0.4 }, CALM),
  beat: { breaths: 2.1, every: 3 },
  fall: { way: 1, flat: 0.32, knees: 0.52, down: 1.02, drop: { from: 0.16, to: [0.95, 0.75], turn: -0.7, over: PI / 2 } },
  each(m, dt, C, s) {
    const p = m.model.parts;
    const t = C.t ?? m.t;
    const [fb, lr] = drift(m, C, t);
    swing(m, 'sash', p.sash, dt, { x: fb * 0.8, z: lr * 1.2, stiff: 46, damp: 5 });
    swing(m, 'knot', p.knot, dt, { x: 0.3 + fb * 1.3 - p.head.rotation.x, z: lr * 1.4, stiff: 38, damp: 4.2 });
    // The empty scabbard slaps at his thigh, and swings up behind him as he runs.
    swing(m, 'scabbard', p.scabbard, dt, { x: 0.42 + 0.5 * C.run * C.pace + fb * 0.5, z: -0.24 + lr * 0.5, stiff: 60, damp: 6 });
    // Quick on his feet: when he stands before you he is never quite still.
    const wait = (m.man?.up || 0) * C.still * (s == null ? 1 : 0);
    p.body.rotation.y += 0.05 * sin(t * 3.1) * wait;
    p.hand.rotation.x += 0.1 * sin(t * 3.1 + 0.8) * wait;
    p.handL.rotation.x += 0.16 * abs(sin(t * 2.3)) * wait;
  },
  fallen(m, dt, u, { over }) {
    const p = m.model.parts;
    // The tails of his scarf fly up as he pitches over, and the scabbard lies along him.
    p.knot.rotation.x = 1.5 * ramp(0.3, 0.85, u) * (1 - 0.25 * ramp(0.9, 1.3, u));
    p.sash.rotation.x += (0.1 * over - p.sash.rotation.x) * 0.1;
    p.scabbard.rotation.x += (0.25 - 0.25 * over - p.scabbard.rotation.x) * 0.12;
    p.scabbard.rotation.z += (-0.5 * over - p.scabbard.rotation.z) * 0.12;
  },
};

export function buildCorsair() {
  return buildMan(corsairForm(), {
    kind: CORSAIR_KIND, held: 'scimitar', skirts: 'skirts', skirtTop: -1.5, jaw: CORSAIR.jaw,
    weapon: { grip: -0.05 },
    extra(p, hang) {
      p.knot = hang(p.head, CORSAIR.knot, 'knot');
      p.sash = hang(p.hip, CORSAIR.sash, 'sash');
      p.scabbard = hang(p.hip, CORSAIR.scabbard, 'scabbard');
    },
  });
}
