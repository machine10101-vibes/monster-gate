import { ramp } from './beastMoves.js';
import { MATE, firstMateForm } from './firstMateForm.js';
import { buildMan, drift, stance, swing } from './man.js';

/**
 * How First Mate Ironjaw goes about it (his body is src/entities/firstMateForm.js, the way any man moves src/entities/man.js):
 * he does not hurry and he does not stop. He walks with his weight in his heels and his fists low; what he has to say he says
 * by pointing the cutlass at it. He brings it down in both hands from over his head, sweeps it flat with his whole back behind
 * it, or tucks it away and goes through you with the iron on his shoulder.
 */
const { sin, abs, PI } = Math;

const CALM = stance({ lean: 0.03, twist: 0.1, turn: 0.06, crouch: 0.03, rx: 0.03, rz: 0.19, re: -1.19, rb: -0.73, ra: -0.15, lx: 0.12, lz: 0.36, ly: 0.25, le: -0.62, x0: -0.09, z0: 0.08, x1: 0.1, z1: -0.06, hx: 0.05, ry: -0.03, rr: 0.11 });
const UP = stance({ lean: 0.2, twist: 0.42, turn: 0.26, crouch: 0.13, rx: -0.44, rz: 0.44, re: -1.3, rb: -0.52, ra: 0.4, lx: -1.0, ly: 0.12, lz: 0.22, le: -1.5, lw: -0.2, x0: -0.07, z0: 0.27, x1: 0.09, z1: -0.24, hx: 0.06, hy: -0.2, ry: -0.97 }, CALM);

export const MATE_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.36, twist: 0.16, turn: 0, rx: 0.1, rz: 0.48, re: -1.3, rb: -0.7, ra: 0.1, lx: -0.3, lz: 0.3, le: -1.35, lw: 0, crouch: 0.1, hy: 0 },
  habits: [
    // He gives an order: points with the cutlass, there, and there. He works the hinge of his jaw; he thumps his fist on his breastplate, twice, at whoever is looking.
    (C) => { const k = ramp(0.45, 0.6, C.into); return { rx: -1.42, rz: 0.12 + 0.5 * k, re: -0.2, rb: -0.32, ra: -0.12 + 0.3 * k, hx: 0, hy: -0.2 - 0.42 * k, twist: -0.12 + 0.36 * k, lean: 0.06 }; },
    (C) => ({ jaw: 0.26 + 0.24 * sin(C.into * 15), hx: -0.1, hz: 0.1 * sin(C.into * 7.5), lx: -0.83, ly: 0.67, lz: 0.51, le: -2.2, lw: 0.2 }),
    (C) => { const k = abs(sin(PI * 2 * ramp(0.25, 0.75, C.into))); return { lx: -0.27 - 0.54 * k, ly: 1.24 - 0.55 * k, lz: 0.73 - 0.68 * k, le: -1.63 + 0.47 * k, hx: -0.08, lean: -0.02, twist: 0.02 }; },
  ],
  blows: {
    // Both hands to it, over his head and back till the point is behind him, and down to the ground.
    overhead: [
      stance({ lean: -0.24, tip: -0.09, twist: 0.12, turn: 0.05, crouch: 0.02, rx: -2.44, rz: -0.5, re: -0.75, rb: -3.17, ra: 0.6, rr: -0.55, two: 1, lw: 0, z0: 0.3, u0: 0.06, z1: -0.2, jaw: 0.5, hx: -0.12, hy: 0, ry: -0.45 }, UP),
      stance({ lean: 0.64, tip: 0.2, twist: -0.1, turn: -0.04, crouch: 0.3, fwd: 0.05, rx: -1.2, rz: -0.43, re: -0.12, rb: 0.08, ra: -0.12, rr: -0.57, two: 1, lw: 0, z0: 0.46, z1: -0.32, jaw: 0.5, hx: -0.1, hy: 0, ry: 0.22 }, UP), { swing: 0.18, late: 0.04, past: 0.07, hold: 0.3, back: 0.52 },
    ],
    // Wound right round until his back shows, and out of it in one flat sweep, his fist flung the other way.
    side: [
      stance({ lean: 0.12, twist: 1.08, turn: 0.5, crouch: 0.18, rx: -0.29, rz: 0.22, re: -1.93, rb: -0.3, ra: 1, rr: 1.35, lx: -1.3, ly: -0.2, lz: -0.3, le: -0.8, lw: 0, z0: 0.32, z1: -0.24, jaw: 0.1, hy: -0.6, ry: 0.54 }, UP),
      stance({ lean: 0.3, twist: -1.0, turn: -0.46, crouch: 0.22, rx: -0.99, rz: -0.29, re: -0.85, rb: 0, ra: -0.05, rr: 1.06, lx: 0.7, ly: 0, lz: 0.95, le: -0.4, lw: 0, z0: 0.02, z1: 0.4, jaw: 0.5, hy: 0.4, ry: 0.13 }, UP), { swing: 0.18, late: 0.06, past: 0.16, hold: 0.26, back: 0.5 },
    ],
    // The blade tucked behind him, his chin down behind the spikes, and all of his weight after them.
    lunge: [
      stance({ lean: 0.2, twist: 0.7, turn: 0.4, crouch: 0.26, fwd: -0.12, rx: 0.8, rz: 0.36, re: -1.92, rb: -3.2, ra: 1, lx: -1.2, ly: 0.2, lz: 0.1, le: -1.3, lw: 0, z0: 0.3, z1: -0.34, jaw: 0.05, hx: -0.05, ry: 0.13, rr: -0.14 }, UP),
      stance({ lean: 0.62, tip: 0.1, twist: -0.92, turn: -0.5, crouch: 0.24, fwd: 0.16, rx: -1.43, rz: -0.5, re: -1.28, rb: -0.17, ra: -1.24, lx: 0.7, ly: 0, lz: 0.6, le: -1.1, lw: 0, z0: -0.4, z1: 0.52, jaw: 0.5, hx: 0.1, hy: 0.55, hz: 0.2, ry: -1.13, rr: -2.92 }, UP), { swing: 0.15, late: 0.0, past: 0.06, hold: 0.3, back: 0.54 },
    ],
  },
  stagger: stance({ lean: -0.16, twist: 0.5, turn: 0.2, crouch: 0.14, rx: -0.3, rz: 0.8, re: -0.7, rb: -0.3, ra: 0.4, lx: -1.5, ly: 0.35, lz: -0.05, le: -1.75, z0: 0.2, z1: -0.4, hx: 0.3, hy: 0.35, hz: -0.2, jaw: 0.55 }, CALM),
  beat: { breaths: 1.6, every: 3.8 },
  fall: { way: 1, flat: 0.36, knees: 0.6, down: 1.16, drop: { from: 0.2, to: [1.05, 0.75], turn: -0.6, over: PI / 2 } },
  each(m, dt, C, s) {
    const p = m.model.parts;
    const t = C.t ?? m.t;
    const [fb, lr] = drift(m, C, t);
    swing(m, 'sash', p.sash, dt, { x: fb * 0.8, z: lr * 1.2, stiff: 46, damp: 5 });
    // The keys clank at each of his steps.
    swing(m, 'keys', p.keys, dt, { x: fb * 0.9 + 0.2 * abs(sin(C.a)) * C.pace, z: -0.16 + lr, stiff: 90, damp: 3.6 });
    // His weight goes from one foot to the other, and his shoulders with it.
    const heavy = C.pace * (1 - 0.5 * C.run) * (s == null ? 1 : 0.2);
    p.body.rotation.z += 0.075 * sin(C.a) * heavy;
    p.body.rotation.y += 0.07 * sin(C.a + 0.6) * heavy;
    p.head.rotation.z -= 0.05 * sin(C.a) * heavy;
  },
  fallen(m, dt, u, { over }) {
    const p = m.model.parts;
    p.sash.rotation.x += (0.1 * over - p.sash.rotation.x) * 0.1;
    p.keys.rotation.x += (-0.2 * over - p.keys.rotation.x) * 0.12;
    p.keys.rotation.z += (-0.7 * over - p.keys.rotation.z) * 0.12;
  },
};

export function buildFirstMate() {
  return buildMan(firstMateForm(), {
    kind: MATE_KIND, held: 'cutlass', fists: true, skirts: 'skirts', skirtTop: -1.5, jaw: MATE.jaw, bones: MATE.bones,
    // His other hand takes hold below the first, where the grip is left long for it.
    weapon: { grip: -0.17, span: [-0.2, -0.13] },
    extra(p, hang) {
      p.hat = hang(p.head, MATE.hat, 'hat');
      p.sash = hang(p.hip, MATE.sash, 'sash');
      p.keys = hang(p.hip, MATE.keys, 'keys');
    },
  });
}
